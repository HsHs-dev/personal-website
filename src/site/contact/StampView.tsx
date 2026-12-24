import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, MouseEvent, PointerEvent } from 'react';
import { bookOpen } from '../guestbook/pageSound';
import { foley } from '../sound';
import { StampAlbum } from './StampAlbum';
import { countryName, largePicture, smallPicture, stampsOf, type StampInfo } from './stamps';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A stamp held up to look at, with the page out of focus behind it. It grows out of its place on the envelope
 * (`from`) or in the album, and goes back to the envelope. Every stamp in the album can be looked at; one of
 * the country the letter is posted from (that of `own`, the one on the envelope) goes on it as well.
 */
export function StampView({ stamp: own, from, onPick, onClose }: { stamp: StampInfo; from: () => DOMRect | undefined; onPick: (stamp: StampInfo) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const held = useRef<HTMLDivElement>(null);
  const albumButton = useRef<HTMLButtonElement>(null);
  const [stamp, setStamp] = useState(own);
  const abroad = stamp.country !== own.country;
  const look = (next: StampInfo) => { setStamp(next); if (next.country === own.country) onPick(next); };
  const [album, setAlbum] = useState(false);
  // The picture's shape, known once it is there; until it has been given its place, nothing is shown of it.
  const [ratio, setRatio] = useState(0);
  const [arriving, setArriving] = useState(true);
  const [sharp, setSharp] = useState('');
  const origin = useRef<DOMRect | 'envelope' | null>('envelope');
  const leaving = useRef(false);

  /** A smaller place on the screen, as a transform of the big stamp. */
  const at = (place?: DOMRect) => {
    const now = held.current?.getBoundingClientRect();
    if (!place?.width || !now?.width) return 'scale(.6)';
    const size = Math.min(place.width / now.width, place.height / now.height);
    return `translate(${place.left + place.width / 2 - now.left - now.width / 2}px, ${place.top + place.height / 2 - now.top - now.height / 2}px) scale(${size})`;
  };
  // Nothing behind it scrolls while it is open (and nothing jumps when the page's scrollbar goes).
  useEffect(() => {
    dialog.current?.showModal();
    const root = document.documentElement, bar = innerWidth - root.clientWidth;
    root.style.overflow = 'hidden'; document.body.style.paddingRight = bar ? `${bar}px` : '';
    return () => { root.style.overflow = ''; document.body.style.paddingRight = ''; };
  }, []);
  useLayoutEffect(() => {
    if (arriving || !origin.current) return;
    const place = origin.current === 'envelope' ? from() : origin.current;
    origin.current = null;
    if (!calm()) held.current?.animate([{ transform: at(place) }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2, .9, .25, 1)' });
  });

  const openAlbum = () => { bookOpen(); setAlbum(true); };
  const closeAlbum = (picked?: StampInfo, place?: DOMRect) => {
    origin.current = place ?? null;
    foley(picked ? 'lift' : 'close');
    if (picked) { setArriving(true); look(picked); }
    setAlbum(false);
    requestAnimationFrame(() => albumButton.current?.focus({ preventScroll: true }));
  };
  const close = async () => {
    if (album) { closeAlbum(); return; }
    if (leaving.current) return;
    leaving.current = true;
    foley('set', { after: calm() ? 0 : 190 });
    dialog.current?.setAttribute('data-leaving', '');
    if (!calm()) await held.current?.animate([{ transform: 'none', opacity: 1 }, abroad ? { transform: 'scale(.9)', opacity: 0 } : { transform: at(from()), opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' }).finished.catch(() => undefined);
    dialog.current?.close();
  };
  // It tips a little under the pointer, as something held between two fingers does, and lies flat otherwise.
  const tip = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || !held.current || calm()) return;
    const box = held.current.getBoundingClientRect(), x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
    held.current.style.setProperty('--tip', Math.max(Math.abs(x), Math.abs(y)) > 0.5 ? 'none' : `rotateY(${x * 16}deg) rotateX(${y * -16}deg)`);
  };
  const outside = (e: MouseEvent) => { if (!(e.target as Element).closest('figcaption, button, .album')) void close(); };
  const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); void close(); } };
  const others = stampsOf(stamp.country);

  return (
    <dialog ref={dialog} className="stamp-view" aria-labelledby={album ? 'album-name' : 'stamp-name'} onClick={outside} onKeyDown={escape} onPointerMove={tip} onClose={onClose} onCancel={(e) => { e.preventDefault(); void close(); }}>
      <button type="button" className="stamp-close" aria-label={album ? 'Back to the stamp' : 'Back to the letter'} onClick={() => void close()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      {album ? <StampAlbum stamp={stamp} onPick={closeAlbum} /> : (
        <figure>
          <div className="stamp-held" ref={held} data-arriving={arriving || undefined} style={{ '--ratio': ratio || 0.8 } as CSSProperties}>
            <div className="stamp-tip">
              <img key={stamp.id} src={smallPicture(stamp.id)} alt="" onError={() => setArriving(false)} onLoad={(e) => { setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight); setArriving(false); }} />
              <img key={stamp.id + '-large'} src={largePicture(stamp.id)} alt={`${stamp.name}, a stamp of ${countryName(stamp.country)} from ${stamp.year}`} data-ready={sharp === stamp.id || undefined} onLoad={() => setSharp(stamp.id)} />
            </div>
          </div>
          <figcaption>
            <h2 id="stamp-name">{stamp.name}</h2>
            <p>{countryName(stamp.country)}, {stamp.year}</p>
            {stamp.note && <p className="stamp-note">{stamp.note}</p>}
            {others.length > 1 && (
              <div className="stamp-others">
                {others.map((s) => (
                  <button key={s.id} type="button" aria-pressed={s.id === stamp.id} aria-label={`${s.name}, ${s.year}`} onClick={() => { foley('set'); look(s); }}><img src={smallPicture(s.id)} alt="" /></button>
                ))}
              </div>
            )}
            {abroad && <p className="stamp-abroad">Just to look at. Your letter goes with a stamp from {countryName(own.country)}. <button type="button" onClick={() => { foley('set'); look(own); albumButton.current?.focus({ preventScroll: true }); }}>Back to mine</button></p>}
            <button type="button" ref={albumButton} className="album-button" onClick={openAlbum}>Open the album</button>
          </figcaption>
        </figure>
      )}
    </dialog>
  );
}
