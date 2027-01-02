import { frontMatter, parseMarkdown, plain, plainText, wikiLinks } from './markdown.ts';
import type { Block, Inline } from './markdown.ts';
import { paintingOf } from './paintbox.ts';

/**
 * The Garden: a Markdown file for each note (content/garden/<name>.md), and one for the room itself
 * (content/garden.json): its phases of growth, its kinds of notes, its topics, its stamps, the sections of its
 * front page, and its words. A note starts with a short header; only title and planted are required:
 *
 *   ---
 *   title: Debugging is a differential diagnosis
 *   kind: essay              (one of the room's kinds; the first that is called "note" if left out)
 *   stage: budding           (one of its phases; the first if left out)
 *   topics: [Medicine, Systems]
 *   stamps: [exam-week]      (rubber stamps, by their ids)
 *   planted: 2026-12-02
 *   tended: 2026-12-16       (the last time you worked on it; else the newest "grew", else planted)
 *   summary: One line for the index (else the start of the note).
 *   sure: How sure I am, and what it rests on.
 *   cover: /garden/covers/debugging--a1b2c.webp   (else public/garden/covers/<name>.*, else a painted bed)
 *   preview: /garden/previews/debugging--a1b2c.jpg (its picture where its link is shared, drawn whole)
 *   colour: #3f7a4a          (its own light: its links, its marks, its sketch)
 *   icon: carrot             (a small painting at its title: one of the Paintbox's, paintbox.ts)
 *   paper: ruled             (what it is written on: plain, ruled, squared or dotted)
 *   grew:
 *     - 2026-12-16 budding: Added the three habits
 *     - 2026-12-09: Linked the pathology note
 *   ---
 *
 * Plain TypeScript, shared by the site, the back office, the server and the content check.
 */

/** A phase of growth. The room lists them from the youngest to the oldest. */
export type Stage = { /** In the notes' headers. It never changes. */ id: string; name: string; /** On the button that shows them all. */ many: string; words: string; /** Its drawing: one of PLANTS (site/garden/Plants.tsx), or an outline of points. */ plant: string; colour?: string; /** How its stamp is inked. */ ink: Ink };
export const INKS = ['dashed', 'soft', 'full'] as const;
export type Ink = (typeof INKS)[number];
export type Kind = { id: string; name: string; many: string; words?: string };
export type Topic = { id: string; name: string; words?: string };
/** A rubber stamp, to press on any note. */
export type Stamp = { id: string; words: string; /** What it means, for whoever points at it. */ means?: string; colour: string; shape: StampShape; /** An emoji over its words. */ mark?: string };
export const STAMP_SHAPES = ['box', 'oval', 'round', 'seal', 'ticket'] as const;
export type StampShape = (typeof STAMP_SHAPES)[number];
export const LOOKS = ['cards', 'list', 'shelf', 'slips', /* no notes, but the year's bed: */ 'year'] as const;
export type Look = (typeof LOOKS)[number];
/** A section of the front page: notes chosen by hand, or all those that fit. The one called "all" is every note, and is always there. */
export type Section = { id: string; name: string; line?: string; /** Its name is not written over it. */ quiet?: boolean; /** The small painting at its name; empty for none. */ icon?: string; look: Look; notes?: string[]; of?: Fits; most?: number };
export type Fits = { kind?: string; stage?: string; topic?: string; stamp?: string };
export const PAPERS = ['plain', 'ruled', 'squared', 'dotted'] as const;
export type Paper = (typeof PAPERS)[number];
/** The small words around a note. */
export type SmallWords = Record<'sure' | 'inside' | 'grown' | 'stages' | 'links' | 'rooted' | 'alone' | 'empty' | 'drawing', string> & /** At the watering can (water.ts); without the first there is none. */ { water?: string; watered?: string };
/** The Now page, as it was written on a day: Markdown. */
export type Letter = { date: string; text: string };
/** What stands at the headings around a note until something else is chosen. */
export const USUAL_ICONS = { grown: 'flowerpot', stages: '', links: 'carrot' };
/** The sections of the front page take these in turn; the one with every note has the watering can. */
const IN_TURN = ['tulip', 'mushroom', 'fir', 'butterfly', 'snail', 'bee', 'pumpkin', 'robin'];
export const usualIcon = (section: Section, at: number) => (section.id === 'all' ? 'watering-can' : IN_TURN[at % IN_TURN.length]);
export type GardenRoom = {
  eyebrow: string; title: string; lead: string;
  now: { updated: string; /** The Library's shelf whose books come with it (its id), if any do. */ reading: string; items: { label: string; text: string }[]; /** The page at /now: it is there once something is written on it. What was written before is kept. */ letters?: Letter[]; /** Where I am, and what the page is, in a line each. */ place?: string; about?: string };
  stages: Stage[]; kinds: Kind[]; topics: Topic[]; stamps: Stamp[]; sections: Section[]; words: SmallWords;
  /** The small paintings at the headings around a note, where they are not the usual ones; empty for none. */ icons?: Partial<Record<keyof typeof USUAL_ICONS, string>>;
};
/** The Now page's words, the last written first. */
export const lettersOf = ({ letters = [] }: GardenRoom['now']): Letter[] => [...letters].sort((a, b) => b.date.localeCompare(a.date));
/** How some words begin: their first paragraph, cut at a word if it is long. */
export function openingOf(blocks: Block[]) {
  const first = blocks.find(({ kind }) => kind === 'paragraph'), words = first?.kind === 'paragraph' ? first.lines.map(plain).join(' ') : '';
  return words.length > 170 ? words.slice(0, 170).replace(/\s+\S*$/, '') + '…' : words;
}
/** A garden like the first one, for whoever has none (the tests). */
export const plainRoom: GardenRoom = {
  eyebrow: 'Growing thoughts', title: 'The Garden', lead: 'Notes.', now: { updated: '', reading: 'reading', items: [] },
  stages: [
    { id: 'seedling', name: 'Seedling', many: 'Seedlings', words: 'Rough and just planted', plant: 'sprout', ink: 'dashed' },
    { id: 'budding', name: 'Budding', many: 'Budding', words: 'Cleaned up, still growing', plant: 'bud', ink: 'soft' },
    { id: 'evergreen', name: 'Evergreen', many: 'Evergreens', words: 'Settled, but still tended', plant: 'tree', ink: 'full' },
  ],
  kinds: [{ id: 'essay', name: 'Essay', many: 'Essays' }, { id: 'note', name: 'Note', many: 'Notes' }, { id: 'log', name: 'Log', many: 'Logs' }, { id: 'trail', name: 'Trail', many: 'Trails' }],
  topics: [], stamps: [], sections: [{ id: 'all', name: 'Recently tended', look: 'list' }],
  words: { sure: 'How sure I am', inside: 'In this note', grown: 'How it has grown', stages: 'Growth stages', links: 'Notes that link here', rooted: 'Where this idea is rooted elsewhere in the garden.', alone: 'Nothing links here yet. It’s a young part of the garden.', empty: 'Nothing growing here yet.', drawing: 'a drawing is coming' },
};

