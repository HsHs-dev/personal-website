/**
 * Site sound: recorded, quiet, and only after the visitor has touched the page.
 *
 * Browsers allow audio only after a user gesture, so nothing loads until the first click or key
 * press. Howler (https://howlerjs.com/) is imported lazily at that moment and plays everything
 * through Web Audio. The mute choice is remembered in localStorage.
 *
 * Few sounds, each a real recording of something that makes sense for what was touched (after Josh
 * Comeau's approach: quiet, sparing, never the identical sample twice). Credited on the colophon page:
 * - Keys and switches: Josh Comeau's Button Sounds (MIT), multisampled recordings of real keyboards,
 *   game controllers and switches, played on press and on release. https://buttons.joshwcomeau.com
 * - Door handles, hinges and creaks, and the rug: Kenney's RPG Audio pack (CC0).
 * - Breeze and the whoosh: "Wind in the Trees" by Joseph Sardin, BigSoundBank (CC0).
 * - The bird phrases: iNaturalist observations released as CC0.
 * - The faraway chorus: Bryce Canyon National Park, NPS Sound Gallery (public domain).
 * - The About room's pen and its clock: "Pencil #1", "Pencil #4" and "Tic tac mechanical alarm
 *   clock #4" by Joseph Sardin, BigSoundBank (CC0).
 */
import type { Howl as HowlType } from 'howler';

type HowlerModule = typeof import('howler');
type Door = 'about' | 'work' | 'library' | 'garden';
export type Cue = 'whoosh' | 'rug' | `door:${Door}`;
/** Physical sounds from Button Sounds, self-hosted under /audio/buttons. */
export type Press = 'hi75-soft' | 'guitar-toggle-on' | 'guitar-toggle-off' | 'ps5-snappy' | 'ps5-clicky' | 'tonal-on';
const pressVolume: Record<Press, number> = {
  'hi75-soft': 0.35, 'guitar-toggle-on': 0.4, 'guitar-toggle-off': 0.4, 'ps5-snappy': 0.4, 'ps5-clicky': 0.4, 'tonal-on': 0.35,
};
type Buttons = typeof import('button-sounds');
let buttons: Promise<Buttons> | null = null;
function buttonSounds() {
  buttons ??= import('button-sounds').then((module) => { module.setPath('/audio/buttons/'); return module; });
  return buttons;
}

const muteKey = 'hds-muted';
const listeners = new Set<(muted: boolean) => void>();
let muted = readMuted();
let lib: HowlerModule | null = null;
let loading: Promise<HowlerModule | null> | null = null;
/** Each room that has one asks for its own background: the hall's afternoon, the About room's clock. */
export type Ambience = 'hall' | 'about';
let ambienceWanted: Ambience | null = null;
let ambience: { room: Ambience; stop(): void } | null = null;
const cues = new Map<string, HowlType>();
const pending = new Set<Cue>();

// One gain per cue, so the mix stays low and even. Door sounds sit a little forward.
const cueFiles: Record<Cue, [file: string, volume: number]> = {
  whoosh: ['whoosh', 0.4],
  rug: ['rug', 0.4],
  'door:about': ['door-about', 0.45],
  'door:work': ['door-work', 0.45],
  'door:library': ['door-library', 0.5],
  'door:garden': ['door-garden', 0.45],
};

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
  else if (ambienceWanted) ambience ??= startAmbience(ambienceWanted);
}

