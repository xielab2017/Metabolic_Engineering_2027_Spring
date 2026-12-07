import {batches as referenceBatches} from './batch-reference.js';
import {tryMetrics} from './math.js';

const bi = (zh, en) => ({ zh, en });
const fixed = (value, digits = 2) => Number(value).toFixed(digits);
const bounded = (value, low, high, fallback) =>
  Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : fallback;
const choice = (value, choices, fallback) => choices.includes(value) ? value : fallback;
const frame = (state, zh, en) => ({ state, caption: bi(zh, en) });
const label = (x, y, text, options = '') => `<text x="${x}" y="${y}" ${options}>${text}</text>`;
const colors = { mint: '#7bf4c1', blue: '#80caff', gold: '#ffce79', lilac: '#d3a4ff', coral: '#ff967a' };
const grid = (left, top, width, height, cols, rows) => {
  let lines = '';
  for (let i = 0; i <= cols; i++) lines += `M${left + width * i / cols} ${top}v${height}`;
  for (let j = 0; j <= rows; j++) lines += `M${left} ${top + height * j / rows}h${width}`;
  return `<path d="${lines}" fill="none" stroke="currentColor" stroke-opacity=".16"/>`;
};
const control = (key, value, caption) => `<button type="button" data-stage-key="${key}" data-stage-value="${value}">${caption}</button>`;
const range = (key, caption, min, max, step, unit) =>
  `<label class="early-range"><span>${caption} <output data-stage-output="${key}"></output> ${unit}</span><input data-stage-range="${key}" aria-label="${caption}" type="range" min="${min}" max="${max}" step="${step}"></label>`;
const action = (key, value, aria) =>
  `data-stage-key="${key}" data-stage-value="${value}" role="button" aria-label="${aria}" tabindex="0" class="early-hot"`;
function shell(content, summary, name) {
  return `<svg class="early-drawing" viewBox="0 0 720 322" role="group" aria-label="${name}">${content}</svg>
    <div class="early-result" aria-live="polite">${summary}</div>`;
}
function row(title, value) { return `<span><small>${title}</small><strong>${value}</strong></span>`; }

