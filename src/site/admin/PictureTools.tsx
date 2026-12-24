import { useRef, useState } from 'react';
import type { Say } from './Admin';
import { fetchPicture, named, readPicture, type Ready } from './workPictures';

/** A picture from this computer or from a link, made ready for the page: buttons to go in a line of others. */
export function PictureTools({ slug, name, square, room = 'work', read = (blob) => readPicture(blob, square), file: fileAs = (ready, called) => named(slug, name ?? called, ready), words = 'Use a picture', link: fromWhere = 'From a link', say, take }: { slug: string; /** What its file is called; its own name if there is none. */ name?: string; /** An icon. */ square?: boolean; room?: string; /** Where not as for a project: how it is made ready, and what its files are called. */ read?: (blob: Blob) => Promise<Ready | null>; file?: (ready: Ready, called: string) => { src: string; files: Record<string, string> }; words?: string; link?: string; say: Say; take: (src: string, files: Record<string, string>) => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const bring = async (blob: Blob, called: string) => {
    const ready = await read(blob);
    if (!ready) { say('That is no picture this browser can read. Try a JPG or a PNG.'); return false; }
    if (ready.heavy) say('It moves, but is larger than 4 MB, so only its first frame is on. A shorter or smaller recording will play.');
    const { src, files } = fileAs(ready, called);
    take(src, files);
    return true;
  };
  const fromLink = async () => {
    const url = (link ?? '').trim();
    setBusy(true);
    try { if (await bring(await fetchPicture(url, room), decodeURIComponent(url.split(/[?#]/)[0].split('/').pop() ?? ''))) setLink(null); } catch (e) { say((e as Error).message); } finally { setBusy(false); }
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
