import { useRef } from 'react';
import type { KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import { pressSound } from './sound';

/** How far (px) a chain can be drawn down, and how far before its switch clicks over. */
const REACH = 46;
const ENGAGE = 22;

/**
 * A pull chain you can take hold of. Grab it and draw it down: it follows the hand with a little
 * stretch, and part way down the switch clicks over and the light changes. Let go and it springs back
 * up (the switch's release click) and swings. Let go before the click, and nothing changes. A plain click or tap, or
 * Enter or Space, is a quick tug that switches it straight away.
 */
export function usePullChain({ onToggle, onMove, onRelease, onTug }: {
  onToggle: () => void;
  /** While held: `amount` drawn down (0 to 1), `side` drawn sideways (-1 to 1). */
  onMove: (amount: number, side: number) => void;
  /** Let go after holding it. */
  onRelease: () => void;
  /** A click or a key: one quick tug. */
  onTug: () => void;
}) {
  const grip = useRef<{ id: number; x: number; y: number; engaged: boolean; moved: boolean } | null>(null);
  const skipClick = useRef(false);

  const letGo = (toggle: boolean) => {
    const held = grip.current;
    grip.current = null;
    if (!held) return;
    skipClick.current = true;
    if (toggle && !held.moved) {
      // A tap: one quick tug, the whole click.
      pressSound('led-blacklight', 'press');
      onTug();
      onToggle();
      window.setTimeout(() => pressSound('led-blacklight', 'release'), 90);
      return;
    }
    onRelease();
    if (held.engaged) pressSound('led-blacklight', 'release');
  };

  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      grip.current = { id: event.pointerId, x: event.clientX, y: event.clientY, engaged: false, moved: false };
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const held = grip.current;
      if (!held || held.id !== event.pointerId) return;
      const dy = Math.max(0, event.clientY - held.y), dx = event.clientX - held.x;
      if (dy > 5 || Math.abs(dx) > 5) held.moved = true;
      if (!held.moved) return;
      // A little stretch: it gives easily at first and harder the further it goes.
      const down = REACH * (1 - Math.exp(-dy / REACH));
      onMove(down / REACH, Math.max(-1, Math.min(1, dx / 70)));
      // Part way down the switch clicks over and the light changes, once per pull, as on a real lamp.
      if (!held.engaged && down >= ENGAGE) { held.engaged = true; pressSound('led-blacklight', 'press'); onToggle(); }
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (grip.current?.id === event.pointerId) letGo(true);
    },
    onPointerCancel(event: PointerEvent<HTMLElement>) {
      if (grip.current?.id === event.pointerId) letGo(false);
    },
    onLostPointerCapture(event: PointerEvent<HTMLElement>) {
      if (grip.current?.id === event.pointerId) letGo(false);
    },
    onClick(event: MouseEvent<HTMLElement>) {
      // The pointer already did its work; a click here is the keyboard (or assistive technology).
      if (skipClick.current) { skipClick.current = false; event.preventDefault(); return; }
      pressSound('led-blacklight', 'press');
      onTug();
      onToggle();
      window.setTimeout(() => pressSound('led-blacklight', 'release'), 90);
    },
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      // Repeated keys are not repeated pulls.
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    },
  };
}
