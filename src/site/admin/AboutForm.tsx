import { useRef, useState } from 'react';
import { LONGEST_LABEL, readOutline, shapeAt, SHAPES, type Fault, type KeepsakeDraft, type StopDraft } from '../../content/aboutModel';
import { books, garden } from '../../content/house';
import { KEEPSAKES } from '../../content/ink';
import { shapeStrokes } from '../about/ink';
import type { Say } from './Admin';
import { artOf, nameOf, spoken, tinyPicture } from './drawings';
import { DrawingPad } from './DrawingPad';
import { DrawingPicker } from './DrawingPicker';
import { key, type FormDraft, type FormStop, type Kept } from './formDraft';

const nameOfStop = ({ year, place }: StopDraft) => [year, place].filter(Boolean).join(' ') || 'A new stop';

/** The About room as a form: its greeting, its stops with their keepsakes and stories, and where the path goes on. */
export function AboutForm({ draft, change, faults, pictures, addPicture, open, setOpen, say }: {
  draft: FormDraft; change: (next: FormDraft) => void; faults: Fault[];
  /** Pictures that are not online yet, by name. */
  pictures: Record<string, string>; addPicture: (name: string, data: string) => void;
  open: string | null; setOpen: (key: string | null) => void; say: Say;
}) {
  const { stops } = draft, last = stops.length - 1;
  const setStop = (i: number, next: Partial<FormStop>) => change({ ...draft, stops: stops.map((stop, at) => (at === i ? { ...stop, ...next } : stop)) });
  const add = (at: number) => {
    const stop: FormStop = { key: key(), year: stops[at - 1]?.year || String(new Date().getFullYear()), place: '', keepsakes: [], story: '' };
    change({ ...draft, stops: stops.toSpliced(at, 0, stop) });
    setOpen(stop.key);
  };
  const remove = (i: number) => {
    change({ ...draft, stops: stops.toSpliced(i, 1) });
    if (open === stops[i].key) setOpen(null);
    say(`${nameOfStop(stops[i])} is taken out`, () => change(draft));
  };
  const move = (i: number, by: number) => change({ ...draft, stops: stops.toSpliced(i, 1).toSpliced(i + by, 0, stops[i]) });
  return (
    <div className="room-form">
      <section className="room-card">
        <label>Greeting<input value={draft.greeting} dir="auto" maxLength={60} onChange={(event) => change({ ...draft, greeting: event.target.value })} /></label>
        <label>Under it<input value={draft.intro} dir="auto" maxLength={160} onChange={(event) => change({ ...draft, intro: event.target.value })} /></label>
      </section>
      <ol className="room-stops">
        {stops.map((stop, i) => {
          const wrong = faults.filter((fault) => fault.stop === i), isOpen = open === stop.key;
          return (
            <li key={stop.key} className="room-card" data-open={isOpen || undefined}>
              <h2>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : stop.key)}>
                  <span dir="auto">{stop.year && <b>{stop.year}</b>} {stop.place || (i === last ? 'Where the path goes on' : 'A new stop')}</span>
                  {!isOpen && <span className="room-peek" aria-hidden="true">{stop.keepsakes.slice(0, 5).map((keepsake) => <Drawing key={keepsake.key} keepsake={keepsake} pictures={pictures} small />)}</span>}
                </button>
              </h2>
              {!isOpen && wrong.length > 0 && <p className="room-wrong">{wrong[0].words}</p>}
              {isOpen && (
                <div className="room-in">
                  <div className="room-line">
                    {i !== last && <label className="room-year">Year<input value={stop.year} inputMode="numeric" maxLength={4} onChange={(event) => setStop(i, { year: event.target.value.replace(/\D/g, '') })} /></label>}
                    <label>{i === last ? 'The last words on the path' : 'What it is called'}<input value={stop.place} dir="auto" maxLength={60} autoFocus={!stop.place} onChange={(event) => setStop(i, { place: event.target.value })} /></label>
                  </div>
                  <Outline chosen={stop.shape} itself={shapeAt(i, stops.length)} change={(shape) => setStop(i, { shape })} />
                  <Keepsakes stop={stop} pictures={pictures} addPicture={addPicture} change={(keepsakes) => setStop(i, { keepsakes })} say={say} />
                  <Story value={stop.story} change={(story) => setStop(i, { story })} />
                  {wrong.length > 0 && <ul className="room-wrong">{wrong.map(({ words }) => <li key={words}>{words}</li>)}</ul>}
                  {i !== last && (
                    <footer>
                      <button type="button" className="desk-plain" disabled={i === 0} onClick={() => move(i, -1)}>Move up</button>
                      <button type="button" className="desk-plain" disabled={i === last - 1} onClick={() => move(i, 1)}>Move down</button>
                      <button type="button" className="desk-plain" onClick={() => add(i + 1)}>Add a stop after it</button>
                      <button type="button" className="desk-plain is-danger" onClick={() => remove(i)}>Take it out</button>
                    </footer>
                  )}
                </div>
              )}
              {i === last - 1 && !isOpen && <button type="button" className="desk-plain room-add" onClick={() => add(last)}>Add a stop</button>}
            </li>
          );
        })}
      </ol>
      {last < 1 && <button type="button" className="desk-plain" onClick={() => add(Math.max(0, last))}>Add a stop</button>}
    </div>
  );
}

