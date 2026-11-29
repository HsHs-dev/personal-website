import { useEffect, useRef } from 'react';
import { rooms } from '../content/house';

export function Instrument({ name }: { name: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="23"
      height="23"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <use href={'/brand/instruments.svg#' + name} />
    </svg>
  );
}
interface Props {
  path: string;
  night: boolean;
  sound: boolean;
  changeMood: () => void;
  toggleSound: () => void;
  preferences: () => void;
}
export function HouseHeader({ path, night, sound, changeMood, toggleSound, preferences }: Props) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (menu.current && !menu.current.contains(e.target as Node)) menu.current.open = false;
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);
  return (
    <header className="key-header">
      <a className="key-wordmark" href="/" aria-label="Hassan’s Digital Space, home">
        <img src="/favicon.svg" width="44" height="44" alt="" />
        <span>
          Hassan’s <small>Digital Space</small>
        </span>
      </a>
      <nav aria-label="Main navigation">
        <details
          ref={menu}
          className="room-selector"
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.currentTarget.open = false;
              e.currentTarget.querySelector('summary')?.focus();
            }
          }}
        >
          <summary>
            <Instrument name="rooms" />
            Rooms
          </summary>
          <div
            className="room-sheet"
            onClick={() => {
              if (menu.current) menu.current.open = false;
            }}
          >
            {rooms.map((r) => (
              <a
                href={'/' + r.id}
                key={r.id}
                aria-current={path.split('/')[1] === r.id ? 'page' : undefined}
              >
                <Instrument name={r.id} />
                {r.name}
              </a>
            ))}
            <div>
              <a href="/contact">Contact</a>
              <a href="/colophon">Colophon</a>
              <a href="/accessibility">Accessibility</a>
            </div>
          </div>
        </details>
        <a className="contact-direct" href="/contact">
          Contact
        </a>
        <div className="control-bank">
          <button
            title={night ? 'Switch to day' : 'Switch to night'}
            aria-label="Night mood"
            aria-pressed={night}
            onClick={changeMood}
          >
            <Instrument name={night ? 'night' : 'day'} />
          </button>
          <button
            title={sound ? 'Mute' : 'Enable sound'}
            aria-label="Environmental sound"
            aria-pressed={sound}
            onClick={toggleSound}
          >
            <Instrument name={sound ? 'sound' : 'mute'} />
          </button>
          <button title="Preferences" aria-label="Preferences" onClick={preferences}>
            <Instrument name="prefs" />
          </button>
        </div>
      </nav>
    </header>
  );
}
