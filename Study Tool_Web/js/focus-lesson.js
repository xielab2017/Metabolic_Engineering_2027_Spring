import {calculateReaderExperiment,readerExperimentShell,mountReaderExperiments,readerObservation} from './reader-experiments.js';
import {focusCases} from './focus-cases.js';

const steps = [['预测', 'Predict', 6], ['读图', 'Read the figure', 9], ['对照工况', 'Compare runs', 15], ['交班', 'Handover', 10]];
const direction = [{zh:'缩短或降低',en:'Declines'}, {zh:'保持相同',en:'Stays the same'}, {zh:'延长或提高',en:'Increases'}];
const assignments = ['A1','A2','A3','A3','A3','A4','A5','TEAM'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let modalWeek = null;

function clean(raw, mission) {
  const completed = Number.isInteger(raw?.completed) ? Math.max(0,Math.min(4,raw.completed)) : 0;
  return {
    completed,
    stage:Number.isInteger(raw?.stage) ? Math.min(Math.max(raw.stage,0),completed,3) : Math.min(completed,3),
    prediction:[0,1,2].includes(raw?.prediction) ? raw.prediction : null,
    claim:[0,1].includes(raw?.claim) ? raw.claim : null,
    sawChange:raw?.sawChange === true,
    freeValue:Number.isFinite(raw?.freeValue) ? raw.freeValue : null,
    exploreOpen:raw?.exploreOpen===true,
    selectedRun:raw?.selectedRun === 1 ? 1 : 0,
    note:typeof raw?.note === 'string' ? raw.note.slice(0,1200) : '',
    ready:completed === 4 && raw?.claim === mission.supported
  };
}

// The student explicitly starts a modal to put other tools outside the active focus order.
export function mountFocusLesson(host,{week,lang,store,rows,plates,onHandoff}) {
  if (!host) return;
  const mission = focusCases[week-1], lower = rows.find(r=>r.chapter===week*2-1), upper = rows.find(r=>r.chapter===week*2);
  const plate = plates?.find(p=>p.chapter===lower.chapter);
  const pic = './assets/atlas/w'+String(week).padStart(2,'0')+'.webp';
  const choices = mission.choices ?? direction, aid = assignments[week-1];
  const say = (zh,en) => lang==='en' ? en : zh;
  const cv = item => esc(item[lang]);
  const stageLabel = i => say(steps[i][0],steps[i][1]);
  const get = () => clean(store.get().sims[week]?.focusLesson,mission);
  const save = patch => store.update(s=>{
    const sim=s.sims[week]??={};
    sim.focusLesson={...clean(sim.focusLesson,mission),...patch};
  });
  let unbindExperiment;
  const stageName = n => say('第 '+n+' 章','Chapter '+n);
  const target = label => '<button type="button" data-focus-do="next" class="fl-primary">'+esc(label)+' →</button>';
  host.setAttribute('aria-label',say('40 分钟聚焦课堂','40-minute focus lesson'));
  host.classList.add('focus-lesson');
  host.innerHTML='<div data-focus-cover></div><dialog class="fl-dialog" aria-labelledby="fl-title"></dialog>';
  const cover=host.querySelector('[data-focus-cover]'), dlg=host.querySelector('dialog');
  const paintCover = () => {
    const s=get();
    const action=s.ready?say('查看交班记录','View handover'):s.completed||s.prediction!==null?say('继续课堂','Resume lesson'):say('进入聚焦课堂','Start focus lesson');
    cover.innerHTML='<div class="fl-launch"><div><p class="fl-kicker">'+say('课堂任务 · 建议 40 分钟','Class session · 40 min suggested')+'</p><h2>'+cv(mission.title)+'</h2><p>'+steps.map((_,i)=>stageLabel(i)).join(' → ')+'</p></div><div><button type="button" class="fl-primary" data-focus-do="open">'+action+' →</button><small>'+say('已完成 ','Completed ')+s.completed+' / 4</small></div></div>';
  };
  const readout = (run,locale=lang) => calculateReaderExperiment(upper.chapter,run===0?mission.baseline:mission.changed,locale);
  function results(s) {
    return '<div class="fl-results">'+[0,1].map((run)=>{
      const label=run===0?mission.a:mission.b, enabled=run===0||s.sawChange;
      return '<div class="'+(s.selectedRun===run?'fl-active':'')+'"><small>'+say(run===0?'基线 A':'改变后 B',run===0?'Baseline A':'Changed run B')+'</small><span>'+cv(label)+'</span><strong>'+esc(enabled?readout(run).output:say('待操作','Awaiting run'))+'</strong></div>';
    }).join('')+'</div>';
  }
  function figureTask(s) {
    const tried=s.claim!==null, correct=s.claim===mission.supported;
    return '<div class="fl-task fl-figure-task"><figure>'+(plate?'<a href="figure.html?chapter='+lower.chapter+'" target="_blank" rel="noopener"><img src="./'+esc(plate.path)+'" alt="'+cv(lower.figure.caption)+'"></a>':'')+
      '<figcaption>'+stageName(lower.chapter)+' · '+say('图 ','Fig. ')+esc(lower.figure.number)+' · '+cv(lower.figure.caption)+' · <a href="figure.html?chapter='+lower.chapter+'" target="_blank" rel="noopener">'+say('放大原图','Enlarge')+' ↗</a></figcaption></figure><div><h3>'+say('哪一句能由这张图支持？','Which claim does this figure support?')+'</h3><div class="fl-options">'+mission.claims.map((q,i)=>'<button type="button" data-focus-claim="'+i+'" '+(s.completed>=2?'disabled ':'')+'aria-pressed="'+(s.claim===i)+'">'+cv(q)+'</button>').join('')+'</div><div role="status" class="fl-feedback">'+(tried?'<strong>'+say(correct?'证据吻合':'再看图中测量了什么',correct?'Supported by the figure':'Look again at what was measured')+'</strong><p>'+cv(lower.figure.guide)+'</p>':'')+'</div></div></div>';
  }
  function experimentTask(s) {
    const run=s.selectedRun, actual=readout(run), before=readout(0);
    return '<div class="fl-task"><p class="fl-kicker">'+stageName(upper.chapter)+' · '+say('教材模型','Textbook model')+'</p><h3>'+cv(mission.setting)+'</h3><p>'+esc(before.label)+'</p>'+results(s)+
      '<div class="fl-options fl-inline">'+[0,1].map((v)=>'<button type="button" data-focus-run="'+v+'" aria-pressed="'+(run===v)+'">'+say(v===0?'读基线 A':'应用工况 B',v===0?'Inspect baseline A':'Apply condition B')+'</button>').join('')+'</div>'+
      '<div class="fl-feedback" role="status"><p>'+esc(actual.interpretation)+'</p>'+(s.sawChange?'<strong>'+say(s.prediction===mission.answer?'本次预测与模型读数一致。':'用 A、B 两组读数重新检查预测。',s.prediction===mission.answer?'Your prediction matches these model readings.':'Revisit your prediction using both model readings.')+'</strong>':'')+'</div>'+
      (s.sawChange?'<details class="fl-explore" '+(s.exploreOpen?'open':'')+'><summary>'+say('调一个参数，检验预测在其他工况是否成立','Change a parameter and test the prediction at other settings')+'</summary>'+readerExperimentShell(upper.chapter,lang,s.freeValue??mission.changed)+'</details>':'')+
      '<a class="fl-source" href="experiment.html?chapter='+upper.chapter+'" target="_blank" rel="noopener">'+say('打开本章完整交互图','Explore the chapter graph')+' ↗</a></div>';
  }
  function handover(s) {
    return '<div class="fl-task"><p class="fl-kicker">'+say('两章证据 → ','Evidence from both chapters → ')+aid+'</p><h3>'+cv(mission.exit)+'</h3>'+results(s)+
      '<label class="fl-notes">'+say('我的结论与待验证条件','My conclusion and what still needs testing')+'<textarea rows="3" maxlength="1200" data-focus-note>'+esc(s.note)+'</textarea></label></div>';
  }
  function writeEvidence(s) {
    const evidence = locale => {
      const model=readout(0,locale);
      return [
        (locale==='en'?'Prediction: ':'我的预测：')+choices[s.prediction][locale],
        (locale==='en'?'Figure ':'图 ')+lower.figure.number+' · '+mission.claims[mission.supported][locale],
        model.label+' · A ('+mission.a[locale]+') '+model.output+' → B ('+mission.b[locale]+') '+readout(1,locale).output,
        ...(s.freeValue===null?[]:[(locale==='en'?'Additional run':'自主工况')+' · '+readerObservation(upper.chapter,s.freeValue,locale)]),
        s.note.trim()
      ].join('\n');
    };
    store.update(state=>{
      const record=state.bench[aid]??={};
      const notes=record.chapterEvidence??=[];
      const entry={focusWeek:week, week, readerChapter:upper.chapter, chapter:mission.title, figure:lower.figure.number, observation:{zh:evidence('zh'),en:evidence('en')}, savedAt:new Date().toISOString()};
      const i=notes.findIndex(n=>n.focusWeek===week);
      if(i<0) notes.push(entry); else notes[i]=entry;
      state.sims[week].focusLesson={...s,completed:4};
    });
    onHandoff?.(aid);
  }
  function draw(focus,notice='') {
    const s=get(), i=s.stage;
    const title=s.ready&&i===3?say('交班记录已存入 ','Handover saved to ')+aid:cv(mission.title);
    const nav=steps.map((_,n)=>'<button type="button" data-focus-stage="'+n+'" '+(n>s.completed?'disabled ':'')+'aria-current="'+(n===i?'step':'false')+'"><span>'+ (n<s.completed?'✓ ':'')+stageLabel(n)+'</span><small>'+steps[n][2]+' min</small></button>').join('');
    const prediction='<div class="fl-task fl-prediction"><div><p class="fl-kicker">'+stageName(upper.chapter)+' · '+say('工况预报','Condition forecast')+'</p><h3>'+cv(mission.ask)+'</h3><p>'+cv(mission.setting)+'</p><div class="fl-options">'+choices.map((opt,v)=>'<button type="button" data-focus-predict="'+v+'" aria-pressed="'+(s.prediction===v)+'" '+(s.completed?'disabled':'')+'>'+cv(opt)+'</button>').join('')+'</div></div><figure><img src="'+pic+'" alt=""><figcaption>'+say('AI 生成的本周教学场景','AI-generated weekly illustration')+'</figcaption></figure></div>';
    const complete=s.ready&&i===3;
    let footer;
    if(complete)footer='<button type="button" class="fl-primary" data-focus-do="work">'+say('查看作业工作台','Open assignment workbench')+' →</button>';
    else if(i===3)footer=target(say('保存交班到 ','Save handover to ')+aid);
    else footer=target(say('记录并继续','Record and continue'));
    unbindExperiment?.();
    dlg.innerHTML='<header><div><p class="fl-kicker">W'+String(week).padStart(2,'0')+' · '+say('聚焦课堂','Focus lesson')+'</p><h2 id="fl-title" tabindex="-1">'+title+'</h2></div><div class="fl-tools"><button type="button" data-tutor-launch data-for-week="'+week+'" aria-haspopup="dialog">'+say('学习辅导','Study guide')+'</button><button type="button" data-focus-do="language" lang="'+say('en','zh')+'">'+say('EN','中文')+'</button><button type="button" data-focus-do="close">'+say('返回周页','Back to week')+'</button></div></header>'+
      '<nav class="fl-stages" aria-label="'+say('建议课堂节奏','Suggested class pacing')+'">'+nav+'</nav>'+
      (i===0?prediction:i===1?figureTask(s):i===2?experimentTask(s):complete?'<div class="fl-task"><h3>'+cv(mission.exit)+'</h3>'+results(s)+'<blockquote>'+esc(s.note)+'</blockquote></div>':handover(s))+
      '<footer><small role="status" class="fl-status">'+esc(notice||say('建议 '+steps[i][2]+' 分钟','Suggested '+steps[i][2]+' minutes'))+'</small>'+footer+'</footer>';
    const expand=dlg.querySelector('.fl-explore');
    if(expand){
      expand.ontoggle=()=>{if(expand.isConnected && get().exploreOpen!==expand.open)save({exploreOpen:expand.open});};
      unbindExperiment=mountReaderExperiments(expand,{lang,write:(_chapter,value)=>save({freeValue:value})});
    }
    if(focus)dlg.querySelector(focus)?.focus({preventScroll:true});
  }
  function open() {
    if(dlg.open)return;
    modalWeek=week;draw();
    dlg.showModal();dlg.querySelector('#fl-title').focus();
  }
  function close(){
    modalWeek=null;dlg.close();paintCover();cover.querySelector('button').focus({preventScroll:true});
  }
  host.refreshFocus=()=>{paintCover();if(dlg.open)draw();};
  host.oninput=event=>{if(event.target.matches('[data-focus-note]'))save({note:event.target.value});};
  dlg.oncancel=event=>{event.preventDefault();close();};
  host.onclick=event=>{
    const button=event.target.closest('button');if(!button||!host.contains(button))return;
    const d=button.dataset,s=get();
    if(d.focusPredict!==undefined&&s.completed===0){save({prediction:Number(d.focusPredict)});draw('[data-focus-predict="'+d.focusPredict+'"]');return;}
    if(d.focusClaim!==undefined){
      if(s.completed<2)save({claim:Number(d.focusClaim)});
      draw('[data-focus-claim="'+d.focusClaim+'"]');return;
    }
    if(d.focusRun!==undefined){const selectedRun=Number(d.focusRun);save({selectedRun,sawChange:s.sawChange||selectedRun===1});draw('[data-focus-run="'+selectedRun+'"]');return;}
    if(d.focusStage!==undefined){const stage=Number(d.focusStage);if(stage<=s.completed){save({stage});draw('#fl-title');dlg.scrollTop=0;}return;}
    if(d.focusDo==='open')return open();
    if(d.focusDo==='close')return close();
    if(d.focusDo==='language'){
      const headerButton=document.querySelector('[data-language="'+say('en','zh')+'"]');headerButton?.click();return;
    }
    if(d.focusDo==='work'){close();const work=document.getElementById('workbench');if(work){let node=work.parentElement;while(node){if(node.tagName==='DETAILS')node.open=true;node=node.parentElement;}location.hash='workbench';work.scrollIntoView();}return;}
    if(d.focusDo!=='next')return;
    const warning=[s.prediction===null&&say('先留下你的预测。','Choose your prediction first.'),s.claim!==mission.supported&&say('再看原图，选出有证据支持的陈述。','Inspect the figure and select the supported claim.'),!s.sawChange&&say('先应用工况 B，查看变化后的读数。','Apply condition B to see the changed reading.'),!s.note.trim()&&say('写下一句自己的判断，再存入作业。','Write your judgement before saving the handover.')][s.stage];
    if(warning){dlg.querySelector('.fl-status').textContent=warning;return;}
    if(s.stage===3)writeEvidence(s);else save({stage:s.stage+1,completed:Math.max(s.completed,s.stage+1)});
    paintCover();draw('#fl-title');dlg.scrollTop=0;
  };
  paintCover();
  if(modalWeek===week)open();
}
