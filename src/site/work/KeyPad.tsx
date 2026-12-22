import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useTheme } from '../theme';
import { NOTES, playNote } from './note';
import { Photo } from './Shot';
import shots from './shots.json';

/**
 * Memory Sequence, played on its own photograph. The nine keys are where they are in the picture, and a
 * lit key is a photo too: the same shot taken again with that key switched on. The rules, the timings
 * and the notes are the game's own (HsHs-dev/react-memory-game: useMemoryGame.js, audio.js).
 */
export type Phase = 'idle' | 'showing' | 'inputting' | 'gameover';

const NAMES = ['top left', 'top', 'top right', 'left', 'middle', 'right', 'bottom left', 'bottom', 'bottom right'];

const { keys: quads, lit } = shots.memory;

/** Never the same key twice in a row, as in the game. */
function another(sequence: readonly number[]) {
  let next = Math.floor(Math.random() * 9);
  while (next === sequence.at(-1)) next = Math.floor(Math.random() * 9);
  return [...sequence, next];
}

const boxes = quads.map((quad) => {
  const xs = quad.map(([x]) => x), ys = quad.map(([, y]) => y);
  // A little below the top face as well: a key's front edge is part of the key.
  const left = Math.min(...xs), top = Math.min(...ys), width = Math.max(...xs) - left, height = Math.max(...ys) - top + 0.045;
  const at = (x: number, y: number) => `${(((x - left) / width) * 100).toFixed(1)}% ${(((y - top) / height) * 100).toFixed(1)}%`;
  const [a, b, c, d] = quad;
  const corners = [at(a[0], a[1]), at(b[0], b[1]), at(b[0], b[1] + 0.04), at(c[0], c[1] + 0.045), at(d[0], d[1] + 0.045), at(a[0], a[1] + 0.04)];
  const percent = (n: number) => `${(n * 100).toFixed(2)}%`;
  return { left: percent(left), top: percent(top), width: percent(width), height: percent(height), clipPath: `polygon(${corners.join(', ')})` } satisfies CSSProperties;
});

const phases: [Phase, string][] = [['idle', 'Waiting'], ['showing', 'Showing'], ['inputting', 'Listening'], ['gameover', 'Over']];

