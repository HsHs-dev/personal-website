import { useEffect, useRef } from 'react';
import type { CSSProperties } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

/**
 * While the hall gets ready: on the warm wall, a chalk door draws itself stroke by stroke and waits,
 * its knob glinting and a little chalk dust drifting. When the hall is ready the door swings open onto
 * a warm light and the drawing fades into the room.
 *
 * The drawing is pure CSS, so it plays from the first paint of the pre-rendered page, before any script runs.
 */
/** Each stroke starts drawing after its own delay. */
const delay = (d: string) => ({ '--d': d }) as CSSProperties;

export function ChalkDoorLoader({ ready, onDone }: { ready: boolean; onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);

  // A safety net: if animation frames are paused (a hidden tab), the loader still leaves.
  useEffect(() => {
    if (!ready) return;
    const timer = window.setTimeout(onDone, 1800);
    return () => window.clearTimeout(timer);
  }, [ready, onDone]);

  useGSAP(() => {
    if (!ready) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { gsap.to(root.current, { opacity: 0, duration: 0.3, onComplete: onDone }); return; }
    gsap.timeline({ onComplete: onDone })
      .to('.loader-leaf', { rotateY: -72, duration: 0.55, ease: 'power2.inOut' })
      .to('.loader-glow', { opacity: 1, scale: 1.15, duration: 0.5, ease: 'power2.out' }, 0.1)
      .to(root.current, { opacity: 0, duration: 0.45, ease: 'power1.in' }, 0.42);
  }, { scope: root, dependencies: [ready] });

  return (
    <div className="chalk-loader" ref={root} role="status" aria-live="polite" data-sound="none">
      <div className="loader-door" aria-hidden="true">
        <span className="loader-glow" />
        <svg className="loader-frame" viewBox="0 0 160 250">
          <path pathLength={1} style={delay('0s')} d="M18 240 C 17 170, 19 90, 20 14 C 60 12, 102 13, 142 15 C 141 90, 143 170, 142 240" />
          <path pathLength={1} style={delay('0.55s')} d="M4 241 C 50 240, 110 242, 156 240" />
        </svg>
        <div className="loader-leaf">
          <svg viewBox="0 0 120 225">
            <path pathLength={1} style={delay('0.75s')} d="M3 222 L 3 4 C 40 3, 80 4, 117 3 L 117 222" />
            <path pathLength={1} style={delay('1.15s')} d="M18 20 C 45 19, 75 20, 102 19 L 102 96 C 75 97, 45 96, 18 97 Z" />
            <path pathLength={1} style={delay('1.4s')} d="M18 118 C 45 117, 75 118, 102 117 L 102 205 C 75 206, 45 205, 18 206 Z" />
            <circle className="loader-knob" cx="98" cy="110" r="5" />
          </svg>
        </div>
        <span className="loader-dust" /><span className="loader-dust" /><span className="loader-dust" />
      </div>
      <p className="loader-words">Opening the hall…</p>
    </div>
  );
}
