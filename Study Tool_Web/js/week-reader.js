import {esc as escape,pad,activityNav,flipCard} from './learning-cards.js';
import {appliedMath,chapterName,coreReading,mountCoreReading} from './chapter-guide.js';
import {studyPath,mountStudyPaths} from './study-paths.js';
const chapterId=n=>'reader-ch'+pad(n);
const labCues = [
  ['按罐时重排批次，再检查每克糖的产量','Rank the batches by reactor time, then by yield on sugar'],
  ['将第二种进料计入分母，比较两次产率','Include the second feed in the denominator and compare yields'],
  ['改变再生速率，追踪辅因子库存','Change the regeneration rate and follow the cofactor pool'],
  ['比较即时与延迟响应的曲线','Compare immediate and delayed response curves'],
  ['在相同培养尺度内比较 PHB 数据','Compare PHB results at the same cultivation scale'],
  ['固定资源预算，再改变模型目标','Hold the resource budget fixed and change the objective'],
  ['切换测量层，检查证据是否一致','Switch measurement layers and check whether the evidence agrees'],
  ['沿回收链追踪同一批次的产品','Follow the product from one batch through recovery']
];
export function chapterFromHash(hash) {
  const matched=/^#(?:reader|figure|experiment|example|sources)-ch(\d{2})$/.exec(hash);
  return matched ? Number(matched[1]) : undefined;
}
export function chapterChoice(rows, stored, hash) {
  return rows.find(row=>row.chapter===chapterFromHash(hash))?.chapter ??
    rows.find(row=>row.chapter===stored)?.chapter ?? rows[0]?.chapter;
}

export function readerShell(rows,plan,plates,lang,saved,hash) {
  const l=(zh,en)=>lang==='en'?en:zh;
  const v=item=>escape(item[lang]);
  const chosen=chapterChoice(rows,saved.chapter,hash);
  const button=row=>{
    const active=row.chapter===chosen,id=chapterId(row.chapter);
    return `<button type="button" id="${id}" aria-controls="${id}-page" role="tab" aria-selected="${active}" tabindex="${active?0:-1}" data-reader-tab="${row.chapter}">
      <small>${l('第 '+row.chapter+' 章','Chapter '+pad(row.chapter))}</small><strong>${escape(chapterName(row,lang))}</strong><span aria-hidden="true">↘</span></button>`;
  };
  const panel=row=>{
    const id=chapterId(row.chapter),plate=plates.find(p=>p.chapter===row.chapter);
    const other=rows.find(r=>r!==row);
    const f=row.foundations;
    return `<article class="reader-page" id="${id}-page" role="tabpanel" aria-labelledby="${id}" tabindex="0" data-reader-page="${row.chapter}" ${row.chapter===chosen?'':'hidden'}>
      <header class="reader-lead"><small>${l('本章问题','Chapter question')}</small><h3>${v(row.question)}</h3>
        ${activityNav(row,lang)}</header>
      ${studyPath(row,plate,lang,saved)}
      ${coreReading(row,lang)}
      ${appliedMath(row,lang,true)}
      <div class="study-chapter-cards"><h4>${l('本章知识卡','Chapter concept cards')}</h4><div class="foundation-deck">${f.topics.map((card,i)=>flipCard(card,'chapter-'+row.chapter+'-'+i,lang)).join('')}</div></div>
      <details class="reader-further"><summary>${l('继续理解本章机制','Explore the underlying mechanisms')}</summary><dl>${row.concepts.map(c=>`<dt>${v(c.term)}</dt><dd>${v(c.body)}</dd>`).join('')}</dl></details>
      <div class="reader-cross"><div><h4>${l('两章怎样连起来','How the chapters connect')}</h4><p>${v(row.connection)}</p><button class="reader-text-button" type="button" data-reader-jump="${other.chapter}">${l('翻到第 '+other.chapter+' 章','Turn to chapter '+other.chapter)} →</button></div>
      </div>
      <a class="reader-lab" href="#chapter-instrument"><span>${l('进入本周实验台','At the weekly lab bench')}</span><strong>${escape(l(...labCues[plan.id-1]))}</strong><i aria-hidden="true">↗</i></a>
    </article>`;
  };
  return `<section class="week-reader" id="week-reader" aria-labelledby="reader-heading"><header class="reader-top"><div><p>${l('课程阅读','Course readings')} <i>/</i> W${pad(plan.id)}</p><h2 id="reader-heading">${l('本周两章','This week’s two chapters')}</h2></div><a href="#chapter-instrument">${l('去实验台','Go to lab')} ↓</a></header>
    <div class="reader-tabs" role="tablist" aria-labelledby="reader-heading">${rows.map(button).join('')}</div>${rows.map(panel).join('')}
    </section>`;
}
export function mountReader(host,{onSelect,onReveal,rows,lang}){
  mountStudyPaths(host);
  mountCoreReading(host,rows,lang);
  const tabs=[...host.querySelectorAll('[data-reader-tab]')];
  const pages=[...host.querySelectorAll('[data-reader-page]')];
  function select(chapter,{focus=false,updateHash=false}={}) {
    const selected=tabs.find(tab=>Number(tab.dataset.readerTab)===chapter);
    if(!selected)return;
    for(const tab of tabs) {
      const active=tab===selected;
      tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1;
    }
    for(const page of pages)page.hidden=Number(page.dataset.readerPage)!==chapter;
    if(focus)selected.focus();
    if(updateHash)history.replaceState(history.state,'','#'+selected.id);
  }
  host.addEventListener('click',event=>{
    const action=event.target.closest('[data-reader-tab],[data-reader-jump]');
    if(!action)return;
    const chapter=Number(action.dataset.readerTab||action.dataset.readerJump);
    select(chapter,{focus:true,updateHash:true});onSelect(chapter);
  });
  host.querySelector('[role=tablist]').addEventListener('keydown',event=>{
    const i=tabs.indexOf(event.target);
    if(i<0)return;
    const dest={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
    if(dest===undefined)return;
    event.preventDefault();tabs[dest].click();
  });
  for(const item of host.querySelectorAll('[data-reader-check]')){
    let open=item.open;
    item.addEventListener('toggle',()=>{
      if(open!==item.open){open=item.open;onReveal(Number(item.dataset.readerCheck),open);}
    });
  }
  return {select,apply(saved){
    select(saved.chapter??Number(tabs[0].dataset.readerTab));
    for(const item of host.querySelectorAll('[data-reader-check]'))item.open=Boolean(saved.revealed?.[item.dataset.readerCheck]);
  }};
}
