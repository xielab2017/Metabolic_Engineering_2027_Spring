import { optimizeFba, recoveryChain } from './math.js';

const copy = (zh, en) => ({ zh, en });
const frame = (state, zh, en) => ({ state, caption: copy(zh, en) });
const frames = {
  5: [
    frame({ specimen: 'flask' }, '先看摇瓶内的 PHB 滴度。配对柱只比较该次实验的两个终点。', 'Read the two shake-flask PHB titers as a pair within this experiment.'),
    frame({ specimen: 'pilot' }, '切到 7 L 补料批次。新的配对有自己的对照，不能把两组之差单独归因为规模。', 'The 7 L fed-batch comparison has its own control. The difference between experiments does not isolate scale.'),
    frame({ specimen: 'lysate' }, '无细胞苹果酸案例改变了产品和测量单位。沿图打开反应边界，检查催化剂制备与回收。', 'The cell-free malate case changes product and unit. Extend the reaction boundary to include catalyst preparation and recovery.')
  ],
  6: [
    frame({ cap: 10, objective: 'product' }, '三个资源上限共同围成可行域。最大化产品时，最优点落在 p 轴上。', 'Three resource limits enclose the feasible region. Maximizing product selects a point on the p-axis.'),
    frame({ cap: 10, objective: 'sum' }, '保持边界，改为最大化 b+p。金色线段上的每个分配都取得同一最优值。', 'Keep the bounds and maximize b+p. Every allocation on the gold edge attains the same optimum.'),
    frame({ cap: 8, objective: 'product' }, '把底物预算从 10 收紧为 8。对照虚线轮廓检查可行域和最大产品量如何改变。', 'Tighten the substrate budget from 10 to 8. Compare the feasible region and product maximum against the dashed baseline.')
  ],
  7: [
    frame({ layer: 'RNA' }, '先看 RNA_A。教学数据中候选组相对参照组为 2 倍。', 'Inspect RNA_A. The candidate has twice the reference abundance in the teaching dataset.'),
    frame({ layer: 'protein' }, '再看 Protein_A。同一份数据中的蛋白比值为 1，RNA 的倍数不能直接传递到蛋白。', 'Inspect Protein_A in the same dataset. Its ratio is one, so the RNA fold change cannot simply be carried forward.'),
    frame({ layer: 'metabolite' }, 'Metabolite_X 的池大小是参照组的 3 倍。这个端点值同时受形成与消耗影响。', 'The Metabolite_X pool is three times the reference. Both formation and consumption contribute to a pool size.'),
    frame({ layer: 'flux' }, '最后审计 AI 的通量主张。原表没有通量列，须为通量判断寻找独立证据。', 'Audit the AI flux claim. The source table has no flux column. A claim about flux requires independent evidence.')
  ],
  8: [
    frame({ retention: 90, gate: 'off', focus: 'harvest' }, '从同一批发酵液中的 40 kg 目标产品起算。跟随每段产品流，而不是把底物量当作回收分母。', 'Start with 40 kg of product in one fermentation batch. Track product through each stage using product mass as the recovery denominator.'),
    frame({ retention: 90, gate: 'off', focus: 'finish' }, '图 16.3 的三个回收率连乘。末端 31.464 kg，逐段损失与末端产品合计回到 40 kg。', 'Multiply the three recoveries in Fig. 16.3. The 31.464 kg endpoint plus the stage losses accounts for the 40 kg harvest.'),
    frame({ retention: 70, gate: 'on', focus: 'second' }, '保持产品和起始批量，降低第二段回收率。对照本次教学设定的 30 kg 质量门槛决定是否重做。', 'Hold the product and harvest fixed, reduce the second recovery, and evaluate the illustrative 30 kg product-mass gate.')
  ]
};

