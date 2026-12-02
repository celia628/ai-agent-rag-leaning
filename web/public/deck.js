export function addPoints(deck, points) {
  for (const p of points) {
    const title = p.point.trim();
    const topic = p.topic?.trim() || '我的笔记';
    if (!title || !p.content.trim()) continue;
    const existing = deck.cards.find(c => c.title === title && c.topic === topic);
    if (!existing) deck.cards.push({id: crypto.randomUUID(), title, topic, content:p.content.trim(), mastered:false});
  }
}

export function recordMistake(deck, entry, ids) {
  const selected = deck.cards.filter(c => ids.includes(c.id));
  if (!selected.length) throw Error('请至少选一张已有知识卡。');
  const previous = deck.mistakes.find(m => m.id === entry.id);
  const data = {...entry, cards:selected.map(c => c.id), date:previous?.date || new Date().toISOString()};
  if (previous) Object.assign(previous,data);
  else deck.mistakes.push(data);
  selected.forEach(c => { c.mastered = false; c.correctQuestions = []; });
}

export function recordCorrect(deck, point, question) {
  const card = deck.cards.find(c => c.topic === point.topic && c.title === point.point);
  if (!card) return;
  const key = question.normalize('NFKC').toLowerCase().replace(/[\p{P}\s]/gu,'');
  if (!key) return;
  card.correctQuestions ??= [];
  if (!card.correctQuestions.includes(key)) card.correctQuestions.push(key);
  if (card.correctQuestions.length >= 2) card.mastered = true;
}

export function relatedCards(cards, point, question) {
  return cards.filter(c => c.topic === point.topic && (c.title === point.point ||
    question.toLowerCase().includes(c.title.toLowerCase()))).map(c=>c.id);
}

export function createDeck(storage) {
  const key = 'recall.concept-book.v1';
  let memory = {cards:[], mistakes:[]};
  function read() {
    const raw = storage?.getItem(key);
    return raw ? JSON.parse(raw) : memory;
  }
  function update(change) {
    const next = structuredClone(read());
    change(next);
    storage?.setItem(key, JSON.stringify(next));
    memory = next;
  }
  return {read,update};
}
