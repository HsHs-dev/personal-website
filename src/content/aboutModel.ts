import { parseMarkdown, plainText } from './markdown.ts';
import type { Block } from './markdown.ts';

/**
 * The About room, from its one file, content/about.md:
 *
 *   # Hi, I’m Hassan.                 the greeting, and a line or two under it
 *
 *   ## 2003: Najran                   a stop on the path: its year and its name. Its outline follows from its
 *                                     place, or is chosen: "## 2003: Najran {star}". One drawn by hand (in the
 *                                     back office) stands there as its points: "{-20,14 0,-25 20,14; -9,2 9,2}"
 *
 *   🎮 A game controller              its keepsakes, one a line, straight under the heading: an emoji (drawn
 *   :desk-lamp: A reading lamp        in the notebook's ink), a drawing by its OpenMoji name, a picture of my
 *   camel.png My uncle’s camel        own from public/about/keepsakes, or a handwritten note, crossed out or
 *   ~~done in 2 years~~               not ("done in 2 years"). Several emoji alone on a line are fine too.
 *
 *   The story, in the Garden's Markdown.
 *
 *   ## Where to next?                 last, with no year: the X that the path runs on to
 *
 * It is read in two steps. `readDraft` gives what is written, as the back office's form edits it, and
 * `writeDraft` puts that back into the same words. `finish` finds the drawings and says what is missing.
 * Plain TypeScript, shared by the site's build (scripts/about.ts), the content check, the back office and
 * the server that publishes what is written there (server/rooms.ts).
 */

/** The outlines a stop can have on the path (drawn in src/site/about/ink.ts). */
export const SHAPES = ['flag', 'dome', 'circle', 'triangle', 'square', 'diamond', 'star', 'heart', 'house', 'cloud', 'x'] as const;
export type Shape = (typeof SHAPES)[number];
/** The outline of a stop that has none chosen: a flag where the path starts, an X where it goes on, and turns in between. */
export const shapeAt = (i: number, stops: number): Shape => (i === stops - 1 ? 'x' : SHAPES[i && 1 + ((i - 1) % 5)]);

/** An outline drawn by hand: its strokes, as points around the middle of the stop. */
export type Drawn = [x: number, y: number][][];
export type Outline = Shape | Drawn;
/** An outline as it is written after a stop's name: one of the names, or the points of a drawing. */
export function readOutline(text: string): Outline | undefined {
  if (!/\d/.test(text)) return SHAPES.find((name) => name === text);
  const strokes = text.split(';').map((stroke) => stroke.trim().split(/\s+/).map((point) => /^-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?$/.test(point) ? point.split(',').map(Number) as [number, number] : null));
  // (Never larger than its place on the path, nor so fine that the pen has to follow it for long.)
  const fits = strokes.length <= 20 && strokes.flat().length <= 400 && strokes.every((stroke) => stroke.length > 1 && stroke.every((point) => point && point.every((n) => Math.abs(n) <= 60)));
  return fits ? strokes as Drawn : undefined;
}
export const writeOutline = (strokes: Drawn) => strokes.map((stroke) => stroke.map((point) => point.join(',')).join(' ')).join('; ');

/** A drawing beside a story, or a little handwritten note. */
export type Keepsake = { art: string; label: string } | { note: string; label: string; crossed: boolean };
export type Stop = { year?: string; place: string; shape: Outline; keepsakes: Keepsake[]; story: Block[] };
export type About = { greeting: string; intro: string; stops: Stop[] };

/** The same, as it is written: `what` is the emoji, the drawing's name, the file, or the note's words. */
export type KeepsakeDraft = { kind: 'emoji' | 'name' | 'file' | 'note' | 'crossed'; what: string; label: string; line?: number };
export type StopDraft = { year: string; place: string; shape?: string; keepsakes: KeepsakeDraft[]; story: string; line?: number };
export type AboutDraft = { greeting: string; intro: string; stops: StopDraft[] };
/** Something wrong: in which stop (none: at the top), on which line of the file, and what. */
export type Fault = { stop?: number; line?: number; words: string };

/** What a drawing is called, and its address: for an emoji, for a name in colons, or for a file of my own. */
export type FindArt = (what: Pick<KeepsakeDraft, 'kind' | 'what'>) => { src: string; name: string } | undefined;

const isEmoji = (text: string) => /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u.test(text);
/** A line's letters as people count them: an emoji may be many characters. */
const letters = (text: string) => Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text), ({ segment }) => segment);
/** A label longer than this is a story that begins with an emoji. */
export const LONGEST_LABEL = 60;
const NONE = '(no keepsakes)';