const batchFrames = [
  frame({ metric: 'titer', batch: 'A' }, '在相同工作体积下取终点样。A 为 24 g/L，B 为 18 g/L。', 'Sample both endpoints at the same working volume. A gives 24 g/L and B gives 18 g/L.'),
  frame({ metric: 'rate', batch: 'B' }, '把产品除以各自的培养时间。B 的周期短一半，平均体积生产强度更高。', 'Divide product by each cultivation time. B finishes in half the time and has the higher average volumetric productivity.'),
  frame({ metric: 'yield', batch: 'B' }, '把产品除以消耗的葡萄糖。B 每克糖产生 0.50 g 产品，A 产生 0.40 g。', 'Divide by glucose consumed. B returns 0.50 g product per gram of sugar, compared with 0.40 g for A.')
];
const batches = Object.fromEntries(Object.entries(referenceBatches).map(([name,batch]) => [name,{
  ...batch,...tryMetrics(batch.product/batch.volume,batch.hours,batch.sugar/batch.volume)
}]));
function drawBatch(state, T) {
  const metric = {
    titer: [T('终点滴度', 'Final titer'), 'g/L', 0],
    rate: [T('平均体积生产强度', 'Volumetric productivity'), 'g/(L·h)', 2],
    yield: [T('葡萄糖质量产率', 'Yield on glucose'), 'g/g', 2]
  }[state.metric];
  const picked = batches[state.batch];
  const maxValue = Math.max(batches.A[state.metric], batches.B[state.metric]);
  const vessels = ['A', 'B'].map((name, i) => {
    const cx = 112 + i * 159, top = 82, bottom = 249, batch = batches[name];
    const accent = i ? colors.gold : colors.mint;
    // Broth fills the same volume in both reactors. Metric bars on the right use independent scales per metric.
    return `<g ${action('batch', name, T('查看批次 ', 'Inspect batch ') + name)}>
      <rect x="${cx-66}" y="45" width="132" height="247" rx="21" fill="${accent}" fill-opacity="${name === state.batch ? '.12' : '.025'}" stroke="${accent}" stroke-opacity="${name === state.batch ? '.8' : '.18'}"/>
      <path d="M${cx-32} ${top+18} Q${cx} ${top-12} ${cx+32} ${top+18} L${cx+32} ${bottom-21} Q${cx} ${bottom+5} ${cx-32} ${bottom-21}Z" fill="url(#early-glass)" stroke="#b7d4d3" stroke-width="2"/>
      <rect x="${cx-30}" y="132" width="60" height="94" rx="15" fill="${accent}" fill-opacity=".42"/>
      <ellipse cx="${cx}" cy="139" rx="30" ry="6" fill="${accent}" opacity=".85"/>
      <rect x="${cx-10}" y="66" width="20" height="19" rx="3" fill="url(#early-steel)"/>
      <path d="M${cx} 85v120m-17-5 17 5 17-5M${cx-32} 108h-12v-15h-13M${cx+32} 222h9v12h10" class="early-metal"/>
      ${[0,1,2,3,4,5,6].map(n=>`<circle class="early-bubble" style="--offset:${n * -.37}s" cx="${cx-20+(n*13)%39}" cy="${169+(n*19)%40}" r="${2+n%3}" fill="${accent}"/>`).join('')}
      ${label(cx, 271, T('批次 ', 'Batch ') + name, `text-anchor="middle" class="early-major" fill="${accent}"`)}
    </g>`;
  }).join('');
  const bars = ['A', 'B'].map((name, i) => {
    const y = 109 + i*73, v = batches[name][state.metric], accent = i ? colors.gold : colors.mint;
    return `${label(401,y,name,`class="early-major" fill="${accent}"`)}
      <rect x="435" y="${y-14}" width="223" height="14" rx="7" fill="#35434b"/>
      <rect x="435" y="${y-14}" width="${223*v/maxValue}" height="14" rx="7" fill="${accent}"/>
      ${label(435,y+24,`${fixed(v,metric[2])} ${metric[1]}`,'class="early-num"')}`;
  }).join('');
  const art = `<defs><linearGradient id="early-glass"><stop stop-color="#bcdfef" stop-opacity=".65"/><stop offset=".24" stop-color="#264d52" stop-opacity=".42"/><stop offset=".71" stop-color="#82c8cc" stop-opacity=".22"/><stop offset=".87" stop-color="#e0fbff" stop-opacity=".5"/><stop offset="1" stop-color="#192c36"/></linearGradient><linearGradient id="early-steel"><stop stop-color="#5b7c83"/><stop offset=".45" stop-color="#e8f3f4"/><stop offset="1" stop-color="#57717a"/></linearGradient></defs>
    ${vessels}<rect x="380" y="45" width="308" height="247" rx="18" fill="#081c28" fill-opacity=".94" stroke="#647f8b" stroke-opacity=".57"/>
    ${label(401,77,metric[0],'class="early-cap"')}${bars}
    ${label(401,254,T('初始产品浓度均为 0 g/L','Initial product = 0 g/L in both'),'class="early-small"')}`;
  return shell(art, row(T('选中批次', 'Selected batch'), state.batch) + row(T('培养时间', 'Culture time'), `${picked.hours} h`) +
    row(T('葡萄糖消耗', 'Glucose consumed'), `${picked.sugar} g/L`) + row(metric[0], `${fixed(picked[state.metric],metric[2])} ${metric[1]}`),
    T('两个相同体积的发酵罐及其 TRY 比较', 'Two equal-volume reactors and their TRY comparison'));
}

