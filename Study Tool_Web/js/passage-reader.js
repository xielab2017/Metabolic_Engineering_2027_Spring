import {copy, esc} from './learning-cards.js';
import {bookName, passageLink, readingControls} from './chapter-guide.js';

function selection(row, defaultLanguage) {
  const query = new URLSearchParams(location.search);
  const book = query.get('book') === 'zh' ? 'zh' : 'en';
  const candidate = Number(query.get('point'));
  const point = Number.isInteger(candidate) && candidate >= 1 && candidate <= row.core[book].concepts.length ? candidate - 1 : 0;
  const version = ['en','zh'].includes(query.get('version')) ? query.get('version') : defaultLanguage;
  return {book, point, version};
}

export function passageReader(row, lang) {
  const {book, point, version} = selection(row, lang);
  const concepts = row.core[book].concepts;
  const concept = concepts[point], passage = row.passages[book][point];
  const l = (zh, en) => copy(lang, zh, en);
  const label = version === book ? l('教材原文','Original text') : l('选段译文','Translation');
  return `<section class="passage-reader" aria-label="${l('教材分节阅读','Textbook passages')}">
    ${readingControls(book, version, lang, l('阅读语言','Reading language'))}
    <label class="passage-picker">${l('本章知识点','Chapter concept')}<select data-passage-point>${concepts.map((c,i)=>`<option value="${i}" ${i===point?'selected':''}>${esc(c.term[version])}</option>`).join('')}</select></label>
    <article class="reading-leaf"><div class="passage-meta">${bookName(book,lang)} · ${l('第 '+concept.sourceChapter+' 章','Ch. '+concept.sourceChapter)}</div>
      <h2 lang="${version}">${esc(concept.term[version])}</h2>
      <p class="passage-anchor" lang="${book}">${book==='zh'?'§ ':''}${esc(concept.section)}</p>
      <div class="passage-body"><small>${label} · ${version==='zh'?'中文':'English'}</small><blockquote lang="${version}">${esc(passage.text[version])}</blockquote></div>
      <details class="core-reflect"><summary>${l('对照核心知识点','Review the core concept')}</summary><p lang="${version}">${esc(concept.body[version])}</p></details></article></section>`;
}

export function mountPassageReader(host, row, lang) {
  const sheet = () => host.querySelector('.passage-reader');
  function change(next, focus) {
    history.replaceState(history.state, '', passageLink(row.chapter, next.book, next.point, next.version));
    sheet().outerHTML = passageReader(row, lang);
    bind();
    sheet().querySelector(focus).focus({preventScroll:true});
  }
  function bind() {
    const region = sheet(), current = selection(row,lang);
    region.onclick = event => {
      const book = event.target.closest('[data-source-book]')?.dataset.sourceBook;
      const version = event.target.closest('[data-text-version]')?.dataset.textVersion;
      if (book && book !== current.book) change({...current,book,point:0}, '[data-source-book="'+book+'"]');
      if (version && version !== current.version) change({...current,version}, '[data-text-version="'+version+'"]');
    };
    region.querySelector('select').onchange = event => change({...current,point:Number(event.target.value)}, 'select');
  }
  bind();
}
