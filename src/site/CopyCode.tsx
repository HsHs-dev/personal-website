import { useEffect, useRef, useState } from 'react';
import './copy.css';

/** Takes a piece of code along. Where the browser won't copy, it chooses the code instead, so that Ctrl C does. */
export function CopyCode({ text }: { text: string }) {
  const [done, setDone] = useState<'copied' | 'chosen' | null>(null), button = useRef<HTMLButtonElement>(null), timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    let now: typeof done = 'copied';
    try { await navigator.clipboard.writeText(text); }
    catch { now = 'chosen'; getSelection()?.selectAllChildren(button.current!.parentElement!.querySelector('pre')!); }
    setDone(now);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setDone(null), 2200);
  };
  return (
    <>
      <button ref={button} type="button" className="copy-code" data-done={done ?? undefined} aria-label="Copy the code" onClick={() => void copy()}>
        <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path className="copy-sheets" d="M7 6.5V4.8A1.8 1.8 0 0 1 8.8 3h6.4A1.8 1.8 0 0 1 17 4.8v6.4a1.8 1.8 0 0 1-1.8 1.8H13.5M4.8 7h6.4A1.8 1.8 0 0 1 13 8.8v6.4A1.8 1.8 0 0 1 11.2 17H4.8A1.8 1.8 0 0 1 3 15.2V8.8A1.8 1.8 0 0 1 4.8 7Z" /><path className="copy-tick" d="m4.5 10.5 3.8 3.8 7.7-8.3" pathLength="1" /></svg>
        <span aria-hidden="true">{done === 'chosen' ? 'Now Ctrl C' : done ? 'Copied' : 'Copy'}</span>
      </button>
      <span className="visually-hidden" role="status">{done === 'chosen' ? 'The code is selected: press Ctrl C' : done ? 'Copied' : ''}</span>
    </>
  );
}
