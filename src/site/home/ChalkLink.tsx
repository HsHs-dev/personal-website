import { useRef } from 'react';
import type { ReactNode } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(DrawSVGPlugin, useGSAP);

/**
 * A link written in chalk on the floor. Hovering (or focusing) draws a squiggle under it and an
 * arrow after it, stroke by stroke, the way a hand would; leaving rubs them back out.
 */
export function ChalkLink({ href, children }: { href: string; children: ReactNode }) {
  const link = useRef<HTMLAnchorElement>(null);
  const timeline = useRef<gsap.core.Timeline | null>(null);

  useGSAP(() => {
    const mm = gsap.matchMedia();
    // Mouse and keyboard: draw on hover/focus. Touch: there is no hover, so the marks stay drawn.
    mm.add('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
      gsap.set('.chalk-squiggle, .chalk-arrow path', { drawSVG: '0%' });
      link.current!.dataset.drawn = ''; // rubbed out by hand from here on: home.css need not hide them
      timeline.current = gsap.timeline({ paused: true })
        .to('.chalk-squiggle', { drawSVG: '100%', duration: 0.55, ease: 'power1.inOut' })
        .to('.chalk-arrow path', { drawSVG: '100%', duration: 0.16, stagger: 0.1, ease: 'power1.out' }, '-=0.08')
        .to('.chalk-text', { y: -2, rotation: -1.2, duration: 0.35, ease: 'back.out(3)' }, 0);
      return () => { timeline.current = null; };
    });
  }, { scope: link });

  const show = () => timeline.current?.timeScale(1).play();
  const hide = () => timeline.current?.timeScale(1.8).reverse();

  return (
    <a ref={link} className="chalk-link" href={href} onPointerEnter={show} onPointerLeave={hide} onFocus={show} onBlur={hide}>
      <span className="chalk-text">{children}</span>
      <svg className="chalk-marks" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
        <path className="chalk-squiggle" d="M4 22 C 22 10, 34 32, 52 20 S 84 10, 102 21 S 136 32, 154 19 S 188 9, 206 21 S 240 31, 258 19 S 292 10, 310 21 S 344 31, 362 18 S 388 14, 396 20" />
      </svg>
      <svg className="chalk-arrow" viewBox="0 0 40 30" aria-hidden="true">
        <path d="M3 16 C 13 15, 22 15, 35 14" />
        <path d="M24 5 C 28 9, 32 12, 36 14" />
        <path d="M36 14 C 31 17, 27 21, 23 26" />
      </svg>
    </a>
  );
}
