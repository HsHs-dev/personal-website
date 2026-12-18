import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { clickSound } from '../sound';

const KEY = 'hds-nothing-trophy';

/**
 * The prize: a card with a gold trophy that is worth exactly nothing. Shown as a modal dialog,
 * with a burst of pixel stars from behind the trophy (burst() below) unless the visitor prefers
 * reduced motion.
 * The trophy art is Microsoft's Fluent Emoji "Trophy" (MIT licence).
 */
const COLORS = ['#ffcf5a', '#ffe9a8', '#ff9a45', '#f6d9b8', '#e4572e', '#8fe3aa'];

/**
 * Pixel stars and pixel squares flung from behind the trophy (after Josh W. Comeau's particles, in
 * A Million Little Secrets: each one an angle and a distance, turned into x and y). Mostly upward in
 * a wide fountain, then gravity bends each one down while it spins and twinkles out. Built into the
 * dialog itself, so they sit in the top layer with the card, above the dimmed hall.
 */
function burst(dialog: HTMLDialogElement, count: number, power: number) {
  const art = dialog.querySelector('.trophy-art-wrap');
  if (!art) return;
  const card = dialog.getBoundingClientRect(), at = art.getBoundingClientRect();
  // Two layers at the trophy's middle: most pieces behind the card, a third in front of it.
  const layers = [dialog.prepend.bind(dialog), dialog.append.bind(dialog)].map((put) => {
    const layer = document.createElement('div');
    layer.className = 'trophy-burst';
    layer.style.left = at.left - card.left + at.width / 2 + 'px';
    layer.style.top = at.top - card.top + at.height / 2 + 'px';
    put(layer);
    return layer;
  });
  const ends: Promise<unknown>[] = [];
  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.className = Math.random() < 0.55 ? 'is-star' : 'is-square';
    const size = (piece.className === 'is-star' ? 12 : 8) + Math.round(Math.random() * 3) * 2;
    piece.style.cssText = `width:${size}px;height:${size}px;background:${COLORS[i % COLORS.length]}`;
    layers[i % 3 === 0 ? 1 : 0].append(piece);
    // Up and out: anywhere from 20 degrees below one side, over the top, to 20 below the other.
    const angle = (-90 + (Math.random() - 0.5) * 220) * (Math.PI / 180);
    const distance = (140 + Math.random() * 220) * power;
    const fall = 180 + Math.random() * 160; // how far gravity has pulled it by the end
    const spin = (Math.random() - 0.5) * 720;
    const path = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      // Out fast, slowing (ease-out on the throw), while the fall grows with the square of time.
      const out = 1 - (1 - t) ** 2.4;
      return {
        transform: `translate(${(Math.cos(angle) * distance * out).toFixed(1)}px, ${(Math.sin(angle) * distance * out + fall * t * t).toFixed(1)}px) rotate(${(spin * t).toFixed(0)}deg) scale(${t === 0 ? 0.3 : t < 0.75 ? 1 : 0.7})`,
        opacity: t === 0 ? 0 : t < 0.75 ? 1 : t < 1 ? 0.7 : 0,
        offset: t,
      };
    });
    ends.push(piece.animate(path, { duration: 1100 + Math.random() * 700, delay: Math.random() * 90, easing: 'linear', fill: 'backwards' }).finished.catch(() => {}));
  }
  void Promise.all(ends).then(() => layers.forEach((layer) => layer.remove()));
}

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
    clickSound('tonal-on');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers: number[] = [];
    if (!reduced) {
      // As the trophy rises into place: the big pop, then a smaller ring of sparkles.
      timers.push(window.setTimeout(() => burst(node, 56, 1), 180));
      timers.push(window.setTimeout(() => burst(node, 22, 0.55), 420));
    }
    const close = () => closeRef.current();
    node.addEventListener('close', close);
    return () => { node.removeEventListener('close', close); timers.forEach(clearTimeout); };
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
          <button className="trophy-button" type="submit" autoFocus data-press="hi75-soft">Keep it</button>
        </form>
      </div>
    </dialog>
  );
}
