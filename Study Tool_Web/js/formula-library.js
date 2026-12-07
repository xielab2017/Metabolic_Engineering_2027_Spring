import {copy, esc} from './learning-cards.js';
import {mathText,industrialNotes} from './formula-notes.js';
import {batches} from './batch-reference.js';

export function initialFormulaView(data, url) {
  const wanted = new URL(url).searchParams.get('topic');
  const group = data.groups.find(g => g.id === wanted) || data.groups[0];
  return {topic:group.id, openEntries:new Set(), sourceOpen:false, display:0, cases:{try:0, stocks:0, oxygen:0, recovery:4}};
}

// Only these static templates generate markup. Numbers and display text are escaped.
const mathNumber = value => `<mn>${esc(value)}</mn>`;
const mathUnit = label => `<mtext>${esc(label)}</mtext>`;
const subscript = (letter, suffix) => `<msub><mi>${esc(letter)}</mi>${mathUnit(suffix)}</msub>`;
const fraction = (top,bottom) => `<mfrac><mrow>${top}</mrow><mrow>${bottom}</mrow></mfrac>`;
const quantity = (value,unit) => mathNumber(value)+'<mspace width="0.2em"/>'+unit;
const scenarioMath = body => `<math xmlns="http://www.w3.org/1998/Math/MathML"><mrow>${body}</mrow></math>`;
const unitGPerL = fraction(mathUnit('g'),mathUnit('L'));
const unitGPerLh = fraction(mathUnit('g'),mathUnit('L')+'<mo>·</mo>'+mathUnit('h'));
const unitGPerG = fraction(mathUnit('g'),mathUnit('g'));
const oxygenUnit = mathUnit('mmol')+'<mspace width="0.18em"/><msub><mtext>O</mtext><mn>2</mn></msub>';
const yieldSymbol = '<msub><mi>Y</mi><mrow><mi>P</mi><mo>/</mo><mi>S</mi></mrow></msub>';

