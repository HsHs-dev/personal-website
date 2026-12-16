/**
 * Site sound: soft synthesized UI tones and, on the home page, a gentle breeze.
 *
 * Browsers only allow audio after a user gesture, so nothing loads or plays until the
 * visitor's first click or key press. Tone.js (https://tonejs.github.io/) is imported
 * lazily at that moment, so it never weighs on the first page load.
 * The mute choice is remembered in localStorage.
 */
type ToneModule = typeof import('tone');
type Cue = 'tap' | 'toggle' | 'whoosh' | `door:${'about' | 'work' | 'library' | 'garden'}`;

const muteKey = 'hds-muted';
const listeners = new Set<(muted: boolean) => void>();
let muted = readMuted();
let tone: ToneModule | null = null;
let loading: Promise<ToneModule | null> | null = null;
let breezeWanted = false;
let breeze: { gain: import('tone').Gain; stop: () => void } | null = null;
let voices: ReturnType<typeof buildVoices> | null = null;

function readMuted() {
  try { return localStorage.getItem(muteKey) === '1'; } catch { return false; }
}

export function isMuted() { return muted; }

export function onMuteChange(listener: (value: boolean) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function setMuted(value: boolean) {
  muted = value;
  try { localStorage.setItem(muteKey, value ? '1' : '0'); } catch { /* The choice still holds for this visit. */ }
  listeners.forEach((listener) => listener(value));
  if (!tone) return;
  // Fade rather than cut, so muting never clicks.
  tone.getDestination().volume.rampTo(value ? -Infinity : 0, 0.3);
  if (!value) void start();
}

/** Load Tone.js and unlock audio. Safe to call repeatedly; only the first call does work. */
function start(): Promise<ToneModule | null> {
  if (muted) return Promise.resolve(tone);
  loading ??= import('tone').then(async (module) => {
    await module.start();
    module.getDestination().volume.value = muted ? -Infinity : 0;
    tone = module;
    voices = buildVoices(module);
    if (breezeWanted) startBreeze();
    return module;
  }).catch(() => null);
  return loading;
}

function buildVoices(T: ToneModule) {
  // One shared soft room: a short reverb gives every tone the same small, warm space.
  const space = new T.Reverb({ decay: 1.6, wet: 0.28 }).toDestination();
  const bell = new T.PolySynth(T.Synth, {
    oscillator: { type: 'sine' },
    envelope: { attack: 0.004, decay: 0.22, sustain: 0, release: 0.25 },
    volume: -20,
  }).connect(space);
  const tick = new T.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.04 },
    volume: -26,
  }).connect(space);
  const air = new T.NoiseSynth({
    noise: { type: 'pink' },
    envelope: { attack: 0.08, decay: 0.45, sustain: 0, release: 0.2 },
    volume: -24,
  });
  const airFilter = new T.Filter({ type: 'bandpass', frequency: 600, Q: 0.8 }).connect(space);
  air.connect(airFilter);
  return { bell, tick, air, airFilter };
}

// Each room answers with its own two soft notes when its door opens.
const doorNotes = {
  about: ['E5', 'B5'],
  work: ['D5', 'A5'],
  library: ['A4', 'E5'],
  garden: ['G4', 'D5'],
} as const;

export function play(cue: Cue) {
  if (muted) return;
  if (!tone || !voices) { void start(); return; }
  const now = tone.now();
  const { bell, tick, air, airFilter } = voices;
  if (cue === 'tap') tick.triggerAttackRelease('C6', 0.03, now);
  else if (cue === 'toggle') bell.triggerAttackRelease('G5', 0.08, now);
  else if (cue === 'whoosh') {
    airFilter.frequency.setValueAtTime(380, now);
    airFilter.frequency.exponentialRampToValueAtTime(2400, now + 0.42);
    air.triggerAttackRelease(0.42, now);
  } else {
    const [first, second] = doorNotes[cue.slice(5) as keyof typeof doorNotes];
    bell.triggerAttackRelease(first, 0.12, now);
    bell.triggerAttackRelease(second, 0.18, now + 0.11);
    airFilter.frequency.setValueAtTime(300, now + 0.15);
    airFilter.frequency.exponentialRampToValueAtTime(1400, now + 0.75);
    air.triggerAttackRelease(0.6, now + 0.15);
  }
}

/**
 * The home room's breeze: pink noise through a slowly wandering low-pass filter,
 * with a second, slower swell for the occasional gust. No music, no loop to notice.
 */
function startBreeze() {
  if (!tone || breeze) return;
  const T = tone;
  const gain = new T.Gain(0).toDestination();
  const gust = new T.Gain(0.7).connect(gain);
  const filter = new T.Filter({ type: 'lowpass', frequency: 520, Q: 0.4, rolloff: -24 }).connect(gust);
  const noise = new T.Noise('pink').connect(filter);
  const sweep = new T.LFO({ frequency: 0.07, min: 260, max: 820 }).connect(filter.frequency);
  const swell = new T.LFO({ frequency: 0.031, min: 0.4, max: 1 }).connect(gust.gain);
  noise.start(); sweep.start(); swell.start();
  gain.gain.rampTo(0.08, 3);
  breeze = {
    gain,
    stop: () => {
      gain.gain.rampTo(0, 1.2);
      window.setTimeout(() => { noise.dispose(); sweep.dispose(); swell.dispose(); filter.dispose(); gust.dispose(); gain.dispose(); }, 1400);
    },
  };
}

/** The home page asks for the breeze while it is shown; leaving the page fades it out. */
export function wantBreeze(value: boolean) {
  breezeWanted = value;
  if (value) startBreeze();
  else if (breeze) { breeze.stop(); breeze = null; }
}

/** First gesture anywhere unlocks sound; every link or button press gets a soft tick. */
export function installSoundListeners() {
  const unlock = () => { void start(); };
  const press = (event: Event) => {
    const target = (event.target as Element | null)?.closest('a[href], button');
    if (!target || target.closest('[data-sound="none"]')) return;
    const custom = target.getAttribute('data-sound');
    play(custom === 'whoosh' || custom === 'toggle' ? custom : 'tap');
  };
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
  document.addEventListener('click', press, { capture: true });
  return () => {
    window.removeEventListener('pointerdown', unlock, { capture: true });
    window.removeEventListener('keydown', unlock, { capture: true });
    document.removeEventListener('click', press, { capture: true });
  };
}
