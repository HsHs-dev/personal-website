import { useEffect, useState } from 'react';
import type { About } from '../../content/aboutModel';
import { AboutJourney } from '../about/AboutJourney';
import { setTheme, type Theme } from '../theme';

/** What the form tells the room in the frame: how it would look now, and which step to walk to. */
export type Tell = { room?: About; walkTo?: { step: number }; theme?: Theme };

/** The room itself, in a frame beside the form (Rooms.tsx), showing what is written there before it is published. */
export default function RoomPreview() {
  const [told, setTold] = useState<Tell>({});
  useEffect(() => {
    if (window.parent === window) return;
    const listen = (event: MessageEvent<Tell>) => {
      if (event.origin !== location.origin || event.source !== window.parent) return;
      if (event.data.theme) setTheme(event.data.theme);
      setTold((was) => ({ ...was, ...event.data }));
    };
    // Links stay where they are: this is a place to look, not to go.
    const stay = (event: MouseEvent) => { if ((event.target as Element).closest('a')) { event.preventDefault(); event.stopPropagation(); } };
    window.addEventListener('message', listen);
    document.addEventListener('click', stay, { capture: true });
    window.parent.postMessage('ready', location.origin);
    return () => { window.removeEventListener('message', listen); document.removeEventListener('click', stay, { capture: true }); };
  }, []);
  return told.room ? <AboutJourney room={told.room} walkTo={told.walkTo} /> : null;
}
