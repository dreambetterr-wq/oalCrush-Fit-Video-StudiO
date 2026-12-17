/**
 * Caption grouping for the GoalCrush Fit template (pure, shared by the renderer and scripts/gcf/lint.mjs).
 * Rules:
 *  - a chunk never spans two voice lines and never crosses a sentence or clause break (, . : ; ? !)
 *  - at most MAX_WORDS words and MAX_CHARS characters (one line at 66 px inside the 980 px caption box)
 *  - long clauses are split where the cost is lowest: no chunk ends on a weak word ("a", "the", "to", "of"…),
 *    chunks balanced in length
 *  - no single-word chunk when it can join a neighbour of the same line
 *  - a chunk shown for less than MIN_SHOW s joins a neighbour of the same line when they fit and no sentence
 *    end lies between them
 */
export type CapWord = {text: string; start: number; end: number; key: boolean; line: number};

export const MAX_WORDS = 5;
export const MAX_CHARS = 28;
export const MIN_SHOW = 0.8;
const WEAK = new Set(['a', 'an', 'the', 'to', 'of', 'with', 'from', 'for', 'and', 'or', 'but', 'your', 'than', 'more', 'was', 'is', 'by', 'at', 'in', 'on', 'one']);
const bare = (w: string) => w.toLowerCase().replace(/[^a-z0-9%]/g, '');
const clauseEnd = (w: CapWord) => /[,.:;!?]$/.test(w.text);
const sentenceEnd = (c: CapWord[]) => /[.!?]$/.test(c[c.length - 1].text);
export const chars = (c: CapWord[]) => c.map((w) => w.text).join(' ').length;

/** best split of one clause (DP over split points) */
const splitClause = (ws: CapWord[]): CapWord[][] => {
  const n = ws.length;
  const best: {cost: number; prev: number}[] = [{cost: 0, prev: -1}];
  for (let i = 1; i <= n; i++) {
    best[i] = {cost: Infinity, prev: -1};
    for (let j = Math.max(0, i - MAX_WORDS); j < i; j++) {
      const c = ws.slice(j, i);
      const len = chars(c);
      let cost = best[j].cost + 4; // per chunk: prefer fewer chunks
      if (len > MAX_CHARS) cost += 40 + (len - MAX_CHARS) * 4;
      if (i < n && WEAK.has(bare(ws[i - 1].text))) cost += 12;
      if (c.length === 1 && n > 1) cost += 10;
      cost += Math.abs(len - 18) * 0.15;
      // reading time: the chunk stays until the next word is spoken
      const dur = (i < n ? ws[i].start : ws[n - 1].end + 0.45) - ws[j].start;
      if (dur < MIN_SHOW) cost += (MIN_SHOW - dur) * 40;
      if (cost < best[i].cost) best[i] = {cost, prev: j};
    }
  }
  const out: CapWord[][] = [];
  for (let i = n; i > 0; i = best[i].prev) out.unshift(ws.slice(best[i].prev, i));
  return out;
};

export const captionChunks = (words: CapWord[]): CapWord[][] => {
  // 1. clauses per voice line
  const clauses: CapWord[][] = [];
  let cur: CapWord[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (!next || next.line !== w.line || clauseEnd(w)) {
      clauses.push(cur);
      cur = [];
    }
  });
  // 2. split long clauses
  let chunks = clauses.flatMap(splitClause);
  // 3. merge single words and too-short chunks into a neighbour of the same line, when they fit
  // never across a sentence end
  const fits = (a: CapWord[], b: CapWord[]) => !sentenceEnd(a) && a.length + b.length <= MAX_WORDS + 1 && chars([...a, ...b]) <= MAX_CHARS;
  const shown = (cs: CapWord[][], i: number) => {
    const c = cs[i];
    const next = cs[i + 1];
    const end = next && next[0].line === c[0].line ? next[0].start : c[c.length - 1].end + 0.45;
    return end - c[0].start;
  };
  for (let pass = 0; pass < 4; pass++) {
    const out: CapWord[][] = [];
    for (let i = 0; i < chunks.length; i++) {
      const c = chunks[i];
      const prev = out[out.length - 1];
      const next = chunks[i + 1];
      const sameNext = next && next[0].line === c[0].line;
      const samePrev = prev && prev[0].line === c[0].line;
      const short = shown(chunks, i) < MIN_SHOW;
      if ((c.length === 1 || short) && sameNext && fits(c, next) && !(c.length > 1 && clauseEnd(c[c.length - 1]) && !short)) {
        chunks[i + 1] = [...c, ...next];
        continue;
      }
      if ((c.length === 1 || short) && samePrev && fits(prev, c)) {
        out[out.length - 1] = [...prev, ...c];
        continue;
      }
      out.push(c);
    }
    chunks = out;
  }
  return chunks;
};

/** on-screen interval of each chunk: [first word start − 0.08, next chunk start − 0.05 | last word end + 0.45] */
export const chunkTimes = (chunks: CapWord[][]) =>
  chunks.map((c, i) => {
    const next = chunks[i + 1];
    const end = next && next[0].line === c[0].line ? next[0].start - 0.05 : c[c.length - 1].end + 0.45;
    return {from: c[0].start - 0.08, to: end, text: c.map((w) => w.text).join(' ')};
  });
