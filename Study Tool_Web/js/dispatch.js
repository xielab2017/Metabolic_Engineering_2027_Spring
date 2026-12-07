import {mountShiftReplay} from './shift-replay.js';
import {batches} from './batch-reference.js';
export {batches} from './batch-reference.js';
export const orders = [
  {title:['交货窗口提前','The deadline moves up'], brief:['只有 48 小时罐时。怎样交足第一张订单？','You have 48 reactor hours. Schedule enough product for the first shipment.'], product:36,hours:48,sugar:72,volume:2},
  {title:['回收线只接收一升','One litre downstream'], brief:['回收线今天只接收一升发酵液。重新安排一个批次。','Downstream can accept just one litre today. Reconsider which batch to run.'],product:24,hours:48,sugar:60,volume:1},
  {title:['合并两张交货单','Two orders, one shipment'], brief:['客户合并了订单。要在同一张排班表上满足全部约束。','Two orders now share a shipment. Meet all four conditions on one schedule.'],product:42,hours:72,sugar:96,volume:2},
  {title:['独立交班','Independent shift'],brief:['交货量变了。独立排班并核对资源，交班单会保留每次提交时的读数。','Demand has changed. Work out a schedule independently. Each submitted run goes into your shift log.'],product:60,hours:96,sugar:132,volume:3}
];
const keys=['product','hours','sugar','volume'];
export function evaluateDispatch(queue,order){
  const total={product:0,hours:0,sugar:0,volume:0};
  for(const item of queue){if(!Object.hasOwn(batches,item))throw new Error('Invalid batch');for(const k of keys)total[k]+=batches[item][k];}
  const violations=keys.filter(k=>k==='product'?total[k]<order[k]:total[k]>order[k]);
  return {total,violations,fulfilled:violations.length===0};
}
const validQueue=q=>Array.isArray(q)&&q.length<=8&&q.every(k=>k==='A'||k==='B');
function clean(input={}){
  return {round:Number.isInteger(input?.round)&&orders[input.round]?input.round:0,
    queue:validQueue(input?.queue)?input.queue:[], attempts:(Array.isArray(input?.attempts)?input.attempts:[]).filter(x=>Number.isInteger(x?.round)&&orders[x.round]&&validQueue(x.queue)&&x.queue.length).slice(-100)};
}
export function openDispatch({lang,read,write,download}){
  const en=lang==='en',l=(zh,eng)=>en?eng:zh,loc=pair=>pair[en?1:0];
  const labels=[l('产品交货','Product due'),l('占用罐时','Reactor time'),l('消耗葡萄糖','Glucose used'),l('送回收体积','Broth to recovery')],units=['g','h','g','L'];
  const state=clean(read()),dialog=document.createElement('dialog');
  dialog.className='dispatch-dialog';dialog.setAttribute('aria-labelledby','dispatch-title');
  const priorFocus=document.activeElement;
  dialog.innerHTML='<div class="dispatch-body"></div>';document.body.append(dialog);
  const save=()=>write(structuredClone(state));
  let showReceipt=false,coachOpen=false,disposeReplay;
  function coachingQuestion(total,order,violations) {
    if(violations.includes('volume'))return l('回收线还能接几升？在固定体积里，应比较每升的产品量，还是每小时的产品量？','How many litres can recovery accept? At fixed volume, should you compare grams per litre or grams per hour?');
    if(violations.includes('hours') || (total.hours===order.hours && total.product<order.product))return l('罐时已经用尽。把每批的产品克数除以占用小时，哪种安排值得再试？','The reactor is out of time. Divide grams of product by hours occupied for each batch. Which schedule is worth testing?');
    if(violations.includes('sugar'))return l('找出糖耗的差额，再比较两个批次每克糖可交付多少克产品。改哪一批会改变这个差额？','Find the glucose overrun, then compare grams delivered per gram consumed. Which substitution would change the gap?');
    return l('把缺少的产品量与剩余罐时、糖和回收体积并排看。下一批会先用完哪种资源？','Compare the product shortfall with the remaining time, glucose and recovery capacity. Which constraint will bind next?');
  }
  function draw(focus){
    disposeReplay?.();
    const order=orders[state.round],{total,violations,fulfilled}=evaluateDispatch(state.queue,order);
    const last=state.attempts.at(-1),submitted=showReceipt&&last?.round===state.round;
    const solved=state.attempts.some(x=>x.round===state.round&&evaluateDispatch(x.queue,order).fulfilled);
    const body=dialog.firstElementChild;
    body.innerHTML=`<div class="dispatch-top"><span>FluxLab <i>/</i> ${l('排产挑战','Batch dispatch')}</span><button type="button" data-close>${l('关闭','Close')} ×</button></div>
    <div class="dispatch-heading"><small>${l('交货单','Dispatch order')} ${String(state.round+1).padStart(2,'0')} / 04</small>
    <h2 id="dispatch-title">${loc(order.title)}</h2><p>${loc(order.brief)}</p></div>
    <div class="dispatch-grid"><div class="dispatch-plan"><h3>${l('安排下一批','Schedule the next batch')}</h3>
    <div class="batch-pair">${Object.entries(batches).map(([key,x])=>`<button type="button" data-add="${key}" ${state.queue.length>=8?'disabled':''}><span>${l('批次','Batch')} <b>${key}</b></span><strong>${x.product} g/L</strong><small>${x.hours} h · ${l('耗糖','glucose')} ${x.sugar} g/L</small><i>＋ ${l('加入排班','Schedule')}</i></button>`).join('')}</div>
    <h3>${l('反应器排班','Reactor schedule')}</h3><div class="dispatch-track" aria-live="polite">${state.queue.length?state.queue.map((k,i)=>`<span class="slot-${k}">${k} <small>${batches[k].hours} h</small><button type="button" data-remove="${i}" aria-label="${l('撤回批次','Remove batch')} ${i+1} ${k}">×</button></span>`).join(''):`<em>${l('选择上方批次，安排第一段罐时。','Select a batch above to fill the first shift.')}</em>`}</div>
    <div data-replay-host></div><p class="dispatch-assumption">${l('每批工作体积 1 L，单罐串行；假设无换批时间、无回收损耗。批次读数取自英文第 1 章 Worked Example 1，订单限额为教学设定。','Each serial batch uses 1 L. Turnaround time and recovery loss are assumed zero. Batch data come from Ch 1, Worked Example 1. Order limits are teaching assumptions.')}</p></div>
    <aside class="dispatch-ledger"><h3>${l('交货账本','Delivery ledger')}</h3>${keys.map((k,i)=>`<div class="ledger-line ${k!=='product'&&total[k]>order[k]?'over':''}"><label>${labels[i]}</label><strong>${total[k]} <small>/ ${order[k]} ${units[i]} ${k==='product'?l('最低','min'):l('上限','max')}</small></strong><div><i style="width:${Math.min(100,100*total[k]/order[k])}%"></i></div></div>`).join('')}
    <button class="dispatch-submit" type="button" data-ship ${!state.queue.length||submitted?'disabled':''}>${l('提交这张排班表','Submit schedule')} →</button></aside></div>
    <div class="dispatch-feedback" role="status">${submitted?(fulfilled?l('交货成立。四项读数均满足订单，已记入交班单。','Shipment accepted. All four limits are met and the run has been logged.'):l('交货暂缓。','Shipment on hold. ')+violations.map(k=>{const i=keys.indexOf(k),delta=Math.abs(total[k]-order[k]);return labels[i]+(k==='product'?l('还差 ',' short by '):l('超出 ',' over by '))+delta+' '+units[i];}).join(' · ')+(state.round<3?l('。撤回一个批次，观察哪个资源先恢复。','. Remove a batch and watch which resource recovers first.'):'') ):''}</div>
    ${submitted&&!fulfilled&&state.round<3?`<section class="dispatch-coach"><button type="button" data-coach aria-expanded="${coachOpen}">${l('听值班长追问','Ask the shift lead')}</button>${coachOpen?`<p data-coach-text>${coachingQuestion(total,order,violations)}</p>`:''}</section>`:''}
    <div class="dispatch-bottom"><button type="button" data-log ${!state.attempts.length?'disabled':''}>${l('下载交班记录','Download shift log')} · CSV</button><div>${state.round>0?`<button type="button" data-round-back>${l('上一张订单','Previous order')}</button>`:''} <button type="button" data-retry ${!state.queue.length?'disabled':''}>${l('重新排班','Clear schedule')}</button> ${solved&&state.round<3?`<button type="button" data-next>${l('接下一张订单','Take next order')} →</button>`:''}${state.round===3&&solved?`<a class="button" href="week1.html#chapter-instrument">${l('回教材解释 TRY','Explain TRY at the bench')} →</a>`:''}</div></div>`;
    disposeReplay=mountShiftReplay(body.querySelector('[data-replay-host]'),{lang,queue:state.queue,batches,order});
    if(focus)body.querySelector(focus)?.focus({preventScroll:true});
  }
  function exportLog(){
    const rows=['order,attempt,batches,product_g,min_product_g,reactor_h,max_reactor_h,glucose_g,max_glucose_g,broth_L,max_broth_L,fulfilled'];
    state.attempts.forEach((a,i)=>{const order=orders[a.round],result=evaluateDispatch(a.queue,order);rows.push([a.round+1,i+1,a.queue.join('+'),...keys.flatMap(k=>[result.total[k],order[k]]),result.fulfilled].join(','));});
    download('FluxLab-W1-shift-log.csv',rows.join('\r\n')+'\r\n','text/csv;charset=utf-8');
  }
  dialog.onclick=e=>{
    const el=e.target.closest('button');if(!el||el.closest('[data-replay-host]'))return;
    if(el.hasAttribute('data-close'))return dialog.close();
    if(el.hasAttribute('data-log'))return exportLog();
    if(el.hasAttribute('data-coach')){coachOpen=!coachOpen;draw('[data-coach]');return;}
    showReceipt=false;coachOpen=false;
    let focus;
    if(el.dataset.add&&state.queue.length<8){state.queue.push(el.dataset.add);focus='[data-add="'+el.dataset.add+'"]';}
    else if(el.hasAttribute('data-remove')){state.queue.splice(Number(el.dataset.remove),1);focus='[data-add="A"]';}
    else if(el.hasAttribute('data-ship')&&state.queue.length){state.attempts.push({round:state.round,queue:[...state.queue]});state.attempts=state.attempts.slice(-100);showReceipt=true;focus='[data-next], [data-retry]';}
    else if(el.hasAttribute('data-retry')){state.queue=[];focus='[data-add="A"]';}
    else if(el.hasAttribute('data-round-back')&&state.round>0){state.round--;state.queue=[];focus='[data-add="A"]';}
    else if(el.hasAttribute('data-next')&&state.round<3){state.round++;state.queue=[];focus='[data-add="A"]';}
    else return;
    save();draw(focus);
  };
  dialog.addEventListener('close',()=>{disposeReplay?.();dialog.remove();if(priorFocus?.isConnected)priorFocus.focus({preventScroll:true});},{once:true});
  dialog.refreshDispatch=()=>{
    const updated=clean(read());
    if(JSON.stringify(state)===JSON.stringify(updated))return;
    Object.assign(state,updated);showReceipt=false;coachOpen=false;draw();
  };
  draw();dialog.showModal();dialog.querySelector('[data-add="A"]').focus({preventScroll:true});
  return dialog;
}
