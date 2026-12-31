import { useState } from 'react';
import { PAPERS, topicSlug, type GardenNote, type GardenRoom, type NoteDraft } from '../../content/gardenModel';
import { Plant, Pressed } from '../garden/Plants';
import type { Say } from './Admin';
import { DrawingPad } from './DrawingPad';
import { grown, today } from './noteFiles';
import { PictureTools } from './PictureTools';
import { IconChoice } from './PaintingPicker';
import { Words } from './Words';
import { filed, newMark, plainName, readPicture, readPreview, type Ready } from './workPictures';

const PAPER_NAMES = { plain: 'Plain', ruled: 'Ruled', squared: 'Squared', dotted: 'Dotted' };
/** A note as a form: its phase, its words, and everything around them. */
export function NoteForm({ note, draft, was, room, notes, wrong, say, change, rename, onNamed, addTopic, addPictures, pictureAt, onPage, held, hold, online, onOlder, onStamps, onPhases, remove }: {
  /** As the page has it. */ note: GardenNote; /** As it is written. */ draft: NoteDraft; /** As it is online, if it is. */ was?: NoteDraft; room: GardenRoom; /** Those that it can link to. */ notes: { slug: string; title: string }[]; wrong: string[]; say: Say;
  change: (next: Partial<NoteDraft>) => void; rename: (slug: string) => void; /** Its title is written: a note that began without one gets its address from it. */ onNamed: () => void; addTopic: (name: string) => void; addPictures: (files: Record<string, string>) => void; pictureAt: (address: string) => string; onPage: () => void;
  held: boolean; hold: (on: boolean) => void; online: boolean; onOlder?: () => void; onStamps: () => void; onPhases: () => void; remove: () => void;
}) {
  const { slug } = note, stage = draft.stage || room.stages[0].id, kind = draft.kind || note.kind.id, chosen = new Set(draft.topics.map(topicSlug));
  const [drawing, setDrawing] = useState<{ size: [number, number]; title: string; hint: string; take: (src: string) => void; path: string } | null>(null);
  const [topic, setTopic] = useState('');
  const [address, setAddress] = useState(slug), [cameAt, setCameAt] = useState(slug);
  if (cameAt !== slug) { setCameAt(slug); setAddress(slug); }
  const [grew, setGrew] = useState('');
  // (The words are kept as they are typed; the file ends with one line's end.)
  const [words, setWords] = useState(draft.body);
  const [came, setCame] = useState(draft.body);
  if (came !== draft.body) { setCame(draft.body); if (draft.body.trim() !== words.trim()) setWords(draft.body); }
  const keep = (path: string, ready: Ready) => { const { src, files } = filed('/garden/', path, ready); addPictures(files); return src; };
  const inside = (called: string) => `images/${slug}/${plainName(called)}-${newMark()}`;
  const pasted = async (file: File) => { const ready = await readPicture(file); if (!ready) { say('That is no picture this browser can read. Try a JPG or a PNG.'); return null; } return keep(inside(file.name), ready); };
  const draw = (path: string, size: [number, number], title: string, take: (src: string) => void) => setDrawing({ path, size, title, take, hint: '' });
  const step = (i: number, next: Partial<NoteDraft['grew'][number]>) => change({ grew: draft.grew.map((one, at) => (at === i ? { ...one, ...next } : one)) });
  const setTopics = (id: string, name: string) => change({ topics: chosen.has(id) ? draft.topics.filter((one) => topicSlug(one) !== id) : [...draft.topics, topicSlug(name) === id ? name : id] });
  const rewritten = !!was && was.body.trim() !== draft.body.trim() && note.tended !== today();
  return (
    <div className="room-in">
      <fieldset className="room-kept">
        <legend>Its phase now</legend>
        <div className="room-line note-phases">
          {room.stages.map((one) => <button key={one.id} type="button" className="desk-plain" aria-pressed={stage === one.id} onClick={() => { if (stage !== one.id) change(grown(draft, one.id, was, room)); }}><Plant stage={one} size={18} />{one.name}</button>)}
          <button type="button" className="desk-link" onClick={onPhases}>Change the phases</button>
        </div>
      </fieldset>
      <div className="room-form" onFocus={onPage}>
        <label className="room-label">Title<textarea rows={1} value={draft.title} dir="auto" autoFocus={!draft.title} onChange={(event) => change({ title: event.target.value.replace(/\n/g, ' ') })} onBlur={() => { if (!online) onNamed(); }} /></label>
        <IconChoice label="The icon at its title" icon={draft.icon || undefined} change={(icon) => change({ icon: icon ?? '' })} />
        {wrong.length > 0 && <ul className="room-wrong">{wrong.map((one) => <li key={one}>{one[0].toUpperCase() + one.slice(1)}</li>)}</ul>}
        <Words
          page rich label="The note" hint="Start anywhere. An empty line starts a new paragraph. Paste a picture, or drop one in." value={words} notes={notes} onPicture={pasted}
          change={(next) => { setWords(next); change({ body: next }); }}
          more={(put) => <>
            <PictureTools slug={slug} room="garden" words="Picture" link="Picture from a link" say={say} file={(ready, called) => filed('/garden/', inside(called), ready)} take={(src, files) => { addPictures(files); put(`![](${src})`); }} />
            <button type="button" className="desk-plain" onClick={() => draw(inside('drawing'), [960, 600], 'Draw for the note', (src) => put(`![](${src})`))}>Draw</button>
          </>}
        />
        <p className="desk-hint">{note.minutes} {note.minutes === 1 ? 'minute' : 'minutes'} to read. {rewritten ? <>You changed its words. <button type="button" className="desk-link" onClick={() => change({ tended: today() })}>Say it was tended today</button></> : <>What stands between the brackets of a picture is said to those who can’t see it; for a line under it: <code>![](its-address "A line")</code>.</>}</p>
      </div>

      <div className="room-form" onFocus={onPage}>
        <div className="room-line">
          <label className="room-label">What kind of note<select value={kind} onChange={(event) => change({ kind: event.target.value })}>{room.kinds.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label>
          <label className="room-label">Planted<input type="date" value={draft.planted} onChange={(event) => change({ planted: event.target.value })} /></label>
          <label className="room-label">Last tended<input type="date" value={note.tended} min={draft.planted} onChange={(event) => change({ tended: event.target.value })} /></label>
        </div>
        <fieldset className="room-kept">
          <legend>Its topics</legend>
          <div className="room-line note-chips">
            {[...room.topics, ...note.topics.filter(({ id }) => !room.topics.some((one) => one.id === id))].map(({ id, name }) => <button key={id} type="button" className="desk-plain" aria-pressed={chosen.has(id)} onClick={() => setTopics(id, name)}>{name}</button>)}
            <span className="note-new"><input value={topic} dir="auto" maxLength={40} placeholder="A new topic" aria-label="A new topic" onChange={(event) => setTopic(event.target.value.replace(/[,[\]]/g, ''))} onKeyDown={(event) => { if (event.key === 'Enter' && topicSlug(topic)) { event.preventDefault(); addTopic(topic.trim()); setTopic(''); } }} />{topicSlug(topic) && <button type="button" className="desk-plain" onClick={() => { addTopic(topic.trim()); setTopic(''); }}>Add</button>}</span>
          </div>
        </fieldset>
        <fieldset className="room-kept">
          <legend>Stamps on it</legend>
          <div className="room-line note-chips">
            {room.stamps.map(({ id, words: says, mark }) => <button key={id} type="button" className="desk-plain" aria-pressed={draft.stamps.includes(id)} onClick={() => change({ stamps: draft.stamps.includes(id) ? draft.stamps.filter((one) => one !== id) : [...draft.stamps, id] })}>{mark && <span aria-hidden="true">{mark}</span>}{says || 'No words yet'}</button>)}
            <button type="button" className={room.stamps.length ? 'desk-link' : 'desk-plain'} onClick={onStamps}>{room.stamps.length ? 'Change the stamps' : 'Make the first stamp'}</button>
          </div>
          {note.stamps.length > 0 && <div className="on-paper note-pressed"><Pressed stamps={note.stamps} on={slug} /></div>}
        </fieldset>
        <label className="room-label">In a line, for the lists and for links (else its first words)<textarea rows={2} value={draft.summary} dir="auto" onChange={(event) => change({ summary: event.target.value.replace(/\n/g, ' ') })} /></label>
        <label className="room-label">{room.words.sure}, and what it rests on<textarea rows={2} value={draft.sure} dir="auto" onChange={(event) => change({ sure: event.target.value.replace(/\n/g, ' ') })} /></label>
      </div>

      <fieldset className="room-kept">
        <legend>{room.words.grown}</legend>
        <div className="room-line">
          <input className="note-grew" value={grew} dir="auto" aria-label="What changed" placeholder="What changed? Added the three habits…" onChange={(event) => setGrew(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && grew.trim()) { event.preventDefault(); change({ grew: [{ date: today(), stage: '', text: grew.trim() }, ...draft.grew], tended: '' }); setGrew(''); } }} />
          <button type="button" className="desk-plain" disabled={!grew.trim()} onClick={() => { change({ grew: [{ date: today(), stage: '', text: grew.trim() }, ...draft.grew], tended: '' }); setGrew(''); }}>Write it down</button>
        </div>
        {draft.grew.length > 0 && (
          <ul className="note-growth">{draft.grew.map((one, i) => (
            <li key={i}>
              <input type="date" value={one.date} aria-label={`Day of step ${i + 1}`} onChange={(event) => step(i, { date: event.target.value })} />
              <select className="desk-plain" value={one.stage} aria-label={`Phase of step ${i + 1}`} onChange={(event) => step(i, { stage: event.target.value })}><option value="">No new phase</option>{room.stages.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select>
              <input value={one.text} dir="auto" aria-label={`What changed in step ${i + 1}`} onChange={(event) => step(i, { text: event.target.value })} />
              <button type="button" className="room-off" aria-label={`Take out step ${i + 1}`} onClick={() => change({ grew: draft.grew.toSpliced(i, 1) })}>×</button>
            </li>
          ))}</ul>
        )}
      </fieldset>

      <fieldset className="room-kept">
        <legend>Its drawing</legend>
        {note.cover ? <img className="project-shot" src={pictureAt(note.cover)} alt="" /> : <p className="desk-hint">None yet: one of four painted beds stands in for it on its card. On its own page there is nothing.</p>}
        <div className="room-line">
          <button type="button" className="desk-plain" onClick={() => draw(`covers/${slug}--${newMark()}`, [1040, 440], 'Draw its header', (src) => change({ cover: src }))}>Draw it</button>
          <PictureTools slug={slug} room="garden" say={say} file={(ready) => filed('/garden/', `covers/${slug}--${newMark()}`, ready)} take={(src, files) => { addPictures(files); change({ cover: src }); }} />
          {draft.cover && <button type="button" className="desk-plain" onClick={() => change({ cover: '' })}>Take it off</button>}
        </div>
      </fieldset>
      <fieldset className="room-kept">
        <legend>Its look</legend>
        <div className="room-line note-chips" role="group" aria-label="Paper">{PAPERS.map((id) => <button key={id} type="button" className="desk-plain" aria-pressed={note.paper === id} onClick={() => change({ paper: id === 'plain' ? '' : id })}>{PAPER_NAMES[id]}</button>)}</div>
        <div className="room-line book-spine">
          <label><input type="color" value={draft.colour || '#3f7a4a'} onChange={(event) => change({ colour: event.target.value })} />A colour of its own</label>
          {draft.colour && <button type="button" className="desk-plain" onClick={() => change({ colour: '' })}>The Garden’s again</button>}
        </div>
      </fieldset>
      <details className="note-more">
        <summary>Its link: the address, and the picture when it is shared</summary>
        {online ? <p className="desk-hint">/garden/{slug}. It stays, because links to it are out there.</p> : <label className="room-label">Its address: /garden/<input value={address} dir="ltr" maxLength={80} onChange={(event) => setAddress(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} onBlur={() => { const next = address.replace(/-+/g, '-').replace(/^-|-$/g, ''); if (next && next !== slug) rename(next); else setAddress(slug); }} /></label>}
        <p className="desk-hint">{draft.preview ? 'Your own picture is shown whole:' : 'Its preview is drawn from its title, its line and its drawing. Your own picture can take its place whole (1200 by 630; another shape is cut to it).'}</p>
        {draft.preview && <img className="project-shot" src={pictureAt(draft.preview)} alt="" />}
        <div className="room-line">
          <PictureTools slug={slug} room="garden" say={say} read={readPreview} file={(ready) => filed('/garden/', `previews/${slug}--${newMark()}`, ready)} take={(src, files) => { addPictures(files); change({ preview: src }); }} />
          {draft.preview && <button type="button" className="desk-plain" onClick={() => change({ preview: '' })}>The drawn one again</button>}
        </div>
      </details>
      <footer>
        <label className="room-tick note-hold"><input type="checkbox" checked={held} onChange={(event) => hold(event.target.checked)} />Not ready: keep it here when I publish</label>
        {online && <a className="desk-plain" href={'/garden/' + slug} target="_blank" rel="noopener">See it online</a>}
        {online && onOlder && <button type="button" className="desk-plain" onClick={onOlder}>Older versions</button>}
        <button type="button" className="desk-plain is-danger" onClick={remove}>Delete the note</button>
      </footer>
      {drawing && <DrawingPad key={drawing.path} says={{ title: drawing.title, hint: '', done: 'Use it' }} sheet={{ size: drawing.size, colour: '#f7f3e6', take: (data) => void fetch(data).then((res) => res.blob()).then((blob) => readPicture(blob)).then((ready) => { if (ready) drawing.take(keep(drawing.path, ready)); }) }} onClose={() => setDrawing(null)} />}
    </div>
  );
}
