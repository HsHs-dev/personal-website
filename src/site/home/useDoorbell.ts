import { useEffect, useState } from 'react';
import { fill, nth, type Bell } from '../../content/hallModel';
import { play } from '../sound';

const KEY = 'hds-rung';
const rungBefore = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const counted = (n: number) => n.toLocaleString('en-GB');
/** How many have rung; null if it cannot be asked now. */
export const askRings = (signal?: AbortSignal) => fetch('/api/guestbook/bell', { signal }).then(async (res) => (res.ok ? ((await res.json()) as { count: number }).count : null)).catch(() => null);

/**
 * The doorbell beside my name: whoever rings it was here, and is counted, once (server/guestbook.ts). What its plate
 * says is changed at the desk. The number stays unsaid while it is small. It is on the page twice (with the sign, and
 * on the floor of narrow screens), so what it knows is kept here for both.
 */
export function useDoorbell(bell: Bell, awake: boolean) {
  const [says, setSays] = useState<string | null>(null), [ringing, setRinging] = useState(0);
  const afterwards = (count: number) => (count >= bell.from ? fill(bell.after, { count: counted(count) }) : bell.early);
  // Whoever rang on an earlier visit sees how many have by now.
  useEffect(() => {
    if (!awake || !bell.shown || !rungBefore()) return;
    const controller = new AbortController();
    void askRings(controller.signal).then((count) => { if (count) setSays((said) => said ?? afterwards(count)); });
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once, when the hall is up.
  }, [awake]);
  const ring = async () => {
    play('bell');
    setRinging((n) => n + 1);
    try {
      const res = await fetch('/api/guestbook/bell', { method: 'POST' });
      if (!res.ok) throw new Error();
      const { count, first } = (await res.json()) as { count: number; first: boolean };
      try { localStorage.setItem(KEY, '1'); } catch { /* It is counted all the same. */ }
      setSays(first && count >= bell.from ? fill(bell.thanks, { nth: nth(count) }) : afterwards(count));
    } catch { setSays('Try again soon'); }
  };
  return { bell, says, ringing, ring };
}