export type Growth = { date: string; stage?: Stage; text: string };
export type GardenNote = {
  slug: string;
  title: string;
  kind: Kind;
  stage: Stage;
  topics: Topic[];
  stamps: Stamp[];
  planted: string;
  tended: string;
  summary: string;
  sure?: string;
  colour?: string;
  icon?: string;
  paper: Paper;
  grew: Growth[];
  blocks: Block[];
  minutes: number;
  cover?: string;
  preview?: string;
  backlinks: { slug: string; title: string; kind: Kind; stage: Stage; context: Inline[]; target: string }[];
};
export type LinkTarget = { href: string; title: string; note?: GardenNote; book?: true };

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
export const validDate = (value: string) => datePattern.test(value) && !Number.isNaN(Date.parse(value + 'T00:00:00Z'));
/** Words folded for matching a [[link]] to a title: no case, accents or punctuation, one Arabic alef. */
export const foldTitle = (text: string) =>
  text.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627').replace(/\u0629/g, '\u0647').replace(/\u0649/g, '\u064A').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** A topic's address, from however it is written in a header. */
export const topicSlug = (name: string) => foldTitle(name).replace(/ /g, '-');

/** "2026-12-16" as "16 December 2026". */
export function longDate(date: string) {
  return new Date(date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/** One note as it is written, for a form: what its header says, and its words. */
export type NoteDraft = {
  title: string; kind: string; stage: string; topics: string[]; stamps: string[]; planted: string; tended: string; summary: string; sure: string; cover: string; preview: string; colour: string; icon: string; paper: string;
  grew: { date: string; stage: string; text: string }[]; /** The note itself, in Markdown. */ body: string; /** Lines of the header that mean nothing here, kept as they are. */ other: Record<string, string | string[] | boolean>;
};
const WORDS = ['title', 'kind', 'stage', 'planted', 'tended', 'summary', 'sure', 'cover', 'preview', 'colour', 'icon', 'paper'] as const;
const GREW = /^(\d{4}-\d{2}-\d{2})(?:\s+([a-z][a-z0-9-]*))?\s*[:—–-]\s*(.+)$/;
export function readNote(source: string): { draft: NoteDraft; problems: string[] } {
  const { fields, body } = frontMatter(source), { topics, stamps, grew, ...other } = fields, problems: string[] = [], list = (value: typeof topics) => (Array.isArray(value) ? value : typeof value === 'string' && value ? [value] : []);
  const words = Object.fromEntries(WORDS.map((key) => { const value = other[key]; delete other[key]; return [key, typeof value === 'string' ? value : value === true || value === false ? String(value) : '']; })) as Record<(typeof WORDS)[number], string>;
  const growth = list(grew).flatMap((line) => { const m = GREW.exec(line); if (!m || !validDate(m[1])) { problems.push('each "grew" line is "- 2026-12-16 budding: what changed", not: ' + line); return []; } return [{ date: m[1], stage: m[2] ?? '', text: m[3].trim() }]; });
  return { draft: { ...words, topics: list(topics), stamps: list(stamps), grew: growth, body: body.replace(/^\n+/, ''), other }, problems };
}
/** (A value that would be read as something else is put in quotes.) */
const said = (value: string) => { const one = value.replace(/\s+/g, ' ').trim(); return /^\[.*\]$|^(true|false)$|^(["']).*\2$/.test(one) ? '"' + one + '"' : one; };
/** The same note as a file. What is empty is left out. */
export function writeNote({ body, topics, stamps, grew, other, ...words }: NoteDraft): string {
  const lines: string[] = [], line = (key: (typeof WORDS)[number], always = false) => { if (always || words[key].trim()) lines.push((key + ': ' + said(words[key])).trimEnd()); };
  line('title', true); line('kind'); line('stage');
  if (topics.length) lines.push('topics: [' + topics.map(said).join(', ') + ']');
  if (stamps.length) lines.push('stamps: [' + stamps.join(', ') + ']');
  line('planted', true); line('tended'); line('summary'); line('sure'); line('cover'); line('preview'); line('colour'); line('icon'); line('paper');
  for (const [key, value] of Object.entries(other)) if (Array.isArray(value)) lines.push(key + ':', ...value.map((item) => '  - ' + item)); else lines.push(key + ': ' + (typeof value === 'string' ? said(value) : value));
  if (grew.length) lines.push('grew:', ...grew.map(({ date, stage, text }) => '  - ' + date + (stage && ' ' + stage) + ': ' + text.replace(/\s+/g, ' ').trim()));
  return '---\n' + lines.join('\n') + '\n---\n\n' + body.replace(/^\n+/, '').replace(/\s*$/, '\n');
}
export const titleOfNote = (source: string) => { try { return readNote(source).draft.title; } catch { return ''; } };

const PICTURE = /^\/garden\/(covers|previews)\/[\w.-]+\.(webp|png|jpe?g|gif|svg|avif)$/, COLOUR = /^#[0-9a-f]{6}$/i;
/** Everything that is wrong with a note, in words. */
export function noteFaults({ title, kind, stage, stamps, planted, tended, grew, cover, preview, colour, icon, paper }: NoteDraft, room: GardenRoom): string[] {
  const faults: string[] = [], one = (all: { id: string }[]) => all.map(({ id }) => id).join(', ');
  if (!title.trim()) faults.push('a title is needed (title: …)');
  if (kind && !room.kinds.some(({ id }) => id === kind)) faults.push(`kind is one of ${one(room.kinds)}, not "${kind}"`);
  if (stage && !room.stages.some(({ id }) => id === stage)) faults.push(`stage is one of ${one(room.stages)}, not "${stage}"`);
  for (const id of stamps) if (!room.stamps.some((stamp) => stamp.id === id)) faults.push(`there is no stamp "${id}"`);
  if (!validDate(planted)) faults.push('planted needs a date such as 2026-12-18');
  for (const entry of grew) if (!validDate(entry.date) || !entry.text.trim()) faults.push('each step of its growth needs a day and some words'); else if (entry.stage && !room.stages.some(({ id }) => id === entry.stage)) faults.push(`it grew into "${entry.stage}", which is no stage`);
  if (tended && !validDate(tended)) faults.push('tended needs a date such as 2026-12-18');
  else if (tended && validDate(planted) && tended < planted) faults.push('tended is before planted');
  if (cover && !PICTURE.test(cover)) faults.push('its cover is a picture in /garden/covers');
  if (preview && !/^\/garden\/previews\/[\w.-]+\.(png|jpe?g)$/.test(preview)) faults.push('its preview is a .png or .jpg in /garden/previews');
  if (colour && !COLOUR.test(colour)) faults.push('its colour is written #3f7a4a');
  if (icon && !paintingOf(icon)) faults.push(`there is no icon "${icon}" in the Paintbox`);
  if (paper && !(PAPERS as readonly string[]).includes(paper)) faults.push('paper is ' + PAPERS.join(', '));
  return [...new Set(faults)];
}
const ID = /^[a-z][a-z0-9-]*$/;
/** Everything that is wrong with the room, in words. */
export function gardenFaults(room: GardenRoom): string[] {
  const faults: string[] = [], filled = (value: unknown) => typeof value === 'string' && !!value.trim();
  if (!room || !['stages', 'kinds', 'topics', 'stamps', 'sections'].every((key) => Array.isArray(room[key as 'stages']))) return ['The Garden needs its stages, kinds, topics, stamps and sections'];
  if (!filled(room.title) || !filled(room.lead)) faults.push('The page needs its title, and the words under it');
  if (!room.now || !Array.isArray(room.now.items) || !room.now.items.every(({ label, text }) => filled(label) && filled(text))) faults.push('Every line of the Now card needs a word before it, and what it is');
  if (room.now?.updated && !validDate(room.now.updated)) faults.push('The Now card was updated on a day such as 2026-12-18');
  const letters = room.now?.letters ?? [];
  if (!Array.isArray(letters) || !letters.every(({ date, text }) => typeof date === 'string' && validDate(date) && filled(text))) faults.push('The Now page needs its words, and the day they were written');
  else if (new Set(letters.map(({ date }) => date)).size < letters.length) faults.push('Two Now pages were written on the same day');
  for (const [key, one, any] of [['stages', 'phase', true], ['kinds', 'kind of note', true], ['topics', 'topic', false], ['stamps', 'stamp', false], ['sections', 'section', true]] as const) {
    const all: { id: string; name?: string; words?: string }[] = room[key];
    if (any && !all.length) faults.push(`The Garden needs at least one ${one}`);
    if (new Set(all.map(({ id }) => id)).size < all.length) faults.push(`Two of the ${key} have the same id`);
    // (A topic may be Arabic, and so may its address.)
    for (const { id, name, words } of all) { if (key === 'topics' ? topicSlug(id) !== id || !id : !ID.test(id)) faults.push(`“${id}” can’t be the id of a ${one}`); if (!filled(key === 'stamps' ? words : name)) faults.push(`A ${one} has no name`); }
  }
  for (const { name, many, plant, ink, colour } of room.stages) if (!filled(many) || !filled(plant) || !INKS.includes(ink) || (colour !== undefined && !COLOUR.test(colour))) faults.push(`The phase ${name} needs its plural, its plant and its ink`);
  for (const { name, many } of room.kinds) if (!filled(many)) faults.push(`The kind ${name} needs its plural`);
  for (const { name } of room.topics) if (/[,[\]]/.test(name)) faults.push(`The topic ${name}: no commas or brackets in it`);
  for (const { words, colour, shape } of room.stamps) if (!COLOUR.test(colour) || !STAMP_SHAPES.includes(shape)) faults.push(`The stamp ${words} needs its colour and its shape`);
  for (const icon of Object.values(room.icons ?? {})) if (icon && !paintingOf(icon)) faults.push(`There is no icon “${icon}” in the Paintbox`);
  for (const { id, name, look, notes, of, most, icon } of room.sections) {
    if (icon && !paintingOf(icon)) faults.push(`The section ${name}: there is no icon “${icon}” in the Paintbox`);
    if (!LOOKS.includes(look) || (id === 'all' && look === 'year')) faults.push(`The section ${name} looks like nothing there is`);
    if ((notes !== undefined && !Array.isArray(notes)) || (most !== undefined && !(Number.isInteger(most) && most > 0))) faults.push(`The section ${name}: its notes are a list, and how many a number`);
    for (const [key, from] of [['kind', room.kinds], ['stage', room.stages], ['stamp', room.stamps]] as const) if (of?.[key] && !from.some(({ id }) => id === of[key])) faults.push(`The section ${name} asks for a ${key} there isn’t`);
  }
  if (room.sections.filter(({ id }) => id === 'all').length !== 1) faults.push('The section with every note (its id is “all”) has to be there, once');
  for (const key of Object.keys(plainRoom.words) as (keyof SmallWords)[]) if (typeof room.words?.[key] !== 'string') faults.push('The small words of a note are missing: ' + key);
  return [...new Set(faults)];
}

export function buildGarden(
  sources: Record<string, string>,
  { covers = {}, books = [], room = plainRoom }: { covers?: Record<string, string>; books?: { slug: string; title: string }[]; room?: GardenRoom } = {},
) {
  const problems: string[] = [];
  const warnings: string[] = [];
  const notes: GardenNote[] = [];
  const by = <T extends { id: string }>(all: T[], id: string) => all.find((one) => one.id === id);
  for (const [slug, source] of Object.entries(sources)) {
    const where = 'content/garden/' + slug + '.md: ';
    let read: ReturnType<typeof readNote>;
    try { read = readNote(source); } catch (error) { problems.push(where + (error as Error).message); continue; }
    const { draft } = read;
    problems.push(...[...read.problems, ...noteFaults(draft, room)].map((words) => where + words));
    for (const key of Object.keys(draft.other)) warnings.push(where + '"' + key + '" means nothing in a header');
    const grew: Growth[] = draft.grew.map(({ date, stage, text }) => ({ date, stage: by(room.stages, stage), text })).sort((a, b) => b.date.localeCompare(a.date));
    const blocks = parseMarkdown(draft.body);
    const words = plainText(blocks);
    if (!words.trim()) warnings.push(where + 'the note has no words yet');
    notes.push({
      slug,
      title: draft.title || slug,
      kind: by(room.kinds, draft.kind) ?? by(room.kinds, 'note') ?? room.kinds[0],
      stage: by(room.stages, draft.stage) ?? room.stages[0],
      // (One that the room does not know is there all the same, under the name it has here.)
      topics: draft.topics.map((name) => { const id = topicSlug(name); return by(room.topics, id) ?? { id, name }; }),
      stamps: draft.stamps.flatMap((id) => by(room.stamps, id) ?? []),
      planted: draft.planted,
      tended: draft.tended || grew[0]?.date || draft.planted,
      summary: draft.summary || openingOf(blocks),
      sure: draft.sure || undefined,
      colour: draft.colour || undefined,
      icon: draft.icon || undefined,
      paper: (draft.paper || 'plain') as Paper,
      grew,
      blocks,
      minutes: Math.max(1, Math.round(words.split(/\s+/).filter(Boolean).length / 220)),
      cover: draft.cover || covers[slug],
      preview: draft.preview || undefined,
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
  // The topics that have notes: in the room's order, then those it does not know, by name.
  const used = new Map(notes.flatMap((note) => note.topics.map((topic) => [topic.id, topic] as const)));
  const topics = [...room.topics.flatMap(({ id }) => used.get(id) ?? []), ...[...used.values()].filter(({ id }) => !by(room.topics, id)).sort((a, b) => a.name.localeCompare(b.name))];
  return { room, notes, topics, resolve, bookMentions, problems, warnings };
}
export type Garden = ReturnType<typeof buildGarden>;
/** Whether a note is one of these. What is not asked for does not matter. */
export const fits = (note: GardenNote, { kind, stage, topic, stamp }: Fits) => (!kind || note.kind.id === kind) && (!stage || note.stage.id === stage) && (!topic || note.topics.some(({ id }) => id === topic)) && (!stamp || note.stamps.some(({ id }) => id === stamp));
/** The notes of a section: those chosen by hand, in that order, or those that fit, the last tended first. */
export const notesOf = ({ notes, of, most }: Section, all: GardenNote[]) => (notes ? notes.flatMap((slug) => all.find((note) => note.slug === slug) ?? []) : all.filter((note) => fits(note, of ?? {}))).slice(0, most);
/** The pictures of its own that a note asks for, by name in public/garden (covers/…, images/…, previews/…). */
export function picturesOfNote(source: string | null): string[] {
  if (source === null) return [];
  try {
    const { draft } = readNote(source), inside = [...draft.body.matchAll(/^!\[[^\]\n]*\]\(([^()\s]+)/gm)].map(([, src]) => (src.startsWith('/') || /^(https?|demo):/.test(src) ? src : '/garden/images/' + src));
    return [...new Set([draft.cover, draft.preview, ...inside].flatMap((path) => (path.startsWith('/garden/') ? [path.slice('/garden/'.length)] : [])))];
  } catch { return []; }
}

/** Which of the four painted beds stands in for a note's drawing: always the same one for the same note. */
export const bedOf = (slug: string) => ([...slug].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7) % 4) + 1;
