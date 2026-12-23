import gardenFiles from 'virtual:garden-files';
import { buildGarden, parseNow } from './gardenModel';
import { rooms } from './catalog';
import work from '../../content/work.json';
export { rooms };
type RecordBase = { title: string; order?: number };
/** Which of the Library's three shelves a book is on (the filters on the Library page). */
export type BookStatus = 'read' | 'reading' | 'want';
type Book = RecordBase & {
  author: string;
  group: string;
  cover?: string;
  notes?: string;
  /** Read, reading now, or might read. Missing means read. */
  status?: BookStatus;
  /** Page count: how thick its spine is on the shelf. */
  pages?: number;
  /** The spine's colour (a CSS colour); missing, one is picked from the title. */
  spine?: string;
  /** The cover's width for its height (most books about 0.66; square ones 1). */
  aspect?: number;
};
/** A project, from content/work.json (written by `npm run projects` from my GitHub profile). */
export type Project = {
  slug: string; title: string; description: string; group: string; tech: string[]; source: string;
  live?: string; open?: string; commits?: number; first?: string; last?: string;
  /** It has a page here (content/projects/<slug>.md). Without one, its name leads to GitHub. */
  page: boolean;
};

function records<T extends RecordBase>(files: Record<string, T>) {
  return Object.entries(files)
    .map(([path, record]) => ({
      ...record,
      slug: path
        .split('/')
        .pop()!
        .replace(/\.[^.]+$/, ''),
    }))
    .sort(
      (a, b) =>
        (a.order ?? 0) - (b.order ?? 0) || a.title.localeCompare(b.title),
    );
}
// A book's reflections, if written: content/books/<book>.md beside its record, in Markdown.
const reflections = import.meta.glob<string>('../../content/books/*.md', { eager: true, query: '?raw', import: 'default' });
export const books = records(
  import.meta.glob<Book>('../../content/books/*.json', {
    eager: true,
    import: 'default',
  }),
).map((book) => ({ ...book, reflection: reflections['../../content/books/' + book.slug + '.md'] as string | undefined }));
type Listed = Omit<Project, 'slug' | 'title' | 'description' | 'group'> & { name: string; line: string };
const listed = work.projects as Record<string, Listed>;
/** The Work room's sections, in my profile's order, with their projects. */
export const workGroups = work.groups.map((group) => ({
  ...group,
  projects: group.projects.map((slug): Project => { const { name, line, ...rest } = listed[slug]; return { slug, title: name, description: line, group: group.name, ...rest }; }),
}));
export const workBuilding = work.building;
/** Every project with a page of its own. */
export const projects = workGroups.flatMap((group) => group.projects).filter((project) => project.page);
// The Garden: content/garden/*.md (see gardenModel.ts for what a note's header holds).
const gardenSources = import.meta.glob<string>('../../content/garden/*.md', { eager: true, query: '?raw', import: 'default' });
export const garden = buildGarden(
  Object.fromEntries(Object.entries(gardenSources).map(([path, text]) => [path.split('/').pop()!.replace(/\.md$/, ''), text])),
  { covers: gardenFiles.covers, books: books.map(({ slug, title }) => ({ slug, title })) },
);
export const now = parseNow(Object.values(import.meta.glob<string>('../../content/now.md', { eager: true, query: '?raw', import: 'default' }))[0]);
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
  {
    path: '/garden/follow',
    title: 'Follow the Garden',
    description: 'Follow my garden in a feed reader: every note, as it grows.',
    type: 'Garden',
  },
  ...garden.topics.map((t) => ({
    path: '/garden/topics/' + t.slug,
    title: t.name,
    description: 'Notes on ' + t.name + ' from my garden.',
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