const tFor = lang => (zh, en) => lang === 'en' ? en : zh;
const clean = value => String(value).replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
const within = (v, options, fallback) => options.includes(v) ? v : fallback;
const intBound = (v, min, max, fallback) => Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Math.round(Number(v)))) : fallback;
const number = n => Number(n.toFixed(3)).toString();
function normalize(week, value = {}) {
  if (week === 5) return { specimen: within(value.specimen, ['flask', 'pilot', 'lysate'], 'flask') };
  if (week === 6) return { cap: intBound(value.cap, 6, 10, 10), objective: within(value.objective, ['product', 'growth', 'sum'], 'product') };
  if (week === 7) return { layer: within(value.layer, ['RNA', 'protein', 'metabolite', 'flux'], 'RNA') };
  return { retention: intBound(value.retention, 50, 100, 90), gate: within(value.gate, ['off', 'on'], 'off'), focus: within(value.focus, ['harvest', 'first', 'second', 'finish'], 'harvest') };
}
function choices(field, values, label) {
  return `<div class="late-choice" role="group" aria-label="${clean(label)}">${values.map(([value, title]) => `<button type="button" data-late-key="${field}" data-late-value="${value}">${clean(title)}</button>`).join('')}</div>`;
}
function slider(field, label, min, max) {
  return `<label class="late-slider"><span>${clean(label)} <output data-late-readout="${field}"></output></span><input type="range" min="${min}" max="${max}" step="1" data-late-key="${field}" aria-label="${clean(label)}"></label>`;
}
function controls(week, t) {
  switch (week) {
    case 5: return choices('specimen', [['flask', t('PHB · 摇瓶', 'PHB · shake flask')], ['pilot', t('PHB · 7 L 补料批', 'PHB · 7 L fed-batch')], ['lysate', t('苹果酸 · 无细胞', 'Malate · cell-free')]], t('切换材料与边界', 'Select material and boundary'));
    case 6: return choices('objective', [['product', t('最大产品 p', 'Max product p')], ['growth', t('最大生物量 b', 'Max biomass b')], ['sum', t('最大总和 b+p', 'Max sum b+p')]], t('模型目标', 'Model objective')) + slider('cap', t('底物预算 U', 'Substrate budget U'), 6, 10);
    case 7: return choices('layer', [['RNA', 'RNA'], ['protein', t('蛋白', 'Protein')], ['metabolite', t('代谢物', 'Metabolites')], ['flux', t('审计通量主张', 'Audit flux claim')]], t('检视证据', 'Inspect evidence'));
    default: return slider('retention', t('第二段产品回收率', 'Stage 2 product recovery'), 50, 100) + choices('gate', [['off', t('质量账本', 'Mass ledger')], ['on', t('检验 30 kg 门槛', 'Test a 30 kg gate')]], t('决策依据', 'Decision criterion'));
  }
}
const objectives = { product: [0, 1], growth: [1, 0], sum: [1, 1] };
const phbPairs = { flask: [7.6, 12.9], pilot: [51, 65] };
const pigment = { 5: '#68dfb5', 6: '#70c8ff', 7: '#d0a2ff', 8: '#f4bc74' };
const layerColors = { RNA: '#ce98ff', protein: '#76caef', metabolite: '#f6c57c', flux: '#8f9ba9' };
const evidenceURL = new URL('../materials/w7-evidence/data.csv', import.meta.url);
async function readEvidence(signal) {
  const response = await fetch(evidenceURL, { signal });
  if (!response.ok) throw Error('W7 teaching data unavailable');
  const [header, ...lines] = (await response.text()).trim().split(/\r?\n/);
  if (header !== 'feature,layer,reference,candidate') throw Error('W7 data header mismatch');
  const rows = lines.map(line => {
    const [name, layer, ref, obs] = line.split(',');
    const reference = Number(ref), candidate = Number(obs);
    if (!['RNA', 'protein', 'metabolite'].includes(layer) || !name || !Number.isFinite(reference) || !Number.isFinite(candidate) || reference <= 0 || candidate <= 0) throw Error('Invalid W7 observation');
    return { name, layer, reference, candidate, ratio: candidate / reference };
  });
  if (rows.length !== 6) throw Error('W7 teaching dataset needs six rows');
  return rows;
}

function facts(week, state, t, evidence, failed) {
  if (week === 5) {
    if (state.specimen === 'lysate') return [t('无细胞 · 苹果酸', 'Cell-free · malate'), '64 µM / 8 h', t('英文 Ch10 案例 1 报道的终点浓度与时长。扩大边界时，须计入催化剂制备、供能与回收。', 'Endpoint concentration and duration from English Ch10 Case 1. Extending the boundary includes catalyst preparation, energy inputs and recovery.')];
    const pair = phbPairs[state.specimen];
    return [t('同一实验内的 PHB 滴度', 'Paired PHB titers'), `${pair[0]} → ${pair[1]} g/L`, t('英文 Ch9 案例 4 的两组各有自己的对照。跨组改变了培养条件，无法单独估计放大效应。', 'Each comparison in English Ch9 Case 4 has its own control. Cultivation conditions change between experiments, so a scale effect cannot be isolated.')];
  }
  if (week === 6) {
    const model = optimizeFba(state.cap, objectives[state.objective]);
    const coordinates = model.optima.map(([b, p]) => `(${number(b)}, ${number(p)})`).join(' — ');
    return [t('目标最优值 · 模型单位', 'Optimum · scaled units'), number(model.value), t(`最优${model.optima.length > 1 ? '边的两个端点' : '顶点'} (b,p) 为 ${coordinates}。`, `Optimal ${model.optima.length > 1 ? 'edge endpoints' : 'vertex'} (b,p) ${coordinates}. `) + t('图中虚线为 U=10 基线，实色为当前三个约束的交集。', 'The dashed outline is the U=10 baseline. The fill satisfies all three resource bounds.')];
  }
  if (week === 7) {
    if (failed || !evidence) return [t('配套读图数据', 'Paired reading data'), '—', failed ? t('无法读取课程数据，请重新载入页面。', 'The course dataset could not load. Reload this page to retry.') : t('正在载入 W7 读图数据。', 'Loading the W7 reading dataset.')];
    if (state.layer === 'flux') return [t('可作流量判断的证据', 'Evidence of reaction flux'), t('通量未测', 'Flux unmeasured'), t('AI 主张“RNA_A 加倍，反应通量也加倍”。该数据仅提供丰度。审计结论为证据不足，可注明需补独立通量估计和相同条件对照。', 'AI claim: doubling RNA_A doubles reaction flux. The supplied data only cover abundance. Record insufficient evidence and identify a matched, independent flux estimate as the missing test.')];
    const rows = evidence.filter(row => row.layer === state.layer);
    return [t('候选 / 参照 · 教学数据', 'Candidate / reference · teaching data'), rows.map(row => `${number(row.ratio)}×`).join(' / '), rows.map(row => `${row.name} ${row.reference} → ${row.candidate}`).join('  ·  ') + t('。同层逐项比较；无重复测量，无法判断统计显著性。', '. Compare each feature within its layer. The dataset contains no replicates for significance testing.')];
  }
  const cascade = recoveryChain(.4, [.95, state.retention / 100, .92], 100);
  return [t('最终回收产品', 'Recovered product'), `${number(cascade.product)} kg`, state.gate === 'on'
    ? (cascade.product >= 30 ? t('达到本次假设的 30 kg 质量门槛。', 'The illustrative 30 kg mass gate is met. ') : t('低于本次假设的 30 kg 质量门槛，回查损失最大的工段。', 'Below the illustrative 30 kg mass gate. Inspect the stage with the greatest loss. ')) + t('纯度与成本仍需独立证据。', 'Purity and cost require separate evidence.')
    : t(`以 40 kg 发酵产品为回收分母，总回收率 ${number(100 * cascade.recovery)}%。累计损失 ${number(40 - cascade.product)} kg。`, `Overall recovery is ${number(100 * cascade.recovery)}% of the 40 kg harvest. Total product loss is ${number(40 - cascade.product)} kg.`)];
}

