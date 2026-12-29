import { withAudio } from '../../sound';

export const NOTES = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];

/** The game's own sound, half as loud here as in the game, so it sits with the rest of the house: a tick of noise, a sine at the note, and a quieter one an octave up. */
export const playNote = (index: number) => withAudio((ctx, out) => {
  const now = ctx.currentTime, frequency = NOTES[index];
  const ticks = Math.floor(ctx.sampleRate * 0.018);
  const buffer = ctx.createBuffer(1, ticks, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < ticks; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / ticks);
  const noise = new AudioBufferSourceNode(ctx, { buffer });
  const filter = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 3500 });
  const tick = ctx.createGain();
  tick.gain.setValueAtTime(0.05, now);
  tick.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
  noise.connect(filter).connect(tick).connect(out);
  noise.start(now);
  for (const [times, loud, length] of [[1, 0.15, 0.22], [2, 0.045, 0.14]] as const) {
    const wave = new OscillatorNode(ctx, { type: 'sine', frequency: frequency * times });
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(loud, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    wave.connect(gain).connect(out);
    wave.start(now);
    wave.stop(now + length + 0.02);
  }
});
