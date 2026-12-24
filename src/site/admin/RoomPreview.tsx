import { useEffect, useState } from 'react';
import type { About } from '../../content/aboutModel';
import type { Book as BookItem } from '../../content/house';
import type { Shelf } from '../../content/libraryModel';
import { AboutJourney } from '../about/AboutJourney';
import { LibraryShelf } from '../library/LibraryShelf';
import { Book } from '../Rooms';
import { setTheme, type Theme } from '../theme';

/** What the form tells the room in the frame: how it would look now, and which step to walk to. */
export type Tell = { room?: About; walkTo?: { step: number }; library?: { books: BookItem[]; shelves: Shelf[]; /** The book in the form: drawn out, or its page. */ show: string | null; page: boolean }; theme?: Theme };

/** The room itself, in a frame beside the form (roomParts.tsx), showing what is written there before it is published. */
export default function RoomPreview() {
  const [told, setTold] = useState<Tell>({});
  useEffect(() => {
    if (window.parent === window) return;
    const listen = (event: MessageEvent<Tell>) => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (event.data.theme) setTheme(event.data.theme);
      setTold((was) => ({ ...was, ...event.data }));
    };
    // Links stay where they are: this is a place to look, not to go.
    const stay = (event: MouseEvent) => { if ((event.target as Element).closest('a')) event.preventDefault(); };
    window.addEventListener('message', listen);
    document.addEventListener('click', stay, { capture: true });
    window.parent.postMessage('ready', location.origin);
    return () => { window.removeEventListener('message', listen); document.removeEventListener('click', stay, { capture: true }); };
  }, []);
  if (told.library) {
    const { books, shelves, show, page } = told.library, book = page && books.find(({ slug }) => slug === show);
    if (book) return <div className="page-shell"><Book book={book} shelves={shelves} /></div>;
    // (The shelf measures its books once: with others on it, or thicker ones, it is a new shelf.)
    return <LibraryShelf key={books.map(({ slug, status, pages, aspect }) => [slug, status, pages, aspect]).join()} books={books} shelves={shelves} show={show ?? undefined} />;
  }
  return told.room ? <AboutJourney room={told.room} walkTo={told.walkTo} /> : null;
}
