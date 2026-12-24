import { useCallback, useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ask, merge, PAGES, readDesk, type Desk } from './desk';
import { GuestPages } from './GuestPages';
import { History } from './History';
import { Letters } from './Letters';
import { Rooms } from './Rooms';
import './admin.css';

/**
 * The back office, for Hassan only: /admin, behind his password (the server checks it, and keeps him
 * signed in for a week in that browser). What comes through the letterbox is read and answered here,
 * the guest book is looked after, and the rooms are changed.
 */
type Tab = 'letters' | 'guestbook' | 'rooms' | 'history';
const TABS: string[] = ['guestbook', 'rooms', 'history'];
export type Say = (words: string, undo?: () => void) => void;

export default function Admin() {
  const [desk, setDesk] = useState<Desk | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => (typeof location !== 'undefined' && TABS.includes(location.hash.slice(1)) ? (location.hash.slice(1) as Tab) : 'letters'));
  const [note, setNote] = useState<{ words: string; undo?: () => void } | null>(null);
  const noteTimer = useRef(0);
  const pagesRead = useRef(PAGES);

  const say = useCallback<Say>((words, undo) => {
    window.clearTimeout(noteTimer.current);
    setNote({ words, undo });
    noteTimer.current = window.setTimeout(() => setNote(null), undo ? 8000 : 4000);
  }, []);
  const refresh = useCallback(async () => {
    try {
      const now = await readDesk(pagesRead.current);
      setDesk((was) => merge(was, now));
      setSignedOut(false); setError(now.unread.length ? now.unread.map((name) => name + ' didn’t load.').join(' ') : null);
    }
    catch (e) { if ((e as { status?: number }).status === 401) { setSignedOut(true); setDesk(null); } else setError((e as Error).message); }
  }, []);
  // Read when it opens, and again whenever he comes back to it.
  useEffect(() => {
    let last = 0;
    const look = () => { if (!document.hidden && Date.now() - last > 15_000) { last = Date.now(); void refresh(); } };
    const first = window.setTimeout(look);
    document.addEventListener('visibilitychange', look); window.addEventListener('focus', look);
    return () => { window.clearTimeout(first); document.removeEventListener('visibilitychange', look); window.removeEventListener('focus', look); };
  }, [refresh]);

  /** Something done on the server; what is on the desk follows. False if it didn't work. */
  const act = useCallback(async (path: string, body: unknown) => {
    try { await ask(path, body); await refresh(); return true; }
    catch (e) { if ((e as { status?: number }).status === 401) { setSignedOut(true); setDesk(null); } else say((e as Error).message); return false; }
  }, [refresh, say]);

  const out = useCallback(() => { setSignedOut(true); setDesk(null); }, []);
  const unread = desk?.letters?.filter((l) => !l.seen).length ?? 0;
  const waiting = desk?.pages?.filter((p) => p.reports > 0 && !p.deleted).length ?? 0;
  useEffect(() => { document.title = (unread ? `(${unread}) ` : '') + 'Back office · Hassan’s Digital Space'; }, [unread]);

  // Once the password is right he is in, whether or not the desk can be read: it says so itself.
  if (signedOut) return <SignIn onIn={() => { setSignedOut(false); setError(null); void refresh(); }} />;
  const tabs: [Tab, string, number][] = [['letters', 'Letters', unread], ['guestbook', 'Guest book', waiting], ['rooms', 'Rooms', 0], ['history', 'History', 0]];
  const open = (to: Tab) => { setTab(to); history.replaceState(history.state, '', to === 'letters' ? location.pathname : '#' + to); };
  return (
    <div className="desk">
      <header className="desk-head">
        <h1 tabIndex={-1}>Back office</h1>
        <nav aria-label="Back office">
          {tabs.map(([id, name, n]) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => open(id)}>{name}{n > 0 && <span className="desk-count">{n}<span className="visually-hidden">{id === 'letters' ? ' new' : ' reported'}</span></span>}</button>
          ))}
        </nav>
        <button type="button" className="desk-out" onClick={() => void ask('logout', {}).catch(() => undefined).then(() => { setDesk(null); setSignedOut(true); })}>Sign out</button>
      </header>
      {error && <p className="desk-error" role="alert">{error} <button type="button" onClick={() => void refresh()}>Try again</button></p>}
      {tab === 'rooms' ? <Rooms say={say} onSignedOut={out} />
        : !desk ? !error && <p className="desk-wait">Fetching the post…</p>
        : tab === 'letters' ? desk.letters && <Letters letters={desk.letters} canSend={desk.canSend} act={act} say={say} />
        : tab === 'guestbook' ? desk.pages && <GuestPages pages={desk.pages} total={desk.total} more={() => { pagesRead.current += PAGES; void refresh(); }} reports={desk.reports} act={act} say={say} />
        : desk.log && <History log={desk.log} />}
      <div className="desk-note" role="status">{note && <p>{note.words}{note.undo && <button type="button" onClick={() => { note.undo!(); setNote(null); }}>Undo</button>}</p>}</div>
    </div>
  );
}

function SignIn({ onIn }: { onIn: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = String(new FormData(event.currentTarget).get('password') ?? '');
    setBusy(true); setError(null);
    try { await ask('login', { password }); onIn(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <form className="desk-door" onSubmit={(event) => void submit(event)}>
      <h1 tabIndex={-1}>Back office</h1>
      <p>Staff only, and the staff is me.</p>
      <label>Password<input name="password" type="password" autoComplete="current-password" required autoFocus /></label>
      <button type="submit" className="desk-main" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
      {error && <p className="desk-error" role="alert">{error}</p>}
    </form>
  );
}
