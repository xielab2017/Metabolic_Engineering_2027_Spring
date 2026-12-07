import {industrialNotes} from './formula-notes.js';
import {activityLink, copy, esc, flipCard} from './learning-cards.js';

export function chapterName(row, lang) {
  return lang === 'zh' ? row.math.titleZh : row.sourceTitle;
}

const cardViews = new Map();

export function passageLink(chapter, book, point, version) {
  const query = new URLSearchParams({chapter, book, point: point + 1, version});
  return 'sources.html?' + query;
}

export function bookName(book, lang) {
  return book === 'en' ? copy(lang, '英文课程阅读', 'English course reading') : copy(lang, '中文教材', 'Chinese textbook');
}

export function readingControls(book, version, lang, label) {
  const l = (zh, en) => copy(lang, zh, en);
  const group = (key, title, options, selected) => `<div class="reading-choice" role="group" aria-label="${esc(title)}"><span>${esc(title)}</span><div>${options.map(([value,name]) => `<button type="button" data-${key}="${value}" aria-pressed="${value === selected}">${esc(name)}</button>`).join('')}</div></div>`;
  return `<div class="reading-controls">${group('source-book', l('教材','Book'), ['en','zh'].map(k => [k,bookName(k,lang)]), book)}${group('text-version', label, [['zh','中文'],['en','English']], version)}</div>`;
}

function cardView(row, lang) {
  return cardViews.get(row.chapter + lang) || {book:'en', version:lang};
}

export function coreReading(row, lang) {
  const {book, version} = cardView(row, lang);
  const l = (zh, en) => copy(lang, zh, en);
  const outline = row.core[book];
  const cards = outline.concepts.map((concept, i) => {
    const entry = {...concept, book, chapter:concept.sourceChapter};
    return `<article class="concept-tile">
      <div lang="${version}">${flipCard(entry, 'core-'+row.chapter+'-'+book+'-'+i, version)}</div>
      <a href="${passageLink(row.chapter,book,i,version)}" target="_blank" rel="noopener" aria-label="${esc(l('读对应小节','Read the passage')+' · '+concept.term[version])}">${l('读对应小节','Read the passage')} ↗</a></article>`;
  }).join('');
  return `<section class="chapter-core" data-core-guide="${row.chapter}" aria-labelledby="core-title-${row.chapter}">
    <h4 id="core-title-${row.chapter}">${l('本章要点','Chapter in brief')}</h4><p class="core-abstract" lang="${lang}">${esc(row.foundations.overview[lang])}</p>
    ${readingControls(book, version, lang, l('卡片语言','Card language'))}
    <div class="concept-tiles" data-core-book="${book}">${cards}</div>
    <details class="core-reflect"><summary>${l('用自己的话解释','Explain in your own words')}</summary><p lang="${version}">${esc(outline.check[version])}</p></details></section>`;
}

export function mountCoreReading(host, rows, lang) {
  host.addEventListener('click', event => {
    const button = event.target.closest('[data-source-book],[data-text-version]');
    const guide = button?.closest('[data-core-guide]');
    if (!guide) return;
    const row = rows.find(r => r.chapter === Number(guide.dataset.coreGuide));
    const {book, version} = cardView(row, lang);
    const isBook = button.hasAttribute('data-source-book');
    const next = {book:button.dataset.sourceBook || book, version:button.dataset.textVersion || version};
    cardViews.set(row.chapter + lang, next);
    guide.outerHTML = coreReading(row, lang);
    const key = isBook ? 'source-book' : 'text-version';
    host.querySelector(`[data-core-guide="${row.chapter}"] [data-${key}="${isBook ? next.book : next.version}"]`).focus({preventScroll:true});
  });
}

export function appliedMath(row, lang, onOverview = false) {
  const l = (zh, en) => copy(lang, zh, en);
  const v = field => esc(field[lang]);
  const heading = onOverview ? 'h4' : 'h2';
  const example=activityLink(row.chapter,'example');
  const library=onOverview
    ? `<a class="math-launch" href="${example}#formula-library" target="_blank" rel="noopener">${l('阅读本章公式与应用','Explore this chapter’s equations')} ↗</a>` : '';
  const link=onOverview ? `${library}<a class="math-launch" href="${example}#worked-example" target="_blank" rel="noopener">${l('打开工业图，追踪这两项读数','Trace the two readings on the process diagram')} ↗</a>` : '';
  return `<section class="chapter-math" data-chapter-math aria-labelledby="math-title-${row.chapter}">
    <div class="math-heading"><small>${v(row.application.site)}</small><${heading} id="math-title-${row.chapter}">${onOverview ? l('数学与工业应用','Applied mathematics') : v(row.math.skill)}</${heading}>${onOverview ? `<p>${v(row.math.skill)}</p>` : ''}</div>
    <div class="math-guide"><div class="math-relation" aria-label="${v(row.math.relation)}">${row.notation[row.math.latex]}</div><p class="math-boundary"><strong>${l('适用条件','When it applies')}</strong> ${v(row.math.boundary)}</p>${link}${!onOverview?industrialNotes(row.math,lang,row.notation):''}</div></section>`;
}

export function teachingOutline(row, lang) {
  const l = (zh, en) => copy(lang, zh, en);
  const line = (label, body) => `<p><b>${label}</b> ${esc(body)}</p>`;
  const tracks = ['en', 'zh'].map(book => line(book === 'en' ? l('英文阅读', 'English reading') : l('中文教材', 'Chinese textbook'), row.core[book].concepts.map(c => c.term[lang]).join(l('、', ', '))));
  return `<div class="faculty-outline">${tracks.join('')}${line(l('应用数学','Applied mathematics'),row.math.skill[lang])}</div>`;
}