/** One line under a heading, as keepsakes; undefined when it is something else. */
function keepsakesIn(text: string, line: number): KeepsakeDraft[] | undefined {
  const label = (rest: string) => rest.replace(/^[\s:–—-]+/, '').trim();
  const crossed = /^~~(.+)~~$/.exec(text), note = /^["“](.+)["”]$/.exec(text);
  if (crossed ?? note) return [{ kind: crossed ? 'crossed' : 'note', what: (crossed ?? note)![1].trim(), label: '', line }];
  const file = /^([\w.-]+\.(?:png|jpe?g|webp|svg|gif))(?:\s+(.*))?$/i.exec(text);
  if (file) return [{ kind: 'file', what: file[1], label: label(file[2] ?? ''), line }];
  const named = /^:([a-z0-9-]+):(.*)$/.exec(text);
  if (named) return [{ kind: 'name', what: named[1], label: label(named[2]), line }];
  if (!isEmoji(text)) return undefined;
  const parts = letters(text);
  if (parts.every((part) => !part.trim() || isEmoji(part))) return parts.filter((part) => part.trim()).map((what) => ({ kind: 'emoji', what, label: '', line }));
  return [{ kind: 'emoji', what: parts[0], label: label(parts.slice(1).join('')), line }];
}

/** The file as it is written, and what could not be read in it. */
export function readDraft(source: string): { draft: AboutDraft; faults: Fault[] } {
  const faults: Fault[] = [];
  const parts: { heading: string; line: number; body: { text: string; line: number }[] }[] = [{ heading: '', line: 0, body: [] }];
  source.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').split('\n').forEach((text, line) => {
    const heading = /^##\s+(.*?)\s*#*$/.exec(text);
    if (heading) parts.push({ heading: heading[1], line, body: [] });
    else parts.at(-1)!.body.push({ text: text.trim(), line });
  });
  const top = parts.shift()!.body.filter(({ text }) => text);
  const greeting = /^#\s+(.+)$/.exec(top[0]?.text ?? '')?.[1] ?? '';

  const stops = parts.map(({ heading, line, body }, stop): StopDraft => {
    const [, named, shape] = /^(.*?)\s*\{([^{}]*)\}$/.exec(heading) ?? ['', heading];
    const dated = /^(\d{4})\s*[:–—-]\s*(.+)$/.exec(named!);
    while (body.length && !body[0].text) body.shift();
    const gap = body.findIndex(({ text }) => !text), first = gap < 0 ? body : body.slice(0, gap);
    const none = first.length === 1 && first[0].text === NONE;
    const read = none ? [[]] : first.map((part) => keepsakesIn(part.text, part.line)), has = read.some(Boolean);
    if (has) read.forEach((found, i) => {
      if (!found) faults.push({ stop, line: first[i].line, words: 'the keepsakes and the story need an empty line between them' });
      else if (found.some(({ label }) => label.length > LONGEST_LABEL)) faults.push({ stop, line: first[i].line, words: 'that is long for the name of a drawing. If the story starts here, put an empty line before it' });
    });
    return { year: dated?.[1] ?? '', place: dated?.[2] ?? named!, ...(shape !== undefined && { shape: shape.trim() }), keepsakes: read.flatMap((found) => found ?? []), story: (has ? body.slice(first.length) : body).map(({ text }) => text).join('\n').trim(), line };
  });
  return { draft: { greeting, intro: top.slice(greeting ? 1 : 0).map(({ text }) => text).join(' '), stops }, faults };
}

