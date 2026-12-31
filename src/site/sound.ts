/**
 * Site sound: recorded, quiet, and only after the visitor has touched the page.
 *
 * Browsers allow audio only after a user gesture, so nothing plays or loads until the first click or
 * key press. Howler (https://howlerjs.com/) plays everything through Web Audio; it is fetched and its
 * (silent, suspended) audio engine set up once the page is idle, so the first click never waits for it. The mute choice is remembered in localStorage.
 *
 * The rules, which are most of the work:
 * - Only when somebody touches a thing. Scrolling, hovering, typing, links in a text, and what the page does by
 *   itself make no sound. (The hall's guest book, whose pages stir as you come near, is the one exception.)
 * - A sound is what the thing is made of. Keys are for buttons, and nothing else.
 * - One level for all (python3 scripts/thing-sounds.py --table), quieter the more often it is heard, quieter again when
 *   it is repeated, and in the Garden, where people read.
 * - It never says anything that cannot also be seen.
 *
 * Few sounds, each a real recording of something that makes sense for what was touched (after Josh
 * Comeau's approach: quiet, sparing, never the identical sample twice). Credited on the colophon page:
 * - Keys and switches: Josh Comeau's Button Sounds (MIT), multisampled recordings of real keyboards,
 *   game controllers and switches, played on press and on release (saved smaller here, at a variable bit
 *   rate: ffmpeg -c:a libmp3lame -q:a 2). https://buttons.joshwcomeau.com
 * - Door handles, hinges and creaks, and the rug: Kenney's RPG Audio pack (CC0).
 * - Breeze: "Wind in the Trees" by Joseph Sardin, BigSoundBank (CC0).
 * - The contact page (air, paper, brass, bells): SFX Kit by Wyzowl (CC0), cut together by
 *   scripts/letterbox-sounds.py. The hall's newspaper and the guest book's pages too (scripts/paper-sounds.py).
 * - The hall's night (scripts/night-sounds.py): "Field cricket" by Joseph Sardin, BigSoundBank (CC0), and a spotted
 *   owl in Yosemite, NPS Sound Gallery (public domain).
 * - The bird phrases: iNaturalist observations released as CC0.
 * - The faraway chorus: Bryce Canyon National Park, NPS Sound Gallery (public domain).
 * - The About room's pen: "Pencil #1" and "Pencil #4" by Joseph Sardin, BigSoundBank (CC0); its
 *   eraser: "pencil_erase" by damsur (Freesound), from AntumDeluge's "Pencil Sounds" on
 *   OpenGameArt (CC0).
 * - Things you touch (a card, a book, a sticker, wood): Wyzowl's kit and Kenney's pack again, cut and brought to one
 *   loudness by scripts/thing-sounds.py.
 * - The Garden's still water: made for this site (scripts/garden-sounds.py), over a breath of the same "Wind in the Trees".
 */
import type { Howl as HowlType } from 'howler';
import { canFetchAhead } from '../connection';
import letterboxMap from './contact/letterbox-sprite.json';
import thingsMap from './things-sprite.json';
import wateringSprite from './garden/watering-sprite.json';

type HowlerModule = typeof import('howler');
type Door = 'about' | 'work' | 'library' | 'garden';
export type Cue = 'static' | 'beep' | 'boom' | 'rug' | `door:${Door}` | 'page:1' | 'page:2' | 'page:3' | 'book:open' | 'paper:up' | 'paper:down' | 'bell';
/** Physical sounds from Button Sounds, self-hosted under /audio/buttons. */
export type Press = 'hi75-soft' | 'guitar-toggle-on' | 'guitar-toggle-off' | 'ps5-snappy' | 'ps5-clicky' | 'tonal-on' | 'led-blacklight' | 'low-thumps';
const pressVolume: Record<Press, number> = {
  'hi75-soft': 0.35, 'guitar-toggle-on': 0.4, 'guitar-toggle-off': 0.4, 'ps5-snappy': 0.4, 'ps5-clicky': 0.4, 'tonal-on': 0.35,
  // The hall lamp's pull chain: a real lamp switch, clicking as the chain goes down and as it comes back.
  'led-blacklight': 0.45,
  // A soft drum thump, deeper than every key on the site: the hall's living icons (GitHub, LinkedIn, X,
  // Email), and a book taken off the Library's shelf.
  'low-thumps': 0.55,
};
type Buttons = typeof import('button-sounds');
let buttons: Promise<Buttons> | null = null;
function buttonSounds() {
  buttons ??= import('button-sounds').then((module) => { module.setPath('/audio/buttons/'); return module; });
  return buttons;
}
/** Whether the visitor has touched the page: before that, nothing is played or fetched. */
let touched = false;
/** The very first touch, so the speaker button can tell whether it was itself what began the sound. */
let firstTouch: Event | null = null;
export const isFirstTouch = (event: Event) => event === firstTouch;
/** Get physical sounds ready before they are played. Before the first touch, or while muted, nothing is fetched. */
export function warmPress(...names: Press[]) {
  if (muted || !touched) return;
  void start().then(() => buttonSounds()).then((module) => { if (!muted) names.forEach((name) => module.load(name)); }).catch(() => undefined);
}

