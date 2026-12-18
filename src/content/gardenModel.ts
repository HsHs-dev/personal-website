import { frontMatter, parseMarkdown, plain, plainText, wikiLinks } from './markdown.ts';
import type { Block, Inline } from './markdown.ts';

/**
 * The Garden, from its Markdown files. Each note is content/garden/<name>.md: a short header, then the
 * note. Only title and planted are required:
 *
 *   ---
 *   title: Debugging is a differential diagnosis
 *   kind: essay              (essay, note, log or trail; note if left out)
 *   stage: budding           (seedling, budding or evergreen; seedling if left out)
 *   topics: [Medicine, Systems]
 *   planted: 2026-12-02
 *   tended: 2026-12-16       (the last time you worked on it; planted if left out)
 *   summary: One line for the index (else the start of the note).
 *   sure: How sure I am, and what it rests on.
 *   featured: true           (shown large at the top of the Garden)
 *   grew:
 *     - 2026-12-16 budding: Added the three habits
 *     - 2026-12-09: Linked the pathology note
 *   ---
 *
 * Plain TypeScript, shared by the site and the content check.
 */

export const stages = ['seedling', 'budding', 'evergreen'] as const;
export const kinds = ['essay', 'note', 'log', 'trail'] as const;
export type Stage = (typeof stages)[number];
export type Kind = (typeof kinds)[number];
export const stageNames: Record<Stage, string> = { seedling: 'Seedling', budding: 'Budding', evergreen: 'Evergreen' };
export const stageWords: Record<Stage, string> = { seedling: 'Rough and just planted', budding: 'Cleaned up, still growing', evergreen: 'Settled, but still tended' };
export const kindNames: Record<Kind, [string, string]> = { essay: ['Essay', 'Essays'], note: ['Note', 'Notes'], log: ['Log', 'Logs'], trail: ['Trail', 'Trails'] };

export type Growth = { date: string; stage?: Stage; text: string };
export type Topic = { name: string; slug: string };
export type GardenNote = {
  slug: string;
  title: string;
  kind: Kind;
  stage: Stage;
  topics: Topic[];
  planted: string;
  tended: string;
  summary: string;
  sure?: string;
  featured: boolean;
  grew: Growth[];
  blocks: Block[];
  minutes: number;
  cover?: string;
  backlinks: { slug: string; title: string; kind: Kind; stage: Stage; context: Inline[]; target: string }[];
};
export type LinkTarget = { href: string; title: string; note?: GardenNote; book?: true };

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (value: string) => datePattern.test(value) && !Number.isNaN(Date.parse(value + 'T00:00:00Z'));
/** Words folded for matching a [[link]] to a title: no case, accents or punctuation, one Arabic alef. */
export const foldTitle = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const topicSlug = (name: string) => foldTitle(name).replace(/ /g, '-');

