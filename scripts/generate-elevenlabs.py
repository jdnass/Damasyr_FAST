"""Generate only Arabic Language (chapter 1) recordings. Never expose voice IDs or the key."""
import hashlib, json, os, re, subprocess, urllib.error, urllib.parse, urllib.request
from pathlib import Path

ROOT=Path(__file__).resolve().parent.parent
DEST=ROOT/'audio'/'elevenlabs'
MAP=ROOT/'audio-map.js'
MANIFEST=DEST/'manifest.json'
KEY=os.environ.get('ELEVENLABS_DAMASYR_KEY','').strip()
MODEL='eleven_v4'
SETTINGS={'stability':0.65,'similarity_boost':0.75}
NAMES={'me':'Nour','male':'Hadi N','female':'Ghaida'}
API='https://api.elevenlabs.io'
CAP=8000

def request(path,data=None):
    headers={'xi-api-key':KEY,'accept':'application/json' if data is None else 'audio/mpeg'}
    if data is not None: headers['Content-Type']='application/json'
    try:
        req=urllib.request.Request(API+path,headers=headers,data=None if data is None else json.dumps(data,ensure_ascii=False).encode())
        with urllib.request.urlopen(req,timeout=90) as response: return response.read()
    except urllib.error.HTTPError as e:
        code=''
        try:
            detail=json.loads(e.read(65536)).get('detail',{})
            status=detail.get('status','') if isinstance(detail,dict) else ''
            if isinstance(status,str) and re.fullmatch(r'[a-zA-Z0-9_]{1,64}',status): code='; '+status
        except Exception: pass
        raise RuntimeError(f'ElevenLabs request failed (HTTP {e.code}{code}). Check key permissions, voice access and credits.') from None
    except urllib.error.URLError:
        raise RuntimeError('Could not connect to ElevenLabs.') from None

def lookup(name):
    matches=set()
    token=None
    seen=set()
    while True:
        params={'search':name,'page_size':'100'}
        if token: params['next_page_token']=token
        page=json.loads(request('/v2/voices?'+urllib.parse.urlencode(params)))
        for voice in page.get('voices',[]):
            if str(voice.get('name','')).strip().casefold()==name.casefold() and voice.get('voice_id'): matches.add(voice['voice_id'])
        token=page.get('next_page_token')
        if not page.get('has_more') or not token or token in seen: break
        seen.add(token)
    if len(matches)!=1:
        raise RuntimeError(f'Expected exactly one saved voice named {name}. Verify the exact name in your ElevenLabs voice library. No speech requested.')
    return next(iter(matches))

def valid(file):
    if not file.is_file() or file.stat().st_size<100: return False
    try:
        info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','stream=codec_name:format=duration','-of','json',str(file)],timeout=15))
        return info['streams'][0]['codec_name']=='mp3' and .1<=float(info['format']['duration'])<=90
    except (ValueError,KeyError,IndexError,subprocess.SubprocessError,OSError): return False

def atomic(file,raw):
    tmp=file.with_suffix(file.suffix+'.tmp');tmp.write_bytes(raw);tmp.replace(file)

def save(records):
    atomic(MANIFEST,(json.dumps(records,ensure_ascii=False,indent=2)+'\n').encode())
    atomic(MAP,('window.DAMASYR_FAST_AUDIO = '+json.dumps(records,ensure_ascii=False,separators=(',',':'))+';\n').encode())

def main():
    if not KEY: raise RuntimeError('Missing repository secret ELEVENLABS_DAMASYR_KEY.')
    voices={role:lookup(name) for role,name in NAMES.items()}
    if len(set(voices.values()))!=3: raise RuntimeError('The voice IDs must be distinct.')
    for role,name in NAMES.items(): print(f'Verified saved voice {name} ({role}).',flush=True)
    plan=json.loads(subprocess.check_output(['node',str(ROOT/'scripts/export-audio-targets.cjs')],text=True))
    targets=plan['targets']; print(f"Chapter 1: {plan['entries']} lines; {len(targets)} unique recordings.")
    if os.environ.get('AUDIO_SCOPE')=='verify': print('Voice verification only: no TTS requests made.');return
    DEST.mkdir(parents=True,exist_ok=True)
    records=json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    pending=[]
    for target in targets:
        role,text=target['role'],target['text']
        signature=hashlib.sha256(json.dumps([voices[role],MODEL,SETTINGS,text,'mp3_44100_128'],ensure_ascii=False,sort_keys=True).encode()).hexdigest()
        rel=f'audio/elevenlabs/{signature}.mp3'
        if valid(ROOT/rel): records.setdefault(role,{})[text]=rel
        else:
            records.setdefault(role,{}).pop(text,None)
            pending.append((role,text,rel))
    chars=sum(len(t) for _,t,_ in pending)
    if chars>CAP: raise RuntimeError('Character guard exceeded; no speech requested.')
    print(f'{len(pending)} missing clips, {chars} Arabic input characters; {len(targets)-len(pending)} already validated.')
    save(records)
    for i,(role,text,rel) in enumerate(pending,1):
        raw=request('/v1/text-to-speech/'+urllib.parse.quote(voices[role],safe='')+'?output_format=mp3_44100_128',{'text':text,'model_id':MODEL,'language_code':'ar','voice_settings':SETTINGS})
        file=ROOT/rel
        atomic(file,raw)
        if not valid(file): file.unlink(missing_ok=True);raise RuntimeError('Invalid MP3 response; remaining requests stopped.')
        records.setdefault(role,{})[text]=rel
        save(records)
        print(f'Saved {i}/{len(pending)} new clips.',flush=True)
    print('Chapter 1 Arabic recordings complete.')
if __name__=='__main__': main()
