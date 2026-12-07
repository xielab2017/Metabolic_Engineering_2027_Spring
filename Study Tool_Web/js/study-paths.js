import {activityLink, assignmentFor, copy, esc} from './learning-cards.js';
import {chapterTasks} from './study-path-data.js';

const modes = [
  ['prepare', '课前预习', 'Prepare'],
  ['recall', '课后复习', 'Review'],
  ['assignment', '做作业', 'Assignment'],
  ['check', '简单自测', 'Self-check']
];
const selected = new Map();

function initialMode(chapter) {
  if (selected.has(chapter)) return selected.get(chapter);
  try {
    const value = sessionStorage.getItem('fluxlab-study-view-' + chapter);
    if (modes.some(([key]) => key === value)) return value;
  } catch {}
  return 'prepare';
}

function sourceLink(row, book, point, lang) {
  const term = row.core[book].concepts[point - 1].term[lang];
  const url = new URLSearchParams({chapter:row.chapter, book, point, version:lang});
  const name = book === 'en' ? copy(lang,'英文阅读','English reading') : copy(lang,'中文教材','Chinese text');
  return '<a href="sources.html?' + esc(url.toString()) + '" target="_blank" rel="noopener">' + esc(name + ' · ' + term) + ' ↗</a>';
}

export function studyPath(row, plate, lang, saved) {
  const {chapter, week} = row;
  const task = chapterTasks[chapter];
  const mode = initialMode(chapter);
  const assignment = assignmentFor(week);
  const l = (zh, en) => copy(lang, zh, en);
  const v = x => esc(x[lang]);
  const newTab = ' target="_blank" rel="noopener"';
  const title = l('本章学习任务','Study this chapter');
  const links = '<div class="study-links">' + ['en','zh'].map(book => sourceLink(row,book,task.points[book],lang)).join('') + '</div>';
  const figure = activityLink(chapter,'figure');
  const qid = task.question;
  const fieldId = 'bench-' + assignment + '-' + task.field;
  const fieldLink = 'week' + week + '.html#' + fieldId;
  const qLink = 'week' + week + '.html#q-' + qid;
  const panels = {
    prepare: '<div class="study-figure-layout"><figure class="reader-figure"><a href="' + figure + '"' + newTab + '><img loading="lazy" src="./' + esc(plate.path) + '" alt="' + v(task.figureLabel) + '"></a><figcaption><b>' + l('图','Fig.') + ' ' + esc(plate.number) + '</b> ' + v(task.figureLabel) + '</figcaption></figure><div><h5>' + l('先在图里找证据','Find the evidence in the figure') + '</h5><p>' + v(task.observe) + '</p><a class="study-action" href="' + figure + '"' + newTab + '>' + l('放大原图并核对','Inspect the original figure') + ' ↗</a>' + links + '</div></div>',
    recall: '<h5>' + l('合上教材，用自己的话回答','Answer from memory') + '</h5><p>' + v(row.pause.prompt) + '</p><details data-reader-check="' + chapter + '"' + (saved.revealed?.[chapter] ? ' open' : '') + '><summary>' + l('对照解释与证据','Compare your reasoning with the evidence') + '</summary><p>' + v(row.pause.feedback) + '</p>' + links + '</details>',
    assignment: '<h5>' + esc(assignment) + ' · ' + l('这一章可以留下什么证据','Evidence to take from this chapter') + '</h5><p>' + v(task.artifact) + '</p><div class="study-links"><a class="study-action" href="' + fieldLink + '" data-study-assignment="' + assignment + '">' + l('写入对应作业栏','Open the assignment field') + ' →</a><a href="' + activityLink(chapter,'experiment') + '"' + newTab + '>' + l('回到工况，核对读数','Recheck the process readings') + ' ↗</a></div>',
    check: '<h5>' + v(task.skill) + '</h5><p>' + l('先独立作答，写出你依据的读数或对照。提交后用反馈检查理由。','Answer independently and identify the reading or comparison behind your choice. Use the feedback to check your reasoning.') + '</p><a class="study-action" href="' + qLink + '" data-study-question="' + qid + '">' + l('打开本章自测','Open the chapter self-check') + ' · ' + esc(qid) + ' →</a>'
  };
  const makeId = key => 'study-' + chapter + '-' + key;
  const buttons = modes.map(([key,zh,en]) => '<button type="button" data-study-mode="' + key + '" aria-pressed="' + (key === mode) + '" aria-controls="' + makeId(key) + '">' + l(zh,en) + '</button>').join('');
  const contents = modes.map(([key]) => '<div class="study-pane" id="' + makeId(key) + '" data-study-pane="' + key + '"' + (key === mode ? '' : ' hidden') + '>' + panels[key] + '</div>').join('');
  return '<section class="study-path" data-study-chapter="' + chapter + '" aria-label="' + title + '"><div class="study-picker" role="group" aria-label="' + title + '">' + buttons + '</div>' + contents + '</section>';
}

export function mountStudyPaths(host) {
  host.addEventListener('click', event => {
    const target = event.target.closest('[data-study-mode],[data-study-assignment],[data-study-question]');
    if (!target) return;
    const section = target.closest('[data-study-chapter]');
    if (!section) return;
    const key = target.dataset.studyMode;
    if (key) {
      const chapter = Number(section.dataset.studyChapter);
      selected.set(chapter,key);
      try { sessionStorage.setItem('fluxlab-study-view-' + chapter,key); } catch {}
      for (const button of section.querySelectorAll('[data-study-mode]')) button.setAttribute('aria-pressed',String(button === target));
      for (const pane of section.querySelectorAll('[data-study-pane]')) pane.hidden = pane.dataset.studyPane !== key;
      return;
    }
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const question = target.dataset.studyQuestion;
    if (question && !document.getElementById('q-' + question)) document.querySelector('#all-practice')?.click();
    const assignment = target.dataset.studyAssignment;
    if (assignment && !document.getElementById(target.hash.slice(1))) {
      document.querySelector('[data-assignment="' + assignment + '"]')?.click();
    }
    const destination = document.getElementById(target.hash.slice(1));
    if (!destination) return;
    for (let el = destination.parentElement; el; el = el.parentElement) {
      if (el.tagName === 'DETAILS') el.open = true;
    }
    if (question) destination.tabIndex = -1;
    destination.focus({preventScroll:true});
    // Native links retain browser Back, copying and open-in-new-tab behavior.
  });
}
