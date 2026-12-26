import { isOccasion, type Dress } from './dress.ts';

/**
 * What in the hall can be changed at the desk (content/hall.json): the doorbell, the seasons' dress (dress.ts), and the newspaper on its floor. A story is written
 * once, with blanks in it such as {book}, and the site fills them in from what is in the rooms each time it is built:
 * so the paper keeps up by itself. One whose blank has nothing to say that day (no book open) is left out.
 * The site, the desk, the server and the check before a build all read the rules here.
 */
export const SOURCES = {
  workshop: { name: 'What I’m building', from: 'Work’s “Being built” line', link: '/work', picture: false, blanks: { name: 'its name', about: 'what it is' } },
  now: { name: 'A line of the Now card', from: 'the Garden', link: '/garden', picture: false, blanks: { label: 'what stands before it', what: 'the line' } },
  book: { name: 'A book', from: 'the Library', link: '', picture: true, blanks: { book: 'its title', author: 'who wrote it', shelf: 'its shelf', books: 'how many books there are' } },
  note: { name: 'A note', from: 'the Garden', link: '', picture: true, blanks: { note: 'its title', summary: 'what it is about', day: 'when it was last tended', notes: 'how many notes there are' } },
  project: { name: 'A project', from: 'Work', link: '', picture: true, blanks: { project: 'its name', line: 'what it is', result: 'its result', day: 'when it was last changed', projects: 'how many projects there are' } },
  guest: { name: 'The last guest', from: 'the guest book', link: '/guestbook', picture: false, blanks: { guest: 'their name', guests: 'how many have signed' } },
  bell: { name: 'The doorbell', from: 'the hall', link: '', picture: false, blanks: { rings: 'how many have rung' } },
  words: { name: 'My own words', from: '', link: '', picture: false, blanks: {} },
} as const satisfies Record<string, { name: string; from: string; link: string; picture: boolean; blanks: Record<string, string> }>;
export type Source = keyof typeof SOURCES;
/** Blanks that can stand anywhere on the paper. */
export const ALWAYS: Record<string, string> = { date: 'today', weekday: 'the day of the week', year: 'the year', edition: 'Morning, Afternoon, Evening or Night, by the clock where I live' };
export const LETTERINGS = { blackletter: 'Old blackletter', roman: 'Roman capitals', bold: 'Bold and wide' } as const;
export const COLOURS = { newsprint: 'Newsprint', cream: 'Cream', salmon: 'Salmon', white: 'White' } as const;

export type Story = {
  id: string; source: Source;
  /** Which one: a book, a note, a project by its address, or the Now card's line by what stands before it. Without it, the newest. */ of?: string;
  /** Over the headline, the headline, and the story. */ kicker: string; heading: string; text: string;
  /** Where it leads; without it, to what it is about. */ link?: string;
  /** A photograph: “own” is of what it is about, or else an address on this site. */ picture?: string; caption?: string;
  /** A boxed notice, like a small ad. */ notice?: boolean;
};
export type Paper = {
  shown: boolean; /** In the hall on phones too. */ phones: boolean;
  name: string; lettering: keyof typeof LETTERINGS; colour: keyof typeof COLOURS;
  /** The small words on either side of the name. */ left: string; right: string;
  /** The line under the name. */ line: { left: string; middle: string; right: string };
  /** How far it is turned on the floor, in degrees. */ tilt: number;
  /** A line at the end that leads to the rooms. */ rooms: boolean;
  /** The first is the one with the large headline. */ stories: Story[];
};
/** The doorbell beside my name: what its plate says. */
export type Bell = {
  shown: boolean; /** Before it is rung. */ words: string;
  /** To whoever rings it, with which one they are ({nth}); and on their later visits, with how many have ({count}). */ thanks: string; after: string;
  /** Instead of both, until so many have rung. */ early: string; from: number;
};
/** What stands on my desk, at /uses: the things that are drawn there (DeskDrawing.tsx), each with my words about it. One that isn't in `things` isn't on the desk. */
export const ON_DESK = { screen: 'The screen', keyboard: 'The keyboard and the mouse', laptop: 'The laptop', controller: 'The controller', note: 'The sticky note', earphones: 'The earphones', glasses: 'My glasses', drink: 'The coffee', cloth: 'The tablecloth' } as const;
export type OnDesk = keyof typeof ON_DESK;
export type Desk = {
  title: string; words: string; /** The lines on the sticky note. */ note: string[];
  things: { id: OnDesk; name: string; text: string }[];
  /** What can't be drawn: what runs inside the laptop. */ inside: { title: string; rows: { label: string; text: string }[] };
};
/** The layers the hall comes apart into, at /apart, from the front to the back (what each one is made of: site/apart/takeApart.ts). */
export const LAYERS = { words: 'The words', shade: 'The shade', doors: 'The doors', window: 'The window', wall: 'The walls', floor: 'The floor', photo: 'The photograph', behind: 'What is behind the wall' } as const;
export type LayerId = keyof typeof LAYERS;
export type Apart = {
  title: string; /** Under the title. */ words: string;
  /** All of them, in the order they are told; what each is called, my words about it, and a small fact under them. */ layers: { id: LayerId; name: string; text: string; fact: string }[];
};
export type HallRoom = { paper: Paper; bell?: Bell; dress?: Dress; desk?: Desk; apart?: Apart };
export const dressOf = ({ dress }: HallRoom): Dress => dress ?? { wear: 'calendar', moon: {} };
/** (A hall that was written before there was a bell has this one.) */
export const bellOf = ({ bell }: HallRoom): Bell => bell ?? { shown: true, words: 'Ring, I’m here', thanks: 'You’re the {nth}', after: '{count} people rang', early: 'One of the first', from: 10 };
/** 43 as “43rd”. */
export const nth = (n: number) => n.toLocaleString('en-GB') + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
export type Values = Record<string, string | undefined>;
/** What a story is about, as the rooms have it now. */
export type Told = { values: Values; link?: string; picture?: string };

