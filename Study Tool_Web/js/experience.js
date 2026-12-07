import {createFactoryScene} from './factory-scene.js';
import {defaultSceneState,calculateFactory,evaluateMissionStep} from './mission-engine.js';

const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const round=(v,n=2)=>typeof v==='number'&&Number.isFinite(v)?v.toFixed(n):String(v??'—');
const definitions={
 feed:{zh:'进料阀',en:'FEED VALVE',min:0,max:100,step:1,unit:'%'},
 oxygen:{zh:'曝气能力',en:'AERATION',min:0,max:100,step:1,unit:'%'},
 allocation:{zh:'生产碳流',en:'PRODUCT ALLOCATION',min:0,max:100,step:1,unit:'%'},
 intervention:{zh:'通路改造',en:'PATHWAY INTERVENTION',min:0,max:100,step:1,unit:'%'},
 cofactor:{zh:'NADPH 再生',en:'NADPH REGENERATION',min:0,max:100,step:1,unit:'%'},
 switchTime:{zh:'生产切换',en:'PHASE SWITCH',min:0,max:48,step:.5,unit:'h'},
 recovery:{zh:'回收效率',en:'RECOVERY',min:.5,max:1,step:.01,unit:'fraction'}
};
const aliases={impeller:'vessel',cell:'chassis',pathway:'flux',export:'transport'};
const mapped=id=>aliases[id]||id;
const controlGroups={1:['feed','oxygen','allocation'],2:['feed','intervention','allocation'],3:['oxygen','cofactor','intervention'],4:['feed','allocation','switchTime'],5:['feed','oxygen','allocation'],6:['feed','allocation','oxygen'],7:['intervention','cofactor','allocation'],8:['feed','allocation','recovery']};
function chart(series,lang,{xUnit='h'}={}){
 if(!series?.length)return '';
 const data=series.slice(0,3),points=data.flatMap(s=>s.points||[]);const xmax=Math.max(1,...points.map(p=>p[0])),ymax=Math.max(1,...points.map(p=>p[1]));
 const colors=['#61e7c2','#af8dff','#f2bd79'];
 return `<svg viewBox="0 0 470 148" role="img" aria-label="${lang==='zh'?'教学仿真曲线':'Teaching-simulation curve'}"><path d="M36 12V118H458M36 65H458" stroke="#27414c" fill="none"/><text x="36" y="138" fill="#9bb1bc" font-size="10">0</text><text x="390" y="138" fill="#9bb1bc" font-size="10">${round(xmax,0)} ${escape(xUnit)}</text>${data.map((s,i)=>`<path d="${(s.points||[]).map((p,j)=>`${j?'L':'M'}${36+p[0]/xmax*415},${116-p[1]/ymax*100}`).join(' ')}" fill="none" stroke="${s.color||colors[i]}" stroke-width="2.3" stroke-linejoin="round"/>`).join('')}</svg><div class="experience-chart-legend">${data.map((s,i)=>`<span><i style="background:${s.color||colors[i]}"></i>${escape(typeof s.name==='object'?s.name[lang]:s.name)}</span>`).join('')}</div>`;
}
export function mountFactoryExperience(host,{week=1,lang='zh',data,chapter,plate,mountLens,read=()=>null,write=()=>{},onAction=()=>{},onEvidence=()=>{},onOpenReference=()=>{}}={}){
 const T=(zh,en)=>lang==='en'?en:zh,V=o=>typeof o==='object'?(o?.[lang]||o?.en||o?.zh||''):String(o??'');
 const weeks=data?.weeks||data||[],lesson=weeks.find(w=>w.week===week)||weeks[week-1];
 if(!lesson)throw Error('Missing scene mission for week '+week);
 const saved=read()||{};let params={...defaultSceneState(week),...(saved.params||lesson.missions[0].startState||{})},selected=saved.selected||'vessel',view=params.view||'vessel';
 if(!params.caseProduct&&week<=2)params.caseProduct=week===2?'lycopene':'lysine';
 const dialKeys=(lesson.controls||controlGroups[week]).filter(key=>definitions[key]);
 const definition=key=>week===6&&key==='feed'?{...definitions[key],zh:'底物预算',en:'SUBSTRATE BUDGET',scale:.1,unit:'model units'}:week===6&&key==='allocation'?{...definitions[key],zh:'产品目标权重',en:'PRODUCT OBJECTIVE'}:week===8&&key==='recovery'?{...definitions[key],zh:'第二段回收',en:'SECOND-STAGE RECOVERY'}:definitions[key];
 let activePanel=saved.activePanel||'mission',contrast=null;
 let missionIndex=saved.missionIndex||0,progress={...saved.progress},observed=new Set(saved.observed||[]),notebook=[...(saved.notebook||[])],speed=4,frame=0,accumulator=0,prevTime=0,lastPersist=0,disposed=false,compareA=saved.compareA||null,compareB=saved.compareB||null;
 if(missionIndex>=lesson.missions.length)missionIndex=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(saved.params?.running===undefined)params.running=!reduced;
 if(params.phase>=48)params.running=false;
 const $=s=>host.querySelector(s);
 const views=[['plant',T('工厂全景','PLANT')],['vessel',T('发酵罐','BIOREACTOR')],['cell',T('进入细胞','INSIDE THE CELL')],['pathway',T('代谢通路','PATHWAYS')]];
 host.className='factory-experience';host.dataset.week=week;
 host.innerHTML=`<header class="experience-top"><div><span class="experience-kicker">FLUXLAB / ${T('三维现场','3D FIELD STUDIO')}</span><h2>${escape(V(lesson.title))}</h2></div><div class="experience-location"><i></i>${escape(V(lesson.location))}</div><button type="button" data-fullscreen aria-label="${T('展开实验场景','Expand scene')}">⛶</button></header>
 <div class="field-objectbar"><span>${T('检查部件','Inspect')}</span><nav class="experience-objects" aria-label="${T('现场部件','Field components')}">${lesson.focusObjects.map(o=>`<button type="button" data-object="${escape(o.id)}" aria-pressed="false">${escape(V(o.label))}</button>`).join('')}</nav><button type="button" data-library>${T('知识工具箱','Concepts & tools')} ↗</button></div>
 <div class="experience-layout"><div class="experience-center">
 <div class="field-view-tools"><nav class="experience-viewbar" aria-label="${T('现场视角','Scene views')}">${views.map(([id,label])=>`<button type="button" data-view="${id}" aria-pressed="${view===id}">${label}</button>`).join('')}</nav><div class="field-orbit"><button type="button" data-focus title="${T('聚焦选中对象','Focus selected object')}">${T('聚焦','Focus')}</button><button type="button" data-isolate aria-pressed="false">${T('隔离','Isolate')}</button></div></div>
 <div class="field-glass"><div class="experience-viewport" data-scene><div class="scene-loading">${T('正在搭建细胞工厂…','Building the cell factory…')}</div></div>
 <div class="field-view-tag"><i></i><span data-view-label></span></div>
 ${week<=2?`<div class="experience-casebar"><span>${T('案例','Case')}</span>${[['lysine',T('赖氨酸','Lysine')],['lactate',T('乳酸','Lactate')],['lycopene',T('番茄红素','Lycopene')]].map(([id,label])=>`<button type="button" data-case="${id}" aria-pressed="${params.caseProduct===id}">${label}</button>`).join('')}</div>`:''}
 </div>
 <div class="experience-playbar"><button type="button" data-play class="play-toggle" aria-label="${T('暂停或继续运行','Pause or resume')}" aria-pressed="${params.running}">${params.running?'Ⅱ':'▶'}</button><div class="simulation-time"><strong data-time>00.0</strong><span>h / 48</span></div><input type="range" min="0" max="48" step="0.1" value="${params.phase||0}" data-timeline aria-label="${T('回放发酵时间','Scrub simulation time')}"><select data-speed aria-label="${T('时间加速','Playback speed')}"><option value="1">1×</option><option value="4" selected>4×</option><option value="12">12×</option></select><button type="button" data-reset aria-label="${T('回到起始工况','Reset operating conditions')}">↺</button><button type="button" data-capture aria-label="${T('保存场景截图','Capture scene')}">▣</button></div></div>
 <aside class="experience-right"><div class="experience-panel-tabs"><button type="button" data-panel="mission" aria-pressed="true">${T('当前任务','Assignment')}</button><button type="button" data-panel="knowledge">${T('部件观察','Inspector')}</button></div>
 <div data-mission-pane><div class="mission-switcher">${lesson.missions.map((m,i)=>`<button type="button" data-mission="${i}" aria-pressed="${i===missionIndex}">${escape(V(m.title))}</button>`).join('')}</div><div data-mission-content></div></div><div data-knowledge-pane hidden></div></aside></div>
 <details class="field-observations"><summary>${T('过程解释与模型提示','Process interpretation and model notes')}</summary><div class="experience-observation"><p data-explanation></p><div data-warning hidden></div></div></details>
 <div class="experience-console"><div class="console-heading"><span class="experience-kicker">${T('操作台 · 改变工况，看见后果','OPERATE · CHANGE CONDITIONS, SEE CONSEQUENCES')}</span><span>${T('控制值为教学设定，不是工业设备实测设定点','Controls are teaching settings, not measured industrial set points')}</span></div><div class="experience-controls" style="--dial-count:${dialKeys.length}">${dialKeys.map(key=>{const d=definition(key),value=params[key]??d.min;return `<label class="operator-control"><span>${T(d.zh,d.en)}</span><div class="operator-dial" data-dial="${key}"><i></i><strong data-readout="${key}">${d.unit==='fraction'?round(value*100,0):round(value*(d.scale||1),key==='switchTime'||d.scale?1:0)}<small>${d.unit==='fraction'?'%':d.unit}</small></strong></div><input type="range" data-operate="${key}" min="${d.min}" max="${d.max}" step="${d.step}" value="${value}" aria-label="${T(d.zh,d.en)}"></label>`;}).join('')}<div class="operator-options" data-options></div><div class="experience-live-metrics" data-metrics></div></div></div>
 <div class="experience-evidence"><div class="experience-trend"><div class="evidence-heading"><strong>${T('情景重放轨迹','SCENARIO REPLAY')}</strong><div><button type="button" data-snapshot="a">${T('记录基线 A','CAPTURE A')}</button><button type="button" data-snapshot="b">${T('记录改造 B','CAPTURE B')}</button><button type="button" data-compare>${T('同边界对比','COMPARE')}</button></div></div><div data-chart></div><div data-comparison hidden></div></div><div class="experience-log"><div class="evidence-heading"><strong>${T('现场观察记录','FIELD NOTEBOOK')}</strong><button type="button" data-observe>${T('记录当前现象','RECORD OBSERVATION')} +</button></div><div data-notebook></div></div></div><p class="experience-model-note" data-model-note>${escape(V(lesson.sceneCaption))}</p><details class="experience-assumptions"><summary>${T('模型边界、单位与来源','Model boundary, units & sources')}</summary><div data-assumptions></div></details>`;
 let scene;try{scene=createFactoryScene($('[data-scene]'),{week,lang,initial:{...params,view,selectedObject:selected,cameraPose:saved.cameraPose},onSelect:selectObject,onState:patch=>{if(patch.view){const previousView=view;view=patch.view;params.view=view;if(scene&&view!==previousView)processAction('switch','view',{...params,view:previousView});host.querySelectorAll('[data-view]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.view===view)));$('[data-view-label]').textContent=views.find(x=>x[0]===view)?.[1]||view;}if(patch.isolate===null)$('[data-isolate]').setAttribute('aria-pressed','false');if(typeof patch.running==='boolean'){params.running=patch.running;paintPlayback();}},onMetrics:()=>{}});}catch(error){$('[data-scene]').innerHTML=`<div class="scene-loading">${escape(T('场景未能初始化，请刷新或使用新版浏览器。','Scene initialization failed; refresh or use a current browser.'))}</div>`;console.error(error);}
 function paintPlayback(){
   const button=$('[data-play]'),atEnd=Number(params.phase)>=48;
   button.textContent=params.running?'Ⅱ':atEnd?'↻':'▶';
   button.setAttribute('aria-pressed',String(params.running));
   button.setAttribute('aria-label',params.running?T('暂停模拟时钟','Pause simulation clock'):atEnd?T('从 0 h 重播当前工况','Replay these settings from 0 h'):T('继续模拟时钟','Resume simulation clock'));
 }
 function snapshotState(){return {params:{...params,view},cameraPose:scene?.getCameraPose?.()||saved.cameraPose,selected,missionIndex,activePanel,progress:{...progress},observed:[...observed],notebook:[...notebook],compareA,compareB};}
 function persist(){write(snapshotState());}
 function missionContent(){const mission=lesson.missions[missionIndex],done=progress[mission.id]||[];const current=mission.steps.find(s=>!done.includes(s.id));$('[data-mission-content]').innerHTML=`<div class="field-mission-progress"><span>${T('任务进度','Progress')}</span><strong>${done.length} / ${mission.steps.length}</strong></div>
 <div class="mission-goal"><span>${T('本次目标','Brief')}</span><strong>${escape(V(mission.goal))}</strong></div>
 <div class="field-next-step"><span>${current?T('下一步操作','Next action'):T('现场任务完成','Mission complete')}</span><p>${escape(V(current?.instruction||mission.steps.at(-1)?.observation))}</p></div>
 <div class="mission-feedback" data-mission-feedback>${current?'':T('可重新设定工况检验结论。','Change a condition and test the conclusion.')}</div>
 <details class="field-steps"><summary>${T('查看完整任务','View all steps')}</summary><p class="mission-brief">${escape(V(mission.brief))}</p><ol class="mission-steps">${mission.steps.map((step,i)=>`<li class="${done.includes(step.id)?'complete':current?.id===step.id?'active':''}"><span>${done.includes(step.id)?'✓':i+1}</span><div>${escape(V(step.instruction))}</div></li>`).join('')}</ol><p class="mission-source">${escape(mission.source)}</p></details>`;host.querySelectorAll('[data-mission]').forEach(btn=>btn.setAttribute('aria-pressed',String(Number(btn.dataset.mission)===missionIndex)));}
 // These inspectable quantities are the same metrics written to the field notebook.
 const accumulationLabel={zh:'产品蓄积',en:'Product accumulation'};
 const accumulationObservation={zh:'番茄红素是疏水色素。膜分级研究在膜组分观察到蓄积；这里的通用模型计入已形成的产品碳。',en:'Lycopene is a hydrophobic pigment. Membrane fractionation localized its accumulation to membranes. This model totals the product carbon formed.'};
 const accumulationCase=()=>week<=2 && params.caseProduct==='lycopene';
 const objectLabel=obj=>obj?.id==='product' && accumulationCase()?accumulationLabel:obj?.label;
 function fieldControl(){
   const byObject={feed:'feed',oxygen:'oxygen',cofactor:'cofactor',enzyme:'intervention',sensor:'switchTime',recovery:'recovery'};
   const byWeek=['allocation','allocation','cofactor','switchTime','cofactor','feed','cofactor','recovery'];
   const key=byObject[selected];
   return dialKeys.includes(key)?key:byWeek[week-1];
 }
 function fieldMetric(result){
   const choices={
     oxygen:['oxygen'],feed:['feed','capacity','yield'],cofactor:['cofactor','oxygen'],enzyme:['burden','productShare'],
     sensor:['phase','recovery'],chassis:['catalyst','biomass'],rna:['rna'],protein:['protein'],flux:['flux','product'],
     balance:['capacity','yield'],vessel:['harvest','titer'],recovery:['recovered'],transport:['productShare','recovered']
   };
   const ids=[...(choices[selected]||[]),'titer','product','recovered','flux'];
   return ids.map(id=>result.metrics.find(m=>m.id===id)).find(Boolean)||result.metrics[0];
 }
 function beginContrast(key){
   if(!contrast||contrast.key!==key||contrast.object!==selected)contrast={key,object:selected,params:{...params}};
 }
 function updateField(result){
   const input=$('[data-field-knob]');
   if(!input)return;
   const key=input.dataset.fieldKnob,d=definition(key),m=fieldMetric(result);
   const value=Number(params[key]),shown=d.unit==='fraction'?round(value*100,0)+'%':round(value*(d.scale||1),d.scale||key==='switchTime'?1:0)+' '+d.unit;
   input.value=value;
   $('[data-field-setting]').textContent=shown;
   $('[data-field-metric]').textContent=accumulationCase()&&selected==='product'&&m.id==='titer'?T('模型形成的产品碳池','Modeled product carbon formed'):V(m.label);
   $('[data-field-readout]').textContent=typeof m.value==='number'?round(m.value,2):String(m.value);
   $('[data-field-unit]').textContent=m.unit||'';
   $('[data-field-phase]').textContent=week===6?T('稳态约束','Steady state'):week===7?T('假设情景','Scenario assumption'):week===8?(m.id==='harvest'?T('发酵终点','Harvest'):T('回收阶段 3 / 3','Recovery stage 3 / 3')):(week===4?(result.timeHours<params.switchTime?T('生长期 ','Growth '):T('生产期 ','Production ')):T('批次时刻 ','Batch time '))+round(result.timeHours,1)+' h';
   const delta=$('[data-field-delta]');
   if(week<=5 && result.timeHours===0){
     const projection=fieldMetric(calculateFactory(week,params,24));
     delta.textContent=T('同工况推演至 24 h','At 24 h under these settings')+' · '+round(projection.value,2)+' '+projection.unit;
   }else if(contrast?.object===selected && contrast.key===key && Number(contrast.params[key])!==value){
     const reference=fieldMetric(calculateFactory(week,contrast.params,params.phase||0));
     delta.textContent=T('仅改变此项','Only this input changed')+' · '+round(reference.value,2)+' → '+round(m.value,2)+' '+m.unit;
   }else{
     delta.textContent=week<=5?T('归一化工况 · 恒体积教学碳账','Normalized settings · constant-volume carbon model'):week===6?T('资源约束与目标决定模型解。','Resource bounds and objective determine the solution.'):week===7?T('丰度与假设通量分别检视。','Inspect abundance and assumed flux separately.'):T('40 kg 起始产品 · 三段回收','40 kg harvest · three recovery stages');
   }
 }
 function knowledgeContent(){
   const bi=(zh,en)=>({zh,en}),special=week===1?{
     precursor:{label:bi('EMP · 前体供给','EMP · precursor supply'),phenomenon:bi('蓝色碳流进入中心代谢，再分配到生长和产品。','Carbon enters central metabolism before allocation to growth and product.'),knowledge:bi('EMP把葡萄糖转为丙酮酸并提供ATP与NADH；画面粒子显示方向与相对流动，不代表逐分子的反应计量。','EMP converts glucose to pyruvate while providing ATP and NADH. Particles indicate direction and relative traffic, not molecule-by-molecule stoichiometry.')},
     cofactor:{label:bi('PPP · 还原力供给','PPP · reducing-power supply'),phenomenon:bi('紫色资源流与产物支路相连，提示合成反应需要还原力再生。','A purple resource stream connects to the product pathway, highlighting the need to regenerate reducing power.'),knowledge:bi('氧化PPP可提供NADPH。教材中的赖氨酸菌分流预设为EMP32、PPP66、ED2；它是特定条件的示例，不是通用工业最佳值。','Oxidative PPP can supply NADPH. The textbook lysine-strain preset is EMP32, PPP66, ED2 under specified conditions, not a universal industrial optimum.')},
     balance:{label:bi('TCA · 前体与回补','TCA · precursors and replenishment'),phenomenon:bi('环路同时连着资源生成和前体抽取。','The cycle links resource generation with precursor withdrawal.'),knowledge:bi('TCA不只参与能量代谢，也提供α-KG和OAA等前体。抽走中间体需要回补；示意环不是完整反应网络。','TCA supports energy metabolism and supplies precursors such as α-KG and OAA. Withdrawal requires replenishment; the illustrated loop is not a complete reaction network.')}
   }:{};
   const caseKnowledge={lysine:bi('赖氨酸案例关注前体、还原力和外排之间的匹配；具体通量与资源计量请对照教材数据。','The lysine case connects precursor supply, reducing power and export; use textbook data for specific flux and resource stoichiometry.'),lactate:bi('乳酸生成与丙酮酸还原及NADH再氧化有关。本通用碳账未显式跟踪NADH，不能把NADPH旋钮当成乳酸反应计量。','Lactate formation connects pyruvate reduction with NADH reoxidation. This generic carbon model does not explicitly track NADH; its NADPH control is not lactate reaction stoichiometry.'),lycopene:bi('番茄红素案例训练前体增强、支路牵引、竞争削弱与表达负担的联动判断；强表达不保证高通量。','The lycopene case links precursor push, pathway pull, competition and expression burden; stronger expression does not guarantee higher flux.')};
   const obj=special[selected]||lesson.focusObjects.find(o=>mapped(o.id)===mapped(selected))||weeks.flatMap(w=>w.focusObjects).find(o=>mapped(o.id)===mapped(selected))||{label:bi('代谢系统','Metabolic system'),phenomenon:bi('观察物质流动与资源代价。','Observe material flow and resource cost.'),knowledge:lesson.brief};
   const accumulation=selected==='product'&&accumulationCase();
   const knowledge=accumulation?bi('本案例需分别测定胞内膜组分和胞外液，才能讨论产品所在位置。教学碳账采用通用形成量，未显式区分这两个组分。','Interpreting localization needs separate membrane and extracellular fractions. The teaching carbon ledger tracks formation without resolving those two compartments.'):selected==='product'&&caseKnowledge[params.caseProduct]?caseKnowledge[params.caseProduct]:obj.knowledge;
   const c=fieldControl(),d=definition(c);
   const section=chapter?.readings?.find(r=>r.book==='en');
   const source=plate ? T('读图 ','Read fig. ')+plate.figure+' · '+V(plate.title) : section ? V(section.section) : T('查看本周教材','Read this chapter');
   $('[data-knowledge-pane]').innerHTML=`<div class="field-object-heading"><span>${T('正在观察','Inspecting')}</span><h3 data-instrument-object>${escape(V(objectLabel(obj)||obj.label))}</h3><p>${escape(V(accumulation?accumulationObservation:obj.phenomenon))}</p></div>
    <div class="field-meter"><div class="field-meter-meta"><strong>${T('教学模型','Teaching model')}</strong><span data-field-phase></span></div>
    <span data-field-metric></span><div class="field-number"><output data-field-readout></output><small data-field-unit></small></div>
    <label class="field-knob"><span>${escape(T(d.zh,d.en))}<output data-field-setting></output></span><input type="range" data-field-knob="${c}" aria-label="${escape(T(d.zh,d.en))}" min="${d.min}" max="${d.max}" step="${d.step}"></label>
    <div class="field-delta" data-field-delta></div>${week<=5?`<button class="field-sample" data-field-sample type="button">${T('将时钟定位到 24 h','Sample at 24 h')} →</button>`:''}</div>
    ${week===1&&selected==='product'&&params.caseProduct==='lysine'?'<div data-membrane-lens></div>':''}
    <div class="field-citation"><span>${T('本周教材','Chapter reading')}</span><button type="button" data-field-reading>${escape(source)} ↗</button></div>
    <details class="field-principle"><summary>${T('这个现象怎样解释？','How is this observation explained?')}</summary><p>${escape(V(knowledge))}</p>${section?`<p>${escape(V(section.section))}</p>`:''}</details>
    <button type="button" class="field-record" data-field-record>${T('记录模型观察','Record model observation')} ＋</button><span class="field-recorded" role="status" data-field-saved></span>`;
   const lens=$('[data-membrane-lens]');
   if(lens)mountLens?.(lens,lang);
   $('[data-field-reading]').onclick=()=>onOpenReference('chapter-reading');
   $('[data-field-record]').onclick=()=>{captureEvidence();$('[data-field-saved]').textContent=T('已加入现场记录与工作台。','Added to the notebook and workbench.');};
   $('[data-field-knob]').oninput=e=>{const key=e.target.dataset.fieldKnob;beginContrast(key);update({[key]:Number(e.target.value)},'adjust',key);};
   $('[data-field-knob]').onpointerdown=()=>{contrast=null;};
   const sample=$('[data-field-sample]');
   if(sample)sample.onclick=()=>{contrast=null;update({phase:24,running:false},'adjust','phase');scene?.setPlaying(false);};
   host.querySelectorAll('[data-object]').forEach(btn=>{
     btn.setAttribute('aria-pressed',String(mapped(btn.dataset.object)===mapped(selected)));
     if(btn.dataset.object==='product')btn.textContent=V(objectLabel(lesson.focusObjects.find(o=>o.id==='product')));
   });
   updateField(calculateFactory(week,params,params.phase||0));
 }
 function showPanel(which){activePanel=which;$('[data-mission-pane]').hidden=which!=='mission';$('[data-knowledge-pane]').hidden=which!=='knowledge';host.querySelectorAll('[data-panel]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.panel===which)));}
 function processAction(action,control,before={...params}){const mission=lesson.missions[missionIndex],done=progress[mission.id]||[],step=mission.steps.find(s=>!done.includes(s.id));if(!step)return;
   const result=evaluateMissionStep(step,{before,after:{...params,selectedObject:selected},action:{type:action,control},elapsed:params.phase||0,observedObjects:[...observed]});
   if(result.complete){progress[mission.id]=[...done,step.id];missionContent();const feedback=$('[data-mission-feedback]');if(feedback){feedback.textContent=V(step.explanation||result.feedback);feedback.classList.add('success');}host.classList.add('mission-step-complete');setTimeout(()=>host.classList.remove('mission-step-complete'),800);persist();}
 }
 function selectObject(id){if(mapped(id)!==selected)contrast=null;selected=mapped(id);observed.add(selected);knowledgeContent();showPanel('knowledge');processAction('observe',selected,{...params});persist();}
 function update(newValues,action='adjust',control=''){const before={...params};Object.assign(params,newValues);if(newValues.view)view=newValues.view;scene?.setState(params);if(newValues.view)scene?.setView(view);renderLive();processAction(action,control,before);persist();onAction(action==='observe'?'judge':action==='adjust'?'slider':'judge','factory-w'+week);}
 function captureEvidence(){const result=calculateFactory(week,params,params.phase||0);const obj=lesson.focusObjects.find(o=>mapped(o.id)===selected)||weeks.flatMap(w=>w.focusObjects).find(o=>mapped(o.id)===selected)||lesson.focusObjects[0];const accumulation=accumulationCase()&&selected==='product';const entry={time:Number((params.phase||0).toFixed(2)),object:selected,label:objectLabel(obj),controls:{...params},metrics:result.metrics,explanation:accumulation?accumulationObservation:result.explanation,model:'teaching-simulation',...(accumulation?{localizationSource:'Wu et al., 2018; PMID 29868307'}:{})};notebook.push(entry);renderNotebook();onEvidence(entry);processAction('observe',selected,{...params});persist();}
 function renderNotebook(){$('[data-notebook]').innerHTML=notebook.length?notebook.slice(-3).reverse().map(n=>`<article><span>${round(n.time,1)} h · ${escape(V(n.label))}</span><p>${escape(V(n.explanation))}</p></article>`).join(''):`<p class="notebook-empty">${T('调整工况，点选设备，再留下你亲眼观察到的变化。','Change a condition, inspect an object and record the change you observe.')}</p>`;}
 function renderLive(){paintPlayback();const result=calculateFactory(week,params,params.phase||0);const ms=result.metrics||[];updateField(result);$('[data-metrics]').innerHTML=ms.slice(0,4).map(m=>`<div><span>${escape(V(m.label))}</span><strong>${escape(typeof m.value==='number'?round(m.value,2):m.value)}<small>${escape(m.unit||'')}</small></strong></div>`).join('');$('[data-explanation]').textContent=V(result.explanation);const warning=V(result.warning);$('[data-warning]').hidden=!warning;$('[data-warning]').textContent=warning;
   $('[data-chart]').innerHTML=chart(result.series,lang,{xUnit:result.xUnit||'h'});$('[data-time]').textContent=round(params.phase||0,1).padStart(4,'0');$('[data-timeline]').value=params.phase||0;$('[data-view-label]').textContent=views.find(x=>x[0]===view)?.[1]||view;
   for(const key of dialKeys){const d=definition(key),value=params[key]??d.min,pct=(value-d.min)/(d.max-d.min)*100;const mainInput=$(`[data-operate="${key}"]`);if(mainInput)mainInput.value=value;const dial=$(`[data-dial="${key}"]`);dial.style.setProperty('--dial-value',pct+'%');dial.style.setProperty('--dial-angle',(-130+pct*2.6)+'deg');$(`[data-readout="${key}"]`).innerHTML=`${d.unit==='fraction'?round(value*100,0):round(value*(d.scale||1),key==='switchTime'||d.scale?1:0)}<small>${d.unit==='fraction'?'%':d.unit}</small>`;}
   $('[data-assumptions]').innerHTML=`<ul>${(result.conditions||[]).map(c=>`<li>${escape(V(c))}</li>`).join('')}</ul><p>${T('曲线按当前控制量从同一初始条件重算，用于同边界情景对照；不是工厂测量历史。','Curves replay the current controls from the same initial state for matched-boundary comparisons; they are not a measured plant history.')}</p>${week<=2?`<p>${T('案例切换用于定位产品、通路与资源知识；控制曲线仍使用同一通用教学碳账，不是各产品的专属菌株预测。','Case selection locates product, pathway and resource concepts. The control curves still use the same generic teaching carbon model, not product-specific strain predictions.')}</p>`:''}`;
   if(result.flows)scene?.setState({fluxFactor:Math.max(.05,Math.min(1,(result.flows.product??1)/Math.max(1,result.flows.carbon??1)))});
 }
 function snapshot(which){const snap={params:{...params},result:calculateFactory(week,params,params.phase||0),time:params.phase||0};if(which==='a')compareA=snap;else compareB=snap;$(`[data-snapshot="${which}"]`).classList.add('recorded');processAction('compare',which,{...params});persist();}
 function showComparison(){const el=$('[data-comparison]');el.hidden=false;if(!compareA||!compareB){el.innerHTML=`<p>${T('先分别记录基线 A 与改造 B，再比较同一仿真时间下的结果。','Capture a baseline A and intervention B before comparing at the same simulation time.')}</p>`;return;}
   const sameTime=Math.abs(compareA.time-compareB.time)<.11;el.innerHTML=`<p>${sameTime?T('同一仿真时刻的教学对照','Teaching comparison at the same simulated time'):T('当前 A/B 时间边界不同，请回放到同一时刻重新记录后作工程判断。','A and B use different time boundaries. Scrub to the same time and recapture before drawing an engineering conclusion.')}</p><div class="comparison-grid">${compareA.result.metrics.slice(0,4).map((m,i)=>`<div><span>${escape(V(m.label))}</span><strong>A ${escape(round(m.value))} <i>→</i> B ${escape(round(compareB.result.metrics[i]?.value))}</strong><small>${escape(m.unit||'')}</small></div>`).join('')}</div>`;if(sameTime)processAction('compare','comparison',{...params});}
 function optionControls(){let html='';
  if(week===3)html=`<span>${T('定位瓶颈','BOTTLENECK')}</span>`+[['enzyme',T('酶容量','ENZYME')],['cofactor',T('辅因子','COFACTOR')],['transport',T('外排','EXPORT')]].map(([id,l])=>`<button data-option="bottleneck" data-value="${id}" aria-pressed="${params.bottleneck===id}">${l}</button>`).join('');
  else if(week===4)html=`<span>${T('控制回路','CONTROL LOOP')}</span><button data-option="sensor" data-value="${!params.sensor}" aria-pressed="${params.sensor}">${params.sensor?T('传感器闭环已接通','FEEDBACK ON'):T('接通传感器闭环','CONNECT FEEDBACK')}</button>`;
  else if(week===5)html=`<span>${T('选择生产系统','PRODUCTION SYSTEM')}</span>`+[['ecoli','E. coli'],['yeast',T('酵母','Yeast')],['coryne',T('谷氨酸棒杆菌','C. glutamicum')],['cellfree',T('无细胞','Cell-free')]].map(([id,l])=>`<button data-option="chassis" data-value="${id}" aria-pressed="${params.chassis===id}">${l}</button>`).join('');
  else if(week===7)html=`<span>${T('观察层次','OBSERVATION LAYER')}</span>`+[['rna','RNA'],['protein',T('蛋白','PROTEIN')],['flux',T('通量假说','FLUX HYPOTHESIS')]].map(([id,l])=>`<button data-option="layer" data-value="${id}" aria-pressed="${params.layer===id}">${l}</button>`).join('');
  else html=`<span>${T('运行与观察','RUN & OBSERVE')}</span><p>${escape(V(lesson.brief))}</p>`;
  $('[data-options]').innerHTML=html;$('[data-options]').querySelectorAll('[data-option]').forEach(btn=>btn.onclick=()=>{const key=btn.dataset.option,value=key==='sensor'?btn.dataset.value==='true':btn.dataset.value;update({[key]:value},'select',key);optionControls();});
 }
 host.querySelectorAll('[data-operate]').forEach(input=>input.addEventListener('input',()=>{beginContrast(input.dataset.operate);update({[input.dataset.operate]:Number(input.value)},'adjust',input.dataset.operate);}));
 host.querySelectorAll('[data-case]').forEach(btn=>btn.onclick=()=>{update({caseProduct:btn.dataset.case},'select','caseProduct');host.querySelectorAll('[data-case]').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));scene?.focus('product');selectObject('product');});
 host.querySelectorAll('button[data-view]').forEach(btn=>btn.onclick=()=>{view=btn.dataset.view;update({view},'switch','view');host.querySelectorAll('button[data-view]').forEach(x=>x.setAttribute('aria-pressed',String(x===btn)));});
 host.querySelectorAll('[data-object]').forEach(btn=>btn.onclick=()=>{const id=mapped(btn.dataset.object);scene?.focus(id);selectObject(id);});
 host.querySelectorAll('[data-panel]').forEach(btn=>btn.onclick=()=>showPanel(btn.dataset.panel));
 host.querySelectorAll('[data-mission]').forEach(btn=>btn.onclick=()=>{missionIndex=Number(btn.dataset.mission);const m=lesson.missions[missionIndex];params={...defaultSceneState(week),...m.startState,running:!reduced};if(week<=2&&!params.caseProduct)params.caseProduct=week===2?'lycopene':'lysine';contrast=null;view=params.view;knowledgeContent();dialKeys.forEach(key=>$(`[data-operate="${key}"]`).value=params[key]);scene?.setState(params);scene?.setView(view);optionControls();renderLive();missionContent();showPanel('mission');persist();});
 $('[data-focus]').onclick=()=>scene?.focus(selected);
 $('[data-isolate]').onclick=e=>{const on=e.currentTarget.getAttribute('aria-pressed')!=='true';e.currentTarget.setAttribute('aria-pressed',String(on));scene?.setState({isolate:on?selected:null});};
 $('[data-play]').onclick=()=>{
   const running=!params.running;
   accumulator=0;
   update(params.phase>=48 && running?{phase:0,running}:{running},'switch','running');
   scene?.setPlaying(running);
 };
 $('[data-speed]').onchange=e=>{speed=Number(e.target.value);};
 $('[data-timeline]').oninput=e=>{
   const phase=Number(e.target.value);
   accumulator=0;
   update(phase>=48?{phase,running:false}:{phase},'adjust','phase');
 };
 $('[data-reset]').onclick=()=>{params={...defaultSceneState(week),...lesson.missions[missionIndex].startState,running:!reduced,view};if(week<=2&&!params.caseProduct)params.caseProduct=week===2?'lycopene':'lysine';contrast=null;knowledgeContent();for(const key of dialKeys)$(`[data-operate="${key}"]`).value=params[key];scene?.reset();scene?.setState(params);scene?.setView(view);renderLive();optionControls();persist();};
 $('[data-capture]').onclick=()=>{const url=scene?.capture?.();if(!url)return;const a=document.createElement('a');a.download=`FluxLab-W${week}-${view}.png`;a.href=url;a.click();};
 $('[data-fullscreen]').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen?.();else host.requestFullscreen?.();};
 $('[data-library]').onclick=()=>onOpenReference('explore');$('[data-observe]').onclick=captureEvidence;host.querySelectorAll('[data-snapshot]').forEach(btn=>btn.onclick=()=>snapshot(btn.dataset.snapshot));$('[data-compare]').onclick=showComparison;
 missionContent();knowledgeContent();optionControls();renderNotebook();renderLive();showPanel(activePanel);
 if(saved.selected && !saved.cameraPose && activePanel==='knowledge')scene?.focus(selected);
 function tick(now){if(disposed)return;const dt=prevTime?Math.min(.1,(now-prevTime)/1000):0;prevTime=now;
   if(params.running&&!document.hidden){accumulator+=dt;while(accumulator>=.1){params.phase=Math.min(48,(params.phase||0)+.1*.25*speed);accumulator-=.1;}
     if(params.phase>=48){params.running=false;accumulator=0;scene?.setPlaying(false);renderLive();persist();}
   }
   if(now-lastPersist>400){scene?.setState({phase:params.phase,running:params.running});renderLive();lastPersist=now;}
   frame=requestAnimationFrame(tick);
 }
 frame=requestAnimationFrame(tick);
 const saveOnHide=()=>{if(document.hidden)persist();};document.addEventListener('visibilitychange',saveOnHide);window.addEventListener('pagehide',persist);
 return {getState:()=>({params,progress}),getSnapshot:snapshotState,dispose({save=true}={}){if(disposed)return;disposed=true;if(save)persist();cancelAnimationFrame(frame);scene?.dispose();document.removeEventListener('visibilitychange',saveOnHide);window.removeEventListener('pagehide',persist);}};
}

export function mountFactoryPreview(host,{lang='zh',week=1,onEnter=()=>{}}={}){
 const scene=createFactoryScene(host,{week,lang,initial:{...defaultSceneState(week),view:'plant',running:!matchMedia('(prefers-reduced-motion: reduce)').matches},onSelect:()=>onEnter()});
 return {dispose:()=>scene.dispose()};
}