/**
 * How much of its volume a sound gets now. Somebody clicking fast hears each click softer, down to about a third, and
 * after a second or two of quiet it is as before: a sound heard ten times running says nothing new the tenth time.
 */
let tired = 0, heardAt = 0;
function easing() {
  const now = performance.now();
  tired *= Math.exp((heardAt - now) / 900);
  heardAt = now;
  const part = Math.max(0.35, 1 / (1 + 0.22 * tired));
  tired += 1;
  return part * (ambienceWanted === 'garden' ? 0.6 : 1);
}

const { sprite: letterboxSprite, version: letterboxVersion } = letterboxMap;
const muteKey = 'hds-muted';
const listeners = new Set<(muted: boolean) => void>();
let muted = readMuted();
let lib: HowlerModule | null = null;
let loading: Promise<HowlerModule | null> | null = null;
/** A room that has one asks for its own background: the hall's afternoon, the hall at night, or the Garden's still water. */
export type Ambience = 'hall' | 'hall-night' | 'garden';
let ambienceWanted: Ambience | null = null;
let ambience: { room: Ambience; stop(): void } | null = null;
const cues = new Map<string, HowlType>();
const pending = new Set<Cue>();
const waitingForSound = new Set<() => unknown>();

// One gain per cue, so the mix stays low and even. Door sounds sit a little forward.
const cueFiles: Record<Cue, [file: string, volume: number]> = {
  rug: ['rug', 0.2],
  // The screen in the hall between two channels: noise shaped for this site (scripts/static-sound.py).
  static: ['static', 0.13],
  // The red button there: a beep for each second, and the boom (scripts/nuke-sounds.py).
  beep: ['beep', 0.16],
  boom: ['boom', 0.6],
  // The guest book's pages and cover: small and light (scripts/paper-sounds.py).
  'page:1': ['page-1', 0.32],
  'page:2': ['page-2', 0.32],
  'page:3': ['page-3', 0.32],
  'book:open': ['book-cover', 0.34],
  // The hall's newspaper: a large, limp sheet, so deep and quiet (scripts/paper-sounds.py).
  'paper:up': ['paper-up', 0.26],
  'paper:down': ['paper-down', 0.3],
  // The doorbell beside my name: a real one, two notes (scripts/paper-sounds.py).
  bell: ['bell', 0.16],
  'door:about': ['door-about', 0.2],
  'door:work': ['door-work', 0.2],
  'door:library': ['door-library', 0.22],
  'door:garden': ['door-garden', 0.2],
};

const sources = (name: string) => [`/audio/${name}.webm`, `/audio/${name}.m4a`];

function readMuted() {
  try { return localStorage.getItem(muteKey) === '1'; } catch { return false; }
}

export function isMuted() { return muted; }
/** Nothing is heard: it is muted, or the browser is still waiting for the first touch. What the speaker button shows. */
export function isSilent() { return muted || !touched; }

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
  if (!value) { void start(); warmPress('hi75-soft'); }
  if (!lib) return;
  rampMaster(value ? 0 : 1);
  if (value) { ambience?.stop(); ambience = null; }
  else begin();
}

