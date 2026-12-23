import cv from './cv.json';
import { workGroups, type Project } from '../../content/house';

/** The CV as the PDF has it (scripts/cv.mjs), and what on it can answer. Everything here is found by its words, so a new PDF brings its own marks, and a phrase that is gone takes its mark with it. */
type Run = { text: string; bold?: boolean; size?: number; href?: string };
export type Line = { x: number; y: number; size: number; space?: number; right?: boolean; runs: Run[] };
export type Kind = 'name' | 'title' | 'heading' | 'entry' | 'item' | 'text';
type Raw = { kind: Kind; lines: Line[] };
export type Piece = Run & { mark?: string };
export type Block = { kind: Kind; key: number; section: string; entry: number | null; text: string; lines: (Line & { pieces: Piece[] })[] };

export const page = { width: cv.pages[0].width, height: cv.pages[0].height };
export const updated = cv.updated;

const all = workGroups.flatMap((group) => group.projects);
const words = (line: Line) => line.runs.map((r) => r.text).join('');

// Which section, and which entry of it, each block belongs to.
type Placed = Omit<Block, 'lines'> & { raw: Raw; top: number };
const placed: Placed[] = [];
{
  let section = '', entry: number | null = null, count = -1, key = 0;
  cv.pages.forEach((sheet, p) => (sheet.blocks as Raw[]).forEach((raw) => {
    if (raw.kind === 'heading') { section = raw.lines.map(words).join(' '); entry = null; }
    if (raw.kind === 'entry') entry = ++count;
    placed.push({ kind: raw.kind, key: key++, section, entry, text: raw.lines.map(words).join(' '), raw, top: p * page.height });
  }));
}
/** Each entry's project in the Work room, by its link to GitHub. */
const entryProject = new Map<number, Project>();
for (const block of placed) for (const run of block.raw.lines.flatMap((l) => l.runs)) {
  const project = run.href && block.entry !== null && all.find((p) => p.source === run.href);
  if (project) entryProject.set(block.entry!, project);
}
export const projectOf = (entry: number | null) => (entry === null ? undefined : entryProject.get(entry));

type Range = { block: number; from: number; to: number; id: string };
const ranges: Range[] = [];
const mark = (block: Placed, from: number, text: string, id: string) => {
  const to = from + text.length;
  if (from >= 0 && !ranges.some((r) => r.block === block.key && r.from < to && from < r.to)) ranges.push({ block: block.key, from, to, id });
};

/** Claims that can show themselves: the words on the CV, and which proof (proofs.tsx) they open. */
const claims: [proof: string, phrase: RegExp][] = [
  ['clock', /UTC\+3/], ['keypad', /finite state machine/], ['notes', /Web Audio API sound/], ['ink', /one CSS variable that re-themes the page/],
  ['request', /only Linux system calls/], ['history', /branch and merge/], ['sha', /SHA-1 blobs/], ['dots', /(\d+)\+ challenges solved, all (\d+) of/],
];
export const found: Record<string, RegExpExecArray> = {};
for (const [proof, phrase] of claims) for (const block of placed) {
  const hit = phrase.exec(block.text);
  if (hit && (block.section !== 'Summary')) { found[proof] = hit; mark(block, hit.index, proof === 'dots' ? hit[0].replace(/, all.*/, '') : hit[0], proof); break; }
}
/** "99+ in all four Lighthouse categories", once for each project that has an address to test. */
export const speed: Record<string, Project> = {};
for (const block of placed) {
  const project = projectOf(block.entry), hit = /99\+ in all four Lighthouse categories/.exec(block.text);
  if (hit && project?.live) { const id = 'speed-' + project.slug; speed[id] = project; mark(block, hit.index, hit[0], id); }
}

/** Skills that this very page can demonstrate on itself. */
export type Lens = 'type' | 'width' | 'order' | 'tags' | 'layers' | 'motion';
const lenses: [Lens, RegExp][] = [['tags', /^Semantic HTML/], ['layers', /^CSS3/], ['motion', /^Motion/], ['width', /^Responsive Design/], ['type', /^Typography/], ['order', /^Accessibility/]];