const blanksIn = (words: string) => [...words.matchAll(/\{(\w*)\}/g)].map(([, name]) => name);
/** The words with their blanks filled in; null if one of them has nothing to say. */
export function fill(words: string, values: Values): string | null {
  if (blanksIn(words).some((name) => !values[name])) return null;
  return words.replace(/\{(\w+)\}/g, (_, name: string) => values[name]!);
}
export type Printed = { id: string; kicker: string; heading: string; text: string; link: string; picture?: string; caption: string; notice: boolean };
/** The stories as they are printed, today's blanks filled in, those with nothing to say left out. */
export function printed({ stories }: Paper, always: Values, tell: (story: Story) => Told | null): Printed[] {
  return stories.flatMap((story): Printed[] => {
    const told = tell(story);
    if (!told) return [];
    const values = { ...always, ...told.values }, say = (words = '') => fill(words, values), [kicker, heading, text, caption] = [say(story.kicker), say(story.heading), say(story.text), say(story.caption)];
    if (heading === null || text === null) return [];
    return [{ id: story.id, kicker: kicker ?? '', heading, text, caption: caption ?? '', notice: !!story.notice, link: story.link || told.link || '', picture: story.picture === 'own' ? told.picture : story.picture }];
  });
}
/** The names of its own pictures, that came with it from the desk (public/hall/paper/). */
export const PICTURES = '/hall/paper/';
export const picturesOfHall = ({ paper }: HallRoom) => paper.stories.flatMap(({ picture }) => (picture?.startsWith(PICTURES) ? [picture.slice(PICTURES.length)] : []));
export const isPaperPicture = (name: string) => /^[a-z0-9-]{1,80}\.(?:webp|png|gif)$/.test(name);