const feedFrames = [
  frame({ boundary: 'glucose' }, '同一高丝氨酸过程消耗两种碳源。先打开葡萄糖计量表，产率为 0.581 g/g 葡萄糖。', 'This homoserine process consumes two feeds. Counting glucose alone gives 0.581 g product per gram of glucose.'),
  frame({ boundary: 'both' }, '把乙酸计入分母。相同过程消耗的两种进料合计 201.39 g/L，产率为 0.350 g/g。', 'Count acetate too. The two feeds consumed in the same process total 201.39 g/L, giving a yield of 0.350 g/g.'),
  frame({ boundary: 'carbon' }, '将每种化合物分别换到碳摩尔基准。比值约 0.353，尚需生物量、尾气与副产物才能核对全碳账。', 'Convert each compound separately to carbon moles. The ratio is about 0.353. Biomass, off-gas and side products are needed to close the full carbon balance.'),
  frame({ boundary: 'burden', allocation:25 }, '转到 Ch4 图 4.6 的独立模型。在 K = 0.12、通路蛋白占 25% 时，归一化产出约为 0.507。', 'Switch to the separate model in Ch4 Fig. 4.6. At K = 0.12 and a pathway protein fraction of 25%, normalized output is about 0.507.'),
  frame({ boundary: 'burden', allocation:80 }, '通路蛋白占比升至 80%，其余功能可用的份额缩小，模型产出降至约 0.174。', 'At 80% pathway protein, less capacity remains for other functions, and modeled output falls to about 0.174.')
];
function drawAllocation(state,T) {
  const fraction=state.allocation/100;
  const k=.12;
  const j=a=>a*(1-a)/(k+a);
  const x=a=>356+310*a;
  const y=value=>228-value*250;
  const curve=Array.from({length:101},(_,i)=>
    `${i?'L':'M'}${fixed(x(i/100))} ${fixed(y(j(i/100)))}`).join(' ');
  // A fixed set of tiles makes the finite protein allocation tangible.
  const tiles=Array.from({length:40},(_,i)=>{
    const color=i<Math.round(fraction*40)?colors.gold:colors.blue;
    return `<rect x="${37+i%8*32}" y="${72+Math.floor(i/8)*28}" width="26" height="21" rx="5" fill="${color}" fill-opacity=".85"/>`;
  }).join('');
  const art=`${label(37,42,T('蛋白质预算','Protein budget'),'class="early-cap"')}
    ${tiles}
    ${label(37,244,T('通路蛋白','Pathway protein'),`fill="${colors.gold}" class="early-cap"`)}
    ${label(169,244,T('其余功能','Other functions'),`fill="${colors.blue}" class="early-cap"`)}
    ${label(356,42,T('模型产出指数 j','Modeled output j'),'class="early-cap"')}
    ${grid(x(0),61,310,167,5,4)}
    <path d="${curve}" fill="none" stroke="${colors.gold}" stroke-width="4"/>
    <path d="M${x(fraction)} 228V${y(j(fraction))}" stroke="${colors.blue}" stroke-dasharray="4 5"/>
    <circle cx="${x(fraction)}" cy="${y(j(fraction))}" r="7" fill="${colors.gold}" stroke="#1b1710" stroke-width="2"/>
    ${label(347,250,'0','class="early-small"')}${label(649,250,'1.0','class="early-small"')}
    ${label(520,282,T('通路蛋白占比 a','Pathway fraction a'),'class="early-small" text-anchor="middle"')}
    ${label(37,302,'j = a(1 − a) / (K + a)      K = 0.12','class="early-small"')}`;
  return shell(art,row(T('通路蛋白占比','Pathway fraction'),`${state.allocation}%`)+row(T('其余功能占比','Other functions'),`${100-state.allocation}%`)+row(T('模型产出指数','Modeled output j'),fixed(j(fraction),3)),
    T('表达分配与资源代价','Expression allocation and its resource cost'));
}
function drawFeed(state, T) {
  if(state.boundary==='burden')return drawAllocation(state,T);
  const carbon = state.boundary === 'carbon', both = state.boundary !== 'glucose';
  const glucose = 121.39, acetate = 80, product = 70.54;
  const weighted = carbon ? [glucose/180.156*6, acetate/60.052*2, product/119.12*4] : [glucose,acetate,product];
  const input = weighted[0] + (both ? weighted[1] : 0);
  const unit = carbon ? 'C-mol/L' : 'g/L';
  function tile(id, y, color, title, formula, value, on) {
    const textColor = on ? color : '#a4adba';
    return `<g ${action('boundary', id, T('按此进料计量', 'Choose this feed boundary'))}>
      <rect x="31" y="${y}" width="187" height="74" rx="12" fill="${textColor}" fill-opacity="${on ? '.16' : '.045'}" stroke="${textColor}" stroke-width="${on ? 2 : 1}"/>
      ${label(48,y+25,title,`class="early-cap" fill="${textColor}"`)}
      ${label(48,y+53,value,'class="early-num"')}
      ${label(203,y+24,formula,`text-anchor="end" class="early-small" fill="${textColor}"`)}
    </g>`;
  }
  function conduit(d, color, width, active = true) {
    return `<path d="${d}" fill="none" stroke="${color}" stroke-opacity="${active ? '.24' : '.09'}" stroke-width="${width}" stroke-linecap="round"/>
      <path class="early-stream" d="${d}" fill="none" stroke="${color}" stroke-opacity="${active ? '.95' : '.34'}" stroke-width="3" stroke-dasharray="5 12" stroke-linecap="round"/>`;
  }
  const art = `${grid(22,25,675,267,15,6)}
    ${conduit('M217 92 C279 92 255 157 326 157',colors.blue,24)}
    ${conduit('M217 235 C279 235 260 171 326 171',colors.gold,20,both)}
    ${conduit('M391 162H522',colors.mint,28)}
    ${conduit('M382 145Q407 121 422 88H488',colors.lilac,8)}
    ${tile('glucose',55,colors.blue,T('葡萄糖','Glucose'),'C₆',`${fixed(weighted[0],carbon?3:2)} ${unit}`,true)}
    ${tile('both',197,colors.gold,T('乙酸','Acetate'),'C₂',`${fixed(weighted[1],carbon?3:0)} ${unit}`,both)}
    <circle cx="359" cy="163" r="46" fill="#152c30" stroke="#768886" stroke-width="2"/>
    <circle cx="359" cy="163" r="35" fill="none" stroke="#5d8476" stroke-dasharray="2 5" stroke-width="3"/>
    <path d="M346 160l9-14 13 7-2 15-15 4z" fill="${colors.mint}" fill-opacity=".6"/>
    ${label(359,232,T('中心代谢','Central metabolism'),'text-anchor="middle" class="early-cap"')}
    ${label(412,59,T('生物量及其他碳去向','Biomass & other carbon sinks'),'class="early-small"')}
    ${label(445,109,T('未计量','Unquantified'),'class="early-small"')}
    <rect x="523" y="129" width="165" height="69" rx="12" fill="#234439" stroke="${colors.mint}"/>
    ${label(537,155,T('高丝氨酸','Homoserine'),'class="early-cap"')}
    ${label(537,181,`${fixed(weighted[2],carbon?3:2)} ${unit}`,'class="early-num"')}
    ${label(31,302,T('管线表示碳的去向，宽度不表示实测通量。','Paths identify carbon destinations. Widths are schematic.'),'class="early-small"')}`;
  return shell(art,row(T('产物', 'Product'),`${fixed(weighted[2],carbon?3:2)} ${unit}`)+row(T('计入分母的进料', 'Counted feed'),`${fixed(input,carbon?3:2)} ${unit}`)+row(T('产率', 'Yield'),`${fixed(weighted[2]/input,3)} ${carbon?'C-mol/C-mol':'g/g'}`),T('葡萄糖与乙酸共进料的高丝氨酸案例','Homoserine cofeeding case'));
}

