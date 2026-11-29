import { useEffect, useRef } from 'react';
export function useLatch(enabled: boolean, volume: number) {
  const context = useRef<AudioContext | null>(null);
  useEffect(
    () => () => {
      void context.current?.close();
      context.current = null;
    },
    [],
  );
  return (pitch = 330) => {
    if (!enabled || !volume || document.hidden) return;
    try {
      const audio = (context.current ??= new AudioContext());
      if (audio.state === 'suspended') void audio.resume().catch(() => {});
      const tone = audio.createOscillator(),
        gain = audio.createGain(),
        now = audio.currentTime;
      tone.type = 'sine';
      tone.frequency.setValueAtTime(pitch, now);
      tone.frequency.exponentialRampToValueAtTime(pitch * 0.72, now + 0.12);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06 * volume + 0.0001, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      tone.connect(gain).connect(audio.destination);
      tone.onended = () => {
        tone.disconnect();
        gain.disconnect();
      };
      tone.start(now);
      tone.stop(now + 0.17);
    } catch {
      /* Optional feedback never blocks a door. */
    }
  };
}
