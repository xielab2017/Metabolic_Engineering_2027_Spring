import {batches} from './batch-reference.js';
import {tryMetrics,twoStep,stoichResidual,fvaProduct,recoveryChain} from './math.js';

const pair=(zh,en)=>({zh,en});
const option=(value,zh,en)=>({value,label:pair(zh,en)});
const choices=(title,label,baseline,options)=>({title,label,baseline,options});
const range=(title,label,baseline,min,max,step,suffix='')=>({title,label,baseline,min,max,step,suffix});
const lessons={
  1:choices(pair('在两批发酵之间切换','Compare two fermentation batches'),pair('查看批次','Inspect batch'),0,[option(0,'A 批','Batch A'),option(1,'B 批','Batch B')]),
  2:choices(pair('置换一个恒定大小的池','Replace material in a constant pool'),pair('等量流入与流出','Matched inflow and outflow'),1,[option(1,'1 量单位/s','1 amount unit/s'),option(4,'4 量单位/s','4 amount units/s')]),
  3:choices(pair('重算双原料产率','Recalculate the two-feed yield'),pair('计入分母的已消耗原料','Consumed feed in the denominator'),0,[option(0,'葡萄糖','Glucose'),option(1,'葡萄糖与乙酸','Glucose and acetate')]),
  4:range(pair('调节表达分配','Adjust expression allocation'),pair('分配比例 a','Allocation fraction a'),.25,.01,.70,.01),
  5:range(pair('改变第一步容量','Change the first-step capacity'),pair('第一步速率常数 k₁','First-step rate constant k₁'),1,1,2,.1,' h⁻¹'),
  6:range(pair('调节辅因子再生','Adjust cofactor regeneration'),pair('再生速率','Regeneration rate'),.40,.40,.80,.05,' mM/h'),
  7:range(pair('回放同一批产品的两种滴度','Scrub through two titers for one product inventory'),pair('生产期持续时间','Elapsed production time'),30,0,30,1,' h'),
  8:choices(pair('追踪旧报告蛋白的清除','Follow clearance of existing reporter'),pair('生长状态','Growth state'),.3,[option(.3,'生长期 · μ = 0.30 h⁻¹','Growing · μ = 0.30 h⁻¹'),option(0,'停长 · μ = 0 h⁻¹','Arrested · μ = 0 h⁻¹')]),
  9:choices(pair('把耗氧需求放到同一台罐上','Match oxygen demand to one reactor'),pair('比耗氧速率','Specific oxygen demand'),1.5,[1,1.5,2].map(v=>option(v,v+' mmol O₂/(g 干重·h)',v+' mmol O₂/(g dry mass·h)'))),
  10:range(pair('改变致密相中每单位酶的活性','Change activity per enzyme in the dense phase'),pair('相对活性 ν','Relative activity ν'),.5,.5,1.5,.05,'×'),
  11:choices(pair('检查每一种中间体的收支','Inspect each intermediate balance'),pair('B → C 通量','B → C flux'),5,[option(5,'5 碳当量通量单位','5 carbon-equivalent flux units'),option(6,'6 碳当量通量单位','6 carbon-equivalent flux units')]),
  12:range(pair('放宽生物量通量门槛','Relax the biomass-flux requirement'),pair('最低生物量通量占最大值的比例','Minimum fraction of maximum biomass flux'),95,60,100,5,'%'),
  13:choices(pair('用同一净通量核对两组酶量','Compare two enzyme amounts at one net flux'),pair('测得酶量','Measured enzyme amount'),.02,[option(.02,'0.02 µmol/g 干重','0.02 µmol/g dry mass'),option(.04,'0.04 µmol/g 干重','0.04 µmol/g dry mass')]),
  14:choices(pair('给三项候选重新排序','Rank three candidates under two rules'),pair('事先选定的评分规则','Declared scoring rule'),0,[option(0,'按预测均值','Predicted mean'),option(1,'均值减一次不确定度','Mean minus one uncertainty estimate')]),
  15:range(pair('追踪 96 项设计的去向','Follow 96 designs through the workflow'),pair('首阶段核验成功率','First-stage verification probability'),90,70,90,1,'%'),
  16:range(pair('核算最后一段回收','Account for the last recovery stage'),pair('末段回收率（模型条件）','Final-stage recovery (model setting)'),92,0,100,1,'%')
};
const number=(n,d=2)=>Number(n.toFixed(d));
const fmt=(n,d=2)=>n.toFixed(d);
const escape=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chapterNo=chapter=>Number(chapter?.chapter??chapter);
function normalize(spec,raw){
  const val=typeof raw==='object'&&raw!==null?raw.value:raw;
  if(typeof val!=='number'&&typeof val!=='string' || typeof val==='string'&&!val.trim() || !Number.isFinite(Number(val)))return spec.baseline;
  const n=Number(val);
  if(spec.options)return spec.options.some(o=>o.value===n)?n:spec.baseline;
  const clamped=Math.max(spec.min,Math.min(spec.max,n));
  return number(spec.min+Math.round((clamped-spec.min)/spec.step)*spec.step,8);
}
const bars=(names,values,low,high,unit,active=[])=>({kind:'bars',names,values,low,high,unit,active});
const trace=(name,fn)=>({name,fn});
const curves=(xmin,xmax,low,high,xunit,unit,at,lines)=>({kind:'curves',xmin,xmax,low,high,xunit,unit,at,lines});
const result=(label,output,interpretation,chart,metrics)=>({label,output,interpretation,chart,metrics});

