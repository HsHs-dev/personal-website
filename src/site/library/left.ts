import type { Book } from '../../content/house';

/**
 * How the Library was left: which book was out, of which shelf and category, and how far up the bookcase stood. Coming
 * back to the room, all of it is so again. A book's own page says that it is the one, too, so from there the way back
 * leads to that book, whichever way one came to it. Kept for this visit only, in memory.
 */
type Left = { slug: string; filter: string | null; group: string | null; stands: number };
let kept: Left | null = null;
export const left = {
  with(slug: string, filter: string | null, group: string | null) { kept = { slug, filter, group, stands: kept?.stands ?? 0 }; },
  at(stands: number) { if (kept) kept.stands = stands; },
  /** On a book's page. */
  on(slug: string) { if (kept?.slug !== slug) kept = { slug, filter: kept?.filter ?? null, group: kept?.group ?? null, stands: kept?.stands ?? 0 }; },
  /** (A shelf or category that this book is not in is let go.) */
  now(books: Book[]): Left | null {
    const book = kept && books.find(({ slug }) => slug === kept!.slug);
    if (!kept || !book) return null;
    return { ...kept, filter: kept.filter === book.status ? kept.filter : null, group: kept.group === book.group ? kept.group : null };
  },
};
