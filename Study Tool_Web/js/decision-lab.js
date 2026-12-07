// Evidence comes from the active chapter stage. The notebook never recomputes its readouts.
const bi = (zh, en) => ({zh, en});

const briefs = [
  {
    role: bi('生产计划', 'Production planning'),
    title: bi('下一班排哪一批？', 'Which batch gets the next shift?'),
    task: bi('两批发酵争用同一台罐。分别查看终点滴度和单位罐时产出，为排产会写下选择。', 'Two batches compete for one vessel. Inspect endpoint titer and output per vessel-hour, then brief the scheduling team.'),
    limit: bi('沿用教材的等工作体积。清洗周转时间与下游成本尚未给出。', 'Use the equal working volumes in the reading. Turnaround time and downstream costs are unknown.'),
    prompt: bi('哪项产能约束左右了你的排班？引用一条带单位的记录。', 'Which capacity constraint determines your schedule? Cite one recorded value with units.'),
    counter: bi('哪项周转或回收信息会改变排班？', 'Which turnaround or recovery observation would change the schedule?'),
    options: [bi('为批次 A 排班','Schedule batch A'), bi('为批次 B 排班','Schedule batch B'), bi('补齐现场数据再排班','Request plant data first')]
  }, {
    role: bi('工艺核算', 'Process accounting'),
    title: bi('这项产率可以签发吗？', 'Can this yield be signed off?'),
    task: bi('高丝氨酸批记录同时列有葡萄糖与乙酸。用两种计量口径复核同一批次，决定对外如何报告产率。', 'The homoserine batch record lists glucose and acetate. Reconcile two accounting bases for the same batch and decide which claim to issue.'),
    limit: bi('比较数值前注明分母与单位。蛋白分配图属于另一教学模型。', 'Identify each denominator and unit. The protein allocation figure is a separate teaching model.'),
    prompt: bi('准备签发哪一种口径？写下分子、分母及适用范围。', 'Which basis would you sign off? Specify numerator, denominator and scope.'),
    counter: bi('哪项缺失的碳流会影响账目闭合？', 'Which missing carbon flow would affect balance closure?'),
    options: [bi('报告双原料质量产率','Issue a two-feed mass yield'), bi('报告碳摩尔转化比例','Issue a carbon-mole ratio'), bi('退回补充物料衡算','Request a fuller material balance')]
  }, {
    role: bi('故障诊断', 'Process diagnostics'),
    title: bi('是储量太小，还是补给跟不上？', 'Reserve shortage or a rate deficit?'),
    task: bi('辅因子池在观察窗内接近耗尽。对照基线与一项变化，向值班同事说明下一步应查哪一个量。', 'A cofactor pool approaches depletion inside the observation window. Compare a baseline and a change, then identify what the next shift should measure.'),
    limit: bi('在相同采样时刻比较池大小。检验再生假说需要速率或时间序列。', 'Compare pool sizes at a shared sampling time. Testing a regeneration hypothesis needs rate or time-course evidence.'),
    prompt: bi('两条记录更支持哪项判断？写明比较时刻和读数。', 'Which explanation do the readings support? Give the comparison time and readings.'),
    counter: bi('什么样的斜率或起始值会使你改变判断？', 'Which slope or starting value would change your interpretation?'),
    options: [bi('先核对初始池量','Check starting reserve'), bi('先核对净再生速率','Check net regeneration'), bi('追加时间序列','Request a time course')]
  }, {
    role: bi('控制评审', 'Control review'),
    title: bi('切换指令何时真正生效？', 'When does the switch take effect?'),
    task: bi('在同一 48 h 批周期内检查指令和实际切换时刻。比较两个场景，再决定是否保留当前控制假设。', 'Inspect command and effective switching times within the same 48 h batch. Compare two scenarios before deciding which control assumption to retain.'),
    limit: bi('固定体积的两阶段算例只给出教学轨迹。每次最好只改一个时间参数。', 'The fixed-volume, two-stage example gives modeled trajectories. Vary one timing parameter at a time.'),
    prompt: bi('指令时刻、响应延迟与终点产品怎样影响你的选择？', 'How do command time, lag and endpoint product affect your choice?'),
    counter: bi('哪一条实测时间曲线足以推翻模型判断？', 'Which measured trajectory could overturn this modeled judgment?'),
    options: [bi('沿用即时切换假设','Retain immediate switching'), bi('纳入响应延迟','Account for response lag'), bi('先核验实际切换时刻','Verify effective switching first')]
  }, {
    role: bi('路线评审', 'Platform review'),
    title: bi('哪个案例能支持立项？', 'Which case supports a project decision?'),
    task: bi('把两条路线的记录带到立项会。圈定每条证据支持的产品、体系与对照，再签署下一步资源分配。', 'Bring two case records to project review. Identify each product, system and comparator before assigning the next round of resources.'),
    limit: bi('PHB 各组有独立对照。无细胞苹果酸以另一种产品和单位报告。', 'Each PHB study has its own control. The cell-free malate case reports a different product and unit.'),
    prompt: bi('给出主选方向，并指出同一案例内有哪条可用对照。', 'State a preferred direction and identify a within-case comparator that supports it.'),
    counter: bi('需要补齐哪种同产品、同边界的观察？', 'Which same-product, same-boundary comparison is still needed?'),
    options: [bi('推进 PHB 案例评估','Advance the PHB assessment'), bi('推进无细胞苹果酸评估','Advance the cell-free malate assessment'), bi('先建立可比边界','Establish comparable boundaries first')]
  }, {
    role: bi('模型审计', 'Model audit'),
    title: bi('预算收紧后，承诺还成立吗？', 'Does the commitment survive a tighter budget?'),
    task: bi('从可行域上取一组基线，再改变预算或目标。决定模型支持哪一项交付承诺。', 'Capture a feasible-region baseline, then change the budget or objective. Decide which delivery claim the model supports.'),
    limit: bi('保留目标、资源上限和最优坐标。目标函数不同，最优值的含义也不同。', 'Retain objective, resource bound and optimal coordinates. Changing the objective changes the meaning of the optimum.'),
    prompt: bi('在什么预算和目标下，你的结论成立？引用最优点或最优边。', 'Under which budget and objective does your conclusion hold? Cite an optimal point or edge.'),
    counter: bi('改变哪项约束或观测会推翻这个承诺？', 'Which changed bound or observation could invalidate the commitment?'),
    options: [bi('采用当前条件下的模型界限','Adopt the conditional model bound'), bi('保留多个同优分配','Retain alternative optimal allocations'), bi('先核验模型约束','Verify the bounds first')]
  }, {
    role: bi('证据审计', 'Evidence audit'),
    title: bi('这条 AI 通量结论能发表吗？', 'Is the AI flux claim ready to report?'),
    task: bi('候选主张以丰度变化推断净通量上升。检查两层证据，决定主张可以写到哪一步。', 'A candidate claim infers higher net flux from abundance changes. Inspect two evidence layers and decide how far the claim can go.'),
    limit: bi('教学表中只有丰度、没有通量观测与重复测量。倍数描述必须注明层级。', 'The teaching table contains abundances without flux measurements or replicates. Every reported ratio needs its evidence layer.'),
    prompt: bi('哪两层证据一致或相左？写下分子、层级和变化方向。', 'Which layers agree or diverge? Name the feature, layer and direction.'),
    counter: bi('什么独立证据能区分净通量变化和池量积累？', 'Which independent evidence could distinguish a flux change from pool accumulation?'),
    options: [bi('仅报告丰度观察','Report the abundance observations'), bi('保留为待检验假说','Retain a hypothesis for testing'), bi('退回通量主张','Return the flux claim for evidence')]
  }, {
    role: bi('交付评审', 'Delivery review'),
    title: bi('回收之后还能交付 30 kg 吗？', 'Does this batch meet the mass gate?'),
    task: bi('从 40 kg 起始产品出发，在两个第二段回收率下核算末端产品，对照教学设定的 30 kg 门槛。', 'Start with 40 kg of harvest product. Compare two stage-two recoveries against the illustrative 30 kg endpoint mass gate.'),
    limit: bi('质量门槛在这里指产品质量（kg）。产品纯度、可销售性与成本另需证据。', 'The gate concerns product mass in kilograms. Purity, saleability and cost require separate evidence.'),
    prompt: bi('哪个场景达到门槛？记录末端产品和距门槛的差额。', 'Which scenario meets the gate? Record its endpoint mass and margin to the gate.'),
    counter: bi('什么回收或纯度记录会阻止本批交付？', 'Which recovery or purity record could block delivery?'),
    options: [bi('达到 30 kg 质量门槛','Pass the product mass gate'), bi('退回重审回收损失','Review recovery losses'), bi('等待交付证据','Hold for delivery evidence')]
  }
];

