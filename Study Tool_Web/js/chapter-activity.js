import {courseStorage} from './course-storage.js';
import {createLearningTutor,noteActivity} from './learning-tutor.js';
import {createStore} from './state.js';
import {chooseLanguage} from './i18n.js';
import {esc,copy,pad,activityLink,weekLink,weekFor,activityNav,activityName,assignmentFor,
  recordObservation,flipCard,cardsOf,mountFlipCards} from './learning-cards.js';
import {readerExperimentShell,mountReaderExperiments,readerObservation} from './reader-experiments.js';
import {passageReader,mountPassageReader} from './passage-reader.js';
import {appliedMath} from './chapter-guide.js';
import {formulaLibrary,initialFormulaView,mountFormulaLibrary} from './formula-library.js';
import {industrialDiagram,mountIndustrialDiagram} from './industrial-diagram.js';

const kind=document.body.dataset.activity;
const raw=new URLSearchParams(location.search).get('chapter');
const chapter=Number(raw),week=weekFor(chapter);
const main=document.getElementById('main');
const storage=courseStorage();
const store=createStore(storage,window);
let lang=chooseLanguage(storage,navigator);
try{if(!storage?.getItem('me2027-lang')&&store.get().prefs.lang)lang=store.get().prefs.lang;}catch{}
const l=(zh,en)=>copy(lang,zh,en);
const tutor=createLearningTutor({store,context:()=>({week,chapter,lang})});
let row,plate,disposeExperiment,disposeDiagram,formulaData,displays,formulaView;
const readValue=()=>store.get().sims[week]?.reader?.experiments?.[chapter];
const homework=()=>assignmentFor(week)==='TEAM'?l('团队档案','Team dossier'):assignmentFor(week);

