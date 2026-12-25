import type { ReactNode } from 'react';
import { boop, boopOn } from '../boop';
import { siGithub, siX } from 'simple-icons';

const links = [
  { name: 'GitHub', href: 'https://github.com/HsHs-dev' },
  { name: 'LinkedIn', href: 'https://linkedin.com/in/hshsdev/' },
  { name: 'X', href: 'https://x.com/Hshs_dev' },
  { name: 'Email', href: 'mailto:officialhassansmail@gmail.com' },
] as const;
type Name = (typeof links)[number]['name'];

/**
 * The icons are alive: reach for one (hover, a keyboard landing on it, a tap) and a part of it does
 * the thing it would (boop.ts), then settles back by itself. The Octocat tilts its head and hops;
 * LinkedIn's dot jumps off its i while the n squashes and stretches; the X gives a sprung twist; the
 * envelope's flap flips open and shuts.
 */
function HallLink({ name, href }: { name: Name; href: string }) {
  const fire = (link: Element) => {
    const p = (part: string) => link.querySelector<SVGGraphicsElement>('[data-part="' + part + '"]');
    if (name === 'GitHub') boop(p('cat'), { rotate: -14, y: -1.6, scale: 1.06, stiffness: 320, damping: 9 });
    if (name === 'LinkedIn') {
      boop(p('dot'), { y: -5.5, scale: 1.2, stiffness: 360, damping: 9, timing: 150 });
      boop(p('n'), { scaleY: 0.7, scaleX: 1.16, stiffness: 340, damping: 9, timing: 120 });
      boop(p('stem'), { scaleY: 0.82, scaleX: 1.12, stiffness: 340, damping: 9, timing: 110, delay: 30 });
    }
    if (name === 'X') boop(p('x'), { rotate: 16, scale: 0.88, stiffness: 320, damping: 12, timing: 140 });
    if (name === 'Email') {
      boop(p('flap'), { scaleY: -1, stiffness: 260, damping: 13, timing: 260 });
      boop(p('envelope'), { y: -1, stiffness: 300, damping: 12, timing: 200 });
    }
  };
  return (
    <a href={href} aria-label={name} title={name} data-press="low-thumps" {...boopOn(fire)} {...(href.startsWith('http') ? { rel: 'me noopener noreferrer', target: '_blank' } : {})}>
      {name === 'GitHub' && (
        <svg viewBox="0 0 24 24" aria-hidden="true"><path data-part="cat" className="boop-part" d={siGithub.path} /></svg>
      )}
      {name === 'X' && (
        <svg viewBox="0 0 24 24" aria-hidden="true"><path data-part="x" className="boop-part" d={siX.path} /></svg>
      )}
      {name === 'LinkedIn' && (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="3.5" />
          <g fill="var(--sign-bg, #8f4f2b)">
            <path data-part="stem" className="boop-part is-foot" d="M6.6 9.6h2.3v7.8H6.6z" />
            <path data-part="dot" className="boop-part" d="M7.75 5.9a1.35 1.35 0 1 1 0 2.7 1.35 1.35 0 0 1 0-2.7z" />
            <path data-part="n" className="boop-part is-foot" d="M10.6 9.6h2.2v1.1c.4-.7 1.3-1.3 2.6-1.3 2.4 0 2.9 1.5 2.9 3.5v4.5H16v-4c0-1-.1-2.2-1.4-2.2-1.4 0-1.6 1-1.6 2.1v4.1h-2.4z" />
          </g>
        </svg>
      )}
      {name === 'Email' && (
        <svg className="is-line" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <g data-part="envelope" className="boop-part">
            <rect x="3" y="5" width="18" height="14" rx="2.5" />
            <path data-part="flap" className="boop-part is-hinge" d="M3.5 6.5l8.5 6.5 8.5-6.5" />
          </g>
        </svg>
      )}
    </a>
  );
}

/**
 * The hall's sign: Hassan's face and the name of the place, big, on the floor in the bottom left (or
 * along the top on narrower screens), who he is in two lines (the second leads to the CV), and where else to find him. Hover the face or the name and he
 * pops, as the old header logo did.
 */
export function HallSign({ plaque }: { plaque: ReactNode }) {
  return (
    <div className="hall-sign">
      <div className="hall-sign-id">
        <span className="hall-sign-face" aria-hidden="true">
          <img src="/brand/hall-face-128.webp" srcSet="/brand/hall-face-128.webp 1x, /brand/hall-face-256.webp 2x, /brand/hall-face-384.webp 3x" width="128" height="128" alt="" decoding="async" />
        </span>
        <h1 id="home-title" tabIndex={-1} className="hall-sign-title">
          <span>Hassan’s</span> <span>Digital Space</span>
        </h1>
      </div>
      <p className="hall-sign-words">A medical student who found a passion for code. <a href="/cv">Full-stack developer</a></p>
      <ul className="hall-sign-links">
        {links.map((link) => <li key={link.name}><HallLink name={link.name} href={link.href} /></li>)}
      </ul>
      <div className="hall-sign-plaque">{plaque}</div>
    </div>
  );
}
