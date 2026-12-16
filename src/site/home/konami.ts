/** The Konami code: up, up, down, down, left, right, left, right, B, A. */
export const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'] as const;
export type KonamiStep = (typeof KONAMI)[number];

export function keyToStep(key: string): KonamiStep | null {
  const k = key.length === 1 ? key.toLowerCase() : key;
  return (KONAMI as readonly string[]).includes(k) ? (k as KonamiStep) : null;
}