const fieldsByWeek = [
  ['batch','metric'], ['boundary','allocation'], ['mode','minute'], ['hour','delay'],
  ['specimen'], ['cap','objective'], ['layer'], ['retention']
];
const labels = {
  batch:bi('发酵批次','Batch'), metric:bi('指标','Metric'), boundary:bi('核算口径','Basis'), allocation:bi('通路蛋白占比','Pathway protein'),
  mode:bi('池量情境','Pool scenario'), minute:bi('采样时刻','Sample time'), hour:bi('指令时刻','Command time'), delay:bi('响应延迟','Response lag'),
  specimen:bi('案例','Case'), cap:bi('底物预算 U','Substrate budget U'), objective:bi('目标','Objective'), layer:bi('证据层','Evidence layer'), retention:bi('第二段回收率','Stage 2 recovery')
};
const names = {
  titer:bi('终点滴度','Final titer'), rate:bi('平均体积生产强度','Volumetric productivity'), yield:bi('葡萄糖质量产率','Yield on glucose'),
  both:bi('双原料质量','Both feed masses'), glucose:bi('葡萄糖质量','Glucose mass'), carbon:bi('碳摩尔','Carbon moles'), burden:bi('蛋白资源分配','Protein allocation'),
  baseline:bi('基线','Baseline'), reserve:bi('增加初始储量','Extra reserve'), regen:bi('提高再生速率','Faster regeneration'),
  flask:bi('PHB · 摇瓶','PHB · shake flask'), pilot:bi('PHB · 7 L 补料批','PHB · 7 L fed-batch'), lysate:bi('苹果酸 · 无细胞','Malate · cell-free'),
  product:bi('最大化 p','Maximize p'), growth:bi('最大化 b','Maximize b'), sum:bi('最大化 b+p','Maximize b+p'),
  protein:bi('蛋白','Protein'), metabolite:bi('代谢物','Metabolites'), flux:bi('通量审计','Flux audit')
};
const units = {allocation:'%', minute:' min', hour:' h', delay:' h', retention:'%'};
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const locale = (value, lang) => value?.[lang] ?? '';
const entries = Object.entries;
const format = (key, value, lang) => value === undefined ? '—' : `${Object.hasOwn(names,value) ? locale(names[value],lang) : value}${units[key] ?? ''}`;