export function KeyPad({ states = false, wide, first }: { states?: boolean; wide?: string; first?: boolean }) {
  const [sequence, setSequence] = useState<number[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [step, setStep] = useState(0);
  const [on, setOn] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const theme = useTheme();
  const root = useRef<HTMLDivElement>(null);
  const off = useRef(0);
  const hello = useRef<number[]>([]);
  const reached = Math.max(0, sequence.length - 1);

  const flash = useCallback((key: number, sound = true, length = 260) => {
    window.clearTimeout(off.current);
    setOn(key);
    if (sound) playNote(key);
    off.current = window.setTimeout(() => setOn(null), length);
  }, []);
  useEffect(() => () => window.clearTimeout(off.current), []);

  const hush = useCallback(() => { hello.current.forEach(clearTimeout); hello.current = []; }, []);

  // The lit photos come once the keypad is near the screen; then it runs its lights once, silently, to
  // say that it is switched on.
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const near = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setReady(true);
      near.disconnect();
    }, { rootMargin: '400px' });
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      [0, 1, 2, 5, 8, 7, 6, 3, 4].forEach((key, i) => hello.current.push(window.setTimeout(() => flash(key, false, 150), 700 + i * 110)));
    }, { threshold: 0.6 });
    near.observe(node);
    seen.observe(node);
    return () => { near.disconnect(); seen.disconnect(); hush(); };
  }, [flash, hush]);

  useEffect(() => {
    if (phase !== 'showing') return;
    let i = 0, timer = 0;
    const tick = () => {
      if (i >= sequence.length) { setPhase('inputting'); return; }
      flash(sequence[i++], true, 400);
      timer = window.setTimeout(tick, 600);
    };
    timer = window.setTimeout(tick, 800);
    return () => window.clearTimeout(timer);
  }, [phase, sequence, flash]);

  function start() {
    hush();
    setSequence(another([]));
    setStep(0);
    setPhase('showing');
  }

  function press(key: number) {
    if (phase === 'showing') return;
    hush();
    flash(key);
    if (phase !== 'inputting') return;
    if (key !== sequence[step]) { setPhase('gameover'); return; }
    if (step + 1 < sequence.length) { setStep(step + 1); return; }
    setSequence(another(sequence));
    setStep(0);
    setPhase('showing');
  }

  // 1 to 9 play the keys, laid out as they are on a phone.
  function onKeyDown(event: KeyboardEvent) {
    if (!/^[1-9]$/.test(event.key) || event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    press(Number(event.key) - 1);
  }

  const line = phase === 'idle' ? 'Press Play, or just try the keys.'
    : phase === 'showing' ? 'Watch.'
      : phase === 'inputting' ? `Your turn. ${sequence.length === 1 ? 'One key' : sequence.length + ' keys'}.`
        : `You remembered ${reached}.`;

  return (
    <div className="keypad" ref={root} data-phase={phase} onKeyDown={onKeyDown}>
      <div className="keypad-photo">
        <Photo name="memory" alt="Memory Sequence as a real keypad: nine white keys on an aluminium base." wide={wide} first={first} />
        {ready && quads.map((_, key) => {
          const [left, top, width, height] = lit[key];
          return (
            <img
              key={key} className="keypad-lit" data-on={on === key || undefined} alt="" draggable={false}
              src={`/work/memory-${theme === 'dark' ? 'night' : 'day'}-lit-${key}.webp`}
              style={{ left: left * 100 + '%', top: top * 100 + '%', width: width * 100 + '%', height: height * 100 + '%' }}
            />
          );
        })}
        <div className="keypad-keys" role="group" aria-label="Keys">
          {boxes.map((box, key) => (
            <button
              key={key} type="button" className="keypad-key" style={box} aria-label={`Key ${key + 1}, ${NAMES[key]}`} aria-disabled={phase === 'showing' || undefined}
              onPointerDown={(event) => { if (event.button === 0) press(key); }}
              onClick={(event) => { if (event.detail === 0) press(key); }}
            />
          ))}
        </div>
      </div>
      <div className="keypad-controls">
        <p className="keypad-line" role="status">{line}</p>
        <button type="button" className="pill" data-press="hi75-soft" onClick={start}>{phase === 'idle' ? 'Play' : phase === 'gameover' ? 'Play again' : 'Start over'}</button>
      </div>
      {states && (
        <ol className="keypad-states" aria-label="The state the game is in">
          {phases.map(([name, label]) => <li key={name} aria-current={phase === name ? 'step' : undefined}>{label}</li>)}
        </ol>
      )}
    </div>
  );
}

const colours = ['#f26e64', '#faa050', '#f5d25a', '#78d769', '#50cdbe', '#69a5f0', '#8c8cf0', '#be82e8', '#f078b4'];
/** The nine notes, as tall as they are high. */
export function Notes() {
  const [on, setOn] = useState<number | null>(null);
  const off = useRef(0);
  useEffect(() => () => window.clearTimeout(off.current), []);
  const names = ['C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5'];
  return (
    <div className="notes" role="group" aria-label="The nine notes">
      {NOTES.map((frequency, i) => (
        <button
          key={i} type="button" data-on={on === i || undefined} aria-label={`Play ${names[i]}`} style={{ '--h': (frequency / 784).toFixed(3), '--c': colours[i] } as CSSProperties}
          onPointerDown={(event) => { if (event.button === 0) play(i); }} onClick={(event) => { if (event.detail === 0) play(i); }}
        ><span>{names[i]}</span></button>
      ))}
    </div>
  );
  function play(i: number) {
    playNote(i);
    setOn(i);
    window.clearTimeout(off.current);
    off.current = window.setTimeout(() => setOn(null), 260);
  }
}
