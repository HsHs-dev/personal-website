import { useId, useRef, useState } from 'react';
import type { Book } from '../../content/house';
import type { BookRecord, Shelf } from '../../content/libraryModel';
import { spineOf } from '../library/books';
import type { Say } from './Admin';
import { BookTurn } from './BookTurn';
import { fetchCover, readCover, type Cover } from './covers';
import { Words } from './Words';

/** A book as a form: what it is, where it stands, how it looks, and what I think of it. */
export function BookForm({ book, record, shelves, groups, wrong, say, place: [at, of], move, change, write, onPage, covers, setCover, setBack, look, online, onOlder, remove }: {
  /** As it is shown (a cover that is only here yet included). */ book: Book; /** As it is written. */ record: Book;
  shelves: Shelf[]; groups: string[]; wrong: string[]; say: Say;
  place: [at: number, of: number]; move: (to: number) => void;
  change: (next: Partial<BookRecord>) => void; write: (words: string) => void; onPage: (page: boolean) => void;
  /** What the catalogues have; null while they are asked, undefined if they were not. */ covers: Cover[] | null | undefined;
  setCover: (cover: Cover) => void; setBack: (cover: Cover) => void; look: () => Promise<void>;
  online: boolean; onOlder?: () => void; remove: () => void;
}) {
  const names = useId(), file = useRef<HTMLInputElement>(null);
  /** Which side a picture is for. */
  const side = useRef<'cover' | 'back'>('cover');
  const [link, setLink] = useState<string | null>(null);
  const [backLink, setBackLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mine = (cover: Cover | null) => { if (cover) { setCover(cover); setLink(null); if (cover.height < 500) say('It is on, but the picture is small: it will look soft'); } else say('That picture can’t be a cover. Try a larger JPG or PNG.'); };
  const behind = (cover: Cover | null) => { if (cover) { setBack(cover); setBackLink(null); } else say('That picture can’t be a back. Try a larger JPG or PNG.'); };
  const pick = (which: 'cover' | 'back') => { side.current = which; file.current?.click(); };
  const fromLink = async (which: 'cover' | 'back') => {
    setBusy(true);
    try { (which === 'back' ? behind : mine)(await fetchCover(((which === 'back' ? backLink : link) ?? '').trim(), book.title, true)); } catch (e) { say((e as Error).message); } finally { setBusy(false); }
  };
  const fromCover = async () => { const blob = await fetch(book.cover!).then((res) => (res.ok ? res.blob() : null), () => null), cover = blob && (await readCover(blob, book.title, true)); if (cover) change({ spine: cover.spine }); else say('The cover didn’t load. Try again in a minute.'); };
  // (The words are kept as they are typed; the file ends with one line's end.)
  const [words, setWords] = useState(record.reflection ?? '');
  const [came, setCame] = useState(record.reflection);
  if (came !== record.reflection) { setCame(record.reflection); if ((record.reflection ?? '').trim() !== words.trim()) setWords(record.reflection ?? ''); }
  return (
    <div className="room-in">
      <div className="book-first">
        <BookTurn book={book} />
        <div className="room-form" onFocus={() => onPage(false)}>
          <label className="room-label">Title<textarea rows={2} value={book.title} dir="auto" autoFocus={!book.title} onChange={(event) => change({ title: event.target.value.replace(/\n/g, ' ') })} /></label>
          <label className="room-label">Written by<input value={book.author} dir="auto" onChange={(event) => change({ author: event.target.value })} /></label>
          <div className="room-line">
            <label className="room-label">Shelf<select value={book.status} onChange={(event) => change({ status: event.target.value })}>{shelves.map(({ id, button }) => <option key={id} value={id}>{button}</option>)}</select></label>
            <label className="room-label">Category<input value={book.group} dir="auto" list={names} onChange={(event) => change({ group: event.target.value })} /></label>
            <datalist id={names}>{groups.map((name) => <option key={name} value={name} />)}</datalist>
          </div>
          <div className="room-line">
            <label className="room-label">Pages<input value={book.pages ?? ''} inputMode="numeric" maxLength={5} onChange={(event) => change({ pages: Number(event.target.value.replace(/\D/g, '')) || undefined })} /></label>
            <label className="room-label">ISBN<input value={book.isbn ?? ''} dir="ltr" maxLength={20} onChange={(event) => change({ isbn: event.target.value || undefined })} /></label>
          </div>
        </div>
      </div>
      {wrong.length > 0 && <ul className="room-wrong">{wrong.map((words) => <li key={words}>{words}</li>)}</ul>}
      {of > 1 && (
        <fieldset className="room-kept">
          <legend>Its place on the shelf: {at + 1} of {of}</legend>
          <div className="room-line">
            <button type="button" className="desk-plain" disabled={at === 0} onClick={() => move(0)}>First</button>
            <button type="button" className="desk-plain" disabled={at === 0} onClick={() => move(at - 1)}>One earlier</button>
            <button type="button" className="desk-plain" disabled={at === of - 1} onClick={() => move(at + 1)}>One later</button>
            <button type="button" className="desk-plain" disabled={at === of - 1} onClick={() => move(of - 1)}>Last</button>
          </div>
        </fieldset>
      )}
      <fieldset className="room-kept">
        <legend>Its cover and spine</legend>
        {covers === null ? <p className="desk-hint" role="status">Asking the catalogues for covers…</p>
          : covers && (covers.length ? (
            <div className="book-covers">{covers.map((cover, i) => <button key={cover.data.length + '-' + i} type="button" aria-pressed={book.cover === cover.data} aria-label={`Cover ${i + 1} of ${covers.length}, ${cover.height} pixels tall`} onClick={() => setCover(cover)}><img src={cover.data} alt="" /></button>)}</div>
          ) : <p className="desk-hint" role="status">The catalogues have no cover for it. Give it a picture of your own, or leave it plain: it gets a cloth one.</p>)}
        <div className="room-line">
          <button type="button" className="desk-plain" disabled={covers === null} onClick={() => void look()}>Look for covers</button>
          <button type="button" className="desk-plain" onClick={() => pick('cover')}>Use a picture</button>
          <button type="button" className="desk-plain" aria-expanded={link !== null} onClick={() => setLink(link === null ? 'https://' : null)}>From a link</button>
          {book.cover && <button type="button" className="desk-plain" onClick={() => change({ cover: undefined, aspect: undefined })}>Leave it plain</button>}
          <input ref={file} type="file" accept="image/*" hidden onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void readCover(picked, book.title, true).then(side.current === 'back' ? behind : mine); }} />
        </div>
        {link !== null && (
          <div className="room-line">
            <input value={link} type="url" dir="ltr" aria-label="The picture’s address" autoFocus onChange={(event) => setLink(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void fromLink('cover'); } if (event.key === 'Escape') setLink(null); }} />
            <button type="button" className="desk-plain" disabled={busy} onClick={() => void fromLink('cover')}>{busy ? 'Fetching…' : 'Use it'}</button>
          </div>
        )}
        <div className="room-line book-spine">
          <label><input type="color" value={spineOf(book)} onChange={(event) => change({ spine: event.target.value })} />The spine’s colour</label>
          {book.cover && <button type="button" className="desk-plain" onClick={() => void fromCover()}>The cover’s own</button>}
        </div>
      </fieldset>
      <fieldset className="room-kept">
        <legend>Its back</legend>
        {!book.back && <p className="desk-hint">A cloth one for now: your line about the book{book.isbn ? ', and the barcode of its ISBN' : ''}. A photo of the real one can take its place.</p>}
        <div className="room-line">
          <button type="button" className="desk-plain" onClick={() => pick('back')}>Use a picture of it</button>
          <button type="button" className="desk-plain" aria-expanded={backLink !== null} onClick={() => setBackLink(backLink === null ? 'https://' : null)}>From a link</button>
          {book.back && <button type="button" className="desk-plain" onClick={() => change({ back: undefined })}>The cloth one again</button>}
        </div>
        {backLink !== null && (
          <div className="room-line">
            <input value={backLink} type="url" dir="ltr" aria-label="The address of the picture of its back" autoFocus onChange={(event) => setBackLink(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void fromLink('back'); } if (event.key === 'Escape') setBackLink(null); }} />
            <button type="button" className="desk-plain" disabled={busy} onClick={() => void fromLink('back')}>{busy ? 'Fetching…' : 'Use it'}</button>
          </div>
        )}
      </fieldset>
      <div className="room-form" onFocus={() => onPage(true)}>
        <label className="room-label">A line about it, beside it on the shelf and on its page<textarea rows={2} value={book.notes ?? ''} dir="auto" onChange={(event) => change({ notes: event.target.value.replace(/\n/g, ' ') || undefined })} /></label>
        <Words page label="Its page" hint="What you think of it, as long as you like. An empty line starts a new paragraph." value={words} change={(next) => { setWords(next); write(next); }} />
      </div>
      <footer>
        {online && <a className="desk-plain" href={'/library/' + book.slug} target="_blank" rel="noopener">See it online</a>}
        {online && onOlder && <button type="button" className="desk-plain" onClick={onOlder}>Older versions</button>}
        <button type="button" className="desk-plain is-danger" onClick={remove}>Delete the book</button>
      </footer>
    </div>
  );
}
