import { useRef, useSyncExternalStore } from 'react';
import { clickSound, isFirstTouch, isMuted, isSilent, onMuteChange, setMuted, warmPress } from './sound';
import { toggleTheme, useTheme } from './theme';
import { usePullChain } from './pullChain';
import { doorArt as art, type Door } from './doorArt';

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
  // What is heard lives outside React (in the sound module and localStorage). Until the visitor touches the page the
  // browser allows no sound, so the button says it is off, and pressing it first turns it on.
  const silent = useSyncExternalStore(onMuteChange, isSilent, () => true);
  // Whether the press going on is what began the sound; null while no press has been seen here.
  const began = useRef<boolean | null>(null);
  return (
    <button
      className="sound-toggle"
      type="button"
      aria-pressed={silent}
      aria-label={silent ? 'Turn sound on' : 'Mute sound'}
      onPointerEnter={() => warmPress('guitar-toggle-off')}
      onPointerDown={(event) => { began.current = isFirstTouch(event.nativeEvent); warmPress('guitar-toggle-off'); }}
      onKeyDown={(event) => { began.current = isFirstTouch(event.nativeEvent); }}
      onFocus={() => warmPress('guitar-toggle-off')}
      onClick={(event) => {
        // (Pressed while the page was still waking up: the press itself was missed, and only its click arrives.)
        const first = began.current ?? (event.detail > 0 || isFirstTouch(event.nativeEvent));
        began.current = false;
        // A real footswitch: heard going off before the sound fades, and going on once it is back.
        if (isMuted()) { setMuted(false); clickSound('guitar-toggle-on'); warmPress('guitar-toggle-off'); }
        else if (first) { clickSound('guitar-toggle-on'); warmPress('guitar-toggle-off'); }
        else { clickSound('guitar-toggle-off'); warmPress('guitar-toggle-on'); window.setTimeout(() => setMuted(true), 140); }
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
