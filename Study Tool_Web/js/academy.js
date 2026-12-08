import {chapterName,teachingOutline} from './chapter-guide.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const atlas=n=>'./assets/atlas/w'+String(n).padStart(2,'0')+'.webp';
const urlFor=(week,present=false)=>'week'+week+'.html'+(present?'?present=1#chapter-instrument':'');
const cues=[
  ['给出相同工作体积，先按滴度选批次，再分别按罐时和耗糖重排。','Hold working volume constant. Rank the batches by titer, then by reactor time and glucose use.'],
  ['让两组看同一份生产记录，一组只计葡萄糖，另一组把乙酸计入分母，再交换记录核算。','Give both teams one production record. Include glucose alone in one denominator and both feeds in the other, then swap ledgers.'],
  ['把初始库存与每分钟的收支分开。一组加库存，另一组改再生速率，比较何时耗尽。','Separate initial stock from the balance per minute. Change the stock in one run and regeneration in another, then compare depletion times.'],
  ['先预测切换时刻，再依次运行无延迟与有延迟两种控制，标出两条曲线开始分开的时刻。','Predict the switch. Compare immediate and delayed control and locate the first divergence between the curves.'],
  ['分别在同一尺度内比较 PHB 两次结果，再讨论跨体系比较还缺哪些边界条件。','Compare the PHB pairs within each scale. List the missing boundaries for a comparison across systems.'],
  ['在同一目标下缩小资源预算。再固定预算、改变目标，观察可行区和最优点各自怎样变化。','Reduce the resource budget at fixed objective. Then hold the budget constant and change the objective. Track the feasible region and optimum separately.'],
  ['从 RNA 切换到蛋白和代谢物，找一个层间不一致的信号，要求学生指出哪一步需要通量数据。','Move from RNA to protein and metabolite measurements. Find a disagreement and ask where a flux measurement would become necessary.'],
  ['锁定进入回收线的产品量，改变一次回收率。比较最终交付量，并为继续或停止提出测量依据。','Fix the product entering recovery and alter a single recovery fraction. Compare delivered mass and nominate a measurement for a stop decision.']
];
const rubric=[
  ['明确两种工况共有的边界，并写出改变了哪一项。','Identify the shared boundary and name the change between runs.'],
  ['用带单位的观测值或有出处的证据说明判断。','Support the decision with a measured quantity and unit, or a traceable piece of evidence.'],
  ['写出一项能推翻判断的观测及下一步检查。','Name a finding that could overturn the decision and a check to carry out next.']
];
export function academyHome({lang,chapters,readerRows,curriculum,last,missionCount,recordHTML}){
  const l=(zh,en)=>lang==='en'?en:zh,v=x=>esc(x[lang]);
  return `<div class="academy-home">
  <header class="academy-cover">
    <img class="academy-cover-art" src="${atlas(1)}" alt="" fetchpriority="high">
    <div class="academy-cover-copy"><p class="academy-credit">FluxLab V2.0.0 · Xie Lab <i>/</i> ${l('生物制造实验课','Biomanufacturing studio')}</p>
    <h1>${l('给细胞工厂<br><em>排一个班。</em>','Run a shift<br><em>at the cell factory.</em>')}</h1>
    <p class="academy-lead">${l('48 小时，72 克糖，36 克产品订单。两种批次可选，你会怎样安排这台反应器？','48 reactor hours. 72 grams of glucose. An order for 36 grams of product. How will you schedule two available batches?')}</p>
    <div class="academy-actions"><a class="academy-primary" href="account.html">${l('微信 / 学号登录 · 我的班级','WeChat / student sign-in')} ↗</a><button type="button" class="academy-primary" data-play-dispatch>${l('接第一张订单','Play the first order')} <span aria-hidden="true">↗</span></button><a href="week1.html?tour=outlet#factory-experience">${l('进入三维细胞','Explore the 3D cell')} ↗</a><a href="#faculty">${l('教师试讲','For instructors')} ↓</a></div></div>
    <div class="cover-folio"><span>${l('第一周 · 发酵批次排产','Week 01 · Batch scheduling')}</span><span>${l('教学场景插图','Teaching illustration')}</span></div></header>
  <div class="academy-strip"><span>${l('代谢工程实验课','Metabolic engineering lab')}</span><span>${l('八周 · 十六学时','8 weeks · 16 contact hours')}</span><a href="${urlFor(last)}">${l('继续学习','Resume learning')} W${last} →</a></div>
  <section id="route" class="atlas-index"><header class="academy-section-title"><div><p>Metabolic Engineering</p><h2>${l('八周实验现场','Eight lab investigations')}</h2></div><span>${l('从发酵批次到出厂交付','From a fermentation batch to a shipment')}</span></header>
  <div class="academy-grid">${chapters.map((c,i)=>`<article class="week-card academy-case"><a class="chapter-route-image" href="${urlFor(c.week)}" aria-label="${v(c.title)}"><img loading="lazy" src="${atlas(c.week)}" alt=""><span aria-hidden="true">↗</span></a><div class="case-heading"><small>W${String(c.week).padStart(2,'0')}</small><h3><a href="${urlFor(c.week)}">${v(c.title)}</a></h3></div><p>${v(c.question)}</p><nav class="reader-route" aria-label="${l('本周课程阅读','Weekly readings')}">${readerRows.filter(r=>r.week===c.week).map(r=>`<a href="${urlFor(c.week)}#reader-ch${String(r.chapter).padStart(2,'0')}" title="${esc(chapterName(r,lang))}">${l('第 '+r.chapter+' 章','Chapter '+r.chapter)}</a>`).join('')}</nav><time datetime="${esc(curriculum.weeks[i].date)}">${esc(curriculum.weeks[i].date)} · ${l('拟排','provisional')}</time></article>`).join('')}</div></section>
  <section class="faculty" id="faculty"><div class="faculty-title"><p>Xie Lab <i>/</i> ${l('授课准备','Teaching studio')}</p><h2>${l('带这一周进课堂','Teach this week')}</h2><label for="faculty-week">${l('选择实验课','Choose a lab')}</label><select id="faculty-week">${chapters.map(c=>`<option value="${c.week}">W${c.week} · ${v(c.title)}</option>`).join('')}</select></div><div id="faculty-plan"></div></section>
  <details class="academy-record"><summary>${l('我的学习记录与课程安排','My learning record and course schedule')} <span>${missionCount.mastered} / ${missionCount.total} ${l('个现场任务','field missions')}</span></summary>${recordHTML}</details>
  <details class="academy-factory" id="factory-tour"><summary>${l('走进三维工厂','Tour the 3D factory')} ↗</summary><div class="academy-view" id="home-factory-stage" aria-label="${l('可旋转的工厂教学模型','Orbitable teaching model of the plant')}"></div></details>
  </div>`;
}
export function mountFaculty({lang,chapters,readerRows,selected,onSelect}){
  const l=(zh,en)=>lang==='en'?en:zh,v=x=>esc(x[lang]),pos=lang==='en'?1:0;
  const select=document.querySelector('#faculty-week'),host=document.querySelector('#faculty-plan');
  function update(n){
    const c=chapters[n-1]||chapters[0];
    const plan=`<div class="faculty-sheet"><h3>W${c.week} · ${v(c.title)}</h3><dl><dt>${l('学习目标','Learning objective')}</dt><dd>${v(c.learningOutcome)}</dd><dt>${l('双章教学顺序','Chapter sequence')}</dt><dd><ol class="faculty-chapters">${readerRows.filter(r=>r.week===n).map(r=>`<li><a href="${urlFor(n)}#reader-ch${String(r.chapter).padStart(2,'0')}">${l('第 '+r.chapter+' 章','Chapter '+r.chapter)} · ${esc(chapterName(r,lang))}</a><small>${v(r.question)}</small>${teachingOutline(r,lang)}</li>`).join('')}</ol></dd><dt>${l('课堂对照','Classroom comparison')}</dt><dd>${esc(cues[c.week-1][pos])}</dd><dt>${l('收取的材料','Student deliverable')}</dt><dd>${v(c.artifact)}</dd></dl><details class="faculty-readings"><summary>${l('备课阅读与评阅要点','Reading and review criteria')}</summary><ul>${c.readings.map(r=>`<li><strong>${r.book==='zh'?l('中文教材','Chinese text'):l('英文材料','English reading')}</strong> · <a href="../${r.path.split('/').map(encodeURIComponent).join('/')}">${v(r.section)}</a><br>${v(r.cue)}</li>`).join('')}</ul><ol>${rubric.map(r=>`<li>${esc(r[pos])}</li>`).join('')}</ol></details></div>`;
    host.innerHTML=plan+`<div class="faculty-actions"><a class="faculty-project" href="${urlFor(c.week,true)}">${l('开始课堂投影','Launch classroom view')} ↗</a><button type="button" data-print-faculty>${l('打印本周授课单','Print lesson sheet')}</button></div>`;
    host.querySelector('[data-print-faculty]').onclick=()=>{
      const sheet=document.createElement('article');sheet.className='print-lesson';sheet.innerHTML=`<p>FluxLab · ${l('教师授课单','Instructor lesson sheet')}</p>`+plan;
      sheet.querySelectorAll('details').forEach(x=>x.open=true);document.body.append(sheet);
      window.addEventListener('afterprint',()=>sheet.remove(),{once:true});
      try{window.print();}finally{if(!window.matchMedia('print').matches)sheet.remove();}
    };
  }
  select.value=String(selected||2);update(Number(select.value));
  select.onchange=()=>{onSelect(Number(select.value));update(Number(select.value));};
}
export function mountProjection(lang){
  const en=lang==='en',button=document.querySelector('[data-projector]');
  if(!button)return;
  const apply=active=>{
    document.body.classList.toggle('in-projection',active);
    button.textContent=active?(en?'Exit classroom view':'退出课堂投影'):(en?'Classroom view':'课堂投影');
    button.setAttribute('aria-pressed',String(active));
  };
  const change=active=>{
    const u=new URL(location.href);
    if(active){u.searchParams.set('present','1');u.hash='chapter-instrument';}else u.searchParams.delete('present');
    history.replaceState(null,'',u);apply(active);
    document.getElementById('chapter-instrument')?.scrollIntoView({behavior:'instant'});
  };
  apply(new URLSearchParams(location.search).get('present')==='1');
  button.onclick=()=>change(!document.body.classList.contains('in-projection'));
  document.onkeydown=e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]')&&document.body.classList.contains('in-projection'))change(false);};
}
