import {copy,esc} from './learning-cards.js';

// Only precompiled, release-validated MathML is inserted. Surrounding prose is text.
export function mathText(text, notation) {
  return text.split(/(\$[^$\n]+\$)/g).map((part,i)=>{
    if(i%2===0)return esc(part);
    const tex=part.slice(1,-1);
    if(!Object.hasOwn(notation,tex))throw Error('Missing math notation: '+tex);
    return notation[tex];
  }).join('');
}
export function industrialNotes(entry,lang,notation) {
  const l=(zh,en)=>copy(lang,zh,en);
  return `<div class="industrial-notes"><div><h4>${l('工业应用解读','Industrial interpretation')}</h4><p>${mathText(entry.industrial[lang],notation)}</p></div>
    <div><h4>${l('使用规则','Rules for use')}</h4><ol>${entry.rules[lang].map(s=>`<li>${mathText(s,notation)}</li>`).join('')}</ol></div></div>`;
}
