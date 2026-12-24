import { useRef, useState } from 'react';
import type { Say } from './Admin';
import { fetchPicture, named, readPicture } from './workPictures';

/** A picture from this computer or from a link, made ready for the page: buttons to go in a line of others. */
export function PictureTools({ slug, name, square, words = 'Use a picture', link: fromWhere = 'From a link', say, take }: { slug: string; /** What its file is called; its own name if there is none. */ name?: string; /** An icon. */ square?: boolean; words?: string; link?: string; say: Say; take: (src: string, files: Record<string, string>) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bring = async (blob: Blob, called: string) => {
    const ready = await readPicture(blob, square);
    if (!ready) { say('That is no picture this browser can read. Try a JPG or a PNG.'); return false; }
    if (ready.heavy) say('It moves, but is larger than 4 MB, so only its first frame is on. A shorter or smaller recording will play.');
    const { src, files } = named(slug, name ?? called, ready);
    take(src, files);
    return true;
  };
  const fromLink = async () => {
    const url = (link ?? '').trim();
    setBusy(true);
    try { if (await bring(await fetchPicture(url), decodeURIComponent(url.split(/[?#]/)[0].split('/').pop() ?? ''))) setLink(null); } catch (e) { say((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <>
      <button type="button" className="desk-plain" onClick={() => file.current?.click()}>{words}</button>
      <button type="button" className="desk-plain" aria-expanded={link !== null} onClick={() => setLink(link === null ? 'https://' : null)}>{fromWhere}</button>
      <input ref={file} type="file" accept="image/*" hidden onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void bring(picked, picked.name); }} />
      {link !== null && (
        <span className="room-line picture-link">
          <input value={link} type="url" dir="ltr" aria-label="The picture’s address" autoFocus onChange={(event) => setLink(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); void fromLink(); } if (event.key === 'Escape') setLink(null); }} />
          <button type="button" className="desk-plain" disabled={busy} onClick={() => void fromLink()}>{busy ? 'Fetching…' : 'Use it'}</button>
        </span>
      )}
    </>
  );
}