/** The same words again: what `readDraft` read from a tidy file comes back letter for letter. */
export function writeDraft({ greeting, intro, stops }: AboutDraft): string {
  const flat = (text: string) => text.replace(/\s+/g, ' ').trim();
  const kept = ({ kind, what, label }: KeepsakeDraft) => {
    if (kind === 'crossed') return `~~${flat(what)}~~`;
    if (kind === 'note') return `"${flat(what)}"`;
    return flat((kind === 'name' ? `:${what}:` : what) + ' ' + label);
  };
  return [
    '# ' + flat(greeting), flat(intro),
    ...stops.flatMap(({ year, place, shape, keepsakes, story }) => {
      const words = story.split('\n').map((line) => line.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
      // (A story that begins with an emoji is not a keepsake.)
      const under = keepsakes.length ? keepsakes.map(kept).join('\n') : keepsakesIn(words.split('\n')[0], 0) ? NONE : '';
      return ['## ' + (year.trim() ? flat(year) + ': ' : '') + flat(place) + (shape ? ` {${shape}}` : ''), under, words];
    }),
  ].filter(Boolean).join('\n\n') + '\n';
}

/** The finished room, with its drawings found, and everything that is wrong or worth knowing. */
export function finish(draft: AboutDraft, find: FindArt): { about: About; faults: Fault[]; warnings: Fault[] } {
  const faults: Fault[] = [], warnings: Fault[] = [];
  if (!draft.greeting.trim()) faults.push({ line: 0, words: 'the file begins with the greeting, as "# Hi, I’m Hassan."' });
  if (draft.stops.length < 2) faults.push({ words: 'the path needs a stop with a year, and one after it with none' });
  const stops = draft.stops.map(({ year, place, shape, keepsakes, story, line }, stop): Stop => {
    const last = stop === draft.stops.length - 1, wrong = (words: string, at = line) => faults.push({ stop, line: at, words });
    if (!place.trim()) wrong('this stop has no name');
    if (year ? !/^\d{4}$/.test(year) : !last || /^\d/.test(place)) wrong('a stop is its year and its name, as "## 2003: Najran". Only the last one, where the path goes on, has no year');
    if (year && last) wrong('after the last year the path still goes on: end the file with a heading that has no year, as "## Where to next?"');
    const chosen = shape ? readOutline(shape) : undefined;
    if (shape && !chosen) wrong(/\d/.test(shape) ? 'its drawn outline cannot be read' : 'there is no outline called ' + shape + '. There are: ' + SHAPES.join(', '));
    const before = draft.stops[stop - 1]?.year;
    if (year && before && year < before) warnings.push({ stop, line, words: year + ' comes after ' + before });
    const found = keepsakes.flatMap((keepsake): Keepsake[] => {
      const { kind, what, label, line: at } = keepsake;
      if (kind === 'note' || kind === 'crossed') {
        if (!what.trim()) wrong('a note has no words', at);
        return [{ note: what, crossed: kind === 'crossed', label: `A note saying “${what}”${kind === 'crossed' ? ', crossed out' : ''}` }];
      }
      const art = find(keepsake);
      if (!art) wrong(kind === 'file' ? 'there is no ' + what + ' in public/about/keepsakes' : kind === 'name' ? 'OpenMoji has no drawing called ' + what + ' (their names: https://openmoji.org/library)' : 'there is no drawing of ' + what + ' in OpenMoji. Choose another', at);
      if (kind === 'file' && !label.trim()) wrong('say in a few words what ' + what + ' shows (for those who cannot see it)', at);
      return art ? [{ art: art.src, label: label.trim() || art.name }] : [];
    });
    if (/^#/m.test(story)) wrong('a story has no headings of its own: "## " is the next stop');
    if (/^!\[/m.test(story)) wrong('the story has no pictures; a small one can be a keepsake (camel.png My uncle’s camel)');
    const blocks = parseMarkdown(story), words = plainText(blocks);
    if (!words) wrong('"' + place + '" has no story yet');
    if (words.length > 700) warnings.push({ stop, line, words: 'the story of "' + place + '" is long (' + words.length + ' letters): on a phone it may not fit the screen in one piece' });
    return { ...(year && { year }), place, shape: chosen ?? shapeAt(stop, draft.stops.length), keepsakes: found, story: blocks };
  });
  return { about: { greeting: draft.greeting, intro: draft.intro, stops }, faults, warnings };
}

/** The room from its file; each problem says its line. */
export function parseAbout(source: string, find: FindArt): About & { problems: string[]; warnings: string[] } {
  const { draft, faults: unread } = readDraft(source), { about, faults, warnings } = finish(draft, find);
  const told = ({ line, words }: Fault) => 'content/about.md' + (line === undefined ? '' : ', line ' + (line + 1)) + ': ' + words;
  return { ...about, problems: [...unread, ...faults].sort((a, b) => (a.line ?? Infinity) - (b.line ?? Infinity)).map(told), warnings: warnings.map(told) };
}

/** What is different, in words, for the history: "added 2027 Networks, changed 2023 Code". */
export function whatChanged(was: AboutDraft, now: AboutDraft): string {
  const name = ({ year, place }: StopDraft) => [year, place].filter(Boolean).join(' ');
  const same = (a: StopDraft, b: StopDraft) => writeDraft({ greeting: '', intro: '', stops: [a] }) === writeDraft({ greeting: '', intro: '', stops: [b] });
  // The same stop: by name, else by what was written there (a stop that was only renamed).
  const old = [...was.stops], pairs = now.stops.map((stop) => { const at = old.findIndex((other) => name(other) === name(stop)); return { stop, before: at < 0 ? undefined : old.splice(at, 1)[0] }; });
  for (const pair of pairs) if (!pair.before) { const at = old.findIndex((other) => other.story === pair.stop.story); if (at >= 0) pair.before = old.splice(at, 1)[0]; }
  const said = [
    (was.greeting !== now.greeting || was.intro !== now.intro) && 'changed the greeting',
    ...pairs.map(({ stop, before }) => (!before ? 'added ' + name(stop) : !same(before, stop) && 'changed ' + name(stop))),
    ...old.map((stop) => 'took out ' + name(stop)),
  ].filter((words) => words !== false);
  return said.length > 4 ? said.slice(0, 3).join(', ') + ' and ' + (said.length - 3) + ' more' : said.join(', ') || 'changed the order';
}
