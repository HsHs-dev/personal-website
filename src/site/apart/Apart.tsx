import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Apart as Words, LayerId } from '../../content/hallModel';
import { useSystemReducedMotion } from '../../components/doors/useSystemReducedMotion';
import { play, preload, preloadThings, touch } from '../sound';
import { useTheme } from '../theme';
import { STAGE } from './stage';
import type { Look, Taken } from './takeApart';
import { theApart } from './theApart';
import './apart.css';

const NOTHING: ReadonlySet<LayerId> = new Set();
/** The narrow window sets the layers' names out in a row of its own (apart.css has the same line). */
const NARROW = '(max-width: 859px)';

/**
 * The hall, taken apart, at /apart: a lever, and the home page's own hall that comes apart into its layers (takeApart.ts, which
 * is loaded only here). My words about each layer are in content/hall.json, `apart`. Where there is no 3D, they are a page to read.
 */
export function Apart({ words = theApart }: { words?: Words }) {
  const [state, setState] = useState<'building' | 'ready' | 'plain'>('building'), [apart, setApart] = useState(false);
  const [chosen, setChosen] = useState<LayerId | null>(null), [out, setOut] = useState(NOTHING), [only, setOnly] = useState<LayerId | null>(null);
  const [sun, setSun] = useState(100), [ajar, setAjar] = useState(false), [signed, setSigned] = useState('');
  const night = useTheme() === 'dark', calm = useSystemReducedMotion();
  const look: Look = { chosen, out, only, sun: sun / 100, ajar, night }, latest = useRef(look);
  const page = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), holder = useRef<HTMLDivElement>(null);
  const lever = useRef<HTMLInputElement>(null), taken = useRef<Taken | null>(null), names = useRef(new Map<LayerId, HTMLButtonElement>());
  const layer = words.layers.find(({ id }) => id === chosen), next = layer && words.layers[(words.layers.indexOf(layer) + 1) % words.layers.length];

  const pull = useCallback((to: number) => {
    if (lever.current) lever.current.value = String(Math.round(to * 1000));
    setApart(to > 0.5); taken.current?.pull(to);
  }, []);
  const choose = useCallback((id: LayerId | null) => {
    setChosen(id); setSigned('');
    if (id) setOnly((was) => was && id);
    if (id && Number(lever.current?.value) < 500) pull(1);
  }, [pull]);

  useEffect(() => { latest.current = look; taken.current?.look(look); });
  useEffect(() => {
    let left = false, mine: Taken | null = null;
    const plain = () => { if (!left) setState('plain'); };
    // Canvas text can't change its face later, so the faces come first; not for ever, though.
    const faces = Promise.race([Promise.allSettled(['600 52px HDSCaveat', '600 20px HDSBody', '44px Sriracha', "500 28px 'Bricolage Grotesque Variable'"].map((face) => document.fonts.load(face))), new Promise((resolve) => setTimeout(resolve, 2500))]);
    void Promise.all([import('./takeApart'), faces]).then(async ([{ takeApart }]) => {
      if (left) return;
      mine = await takeApart({
        canvas: canvas.current!, stage: stage.current!, holder: holder.current!, names: names.current, look: latest.current, calm: matchMedia('(prefers-reduced-motion: reduce)').matches,
        onTouch: choose, onPull: pull, onSigned: (step) => setSigned(step === 'there' ? 'Kept. The answer is on its way back…' : 'Signed.'), onError: plain, abandoned: () => left,
      });
      if (left) { mine.dispose(); return; }
      taken.current = mine; mine.look(latest.current); mine.pull(Number(lever.current!.value) / 1000);
      setState('ready');
    }).catch((reason: unknown) => { if (import.meta.env.DEV) console.error(reason); plain(); });
    return () => { left = true; taken.current = null; mine?.dispose(); };
  }, [calm, choose, pull]);

  // What is free for the hall: what the title, the lever, the names and the card leave of the window.
  useLayoutEffect(() => {
    const measure = () => {
      const node = page.current;
      if (!node || !taken.current) return;
      const at = (part: string) => node.querySelector(part)?.getBoundingClientRect(), narrow = matchMedia(NARROW).matches, card = at('.apart-card'), all = node.getBoundingClientRect(), low = (narrow && (card ?? at('.apart-names'))) || at('.apart-bench');
      taken.current.room({ floating: !narrow, left: narrow ? 12 : 36, top: (at('.apart-head')?.bottom ?? 80) - all.top + 12, right: narrow ? 12 : card ? all.right - card.left + 24 : 36, bottom: all.bottom - (low?.top ?? all.bottom) + 16 });
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  });
  useEffect(preloadThings, []);
  useEffect(() => {
    const shut = (event: KeyboardEvent) => { if (event.key === 'Escape') choose(null); };
    window.addEventListener('keydown', shut);
    return () => window.removeEventListener('keydown', shut);
  }, [choose]);

  const told = <ol className="apart-told">{words.layers.map(({ id, name, text, fact }) => <li key={id}><h2 dir="auto">{name}</h2><p dir="auto">{text}</p>{fact && <p className="apart-fact" dir="auto">{fact}</p>}</li>)}</ol>;
  if (state === 'plain') return (
    <article className="apart apart--plain">
      <header className="apart-head"><h1 tabIndex={-1}>{words.title}</h1><p>The hall is drawn in 3D, which didn’t start here. These are its layers, from the front to the back.</p></header>
      {told}
      <p><a href="/colophon">How the rest of this house was made</a></p>
    </article>
  );
  const missing = out.size > 0 || !!only;
  return (
    <div className="apart" ref={page} data-state={state} data-apart={apart || undefined} data-card={!!layer || undefined}>
      <div className="apart-holder" ref={holder} style={STAGE} aria-hidden="true" />
      <div className="apart-stage" ref={stage}><canvas ref={canvas} role="img" aria-label="The hall of this website, which comes apart into its layers" /></div>
      <header className="apart-head"><h1 tabIndex={-1}>{words.title}</h1>{words.words && <p dir="auto">{words.words}</p>}</header>
      {state === 'building' && <><p className="apart-wait" role="status">Carrying the hall in…</p><div className="visually-hidden">{told}</div></>}
      <div className="apart-names" role="group" aria-label="The layers, from the front to the back" hidden={state !== 'ready'}>
        {words.layers.map(({ id, name }) => (
          <button key={id} type="button" ref={(node) => { if (node) names.current.set(id, node); else names.current.delete(id); }} aria-pressed={chosen === id} data-out={(only ? only !== id : out.has(id)) || undefined} data-press="hi75-soft" onClick={() => choose(chosen === id ? null : id)}><span dir="auto">{name}</span></button>
        ))}
      </div>
      {layer && (
        <section className="apart-card" aria-label={layer.name}>
          <button type="button" className="apart-shut" aria-label="Close" data-press="hi75-soft" onClick={() => { names.current.get(layer.id)?.focus({ preventScroll: true }); choose(null); }}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
          <div aria-live="polite"><h2 dir="auto">{layer.name}</h2><p dir="auto">{layer.text}</p></div>
          {layer.id === 'window' && <label className="apart-sun">How much light gets in<input type="range" min="0" max="100" value={sun} onChange={(event) => setSun(Number(event.target.value))} /></label>}
          {layer.id === 'doors' && <button type="button" className="apart-key apart-wide" data-press="none" onPointerEnter={() => preload('door:work')} onClick={() => { play('door:work'); setAjar(!ajar); }}>{ajar ? 'Close the doors' : 'Open the doors'}</button>}
          {layer.id === 'behind' && <><button type="button" className="apart-key apart-wide" data-press="hi75-soft" disabled={/…$/.test(signed)} onClick={() => { setSigned('On its way to the database…'); taken.current?.sign(); }}>Sign the guest book</button><p className="apart-signed" role="status">{signed || 'Only for show: nothing is sent.'}</p></>}
          {layer.fact && <p className="apart-fact" dir="auto">{layer.fact}</p>}
          <div className="apart-do">
            <button type="button" className="apart-key" disabled={!!only} onClick={() => { touch(out.has(layer.id) ? 'knock' : 'wood'); setOut((was) => { const now = new Set(was); if (!now.delete(layer.id)) now.add(layer.id); return now; }); }}>{out.has(layer.id) ? 'Put it back' : 'Take it out'}</button>
            <button type="button" className="apart-key" data-press="hi75-soft" onClick={() => setOnly(only ? null : layer.id)}>{only ? 'Show the rest' : 'Only this'}</button>
          </div>
          <button type="button" className="apart-next" data-press="hi75-soft" onClick={() => choose(next!.id)}>Next: <span dir="auto">{next!.name}</span></button>
        </section>
      )}
      <div className="apart-bench">
        <input ref={lever} type="range" min="0" max="1000" defaultValue="0" aria-label="How far the hall is taken apart" onChange={(event) => pull(Number(event.target.value) / 1000)} />
        <button type="button" className="apart-key" onClick={() => { touch('wood'); pull(apart ? 0 : 1); }}>{apart ? 'Put it together' : 'Take it apart'}</button>
      </div>
      {missing && <button type="button" className="apart-key apart-all" onClick={() => { touch('knock'); setOut(NOTHING); setOnly(null); }}>Put everything back</button>}
    </div>
  );
}
