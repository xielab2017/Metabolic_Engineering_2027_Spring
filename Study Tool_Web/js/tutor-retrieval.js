// Each fixed anchor is a one-based concept in a particular course chapter and book.
// They identify a revision starting point, including contextual readings for extension questions.
const practiceAnchors = {
  'w1-c1':'en1', 'w1-c2':'en2', 'w1-c3':'zh2', 'w1-c4':'en5',
  'w1-v1':'zh3', 'w1-v2':'zh3', 'w1-v3':'zh1', 'w1-v4':'zh2',
  'w1-v5':'en3', 'w1-v6':'zh3', 'w1-v7':'zh4', 'w1-v8':'en3',
  w2q1:'en1', w2q2:'en3', w2core1:'en1', w2core2:'en2', w2core3:'en1', w2core4:'en4',
  w3q1:'en2', w3q2:'zh2', w3core1:'en1', w3core2:'en2', w3core3:'en1', w3core4:'en1',
  w4q1:'en2', w4q2:'en2', w4core1:'en1', w4core2:'en3', w4core3:'zh2', w4core4:'en2',
  w5q1:'en2', w5q2:'en1', w5core1:'en1', w5core2:'en4', w5core3:'en4', w5core4:'en2',
  w6q1:'en2', w6q2:'en2', w6core1:'en1', w6core2:'en2', w6core3:'en1', w6core4:'zh4',
  w7q1:'en1', w7q2:'en5', w7core1:'en1', w7core2:'en4', w7core3:'en2', w7core4:'en4',
  w8q1:'en2', w8q2:'en2', w8core1:'en1', w8core2:'en4', w8core3:'en2', w8core4:'en5'
};
// Week activities without a scored question still carry information. For each
// chapter, the first anchor supports reading a process signal; the second
// supports reporting the conclusion in the assignment or worked example.
const processAnchors = [
  ['en3','en4'], ['en4','en3'], ['en2','en1'], ['en3','en4'],
  ['en2','en1'], ['zh2','en1'], ['zh2','en4'], ['en2','en3'],
  ['en2','en4'], ['en2','en4'], ['en2','en3'], ['en2','en4'],
  ['en1','en5'], ['en2','en4'], ['en2','en4'], ['en2','en5']
];
const activitiesAllowed = new Set(['figure','experiment','example','sources','assignment']);
const statusesAllowed = new Set(['open','corrected','mastered']);
const stopWords = new Set('the and for are can has have was were but its also than only then not how what why where when which that this these those from class chapter your with into their used they could would should different data using each given draw explain exercise example figure table state questions question measurements following'.split(' '));
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function terms(text) {
  const result = new Set();
  for (const token of text.toLowerCase().match(/[a-z][a-z0-9-]*|[\u3400-\u9fff]+/g) || []) {
    if (/^[a-z]/.test(token)) {
      if (token.length > 2 && !stopWords.has(token)) result.add(token);
    } else {
      for (let i=1; i<token.length; i++) result.add(token.slice(i-1,i+1));
    }
  }
  return result;
}

export async function loadTutorIndex(read) {
  const books = ['en','zh'];
  const [practice, exercises, reflections, ...sources] = await Promise.all(
    ['practice','exercises','zh-lab','core-en','passages-en','core-zh','passages-zh'].map(read)
  );
  const chapters = new Map();
  for (let b=0; b<books.length; b++) {
    const book = books[b], cores = sources[2*b], passages = sources[2*b+1];
    for (const {chapter,concepts} of cores) {
      const selected = passages.find(row => row.chapter===chapter)?.passages;
      if (selected?.length !== concepts.length) throw Error('Incomplete tutor readings in chapter '+chapter);
      const cards = chapters.get(chapter) || [];
      concepts.forEach((concept,point) => {
        const passage = selected[point];
        if (concept.section!==passage.section || concept.sourceChapter!==passage.sourceChapter) throw Error('Tutor passage mapping mismatch');
        cards.push({
          chapter,book,point,sourceChapter:concept.sourceChapter,section:concept.section,
          title:concept.term,summary:concept.body,excerpt:passage.text,
          terms:terms([concept.term.en,concept.term.zh,concept.body.en,concept.body.zh].join(' ')),
          titleTerms:terms(concept.term.en+' '+concept.term.zh)
        });
      });
      chapters.set(chapter,cards);
    }
  }
  const questions = new Map();
  for (const q of [...practice,...exercises,...reflections]) {
    if (q.status==='pending') continue;
    const anchor = practiceAnchors[q.id];
    if (anchor && !chapters.get(q.chapter)?.some(c=>c.book+(c.point+1)===anchor)) throw Error('Invalid tutor anchor: '+q.id);
    questions.set(q.id, {
      id:q.id,week:q.week,chapter:q.chapter,level:q.level,title:q.title,anchor,
      terms:terms([q.title.en,q.title.zh,q.stem.en,q.stem.zh].join(' '))
    });
  }
  return {chapters,questions};
}

