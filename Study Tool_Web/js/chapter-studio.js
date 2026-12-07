import {mountDecisionLab} from './decision-lab.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[char]));
const bookLink = path => '../' + path.split('/').map(encodeURIComponent).join('/');
const assignment = ['A1', 'A2', 'A3', 'A3', 'A3', 'A4', 'A5', 'TEAM'];
const labActions = [
  ['对照 A、B 两批发酵', 'Compare batches A and B'],
  ['切换产率分母', 'Switch the yield denominator'],
  ['追踪辅因子收支', 'Trace the cofactor balance'],
  ['调整切换时刻', 'Adjust the switch time'],
  ['对照培养规模', 'Compare culture scales'],
  ['改变底物预算', 'Change the substrate budget'],
  ['检查三层读数', 'Inspect the three layers'],
  ['追踪每段回收', 'Trace the recovery steps']
];

export function chapterShell(chapter, plate, lang, weekPlan, readerMarkup = '') {
  const text = (zh,en) => lang === 'en' ? en : zh;
  const value = item => escape(item[lang]);
  const weekNumber = String(chapter.week).padStart(2,'0');
  const figureLabel = text('教材原图', 'Reading figure') + ' ' + escape(plate.figure);
  const sections = chapter.readings.map(item =>
    `<details class="studio-reading">
      <summary><span>${item.book === 'en' ? text('英','EN') : text('中','ZH')}</span>${value(item.section)}</summary>
      <p>${value(item.cue)}</p><a href="${escape(bookLink(item.path))}">${text('打开章节原件','Open chapter')} · DOCX ↗</a>
    </details>`).join('');
  return `<section class="chapter-studio" id="chapter-studio" data-chapter="${chapter.week}">
    <header class="studio-heading">
      <img class="chapter-cover" src="./assets/atlas/w${weekNumber}.webp" alt="" fetchpriority="high">
      <div class="studio-heading-copy">
        <div class="chapter-byline"><strong>${text('第 '+weekNumber+' 周','WEEK '+weekNumber)}</strong><span>${value(weekPlan.title)}</span></div>
        <h1>${value(chapter.title)}</h1><p>${value(chapter.question)}</p>
        <div class="chapter-entry"><a class="chapter-start" href="#focus-lesson" data-open-focus-lesson>${text('进入 40 分钟课堂','Start the 40-minute lesson')} ↓</a>
          <a class="chapter-read-start" href="#chapter-instrument">${text(...labActions[chapter.week-1])} <span aria-hidden="true">↓</span></a>
          <a class="chapter-read-start" href="#week-reader">${text('读第 '+(2*chapter.week-1)+'、'+(2*chapter.week)+' 章','Read chapters '+(2*chapter.week-1)+' &amp; '+(2*chapter.week))} ↓</a>
          <small><time datetime="${escape(weekPlan.date)}">${escape(weekPlan.date)}</time> · ${text('拟排','provisional')}</small></div>
      </div>
      <small class="chapter-image-credit">${text('AI 生成的教学场景图','AI-generated teaching illustration')}</small>
    </header>
    ${readerMarkup}
    <section class="chapter-instrument" id="chapter-instrument" tabindex="-1" aria-labelledby="instrument-label">
      <div class="chapter-player">
        <div class="playback-tools">
          <h2 id="instrument-label">${text('实验台','Lab bench')}</h2>
          <button type="button" data-chapter-play></button>
          <div data-frame-buttons class="frame-buttons" role="group" aria-label="${text('教学分镜','Chapter frames')}"></div>
        </div>
        <nav class="instrument-links" aria-label="${text('实验工具','Lab tools')}">
          <a href="#chapter-reading"><span data-linked-figure>${figureLabel}</span> <span aria-hidden="true">↘</span></a>
          <a href="#decision-lab">${text('比较实验','Compare runs')} <span aria-hidden="true">↓</span></a>
        </nav>
      </div>
      <div class="studio-grid">
        <div class="studio-main">
          <div class="chapter-stage" data-chapter-stage></div>
          <div class="chapter-transcript"><small data-frame-label></small><p data-frame-caption aria-live="polite"></p></div>
          <div class="chapter-record"><button type="button" data-save-chapter>${text('保存当前观察','Save observation')} <span aria-hidden="true">＋</span></button>
            <a data-open-workbench href="#workbench">${text('打开工作台','Open workbench')} ↗</a><span role="status" data-chapter-saved></span></div>
        </div>
        <aside class="chapter-reading" id="chapter-reading" tabindex="-1" aria-labelledby="chapter-source-title">
          <div class="reading-head"><h2 id="chapter-source-title">${text('教材对读','Source reader')}</h2>
            <span>${text('原图与章节','Figure & text')}</span></div>
          <figure class="chapter-plate">
            <button class="plate-thumb" data-open-plate type="button" aria-label="${escape(figureLabel+' · '+text('放大','Enlarge'))}">
              <img src="./${escape(plate.path)}" alt="${value(plate.title)}"><span>${figureLabel} ↗</span></button>
            <figcaption class="plate-title">${value(plate.title)}</figcaption>
          </figure>
          <div class="studio-readings">${sections}</div>
        </aside>
      </div>
    </section>
    <div class="chapter-decision" id="decision-lab" tabindex="-1"></div>
    <div class="studio-outcome">
      <div><small>${text('本周学习目标','Learning outcome')}</small><p>${value(chapter.learningOutcome)}</p></div>
      <div><small>${assignment[chapter.week-1]} · ${text('本周交付','Weekly deliverable')}</small><p>${value(chapter.artifact)}</p></div>
    </div>
    <dialog class="plate-dialog" aria-labelledby="expanded-plate-label">
      <div class="plate-dialog-head"><strong id="expanded-plate-label">${figureLabel}</strong>
        <button type="button" data-close-plate>${text('关闭','Close')} ×</button></div>
      <img src="./${escape(plate.path)}" alt="${value(plate.title)}"><p>${value(plate.title)} ·
      <a href="${escape(bookLink(plate.source))}">${text('英文阅读原件','Original English reading')} ↗</a></p>
    </dialog>
  </section>`;
}

