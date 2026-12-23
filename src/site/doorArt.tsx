import type { ReactNode } from 'react';

// The four doors of the hall, drawn small: the little door at the top right of every room, and the
// doors on the link previews (scripts/share-cards.mjs).
export type Door = 'about' | 'work' | 'library' | 'garden' | 'plain';

/** Each room's own door in miniature: frame and crown drawn once, the leaf on its hinge. */
export const doorArt: Record<Door, { crown: ReactNode; frame: string; leaf: ReactNode }> = {
  about: {
    frame: '#efe2c8',
    crown: (
      <g>
        <path d="M8 26 A22 22 0 0 1 52 26 Z" fill="#fbf3e2" stroke="#d9c5a0" strokeWidth="1.5" />
        {['#a9d98f', '#a9c8ff', '#c9b6f2', '#f6a6c1', '#ffb08a', '#ffd36e'].map((c, i) => {
          const a0 = Math.PI + (i * Math.PI) / 6, a1 = a0 + Math.PI / 6;
          return <path key={c} d={`M30 26 L${30 + 18 * Math.cos(a0)} ${26 + 18 * Math.sin(a0)} A18 18 0 0 1 ${30 + 18 * Math.cos(a1)} ${26 + 18 * Math.sin(a1)} Z`} fill={c} />;
        })}
      </g>
    ),
    leaf: (
      <g>
        <rect width="40" height="62" rx="1.5" fill="#f6ead4" stroke="#d9c5a0" />
        <rect x="6" y="6" width="28" height="22" rx="1" fill="none" stroke="#d9c5a0" />
        <rect x="6" y="33" width="28" height="23" rx="1" fill="none" stroke="#d9c5a0" />
        <circle cx="14" cy="16" r="3.2" fill="#ff9f43" /><rect x="20" y="12" width="9" height="9" fill="#ffd36e" transform="rotate(8 24 16)" />
        <circle cx="34" cy="33" r="1.8" fill="#c79a3a" />
      </g>
    ),
  },
  work: {
    frame: '#5a3520',
    crown: (
      <g>
        <rect x="8" y="12" width="44" height="14" fill="#5a3520" />
        <rect x="11" y="14.5" width="38" height="9" fill="#cfe0ea" />
        <path d="M23.5 14.5v9M36.5 14.5v9" stroke="#5a3520" strokeWidth="1.5" />
        <text x="30" y="20.8" textAnchor="middle" fontSize="3.1" fontWeight="700" fill="#8a6420" letterSpacing=".2">STUDY</text>
      </g>
    ),
    leaf: (
      <g>
        <rect width="40" height="62" rx="1" fill="#7a4a2b" />
        <rect x="6" y="6" width="28" height="26" fill="#d9e3e8" stroke="#5a3520" strokeWidth="1.5" />
        <rect x="6" y="37" width="28" height="19" fill="none" stroke="#5a3520" strokeWidth="1.2" />
        <rect x="31" y="33" width="5" height="2.2" rx="1" fill="#c9a24f" />
      </g>
    ),
  },
  library: {
    frame: '#4a2f1f',
    crown: (
      <g>
        <path d="M6 26 L30 10 L54 26 Z" fill="#5c3a26" stroke="#3d2618" strokeWidth="1" />
        <path d="M14 24 L30 14 L46 24 Z" fill="#7a5034" />
        <circle cx="30" cy="20" r="2.4" fill="#d6b16a" />
      </g>
    ),
    leaf: (
      <g>
        <rect width="40" height="62" fill="#5a3a26" />
        {[0, 1, 2].map((row) => (
          <g key={row} transform={`translate(4 ${4 + row * 19})`}>
            <rect width="32" height="16" fill="#2e1d12" />
            {['#b9532e', '#2f4a5c', '#c79a3a', '#e9e1cf', '#4c6b46', '#8a3b4c'].map((c, i) => <rect key={c} x={2 + i * 5} y={3 + ((i + row) % 3)} width="4" height={13 - ((i + row) % 3)} fill={c} />)}
            <rect y="16" width="32" height="1.6" fill="#7a5034" />
          </g>
        ))}
      </g>
    ),
  },
  garden: {
    frame: '#355c3b',
    crown: <rect x="8" y="22" width="44" height="4" rx="1" fill="#355c3b" />,
    leaf: (
      <g>
        <rect width="40" height="62" rx="1" fill="#4f7b56" />
        <rect x="6" y="6" width="28" height="34" fill="#1f4b4a" stroke="#355c3b" strokeWidth="1.5" />
        <path d="M20 6v34M6 23h28" stroke="#355c3b" strokeWidth="1.5" />
        <circle cx="12" cy="14" r="1.3" fill="#e9ff9a" /><circle cx="27" cy="30" r="1.1" fill="#e9ff9a" /><circle cx="24" cy="12" r=".9" fill="#e9ff9a" />
        <rect x="9" y="45" width="22" height="9" fill="none" stroke="#355c3b" />
        <circle cx="34.5" cy="40" r="1.8" fill="#c9a24f" />
      </g>
    ),
  },
  plain: {
    frame: '#7a4526',
    crown: <rect x="8" y="22" width="44" height="4" rx="1" fill="#7a4526" />,
    leaf: (
      <g>
        <rect width="40" height="62" rx="1" fill="#a0603a" />
        <rect x="6" y="6" width="28" height="22" fill="none" stroke="#7a4526" strokeWidth="1.4" />
        <rect x="6" y="33" width="28" height="23" fill="none" stroke="#7a4526" strokeWidth="1.4" />
        <circle cx="34" cy="33" r="1.8" fill="#e0b45a" />
      </g>
    ),
  },
};
