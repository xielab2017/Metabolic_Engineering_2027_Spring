import {courseStorage} from './course-storage.js';
import {classEvents} from './classroom-events.js';
import {classroomUrl} from './classroom-entry.js';
import {createLearningTutor,markTutorActivity} from './learning-tutor.js';
import {mountFocusLesson} from './focus-lesson.js';
import {flipCard,cardsOf,mountFlipCards,legacyActivity,recordObservation} from './learning-cards.js';
import {assignmentCards} from './assignment-cards.js';
import {readerShell,mountReader,chapterFromHash} from './week-reader.js';
import {academyHome,mountFaculty,mountProjection} from './academy.js?v=2.0.0-enrol3';
import {mountMembraneLens} from './membrane-lens.js';
import {openDispatch} from './dispatch.js';
import {chapterShell,mountChapter} from './chapter-studio.js';
import {createStore,entryFor,recordAnswer,startRelearn,completeAction,summary} from './state.js';
import {chooseLanguage,translate,textOf} from './i18n.js';
import {numericMode,gradeNumeric,shuffledIndices} from './grading.js';
import {mountSimulators} from './simulators.js';

const $=s=>document.querySelector(s);
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const storage=courseStorage();
const store=createStore(storage,window);
let lang=chooseLanguage(storage,navigator),curriculum,practice=[],exercises=[],zhLab=[],allQuestions=[],cleanupSim=null;
let selftestIds=null,activeAssignment=new URLSearchParams(location.search).get('assignment'),labTab='bank',labSelected=null,markedVisit=false;
let labFilters={week:new URLSearchParams(location.search).get('week')||'',chapter:'',level:'',type:'',status:'',search:''};
let hintUsed={};let currentObjectUrl=null;let missions=[],cleanupExperience=null,renderEpoch=0,experienceModule,pendingFactorySnapshot=null;
let chapters=[],plates=[],readerRows=[],readerPlates=[],chapterController=null,readerController=null;
const page=document.body.dataset.page,week=Number(document.body.dataset.week);
const t=(key,p)=>translate(lang,key,p),v=x=>textOf(x,lang),b=(zh,en)=>lang==='zh'?zh:en;
const state=()=>store.get();
const tutor=createLearningTutor({store,context:()=>{
  const active=page==='lab'?allQuestions.find(q=>q.id===labSelected):null;
  const currentWeek=week||active?.week||Number(labFilters.week)||state().lastWeek||1;
  return {week:currentWeek,chapter:active?.chapter||state().sims[currentWeek]?.reader?.chapter,lang};
}});
const sendClassEvent = (page==='week'||page==='lab') ? classEvents() : () => {};
document.addEventListener('classroom-progress-offline',()=>toast(b('本机已保留作答，班级活动记录暂未同步。','Your work is saved on this device. Class activity could not be synced.')));
function savePractice(q, correct, details) {
  recordAnswer(store,q,correct,details);
  void sendClassEvent('practice',Number(q.week));
}
const coreQs=n=>practice.filter(q=>q.level==='core'&&(!n||q.week===n));
function toast(message){const el=document.createElement('div');el.className='toast';el.setAttribute('role','status');el.textContent=message;$('#toast-host').replaceChildren(el);setTimeout(()=>el.remove(),4500);}
function download(name,data,type='application/json'){const blob=new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
const badge=(label,cls='')=>`<span class="badge ${cls}">${h(label)}</span>`;
function questionUrl(q){return `${q.id.startsWith('w')?'week'+q.week+'.html':'lab.html?question='+encodeURIComponent(q.id)}#q-${encodeURIComponent(q.id)}`;}
function sourceText(q){return typeof q.source==='string'?q.source:q.source?.label||[q.source?.book,q.source?.chapter,q.source?.section].filter(Boolean).join(' · ');}
function statusLabel(q){return q.status==='pending'?t('pending'):t(entryFor(state(),q).status);}
function makeHeader(){
  $('#header').innerHTML=`<div class="container header-inner"><a href="index.html" class="brand"><span class="brand-mark" aria-hidden="true">f</span><span><strong>FluxLab <span style="font-size:.72em;color:#91e4ce">V2.0.0</span></strong><small>METABOLIC ENGINEERING STUDIO</small></span></a><nav class="global-nav" aria-label="${h(b('主导航','Main navigation'))}"><a href="index.html" class="${page==='home'?'current':''}">${t('home')}</a><a href="${h(classroomUrl())}">${b('我的班级','My class')}</a><a href="index.html#faculty">${b('授课准备','For instructors')}</a><a href="lab.html" class="${page==='lab'?'current':''}">${t('lab')}</a><a href="https://xielab2017.github.io/Metabolic_Engineering_2027_Spring/">${t('course')}</a></nav><div class="header-actions">${page==='week'?'<button type="button" data-projector></button>':''}<button type="button" data-tutor-launch></button><span class="header-note">SUAT / XIE LAB<br>SPRING 2027</span><div class="language-switch" aria-label="Language"><button type="button" data-language="zh" aria-pressed="${lang==='zh'}">中文</button><button type="button" data-language="en" aria-pressed="${lang==='en'}">EN</button></div></div></div>`;
  document.querySelectorAll('[data-language]').forEach(btn=>btn.onclick=()=>{
    const y=scrollY;lang=btn.dataset.language;
    try{storage?.setItem('me2027-lang',lang);}catch{}
    store.update(s=>{s.prefs.lang=lang;});
    render();requestAnimationFrame(()=>window.scrollTo({top:y,behavior:'instant'}));
  });
}
function makeFooter(){
  $('#footer').innerHTML=`<div class="container footer-inner"><div><strong>FLUXLAB COMPANION V2.0.0</strong> / SUAT · Xie Lab<br>${h(b('先预测，再操作，用证据修正设计。','Predict, explore, and revise the design with evidence.'))}</div><div class="toolbar"><span>${t('localOnly')}</span><button class="small ghost" data-export>${t('export')}</button><button class="small ghost" data-import>${t('import')}</button><input class="sr-only" type="file" accept="application/json,.json" id="progress-file" aria-label="${t('import')}"></div></div>`;
  document.querySelectorAll('[data-export]').forEach(el=>el.onclick=()=>download('fluxlab-progress-v8.json',store.export()));
  document.querySelectorAll('[data-import]').forEach(el=>el.onclick=()=>$('#progress-file').click());
  $('#progress-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>2_000_000)throw Error('size');const data=JSON.parse(await file.text());store.import(data);toast(t('importSuccess'));}catch{toast(t('importError'));}e.target.value='';};
}
function storeNotice(){return `${!store.available()?`<div class="notice warn" role="status">${t('storage')}</div>`:''}${location.protocol==='file:'?`<div class="notice error">${t('fileOnly')}</div>`:''}`;}
function statsHTML(qs){const x=summary(state(),qs);const done=x.mastered+x.corrected,pct=x.total?100*done/x.total:0;return `<div class="stats" data-stats><div class="stat"><div><b>${done}<span class="muted small"> / ${x.total}</span></b><small>${t('progress')}</small></div><div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div></div><div class="stat"><b>${x.mastered}</b><small>${t('mastered')}</small></div><div class="stat"><b>${x.corrected}</b><small>${t('corrected')}</small></div><div class="stat open"><b>${x.open}</b><small>${t('open')}</small></div></div>`;}
function updateStats(){const el=$('[data-stats]');if(el){const box=document.createElement('div');box.innerHTML=statsHTML(coreQs(page==='week'?week:0));el.replaceWith(box.firstElementChild);}if(!store.available()&&!$('[data-storage-warning]')){const n=document.createElement('div');n.className='notice warn';n.dataset.storageWarning='true';n.textContent=t('storage');$('#main').prepend(n);}}
function wrongList(qs=allQuestions){const s=state(),set=new Set(qs.map(q=>q.id));const entries=Object.entries(s.loop).filter(([id,e])=>set.has(id)&&e.status==='open'&&e.everWrong);return entries.length?entries.map(([id,e])=>{const q=allQuestions.find(q=>q.id===id);return `<div class="wrong-item">${badge('W'+q.week,'amber')}<a href="${questionUrl(q)}">${h(v(q.title)||id)}<small>${h(v(q.wrongFeedback?.tag)||v(q.stem).slice(0,80))}</small></a><span class="small muted">${t('open')}</span></div>`;}).join(''):`<p class="muted">${t('noWrong')}</p>`;}
// The scheduled assessment reviews prior weeks, so its reading pair is mapped by theme.
const quizReadings={2:[[2,1],[3,0]],3:[[4,1],[5,1]],4:[[6,2],[7,5]],6:[[8,5],[9,6]],7:[[12,1],[14,9]]};
function quizKnowledge(quiz){
  return `<div class="quiz-reading-cards" data-quiz-reading="${quiz.week}">${quizReadings[quiz.week].map(([ch,i])=>
    flipCard(cardsOf(readerRows.find(r=>r.chapter===ch))[i],'quiz-'+quiz.week+'-'+ch,lang)).join('')}</div>`;
}
function courseRecords(){return `  <section class="two-col" style="margin-top:34px"><div class="panel"><span class="eyebrow">02 / DELIVERABLES</span><h2 style="margin-top:9px">${t('milestones')}</h2>${curriculum.assignments.map(a=>`<div class="milestone-row">${badge(a.id)}<div><strong>${h(v(a.title))}</strong><p class="muted small">W${a.release} → W${a.due}</p></div></div>`).join('')}</div><div class="panel"><span class="eyebrow">03 / RETURN TO THE EVIDENCE</span><h2 style="margin-top:9px">${t('review')}</h2><div id="home-wrong">${wrongList()}</div><div class="actions"><a class="button ghost small" href="lab.html">${t('lab')} →</a><button class="small ghost" data-export>${t('export')}</button></div></div></section>
  <section class="section-head"><div><span class="eyebrow">COURSE CONTEXT</span><h2>${t('teacherQuiz')}</h2></div><p>${t('quizNote')}</p></section><div class="panel">${curriculum.quizSchedule.map(x=>`<div class="milestone-row">${badge('W'+x.week,'muted')}<span>${h(v(x.topic))}<small class="muted"> · ${h(v(x.duration))}</small></span></div>${quizKnowledge(x)}`).join('')}</div>`;}
function sceneSummary(n){const lessons=(missions.weeks||missions||[]).filter(x=>!n||x.week===n);let completed=0,total=0;for(const lesson of lessons){const progress=state().sims[lesson.week]?.factory?.progress||{};for(const m of lesson.missions){total++;if(m.steps.every(step=>(progress[m.id]||[]).includes(step.id)))completed++;}}return {mastered:completed,corrected:0,total};}
let facultyWeek=2;
const chapterAssignments=['A1','A2','A3','A3','A3','A4','A5','TEAM'];
function homeHTML(){
  return storeNotice()+academyHome({lang,chapters,readerRows,curriculum,last:Math.min(8,Math.max(1,state().lastWeek||1)),
    missionCount:sceneSummary(),recordHTML:statsHTML(coreQs())+courseRecords()});
}
function bindDispatch(){
  const launch=()=>{
    const existing=document.querySelector('.dispatch-dialog[open]');
    if(existing)return;
    openDispatch({lang,download,read:()=>state().sims[1]?.dispatch,
      write:record=>store.update(s=>{s.sims[1]={...s.sims[1],dispatch:record};})});
  };
  document.querySelectorAll('[data-play-dispatch]').forEach(button=>button.onclick=launch);
}
function mountAcademy(){
  mountFaculty({lang,chapters,readerRows,selected:facultyWeek,onSelect:n=>{facultyWeek=n;}});
  const tour=$('#factory-tour');
  tour.ontoggle=async()=>{if(tour.open&&!cleanupExperience)await mountHomeExperience();};
}
function weekHTML() {
  const old=legacyWeekHTML();
  const nav=old.indexOf('<nav class="section-nav"'), end=old.lastIndexOf('<nav class="page-nav">');
  const chapter=chapters.find(row=>row.week===week), plate=plates.find(row=>row.week===week);
  const field=missions.find(row=>row.week===week);
  const plan=curriculum.weeks.find(row=>row.id===week);
  const reading=readerShell(readerRows.filter(r=>r.week===week),plan,readerPlates,lang,state().sims[week]?.reader||{},location.hash);
  return old.slice(0,old.indexOf('<div class="week-heading">'))+chapterShell(chapter,plate,lang,plan,'<section id="focus-lesson"></section>'+reading)+
    (week===1?`<button type="button" class="academy-primary week-dispatch" data-play-dispatch>${b('挑战发酵排产','Play batch dispatch')} ↗</button>`:'')+
    `<details class="chapter-field" id="chapter-field"><summary class="field-entry">
       <span class="field-entry-meta">${b('三维现场','3D field lab')}</span><span class="field-entry-title">${h(v(field.title))}</span>
       <span class="field-entry-question">${h(v(field.missions[0].goal))}</span><span class="field-entry-arrow" aria-hidden="true">↗</span>
     </summary><section id="factory-experience" aria-label="${h(v(field.title))}"></section></details>
     <details class="reference-library" id="reference-library"><summary><span>${b('教材、定量工具、练习与作业工作台','Readings, quantitative tools, practice & assignment workbenches')}</span></summary>`+
    old.slice(nav,end)+'</details>'+old.slice(end);
}
async function mountWeeklyChapter() {
  const epoch=renderEpoch,host=$('#chapter-studio');
  const module=week<=4 ? await import('./chapter-early.js') : await import('./chapter-late.js');
  if(epoch!==renderEpoch || !host.isConnected) return;
  const aid=chapterAssignments[week-1];
  chapterController=mountChapter(host,{
    chapter:chapters.find(row=>row.week===week),plate:plates.find(row=>row.week===week),lang,
    mountStage:module.mountEarlyStage || module.mountLateStage,
    initial:state().sims[week]?.chapterStudio,
    readDecision:()=>state().bench[aid]?.chapterDecisions?.[week],
    writeDecision:record=>store.update(s=>{
      const bench=s.bench[aid]||{};
      s.bench[aid]={...bench,chapterDecisions:{...bench.chapterDecisions,[week]:record}};
    }),
    write:record=>store.update(s=>{s.sims[week]={...s.sims[week],chapterStudio:record};}),
    saveEvidence:saveChapterEvidence
  });
}
async function experience(){return experienceModule||(experienceModule=import('./experience.js'));}
function openReference(id='explore'){
  const target=document.getElementById(id);
  if(!target)return;
  const library=target.closest('#reference-library');
  if(library)library.open=true;
  location.hash=id;
  target.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});
}
// The outlet link is a single-use viewpoint. Reloads then restore the learner's own camera and timing.
let openOutlet=week===1&&new URLSearchParams(location.search).get('tour')==='outlet';
async function mountExperience(){
  const epoch=renderEpoch,host=$('#factory-experience');
  try{
    const module=await experience();
    if(epoch!==renderEpoch||!host.isConnected)return;
    const lesson=missions.find(row=>row.week===week);
    cleanupExperience=module.mountFactoryExperience(host,{
      week,lang,data:missions,mountLens:mountMembraneLens,chapter:chapters.find(row=>row.week===week),plate:plates.find(row=>row.week===week),
      read:()=>{
        const saved=pendingFactorySnapshot||state().sims[week]?.factory;
        pendingFactorySnapshot=null;
        if(!openOutlet)return saved;
        openOutlet=false;
        const url=new URL(location.href);url.searchParams.delete('tour');history.replaceState(null,'',url);
        return {...saved,cameraPose:null,selected:'product',activePanel:'knowledge',
          params:{...lesson.missions[0].startState,...saved?.params,view:'cell',phase:saved?.params?.phase??24,
            running:false,isolate:null}};
      },
      write:value=>store.update(s=>{s.sims[week]={...s.sims[week],factory:value};}),
      onAction:(action,target)=>onAction(action,target),onOpenReference:openReference,
      onEvidence:entry=>{
        const aid=chapterAssignments[week-1];
        store.update(s=>{const prev=s.bench[aid]||{};s.bench[aid]={...prev,simulationEvidence:[...(prev.simulationEvidence||[]),{...entry,week}]};});
      }
    });
  }catch(error){
    host.innerHTML=`<div class="notice error">${h(b('现场场景加载失败，可继续使用教材与工具箱。','The scene could not load. Readings and tools are available below.'))}</div>`;
    console.error(error);
  }
}
async function mountHomeExperience(){const epoch=renderEpoch,host=$('#home-factory-stage');try{const module=await experience();if(epoch!==renderEpoch||!host.isConnected)return;cleanupExperience=module.mountFactoryPreview(host,{lang,week:1,onEnter:()=>{location.href='week1.html';}});}catch(error){host.innerHTML=`<img src="./assets/gen-fermenter-hall.jpg" alt="${h(b('AI 工业车间教学仿真图，非真实照片','AI teaching simulation of a plant, not a real photograph'))}" style="width:100%;height:100%;object-fit:cover;opacity:.5">`;console.error(error);}}
function weekNav(){return `<nav class="week-nav" aria-label="${t('weeks')}">${curriculum.weeks.map(w=>`<a href="week${w.id}.html" class="${w.id===week?'current':''}" ${w.id===week?'aria-current="page"':''}><b>W${w.id}</b><span>${h(v(w.title))}</span></a>`).join('')}</nav>`;}
function sectionHead(n,title,subtitle=''){return `<div class="section-head"><div><span class="eyebrow">${n}</span><h2>${h(title)}</h2></div>${subtitle?`<p>${h(subtitle)}</p>`:''}</div>`;}
function legacyWeekHTML(){const w=curriculum.weeks.find(x=>x.id===week);return `${storeNotice()}<div class="breadcrumb"><a href="index.html">${t('home')}</a><span>/</span><span>W${week}</span></div>${weekNav()}<div class="week-heading"><div><span class="eyebrow">WEEK ${String(week).padStart(2,'0')} / ${w.date} · ${t('schedule')}</span><h1>${h(v(w.title))}</h1><p>${h(v(w.intro))}</p></div><span class="week-badge" aria-hidden="true">${String(week).padStart(2,'0')}</span></div><nav class="section-nav" aria-label="${h(b('周内导航','Within this week'))}">${[['reading',t('reading')],['explore',t('explore')],['practice',t('practice')],['workbench',t('workbench')],['review',t('review')]].map(([id,label])=>`<a href="#${id}">${label}</a>`).join('')}</nav><div id="relearn-banner-host"></div>
  <section class="question-hero"><div><span class="eyebrow">THE SCIENTIFIC QUESTION</span><h2>${h(v(w.question))}</h2><p class="muted">${h(v(w.coreSummary))}</p></div><div><span class="eyebrow">LEARNING OUTCOMES</span><ul>${w.goals.map(g=>`<li>${h(v(g))}</li>`).join('')}</ul></div></section>
  <section class="lesson-section" id="reading">${sectionHead('01 / PREPARE',t('reading'))}<div class="two-col"><div class="panel"><h3>${b('阅读定位','Reading map')}</h3><div class="reading-list">${w.readings.map(r=>`<a class="reading-link" href="../${encodeURI(r.path)}">${badge(r.book.toUpperCase(),'muted')}<span>${h(v(r.label))}<small>${h(typeof r.sections==='object'?v(r.sections):r.sections)}</small></span><span aria-hidden="true">↗</span></a>`).join('')}</div><p class="muted small" style="margin-top:14px">${h(b('中英文教材按主题对应，章号并非逐章对译。','The two texts are mapped by topic; their chapter numbers are not parallel translations.'))}</p></div><div><h3>${b('用案例约束判断','Ground the decision in a case')}</h3>${w.caseCards.map(c=>`<article class="panel case-card" style="margin-bottom:12px"><h3>${h(v(c.title))}</h3><p class="small">${h(v(c.body))}</p><div class="source">${t('source')}: ${h(c.source)}</div></article>`).join('')}</div></div></section>
  <section class="lesson-section" id="explore">${sectionHead('02 / PREDICT → EXPLORE',t('explore'),b('先记录预测，再调参、比较与解释。','Record a prediction before changing parameters, comparing outcomes and explaining.'))}<div id="prediction-gate"></div><div id="simulator-host" class="sim-host"></div><details id="notes-w${week}" class="panel notes-panel" style="margin-top:18px"><summary>${t('notes')} · W${week}</summary><p>${h(v(w.coreSummary))}</p><ul>${w.goals.map(g=>`<li>${h(v(g))}</li>`).join('')}</ul><p>${h(v(w.extensionSummary))}</p><p>${t('notesAction')}</p></details></section>
  <section class="lesson-section" id="practice">${sectionHead('03 / INTERPRET',t('practice'),t('practiceNote'))}<div id="practice-host"></div></section>
  <section class="lesson-section" id="workbench">${sectionHead('04 / DESIGN',t('workbench'),t('ownWork'))}<div id="workbench-host"></div></section>
  <section class="lesson-section" id="review">${sectionHead('05 / RECALL',t('review'))}${statsHTML(coreQs(week))}<div class="actions"><button class="primary" id="selftest">${t('selftest')}</button><button id="all-practice" class="ghost">${t('showAll')}</button><a href="lab.html?week=${week}" class="button ghost">${t('lab')} →</a></div><div class="review-grid">${w.caseCards.map(c=>`<details class="flashcard"><summary>${h(v(c.title))}</summary><p>${h(v(c.body))}</p></details>`).join('')}<details class="flashcard"><summary>${h(v(w.question))}</summary><p>${h(v(w.coreSummary))}</p></details></div><div class="panel" id="week-wrong">${wrongList(allQuestions.filter(q=>q.week===week))}</div></section>
  <section class="lesson-section">${sectionHead('R / REPRODUCE',t('downloads'))}${materialsHTML()}</section><nav class="page-nav">${week>1?`<a class="button ghost" href="week${week-1}.html">← ${t('prev')}</a>`:'<span></span>'}${week<8?`<a class="button primary" href="week${week+1}.html">${t('next')} →</a>`:`<a class="button primary" href="index.html">${t('home')} →</a>`}</nav>`;}
