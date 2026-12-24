import { useCallback, useEffect, useMemo, useState } from 'react';
import { garden, type Book } from '../../content/house';
import { onShelf, picturesOf, whatChanges, written, gitName, type BookRecord, type LibraryRoom as Shelving } from '../../content/libraryModel';
import { AddBook, type Found } from './AddBook';
import type { Say } from './Admin';
import { BookForm } from './BookForm';
import { BookRows } from './BookRows';
import { builtFiles, changed, edit, newAddress, ordered, pageOf, place, recordOf, ROOM, stands, textOf, wrongs, type Edits, type Online } from './bookFiles';
import { coverName, fetchCovers, type Cover } from './covers';
import { ask } from './desk';
import { key } from './formDraft';
import { Look, NoKey, Older, Rebuilding, started, useProgress } from './roomParts';
import { ShelvesForm } from './ShelvesForm';

/**
 * The Library, changed without touching a file: books are found by name or ISBN and come with their cover and
 * spine, stand on whichever shelf and in whichever place, and have a page to write on. Publish sends the files
 * that changed to the server (server/library.ts), which commits them. Until then they are kept in this browser.
 */
type Work = { online: Online; edits: Edits; /** Covers that this site does not have yet, by name. */ covers: Record<string, string>; noKey: boolean };
const KEPT = 'hds-desk-library', KEPT_COVERS = 'hds-desk-library-covers';
const kept = <T,>(key: string, none: T): T => { try { return (JSON.parse(localStorage.getItem(key) ?? 'null') as T) ?? none; } catch { return none; } };
const keep = (key: string, value: object) => { try { if (Object.keys(value).length) localStorage.setItem(key, JSON.stringify(value)); else localStorage.removeItem(key); } catch { /* a private window, or full: kept as long as it is open */ } };
/** The files as they are online: those that this site was built from, and from GitHub only what changed since. */
async function readOnline(): Promise<{ online: Online; noKey: boolean }> {
  const [here, { files }] = await Promise.all([builtFiles(), ask<{ files: Record<string, string> | null }>('rooms/library')]);
  if (!files) return { online: here, noKey: true };
  const names = Object.keys(files), online: Online = {}, waiting = [...names];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let name = waiting.pop(); name; name = waiting.pop()) online[name] = here[name]?.sha === files[name] ? here[name] : { sha: files[name], text: (await ask<{ text: string }>('rooms/library/file?name=' + encodeURIComponent(name))).text };
  }));
  return { online: Object.fromEntries(names.map((name) => [name, online[name]])), noKey: false };
}
const clashes = ({ online, edits }: Work) => Object.keys(edits).filter((file) => (online[file]?.sha ?? null) !== edits[file].was);