function scenario(id, state, lang) {
  const l = (zh,en) => copy(lang,zh,en);
  const selected = state.cases[id];
  let name, source, choices, readings, result, interpretation, resultMarkup;
  let labelMarkup=[], valueMarkup=[];
  if (id === 'try') {
    name = l('两批发酵怎样排产？','Which batch should occupy the reactor?');
    source = l('教材算例 1 · 相同定容，两批的初始产品均为零','Worked Example 1 · equal fixed volumes and zero initial product');
    choices = [l('批次 A','Batch A'),l('批次 B','Batch B')];
    const b = selected === 0 ? batches.A : batches.B;
    readings = [[l('收罐样品','Harvest assay'),b.product+' g/L'],[l('耗糖记录','Glucose consumed'),b.sugar+' g/L'],[l('占罐时间','Reactor time'),b.hours+' h']];
    const productivity=(b.product/b.hours).toFixed(2), yieldOnGlucose=(b.product/b.sugar).toFixed(2);
    result = `T = ${b.product} g/L · qᵥ = ${productivity} g/(L·h) · Yₚ/ₛ = ${yieldOnGlucose} g/g`;
    resultMarkup = [
      '<mi>T</mi><mo>=</mo>'+quantity(b.product,unitGPerL),
      subscript('q','V')+'<mo>=</mo>'+quantity(productivity,unitGPerLh),
      yieldSymbol+'<mo>=</mo>'+quantity(yieldOnGlucose,unitGPerG)
    ].map(scenarioMath).join(' · <wbr>');
    valueMarkup=[quantity(b.product,unitGPerL),quantity(b.sugar,unitGPerL),quantity(b.hours,mathUnit('h'))];
    interpretation = l('A 的收罐滴度更高。按罐时或耗糖核算，B 的产出更高。','A reaches the higher titer. B delivers more product per reactor-hour and per gram of glucose consumed.');
  } else if (id === 'stocks') {
    name = l('补料后，这一罐实际用了多少糖？','How much glucose did this fed batch consume?');
    source = l('教材式 1.5 · 36 h 中试教学批次，初始产品为零，无取样或出料损失','Textbook Eq. 1.5 · 36 h teaching batch, zero starting product and no sampling or outlet loss');
    choices = [l('核对葡萄糖库存','Balance glucose inventory'),l('计算整批产率','Calculate batch yield')];
    const consumed = 20*100 + 600*50 - 2*150;
    const product = 64*150;
    readings = selected === 0
      ? [[l('罐内起始','Initial charge'),'20 g/L × 100 L'],[l('补料加入','Feed added'),'600 g/L × 50 L'],[l('收罐残糖','Residual sugar'),'2 g/L × 150 L']]
      : [[l('收获产品','Harvested product'),'64 g/L × 150 L'],[l('实际耗糖','Consumed glucose'),consumed.toLocaleString('en-US')+' g']];
    const yieldOnFeed=(product/consumed).toFixed(3);
    const grams=n=>n.toLocaleString('en-US');
    result = selected === 0 ? '2,000 + 30,000 − 300 = '+grams(consumed)+' g' : grams(product)+' ÷ '+grams(consumed)+' = '+yieldOnFeed+' g/g';
    resultMarkup = scenarioMath(selected===0
      ? mathNumber(grams(20*100))+'<mo>+</mo>'+mathNumber(grams(600*50))+'<mo>−</mo>'+mathNumber(grams(2*150))+'<mo>=</mo>'+quantity(grams(consumed),mathUnit('g'))
      : yieldSymbol+'<mo>=</mo>'+fraction(mathNumber(grams(product)),mathNumber(grams(consumed)))+'<mo>=</mo>'+quantity(yieldOnFeed,unitGPerG));
    const inventory=(c,v)=>quantity(c,unitGPerL)+'<mo>×</mo>'+quantity(v,mathUnit('L'));
    valueMarkup=selected===0?[inventory(20,100),inventory(600,50),inventory(2,150)]:[inventory(64,150),quantity(grams(consumed),mathUnit('g'))];
    interpretation = l('先把每股物流的浓度乘以各自体积，再对整批质量做加减。这样产品净生成量和耗糖量就对应同一批次。','Multiply each concentration by its own volume before adding or subtracting masses. Product formed and glucose consumed then refer to the same batch.');
  } else if (id === 'oxygen') {
    name = l('这台罐的供氧能支撑多少菌体？','How much biomass can this oxygen supply support?');
    source = l('教材第 3 节 · 100 m³ 反应器的教学工况，在临界溶氧处比较','Section 3 · teaching case for a 100 m³ reactor evaluated at critical dissolved oxygen');
    choices = [l('读供氧能力','Read transfer capacity'),l('换算菌体上限','Calculate the biomass ceiling')];
    const coefficient=220, saturation=.28, critical=.03, demand=1.25;
    const transfer=coefficient*(saturation-critical), ceiling=(transfer/demand).toFixed(1);
    const transferUnit=fraction(oxygenUnit,mathUnit('L')+'<mo>·</mo>'+mathUnit('h'));
    const dissolvedUnit=fraction(oxygenUnit,mathUnit('L'));
    readings = selected === 0
      ? [['kLa','220 h⁻¹'],['C*','0.28 mmol O₂/L'],['Ccrit','0.03 mmol O₂/L']]
      : [[l('供氧上限','Transfer ceiling'),transfer.toFixed(1)+' mmol O₂/(L·h)'],[l('单位菌体耗氧','Specific oxygen uptake'),demand+' mmol O₂/(g DCW·h)']];
    result = selected === 0 ? `OTR = ${coefficient} × (${saturation} − ${critical}) = ${transfer.toFixed(1)} mmol O₂/(L·h)`
      : `Xmax = ${transfer.toFixed(1)} ÷ ${demand} = ${ceiling} g DCW/L`;
    if(selected===0) {
      labelMarkup=[subscript('k','L')+'<mi>a</mi>','<msup><mi>C</mi><mo>∗</mo></msup>',subscript('C','crit')];
      valueMarkup=[quantity(coefficient,'<msup><mtext>h</mtext><mrow><mo>−</mo><mn>1</mn></mrow></msup>'),quantity(saturation,dissolvedUnit),quantity(critical,dissolvedUnit)];
      resultMarkup=scenarioMath(mathUnit('OTR')+'<mo>=</mo>'+mathNumber(coefficient)+'<mo>×</mo><mo>(</mo>'+mathNumber(saturation)+'<mo>−</mo>'+mathNumber(critical)+'<mo>)</mo><mo>=</mo>'+quantity(transfer.toFixed(1),transferUnit));
    } else {
      valueMarkup=[quantity(transfer.toFixed(1),transferUnit),quantity(demand,fraction(oxygenUnit,mathUnit('g DCW')+'<mo>·</mo>'+mathUnit('h')))];
      resultMarkup=scenarioMath(subscript('X','max')+'<mo>=</mo>'+fraction(mathNumber(transfer.toFixed(1)),mathNumber(demand))+'<mo>=</mo>'+quantity(ceiling,fraction(mathUnit('g DCW'),mathUnit('L'))));
    }
    interpretation = l('达到这个条件上限时，供氧恰好匹配耗氧。改变传质能力、临界溶氧或单位菌体耗氧，须重新核算。','At this conditional ceiling, oxygen transfer just meets demand. Recalculate if transfer capacity, critical dissolved oxygen or specific uptake changes.');
  } else if (id === 'recovery') {
    name = l('发酵出罐后，还能交付多少产品？','How much product survives downstream recovery?');
    source = l('教材第 3 节 · 四步串联回收教学例，各步边界内目标物身份相同','Section 3 · illustrative four-step train with unchanged product identity');
    const rates = [.97,.96,.94,.92];
    choices = [l('收罐','Harvest'),...rates.map((_,i)=>l('第 '+(i+1)+' 步出口','After step '+(i+1)))];
    readings = rates.map((r,i)=>[l('回收 '+(i+1),'Step '+(i+1)),(r*100).toFixed(0)+'%',i<selected]);
    const recovery = rates.slice(0,selected).reduce((a,b)=>a*b,1);
    const percentage=(recovery*100).toFixed(2), output=(0.4*recovery).toFixed(3);
    const recoveryLabel=l('累计回收率 ','Cumulative recovery '), yieldLabel=l('按原料计的产出 ','Yield on feed ');
    result = recoveryLabel+percentage+'% · '+yieldLabel+output+' kg/kg';
    resultMarkup=esc(recoveryLabel)+scenarioMath(mathNumber(percentage)+'<mo>%</mo>')+' · <wbr>'+esc(yieldLabel)+scenarioMath(quantity(output,fraction(mathUnit('kg'),mathUnit('kg'))));
    valueMarkup=rates.map(rate=>mathNumber((rate*100).toFixed(0))+'<mo>%</mo>');
    interpretation = l('从 0.40 kg 产品/kg 原料出发，逐步乘以经过各步的回收率。每一步都以上一步收到的目标物为分母。','Start with 0.40 kg product/kg feed and multiply the recoveries of the steps passed. Each step uses its own incoming target mass as the denominator.');
  } else return '';
  return `<figure class="formula-scenario"><figcaption>${esc(name)}</figcaption><small>${esc(source)}</small>
    <label class="scenario-choice">${l('查看工况','Process view')} <select data-formula-case>${choices.map((name,i)=>`<option value="${i}" ${i===selected?'selected':''}>${esc(name)}</option>`).join('')}</select></label>
    <ol class="scenario-readings">${readings.map(([label,value,active],i)=>`<li${active===false?' class="future-stage"':''}><small>${labelMarkup[i]?scenarioMath(labelMarkup[i]):esc(label)}</small><b>${valueMarkup[i]?scenarioMath(valueMarkup[i]):esc(value)}</b></li>`).join('')}</ol>
    <output aria-live="polite" aria-label="${esc(result)}">${resultMarkup}</output><p>${esc(interpretation)}</p></figure>`;
}