const poolFrames = [
  frame({ mode:'baseline', minute:40 }, '初始还原辅因子为 0.10 mM，消耗比再生每小时多 0.15 mM。按此速率，40 分钟触及耗尽边界。', 'With 0.10 mM initially, demand exceeds regeneration by 0.15 mM/h. At these rates the reduced pool reaches zero at 40 min.'),
  frame({ mode:'reserve', minute:40 }, '只增加初始储量。40 分钟时仍有 0.10 mM，两条轨迹的斜率相同，耗尽时间延后。', 'Increase initial reserve alone. At 40 min, 0.10 mM remains. The trajectories have the same slope, so depletion is delayed.'),
  frame({ mode:'regen', minute:40 }, '将再生速率提高到 0.80 mM/h，轨迹斜率改变。判断再生效应要比较速率与需求。', 'Raise regeneration to 0.80 mM/h and the slope changes. Compare regeneration rate with demand to distinguish this effect from extra reserve.')
];
function drawPool(state, T) {
  const initial = state.mode==='reserve' ? .2 : .1;
  const regen = state.mode==='regen' ? .8 : .4, demand = .55, slope = regen-demand;
  const limit = slope<0 ? initial/-slope*60 : Infinity;
  const minute = Math.min(state.minute,limit);
  const remaining = Math.max(0,initial+slope*minute/60);
  const y = concentration => 231-concentration*440, x = m=>297+m*7.7;
  const accent = state.mode==='regen' ? colors.mint : colors.lilac;
  const n = Math.round(remaining/.4*42);
  const dots = Array.from({length:42},(_,i)=>{
    const px=110+((i*37+i*i*11)%110), py=140+((i*29+i*i*17)%84);
    return `<circle cx="${px}" cy="${py}" r="${i%3===0 ? 3.5 : 2.5}" fill="${accent}" opacity="${i<n ? '.93' : '.1'}"/>`;
  }).join('');
  const baseline=`M${x(0)} ${y(.1)}L${x(40)} ${y(0)}`;
  const prefix=state.mode==='baseline'?'':`<path d="${baseline}" fill="none" stroke="#93a0ae" stroke-dasharray="4 5" stroke-width="2.5"/>`;
  const art = `<defs><linearGradient id="early-quartz"><stop stop-color="#c6e0fc" stop-opacity=".43"/><stop offset=".21" stop-color="#849aaa" stop-opacity=".04"/><stop offset=".69" stop-color="#a2bfe4" stop-opacity=".17"/><stop offset="1" stop-color="#d8b5e8" stop-opacity=".45"/></linearGradient></defs>
    <ellipse cx="171" cy="248" rx="96" ry="15" fill="#ab85db" opacity=".15"/>
    <path d="M99 79l23-10h125l-18 10z" fill="#87a7b5"/><path d="M229 79l18-10v154l-18 17z" fill="#465a70"/>
    <rect x="100" y="79" width="129" height="161" rx="5" fill="url(#early-quartz)" stroke="#98a9c2" stroke-width="2"/>
    <rect x="104" y="133" width="121" height="101" rx="3" fill="${accent}" opacity=".12"/>
    <path d="M103 133q47-8 121 0" stroke="${accent}" stroke-width="2" fill="none"/>
    ${dots}${label(164,277,T('还原态辅因子池','Reduced cofactor pool'),'class="early-cap" text-anchor="middle"')}
    ${label(298,41,T('还原态浓度（mM）','Reduced concentration (mM)'),'class="early-cap"')}
    ${grid(x(0),y(.4),x(45)-x(0),y(0)-y(.4),6,4)}
    ${[0,.2,.4].map(v=>label(286,y(v)+5,fixed(v,1),'text-anchor="end" class="early-small"')).join('')}
    ${[0,15,30,45].map(v=>label(x(v),254,v,'text-anchor="middle" class="early-small"')).join('')}
    ${label(643,277,T('时间（min）','Time (min)'),'class="early-small" text-anchor="end"')}
    ${prefix}<path d="M${x(0)} ${y(initial)} L${x(minute)} ${y(remaining)}" fill="none" stroke="${accent}" stroke-width="5"/>
    <path d="M${x(minute)} ${y(remaining)}V231" stroke="${accent}" stroke-opacity=".55" stroke-dasharray="3 5"/>
    <circle class="early-pulse" cx="${x(minute)}" cy="${y(remaining)}" r="11" fill="${accent}" opacity=".38"/><circle cx="${x(minute)}" cy="${y(remaining)}" r="5" fill="${accent}"/>
    ${label(31,304,T('点数示意还原态储量。灰虚线为原始条件。','Dots represent the reduced pool. The dashed trace shows the baseline.'),'class="early-small"')}`;
  return shell(art,row(T('初始储量','Initial pool'),`${fixed(initial)} mM`)+row(T('再生 − 消耗','Regeneration − demand'),`${fixed(regen)} − 0.55 mM/h`)+row(`${fixed(minute,0)} min`,`${fixed(remaining,3)} mM`),T('短时辅因子收支和耗尽轨迹','Short-assay cofactor balance'));
}

