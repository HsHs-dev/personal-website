// This runs when you touch my desk.
export function touch(thing: Element) {
  const calm = '(prefers-reduced-motion: reduce)';
  if (matchMedia(calm).matches) return;

  thing.animate(
    { translate: ['0 0', '0 -10px', '0 0'] },
    { duration: 520, easing: 'ease-in-out' },
  );
}
