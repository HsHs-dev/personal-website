import gardenFiles from 'virtual:garden-files';
import { buildGarden, lettersOf, openingOf, type GardenRoom } from './gardenModel';
import { parseMarkdown } from './markdown';
import { rooms } from './catalog';
import { howManyPaintings } from './paintbox';
import type { HallRoom } from './hallModel';
import work from '../../content/work.json';
import growing from '../../content/garden.json';
import shelving from '../../content/library.json';
import entrance from '../../content/hall.json';
import { arranged, type BookRecord, type LibraryRoom } from './libraryModel';
import { assembled, type ProjectRecord, type WorkRoom } from './workModel';
export { rooms };
// The Library: a record for each book, my reflections beside it if I wrote them (Markdown), and the shelves.
export type Book = BookRecord & { slug: string; reflection?: string };
const reflections = import.meta.glob<string>('../../content/books/*.md', { eager: true, query: '?raw', import: 'default' });
export const libraryRoom: LibraryRoom = shelving;
/** Every book, shelf by shelf, as they stand. */
export const books: Book[] = arranged(Object.entries(import.meta.glob<BookRecord>('../../content/books/*.json', { eager: true, import: 'default' }))
  .map(([path, record]) => ({ ...record, slug: path.split('/').pop()!.replace(/\.json$/, ''), reflection: reflections[path.replace(/json$/, 'md')] })), libraryRoom);
/** What is said of a book that stands on a shelf. */
export const shelfLabel = (status: string) => libraryRoom.shelves.find(({ id }) => id === status)!.label;
// The Work room: a record for each project, its page beside it if it has one, and the room with its sections.
export type { Project } from './workModel';
const projectAt = (path: string) => path.split('/').pop()!.replace(/\.\w+$/, '');
const pagesThere = new Set(Object.keys(import.meta.glob('../../content/projects/*.md', { query: '?url' })).map(projectAt));
export const workRoom: WorkRoom = work;
/** The Work room's sections, with their projects. */
export const workGroups = assembled(workRoom, Object.fromEntries(Object.entries(import.meta.glob<ProjectRecord>('../../content/projects/*.json', { eager: true, import: 'default' })).map(([path, record]) => [projectAt(path), record])), (slug) => pagesThere.has(slug));
/** Every project with a page of its own. */
export const projects = workGroups.flatMap((group) => group.projects).filter((project) => project.page);
// The Garden: content/garden/*.md (see gardenModel.ts for what a note's header holds), and content/garden.json for the room.
const gardenSources = import.meta.glob<string>('../../content/garden/*.md', { eager: true, query: '?raw', import: 'default' });
export const garden = buildGarden(
  Object.fromEntries(Object.entries(gardenSources).map(([path, text]) => [path.split('/').pop()!.replace(/\.md$/, ''), text])),
  { room: growing as GardenRoom, covers: gardenFiles.covers, books: books.map(({ slug, title }) => ({ slug, title })) },
);
/** The hall: the newspaper on its floor. */
export const hallRoom = entrance as HallRoom;
const roomEntries = rooms.map((room) => ({
  path: '/' + room.id,
  title: room.name,
  description: room.caption,
  type: 'Rooms',
}));
export const entries = [
  ...roomEntries,
  ...projects.map((p) => ({
    path: '/work/' + p.slug,
    title: p.title,
    description: p.description,
    type: 'Work',
  })),
  ...books.map((b) => ({
    path: '/library/' + b.slug,
    title: b.title,
    description: b.title + ' by ' + b.author + ', on my bookshelf.',
    type: 'Books',
  })),
  ...garden.notes.map((n) => ({
    path: '/garden/' + n.slug,
    title: n.title,
    description: n.summary || n.title + ', a note in my garden.',
    type: 'Garden',
  })),
  ...lettersOf(garden.room.now).slice(0, 1).map(({ text }) => ({
    path: '/now',
    title: 'Now',
    description: 'What I’m doing these days. ' + openingOf(parseMarkdown(text)),
    type: 'Garden',
  })),
  {
    path: '/garden/follow',
    title: 'Follow the Garden',
    description: 'Follow my garden in a feed reader: every note, as it grows.',
    type: 'Garden',
  },
  {
    path: '/garden/paintbox',
    title: 'The Paintbox',
    description: howManyPaintings + ' small watercolours of my garden, my desk and the ward: browse them, and take them with you.',
    type: 'Garden',
  },
  ...garden.topics.map((t) => ({
    path: '/garden/topics/' + t.id,
    title: t.name,
    description: t.words || 'Notes on ' + t.name + ' from my garden.',
    type: 'Garden',
  })),
  {
    path: '/guestbook',
    title: 'Guest book',
    description: 'Sign my guest book: draw, write, paste a picture, leave a little mark.',
    type: 'Pages',
  },
  {
    path: '/guestbook/sign',
    title: 'Sign the guest book',
    description: 'A page of my guest book, all yours: pens, brushes, stickers and pictures.',
    type: 'Pages',
  },
  {
    path: '/apart',
    title: 'The house, taken apart',
    description: 'Pull a lever, and the hall of my website comes apart into its layers: the words, the doors, the light, and the wires behind the wall.',
    type: 'Pages',
  },
  {
    path: '/uses',
    title: 'My desk',
    description: 'What’s on my desk: the screen, the keyboard, the editor I live in, and a cloth full of bears.',
    type: 'Pages',
  },
  {
    path: '/contact',
    title: 'Contact',
    description: 'Let’s connect like it’s 1995.',
    type: 'Pages',
  },
  {
    path: '/cv',
    title: 'CV',
    description: 'My CV, as a PDF to take with you, or awake: every claim on it can show you.',
    type: 'Pages',
  },
  {
    path: '/accessibility',
    title: 'Accessibility',
    description: 'Keyboard navigation, motion and reading preferences.',
    type: 'Pages',
  },
  {
    path: '/colophon',
    title: 'Colophon',
    description: 'The artwork, typefaces and sounds in my home.',
    type: 'Pages',
  },
];

/** The name my CV is saved under when someone downloads it. */
export const cvFile = 'Hassan-Siddig-Mahmoud-CV.pdf';
