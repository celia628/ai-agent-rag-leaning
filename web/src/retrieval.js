export function tokenize(text) {
  const s = String(text).toLowerCase();
  const words = s.match(/[a-z0-9]+/g) || [];
  const chinese = s.match(/[\u3400-\u9fff]+/g) || [];
  for (const part of chinese) {
    if (part.length === 1) words.push(part);
    for (let i = 0; i < part.length - 1; i++) words.push(part.slice(i, i + 2));
  }
  return words;
}

export function chunkText(text, size = 1000, overlap = 150) {
  if (size <= overlap || overlap < 0) throw new Error('Invalid chunk size');
  const chunks = [];
  for (let start = 0; start < text.length; start += size - overlap) {
    const raw = text.slice(start, start + size);
    const content = raw.trim();
    if (content) chunks.push({id: `S${chunks.length + 1}`, content, start: start + raw.length - raw.trimStart().length});
    if (start + size >= text.length) break;
  }
  return chunks;
}

// BM25 lexical retrieval: transparent, no external vector service required.
export function retrieve(query, chunks, limit = 3) {
  const terms = [...new Set(tokenize(query))];
  const docs = chunks.map(c => tokenize(c.content));
  const avgLength = docs.reduce((sum, d) => sum + d.length, 0) / (docs.length || 1);
  const df = new Map();
  for (const doc of docs) for (const t of new Set(doc)) df.set(t, (df.get(t) || 0) + 1);
  return chunks.map((chunk, i) => {
    const counts = new Map();
    for (const t of docs[i]) counts.set(t, (counts.get(t) || 0) + 1);
    let score = 0;
    for (const t of terms) {
      const tf = counts.get(t) || 0;
      const idf = Math.log(1 + (docs.length - (df.get(t) || 0) + .5) / ((df.get(t) || 0) + .5));
      score += idf * tf * 2.2 / (tf + 1.2 * (.25 + .75 * docs[i].length / (avgLength || 1)));
    }
    return {...chunk, score};
  }).filter(c => c.score > 0).sort((a, b) => b.score - a.score).slice(0, limit);
}
