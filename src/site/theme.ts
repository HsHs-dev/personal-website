/**
 * Day or night for the whole house. The pull-chain lamp in the hall switches it; the choice is kept
 * in localStorage, and until there is one the visitor's system setting decides. A small script in
 * index.html sets data-theme on <html> before the first paint, so a page never flashes the wrong light.
 */
import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

const key = 'hds-theme';
const listeners = new Set<(theme: Theme) => void>();

function initial(): Theme {
  if (typeof document === 'undefined') return 'light';
  const set = document.documentElement.dataset.theme;
  if (set === 'dark' || set === 'light') return set;
  try {
    const stored = localStorage.getItem(key);
    if (stored === 'dark' || stored === 'light') return stored;
  } catch { /* Private mode: fall through to the system setting. */ }
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

let theme: Theme = initial();
apply(theme);

function apply(value: Theme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = value;
  root.style.colorScheme = value;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', value === 'dark' ? '#141a2c' : '#f6d9b8');
}

export function getTheme() { return theme; }
/** The server render is always day; the inline script corrects it before paint. */
export function getServerTheme(): Theme { return 'light'; }

export function setTheme(value: Theme) {
  if (value === theme) return;
  theme = value;
  try { localStorage.setItem(key, value); } catch { /* The choice still holds for this visit. */ }
  apply(value);
  listeners.forEach((listener) => listener(value));
}

export function toggleTheme() { setTheme(theme === 'dark' ? 'light' : 'dark'); }

export function onThemeChange(listener: (theme: Theme) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The current day or night, for components that draw it themselves. */
export function useTheme() {
  return useSyncExternalStore(onThemeChange, getTheme, getServerTheme);
}