export function evidenceControls(week, controls = {}) {
  const keys = fieldsByWeek[week-1] ?? [];
  return Object.fromEntries(keys.filter(key => key !== 'allocation' || controls.boundary === 'burden')
    .filter(key => typeof controls[key] === 'string' || Number.isFinite(controls[key]))
    .map(key => [key, controls[key]]));
}

function snapshot(week, raw) {
  if (!raw || typeof raw.controls !== 'object' || !raw.controls || !raw.observation) return null;
  const controls = evidenceControls(week,raw.controls);
  const expected = fieldsByWeek[week-1].filter(key => key !== 'allocation' || controls.boundary === 'burden');
  if (Object.keys(controls).length !== expected.length || !['zh','en'].every(l => typeof raw.observation[l] === 'string' && raw.observation[l].trim())) return null;
  return {controls, observation:bi(raw.observation.zh, raw.observation.en)};
}
function differences(a,b) {
  return [...new Set([...Object.keys(a.controls), ...Object.keys(b.controls)])].filter(key => a.controls[key] !== b.controls[key]);
}
function normalize(week, raw) {
  const r = raw?.version === 1 ? raw : {};
  const A = snapshot(week,r.A), B = snapshot(week,r.B);
  return {version:1, A, B:A && B && !differences(A,B).length ? null : B,
    position:[0,1,2].includes(r.position) ? r.position : null,
    rationale:typeof r.rationale === 'string' ? r.rationale : '',
    counterevidence:typeof r.counterevidence === 'string' ? r.counterevidence : ''};
}
const ready = r => r.A && r.B && r.position !== null && r.rationale.trim() && r.counterevidence.trim();
function noteLine(current, lang) {
  return entries(current.controls).map(([key,value]) => `${locale(labels[key],lang)} · ${format(key,value,lang)}`).join(' / ');
}
function diffLines(record, lang) {
  return differences(record.A,record.B).map(key => `${locale(labels[key],lang)} · ${format(key, record.A.controls[key],lang)} → ${format(key,record.B.controls[key],lang)}`);
}
function boundaryNote(week, record) {
  if (!record.A || !record.B) return null;
  const from = record.A.controls, to = record.B.controls;
  if (week===1 && from.metric!==to.metric) return bi('指标已改变。比较各自的工程含义，保留原单位。','The metric changed. Interpret each result in its own engineering units.');
  if (week===2 && from.boundary!==to.boundary) return bi('核算口径已改变。分开说明原料质量、碳摩尔或归一化模型产出的含义。','Accounting bases differ. Distinguish feed mass, carbon moles and normalized model output.');
  if (week===3 && from.minute!==to.minute && from.mode!==to.mode) return bi('采样时刻与池量情境同时改变，单一作用尚不可分辨。','Sampling time and pool scenario both changed. An individual effect cannot be isolated.');
  if (week===4 && from.hour!==to.hour && from.delay!==to.delay) return bi('指令和延迟同时改变。要归因于延迟，请固定指令时刻再比较。','Command time and lag both changed. Hold command time fixed to isolate lag.');
  if (week===5 && [from.specimen,to.specimen].includes('lysate')) return bi('这两条记录属于不同产品。浓度与滴度不能直接排出路线优劣。','These records concern different products. Their concentration and titer do not rank the platforms.');
  if (week===5) return bi('两组 PHB 都有组内对照；培养条件同时改变，跨组差异不能单归因于规模。','Both PHB studies have internal controls. Cultivation conditions differ across studies, confounding the effect of scale.');
  if (week===6 && from.objective!==to.objective) return bi('目标函数已改变。比较坐标时请分别注明各自的优化目标。','The objective changed. Associate each set of coordinates with its own optimization target.');
  if (week===7) return bi('丰度倍数只对应各自观测层级，净通量仍需独立证据。','Abundance ratios belong to their measured layers. Net flux still requires independent evidence.');
  return null;
}

