/** How long the fireball takes to fill the page, in milliseconds. */
const GROWS = 1400;

/**
 * Blows the hall up, from a point on the page, and then calls `gone`. One fireball that grows once and
 * fades into the simple site's own background (it never flickers), while the room shakes and whatever lies
 * about is thrown. With reduced motion: only the fade.
 */
export function blast(room: HTMLElement, x: number, y: number, calm: boolean, gone: () => void) {
  const cover = document.createElement('div');
  cover.className = 'hall-blast';
  cover.setAttribute('aria-hidden', 'true');
  document.body.append(cover);
  if (calm) {
    cover.animate({ opacity: [0, 1] }, { duration: 400, fill: 'forwards' }).onfinish = gone;
    return;
  }
  const fire = document.createElement('div');
  fire.className = 'hall-fireball';
  fire.style.left = x + 'px'; fire.style.top = y + 'px';
  cover.style.background = 'none';
  cover.append(fire);
  // Far enough to pass the farthest corner with its solid middle.
  const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) / 50;
  // A pop, a breath, and then all of it: slow enough at first to see everything fly.
  fire.animate(
    [{ transform: 'scale(0)', easing: 'cubic-bezier(.1,.8,.3,1)' }, { transform: 'scale(1.5)', offset: 0.16, easing: 'cubic-bezier(.6,0,.75,.5)' }, { transform: `scale(${reach * 1.6})` }],
    { duration: GROWS, fill: 'forwards' },
  );
  room.animate(
    Array.from({ length: 19 }, (_, i) => { const left = (1 - i / 18) ** 1.4 * 16; return { transform: i === 18 ? 'none' : `translate(${(Math.sin(i * 2.4) * left).toFixed(1)}px, ${(Math.cos(i * 3.1) * left * 0.8).toFixed(1)}px) rotate(${(Math.sin(i * 1.9) * left * 0.05).toFixed(2)}deg)` }; }),
    { duration: 1100 },
  );
  for (const thing of room.querySelectorAll<HTMLElement>('.hds-label, .hall-sign > *, .home-rug-egg, .home-contact, .hall-guestbook-label, .home-plaque-floor, .hall-paper, .hall-guestbook-floor, .hall-screen-floor, .hall-nuke-floor')) {
    const box = thing.getBoundingClientRect();
    if (!box.width) continue;
    const dx = box.left + box.width / 2 - x, dy = box.top + box.height / 2 - y, far = Math.hypot(dx, dy) || 1;
    thing.animate(
      [{ transform: 'none', easing: 'cubic-bezier(.1,.7,.5,1)' }, { transform: `translate(${(dx / far) * 420}px, ${(dy / far) * 260 - 180}px) rotate(${dx > 0 ? 50 : -50}deg)`, offset: 0.45, easing: 'cubic-bezier(.5,0,1,.6)' }, { transform: `translate(${(dx / far) * 760}px, ${innerHeight}px) rotate(${dx > 0 ? 190 : -190}deg)` }],
      { duration: 1300, delay: Math.min(260, far * 0.22), fill: 'forwards', composite: 'add' },
    );
  }
  // Once the fire hides everything, plain paper is laid behind it; then the fire goes out.
  cover.animate({ backgroundColor: ['transparent', 'var(--paper)'] }, { duration: 60, delay: GROWS, fill: 'forwards' });
  fire.animate({ opacity: [1, 0] }, { duration: 500, delay: GROWS + 120, fill: 'forwards' }).onfinish = gone;
}