function materialsHTML(){return `<div class="two-col"><div class="panel materials-list"><h3>A4 / ${b('简化模型与 R','Toy model & R')}</h3><p class="muted small">${h(b('确定性教学模型；比较基线与底物摄取受限情形，不代表实测菌株。','A deterministic teaching model comparing a baseline with restricted substrate uptake, not a measured strain.'))}</p><a href="materials/FluxLab-R-materials.zip" download>${b('下载完整可运行 R 材料包','Download the complete runnable R bundle')} · ZIP</a><a href="materials/a4-model/model.json">${b('模型边界与参数','Model boundary and parameters')} · JSON</a><a href="materials/a4-model/run.R" download>${b('A4 脚本（需材料包配套文件）','A4 script (requires the companion files)')} · R</a><a href="materials/README.md">${b('材料说明与运行方法','Material guide and commands')}</a></div><div class="panel materials-list"><h3>W3 + W7 / ${b('读图与证据','Plots & evidence')}</h3><p class="muted small">${h(b('数据为明确标注的教学模拟，不用于推断真实生物机制。','Data are explicitly simulated for teaching; they do not establish a biological mechanism.'))}</p><a href="materials/w3-resource/run.R" download>W3 · ${b('辅因子账本 R 练习','Cofactor-ledger R exercise')}</a><a href="materials/w7-evidence/run.R" download>W7 · ${b('丰度与证据 R 练习','Abundance-and-evidence R exercise')}</a></div></div>`;}
function saveReader(update) {
  store.update(s=>{
    const lesson=s.sims[week]??={};
    const reader=lesson.reader??={};
    update(reader);
  });
}
function saveChapterEvidence(entry) {
  const aid=chapterAssignments[week-1];
  const added=recordObservation(store,aid,entry);
  if(added&&activeAssignment===aid)mountWorkbench();
  return added;
}
function mountWeek(){
  readerController=mountReader($('#week-reader'),{
    rows:readerRows.filter(r=>r.week===week),lang,
    onSelect:n=>saveReader(r=>{r.chapter=n;}),
    onReveal:(n,open)=>{
      if(Boolean(state().sims[week]?.reader?.revealed?.[n])!==open)saveReader(r=>{(r.revealed??={})[n]=open;});
    }
  });
  $('[data-open-focus-lesson]').onclick=event=>{event.preventDefault();$('#focus-lesson [data-focus-do=open]')?.click();};
  mountFocusLesson($('#focus-lesson'),{week,lang,store,rows:readerRows,plates:readerPlates,onHandoff:aid=>{activeAssignment=aid;mountWorkbench();}});
  const w=curriculum.weeks.find(x=>x.id===week);
  mountWeeklyChapter().catch(error=>{console.error(error);const host=$('[data-chapter-stage]');if(host)host.textContent=b('章节场景加载失败，请刷新。','The chapter scene could not load. Reload to retry.');});
  const field=$('#chapter-field');
  if(openOutlet)field.open=true;
  let fieldMounted=false;
  const toggleField=()=>{if(field.open&&!fieldMounted){fieldMounted=true;mountExperience();}};
  field.addEventListener('toggle',toggleField);toggleField();
  mountGate();renderPractice();mountWorkbench();
  $(`#notes-w${week}`).addEventListener('toggle',e=>{if(e.target.open)onAction('notes',`notes-w${week}`);});
  $('#selftest').onclick=()=>{selftestIds=shuffledIndices(coreQs(week).length).slice(0,3).map(i=>coreQs(week)[i].id);store.update(s=>{for(const id of selftestIds){const entry=s.loop[id];if(entry?.phase==='done')Object.assign(entry,{phase:'ask',selectedChoice:null,reason:'',choiceOrder:shuffledIndices(practice.find(q=>q.id===id).options.length,entry.choiceOrder)});}});renderPractice();$('#practice').scrollIntoView();};
  $('#all-practice').onclick=()=>{selftestIds=null;renderPractice();$('#practice').scrollIntoView();};
  renderRelearnBanner();
  if(!markedVisit){markedVisit=true;void sendClassEvent('visit',week);store.update(s=>{s.visits[week]=Date.now();s.lastWeek=week;});}
}
function mountGate(){const host=$('#prediction-gate'),saved=state().gates[week];
  if(saved?.submitted){host.innerHTML=`<div class="gate-saved"><div><strong>${t('gateSaved')}</strong><p class="muted">${h(saved.reason)}</p></div>${badge(b('预测已记录','Prediction recorded'))}</div>`;mountSims();return;}
  host.innerHTML=`<form class="panel gate" id="prediction-form"><div><span class="eyebrow">BEFORE THE EXPERIMENT</span><h3 style="margin-top:12px">${t('gateTitle')}</h3><p class="muted">${t('gateBody')}</p></div><div><fieldset style="border:0;padding:0;margin:0"><legend class="small">${t('gateChoice')}</legend><div class="prediction-options">${['increase','tradeoff','uncertain'].map(x=>`<label><input type="radio" name="prediction" value="${x}" required>${t(x)}</label>`).join('')}</div></fieldset><label for="week-prediction">${t('reason')}</label><textarea id="week-prediction" rows="2" maxlength="2000" required placeholder="${t('reasonPlaceholder')}">${h(saved?.reason||'')}</textarea><div class="actions"><button class="primary">${t('gateSubmit')} →</button></div></div></form>`;
  $('#week-prediction').oninput=e=>store.update(s=>{s.gates[week]={...s.gates[week],reason:e.target.value};});
  $('#prediction-form').onsubmit=e=>{e.preventDefault();const reason=$('#week-prediction').value.trim(),choice=new FormData(e.target).get('prediction');if(!reason||!choice){toast(t('required'));return;}store.update(s=>{s.gates[week]={submitted:true,reason,choice,at:Date.now()};});mountGate();highlightHash();};
}
function mountSims(){cleanupSim?.();const host=$('#simulator-host');host.innerHTML='';cleanupSim=mountSimulators(host,{week,lang,read:(key,fallback)=>state().sims[week]?.[key]??fallback,write:(key,value)=>store.update(s=>{s.sims[week]={...s.sims[week],[key]:value};}),onAction,onDesign:data=>{
    const aid=data.assignment||curriculum.weeks.find(w=>w.id===week).assignmentIds.find(id=>id!=='TEAM');if(!aid)return;
    store.update(s=>{const old=s.bench[aid]||{},fields={...old.fields};
      if(aid==='A2'){const draft=`${data.strategy||''} · ${data.intensity||''} · ${data.timing||''}`;fields.interventions=[fields.interventions,draft].filter(Boolean).join('\n');}
      if(aid==='A5'){const free=['ai1','ai2','ai3'].find(k=>!fields[k]?.trim());if(free)fields[free]=[data.claim,data.audit,data.decision,data.reason].filter(Boolean).join('\n');}
      s.bench[aid]={...old,fields,simulationDesign:data};
    });activeAssignment=aid;mountWorkbench();toast(b('设计草稿已带入工作台，请补充证据、对照与失败标准。','Draft carried into the workbench. Add evidence, controls and failure criteria.'));
  }});}
