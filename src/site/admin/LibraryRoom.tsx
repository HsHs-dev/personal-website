import { useMemo, useState } from 'react';
import { written } from '../../content/files';
import { garden, type Book } from '../../content/house';
import { onShelf, type BookRecord, type LibraryRoom as Shelving } from '../../content/libraryModel';
import { AddBook, type Found } from './AddBook';
import type { Say } from './Admin';
import { BookForm } from './BookForm';
import { BookRows } from './BookRows';
import { changed, LIBRARY, newAddress, ordered, pageOf, place, recordOf, ROOM, stands } from './bookFiles';
import { coverName, fetchCovers, type Cover } from './covers';
import { ask } from './desk';
import { key } from './formDraft';
import { edit, textOf } from './roomFiles';
import { Look, NoKey, Older } from './roomParts';
import { ShelvesForm } from './ShelvesForm';
import { FilesBar, Gone, useRoomFiles } from './useRoomFiles';

/**
 * The Library, changed without touching a file: books are found by name or ISBN and come with their cover and
 * spine, stand on whichever shelf and in whichever place, and have a page to write on. Publish sends the files
 * that changed to the server (server/library.ts), which commits them. Until then they are kept in this browser.
 */
export function LibraryRoom({ say, onSignedOut }: { say: Say; onSignedOut: () => void }) {
  const { work, setWork, error, failed, load, write, addPictures, back, forget, wrong, deleted, nameOf, bar } = useRoomFiles(LIBRARY, say, onSignedOut);
  const [open, setOpen] = useState<string | null>(null);
  const [shelf, setShelf] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [page, setPage] = useState(false);
  const [dialog, setDialog] = useState<'add' | 'shelves' | 'older' | null>(null);
  /** What the catalogues had for a book, to choose from; null while they are asked. */
  const [found, setFound] = useState<Record<string, Cover[] | null>>({});

  const now = useMemo(() => work && stands(work.online, work.edits), [work]);
  // What the room is shown: covers that are only here yet, as they are.
  const seen = useMemo(() => now?.books.map((book) => { const mine = (path?: string) => (path && work!.pictures[path.slice('/covers/'.length)]) || path; return { ...book, cover: mine(book.cover), back: mine(book.back) }; }) ?? [], [now, work]);
  if (!work || !now) return error ? <p className="desk-error" role="alert">{error} <button type="button" onClick={() => void load()}>Try again</button></p> : <p className="desk-wait">Opening the room…</p>;

  const { room, books } = now, book = seen.find(({ slug }) => slug === open), here = shelf && room.shelves.some(({ id }) => id === shelf) ? shelf : room.shelves[0].id;
  const setBook = (slug: string, next: Partial<BookRecord>) => { write(recordOf(slug), (text) => text && changed(text, next)); if (next.status) setShelf(next.status); };
  const setRoom = (next: Shelving) => write(ROOM, () => written(next));
  const setBack = (slug: string, { data }: Cover) => {
    const name = coverName(slug, data);
    addPictures({ [name]: data }); setBook(slug, { back: '/covers/' + name });
  };
  const setCover = (slug: string, cover: Cover) => {
    const name = coverName(slug, cover.data);
    setWork((w) => {
      const text = w && textOf(recordOf(slug), w.online, w.edits);
      return w && text ? { ...w, pictures: { ...w.pictures, [name]: cover.data }, edits: edit(w.edits, w.online, recordOf(slug), changed(text, { cover: '/covers/' + name, spine: cover.spine, aspect: cover.aspect })) } : w;
    });
  };
  const lookFor = async (slug: string, title: string, addresses: string[], take: boolean) => {
    setFound((all) => ({ ...all, [slug]: null }));
    const all = await fetchCovers(addresses, title);
    setFound((others) => ({ ...others, [slug]: all }));
    if (take && all[0]) setCover(slug, all[0]);
  };
  const add = (one: Found, status: string, group: string) => {
    const at = newAddress(books, one);
    setDialog(null);
    if ('already' in at) { show(at.already); say('It is on your shelves already'); return; }
    const slug = at.slug || 'book-' + key();
    write(recordOf(slug), () => changed(written({ title: one.title, isbn: one.isbn, author: one.author, group, status, pages: one.pages }), {}));
    setShelf(status); setOpen(slug); setPage(false);
    if (one.covers.length) void lookFor(slug, one.title, one.covers, true);
  };
  const show = (slug: string) => { const it = books.find((other) => other.slug === slug); if (it) { setShelf(it.status); setOpen(slug); } };
  const remove = ({ slug, title }: Book) => {
    const links = garden.bookMentions.get(slug)?.length ?? 0;
    write(recordOf(slug), () => null); write(pageOf(slug), () => null); setOpen(null);
    back(`“${title}” is deleted${links ? `. ${links === 1 ? 'A note in the Garden links' : links + ' notes in the Garden link'} to it` : ''}`);
  };
  const groups = [...new Set(books.map(({ group }) => group))].filter(Boolean).sort((a, b) => a.localeCompare(b));

  return (
    <div className="rooms" data-looking={looking || undefined}>
      <FilesBar bar={bar} showWrong={() => { const [first] = wrong.keys(); if (first) show(first); else setDialog('shelves'); setLooking(false); }} />
      {work.noKey && <NoKey say={say} />}
      <div className="desk-filters rooms-switch" role="group" aria-label="Write or look">
        <button type="button" aria-pressed={!looking} onClick={() => setLooking(false)}>Write</button>
        <button type="button" aria-pressed={looking} onClick={() => setLooking(true)}>Look</button>
      </div>
      <div className="rooms-both">
        <div className="room-form">
          <BookRows
            books={seen} room={room} shelf={here} setShelf={(id) => { setShelf(id); setOpen(null); }} groups={groups} open={open} setOpen={(slug) => { setOpen(slug); setPage(false); }} wrong={wrong}
            mark={(slug) => { const mine = work.edits[recordOf(slug)] ?? work.edits[pageOf(slug)]; return !mine ? null : work.edits[recordOf(slug)]?.was === null ? 'New' : 'Changed'; }}
            move={(slug, to) => setRoom(place(room, books, slug, to))} sort={(how) => { back('The shelf is in another order'); setRoom(ordered(room, books, here, onShelf(here, books, {}).sort(how ?? (() => 0)).map(({ slug }) => slug))); }}
            onAdd={() => setDialog('add')} onShelves={() => setDialog('shelves')}
            form={book && (
              <BookForm
                key={book.slug} book={book} record={books.find(({ slug }) => slug === open)!} shelves={room.shelves} groups={groups} wrong={wrong.get(book.slug) ?? []} say={say}
                place={[onShelf(book.status, books, room.order).findIndex(({ slug }) => slug === open), books.filter(({ status }) => status === book.status).length]} move={(to) => setRoom(place(room, books, book.slug, to))}
                change={(next) => setBook(book.slug, next)} write={(words) => write(pageOf(book.slug), () => (words.trim() ? words.replace(/\n*$/, '\n') : null))} onPage={setPage}
                covers={book.slug in found ? found[book.slug] : undefined} setCover={(cover) => setCover(book.slug, cover)} setBack={(cover) => setBack(book.slug, cover)}
                look={async () => {
                  setFound((all) => ({ ...all, [book.slug]: null }));
                  try { const { books: some } = await ask<{ books: Found[] }>('rooms/library/find?q=' + encodeURIComponent(book.isbn || book.title + (/[^\x20-\x7e]/.test(book.title) ? '' : ' ' + book.author))); await lookFor(book.slug, book.title, [...new Set(some.slice(0, 4).flatMap((one) => one.covers))].slice(0, 12), false); }
                  catch (e) { setFound((all) => ({ ...all, [book.slug]: [] })); failed(e); }
                }}
                online={!!work.online[recordOf(book.slug)]} onOlder={work.noKey ? undefined : () => setDialog('older')} remove={() => remove(book)}
              />
            )}
          />
          <Gone slugs={deleted} nameOf={nameOf} forget={forget} />
        </div>
        <div className="rooms-look">
          {book && (
            <div className="desk-filters" role="group" aria-label="Look at">
              <button type="button" aria-pressed={!page} onClick={() => setPage(false)}>On the shelf</button>
              <button type="button" aria-pressed={page} onClick={() => setPage(true)}>Its page</button>
            </div>
          )}
          <Look room="library" tell={{ library: { books: book && page ? [book] : seen, shelves: room.shelves, show: book?.slug ?? null, page: !!book && page } }} />
        </div>
      </div>
      {dialog === 'add' && <AddBook books={books} shelves={room.shelves} shelf={here} groups={groups} add={add} show={(slug) => { setDialog(null); show(slug); }} onSignedOut={onSignedOut} onClose={() => setDialog(null)} />}
      {dialog === 'shelves' && <ShelvesForm room={room} books={books} change={setRoom} wrong={wrong.get('') ?? []} onClose={() => setDialog(null)} />}
      {dialog === 'older' && book && (
        <Older<{ text: string; words: string | null; pictures: Record<string, string> }>
          from={'rooms/library/versions?of=' + book.slug} one={(id) => `rooms/library/versions?of=${book.slug}&at=${id}`} hint={`“${book.title}” as it was, its page included. It goes into the form first: nothing changes online until you publish it.`}
          onClose={() => setDialog(null)} onSignedOut={onSignedOut}
          take={({ text, words, pictures }) => {
            back('The older version is in the form');
            const { slug, status } = book, old = JSON.parse(text) as BookRecord & { order?: number };
            delete old.order;
            // (It stays on the shelf it is on now. A picture that is gone comes back with it.)
            const again = Object.fromEntries(Object.entries(pictures).map(([name, data]) => [name, `data:image/${name.endsWith('.png') ? 'png' : 'webp'};base64,${data}`]));
            addPictures(again);
            write(recordOf(slug), () => changed(written(old), { status })); write(pageOf(slug), () => words);
          }}
        />
      )}
    </div>
  );
}
