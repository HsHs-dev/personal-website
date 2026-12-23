import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { play, preload } from '../sound';
import { theTelevision } from '../tv/television';
import { setSimple } from '../../simple/mode';
import { blast } from './blast';
import { countdown } from './countdown';

const FROM = 3;

/**
 * The red button in the hall: this website is too much, so here is a way to be rid of it. It counts down
 * (on the screen by the guest book, too) and can be called off; then the same site is left without the fuss (src/simple/mode.ts).
 */
export function NukeButton({ active, className, style, onHover, onArm, children }: { active: boolean; className: string; style?: CSSProperties; onHover?: (on: boolean) => void; onArm?: (on: boolean) => void; children?: ReactNode }) {
  const button = useRef<HTMLButtonElement>(null);
  const [left, setLeft] = useState<number | null>(null);
  const [said, setSaid] = useState('');
  const arm = useRef(onArm);
  useEffect(() => { arm.current = onArm; });
  // Leaving the hall calls it off.
  if (!active && left !== null) setLeft(null);
  const counting = left !== null;

  useEffect(() => {
    if (left === null) return;
    if (!left) {
      const node = button.current, box = node?.getBoundingClientRect(), room = node?.closest<HTMLElement>('.home-room');
      if (!box || !room) return;
      play('boom');
      blast(room, box.left + box.width / 2, box.top + box.height / 2, matchMedia('(prefers-reduced-motion: reduce)').matches, () => { setSimple(true); location.reload(); });
      return;
    }
    play('beep');
    theTelevision().interrupt(countdown(left));
    const timer = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(timer);
  }, [left]);

  useEffect(() => {
    if (!counting) return;
    arm.current?.(true);
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setLeft(null); setSaid('Called off. The website stays.'); } };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); arm.current?.(false); theTelevision().interrupt(null); };
  }, [counting]);

  function press() {
    if (left === 0) return;
    if (counting) { setLeft(null); setSaid('Called off. The website stays.'); return; }
    setSaid(`Nuking this website in ${FROM} seconds. Press again, or Escape, to stop.`);
    setLeft(FROM);
  }
  const near = (on: boolean) => { onHover?.(on); if (on) preload('beep', 'boom'); };
  return (
    <>
      <button
        ref={button} className={className} style={style} type="button" data-press="low-thumps" data-counting={counting || undefined}
        aria-label={counting ? 'Stop: keep this website' : 'Nuke this website: keep only a simple version of it'}
        onClick={press} onPointerEnter={() => near(true)} onPointerLeave={() => near(false)} onFocus={() => near(true)} onBlur={() => near(false)}
      >
        {children}
        <span className="hall-nuke-label" aria-hidden="true">{left ? <><b>{left}</b> Stop?</> : 'Too complex?'}</span>
      </button>
      <span className="visually-hidden" role="status">{said}</span>
    </>
  );
}
