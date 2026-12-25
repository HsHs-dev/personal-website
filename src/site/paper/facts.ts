import { books, garden, hallRoom, projects as withPages, shelfLabel, workGroups, workRoom } from '../../content/house';
import { longDate } from '../../content/gardenModel';
import { bellOf, dressOf, printed, SOURCES, type Paper, type Story, type Told, type Values } from '../../content/hallModel';
import { wayTo } from '../../content/workModel';

/** The newest pages of the guest book, and how many have rung the bell: known only once the page is open. */
export type Guests = { names: string[]; total: number; rings?: number };
export const theBell = bellOf(hallRoom), theDress = dressOf(hallRoom);
const HOME = 'Asia/Riyadh';
const said = (options: Intl.DateTimeFormatOptions) => (now: Date) => new Intl.DateTimeFormat('en-GB', { timeZone: HOME, ...options }).format(now);
const hourOf = said({ hour: '2-digit', hourCycle: 'h23' }), dayOf = said({ day: 'numeric', month: 'long', year: 'numeric' }), weekdayOf = said({ weekday: 'long' }), yearOf = said({ year: 'numeric' });
/** What is so of any day, by the clock and the calendar where I live. */
export function always(now: Date): Values {
  const hour = Number(hourOf(now)), edition = hour < 4 || hour >= 21 ? 'Night' : hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
  return { date: `${weekdayOf(now)}, ${dayOf(now)}`, weekday: weekdayOf(now), year: yearOf(now), edition };
}

const projects = workGroups.flatMap((group) => group.projects);
/** Projects that were changed last, first. (One that says it was changed tomorrow was not.) */
const lately = () => { const today = new Date().toISOString().slice(0, 10); return projects.filter(({ last }) => last && last <= today).sort((a, b) => b.last!.localeCompare(a.last!)); };
/** What a story is about, as the rooms have it; null if there is no such thing now. */
export function tell({ source, of }: Story, guests: Guests | null): Told | null {
  switch (source) {
    case 'words': return { values: {} };
    case 'workshop': {
      const [, name, rest] = /^\s*([^,:(–—]+?)\s*[,:–—]?\s+(.*)$/.exec(workRoom.building) ?? [];
      return name ? { values: { name, about: rest.charAt(0).toUpperCase() + rest.slice(1) }, link: SOURCES.workshop.link } : null;
    }
    case 'now': {
      const line = garden.room.now.items.find(({ label }) => label === of) ?? (of ? undefined : garden.room.now.items[0]);
      return line ? { values: { label: line.label, what: line.text }, link: garden.room.now.letters?.length ? '/now' : SOURCES.now.link } : null;
    }
    case 'book': {
      const book = of ? books.find(({ slug }) => slug === of) : books.find(({ status }) => status === garden.room.now.reading);
      return book ? { values: { book: book.title, author: book.author, shelf: shelfLabel(book.status), books: String(books.length) }, link: '/library/' + book.slug, picture: book.cover } : null;
    }
    case 'note': {
      const note = of ? garden.notes.find(({ slug }) => slug === of) : garden.notes[0];
      return note ? { values: { note: note.title, summary: note.summary, day: longDate(note.tended), notes: String(garden.notes.length) }, link: '/garden/' + note.slug, picture: note.cover } : null;
    }
    case 'project': {
      const project = of ? projects.find(({ slug }) => slug === of) : lately()[0];
      return project ? { values: { project: project.title, line: project.description, result: project.result, day: project.last && longDate(project.last), projects: String(projects.length) }, link: wayTo(project), picture: project.still ?? project.icon } : null;
    }
    case 'bell': return guests?.rings && guests.rings >= theBell.from ? { values: { rings: guests.rings.toLocaleString('en-GB') } } : null;
    case 'guest': return guests?.names[0] ? { values: { guest: guests.names[0], guests: String(guests.total) }, link: SOURCES.guest.link } : null;
  }
}
export const storiesOf = (paper: Paper, now: Date, guests: Guests | null) => printed(paper, always(now), (story) => tell(story, guests));
/** What can be chosen to write about, and the pictures the site has already. */
export const thePaper = hallRoom.paper;
/** Whether the paper wants to know how many have rung. */
export const asksRings = ({ stories }: Paper) => stories.some(({ source }) => source === 'bell');
export const choices = {
  now: garden.room.now.items.map(({ label }) => [label, label]), book: books.map(({ slug, title }) => [slug, title]), note: garden.notes.map(({ slug, title }) => [slug, title]), project: projects.map(({ slug, title }) => [slug, title]),
  pictures: [['/brand/hall-face-384.webp', 'My portrait'], ...withPages.flatMap(({ still, title }) => (still ? [[still, title + ', running']] : []))],
};
