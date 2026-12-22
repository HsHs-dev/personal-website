import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { countries, countryName, smallPicture, stampsOf, type StampInfo } from './stamps';

/** What people call a country besides the name written in the album. */
const alsoCalled: Record<string, string> = { GB: 'uk united kingdom england britain scotland wales', US: 'usa america', AE: 'uae emirates', CZ: 'czech republic czechoslovakia', KR: 'south korea', NL: 'holland', TR: 'turkey ottoman', SA: 'ksa', IR: 'persia', LK: 'ceylon', TH: 'siam', TZ: 'zanzibar', ZA: 'cape' };
const plain = (text: string) => text.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
const pages = countries.map((code) => ({ code, name: countryName(code), find: plain(`${countryName(code)} ${alsoCalled[code] ?? ''}`), stamps: stampsOf(code) })).sort((a, b) => a.name.localeCompare(b.name, 'en'));
const total = pages.reduce((n, { stamps }) => n + stamps.length, 0);

/** The whole collection: black leaves in a cloth binding, the countries written on them in white ink. */
export function StampAlbum({ stamp, onPick }: { stamp: StampInfo; onPick: (stamp: StampInfo, place?: DOMRect) => void }) {
  const [wanted, setWanted] = useState('');
  const search = useRef<HTMLInputElement>(null);
  const leaf = useRef<HTMLDivElement>(null);
  const words = plain(wanted).trim();
  // A country's name brings all of its stamps; anything else, only the stamps that show it ("camel", "queen").
  const found = !words ? pages : pages.flatMap((page) => {
    if (page.find.split(' ').some((w) => w.startsWith(words)) || page.find.startsWith(words)) return [page];
    const stamps = page.stamps.filter((s) => plain(`${s.name} ${s.note ?? ''}`).split(/[^\p{L}\p{N}]+/u).some((w) => w.startsWith(words)) || plain(s.name).includes(words) || String(s.year) === words);
    return stamps.length ? [{ ...page, stamps }] : [];
  });

  // It falls open at the stamp that was being looked at.
  useEffect(() => {
    const here = leaf.current?.querySelector<HTMLElement>('[aria-current]');
    here?.scrollIntoView({ block: 'center' });
    here?.focus({ preventScroll: true });
  }, []);
  // Typing anywhere in the album is looking for something.
  const type = (e: KeyboardEvent) => { if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) search.current?.focus(); };
  const place = (id: string) => leaf.current?.querySelector(`[data-stamp="${id}"] img`)?.getBoundingClientRect();

  return (
    <div className="album" onKeyDown={type}>
      <div className="album-leaf">
        <form className="album-head" role="search" onSubmit={(e) => { e.preventDefault(); const first = found[0]?.stamps[0]; if (words && first) onPick(first, place(first.id)); }}>
          <h2 id="album-name">The stamp album</h2>
          <label><span className="visually-hidden">Find a country or a stamp</span>
            <input ref={search} type="search" placeholder="Find a country, a camel…" autoComplete="off" spellCheck={false} enterKeyHint="search" value={wanted} onChange={(e) => { setWanted(e.target.value); leaf.current?.scrollTo(0, 0); }} />
          </label>
        </form>
        <div className="album-stamps" ref={leaf}>
          {found.map(({ code, name, stamps }) => (
            <section key={code} aria-label={name}>
              <h3>{name}</h3>
              <div>
                {stamps.map((s) => (
                  <button key={s.id} type="button" data-stamp={s.id} data-press="hi75-soft" aria-label={`${s.name}, ${s.year}`} aria-current={(s.id === stamp.id && code === stamp.country) || undefined} onClick={(e) => onPick(s, e.currentTarget.querySelector('img')?.getBoundingClientRect())}>
                    <img src={smallPicture(s.id)} alt="" loading="lazy" decoding="async" />
                  </button>
                ))}
              </div>
            </section>
          ))}
          {!found.length && <p className="album-none">Nothing like that in the album yet.</p>}
        </div>
        <p className="visually-hidden" role="status">{words ? `${found.reduce((n, p) => n + p.stamps.length, 0)} stamps found` : ''}</p>
        <p className="album-foot">{total} stamps from {pages.length} countries</p>
      </div>
      <div className="album-cover" aria-hidden="true"><span>Stamps</span></div>
    </div>
  );
}