export function mountChapter(host,{chapter,lang,plate,initial,write,saveEvidence,mountStage,readDecision,writeDecision}) {
  const text = (zh,en) => lang === 'en' ? en : zh;
  const find = selector => host.querySelector(selector);
  const stageHost = find('[data-chapter-stage]');
  const play = find('[data-chapter-play]');
  const caption = find('[data-frame-caption]');
  const frameLabel = find('[data-frame-label]');
  const saveStatus = find('[data-chapter-saved]');
  let timer = null;
  let activePlate = null;
  let frame = Number.isInteger(initial?.frame) ? initial.frame : 0;
  let mode = initial?.mode === 'manual' ? 'manual' : 'guided';
  const stage = mountStage(stageHost,{
    week: chapter.week,lang,chapter,initial:initial?.controls,
    onChange(controls) {
      stop();
      mode = 'manual';
      saveStatus.textContent = '';
      paint();
      syncReading(controls);
      write({frame,mode,controls});
    }
  });
  const frames = stage.getFrames();
  frame = Math.max(0,Math.min(frame,frames.length-1));
  const buttons = frames.map((scene,i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.frame = String(i);
    button.textContent = String(i+1).padStart(2,'0');
    button.title=scene.caption[lang];
    button.setAttribute('aria-label',text('查看第 '+(i+1)+' 幕','Show frame '+(i+1))+' · '+scene.caption[lang]);
    button.onclick = () => { stop(); show(i); };
    find('[data-frame-buttons]').append(button);
    return button;
  });
  function paint() {
    play.textContent = timer ? text('暂停','Pause') : text('播放分镜','Play frames');
    play.setAttribute('aria-pressed',String(Boolean(timer)));
    buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(mode==='guided' && i===frame)));
    frameLabel.textContent = mode === 'guided'
      ? text(`分镜 ${frame+1} / ${frames.length}`,`Frame ${frame+1} / ${frames.length}`)
      : text('手动操作','Manual control');
    caption.textContent = mode==='guided' ? frames[frame].caption[lang] : chapter.takeaway[lang];
  }
  function stop() {
    if(timer) clearTimeout(timer);
    timer=null;
    stage.setPlaying?.(false);
  }
  function show(index) {
    mode='guided';
    frame=index;
    stage.setState(frames[index].state);
    syncReading(stage.getState());
    saveStatus.textContent='';
    paint();
    write({frame,mode,controls:stage.getState()});
  }
  function advance() {
    if(frame===frames.length-1) { stop();paint();return; }
    timer=setTimeout(advance,6800);
    show(frame+1);
  }
  play.onclick = () => {
    if(timer) {stop();paint();return;}
    timer=setTimeout(advance,6800);
    show(mode==='manual'||frame===frames.length-1 ? 0 : frame);
    stage.setPlaying?.(true);
  };
  if(!initial?.controls) stage.setState(frames[frame].state);
  paint();
  function syncReading(controls) {
    const selected=plate.alternates?.find(option=>Object.entries(option.when).every(([key,value])=>controls[key]===value))||plate;
    if(selected.figure===activePlate) return;
    activePlate=selected.figure;
    const figureLabel=text('教材原图 ','Reading figure ')+selected.figure;
    for(const img of host.querySelectorAll('.plate-thumb img,.plate-dialog img')) {
      img.src='./'+selected.path;
      img.alt=selected.title[lang];
    }
    find('[data-open-plate]').setAttribute('aria-label',figureLabel+text(' · 放大',' · Enlarge'));
    find('[data-linked-figure]').textContent=figureLabel;
    find('.plate-thumb span').textContent=figureLabel+' ↗';
    find('.plate-title').textContent=selected.title[lang];
    find('.plate-dialog-head strong').textContent=figureLabel;
    find('.plate-dialog p').firstChild.textContent=selected.title[lang]+' · ';
    find('.plate-dialog a').href=bookLink(selected.source);
    host.querySelectorAll('.studio-reading').forEach((section,i)=>{
      section.open=chapter.readings[i].path===selected.source;
    });
  }
  syncReading(stage.getState());
  const dialog=find('.plate-dialog');
  find('[data-open-plate]').onclick=()=>{if(timer){stop();paint();}dialog.showModal();};
  find('[data-close-plate]').onclick=()=>dialog.close();
  find('[data-open-workbench]').onclick=()=>{
    const library=document.getElementById('reference-library');
    if(library) library.open=true;
  };
  find('[data-save-chapter]').onclick=()=>{
    const observation=stage.getObservation();
    if(!observation){
      saveStatus.textContent=text('等待实验台载入读数后再保存。','Wait for the lab readout to load, then save again.');
      return;
    }
    saveEvidence({week:chapter.week,chapter:chapter.title,mode,frame:mode==='guided'?frame+1:null,
      observation,controls:stage.getState(),
      readings:chapter.readings.map(({path,section})=>({path,section})),savedAt:new Date().toISOString()});
    saveStatus.textContent=text('已存入 ','Saved to ')+assignment[chapter.week-1];
  };
  let localDecision;
  const decisions=mountDecisionLab(find('#decision-lab'),{
    week:chapter.week, lang, chapter,
    read:readDecision || (()=>localDecision), write:writeDecision || (value=>{localDecision=value;}),
    observe:()=>({controls:stage.getState(),observation:stage.getObservation()})
  });
  function pauseOnHide() {if(document.hidden&&timer){stop();paint();}}
  document.addEventListener('visibilitychange',pauseOnHide);
  return {refreshDecision:()=>decisions.refresh(),dispose(){
    stop();
    decisions?.dispose?.();
    stage.dispose();
    document.removeEventListener('visibilitychange',pauseOnHide);
  }};
}