export function formulaLibrary(data, displays, lang, state) {
  const l = (zh,en) => copy(lang,zh,en);
  const v = field => esc(field[lang]);
  const group = data.groups.find(g=>g.id===state.topic);
  const counts = level => data.groups.filter(g=>g.level===level).reduce((n,g)=>n+g.entries.length,0);
  const levels = [['core',l('课堂应用','Classroom applications')],['extension',l('拓展阅读','Further reading')]];
  const topicOptions = levels.map(([level,title])=>`<optgroup label="${title}">${data.groups.filter(g=>g.level===level).map(g=>`<option value="${esc(g.id)}" ${g===group?'selected':''}>${v(g.title)} (${g.entries.length})</option>`).join('')}</optgroup>`).join('');
  const cards = group.entries.map(entry=>{
    const formulas=[...(entry.refs||[]).map(n=>displays[n-1]),...(entry.inline||[]).map(n=>data.inline[n])];
    if(entry.latex)formulas.push({mathml:data.notation[entry.latex],ref:'',subsection:entry.section});
    const displayFormula=f=>`<span class="entry-original"><span>${f.mathml}</span></span>`;
    const [first,...rest]=formulas;
    const badge=first.ref?l('式 ','Eq. ')+first.ref:'';
    const more=rest.length?`<small>${l('另有 '+rest.length+' 条相关式',rest.length+' related '+(rest.length===1?'equation':'equations'))}</small>`:'';
    return `<details class="formula-entry" data-formula-entry="${esc(entry.id)}" ${state.openEntries.has(entry.id)?'open':''}>
      <summary><span class="entry-caption"><strong>${mathText(entry.label[lang],data.notation)}</strong><small>${esc(badge)}</small>${more}</span>${displayFormula(first)}</summary>
      ${rest.map(f=>`<div class="related-equation">${f.ref?`<small>${esc(l('式 ','Eq. ')+f.ref)}</small>`:''}${displayFormula(f)}</div>`).join('')}
      <dl>${[['use',l('用于什么判断','Decision')],['variables',l('读数、符号与单位','Readings, symbols and units')],['condition',l('成立条件','When it applies')]].map(([key,label])=>`<dt>${label}</dt><dd data-quantity="${key}">${mathText(entry[key][lang],data.notation)}</dd>`).join('')}</dl>
      ${industrialNotes(entry,lang,data.notation)}
      <p class="formula-source"><b>${l('英文教材小节','English reading section')}</b> <span lang="en">${esc(entry.section)}</span>
      ${(entry.refs||[]).filter(n=>displays[n-1].ref).map(n=>`<button type="button" data-original="${n-1}">${l('查看原式','Original equation')} ${esc(displays[n-1].ref)}</button>`).join('')}</p></details>`;
  }).join('');
  const original = displays[state.display];
  const guideGroup = data.groups.find(g=>g.entries.some(e=>[...(e.refs||[]),...(e.sourceExamples||[])].includes(state.display+1)));
  const guideEntry = guideGroup.entries.find(e=>[...(e.refs||[]),...(e.sourceExamples||[])].includes(state.display+1));
  const options = displays.map((d,i)=>`<option value="${i}" ${i===state.display?'selected':''}>${d.ref?esc(l('式 ','Eq. ')+d.ref):esc(l('未编号','Unnumbered')+' · '+d.subsection)} · ${i+1}/${displays.length}</option>`).join('');
  return `<section id="formula-library" class="formula-library" aria-labelledby="formula-heading"><header><small>${l('英文课程阅读 · 第 '+data.chapter+' 章','English course reading · Chapter '+data.chapter)}</small>
    <h2 id="formula-heading">${l('第 '+data.chapter+' 章公式与应用','Chapter '+data.chapter+' equations and applications')}</h2>
    <div class="catalog-inventory">${l('全章','Chapter total')} · ${counts('core')} ${l('条课堂应用','classroom applications')} · ${counts('extension')} ${l('条拓展关系','further relations')}</div>
    <p>${l('按现场问题选一组公式。展开可查读数、工业解读和使用规则。','Choose a process question. Expand an equation for its readings, industrial interpretation and rules for use.')}</p><a href="#worked-example">${l('查看本章工业图算例','Open this chapter’s process diagram')} ↓</a></header>
    <label class="formula-topic">${l('选择主题','Choose a topic')}<select data-formula-topic>${topicOptions}</select></label>
    <div class="formula-group"><div class="formula-group-title"><h3>${v(group.title)}</h3><small>${esc(levels.find(([level])=>level===group.level)[1])}</small></div>
      ${data.chapter===1?scenario(group.id,state,lang):''}<div class="formula-entries">${cards}</div></div>
    <details class="original-expressions" ${state.sourceOpen?'open':''}><summary>${l('对照 Word 原式排版','Compare the original typeset equations')} (${displays.length})</summary>
      <label>${l('选择原式','Select an original equation')}<select data-original-select>${options}</select></label>
      <p lang="en">${esc(original.subsection)}</p><div class="original-scroll" role="region" tabindex="0" aria-label="${l('原式，可水平滚动','Original equation, scroll horizontally')}"><div>${original.mathml}</div></div>
      <button type="button" class="original-guide" data-related-topic="${esc(guideGroup.id)}" data-related-entry="${esc(guideEntry.id)}">${l('查看工业解读与使用规则','Read the industrial interpretation and rules')} · ${mathText(guideEntry.label[lang],data.notation)}</button>
      <small>${(data.chapter===1?l('原书编号为 1.1–1.13、1.17–1.24。','The reading numbers equations 1.1–1.13 and 1.17–1.24.'):l('按本章 Word 中的出现顺序排列。','In the order the equations appear in this chapter.'))}</small></details>
    </section>`;
}

