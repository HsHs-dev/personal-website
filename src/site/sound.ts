/**
 * Site sound: recorded, quiet, and only after the visitor has touched the page.
 *
 * Browsers allow audio only after a user gesture, so nothing loads until the first click or key
 * press. Howler (https://howlerjs.com/) is imported lazily at that moment and plays everything
 * through Web Audio. The mute choice is remembered in localStorage.
 *
 * Every sound is a free recording, credited on the colophon page:
 * - UI tones and door parts: Kenney's Interface Sounds and RPG Audio packs (CC0).
 * - Breeze and the whoosh: "Wind in the Trees" by Joseph Sardin, BigSoundBank (CC0).
 * - Distant cicadas and the bird phrases: iNaturalist observations released as CC0.
 * - The faraway chorus: Bryce Canyon National Park, NPS Sound Gallery (public domain).
 */
import type { Howl as HowlType } from 'howler';

type HowlerModule = typeof import('howler');
type Door = 'about' | 'work' | 'library' | 'garden';
export type Cue = 'tap' | 'press' | 'toggle' | 'whoosh' | 'rug' | 'pad' | 'wrong' | 'win' | 'sparkle' | `door:${Door}` | `hover:${Door}`;

const muteKey = 'hds-muted';
const listeners = new Set<(muted: boolean) => void>();
let muted = readMuted();
let lib: HowlerModule | null = null;
let loading: Promise<HowlerModule | null> | null = null;
let ambienceWanted = false;
let ambience: { stop(): void } | null = null;
const cues = new Map<string, HowlType>();
const pending = new Set<Cue>();

// One gain per cue, so the mix stays low and even. Door sounds sit a little forward.
const cueFiles: Record<Cue, [file: string, volume: number]> = {
  tap: ['ui-tap', 0.22],
  press: ['ui-press', 0.3],
  toggle: ['ui-toggle', 0.3],
  whoosh: ['whoosh', 0.45],
  rug: ['rug', 0.45],
  pad: ['ui-pad', 0.3],
  wrong: ['ui-wrong', 0.25],
  win: ['ui-win', 0.4],
  sparkle: ['ui-sparkle', 0.22],
  'door:about': ['door-about', 0.5],
  'door:work': ['door-work', 0.5],
  'door:library': ['door-library', 0.55],
  'door:garden': ['door-garden', 0.5],
  // Hovering a door: the faintest touch of its handle, latch, hinge or glass.
  'hover:about': ['hover-about', 0.14],
  'hover:work': ['hover-work', 0.12],
  'hover:library': ['hover-library', 0.12],
  'hover:garden': ['hover-garden', 0.12],
};
let lastHover = 0;

const sources = (name: string) => [`/audio/${name}.webm`, `/audio/${name}.m4a`];

function readMuted() {
  try { return localStorage.getItem(muteKey) === '1'; } catch { return false; }
}

export function isMuted() { return muted; }