const switchFrames=[
  frame({ hour:8, delay:0 }, '8 小时发出切换指令，生产窗口较长。此时可用催化生物量只有约 5.51 g/L。','An 8 h command leaves a long production window, with only about 5.51 g/L catalytic biomass at the transition.'),
  frame({ hour:14.61, delay:0 }, '把指令移到生物量接近上限的 14.61 小时，比较 48 小时终点的累计产品。','Move the command to 14.61 h, near the biomass cap. Compare the amount of product accumulated by 48 h.'),
  frame({ hour:14.61, delay:6 }, '维持同一条指令，加入 6 小时响应延迟。虚线对照保留即时响应轨迹。','Keep the command fixed and introduce a 6 h response delay. The dashed comparator retains the instantaneous-response trajectory.')
];
function drawSwitch(state,T) {
  // English Ch7 §5 fixed-volume teaching calculation. Product activity begins decaying at onset of production.
  const biomass = h=>Math.min(40,.5*Math.exp(.30*Math.min(h,state.hour)));
  const product = (h,lag)=>{
    const activeTime=Math.max(0,h-state.hour-lag);
    return biomass(state.hour)*.09*(-Math.expm1(-.01*activeTime))/.01;
  };
  const x=h=>66+h*12.85,y=q=>234-q*1.53, onset=state.hour+state.delay;
  const curve=fn=>Array.from({length:193},(_,n)=>`${n?'L':'M'}${fixed(x(n/4))} ${fixed(y(fn(n/4)))}`).join(' ');
  const art = `<rect x="48" y="46" width="651" height="210" rx="8" fill="#071923" stroke="#425d65"/>
    <rect x="${x(0)}" y="56" width="${x(state.hour)-x(0)}" height="178" fill="#39775b" opacity=".22"/>
    ${state.delay ? `<rect x="${x(state.hour)}" y="56" width="${x(onset)-x(state.hour)}" height="178" fill="#d1a556" opacity=".13"/>` : ''}
    ${grid(x(0),y(110),x(48)-x(0),y(0)-y(110),12,5)}
    ${label(64,31,T('浓度（g/L）','Concentration (g/L)'),'class="early-cap"')}
    ${label(389,31,T('生物量','Biomass'),`fill="${colors.mint}" class="early-small"`)}
    ${label(470,31,T('产品','Product'),`fill="${colors.gold}" class="early-small"`)}
    ${label(551,31,T('即时响应对照','No-delay control'),'class="early-small"')}
    ${[0,50,100].map(v=>label(42,y(v)+4,v,'class="early-small" text-anchor="end"')).join('')}
    ${[0,12,24,36,48].map(v=>label(x(v),278,v,'text-anchor="middle" class="early-small"')).join('')}
    ${label(681,300,T('时间（h）','Time (h)'),'class="early-small" text-anchor="end"')}
    ${state.delay?`<path d="${curve(h=>product(h,0))}" fill="none" stroke="#acbac1" stroke-width="3" stroke-dasharray="6 5"/>`:''}
    <path d="${curve(biomass)}" fill="none" stroke="${colors.mint}" stroke-width="3.5"/>
    <path d="${curve(h=>product(h,state.delay))}" fill="none" stroke="${colors.gold}" stroke-width="4.5"/>
    <path class="early-scan" d="M66 57V234" stroke="#d8e9f1" stroke-opacity=".38" stroke-width="2"/>
    <path d="M${x(state.hour)} 52V241" stroke="${colors.mint}" stroke-dasharray="4 5"/><path d="M${x(state.hour)-6} 52h12l-6 8z" fill="${colors.mint}"/>
    ${state.delay?`<path d="M${x(onset)} 52V241" stroke="${colors.gold}" stroke-dasharray="4 5"/><path d="M${x(onset)-6} 52h12l-6 8z" fill="${colors.gold}"/>`:''}
    <circle cx="${x(48)}" cy="${y(product(48,state.delay))}" r="6" fill="${colors.gold}"/>
    ${label(65,302,T('竖线标记指令与有效生产的起点。','Vertical markers locate the command and production onset.'),'class="early-small"')}`;
  return shell(art,row(T('切换时的生物量','Biomass at switch'),`${fixed(biomass(state.hour))} g/L`)+row(T('有效生产窗口','Productive interval'),`${fixed(Math.max(0,48-onset),2)} h`)+row(T('48 h 模型产品','Modeled product at 48 h'),`${fixed(product(48,state.delay),1)} g/L`),T('48 小时两阶段生物量与产品时间轨迹','48 h two-stage biomass and product trajectories'));
}

