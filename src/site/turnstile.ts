import { config } from '../guestbook/api';

// Cloudflare's "are you a person" check, for the guest book and the letterbox. Loaded only when needed.
declare global { interface Window { turnstile?: { render: (el: HTMLElement, options: Record<string, unknown>) => string; remove: (id: string) => void; reset: (id: string) => void } } }
let script: Promise<void> | null = null;
export const loadTurnstile = () => (script ??= new Promise<void>((resolve, reject) => {
  const tag = document.createElement('script');
  tag.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  tag.async = true;
  tag.onload = () => resolve();
  tag.onerror = () => { script = null; reject(new Error('Could not load the check')); };
  document.head.append(tag);
}));

/** How long a check may say nothing, in milliseconds, before it is taken not to answer. */
const PATIENCE = 30_000;

/**
 * A person check that keeps out of sight unless it has something to ask. `start` gets it ready, `token`
 * waits for it to pass, and `again` starts it over: a check is good for one try only. It is 300 pixels wide;
 * `small` is for where there is less room.
 */
export function personCheck(box: () => HTMLElement | null, says: { shut: string; failed: string; silent: string }, small = false) {
  let id = '', passed: string | null = null, started = false, broken = false, gone = false, asking = false;
  type One = { pass: (token: string) => void; fail: (error: Error) => void; timer: number };
  let waiting: One[] = [];
  /** Gives up on the check when it has said nothing for long enough, counted from now. */
  const wait = (one: One) => {
    window.clearTimeout(one.timer);
    one.timer = window.setTimeout(() => {
      if (asking || !waiting.includes(one)) return;
      waiting = waiting.filter((other) => other !== one);
      one.fail(new Error(says.silent));
    }, PATIENCE);
  };
  const fail = (message: string) => { waiting.splice(0).forEach((one) => one.fail(new Error(message))); if (!id) started = false; };
  const start = () => {
    if (started) return;
    started = true;
    void config().then(async ({ sitekey }) => {
      if (!sitekey) return fail(says.shut);
      await loadTurnstile();
      const at = box();
      if (gone || !at) return;
      if (!window.turnstile) return fail(says.silent);
      id = window.turnstile.render(at, {
        sitekey, theme: 'light', appearance: 'interaction-only', size: small ? 'compact' : 'normal',
        callback: (token: string) => { passed = token; broken = false; waiting.splice(0).forEach((one) => one.pass(token)); },
        'expired-callback': () => { passed = null; },
        // It wants something from the visitor (a box to tick): that takes as long as it takes.
        'before-interactive-callback': () => { asking = true; },
        'after-interactive-callback': () => { asking = false; waiting.forEach(wait); },
        'error-callback': () => { broken = true; fail(says.failed); },
      });
    }).catch(() => fail(says.silent));
  };
  const again = () => { passed = null; broken = false; asking = false; if (id && !gone) window.turnstile?.reset(id); };
  return {
    start, again,
    // (One that failed before anybody asked is started over: nothing more would come of it.)
    token: () => new Promise<string>((pass, fail) => {
      start();
      if (broken) again();
      if (passed) { pass(passed); return; }
      const one = { pass, fail, timer: 0 };
      waiting.push(one);
      wait(one);
    }),
    remove() { gone = true; waiting = []; if (id) window.turnstile?.remove(id); },
  };
}