// Chapter identifiers refer to the course reading files. These models use their example boundaries.
export function calculateReaderExperiment(chapter,initial,lang='zh'){
  const n=chapterNo(chapter),spec=lessons[n];
  if(!spec)throw new RangeError('Unknown reader chapter');
  const val=normalize(spec,initial),t=(zh,en)=>lang==='en'?en:zh;
  switch(n){
    case 1:{
      const vals=Object.values(batches).map(b=>tryMetrics(b.product,b.hours,b.sugar));
      const item=vals[val],batch=val===0?'A':'B',record=batches[batch];
      return result(t('平均体积生产率','Mean volumetric productivity'),fmt(item.rate)+' g/(L·h)',
        t(`${batch} 批在 ${record.hours} h 达到 ${item.titer} g/L，消耗 ${record.sugar} g/L 葡萄糖。以耗糖量计的产率为 ${fmt(item.yield)} g/g。`,`Batch ${batch} reaches ${item.titer} g/L in ${record.hours} h and consumes ${record.sugar} g/L glucose. Yield on consumed glucose is ${fmt(item.yield)} g/g.`),
        bars(['A','B'],vals.map(m=>m.rate),0,1,'g/(L·h)',[val]),item);
    }
    case 2:{
      const pool=10,tau=pool/val,remain=t=>100*Math.exp(-val*t/pool);
      return result(t('特征周转时间 C/v','Characteristic turnover time C/v'),number(tau)+' s',
        t(`池始终有 10 个量单位。在 ${number(tau)} s 时，原有未标记物料还剩约 36.8%。曲线假设完全混匀且新流入物料全部带标记。`,`The pool stays at 10 units. After ${number(tau)} s, about 36.8% of the original unlabelled material remains. The model assumes perfect mixing and fully labelled inflow.`),
        curves(0,20,0,100,t('时间 (s)','Time (s)'),t('未标记 (%)','Unlabelled (%)'),tau,[trace(t('原有物料','Original material'),remain)]),{tau,remainingAtTau:remain(tau)});
    }
    case 3:{
      const glucose=121.39,acetate=80,denom=glucose+(val?acetate:0),yieldMass=70.54/denom;
      return result(t('质量产率','Mass yield'),fmt(yieldMass,3)+' g/g',
        t(`同一批高丝氨酸为 70.54 g/L。当前分母为 ${fmt(denom)} g/L 已消耗原料。两个产率之间的差异来自原料边界。`,`The same batch contains 70.54 g/L homoserine. The denominator is ${fmt(denom)} g/L consumed feed. The different yields follow from the feed boundary.`),
        bars([t('葡萄糖','Glucose'),t('两种原料','Both feeds')],[glucose,glucose+acetate],0,220,t('分母 (g/L)','Denominator (g/L)'),[val]),{denom,yieldMass});
    }
    case 4:{
      const output=a=>a*(1-a)/(.12+a),j=output(val);
      return result(t('归一化产出 j','Normalized output j'),fmt(j,3),
        t(`固定 K = 0.12。改变 a 同时改变催化分配与剩余资源比例 1−a。当前剩余比例为 ${fmt(1-val)}。全部数值均为无量纲模型量。`,`With K fixed at 0.12, changing a alters both catalytic allocation and the remaining fraction 1−a. That fraction is now ${fmt(1-val)}. All quantities are dimensionless.`),
        curves(.01,.70,0,.6,t('分配比例 a','Allocation a'),t('归一化产出','Normalized output'),val,[trace('j',output)]),{j});
    }
    case 5:{
      const m=twoStep(val,1,10);
      return result(t('稳态通量 J','Steady-state flux J'),fmt(m.flux)+' '+t('浓度单位/h','conc. units/h'),
        t(`外部底物固定为 10，第二步为 1 h⁻¹。此工况下两步控制系数为 ${fmt(m.c1,3)} 与 ${fmt(m.c2,3)}，中间体浓度为 ${fmt(m.intermediate)} 个浓度单位。`,`External substrate stays at 10 and the second rate constant at 1 h⁻¹. The control coefficients here are ${fmt(m.c1,3)} and ${fmt(m.c2,3)}. The intermediate reaches ${fmt(m.intermediate)} concentration units.`),
        curves(1,2,0,7,t('第一步 k₁ (h⁻¹)','First step k₁ (h⁻¹)'),t('浓度单位/h','Conc. units/h'),val,[trace('J',k=>twoStep(k,1,10).flux)]),m);
    }
    case 6:{
      const demand=.55,slope=number(val-demand,8),minutes=slope<0?6/-slope:null;
      const note=minutes!==null?t(`若两速率保持不变，初始的 0.10 mM 还原型池约在 ${number(minutes,1)} min 触及零边界。`,`At these fixed rates the initial 0.10 mM reduced pool reaches zero after about ${number(minutes,1)} min.`):slope===0?t('再生量恰好补上消耗量，这个短时账本中的还原型池维持在 0.10 mM。','Regeneration matches consumption. The short-term balance holds the reduced pool at 0.10 mM.'):t('再生高于消耗，起初池量增加。教材未给整个辅因子库的容量，只能据此判断初始方向。','Regeneration exceeds consumption and the pool initially grows. The total cofactor capacity is unspecified, so only the initial direction follows.');
      return result(t('初始净变化率','Initial net rate'),(slope>0?'+':'')+fmt(slope)+' mM/h',note,
        bars([t('再生','Regeneration'),t('消耗','Consumption')],[val,demand],0,.8,'mM/h',[0]),{slope,minutes});
    }
    case 7:{
      const mass=100*val,volume=100+2*val,fed=h=>100*h/(100+2*h);
      return result(t('补料罐滴度','Fed-vessel titer'),fmt(fed(val))+' g/L',
        t(`已生成 ${mass} g，补料罐体积 ${volume} L。若仍为 100 L，同一质量给出 ${fmt(mass/100)} g/L。两条曲线都按每小时生成 100 g 计算。`,`${mass} g have formed in a fed volume of ${volume} L. At a fixed 100 L the same mass gives ${fmt(mass/100)} g/L. Both curves assume 100 g formed per hour.`),
        curves(0,30,0,30,t('时间 (h)','Time (h)'),'g/L',val,[trace(t('补料','Fed'),fed),trace(t('固定体积','Fixed volume'),h=>h)]),{mass,volume,titer:fed(val),fixedTiter:mass/100});
    }
    case 8:{
      const clearance=.02+val,halfTime=Math.LN2/clearance;
      return result(t('已有成熟报告蛋白的半衰期','Half-time of existing mature reporter'),fmt(halfTime,2)+' h',
        t(`降解速率始终为 0.020 h⁻¹，加上生长稀释后总清除常数为 ${fmt(clearance,3)} h⁻¹。这里仅跟踪切换前已有的蛋白。`,`Degradation stays at 0.020 h⁻¹. With growth dilution the total clearance constant is ${fmt(clearance,3)} h⁻¹. The curve tracks only the protein present before switching.`),
        curves(0,36,0,100,t('切换后 (h)','After switch (h)'),t('旧蛋白 (%)','Old reporter (%)'),halfTime,[trace(t('残留比例','Fraction remaining'),h=>100*Math.exp(-clearance*h))]),{clearance,halfTime});
    }
    case 9:{
      const biomass=30,demand=biomass*val,margin=50-demand;
      return result(t('体积耗氧需求','Volumetric oxygen demand'),number(demand)+' mmol O₂/(L·h)',
        t(`按 30 g 干重/L 计算，${margin>=0?'剩余供氧能力':'供氧缺口'}为 ${number(Math.abs(margin))} mmol O₂/(L·h)。供氧上限 50 除以比耗氧速率，得到最大生物量 ${number(50/val,1)} g 干重/L。`,`At 30 g dry mass/L, the oxygen ${margin>=0?'headroom':'shortfall'} is ${number(Math.abs(margin))} mmol O₂/(L·h). Dividing the 50-unit supply limit by specific demand gives a biomass ceiling of ${number(50/val,1)} g dry mass/L.`),
        curves(0,50,0,100,t('生物量 (g 干重/L)','Biomass (g dry mass/L)'),'mmol O₂/(L·h)',biomass,[trace(t('需求','Demand'),x=>x*val),trace(t('供氧上限','Supply limit'),()=>50)]),{demand,margin,ceiling:50/val});
    }
    case 10:{
      const relative=activity=>(.90+2*activity)/2.90,r=relative(val);
      return result(t('全体系速率 / 均相对照','Whole-system rate / soluble reference'),fmt(r,3)+'×',
        t(`致密相占 10% 体积，酶富集 20 倍。按两相中的酶量加权，整体速率是均相对照的 ${fmt(100*r,1)}%。总酶量相同，底物均匀且符合一级模型。`,`The dense phase fills 10% of the volume with twentyfold enzyme enrichment. Weighting by enzyme inventory gives ${fmt(100*r,1)}% of the soluble rate. Total enzyme is fixed and substrate is uniform in this first-order model.`),
        curves(.5,1.5,0,1.5,t('相内相对活性 ν','Relative activity ν'),t('速率比','Rate ratio'),val,[trace(t('全体系','Whole system'),relative),trace(t('均相对照','Soluble control'),()=>1)]),{ratio:r});
    }
    case 11:{
      const v=[10,7,val,8,2,3],residuals=stoichResidual(v);
      return result(t('A、B、C 的净生成速率','Net formation of A, B and C'),'('+residuals.map(x=>x>0?'+'+x:x).join(', ')+')',
        val===5?t('三个内部库存均配平。入口通量 10 也等于产品 8 加副产品 2。所有通量使用相同的碳当量单位。','All three internal inventories balance. Uptake of 10 also matches product 8 plus by-product 2, in common carbon-equivalent flux units.'):t('外部仍满足 10 = 8 + 2，但 B 每单位时间净耗 1，C 净增 1。这个非负通量向量无法维持内部稳态。','External exchange still closes at 10 = 8 + 2, but B loses one flux unit while C gains one. This nonnegative vector cannot maintain internal steady state.'),
        bars(['A','B','C'],residuals,-1,1,t('碳当量通量单位','Carbon-equivalent flux units')),{residuals});
    }
    case 12:{
      const interval=fvaProduct(val/100),b=7*val/100;
      return result(t('可行产品通量范围','Feasible product-flux range'),`[0, ${fmt(interval[1])}]`,
        t(`要求 b ≥ ${number(b,2)}，资源预算仍为 10、14、18。区间端点是两个可行解的缩放通量值。这个门槛下最低生产量仍为零。`,`The floor is b ≥ ${number(b,2)} under the same budgets of 10, 14 and 18. The endpoints are scaled fluxes in separate feasible solutions. The minimum product remains zero.`),
        curves(60,100,0,6,t('生物量门槛 (%)','Biomass floor (%)'),t('缩放通量','Scaled flux'),val,[trace(t('产品上限','Product upper bound'),f=>fvaProduct(f/100)[1]),trace(t('产品下限','Product lower bound'),()=>0)]),{minimum:interval[0],maximum:interval[1],b});
    }
    case 13:{
      const ratio=1000/val;
      return result(t('净通量 / 测得酶量','Net flux / measured enzyme'),ratio.toLocaleString(lang==='en'?'en-US':'zh-CN')+' h⁻¹',
        t(`净通量恒为 1 mmol/(g 干重·h)，即 1000 µmol/(g 干重·h)。除以 ${fmt(val)} µmol/g 干重后得到表观比值；仍需活性酶量等证据才能解释催化效率。`,`Net flux stays at 1 mmol/(g dry mass·h), or 1000 µmol/(g dry mass·h). Dividing by ${fmt(val)} µmol/g dry mass gives an apparent ratio. Interpreting catalytic efficiency also requires information such as the active enzyme fraction.`),
        bars(['0.02 µmol/g','0.04 µmol/g'],[50000,25000],0,50000,'h⁻¹',[val===.02?0:1]),{ratio});
    }
    case 14:{
      const names=['A','B','C'],means=[1.20,1.35,1.50],uncertainty=[.05,.20,.50];
      const scores=means.map((m,i)=>number(m-val*uncertainty[i],2)),best=Math.max(...scores);
      const leaders=names.filter((_,i)=>scores[i]===best);
      return result(t('最高分候选','Top-scoring candidates'),leaders.join(' = '),
        t(`A、B、C 得分分别为 ${scores.map(s=>fmt(s)).join('、')} 相对活性单位。评分规则只改变候选的优先次序，真实活性仍需独立测量。`,`A, B and C score ${scores.map(s=>fmt(s)).join(', ')} relative activity units. The rule changes the selection priority. Actual activity still needs an independent measurement.`),
        bars(names,scores,0,1.6,t('相对活性单位','Relative activity units'),names.map((_,i)=>i).filter(i=>scores[i]===best)),{scores,leaders});
    }
    case 15:{
      const verified=96*val/100,cultures=verified*.95,valid=cultures*.90;
      return result(t('有效测量的期望条数','Expected valid measurements'),fmt(valid,3),
        t(`96 项设计先留下约 ${number(verified,2)} 项已核验构建，再留下约 ${number(cultures,2)} 个可用培养物。后两项条件成功率固定为 95% 和 90%。小数是许多轮的期望值。`,`Of 96 designs, about ${number(verified,2)} verified constructs and then ${number(cultures,2)} usable cultures are expected. The two later conditional success rates stay at 95% and 90%. Fractional counts are expectations across runs.`),
        bars([t('设计','Designs'),t('核验','Verified'),t('培养','Cultures'),t('测量','Assays')],[96,verified,cultures,valid],0,100,t('期望数','Expected count'),[3]),{verified,cultures,valid});
    }
    case 16:{
      // The upstream factor of one leaves the input boundary at 40 kg of harvested product.
      const r=recoveryChain(1,[.95,.90,val/100],40),loss=40-r.product;
      return result(t('交付产品质量','Delivered product mass'),fmt(r.product,3)+' kg',
        t(`起始 40 kg 产品经前两段剩 38 和 34.2 kg。末段处理的是 34.2 kg，三段累计回收 ${fmt(r.recovery*100)}%，共损失 ${fmt(loss,3)} kg 目标产品。`,`The original 40 kg becomes 38 and then 34.2 kg after the first two stages. The last stage acts on 34.2 kg. Overall recovery is ${fmt(r.recovery*100)}% and ${fmt(loss,3)} kg of target product is lost.`),
        bars([t('收罐','Harvest'),t('第一段','Stage 1'),t('第二段','Stage 2'),t('交付','Delivered')],r.stages,0,40,'kg',[3]),{product:r.product,stages:r.stages,recovery:r.recovery,loss});
    }
  }
}

