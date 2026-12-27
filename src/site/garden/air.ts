/**
 * The Garden's air: mostly quiet. A warm breath of wind in the leaves that comes, goes, and nearly stops, and
 * now and then a small bird far off.
 *
 * It is made to be read in (docs/manual/05-sound.md, "Step 6"): no music and no voices, quieter than the hall,
 * and quieter again in a note. The leaves go round without a seam (scripts/garden-sounds.py). The birds sleep at night.
 */
import air from './air.json';

/** How loud each is at its loudest (1 is the file, at -26 LUFS): in the Garden, and while a note is read. Twice the number is 6 dB louder. */
const LEAVES = { garden: 0.03, note: 0.019 };
const BIRDS = { garden: 0.03, note: 0.016 };
/** Seconds between two birds. */
const APART = { garden: [18, 45], note: [45, 100] } as const;
/** Seconds: to come, to go, and to change between the Garden and a note, or day and night. A breath of wind takes BREATH to rise or fall. */
const COME = 10, GO = 1.6, TURN = 4, BREATH = 8;

export type Weather = { night: boolean; reading: boolean };
const between = (a: number, b: number) => a + Math.random() * (b - a);

export function gardenAir(ctx: AudioContext, out: AudioNode, ending: 'webm' | 'm4a', weather: Weather) {
  let now = weather, over = false, bird = 0, breath = 0, bag: number[] = [], last = -1, birds: Promise<AudioBuffer> | null = null;
  const leaving = new AbortController();
  const all = ctx.createGain();
  all.connect(out);
  const fade = (gain: AudioParam, to: number, seconds: number) => gain.setTargetAtTime(to, ctx.currentTime, seconds / 3);
  const place = () => (now.reading ? 'note' : 'garden');
  const read = (name: string) => fetch(`/audio/garden-${name}.${ending}?v=${air.v}`, { signal: leaving.signal })
    .then((answer) => { if (!answer.ok) throw new Error(answer.statusText); return answer.arrayBuffer(); })
    .then((bytes) => ctx.decodeAudioData(bytes));

  // The leaves: from anywhere in their round, for ever. The file runs past both ends of the round, so the turn is inside it.
  const leaves = ctx.createBufferSource(), wind = ctx.createGain();
  let strength = 0.6;
  const blow = (seconds: number) => fade(wind.gain, LEAVES[place()] * (now.night ? 0.7 : 1) * strength, seconds);
  wind.gain.value = 0;
  leaves.connect(wind).connect(all);
  read('leaves').then((buffer) => {
    if (over) return;
    const from = air.margin / 2;
    leaves.buffer = buffer;
    leaves.loop = true;
    leaves.loopStart = from;
    leaves.loopEnd = from + air.leaves;
    leaves.start(0, from + Math.random() * air.leaves);
    blow(COME);
    // A breath, then a lull, and never two the same.
    let rising = false;
    const next = () => { breath = window.setTimeout(() => { strength = rising ? between(0.65, 1) : between(0.12, 0.3); rising = !rising; blow(BREATH); next(); }, between(9000, 17000)); };
    next();
  }).catch(() => { /* No wind today. */ });

  /** One bird, from somewhere around you and some way off. The same one never comes back before all the others have sung. */
  function sing(buffer: AudioBuffer) {
    if (!bag.length) bag = air.birds.map((_, i) => i).filter((i) => i !== last).sort(() => Math.random() - 0.5);
    last = bag.pop()!;
    const [at, long] = air.birds[last], far = Math.random();
    const source = ctx.createBufferSource(), haze = ctx.createBiquadFilter(), side = ctx.createStereoPanner(), gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = between(0.92, 1);
    // Far off, the high notes are lost on the way.
    haze.type = 'lowpass';
    haze.frequency.value = 4800 - far * 1800;
    haze.Q.value = 0.3;
    side.pan.value = between(-0.7, 0.7);
    gain.gain.value = BIRDS[place()] * (1 - far * 0.5);
    source.connect(haze).connect(side).connect(gain).connect(all);
    source.onended = () => gain.disconnect();
    source.start(0, at, long);
  }
  function wait(first = false) {
    window.clearTimeout(bird);
    if (over || now.night) return;
    const [least, most] = first ? [9, 15] : APART[place()];
    bird = window.setTimeout(() => {
      birds ??= read('birds');
      birds.then((buffer) => { if (!over && !now.night && !document.hidden) sing(buffer); }).catch(() => { /* No birds today. */ }).finally(() => wait());
    }, between(least, most) * 1000);
  }
  wait(true);

  return {
    /** From the Garden into a note and back, or the light changing: the same air, a little nearer or further. */
    turn(next: Weather) {
      const woke = now.night && !next.night;
      now = next;
      blow(TURN);
      wait(woke);
    },
    stop() {
      over = true;
      leaving.abort();
      window.clearTimeout(bird);
      window.clearTimeout(breath);
      fade(all.gain, 0, GO);
      window.setTimeout(() => { if (leaves.buffer) leaves.stop(); all.disconnect(); }, GO * 2000);
    },
  };
}
