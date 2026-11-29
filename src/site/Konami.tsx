import { useEffect, useRef } from 'react';
const keys = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
];
export function Konami() {
  const card = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const buffer: string[] = [];
    function listen(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        document.querySelector('dialog[open]') ||
        (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable]'))
      )
        return;
      buffer.push(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      if (buffer.length > keys.length) buffer.shift();
      if (keys.every((key, i) => buffer[i] === key)) {
        buffer.length = 0;
        card.current?.showModal();
      }
    }
    window.addEventListener('keydown', listen);
    return () => window.removeEventListener('keydown', listen);
  }, []);
  return (
    <div className="cartridge">
      <details>
        <summary>↑ ↑</summary>
        <p>↑ ↑ ↓ ↓ ← → ← → B A</p>
        <button className="house-button" onClick={() => card.current?.showModal()}>
          Open cartridge
        </button>
      </details>
      <dialog className="dp-dialog bonus" ref={card} aria-label="Bonus cartridge">
        <img
          src="/brand/pixel-portrait.svg"
          width="100"
          height="100"
          alt="Hassan’s pixel portrait"
        />
        <h2>Player two joined.</h2>
        <a href="https://github.com/HsHs-dev/dvd-bouncing-logo">Play with the DVD logo ↗</a>
        <form method="dialog">
          <button className="house-button">Close</button>
        </form>
      </dialog>
    </div>
  );
}