function inputText(spec,value,lang){
  return spec.options?spec.options.find(opt=>opt.value===value).label[lang]:value+spec.suffix;
}

export function readerObservation(chapter,raw,lang='zh'){
  const n=chapterNo(chapter),spec=lessons[n],value=normalize(spec,raw);
  const result=calculateReaderExperiment(n,value,lang);
  const chapterLabel=lang==='en'?'Ch '+n:'第 '+n+' 章';
  return `${chapterLabel} · ${spec.title[lang]}\n${spec.label[lang]}　${inputText(spec,value,lang)}\n${result.label}　${result.output}\n${result.interpretation}`;
}

function plotHTML(chart,lang){
  const left=55,right=370,top=21,bottom=112;
  const y=value=>bottom-(value-chart.low)/(chart.high-chart.low)*(bottom-top);
  const x=value=>left+(value-chart.xmin)/(chart.xmax-chart.xmin)*(right-left);
  const unit=escape(chart.unit);
  const ticks=[chart.high,(chart.high+chart.low)/2,chart.low];
  const tickLabel=value=>Math.abs(value)>=10000?number(value/1000)+'k':number(value);
  let graph=ticks.map(value=>`<line class="rex-grid" x1="${left}" y1="${y(value)}" x2="${right}" y2="${y(value)}"/><text x="${left-8}" y="${y(value)+4}" text-anchor="end">${tickLabel(value)}</text>`).join('');
  graph+=`<text x="${left}" y="11">${unit}</text>`;
  let legend='',description='';
  if(chart.kind==='bars'){
    const slot=(right-left)/chart.names.length;
    description=chart.names.map((name,i)=>name+' '+number(chart.values[i],3)+' '+chart.unit).join(', ');
    chart.names.forEach((name,i)=>{
      const val=chart.values[i],center=left+slot*(i+.5),width=Math.min(47,slot*.55),barY=Math.min(y(0),y(val));
      graph+=`<rect class="rex-bar ${chart.active.includes(i)?'rex-active':''}" x="${center-width/2}" y="${barY}" width="${width}" height="${Math.max(1.6,Math.abs(y(0)-y(val)))}" rx="1"><title>${escape(name)} · ${number(val,3)} ${unit}</title></rect><text x="${center}" y="${bottom+18}" text-anchor="middle">${escape(name)}</text>`;
    });
    if(chart.low<0)graph+=`<path class="rex-zero" d="M${left},${y(0)}H${right}"/>`;
  }else{
    graph+=`<text x="${left}" y="${bottom+17}">${chart.xmin}</text><text x="${right}" y="${bottom+17}" text-anchor="end">${chart.xmax}</text><text x="${(left+right)/2}" y="${bottom+17}" text-anchor="middle">${escape(chart.xunit)}</text>`;
    graph+=`<path class="rex-cursor" d="M${x(chart.at)},${top}V${bottom}"/>`;
    for(const [i,line] of chart.lines.entries()){
      const sample=Array.from({length:49},(_,j)=>{
        const v=chart.xmin+(chart.xmax-chart.xmin)*j/48;
        return (j?'L':'M')+x(v).toFixed(2)+' '+y(line.fn(v)).toFixed(2);
      }).join(' ');
      graph+=`<path class="rex-trace rex-trace-${i}" d="${sample}"/><circle class="rex-dot rex-dot-${i}" cx="${x(chart.at)}" cy="${y(line.fn(chart.at))}" r="${i?2.9:3.8}"/>`;
    }
    description=chart.xunit+' '+number(chart.at,3)+', '+chart.lines.map(line=>line.name+' '+number(line.fn(chart.at),3)+' '+chart.unit).join(', ');
    if(chart.lines.length>1)legend='<figcaption class="rex-legend">'+chart.lines.map((line,i)=>`<span class="rex-key-${i}">${escape(line.name)}</span>`).join('')+'</figcaption>';
  }
  const aria=(lang==='en'?'Model readout. ':'模型读数。')+description;
  return `<svg viewBox="0 0 384 138" role="img" aria-label="${escape(aria)}">${graph}</svg>${legend}`;
}