/** Load Howler and unlock audio. Safe to call repeatedly; only the first call does work. */
function start(): Promise<HowlerModule | null> {
  if (muted) return Promise.resolve(lib);
  loading ??= import('howler').then((module) => {
    lib = module;
    module.Howler.volume(1);
    // A hidden tab goes quiet; it comes back softly.
    document.addEventListener('visibilitychange', () => { if (!muted) rampMaster(document.hidden ? 0 : 1, document.hidden ? 0.2 : 1.2); });
    if (ambienceWanted) ambience ??= startAmbience(ambienceWanted);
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
  void start().then((module) => {
    if (!module || muted) return;
    const howl = cue(name);
    if (!howl) return;
    howl.play();
  });
}

/** Warm the cache for cues that must answer instantly (door entries). Loads as soon as audio is unlocked. */
export function preload(...names: Cue[]) {
  if (lib) names.forEach(cue);
  else names.forEach((name) => pending.add(name));
}

function startAmbience(room: Ambience) {
  return { room, ...(room === 'about' ? clockAmbience() : hallAmbience()) };
}

/**
 * The About room: a clock somewhere across the room, one slow tick-tock a second, barely there.
 * Its clicks are real (a mechanical alarm clock), spaced out and muffled for this file.
 */
function clockAmbience() {
  const clock = new lib!.Howl({ src: sources('about-clock'), loop: true, volume: 0 });
  const id = clock.play();
  clock.fade(0, 0.11, 2500, id);
  return {
    stop() {
      clock.fade(clock.volume() as number, 0, 700);
      window.setTimeout(() => clock.unload(), 800);
    },
  };
}

/**
 * The hall's afternoon, heard from inside through the window on the left: only a small breeze in the
 * trees, and a bird here and there. Muffled and barely there.
 */
function hallAmbience() {
  const { Howl } = lib!;
  const timers = new Set<number>();
  const later = (ms: number, fn: () => void) => { const t = window.setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const between = (a: number, b: number) => a + Math.random() * (b - a);
  let stopped = false;

  // The breeze loops by crossfading two copies, so the seam never shows (and no codec gap can click).
  const breeze = new Howl({ src: sources('breeze'), volume: 0 });
  const BREEZE = 0.07, XFADE = 7000;
  function layer() {
    if (stopped) return;
    const id = breeze.play();
    breeze.fade(0, BREEZE, XFADE, id);
    const length = (breeze.duration() || 90) * 1000;
    later(length - XFADE - 1500, () => { breeze.fade(BREEZE, 0, XFADE, id); later(XFADE + 200, () => breeze.stop(id)); layer(); });
  }
  if (breeze.state() === 'loaded') layer(); else breeze.once('load', layer);

  // Birds: a phrase now and then, from somewhere left or right of the window.
  const birds = ['bird-chaffinch-1', 'bird-chaffinch-2', 'bird-blackbird', 'bird-robin-1', 'bird-robin-2', 'birds-far']
    .map((name) => new Howl({ src: sources(name), volume: name === 'birds-far' ? 0.06 : 0.05, preload: true }));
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
    later(between(20000, 48000), sing);
  }
  later(between(8000, 14000), sing);

  return {
    stop() {
      stopped = true;
      timers.forEach((t) => clearTimeout(t));
      for (const howl of [breeze, ...birds]) {
        // Let everything fade out over a breath, then free it.
        howl.fade(howl.volume() as number, 0, 900);
        window.setTimeout(() => howl.unload(), 1000);
      }
    },
  };
}

/** A room asks for its ambience while it is on screen, and lets it go (null) when it leaves. */
export function wantAmbience(room: Ambience | null) {
  ambienceWanted = room;
  if (ambience && ambience.room !== room) { ambience.stop(); ambience = null; }
  if (room && lib && !muted) ambience ??= startAmbience(room);
}

/**
 * The About room's pen, from one sprite of recorded takes: `line` while the path draws itself,
 * `erase` (the same takes backwards: the line being un-drawn) when the walk goes back, and `stroke`
 * as a checkpoint or a year is drawn. A different take each time, cut to the length of the motion.
 */
export type Pen = 'line' | 'erase' | 'stroke';
const penSprite = {
  line1: [0, 1620], erase1: [1870, 1620], line2: [3740, 1600], erase2: [5590, 1600],
  line3: [7440, 1600], erase3: [9290, 1600], line4: [11140, 1600], erase4: [12990, 1600],
  stroke1: [14840, 400], stroke2: [15490, 600], stroke3: [16340, 470], stroke4: [17060, 760],
} satisfies Record<string, [number, number]>;
const penTakes: Record<Pen, number> = { line: 4, erase: 4, stroke: 4 };
const penVolume: Record<Pen, number> = { line: 0.32, erase: 0.26, stroke: 0.28 };
let penHowl: HowlType | null = null;
const lastTake: Partial<Record<Pen, number>> = {};

export function pen(kind: Pen, seconds?: number) {
  if (muted || !lib) return;
  penHowl ??= new lib.Howl({ src: sources('about-pen'), sprite: penSprite });
  const howl = penHowl;
  let take = 1 + Math.floor(Math.random() * penTakes[kind]);
  if (take === lastTake[kind]) take = (take % penTakes[kind]) + 1;
  lastTake[kind] = take;
  const id = howl.play(`${kind}${take}`);
  howl.volume(penVolume[kind] * (0.9 + Math.random() * 0.2), id);
  howl.rate(0.95 + Math.random() * 0.1, id);
  // Lift the pen when the motion ends: fade over the last moment, then stop.
  if (seconds && seconds < 1.55) {
    const fade = Math.min(0.18, seconds / 3);
    window.setTimeout(() => howl.fade(howl.volume(id) as number, 0, fade * 1000, id), (seconds - fade) * 1000);
    window.setTimeout(() => howl.stop(id), seconds * 1000 + 30);
  }
}

/** Load the pen's takes once audio is allowed (never before), so the first line is not late. */
export function preloadPen() {
  if (lib && !muted) penHowl ??= new lib.Howl({ src: sources('about-pen'), sprite: penSprite });
}

/** Press or release a physical sound (a random take each time, as the library does). */
export function pressSound(name: Press, variant: 'press' | 'release' = 'press') {
  if (muted) return;
  void start().then(() => buttonSounds()).then((module) => {
    if (muted) return;
    module[variant](name, { volume: pressVolume[name], playbackRate: 0.97 + Math.random() * 0.06 });
  }).catch(() => undefined);
}

/** A whole click: the press, then the release a moment later. */
export function clickSound(name: Press) {
  pressSound(name, 'press');
  window.setTimeout(() => pressSound(name, 'release'), 70);
}

/**
 * One listener for the whole site. The first gesture unlocks audio. Elements marked data-press play
 * that physical sound: the press when the pointer (or Enter/Space) goes down, the release when it
 * comes up, like a real key. data-sound plays a recorded cue on click. Nothing else makes a sound.
 */
export function installSoundListeners() {
  const unlock = () => { void start(); };
  let held: { element: Element; name: Press } | null = null;
  const pressable = (target: EventTarget | null) => {
    const element = (target as Element | null)?.closest?.('[data-press]');
    const name = element?.getAttribute('data-press') as Press | null;
    return element && name && name in pressVolume ? { element, name } : null;
  };
  const down = (event: PointerEvent) => {
    if (event.button !== 0) return;
    held = pressable(event.target);
    if (held) pressSound(held.name, 'press');
  };
  const up = () => { if (held) { pressSound(held.name, 'release'); held = null; } };
  const keyDown = (event: KeyboardEvent) => {
    if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
    held = pressable(event.target);
    if (held) pressSound(held.name, 'press');
  };
  const keyUp = (event: KeyboardEvent) => { if (event.key === 'Enter' || event.key === ' ') up(); };
  const click = (event: MouseEvent) => {
    const cue = (event.target as Element | null)?.closest('[data-sound]')?.getAttribute('data-sound');
    if (cue && cue in cueFiles) play(cue as Cue);
  };
  // Warm the keys up front once audio is allowed, so the first press is never late.
  const warm = () => { void start().then(() => buttonSounds()).then((m) => { m.load('hi75-soft'); m.load('guitar-toggle-on'); m.load('guitar-toggle-off'); }).catch(() => undefined); };
  window.addEventListener('pointerdown', unlock, { capture: true, once: true });
  window.addEventListener('keydown', unlock, { capture: true, once: true });
  window.addEventListener('pointerdown', warm, { capture: true, once: true });
  document.addEventListener('pointerdown', down, { capture: true });
  document.addEventListener('pointerup', up, { capture: true });
  document.addEventListener('pointercancel', up, { capture: true });
  document.addEventListener('keydown', keyDown, { capture: true });
  document.addEventListener('keyup', keyUp, { capture: true });
  document.addEventListener('click', click, { capture: true });
  return () => {
    window.removeEventListener('pointerdown', unlock, { capture: true });
    window.removeEventListener('keydown', unlock, { capture: true });
    window.removeEventListener('pointerdown', warm, { capture: true });
    document.removeEventListener('pointerdown', down, { capture: true });
    document.removeEventListener('pointerup', up, { capture: true });
    document.removeEventListener('pointercancel', up, { capture: true });
    document.removeEventListener('keydown', keyDown, { capture: true });
    document.removeEventListener('keyup', keyUp, { capture: true });
    document.removeEventListener('click', click, { capture: true });
  };
}
