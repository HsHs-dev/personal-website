import { useState } from 'react';
import { AboutRoom } from './AboutRoom';
import type { Say } from './Admin';
import { GardenRoom } from './GardenRoom';
import { HallRoom } from './HallRoom';
import { LibraryRoom } from './LibraryRoom';
import { WorkRoom } from './WorkRoom';
import './rooms.css';

/** The rooms that can be changed from the desk. Each has a form of its own; what they share is in roomParts.tsx. */
const ROOMS = [['about', 'About', AboutRoom], ['library', 'Library', LibraryRoom], ['work', 'Work', WorkRoom], ['garden', 'Garden', GardenRoom], ['hall', 'Hall', HallRoom]] as const;
const LAST = 'hds-desk-room';
const last = () => { try { return ROOMS.find(([id]) => id === localStorage.getItem(LAST))?.[0]; } catch { return undefined; } };

export function Rooms(desk: { say: Say; onSignedOut: () => void }) {
  const [open, setOpen] = useState<string>(() => last() ?? 'about');
  const Room = ROOMS.find(([id]) => id === open)![2];
  return (
    <>
      <div className="desk-filters rooms-which" role="group" aria-label="Which room">
        {ROOMS.map(([id, name]) => <button key={id} type="button" aria-pressed={open === id} onClick={() => { setOpen(id); try { localStorage.setItem(LAST, id); } catch { /* a private window */ } }}>{name}</button>)}
        <a href="https://github.com/HsHs-dev/personal-website/blob/main/docs/manual/README.md" target="_blank" rel="noopener">The manual</a>
      </div>
      <Room {...desk} />
    </>
  );
}