/** The outline of a stop on the path: the one that follows from its place, or any other. */
function Outline({ chosen, itself, change }: { chosen?: string; itself: string; change: (shape?: string) => void }) {
  const [drawing, setDrawing] = useState(false);
  const drawn = chosen ? readOutline(chosen) : undefined, mine = typeof drawn === 'object' ? drawn : undefined;
  const picture = (outline: Parameters<typeof shapeStrokes>[0]) => <svg viewBox={outline === 'flag' ? '-46 -54 92 74' : '-40 -38 80 64'} aria-hidden="true">{shapeStrokes(outline, { x: 0, y: 0 }, 2).map((d) => <path key={d} d={d} />)}</svg>;
  return (
    <fieldset className="room-kept">
      <legend>Its shape on the path</legend>
      <div className="room-shapes">
        {SHAPES.map((shape) => (
          <button key={shape} type="button" aria-pressed={(chosen || itself) === shape} aria-label={shape === 'x' ? 'An X' : spoken(shape)} title={shape === 'x' ? 'An X' : spoken(shape)} onClick={() => change(shape === itself ? undefined : shape)}>{picture(shape)}</button>
        ))}
        {mine && <button type="button" aria-pressed="true" aria-label="The one I drew" title="The one I drew" onClick={() => setDrawing(true)}>{picture(mine)}</button>}
        <button type="button" className="desk-plain" onClick={() => setDrawing(true)}>{mine ? 'Draw it again' : 'Draw one'}</button>
      </div>
      {drawing && <DrawingPad onOutline={change} onClose={() => setDrawing(false)} />}
    </fieldset>
  );
}

function Drawing({ keepsake, pictures, small = false }: { keepsake: KeepsakeDraft; pictures: Record<string, string>; small?: boolean }) {
  const { kind, what } = keepsake;
  if (kind === 'note' || kind === 'crossed') return small ? null : <span className="room-note" data-crossed={kind === 'crossed' || undefined} aria-hidden="true">{what || '…'}</span>;
  const name = nameOf(keepsake), src = kind === 'file' ? pictures[what] ?? KEEPSAKES + what : name ? artOf(name) : undefined;
  return src ? <img src={src} alt="" /> : <span className="room-blank" aria-hidden="true">{kind === 'emoji' ? what : ''}</span>;
}

