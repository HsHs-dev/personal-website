import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import written from '../../../content/about.md?raw';
import { finish, readDraft, whatChanged, writeDraft, type Fault } from '../../content/aboutModel';
import { KEEPSAKES } from '../../content/ink';
import { useTheme } from '../theme';
import { AboutForm } from './AboutForm';
import type { Say } from './Admin';
import { ago, ask, exactly } from './desk';
import { artOf, nameOf, set, spoken, useDrawings } from './drawings';
import { toForm, type FormDraft } from './formDraft';
import type { Tell } from './RoomPreview';
import './rooms.css';

/**
 * The rooms, changed without touching a file. A form holds what is written in the room's file (content/about.md),
 * the room itself stands beside it and shows it as it is written, and Publish sends it to the server
 * (server/rooms.ts), which commits it; the site then rebuilds itself. Until then it is kept in this browser.
 */
type Online = { text: string; base: string | null };
type Draft = { base: string | null; draft: FormDraft; pictures: Record<string, string> };
type Progress = { before: string; since: number; state: 'building' | 'live' | 'late' };
/** The commit that the site online was built from (scripts/render-routes.mjs writes it down). */
const built = () => fetch('/built.json', { cache: 'no-store' }).then(async (res) => ((await res.json()) as { commit: string }).commit).catch(() => '');
const LATE = 12 * 60_000;
const KEPT = 'hds-desk-about';
const tidy = (text: string) => writeDraft(readDraft(text).draft);
const fresh = ({ text, base }: Online): Draft => ({ base, draft: toForm(readDraft(text).draft), pictures: {} });
const kept = (): Draft | null => { try { return JSON.parse(localStorage.getItem(KEPT) ?? 'null') as Draft | null; } catch { return null; } };

/** What is wrong, as somebody at a form would say it: the file's own wording is for whoever writes the file. */
const plainly = (faults: Fault[]) => faults.map((fault) => ({ ...fault, words: /^a stop is its year/.test(fault.words) ? 'It needs a year, in four numbers' : /^this stop has no name/.test(fault.words) ? 'It needs a name'
  : /has no story yet$/.test(fault.words) ? 'It has no story yet' : /^say in a few words/.test(fault.words) ? 'Say in a few words what the picture shows' : /^a note has no words/.test(fault.words) ? 'A note has no words'
  : /^the file begins/.test(fault.words) ? 'The greeting is empty' : /^a story has no headings/.test(fault.words) ? 'A line of the story begins with #, which would start a new stop' : fault.words[0].toUpperCase() + fault.words.slice(1) }));

