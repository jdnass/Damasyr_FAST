"use strict";
// Grammar has independent local study preferences; the existing FAST study state is untouched.
const grammarBook=window.DAMASYR_GRAMMAR;
const grammarKey="damasyr-fast-grammar-v1";
let grammarPrefs={done:[],saved:[],harakat:true,finalMarks:true,translit:true,last:null};
try{const p=JSON.parse(localStorage.getItem(grammarKey)||"{}");if(p&&typeof p==="object")grammarPrefs={...grammarPrefs,...p}}catch{}
for(const k of ["done","saved"])grammarPrefs[k]=Array.isArray(grammarPrefs[k])?[...new Set(grammarPrefs[k].filter(n=>grammarBook.chapters.some(c=>c.id===n)))]:[];
let grammarChapter=null,grammarPart=null,grammarQuery="",grammarSavedOnly=false,grammarMode="read",grammarPractice=Object.create(null);
function grammarPersist(){try{localStorage.setItem(grammarKey,JSON.stringify(grammarPrefs))}catch{}}
function grammarReset(){grammarChapter=null;grammarPart=null;grammarQuery="";grammarSavedOnly=false;grammarMode="read"}
function grammarPartFor(id){return grammarBook.parts.find(p=>id>=p.start&&id<=p.end)}
function grammarCurrent(){return grammarBook.chapters.find(c=>c.id===grammarChapter)}
function grammarAr(s,full=false){
 if(full)return esc(s);
 if(!grammarPrefs.harakat)return esc(bare(s));
 if(!grammarPrefs.finalMarks)return esc(String(s).replace(/[\u064b-\u0650\u0652]+(?=[\s.,،؛؟!؟:\/]|$)/gu,""));
 return esc(s);
}
function grammarToggle(name,label,on){return '<button class="setting '+(on?'active':'')+'" data-grammar-pref="'+name+'" aria-pressed="'+on+'">'+esc(label)+'</button>'}
function grammarProgress(done,total){return '<div class="grammar-progress" role="progressbar" aria-label="Chapters completed" aria-valuemin="0" aria-valuemax="'+total+'" aria-valuenow="'+done+'"><span style="width:'+Math.round(done/Math.max(total,1)*100)+'%"></span></div>'}
function grammarChapterList(cs){
 return cs.length?'<div class="thread-list grammar-chapter-list">'+cs.map(c=>{const p=grammarPartFor(c.id);return '<button class="thread grammar-chapter-row" data-grammar-chapter="'+c.id+'"><span class="grammar-number '+(grammarPrefs.done.includes(c.id)?'finished':'')+'">'+(grammarPrefs.done.includes(c.id)?'✓':c.id)+'</span><span class="grammar-row-copy"><span>'+esc(c.title)+'</span><span class="grammar-row-ar" lang="ar" dir="rtl">'+grammarAr(c.ar)+'</span></span><span class="grammar-row-end">'+(grammarPrefs.saved.includes(c.id)?'<span class="grammar-small-star" aria-label="Bookmarked">★</span>':'')+icon("right")+'</span></button>'}).join("")+'</div>':'<div class="grammar-empty">No chapters match. Try another search or clear the bookmark filter.</div>';
}
function grammarResults(){
 const node=document.getElementById("grammar-results");if(!node)return;
 const q=norm(grammarQuery.trim());
 const found=grammarBook.chapters.filter(c=>(!grammarSavedOnly||grammarPrefs.saved.includes(c.id))&&(!q||norm([c.title,c.ar,c.overview,...c.rules,c.mistake,...c.examples.flat(),...(c.reference?.rows.flat()||[])].join(" ")).includes(q)));
 if(q||grammarSavedOnly){node.innerHTML='<div class="grammar-list-label">'+found.length+' chapter'+(found.length===1?'':'s')+'</div>'+grammarChapterList(found);return}
 node.innerHTML='<div class="thread-list grammar-parts">'+grammarBook.parts.map((p,i)=>{
   const total=p.end-p.start+1,done=grammarPrefs.done.filter(x=>x>=p.start&&x<=p.end).length;
   return '<button class="thread grammar-part-row" data-grammar-part="'+i+'"><span class="thread-icon '+p.color+' grammar-part-symbol"><span lang="ar">'+p.icon+'</span></span><span class="grammar-row-copy"><span>'+esc(p.title)+'</span><small>'+esc(p.subtitle)+'</small><small class="grammar-part-count">'+(done?done+' / '+total+' completed':total+' chapters')+'</small></span><span class="thread-chevron">'+icon("right")+'</span></button>';
 }).join("")+'</div>';
}
function renderGrammar(){
 if(grammarChapter!==null&&grammarCurrent()){renderGrammarChapter();return}
 if(grammarPart!==null&&grammarBook.parts[grammarPart]){
   const p=grammarBook.parts[grammarPart],cs=grammarBook.chapters.filter(c=>c.id>=p.start&&c.id<=p.end),done=cs.filter(c=>grammarPrefs.done.includes(c.id)).length;
   main.innerHTML='<button class="back" data-grammar-action="home">'+icon("left")+' Grammar</button><header class="page-header grammar-heading"><div><div class="grammar-eyebrow">Part '+(grammarPart+1)+'</div><h1>'+esc(p.title)+'</h1><div class="grammar-subtitle" lang="ar" dir="rtl">'+grammarAr(p.ar)+'</div></div><span class="thread-icon '+p.color+' grammar-part-symbol">'+p.icon+'</span></header><section class="grammar-summary"><div class="grammar-summary-top"><strong>'+done+' of '+cs.length+' chapters complete</strong></div>'+grammarProgress(done,cs.length)+'</section>'+grammarChapterList(cs);
   return;
 }
 const done=grammarPrefs.done.length,total=grammarBook.chapters.length;
 const last=grammarBook.chapters.find(c=>c.id===grammarPrefs.last),next=last&&!grammarPrefs.done.includes(last.id)?last:grammarBook.chapters.find(c=>!grammarPrefs.done.includes(c.id));
 main.innerHTML='<header class="page-header grammar-heading"><div><h1>Grammar</h1><div class="grammar-subtitle">Damascene Arabic · الْقَوَاعِد</div></div></header><section class="grammar-summary"><div class="grammar-summary-top"><div><strong>Your progress</strong><div class="grammar-muted">'+done+' of '+total+' chapters complete</div></div><strong class="grammar-percent">'+Math.round(done/total*100)+'%</strong></div>'+grammarProgress(done,total)+(next?'<button class="btn primary grammar-continue" data-grammar-chapter="'+next.id+'">'+(last?'Continue':'Start learning')+' · '+esc(next.title)+icon("right")+'</button>':'<p>All chapters complete. Reopen any chapter to review.</p>')+'</section><div class="grammar-searchbar"><label class="grammar-search-label"><span aria-hidden="true">⌕</span><input type="search" id="grammar-search" placeholder="Search grammar topics" aria-label="Search grammar topics" value="'+esc(grammarQuery)+'" autocomplete="off"></label><button class="grammar-bookmarks '+(grammarSavedOnly?'active':'')+'" data-grammar-action="saved-only" aria-pressed="'+grammarSavedOnly+'" aria-label="Show bookmarked chapters" title="Bookmarked chapters">'+icon("star")+'<span>Saved</span></button></div><div id="grammar-results"></div>';
 grammarResults();
}
function grammarCell(s){return '<td'+(/[\u0600-\u06ff]/.test(s)?' class="grammar-table-ar" dir="auto" lang="ar"':'')+'>'+grammarAr(s)+'</td>'}
function grammarReference(c){
 if(!c.reference)return "";
 return '<section class="grammar-section"><h2>Reference table</h2><div class="grammar-table-wrap" tabindex="0" aria-label="Scrollable reference table"><table class="grammar-table"><thead><tr>'+c.reference.head.map(h=>'<th scope="col">'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+c.reference.rows.map(r=>'<tr>'+r.map(grammarCell).join("")+'</tr>').join("")+'</tbody></table></div></section>';
}
function grammarExamples(c){
 return '<section class="grammar-section"><h2>Worked examples</h2>'+'<div class="grammar-examples">'+c.examples.map(e=>'<article class="grammar-example"><div class="grammar-ar" dir="rtl" lang="ar">'+grammarAr(e[0])+'</div>'+(grammarPrefs.translit?'<div class="grammar-translit">'+esc(e[1])+'</div>':'')+'<div class="grammar-translation">'+esc(e[2])+'</div><div class="grammar-analysis-note">'+esc(e[3])+'</div></article>').join("")+'</div></section>';
}
function grammarContext(c){
 const x=c.context;if(!x)return "";const li=lessons.findIndex(l=>l.id===x.lesson);if(li<0)return "";
 const l=lessons[li],si=l.sections.findIndex(s=>s.title===x.section);if(si<0)return "";
 const m=l.sections[si].lines.find(m=>m.ar===x.ar&&m.en===x.en);if(!m)return "";
 const voice=voiceFor(l,m),has=!!recordingPath(m.ar,voice);
 return '<section class="grammar-section"><h2>FAST in context</h2><div class="grammar-context"><div class="grammar-context-source">'+esc(label(l))+' · '+esc(x.section)+'</div><div class="grammar-ar" lang="ar" dir="rtl">'+grammarAr(m.ar)+'</div><p>'+esc(m.en)+'</p><div class="grammar-analysis-note">'+esc(x.note)+'</div><div class="grammar-context-actions"><button class="btn" data-grammar-context="'+c.id+'">Open conversation '+icon("right")+'</button>'+(has?audioButton(m.ar,voice):'')+'</div></div></section>';
}
function grammarRead(c){
 return '<section class="grammar-section grammar-overview"><h2>Overview</h2><p>'+esc(c.overview)+'</p><h2>How it works</h2><ol class="grammar-rules">'+c.rules.map(r=>'<li>'+esc(r)+'</li>').join("")+'</ol></section>'+grammarReference(c)+grammarExamples(c)+'<section class="grammar-section grammar-watch"><h2>Common mistake</h2><p>'+esc(c.mistake)+'</p></section>'+grammarContext(c)+'<button class="btn primary grammar-practice-start" data-grammar-action="practice">Practice this chapter '+icon("right")+'</button>';
}
function grammarPracticeFor(c){return grammarPractice[c.id]||(grammarPractice[c.id]={answers:{},reveals:[],selected:[],arrangement:null})}
function grammarOptions(c,i){const q=c.quiz[i],opts=[q[1],q[2],q[3]],offset=(c.id+i)%3;return opts.slice(offset).concat(opts.slice(0,offset))}
function grammarSentence(c){
 const e=c.examples.find(e=>!e[0].includes("/")&&e[0].trim().split(/\s+/).length>=3);
 if(!e)return null;
 const tokens=e[0].trim().split(/\s+/);
 let order=tokens.map((_,i)=>i).sort((a,b)=>((a*17+c.id*11)%tokens.length)-((b*17+c.id*11)%tokens.length)||a-b).reverse();if(order.every((v,i)=>v===i))order.reverse();return {tokens,e,order};
}
function grammarPracticeHTML(c){
 const p=grammarPracticeFor(c),count=Object.keys(p.answers).length,score=c.quiz.filter((q,i)=>p.answers[i]===q[1]).length;
 const quizzes=c.quiz.map((q,i)=>'<section class="grammar-section grammar-question"><div class="grammar-question-index">Question '+(i+1)+'</div><h2>'+esc(q[0])+'</h2><div class="grammar-options">'+grammarOptions(c,i).map((opt,j)=>{
   const answered=p.answers[i]!==undefined,correct=answered&&opt===q[1],wrong=answered&&p.answers[i]===opt&&!correct;
   return '<button class="grammar-option '+(correct?'correct':wrong?'incorrect':'')+'" data-grammar-quiz="'+i+'" data-grammar-option="'+j+'" '+(answered?'disabled':'')+'><span dir="auto">'+esc(opt)+'</span>'+(correct?'<span aria-label="Correct">✓</span>':wrong?'<span aria-label="Incorrect">✕</span>':'')+'</button>';
 }).join("")+'</div>'+(p.answers[i]!==undefined?'<div class="grammar-feedback '+(p.answers[i]===q[1]?'correct':'incorrect')+'" role="status"><strong>'+(p.answers[i]===q[1]?'Correct!':'Not quite.')+'</strong> '+esc(q[4])+'</div>':'')+'</section>').join("");
 const s=grammarSentence(c);
 const arrange=s?'<section class="grammar-section grammar-arrange"><h2>Sentence construction</h2><p>Recreate this exact worked example in Arabic. Other word orders may also be valid.</p><strong>'+esc(s.e[2])+'</strong><div class="grammar-token-target" lang="ar" dir="rtl">'+(p.selected.length?p.selected.map(i=>'<button class="grammar-token selected" data-grammar-unpick="'+i+'">'+esc(s.tokens[i])+'</button>').join(""):'<span class="grammar-muted" dir="ltr">Tap words below to build the sentence.</span>')+'</div><div class="grammar-token-bank" dir="rtl" lang="ar">'+s.order.filter(i=>!p.selected.includes(i)).map(i=>'<button class="grammar-token" data-grammar-pick="'+i+'">'+esc(s.tokens[i])+'</button>').join("")+'</div><div class="grammar-arrange-controls"><button class="btn" data-grammar-action="arrange-clear">Clear</button><button class="btn primary" data-grammar-action="arrange-check" '+(p.selected.length!==s.tokens.length?'disabled':'')+'>Check</button></div>'+(p.arrangement===null?'':'<div role="status" class="grammar-feedback '+(p.arrangement?'correct':'incorrect')+'">'+(p.arrangement?'Correct!':'Expected: <span lang="ar" dir="rtl">'+esc(s.e[0])+'</span>')+'</div>')+'</section>':'';
 return '<div class="grammar-practice-status"><strong>Knowledge check</strong><span>'+count+' of '+c.quiz.length+' answered'+(count===c.quiz.length?' · '+score+'/'+c.quiz.length+' correct':'')+'</span></div>'+quizzes+arrange+'<section class="grammar-section"><h2>Translation practice</h2><p>Try saying each example in Arabic before revealing the answer.</p>'+c.examples.map((e,i)=>'<div class="grammar-translation-card"><strong>'+esc(e[2])+'</strong>'+(p.reveals.includes(i)?'<div class="grammar-ar" lang="ar" dir="rtl">'+grammarAr(e[0],true)+'</div>'+(grammarPrefs.translit?'<div class="grammar-translit">'+esc(e[1])+'</div>':'')+'<div class="grammar-analysis-note">'+esc(e[3])+'</div>':'')+'<button class="btn" data-grammar-reveal="'+i+'" aria-expanded="'+p.reveals.includes(i)+'">'+(p.reveals.includes(i)?'Hide answer':'Reveal answer')+'</button></div>').join("")+'</section><button class="btn grammar-retry" data-grammar-action="retry">Reset practice</button>';
}
function grammarPracticeRefresh(){
 const pane=document.getElementById("grammar-chapter-content");if(pane)pane.innerHTML=grammarPracticeHTML(grammarCurrent());
}
function renderGrammarChapter(){
 const c=grammarCurrent(),p=grammarPartFor(c.id),bookmarked=grammarPrefs.saved.includes(c.id),done=grammarPrefs.done.includes(c.id);
 main.innerHTML='<button class="back" data-grammar-action="part-back">'+icon("left")+' '+esc(p.title)+'</button><header class="page-header grammar-heading grammar-detail-heading"><div><div class="grammar-eyebrow">Chapter '+c.id+' of '+grammarBook.chapters.length+'</div><h1>'+esc(c.title)+'</h1><div class="grammar-title-ar" lang="ar" dir="rtl">'+grammarAr(c.ar)+'</div></div><button class="grammar-bookmark '+(bookmarked?'active':'')+'" data-grammar-action="bookmark" aria-label="'+(bookmarked?'Remove bookmark':'Bookmark chapter')+'" aria-pressed="'+bookmarked+'">'+icon("star")+'</button></header><div class="settings grammar-settings">'+grammarToggle("harakat","Harakat",grammarPrefs.harakat)+grammarToggle("translit","Transliteration",grammarPrefs.translit)+'</div><div class="grammar-setting-note">Harakat reflect spoken vowels rather than MSA case endings. Knowledge checks retain the written vowels.</div><div class="lesson-tabs" role="group" aria-label="Grammar study mode"><button class="lesson-tab '+(grammarMode==="read"?'active':'')+'" data-grammar-action="read" aria-pressed="'+(grammarMode==="read")+'">Textbook</button><button class="lesson-tab '+(grammarMode==="practice"?'active':'')+'" data-grammar-action="practice" aria-pressed="'+(grammarMode==="practice")+'">Practice</button></div><div id="grammar-chapter-content">'+(grammarMode==="practice"?grammarPracticeHTML(c):grammarRead(c))+'</div><footer class="grammar-footer"><div class="grammar-complete-row"><button class="btn '+(done?'':'primary')+'" data-grammar-action="complete" aria-pressed="'+done+'">'+(done?'✓ Completed · Mark incomplete':'Mark chapter complete')+'</button></div><div class="grammar-prev-next"><button class="btn" data-grammar-chapter="'+(c.id-1)+'" '+(c.id===1?'disabled':'')+'>'+icon("left")+' Previous</button><button class="btn" data-grammar-chapter="'+(c.id+1)+'" '+(c.id===grammarBook.chapters.length?'disabled':'')+'>Next '+icon("right")+'</button></div></footer>';
}
function grammarOpen(id){
 const c=grammarBook.chapters.find(c=>c.id===id);if(!c)return;
 stopAudio();grammarChapter=id;grammarPart=grammarBook.parts.indexOf(grammarPartFor(id));grammarMode="read";grammarPrefs.last=id;grammarPersist();renderGrammar();scrollTop();
}
document.addEventListener("input",ev=>{if(state.view==="grammar"&&ev.target.id==="grammar-search"){grammarQuery=ev.target.value;grammarResults()}});
document.addEventListener("click",ev=>{
 if(state.view!=="grammar")return;
 const b=ev.target.closest("button");if(!b||b.disabled)return;const d=b.dataset;
 if(d.grammarChapter!==undefined){grammarOpen(Number(d.grammarChapter));return}
 if(d.grammarPart!==undefined){grammarPart=Number(d.grammarPart);grammarChapter=null;renderGrammar();scrollTop();return}
 if(d.grammarPref&&["harakat","translit","finalMarks"].includes(d.grammarPref)){
   grammarPrefs[d.grammarPref]=!grammarPrefs[d.grammarPref];grammarPersist();stopAudio();renderGrammar();return;
 }
 const c=grammarCurrent();
 if(d.grammarContext!==undefined&&c){
   const x=c.context;if(!x)return "";const li=lessons.findIndex(l=>l.id===x.lesson);
   if(li>=0){const si=lessons[li].sections.findIndex(s=>s.title===x.section);if(si>=0)state.sections[lessons[li].id]=si;selectLesson(li)}
   return;
 }
 if(c&&grammarMode==="practice"){
   const p=grammarPracticeFor(c);
   if(d.grammarQuiz!==undefined){const i=Number(d.grammarQuiz),j=Number(d.grammarOption);if(c.quiz[i]&&p.answers[i]===undefined){p.answers[i]=grammarOptions(c,i)[j];grammarPracticeRefresh()}return}
   if(d.grammarReveal!==undefined){const i=Number(d.grammarReveal);p.reveals=p.reveals.includes(i)?p.reveals.filter(n=>n!==i):[...p.reveals,i];grammarPracticeRefresh();return}
   if(d.grammarPick!==undefined){const i=Number(d.grammarPick);if(!p.selected.includes(i))p.selected.push(i);p.arrangement=null;grammarPracticeRefresh();return}
   if(d.grammarUnpick!==undefined){p.selected=p.selected.filter(i=>i!==Number(d.grammarUnpick));p.arrangement=null;grammarPracticeRefresh();return}
   if(d.grammarAction==="arrange-clear"){p.selected=[];p.arrangement=null;grammarPracticeRefresh();return}
   if(d.grammarAction==="arrange-check"){const s=grammarSentence(c);p.arrangement=!!s&&p.selected.map(i=>s.tokens[i]).join(" ")===s.tokens.join(" ");grammarPracticeRefresh();return}
   if(d.grammarAction==="retry"){delete grammarPractice[c.id];grammarPracticeRefresh();return}
 }
 switch(d.grammarAction){
 case "home":stopAudio();grammarReset();renderGrammar();scrollTop();break;
 case "part-back":stopAudio();grammarChapter=null;grammarMode="read";renderGrammar();scrollTop();break;
 case "saved-only":grammarSavedOnly=!grammarSavedOnly;renderGrammar();break;
 case "bookmark":if(c){grammarPrefs.saved=grammarPrefs.saved.includes(c.id)?grammarPrefs.saved.filter(i=>i!==c.id):[...grammarPrefs.saved,c.id];grammarPersist();renderGrammar()}break;
 case "complete":if(c){grammarPrefs.done=grammarPrefs.done.includes(c.id)?grammarPrefs.done.filter(i=>i!==c.id):[...grammarPrefs.done,c.id];grammarPersist();renderGrammar()}break;
 case "read":case "practice":if(c){stopAudio();grammarMode=d.grammarAction;renderGrammar();scrollTop()}break;
 }
});

