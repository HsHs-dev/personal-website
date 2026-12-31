import type { CSSProperties } from 'react';
import { paintedAt } from '../../content/paintbox';
import './painting.css';

/** One of the Paintbox's small paintings, by day or by night as the page is. It is there to be looked at: a screen reader passes it. */
export const Painting = ({ of, className = '' }: { of: string; className?: string }) => (
  <i className={('painting ' + className).trim()} style={{ '--day': `url(${paintedAt(of)})`, '--night': `url(${paintedAt(of, { night: true })})` } as CSSProperties} aria-hidden="true" />
);
