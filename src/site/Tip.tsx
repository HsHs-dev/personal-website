import { useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import './tip.css';

const GAP = 12;

/**
 * Words with a small card behind them (`[words]{what it says}` in a note), after Maggie Appleton's; or a star with an
 * aside behind it (`[*]{…}`), after Josh W. Comeau's. A mouse only has to come near. A tap, Enter or Space opens and
 * closes it, Escape and a click elsewhere close it (the browser does those two: it is a popover). The mouse can go on
 * to the card, because there may be a link on it.
 */
export function Tip({ words, children }: { words: string; children: ReactNode }) {
  const id = useId(), word = useRef<HTMLSpanElement>(null), card = useRef<HTMLSpanElement>(null);
  const timer = useRef(0), wasOpen = useRef(false);
  const [open, setOpen] = useState(false);

  const show = (x?: number) => {
    clearTimeout(timer.current);
    const at = word.current!, it = card.current!;
    if (!it.showPopover || it.matches(':popover-open')) return;
    it.showPopover();
    // Words that go on over the end of a line are two boxes: the card stands at the one that was touched.
    const boxes = [...at.getClientRects()], box = boxes.find((one) => x !== undefined && x >= one.left && x <= one.right) ?? boxes[0];
    const page = document.documentElement.clientWidth, wide = it.offsetWidth, tall = it.offsetHeight, middle = box.left + box.width / 2;
    const left = Math.min(Math.max(GAP, middle - wide / 2), page - wide - GAP), below = box.top < tall + GAP * 2;
    it.toggleAttribute('data-below', below);
    it.style.left = left + scrollX + 'px';
    it.style.top = (below ? box.bottom + GAP : box.top - tall - GAP) + scrollY + 'px';
    it.style.setProperty('--at', Math.min(Math.max(16, middle - left), wide - 16) + 'px');
  };
  const hide = () => { clearTimeout(timer.current); if (card.current?.matches(':popover-open')) card.current.hidePopover(); };
  const later = (does: () => void, wait: number) => { clearTimeout(timer.current); timer.current = window.setTimeout(does, wait); };
  const near = (event: PointerEvent) => { const { clientX } = event; if (event.pointerType === 'mouse') later(() => show(clientX), 90); };
  const away = (event: PointerEvent) => { if (event.pointerType === 'mouse') later(hide, 220); };
  const stay = () => clearTimeout(timer.current);

  return (
    <>
      <span
        ref={word} className={words ? 'tip-words' : 'tip-star'} role="button" tabIndex={0} aria-expanded={open} aria-controls={id} aria-label={words ? undefined : 'A side note'}
        onPointerEnter={near} onPointerLeave={away}
        onPointerDown={() => { wasOpen.current = card.current!.matches(':popover-open'); }}
        onClick={(event) => { if (wasOpen.current && (event.nativeEvent as globalThis.PointerEvent).pointerType !== 'mouse') hide(); else show(event.clientX); }}
        onKeyDown={(event: KeyboardEvent) => { if (event.key !== 'Enter' && event.key !== ' ') return; event.preventDefault(); if (open) hide(); else show(); }}
      >
        {words || <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 1.2v9.6M1.85 3.6l8.3 4.8M10.15 3.6l-8.3 4.8" /></svg>}
      </span>
      <span ref={card} id={id} className="tip" popover="auto" dir="auto" onToggle={(event) => setOpen(event.newState === 'open')} onPointerEnter={stay} onPointerLeave={away}>{children}</span>
    </>
  );
}