export function Rooms({ say, onSignedOut }: { say: Say; onSignedOut: () => void }) {
  const [online, setOnline] = useState<Online | null>(null);
  const [work, setWork] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clash, setClash] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [looking, setLooking] = useState(false);
  const [older, setOlder] = useState(false);

  const failed = useCallback((e: unknown) => { if ((e as { status?: number }).status === 401) onSignedOut(); else setError((e as Error).message); }, [onSignedOut]);
  /** Reads what is online; `mine` is what is being written here, which is never lost to it. */
  const load = useCallback(async (mine = kept()) => {
    try {
      const answer = await ask<{ text: string | null; base?: string }>('rooms/about');
      const now: Online = answer.text === null ? { text: tidy(written), base: null } : { text: answer.text, base: answer.base! };
      setOnline(now); setError(null);
      if (mine && writeDraft(mine.draft) !== tidy(now.text)) {
        // (Written before the desk had its key: it began from the file this site was built from. If that is still the one, nothing happened meanwhile.)
        const from = mine.base ?? (tidy(written) === tidy(now.text) ? now.base : null);
        setWork({ ...mine, base: from }); setClash(from !== now.base);
      }
      else { setWork(fresh(now)); setClash(false); }
    } catch (e) { failed(e); }
  }, [failed]);
  useEffect(() => { const first = window.setTimeout(() => void load()); return () => clearTimeout(first); }, [load]);

  const text = useMemo(() => work && writeDraft(work.draft), [work]);
  const changed = !!online && text !== tidy(online.text);
  useEffect(() => {
    if (!work || !online) return;
    const keep = window.setTimeout(() => { try { if (changed) localStorage.setItem(KEPT, JSON.stringify(work)); else localStorage.removeItem(KEPT); } catch { /* a private window: kept as long as it is open */ } }, 300);
    return () => clearTimeout(keep);
  }, [work, online, changed]);

  const drawingsFailed = useDrawings(work?.draft.stops.flatMap(({ keepsakes }) => keepsakes) ?? []);
  // (Before the drawings are here, none of them is wrong.)
  const { about, faults: found, warnings } = work ? finish(work.draft, (keepsake) => {
    if (keepsake.kind === 'file') return { src: work.pictures[keepsake.what] ?? KEEPSAKES + keepsake.what, name: '' };
    const name = nameOf(keepsake);
    return name ? { src: artOf(name) ?? '', name: spoken(name) } : set ? undefined : { src: '', name: '' };
  }) : { about: null, faults: [], warnings: [] };
  const faults = plainly(found);

  // How the rebuilding goes, until it is done.
  useEffect(() => {
    if (progress?.state !== 'building') return;
    const { before, since } = progress;
    const timer = window.setInterval(() => void built().then((commit) => {
      if (commit && commit !== before) setProgress({ before, since, state: 'live' });
      else if (Date.now() - since > LATE) setProgress({ before, since, state: 'late' });
    }), 10_000);
    return () => clearInterval(timer);
  }, [progress]);

  if (!work || !online || !about) return error ? <p className="desk-error" role="alert">{error} <button type="button" onClick={() => void load()}>Try again</button></p> : <p className="desk-wait">Opening the room…</p>;

  const change = (draft: FormDraft) => setWork((now) => now && { ...now, draft });
  const publish = async () => {
    setBusy(true); setError(null);
    try {
      const used = new Set(work.draft.stops.flatMap(({ keepsakes }) => keepsakes.map(({ what }) => what)));
      const pictures = Object.entries(work.pictures).filter(([name]) => used.has(name)).map(([name, data]) => ({ name, data: data.slice(data.indexOf(',') + 1) }));
      const before = await built();
      const { base } = await ask<{ base: string }>('rooms/about', { text, base: online.base, pictures });
      setOnline({ text: text!, base }); setWork({ ...work, base }); setProgress({ before, since: Date.now(), state: 'building' });
    } catch (e) { if ((e as { status?: number }).status === 409) await load(work); else failed(e); }
    finally { setBusy(false); }
  };
  const drop = () => { const mine = work; setWork(fresh(online)); setClash(false); setOpen(null); say('Your changes are thrown away', () => setWork(mine)); };
  const at = work.draft.stops.findIndex((stop) => stop.key === open);

  return (
    <div className="rooms" data-looking={looking || undefined}>
      <div className="rooms-bar">
        <p role="status">
          {error ? <span className="room-wrong">{error}</span>
            : clash ? 'This room was changed somewhere else since you wrote this.'
            : changed ? (faults.length ? <>Not ready to publish: {faults.length === 1 ? 'one thing is' : `${faults.length} things are`} missing.</> : <>Not online yet: {whatChanged(readDraft(online.text).draft, work.draft)}.</>)
            : progress?.state === 'building' ? 'Published. The site is rebuilding itself, about three minutes…'
            : progress?.state === 'live' ? <>It’s online. <a href="/about" target="_blank" rel="noopener">See the room</a></>
            : progress?.state === 'late' ? 'It is published, but the site hasn’t been rebuilt after twelve minutes. Look at the newest deployment on Cloudflare; until it is done, nothing changes online.'
            : 'The same as online.'}
        </p>
        <div className="room-line">
          {clash ? <>
            <button type="button" className="desk-plain" onClick={drop}>Take the one online</button>
            <button type="button" className="desk-plain" onClick={() => { setWork({ ...work, base: online.base }); setClash(false); }}>Keep mine, over it</button>
          </> : <>
            {faults.length > 0 && <button type="button" className="desk-plain" onClick={() => { const first = faults.find(({ stop }) => stop !== undefined); if (first) setOpen(work.draft.stops[first.stop!].key); setLooking(false); }}>Show me</button>}
            {online.base && <button type="button" className="desk-plain" onClick={() => setOlder(true)}>Older versions</button>}
            {changed && <button type="button" className="desk-plain" onClick={drop}>Throw away</button>}
            {online.base && <button type="button" className="desk-main" disabled={busy || !changed || faults.length > 0} onClick={() => void publish()}>{busy ? 'Publishing…' : 'Publish'}</button>}
          </>}
        </div>
      </div>
      {!online.base && <NoKey text={text!} say={say} />}
      {drawingsFailed && <p className="desk-hint">The drawings didn’t load, so the keepsakes can’t be seen here right now.</p>}
      <div className="desk-filters rooms-switch" role="group" aria-label="Write or look">
        <button type="button" aria-pressed={!looking} onClick={() => setLooking(false)}>Write</button>
        <button type="button" aria-pressed={looking} onClick={() => setLooking(true)}>Look</button>
      </div>
      <div className="rooms-both">
        <AboutForm draft={work.draft} change={change} faults={faults} pictures={work.pictures} addPicture={(name, data) => setWork((now) => now && { ...now, pictures: { ...now.pictures, [name]: data } })} open={open} setOpen={setOpen} say={say} />
        <div className="rooms-look">
          <Look tell={{ room: about }} step={at + 1} />
          {warnings.length > 0 && <ul className="desk-hint">{warnings.map(({ words }) => <li key={words}>{words[0].toUpperCase() + words.slice(1)}.</li>)}</ul>}
        </div>
      </div>
      {older && <Older onClose={() => setOlder(false)} onSignedOut={onSignedOut} take={(version) => { const mine = work; setWork({ ...fresh({ text: version, base: online.base }), pictures: mine.pictures }); setOpen(null); say('The older version is in the form', () => setWork(mine)); }} />}
    </div>
  );
}