function onAction(action,target){const done=completeAction(store,week,target,action);if(done.length){toast(t('relearnDone'));renderRelearnBanner();document.querySelectorAll('.question-card').forEach(card=>{if(done.includes(card.dataset.qid)){const q=allQuestions.find(x=>x.id===card.dataset.qid);if(q)paintQuestion(card,q);}});}}
function renderRelearnBanner(){const host=$('#relearn-banner-host');if(!host)return;const tasks=Object.entries(state().relearn).filter(([,x])=>x.week===week);host.innerHTML=tasks.map(([id,x])=>`<div class="relearn-banner"><span>${h(id)} · ${x.completedAt?t('relearnDone'):t('locked')}<small class="muted"> · ${h(x.target)} / ${h(x.action)}</small></span><a class="button small" href="${h(x.returnUrl||'index.html')}">${t('return')} →</a></div>`).join('');}
function renderPractice(){const host=$('#practice-host');if(!host)return;const pool=practice.filter(q=>q.week===week&&(!selftestIds||selftestIds.includes(q.id)));const core=pool.filter(q=>q.level==='core'),extension=pool.filter(q=>q.level!=='core');host.innerHTML=`${selftestIds?`<p class="notice">${h(b('自测入口与原题共用同一学习记录。','Recall practice shares the original question’s learning record.'))}</p>`:''}<div class="quiz-grid" id="core-questions"></div>${extension.length?`<details class="extension-block"><summary>${t('extension')} · ${extension.length}</summary><div class="quiz-grid" id="extension-questions" style="margin-top:16px"></div></details>`:''}`;core.forEach(q=>mountQuestion($('#core-questions'),q));extension.forEach(q=>mountQuestion($('#extension-questions'),q));}
function patchQuestion(q,patch){store.update(s=>{s.loop[q.id]={...entryFor(s,q),title:v(q.title),week:q.week,src:q.id.startsWith('EN')?'lab-en':'week'+q.week,...patch};});}
function questionReferences(q){let html='';if(q.answer?.value!==undefined)html+=`<p><strong>${h(b('参考结果','Reference result'))}:</strong> ${h(q.answer.display?v(q.answer.display):typeof q.answer.value==='object'?v(q.answer.value):q.answer.value)} ${h(q.answer.unit||'')}</p>`;if(v(q.explanation))html+=`<p>${h(v(q.explanation))}</p>`;for(const [field,key] of [['steps','steps'],['referencePoints','revealed'],['rubric','rubric']])if(q[field]?.length)html+=`<strong>${t(key)}</strong><ol>${q[field].map(s=>`<li>${h(v(s))}</li>`).join('')}</ol>`;return html||`<p>${h(v(q.stem))}</p>`;}
function mountQuestion(host,q){const card=document.createElement('article');card.className='question-card';card.id='q-'+q.id;card.dataset.qid=q.id;host.append(card);paintQuestion(card,q);}
function questionKnowledge(q){
  const lesson=readerRows.find(row=>row.chapter===q.chapter);
  const card=lesson&&cardsOf(lesson)[lesson.questionCards[q.id]];
  return card?`<div class="knowledge-help">${flipCard(card,'question-'+q.id,lang)}</div>`:'';
}
function assignmentKnowledge(id,field){
  const [chapter,index]=assignmentCards[id][field];
  const card=cardsOf(readerRows.find(r=>r.chapter===chapter))[index];
  return `<div class="assignment-card-slot">${flipCard(card,'assignment-'+id+'-'+field,lang)}</div>`;
}
function paintQuestion(card,q){let e=entryFor(state(),q);const choice=q.kind==='choice'&&q.options?.length;const mode=q.kind==='calc'?numericMode(q.answer):null;const isOpen=!choice&&!mode;const head=`<div class="question-meta"><span>${h(q.id)} · W${q.week} / ${h(t(q.type||q.kind))}</span>${badge(statusLabel(q),e.status==='open'?'amber':q.level==='extension'?'muted':'')}</div><div class="question-stem">${h(v(q.stem))}</div>${q.notice?`<div class="notice warn">${h(v(q.notice))}</div>`:''}${questionKnowledge(q)}`;const source=`<div class="source">${t('source')}: ${h(sourceText(q))}</div>`;
  if(q.status==='pending'){card.innerHTML=head+`<div class="notice warn">${t('pending')}: ${h(v(q.pendingReason)||b('答案尚待科学复核。','The solution awaits scientific review.'))}</div>`+source;return;}
  if(e.phase==='done'){card.innerHTML=head+`<div class="feedback"><strong>${e.status==='corrected'?t('corrected'):t('mastered')}</strong><div class="reference-list">${questionReferences(q)}</div></div>`+source;return;}
  if(['wrongfb','relearn'].includes(e.phase)){card.innerHTML=head+`<div class="feedback wrong"><strong>${t('incorrect')}</strong><p>${h(v(q.wrongFeedback?.tag)||b('边界、单位或证据需要检查','Review the boundary, units or evidence'))}</p><p>${h(v(q.wrongFeedback?.text)||b('回到对应知识点比较你的判断。','Revisit the linked concept and compare your judgment.'))}</p><div class="actions"><button class="primary" data-relearn>${e.phase==='relearn'?t('locked'):t('relearn')} →</button><button type="button" class="ghost small" data-tutor-launch data-tutor-question="${h(q.id)}" data-for-week="${q.week}">${b('看这道题的推荐选读','Find a reading for this question')}</button></div><aside class="tutor-delivery" data-tutor-delivery="${h(q.id)}" hidden aria-live="polite"></aside></div>`+source;card.querySelector('[data-relearn]').onclick=()=>{
    const target=q.relearn||{week:q.week,target:'notes-w'+q.week,action:'notes'};const copy={...q,relearn:target};startRelearn(store,copy,questionUrl(q));location.href=`week${target.week}.html?relearn=${encodeURIComponent(q.id)}#${encodeURIComponent(target.target)}`;
  };return;}
  if(e.phase==='reveal'){
    const total=q.steps?.length||0,shown=state().lab.stepsShown?.[q.id]||0,walking=q.kind==='worked'&&shown<total;
    const ref=walking?`<strong>${t('steps')} · ${shown}/${total}</strong><ol>${q.steps.slice(0,shown).map(s=>`<li>${h(v(s))}</li>`).join('')}</ol><button class="small" data-next-step>${b('展开下一步','Reveal next step')} →</button>`:questionReferences(q);
    card.innerHTML=head+`<div class="feedback"><strong>${t('revealed')}</strong><div class="reference-list">${ref}</div></div>${walking?'':`<p class="small muted">${t('selfRate')}</p><div class="actions">${['yes','part','no'].map(key=>`<button data-rate="${key}" class="${key==='yes'?'primary':''}">${t(key)}</button>`).join('')}</div>`}`+source;
    const next=card.querySelector('[data-next-step]');if(next)next.onclick=()=>{store.update(s=>{s.lab.stepsShown={...s.lab.stepsShown,[q.id]:shown+1};});paintQuestion(card,q);};
    card.querySelectorAll('[data-rate]').forEach(btn=>btn.onclick=()=>{savePractice(q,btn.dataset.rate==='yes',{selfRating:btn.dataset.rate});paintQuestion(card,q);refreshWrong();});return;
  }
  let order=e.choiceOrder;if(choice&&!Array.isArray(order)){order=e.phase==='retest'?shuffledIndices(q.options.length,e.previousOrder||Array.from({length:q.options.length},(_,i)=>i)):q.options.map((_,i)=>i);patchQuestion(q,{choiceOrder:order});}
  const hints=q.hints||[],used=hintUsed[q.id]??state().lab.hintUsed?.[q.id]??0;
  let body=choice?`<div class="option-list" role="group" aria-label="${h(v(q.title))}">${order.map((index,i)=>`<button class="option ${e.selectedChoice===index?'selected':''}" data-choice="${index}" aria-pressed="${e.selectedChoice===index}"><span>${String.fromCharCode(65+i)}</span><span>${h(v(q.options[index]))}</span></button>`).join('')}</div><label>${t('reason')}<textarea data-reason rows="2" placeholder="${t('reasonPlaceholder')}" maxlength="3000">${h(e.reason||'')}</textarea></label>`:`<label>${t('answer')} ${mode?`<span class="muted small">(${h(q.answer.unit||'')})</span>`:''}<textarea data-answer rows="${mode?'2':'5'}" placeholder="${mode?t('single'):t('answerPlaceholder')}" maxlength="15000">${h(e.answerDraft ?? state().en?.[q.id]?.draft ?? state().lab.answers?.['ans_'+q.id] ?? state().lab.answers?.['ans-'+q.id] ?? '')}</textarea></label>${mode?'':`<p class="muted small">${t('composite')}</p>`}`;
  if(hints.length)body+=`${hints.slice(0,used).map(s=>`<div class="hint">${h(v(s))}</div>`).join('')}${used<hints.length?`<button class="small ghost" data-hint>${t('showHints')} (${used+1}/${hints.length})</button>`:''}`;
  card.innerHTML=head+(e.phase==='retest'?`<div class="notice">${t('retest')} · ${h(b('重新独立作答，选项顺序已调整。','Answer independently again; the option order has changed.'))}</div>`:'')+body+`<div class="actions"><button class="primary" data-submit>${isOpen?t('reference'):t('submit')}</button></div><p class="small amber" data-error role="status"></p>`+source;
  card.querySelectorAll('[data-choice]').forEach(btn=>btn.onclick=()=>{patchQuestion(q,{selectedChoice:Number(btn.dataset.choice)});card.querySelectorAll('[data-choice]').forEach(x=>{const yes=x===btn;x.classList.toggle('selected',yes);x.setAttribute('aria-pressed',String(yes));});});
  const reason=card.querySelector('[data-reason]'),answer=card.querySelector('[data-answer]');if(reason)reason.oninput=()=>patchQuestion(q,{reason:reason.value});if(answer)answer.oninput=()=>patchQuestion(q,{answerDraft:answer.value});
  const hint=card.querySelector('[data-hint]');if(hint)hint.onclick=()=>{hintUsed[q.id]=used+1;store.update(s=>{s.lab.hintUsed={...s.lab.hintUsed,[q.id]:used+1};});paintQuestion(card,q);};
  card.querySelector('[data-submit]').onclick=()=>{e=entryFor(state(),q);if(choice){if(e.selectedChoice==null||!e.reason?.trim()){card.querySelector('[data-error]').textContent=t('required');return;}recordAnswer(store,q,e.selectedChoice===q.answerIndex,{selectedChoice:e.selectedChoice,reason:e.reason});}
    else if(mode){const result=gradeNumeric(answer.value,q.answer);if(!result.valid){card.querySelector('[data-error]').textContent=t('unitError');return;}recordAnswer(store,q,result.correct,{answerDraft:answer.value});}
    else{if(!answer.value.trim()){card.querySelector('[data-error]').textContent=t('required');return;}patchQuestion(q,{answerDraft:answer.value,phase:'reveal'});}
    paintQuestion(card,q);refreshWrong();
  };
}
function refreshWrong(){updateStats();if($('#week-wrong'))$('#week-wrong').innerHTML=wrongList(allQuestions.filter(q=>q.week===week));if($('#home-wrong'))$('#home-wrong').innerHTML=wrongList();}
function a1MapSVG(map={}) {
  const labels=[b('产品','Product'),b('生物量','Biomass'),'CO₂',b('副产物','By-products')];
  const keys=['product','biomass','co2','byproduct'],colors=['#78e4c1','#79cce8','#efbe7d','#c3a7ef'];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 300" role="img" aria-label="${h(b('学生拟议碳流图','Student-proposed carbon-flow map'))}"><rect width="760" height="300" fill="#101e29"/><rect x="25" y="115" width="170" height="65" rx="16" fill="#193f35" stroke="#78e4c1"/><text x="110" y="145" text-anchor="middle" fill="#e6eff2" font-size="17">${b('底物碳基准','Substrate carbon')}</text><text x="110" y="166" text-anchor="middle" fill="#9cb1bd" font-size="12">100% C-mol</text>${keys.map((key,i)=>{const y=43+i*61,has=map[key]!==undefined&&map[key]!=='';const n=Number(map[key]);const width=has?Math.max(2,Math.min(14,n/6)):2;return `<path d="M195 147 C300 147 340 ${y} 445 ${y}" fill="none" stroke="${colors[i]}" stroke-width="${width}"/><rect x="445" y="${y-22}" width="280" height="45" rx="9" fill="#142b36" stroke="${colors[i]}"/><text x="463" y="${y+5}" fill="${colors[i]}" font-size="15">${h(labels[i])}</text><text x="704" y="${y+5}" text-anchor="end" fill="#e6eff2" font-size="16">${has?h(map[key])+'%':'—'}</text>`;}).join('')}<text x="25" y="284" fill="#9cb1bd" font-size="12">${b('学生拟议分配，非实测；空白份额需由学习者填写。','Student-proposed allocation, not measurements. Blank shares must be supplied by the learner.')}</text></svg>`;
}
function mountA1Map(host){const section=document.createElement('section');section.className='panel soft';section.style.margin='20px 0';section.innerHTML=`<h3>${b('A1 · 把碳账画出来','A1 · Draw the carbon ledger')}</h3><p class="muted small">${b('填写你的碳份额假说，并在下方注明证据。空白不会自动补齐。','Enter your proposed carbon shares and document the evidence below. Blank shares are not imputed.')}</p><div class="three-col" style="grid-template-columns:repeat(2,minmax(0,1fr))">${[['product',b('产品','Product')],['biomass',b('生物量','Biomass')],['co2','CO₂'],['byproduct',b('副产物','By-products')]].map(([key,label])=>`<label>${label} · C-mol %<input type="number" data-carbon-share="${key}" min="0" max="100" step="0.1" placeholder="—" value="${h(state().bench.A1?.carbonMap?.[key]??'')}"></label>`).join('')}</div><div id="carbon-map" style="overflow:hidden;margin-top:18px"></div><p id="carbon-map-total" class="muted small" role="status"></p><button type="button" id="export-carbon-map" class="small ghost">${b('导出可编辑 SVG','Export editable SVG')}</button>`;host.querySelector('.bench-grid').before(section);
  const draw=()=>{const m=state().bench.A1?.carbonMap||{};$('#carbon-map').innerHTML=a1MapSVG(m);const complete=['product','biomass','co2','byproduct'].every(k=>m[k]!==undefined&&m[k]!=='');const total=Object.values(m).reduce((a,x)=>a+(Number(x)||0),0);$('#carbon-map-total').textContent=complete?`${b('碳份额合计','Total carbon share')}: ${total.toFixed(1)}% · ${Math.abs(total-100)<.05?b('账面闭合，仍需实测验证','Ledger closes; measurements are still needed'):b('检查遗漏或重复计算','Check missing or double-counted flows')}`:b('尚未填齐四路碳份额。','Four carbon shares are not yet complete.');};
  section.querySelectorAll('[data-carbon-share]').forEach(input=>input.oninput=()=>{if(input.value!==''&&(!Number.isFinite(Number(input.value))||Number(input.value)<0||Number(input.value)>100))return;store.update(s=>{s.bench.A1={...s.bench.A1,carbonMap:{...s.bench.A1?.carbonMap,[input.dataset.carbonShare]:input.value}};});draw();});$('#export-carbon-map').onclick=()=>download('A1-carbon-map.svg',a1MapSVG(state().bench.A1?.carbonMap||{}),'image/svg+xml');draw();
}
function mountWorkbench(){const host=$('#workbench-host');const w=curriculum.weeks.find(x=>x.id===week);if(!activeAssignment||!w.assignmentIds.includes(activeAssignment))activeAssignment=({1:'A1',2:'A2',3:'A3',4:'A3',5:'A3',6:'A4',7:'A5',8:'TEAM'})[week];const a=curriculum.assignments.find(x=>x.id===activeAssignment);const saved=state().bench[a.id]||{fields:{},stages:{}};host.innerHTML=`<div class="panel"><span class="eyebrow">${t('milestones')}</span><div class="actions" style="margin-top:12px">${w.milestones.map(m=>badge(v(m.label),m.event==='due'?'amber':'')).join('')}</div><div class="workbench-tabs">${w.assignmentIds.map(id=>`<button data-assignment="${id}" aria-pressed="${id===a.id}">${id} · ${h(v(curriculum.assignments.find(x=>x.id===id).title))}</button>`).join('')}</div><h3>${a.id} · ${h(v(a.title))}</h3><p class="muted">${h(v(a.description))}</p><p class="small amber">W${a.release} → W${a.due} · ${t('saveAuto')}</p>${a.id==='A3'?`<div class="notice">${h(b('W3 的诊断、W4 的控制设计与 W5 的底盘选择共用这一份 A3。','W3 diagnosis, W4 control and W5 chassis selection share this A3 record.'))}</div>`:''}<div class="bench-grid">${a.fields.map((f,i)=>`<div class="bench-field ${i===a.fields.length-1?'full':''}"><label for="bench-${a.id}-${h(f.id)}">${h(v(f.label))}${f.required?' *':''}<textarea id="bench-${a.id}-${h(f.id)}" data-bench-field="${h(f.id)}" rows="3" maxlength="20000">${h(saved.fields?.[f.id]||'')}</textarea></label>${assignmentKnowledge(a.id,f.id)}</div>`).join('')}</div><ul class="checklist">${a.checklist.map(s=>`<li>${h(v(s))}</li>`).join('')}</ul><div class="bench-footer"><label><input type="checkbox" id="stage-complete" ${saved.stages?.[week]?'checked':''}>${t('doneCheck')} · W${week}</label><p class="small muted">${t('notSubmitted')}</p><p class="small amber" id="bench-validation" role="status"></p><div class="actions"><button class="primary" id="export-work">${t('exportWork')}</button><button class="ghost" id="print-work">${t('print')}</button></div></div></div>`;
  if(saved.chapterEvidence?.length) {
    const evidence=document.createElement('section');
    evidence.className='chapter-evidence';
    evidence.innerHTML=`<h4>${b('已带入的教材观察','Saved chapter observations')}</h4><ol>${saved.chapterEvidence.map(note=>`<li><b>W${h(note.week)} · ${h(v(note.chapter))}</b><br>${h(v(note.observation))}</li>`).join('')}</ol>`;
    host.querySelector('.bench-grid').before(evidence);
  }
  if(a.id!=='TEAM') {
    const entry=document.createElement('a');
    entry.className='button primary';
    const url=new URL(classroomUrl(), location.href);
    url.searchParams.set('assignment',a.id);
    entry.href=url.href;
    entry.textContent=b('进入我的班级，提交 '+a.id,'Open my class to submit '+a.id);
    host.querySelector('.bench-footer .actions').prepend(entry);
  }
  if(a.id==='A1')mountA1Map(host);
  if(a.id==='TEAM'){const links=document.createElement('div');links.className='notice';links.innerHTML=`${h(b('导出团队档案时，将同时附上本机 A1–A5 的工作台记录。','The team dossier export includes this browser’s A1–A5 workbench records.'))}<div class="actions" style="margin-top:10px">${curriculum.assignments.filter(x=>x.id!=='TEAM').map(x=>`<a href="week${x.release}.html#workbench">${x.id} · ${h(v(x.title))}</a>`).join('')}</div>`;host.querySelector('.bench-grid').before(links);}
  host.querySelectorAll('[data-assignment]').forEach(btn=>btn.onclick=()=>{activeAssignment=btn.dataset.assignment;mountWorkbench();});
  host.querySelectorAll('[data-bench-field]').forEach(el=>el.oninput=()=>store.update(s=>{markTutorActivity(s,week,s.sims[week]?.reader?.chapter||2*week-1,'assignment');const existing=s.bench[a.id]||{};s.bench[a.id]={...existing,fields:{...existing.fields,[el.dataset.benchField]:el.value},updatedAt:new Date().toISOString()};}));
  $('#stage-complete').onchange=e=>{const checked=e.target.checked;const missing=a.fields.filter(f=>f.required&&!state().bench[a.id]?.fields?.[f.id]?.trim());if(checked&&missing.length){e.target.checked=false;$('#bench-validation').textContent=b('请先填写必填项：','Complete the required fields: ')+missing.map(f=>v(f.label)).join(' · ');return;}$('#bench-validation').textContent='';store.update(s=>{const cur=s.bench[a.id]||{};s.bench[a.id]={...cur,stages:{...cur.stages,[week]:checked}};});};
  $('#export-work').onclick=()=>{const record=state().bench[a.id]||{};const payload={assignment:a.id,title:a.title,releaseWeek:a.release,dueWeek:a.due,...record,...(a.id==='TEAM'?{includedArtifacts:Object.fromEntries(['A1','A2','A3','A4','A5'].map(id=>[id,state().bench[id]||{}]))}:{}),exportedAt:new Date().toISOString(),notASubmission:true};download(`fluxlab-${a.id}-record.json`,payload);};
  $('#print-work').onclick=()=>window.print();
}