export function LibraryRoom({ say, onSignedOut }: { say: Say; onSignedOut: () => void }) {
  const [work, setWork] = useState<Work | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useProgress();
  const [open, setOpen] = useState<string | null>(null);
  const [shelf, setShelf] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [page, setPage] = useState(false);
  const [dialog, setDialog] = useState<'add' | 'shelves' | 'older' | null>(null);
  /** What the catalogues had for a book, to choose from; null while they are asked. */
  const [found, setFound] = useState<Record<string, Cover[] | null>>({});

  const failed = useCallback((e: unknown) => { if ((e as { status?: number }).status === 401) onSignedOut(); else setError((e as Error).message); }, [onSignedOut]);
  /** Reads what is online; `mine` is what is being written here, which is never lost to it. */
  const load = useCallback(async (mine: Pick<Work, 'edits' | 'covers'> = { edits: kept(KEPT, {}), covers: kept(KEPT_COVERS, {}) }) => {
    try {
      const [now, here] = await Promise.all([readOnline(), builtFiles()]);
      // (What is the same online by now is no change any more.)
      const edits = Object.fromEntries(Object.entries(mine.edits).filter(([file, { text }]) => (now.online[file]?.text ?? null) !== text));
      // A cover is kept until the site has it: its book is still being changed, or published but not built yet.
      const covers = Object.fromEntries(Object.entries(mine.covers).filter(([name]) => { const file = recordOf(name.split('--')[0]); return file in edits || (now.online[file] && here[file]?.sha !== now.online[file].sha); }));
      setWork({ ...now, edits, covers }); setError(null);
    } catch (e) { failed(e); }
  }, [failed]);
  useEffect(() => { const first = window.setTimeout(() => void load()); return () => clearTimeout(first); }, [load]);
  const edits = work?.edits, covers = work?.covers;
  useEffect(() => { if (edits) keep(KEPT, edits); }, [edits]);
  useEffect(() => { if (covers) keep(KEPT_COVERS, covers); }, [covers]);

  const now = useMemo(() => work && stands(work.online, work.edits), [work]);
  const wrong = useMemo(() => (work ? wrongs(work.online, work.edits) : new Map<string, string[]>()), [work]);
  // What the room is shown: covers that are only here yet, as they are.
  const seen = useMemo(() => now?.books.map((book) => { const mine = (path?: string) => (path && work!.covers[path.slice('/covers/'.length)]) || path; return { ...book, cover: mine(book.cover), back: mine(book.back) }; }) ?? [], [now, work]);
  if (!work || !now) return error ? <p className="desk-error" role="alert">{error} <button type="button" onClick={() => void load()}>Try again</button></p> : <p className="desk-wait">Opening the room…</p>;

  const { room, books } = now, book = seen.find(({ slug }) => slug === open), here = shelf && room.shelves.some(({ id }) => id === shelf) ? shelf : room.shelves[0].id;
  const files = Object.keys(work.edits), clash = clashes(work);
  /** Changes a file, whatever else happened to it meanwhile. */
  const write = (file: string, make: (text: string | null) => string | null) => setWork((w) => w && { ...w, edits: edit(w.edits, w.online, file, make(textOf(file, w.online, w.edits))) });
  const setBook = (slug: string, next: Partial<BookRecord>) => { write(recordOf(slug), (text) => text && changed(text, next)); if (next.status) setShelf(next.status); };
  const setRoom = (next: Shelving) => write(ROOM, () => written(next));
  const back = (words: string) => { const { edits: before, covers: pictures } = work; say(words, () => setWork((w) => w && { ...w, edits: before, covers: { ...w.covers, ...pictures } })); };
  const setBack = (slug: string, { data }: Cover) => {
    const name = coverName(slug, data);
    setWork((w) => w && { ...w, covers: { ...w.covers, [name]: data } }); setBook(slug, { back: '/covers/' + name });
  };
  const setCover = (slug: string, cover: Cover) => {
    const name = coverName(slug, cover.data);
    setWork((w) => {
      const text = w && textOf(recordOf(slug), w.online, w.edits);
      return w && text ? { ...w, covers: { ...w.covers, [name]: cover.data }, edits: edit(w.edits, w.online, recordOf(slug), changed(text, { cover: '/covers/' + name, spine: cover.spine, aspect: cover.aspect })) } : w;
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
  const publish = async () => {
    setBusy(true); setError(null);
    try {
      const pictures = files.flatMap((file) => {
        const text = /\.json$/.test(file) && file !== ROOM && work.edits[file].text;
        return text ? picturesOf(JSON.parse(text) as BookRecord).flatMap((name) => (work.covers[name] ? [{ name, data: work.covers[name].slice(work.covers[name].indexOf(',') + 1) }] : [])) : [];
      });
      const { commit } = await ask<{ commit: string }>('rooms/library', { changes: files.map((file) => ({ file, ...work.edits[file] })), covers: pictures });
      const online = { ...work.online };
      for (const file of files) { const { text } = work.edits[file]; if (text === null) delete online[file]; else online[file] = { text, sha: await gitName(text) }; }
      setWork((w) => w && { ...w, online, edits: Object.fromEntries(Object.entries(w.edits).filter(([file, { text }]) => (online[file]?.text ?? null) !== text)) });
      setProgress(started(commit));
    } catch (e) { if ((e as { status?: number }).status === 409) await load(work); else failed(e); }
    finally { setBusy(false); }
  };
  const drop = () => { back('Your changes are thrown away'); setWork({ ...work, edits: {} }); setOpen(null); };
  const deleted = files.flatMap((file) => (/^books\/.*\.json$/.test(file) && work.edits[file].text === null && work.online[file] ? [{ file, slug: file.slice(6, -5), title: (JSON.parse(work.online[file].text) as BookRecord).title }] : []));
  const nameOf = (file: string) => { const record = file.replace(/md$/, 'json'), text = file !== ROOM && (work.edits[record]?.text ?? work.online[record]?.text); return file === ROOM ? 'the shelves' : text ? (JSON.parse(text) as BookRecord).title : file; };
  const groups = [...new Set(books.map(({ group }) => group))].filter(Boolean).sort((a, b) => a.localeCompare(b));

  return (
    <div className="rooms" data-looking={looking || undefined}>
      <div className="rooms-bar">
        <p role="status">
          {error ? <span className="room-wrong">{error}</span>
            : clash.length ? <>Changed somewhere else since you wrote this: {[...new Set(clash.map(nameOf))].join(', ')}.</>
            : files.length ? (wrong.size ? <>Not ready to publish: {[...wrong.keys()].map((slug) => (slug ? books.find((other) => other.slug === slug)?.title || 'a book' : 'the shelves')).join(', ')}.</> : <>Not online yet: {whatChanges(files.map((file) => ({ file, isNew: work.edits[file].was === null, text: work.edits[file].text })), (slug) => nameOf(recordOf(slug)))}.</>)
            : <Rebuilding progress={progress} to="/library" />}
        </p>
        <div className="room-line">
          {clash.length ? <>
            <button type="button" className="desk-plain" onClick={() => setWork({ ...work, edits: Object.fromEntries(Object.entries(work.edits).filter(([file]) => !clash.includes(file))) })}>Take those online</button>
            <button type="button" className="desk-plain" onClick={() => setWork({ ...work, edits: Object.fromEntries(Object.entries(work.edits).map(([file, mine]) => [file, { ...mine, was: work.online[file]?.sha ?? null }])) })}>Keep mine, over them</button>
          </> : <>
            {wrong.size > 0 && <button type="button" className="desk-plain" onClick={() => { const [first] = wrong.keys(); if (first) show(first); else setDialog('shelves'); setLooking(false); }}>Show me</button>}
            {files.length > 0 && <button type="button" className="desk-plain" onClick={drop}>Throw away</button>}
            {!work.noKey && <button type="button" className="desk-main" disabled={busy || !files.length || wrong.size > 0} onClick={() => void publish()}>{busy ? 'Publishing…' : 'Publish'}</button>}
          </>}
        </div>
      </div>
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
          {deleted.length > 0 && <ul className="room-card books-gone">{deleted.map(({ file, slug, title }) => <li key={file}><span dir="auto">{title}</span> <em>Deleted, still online until you publish</em><button type="button" className="desk-plain" onClick={() => { setWork((w) => w && { ...w, edits: Object.fromEntries(Object.entries(w.edits).filter(([name]) => name !== file && name !== pageOf(slug))) }); }}>Bring it back</button></li>)}</ul>}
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
          from={'rooms/library/versions?book=' + book.slug} one={(id) => `rooms/library/versions?book=${book.slug}&at=${id}`} hint={`“${book.title}” as it was, its page included. It goes into the form first: nothing changes online until you publish it.`}
          onClose={() => setDialog(null)} onSignedOut={onSignedOut}
          take={({ text, words, pictures }) => {
            back('The older version is in the form');
            const { slug, status } = book, old = JSON.parse(text) as BookRecord & { order?: number };
            delete old.order;
            // (It stays on the shelf it is on now. A picture that is gone comes back with it.)
            const again = Object.fromEntries(Object.entries(pictures).map(([name, data]) => [name, `data:image/${name.endsWith('.png') ? 'png' : 'webp'};base64,${data}`]));
            setWork((w) => w && { ...w, covers: { ...w.covers, ...again } });
            write(recordOf(slug), () => changed(written(old), { status })); write(pageOf(slug), () => words);
          }}
        />
      )}
    </div>
  );
}
