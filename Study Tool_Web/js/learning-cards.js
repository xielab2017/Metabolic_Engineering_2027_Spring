export const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const pad=n=>String(n).padStart(2,'0');
export const weekFor=chapter=>Math.ceil(chapter/2);
export const weekLink=chapter=>'week'+weekFor(chapter)+'.html#reader-ch'+pad(chapter);
export const activityKinds=['figure','experiment','example','sources'];
export const activityLink=(chapter,kind)=>kind+'.html?chapter='+chapter;
export const assignmentFor=week=>['A1','A2','A3','A3','A3','A4','A5','TEAM'][week-1];
export const bookHref=p=>'../'+p.split('/').map(encodeURIComponent).join('/');
export const copy=(lang,zh,en)=>lang==='zh'?zh:en;
export const cardsOf=row=>[...row.foundations.topics,...(row.foundations.support||[])];

const openCards=new Set();
export function mountFlipCards(){
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-flip-card]');
    if(!button)return;
    const open=button.getAttribute('aria-expanded')!=='true';
    if(open)openCards.add(button.dataset.flipCard);else openCards.delete(button.dataset.flipCard);
    button.setAttribute('aria-expanded',String(open));
    button.querySelector('[data-face=front]').hidden=open;
    button.querySelector('[data-face=back]').hidden=!open;
  });
}
export function sourceLabel(card,lang){
  return copy(lang,card.book==='en'?'英文阅读':'中文教材',card.book==='en'?'English reading':'Chinese text')+
      ' · '+copy(lang,'第 '+card.chapter+' 章','Ch '+card.chapter)+' · '+card.section;
}
export function flipCard(card,key,lang){
  const open=openCards.has(key);
  return `<button type="button" class="knowledge-flip" data-flip-card="${esc(key)}" aria-expanded="${open}">
    <span class="kf-face" data-face="front" ${open?'hidden':''}>
      <span class="kf-tag">${copy(lang,card.book==='en'?'英文阅读':'中文教材',card.book==='en'?'English reading':'Chinese text')}</span>
      <strong>${esc(card.term[lang])}</strong><span class="kf-turn">${copy(lang,'翻看解释','Show explanation')} ↻</span>
    </span>
    <span class="kf-face" data-face="back" ${open?'':'hidden'}>
      <strong>${esc(card.term[lang])}</strong><span class="kf-body">${esc(card.body[lang])}</span>
      <small>${esc(sourceLabel(card,lang))}</small><span class="kf-turn">${copy(lang,'翻回正面','Turn back')} ↶</span>
    </span></button>`;
}
export function activityName(kind,lang,figure){
  const names={figure:['读图 '+figure,'Read figure '+figure],experiment:['改变工况','Change a condition'],example:['数学与工业应用','Applied mathematics'],sources:['教材选读','Read the textbook']};
  return copy(lang,...names[kind]);
}
export function activityNav(row,lang,current=null){
  return `<nav class="reader-contents" aria-label="${copy(lang,'本章活动','Chapter activities')}">${activityKinds.map(kind=>{
    const newTab=current===null;
    const label=activityName(kind,lang,row.figure.number);
    return `<a href="${activityLink(row.chapter,kind)}" data-activity="${kind}" ${current===kind?'aria-current="page"':''} ${newTab?'target="_blank" rel="noopener"':''}>${esc(label)}${newTab?` <span aria-hidden="true">↗</span><span class="sr-only">${copy(lang,'（新标签页）',' (new tab)')}</span>`:''}</a>`;
  }).join('')}</nav>`;
}
export function legacyActivity(hash,week){
  const match=/^#(figure|experiment|example|sources)-ch(\d{2})$/.exec(hash);
  const number=Number(match?.[2]);
  return match&&number>=1&&number<=16&&weekFor(number)===week?activityLink(number,match[1]):null;
}
export function recordObservation(store,aid,entry){
  let added=false;
  store.update(s=>{
    const record=s.bench[aid]??={};
    const notes=record.chapterEvidence??=[];
    if(entry.readerChapter&&notes.some(n=>n.readerChapter===entry.readerChapter&&n.observation?.en===entry.observation.en))return;
    notes.push(entry);added=true;
  });
  return added;
}