export function mountFormulaLibrary(main, data, displays, lang, state) {
  const root = () => main.querySelector('#formula-library');
  function refresh(focus, scroll=false) {
    root().outerHTML = formulaLibrary(data, displays, lang, state);
    bind();
    const control = root().querySelector(focus);
    control.focus({preventScroll:!scroll});
    if(scroll) control.scrollIntoView({block:'center'});
  }
  function bind() {
    const library = root();
    for(const details of library.querySelectorAll('[data-formula-entry]')){
      details.ontoggle = () => {
        if(!details.isConnected)return;
        if(details.open)state.openEntries.add(details.dataset.formulaEntry);
        else state.openEntries.delete(details.dataset.formulaEntry);
      };
    }
    const original = library.querySelector('.original-expressions');
    original.ontoggle = () => { if(original.isConnected) state.sourceOpen=original.open; };
    library.querySelector('[data-formula-topic]').onchange = event => {
      state.topic = event.target.value;
      const url = new URL(location.href);url.searchParams.set('topic',state.topic);
      history.replaceState(history.state,'',url);
      refresh('[data-formula-topic]');
    };
    const pickCase = library.querySelector('[data-formula-case]');
    if(pickCase)pickCase.onchange = event => {
      state.cases[state.topic] = Number(event.target.value);
      refresh('[data-formula-case]');
    };
    library.querySelector('[data-original-select]').onchange = event => {
      state.display=Number(event.target.value);
      state.sourceOpen=true;
      refresh('[data-original-select]');
    };
    library.onclick = event => {
      const guide=event.target.closest('[data-related-entry]');
      if(guide){
        state.topic=guide.dataset.relatedTopic;state.openEntries.add(guide.dataset.relatedEntry);
        const url=new URL(location.href);url.searchParams.set('topic',state.topic);history.replaceState(history.state,'',url);
        refresh('[data-formula-entry="'+CSS.escape(guide.dataset.relatedEntry)+'"] > summary',true);
        return;
      }
      const action=event.target.closest('[data-original]');
      if(!action)return;
      state.display=Number(action.dataset.original);state.sourceOpen=true;
      refresh('[data-original-select]',true);
    };
  }
  bind();
}
