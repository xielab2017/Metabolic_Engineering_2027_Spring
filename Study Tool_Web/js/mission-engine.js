import { optimizeFba, recoveryChain } from './math.js';

const bi=(zh,en)=>({zh,en});
const clamp=(value,min,max,fallback)=>{
  if(value===null||value===''||typeof value==='boolean')return fallback;
  const n=Number(value);return Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
};
const round=(value,n=3)=>Number(Number(value).toFixed(n));
const SCENARIO_SOURCE='FluxLab educational scenario v2; illustrative assumptions, not measured industrial data';
const STEP_HOURS=.05;
export function defaultSceneState(week=1){
  const state={feed:55,oxygen:65,allocation:45,intervention:45,cofactor:65,switchTime:18,phase:0,chassis:'ecoli',sensor:false,recovery:.9,bottleneck:'enzyme',layer:'flux',running:true,view:'plant'};
  if(Number(week)===3){state.cofactor=20;state.bottleneck='cofactor';state.view='cell';}
  if(Number(week)===4){state.allocation=75;state.view='vessel';}
  if(Number(week)===5){state.view='cell';}
  if(Number(week)===6){state.feed=100;state.allocation=100;state.view='pathway';}
  if(Number(week)===7){state.view='cell';}
  if(Number(week)===8){state.view='plant';}
  return state;
}
export function normalizeSceneState(week,params={}){
  const d=defaultSceneState(week),p=params&&typeof params==='object'?params:{};
  for(const key of ['feed','oxygen','allocation','intervention','cofactor'])d[key]=clamp(p[key],0,100,d[key]);
  d.switchTime=clamp(p.switchTime,0,48,d.switchTime);d.phase=clamp(p.phase,0,48,d.phase);d.recovery=clamp(p.recovery,.5,1,d.recovery);
  for(const [key,values]of Object.entries({chassis:['ecoli','yeast','coryne','cellfree'],bottleneck:['enzyme','cofactor','transport'],layer:['flux','rna','protein'],view:['plant','vessel','cell','pathway']}))if(values.includes(p[key]))d[key]=p[key];
  for(const key of ['running','sensor'])if(typeof p[key]==='boolean')d[key]=p[key];
  return d;
}
function instantaneous(week,s,t,pools){
  const f=s.feed/100,o=s.oxygen/100,c=s.cofactor/100,i=s.intervention/100;
  const a=week===4&&t<s.switchTime?.14:s.allocation/100;
  // These coefficients define an illustrative carbon-only scenario, not fitted host kinetics.
  const burden=.32*Math.pow(i,3);
  const enzymeBenefit=(1+.65*i/(.3+i))*(1-burden);
  const cofactorSupport=.12+.88*c;
  const oxygenRatio=Math.min(1,(.08+.92*o)/(.22+.9*f));
  const overload=Math.max(0,f-(.12+.82*o));
  const isCellFree=s.chassis==='cellfree';
  const catalystActivity=isCellFree?Math.exp(-.04*t):1;
  const livingCatalyst=pools.biomass;
  let uptakeCapacity=.22*livingCatalyst*(.15+.85*oxygenRatio)*enzymeBenefit*catalystActivity;
  if(isCellFree)uptakeCapacity=.75*(.35+.65*c)*catalystActivity;
  const commandedFeed=.8*f;
  const feedRate=week===4&&s.sensor?Math.min(commandedFeed,Math.max(.02,uptakeCapacity*.92)):commandedFeed;
  const saturation=pools.substrate/(.45+pools.substrate);
  const uptake=Math.min(Math.max(0,pools.substrate/STEP_HOURS),uptakeCapacity*saturation);
  const exportSupport=week===3&&s.bottleneck==='transport'?.35:1;
  const capacitySupport=week===3&&s.bottleneck==='enzyme'?.6:1;
  let weights={
    biomass:isCellFree?0:.72*(1-.88*a)*(.35+.65*oxygenRatio)*(1-burden),
    product:(.12+.74*a)*cofactorSupport*enzymeBenefit*exportSupport*capacitySupport,
    co2:.22+.12*o+.10*c*c,
    byproduct:.035+.7*overload*overload+.28*(1-oxygenRatio)+.16*burden
  };
  const sum=Object.values(weights).reduce((x,y)=>x+y,0);
  for(const key of Object.keys(weights))weights[key]/=sum;
  const regenerationIndex=(.2+.8*c),demandIndex=.3+.7*a;
  return {weights,feedRate,commandedFeed,uptake,oxygenRatio,overload,burden,catalystActivity,cofactorMargin:regenerationIndex-demandIndex,allocation:a};
}
function simulateBatch(week,s){
  const initial={substrate:1,biomass:1.5,product:0,co2:0,byproduct:0,fed:0};
  const state={...initial},points=[];
  const collect=t=>points.push({time:round(t,4),...state});
  collect(0);
  const snapshots=[{...state,time:0}];
  for(let n=0;n<48/STEP_HOURS;n++){
    const t=n*STEP_HOURS,r=instantaneous(week,s,t,state);
    const fed=r.feedRate*STEP_HOURS;state.fed+=fed;state.substrate+=fed;
    const consumed=Math.min(state.substrate,r.uptake*STEP_HOURS);
    state.substrate-=consumed;
    for(const key of ['biomass','product','co2','byproduct'])state[key]+=consumed*r.weights[key];
    const decay=s.chassis==='cellfree'?0:Math.min(state.biomass,.001*state.biomass*STEP_HOURS);
    state.biomass-=decay;state.co2+=decay;
    const next=(n+1)*STEP_HOURS;snapshots.push({...state,time:next});
    if((n+1)%20===0)collect(next);
  }
  return {initial,points,snapshots};
}
const cache=new Map();
function replay(week,s){const key=JSON.stringify([week,s.feed,s.oxygen,s.allocation,s.intervention,s.cofactor,s.switchTime,s.chassis,s.sensor,s.bottleneck]);if(cache.has(key))return cache.get(key);const value=simulateBatch(week,s);cache.set(key,value);if(cache.size>32)cache.delete(cache.keys().next().value);return value;}
const metric=(id,label,value,unit,source=SCENARIO_SOURCE)=>({id,label,value,unit,source});
export function calculateFactory(week=1,params={},timeHours=params?.phase??0){
  week=Math.round(clamp(week,1,8,1));const s=normalizeSceneState(week,params),t=clamp(timeHours,0,48,s.phase);
  const batch=replay(week,s),index=Math.min(batch.snapshots.length-1,Math.floor((t+1e-9)/STEP_HOURS)),p=batch.snapshots[index];
  const r=instantaneous(week,s,p.time,p),consumed=batch.initial.substrate+p.fed-p.substrate;
  const productivity=p.time>0?p.product/p.time:0,yieldValue=consumed>0?p.product/consumed:0;
  const carbon={...r.weights};
  let metrics=[metric('titer',bi('产品池','Product pool'),round(p.product),'C-mol/L'),metric('rate',bi('平均产品形成速率','Average product formation'),round(productivity),'C-mol/L/h'),metric('yield',bi('已消耗碳的产品份额','Product per carbon consumed'),round(yieldValue),'C-mol/C-mol'),metric('oxygen',bi('供氧支持指数','Oxygen support index'),round(r.oxygenRatio*100,1),'%')];
  let warning=null;
  if(r.oxygenRatio<.75)warning=bi('供氧支持落后于进料需求。观察底物积累和旁路粒子，再降低进料或增加供氧。','Oxygen support trails the feed demand. Inspect substrate accumulation and side-stream particles, then lower feed or increase oxygen.');
  else if(s.intervention>78)warning=bi('强干预的资源负担正在抵消部分催化收益。试着回调，并比较产品而非只看表达强度。','The burden of strong intervention offsets part of the catalytic benefit. Back off and compare product rather than expression alone.');
  else if(r.cofactorMargin<-.15)warning=bi('辅因子再生支持不足。碳源进入细胞，并不保证它能进入目标产物。','Cofactor regeneration support is insufficient. Carbon entering the cell does not guarantee carbon reaching the product.');
  let explanation=bi('这一教学情景把摄取的碳分到生物量、产品、CO₂与旁路。提高一个控制量会同时改变资源需求和代价；请用操作前后的同口径结果比较。','This teaching scenario distributes assimilated carbon to biomass, product, CO₂ and a side stream. Changing one control alters both demand and cost; compare matched-boundary outcomes before and after the intervention.');
  let series=[{name:bi('生物量碳池','Biomass carbon pool'),color:'#78e4c1',points:batch.points.map(x=>[x.time,round(x.biomass)])},{name:bi('产品碳池','Product carbon pool'),color:'#efbe7d',points:batch.points.map(x=>[x.time,round(x.product)])}];
  let conditions=[bi('操作百分比为归一化教学旋钮，不是工业罐的实测泵速、搅拌转速或溶氧设定。','Operator percentages are normalized teaching controls, not measured pump speeds, impeller RPM or dissolved-oxygen setpoints.'),bi('更改参数会按相同初始条件重放情景；时间积分步长0.05 h，与画面帧率无关。','Changing a parameter replays the scenario from the same initial condition; integration uses fixed 0.05 h steps, independent of visual frame rate.'),bi('恒体积碳账；未建模进料体积、pH、温度、气液传质和完整能量／电子计量。','Constant-volume carbon ledger; feed-volume changes, pH, temperature, gas transfer and complete energy/electron stoichiometry are not modeled.')];
  const extra={};
  if(week===2){metrics=[metrics[0],metrics[2],metric('burden',bi('干预负担指数','Intervention burden index'),round(r.burden*100,1),'%'),metric('overflow',bi('旁路碳份额','Side-stream carbon share'),round(carbon.byproduct*100,1),'%')];explanation=bi('把更多资源推向产品并不自动提高制造表现。观察前体、催化容量和出口是否匹配，再把适度干预与过强干预并排比较。','Pushing resources toward product does not automatically improve manufacture. Match precursor supply, catalytic capacity and export, then compare moderate and excessive intervention.');}
  if(week===3){metrics=[metrics[0],metric('cofactor',bi('辅因子支持／需求差','Cofactor support minus demand'),round(r.cofactorMargin,2),'index'),metric('productShare',bi('产品碳份额','Product carbon share'),round(carbon.product*100,1),'%'),metric('burden',bi('干预负担指数','Intervention burden index'),round(r.burden*100,1),'%')];explanation=bi('缺辅因子时，继续增加酶并不能免费补齐还原力。先观察积累位置，再改变一个资源；切换故障类型可检验控制是否转移。','When cofactors are limiting, adding enzyme cannot supply reducing power for free. Inspect the accumulation, change one resource, and switch the injected fault to test whether control moves.');}
  if(week===4){metrics=[metrics[0],metric('phase',t<s.switchTime?bi('生长阶段时间','Time · growth phase'):bi('生产阶段时间','Time · production phase'),round(t,1),'h'),metric('feed',bi('实际进料／指令','Actual / commanded feed'),`${round(r.feedRate)} / ${round(r.commandedFeed)}`,'C-mol/L/h'),metric('overflow',bi('旁路碳份额','Side-stream carbon share'),round(carbon.byproduct*100,1),'%')];explanation=bi('两阶段开关按时刻改变分配；闭环还会根据模型中的催化需求限制进料。观察响应和旁路，再判断控制器是否值得增加。','A two-stage switch changes allocation at a scheduled time. Closed-loop operation also limits feed using modeled catalytic demand. Inspect the response and side stream before deciding whether the controller is worth adding.');}
  if(week===5){metrics=[metrics[0],metric('catalyst',bi('相对催化活性','Relative catalyst activity'),round(r.catalystActivity*100,1),'%'),metric('cofactor',bi('辅因子支持／需求差','Cofactor support minus demand'),round(r.cofactorMargin,2),'index'),metrics[2]];explanation=bi('三类整细胞仅改变视觉身份，不虚构物种间的工业性能排名。无细胞情景取消生长碳支出，但加入示意性活性衰减；比较时仍需同产品、同边界与真实验证。','The three whole-cell choices change visual identity without inventing industrial species rankings. The cell-free scenario removes growth-carbon spending but includes illustrative activity decay; a real comparison still needs the same product, boundary and validation.');conditions.push(bi('无细胞活性衰减常数0.04/h是情景假设，不是教材报告的酶寿命。','The cell-free activity decay constant 0.04/h is a scenario assumption, not a textbook enzyme-lifetime measurement.'));}
  if(week===6){const cap=s.feed/10,a=s.allocation/100,objective=[1-a,a],solution=optimizeFba(cap,objective),point=solution.optima[0]||[0,0];metrics=[metric('capacity',bi('底物预算','Substrate budget'),round(cap),'model units','en Ch12 §2 / EN12-Q02; first resource bound varied'),metric('biomass',bi('模型生物量排放 b','Modeled biomass drain b'),round(point[0]),'model units','en Ch12 §2 / EN12-Q02'),metric('product',bi('模型产品排放 p','Modeled product drain p'),round(point[1]),'model units','en Ch12 §2 / EN12-Q02'),metric('optima',bi('最优顶点数','Optimal vertices'),solution.optima.length,'vertices','en Ch12 §2 / EN12-Q02')];warning=a>.95?bi('最大产品目标允许 b=0；最优不等于可存活的生产菌。','Product maximization permits b=0. An optimum is not evidence of a viable production strain.'):null;explanation=bi('所有可行点同时满足 b+p≤预算、2b+p≤14、b+2p≤18。改变预算收缩可行域，改变目标只改变域内的选择；模型没有承诺真实细胞采用这个解。','Every feasible point satisfies b+p≤budget, 2b+p≤14 and b+2p≤18. A budget change changes the feasible set; an objective change selects within it. The model does not establish that a real cell adopts that solution.');series=[{name:bi('产品容量随底物预算','Product capacity versus substrate budget'),color:'#efbe7d',points:Array.from({length:21},(_,i)=>[i/2,round(optimizeFba(i/2,[0,1]).value)])}];const allocated=point[0]+point[1];Object.assign(carbon,{biomass:allocated>0?point[0]/allocated:0,product:allocated>0?point[1]/allocated:0,co2:0,byproduct:0});Object.assign(extra,{balance:{basis:'simultaneous model resource inequalities, not a measured elemental balance',budget:cap,biomass:point[0],product:point[1],unusedBudget:Math.max(0,cap-allocated),constraints:[[point[0]+point[1],cap],[2*point[0]+point[1],14],[point[0]+2*point[1],18]],residual:0},carbonBasis:bi('已分配模型排放的占比；未用预算不是副产物。','Shares of allocated model drains; unused budget is not by-product.'),model:solution,modelPoint:{b:point[0],p:point[1],cap},xLabel:bi('底物预算','Substrate budget'),xUnit:'model units'});conditions=[bi('这是英文Ch12给定的两变量玩具模型，不是基因组尺度模型或实验测量。','This is the two-variable teaching model from English Ch12, not a genome-scale model or an experiment.')];}
  if(week===7){const simulatedFlux=(.25+.75*s.intervention/100)*(.15+.85*s.cofactor/100);metrics=[metric('rna',bi('RNA丰度比','RNA abundance ratio'),2,'fold','Explicitly simulated abundance example'),metric('protein',bi('蛋白丰度比','Protein abundance ratio'),2,'fold','Explicitly simulated abundance example'),metric('flux',bi('假设的功能通量指数','Assumed functional flux index'),round(simulatedFlux,2),'index',SCENARIO_SOURCE),metric('cofactor',bi('再生支持指数','Regeneration support index'),round(s.cofactor/100,2),'index',SCENARIO_SOURCE)];warning=bi('RNA与蛋白比值保持相同，而假设通量可因活性与资源改变。画面中的通量是模型假说，不能从丰度直接宣称测得。','RNA and protein ratios stay the same while assumed flux can change with activity and resources. Animated flux is a model hypothesis, not a flux measurement inferred from abundance.');explanation=bi('切换RNA、蛋白和通量层，追踪同一个靶点的不同证据。降低再生能力时，丰度数值不变但功能输出改变；真实研究仍需独立通量或活性测量。','Switch between RNA, protein and flux layers to track different evidence for the same target. Reducing regeneration changes functional output without changing the abundance ratios; real studies require independent flux or activity measurements.');conditions=[bi('RNA=2倍、蛋白=2倍是刻意相同的教学模拟；没有重复、置信区间或显著性检验。','RNA=2-fold and protein=2-fold are deliberately fixed simulated examples, without replicates, confidence intervals or significance testing.')];extra.evidence={rna:2,protein:2,assumedFlux:simulatedFlux,fluxMeasured:false};}
  if(week===8){const chain=recoveryChain(.4,[.95,s.recovery,.92],100);metrics=[metric('harvest',bi('发酵产品','Fermentation product'),40,'kg','en Ch16 worked clinic / EN16-Q02; 100 kg substrate ×0.40 g/g'),metric('recovered',bi('最终回收产品','Recovered product'),round(chain.product,2),'kg','en Ch16 worked clinic / EN16-Q02; second recovery fraction adjustable'),metric('recovery',bi('三段总回收','Three-stage recovery'),round(chain.recovery*100,2),'%','en Ch16 worked clinic / EN16-Q02'),metric('yield',bi('回收产品／底物','Recovered product / substrate'),round(chain.yield,3),'g/g','en Ch16 worked clinic / EN16-Q02')];warning=bi('回收更高仍不等于更经济。成本、纯度、活性和放大边界必须另外验证。','Higher recovery is not automatically more economical. Cost, purity, activity and scale-up boundaries need separate validation.');explanation=bi('同一批40 kg发酵产品通过三段回收。默认95%、90%、92%相乘为78.66%，最终31.464 kg；改变一段回收时，损失必须沿整条链追踪。','The same 40 kg fermentation product passes through three recovery stages. The default 95%, 90% and 92% multiply to 78.66%, leaving 31.464 kg. Changing one stage requires tracing losses through the entire chain.');series=[{name:bi('逐级回收的产品量','Product retained after each stage'),color:'#efbe7d',points:chain.stages.map((value,i)=>[i,round(value)])}];conditions=[bi('100 kg底物、0.40 g/g发酵产率和三段回收来自教材算例；本周只调第二段。','The 100 kg feedstock, 0.40 g/g fermentation yield and three recovery stages come from the textbook worked example; only the second recovery stage is adjusted here.')];Object.assign(carbon,{biomass:0,product:chain.recovery,co2:0,byproduct:1-chain.recovery});Object.assign(extra,{balance:{basis:'kg of harvested product through the recovery chain',input:40,recovered:chain.product,lost:40-chain.product,residual:40-chain.product-(40-chain.product)},carbonBasis:bi('回收质量份额；损失不是生化副产物或CO₂。','Recovery mass fractions; the lost share is not a biochemical by-product or CO₂.'),recoveryStages:chain.stages,recoveryChain:chain,xLabel:bi('回收阶段','Recovery stage'),xUnit:'stage'});}
  const massOut=p.substrate+p.biomass+p.product+p.co2+p.byproduct;
  return {metrics,carbon,flows:week===6?{carbon:s.feed/100,product:extra.modelPoint.p/9,atp:0,nadph:0}:week===7?{carbon:.6,product:extra.evidence.assumedFlux,atp:0,nadph:s.cofactor/100}:week===8?{carbon:1,product:extra.recoveryChain.recovery,atp:0,nadph:0}:{carbon:round(Math.min(1.5,r.uptake/.7),4),product:round(Math.min(1.5,r.uptake*carbon.product/.3),4),atp:round(Math.min(1.5,.2+.8*r.oxygenRatio),4),nadph:round(.15+.85*s.cofactor/100,4)},warning,explanation,series,conditions,
    timeHours:round(p.time,3),state:s,modelKind:week===6?'source-toy-lp':week===8?'source-recovery-chain':'illustrative-carbon-scenario',
    balance:{basis:'C-mol/L in the illustrative constant-volume batch',initial:2.5,fed:p.fed,substrate:p.substrate,biomass:p.biomass,product:p.product,co2:p.co2,byproduct:p.byproduct,consumed,residual:2.5+p.fed-massOut},
    assumptions:{fixedTimeStepHours:STEP_HOURS,calibrated:false,stochastic:false,seed:2027,volumeL:1,initialSubstrateCarbonCmolPerL:1,initialCatalystCarbonCmolPerL:1.5,maximumFeedCmolPerLHour:.8,baseSpecificUptakePerHour:.22,substrateHalfSaturationCmolPerL:.45,biomassCarbonDecayPerHour:.001,cellfreeActivityDecayPerHour:.04,empiricalHostRanking:false,parameterSource:SCENARIO_SOURCE,carbonFractions:'fractions of current modeled uptake, not measured concentrations'},...extra};
}
function actionDetails(action){if(typeof action==='string')return {type:action,control:null};if(action&&typeof action==='object')return {type:action.type||action.action||'',control:action.control||action.object||action.id||null};return {type:'',control:null};}
function equal(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function matches(value,target,tolerance=0){if(target&&typeof target==='object'&&!Array.isArray(target)){const n=Number(value);return Number.isFinite(n)&&(target.min===undefined||n>=target.min)&&(target.max===undefined||n<=target.max);}if(typeof target==='number')return Number.isFinite(Number(value))&&Math.abs(Number(value)-target)<=Math.max(0,Number(tolerance)||0);return equal(value,target);}
export function evaluateMissionStep(step,context={}){
  if(!step||typeof step!=='object')return {complete:false,feedback:bi('任务尚未定义。','The task is not defined.')};
  const {before={},after={},observedObjects=[]}=context,event=actionDetails(context.action);
  const wait=bi('按任务操作指定对象或控制量，观察变化后再继续。','Operate the specified object or control and observe the change before continuing.');
  if(step.action==='observe'){
    const objects=typeof observedObjects==='string'?[observedObjects]:Array.isArray(observedObjects)?observedObjects:observedObjects instanceof Set?[...observedObjects]:[];
    const latest=event.control||context.latestObservedObject||after.selectedObject||objects.at(-1);
    const complete=event.type==='observe'&&latest===(step.target||step.control)&&objects.includes(step.target||step.control);
    return {complete,feedback:complete?(step.observation||step.explanation||wait):wait};
  }
  const allowed={adjust:['adjust','slider','change'],select:['select','switch','change','adjust'],switch:['switch','select','change','adjust'],compare:['compare']};
  if(!allowed[step.action]?.includes(event.type))return {complete:false,feedback:wait};
  if(event.control&&event.control!==step.control)return {complete:false,feedback:wait};
  const changed=!equal(before[step.control],after[step.control]);
  const complete=changed&&matches(after[step.control],step.target,step.tolerance);
  return {complete,feedback:complete?(step.observation||step.explanation||wait):wait};
}
