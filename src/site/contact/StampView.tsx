import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import { countries, countryName, largePicture, smallPicture, stampsOf, type StampInfo } from './stamps';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sorted = countries.map((code) => [code, countryName(code)] as const).sort((a, b) => a[1].localeCompare(b[1], 'en'));

/**
 * A stamp held up to look at, with the page out of focus behind it. It grows out of its place on the envelope
 * (`from`) and goes back there. The one being looked at is the one that will be on the envelope.
 */
export function StampView({ stamp, from, onPick, onClose }: { stamp: StampInfo; from: () => DOMRect | undefined; onPick: (stamp: StampInfo) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const held = useRef<HTMLDivElement>(null);
  const [ratio, setRatio] = useState(0);
  const [sharp, setSharp] = useState('');
  const leaving = useRef(false);

  /** Where the envelope's own stamp is, as a transform of the big one. */
  const small = () => {
    const place = from(), now = held.current?.getBoundingClientRect();
    if (!place?.width || !now?.width) return 'scale(.6)';
    const size = Math.min(place.width / now.width, place.height / now.height);
    return `translate(${place.left + place.width / 2 - now.left - now.width / 2}px, ${place.top + place.height / 2 - now.top - now.height / 2}px) scale(${size})`;
  };
  useEffect(() => { dialog.current?.showModal(); }, []);
  const arrived = useRef(false);
  useEffect(() => {
    if (!ratio || arrived.current) return;
    arrived.current = true;
    if (!calm()) held.current?.animate([{ transform: small() }, { transform: 'none' }], { duration: 460, easing: 'cubic-bezier(.2, .9, .25, 1)' });
  });

  const close = async () => {
    if (leaving.current) return;
    leaving.current = true;
    dialog.current?.setAttribute('data-leaving', '');
    if (!calm()) await held.current?.animate([{ transform: 'none' }, { transform: small() }], { duration: 240, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' }).finished.catch(() => undefined);
    dialog.current?.close();
  };
  // It tips a little towards the pointer, as something held between two fingers does.
  const tip = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || !held.current || calm()) return;
    const box = held.current.getBoundingClientRect(), x = (e.clientX - box.left) / box.width - 0.5, y = (e.clientY - box.top) / box.height - 0.5;
    const within = (n: number) => Math.max(-1, Math.min(1, n));
    held.current.style.setProperty('--tip', `rotateY(${within(x) * 13}deg) rotateX(${within(y) * -13}deg)`);
  };
  const outside = (e: MouseEvent) => { if (!(e.target as Element).closest('figcaption, button, select')) void close(); };
  const others = stampsOf(stamp.country);

  return (
    <dialog ref={dialog} className="stamp-view" aria-labelledby="stamp-name" onClick={outside} onPointerMove={tip} onClose={onClose} onCancel={(e) => { e.preventDefault(); void close(); }}>
      <button type="button" className="stamp-close" aria-label="Back to the letter" data-press="hi75-soft" onClick={() => void close()}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
      <figure>
        <div className="stamp-held" ref={held} style={{ '--ratio': ratio || 0.8 } as CSSProperties}>
          <div className="stamp-tip">
            <img key={stamp.id} src={smallPicture(stamp.id)} alt="" onLoad={(e) => setRatio(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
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
                <button key={s.id} type="button" aria-pressed={s.id === stamp.id} aria-label={`${s.name}, ${s.year}`} data-press="hi75-soft" onClick={() => onPick(s)}><img src={smallPicture(s.id)} alt="" /></button>
              ))}
            </div>
          )}
          <label className="stamp-country"><span>Stamps from</span>
            <select value={stamp.country} onChange={(e) => onPick(stampsOf(e.target.value)[0])}>{sorted.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>
          </label>
        </figcaption>
      </figure>
    </dialog>
  );
}
