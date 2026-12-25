import { play, preload } from '../sound';

/** A page turning in the guest book: one of three rustles, never the same twice in a row. (`share`: softer than that.) */
let last = 0;
export function pageTurn(share = 1) {
  let next = 1 + Math.floor(Math.random() * 3);
  if (next === last) next = (next % 3) + 1;
  last = next;
  play(`page:${next}` as 'page:1', share);
}
export const bookOpen = () => play('book:open');
export const preloadPageTurn = () => preload('page:1', 'page:2', 'page:3', 'book:open');
