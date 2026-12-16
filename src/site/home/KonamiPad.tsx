import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { play } from '../sound';
import { KONAMI } from './konami';
import type { KonamiStep } from './konami';

const ARROWS: { step: KonamiStep; label: string; area: string }[] = [
  { step: 'ArrowUp', label: 'Up', area: 'up' },
  { step: 'ArrowLeft', label: 'Left', area: 'left' },
  { step: 'ArrowRight', label: 'Right', area: 'right' },
  { step: 'ArrowDown', label: 'Down', area: 'down' },
];

/**
 * A big retro game pad for touch screens. Tapping outside it (or Escape) puts it away.
 * Ten lights above the buttons fill in as the code is entered; a wrong press shakes the pad.
 */
export function KonamiPad({ onClose, onWin }: { onClose: () => void; onWin: () => void }) {
  const scope = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(0);
  const { contextSafe } = useGSAP(() => {
    gsap.from('.konami-pad', { y: 80, scale: 0.85, opacity: 0, duration: 0.45, ease: 'back.out(1.7)' });
    gsap.from('.konami-backdrop', { opacity: 0, duration: 0.25 });
  }, { scope });

  // Set up once: re-renders around the pad must not refocus it or re-add listeners.
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeRef.current(); };
    window.addEventListener('keydown', onKey);
    scope.current?.querySelector<HTMLButtonElement>('button[data-step="ArrowUp"]')?.focus({ preventScroll: true });
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const shake = contextSafe(() => {
    gsap.fromTo('.konami-pad', { x: 0 }, { keyframes: { x: [-12, 10, -7, 4, 0] }, duration: 0.4, ease: 'power1.out' });
  });

  function press(step: KonamiStep) {
    if (KONAMI[count] === step) {
      const next = count + 1;
      setCount(next);
      play('pad');
      if (next === KONAMI.length) window.setTimeout(onWin, 220);
    } else {
      setCount(KONAMI[0] === step ? 1 : 0);
      play('wrong');
      shake();
    }
  }

  // Rendered straight into the body, so no transformed ancestor can trap the fixed overlay.
  return createPortal(
    <div className="konami" ref={scope} data-sound="none">
      <div className="konami-backdrop" onClick={onClose} />
      <div className="konami-pad" role="dialog" aria-modal="true" aria-label="Enter the Konami code">
        <ol className="konami-lights" aria-label={`${count} of ${KONAMI.length} entered`}>
          {KONAMI.map((_, i) => <li key={i} data-on={i < count} />)}
        </ol>
        <div className="konami-body">
          <div className="konami-dpad">
            {ARROWS.map(({ step, label, area }) => (
              <button key={step} type="button" data-step={step} className={`konami-arrow konami-${area}`} aria-label={label} onClick={() => press(step)}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 5l6 8H4z" /></svg>
              </button>
            ))}
            <span className="konami-hub" aria-hidden="true" />
          </div>
          <div className="konami-face">
            <button type="button" className="konami-round" onClick={() => press('b')} aria-label="B"><span>B</span></button>
            <button type="button" className="konami-round" onClick={() => press('a')} aria-label="A"><span>A</span></button>
          </div>
        </div>
        <p className="konami-caption">Tap outside to put it away</p>
      </div>
    </div>,
    document.body,
  );
}