function retry(week, current) {
  const c=current.controls;
  return [
    bi('在现场切换批次，或把指标切换为单位罐时产出。','Change the batch or select volumetric productivity on the stage.'),
    c.boundary==='burden' ? bi('在现场移动通路蛋白占比，再采集一次。','Adjust the pathway protein fraction and capture again.') : bi('在现场切换原料分母，例如从葡萄糖切到双原料。','Change the accounting basis, for example from glucose to both feed masses.'),
    bi('在相同采样时刻，切换初始储量或再生情境。','Keep sampling time fixed and change the reserve or regeneration scenario.'),
    bi('保持指令时刻，在现场切换响应延迟。','Keep command time fixed and change the response lag.'),
    bi('选择另一份 PHB 记录或无细胞苹果酸案例。','Select a different PHB record or the cell-free malate case.'),
    bi('保持目标，在现场移动底物预算 U。','Keep the objective fixed and adjust substrate budget U.'),
    bi('在现场查看另一证据层，或打开通量审计。','Inspect a different evidence layer or open the flux audit.'),
    bi('在现场改变第二段回收率。查看不同回收段只会改变镜头。','Change stage-two recovery. Selecting other recovery stages only changes the view.')
  ][week-1];
}
function decisionFeedback(week, record) {
  if (!record.A || !record.B) return null;
  const a=record.A.controls,b=record.B.controls;
  if(week===1 && a.metric===b.metric) return bi('只比较了同一个指标。检查另一个指标是否给出相反排序。','Both records use one metric. Check whether another metric reverses the ranking.');
  if(week===2 && (a.boundary==='burden'||b.boundary==='burden')) return bi('已采集资源分配模型。签发产率前还需核对双原料原账。','The pair includes the allocation model. Check the two-feed ledger before issuing a yield.');
  if(week===3 && a.mode===b.mode) return bi('这一对可估计同一情境下的变化；区分两种机制还需另一条情境曲线。','This pair describes a change within one scenario. A second trajectory is needed to distinguish mechanisms.');
  if(week===4 && a.delay===b.delay) return bi('两条记录的延迟相同。可对照指令时刻的作用，再单独检验延迟。','Both records use the same lag. Interpret command timing here, then test lag separately.');
  if(week===6 && (a.objective==='sum'||b.objective==='sum')) return bi('总和目标可出现一整段同优分配。判断中请保留最优端点。','The sum objective can have an entire optimal edge. Retain its endpoints in your judgment.');
  if(week===7 && ![a.layer,b.layer].includes('flux')) return bi('已采集两个丰度层。现场的通量审计可核对数据表缺少哪项测量。','Two abundance layers are captured. Use the stage flux audit to check which measurement is missing.');
  if(week===8) return bi('以记录中的末端 kg 数分别减去 30 kg，注明余量或缺口，再判断是否放行。','Subtract 30 kg from each recorded endpoint and report the margin or shortfall before release.');
  return boundaryNote(week,record) ?? briefs[week-1].limit;
}

