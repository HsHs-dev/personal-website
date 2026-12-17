import type { ReactNode } from 'react';
import { siGithub, siX } from 'simple-icons';

const links = [
  { name: 'GitHub', href: 'https://github.com/HsHs-dev', path: siGithub.path },
  { name: 'LinkedIn', href: 'https://linkedin.com/in/hshsdev/', path: null },
  { name: 'X', href: 'https://x.com/Hshs_dev', path: siX.path },
  { name: 'Email', href: 'mailto:officialhassansmail@gmail.com', path: null },
] as const;

function Icon({ name, path }: { name: string; path: string | null }) {
  if (path) return <svg viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>;
  if (name === 'LinkedIn')
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="2" y="2" width="20" height="20" rx="3.5" />
        <path d="M6.6 9.6h2.3v7.8H6.6zM7.75 5.9a1.35 1.35 0 1 1 0 2.7 1.35 1.35 0 0 1 0-2.7zM10.6 9.6h2.2v1.1c.4-.7 1.3-1.3 2.6-1.3 2.4 0 2.9 1.5 2.9 3.5v4.5H16v-4c0-1-.1-2.2-1.4-2.2-1.4 0-1.6 1-1.6 2.1v4.1h-2.4z" fill="var(--sign-bg, #8f4f2b)" />
      </svg>
    );
  return (
    <svg className="is-line" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="M3.5 6.5l8.5 6.5 8.5-6.5" />
    </svg>
  );
}

/**
 * The hall's sign: Hassan's face and the name of the place, big, on the floor in the bottom left (or
 * along the top on narrower screens), with where else to find him. Hover the face or the name and he
 * closes his eyes.
 */
export function HallSign({ plaque }: { plaque: ReactNode }) {
  return (
    <div className="hall-sign">
      <div className="hall-sign-id">
        <span className="hall-sign-face" aria-hidden="true">
          <img className="hall-sign-open" src="/brand/hall-face-128.webp" srcSet="/brand/hall-face-128.webp 1x, /brand/hall-face-256.webp 2x, /brand/hall-face-384.webp 3x" width="128" height="128" alt="" decoding="async" />
          <img className="hall-sign-closed" src="/brand/hall-face-closed-128.webp" srcSet="/brand/hall-face-closed-128.webp 1x, /brand/hall-face-closed-256.webp 2x, /brand/hall-face-closed-384.webp 3x" width="128" height="128" alt="" decoding="async" />
        </span>
        <h1 id="home-title" tabIndex={-1} className="hall-sign-title">
          <span>Hassan’s</span> <span>Digital Space</span>
        </h1>
      </div>
      <ul className="hall-sign-links">
        {links.map((link) => (
          <li key={link.name}>
            <a href={link.href} aria-label={link.name} title={link.name} data-press="hi75-soft" {...(link.href.startsWith('http') ? { rel: 'me noopener noreferrer', target: '_blank' } : {})}>
              <Icon name={link.name} path={link.path} />
            </a>
          </li>
        ))}
      </ul>
      <div className="hall-sign-plaque">{plaque}</div>
    </div>
  );
}
