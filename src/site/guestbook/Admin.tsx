import { useEffect, useState } from 'react';
import { guestNumber, longDay, thumbUrl } from '../../guestbook/api';
import './guestbook.css';

/**
 * The guest book's back office, for Hassan only: /guestbook/admin, behind his password (the server
 * checks it, and keeps him signed in for a week in that browser). Hide, show, delete, restore and
 * reply; every action is in the log below, and every one can be undone by its opposite.
 */
type AdminPage = { id: string; number: number; name: string; created: number; reply: string | null; hidden: boolean; deleted: number | null; reports: number; country: string | null };
/** A letter from the contact page (they come by email too). */
type Message = { id: string; name: string; email: string | null; message: string; country: string | null; created: number; mailed: number };
type LogEntry = { id: number; at: number; actor: string; action: string; page: string; detail: string | null };

async function ask<T>(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((body as { error?: string }).error ?? 'Not answering');
  return body as T;
}

export default function Admin() {
  const [pages, setPages] = useState<AdminPage[]>([]);
  const [reports, setReports] = useState<{ page: string; reason: string; created: number }[]>([]);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let alive = true;
    Promise.all([ask<{ pages: AdminPage[]; reports: typeof reports }>('/api/guestbook/admin/pages'), ask<{ log: LogEntry[] }>('/api/guestbook/admin/log'), ask<{ messages: Message[] }>('/api/guestbook/admin/messages')])
      .then(([list, entries, post]) => { if (alive) { setMessages(post.messages); setPages(list.pages); setReports(list.reports); setLog(entries.log); setError(null); setSignedOut(false); } })
      .catch((e) => { if (alive) { if ((e as Error).message === 'Sign in first') setSignedOut(true); else setError((e as Error).message); } });
    return () => { alive = false; };
  }, [version]);
  const act = async (id: string, action: string, reply?: string) => {
    try { await ask(`/api/guestbook/admin/pages/${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, reply }) }); setVersion((v) => v + 1); }
    catch (e) { setError((e as Error).message); }
  };
  const throwAway = async (m: Message) => {
    if (!confirm(`Delete ${m.name}’s letter? This can’t be undone.`)) return;
    try { await ask(`/api/guestbook/admin/messages/${m.id}`, { method: 'POST' }); setVersion((v) => v + 1); }
    catch (e) { setError((e as Error).message); }
  };
  const signIn = async (password: string) => {
    setBusy(true); setError(null);
    try {
      await ask('/api/guestbook/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password }) });
      setVersion((v) => v + 1);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };
  const signOut = async () => {
    await fetch('/api/guestbook/admin/logout', { method: 'POST' }).catch(() => undefined);
    setPages([]); setLog([]); setMessages([]); setSignedOut(true);
  };

  if (signedOut) return (
    <div className="gba">
      <h1 tabIndex={-1}>Back office</h1>
      <form className="gba-login" onSubmit={(event) => { event.preventDefault(); void signIn(String(new FormData(event.currentTarget).get('password') ?? '')); }}>
        <label>Password <input name="password" type="password" autoComplete="current-password" required autoFocus /></label>
        <button type="submit" disabled={busy}>{busy ? 'Checking…' : 'Sign in'}</button>
        {error && <p className="gba-error" role="alert">{error}</p>}
      </form>
    </div>
  );

  return (
    <div className="gba">
      <h1 tabIndex={-1}>Back office</h1>
      <button type="button" className="gba-signout" onClick={() => void signOut()}>Sign out</button>
      {error && <p className="gba-error" role="alert">{error}</p>}
      <h2>Letters</h2>
      {!messages.length && <p>None yet.</p>}
      <ul className="gba-post">
        {messages.map((m) => (
          <li key={m.id}>
            <strong dir="auto">{m.name}</strong> <span>{longDay(m.created)}{m.country ? ` · ${m.country}` : ''}{m.mailed ? '' : ' · not emailed, only here'}</span>
            <p dir="auto">{m.message}</p>
            <div className="gba-actions">
              {m.email && <a href={`mailto:${m.email}`}>Reply to {m.email}</a>}
              <button type="button" onClick={() => void throwAway(m)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
      <h2>Guest book pages</h2>
      <ul className="gba-list">
        {pages.map((p) => (
          <li key={p.id} data-state={p.deleted ? 'deleted' : p.hidden ? 'hidden' : 'live'}>
            <img src={thumbUrl(p.id)} alt="" loading="lazy" onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} />
            <div>
              <strong dir="auto">{p.name}</strong> <span>Guest {guestNumber(p.number)} · {longDay(p.created)}{p.country ? ` · ${p.country}` : ''}</span>
              <p>{p.deleted ? 'Deleted' : p.hidden ? 'Hidden' : 'In the book'}{p.reports ? ` · ${p.reports} report${p.reports === 1 ? '' : 's'}: ${reports.filter((r) => r.page === p.id).map((r) => r.reason).join(', ')}` : ''}</p>
              <div className="gba-actions">
                <a href={`/guestbook/${p.id}`}>Open</a>
                {p.hidden ? <button type="button" onClick={() => void act(p.id, 'show')}>Show</button> : <button type="button" onClick={() => void act(p.id, 'hide')}>Hide</button>}
                {p.deleted ? <button type="button" onClick={() => void act(p.id, 'restore')}>Restore</button> : <button type="button" onClick={() => { if (confirm(`Delete ${p.name}’s page? (It can be restored from here.)`)) void act(p.id, 'delete'); }}>Delete</button>}
                <button type="button" onClick={() => { const reply = prompt('Your reply (a sticky note on their page; empty to remove):', p.reply ?? ''); if (reply !== null) void act(p.id, 'reply', reply); }}>{p.reply ? 'Edit reply' : 'Reply'}</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <h2>Log</h2>
      <ol className="gba-log">
        {log.map((l) => <li key={l.id}>{new Date(l.at).toLocaleString('en-GB')} · {l.actor} · {l.action} · {pages.find((p) => p.id === l.page)?.name ?? l.page}{l.detail ? ` · “${l.detail}”` : ''}</li>)}
      </ol>
    </div>
  );
}
