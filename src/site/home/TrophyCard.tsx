import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { play } from '../sound';

const KEY = 'hds-nothing-trophy';

/**
 * The prize: a card with a gold trophy that is worth exactly nothing. Shown as a modal dialog,
 * with a burst of confetti (canvas-confetti) unless the visitor prefers reduced motion.
 * The trophy art is Microsoft's Fluent Emoji "Trophy" (MIT licence).
 */
export function TrophyCard({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  // Winning twice is still winning nothing, and the card says so.
  const [again] = useState(() => { try { return !!localStorage.getItem(KEY); } catch { return false; } });

  // The celebration plays once per win. Re-renders (a resize, going fullscreen) hand this card a new
  // onClose, so it is read through a ref instead of re-running the effect.
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    if (!node.open) node.showModal();
    try { localStorage.setItem(KEY, new Date().toISOString()); } catch { /* fine */ }
    play('win');
    window.setTimeout(() => play('sparkle'), 380);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduced) {
      void import('canvas-confetti').then(({ default: confetti }) => {
        const colors = ['#ffcf5a', '#ff9a45', '#f6d9b8', '#9a2f20', '#8fe3aa'];
        confetti({ particleCount: 90, spread: 70, startVelocity: 42, origin: { y: 0.62 }, colors, zIndex: 1000, disableForReducedMotion: true });
        window.setTimeout(() => confetti({ particleCount: 60, angle: 60, spread: 55, origin: { x: 0, y: 0.7 }, colors, zIndex: 1000 }), 200);
        window.setTimeout(() => confetti({ particleCount: 60, angle: 120, spread: 55, origin: { x: 1, y: 0.7 }, colors, zIndex: 1000 }), 320);
      });
    }
    const close = () => closeRef.current();
    node.addEventListener('close', close);
    return () => node.removeEventListener('close', close);
  }, []);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      gsap.timeline()
        .from('.trophy-card', { scale: 0.6, rotation: -6, opacity: 0, duration: 0.7, ease: 'elastic.out(1, 0.6)' })
        .from('.trophy-art', { y: 40, scale: 0.4, rotation: -20, duration: 0.9, ease: 'back.out(2.4)' }, 0.1)
        .from('.trophy-card > :not(.trophy-art-wrap)', { y: 10, opacity: 0, stagger: 0.07, duration: 0.4 }, 0.35)
        .fromTo('.trophy-shine', { xPercent: -160 }, { xPercent: 160, duration: 0.9, ease: 'power2.inOut' }, 0.6);
      gsap.to('.trophy-art', { y: -6, rotation: 2, duration: 1.8, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1 });
    });
  }, { scope: dialog });

  return (
    <dialog ref={dialog} className="trophy-dialog" aria-labelledby="trophy-title" data-sound="none" onClick={(e) => { if (e.target === dialog.current) dialog.current?.close(); }}>
      <div className="trophy-card">
        <div className="trophy-art-wrap" aria-hidden="true">
          <span className="trophy-rays" />
          <img className="trophy-art" src="/eggs/nothing-trophy.webp" width="160" height="160" alt="" />
          <span className="trophy-shine" />
        </div>
        <p className="trophy-kicker">{again ? 'You won it again' : 'You have won'}</p>
        <h2 id="trophy-title">The Nothing Trophy</h2>
        <p className="trophy-note">
          {again
            ? 'Still made of solid nothing. Your collection now holds two of them, which is also nothing.'
            : 'Awarded for lifting a rug and finding a secret that does absolutely nothing. Well played.'}
        </p>
        <form method="dialog">
          <button className="trophy-button" type="submit" autoFocus>Keep it</button>
        </form>
      </div>
    </dialog>
  );
}