function Keepsakes({ stop, pictures, addPicture, change, say }: { stop: FormStop; pictures: Record<string, string>; addPicture: (name: string, data: string) => void; change: (keepsakes: Kept[]) => void; say: Say }) {
  /** What is being chosen: a new keepsake, or another drawing or picture for one that is there. */
  const [choosing, setChoosing] = useState<{ instead?: string } | null>(null);
  const instead = useRef<string | undefined>(undefined);
  const [drawing, setDrawing] = useState<{ instead?: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const { keepsakes } = stop;
  /** (Another drawing is another thing: the old words don't fit it.) */
  const put = (keepsake: Omit<KeepsakeDraft, 'label'>, over?: string) => change(over ? keepsakes.map((old) => (old.key === over ? { ...keepsake, label: '', key: over } : old)) : [...keepsakes, { ...keepsake, label: '', key: key() }]);
  const set = (i: number, next: Partial<KeepsakeDraft>) => change(keepsakes.map((keepsake, at) => (at === i ? { ...keepsake, ...next } : keepsake)));
  const upload = async (picked: File) => {
    const data = await tinyPicture(picked);
    if (!data) return say('That picture can’t be read. Try a JPG or a PNG.');
    const name = (picked.name.replace(/\.[^.]*$/, '').normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'picture') + '-' + key().slice(0, 4) + (data.startsWith('data:image/webp') ? '.webp' : '.png');
    addPicture(name, data);
    put({ kind: 'file', what: name }, instead.current);
  };
  const keepDrawing = (data: string) => {
    const name = 'drawn-' + key() + (data.startsWith('data:image/webp') ? '.webp' : '.png');
    addPicture(name, data);
    put({ kind: 'file', what: name }, drawing?.instead);
  };
  return (
    <fieldset className="room-kept">
      <legend>Keepsakes</legend>
      {keepsakes.length > 0 && (
        <ul>
          {keepsakes.map((keepsake, i) => {
            const { kind, what, label } = keepsake, note = kind === 'note' || kind === 'crossed', name = nameOf(keepsake), called = note ? 'the note' : label || (name ? spoken(name) : 'the picture');
            return (
              <li key={keepsake.key}>
                {note ? <span className="room-art"><Drawing keepsake={keepsake} pictures={pictures} /></span>
                  : <button type="button" className="room-art" aria-label={`Change ${called}`} title="Choose another" onClick={() => { if (kind === 'file' && what.startsWith('drawn-')) setDrawing({ instead: keepsake.key }); else if (kind === 'file') { instead.current = keepsake.key; file.current?.click(); } else setChoosing({ instead: keepsake.key }); }}><Drawing keepsake={keepsake} pictures={pictures} /></button>}
                {note
                  ? <input value={what} dir="auto" maxLength={40} aria-label="The words on the note" placeholder="A few words" autoFocus={!what} onChange={(event) => set(i, { what: event.target.value.replace(/["“”~]/g, '') })} />
                  : <input value={label} dir="auto" maxLength={LONGEST_LABEL} aria-label={`What ${called} is, for those who cannot see it`} placeholder={name ? spoken(name) : 'What it shows, in a few words'} onChange={(event) => set(i, { label: event.target.value })} />}
                {note && <label className="room-tick"><input type="checkbox" checked={kind === 'crossed'} onChange={(event) => set(i, { kind: event.target.checked ? 'crossed' : 'note' })} />Crossed out</label>}
                {i > 0 && <button type="button" className="room-off" aria-label={`Move ${called} up`} title="Move up" onClick={() => change(keepsakes.toSpliced(i, 1).toSpliced(i - 1, 0, keepsake))}>↑</button>}
                <button type="button" className="room-off" aria-label={`Take ${called} away`} onClick={() => change(keepsakes.toSpliced(i, 1))}>×</button>
              </li>
            );
          })}
        </ul>
      )}
      <div className="room-line">
        <button type="button" className="desk-plain" onClick={() => setChoosing({})}>Add a drawing</button>
        <button type="button" className="desk-plain" onClick={() => setDrawing({})}>Draw one</button>
        <button type="button" className="desk-plain" onClick={() => { instead.current = undefined; file.current?.click(); }}>Add a picture</button>
        <button type="button" className="desk-plain" onClick={() => put({ kind: 'note', what: '' })}>Add a note</button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(event) => { const picked = event.target.files?.[0]; event.target.value = ''; if (picked) void upload(picked); }} />
      </div>
      {drawing && <DrawingPad onPicture={keepDrawing} onClose={() => setDrawing(null)} />}
      {choosing && <DrawingPicker onPick={(keepsake) => put(keepsake, choosing.instead)} onClose={() => setChoosing(null)} />}
    </fieldset>
  );
}

/** The story, with buttons for what would otherwise have to be remembered. */
function Story({ value, change }: { value: string; change: (story: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  /** Puts marks around the chosen words (or around some to write over), and keeps them chosen. */
  const around = (before: string, after: string, words: string) => {
    const at = box.current!, { selectionStart: from, selectionEnd: to } = at, chosen = value.slice(from, to).trim() || words;
    change(value.slice(0, from) + before + chosen + after + value.slice(to));
    requestAnimationFrame(() => { at.focus(); at.setSelectionRange(from + before.length, from + before.length + chosen.length); });
  };
  const [linking, setLinking] = useState<string | null>(null);
  const link = () => {
    const url = (linking ?? '').trim();
    if (/^https?:\/\/[^\s()\\]+$/.test(url)) { around('[', `](${url})`, 'these words'); setLinking(null); }
  };
  return (
    <div className="room-story">
      <label htmlFor="room-story">Story</label>
      <div className="room-line" role="group" aria-label="For the words you select">
        <button type="button" className="desk-plain" onClick={() => around('**', '**', 'bold words')}><b>Bold</b></button>
        <button type="button" className="desk-plain" aria-expanded={linking !== null} onClick={() => setLinking(linking === null ? 'https://' : null)}>Link</button>
        <select className="desk-plain" aria-label="Link to a note or a book" value="" onChange={(event) => { if (event.target.value) around('[[', ']]', event.target.value); }}>
          <option value="">Note or book…</option>
          <optgroup label="Garden">{garden.notes.map(({ slug, title }) => <option key={slug} value={title}>{title}</option>)}</optgroup>
          <optgroup label="Library">{books.map(({ slug, title }) => <option key={slug} value={title}>{title}</option>)}</optgroup>
        </select>
      </div>
      {linking !== null && (
        <div className="room-line">
          <input value={linking} type="url" dir="ltr" aria-label="Where the link goes" autoFocus onChange={(event) => setLinking(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); link(); } if (event.key === 'Escape') setLinking(null); }} />
          <button type="button" className="desk-plain" onClick={link}>Put it in</button>
        </div>
      )}
      <textarea ref={box} id="room-story" dir="auto" rows={Math.min(14, Math.max(5, Math.ceil(value.length / 60) + 1))} value={value} onChange={(event) => change(event.target.value)} placeholder="What happened. An empty line starts a new paragraph." />
    </div>
  );
}
