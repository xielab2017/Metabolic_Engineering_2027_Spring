import {esc} from './learning-cards.js';
import {loadTutorIndex, recommendFromIndex} from './tutor-retrieval.js';

const activityKinds=['figure','experiment','example','sources','assignment'];
const knownStates=['open','corrected','mastered'];
let indexPromise, capabilityPromise;
async function readJSON(url){
  const res=await fetch(url);
  if(!res.ok)throw Error('Resource unavailable');
  return res.json();
}
function courseIndex(){
  if(!indexPromise)indexPromise=loadTutorIndex(name=>readJSON('./data/'+name+'.json')).catch(error=>{indexPromise=null;throw error;});
  return indexPromise;
}
function capability(){
  return capabilityPromise??=readJSON('./tutor-runtime.json').catch(()=>({api:false}));
}
export function markTutorActivity(state,week,chapter,kind){
  if(!activityKinds.includes(kind))return;
  const sim=state.sims[week]??={};
  const log=sim.tutorActivity??={};
  const seen=log[chapter]??=[];
  if(!seen.includes(kind))seen.push(kind);
}
export function noteActivity(store,week,chapter,kind){
  if(store.get().sims[week]?.tutorActivity?.[chapter]?.includes(kind))return;
  store.update(s=>markTutorActivity(s,week,chapter,kind));
}
export function learningEvidence(state,index,week,lang,chapter){
  const items=Object.entries(state.loop)
    .filter(([id,e])=>index.questions.get(id)?.week===week && knownStates.includes(e.status))
    .sort((a,b)=>(b[1].updatedAt||0)-(a[1].updatedAt||0))
    .map(([id,e])=>({id,status:e.status}));
  const activities=new Set();
  const sim=state.sims[week]||{};
  for(const record of Object.values(sim.tutorActivity||{})){
    if(Array.isArray(record))for(const kind of record)if(activityKinds.includes(kind))activities.add(kind);
  }
  if(sim.focusLesson?.completed>=2)activities.add('figure');
  if(Object.keys(sim.reader?.experiments||{}).length||sim.focusLesson?.sawChange)activities.add('experiment');
  if(sim.focusLesson?.completed===4)activities.add('assignment');
  if(Object.values(state.bench).some(b=>b.stages?.[week]||b.chapterEvidence?.some?.(entry=>entry?.week===week)))activities.add('assignment');
  return {week,lang,...(Number.isInteger(chapter)&&Math.ceil(chapter/2)===week?{chapter}:{}),items,activities:[...activities].sort()};
}

const labels={
  revisit:['这道题还需回到教材核对','Revisit the evidence for this question'],
  apply:['把读过的概念用于一次判断','Use the concept to make a decision'],
  extend:['把已有证据带入下一项判断','Build on your previous evidence'],
  preview:['为本周建立一个阅读起点','Find a starting point for this week']
};
const actions={figure:['查看教材图','Viewed figure'],experiment:['更改工况','Changed a condition'],example:['打开算例','Opened calculation'],sources:['打开选读','Opened reading'],assignment:['编辑或保存作业','Edited or saved assignment']};

