import { useEffect, useRef, useState } from 'react';
import { repositoryOf, type ProjectRecord, type Repo, type Section } from '../../content/workModel';
import { ago } from './desk';
import { myRepos } from './fromGitHub';

/** My projects on GitHub, those that are not on the page first; one of them comes in with its README, its dates and its pictures. Or one by hand. */
export function AddProject({ records, sections, busy, failure, add, byHand, show, onSignedOut, onClose }: {
  records: Record<string, ProjectRecord>; sections: Section[]; /** The one that is being brought over. */ busy: string | null; failure: string | null;
  add: (repo: string, section: string) => void; byHand: (name: string, section: string) => void; show: (slug: string) => void; onSignedOut: () => void; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [repos, setRepos] = useState<Repo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [words, setWords] = useState('');
  const [to, setTo] = useState(sections[0].id);
  useEffect(() => { dialog.current?.showModal(); void myRepos().then(setRepos, (e: Error & { status?: number }) => { if (e.status === 401) onSignedOut(); else setError(e.message); }); }, [onSignedOut]);
  const mine = new Map(Object.entries(records).flatMap(([slug, { source }]) => { const name = repositoryOf(source ?? '')?.name.toLowerCase(); return name ? [[name, slug] as const] : []; }));
  // A link to somebody else's (or to one of an organisation) will do as well.
  const linked = repositoryOf(words.trim())?.name, asked = words.trim().toLowerCase();
  const found = (repos ?? []).filter(({ name, about }) => !asked || linked?.toLowerCase() === name.toLowerCase() || (name + ' ' + about).toLowerCase().includes(asked)).sort((a, b) => Number(mine.has(a.name.toLowerCase())) - Number(mine.has(b.name.toLowerCase())) || Number(a.fork || a.archived) - Number(b.fork || b.archived) || b.pushed - a.pushed);
  return (
    <dialog ref={dialog} className="draw" aria-label="Add a project" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="draw-in room-card">
        <header><h2>Add a project</h2><button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Close</button></header>
        <input className="desk-find" type="search" dir="auto" value={words} onChange={(event) => setWords(event.target.value)} placeholder="Find it, or paste its link on GitHub" aria-label="Find a project on GitHub" autoFocus />
        <label className="room-label">Into the section<select value={to} onChange={(event) => setTo(event.target.value)}>{sections.map(({ id, name }) => <option key={id} value={id}>{name || 'No name yet'}</option>)}</select></label>
        <p className="desk-hint" role="status">{busy ? 'Bringing it over: its README, its pictures, its dates…' : failure ?? error ?? (!repos ? 'Asking GitHub for your projects…' : found.length ? 'Your public projects on GitHub. One comes in as a draft: nothing is online until you publish.' : linked ? 'Not one of yours, but it can be added all the same.' : 'None of your public projects is called that.')}</p>
        <ol className="books-found" data-waiting={busy ? true : undefined}>
          {linked && !found.some(({ name }) => name.toLowerCase() === linked.toLowerCase()) && <li><button type="button" disabled={!!busy} onClick={() => add(linked, to)}><span className="books-name"><b dir="auto">{linked}</b></span><em>Add</em></button></li>}
          {found.map(({ name, about, language, pushed, fork, archived }) => {
            const there = mine.get(name.toLowerCase());
            return (
              <li key={name}>
                <button type="button" disabled={!!busy} onClick={() => (there ? show(there) : add(name, to))}>
                  <span className="books-name project-found"><b dir="auto">{name.split('/')[1]}</b><small dir="auto">{about || 'No description'}</small><small>{[language, fork && 'a fork', archived && 'archived', ago(pushed)].filter(Boolean).join(', ')}</small></span>
                  <em>{busy === name ? 'Coming…' : there ? 'On the page: open it' : 'Add'}</em>
                </button>
              </li>
            );
          })}
        </ol>
        <button type="button" className="desk-plain" disabled={!!busy} onClick={() => byHand(linked || !asked ? '' : words.trim(), to)}>Add one by hand</button>
      </div>
    </dialog>
  );
}
