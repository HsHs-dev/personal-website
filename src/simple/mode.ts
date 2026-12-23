/**
 * The simple site: what is left once the red button in the hall is pressed. The same pages at the same
 * addresses, without the 3D, the pictures, the sounds or the fonts. The choice is kept in this browser until
 * the website is rebuilt. A few lines at the top of index.html read it, before anything else is fetched.
 */
const KEY = 'hds-simple';
/** The drawing desk of the guest book, and my own page, have no simple version. */
const whole = /^\/(admin|guestbook\/sign)(\/|$)/;

export function setSimple(on: boolean) {
  try { if (on) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* Private window: nothing can be kept, so nothing changes. */ }
}
/** Whether this address should be showing the simple site. */
export function simpleHere() {
  try { return !!localStorage.getItem(KEY) && !whole.test(location.pathname); } catch { return false; }
}