export function createLearningTutor({store,context}){
  const dialog=document.createElement('dialog');
  dialog.className='learning-tutor';dialog.setAttribute('aria-labelledby','tutor-title');
  document.body.append(dialog);
  let overrideWeek,focusId,lastKey='',currentReply,currentInput,index,request,debounce,seq=0,openingButton,usingServer=false,configured=false,error=false,suspended=false;
  const settings=()=>store.get().prefs.tutorEnabled!==false;
  const translation=()=>context().lang==='en'?1:0;
  const L=(zh,en)=>[zh,en][translation()];
  const cleanWeek=n=>Number.isInteger(n)&&n>=1&&n<=8?n:1;
  const weekNow=()=>cleanWeek(overrideWeek||context().week);
  function launcher(){
    for(const btn of document.querySelectorAll('[data-tutor-launch]')){
      if(!btn.dataset.tutorQuestion)btn.textContent=L('学习辅导','Study guide');
      const notify=settings()&&currentInput?.week===weekNow()&&currentInput?.items.some(i=>i.status==='open');
      btn.dataset.needsReview=String(Boolean(notify));
      btn.setAttribute('aria-label',notify?L('学习辅导，有待复习的题目','Study guide, questions to review'):btn.textContent);
      btn.setAttribute('aria-haspopup','dialog');
    }
  }
  function deliver(){
    // Put the first reading beside the originating feedback without interrupting the student.
    for(const slot of document.querySelectorAll('[data-tutor-delivery]')){
      const matching=currentReply?.triggerId===slot.dataset.tutorDelivery && currentInput?.lang===context().lang;
      const card=matching && settings() && currentReply.cards[0];
      slot.hidden=!card;
      if(!card){delete slot.dataset.reading;slot.replaceChildren();continue;}
      const key=[card.chapter,card.book,card.point,currentInput.lang].join('-');
      if(slot.dataset.reading===key)continue;
      slot.dataset.reading=key;
      slot.innerHTML='<small>'+L('本题推荐选读','Reading for this question')+'</small><strong>'+esc(card.title)+'</strong><p>'+esc(card.summary)+'</p><a href="'+esc('sources.html?'+new URLSearchParams({chapter:card.chapter,book:card.book,point:card.point+1,version:currentInput.lang}))+'">'+L('核对教材小节','Check the textbook section')+' →</a>';
    }
  }
  function shell(){
    if(!dialog.open)return;
    const week=weekNow();
    dialog.innerHTML='<div class="tutor-top"><div><small>FLUXLAB</small><h2 id="tutor-title">'+L('我的学习辅导','My study guide')+'</h2></div><button type="button" data-tutor-close autofocus>'+L('关闭','Close')+'</button></div>'+
      '<div class="tutor-controls"><label>'+L('查看进度','Review progress')+' <select data-tutor-week>'+Array.from({length:8},(_,i)=>'<option value="'+(i+1)+'" '+(week===i+1?'selected':'')+'>'+L('第 '+(i+1)+' 周','Week '+(i+1))+'</option>').join('')+'</select></label>'+
      '<label><input type="checkbox" data-tutor-enabled '+(settings()?'checked':'')+'> '+L('自动更新推荐','Update guidance automatically')+'</label></div>'+
      '<div data-tutor-content></div><details class="tutor-privacy"><summary>'+L('推荐依据与数据使用','How recommendations use my progress')+'</summary><p>'+L('使用本浏览器的题号、作答状态、所选章节和活动类型。连接本机服务时，只发送这些类别；作业原文和作答理由保存在浏览器。后台按请求选读，关闭网页期间不会推送。','Guidance uses question IDs, answer status, chapter and activity categories from this browser. The local service receives those categories only. Written answers and assignment drafts stay in your browser. Delivery happens while the site is open.')+'</p></details>';
    paint();
  }
  function paint(){
    const host=dialog.querySelector('[data-tutor-content]');
    if(!dialog.open||!host)return;
    if(!settings()){host.innerHTML='<p>'+L('自动辅导已暂停。开启后可按最新学习记录继续。','Automatic guidance is paused. Enable it to use your latest progress.')+'</p>';return;}
    if(!currentReply||currentInput?.week!==weekNow()||currentInput?.lang!==context().lang){
      host.textContent=error?L('教材暂未载入，重新打开可重试。','The readings could not load. Reopen to retry.'):L('正在整理本周学习记录…','Preparing this week’s study record…');return;
    }
    const {mode,cards,triggerId,reason}=currentReply;
    const week=currentInput.week,lang=currentInput.lang;
    const metrics=knownStates.map((s,i)=>'<div><b>'+currentInput.items.filter(j=>j.status===s).length+'</b><span>'+[L('待纠正','To revisit'),L('已纠正','Corrected'),L('已掌握','Mastered')][i]+'</span></div>').join('');
    const sourceLabel=mode==='ollama'?L('本机 AI 选读','Local AI selection'):usingServer?L('教材匹配 · 本机 AI 正在选读','Textbook match · local AI is selecting'):configured?L('教材匹配 · 模型本次未选读','Textbook match · model selection unavailable'):L('教材匹配','Textbook match');
    const activity=currentInput.activities.map(k=>actions[k][translation()]).join(L('、',', '));
    const question=triggerId&&index.questions.has(triggerId)?triggerId:null;
    const link=question?(question.startsWith('w')?'week'+week+'.html#q-'+encodeURIComponent(question):'lab.html?question='+encodeURIComponent(question)+'#q-'+encodeURIComponent(question)):'week'+week+'.html#practice';
    const expanded=new Set([...host.querySelectorAll('.tutor-reading details[open]')].map(el=>el.closest('article').dataset.cardKey));
    const focused=document.activeElement;
    const focusKey=focused?.closest('.tutor-reading')?.dataset.cardKey;
    const focusTag=['A','SUMMARY'].includes(focused?.tagName)?focused.tagName.toLowerCase():null;
    host.innerHTML='<div class="tutor-metrics">'+metrics+'</div><p class="tutor-history">'+(activity?L('已记录的活动：','Recorded activities: ')+esc(activity):L('尚无本周活动记录。','No activities recorded this week.'))+'</p>'+
      '<div class="tutor-why"><span role="status">'+esc(sourceLabel)+'</span><h3>'+esc((labels[reason]||labels.preview)[translation()])+'</h3>'+(question?'<p>'+L('对应练习','Related question')+' '+esc(question)+'</p>':'')+'</div>'+
      cards.map(card=>'<article class="tutor-reading" data-card-key="'+esc([card.chapter,card.book,card.point].join('-'))+'"><small>'+L(card.book==='en'?'英文教材':'中文教材',card.book==='en'?'English reading':'Chinese textbook')+' · '+L('第 '+card.sourceChapter+' 章','Ch. '+card.sourceChapter)+'</small><h4>'+esc(card.title)+'</h4><p>'+esc(card.summary)+'</p><details><summary>'+L('对照教材选段','Check the source passage')+'</summary><blockquote>'+esc(card.excerpt)+'</blockquote></details><a href="'+esc('sources.html?'+new URLSearchParams({chapter:card.chapter,book:card.book,point:card.point+1,version:lang}))+'">'+L('读对应小节','Open this passage')+' →</a></article>').join('')+
      '<a class="tutor-practice" href="'+esc(link)+'">'+(question?L('回到这道练习','Return to this question'):L('进入本周自测','Open this week’s self-check'))+' →</a>';
    for(const article of host.querySelectorAll('.tutor-reading')){
      if(expanded.has(article.dataset.cardKey))article.querySelector('details').open=true;
      if(focusKey===article.dataset.cardKey&&focusTag)article.querySelector(focusTag)?.focus({preventScroll:true});
    }
  }
  async function refresh(){
    const mine=++seq;
    if(!settings()){request?.abort();lastKey='';currentReply=null;currentInput=null;launcher();deliver();paint();return;}
    try{
      const initial=store.get(),current=weekNow();
      if(!dialog.open && !index && !initial.sims[current]?.tutorActivity &&
        !initial.sims[current]?.focusLesson && !Object.keys(initial.loop).length)return;
      index=await courseIndex();
      if(mine!==seq)return;
      const ctx=context(),week=weekNow(),input=learningEvidence(store.get(),index,week,ctx.lang,week===ctx.week?ctx.chapter:undefined);
      if(focusId && input.items.some(i=>i.id===focusId))input.focusId=focusId;
      const key=JSON.stringify(input);
      if(lastKey===key){launcher();deliver();return;}
      lastKey=key;request?.abort();request=null;error=false;usingServer=false;
      currentInput=input;currentReply=recommendFromIndex(index,input);launcher();deliver();paint();
      const cap=await capability();
      if(lastKey!==key||!settings())return;
      configured=cap.modelConfigured===true;
      if(!cap.api||(!dialog.open && !input.items.length && !input.activities.length))return;
      usingServer=configured;paint();
      const controller=new AbortController();request=controller;
      const timeout=setTimeout(()=>controller.abort(),45000);
      try{
        const getReply=()=>fetch('/api/tutor/recommend',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:controller.signal});
        let res=await getReply();
        if(res.ok){
          let reply=await res.json();
          if(reply.fallback==='model_busy' && dialog.open && !controller.signal.aborted){
            await new Promise(resolve=>setTimeout(resolve,1500));
            if(controller.signal.aborted)return;
            res=await getReply();
            if(res.ok)reply=await res.json();
          }
          if(lastKey===key&&settings()&&Array.isArray(reply.cards))currentReply=reply;
        }
      }finally{clearTimeout(timeout);if(request===controller){request=null;usingServer=false;paint();}}
    }catch{if(!currentReply){error=true;paint();}}
  }
  function schedule(){
    launcher();
    if(suspended)return;
    const toggle=dialog.querySelector('[data-tutor-enabled]');
    if(dialog.open && toggle && toggle.checked!==settings()){toggle.checked=settings();paint();}
    clearTimeout(debounce);debounce=setTimeout(refresh,450);
  }
  function open(event){
    const btn=event.target.closest('[data-tutor-launch]');
    if(!btn)return;
    openingButton=btn;focusId=btn.dataset.tutorQuestion;overrideWeek=Number(btn.dataset.forWeek)||null;
    if(currentReply?.fallback||(!currentInput?.items.length&&!currentInput?.activities.length))lastKey='';
    dialog.showModal();shell();refresh();
  }
  dialog.onclick=e=>{if(e.target.closest('[data-tutor-close]'))dialog.close();else if(e.target.closest('a'))dialog.close();};
  dialog.onchange=e=>{
    if(e.target.hasAttribute('data-tutor-week')){overrideWeek=Number(e.target.value);focusId=null;refresh();paint();}
    if(e.target.hasAttribute('data-tutor-enabled')){
      store.update(s=>{s.prefs.tutorEnabled=e.target.checked;});refresh();
    }
  };
  dialog.onclose=()=>{overrideWeek=null;focusId=null;openingButton?.focus({preventScroll:true});schedule();};
  document.addEventListener('click',open);
  store.subscribe(schedule);
  window.addEventListener('pagehide',()=>{suspended=true;seq++;lastKey='';clearTimeout(debounce);request?.abort();});
  window.addEventListener('pageshow',()=>{suspended=false;schedule();});
  return {sync(){launcher();if(dialog.open)shell();schedule();}};
}
