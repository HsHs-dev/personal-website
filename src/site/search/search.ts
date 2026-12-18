/**
 * The house's search: matches every word of a query in a title, a second line or other words, in
 * English or Arabic, forgiving of accents, tashkeel and the different forms of alef, yaa and taa
 * marbuta. A word at the start of the title ranks first, then at the start of any word, then anywhere;
 * the whole query as a phrase, and a query that covers more of the title, rank higher still.
 */

/** One character, folded for matching: no accents or tashkeel, one form per Arabic letter, lower case. */
function foldChar(char: string) {
  const plain = char
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0640/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .toLowerCase();
  return plain.replace(/[^\p{L}\p{N}]/gu, ' ');
}
/** A text folded, with where each folded character came from in the original (to highlight matches). */
function folded(text: string) {
  let out = '';
  const from: number[] = [];
  Array.from(text).reduce((at, char) => {
    for (const f of foldChar(char)) { out += f; from.push(at); }
    return at + char.length;
  }, 0);
  return { text: out, from };
}
export const fold = (text: string) => folded(text).text.replace(/\s+/g, ' ').trim();

type Field = { text: string; from: number[]; original: string };
/** Something to search: its title (best), a second line such as its author, and other words. */
export type Entry<T> = { item: T; title: string; sub: string; other: string };
export type Hit<T> = { item: T; score: number; title: [number, number][]; sub: [number, number][] };

function field(original: string): Field {
  return { ...folded(original), original };
}
/** Where a word of the query is in a field: at the start (best), at the start of a word, or anywhere. */
function find(token: string, f: Field): { at: number; rank: number } | undefined {
  const at = f.text.indexOf(token);
  if (at < 0) return undefined;
  if (at === 0) return { at, rank: 3 };
  const word = f.text.search(new RegExp('(?:^|\\s)' + token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  return word >= 0 ? { at: word === 0 ? 0 : word + 1, rank: 2 } : { at, rank: 1 };
}
const span = (f: Field, at: number, length: number): [number, number] => {
  const start = f.from[at];
  const last = f.from[at + length - 1];
  return [start, last + Array.from(f.original.slice(last))[0].length];
};

export function searcher<T>(entries: Entry<T>[]) {
  const index = entries.map((entry) => ({ ...entry, t: field(entry.title), s: field(entry.sub), o: fold(entry.other), name: fold(entry.title) }));
  return (query: string): Hit<T>[] => {
  const tokens = fold(query).split(' ').filter(Boolean);
  if (!tokens.length) return index.map(({ item }) => ({ item, score: 0, title: [], sub: [] }));
  const hits: Hit<T>[] = [];
  for (const entry of index) {
    let score = 0;
    const title: [number, number][] = [], sub: [number, number][] = [];
    let all = true;
    for (const token of tokens) {
      const inTitle = find(token, entry.t);
      if (inTitle) { score += 20 * inTitle.rank + (inTitle.at === 0 ? 20 : 0); title.push(span(entry.t, inTitle.at, token.length)); continue; }
      const inSub = find(token, entry.s);
      if (inSub) { score += 8 * inSub.rank; sub.push(span(entry.s, inSub.at, token.length)); continue; }
      if (entry.o.includes(token)) { score += 4; continue; }
      all = false;
      break;
    }
    if (!all) continue;
    // The whole query as written: as the title's beginning, or a phrase in it, ranks above scattered
    // words; and the more of the title it covers, the better ("The Art of Learning" for "art of learning").
    const whole = tokens.join(' '), name = entry.name;
    if (name.startsWith(whole)) score += 60;
    else if (name.includes(whole)) score += 30;
    score += Math.round(40 * Math.min(1, whole.length / name.length));
    hits.push({ item: entry.item, score, title, sub });
  }
  // Best first; equal ones in their given order (the sort is stable).
  return hits.sort((a, b) => b.score - a.score);
  };
}

