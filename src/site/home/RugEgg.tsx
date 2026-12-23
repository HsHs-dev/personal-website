import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { play } from '../sound';
import { Rug } from './Rug';
import { FOLD, foldGeometry } from './rugFold';
import { KonamiPad } from './KonamiPad';
import { TrophyCard } from './TrophyCard';
import { KONAMI, keyToStep } from './konami';

/**
 * The rug hides a secret. Clicking it lifts its front left corner, and chalked on the floor beneath
 * is a hint: "Konami code". Entering it (with the keyboard, or with the big pad that appears on
 * touch screens) wins the Nothing Trophy.
 */
export function RugEgg({ active }: { active: boolean }) {
  const scope = useRef<HTMLDivElement>(null);
  // The fold's progress, tweened by GSAP: 0 is flat, 1 is the corner fully turned back.
  const [lift] = useState(() => ({ t: 0 }));
  const [lifted, setLifted] = useState(false);
  const [padOpen, setPadOpen] = useState(false);
  const [won, setWon] = useState(false);
  const progress = useRef(0);
  // The hall stays built behind the other rooms: what lies over the page is put away with it.
  if (!active && (padOpen || won)) { setPadOpen(false); setWon(false); }

  // Fold the corner along a diagonal: the rug is clipped, and the flap shows the rug's woven back.
  function apply() {
    const root = scope.current;
    if (!root) return;
    const t = lift.t;
    const fold = foldGeometry(FOLD * t);
    root.querySelector('.fold-body')?.setAttribute('points', fold.body);
    root.querySelector('.fold-corner')?.setAttribute('points', fold.corner);
    root.querySelector('.fold-flap')?.setAttribute('transform', fold.flap);
    root.querySelector('.fold-shade')?.setAttribute('points', fold.shade);
    const crease = root.querySelector('.fold-crease');
    if (crease) for (const [key, value] of Object.entries(fold.crease)) crease.setAttribute(key, String(value));
  }

  useEffect(() => () => { gsap.killTweensOf(lift); }, [lift]);
  function animateTo(t: number, peek = false) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    gsap.to(lift, { t, duration: reduced ? 0 : peek ? 0.35 : 0.7, ease: t > lift.t ? 'back.out(1.6)' : 'power2.inOut', onUpdate: apply, overwrite: true });
  }

  function toggle() {
    const next = !lifted;
    setLifted(next);
    play('rug');
    animateTo(next ? 1 : 0);
    progress.current = 0;
    // Touch screens have no arrow keys, so the pad comes out with the corner.
    if (next && matchMedia('(pointer: coarse)').matches) setPadOpen(true);
  }

  const closePad = useCallback(() => setPadOpen(false), []);
  const closeTrophy = useCallback(() => setWon(false), []);
  const win = useCallback(() => {
    progress.current = 0;
    setPadOpen(false);
    setWon(true);
  }, []);

  // Keyboard: the code works anywhere in the hall, and only there. Once the corner is up, arrows stop scrolling.
  useEffect(() => {
    if (won || !active) { progress.current = 0; return; }
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if ((event.target as Element | null)?.closest('input, textarea, [contenteditable]')) return;
      const step = keyToStep(event.key);
      if (!step) { progress.current = 0; return; }
      if (lifted && step.startsWith('Arrow')) event.preventDefault();
      if (KONAMI[progress.current] === step) progress.current++;
      else progress.current = KONAMI[0] === step ? 1 : 0;
      if (progress.current === KONAMI.length) win();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, lifted, won, win]);

  return (
    <div className="home-rug-egg" ref={scope} data-lifted={lifted}>
      <button
        type="button"
        className="rug-button"
        data-sound="none"
        aria-expanded={lifted}
        aria-label={lifted ? 'Lay the rug corner back down' : 'Lift the corner of the rug'}
        onClick={toggle}
        onPointerEnter={(e) => { if (e.pointerType === 'mouse' && !lifted) animateTo(0.12, true); }}
        onPointerLeave={(e) => { if (e.pointerType === 'mouse' && !lifted) animateTo(0, true); }}
      >
        <span className="rug-plane">
          <Rug className="rug-top" foldable />
        </span>
      </button>
      {/* Screen readers hear the hint, since the chalk on the floor is decoration. */}
      <p className="home-visually-hidden" aria-live="polite">{lifted ? 'Under the rug, someone wrote: Konami code.' : ''}</p>
      {padOpen && <KonamiPad onClose={closePad} onWin={win} />}
      {won && <TrophyCard onClose={closeTrophy} />}
    </div>
  );
}