function figurePage(){
  return `<section class="plate-sheet"><figure><button data-enlarge type="button" aria-label="${l('放大原图','Enlarge original figure')}"><img src="./${esc(plate.path)}" alt="${esc(row.figure.caption[lang])}"><span>${l('放大','Enlarge')} ⤢</span></button>
      <figcaption>${l('教材原图','Course figure')} ${esc(plate.number)} · ${esc(row.figure.caption[lang])}</figcaption></figure>
    <aside><h2>${l('怎样读这幅图','Reading the figure')}</h2><p>${esc(row.figure.guide[lang])}</p>
    <a href="${activityLink(chapter,'sources')}">${l('阅读本章教材选段','Read passages from this chapter')} ↗</a></aside></section>
    <dialog class="full-plate"><button type="button" data-close>${l('关闭','Close')} ×</button><img src="./${esc(plate.path)}" alt="${esc(row.figure.caption[lang])}"></dialog>`;
}
function examplePage(){
  const catalog=formulaData?formulaLibrary(formulaData,displays,lang,formulaView):'';
  return catalog+'<div id="worked-example">'+appliedMath(row,lang)+industrialDiagram(row,lang)+'</div>'+`<section class="calculation-notes"><h2>${esc(row.example.title[lang])}</h2>
      <p>${esc(row.foundations.takeaway[lang])}</p><p class="source-note">${esc(row.example.source[lang])}</p>
      <details><summary>${l('展开完整条件与计算过程','See assumptions and full calculation')}</summary>
      <dl>${[['inputs',l('已知条件','Given')],['reasoning',l('计算过程','Calculation')],['interpretation',l('解释范围','Interpretation')]].map(([k,label])=>`<dt>${label}</dt><dd>${esc(row.example[k][lang])}</dd>`).join('')}</dl></details></section>`;
}
function sourcesPage(){
  return passageReader(row,lang)+`<details class="source-archive"><summary>${l('本章案例与练习知识卡','Concept cards for cases and practice')}</summary>
    <div class="source-deck">${cardsOf(row).map((card,i)=>flipCard(card,'source-'+chapter+'-'+i,lang)).join('')}</div></details>`;
}
function experimentPage(){
  return `<p class="activity-intro">${esc(row.foundations.numeracy[lang])}</p>`+
    readerExperimentShell(row,lang,readValue())+
    `<div class="reader-capture"><button type="button" data-reader-capture>${l('把这次观察存入','Save observation to')} ${homework()}</button>
    <a href="week${week}.html#workbench">${l('查看工作台','View workbench')} ↗</a><span role="status"></span></div>`;
}
function relatedDeck(){
  return `<section class="activity-concepts"><h2>${l('关联知识卡','Related concept cards')}</h2>
    <div class="foundation-deck">${row.foundations.topics.map((c,i)=>flipCard(c,kind+'-'+chapter+'-'+i,lang)).join('')}</div></section>`;
}
function bindExperiment(){
  disposeExperiment=mountReaderExperiments(main,{lang,read:readValue,write:(n,value)=>{
    store.update(s=>{const sim=s.sims[week]??={};const reader=sim.reader??={};(reader.experiments??={})[n]=value;});
  }});
  main.querySelector('[data-reader-capture]').onclick=event=>{
    const value=Number(main.querySelector('[data-reader-control]').value);
    const observation=Object.fromEntries(['zh','en'].map(k=>[k,readerObservation(chapter,value,k)]));
    const added=recordObservation(store,assignmentFor(week),{week,readerChapter:chapter,chapter:row.title,figure:plate.number,observation,controls:{value},savedAt:new Date().toISOString()});
    event.target.parentElement.querySelector('[role=status]').textContent=added?l('已保存','Saved'):l('该工况已保存','Already saved');
  };
}
function render(){
  const detailsOpen=main.querySelector('.calculation-notes details')?.open;
  disposeExperiment?.();
  disposeDiagram?.();
  const label=activityName(kind,lang,plate.number);
  document.documentElement.lang=lang==='zh'?'zh-Hans':'en';
  document.title=label+' · '+row.title[lang]+' | FluxLab';
  const back=weekLink(chapter);
  document.getElementById('header').innerHTML=`<div class="activity-bar"><a class="activity-brand" href="index.html">FLUXLAB</a>
    <a href="${back}">← ${l('回到第 '+week+' 周章节概览','Week '+week+' chapter overview')}</a>
    <button type="button" data-tutor-launch></button><div class="language-switch">${['zh','en'].map(k=>`<button type="button" data-language="${k}" aria-pressed="${k===lang}">${k==='zh'?'中文':'EN'}</button>`).join('')}</div></div>`;
  for(const b of document.querySelectorAll('[data-language]'))b.onclick=()=>{
    lang=b.dataset.language;try{storage?.setItem('me2027-lang',lang);}catch{}
    store.update(s=>{s.prefs.lang=lang;});render();document.querySelector(`[data-language="${lang}"]`).focus({preventScroll:true});
  };
  const pageContent={figure:figurePage,experiment:experimentPage,example:examplePage,sources:sourcesPage};
  main.innerHTML=`<article class="activity-sheet"><header class="activity-title"><p>${l('第 '+week+' 周 · 第 '+chapter+' 章','Week '+week+' · Chapter '+chapter)} <span>/</span> ${esc(row.title[lang])}</p>
    <h1>${esc(label)}</h1>${activityNav(row,lang,kind)}</header><div class="activity-body">
    ${pageContent[kind]()} ${kind==='sources'?'':relatedDeck()}</div></article><a class="activity-return" href="${back}">← ${l('回到本章','Return to this chapter')}</a>`;
  if(detailsOpen&&main.querySelector('.calculation-notes details'))main.querySelector('.calculation-notes details').open=true;
  tutor.sync();
  if(kind==='sources')mountPassageReader(main,row,lang);
  if(kind==='experiment')bindExperiment();
  if(kind==='example'){
    disposeDiagram=mountIndustrialDiagram(main);
    if(formulaData)mountFormulaLibrary(main,formulaData,displays,lang,formulaView);
  }
  if(kind==='figure'){
    const dialog=main.querySelector('dialog');
    main.querySelector('[data-enlarge]').onclick=()=>dialog.showModal();
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
  }
}
async function load(path){
  const response=await fetch('./data/'+path+'.json');
  if(!response.ok)throw Error(response.status+' '+path);
  return response.json();
}
async function start(){
  if(!/^\d{1,2}$/.test(raw||'')||chapter<1||chapter>16)throw Error('chapter=1–16');
  const [lesson,plates,math,guides,chapterMathResources]=await Promise.all([load('reader/ch'+pad(chapter)),load('reader-plates'),kind==='example'?load('chapter-math'):[],
    kind==='sources'?Promise.all(['core-en','core-zh','passages-en','passages-zh'].map(load)):null,
    kind==='example'?Promise.all((chapter===1?['ch01-formulas','ch01-displays','formulas/notation']:['formulas/ch'+pad(chapter),'formulas/word'+pad(chapter),'formulas/notation']).map(load)):null]);
  row={...lesson,math:math.find(c=>c.chapter===chapter)};plate=plates.find(p=>p.chapter===chapter);
  if(guides){
    const [en,zh,enText,zhText]=guides.map(g=>g.find(c=>c.chapter===chapter));
    row.core={en,zh};row.passages={en:enText.passages,zh:zhText.passages};
  }
  if(chapterMathResources){
    const [catalog,word,notation]=chapterMathResources;
    displays=chapter===1?word:word.displays;
    formulaData={...catalog,chapter,notation,inline:word.inline||{}};
    row.notation=notation;
    formulaView=initialFormulaView(formulaData,location.href);
  }
  if(kind!=='experiment')noteActivity(store,week,chapter,kind);
  mountFlipCards();render();
  if(formulaData && ['#worked-example','#formula-library'].includes(location.hash)){
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }
  let previous=readValue();
  store.subscribe(({external,state})=>{
    const value=state.sims[week]?.reader?.experiments?.[chapter];
    const changed=previous!==value;
    previous=value;
    if(external&&state.prefs.lang&&lang!==state.prefs.lang){lang=state.prefs.lang;render();}
    else if(external&&changed&&kind==='experiment'){disposeExperiment?.();bindExperiment();}
  });
}
start().catch(error=>{main.innerHTML=`<h1>${l('无法打开这项章节活动','Chapter activity unavailable')}</h1><p>${esc(error.message)}</p><a href="index.html">${l('回到课程首页','Open the course home')}</a>`;});