const reportStyle = `
:root{color-scheme:light}*{box-sizing:border-box}body{background:#e8e5db;color:#242720;margin:0;font:16px/1.65 system-ui,-apple-system,"PingFang SC",sans-serif}article{max-width:850px;margin:32px auto;padding:clamp(22px,6vw,70px);background:#fffdf6;border-top:8px solid #bb7427}header{border-bottom:2px solid #232920;padding-bottom:1.2em}.mast,.folio,dt,.tag{font:600 12px/1.5 ui-monospace,monospace;letter-spacing:.08em;color:#715837}.mast{display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap}h1{font:600 clamp(28px,5vw,48px)/1.2 Georgia,"Songti SC",serif;margin:.65em 0 .25em}h2{font:600 23px/1.35 Georgia,"Songti SC",serif;margin:1.35em 0 .55em}p,li,dd{overflow-wrap:anywhere}p{margin:.4em 0}.snap{border-top:1px solid #cfcabd;padding:.7em 0}.snap h3{font:600 14px/1.5 system-ui;margin:0}.snap small{color:#585a4d}.decision{border-left:4px solid #b9782f;padding-left:1em}.response{white-space:pre-wrap}ul{padding-left:1.3em}.folio{border-top:1px solid #b4b1a3;margin-top:3em;padding-top:1em}button{padding:.5em .85em;background:white;border:1px solid #81765e;border-radius:3px;color:#282b23;cursor:pointer}@page{size:auto;margin:17mm}@media print{body,article{background:white}article{margin:0;padding:0;max-width:none}button{display:none}.snap,.basis,li{break-inside:avoid}h2,h3{break-after:avoid}}
`;

