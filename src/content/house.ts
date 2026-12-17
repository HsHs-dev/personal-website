import { parsePost } from './parsePost';
import { rooms } from './catalog';
export { rooms };
type RecordBase = { title: string; order?: number };
/** Which shelf of the Library's bookcase a book stands on. */
export type BookStatus = 'read' | 'reading' | 'want';
type Book = RecordBase & {
  author: string;
  group: string;
  cover?: string;
  notes?: string;
  /** Read, reading now, or want to read. Missing means read. */
  status?: BookStatus;
  /** Page count: how thick its spine is on the shelf. */
  pages?: number;
  /** The spine's colour (a CSS colour); missing, one is picked from the title. */
  spine?: string;
};
type Project = RecordBase & {
  description: string;
  live?: string;
  source?: string;
  kind?: string;
  detail?: { heading: string; explanation: string; screenshot?: string };
  tech?: string[];
  challenge?: string;
  visual?: string;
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
export const books = records(
  import.meta.glob<Book>('../../content/books/*.json', {
    eager: true,
    import: 'default',
  }),
);
export const projects = records(
  import.meta.glob<Project>('../../content/projects/*.json', {
    eager: true,
    import: 'default',
  }),
);
export const topics = records(
  import.meta.glob<RecordBase>('../../content/categories/*.json', {
    eager: true,
    import: 'default',
  }),
);
export const notes = records(
  Object.fromEntries(
    Object.entries(
      import.meta.glob<string>('../../content/posts/*.md', {
        eager: true,
        query: '?raw',
        import: 'default',
      }),
    ).map(([path, text]) => [path, parsePost(text)]),
  ),
).map((post) => ({
  ...post,
  topic: topics.find((t) => t.slug === post.topicSlug)!.title,
}));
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
  {
    path: '/library/browse',
    title: 'Browse the library',
    description: 'Hassan’s books one at a time: what he is reading, has read, and wants to read.',
    type: 'Rooms',
  },
  ...books.map((b) => ({
    path: '/library/' + b.slug,
    title: b.title,
    description: b.title + ' by ' + b.author + ' on Hassan’s bookshelf.',
    type: 'Books',
  })),
  ...notes.map((n) => ({
    path: '/garden/' + n.slug,
    title: n.title,
    description: n.summary,
    type: 'Garden',
  })),
  ...topics.map((t) => ({
    path: '/garden/topics/' + t.slug,
    title: t.title,
    description: 'Notes on ' + t.title + ' from Hassan’s garden.',
    type: 'Garden',
  })),
  {
    path: '/contact',
    title: 'Contact',
    description: 'Email Hassan or find him elsewhere.',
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
    description: 'The artwork, typefaces and sounds in this home.',
    type: 'Pages',
  },
];