export function onMuteChange(listener: (value: boolean) => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Ramp the master volume rather than cutting it, so muting never clicks. */
function rampMaster(to: number, seconds = 0.3) {
  const howler = lib?.Howler;
  if (!howler) return;
  const gain = howler.masterGain?.gain;
  if (gain && howler.ctx) {
    gain.cancelScheduledValues(howler.ctx.currentTime);
    gain.setTargetAtTime(to, howler.ctx.currentTime, seconds / 3);
  } else howler.volume(to);
}

export function setMuted(value: boolean) {
  muted = value;
  try { localStorage.setItem(muteKey, value ? '1' : '0'); } catch { /* The choice still holds for this visit. */ }
  listeners.forEach((listener) => listener(value));
  if (!lib) { if (!value) void start(); return; }
  rampMaster(value ? 0 : 1);
  if (value) { ambience?.stop(); ambience = null; }
  else if (ambienceWanted) ambience ??= startAmbience();
}

/** Load Howler and unlock audio. Safe to call repeatedly; only the first call does work. */
function start(): Promise<HowlerModule | null> {
  if (muted) return Promise.resolve(lib);
  loading ??= import('howler').then((module) => {
    lib = module;
    module.Howler.volume(1);
    // A hidden tab goes quiet; it comes back softly.
    document.addEventListener('visibilitychange', () => { if (!muted) rampMaster(document.hidden ? 0 : 1, document.hidden ? 0.2 : 1.2); });
    if (ambienceWanted) ambience ??= startAmbience();
    pending.forEach(cue);
    pending.clear();
    return module;
  }).catch(() => null);
  return loading;
}

function cue(name: Cue) {
  const [file, volume] = cueFiles[name];
  let howl = cues.get(file);
  if (!howl && lib) {
    howl = new lib.Howl({ src: sources(file), volume });
    cues.set(file, howl);
  }
  return howl;
}

/** Play a cue. Before the first gesture or while muted this does nothing. */
export function play(name: Cue) {
  if (muted) return;
  // Sweeping the pointer across the doors should not chatter.
  if (name.startsWith('hover:')) { const now = performance.now(); if (now - lastHover < 220) return; lastHover = now; }
  void start().then((module) => {
    if (!module || muted) return;
    const howl = cue(name);
    if (!howl) return;
    const id = howl.play();
    // A hair of variation keeps repeated taps from sounding mechanical.
    if (name === 'tap' || name === 'press' || name === 'pad') howl.rate(0.96 + Math.random() * 0.08, id);
  });
}

/** Warm the cache for cues that must answer instantly (door entries). Loads as soon as audio is unlocked. */
export function preload(...names: Cue[]) {
  if (lib) names.forEach(cue);
  else names.forEach((name) => pending.add(name));
}

/**
 * The hall's afternoon, heard from inside through the window on the left: a soft breeze in the trees,
 * cicadas that swell and fade far away, and now and then a bird. Everything is muffled and low.
 */
function startAmbience() {
  const { Howl } = lib!;
  const timers = new Set<number>();
  const later = (ms: number, fn: () => void) => { const t = window.setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const between = (a: number, b: number) => a + Math.random() * (b - a);
  let stopped = false;

  // The breeze loops by crossfading two copies, so the seam never shows (and no codec gap can click).
  const breeze = new Howl({ src: sources('breeze'), volume: 0 });
  const BREEZE = 0.2, XFADE = 7000;
  function layer() {
    if (stopped) return;
    const id = breeze.play();
    breeze.fade(0, BREEZE, XFADE, id);
    const length = (breeze.duration() || 90) * 1000;
    later(length - XFADE - 1500, () => { breeze.fade(BREEZE, 0, XFADE, id); later(XFADE + 200, () => breeze.stop(id)); layer(); });
  }
  if (breeze.state() === 'loaded') layer(); else breeze.once('load', layer);

  // Cicadas: a slow swell every so often, never constant.
  const cicadas = new Howl({ src: sources('cicadas'), volume: 0 });
  function swell() {
    if (stopped) return;
    const id = cicadas.play();
    cicadas.stereo(between(-0.6, -0.2), id);
    cicadas.fade(0, between(0.1, 0.16), 6000, id);
    later(between(14000, 20000), () => cicadas.fade(cicadas.volume(id) as number, 0, 6000, id));
    later(between(40000, 90000), swell);
  }
  later(between(4000, 9000), swell);

  // Birds: a phrase now and then, from somewhere left or right of the window.
  const birds = ['bird-chaffinch-1', 'bird-chaffinch-2', 'bird-blackbird', 'bird-robin-1', 'bird-robin-2', 'birds-far']
    .map((name) => new Howl({ src: sources(name), volume: name === 'birds-far' ? 0.16 : 0.12, preload: true }));
  let last = -1;
  function sing() {
    if (stopped) return;
    let pick = Math.floor(Math.random() * birds.length);
    if (pick === last) pick = (pick + 1) % birds.length;
    last = pick;
    const id = birds[pick].play();
    // Birds are out past the window, which is on the left.
    birds[pick].stereo(between(-0.7, -0.15), id);
    birds[pick].rate(between(0.97, 1.03), id);
    later(between(13000, 34000), sing);
  }
  later(between(5000, 9000), sing);

  return {
    stop() {
      stopped = true;
      timers.forEach((t) => clearTimeout(t));
      for (const howl of [breeze, cicadas, ...birds]) {
        // Let everything fade out over a breath, then free it.
        howl.fade(howl.volume() as number, 0, 900);
        window.setTimeout(() => howl.unload(), 1000);
      }
    },
  };
}

/** The home room asks for its ambience while it is on screen. */
export function wantAmbience(on: boolean) {
  ambienceWanted = on;
  if (!on) { ambience?.stop(); ambience = null; return; }
  if (lib && !muted) ambience ??= startAmbience();
}

/**
 * One listener for the whole site: the first gesture unlocks audio, and every button or link
 * answers with a soft tap. Elements can choose another cue with data-sound, or opt out with
 * data-sound="none" (on themselves or any ancestor).
 */
export function installSoundListeners() {
  const unlock = () => { void start(); };
  const click = (event: MouseEvent) => {
    const target = (event.target as Element | null)?.closest('a, button, [role="button"], summary, label');
    if (!target) return;
    const opt = target.closest('[data-sound]')?.getAttribute('data-sound');
    if (opt === 'none') return;
    if (opt && opt in cueFiles) play(opt as Cue);
    else play('tap');
  };
  window.addEventListener('pointerdown', unlock, { capture: true, once: true });
  window.addEventListener('keydown', unlock, { capture: true, once: true });
  document.addEventListener('click', click, { capture: true });
  return () => {
    window.removeEventListener('pointerdown', unlock, { capture: true });
    window.removeEventListener('keydown', unlock, { capture: true });
    document.removeEventListener('click', click, { capture: true });
  };
}
