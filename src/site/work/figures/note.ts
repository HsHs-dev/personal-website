import { isMuted } from '../../sound';

export const NOTES = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];

let audio: AudioContext | null = null;
/** The game's own sound: a tick of noise, a sine at the note, and a quieter one an octave up. */
export function playNote(index: number) {
  if (isMuted() || typeof AudioContext === 'undefined') return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended') void audio.resume();
  const ctx = audio, now = ctx.currentTime, frequency = NOTES[index];
  const ticks = Math.floor(ctx.sampleRate * 0.018);
  const buffer = ctx.createBuffer(1, ticks, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < ticks; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / ticks);
  const noise = new AudioBufferSourceNode(ctx, { buffer });
  const filter = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 3500 });
  const tick = ctx.createGain();
  tick.gain.setValueAtTime(0.12, now);
  tick.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);
  noise.connect(filter).connect(tick).connect(ctx.destination);
  noise.start(now);
  for (const [times, loud, length] of [[1, 0.3, 0.22], [2, 0.09, 0.14]] as const) {
    const wave = new OscillatorNode(ctx, { type: 'sine', frequency: frequency * times });
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(loud, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    wave.connect(gain).connect(ctx.destination);
    wave.start(now);
    wave.stop(now + length + 0.02);
  }
}