/** What waited for sound begins: the room's ambience, and what it wanted ready. Not while muted. */
function begin() {
  if (muted || !lib) return;
  if (ambienceWanted) ambience ??= startAmbience(ambienceWanted);
  pending.forEach(cue);
  pending.clear();
  waitingForSound.forEach((load) => load());
  waitingForSound.clear();
}

/** Load Howler and unlock audio. Safe to call repeatedly; only the first call does work. */
function start(): Promise<HowlerModule | null> {
  if (muted) return Promise.resolve(lib);
  loading ??= import('howler').then((module) => {
    lib = module;
    // Howler's own "unlock" is a mobile workaround that, when the audio device does not run at 44.1 kHz
    // (most Windows computers run at 48), throws the audio engine away and builds a new one: a
    // quarter-second freeze on the first click. The page wakes the engine itself instead (below).
    module.Howler.autoUnlock = false;
    module.Howler.volume(1);
    // A hidden tab goes quiet; it comes back softly. It goes quiet a moment late, so the click that took
    // you away (a link opening in a new tab, the mail app) is heard to its end, not cut off at once.
    let hush = 0;
    document.addEventListener('visibilitychange', () => {
      window.clearTimeout(hush);
      if (muted) return;
      if (document.hidden) hush = window.setTimeout(() => { if (document.hidden) rampMaster(0, 0.2); }, 450);
      else rampMaster(1, 1.2);
    });
    // (Sound may have been turned off while this was on its way.)
    begin();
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

/** Play a cue; `share` is a part of its usual volume. Before the first gesture or while muted this does nothing. */
export function play(name: Cue, share = 1) {
  if (muted) return;
  // What can be done many times in a row, like turning pages, tires the ear like a key does.
  if (/^(page|paper|static|book)/.test(name)) share *= easing();
  void start().then((module) => {
    if (!module || muted) return;
    const howl = cue(name);
    if (!howl) return;
    const id = howl.play();
    if (share !== 1) howl.volume(cueFiles[name][1] * share, id);
  });
}

/** Warm the cache for cues that must answer instantly (door entries). Loads as soon as audio is unlocked. */
export function preload(...names: Cue[]) {
  if (lib) names.forEach(cue);
  else names.forEach((name) => pending.add(name));
}

function startAmbience(room: Ambience) {
  return { room, ...(room === 'garden' ? gardenAmbience() : hallAmbience(room === 'hall-night')) };
}

/** How loud the Garden's water is: chosen by ear while reading. Twice the number is 6 dB louder. */
const WATER = 0.014;

/**
 * The Garden's still water: a few low notes that swell and sink, with no tune and no beginning to any of them.
 * Very quiet, and the same on every page of the Garden, day and night. Its 64 seconds go round without a seam:
 * the file runs a little past both ends of the round, so the turn is made inside it.
 */
function gardenAmbience() {
  if (!canFetchAhead()) return { stop() { /* Nothing was fetched. */ } };
  const water = new lib!.Howl({ src: sources('garden-water'), volume: 0, sprite: { round: [250, 64000, true] } });
  const id = water.play('round');
  water.once('play', () => water.fade(0, WATER, 6000, id));
  return {
    stop() {
      water.fade(water.volume(id) as number, 0, 1600, id);
      window.setTimeout(() => water.unload(), 1700);
    },
  };
}

/**
 * The hall's afternoon, heard from inside through the window on the left: only a small breeze in the
 * trees, and a bird here and there. Muffled and barely there. The night is another place: hardly any wind, a
 * cricket that sings for a while and rests for a while, and from far off, now and then, an owl.
 */
function hallAmbience(night: boolean) {
  const { Howl } = lib!;
  const timers = new Set<number>();
  const later = (ms: number, fn: () => void) => { const t = window.setTimeout(() => { timers.delete(t); fn(); }, ms); timers.add(t); };
  const between = (a: number, b: number) => a + Math.random() * (b - a);
  let stopped = false;
  // Everything that is playing now, each at its own volume.
  const playing = new Map<number, HowlType>();
  const sound = (howl: HowlType) => { const id = howl.play(); playing.set(id, howl); howl.once('end', () => playing.delete(id), id); return id; };

  // The breeze loops by crossfading two copies, so the seam never shows (and no codec gap can click).
  const breeze = new Howl({ src: sources('breeze'), volume: 0 });
  const BREEZE = night ? 0.01 : 0.016, XFADE = 7000; // By day about as loud as the Garden's water.
  let first = true;
  function layer() {
    if (stopped) return;
    const id = sound(breeze);
    breeze.fade(0, BREEZE, first ? 3000 : XFADE, id);
    first = false;
    const length = (breeze.duration() || 90) * 1000;
    later(length - XFADE - 1500, () => { breeze.fade(BREEZE, 0, XFADE, id); later(XFADE + 200, () => { breeze.stop(id); playing.delete(id); }); layer(); });
  }
  if (breeze.state() === 'loaded') layer(); else breeze.once('load', layer);

  // Birds: a phrase now and then, from somewhere left or right of the window.
  const birds = (night ? [] : ['bird-chaffinch-1', 'bird-chaffinch-2', 'bird-blackbird', 'bird-robin-1', 'bird-robin-2', 'birds-far'])
    .map((name) => new Howl({ src: sources(name), volume: name === 'birds-far' ? 0.014 : 0.012, preload: true }));
  let last = -1;
  function sing() {
    if (stopped) return;
    let pick = Math.floor(Math.random() * birds.length);
    if (pick === last) pick = (pick + 1) % birds.length;
    last = pick;
    const id = sound(birds[pick]);
    // Birds are out past the window, which is on the left.
    birds[pick].stereo(between(-0.7, -0.15), id);
    birds[pick].rate(between(0.97, 1.03), id);
    later(between(20000, 48000), sing);
  }
  if (birds.length) later(between(8000, 14000), sing);

  // The night's voices. The cricket: from anywhere in its song, some way off, ten seconds or so, then quiet.
  const cricket = night ? new Howl({ src: sources('night-cricket'), volume: 0 }) : null;
  const owl = night ? new Howl({ src: sources('night-owl'), volume: 0.017 }) : null;
  function chirp() {
    if (stopped || !cricket) return;
    const loud = between(0.005, 0.008), long = between(7000, 13000), id = sound(cricket);
    cricket.seek(between(0, 14), id);
    cricket.stereo(between(-0.8, -0.2), id);
    cricket.fade(0, loud, 1500, id);
    later(long, () => cricket.fade(loud, 0, 2500, id));
    later(long + 2700, () => { cricket.stop(id); playing.delete(id); });
    later(long + between(9000, 24000), chirp);
  }
  function hoot() {
    if (stopped || !owl) return;
    const id = sound(owl);
    owl.stereo(between(-0.6, 0), id);
    owl.rate(between(0.95, 1), id);
    later(between(50000, 110000), hoot);
  }
  if (night) { later(between(2500, 5000), chirp); later(between(16000, 28000), hoot); }

  return {
    stop() {
      stopped = true;
      timers.forEach((t) => clearTimeout(t));
      // Let everything fade out over a breath, from where it is, then free it.
      playing.forEach((howl, id) => howl.fade(howl.volume(id) as number, 0, 900, id));
      for (const howl of [breeze, cricket, owl, ...birds]) window.setTimeout(() => howl?.unload(), 1000);
    },
  };
}

/** A room asks for its ambience while it is on screen, and lets it go (null) when it leaves. */
export function wantAmbience(room: Ambience | null) {
  ambienceWanted = room;
  if (ambience && ambience.room !== room) { ambience.stop(); ambience = null; }
  if (room && lib && !muted) ambience ??= startAmbience(room);
}

/** The Garden is many pages, and its water goes on from one to the next. Out of it, only its own sound is let go. */
export function wantGardenWater(here: boolean) {
  if (here || ambienceWanted === 'garden') wantAmbience(here ? 'garden' : null);
}

/**
 * The About room's pencil, from one sprite of recorded takes: `line` while the path draws itself,
 * `erase` (a pencil eraser rubbing it out) when the walk goes back, and `stroke` as a checkpoint or
 * a year is drawn. A different take each time, cut to the length of the motion.
 */
export type Pen = 'line' | 'erase' | 'stroke';
const penSprite = {
  line1: [0, 1620], line2: [1870, 1600], line3: [3720, 1600], line4: [5570, 1600],
  stroke1: [7420, 400], stroke2: [8070, 600], stroke3: [8920, 470], stroke4: [9640, 760],
  erase1: [10650, 640], erase2: [11540, 680], erase3: [12470, 640], erase4: [13360, 720],
} satisfies Record<string, [number, number]>;
const penTakes: Record<Pen, number> = { line: 4, erase: 4, stroke: 4 };
const penVolume: Record<Pen, number> = { line: 0.32, erase: 0.3, stroke: 0.28 };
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

/**
 * The hall clock, taken off the wall to look at: one real tick each time its second hand moves,
 * four recorded beats taken in turn (tick, tock), so it never sounds like a loop.
 */
const tickSprite = { t1: [0, 260], t2: [1000, 260], t3: [2000, 260], t4: [3000, 260] } satisfies Record<string, [number, number]>;
let tickHowl: HowlType | null = null;
let tickTake = 0;
export function clockTick() {
  if (muted) return;
  if (!lib) { void start(); return; }
  tickHowl ??= new lib.Howl({ src: sources('clock-tick'), sprite: tickSprite });
  tickTake = (tickTake % 4) + 1;
  const id = tickHowl.play(`t${tickTake}`);
  tickHowl.volume(0.12, id);
}
/** Load the tick once audio is allowed, so the first second is not silent. */
export function preloadTick() {
  if (lib && !muted) tickHowl ??= new lib.Howl({ src: sources('clock-tick'), sprite: tickSprite });
}

/**
 * The contact page: what is folded, stamped and posted there, and the bells beside the door.
 * One file of recordings, each at a volume that sits with the rest of the house.
 */
export type Foley = keyof typeof letterboxSprite;
const foleyVolume: Record<Foley, number> = {
  air: 0.42, puff: 0.5, slide: 1, postmark: 0.45, clack: 0.6, knock: 0.5,
  lift: 1, set: 0.4, close: 0.6, bell1: 0.6, bell2: 0.6, bell3: 0.6, bell4: 0.55,
};
let letterbox: HowlType | null = null;
const letterboxSounds = () => (letterbox ??= new lib!.Howl({ src: sources('letterbox').map((file) => file + '?v=' + letterboxVersion), sprite: letterboxSprite as unknown as Record<string, [number, number]> }));

/** Play one, now or `after` some milliseconds; `volume` is a share of its usual one. */
export function foley(name: Foley, { after = 0, volume = 1 }: { after?: number; volume?: number } = {}) {
  if (muted) return;
  if (after) { window.setTimeout(() => foley(name, { volume }), after); return; }
  void start().then((module) => {
    if (!module || muted) return;
    const howl = letterboxSounds(), id = howl.play(name);
    howl.volume(foleyVolume[name] * volume, id);
    // Bells keep their note; everything else is a little different each time.
    if (!name.startsWith('bell')) howl.rate(0.96 + Math.random() * 0.08, id);
  });
}
/** Fetch them as soon as sound is allowed, so the first is not late. */
export function preloadLetterbox() { if (!muted) { if (lib) letterboxSounds(); else waitingForSound.add(letterboxSounds); } }

/**
 * Things, when they are touched: a card slid `out` and back `in` (the CV's answers), a book you `take`
 * off its shelf or `turn` over, a sticker you `stick` on a page, and a `wood` panel that slides out and `knock`s home.
 */
export type Thing = 'out' | 'in' | 'take' | 'turn' | 'stick' | 'wood' | 'knock';
const thingVolume: Record<Thing, number> = {
  out: 0.24, in: 0.18, take: 0.27, turn: 0.24, stick: 0.21, wood: 0.27, knock: 0.27,
};
const thingTakes: Record<Thing, string[]> = { out: [], in: [], take: [], turn: [], stick: [], wood: [], knock: [] };
for (const take of Object.keys(thingsMap.sprite)) thingTakes[take.replace(/\d+$/, '') as Thing].push(take);
const lastThing: Partial<Record<Thing, string>> = {};
let thingsHowl: HowlType | null = null;
const thingSounds = () => (thingsHowl ??= new lib!.Howl({ src: sources('things').map((file) => file + '?v=' + thingsMap.version), sprite: thingsMap.sprite as unknown as Record<string, [number, number]> }));

/** Touch a thing. Never the same take twice in a row, where there are more. */
export function touch(name: Thing) {
  if (muted) return;
  const part = easing();
  void start().then((module) => {
    if (!module || muted) return;
    const others = thingTakes[name].filter((take) => take !== lastThing[name]), from = others.length ? others : thingTakes[name];
    const take = lastThing[name] = from[Math.floor(Math.random() * from.length)];
    const howl = thingSounds(), id = howl.play(take);
    howl.volume(thingVolume[name] * part, id);
    howl.rate(0.97 + Math.random() * 0.06, id);
  });
}
/** Fetch them as soon as sound is allowed, on a page where they are about to be wanted. */
export function preloadThings() { if (!muted) { if (lib) thingSounds(); else waitingForSound.add(thingSounds); } }

/**
 * The watering can at the end of a Garden note (scripts/watering-sounds.py). The water is a rain that goes on for as long
 * as it falls, and goes from bare `earth` to `leaves` as the plant grows; the rest are small things that happen once.
 */
type Watering = Exclude<keyof typeof wateringSprite, 'earth' | 'leaves'>;
const wateringVolume: Record<Watering, number> = { lift: 0.17, last1: 0.2, last2: 0.2, down: 0.34, tick1: 0.1, tick2: 0.1, wings: 0.07 };
const RAIN = 0.17;
let canHowl: HowlType | null = null, raining: { earth: number; leaves: number } | null = null, rainWanted = false;
const canSounds = () => (canHowl ??= new lib!.Howl({ src: sources('watering'), sprite: { ...wateringSprite as unknown as Record<string, [number, number]>, earth: [...wateringSprite.earth, true] as unknown as [number, number, boolean], leaves: [...wateringSprite.leaves, true] as unknown as [number, number, boolean] } }));
export function preloadWatering() { if (!muted) { if (lib) canSounds(); else waitingForSound.add(canSounds); } }
export function wateringSound(name: Watering, share = 1) {
  if (muted) return;
  void start().then((module) => {
    if (!module || muted) return;
    const howl = canSounds(), id = howl.play(name);
    howl.volume(wateringVolume[name] * share, id);
    howl.rate(0.96 + Math.random() * 0.08, id);
  });
}
/** It begins to land, on earth (0) or on leaves (1) or on some of both; or lands on more of them now. */
export function rainOn(leaves: number) {
  if (muted) return;
  rainWanted = true;
  void start().then((module) => {
    if (!module || muted || !rainWanted) return;
    const howl = canSounds(), share = { earth: RAIN * Math.cos(leaves * Math.PI / 2), leaves: RAIN * 0.85 * Math.sin(leaves * Math.PI / 2) }, begins = !raining;
    raining ??= { earth: howl.play('earth'), leaves: howl.play('leaves') };
    for (const name of ['earth', 'leaves'] as const) {
      const id = raining[name];
      if (begins) howl.volume(0, id);
      howl.fade(howl.volume(id) as number, share[name], begins ? 170 : 400, id);
    }
  });
}
export function rainOff() {
  rainWanted = false;
  const howl = canHowl, was = raining;
  raining = null;
  if (howl && was) for (const id of [was.earth, was.leaves]) { howl.fade(howl.volume(id) as number, 0, 240, id); window.setTimeout(() => howl.stop(id), 280); }
}

/** For a sound made on the spot (the nine-key game's notes): the house's own audio engine, and the way out through its switch. */
export function withAudio(make: (ctx: AudioContext, out: AudioNode) => void) {
  if (muted) return;
  void start().then((module) => { if (module?.Howler.ctx && !muted) make(module.Howler.ctx, module.Howler.masterGain); });
}

/** How loud the key that is down is, so that its way up is as loud. */
let pressShare = 1;
/** Press or release a physical sound (a random take each time, as the library does). */
export function pressSound(name: Press, variant: 'press' | 'release' = 'press') {
  if (muted) return;
  if (variant === 'press') pressShare = easing();
  const part = pressShare;
  void start().then(() => buttonSounds()).then((module) => {
    if (muted) return;
    module[variant](name, { volume: pressVolume[name] * part, playbackRate: 0.97 + Math.random() * 0.06 });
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
  let prewarmed: HowlerModule | null = null;
  // The visitor's touches wake the audio engine (it can only start running inside a gesture), until it
  // runs: the first touch also starts everything else.
  const wake = () => {
    const ctx = (lib ?? prewarmed)?.Howler.ctx;
    if (ctx && ctx.state !== 'running' && ctx.state !== 'closed') void ctx.resume().catch(() => undefined);
  };
  const unlock = (event?: Event) => {
    if (!touched) { touched = true; firstTouch = event ?? null; listeners.forEach((listener) => listener(muted)); }
    wake();
    void start();
  };
  const gestures = ['pointerdown', 'keydown', 'touchend', 'click'] as const;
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
    // Nothing hovers over a touch screen, so there a touch gets the sounds of all the page's buttons ready.
    if (event.pointerType === 'touch') warmPress(...[...document.querySelectorAll('[data-press]')].flatMap((element) => pressable(element)?.name ?? []));
  };
  const up = () => { if (held) { pressSound(held.name, 'release'); held = null; } };
  // A control's own sound is fetched when the pointer or the keyboard reaches it, before it is pressed.
  const reach = (event: Event) => { const found = pressable(event.target); if (found) warmPress(found.name); };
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
  // Nearly every button sounds like this key: ready as soon as audio is allowed, so the first press is never late.
  const warm = () => { void start(); warmPress('hi75-soft'); };
  // Setting up the browser's audio engine can take a quarter of a second on some computers (Windows
  // especially), and doing it on the first click froze whatever that click started (a door opening, the
  // clock). So once the page is idle, Howler is fetched and the engine set up, still silent and suspended:
  // nothing is played or loaded until the visitor touches the page, as before.
  const idle = window.requestIdleCallback ?? ((callback: () => void) => window.setTimeout(callback, 3000));
  const cancelIdle = window.cancelIdleCallback ?? window.clearTimeout;
  // Not while the page is still loading (the hall is being built then): a few seconds in, when idle.
  let prewarm = 0;
  const later = window.setTimeout(() => {
    prewarm = idle(() => {
      if (muted || lib) return;
      void import('howler').then((module) => { if (!muted && !lib) { module.Howler.autoUnlock = false; module.Howler.volume(); prewarmed = module; } }).catch(() => undefined);
    }, { timeout: 8000 });
  }, 4000);
  window.addEventListener('pointerdown', unlock, { capture: true, once: true });
  window.addEventListener('keydown', unlock, { capture: true, once: true });
  // (A screen reader clicks without a pointer or a key.)
  window.addEventListener('click', unlock, { capture: true, once: true });
  // The page was already touched while its scripts were on their way.
  if (navigator.userActivation?.hasBeenActive) unlock();
  // Touch screens count only the end of a touch (or the click) as permission to start audio, so every
  // kind of gesture keeps waking it until it runs.
  gestures.forEach((type) => window.addEventListener(type, wake, { capture: true }));
  window.addEventListener('pointerdown', warm, { capture: true, once: true });
  document.addEventListener('pointerover', reach, { capture: true });
  document.addEventListener('focusin', reach, { capture: true });
  document.addEventListener('pointerdown', down, { capture: true });
  document.addEventListener('pointerup', up, { capture: true });
  document.addEventListener('pointercancel', up, { capture: true });
  document.addEventListener('keydown', keyDown, { capture: true });
  document.addEventListener('keyup', keyUp, { capture: true });
  document.addEventListener('click', click, { capture: true });
  return () => {
    window.clearTimeout(later); cancelIdle(prewarm);
    window.removeEventListener('pointerdown', unlock, { capture: true });
    window.removeEventListener('keydown', unlock, { capture: true });
    window.removeEventListener('click', unlock, { capture: true });
    gestures.forEach((type) => window.removeEventListener(type, wake, { capture: true }));
    window.removeEventListener('pointerdown', warm, { capture: true });
    document.removeEventListener('pointerover', reach, { capture: true });
    document.removeEventListener('focusin', reach, { capture: true });
    document.removeEventListener('pointerdown', down, { capture: true });
    document.removeEventListener('pointerup', up, { capture: true });
    document.removeEventListener('pointercancel', up, { capture: true });
    document.removeEventListener('keydown', keyDown, { capture: true });
    document.removeEventListener('keyup', keyUp, { capture: true });
    document.removeEventListener('click', click, { capture: true });
  };
}