/** The room as it would look, on a phone or a computer, walked to the stop that is open in the form. */
function Look({ tell, step }: { tell: Tell; step: number }) {
  const frame = useRef<HTMLIFrameElement>(null), box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(0);
  const [phone, setPhone] = useState(true);
  const [room, setRoom] = useState({ w: 400, h: 700 });
  const theme = useTheme();
  const size = phone ? { w: 390, h: 760 } : { w: 1280, h: 800 }, scale = Math.min(1, room.w / size.w, room.h / size.h);
  useEffect(() => {
    const listen = (event: MessageEvent) => { if (event.origin === location.origin && event.source === frame.current?.contentWindow && event.data === 'ready') setReady((n) => n + 1); };
    window.addEventListener('message', listen);
    const observer = new ResizeObserver(([entry]) => setRoom({ w: entry.contentRect.width, h: Math.max(360, innerHeight - 260) }));
    observer.observe(box.current!);
    return () => { window.removeEventListener('message', listen); observer.disconnect(); };
  }, []);
  const send = useCallback((what: Tell) => frame.current?.contentWindow?.postMessage(what, location.origin), []);
  const said = JSON.stringify(tell);
  // Not at every letter: the room lays itself out anew each time.
  useEffect(() => { if (!ready) return; const timer = window.setTimeout(() => send(JSON.parse(said) as Tell), 200); return () => clearTimeout(timer); }, [ready, said, send]);
  useEffect(() => { if (ready) send({ theme }); }, [ready, theme, send]);
  useEffect(() => { if (!ready || !step) return; const timer = window.setTimeout(() => send({ walkTo: { step } }), 300); return () => clearTimeout(timer); }, [ready, step, send]);
  return (
    <>
      <div className="desk-filters" role="group" aria-label="Look at it on">
        <button type="button" aria-pressed={phone} onClick={() => setPhone(true)}>Phone</button>
        <button type="button" aria-pressed={!phone} onClick={() => setPhone(false)}>Computer</button>
      </div>
      <div ref={box} className="rooms-frame" style={{ height: size.h * scale }}>
        <iframe ref={frame} src="/admin?room=about" title="The About room as it would look" style={{ width: size.w, height: size.h, transform: `scale(${scale})`, marginLeft: Math.max(0, (room.w - size.w * scale) / 2) }} />
      </div>
    </>
  );
}

/** What was published before: any of it can be put back in the form, looked at, and published again. */
function Older({ onClose, take, onSignedOut }: { onClose: () => void; take: (text: string) => void; onSignedOut: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [versions, setVersions] = useState<{ id: string; at: number; words: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const failed = useCallback((e: unknown) => { if ((e as { status?: number }).status === 401) onSignedOut(); else setError((e as Error).message); }, [onSignedOut]);
  useEffect(() => { dialog.current?.showModal(); void ask<{ versions: { id: string; at: number; words: string }[] }>('rooms/about/versions').then((answer) => setVersions(answer.versions), failed); }, [failed]);
  return (
    <dialog ref={dialog} className="draw" aria-label="Older versions" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="draw-in">
        <header><h2>Older versions</h2><button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Close</button></header>
        <p className="desk-hint">One goes into the form first. Nothing changes online until you publish it.</p>
        {error ? <p className="desk-error" role="alert">{error}</p> : !versions && <p className="desk-wait">Looking them up…</p>}
        <ol className="rooms-older">
          {versions?.map(({ id, at, words }, i) => (
            <li key={id}>
              <span dir="auto">{words}</span><time dateTime={new Date(at).toISOString()} title={exactly(at)}>{ago(at)}</time>
              {i === 0 ? <em>Online now</em> : <button type="button" className="desk-plain" onClick={() => void ask<{ text: string }>('rooms/about/versions/' + id).then(({ text }) => { take(text); dialog.current?.close(); }, failed)}>Put it in the form</button>}
            </li>
          ))}
        </ol>
      </div>
    </dialog>
  );
}

function NoKey({ text, say }: { text: string; say: Say }) {
  return (
    <details className="room-card rooms-key">
      <summary>Publishing from here needs a key to GitHub</summary>
      <ol>
        <li>On GitHub: <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">a new fine-grained token</a>. <b>Only select repositories</b>: personal-website. Permissions: <b>Contents</b>, read and write. Nothing else.</li>
        <li>On Cloudflare: the project, <b>Settings</b>, <b>Variables and Secrets</b>: add a <b>Secret</b> called <code>GITHUB_KEY</code>, and paste it there.</li>
        <li><b>Deployments</b>: the newest one, <b>Retry deployment</b>. Then open this page again.</li>
      </ol>
      <p>Until then you can try everything here, and carry the text over by hand: <button type="button" className="desk-plain" onClick={() => void navigator.clipboard.writeText(text).then(() => say('Copied. Paste it over content/about.md on GitHub.'), () => say('The browser didn’t let me copy it.'))}>Copy the text</button></p>
    </details>
  );
}
