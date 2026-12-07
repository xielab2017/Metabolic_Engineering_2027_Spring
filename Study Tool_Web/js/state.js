export const STATE_KEY = 'fluxlab-v7-state';
export const CURRENT_VERSION = 8;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = v => JSON.parse(JSON.stringify(v));
const safeKey = k => !['__proto__', 'constructor', 'prototype'].includes(k);
export function emptyState() {
  return {version:8,loop:{},lab:{rated:{},revealed:{},hintUsed:{},stepsShown:{},answers:{},seq:[],sel:null,userQs:[],drafts:[],labwrong:{}},en:{},bench:{},sims:{},relearn:{},prefs:{},gates:{},visits:{},lastWeek:1};
}
export function migrateState(input) {
  if (!object(input) || ![7,8].includes(input.version)) throw new Error('unsupported_version');
  for (const key of ['loop','lab','en']) if (!object(input[key])) throw new Error('invalid_state');
  const raw=JSON.stringify(input);
  if(raw.length>2_000_000) throw new Error('oversize_state');
  JSON.parse(raw, (key,value)=> { if(!safeKey(key)) throw new Error('invalid_state'); return value; });
  const state={...emptyState(),...clone(input),version:8};
  state.lab={...emptyState().lab,...state.lab};
  for(const key of ['bench','sims','relearn','prefs','gates','visits']) {
    if(state[key] !== undefined && !object(state[key])) throw new Error('invalid_state');
  }
  const statuses=['new','open','mastered','corrected'];
  const phases=['ask','wrongfb','relearn','retest','done','reveal',null];
  const fail=()=>{throw new Error('invalid_state');};
  const mapValues=(map,predicate)=>{if(!object(map)||!Object.values(map).every(predicate))fail();};
  const stringMap=map=>mapValues(map,x=>typeof x==='string');
  stringMap(state.lab.answers);
  for(const key of ['rated','revealed','hintUsed','stepsShown','labwrong'])if(!object(state.lab[key]))fail();
  mapValues(state.lab.hintUsed,x=>Number.isInteger(x)&&x>=0);
  mapValues(state.lab.stepsShown,x=>Number.isInteger(x)&&x>=0);
  if(state.lab.sel!==null&&typeof state.lab.sel!=='string')fail();
  if(!Array.isArray(state.lab.seq)&&!(Number.isInteger(state.lab.seq)&&state.lab.seq>=0))fail();
  for(const key of ['userQs','drafts']){
    if(!Array.isArray(state.lab[key]))fail();
    for(const q of state.lab[key]){if(!object(q)||typeof q.stem!=='string')fail();for(const f of ['id','uid','type','sim','origin'])if(q[f]!==undefined&&typeof q[f]!=='string')fail();if(q.has_image!==undefined&&typeof q.has_image!=='boolean')fail();}
  }
  for(const e of Object.values(state.en)){if(!object(e))fail();if(e.draft!==undefined&&typeof e.draft!=='string')fail();}
  for(const record of Object.values(state.bench)){
    if(!object(record))fail();
    if(record.fields!==undefined)stringMap(record.fields);
    if(record.stages!==undefined)mapValues(record.stages,x=>typeof x==='boolean');
    if(record.carbonMap!==undefined)mapValues(record.carbonMap,x=>(typeof x==='string'||typeof x==='number')&&(x===''||(Number.isFinite(Number(x))&&Number(x)>=0&&Number(x)<=100)));
  }
  mapValues(state.sims,object);
  for(const [week,sim] of Object.entries(state.sims)){
    if(sim.tutorActivity!==undefined){
      if(!object(sim.tutorActivity))fail();
      for(const [ch,activities] of Object.entries(sim.tutorActivity)){
        if(!/^(?:[1-9]|1[0-6])$/.test(ch)||Math.ceil(Number(ch)/2)!==Number(week)||!Array.isArray(activities)||activities.length>5||activities.some(a=>!['figure','experiment','example','sources','assignment'].includes(a)))fail();
      }
    }
    const reader=sim.reader;
    if(reader===undefined)continue;
    const inWeek=n=>Number.isInteger(n)&&n>=1&&n<=16&&Math.ceil(n/2)===Number(week);
    if(!object(reader)||reader.chapter!==undefined&&!inWeek(reader.chapter))fail();
    for(const [key,valid] of [['revealed',v=>typeof v==='boolean'],['experiments',Number.isFinite]]){
      if(reader[key]===undefined)continue;
      if(!object(reader[key])||Object.entries(reader[key]).some(([ch,v])=>!inWeek(Number(ch))||!valid(v)))fail();
    }
  }
  for(const gate of Object.values(state.gates)){if(!object(gate)||gate.reason!==undefined&&typeof gate.reason!=='string'||gate.submitted!==undefined&&typeof gate.submitted!=='boolean')fail();}
  for(const task of Object.values(state.relearn)){
    if(!object(task)||!Number.isInteger(task.week)||task.week<1||task.week>8||typeof task.target!=='string'||!['slider','notes','judge'].includes(task.action))fail();
    if(task.returnUrl!==undefined&&(typeof task.returnUrl!=='string'||! /^(?:week[1-8]|lab|index)\.html(?:[?#].*)?$/.test(task.returnUrl)))fail();
  }
  for (const [id,entry] of Object.entries(state.loop)) {
    if(!object(entry) || !statuses.includes(entry.status) || (entry.phase!=null&&!phases.includes(entry.phase))) throw new Error('invalid_state');
    for(const field of ['answerDraft','reason','title','src','fb'])if(entry[field]!==undefined&&typeof entry[field]!=='string')fail();
    if(entry.rt && !entry.phase) entry.phase=entry.rt.phase;
    if(entry.phase!=null&&!phases.includes(entry.phase))fail();
    if(['open','corrected'].includes(entry.status))entry.everWrong=true;
    if(entry.phase==='relearn' && !state.relearn[id]) entry.phase='wrongfb';
    // The actual v7 W1 namespace is w1-c1 / w1-v1. Retain unknown IDs, too.
    if(/^(c[1-4]|v[1-8])$/.test(id) && !state.loop['w1-'+id]) state.loop['w1-'+id]=clone(entry);
  }
  for(const [id,wrong] of Object.entries(state.lab.labwrong)) {
    if(!object(wrong))fail();
    if(!state.loop[id])state.loop[id]={status:'open',everWrong:true,phase:'wrongfb',title:typeof wrong.title==='string'?wrong.title:id,fb:typeof wrong.mis==='string'?wrong.mis:'',src:'lab'};
  }
  return state;
}
export function createStore(storage=null,eventTarget=null) {
  let available=!!storage, state=emptyState();
  const listeners=new Set();
  let warning='';
  if(storage) try {
    storage.setItem('__fluxlab_probe','1'); storage.removeItem('__fluxlab_probe');
    const saved=storage.getItem(STATE_KEY);
    if(saved) state=migrateState(JSON.parse(saved));
  } catch(e) { if(e.message==='unsupported_version'||e.message==='invalid_state') warning=e.message; else available=false; }
  const notify=(external,reason)=>listeners.forEach(f=>f({external,reason,state:clone(state),available,warning}));
  function update(mutator) {
    if(available) try {
      const latest=storage.getItem(STATE_KEY); if(latest) state=migrateState(JSON.parse(latest));
    } catch(e) { if(e.message==='unsupported_version') {warning=e.message;available=false;} }
    const next=clone(state); mutator(next); state=next;
    if(available) try { storage.setItem(STATE_KEY,JSON.stringify(state)); } catch {available=false;}
    notify(false); return clone(state);
  }
  function refresh() {
    if(available) try { const raw=storage.getItem(STATE_KEY);if(raw){const next=migrateState(JSON.parse(raw));if(JSON.stringify(next)!==JSON.stringify(state)){state=next;notify(true);}} } catch {}
  }
  const onStorage=e=>{if(e.key===STATE_KEY)refresh();};
  eventTarget?.addEventListener('storage',onStorage);
  eventTarget?.addEventListener('focus',refresh);
  return {
    get:()=>clone(state), update, refresh,
    available:()=>available, warning:()=>warning,
    subscribe:f=>(listeners.add(f),()=>listeners.delete(f)),
    export:()=>({...clone(state),exported_from:'fluxlab-companion',savedAt:new Date().toISOString()}),
    import(input){const next=migrateState(input);state=next;if(available)try{storage.setItem(STATE_KEY,JSON.stringify(next));}catch{available=false;}notify(true,'import');return clone(state);},
    dispose(){eventTarget?.removeEventListener('storage',onStorage);eventTarget?.removeEventListener('focus',refresh);listeners.clear();}
  };
}
export function entryFor(state,q) {
  const e=state.loop[q.id] || {};
  return {status:'new',everWrong:false,phase:'ask',attempts:0,...e};
}
export function recordAnswer(store,q,correct,details={}) {
  return store.update(s=>{
    const prev=entryFor(s,q);
    s.loop[q.id]={...prev,...details,title:typeof q.title==='object'?q.title.en:q.title,week:q.week,src:q.id.startsWith('EN')?'lab-en':'week'+q.week,attempts:prev.attempts+1,everWrong:prev.everWrong||!correct,status:correct?(prev.everWrong?'corrected':'mastered'):'open',phase:correct?'done':'wrongfb',updatedAt:Date.now()};
    if(correct) delete s.relearn[q.id];
  });
}
export function startRelearn(store,q,returnUrl) {
  return store.update(s=>{
    const e=entryFor(s,q);if(e.status!=='open')return;
    s.loop[q.id]={...e,phase:'relearn'};
    s.relearn[q.id]={...q.relearn,returnUrl,startedAt:Date.now(),completedAt:null};
  });
}
export function completeAction(store,week,target,action) {
  const matched=[];
  store.update(s=>{
    for(const [qid,task] of Object.entries(s.relearn)) {
      if(task.week===week && task.target===target && task.action===action && s.loop[qid]?.phase==='relearn') {
        task.completedAt=Date.now();s.loop[qid].phase='retest';
        s.loop[qid].previousOrder=s.loop[qid].choiceOrder;
        s.loop[qid].choiceOrder=null;s.loop[qid].selectedChoice=null;s.loop[qid].reason='';s.loop[qid].answerDraft='';matched.push(qid);
      }
    }
  });
  return matched;
}
export function summary(state,questions) {
  const result={mastered:0,corrected:0,open:0,total:0};
  const ids=new Set();
  for(const q of questions)if(q.status!=='pending'&&!ids.has(q.id)){ids.add(q.id);result.total++;const s=state.loop[q.id]?.status;if(s in result)result[s]++;}
  return result;
}
