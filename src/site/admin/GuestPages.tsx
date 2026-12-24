import { useState } from 'react';
import { countryName, guestNumber } from '../../guestbook/api';
import { BIN_DAYS } from '../../guestbook/doc';
import type { Say } from './Admin';
import { ago, day, exactly, type AdminPage, type Report } from './desk';

type Filter = 'all' | 'reported' | 'hidden' | 'deleted';
const filters: [Filter, string, (p: AdminPage) => boolean][] = [['all', 'In the book', (p) => !p.hidden && !p.deleted], ['reported', 'Reported', (p) => p.reports > 0 && !p.deleted], ['hidden', 'Hidden', (p) => p.hidden && !p.deleted], ['deleted', 'Deleted', (p) => !!p.deleted]];
const reasons: Record<string, string> = { unkind: 'hateful or unkind', sexual: 'sexual or violent', private: 'private details', spam: 'spam', other: 'something else' };

/** The guest book's pages, as they are now, with everything that can be done to one under it. */
export function GuestPages({ pages, total, more, reports, act, say }: { pages: AdminPage[]; total: number; more: () => void; reports: Report[]; act: (path: string, body: unknown) => Promise<boolean>; say: Say }) {
  const [filter, setFilter] = useState<Filter>(() => (pages.some(filters[1][2]) ? 'reported' : 'all'));
  const [noting, setNoting] = useState<string | null>(null);
  const [erasing, setErasing] = useState<string | null>(null);
  const shown = pages.filter(filters.find(([id]) => id === filter)![2]);
  // (Those that wait for a decision are always among the pages read; of the others there may be more.)
  const older = pages.length < total;
  /**
   * Every one of these can be taken back by its opposite; except calling a page fine that was never hidden, and
   * hiding or showing one that was reported (showing it calls it fine, and its reports are gone).
   */
  const change = async (p: AdminPage, action: string, words: string, back: string) => {
    if (await act('pages/' + p.id, { action })) say(words, (action === 'show' && !p.hidden) || (p.reports > 0 && ['show', 'hide'].includes(action)) ? undefined : () => void act('pages/' + p.id, { action: back }));
  };
  if (!pages.length) return <p className="desk-empty">Nobody has signed the guest book yet.</p>;
  return (
    <div className="book">
      <div className="desk-filters" role="group" aria-label="Which pages">
        {filters.map(([id, name, keep]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name} <span>{pages.filter(keep).length}{older && (id === 'all' || id === 'deleted') && '+'}</span></button>)}
      </div>
      {!shown.length && <p className="desk-empty">{filter === 'reported' ? 'Nothing reported. All good.' : 'None here.'}</p>}
      <ul>
        {shown.map((p) => (
          <li key={p.id}>
            <Picture page={p} />
            <h2><bdi>{p.name}</bdi></h2>
            <p>Guest {guestNumber(p.number)}, <time dateTime={new Date(p.created).toISOString()} title={exactly(p.created)}>{ago(p.created)}</time>{p.country && `, ${countryName(p.country)}`}</p>
            {p.deleted && <p>Erased for good after {day(p.deleted + BIN_DAYS * 86_400_000)}</p>}
            {p.reports > 0 && <p className="book-reported">Reported {p.reports === 1 ? 'once' : `${p.reports} times`}: {[...new Set(reports.filter((r) => r.page === p.id).map((r) => reasons[r.reason] ?? r.reason))].join(', ')}{p.hidden && '. Hidden'}</p>}
            {noting === p.id ? (
              <form onSubmit={(event) => { event.preventDefault(); const reply = String(new FormData(event.currentTarget).get('reply') ?? ''); void act('pages/' + p.id, { action: 'reply', reply }).then((done) => { if (done) { setNoting(null); say(reply.trim() ? 'Your note is on the page' : 'Note taken off'); } }); }}>
                <textarea name="reply" aria-label={`A note on ${p.name}’s page`} dir="auto" rows={3} maxLength={280} defaultValue={p.reply ?? ''} placeholder="A sticky note on their page" autoFocus />
                <div className="book-do"><button type="submit" className="desk-main">Stick it on</button><button type="button" onClick={() => setNoting(null)}>Never mind</button></div>
              </form>
            ) : (
              <>
                {p.reply && <p className="book-note" dir="auto">{p.reply}</p>}
                <div className="book-do">
                  {!p.hidden && !p.deleted && <a href={`/guestbook/${p.id}`}>Open</a>}
                  {!p.deleted && <button type="button" onClick={() => setNoting(p.id)}>{p.reply ? 'Edit note' : 'Leave a note'}</button>}
                  {!p.deleted && (p.hidden || p.reports > 0) && <button type="button" onClick={() => void change(p, 'show', `${p.name}’s page is in the book`, 'hide')}>{p.hidden ? 'Put it back' : 'It’s fine'}</button>}
                  {!p.deleted && !p.hidden && <button type="button" onClick={() => void change(p, 'hide', `${p.name}’s page is hidden`, 'show')}>Hide</button>}
                  {p.deleted && (erasing === p.id
                    ? <span role="group" aria-label={`Erase ${p.name}’s page for good?`}>Erase it for good? <button type="button" className="is-danger" autoFocus onClick={() => void act('pages/' + p.id, { action: 'erase' }).then((done) => { if (done) { setErasing(null); say(`${p.name}’s page is erased`); } })}>Yes, erase it</button><button type="button" onClick={() => setErasing(null)}>Keep it</button></span>
                    : <button type="button" onClick={() => setErasing(p.id)}>Erase now</button>)}
                  {p.deleted ? erasing !== p.id && <button type="button" onClick={() => void change(p, 'restore', `${p.name}’s page is restored`, 'delete')}>Restore</button> : <button type="button" onClick={() => void change(p, 'delete', `${p.name}’s page is deleted`, 'restore')}>Delete</button>}
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
      {older && <div className="book-do"><button type="button" onClick={more}>Show older pages</button></div>}
    </div>
  );
}

function Picture({ page }: { page: AdminPage }) {
  const [none, setNone] = useState(false);
  return none ? <div className="book-picture">No picture</div> : <img className="book-picture" src={`/api/guestbook/admin/pages/${page.id}/thumb`} alt={`${page.name}’s page`} loading="lazy" onError={() => setNone(true)} />;
}
