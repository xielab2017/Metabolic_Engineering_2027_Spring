import {esc,copy,pad} from './learning-cards.js';

// The station glyphs distinguish assays, process instruments, model outputs and
// records. Their geometry is schematic; all displayed readings come from the lesson.
const outline = d => `<path d="${d}"/>`;
const signal = d => `<path class="sketch-signal" d="${d}"/>`;
const ring = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
const box = (x,y,w,h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2"/>`;
const monitor = box(16,9,62,35)+outline('M46 44v6m-12 0h25');
const vessel = outline('M27 12q0-5 14-5h8q14 0 14 5v25q0 8-12 8H39q-12 0-12-8ZM33 45v5m24-5v5M27 17h36');
const beaker = outline('M28 9h37l-4 5v27q0 5-6 5H35q-5 0-5-5V14ZM54 19h6m-6 6h6m-6 6h6');
const sample = outline('M13 16h11m-9 1v20q3 4 7 0V17m-7 5h7');
const record = box(24,8,46,41)+box(38,5,18,6)+outline('M32 17h31m-31 7h31m-31 7h17m-17 7h14');
const vesselFeed = outline('M8 10h13v10h6m36 13h13v10h11');
const check = signal('m51 36 4 4 10-11');
const node = (x,y) => ring(x,y,5);
const flowMeter = outline('M8 30h17m29 0h33m-64-5v10m35-10v10')+ring(40,30,12)+signal('M34 34l4-4 6-7')+outline('M40 18V8h23');
const signalPlot = outline('M23 14v22h46');
const sketch={
  assay: sample+box(30,11,49,33)+outline('M36 36h35')+signal('m36 34 7-1 3-9 4 10 6-2 5-16 4 16h6'),
  clock: record+ring(66,35,12)+signal('M66 27v8l6 3'),
  stock: vessel+outline('M45 7v22m-10 3 10-4 10 4')+signal('M29 24h31'),
  flow: flowMeter,
  product: sample+outline('M29 20h10v15h8')+box(46,12,35,28)+signal('M51 33h5l4-15 5 15h9'),
  mixedFeed: outline('M14 12h23v16l-8 6h-7l-8-6Zm42 0h23v16l-8 6h-7l-8-6ZM25 34v7h43v-7m-21 7v6')+signal('M18 21h15m27-2h15'),
  allocationA: monitor+signalPlot+signal('m26 32 8-8 9-5 8 0 10 4 6 6')+ring(38,21,3),
  allocationB: monitor+signalPlot+signal('m26 32 8-8 9-5 8 0 10 4 6 6')+ring(65,28,3),
  fluxA: monitor+node(27,26)+node(47,26)+node(66,26)+signal('M32 26h10m-3-3 3 3-3 3')+outline('M52 26h9'),
  fluxB: monitor+node(27,26)+node(47,26)+node(66,26)+signal('M32 23h10m-3-3 3 3-3 3m-7 4h10')+outline('M52 26h9'),
  replenish: beaker+outline('M36 35h16')+signal('m11 16 9 9h22m-5-5 5 5-5 5'),
  consume: beaker+outline('M36 35h16')+signal('M45 27h23l12-10m-6-1 7 0-1 7'),
  reactorLog: vessel+vesselFeed+signal('M29 27h32')+outline('M70 9h12v12H70m2-8h7m-7 4h5'),
  level: vessel+outline('M63 21h10v16H63m9-12h5m-5 5h5m-5 5h5')+signal('M29 30h32m-29 1v4'),
  decayFast: monitor+signalPlot+signal('M25 16q6 17 17 17t25 0')+outline('M23 25h45'),
  decaySlow: monitor+signalPlot+signal('M25 16q20 8 42 14')+outline('M23 25h45'),
  oxygenTransfer: vessel+outline('M9 46h30v-6h15M63 19h14v-6')+signal('M34 37v-1m7 0v-2m7 0v-2m6 5v-2m-14-7v-2m9 2v-2'),
  oxygenDemand: vessel+outline('M53 4v24l-3 4m3-28h22v8')+ring(77,16,6)+signal('m74 19 4-5M32 31l6 4 5-3'),
  twoPhase: beaker+signal('M31 23h28m-28 10h28')+ring(40,28,2)+ring(46,36,2)+ring(50,38,1),
  uniform: beaker+signal('M31 23h28')+ring(39,28,1.5)+ring(47,33,1.5)+ring(38,38,1.5)+ring(52,37,1.5),
  networkIn: monitor+node(27,27)+node(47,27)+node(66,19)+node(66,35)+signal('M32 27h10m-3-3 3 3-3 3')+outline('M52 25l9-5m-9 9 9 5'),
  networkOut: monitor+node(27,27)+node(47,27)+node(66,19)+node(66,35)+outline('M32 27h10')+signal('m52 25 9-5m-9 9 9 5'),
  feasible: monitor+signalPlot+signal('m26 33 4-15 18 0 17 13-1 2Z')+ring(47,18,2),
  target: record+signal('M49 38h17m-10-4v8m6-8v8'),
  fluxTrace: sample+box(29,10,49,33)+signal('M34 34h5v-9h4v5h6V18h4v15h5v-6h4v6h8'),
  protein: sample+box(29,10,49,33)+outline('M36 34h34')+signal('M39 33V20m5 13v-5m5 5V16m4 17v-9m5 9V21m5 12v-3'),
  forecast: monitor+signalPlot+signal('m26 31 9-4 8 2 8-6 13-4')+ring(64,19,3),
  uncertainty: monitor+outline('M29 15v22m-5-22h10m-10 22h10m19-16v12m-5-12h10m-10 12h10m13-19v28m-5-28h10m-10 28h10')+signal('M25 25h8m15 1h8m8-1h8'),
  plate: box(14,12,64,32)+[24,34,44,54,64].map(x=>[21,29,36].map(y=>ring(x,y,2)).join('')).join('')+signal('M19 16h17'),
  qc: record+check,
  lot: outline('M20 12q11-6 22 0v25q-11 6-22 0Zm0 0q11 5 22 0m-20 8h18m-18 8h18M47 36h28v5H47Zm4 6v3m20-3v3')+signal('M25 39h15v-2h6m-1-20h20l-3 10H48Z'),
  recovery: outline('M10 13h29v7l-11 10v8H20v-8L10 20Zm14 25v6h29V32m-6-15h20v13l-5 4h-9l-6-4Z')+signal('m14 17 19 0m-17 4h15m19 2h14m7-3h9m-4-4 4 4-4 4')
};

// The entries name a source instrument or a record type, not an experimental protocol.
const stations=[
  ['assay','clock'], ['stock','flow'], ['product','mixedFeed'], ['allocationA','allocationB'],
  ['fluxA','fluxB'], ['replenish','consume'], ['reactorLog','level'], ['decayFast','decaySlow'],
  ['oxygenTransfer','oxygenDemand'], ['twoPhase','uniform'], ['networkIn','networkOut'], ['feasible','target'],
  ['fluxTrace','protein'], ['forecast','uncertainty'], ['plate','qc'], ['lot','recovery']
];

function stationDrawing(id){
  return `<svg class="instrument-sketch" viewBox="0 0 94 56" aria-hidden="true" focusable="false"><g>${sketch[id]}</g></svg>`;
}

// Mark the two instrument readings in the typeset substitution. Numbers in
// chemical subscripts on the left of the equality are part of the symbol.
function formulaMarkup(row){
  const math=row.notation[row.math.calculationLatex];
  const equal='<mo>=</mo>',start=math.indexOf(equal)+equal.length;
  const order=row.chapter===5?['b','a','a']:[4,8].includes(row.chapter)?['b','a']:['a','b'];
  let i=0;
  return math.slice(0,start)+math.slice(start).replace(/<mn>([0-9.]+)<\/mn>/g,(node,value)=>{
    const channel=order[i++];
    return channel?`<mn class="formula-operand" data-operand="${channel}">${value}</mn>`:node;
  });
}

export function industrialDiagram(row,lang){
  const application=row.application;
  const l=(zh,en)=>copy(lang,zh,en);
  const meterId='process-meter-'+row.chapter;
  const readings=application.readings.map((reading,index)=>{
    const channel=index===0?'a':'b',label=channel.toUpperCase();
    return `<button type="button" class="process-instrument" data-reading="${channel}" aria-pressed="${index===0}" aria-controls="${meterId}">
      <span aria-hidden="true" class="instrument-letter">${label}</span>${stationDrawing(stations[row.chapter-1][index])}
      <span class="instrument-record"><span>${esc(reading.station[lang])}</span><strong>${esc(reading.value[lang])}</strong></span>
    </button>`;
  }).join('');
  return `<figure class="industrial-diagram" data-signal="a" aria-labelledby="process-title-${row.chapter}">
    <div class="process-scene"><img src="./assets/atlas/w${pad(row.week)}.webp" alt="">
      <div><span>${l('工业现场 · 教学示意','Industrial setting · teaching illustration')}</span><h2 id="process-title-${row.chapter}">${esc(application.site[lang])}</h2></div>
    </div>
    <p class="signal-instruction">${l('点选 A 或 B，沿信号线查看它在公式中的位置。','Select A or B to trace the reading into the calculation.')}</p>
    <div class="process-flow"><div class="process-inputs">${readings}</div>
      <svg class="instrument-wiring" aria-hidden="true" focusable="false"><path data-wire="a"/><path data-wire="b"/></svg>
      <div class="process-meter" id="${meterId}"><span>${l('用现场读数计算','Calculate from the readings')}</span><p aria-label="${esc(application.formula[lang])}">${formulaMarkup(row)}</p><output>${esc(application.result[lang])}</output></div></div>
    <figcaption><b>${l('据此判断','Decision')}</b><span>${esc(application.decision[lang])}</span></figcaption>
    </figure>`;
}

function layWires(flow,buttons,meter){
  const outer=flow.getBoundingClientRect(),endpoint=meter.getBoundingClientRect();
  if(!outer.width||!outer.height)return;
  const target={left:endpoint.left-outer.left,top:endpoint.top-outer.top};
  const inputs=buttons.map(button=>button.getBoundingClientRect());
  const stacked=endpoint.top>=inputs[1].bottom;
  const wires=flow.querySelectorAll('[data-wire]');
  inputs.forEach((r,i)=>{
    const startX=r.right-outer.left,startY=r.top-outer.top+r.height/2;
    if(stacked){
      const rail=startX+8+i*8,endX=startX-14-i*12;
      const bendY=target.top-15+i*7;
      wires[i].setAttribute('d',`M${startX} ${startY} H${rail} V${bendY} H${endX} V${target.top}`);
    }else{
      const rail=startX+(target.left-startX)*(i?0.72:0.36);
      const endY=target.top+endpoint.height*(i?0.67:0.32);
      wires[i].setAttribute('d',`M${startX} ${startY} H${rail} V${endY} H${target.left}`);
    }
  });
}

export function mountIndustrialDiagram(host){
  const figure=host?.matches?.('.industrial-diagram')?host:host?.querySelector('.industrial-diagram');
  if(!figure)return ()=>{};
  const flow=figure.querySelector('.process-flow'),meter=flow.querySelector('.process-meter');
  const buttons=[...flow.querySelectorAll('[data-reading]')];
  const controller=new AbortController();
  buttons.forEach(button=>button.addEventListener('click',()=>{
    figure.dataset.signal=button.dataset.reading;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
  },{signal:controller.signal}));
  const draw=()=>layWires(flow,buttons,meter);
  draw();
  const observer=new ResizeObserver(draw);
  [flow,meter,...buttons].forEach(el=>observer.observe(el));
  return ()=>{controller.abort();observer.disconnect();};
}