export function decisionReport(week, lang, chapter, stored) {
  const record=normalize(week,stored), brief=briefs[week-1];
  if(!ready(record)) return '';
  const t=(zh,en)=>lang==='en'?en:zh, l=value=>escape(locale(value,lang)), W='W'+String(week).padStart(2,'0');
  const constraint=boundaryNote(week,record), set=chapter.readings ?? [];
  const artifact=locale(chapter.artifact,lang);
  return `<!doctype html>
<html lang="${lang==='en'?'en':'zh-CN'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"><title>${W} · ${l(brief.title)} | FluxLab</title><style>${reportStyle}</style></head><body><article>
<header><div class="mast"><strong>FluxLab / ${t('现场决策报告','Field decision report')}</strong><span>${W} · ${l(brief.role)}</span></div><h1>${l(brief.title)}</h1><p>${l(chapter.title)}</p></header>
<h2>${t('任务与边界','Brief and boundary')}</h2><p>${l(brief.task)}</p><p>${l(brief.limit)}</p>
<h2>${t('现场证据','Captured evidence')}</h2>${['A','B'].map(slot=>`<section class="snap"><h3>${t('记录','Record')} ${slot}</h3><small>${escape(noteLine(record[slot],lang))}</small><p>${l(record[slot].observation)}</p></section>`).join('')}
<h2>${t('A 与 B 改变了什么','What changed from A to B')}</h2><ul>${diffLines(record,lang).map(line=>`<li>${escape(line)}</li>`).join('')}</ul>${constraint?`<p>${l(constraint)}</p>`:''}
<h2>${t('我的决策','My decision')}</h2><div class="decision"><strong>${l(brief.options[record.position])}</strong><p class="response">${escape(record.rationale)}</p></div>
<h2>${t('会改变我判断的证据','Evidence that would change my decision')}</h2><p class="response">${escape(record.counterevidence)}</p>
<h2>${t('教材出处','Reading references')}</h2><ul>${set.map(r=>`<li><strong>${r.book==='en'?t('英文教材','English text'):t('中文教材','Chinese text')}</strong> · ${l(r.section)}</li>`).join('')}</ul>${artifact?`<p>${t('关联产物','Linked artifact')} · ${escape(artifact)}</p>`:''}
<footer class="folio">FluxLab Companion · ${t('教学模拟观测及学生判断','Teaching simulation records and learner judgment')} · ${t('可使用浏览器打印或另存为 PDF','Use your browser to print or save as PDF')}</footer></article></body></html>`;
}