const PICTURE = /^\/(?:[\w-]+\/)+[\w.-]+\.(?:webp|png|jpe?g|gif)$/, LINK = /^(?:\/(?!\/)[^\s"<>\\]*|https:\/\/[^\s"<>\\]+|mailto:[^\s"<>\\]+)$/;
/** What is wrong with it, in words: the first word says which story, or what of the paper itself. */
export function hallFaults(room: HallRoom): string[] {
  const paper = room?.paper;
  if (!paper || !Array.isArray(paper.stories) || !paper.line) return ['The hall needs its newspaper'];
  const faults: string[] = [], words = (value: unknown): value is string => typeof value === 'string';
  const blanks = (where: string, text: string, known: Record<string, string>) => { for (const name of blanksIn(text)) if (!(name in known) && !(name in ALWAYS)) faults.push(`${where}: there is no blank {${name}} here`); };
  const bell = bellOf(room);
  for (const [which, text, known] of [['before it is rung', bell.words, []], ['to whoever rings it', bell.thanks, ['nth']], ['later', bell.after, ['count']], ['while few have rung', bell.early, []]] as const) {
    if (!words(text) || !text.trim() || text.length > 24) faults.push(`The doorbell needs what it says ${which}, in 24 letters at most`);
    else for (const name of blanksIn(text)) if (!(known as readonly string[]).includes(name)) faults.push(`The doorbell: there is no blank {${name}} ${which}`);
  }
  if (!Number.isInteger(bell.from) || bell.from < 1 || bell.from > 10_000) faults.push('The doorbell says how many from a whole number on');
  const dress = dressOf(room);
  if (dress.wear !== 'calendar' && dress.wear !== 'nothing' && !isOccasion(dress.wear)) faults.push('The hall has nothing like that to wear');
  if (!dress.moon || typeof dress.moon !== 'object' || Object.entries(dress.moon).some(([key, by]) => !/^\d{4}-/.test(key) || !isOccasion(key.slice(5)) || (by !== 1 && by !== -1))) faults.push('The moon moves a beginning by one day, earlier or later');
  if (room.desk) {
    const { title, words: under, note, things, inside } = room.desk;
    if (!words(title) || !title.trim() || title.length > 60) faults.push('The desk needs a title, of 60 letters at most');
    if (!words(under) || under.length > 200) faults.push('The line under the desk’s title is 200 letters at most');
    if (!Array.isArray(note) || note.length > 3 || note.some((line) => !words(line) || line.length > 14)) faults.push('The sticky note has room for three lines of 14 letters');
    if (!Array.isArray(things) || !things.length) faults.push('The desk is empty');
    else for (const [i, { id, name, text }] of things.entries()) {
      if (!Object.hasOwn(ON_DESK, id) || things.findIndex((other) => other.id === id) !== i) faults.push('There is no such thing on the desk, or it stands there twice');
      else if (!words(name) || !name.trim() || name.length > 40 || !words(text) || !text.trim() || text.length > 240) faults.push(`${ON_DESK[id]} needs a name, and up to 240 letters about it`);
    }
    if (!inside || !words(inside.title) || !Array.isArray(inside.rows) || inside.rows.some(({ label, text }) => !words(label) || !label.trim() || label.length > 40 || !words(text) || !text.trim() || text.length > 160)) faults.push('Every line of what is inside the laptop needs both its halves');
  }
  if (room.apart) {
    const { title, words: under, layers } = room.apart;
    if (!words(title) || !title.trim() || title.length > 60) faults.push('The hall taken apart needs a title, of 60 letters at most');
    if (!words(under) || under.length > 120) faults.push('The line under “taken apart” is 120 letters at most');
    if (!Array.isArray(layers) || Object.keys(LAYERS).some((id) => layers.filter((layer) => layer.id === id).length !== 1) || layers.length !== Object.keys(LAYERS).length) faults.push('Each layer of the hall is told about once');
    else for (const { id, name, text, fact } of layers) if (!words(name) || !name.trim() || name.length > 24 || !words(text) || !text.trim() || text.length > 320 || !words(fact) || fact.length > 160) faults.push(`${LAYERS[id]}, taken apart: a name of 24 letters, up to 320 about it, and up to 160 for the fact`);
  }
  if (!words(paper.name) || !paper.name.trim()) faults.push('The paper needs a name');
  else if (paper.name.length > 40) faults.push('The paper’s name is 40 letters at most');
  if (!Object.hasOwn(LETTERINGS, paper.lettering)) faults.push('The paper’s name has no such lettering');
  if (!Object.hasOwn(COLOURS, paper.colour)) faults.push('There is no such paper');
  if (typeof paper.tilt !== 'number' || Math.abs(paper.tilt) > 15) faults.push('It is turned by 15 degrees at most');
  for (const [where, text] of [['Left of the name', paper.left], ['Right of the name', paper.right], ...Object.entries(paper.line).map(([side, text]) => [`Under the name, ${side}`, text])]) if (!words(text) || text.length > 80) faults.push(`${where}: 80 letters at most`); else blanks(where, text, {});
  if (!paper.stories.length) faults.push('A paper needs a story');
  if (new Set(paper.stories.map(({ id }) => id)).size < paper.stories.length) faults.push('Two stories have the same id');
  for (const [i, story] of paper.stories.entries()) {
    const where = `Story ${i + 1}`, source = Object.hasOwn(SOURCES, story.source) ? SOURCES[story.source] : null;
    if (!source) { faults.push(`${where} is about nothing there is`); continue; }
    if (!words(story.heading) || !story.heading.trim()) faults.push(`${where} needs a headline`);
    for (const [part, text, most] of [['the line over the headline', story.kicker, 60], ['the headline', story.heading, 140], ['the story', story.text, 900], ['the words under the picture', story.caption ?? '', 140]] as const) if (!words(text) || text.length > most) faults.push(`${where}: ${part} is ${most} letters at most`); else blanks(where, text, source.blanks);
    if (story.link !== undefined && !LINK.test(story.link)) faults.push(`${where} leads to a page here (/work) or to a link that begins with https://`);
    if (story.picture !== undefined && !(story.picture === 'own' && source.picture) && !PICTURE.test(story.picture)) faults.push(`${where}: its picture is one of the site’s`);
  }
  return faults;
}
