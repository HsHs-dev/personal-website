/**
 * How long a page is on its way, at best. Two things take time: waiting for an answer from far away, and pouring what
 * is sent through the pipe. (Real lines bend, and servers think, so it is never this quick.)
 */
/** Light in glass goes 200 km in a millisecond. */
const KM_PER_MS = 200;
/** What a server dares to send before it has heard that the first of it arrived, in KB; then twice as much, and so on. */
const FIRST = 14;

/** One crossing of the sea: who sends, what, and between which milliseconds. */
export type Leg = { to: 'server' | 'you'; says: string; from: number; till: number; page?: boolean };

export function journey(km: number, mbps: number, kb: number) {
  const way = km / KM_PER_MS, perMs = mbps / 8; // (one Mbps is an eighth of a KB in a millisecond)
  const legs: Leg[] = [];
  let now = 0;
  const cross = (to: Leg['to'], says: string) => { legs.push({ to, says, from: now, till: now + way }); now += way; };
  cross('server', 'Are you there?'); cross('you', 'I am.');
  cross('server', 'Let’s talk in private.'); cross('you', 'All right.');
  cross('server', 'The page, please.');
  for (let left = kb, window = FIRST; left > 0; window *= 2) {
    // All of it fits, or the pipe is full by now: the rest comes in one go.
    const last = left <= window || window / perMs >= 2 * way, part = last ? left : window;
    legs.push({ to: 'you', says: last ? 'Here is the rest.' : 'Here is some of it.', from: now, till: now + way + part / perMs, page: true });
    now += way + (last ? part / perMs : 0);
    if (last) break;
    cross('server', 'Got it. More!');
    left -= part;
  }
  return { legs, total: now, pouring: kb / perMs, waiting: now - kb / perMs };
}