/** "2026-12-16" as "16 December 2026". */
export function longDate(date: string) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function buildGarden(
  sources: Record<string, string>,
  { covers = {}, books = [] }: { covers?: Record<string, string>; books?: { slug: string; title: string }[] } = {},
) {
  const problems: string[] = [];
  const warnings: string[] = [];
  const notes: GardenNote[] = [];
  for (const [slug, source] of Object.entries(sources)) {
    const where = 'content/garden/' + slug + '.md: ';
    let fields: Record<string, string | string[] | boolean>, body: string;
    try {
      ({ fields, body } = frontMatter(source));
    } catch (error) {
      problems.push(where + (error as Error).message);
      continue;
    }
    const text = (key: string) => (typeof fields[key] === 'string' ? (fields[key] as string) : undefined);
    const title = text('title');
    if (!title) problems.push(where + 'a title is needed (title: …)');
    const kind = (text('kind') ?? 'note') as Kind;
    if (!kinds.includes(kind)) problems.push(where + 'kind is essay, note, log or trail, not "' + kind + '"');
    const stage = (text('stage') ?? 'seedling') as Stage;
    if (!stages.includes(stage)) problems.push(where + 'stage is seedling, budding or evergreen, not "' + stage + '"');
    const planted = text('planted') ?? '';
    if (!validDate(planted)) problems.push(where + 'planted needs a date such as 2026-12-18');
    const grew: Growth[] = [];
    for (const line of Array.isArray(fields.grew) ? fields.grew : []) {
      const m = /^(\d{4}-\d{2}-\d{2})(?:\s+(seedling|budding|evergreen))?\s*[:—–-]\s*(.+)$/.exec(line);
      if (!m || !validDate(m[1])) problems.push(where + 'each "grew" line is "- 2026-12-16 budding: what changed", not: ' + line);
      else grew.push({ date: m[1], stage: m[2] as Stage | undefined, text: m[3].trim() });
    }
    grew.sort((a, b) => b.date.localeCompare(a.date));
    const tended = text('tended') ?? grew[0]?.date ?? planted;
    if (!validDate(tended)) problems.push(where + 'tended needs a date such as 2026-12-18');
    else if (validDate(planted) && tended < planted) problems.push(where + 'tended is before planted');
    const topicNames = Array.isArray(fields.topics) ? fields.topics : typeof fields.topics === 'string' ? [fields.topics] : [];
    const blocks = parseMarkdown(body);
    const words = plainText(blocks);
    if (!words.trim()) warnings.push(where + 'the note has no words yet');
    const firstParagraph = blocks.find((b) => b.kind === 'paragraph');
    const opening = firstParagraph && firstParagraph.kind === 'paragraph' ? firstParagraph.lines.map(plain).join(' ') : '';
    const summary = text('summary') ?? (opening.length > 170 ? opening.slice(0, 170).replace(/\s+\S*$/, '') + '…' : opening);
    notes.push({
      slug,
      title: title ?? slug,
      kind: kinds.includes(kind) ? kind : 'note',
      stage: stages.includes(stage) ? stage : 'seedling',
      topics: topicNames.map((name) => ({ name, slug: topicSlug(name) })),
      planted,
      tended,
      summary,
      sure: text('sure'),
      featured: fields.featured === true,
      grew,
      blocks,
      minutes: Math.max(1, Math.round(words.split(/\s+/).filter(Boolean).length / 220)),
      cover: covers[slug],
      backlinks: [],
    });
  }
  for (const name of Object.keys(covers)) if (!notes.some((note) => note.slug === name)) warnings.push('public/garden/covers: "' + name + '" is not the name of a note, so its drawing is not shown');

  // [[Links]]: to a note by its file name or title, else to a book in the Library.
  const byTitle = new Map(notes.map((note) => [foldTitle(note.title), note]));
  const bySlug = new Map(notes.map((note) => [note.slug, note]));
  const booksByTitle = new Map(books.map((book) => [foldTitle(book.title), book]));
  const booksBySlug = new Map(books.map((book) => [book.slug, book]));
  const resolve = (target: string): LinkTarget | undefined => {
    const note = bySlug.get(target) ?? byTitle.get(foldTitle(target));
    if (note) return { href: '/garden/' + note.slug, title: note.title, note };
    const book = booksBySlug.get(target) ?? booksByTitle.get(foldTitle(target));
    if (book) return { href: '/library/' + book.slug, title: book.title, book: true };
    return undefined;
  };
  const bookMentions = new Map<string, { slug: string; title: string; context: Inline[]; target: string }[]>();
  for (const note of notes) {
    const seen = new Set<string>();
    for (const { target, context } of wikiLinks(note.blocks)) {
      const found = resolve(target);
      if (!found) {
        warnings.push('content/garden/' + note.slug + '.md: [[' + target + ']] is not a note or a book yet (it shows as not planted yet)');
        continue;
      }
      const key = found.href;
      if (seen.has(key) || found.note === note) continue;
      seen.add(key);
      if (found.note) found.note.backlinks.push({ slug: note.slug, title: note.title, kind: note.kind, stage: note.stage, context, target });
      else {
        const slug = found.href.slice('/library/'.length);
        bookMentions.set(slug, [...(bookMentions.get(slug) ?? []), { slug: note.slug, title: note.title, context, target }]);
      }
    }
  }
  // Newest work first.
  notes.sort((a, b) => b.tended.localeCompare(a.tended) || a.title.localeCompare(b.title));
  const topics: Topic[] = [];
  for (const note of notes) for (const topic of note.topics) if (!topics.some((t) => t.slug === topic.slug)) topics.push(topic);
  topics.sort((a, b) => a.name.localeCompare(b.name));
  return { notes, topics, resolve, bookMentions, problems, warnings };
}

/**
 * The "Now" card: content/now.md, one "Label: what" per line, under an "updated: 2026-12-18" line.
 * (What you are reading comes from the Library by itself.)
 */
export function parseNow(source: string | undefined) {
  const lines = (source ?? '').replaceAll('\r\n', '\n').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  let updated: string | undefined;
  const items: { label: string; text: string }[] = [];
  for (const line of lines) {
    const m = /^([^:]{1,24}):\s*(.+)$/.exec(line);
    if (!m) continue;
    if (m[1].toLowerCase() === 'updated') updated = m[2];
    else items.push({ label: m[1], text: m[2] });
  }
  return { updated, items };
}

/** A note's stand-in drawing until a real one is drawn: two lines of hills and three dots, the same for a
 *  note every time (seeded by its name). Drawn on 520x220. Used by its cover and its link preview. */
export function sketch(slug: string) {
  let seed = 0;
  for (const char of slug) seed = (seed * 31 + char.charCodeAt(0)) >>> 0;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const line = (y: number) => {
    let d = 'M20 ' + y, x = 20;
    while (x < 500) { x += 40 + random() * 50; y = Math.max(40, Math.min(190, y + (random() - 0.5) * 90)); d += 'H' + x.toFixed(0) + 'V' + y.toFixed(0); }
    return d;
  };
  const lines = [line(170), line(120)];
  const dots = Array.from({ length: 3 }, () => [80 + random() * 360, 50 + random() * 120]);
  return { lines, dots };
}