export function readerExperimentShell(chapter,lang='zh',initial){
  const n=chapterNo(chapter),spec=lessons[n];
  if(!spec)throw new RangeError('Unknown reader chapter');
  const val=normalize(spec,initial),r=calculateReaderExperiment(n,val,lang);
  const id='experiment-ch'+String(n).padStart(2,'0');
  const control=spec.options
    ? `<select id="${id}-control" data-reader-control>${spec.options.map(o=>`<option value="${o.value}"${o.value===val?' selected':''}>${escape(o.label[lang])}</option>`).join('')}</select>`
    : `<div class="rex-range"><input type="range" id="${id}-control" data-reader-control min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${val}" aria-valuetext="${escape(inputText(spec,val,lang))}"><output for="${id}-control" data-reader-setting>${escape(inputText(spec,val,lang))}</output></div>`;
  return `<section class="reader-experiment" id="${id}" data-reader-experiment="${n}" aria-labelledby="${id}-title" tabindex="-1">
    <h5 id="${id}-title">${escape(spec.title[lang])}</h5>
    <div class="rex-grid-layout"><div class="rex-control-side">
      <label for="${id}-control">${escape(spec.label[lang])}</label>${control}
      <div class="rex-reading" aria-live="polite" aria-atomic="true"><small data-reader-output-label>${escape(r.label)}</small><strong data-reader-output>${escape(r.output)}</strong></div>
    </div><figure data-reader-plot>${plotHTML(r.chart,lang)}</figure></div>
    <p data-reader-interpretation>${escape(r.interpretation)}</p>
  </section>`;
}