const plain = (text: string) => text.toLowerCase().replace(/\(.*?\)/g, '').replace(/(?<!-)\bv?\d+\b|\.js\b/g, '').replace(/semantic /, '').replace(/\s+/g, ' ').trim();
/** Where a skill was used: the entries that say so, and the projects in the Work room written with it. */
export type Evidence = { name: string; projects: Project[]; entries: number[] };
export const evidence: Record<string, Evidence> = {};
/** Too common a word to look for, or not something a project is written with. */
const vague = new Set(['git', 'github', 'seo', 'web security', 'core web vitals']);
/** What no list of technologies says. */
const known: Record<string, string[]> = { 'rest apis': ['phonebook'], 'design systems': ['brutal-tomato'], 'data structures and algorithms': ['gitlet', 'problem-solving', 'advent-of-code-2025'] };

for (const block of placed) if (/^skills/i.test(block.section) && block.kind === 'text') {
  const label = /^[^:]+: /.exec(block.text)?.[0] ?? '';
  // Commas between skills, not the ones inside brackets.
  for (const { 0: whole, index } of block.text.slice(label.length).matchAll(/[^,(]+(?:\([^)]*\))?[^,(]*/g)) for (const part of whole.matchAll(/(?:(?! and ).)+/g)) {
    const text = part[0].replace(/^\s*and /, '').trim(), from = label.length + index + part.index! + part[0].indexOf(text);
    const lens = lenses.find(([, name]) => name.test(text));
    const name = text.replace(/ \(.*/, '');
    if (lens) { mark(block, from, name, lens[0]); continue; }
    const look = plain(text);
    if (vague.has(look) || !look) continue;
    const says = new RegExp(`(?<![\\w-])${look.replace(/s$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}s?(?![\\w])`, 'i');
    const entries = [...entryProject.keys()].filter((e) => placed.some((b) => b.entry === e && says.test(plain(b.raw.lines.flatMap((l) => l.runs).filter((r) => !r.href).map((r) => r.text).join(' ')))));
    const projects = all.filter((p) => entries.some((e) => entryProject.get(e) === p) || known[look]?.includes(p.slug) || p.tech.some((t) => { const has = plain(t); return has === look || (look === 'x86-64' && has === 'assembly'); }));
    if (!projects.length) continue;
    const id = 'skill-' + look.replace(/[^a-z0-9]+/g, '-');
    evidence[id] = { name, projects, entries: [...entryProject].filter(([, p]) => projects.includes(p)).map(([e]) => e) };
    mark(block, from, name, id);
  }
}

/** The marks in the order they are read, for the moment the pen goes over them. */
export const order = [...ranges].sort((a, b) => a.block - b.block || a.from - b.from).map((r) => r.id);

export const blocks: Block[] = placed.map(({ raw, top, ...block }) => {
  let at = 0;
  const own = ranges.filter((r) => r.block === block.key).sort((a, b) => a.from - b.from);
  const lines = raw.lines.map((line) => {
    const pieces: Piece[] = [];
    for (const run of line.runs) {
      let from = at;
      const end = at + run.text.length;
      const cuts = own.flatMap((r) => [r.from, r.to]).filter((c) => c > from && c < end).sort((a, b) => a - b);
      for (const to of [...cuts, end]) {
        pieces.push({ ...run, text: run.text.slice(from - at, to - at), mark: own.find((r) => r.from <= from && to <= r.to)?.id });
        from = to;
      }
      at = end;
    }
    at += 1; // the space between two lines
    return { ...line, y: line.y + top, pieces };
  });
  return { ...block, lines };
});
export const pageCount = cv.pages.length;
export const sizes = [...new Set(blocks.flatMap((b) => b.lines.map((l) => Math.round(l.size))))].sort((a, b) => b - a);

/** What the sheet lets a proof do to it. */
export type Sheet = { ink: string | null; setInk: (ink: string | null) => void; width: number; setWidth: (width: number) => void; replay: () => void; contrast: [text: number, links: number] };
