"use strict";
const lessons=window.DAMASYR_LESSONS;
const main=document.getElementById("main-area");
const dialog=document.getElementById("study-dialog");
const KEY="damasyr-fast-study-v1";
const defaults={view:"lessons",lesson:0,sections:{},dialogueEnglish:true,harakat:true,lessonTextSize:100,vocabTextSize:100,harakatWidget:false,englishWidget:false,msaWidget:true,notesWidget:true,vocabMsaWidget:true,vocabNotesWidget:true,lessonPlaybackScope:"sublesson",lessonPlaybackLanguage:"ar",collections:["standard"],lessonFilters:[],strengthFilters:[],vocabMode:"list",vocabShuffle:false,vocabRatings:{},vocabArabic:true,vocabEnglish:true,vocabTranslit:true,front:"ar",completed:{},ratings:{},reviewStars:[],vocabStars:[],favoritesOnly:false};
let saved={};try{saved=JSON.parse(localStorage.getItem(KEY)||"{}")||{}}catch{}
let state={...defaults,...saved,sections:{...defaults.sections,...saved.sections},completed:{...saved.completed},ratings:{...saved.ratings},vocabRatings:{...saved.vocabRatings}};
state.reviewStars=Array.isArray(state.reviewStars)?[...new Set(state.reviewStars.filter(key=>typeof key==="string"))]:[];
state.vocabStars=Array.isArray(state.vocabStars)?[...new Set(state.vocabStars.filter(key=>typeof key==="string"))]:[];
state.favoritesOnly=state.favoritesOnly===true;
state.vocabShuffle=state.vocabShuffle===true;
const textSize=value=>Math.max(100,Math.min(180,Math.round((Number(value)||100)/10)*10));
state.lessonTextSize=textSize(state.lessonTextSize);
state.vocabTextSize=textSize(state.vocabTextSize);
state.harakatWidget=state.harakatWidget===true;
state.englishWidget=state.englishWidget===true;
const sentenceOverrides={harakat:new Map(),dialogueEnglish:new Map(),msa:new Map(),note:new Map()};
const widgetState={harakat:"harakatWidget",dialogueEnglish:"englishWidget",msa:"msaWidget",note:"notesWidget"};
const widgetNames={harakat:"Harakat",dialogueEnglish:"English translation",msa:"MSA comparison",note:"Dialect notes"};
let vocabMsaOpen=false,vocabNoteOpen=false;
function applyTextSizes(){
 document.documentElement.style.setProperty("--lesson-text-scale",state.lessonTextSize/100);
 document.documentElement.style.setProperty("--vocab-text-scale",state.vocabTextSize/100);
}
if(!saved.collections && saved.collection)state.collections=saved.collection==="all"?["standard","extended"]:saved.collection==="supplemental"?["extended"]:["standard"];
state.collections=Array.isArray(state.collections)?state.collections.filter(c=>["standard","extended"].includes(c)):["standard"];
state.lessonFilters=Array.isArray(state.lessonFilters)?state.lessonFilters.filter(id=>lessons.some(l=>l.id===id)):[];
state.strengthFilters=Array.isArray(state.strengthFilters)?state.strengthFilters.filter(s=>["Strong","Medium","Weak","Unrated"].includes(s)):[];
const savedLessonId=typeof saved.lesson==="number"?lessons[saved.lesson]?.id:saved.lesson;
state.lesson=Math.max(0,lessons.findIndex(l=>l.id===savedLessonId));
if(!["lessons","vocabulary","grammar"].includes(state.view))state.view="lessons";
if(!["list","flashcards"].includes(state.vocabMode))state.vocabMode="list";
if(!["sublesson","lesson"].includes(state.lessonPlaybackScope))state.lessonPlaybackScope="sublesson";
if(!["ar","en-ar","ar-en"].includes(state.lessonPlaybackLanguage))state.lessonPlaybackLanguage="ar";
let openThread=false,lessonTab="conversation",reviewStep=0,reviewPointer=null,ignoreReviewClick=false,flashIndex=0,flipped=false,search="",sheetType="",toastTimer;
const esc=x=>String(x??"").replace(/[&<>"']/g,z=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[z]));
const bare=x=>String(x).replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed]/g,"");
const norm=x=>bare(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[أإآ]/g,"ا").replace(/ـ/g,"");
const showAr=(x,withHarakat=state.harakat)=>esc(withHarakat?x:bare(x));
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify({...state,lesson:lesson().id}))}catch{}};
const lesson=()=>lessons[state.lesson];
const sectionIndex=()=>Math.min(lesson().sections.length-1,Math.max(0,+state.sections[lesson().id]||0));
const completionKey=(l,i)=>l.id+":"+i;
const lessonDone=l=>l.sections.filter((s,i)=>state.completed[completionKey(l,i)]).length;
const label=l=>l.id==="customs"?"Customs":l.id==="exchange"?"Currency exchange":l.title;
const partner=(l,s)=>s?.role||(l.id==="exchange"?"Exchange clerk":l.role);
const englishVoiceFor=(l,m)=>m.speaker==="narrator"?(l.narratorVoice||"vocab"):m.speaker==="me"?"me":(l.partnerVoice||(l.other==="Woman"?"female":"male"));
const voiceFor=(l,m)=>m.speaker==="narrator"?(l.id==="arabic-language"?"male":(l.narratorVoice||"male")):englishVoiceFor(l,m);
function notify(message){const box=document.getElementById("toast");box.textContent=message;box.className="toast";clearTimeout(toastTimer);toastTimer=setTimeout(()=>{box.textContent=""},3400)}
function scrollTop(){window.scrollTo({top:0,behavior:"instant"})}
function selectView(v){if(!["lessons","vocabulary","grammar"].includes(v))return;stopAudio();closeSheet();state.view=v;if(v==="grammar")grammarReset();openThread=false;lessonTab="conversation";reviewStep=0;flashIndex=0;flipped=false;vocabMsaOpen=false;vocabNoteOpen=false;persist();render();scrollTop()}
function selectLesson(i){if(!lessons[i])return;stopAudio();state.lesson=i;state.view="lessons";openThread=true;lessonTab="conversation";reviewStep=0;persist();render();scrollTop()}
function selectSection(i){const l=lesson();if(!l.sections[i])return;stopAudio();state.sections[l.id]=i;persist();render();scrollTop()}
function prevNext(delta){const l=lesson(),i=sectionIndex()+delta;if(i>=0&&i<l.sections.length)selectSection(i);else if(lessons[state.lesson+delta]){state.lesson+=delta;selectSection(delta===1?0:lesson().sections.length-1)}}
function toggleComplete(){const key=completionKey(lesson(),sectionIndex());state.completed[key]=!state.completed[key];persist();renderLessonFooter()}
const icon=(name)=>{
 const paths={
  filter:'<path d="M3 4h18l-7 8v7l-4 2v-9z"/>',
  audio:'<path d="M3 14v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="12" width="4" height="7" rx="1.5"/><rect x="17" y="12" width="4" height="7" rx="1.5"/>',
  list:'<path d="M8 5h13M8 12h13M8 19h13"/><path d="M3 5h.01M3 12h.01M3 19h.01" stroke-width="3"/>',
  card:'<rect x="7" y="6" width="14" height="15" rx="2"/><path d="M17 6V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h2"/>',
  gear:'<path d="M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8z"/><path d="M10 2h4l.7 2.2 2 .9 2.1-1 2.8 2.8-1 2.1.9 2L23 12v2l-2.3.7-.9 2 1 2.1-2.8 2.8-2.1-1-2 .9L14 23h-4l-.7-2.2-2-.9-2.1 1-2.8-2.8 1-2.1-.9-2L1 14v-4l2.3-.7.9-2-1-2.1L6 2.4l2.1 1 2-.9z" transform="translate(1 1) scale(.9)"/>',
  passport:'<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="11" r="4"/><path d="M8 11h8M12 7c-1.5 2.8-1.5 5.2 0 8M12 7c1.5 2.8 1.5 5.2 0 8M9 18h6"/>',
  money:'<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.01M18 12h.01" stroke-width="3"/>',
  right:'<path d="m9 6 6 6-6 6"/>',left:'<path d="m15 6-6 6 6 6"/>',
  messages:'<path d="M21 11.5a8 8 0 0 1-8 8H7l-4 2v-6a8 8 0 0 1 8-12h2a8 8 0 0 1 8 8Z"/><path d="M8 10h8M8 14h5"/>',
  book:'<path d="M12 5v16M3 4h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5v15h-5a4 4 0 0 0-4 2 4 4 0 0 0-4-2H3z"/>',
  volume:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  star:'<path d="m12 3 2.8 5.7 6.3.9-4.55 4.45 1.08 6.25L12 17.35 6.37 20.3l1.08-6.25L2.9 9.6l6.3-.9L12 3Z"/>',
  play:'<path d="m8 5 12 7-12 7z" fill="currentColor" stroke="none"/>',
  stop:'<rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" stroke="none"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>'
 };
 return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||"")+'</svg>';
};
function renderShell(){
 document.querySelectorAll("[data-view]").forEach(el=>{if(el.classList.contains("brand"))return;const active=el.dataset.view===state.view;el.classList.toggle("active",active);el.setAttribute("aria-current",active?"page":"false")});
}
const toggleButton=(name,label,on)=>'<button class="setting '+(on?'active':'')+'" data-toggle="'+name+'" aria-pressed="'+on+'">'+esc(label)+'</button>';
function audioButton(ar,voice="vocab",language="Arabic"){return '<button class="audio-btn" '+(!recordingPath(ar,voice)?'disabled aria-description="Audio will be added later" ':'')+'data-speak="'+esc(ar)+'" data-voice="'+esc(voice)+'" aria-label="Listen to '+esc(language)+'" title="Play '+esc(language)+' audio">'+icon("volume")+'</button>'}
// Matching line artwork and tinted tile for every lesson, including older chapters.
const chapterIcons={
  "arabic-language": [
    "purple",
    "<path d=\"M20 11.5a8 8 0 0 1-8 8H7l-4 2v-6a8 8 0 1 1 17-4Z\"/><path d=\"M9 14h4a2 2 0 0 0 2-2V8M9 10h.01\"/>"
  ],
  "customs": [
    "blue",
    "passport"
  ],
  "exchange": [
    "green",
    "money"
  ],
  "taxi-rideshare": [
    "red",
    "<path d=\"M5 11 7 6h10l2 5M9 6V3h6v3\"/><rect x=\"3\" y=\"11\" width=\"18\" height=\"7\" rx=\"2\"/><path d=\"M5 18v3m14-3v3M7 14h1m8 0h1\"/>"
  ],
  "hotel": [
    "purple",
    "<path d=\"M3 21V4h18v17M1 21h22M7 8h2m6 0h2M7 12h2m6 0h2M9 21v-5h6v5\"/>"
  ],
  "restaurants-cafes": [
    "orange",
    "<path d=\"M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3c-3 3-4 6-4 10h4m0-10v18\"/>"
  ],
  "directions": [
    "teal",
    "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m16 8-2 6-6 2 2-6 6-2Z\"/>"
  ],
  "numbers-measurements": [
    "indigo",
    "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2\"/><path d=\"M7 7h10M7 11h2m3 0h2m3 0h.01M7 15h2m3 0h2m3 0h.01M7 18h2m3 0h2m3 0h.01\"/>"
  ],
  "time": [
    "blue",
    "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M12 6v6l4 2\"/>"
  ],
  "safety": [
    "red",
    "<path d=\"M12 2 4 5v6c0 5.2 3.1 8.6 8 11 4.9-2.4 8-5.8 8-11V5Z\"/><path d=\"m8.5 12 2.5 2.5 5-5\"/>"
  ],
  "pharmacy": [
    "green",
    "<rect x=\"3\" y=\"5\" width=\"18\" height=\"16\" rx=\"2\"/><path d=\"M8 5V3h8v2m-7 8h6m-3-3v6\"/>"
  ],
  "hospital": [
    "red",
    "<rect x=\"4\" y=\"3\" width=\"16\" height=\"18\" rx=\"2\"/><path d=\"M9 7h6m-3-3v6M7 14h2m6 0h2M10 21v-4h4v4\"/>"
  ],
  "police-lost-property": [
    "blue",
    "<path d=\"M12 3 4 6v5c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V6Z\"/><path d=\"m12 7 1.3 2.7 3 .4-2.2 2.1.5 3-2.6-1.4L9.4 15l.5-3-2.2-2.1 3-.4Z\"/>"
  ],
  "airport-flying": [
    "indigo",
    "<path d=\"m22 2-8 3-4 6-6-1-2 2 7 3 3 7 2-2-1-6 6-4 3-8Z\"/>"
  ],
  "train-station": [
    "teal",
    "<rect x=\"5\" y=\"3\" width=\"14\" height=\"16\" rx=\"4\"/><path d=\"M5 11h14M12 3v8M8 19l-3 3m11-3 3 3M8 15h.01m8 0h.01\"/>"
  ],
  "bus-station": [
    "orange",
    "<rect x=\"4\" y=\"3\" width=\"16\" height=\"16\" rx=\"3\"/><path d=\"M4 7h16M4 13h16M7 19v2m10-2v2M7 16h.01m10 0h.01\"/>"
  ],
  "traffic-road-signs": [
    "red",
    "<rect x=\"8\" y=\"2\" width=\"8\" height=\"20\" rx=\"3\"/><circle cx=\"12\" cy=\"6\" r=\"1.4\"/><circle cx=\"12\" cy=\"12\" r=\"1.4\"/><circle cx=\"12\" cy=\"18\" r=\"1.4\"/>"
  ],
  "technology": [
    "blue",
    "<rect x=\"4\" y=\"3\" width=\"16\" height=\"13\" rx=\"2\"/><path d=\"m4 16-2 4h20l-2-4M9 20h6\"/>"
  ],
  "phone-appointments": [
    "purple",
    "<path d=\"M6 3 3 6c0 8 7 15 15 15l3-3-4-4-3 2a14 14 0 0 1-6-6l2-3Z\"/>"
  ],
  "banking-personal-finances": [
    "green",
    "<path d=\"m2 8 10-5 10 5H2Zm2 13h16M6 10v9m6-9v9m6-9v9\"/>"
  ],
  "grocery-shopping": [
    "teal",
    "<path d=\"M3 3h2l3 12h11l3-8H6\"/><circle cx=\"9\" cy=\"19\" r=\"1.5\"/><circle cx=\"18\" cy=\"19\" r=\"1.5\"/>"
  ],
  "clothing-shopping": [
    "purple",
    "<path d=\"m8 4-6 4 3 4 3-2v11h8V10l3 2 3-4-6-4a4 4 0 0 1-8 0Z\"/>"
  ],
  "souvenir-shopping": [
    "pink",
    "<rect x=\"3\" y=\"8\" width=\"18\" height=\"4\" rx=\"1\"/><path d=\"M5 12v9h14v-9M12 8v13\"/><path d=\"M12 8C5 8 5 2 8 3c2 0 4 5 4 5Zm0 0c7 0 7-6 4-5-2 0-4 5-4 5Z\"/>"
  ],
  "tourism-travel": [
    "blue",
    "<path d=\"m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15\"/>"
  ],
  "the-weather": [
    "orange",
    "<path d=\"M6 14a5 5 0 1 1 7-7M6 2v1M2 7h1M13 3l1-1M3 14l-1 1\"/><path d=\"M9 19a4 4 0 0 1 0-8 5 5 0 0 1 9 1 3.5 3.5 0 1 1 1 7H9Z\"/>"
  ],
  "city-activities": [
    "purple",
    "<path d=\"M3 4h18v17H3zM3 9h18M7 4v5m10-5v5\"/><path d=\"m10 12 5 3-5 3z\"/>"
  ],
  "nature-activities": [
    "green",
    "<path d=\"m2 20 7-12 4 6 3-5 6 11ZM6 13l3-5 3 5\"/><circle cx=\"18\" cy=\"5\" r=\"2\"/>"
  ],
  "barber": [
    "red",
    "<circle cx=\"6\" cy=\"6\" r=\"3\"/><circle cx=\"6\" cy=\"18\" r=\"3\"/><path d=\"m8 8 13 13M8 16 21 3m-9 9 1 1\"/>"
  ],
  "sending-package-mail": [
    "orange",
    "<path d=\"m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4m-9 4v10M7 5l9 4\"/>"
  ],
  "natural-disasters": [
    "indigo",
    "<path d=\"M3 5h14a2 2 0 1 1 0 4M2 12h18a2 2 0 1 0-2-2M4 16h12a2 2 0 1 1-2 2M7 20h5\"/>"
  ],
  "small-talk": [
    "teal",
    "<path d=\"M3 4h14a3 3 0 0 1 3 3v5a3 3 0 0 1-3 3h-7l-5 4v-4H3Z\"/><path d=\"M7 8h9m-9 3h5\"/>"
  ],
  "family-relationships": [
    "pink",
    "<circle cx=\"8\" cy=\"7\" r=\"3\"/><circle cx=\"17\" cy=\"8\" r=\"2.5\"/><path d=\"M3 20v-3a5 5 0 0 1 10 0v3Zm11 0h7v-3a4 4 0 0 0-7-2\"/>"
  ],
  "describing-people": [
    "blue",
    "<circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 21v-2a8 8 0 0 1 16 0v2z\"/>"
  ],
  "hobbies-fitness": [
    "orange",
    "<path d=\"M7 8v8m10-8v8M3 10v4m18-4v4M7 12h10M3 12h4m10 0h4\"/><rect x=\"4\" y=\"7\" width=\"3\" height=\"10\" rx=\"1\"/><rect x=\"17\" y=\"7\" width=\"3\" height=\"10\" rx=\"1\"/>"
  ],
  "daily-routines-household-chores": [
    "teal",
    "<path d=\"M3 11 12 3l9 8M5 10v11h14V10\"/><path d=\"m9 15 2 2 4-4\"/>"
  ],
  "hygiene": [
    "blue",
    "<path d=\"M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11Z\"/><path d=\"M9 15a3 3 0 0 0 3 3M20 3v4m-2-2h4\"/>"
  ],
  "visiting-friends-hospitality": [
    "orange",
    "<path d=\"M3 11 12 3l9 8M5 10v11h14V10\"/><path d=\"M12 18l-3-3a2 2 0 0 1 3-3 2 2 0 0 1 3 3Z\"/>"
  ],
  "feelings-opinions-decisions": [
    "pink",
    "<path d=\"M12 21 4 13C-1 7 6 1 12 7c6-6 13 0 8 6z\"/><path d=\"m8 12 2 2 5-5\"/>"
  ],
  "holidays-celebrations": [
    "purple",
    "<path d=\"m3 21 5-14 9 9-14 5ZM10 10l3-6m2 9 6-3M18 3v4m-2-2h4M21 17h.01\"/>"
  ],
  "prayer-religion": [
    "green",
    "<path d=\"M3 21h18M6 21v-8a6 6 0 0 1 12 0v8M12 3v4M9 21v-4h6v4\"/>"
  ],
  "ambitions": [
    "indigo",
    "<circle cx=\"12\" cy=\"12\" r=\"9\"/><circle cx=\"12\" cy=\"12\" r=\"5\"/><path d=\"m12 12 8-8m-4 0h4v4\"/>"
  ],
  "cooking-kitchen": [
    "orange",
    "<path d=\"M3 11h18v5a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-5Zm-2 2h2m18 0h2M5 8h14M12 8V5m-2-2h4\"/>"
  ],
  "renting-apartment": [
    "blue",
    "<path d=\"M3 11 12 3l9 8M5 10v11h14V10\"/><circle cx=\"12\" cy=\"13\" r=\"2\"/><path d=\"M12 15v3h2\"/>"
  ],
  "furnishing-home": [
    "purple",
    "<path d=\"M5 12V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4\"/><path d=\"M3 12h2v4h14v-4h2v7H3zM5 19v2m14-2v2\"/>"
  ],
  "home-repairs": [
    "red",
    "<path d=\"M15 3a6 6 0 0 0-7 8L3 16a3 3 0 0 0 4 4l5-5a6 6 0 0 0 8-7l-4 4-4-4Z\"/>"
  ],
  "zoo-animals": [
    "green",
    "<ellipse cx=\"6\" cy=\"8\" rx=\"2\" ry=\"3\"/><ellipse cx=\"11\" cy=\"5\" rx=\"2\" ry=\"3\"/><ellipse cx=\"16\" cy=\"6\" rx=\"2\" ry=\"3\"/><ellipse cx=\"20\" cy=\"10\" rx=\"2\" ry=\"3\"/><path d=\"M6 18c0-3 3-6 6-6s6 3 6 6c0 4-4 2-6 2s-6 2-6-2Z\"/>"
  ],
  "classroom-school": [
    "teal",
    "<rect x=\"3\" y=\"3\" width=\"18\" height=\"13\" rx=\"1\"/><path d=\"M7 7h10m-10 4h7M8 16l-2 5m10-5 2 5M12 16v5\"/>"
  ],
  "university": [
    "indigo",
    "<path d=\"m2 9 10-5 10 5-10 5L2 9Zm4 2v5c3 4 9 4 12 0v-5m4-2v7\"/>"
  ],
  "professional-career": [
    "blue",
    "<rect x=\"3\" y=\"7\" width=\"18\" height=\"14\" rx=\"2\"/><path d=\"M8 7V4h8v3M3 12h18m-11 0v3h4v-3\"/>"
  ],
  "describing-office": [
    "purple",
    "<path d=\"M3 13h18v3H3zM5 16v5m14-5v5M6 13V4h12v9M10 10h4\"/>"
  ],
  "business-economics-investing": [
    "green",
    "<path d=\"M3 3v18h18M6 15l5-5 4 3 6-7m-5 0h5v5\"/>"
  ],
  "geography": [
    "teal",
    "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"M3 12h18M12 3c-3 4-3 14 0 18m0-18c3 4 3 14 0 18M5 7h14M5 17h14\"/>"
  ],
  "history": [
    "orange",
    "<path d=\"M3 9l9-5 9 5H3Zm1 11h16M6 10v7m6-7v7m6-7v7M3 17h18\"/>"
  ],
  "society": [
    "purple",
    "<circle cx=\"12\" cy=\"7\" r=\"3\"/><circle cx=\"5\" cy=\"10\" r=\"2\"/><circle cx=\"19\" cy=\"10\" r=\"2\"/><path d=\"M7 20v-3a5 5 0 0 1 10 0v3M2 20v-3a3 3 0 0 1 4-3m16 6v-3a3 3 0 0 0-4-3\"/>"
  ],
  "immigration": [
    "blue",
    "<rect x=\"4\" y=\"3\" width=\"12\" height=\"18\" rx=\"2\"/><circle cx=\"10\" cy=\"10\" r=\"3\"/><path d=\"M7 10h6M10 7v6m-3 4h6m4-5h5m-2-2 2 2-2 2\"/>"
  ],
  "government-services-legal": [
    "indigo",
    "<path d=\"M12 3v18M6 21h12M4 7h16M6 7l-4 7h8L6 7Zm12 0-4 7h8l-4-7Z\"/>"
  ],
  "environment": [
    "green",
    "<path d=\"M20 4C9 4 4 8 4 15a5 5 0 0 0 5 5c7 0 11-5 11-16ZM4 20 15 9\"/>"
  ],
  "science-research": [
    "pink",
    "<path d=\"M10 3h4m-3 0v7l-6 9a1 1 0 0 0 1 2h12a1 1 0 0 0 1-2l-6-9V3M8 15h8\"/><circle cx=\"11\" cy=\"18\" r=\".6\"/><circle cx=\"14.5\" cy=\"17\" r=\".5\"/>"
  ],
  "protests-media": [
    "red",
    "<path d=\"M3 10v4h4l11 5V5L7 10H3Zm4 4 2 6h3l-2-5M21 9l1-2m-1 8 1 2\"/>"
  ],
  "politics-war": [
    "blue",
    "<path d=\"M2 9l10-6 10 6H2Zm3 12h14M5 18h14M7 10v8m5-8v8m5-8v8\"/>"
  ],
  "sports-competitions": ["green", "<circle cx=\"12\" cy=\"12\" r=\"9\"/><path d=\"m12 7 4 3-1.5 4.5h-5L8 10l4-3ZM12 7V3m4 7 4-1m-5.5 5.5L17 20m-7.5-5.5L7 20M8 10 4 9\"/>"],
  "literature-translation": ["purple", "<path d=\"M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1Zm0 0v14M5 9h4m-4 4h4m6-4h4m-4 4h4\"/>"],
  "grammar-in-context": ["orange", "<path d=\"M3 3h18v18H3zM7 8h10M7 12h6M7 16h10\"/><path d=\"m15 14 2-2\"/>"],
  "dialect-recognition": ["pink", "<path d=\"M3 5h13v10H8l-5 4V5Zm14 4h4v11l-4-3h-5\"/><path d=\"M7 9h6m-6 3h4\"/>"]
};
const threadTheme=l=>chapterIcons[l.id]?.[0]||"blue";
const threadIcon=l=>{
 const art=chapterIcons[l.id]?.[1];
 if(!art||art==="passport"||art==="money")return icon(art||"book");
 return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+art+'</svg>';
};
function renderInbox(){
 main.innerHTML='<header class="page-header"><h1>Lessons</h1><div class="toolbar">'+toolbarButton("lesson-settings","gear","Lesson settings")+'</div></header><p class="muted">'+lessons.length+' chapters</p><div class="thread-list">'+lessons.map((l,i)=>'<button class="thread" data-lesson="'+i+'"><span class="thread-icon '+threadTheme(l)+'">'+threadIcon(l)+'</span><span>'+esc(label(l))+'</span><span class="thread-chevron">'+icon("right")+'</span></button>').join("")+'</div>';
}
function lessonPlaybackControls(){
 if(!lesson().sections.some(s=>s.lines.some(m=>recordingPath(m.ar,voiceFor(lesson(),m)))))return '<div class="audio-pilot">Audio coming in a later phase</div>';
 const ready=englishPlaybackReady(lesson(),state.lessonPlaybackScope,sectionIndex()),language=ready?state.lessonPlaybackLanguage:"ar";
 return '<div class="lesson-playback"><div class="lesson-playback-options"><label for="lesson-playback-scope">Playback range</label><select id="lesson-playback-scope" data-select="lesson-playback-scope"><option value="sublesson" '+(state.lessonPlaybackScope==="sublesson"?'selected':'')+'>Current sublesson</option><option value="lesson" '+(state.lessonPlaybackScope==="lesson"?'selected':'')+'>Entire lesson</option></select><label for="lesson-playback-language">Audio language</label><select id="lesson-playback-language" data-select="lesson-playback-language"><option value="ar" '+(language==="ar"?'selected':'')+'>Arabic only</option><option value="en-ar" '+(language==="en-ar"?'selected':'')+' '+(!ready?'disabled':'')+'>English → Arabic</option><option value="ar-en" '+(language==="ar-en"?'selected':'')+' '+(!ready?'disabled':'')+'>Arabic → English</option></select></div><button id="lesson-playback-button" class="btn primary lesson-playback-button" data-action="lesson-playback" aria-pressed="false">'+icon("play")+' Play audio</button><div id="lesson-playback-status" class="lesson-playback-status" role="status"></div></div>';
}
// Preserve stars across insertions by using content-based sentence identities.
function reviewEntries(l){
 const sectionCounts=new Map();
 return l.sections.flatMap((s,section)=>{
  const sectionOccurrence=sectionCounts.get(s.title)||0;sectionCounts.set(s.title,sectionOccurrence+1);
  const seen=new Map();
  return s.lines.map((m,line)=>{
   const signature=JSON.stringify([m.speaker,m.ar,m.en]),occurrence=seen.get(signature)||0;
   seen.set(signature,occurrence+1);
   return {message:m,section,line,key:JSON.stringify([l.id,s.title,sectionOccurrence,signature,occurrence])};
  });
 });
}
function reviewDeck(l=lesson()){
 const stars=new Set(state.reviewStars);
 return reviewEntries(l).filter(entry=>stars.has(entry.key));
}
function starButton(key){
 const active=state.reviewStars.includes(key),title=active?"Remove from review":"Add to review";
 return '<button class="review-star'+(active?' active':'')+'" data-review-star="'+esc(key)+'" aria-pressed="'+active+'" aria-label="'+title+'" title="'+title+'">'+icon("star")+'</button>';
}
function lessonTabs(l){
 return '<div class="lesson-tabs" role="group" aria-label="Lesson mode"><button class="lesson-tab'+(lessonTab==="conversation"?' active':'')+'" data-action="lesson-conversation" aria-pressed="'+(lessonTab==="conversation")+'">Conversation</button><button class="lesson-tab'+(lessonTab==="review"?' active':'')+'" data-action="lesson-review" aria-pressed="'+(lessonTab==="review")+'">Review <span id="review-count" class="review-count">'+reviewDeck(l).length+'</span></button></div>';
}
function selectLessonTab(tab){
 if(lessonTab===tab)return;
 stopAudio();lessonTab=tab;reviewStep=0;reviewPointer=null;ignoreReviewClick=false;renderLesson();scrollTop();
}
function toggleReviewStar(key,button){
 if(!openThread||state.view!=="lessons"||!reviewEntries(lesson()).some(entry=>entry.key===key))return;
 const active=state.reviewStars.includes(key);
 state.reviewStars=active?state.reviewStars.filter(x=>x!==key):[...state.reviewStars,key];persist();
 if(lessonTab==="review"){
  stopAudio();const count=reviewDeck().length;
  reviewStep=Math.max(0,Math.min(Math.floor(reviewStep/2),count-1))*2;
  renderLesson();return;
 }
 button.classList.toggle("active",!active);
 button.setAttribute("aria-pressed",String(!active));
 const title=active?"Add to review":"Remove from review";
 button.setAttribute("aria-label",title);button.title=title;
 const count=document.getElementById("review-count");if(count)count.textContent=reviewDeck().length;
}
function renderReview(l){
 const deck=reviewDeck(l),host=document.getElementById("lesson-review");
 if(!host)return;
 if(!deck.length){host.innerHTML='<div class="empty review-empty">'+icon("star")+'<strong>No starred sentences yet</strong><span>Star any sentence in this lesson to practice it here.</span><button class="btn" data-action="lesson-conversation">Return to conversation</button></div>';return}
 reviewStep=Math.max(0,Math.min(deck.length*2-1,reviewStep));
 const i=Math.floor(reviewStep/2),isAr=reviewStep%2===1,{message:m,key}=deck[i],voice=voiceFor(l,m);
 host.innerHTML='<div class="review-top"><span>Starred sentences</span><span>Sentence '+(i+1)+' of '+deck.length+'</span></div><button class="flash review-flash" data-action="review-flip" aria-label="'+(isAr?'Show English':'Reveal Arabic')+'"><span class="review-face">'+(isAr?'Arabic':'English')+'</span>'+(isAr?'<span class="review-ar" lang="ar" dir="rtl">'+showAr(m.ar)+'</span>':'<span class="review-en" lang="en">'+esc(m.en)+'</span>')+'<span class="flash-hint">'+(isAr?'Tap to show English':'Tap to reveal Arabic')+'</span></button><div class="review-controls"><button class="btn review-arrow" data-action="review-prev" aria-label="Previous step" '+(reviewStep===0?'disabled':'')+'>'+icon("left")+'</button><div class="review-card-tools">'+audioButton(isAr?m.ar:m.en,isAr?voice:"en-"+englishVoiceFor(l,m),isAr?"Arabic":"English")+starButton(key)+'</div><button class="btn primary review-arrow" data-action="review-next" aria-label="Next step" '+(reviewStep===deck.length*2-1?'disabled':'')+'>'+icon("right")+'</button></div><div class="review-swipe-hint">Swipe right for next sentence · Left to go back</div>';
}
function moveReview(delta,skipSentence=false){
 const deck=reviewDeck();if(!deck.length)return;
 const next=skipSentence?(Math.floor(reviewStep/2)+1)*2:reviewStep+delta;
 if(next<0||next>=deck.length*2)return;
 stopAudio();reviewStep=next;renderReview(lesson());
}
// Sentence widgets override only the corresponding global visibility preference.
function sentenceVisible(key,field){
 return state[widgetState[field]]?(sentenceOverrides[field].get(key)??Boolean(state[field])):Boolean(state[field]);
}
function sentenceWidget(field,on){
 const title=(on?"Hide ":"Show ")+widgetNames[field]+" for this sentence";
 return '<button class="sentence-widget'+(on?' active':'')+'" data-sentence-widget="'+field+'" aria-pressed="'+on+'" aria-label="'+title+'" title="'+title+'">'+(field==="harakat"?'<span lang="ar" class="harakat-symbol">أَ</span>':field==="dialogueEnglish"?"EN":field==="msa"?"MSA":"Note")+'</button>';
}
function sentenceBubble(m,key){
 const h=sentenceVisible(key,"harakat");
 return '<div class="bubble"><div class="arabic-text" lang="ar" dir="rtl">'+showAr(m.ar,h)+'</div><div class="message-en"'+(sentenceVisible(key,"dialogueEnglish")?'':' hidden')+'>'+esc(m.en)+'</div></div>'+
 (m.msa?'<aside class="comparison-panel sentence-msa"'+(sentenceVisible(key,"msa")?'':' hidden')+'><span>Modern Standard Arabic</span><div lang="ar" dir="rtl" class="comparison-ar">'+showAr(m.msa,h)+'</div></aside>':'')+
 (m.note?'<aside class="comparison-panel sentence-note"'+(sentenceVisible(key,"note")?'':' hidden')+'><span>Dialect note</span><div>'+esc(m.note)+'</div></aside>':'');
}
function sentenceTools(l,m,key){
 return '<div class="bubble-tools">'+audioButton(m.ar,voiceFor(l,m))+starButton(key)+Object.keys(widgetState).filter(f=>state[widgetState[f]]&&(f!=="msa"||m.msa)&&(f!=="note"||m.note)).map(f=>sentenceWidget(f,sentenceVisible(key,f))).join("")+'</div>';
}
function toggleSentenceWidget(field,button){
 if(state.view!=="lessons"||!openThread||lessonTab!=="conversation"||!state[widgetState[field]])return;
 const row=button.closest(".message"),line=Number(row?.dataset.lineIndex);
 const entry=reviewEntries(lesson()).find(e=>e.section===sectionIndex()&&e.line===line);
 if(!row||!entry)return;
 const on=!sentenceVisible(entry.key,field),overrides=sentenceOverrides[field];
 if(on===Boolean(state[field]))overrides.delete(entry.key);else overrides.set(entry.key,on);
 if(field==="harakat"){
  row.querySelector(".arabic-text").textContent=on?entry.message.ar:bare(entry.message.ar);
  const msa=row.querySelector(".comparison-ar");if(msa)msa.textContent=on?entry.message.msa:bare(entry.message.msa);
 }else row.querySelector(field==="dialogueEnglish"?".message-en":field==="msa"?".sentence-msa":".sentence-note").hidden=!on;
 const title=(on?"Hide ":"Show ")+widgetNames[field]+" for this sentence";
 button.classList.toggle("active",on);button.setAttribute("aria-pressed",String(on));button.setAttribute("aria-label",title);button.title=title;
}
function renderLesson(){
 if(!openThread){renderInbox();return}
 const l=lesson(),i=sectionIndex(),s=l.sections[i];
 const heading='<button class="back" data-action="back">'+icon("left")+' Lessons</button><header class="page-header conversation-heading"><h1>'+esc(label(l))+'</h1><div class="settings">'+(lessonTab==="conversation"?toggleButton("dialogueEnglish","English",state.dialogueEnglish):'')+toggleButton("harakat","Harakat",state.harakat)+'</div></header>'+lessonTabs(l);
 if(lessonTab==="review"){main.innerHTML=heading+'<section class="flash-wrap lesson-review" id="lesson-review" aria-label="Review starred sentences"></section>';renderReview(l);return}
 const entries=reviewEntries(l).filter(entry=>entry.section===i);
 main.innerHTML=heading+'<div class="section-select-wrap"><label for="section-select">Sublesson</label><select id="section-select" data-select="section">'+l.sections.map((x,j)=>'<option value="'+j+'" '+(j===i?'selected':'')+'>'+esc(x.title)+(state.completed[completionKey(l,j)]?' ✓':'')+'</option>').join("")+'</select></div>'+lessonPlaybackControls()+'<div class="chat'+(s.kind==="sentences"?' sentence-list':'')+'"'+(s.kind==="sentences"?' aria-label="Supplemental sentences"':'')+'>'+s.lines.map((m,lineIndex)=>{
   const key=entries[lineIndex].key,bubble=sentenceBubble(m,key),tools=sentenceTools(l,m,key);
   if(s.kind==="sentences")return '<article class="message sentence" data-line-index="'+lineIndex+'">'+bubble+tools+'</article>';
   const mine=m.speaker==="me";
   return '<article class="message '+(mine?'mine':'')+'" data-line-index="'+lineIndex+'"><span class="message-label">'+(mine?'Me':esc(partner(l,s)))+'</span>'+bubble+tools+'</article>';
 }).join("")+'</div>'+(l.note?'<p class="chat-note">'+esc(l.note)+'</p>':'')+'<div id="lesson-footer" class="section-footer"></div>';
 renderLessonFooter();
 updateLessonPlaybackUI();
}
function renderLessonFooter(){const f=document.getElementById("lesson-footer");if(!f)return;const l=lesson(),i=sectionIndex(),done=!!state.completed[completionKey(l,i)],first=state.lesson===0&&i===0,last=state.lesson===lessons.length-1&&i===l.sections.length-1;
 f.innerHTML='<button class="btn" data-action="previous" '+(first?'disabled':'')+'>Previous</button><span class="footer-index">'+(i+1)+' / '+l.sections.length+'</span><div class="footer-right"><button class="btn '+(done?'complete':'')+'" data-action="complete" aria-pressed="'+done+'">'+(done?'✓ Completed':'Mark complete')+'</button><button class="btn primary" data-action="'+(last?'to-vocab':'next')+'">'+(last?'Vocabulary':'Next')+'</button></div>';
}
// A vocabulary identity is independent of lesson and collection. Keep distinct meanings.
const vocabWhitespace=x=>String(x).trim().replace(/\s+/g," ");
const vocabNorm=x=>vocabWhitespace(norm(x));
const vocabKey=w=>JSON.stringify([vocabNorm(w.ar),vocabNorm(w.en)]);
const vocabGroups=new Map();
for(const l of lessons)for(const w of [...l.core,...l.supplemental]){
 const key=vocabKey(w);
 if(!vocabGroups.has(key))vocabGroups.set(key,[]);
 vocabGroups.get(key).push(w);
}
// Preserve stars previously saved with collection-specific keys.
state.vocabStars=[...new Set(state.vocabStars.map(key=>{
 try{const parts=JSON.parse(key);if(Array.isArray(parts)&&parts.length===3)return JSON.stringify(parts.slice(1).map(vocabWhitespace))}catch{}
 return key;
}))];
function ratingForKey(key){
 if(Object.prototype.hasOwnProperty.call(state.vocabRatings,key))return state.vocabRatings[key];
 const entries=vocabGroups.get(key)||[];
 // Keep legacy ratings, preferring the Standard rating if both exist.
 const rated=entries.find(w=>w.kind==="core"&&state.ratings[w.id])||entries.find(w=>state.ratings[w.id]);
 return rated?state.ratings[rated.id]:undefined;
}
const ratingFor=w=>ratingForKey(vocabKey(w));
function deckWords(){
 const collections=state.collections.length?state.collections:["standard","extended"],stars=new Set(state.vocabStars),words=new Map();
 for(const l of lessons){
  if(state.lessonFilters.length&&!state.lessonFilters.includes(l.id))continue;
  const candidates=[...(collections.includes("standard")?l.core:[]),...(collections.includes("extended")?l.supplemental:[])];
  for(const w of candidates){
   const key=vocabKey(w);
   if(state.favoritesOnly&&!stars.has(key))continue;
   if(state.strengthFilters.length&&!state.strengthFilters.includes(ratingForKey(key)||"Unrated"))continue;
   if(search.trim()&&!(norm(w.ar+" "+w.en+" "+w.tr+" "+(w.msa||"")).includes(norm(search.trim()))))continue;
   const previous=words.get(key);
   // Prefer the Standard card, but retain a playable variant if available.
   const hasAudio=!!recordingPath(w.ar,"vocab"),previousAudio=previous&&!!recordingPath(previous.ar,"vocab");
   if(!previous||(hasAudio&&!previousAudio)||(hasAudio===previousAudio&&w.kind==="core"&&previous.kind!=="core"))words.set(key,w);
  }
 }
 return [...words.values()];
}
// Shuffle a single stable permutation of identities. Flipping, rating and filtering never reshuffle it.
let shuffleRanks=null;
function cardWords(words=deckWords()){
 if(!state.vocabShuffle)return words;
 if(!shuffleRanks){
  const keys=[...vocabGroups.keys()];
  for(let i=keys.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[keys[i],keys[j]]=[keys[j],keys[i]]}
  shuffleRanks=new Map(keys.map((key,i)=>[key,i]));
 }
 return [...words].sort((a,b)=>shuffleRanks.get(vocabKey(a))-shuffleRanks.get(vocabKey(b)));
}
function vocabStarButton(w){
 const key=vocabKey(w),active=state.vocabStars.includes(key),title=active?"Remove from favorites":"Add to favorites";
 return '<button class="vocab-star'+(active?' active':'')+'" data-vocab-star="'+esc(key)+'" aria-pressed="'+active+'" aria-label="'+title+'" title="'+title+'">'+icon("star")+'</button>';
}
function toggleVocabStar(key,button){
 if(state.view!=="vocabulary"||state.vocabMode!=="flashcards"||!deckWords().some(w=>vocabKey(w)===key))return;
 const active=state.vocabStars.includes(key);
 state.vocabStars=active?state.vocabStars.filter(x=>x!==key):[...state.vocabStars,key];persist();
 if(state.favoritesOnly){
  stopAudio();flipped=false;renderVocabBody();return;
 }
 // Keep the current card face, position and audio intact.
 button.classList.toggle("active",!active);button.setAttribute("aria-pressed",String(!active));
 const title=active?"Add to favorites":"Remove from favorites";button.setAttribute("aria-label",title);button.title=title;
}
function moveVocabCard(delta){
 if(state.view!=="vocabulary"||state.vocabMode!=="flashcards")return;
 const words=cardWords(),next=flashIndex+delta;
 if(next<0||next>=words.length)return;
 flashIndex=next;flipped=false;vocabMsaOpen=false;vocabNoteOpen=false;stopAudio();renderVocabBody();
}
function openVocabCard(key){
 if(state.view!=="vocabulary"||state.vocabMode!=="list"||dialog.open)return;
 const index=cardWords().findIndex(w=>vocabKey(w)===key);
 if(index<0)return;
 stopAudio();state.vocabMode="flashcards";flashIndex=index;flipped=false;vocabMsaOpen=false;vocabNoteOpen=false;persist();renderVocab();scrollTop();
}
function ratings(w){return '<div class="rating" aria-label="Confidence for '+esc(w.en)+'">'+["Weak","Medium","Strong"].map(r=>'<button class="'+r.toLowerCase()+' '+(ratingFor(w)===r?'selected':'')+'" data-rating="'+r+'" data-word="'+esc(vocabKey(w))+'" aria-pressed="'+(ratingFor(w)===r)+'">'+r+'</button>').join("")+'</div>'}
function toolbarButton(action,ico,title,extra=""){return '<button class="toolbar-button" data-action="'+action+'" aria-label="'+esc(title)+'" title="'+esc(title)+'">'+icon(ico)+extra+'</button>'}
function renderVocab(){
 const count=state.collections.length+state.lessonFilters.length+state.strengthFilters.length+Number(state.favoritesOnly);
 main.innerHTML='<header class="page-header vocab-heading"><h1>Vocabulary</h1><div class="toolbar" aria-label="Vocabulary controls">'+toolbarButton("filter","filter","Filter vocabulary",count?'<span class="filter-badge">'+count+'</span>':'')+toolbarButton("audio-sheet","audio","Vocabulary audio")+toolbarButton("mode",state.vocabMode==="list"?"card":"list",state.vocabMode==="list"?"Switch to card view":"Switch to list view")+toolbarButton("settings","gear","Vocabulary settings")+'</div></header><div id="vocab-body"></div>';
 renderVocabBody();
}
function vocabExtra(w){return (state.vocabMsaWidget&&w.msa?'<button class="sentence-widget '+(vocabMsaOpen?"active":"")+'" data-action="vocab-msa" aria-pressed="'+vocabMsaOpen+'">MSA</button>':"")+(state.vocabNotesWidget&&w.note?'<button class="sentence-widget" data-action="vocab-note" aria-pressed="'+vocabNoteOpen+'">Note</button>':"")}
function vocabPanels(w){return (state.vocabMsaWidget&&vocabMsaOpen&&w.msa?'<aside class="comparison-panel vocab-comparison"><span>Modern Standard Arabic</span><div lang="ar" dir="rtl" class="comparison-ar">'+showAr(w.msa)+'</div><div>'+esc(w.msaTr||"")+'</div></aside>':"")+(state.vocabNotesWidget&&vocabNoteOpen&&w.note?'<aside class="comparison-panel vocab-comparison"><span>Dialect note</span><div>'+esc(w.note)+'</div></aside>':"")}
function renderVocabBody(){
 const host=document.getElementById("vocab-body");if(!host)return;const words=state.vocabMode==="flashcards"?cardWords():deckWords();
 if(!words.length){host.innerHTML='<div class="empty">'+(state.favoritesOnly?'No favorite words match your filters.':'No matching words.')+'<button class="btn" data-action="filter">Change filters</button></div>';return}
 if(state.vocabMode==="list"){
  host.innerHTML='<section class="vocab-list" aria-label="Vocabulary list">'+words.map(w=>'<button class="vocab-list-row" data-vocab-key="'+esc(vocabKey(w))+'" title="Double-tap to open card (Shift+Enter)" data-speak="'+esc(w.ar)+'" data-voice="vocab" aria-label="'+esc(w.en)+'; double-tap or press Shift+Enter to open card"><span class="list-en">'+(state.vocabEnglish?esc(w.en):'')+'</span><span class="list-ar" lang="ar" dir="rtl">'+(state.vocabArabic?showAr(w.ar):'')+'</span><span class="list-tr">'+(state.vocabTranslit?esc(w.tr):'')+'</span></button>').join("")+'</section>';
  return;
 }
 flashIndex=Math.max(0,Math.min(words.length-1,flashIndex));const w=words[flashIndex],arFront=state.front==="ar",useAr=flipped?!arFront:arFront;
 host.innerHTML='<div class="flash-wrap"><div class="flash-top"><span>Card '+(flashIndex+1)+' of '+words.length+'</span><button class="chip '+(state.vocabShuffle?'active':'')+'" data-action="shuffle-cards" aria-pressed="'+state.vocabShuffle+'" title="Shuffle vocabulary cards">'+(state.vocabShuffle?'Shuffle on':'Shuffle')+'</button><span class="collection-label">'+(w.kind==="supplemental"?"Extended":"Standard")+'</span></div><button class="flash vocab-flash" data-action="flip" aria-label="Flip vocabulary card">'+(useAr?'<div class="word-ar" lang="ar" dir="rtl">'+showAr(w.ar)+'</div>':'<div class="word-en">'+esc(w.en)+'</div>')+(useAr&&state.vocabTranslit&&w.tr?'<div class="word-tr">'+esc(w.tr)+'</div>':'')+'<span class="flash-hint">'+(flipped?'Tap to see front':'Tap to reveal')+'</span></button><div class="flash-controls"><button class="btn" data-action="card-prev" '+(!flashIndex?'disabled':'')+'>Previous</button><div class="vocab-card-tools">'+audioButton(w.ar)+vocabStarButton(w)+vocabExtra(w)+'</div><button class="btn primary" data-action="card-next" '+(flashIndex===words.length-1?'disabled':'')+'>Next</button></div>'+vocabPanels(w)+'<div class="flash-rating"><span>How well do you know this word?</span>'+ratings(w)+'</div></div>';
}
const chip=(group,value,title,selected)=>'<button class="chip '+(selected?'active':'')+'" data-filter="'+esc(group)+'" data-value="'+esc(value)+'" aria-pressed="'+selected+'">'+esc(title)+'</button>';
function textSizeControl(field,label){
 const id=field+"-slider",value=state[field];
 return '<div class="text-size-control"><label for="'+id+'">'+label+'</label><output id="'+field+'-value" for="'+id+'">'+value+'%</output><input id="'+id+'" type="range" data-text-size="'+field+'" min="100" max="180" step="10" value="'+value+'" aria-valuetext="'+value+'%"><div class="text-size-ends"><span>A</span><span>A</span></div></div>';
}
function renderSheet(){
 const header=title=>'<header class="sheet-head"><h2>'+title+'</h2><button class="toolbar-button" data-action="close-sheet" aria-label="Close">'+icon("close")+'</button></header>';
 if(sheetType==="filter"){
   dialog.innerHTML=header("Filter vocabulary")+'<div class="sheet-content"><label class="search-label" for="word-search">Search</label><input id="word-search" type="search" placeholder="Search English or Arabic" value="'+esc(search)+'"><h3>Collections</h3><div class="chips">'+[["standard","Standard"],["extended","Extended"]].map(([v,t])=>chip("collections",v,t,state.collections.includes(v))).join("")+'</div><h3>Favorites</h3><div class="chips">'+chip("favoritesOnly","true","Favorites only",state.favoritesOnly)+'</div><h3>Lessons</h3><div class="chips">'+lessons.map(l=>chip("lessonFilters",l.id,label(l),state.lessonFilters.includes(l.id))).join("")+'</div><h3>Word strength</h3><div class="chips">'+["Strong","Medium","Weak","Unrated"].map(r=>chip("strengthFilters",r,r,state.strengthFilters.includes(r))).join("")+'</div></div><footer class="sheet-footer"><button class="btn" data-action="clear-filters">Clear all</button><button class="btn primary" data-action="close-sheet">Done · <span id="filtered-count">'+deckWords().length+'</span> words</button></footer>';
 }else if(sheetType==="lesson-settings"){
   dialog.innerHTML=header("Lesson settings")+'<div class="sheet-content"><h3>Conversation text size</h3>'+textSizeControl("lessonTextSize","Text size")+'<div class="lesson-size-preview"><div class="arabic-text" lang="ar" dir="rtl">مَرْحَبَا، كِيفَك؟</div><div class="message-en">Hello, how are you?</div></div><h3>Widgets</h3><p class="muted">Show optional buttons beneath each sentence. MSA and dialect notes are hidden until you tap their buttons.</p><div class="chips">'+toggleButton("harakatWidget","Harakat",state.harakatWidget)+toggleButton("englishWidget","English translation",state.englishWidget)+toggleButton("msaWidget","MSA comparison",state.msaWidget)+toggleButton("notesWidget","Dialect notes",state.notesWidget)+'</div></div><footer class="sheet-footer"><button class="btn primary" data-action="close-sheet">Done</button></footer>';
 }else if(sheetType==="settings"){
   dialog.innerHTML=header("Study options")+'<div class="sheet-content"><h3>Show in list</h3><div class="chips">'+toggleButton("vocabEnglish","English",state.vocabEnglish)+toggleButton("vocabArabic","Arabic",state.vocabArabic)+toggleButton("vocabTranslit","Transliteration",state.vocabTranslit)+'</div><h3>Arabic</h3><div class="chips">'+toggleButton("harakat","Harakat",state.harakat)+'</div><h3>Flashcard widgets</h3><div class="chips">'+toggleButton("vocabMsaWidget","MSA comparison",state.vocabMsaWidget)+toggleButton("vocabNotesWidget","Dialect notes",state.vocabNotesWidget)+'</div><h3>Flashcard front</h3><div class="chips">'+chip("front","ar","Arabic",state.front==="ar")+chip("front","en","English",state.front==="en")+'</div><h3>Vocabulary card text size</h3>'+textSizeControl("vocabTextSize","Card text size")+'<div class="vocab-size-preview"><div class="word-ar" lang="ar" dir="rtl">سَمَك</div><div class="word-tr">samak</div><div class="word-en">fish</div></div></div><footer class="sheet-footer"><button class="btn primary" data-action="close-sheet">Done</button></footer>';
 }else if(sheetType==="audio"){
   const words=deckWords(),available=words.filter(w=>recordingPath(w.ar,"vocab")).length;
   dialog.innerHTML=header("Vocabulary audio")+'<div class="sheet-content"><p class="muted">'+available+' of '+words.length+' selected words have recordings.</p><p id="audio-status">'+(queue.length?'Playing vocabulary…':'Play the filtered words in order, twice per word.')+'</p></div><footer class="sheet-footer"><button class="btn" data-action="stop-queue">Stop</button><button class="btn primary" data-action="start-queue" '+(!available?'disabled':'')+'>Play</button></footer>';
 }
}
function openSheet(type){sheetType=type;renderSheet();if(!dialog.open)dialog.showModal()}
function closeSheet(){if(dialog.open)dialog.close();sheetType=""}
function updateFilterCount(){const target=document.getElementById("filtered-count");if(target)target.textContent=deckWords().length}
function render(){applyTextSizes();renderShell();if(state.view==="vocabulary")renderVocab();else if(state.view==="grammar")renderGrammar();else renderLesson()}
let talking=null,player=null,queue=[],queueIndex=0,queueTimer=null,lessonRun=null;
function recordingPath(ar,voice){
 const english=window.DAMASYR_ENGLISH_AUDIO?.[voice]?.[ar];
 if(english)return "https://jdnass.github.io/MoSA_FAST/audio/elevenlabs/"+english;
 return window.DAMASYR_FAST_AUDIO?.[voice]?.[ar]||(voice==="vocab"?window.DAMASYR_REUSED_VOCAB?.[ar]:null)||null
}
function stopAudio(lessonMessage="Playback stopped."){
 const wasLesson=!!lessonRun;lessonRun=null;
 clearTimeout(queueTimer);queueTimer=null;queue=[];queueIndex=0;
 if(player){const old=player;player=null;old.onended=null;old.onerror=null;old.pause();old.removeAttribute("src");old.load()}
 if(talking)talking.classList.remove("active");talking=null;
 const status=document.getElementById("audio-status");if(status)status.textContent="Playback stopped.";
 if(wasLesson){updateLessonPlaybackUI();const lessonStatus=document.getElementById("lesson-playback-status");if(lessonStatus)lessonStatus.textContent=lessonMessage}
}
function speak(ar,voice,button){
 if(talking===button){stopAudio();return}stopAudio();
 const path=recordingPath(ar,voice);
 if(!path){notify("This ElevenLabs recording has not been generated yet.");return}
 const audio=new Audio(path);player=audio;talking=button;button.classList.add("active");
 audio.onended=()=>{if(player===audio)stopAudio()};
 audio.onerror=()=>{if(player===audio){stopAudio();notify("Could not load this recording. Check your connection.")}};
 audio.play().catch(()=>{if(player===audio){stopAudio();notify("Could not play this recording.")}});
}
function conversationPlaylist(l,scope,currentIndex,language="ar"){
 const selected=scope==="lesson"?l.sections.map((_,i)=>i):[currentIndex];
 return selected.flatMap(section=>l.sections[section].lines.flatMap((m,line)=>{
  const voice=voiceFor(l,m);
  const arabic={section,line,language:"Arabic",path:recordingPath(m.ar,voice)};
  if(language==="ar")return [arabic];
  const english={section,line,language:"English",path:recordingPath(m.en,"en-"+englishVoiceFor(l,m))};
  return language==="ar-en"?[arabic,english]:[english,arabic];
 }));
}
function englishPlaybackReady(l,scope,currentIndex){
 const items=conversationPlaylist(l,scope,currentIndex,"en-ar");
 return items.length>0&&items.filter(item=>item.language==="English").every(item=>!!item.path);
}
function refreshPlaybackLanguage(){
 const select=document.getElementById("lesson-playback-language");
 if(!select)return;
 const ready=englishPlaybackReady(lesson(),state.lessonPlaybackScope,sectionIndex());
 for(const [value,label] of [["en-ar","English → Arabic"],["ar-en","Arabic → English"]]){
  const opt=select.querySelector('option[value="'+value+'"]');
  if(opt){opt.disabled=!ready;opt.textContent=label+(!ready?" (unavailable)":"")}
 }
 select.value=ready?state.lessonPlaybackLanguage:"ar";
}
function updateLessonPlaybackUI(){
 const button=document.getElementById("lesson-playback-button"),select=document.getElementById("lesson-playback-scope"),languageSelect=document.getElementById("lesson-playback-language"),status=document.getElementById("lesson-playback-status");
 if(!button||!select||!status)return;
 const active=lessonRun&&lessonRun.lessonId===lesson().id;
 button.innerHTML=active?icon("stop")+" Stop audio":icon("play")+" Play audio";
 button.setAttribute("aria-pressed",String(!!active));select.disabled=!!active;if(languageSelect)languageSelect.disabled=!!active;
 button.closest(".lesson-playback")?.classList.toggle("is-playing",!!active);
 main.querySelectorAll(".message.playing").forEach(el=>el.classList.remove("playing"));
 if(!active){status.textContent="";return}
 const item=lessonRun.items[lessonRun.index];
 if(!item){status.textContent="";return}
 status.textContent=lesson().sections[item.section].title+" · "+item.language+" · "+(lessonRun.index+1)+" / "+lessonRun.items.length;
 const row=main.querySelector('[data-line-index="'+item.line+'"]');
 if(row&&item.section===sectionIndex())row.classList.add("playing");
}
function startLessonPlayback(){
 if(lessonRun){stopAudio();return}
 if(state.view!=="lessons"||!openThread||lessonTab!=="conversation")return;
 stopAudio();
 const l=lesson(),scope=state.lessonPlaybackScope,language=englishPlaybackReady(l,scope,sectionIndex())?state.lessonPlaybackLanguage:"ar",items=conversationPlaylist(l,scope,sectionIndex(),language);
 if(!items.length){notify("There are no recordings in this selection.");return}
 const missing=items.filter(item=>!item.path).length;
 if(missing){notify(missing+" lesson recording"+(missing===1?" is":"s are")+" unavailable.");return}
 const audio=new Audio(),run={lessonId:l.id,scope,items,index:0};player=audio;lessonRun=run;
 const step=()=>{
  if(player!==audio||lessonRun!==run)return;
  if(run.index>=run.items.length){stopAudio("Playback complete.");return}
  const item=run.items[run.index];
  if(sectionIndex()!==item.section){state.sections[l.id]=item.section;persist();renderLesson();scrollTop()}else updateLessonPlaybackUI();
  const row=main.querySelector('[data-line-index="'+item.line+'"]');
  if(row){const bounds=row.getBoundingClientRect();if(bounds.bottom>window.innerHeight-72||bounds.top<180)row.scrollIntoView({behavior:"smooth",block:"center"})}
  audio.src=item.path;
  audio.play().catch(()=>{if(player===audio){stopAudio("Playback interrupted.");notify("Could not play this lesson recording.")}});
 };
 audio.onended=()=>{if(player===audio&&lessonRun===run){run.index++;queueTimer=setTimeout(step,450)}};
 audio.onerror=()=>{if(player===audio){stopAudio("Playback interrupted.");notify("Could not load a lesson recording. Check your connection.")}};
 step();
}
function startQueue(){
 stopAudio();queue=deckWords().filter(w=>recordingPath(w.ar,"vocab")).flatMap(w=>[w,w]);
 if(!queue.length){notify("No recordings available for the selected words.");return}
 const audio=new Audio();player=audio;
 const step=()=>{if(player!==audio)return;if(queueIndex>=queue.length){stopAudio();const s=document.getElementById("audio-status");if(s)s.textContent="Playback complete.";return}
   const w=queue[queueIndex],status=document.getElementById("audio-status");if(status)status.textContent="Playing "+(Math.floor(queueIndex/2)+1)+" / "+(queue.length/2)+" · "+w.en;
   audio.src=recordingPath(w.ar,"vocab");audio.play().catch(()=>{if(player===audio){stopAudio();notify("Could not play vocabulary audio.")}});
 };
 audio.onended=()=>{if(player===audio){queueIndex++;queueTimer=setTimeout(step,650)}};
 audio.onerror=()=>{if(player===audio){stopAudio();notify("A recording could not be loaded.")}};
 step();
}
document.addEventListener("click",ev=>{
 const b=ev.target.closest("button,a[data-view]");if(!b||b.disabled)return;const d=b.dataset;
 if(d.view){ev.preventDefault();selectView(d.view);return}
 if(d.lesson!==undefined){selectLesson(Number(d.lesson));return}
 if(d.toggle){const k=d.toggle;if(!Object.prototype.hasOwnProperty.call(defaults,k))return;
  if(["vocabArabic","vocabEnglish","vocabTranslit"].includes(k)&&state[k]&&["vocabArabic","vocabEnglish","vocabTranslit"].filter(x=>state[x]).length===1){notify("Keep at least one vocabulary field visible.");return}
  if(state.view==="lessons"&&lessonTab==="review")stopAudio();
  state[k]=!state[k];
  if(k==="harakat"||k==="harakatWidget")sentenceOverrides.harakat.clear();
  if(k==="dialogueEnglish"||k==="englishWidget")sentenceOverrides.dialogueEnglish.clear();
  if(k==="msaWidget")sentenceOverrides.msa.clear();
  if(k==="notesWidget")sentenceOverrides.note.clear();
  persist();render();if(sheetType)renderSheet();return
 }
 if(d.filter){
  if(d.filter==="front")state.front=d.value;
  else if(d.filter==="favoritesOnly")state.favoritesOnly=!state.favoritesOnly;
  else if(["collections","lessonFilters","strengthFilters"].includes(d.filter)){const values=state[d.filter];state[d.filter]=values.includes(d.value)?values.filter(v=>v!==d.value):[...values,d.value]}
  else return;
  flashIndex=0;flipped=false;vocabMsaOpen=false;vocabNoteOpen=false;persist();renderVocab();renderSheet();return
 }
 if(d.sentenceWidget){toggleSentenceWidget(d.sentenceWidget,b);return}
 if(d.reviewStar){toggleReviewStar(d.reviewStar,b);return}
 if(d.vocabStar){toggleVocabStar(d.vocabStar,b);return}
 if(d.speak){
  if(b.classList.contains("vocab-list-row")){if(handleVocabTap(b,ev))return;if(!recordingPath(d.speak,d.voice||"vocab"))return;}
  speak(d.speak,d.voice||"vocab",b);return
 }
 if(d.rating){state.vocabRatings[d.word]=ratingForKey(d.word)===d.rating?null:d.rating;persist();renderVocabBody();return}
 switch(d.action){
 case "back":stopAudio();openThread=false;lessonTab="conversation";reviewStep=0;renderInbox();scrollTop();break;
 case "lesson-conversation":selectLessonTab("conversation");break;
 case "lesson-review":selectLessonTab("review");break;
 case "review-flip":if(ignoreReviewClick){ignoreReviewClick=false;break}moveReview(reviewStep%2?-1:1);break;
 case "review-prev":moveReview(-1);break;
 case "review-next":moveReview(1);break;
 case "previous":prevNext(-1);break;case "next":prevNext(1);break;case "complete":toggleComplete();break;case "to-vocab":selectView("vocabulary");break;
 case "filter":openSheet("filter");break;case "settings":openSheet("settings");break;case "lesson-settings":openSheet("lesson-settings");break;case "audio-sheet":openSheet("audio");break;
 case "close-sheet":closeSheet();break;
 case "clear-filters":state.collections=[];state.lessonFilters=[];state.strengthFilters=[];state.favoritesOnly=false;search="";flashIndex=0;flipped=false;vocabMsaOpen=false;vocabNoteOpen=false;persist();renderVocab();renderSheet();break;
 case "mode":stopAudio();state.vocabMode=state.vocabMode==="list"?"flashcards":"list";flashIndex=0;flipped=false;vocabMsaOpen=false;vocabNoteOpen=false;persist();renderVocab();break;
 case "vocab-msa":vocabMsaOpen=!vocabMsaOpen;renderVocabBody();break;
 case "vocab-note":vocabNoteOpen=!vocabNoteOpen;renderVocabBody();break;
 case "flip":flipped=!flipped;renderVocabBody();break;
 case "shuffle-cards":stopAudio();state.vocabShuffle=!state.vocabShuffle;shuffleRanks=null;flashIndex=0;flipped=false;vocabMsaOpen=false;vocabNoteOpen=false;persist();renderVocabBody();break;
 case "card-prev":moveVocabCard(-1);break;
 case "card-next":moveVocabCard(1);break;
 case "start-queue":startQueue();break;case "stop-queue":stopAudio();break;
 case "lesson-playback":startLessonPlayback();break;
 }
});
// Two quick taps/clicks on the same visible row open its card. A single tap still plays audio.
let lastVocabTap=null,vocabTapStart=null,vocabSwipe=null,suppressVocabClick=false;
function handleVocabTap(row,ev){
 if(ev.detail===0){lastVocabTap=null;return false} // Keyboard activation remains audio.
 const now=performance.now(),previous=lastVocabTap;
 // Ignore a held press as a candidate for either tap, while retaining single-press audio.
 if(vocabTapStart?.row===row&&now-vocabTapStart.time>400){lastVocabTap=null;vocabTapStart=null;return false}
 vocabTapStart=null;
 if(previous?.row===row&&now-previous.time<=400){
  lastVocabTap=null;openVocabCard(row.dataset.vocabKey);return true;
 }
 lastVocabTap={row,time:now};return false;
}
document.addEventListener("pointerdown",ev=>{
 suppressVocabClick=false;
 if(!ev.isPrimary||ev.button!==0){lastVocabTap=null;vocabTapStart=null;vocabSwipe=null;return}
 const row=ev.target.closest?.(".vocab-list-row");
 vocabTapStart=row?{row,time:performance.now()}:null;
 if(!row)lastVocabTap=null;
 const card=ev.target.closest?.("button.vocab-flash");
 vocabSwipe=card?{id:ev.pointerId,card,x:ev.clientX,y:ev.clientY}:null;
 if(card){try{card.setPointerCapture(ev.pointerId)}catch{}}
});
document.addEventListener("pointercancel",ev=>{
 lastVocabTap=null;vocabTapStart=null;
 if(vocabSwipe?.id===ev.pointerId)vocabSwipe=null;
});
window.addEventListener("scroll",()=>{lastVocabTap=null},{capture:true,passive:true});
window.addEventListener("blur",()=>{lastVocabTap=null;vocabTapStart=null;vocabSwipe=null});
document.addEventListener("pointerup",ev=>{
 if(vocabSwipe?.id!==ev.pointerId)return;
 const swipe=vocabSwipe;vocabSwipe=null;
 const dx=ev.clientX-swipe.x,dy=ev.clientY-swipe.y;
 if(swipe.card.isConnected&&Math.abs(dx)>=45&&Math.abs(dx)>Math.abs(dy)*1.2){
  suppressVocabClick=true;moveVocabCard(dx>0?1:-1);
 }
});
document.addEventListener("click",ev=>{
 // A swipe must not also flip the newly rendered card.
 if(!suppressVocabClick||ev.detail===0)return;
 suppressVocabClick=false;ev.preventDefault();ev.stopImmediatePropagation();
},true);
main.addEventListener("keydown",ev=>{
 const row=ev.target.closest?.(".vocab-list-row");
 if(row&&ev.key==="Enter"&&ev.shiftKey){ev.preventDefault();openVocabCard(row.dataset.vocabKey)}
 const card=ev.target.closest?.(".vocab-flash");
 if(card&&!dialog.open&&["ArrowLeft","ArrowRight"].includes(ev.key)){ev.preventDefault();moveVocabCard(ev.key==="ArrowRight"?1:-1);document.querySelector(".vocab-flash")?.focus({preventScroll:true})}
});
// Swipes only affect the review card; vertical scrolling remains native.
main.addEventListener("pointerdown",ev=>{
 const card=ev.target.closest(".review-flash");
 if(!card||!ev.isPrimary||ev.button!==0)return;
 ignoreReviewClick=false;reviewPointer={id:ev.pointerId,x:ev.clientX,y:ev.clientY};
 try{card.setPointerCapture(ev.pointerId)}catch{}
});
main.addEventListener("pointerup",ev=>{
 if(!reviewPointer||reviewPointer.id!==ev.pointerId)return;
 const dx=ev.clientX-reviewPointer.x,dy=ev.clientY-reviewPointer.y;reviewPointer=null;
 if(Math.abs(dx)<45||Math.abs(dx)<=Math.abs(dy)*1.2)return;
 ignoreReviewClick=true;moveReview(dx>0?1:-1,dx>0);
});
main.addEventListener("pointercancel",()=>{reviewPointer=null;ignoreReviewClick=false});
document.addEventListener("keydown",ev=>{
 if(state.view!=="lessons"||!openThread||lessonTab!=="review"||dialog.open||!["ArrowLeft","ArrowRight"].includes(ev.key))return;
 if(ev.target.closest?.("input,select,textarea,[contenteditable]"))return;
 ev.preventDefault();moveReview(ev.key==="ArrowRight"?1:-1);
});
dialog.addEventListener("close",()=>{sheetType=""});
dialog.addEventListener("click",ev=>{if(ev.target===dialog){const r=dialog.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom)closeSheet()}});
document.addEventListener("change",ev=>{
 if(ev.target.dataset.select==="section")selectSection(Number(ev.target.value));
 if(ev.target.dataset.select==="lesson-playback-scope"&&["sublesson","lesson"].includes(ev.target.value)&&!lessonRun){state.lessonPlaybackScope=ev.target.value;persist();refreshPlaybackLanguage();const status=document.getElementById("lesson-playback-status");if(status)status.textContent=""}
});
document.addEventListener("change",ev=>{
 if(ev.target.dataset.select==="lesson-playback-language"&&!lessonRun&&["ar","en-ar","ar-en"].includes(ev.target.value)){
  state.lessonPlaybackLanguage=ev.target.value;persist();
  const status=document.getElementById("lesson-playback-status");if(status)status.textContent="";
 }
});
document.addEventListener("input",ev=>{
 if(ev.target.id==="word-search"){search=ev.target.value;flashIndex=0;flipped=false;vocabMsaOpen=false;vocabNoteOpen=false;renderVocabBody();updateFilterCount();return}
 const field=ev.target.dataset.textSize;
 if(!["lessonTextSize","vocabTextSize"].includes(field))return;
 state[field]=textSize(ev.target.value);applyTextSizes();persist();
 const value=state[field]+"%";ev.target.setAttribute("aria-valuetext",value);
 const output=document.getElementById(field+"-value");if(output)output.textContent=value;
});
if(location.hash==="#vocabulary")state.view="vocabulary";
if(location.hash==="#grammar")state.view="grammar";
render();
