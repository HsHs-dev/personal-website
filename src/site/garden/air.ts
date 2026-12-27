/**
 * The Garden's air: a stream some way off, leaves in a light wind, and now and then a small bird.
 *
 * It is made to be read in, after what has been measured (docs/manual/05-sound.md, "Step 6"): no music and no
 * voices, which cost a reader most; water, which people find the most pleasant; hardly any change in loudness;
 * and quieter in a note than in the Garden itself. The two beds go round at lengths that never meet (41.3 and
 * 52.7 seconds), each closed on itself by scripts/garden-sounds.py, so no loop is heard. The birds sleep at night.
 */
import air from './air.json';

/** How loud each is (1 is the file, at -26 LUFS): in the Garden, and while a note is read. */
const STREAM = { garden: 0.095, note: 0.075 };
const LEAVES = { garden: 0.1, note: 0.07 };
const BIRDS = { garden: 0.055, note: 0.032 };
/** Seconds between two birds. */
const APART = { garden: [14, 34], note: [35, 80] } as const;
/** Seconds: to come, to go, and to change between the Garden and a note, or day and night. */
const COME = 6, GO = 1.6, TURN = 4;

export type Weather = { night: boolean; reading: boolean };
const between = (a: number, b: number) => a + Math.random() * (b - a);

export function gardenAir(ctx: AudioContext, out: AudioNode, ending: 'webm' | 'm4a', weather: Weather) {
  let now = weather, over = false, bird = 0, gust = 0, bag: number[] = [], last = -1, birds: Promise<AudioBuffer> | null = null;
  const leaving = new AbortController();
  const running: AudioBufferSourceNode[] = [];
  const all = ctx.createGain();
  all.connect(out);
  const fade = (gain: AudioParam, to: number, seconds: number) => gain.setTargetAtTime(to, ctx.currentTime, seconds / 3);
  const place = () => (now.reading ? 'note' : 'garden');
  const read = (name: string) => fetch(`/audio/garden-${name}.${ending}?v=${air.v}`, { signal: leaving.signal })
    .then((answer) => { if (!answer.ok) throw new Error(answer.statusText); return answer.arrayBuffer(); })
    .then((bytes) => ctx.decodeAudioData(bytes));

  /** A bed: from anywhere in its round, for ever. The file runs past both ends of the round, so the turn is inside it. */
  function bed(name: 'stream' | 'leaves', loud: () => number) {
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(all);
    const ready = read(name).then((buffer) => {
      if (over) return;
      const source = ctx.createBufferSource(), from = air.margin / 2;
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = from;
      source.loopEnd = from + air[name];
      source.connect(gain);
      source.start(0, from + Math.random() * air[name]);
      running.push(source);
      fade(gain.gain, loud(), COME);
    });
    return { ready, turn: (seconds: number) => fade(gain.gain, loud(), seconds) };
  }
  // The leaves come and go a little, over ten or twenty seconds; the water never does.
  let wind = 0.85;
  const stream = bed('stream', () => STREAM[place()] * (now.night ? 0.8 : 1));
  const leaves = bed('leaves', () => LEAVES[place()] * (now.night ? 0.7 : 1) * wind);
  const blow = () => { gust = window.setTimeout(() => { wind = between(0.65, 1.1); leaves.turn(9); blow(); }, between(9000, 20000)); };
  blow();

  /** One bird, from somewhere around you and some way off. The same one never comes back before all the others have sung. */
  function sing(buffer: AudioBuffer) {
    if (!bag.length) bag = air.birds.map((_, i) => i).filter((i) => i !== last).sort(() => Math.random() - 0.5);
    last = bag.pop()!;
    const [at, long] = air.birds[last], far = Math.random();
    const source = ctx.createBufferSource(), haze = ctx.createBiquadFilter(), side = ctx.createStereoPanner(), gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = between(0.94, 1.02);
    // Far off, the high notes are lost on the way.
    haze.type = 'lowpass';
    haze.frequency.value = 6500 - far * 3000;
    haze.Q.value = 0.3;
    side.pan.value = between(-0.8, 0.8);
    gain.gain.value = BIRDS[place()] * (1 - far * 0.5);
    source.connect(haze).connect(side).connect(gain).connect(all);
    source.onended = () => gain.disconnect();
    source.start(0, at, long);
  }
  function wait(first = false) {
    window.clearTimeout(bird);
    if (over || now.night) return;
    const [least, most] = first ? [7, 12] : APART[place()];
    bird = window.setTimeout(() => {
      birds ??= read('birds');
      birds.then((buffer) => { if (!over && !now.night && !document.hidden) sing(buffer); }).catch(() => { /* No birds today. */ }).finally(() => wait());
    }, between(least, most) * 1000);
  }
  // A bed that does not arrive is simply not heard.
  stream.ready.catch(() => undefined);
  leaves.ready.catch(() => undefined);
  wait(true);

  return {
    /** From the Garden into a note and back, or the light changing: the same air, a little nearer or further. */
    turn(next: Weather) {
      const woke = now.night && !next.night;
      now = next;
      stream.turn(TURN);
      leaves.turn(TURN);
      wait(woke);
    },
    stop() {
      over = true;
      leaving.abort();
      window.clearTimeout(bird);
      window.clearTimeout(gust);
      fade(all.gain, 0, GO);
      window.setTimeout(() => { running.forEach((source) => source.stop()); all.disconnect(); }, GO * 2000);
    },
  };
}