const lessons = {
  1: {
    frames:batchFrames, draw:drawBatch, normalize:s=>({metric:choice(s.metric,['titer','rate','yield'],'titer'),batch:choice(s.batch,['A','B'],'A')}),
    controls:T=>control('metric','titer',T('滴度','Titer'))+control('metric','rate',T('平均体积生产率','Volumetric productivity'))+control('metric','yield',T('耗糖产率','Yield on glucose')),
    note:T=>T('背景为 AI 生成仿真图，非真实照片。批次数据取自英文 Ch1 的 Worked Example 1。','AI-generated plant illustration. Batch values are from English Ch1, Worked Example 1.')
  },
  2: {
    frames:feedFrames, draw:drawFeed, normalize:s=>({boundary:choice(s.boundary,['glucose','both','carbon','burden'],'glucose'),allocation:Math.round(bounded(s.allocation,0,100,25))}),
    controls:T=>control('boundary','glucose',T('葡萄糖基准','Glucose only'))+control('boundary','both',T('合计进料质量','Both feeds by mass'))+control('boundary','carbon',T('换算为碳摩尔','Carbon-mole basis'))+control('boundary','burden',T('探索表达代价','Explore expression cost'))+range('allocation',T('通路蛋白占比','Pathway fraction'),0,100,1,'%'),
    note:T=>T('双进料为英文 Ch3 案例 2、图 3.7 的高丝氨酸数据。表达代价使用 Ch4 图 4.6 的独立教学模型。','The cofeed values come from the homoserine case in English Ch3, Case 2 and Fig. 3.7. Expression cost uses the separate teaching model in Ch4 Fig. 4.6.')
  },
  3: {
    frames:poolFrames, draw:drawPool, normalize:s=>({mode:choice(s.mode,['baseline','reserve','regen'],'baseline'),minute:Math.round(bounded(s.minute,0,40,40))}),
    controls:T=>control('mode','baseline',T('原始条件','Baseline'))+control('mode','reserve',T('储量加倍','Double reserve'))+control('mode','regen',T('再生加倍','Double regeneration'))+range('minute',T('取样时刻','Sampling time'),0,40,1,'min'),
    note:T=>T('英文 Ch6 §5 算例 1。短时封闭体系，假设再生和消耗速率恒定。正斜率仅适用于氧化态仍充足的时段。','English Ch6 §5, Worked clinic 1. Short closed assay with constant rates. A positive slope applies while oxidized cofactor remains available.')
  },
  4: {
    frames:switchFrames, draw:drawSwitch, normalize:s=>({hour:bounded(s.hour,2,36,8),delay:choice(Number(s.delay),[0,6],0)}),
    controls:T=>range('hour',T('发出切换指令','Switch command'),2,36,.01,'h')+control('delay',0,T('即时响应','Immediate'))+control('delay',6,T('延迟 6 小时','6 h delay')),
    note:T=>T('英文 Ch7 §5 恒定体积教学模型。切换后生物量恒定，产物比活性随有效生产时间衰减。','English Ch7 §5 constant-volume teaching model. Biomass stays fixed after switching. Specific activity decays over the active production interval.')
  }
};

