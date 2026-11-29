export interface Preferences {
  night: boolean;
  reduced: boolean;
  paused: boolean;
  paper: boolean;
  volume: number;
}

const storageKey = 'house-preferences';

export function loadPreferences(): Preferences {
  const defaults = {
    night: typeof window !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches,
    reduced: false, paused: false, paper: false, volume: 0.5,
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
    for (const key of ['night', 'reduced', 'paused', 'paper'] as const) {
      if (typeof saved[key] === 'boolean') defaults[key] = saved[key];
    }
    if (typeof saved.volume === 'number') defaults.volume = Math.max(0, Math.min(1, saved.volume));
  } catch { /* Storage is optional. */ }
  return defaults;
}

export function savePreferences(value: Preferences) {
  try { localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* Session settings still apply. */ }
}