export function mountReaderExperiments(host,{lang='zh',read,write}={}){
  if(!host)return ()=>{};
  const controller=new AbortController();
  const panels=host.matches?.('[data-reader-experiment]')?[host]:host.querySelectorAll('[data-reader-experiment]');
  for(const panel of panels){
    const n=Number(panel.dataset.readerExperiment),spec=lessons[n];
    if(!spec)continue;
    const control=panel.querySelector('[data-reader-control]');
    let current=normalize(spec,control.value);
    function update(value){
      current=normalize(spec,value);control.value=String(current);
      if(!spec.options){
        const setting=inputText(spec,current,lang);
        panel.querySelector('[data-reader-setting]').textContent=setting;
        control.setAttribute('aria-valuetext',setting);
      }
      const r=calculateReaderExperiment(n,current,lang);
      panel.querySelector('[data-reader-output-label]').textContent=r.label;
      panel.querySelector('[data-reader-output]').textContent=r.output;
      panel.querySelector('[data-reader-interpretation]').textContent=r.interpretation;
      panel.querySelector('[data-reader-plot]').innerHTML=plotHTML(r.chart,lang);
    }
    const saved=read?.(n);
    if(saved!=null&&normalize(spec,saved)!==current)update(saved);
    function changed(){
      const next=normalize(spec,control.value);
      if(next===current)return;
      update(next);write?.(n,next);
    }
    control.addEventListener('input',changed,{signal:controller.signal});
    control.addEventListener('change',changed,{signal:controller.signal});
  }
  return ()=>controller.abort();
}