function validate(index,payload) {
  const invalid = () => { throw new TypeError('Invalid tutoring evidence'); };
  const keys = ['week','lang','chapter','items','activities','focusId'];
  if (!isObject(payload) || Object.keys(payload).some(k=>!keys.includes(k))) invalid();
  const {week,lang,chapter,items,activities=[],focusId} = payload;
  if (!Number.isInteger(week) || week<1 || week>8 || !['zh','en'].includes(lang)) invalid();
  if (chapter!==undefined && (!Number.isInteger(chapter) || Math.ceil(chapter/2)!==week)) invalid();
  if (!Array.isArray(items) || items.length>64 || !Array.isArray(activities) ||
      activities.length>5 || new Set(activities).size!==activities.length || activities.some(a=>!activitiesAllowed.has(a))) invalid();
  const seen = new Set();
  for (const item of items) {
    if (!isObject(item) || Object.keys(item).some(k=>!['id','status'].includes(k)) ||
        index.questions.get(item.id)?.week!==week || !statusesAllowed.has(item.status) || seen.has(item.id)) invalid();
    seen.add(item.id);
  }
  if (focusId!==undefined && !seen.has(focusId)) invalid();
  return {week,lang,chapter,items,activities,focusId};
}

function localize(card,lang) {
  const {book,chapter,sourceChapter,point,section} = card;
  return {book,chapter,sourceChapter,point,section,title:card.title[lang],summary:card.summary[lang],excerpt:card.excerpt[lang],
    href:'sources.html?'+new URLSearchParams({chapter,book,point:point+1,version:lang}).toString()};
}

export function tutorCandidates(index,payload) {
  const {week,lang,chapter,items,activities,focusId} = validate(index,payload);
  const ranked = items.map(item=>({...index.questions.get(item.id),status:item.status}));
  const priority = q => ({open:10,corrected:5,mastered:0}[q.status])+(q.chapter===chapter?2:0)+(q.level==='core'?1:0);
  ranked.sort((a,b)=>priority(b)-priority(a));
  const trigger = focusId ? ranked.find(q=>q.id===focusId) : ranked[0];
  const reason = trigger?.status==='open' ? 'revisit'
    : ranked.length && ranked.every(q=>q.status==='mastered') && activities.includes('experiment') ? 'extend'
    : ranked.length || activities.length ? 'apply' : 'preview';
  const target = focusId || reason==='revisit' ? trigger.chapter : chapter || trigger?.chapter || 2*week-1;
  const question = trigger?.chapter===target ? trigger : null;
  let anchor=question?.anchor;
  if (!question && activities.some(a=>a!=='sources')) {
    const reporting=activities.includes('assignment') || activities.includes('example');
    anchor=processAnchors[target-1][Number(reporting)];
  }
  const candidates = index.chapters.get(target).map(card=>{
    let score=0;
    for (const term of question?.terms || []) {
      if (card.terms.has(term)) score++;
      if (card.titleTerms.has(term)) score+=3;
    }
    if (anchor===card.book+(card.point+1)) score+=10000;
    return {card,score};
  }).sort((a,b)=>b.score-a.score);
  const primary = candidates[0].card;
  // The two textbooks sometimes cover quite different topics in the same week.
  // Prefer topical overlap over a forced translation pairing.
  const related = candidates.slice(1).map(({card,score})=>{
    for (const t of primary.titleTerms) {
      if (card.terms.has(t)) score+=2;
    }
    return {card,score};
  }).sort((a,b)=>b.score-a.score || Number(b.card.book!==primary.book)-Number(a.card.book!==primary.book));
  const supporting = related.slice(0,3).map(({card})=>localize(card,lang));
  return {reason,triggerId:question?.id || null,primary:localize(primary,lang),supporting};
}

export function recommendFromIndex(index,payload) {
  const {reason,triggerId,primary,supporting} = tutorCandidates(index,payload);
  return {mode:'rules',reason,triggerId,cards:[primary,supporting[0]],modelConfigured:false};
}