export function mountEarlyStage(host, {week, lang='zh', initial={}, onChange=()=>{}}={}) {
  const lesson=lessons[week];
  if(!lesson) throw new RangeError('Early chapter stage requires week 1–4');
  const T=(zh,en)=>lang==='en'?en:zh;
  const pane=document.createElement('div');
  pane.className=`early-stage early-week-${week}`;
  pane.dataset.playing='false';
  pane.innerHTML=`<div class="early-display"></div><div class="early-controls">${lesson.controls(T)}</div><p class="early-note">${lesson.note(T)}</p>`;
  host.replaceChildren(pane);
  const display=pane.querySelector('.early-display');
  let state=lesson.normalize({...lesson.frames[0].state,...initial});
  function paint() {
    const focused=document.activeElement;
    const focusDrawing=display.contains(focused) && focused.dataset.stageKey;
    display.innerHTML=lesson.draw(state,T);
    for(const button of pane.querySelectorAll('[data-stage-key]')){
      button.setAttribute('aria-pressed',String(String(state[button.dataset.stageKey])===button.dataset.stageValue));
      if(focusDrawing && button.dataset.stageKey===focused.dataset.stageKey && button.dataset.stageValue===focused.dataset.stageValue && display.contains(button))button.focus({preventScroll:true});
    }
    for(const slider of pane.querySelectorAll('[data-stage-range]')){
      const key=slider.dataset.stageRange;
      if(key==='allocation')slider.closest('label').hidden=state.boundary!=='burden';
      slider.value=state[key];
      pane.querySelector(`[data-stage-output="${key}"]`).textContent=state[key];
    }
  }
  function apply(values,user=false) {
    state=lesson.normalize({...state,...values});
    paint();
    if(user)onChange({...state});
  }
  function activate(event) {
    const target=event.target.closest?.('[data-stage-key]');
    if(!target || !pane.contains(target))return;
    apply({[target.dataset.stageKey]:target.dataset.stageValue},true);
  }
  function keydown(event) {
    if(event.target.tagName.toLowerCase()==='g' && ['Enter',' '].includes(event.key)){event.preventDefault();activate(event);}
  }
  function input(event) {
    if(event.target.matches('input[data-stage-range]'))apply({[event.target.dataset.stageRange]:Number(event.target.value)},true);
  }
  pane.addEventListener('click',activate);
  pane.addEventListener('keydown',keydown);
  pane.addEventListener('input',input);
  paint();
  return {
    getState:()=>({...state}),
    getObservation(){
      function note(language){
        const localize=(zh,en)=>language==='en'?en:zh;
        const temp=document.createElement('div');
        temp.innerHTML=lesson.draw(state,localize);
        const metrics=Array.from(temp.querySelectorAll('.early-result > span'),el=>
          el.querySelector('small').textContent+' '+el.querySelector('strong').textContent);
        return metrics.join(language==='en'?', ':'，')+(language==='en'?'.':'。');
      }
      return bi(note('zh'),note('en'));
    },
    getFrames:()=>lesson.frames.map(f=>({state:{...f.state},caption:{...f.caption}})),
    setState:values=>apply(values),
    setPlaying:playing=>{pane.dataset.playing=String(Boolean(playing));},
    dispose(){pane.removeEventListener('click',activate);pane.removeEventListener('keydown',keydown);pane.removeEventListener('input',input);pane.remove();}
  };
}
