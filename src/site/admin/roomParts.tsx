/* eslint-disable react-refresh/only-export-components -- small pieces that belong together. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../theme';
import type { Say } from './Admin';
import { ago, ask, exactly } from './desk';
import type { Tell } from './RoomPreview';

/** What the forms of all the rooms have in common: the room in a frame, the rebuilding, the older versions, the key. */
export type Progress = { before: string; since: number; state: 'building' | 'live' | 'late' };
/** The commit that the site online was built from (scripts/render-routes.mjs writes it down). */
export const built = () => fetch('/built.json', { cache: 'no-store' }).then(async (res) => ((await res.json()) as { commit: string }).commit).catch(() => '');
const LATE = 12 * 60_000;

/** Just published: `before` is the commit that is online until it is built. */
export const started = (before: string): Progress => ({ before, since: Date.now(), state: 'building' });
/** How the rebuilding goes after a publish, until it is done. */
export function useProgress() {
  const [progress, setProgress] = useState<Progress | null>(null);
  useEffect(() => {
    if (progress?.state !== 'building') return;
    const { before, since } = progress;
    const timer = window.setInterval(() => void built().then((commit) => {
      if (commit && commit !== before) setProgress({ before, since, state: 'live' });
      else if (Date.now() - since > LATE) setProgress({ before, since, state: 'late' });
    }), 10_000);
    return () => clearInterval(timer);
  }, [progress]);
  return [progress, setProgress] as const;
}
/** What the bar says when there is nothing left to publish. */
export function Rebuilding({ progress, to }: { progress: Progress | null; to: string }) {
  return progress?.state === 'building' ? 'Published. The site is rebuilding itself, about three minutes…'
    : progress?.state === 'live' ? <>It’s online. <a href={to} target="_blank" rel="noopener">See the room</a></>
    : progress?.state === 'late' ? 'It is published, but the site hasn’t been rebuilt after twelve minutes. Look at the newest deployment on Cloudflare; until it is done, nothing changes online.'
    : 'The same as online.';
}

/** The room as it would look, on a phone or a computer, walked to the stop that is open in the form. */
export function Look({ room: name, tell, step = 0 }: { room: string; tell: Tell; step?: number }) {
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
        <iframe ref={frame} src={'/admin?room=' + name} title="The room as it would look" style={{ width: size.w, height: size.h, transform: `scale(${scale})`, marginLeft: Math.max(0, (room.w - size.w * scale) / 2) }} />
      </div>
    </>
  );
}

/** What was published before: any of it can be put back in the form, looked at, and published again. */
export function Older<T>({ from, one, hint, onClose, take, onSignedOut }: { /** Where the desk lists them, and where it has one. */ from: string; one: (id: string) => string; hint: string; onClose: () => void; take: (version: T) => void; onSignedOut: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [versions, setVersions] = useState<{ id: string; at: number; words: string }[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const failed = useCallback((e: unknown) => { if ((e as { status?: number }).status === 401) onSignedOut(); else setError((e as Error).message); }, [onSignedOut]);
  useEffect(() => { dialog.current?.showModal(); void ask<{ versions: { id: string; at: number; words: string }[] }>(from).then((answer) => setVersions(answer.versions), failed); }, [failed, from]);
  return (
    <dialog ref={dialog} className="draw" aria-label="Older versions" onClose={onClose} onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      <div className="draw-in">
        <header><h2>Older versions</h2><button type="button" className="desk-plain" onClick={() => dialog.current?.close()}>Close</button></header>
        <p className="desk-hint">{hint}</p>
        {error ? <p className="desk-error" role="alert">{error}</p> : !versions && <p className="desk-wait">Looking them up…</p>}
        <ol className="rooms-older">
          {versions?.map(({ id, at, words }, i) => (
            <li key={id}>
              <span dir="auto">{words}</span><time dateTime={new Date(at).toISOString()} title={exactly(at)}>{ago(at)}</time>
              {i === 0 ? <em>Online now</em> : <button type="button" className="desk-plain" onClick={() => void ask<T>(one(id)).then((version) => { take(version); dialog.current?.close(); }, failed)}>Put it in the form</button>}
            </li>
          ))}
        </ol>
      </div>
    </dialog>
  );
}

/** How the desk gets its key. `text` is what can be carried over by hand until then. */
export function NoKey({ text, say }: { text?: string; say: Say }) {
  return (
    <details className="room-card rooms-key">
      <summary>Publishing from here needs a key to GitHub</summary>
      <ol>
        <li>On GitHub: <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">a new fine-grained token</a>. <b>Only select repositories</b>: personal-website. Permissions: <b>Contents</b>, read and write. Nothing else.</li>
        <li>On Cloudflare: the project, <b>Settings</b>, <b>Variables and Secrets</b>: add a <b>Secret</b> called <code>GITHUB_KEY</code>, and paste it there.</li>
        <li><b>Deployments</b>: the newest one, <b>Retry deployment</b>. Then open this page again.</li>
      </ol>
      <p>Until then you can try everything here{text === undefined ? '.' : <>, and carry the text over by hand: <button type="button" className="desk-plain" onClick={() => void navigator.clipboard.writeText(text).then(() => say('Copied. Paste it over content/about.md on GitHub.'), () => say('The browser didn’t let me copy it.'))}>Copy the text</button></>}</p>
    </details>
  );
}