function labHTML(){return `${storeNotice()}<div class="breadcrumb"><a href="index.html">${t('home')}</a><span>/</span><span>${t('lab')}</span></div><div class="week-heading"><div><span class="eyebrow">THE EXERCISE LAB</span><h1>${t('lab')}</h1><p>${h(b('先独立作答，再对照证据。练习、例题走读与自己的问题，都回到同一份学习档案。','Answer independently, then compare with evidence. Exercises, worked examples and your own questions belong to one learning record.'))}</p></div><div class="muted small">160 ${b('英文来源题','EN-SOURCE')}<br>8 ${b('思考题','REFLECTIONS')} / 9 ${b('例题','WORKED EXAMPLES')}</div></div><div class="lab-tabs">${[['bank',b('英文来源题库','English-source bank')],['thinking',t('thinking')],['worked',t('worked')],['mine',t('newQuestion')]].map(([key,label])=>`<button data-lab-tab="${key}" aria-pressed="${labTab===key}">${label}</button>`).join('')}</div><div id="lab-content"></div>`;}
function mountLab(){const params=new URLSearchParams(location.search);const requested=params.get('question')||decodeURIComponent(location.hash.replace('#q-',''));if(requested){const q=allQuestions.find(q=>q.id===requested);if(q){labSelected=q.id;labTab=exercises.some(x=>x.id===q.id)?'bank':q.kind==='worked'?'worked':'thinking';}}
  document.querySelectorAll('[data-lab-tab]').forEach(btn=>{btn.setAttribute('aria-pressed',String(btn.dataset.labTab===labTab));btn.onclick=()=>{labTab=btn.dataset.labTab;labSelected=null;labFilters={week:'',chapter:'',level:'',type:'',status:'',search:''};history.replaceState(null,'','lab.html');mountLab();};});
  const host=$('#lab-content');if(labTab==='mine'){mountDrafts(host);return;}
  const options=(values,key)=>`<option value="">${t('all')}</option>`+values.map(([value,label])=>`<option value="${h(value)}" ${labFilters[key]===String(value)?'selected':''}>${h(label)}</option>`).join('');
  const pool=labTab==='bank'?exercises:zhLab.filter(q=>labTab==='worked'?q.kind==='worked':q.kind!=='worked');
  const chapters=[...new Set(pool.map(q=>q.chapter))].sort((a,b)=>a-b);
  host.innerHTML=`<div class="panel filters"><label>${t('search')}<input id="lab-search" type="search" value="${h(labFilters.search)}" placeholder="${t('searchPlaceholder')}"></label><label>${t('week',{n:''})}<select data-filter="week">${options(curriculum.weeks.map(w=>[w.id,'W'+w.id]),'week')}</select></label><label>${t('chapter')}<select data-filter="chapter">${options(chapters.map(c=>[c,'Ch '+c]),'chapter')}</select></label><label>${t('core')} / ${t('extension')}<select data-filter="level">${options([['core',t('core')],['extension',t('extension')]],'level')}</select></label><label>${t('type')}<select data-filter="type">${options([...new Set(pool.map(q=>q.type))].map(x=>[x,t(x)]),'type')}</select></label><label>${t('filterStatus')}<select data-filter="status">${options(['new','mastered','corrected','open','pending'].map(x=>[x,t(x)]),'status')}</select></label></div><div class="section-head" style="margin-top:14px"><span class="lab-count" id="lab-count"></span><button class="small ghost" id="clear-filters">${t('clear')}</button></div><div class="lab-layout"><aside class="question-index" id="question-index" aria-label="${h(b('题目列表','Question list'))}"></aside><div class="lab-question" id="lab-question"></div></div>`;
  $('#lab-search').oninput=e=>{labFilters.search=e.target.value;updateLabList(pool);};host.querySelectorAll('[data-filter]').forEach(select=>select.onchange=()=>{labFilters[select.dataset.filter]=select.value;updateLabList(pool);});$('#clear-filters').onclick=()=>{labFilters={week:'',chapter:'',level:'',type:'',status:'',search:''};mountLab();};updateLabList(pool);
}
function updateLabList(pool){queueMicrotask(()=>tutor.sync());const search=labFilters.search.toLowerCase().trim();const filtered=pool.filter(q=>(!labFilters.week||q.week===Number(labFilters.week))&&(!labFilters.chapter||q.chapter===Number(labFilters.chapter))&&(!labFilters.level||q.level===labFilters.level)&&(!labFilters.type||q.type===labFilters.type)&&(!labFilters.status||(labFilters.status==='pending'?q.status==='pending':q.status!=='pending'&&entryFor(state(),q).status===labFilters.status))&&(!search||[q.id,q.stem.zh,q.stem.en,v(q.title)].some(x=>String(x).toLowerCase().includes(search))));
  $('#lab-count').textContent=`${filtered.length} / ${pool.length} · ${b('一题一份记录，跨入口共享','One shared record per question')}`;
  const saved=state().lab.sel;if(!filtered.some(q=>q.id===labSelected))labSelected=filtered.some(q=>q.id===saved)?saved:filtered[0]?.id;
  $('#question-index').innerHTML=filtered.length?filtered.map(q=>`<button data-select-q="${h(q.id)}" class="${q.id===labSelected?'current':''}"><span class="qid"><strong>${h(q.id)}</strong><span class="small">${statusLabel(q)}</span></span><small>${h(v(q.title))}</small></button>`).join(''):`<p class="small muted">${t('noResults')}</p>`;
  $('#question-index').querySelectorAll('[data-select-q]').forEach(btn=>btn.onclick=()=>{labSelected=btn.dataset.selectQ;store.update(s=>{s.lab.sel=labSelected;});history.replaceState(null,'',`lab.html?question=${encodeURIComponent(labSelected)}#q-${encodeURIComponent(labSelected)}`);updateLabList(pool);if(innerWidth<760)$('#lab-question').scrollIntoView({behavior:'smooth'});});
  $('#lab-question').innerHTML='';const q=filtered.find(q=>q.id===labSelected);if(q){mountQuestion($('#lab-question'),q);$('#lab-question').insertAdjacentHTML('beforeend',`<div class="notice"><a href="week${q.week}.html#${h(q.relearn?.target||'notes-w'+q.week)}">${b('定位到本题的可视化知识点','Open the linked visual concept')} → W${q.week}</a></div>`);}else $('#lab-question').innerHTML=`<div class="panel"><p class="muted">${t('noResults')}</p></div>`;
}
function mountDrafts(host){const drafts=state().lab.drafts||[];host.innerHTML=`<div class="two-col"><form id="draft-form" class="panel"><h2>${t('newQuestion')}</h2><p class="muted small">${t('draftNote')}</p><label>${t('stem')}<textarea name="stem" rows="5" required maxlength="15000"></textarea></label><label>${t('origin')}<input name="origin" maxlength="1000"></label><div class="two-col"><label>${t('targetWeek')}<select name="week">${curriculum.weeks.map(w=>`<option value="${w.id}">W${w.id}</option>`).join('')}</select></label><label>${t('type')}<select name="type">${['concept','calc','design','judge'].map(x=>`<option value="${x}">${t(x)}</option>`).join('')}</select></label></div><label>${t('attach')}<input type="file" id="draft-image-file" accept="image/png,image/jpeg,image/webp"></label><p class="muted small">${t('imageNotice')}</p><div id="draft-preview"></div><div class="actions" style="margin-top:18px"><button class="primary">${t('addDraft')}</button></div></form><div class="panel"><h2>${t('draft')} (${drafts.length})</h2><div class="actions"><button class="ghost small" id="export-drafts">${t('exportDrafts')}</button></div>${drafts.map(q=>`<article class="wrong-item"><div><strong>${h(q.uid||q.id)} · W${q.week||1}</strong><p>${h(q.stem)}</p><small>${h(q.origin||'')} · ${t('draft')}${q.has_image?' · '+b('图片需重新附加','reattach image'):''}</small></div></article>`).join('')}</div></div>`;
  $('#draft-image-file').onchange=e=>{if(currentObjectUrl)URL.revokeObjectURL(currentObjectUrl);const file=e.target.files[0];if(!file)return;currentObjectUrl=URL.createObjectURL(file);$('#draft-preview').innerHTML=`<img class="draft-image" alt="${h(t('stem'))}" src="${currentObjectUrl}">`;};
  $('#draft-form').onsubmit=e=>{e.preventDefault();const data=new FormData(e.target);const stem=String(data.get('stem')||'').trim();if(!stem)return;const uid='u-'+Date.now().toString(36);store.update(s=>{s.lab.drafts.push({uid,stem,origin:String(data.get('origin')||''),week:Number(data.get('week')),type:String(data.get('type')),status:'draft',has_image:!!$('#draft-image-file').files.length});});toast(t('draftSaved'));mountDrafts(host);};
  $('#export-drafts').onclick=()=>download('fluxlab-draft-questions.json',(state().lab.drafts||[]).map(q=>({id:q.uid,source:{book:'user',chapter:null,week:q.week||1},stem_en:'',stem_zh:q.stem,type:q.type,status:'draft',params:{},misconception:[],hints:[],reference_points:[],rubric:[],sim:q.sim||'notes-w'+(q.week||1),relearn:{week:q.week||1,target:q.sim||'notes-w'+(q.week||1)},origin:q.origin,has_image:!!q.has_image})));
}
function highlightHash(){if(!location.hash)return;let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{return;}const el=document.getElementById(id);if(!el)return;let p=el.parentElement;while(p){if(p.tagName==='DETAILS')p.open=true;p=p.parentElement;}if(el.tagName==='DETAILS')el.open=true;setTimeout(()=>{const reader=el.closest('.week-reader');const target=reader&&el.matches('[data-reader-tab]')?reader:el;target.scrollIntoView({block:reader?'start':'center',behavior:'instant'});el.classList.add('anchor-highlight');setTimeout(()=>el.classList.remove('anchor-highlight'),2200);},80);}
function syncWeekFromStorage(previous,next){
  const changed=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
  const oldWeek=previous.sims[week]||{},newWeek=next.sims[week]||{};
  if(changed(oldWeek.chapterStudio,newWeek.chapterStudio)||changed(oldWeek.factory,newWeek.factory)){render({external:true});return;}
  if(changed(oldWeek.focusLesson,newWeek.focusLesson))$('#focus-lesson')?.refreshFocus?.();
  if(changed(oldWeek.reader,newWeek.reader)){
    readerController?.apply(newWeek.reader||{});
    const selected=newWeek.reader?.chapter;
    if(selected&&chapterFromHash(location.hash)&&chapterFromHash(location.hash)!==selected)history.replaceState(history.state,'','#reader-ch'+String(selected).padStart(2,'0'));
  }
  const id=chapterAssignments[week-1];
  if(changed(previous.bench[id]?.chapterDecisions?.[week],next.bench[id]?.chapterDecisions?.[week]))chapterController?.refreshDecision();
  // Another week's notes or controls must not rebuild this WebGL scene.
  if(changed(previous.gates[week],next.gates[week]))mountGate();
  else{const withoutFactory=({factory,chapterStudio,dispatch,reader,focusLesson,tutorActivity,...rest})=>rest;if(changed(withoutFactory(oldWeek),withoutFactory(newWeek))&&next.gates[week]?.submitted)mountSims();}
  if(changed(previous.loop,next.loop)||changed(previous.lab,next.lab))renderPractice();
  if(changed(previous.relearn,next.relearn))renderRelearnBanner();
  const record=next.bench[activeAssignment]||{};
  if(changed(previous.bench[activeAssignment]?.carbonMap,record.carbonMap)||changed(previous.bench[activeAssignment]?.chapterEvidence,record.chapterEvidence))mountWorkbench();
  else{
    document.querySelectorAll('[data-bench-field]').forEach(el=>{
      const value=record.fields?.[el.dataset.benchField]||'';if(el.value===value)return;
      const focused=el===document.activeElement,start=el.selectionStart,end=el.selectionEnd;
      el.value=value;if(focused)el.setSelectionRange(Math.min(start,value.length),Math.min(end,value.length));
    });
    if($('#stage-complete'))$('#stage-complete').checked=!!record.stages?.[week];
  }
  updateStats();
}
function render({external=false,keepScene=true}={}){const referenceWasOpen=$('#reference-library')?.open,fieldWasOpen=$('#chapter-field')?.open;pendingFactorySnapshot=null;readerController?.dispose?.();readerController=null;chapterController?.dispose();chapterController=null;
  if(external&&keepScene&&page==='week'&&cleanupExperience?.getSnapshot){const live=cleanupExperience.getSnapshot(),remote=state().sims[week]?.factory;const keys=['feed','oxygen','allocation','intervention','cofactor','switchTime','chassis','sensor','recovery','bottleneck','layer','caseProduct','view'];if(!remote||(keys.every(k=>remote.params?.[k]===live.params[k])&&JSON.stringify(remote.progress)===JSON.stringify(live.progress)&&JSON.stringify(remote.notebook)===JSON.stringify(live.notebook)))pendingFactorySnapshot=live;}
  renderEpoch++;cleanupExperience?.dispose({save:!external});cleanupExperience=null;cleanupSim?.();cleanupSim=null;document.body.classList.toggle('experience-page',page==='week');document.documentElement.lang=lang==='zh'?'zh-Hans':'en';document.title=(page==='week'?`W${week} · `:'')+b('FluxLab 代谢工程学习伴侣','FluxLab Metabolic Engineering Companion');makeHeader();$('#main').innerHTML=page==='week'?weekHTML():page==='lab'?labHTML():homeHTML();makeFooter();if(referenceWasOpen&&$('#reference-library'))$('#reference-library').open=true;if(page==='week'){if(fieldWasOpen)$('#chapter-field').open=true;mountWeek();}if(page==='home')mountAcademy();if(page==='week')mountProjection(lang);bindDispatch();if(page==='lab')mountLab();tutor.sync();highlightHash();}