// All coordinates below are CSS pixels. The backing store follows the device pixel ratio.
function label(ctx, text, x, y, color = '#dce9f1', size = 13, align = 'left', weight = 500) {
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${size}px system-ui, -apple-system, "PingFang SC", sans-serif`;
  ctx.fillText(text, x, y);
}
function stroke(ctx, points, color, width = 1, dash = []) {
  ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
}
function disk(ctx, x, y, radius, color) { ctx.beginPath(); ctx.arc(x,y,radius,0,2*Math.PI); ctx.fillStyle=color; ctx.fill(); }
function rounded(ctx, x, y, w, h, r, fill, edge) {
  ctx.beginPath(); ctx.roundRect(x,y,w,h, Math.max(0, Math.min(r, w/2, h/2)));
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.stroke(); }
}
function atmosphere(ctx, w, h, rgb) {
  ctx.fillStyle='#09131e';ctx.fillRect(0,0,w,h);
  const fog=ctx.createRadialGradient(w*.36,h*.45,0,w*.5,h*.5,w*.76);
  fog.addColorStop(0,`rgba(${rgb},.135)`);fog.addColorStop(1,'rgba(2,9,14,.2)');
  ctx.fillStyle=fog;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(180,214,233,.12)';
  for(let y=14;y<h;y+=24) for(let x=14;x<w;x+=24)ctx.fillRect(x,y,1,1);
}
function phosphor(ctx,x,y,r,color,alpha=.35) {
  ctx.save();ctx.globalAlpha=alpha;ctx.shadowColor=color;ctx.shadowBlur=10;disk(ctx,x,y,r,color);ctx.restore();
}
function culture(ctx,x,y,r,time,free) {
  const fill=ctx.createRadialGradient(x-r*.16,y-r*.16,0,x,y,r);
  fill.addColorStop(0,free?'#3c354a':'#254d4c');fill.addColorStop(.84,free?'#211f35':'#122c32');fill.addColorStop(1,'#0c1c29');
  disk(ctx,x,y,r+6,'#07111b');disk(ctx,x,y,r,fill);
  ctx.save();ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.clip();
  for(let i=0;i<95;i++) {
    const a=i*2.39996,rr=Math.sqrt((i+.2)/95)*r;disk(ctx,x+Math.cos(a)*rr,y+Math.sin(a)*rr,.7+(i%3)*.4,free?'#826a943c':'#89dfc64f');
  }
  if(free){
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4+time*.038;const px=x+Math.cos(a)*r*.56,py=y+Math.sin(a)*r*.51;
      for(let k=0;k<5;k++) {const b=k*1.25+a;phosphor(ctx,px+Math.cos(b)*r*.062,py+Math.sin(b)*r*.052,r*.07,k%2?'#b89cde':'#e4adcd',.8);}
      const f=(time*.23+i*.37)%1;disk(ctx,px+(x-px)*f,py+(y-py)*f,r*.021,'#f7cd87');
    }
    disk(ctx,x,y,r*.108,'#cba981');
  } else {
    const cells=[[-.39,-.39,.65], [.32,-.17,-.38],[-.14,.32,-.72],[.78,.54,.47],[-.76,.5,.26]];
    for(const [cx,cy,angle] of cells) {
      ctx.save();ctx.translate(x+r*cx,y+r*cy);ctx.rotate(angle+Math.sin(time*.23+cx)*.03);
      const skin=ctx.createLinearGradient(0,-r*.12,0,r*.13);skin.addColorStop(0,'#a6dfca');skin.addColorStop(.24,'#73bba5');skin.addColorStop(.72,'#488578');skin.addColorStop(1,'#27584f');
      rounded(ctx,-r*.31,-r*.125,r*.62,r*.25,r*.13,skin,'#aadbc7');
      for(let k=0;k<3;k++) {disk(ctx,(-.18+k*.16)*r,r*.02*Math.sin(k*2),r*(.045+k*.006),'#d3c985');disk(ctx,(-.19+k*.16)*r,-.016*r,r*.019,'#faf0b2');}
      ctx.restore();
    }
  }
  ctx.restore();ctx.strokeStyle=free?'#a395b5':'#6caaa0';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,r+1,0,Math.PI*2);ctx.stroke();
  for(let i=0;i<48;i++){const a=i*Math.PI/24;const end=r+(i%4===0?6:3);stroke(ctx,[[x+Math.cos(a)*(r+2),y+Math.sin(a)*(r+2)],[x+Math.cos(a)*end,y+Math.sin(a)*end]],'#8fb5b169');}
}
function drawHost(ctx,w,h,state,t,time) {
  const narrow=w<530, free=state.specimen==='lysate'; atmosphere(ctx,w,h,free?'133,88,141':'59,175,139');
  const cx=narrow?w/2:w*.27, cy=narrow?112:h*.48, r=narrow?77:Math.min(w*.176,h*.31);
  culture(ctx,cx,cy,r,time,free);
  label(ctx,free?t('裂解液 · 示意','Lysate · schematic'):t('细胞内 PHB 颗粒 · 示意','Intracellular PHB granules · schematic'),cx,cy+r+25,'#bad2ca',narrow?11:12,'center');
  const x=narrow?23:w*.53,y=narrow?cy+r+64:h*.23,span=narrow?w-46:w*.405;
  if(!free){
    label(ctx,state.specimen==='pilot'?t('7 L 补料批','7 L fed-batch'):t('摇瓶培养','Shake-flask culture'),x,y,'#eef4f4',narrow?16:19,'left',650);
    const pair=phbPairs[state.specimen],limit=70;
    [0,1].forEach(i=>{const yy=y+36+i*43;label(ctx,i?t('候选','Candidate'):t('对照','Control'),x,yy-8,'#afc7c8',12);
      label(ctx,`${pair[i]} g/L`,x+span,yy-8,i?'#b7f7d4':'#cad8d8',13,'right',650);
      rounded(ctx,x,yy+4,span,7,3,'#293c42');rounded(ctx,x,yy+4,span*pair[i]/limit,7,3,i?'#70c69e':'#7a9eab');});
    label(ctx,t('两组使用同一刻度  0–70 g/L','Both experiments use the 0–70 g/L scale'),x,y+119,'#8aa7a7',11);
  }else{
    label(ctx,t('反应边界 → 工艺边界','Reaction → process boundary'),x,y,'#edddf2',narrow?15:17,'left',650);
    const rows=[t('制备裂解液','Prepare catalyst'),t('底物与辅因子周转','Convert substrate / recycle cofactors'),t('回收苹果酸','Recover malate')];
    rows.forEach((str,i)=>{const yy=y+33+i*32;rounded(ctx,x,yy-11,span,24,6,i===1?'#41384c':'#242731','#75627f');label(ctx,str,x+11,yy+1,'#ded4e7',12);});
  }
}
function drawModel(ctx,w,h,state,t,time) {
  atmosphere(ctx,w,h,'65,132,175');
  const narrow=w<570, left=narrow?43:58, right=w-(narrow?20:Math.max(165,w*.28));
  const top=34,bottom=h-(narrow?70:42),sx=b=>left+b*(right-left)/10,sy=p=>bottom-p*(bottom-top)/11;
  const colors=['#f7c784','#a68ddf','#74c7c4'];
  for(let i=0;i<=10;i+=2){
    stroke(ctx,[[sx(i),top],[sx(i),bottom]],'#2d465b');stroke(ctx,[[left,sy(i)],[right,sy(i)]],'#2d465b');
    label(ctx,i,sx(i),bottom+13,'#aac3d1',11,'center');label(ctx,i,left-10,sy(i),'#aac3d1',11,'right');
  }
  label(ctx,t('产品排放 p','Product drain p'),left,15,'#d1e5f2',12);
  label(ctx,t('生物量排放 b','Biomass drain b'),right,bottom+31,'#d1e5f2',12,'right');
  const solution=optimizeFba(state.cap,objectives[state.objective]),baseline=optimizeFba(10,[0,1]).vertices;
  const asPath=points=>points.map(([b,p])=>[sx(b),sy(p)]);
  const polygon=asPath(solution.vertices);ctx.beginPath();polygon.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
  const gradient=ctx.createLinearGradient(left,top,right,bottom);gradient.addColorStop(0,'#60a9ca72');gradient.addColorStop(1,'#49b1b733');ctx.fillStyle=gradient;ctx.fill();
  ctx.save();ctx.beginPath();ctx.rect(left,top,right-left,bottom-top);ctx.clip();
  const limits=[[1,1,state.cap],[2,1,14],[1,2,18]];
  limits.forEach(([x,y,b],i)=>stroke(ctx,[[sx(0),sy(b/y)],[sx(10),sy((b-10*x)/y)]],colors[i],1.7));
  const outline=asPath([...baseline,baseline[0]]);stroke(ctx,outline,'#d6e6e67d',1,[4,4]);
  stroke(ctx,[...polygon,polygon[0]],'#a2e9e6',1.3);
  ctx.restore();
  for(const [x,y] of polygon)disk(ctx,x,y,3.3,'#adf0e1');
  const optimum=asPath(solution.optima);
  if(optimum.length>1) stroke(ctx,optimum,'#ffda88',4);
  optimum.forEach(([x,y])=>{phosphor(ctx,x,y,8+Math.sin(time*1.7)*1.1,'#f2ca6b',.32);disk(ctx,x,y,4.3,'#ffe398');});
  if(!narrow){const x=right+22,y=top+28;
    label(ctx,t('资源上限','Resource limits'),x,y-21,'#a9c7d5',13);
    [`b+p ≤ ${state.cap}`,'2b+p ≤ 14','b+2p ≤ 18'].forEach((s,i)=>{stroke(ctx,[[x,y+i*34],[x+12,y+i*34]],colors[i],3);label(ctx,s,x+19,y+i*34,'#e2ecf2',13);});
    label(ctx,t('最优分配  (b, p)','Optimal allocation  (b, p)'),x,y+138,'#adc4cf',11);
    solution.optima.forEach(([b,p],i)=>label(ctx,`(${number(b)}, ${number(p)})`,x,y+164+i*23,'#ffe398',18,'left',600));
  }else{
    [`b+p≤${state.cap}`,'2b+p≤14','b+2p≤18'].forEach((text,i)=>label(ctx,text,12+i*(w-18)/3,h-14,colors[i],12));
  }
}
function drawEvidence(ctx,w,h,state,t,time,rows,failed,hits) {
  atmosphere(ctx,w,h,'122,84,169');
  const compact=w<560,pad=compact?14:28,x0=compact?105:155,end=w-pad-32;
  const axis=v=>x0+(v+1.3)/3.3*(end-x0);
  label(ctx,t('配对丰度图谱','Paired abundance atlas'),pad,23,'#eedff9',compact?16:19,'left',640);
  label(ctx,t('log₂(候选 / 参照)', 'log₂(candidate / reference)'),end+20,compact?39:23,'#baa7ce',11,'right');
  const top=compact?82:67,rowStep=(h-top-46)/7;
  for(let i=-1;i<=2;i++){const x=axis(i);stroke(ctx,[[x,top-9],[x,top+rowStep*5.75]],i===0?'#9e93ae':'#534959',i===0?1.5:1,[i===0?1:3,4]);label(ctx,i>0?`+${i}`:i,x,top-17,'#c1aacb',11,'center');}
  if(!rows){label(ctx,failed?t('数据未载入','Data unavailable'):t('载入数据…','Loading data…'),w/2,h/2,'#b9adbf',15,'center');return;}
  rows.forEach((row,i)=>{
    const yy=top+(i+.4)*rowStep, active=row.layer===state.layer,color=layerColors[row.layer];
    const dot=axis(Math.log2(row.ratio));
    if(active){rounded(ctx,pad-4,yy-rowStep*.42,w-2*pad+8,rowStep*.82,5,'#c9a6ff11');}
    label(ctx,row.name,pad,yy,active?'#f2eafa':'#a0a4b2',compact?11:13,'left',active?680:460);
    stroke(ctx,[[axis(0),yy],[dot,yy]],active?color:'#686479',active?4:2);
    disk(ctx,dot,yy,active?5:3.5,color);
    if(active){ctx.save();ctx.globalAlpha=.38;ctx.lineWidth=1;ctx.strokeStyle=color;ctx.beginPath();ctx.arc(dot,yy,7+(time*.9%1)*3,0,Math.PI*2);ctx.stroke();ctx.restore();}
    label(ctx,`${number(row.ratio)}×`,w-pad,yy,active?color:'#9692a2',compact?11:12,'right');
    hits.push({x:pad-5,y:yy-rowStep*.42,w:w-2*pad+10,h:rowStep*.84,patch:{layer:row.layer}});
  });
  const y=top+rowStep*6.65,flux=state.layer==='flux';
  rounded(ctx,pad-4,y-17,w-2*pad+8,34,6,flux?'#5b422858':'#20202e',flux?'#bc945a':'#47404e');
  label(ctx,t('净通量','Net flux'),pad+4,y,flux?'#ffdda7':'#b3aaba',12);
  label(ctx,t('数据表无此测量','Not measured in this dataset'),w-pad-5,y,flux?'#ffdda7':'#b3aaba',compact?11:12,'right');
  hits.push({x:pad-4,y:y-17,w:w-2*pad+8,h:34,patch:{layer:'flux'}});
}
function vessel(ctx,x,y,s,idx,volume,active,time) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  const metal=ctx.createLinearGradient(-32,0,32,0);
  metal.addColorStop(0,'#243643');metal.addColorStop(.22,'#718691');metal.addColorStop(.48,'#364b5e');metal.addColorStop(.79,'#91a19e');metal.addColorStop(1,'#31414d');
  const accent=active?'#ffd398':'#aaf0d7',body=active?'#584835':'#243b46';
  if(idx===0){
    rounded(ctx,-29,-28,58,71,13,metal,'#8b9b9e');rounded(ctx,-21,-18,42,47,5,'#15262f','#96a4a8');
    const fill=volume/40*37;rounded(ctx,-18,25-fill,36,fill,4,'#68a28b');
    stroke(ctx,[[0,-47],[0,11]],'#ccd5d4',3);stroke(ctx,[[-13,11],[13,11]],'#c7dace',3);
    rounded(ctx,-11,-47,22,11,3,'#475e67','#9ca7a8');
    for(let i=0;i<8;i++)disk(ctx,-12+(i%4)*8,22-(i*7+time*8)%31,1.5,'#b0ebd18a');
  }else if(idx===1){
    rounded(ctx,-26,-34,52,12,4,metal,'#8999a0');
    ctx.beginPath();ctx.moveTo(-24,-22);ctx.lineTo(24,-22);ctx.lineTo(11,23);ctx.lineTo(-9,23);ctx.closePath();ctx.fillStyle=metal;ctx.fill();ctx.strokeStyle='#829ca4';ctx.stroke();
    for(let k=0;k<4;k++)stroke(ctx,[[-17+k*2,-12+k*7],[16-k*2,-12+k*7]],'#d0cfbb',2);
    rounded(ctx,-9,23,19,15,3,body,'#85959b');
  }else if(idx===2){
    rounded(ctx,-20,-38,40,77,8,metal,'#8c9b9e');rounded(ctx,-13,-30,26,60,4,'#243944','#a3aaa1');
    for(let j=0;j<7;j++) { const fill=j<Math.round(volume/40*7)?'#d5a76c':'#435462';rounded(ctx,-10,23-j*7.5,20,4.7,1,fill);}
    stroke(ctx,[[-24,-30],[24,-30]],'#aab0a4',3);stroke(ctx,[[-24,32],[24,32]],'#aab0a4',3);
  }else{
    rounded(ctx,-22,-33,44,69,11,'#233d46','#a2ada8'); const fill=volume/40*49;
    rounded(ctx,-17,29-fill,34,fill,5,active?'#dab16d':'#79bba6');rounded(ctx,-13,-41,26,11,3,metal,'#aab4b3');
    stroke(ctx,[[-13,-20],[-13,18]],'#e9e9d94f',3);
  }
  stroke(ctx,[[-22,46],[22,46]],'#7b8a8f',2);if(active){stroke(ctx,[[-27,49],[27,49]],accent,2);}
  ctx.restore();
}
const recoveryIds=['harvest','first','second','finish'];
function drawRecovery(ctx,w,h,state,t,time,hits) {
  atmosphere(ctx,w,h,'151,106,54');
  const chain=recoveryChain(.4,[.95,state.retention/100,.92],100),compact=w<560;
  const names=[t('发酵收获','Harvest'),t('第一段','Stage 1'),t('第二段','Stage 2'),t('最终产品','Final product')];
  const scale=compact?.76:Math.min(1.15,w/730);
  const positions=compact?[[w*.26,h*.30],[w*.72,h*.30],[w*.26,h*.72],[w*.72,h*.72]]:recoveryIds.map((_,i)=>[(i+.5)*w/4,h*.47]);
  const pipeAt=([x,y])=>[x,y+5];
  for(let i=1;i<4;i++){
    let line;const [ax,ay]=pipeAt(positions[i-1]),[bx,by]=pipeAt(positions[i]);
    if(compact&&i===2){line=[[ax+18,ay],[w-12,ay],[w-12,(ay+by)/2+8],[12,(ay+by)/2+8],[12,by],[bx-19,by]];}
    else line=[[ax+20*scale,ay],[bx-20*scale,by]];
    stroke(ctx,line,'#304956',5);ctx.save();ctx.lineDashOffset=-time*16;stroke(ctx,line,'#a4d5c0',2,[4,7]);ctx.restore();
    const arrowTip=compact&&i===2?[w*.52,(ay+by)/2+8]:[(ax+bx)/2+4,by];
    const dir=compact&&i===2?-1:1;
    stroke(ctx,[[arrowTip[0]-5*dir,arrowTip[1]-4],arrowTip,[arrowTip[0]-5*dir,arrowTip[1]+4]],'#addac6',1.8);
  }
  positions.forEach(([x,y],i)=>{
    const active=state.focus===recoveryIds[i];const factor=i===2?state.retention:[null,95,null,92][i];
    label(ctx,names[i],x,y-59*scale,active?'#ffe0a7':'#e0e5e1',compact?12:14,'center',650);
    vessel(ctx,x,y,scale,i,chain.stages[i],active,time);
    label(ctx,`${number(chain.stages[i])} kg`,x,y+67*scale,active?'#ffcf88':'#c3ead9',compact?14:18,'center',650);
    label(ctx,i===0?t('初始产品','Starting mass'):`${factor}% · −${number(chain.stages[i-1]-chain.stages[i])} kg`,x,y+88*scale,'#b3b4a8',compact?10:12,'center');
    hits.push({x:x-45*scale,y:y-55*scale,w:90*scale,h:142*scale,patch:{focus:recoveryIds[i]}});
  });
}
function visualCaption(week,t){
  return {
    5:t('英文 Ch9 案例 4、Ch10 案例 1。颗粒和裂解液为示意绘图。', 'English Ch9 Case 4 and Ch10 Case 1. Granules and lysate are schematic.'),
    6:t('英文 Ch12 图 12.1–12.2。坐标为缩放的模型通量，金色标出最优解。', 'English Ch12 Figs 12.1–12.2. Axes use scaled model fluxes. Gold marks the optimum.'),
    7:t('W7 配套 R 模拟数据。横轴为候选 / 参照的 log₂ 倍数，点击轨道检查证据。', 'W7 simulated R dataset. The horizontal axis shows log₂(candidate/reference). Select a track to inspect its evidence.'),
    8:t('英文 Ch16 图 16.3。实际装置在此以示意图表示。点击工段可查看产品质量。', 'English Ch16 Fig. 16.3. Equipment icons are schematic. Select a stage to inspect its product mass.')
  }[week];
}
function supplementalLink(week,t){
  if(week===6)return `<a href="./materials/a4-model/model.json" download>${t('下载 A4 模型边界','Download A4 model bounds')}</a>`;
  if(week===7)return `<a href="./materials/w7-evidence/data.csv" download>${t('下载图中数据 · CSV','Download plotted data · CSV')}</a>`;
  return '';
}
function describe(week,state,t,rows){
  if(week===6)return t(`当前约束 b+p≤${state.cap}，2b+p≤14，b+2p≤18，且 b,p≥0。`, `Bounds: b+p≤${state.cap}, 2b+p≤14, b+2p≤18, and b,p≥0.`);
  if(week===7&&rows)return rows.map(row=>`${row.name} ${number(row.ratio)}×`).join(', ')+t('，通量未测。', ', flux unmeasured.');
  if(week===8){const chain=recoveryChain(.4,[.95,state.retention/100,.92],100);const i=recoveryIds.indexOf(state.focus);return t('产品质量依次为 ','Product masses in order: ')+chain.stages.map(n=>number(n)+' kg').join(' → ')+ t('。已选工段质量 ','; selected stage mass ')+number(chain.stages[i])+' kg';}
  return t('案例图与实验条件对照','Case illustration and experimental comparison');
}
export function mountLateStage(host,{week,lang='zh',onChange=()=>{},initial={}}={}) {
  week=Number(week);if(!frames[week])throw Error('Unsupported chapter stage: '+week);
  const t=tFor(lang),motionPref=matchMedia('(prefers-reduced-motion: reduce)');
  let state=normalize(week,initial||{}), moving=typeof initial?.motion==='boolean'?initial.motion:!motionPref.matches;
  let evidence=null, loadFailed=false, alive=true, visible=true, animation=0, last=0, time=0;
  const abort=new AbortController();
  host.innerHTML=`<div class="late-stage late-w${week}" style="--late-accent:${pigment[week]}">
    <div class="late-toolbar">${controls(week,t)}</div>
    <figure class="late-figure"><canvas class="late-surface" role="img"${[7,8].includes(week)?' tabindex="0"':''}></canvas>
    <button class="late-motion" type="button" data-late-motion></button>
    <figcaption>${clean(visualCaption(week,t))} ${supplementalLink(week,t)}</figcaption></figure>
    <div class="late-result" aria-live="polite" aria-atomic="true"><div><span data-late-label></span><strong data-late-number></strong></div><p data-late-detail></p></div>
  </div>`;
  const root=host.firstElementChild,canvas=root.querySelector('canvas'),ctx=canvas.getContext('2d');
  const action=root.querySelector('[data-late-motion]');
  if(!ctx)throw Error('Unable to open the chapter drawing surface');
  let hits=[],w=0,h=0,ratio=1;
  function draw(){
    if(!alive||w===0||h===0)return;
    ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);hits=[];
    if(week===5)drawHost(ctx,w,h,state,t,time);
    if(week===6)drawModel(ctx,w,h,state,t,time);
    if(week===7)drawEvidence(ctx,w,h,state,t,time,evidence,loadFailed,hits);
    if(week===8)drawRecovery(ctx,w,h,state,t,time,hits);
  }
  function resize(){
    const rect=canvas.getBoundingClientRect();w=rect.width;h=rect.height;ratio=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.max(1,Math.round(w*ratio));canvas.height=Math.max(1,Math.round(h*ratio));draw();
  }
  function refresh(){
    const [name,value,detail]=facts(week,state,t,evidence,loadFailed);
    root.querySelector('[data-late-label]').textContent=name;root.querySelector('[data-late-number]').textContent=value;root.querySelector('[data-late-detail]').textContent=detail;
    canvas.setAttribute('aria-label',describe(week,state,t,evidence)+([7,8].includes(week)?t(' 方向键切换图层或工段。',' Use the arrow keys to change layer or stage.'):''));
    root.querySelectorAll('button[data-late-key]').forEach(button=>button.setAttribute('aria-pressed',String(state[button.dataset.lateKey]===button.dataset.lateValue)));
    root.querySelectorAll('input[data-late-key]').forEach(field=>{const key=field.dataset.lateKey;field.value=String(state[key]);root.querySelector(`[data-late-readout="${key}"]`).textContent=String(state[key])+(key==='retention'?'%':'');});
    action.setAttribute('aria-pressed',String(moving));action.textContent=moving?t('暂停动效','Pause motion'):t('开启动效','Play motion');
    draw();
  }
  const getState=()=>({...state,motion:moving});
  function update(patch,announce){
    state=normalize(week,{...state,...patch});if(typeof patch.motion==='boolean')moving=patch.motion;
    refresh();schedule();if(announce)onChange(getState());
  }
  function schedule(){
    cancelAnimationFrame(animation);animation=0;last=0;
    if(alive&&visible&&moving&&!document.hidden)animation=requestAnimationFrame(tick);
  }
  function tick(now){
    if(!alive||!visible||!moving||document.hidden)return;
    if(!last||now-last>=1000/24){time+=last?Math.min((now-last)/1000,.15):0;last=now;draw();}
    animation=requestAnimationFrame(tick);
  }
  root.querySelectorAll('button[data-late-key]').forEach(button=>button.addEventListener('click',()=>update({[button.dataset.lateKey]:button.dataset.lateValue},true)));
  root.querySelectorAll('input[data-late-key]').forEach(field=>field.addEventListener('input',()=>update({[field.dataset.lateKey]:Number(field.value)},true)));
  action.onclick=()=>update({motion:!moving},true);
  canvas.addEventListener('click',event=>{const rect=canvas.getBoundingClientRect(),x=event.clientX-rect.left,y=event.clientY-rect.top;const hit=hits.find(hit=>x>=hit.x&&x<=hit.x+hit.w&&y>=hit.y&&y<=hit.y+hit.h);if(hit)update(hit.patch,true);});
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key)||![7,8].includes(week))return;
    event.preventDefault();const keys=week===7?['RNA','protein','metabolite','flux']:recoveryIds;
    const field=week===7?'layer':'focus',step=['ArrowLeft','ArrowUp'].includes(event.key)?-1:1;
    update({[field]:keys[(keys.indexOf(state[field])+step+keys.length)%keys.length]},true);
  });
  const ro=new ResizeObserver(resize);ro.observe(canvas);
  const intersection=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;schedule();});intersection.observe(root);
  const onMotion=pref=>update({motion:!pref.matches},false);
  motionPref.addEventListener('change',onMotion);document.addEventListener('visibilitychange',schedule);
  if(week===7)readEvidence(abort.signal).then(rows=>{if(alive){evidence=rows;refresh();}}).catch(()=>{if(alive){loadFailed=true;refresh();}});
  resize();refresh();schedule();
  return {
    getState,
    getFrames: () => structuredClone(frames[week]),
    getObservation() {
      if (week===7 && !evidence) return null;
      const observation = language => {
        const words = tFor(language);
        const [title, value] = facts(week, state, words, evidence, loadFailed);
        if (week === 5) return state.specimen === 'lysate'
          ? words('无细胞苹果酸案例在 8 h 的终点报告 64 µM。', 'The cell-free malate case reports 64 µM at 8 h.')
          : `${state.specimen === 'flask' ? words('摇瓶', 'Shake flask') : words('7 L 补料批', '7 L fed-batch')} · ${title} ${value}`;
        if (week === 6) {
          const sol = optimizeFba(state.cap, objectives[state.objective]);
          const target = {product:'p', growth:'b', sum:'b+p'}[state.objective];
          const optima = sol.optima.map(([b,p]) => `(${number(b)},${number(p)})`).join(' – ');
          return words(`预算 U=${state.cap} 时，最大化 ${target} 的最优值为 ${value}，最优顶点 (b,p) 为 ${optima}。`, `At U=${state.cap}, maximizing ${target} yields ${value} at optimal vertices (b,p) ${optima}.`);
        }
        if (week === 7) {
          if (state.layer === 'flux') return words('W7 教学丰度表没有通量观测，不能据此给出通量倍数。', 'The W7 teaching abundance table contains no flux measurements from which to estimate a flux ratio.');
          return evidence.filter(row => row.layer === state.layer).map(row => `${row.name} ${row.reference} → ${row.candidate} (${number(row.ratio)}×)`).join(' · ');
        }
        const mass = recoveryChain(.4,[.95,state.retention/100,.92],100).product;
        return words(`在 40 kg 起始产品、分段回收率 95%、${state.retention}% 和 92% 下，末端产品为 ${number(mass)} kg。`, `Starting from 40 kg of product, recoveries of 95%, ${state.retention}% and 92% retain ${number(mass)} kg.`);
      };
      return { zh: observation('zh'), en: observation('en') };
    },
    setState: patch => update(patch || {}, false),
    dispose(){alive=false;abort.abort();cancelAnimationFrame(animation);ro.disconnect();intersection.disconnect();motionPref.removeEventListener('change',onMotion);document.removeEventListener('visibilitychange',schedule);root.remove();}
  };
}
