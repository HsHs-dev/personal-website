import { parseMarkdown, plainText } from './markdown.ts';
import type { Block } from './markdown.ts';

/**
 * The About room, from its one file, content/about.md:
 *
 *   # Hi, I’m Hassan.                 the greeting, and a line or two under it
 *
 *   ## 2003: Najran                   a stop on the path: its year and its name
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
 * Plain TypeScript, shared by the site's build (scripts/about.ts) and the content check.
 */

/** A drawing beside a story, or a little handwritten note. */
export type Keepsake = { art: string; label: string } | { note: string; label: string; crossed: boolean };
export type Stop = { year?: string; place: string; keepsakes: Keepsake[]; story: Block[] };
export type About = { greeting: string; intro: string; stops: Stop[] };

/** What a drawing is called, and its address: for an emoji, for a name in colons, or for a file of my own. */
export type FindArt = (what: { emoji: string } | { name: string } | { file: string }) => { src: string; name: string } | undefined;

const isEmoji = (text: string) => /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator})/u.test(text);
/** A line's first letter as people count them: an emoji may be many characters. */
const letters = (text: string) => Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text), ({ segment }) => segment);
/** A label longer than this is a story that begins with an emoji. */
const LONGEST = 60;

/** The room, and what is wrong with it: each problem says its line. */
export function parseAbout(source: string, find: FindArt): About & { problems: string[]; warnings: string[] } {
  const problems: string[] = [], warnings: string[] = [];
  const lines = source.replace(/^\uFEFF/, '').replaceAll('\r\n', '\n').split('\n');
  const at = (line: number) => 'content/about.md, line ' + (line + 1) + ': ';

  /** One line under a heading, as keepsakes; undefined when it is something else. */
  function keepsakes(text: string, line: number): Keepsake[] | undefined {
    const note = /^(?:~~(.+)~~|["“](.+)["”])$/.exec(text);
    if (note) return [{ note: (note[1] ?? note[2]).trim(), crossed: !!note[1], label: `A note saying “${(note[1] ?? note[2]).trim()}”${note[1] ? ', crossed out' : ''}` }];
    const said = (rest: string, name: string) => {
      const label = rest.replace(/^[\s:–—-]+/, '').trim() || name;
      if (label.length > LONGEST) problems.push(at(line) + 'that is long for the name of a drawing. If the story starts here, put an empty line before it');
      return label;
    };
    const file = /^([\w.-]+\.(?:png|jpe?g|webp|svg|gif))(?:\s+(.*))?$/i.exec(text);
    if (file) {
      const art = find({ file: file[1] });
      if (!art) problems.push(at(line) + 'there is no ' + file[1] + ' in public/about/keepsakes');
      if (!file[2]) problems.push(at(line) + 'say in a few words what ' + file[1] + ' shows, after its name (for those who cannot see it)');
      return art ? [{ art: art.src, label: said(file[2] ?? '', art.name) }] : [];
    }
    const named = /^:([a-z0-9-]+):(.*)$/.exec(text);
    if (named) {
      const art = find({ name: named[1] });
      if (!art) problems.push(at(line) + 'OpenMoji has no drawing called ' + named[1] + ' (their names: https://openmoji.org/library)');
      return art ? [{ art: art.src, label: said(named[2], art.name) }] : [];
    }
    if (!isEmoji(text)) return undefined;
    const parts = letters(text), found: Keepsake[] = [];
    const several = parts.every((part) => !part.trim() || isEmoji(part));
    for (const emoji of several ? parts.filter((part) => part.trim()) : [parts[0]]) {
      const art = find({ emoji });
      if (!art) { problems.push(at(line) + 'there is no drawing of ' + emoji + ' in OpenMoji. Choose another'); continue; }
      found.push({ art: art.src, label: several ? art.name : said(parts.slice(1).join(''), art.name) });
    }
    return found;
  }

  // The file in parts: what stands before the first stop, then each stop with its lines.
  const parts: { heading: string; line: number; body: { text: string; line: number }[] }[] = [{ heading: '', line: 0, body: [] }];
  lines.forEach((text, line) => {
    const heading = /^##\s+(.*?)\s*#*$/.exec(text);
    if (heading) parts.push({ heading: heading[1], line, body: [] });
    else parts.at(-1)!.body.push({ text: text.trim(), line });
  });

  const top = parts.shift()!.body.filter(({ text }) => text);
  const greeting = /^#\s+(.+)$/.exec(top[0]?.text ?? '')?.[1] ?? '';
  if (!greeting) problems.push(at(top[0]?.line ?? 0) + 'the file begins with the greeting, as "# Hi, I’m Hassan."');

  const stops = parts.map(({ heading, line, body }, i): Stop => {
    const last = i === parts.length - 1;
    const dated = /^(\d{4})\s*[:–—-]\s*(.+)$/.exec(heading);
    if (!heading) problems.push(at(line) + 'this stop has no name');
    else if (!dated && (!last || /^\d/.test(heading))) problems.push(at(line) + 'a stop is its year and its name, as "## 2003: Najran". Only the last one, where the path goes on, has no year');
    if (dated && last) problems.push(at(line) + 'after the last year the path still goes on: end the file with a heading that has no year, as "## Where to next?"');

    while (body.length && !body[0].text) body.shift();
    const gap = body.findIndex(({ text }) => !text), first = gap < 0 ? body : body.slice(0, gap);
    const read = first.map(({ text, line: where }) => keepsakes(text, where));
    const has = read.some(Boolean);
    if (has) read.forEach((found, k) => { if (!found) problems.push(at(first[k].line) + 'the keepsakes and the story need an empty line between them'); });
    const story = has ? body.slice(first.length) : body;
    for (const { text, line: where } of story)
      if (/^#/.test(text)) problems.push(at(where) + 'only "## " headings, each of them a stop');
      else if (/^!\[/.test(text)) problems.push(at(where) + 'the story has no pictures; a small one can be a keepsake (camel.png My uncle’s camel)');
    const blocks = parseMarkdown(story.map(({ text }) => text).join('\n'));
    const words = plainText(blocks);
    if (!words) problems.push(at(line) + '"' + heading + '" has no story yet');
    if (words.length > 700) warnings.push(at(line) + 'the story of "' + heading + '" is long (' + words.length + ' letters): on a phone it may not fit the screen in one piece');
    return { ...(dated && { year: dated[1] }), place: dated ? dated[2] : heading, keepsakes: read.flatMap((found) => found ?? []), story: blocks };
  });
  if (stops.length < 2) problems.push(at(lines.length - 1) + 'the path needs a stop with a year, and one after it with none');
  stops.forEach(({ year }, i) => { const before = stops[i - 1]?.year; if (year && before && year < before) warnings.push(at(parts[i].line) + year + ' comes after ' + before); });

  return { greeting, intro: top.slice(1).map(({ text }) => text).join(' '), stops, problems, warnings };
}
