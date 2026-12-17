import { useRef, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { clickSound, isMuted, onMuteChange, setMuted } from './sound';
import { toggleTheme, useTheme } from './theme';
import { usePullChain } from './pullChain';

/**
 * No navigation bar: the doors in the hall are the way into each room, and the hall's sign carries the
 * name and the face. What stays everywhere is a small corner, bottom right: the sound switch.
 */
export function HouseCorner() {
  return (
    <div className="house-corner">
      <SoundToggle />
    </div>
  );
}

/**
 * In every room, top right beside its little door: a brass pull chain, like the one on the hall's lamp.
 * A pull switches the whole house between day and night without going back to the hall.
 */
export function RoomLightChain() {
  const theme = useTheme();
  const night = theme === 'dark';
  const chain = useRef<HTMLButtonElement>(null);
  const handlers = usePullChain({
    onToggle: toggleTheme,
    // Held: it follows the hand, down and a little to the side.
    onMove: (amount, side) => {
      const node = chain.current;
      if (!node) return;
      node.classList.remove('is-pulled', 'is-let-go');
      node.style.translate = `0 ${(amount * 46).toFixed(1)}px`;
      node.style.rotate = `${(-side * 14).toFixed(2)}deg`;
    },
    // Let go: it flies back up and swings itself still.
    onRelease: () => {
      const node = chain.current;
      if (!node) return;
      const swing = parseFloat(node.style.rotate) || 0;
      node.style.setProperty('--swing', `${Math.max(6, Math.abs(swing)) * (swing > 0 ? -1 : 1)}deg`);
      node.style.setProperty('--from', node.style.translate.split(' ')[1] || '0px');
      node.style.translate = '';
      node.style.rotate = '';
      node.classList.remove('is-let-go');
      void node.offsetWidth;
      node.classList.add('is-let-go');
    },
    // A click or a key: one quick tug.
    onTug: () => {
      const node = chain.current;
      if (!node) return;
      node.classList.remove('is-pulled', 'is-let-go');
      void node.offsetWidth;
      node.classList.add('is-pulled');
    },
  });
  return (
    <button
      ref={chain}
      className="room-chain"
      type="button"
      aria-pressed={night}
      aria-label={night ? 'Pull the light chain: switch to daytime' : 'Pull the light chain: switch to night'}
      title={night ? 'Daytime' : 'Night'}
      {...handlers}
    >
      <svg viewBox="0 -60 16 156" aria-hidden="true">
        <defs>
          <linearGradient id="room-chain-brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f4d98f" /><stop offset=".55" stopColor="#b48a3a" /><stop offset="1" stopColor="#6e4f1b" /></linearGradient>
        </defs>
        {/* The chain runs on up past the top edge, so a pull draws more of it down, never a gap. */}
        <path d="M8 -60 V74" stroke="#c9a24f" strokeWidth="2.2" strokeDasharray="2.6 1.6" />
        <path d="M8 72 C 3 79, 4 88, 8 92 C 12 88, 13 79, 8 72 Z" fill="url(#room-chain-brass)" stroke="#6e4f1b" strokeWidth=".7" />
      </svg>
    </button>
  );
}

function SoundToggle() {
  // The mute choice lives outside React (in the sound module and localStorage); the server render assumes sound on.
  const muted = useSyncExternalStore(onMuteChange, isMuted, () => false);
  return (
    <button
      className="sound-toggle"
      type="button"
      aria-pressed={muted}
      aria-label={muted ? 'Turn sound on' : 'Mute sound'}
      onClick={() => {
        // A real footswitch: heard going off before the sound fades, and going on once it is back.
        if (muted) { setMuted(false); clickSound('guitar-toggle-on'); }
        else { clickSound('guitar-toggle-off'); window.setTimeout(() => setMuted(true), 140); }
      }}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
        <path className="wave wave-1" d="M15.5 9a4 4 0 0 1 0 6" />
        <path className="wave wave-2" d="M18 6.5a7.5 7.5 0 0 1 0 11" />
        <path className="cross" d="M16 9.5l5 5M21 9.5l-5 5" />
      </svg>
    </button>
  );
}

type Door = 'about' | 'work' | 'library' | 'garden' | 'plain';

/** Each room's own door in miniature: frame and crown drawn once, the leaf on its hinge. */
const art: Record<Door, { crown: ReactNode; frame: string; leaf: ReactNode }> = {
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
        <text x="30" y="21.2" textAnchor="middle" fontSize="4.2" fontWeight="700" fill="#b8913f" letterSpacing=".4">STUDY</text>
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

/**
 * Top right of every room: a miniature of the door you came in by. It opens a crack on hover; clicked,
 * it takes you back to the hall, where the camera walks back out through the same door.
 */
export function RoomExit({ room }: { room: string }) {
  const door: Door = room === 'about' || room === 'work' || room === 'library' || room === 'garden' ? room : 'plain';
  const { frame, crown, leaf } = art[door];
  return (
    <a className="room-exit" href="/" data-door={door} data-press="hi75-soft" aria-label="Back to the hall" title="Back to the hall">
      <svg className="room-exit-frame" viewBox="0 0 60 96" aria-hidden="true">
        {crown}
        <rect x="8" y="26" width="44" height="68" fill={frame} />
        {/* The doorway behind the leaf: lit from inside the hall. */}
        <rect x="10" y="28" width="40" height="66" fill="#ffcf8a" />
        <rect x="4" y="93" width="52" height="3" rx="1" fill={frame} />
      </svg>
      <span className="room-exit-leaf" aria-hidden="true">
        <svg viewBox="0 0 40 66"><g transform="translate(0 2)">{leaf}</g></svg>
      </span>
    </a>
  );
}
