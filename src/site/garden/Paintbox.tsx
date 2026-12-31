import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { garden } from '../../content/house';
import { findPaintings, howManyPaintings, PAINTBOX, paintedAt, paintingOf, type Painting as One } from '../../content/paintbox';
import { foley } from '../sound';
import { Painting } from './Painting';
import { BackSign } from './Plants';
import './garden.css';
import './paintbox.css';

const all = PAINTBOX.flatMap((group) => group.all.map((one) => ({ ...one, group: group.name })));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const isNight = () => document.documentElement.dataset.theme === 'dark';

/** The paintings by group, as buttons, and a box to find one with. The desk chooses from the same sheets. */
export function PaintingSheets({ words, onPick }: { words: string; onPick: (one: One, from: HTMLElement) => void }) {
  const found = useMemo(() => findPaintings(words), [words]);
  return (
    <>
      {found.map((group) => (
        <section key={group.id} id={'box-' + group.id} className="paint-sheet" aria-labelledby={'box-name-' + group.id}>
          <h2 id={'box-name-' + group.id}>{group.name}</h2>
          <ul>{group.all.map((one) => <li key={one.id}><button type="button" data-painting={one.id} onClick={(event) => onPick(one, event.currentTarget)}><Painting of={one.id} /><span>{one.name}</span></button></li>)}</ul>
        </section>
      ))}
      {!found.length && <p className="garden-empty">Nothing like that in the box yet.</p>}
    </>
  );
}

/** The picture is kept as WebP, which not every program opens: it is handed over as a PNG, on nothing. */
async function asPng(src: string) {
  const picture = await createImageBitmap(await (await fetch(src)).blob());
  const canvas = Object.assign(document.createElement('canvas'), { width: picture.width, height: picture.height });
  canvas.getContext('2d')!.drawImage(picture, 0, 0);
  return new Promise<Blob>((done, failed) => canvas.toBlob((blob) => (blob ? done(blob) : failed(new Error('no picture'))), 'image/png'));
}