export function mountDecisionLab(host, {week,lang,chapter,read,write,observe}) {
  const brief=briefs[week-1];
  const l=value=>escape(locale(value,lang)), t=(zh,en)=>lang==='en'?en:zh;
  const current=()=>normalize(week,read());
  let record=current();
  const ctrl=new AbortController();
  const W='W'+String(week).padStart(2,'0');
  host.innerHTML=`<section class="decision-note" data-decision-lab aria-labelledby="dn-heading">
    <div class="dn-mast"><span>FluxLab / ${t('现场决策簿','Field journal')}</span><span>${W} · ${l(brief.role)}</span></div>
    <div class="dn-brief"><h2 id="dn-heading">${l(brief.title)}</h2><p>${l(brief.task)}</p></div>
    <div class="dn-limit"><strong>${t('本次边界','Boundary')}</strong><span>${l(brief.limit)}</span></div>
    <div class="dn-bench"><div class="dn-evidence-head"><h3>${t('现场取证','Field observations')}</h3><a href="#chapter-instrument">${t('返回现场调参','Adjust on stage')} <span aria-hidden="true">↗</span></a></div>
    <div class="dn-slots">${['A','B'].map(slot=>`<section class="dn-slot" data-decision-slot="${slot}"><span class="dn-pin" aria-hidden="true">${slot}</span><div class="dn-reading"><h4>${t('记录 ','Record ')+slot}</h4><p data-slot-observation></p><small data-slot-controls></small></div><button type="button" data-capture-slot="${slot}"></button></section>`).join('')}</div>
    <div data-diff class="dn-diff" hidden></div><p data-decision-status class="dn-status" role="status" aria-live="polite"></p></div>
    <div class="dn-judgment"><fieldset class="dn-position" disabled><legend>${t('签署判断','Record your decision')}</legend><p data-decision-guide></p><div class="dn-choices">${brief.options.map((option,i)=>`<label><input type="radio" name="fluxlab-position-${week}" data-position value="${i}"><span>${l(option)}</span></label>`).join('')}</div></fieldset>
    <div class="dn-writing" hidden><label><strong>${t('决策依据','Supporting evidence')}</strong><span>${l(brief.prompt)}</span><textarea data-rationale rows="3"></textarea></label>
    <label><strong>${t('复议条件','Grounds to reconsider')}</strong><span>${l(brief.counter)}</span><textarea data-counterevidence rows="3"></textarea></label></div></div>
    <footer class="dn-footer"><span data-draft-state></span><button type="button" data-export-decision disabled>${t('导出现场报告','Export field report')} <span aria-hidden="true">↓</span></button></footer></section>`;
  const q=selector=>host.querySelector(selector);
  const note=q('.decision-note'), status=q('[data-decision-status]');
  function updateFooter() {
    const ok=Boolean(ready(record)), pair=record.A && record.B;
    q('[data-export-decision]').disabled=!ok;
    q('[data-draft-state]').textContent=ok ? t('记录齐备 · 可导出 HTML 并打印','Record complete · export and print offline') :
      pair ? t('选择判断，补齐依据与复议条件后即可导出。','Choose a position and complete both notes to export.') : t('采集两条不同的现场观察后可签署判断。','Capture two distinct observations to record a decision.');
  }
  function refresh() {
    for(const slot of ['A','B']) {
      const el=q(`[data-decision-slot="${slot}"]`), item=record[slot];
      el.dataset.filled=String(!!item);
      el.querySelector('[data-slot-observation]').textContent=item ? locale(item.observation,lang) : slot==='A' ? t('在现场选定基线，采集当前读数。','Set a baseline on the stage and capture its readout.') : t('改变一项工况，再采集对照读数。','Change one condition, then capture its readout.');
      el.querySelector('[data-slot-controls]').textContent=item ? noteLine(item,lang) : '';
      const btn=el.querySelector('button');
      btn.textContent=(item?t('重新采集 ','Recapture '):t('采集 ','Capture '))+slot;
    }
    const pair=record.A && record.B, diff=q('[data-diff]');
    diff.hidden=!pair;
    if(pair){
      const lines=diffLines(record,lang);
      diff.innerHTML=`<strong>${t('A → B 变化','A → B changes')}</strong><ul>${lines.map(s=>`<li>${escape(s)}</li>`).join('')}</ul>`;
      const caution=boundaryNote(week, record);
      if(caution)diff.insertAdjacentHTML('beforeend',`<p>${l(caution)}</p>`);
    }
    q('.dn-position').disabled=!pair;
    q('[data-decision-guide]').textContent=pair ? locale(decisionFeedback(week,record),lang) : t('等待两条独立记录。','Awaiting two distinct records.');
    for(const radio of host.querySelectorAll('[data-position]'))radio.checked=Number(radio.value)===record.position;
    q('.dn-writing').hidden=!pair;
    for(const key of ['rationale','counterevidence']){
      const area=q(`[data-${key}]`);
      if(area.value!==record[key])area.value=record[key];
    }
    updateFooter();
  }
  function save(patch) {
    record={...current(),...patch};
    write(record);
  }
  function capture(slot) {
    const item=snapshot(week,observe()), other=slot==='A'?'B':'A';
    if(!item){
      status.textContent=t('现场读数尚未就绪，请稍后重新采集。','The stage readout is not ready. Try capturing again shortly.');
      return;
    }
    record=current();
    if(record[other] && !differences(item,record[other]).length) {
      status.textContent=t('两次工况相同。','These conditions match. ')+locale(retry(week,item),lang);
      return;
    }
    const changed=!!record[slot] && differences(record[slot],item).length>0;
    save({[slot]:item,...(changed?{position:null}:{})});
    refresh();
    status.textContent=changed?t('已替换记录。重新签署判断即可导出，原有笔记已保留。','Record replaced. Review your notes and select your decision again before export.'):
      t('已采集记录 ','Captured record ')+slot+' · '+locale(brief.role,lang);
  }
  note.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    if(button.dataset.captureSlot){capture(button.dataset.captureSlot);return;}
    if(!button.hasAttribute('data-export-decision'))return;
    record=current();
    const report=decisionReport(week,lang,chapter,record);
    if(!report){refresh();return;}
    const url=URL.createObjectURL(new Blob([report],{type:'text/html;charset=utf-8'}));
    const link=document.createElement('a');
    link.download=`FluxLab-${W}-Field-Report-${lang}.html`;link.href=url;
    note.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1500);
  },{signal:ctrl.signal});
  note.addEventListener('change',event=>{
    if(!event.target.hasAttribute('data-position'))return;
    save({position:Number(event.target.value)});updateFooter();
  },{signal:ctrl.signal});
  note.addEventListener('input',event=>{
    for(const key of ['rationale','counterevidence']){
      if(!event.target.hasAttribute('data-'+key))continue;
      save({[key]:event.target.value});updateFooter();return;
    }
  },{signal:ctrl.signal});
  refresh();
  return {refresh(){record=current();refresh();}, dispose(){ctrl.abort();note.remove();}};
}