async function fetchJSON(path){const response=await fetch(path);if(!response.ok)throw new Error(`${path}: ${response.status}`);return response.json();}
function redirectOldActivity(){
  const url=page==='week'&&legacyActivity(location.hash,week);
  if(url)location.replace(url);
  return Boolean(url);
}
async function boot(){try{
  if(redirectOldActivity())return;
  mountFlipCards();
  const readerNumbers=Array.from({length:16},(_,i)=>i+1);
  const [core,lessons,figures,guides]=await Promise.all([Promise.all(['curriculum','practice','exercises','zh-lab','missions','chapter-scenes','chapter-plates'].map(name=>fetchJSON(`./data/${name}.json`))),Promise.all(readerNumbers.map(n=>fetchJSON(`./data/reader/ch${String(n).padStart(2,'0')}.json`))),
    page==='week'?fetchJSON('./data/reader-plates.json'):[],
    page==='lab'?null:Promise.all(['core-en','core-zh','chapter-math','formulas/notation'].map(name=>fetchJSON(`./data/${name}.json`)))]);
  [curriculum,practice,exercises,zhLab,missions,chapters,plates]=core;
  readerRows=guides?lessons.map(row=>({...row,core:{en:guides[0].find(c=>c.chapter===row.chapter),zh:guides[1].find(c=>c.chapter===row.chapter)},math:guides[2].find(c=>c.chapter===row.chapter),notation:guides[3]})):lessons;
  readerPlates=figures;
  const requested=chapterFromHash(location.hash);
  if(page==='week'&&lessons.some(r=>r.week===week&&r.chapter===requested))saveReader(r=>{r.chapter=requested;});
  allQuestions=[...practice,...exercises,...zhLab];const importedLang=state().prefs.lang;try{if(!storage?.getItem('me2027-lang')&&['zh','en'].includes(importedLang))lang=importedLang;}catch{}render();let observedState=state();store.subscribe(({external,reason,state:next})=>{const previous=observedState;observedState=next;if(external){
    if(next.prefs.lang&&lang!==next.prefs.lang&&previous.prefs.lang!==next.prefs.lang){lang=next.prefs.lang;render({external:true});return;}
    document.querySelector('.dispatch-dialog[open]')?.refreshDispatch?.();if(reason!=='import'&&page==='week')syncWeekFromStorage(previous,next);else render({external:true,keepScene:reason!=='import'});}else updateStats();});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')store.refresh();});window.addEventListener('hashchange',()=>{
    if(redirectOldActivity())return;
    const requested=chapterFromHash(location.hash);
    if(page==='week'&&readerRows.some(r=>r.week===week&&r.chapter===requested)){readerController?.select(requested);if(state().sims[week]?.reader?.chapter!==requested)saveReader(r=>{r.chapter=requested;});}
    highlightHash();
  });}catch(error){$('#main').innerHTML=`<div class="error-screen"><h1>FluxLab</h1><p>${h(b('页面材料未能加载。请使用项目启动命令打开本地 HTTP 地址。','The learning materials could not load. Start the project server and use its local HTTP address.'))}</p><pre style="white-space:pre-wrap">${h(error.message)}</pre><code>npm run dev</code></div>`;console.error(error);}}
boot();
