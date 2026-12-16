import { useSyncExternalStore } from 'react';
import { rooms } from '../content/house';
import { clickSound, isMuted, onMuteChange, setMuted } from './sound';

export function HouseHeader({ path }: { path: string }) {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <a className="wordmark" href="/" data-press="hi75-soft" aria-label="Hassan’s Digital Space, home">
          {/* The pixel portrait, pre-scaled smoothly for each screen density (the SVG is a 166-pixel grid that turns jagged when squeezed). */}
          <img src="/brand/mark-40.webp" srcSet="/brand/mark-40.webp 1x, /brand/mark-80.webp 2x, /brand/mark-120.webp 3x" width="40" height="40" alt="" decoding="async" />
          <span translate="no">Hassan’s Digital Space</span>
        </a>
        <nav className="main-nav" aria-label="Main navigation">
          {rooms.map((room) => (
            <a href={'/' + room.id} key={room.id} data-press="hi75-soft" aria-current={path === '/' + room.id || path.startsWith('/' + room.id + '/') ? 'page' : undefined}>
              {room.name}
            </a>
          ))}
          <a href="/contact" data-press="hi75-soft" aria-current={path === '/contact' ? 'page' : undefined}>Contact</a>
        </nav>
        <SoundToggle />
      </div>
    </header>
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