/** One painting, held up: large, by day or by night, to take away. The arrows go to its neighbours. */
function Held({ one, from, go, onClose }: { one: string; from: () => DOMRect | undefined; go: (id: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), sheet = useRef<HTMLDivElement>(null), leaving = useRef(false);
  const [night, setNight] = useState(isNight), [ready, setReady] = useState('');
  const at = all.findIndex(({ id }) => id === one), { name, group } = all[at], src = paintedAt(one, { night, large: true }), file = one + (night ? '-by-night' : '') + '.png';
  const next = (step: number) => { foley('set'); go(all[(at + step + all.length) % all.length].id); };
  /** Its place on the page, as a transform of the large one. */
  const small = () => {
    const place = from(), now = sheet.current?.getBoundingClientRect();
    return place?.width && now ? `translate(${place.left + place.width / 2 - now.left - now.width / 2}px, ${place.top + place.height / 2 - now.top - now.height / 2}px) scale(${place.width / now.width})` : 'scale(.7)';
  };
  useEffect(() => {
    const it = dialog.current!, root = document.documentElement, bar = innerWidth - root.clientWidth;
    it.showModal();
    root.style.overflow = 'hidden'; document.body.style.paddingRight = bar ? bar + 'px' : '';
    if (!calm()) sheet.current!.animate([{ transform: small(), opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 420, easing: 'cubic-bezier(.2, .9, .25, 1)' });
    return () => { root.style.overflow = ''; document.body.style.paddingRight = ''; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only as it is picked up
  }, []);
  const close = async () => {
    if (leaving.current) return;
    leaving.current = true;
    foley('set');
    dialog.current!.dataset.leaving = '';
    if (!calm()) await sheet.current!.animate([{ transform: 'none', opacity: 1 }, { transform: small(), opacity: 0 }], { duration: 220, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' }).finished.catch(() => undefined);
    dialog.current?.close();
  };
  const key = (event: KeyboardEvent) => { if (event.key === 'ArrowRight') next(1); else if (event.key === 'ArrowLeft') next(-1); else return; event.preventDefault(); };
  /** (Without a script, or if it fails, the link gives the WebP itself.) */
  const take = async (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    let href = src, called = file.replace('.png', '.webp');
    try { href = URL.createObjectURL(await asPng(src)); called = file; } catch { /* the WebP, then */ }
    Object.assign(document.createElement('a'), { href, download: called }).click();
    if (href !== src) setTimeout(() => URL.revokeObjectURL(href), 10_000);
  };
  return (
    <dialog ref={dialog} className="paint-held" aria-labelledby="paint-name" onKeyDown={key} onClose={onClose} onCancel={(event) => { event.preventDefault(); void close(); }} onClick={(event) => { if (event.target === event.currentTarget) void close(); }}>
      <div className="paint-held-in">
        <div ref={sheet} className="paint-paper" data-night={night || undefined}>
          <img key={src + '-s'} src={paintedAt(one, { night })} alt="" />
          <img key={src} src={src} alt={name + ', a small painting'} data-ready={ready === src || undefined} onLoad={() => setReady(src)} />
        </div>
        <div className="paint-words" aria-live="polite"><h2 id="paint-name">{name}</h2><p>{group}</p></div>
        <div className="paint-does">
          <a className="paint-take" href={src} download={one + '.webp'} onClick={(event) => void take(event)} data-press="hi75-soft">Download</a>
          <div role="group" aria-label="Painted">
            <button type="button" aria-pressed={!night} onClick={() => setNight(false)} data-press="hi75-soft">By day</button>
            <button type="button" aria-pressed={night} onClick={() => setNight(true)} data-press="hi75-soft">By night</button>
          </div>
        </div>
        <p className="paint-size">PNG, 1000 by 1000, transparent</p>
        <button type="button" className="paint-turn is-back" aria-label="The one before" onClick={() => next(-1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5 8 12l7 7" /></svg></button>
        <button type="button" className="paint-turn" aria-label="The next one" onClick={() => next(1)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></button>
        <button type="button" className="paint-close" aria-label="Put it back" onClick={() => void close()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg></button>
      </div>
    </dialog>
  );
}

/** Every small painting of the Garden, to browse and to take home. An address such as /garden/paintbox#carrot opens one. */
export function Paintbox() {
  const [words, setWords] = useState(''), [held, setHeld] = useState<string | null>(null), page = useRef<HTMLDivElement>(null);
  const hold = (id: string | null) => { setHeld(id); history.replaceState(history.state, '', id ? '#' + id : location.pathname); };
  useEffect(() => {
    const look = () => { const id = location.hash.slice(1); if (paintingOf(id)) setHeld(id); };
    look();
    window.addEventListener('hashchange', look);
    return () => window.removeEventListener('hashchange', look);
  }, []);
  const place = () => { const it = held && page.current?.querySelector<HTMLElement>(`[data-painting="${held}"]`); return it ? it.querySelector('.painting')!.getBoundingClientRect() : undefined; };
  const count = findPaintings(words).reduce((n, group) => n + group.all.length, 0);
  return (
    <div className="garden garden-paintbox" ref={page}>
      <p className="garden-back"><BackSign>{garden.room.title}</BackSign></p>
      <header className="garden-note-head">
        <h1 tabIndex={-1}>The Paintbox</h1>
        <p className="garden-lead">The small things I decorate my garden with. Open one to see it up close, by day or by night, and take it with you.</p>
        <p className="garden-stats"><span><strong>{howManyPaintings}</strong> paintings</span><span>Ink and watercolour, <a href="https://github.com/HsHs-dev/personal-website/blob/main/scripts/paintbox.py" target="_blank" rel="noopener noreferrer">painted by a program</a></span></p>
      </header>
      <form className="paint-find" role="search" onSubmit={(event) => event.preventDefault()}>
        <label><span className="visually-hidden">Find a painting</span><input type="search" value={words} placeholder="Find a carrot, a brain…" autoComplete="off" spellCheck={false} onChange={(event) => setWords(event.target.value)} /></label>
        <nav aria-label="Groups">{!words && PAINTBOX.map(({ id, name }) => <a key={id} href={'#box-' + id} className="garden-chip" data-press="hi75-soft">{name}</a>)}</nav>
        <span className="visually-hidden" role="status">{words ? count + ' found' : ''}</span>
      </form>
      <PaintingSheets words={words} onPick={({ id }) => { foley('lift'); hold(id); }} />
      {held && <Held one={held} from={place} go={hold} onClose={() => { const last = held; hold(null); page.current?.querySelector<HTMLElement>(`[data-painting="${last}"]`)?.focus({ preventScroll: true }); }} />}
    </div>
  );
}
