import { useEffect, useMemo, useRef, useState } from 'react';
import { dateOf, dayOf, OCCASIONS, turns, type Dress, type Occasion } from '../../content/dress';
import { ALWAYS, bellOf, COLOURS, dressOf, LETTERINGS, PICTURES, SOURCES, type Bell, type Paper, type Source, type Story } from '../../content/hallModel';
import { askRings } from '../home/useDoorbell';
import { choices, storiesOf } from '../paper/facts';
import type { Shown } from '../pictures';
import type { Say } from './Admin';
import { ApartForm } from './ApartForm';
import { DeskForm } from './DeskForm';
import { Things } from './GardenForms';
import { about, firstWords, HALL, kept, ROOM, stands } from './hallFiles';
import { newId } from './noteFiles';
import { PictureTools } from './PictureTools';
import { Look, NoKey } from './roomParts';
import { FilesBar, useRoomFiles } from './useRoomFiles';
import { filed, newMark, plainName, readPicture, shownAt } from './workPictures';
import { Wrong } from './WorkForms';

/** The hall: its newspaper, story by story, its doorbell, what it wears in Ramadan and at the Eids, my desk (/uses) and the words about the hall taken apart (/apart), which are kept in the same file. server/hall.ts commits what is published. */
export function HallRoom({ say, onSignedOut }: { say: Say; onSignedOut: () => void }) {
  const { work, error, load, write, addPictures, wrong, bar } = useRoomFiles(HALL, say, onSignedOut);
  const [looking, setLooking] = useState(false), [now] = useState(() => new Date()), faults = useRef<HTMLDivElement>(null);
  const here = work?.pictures;
  const pictures = useMemo(() => Object.fromEntries(Object.entries(here ?? {}).map(([name, data]): [string, Shown] => [PICTURES + name, { src: shownAt(name, data) }])), [here]);
  if (!work) return error ? <p className="desk-error" role="alert">{error} <button type="button" onClick={() => void load()}>Try again</button></p> : <p className="desk-wait">Opening the room…</p>;
  const room = stands(work.online, work.edits), { paper } = room, bell = bellOf(room), { stories } = paper;
  const change = (next: Partial<Paper>) => write(ROOM, () => kept({ ...room, paper: { ...paper, ...next } })), setBell = (next: Partial<Bell>) => write(ROOM, () => kept({ ...room, bell: { ...bell, ...next } })), setDress = (next: Partial<Dress>) => write(ROOM, () => kept({ ...room, dress: { ...dressOf(room), ...next } }));
  const printed = (story: Story) => storiesOf({ ...paper, stories: [story] }, now, { names: ['Somebody'], total: 1, rings: 99_999 })[0];
  return (
    <div className="rooms" data-looking={looking || undefined}>
      <FilesBar bar={bar} showWrong={() => { setLooking(false); window.setTimeout(() => faults.current?.scrollIntoView({ block: 'center' })); }} />
      {work.noKey && <NoKey say={say} />}
      <div className="desk-filters rooms-switch" role="group" aria-label="Write or look">
        <button type="button" aria-pressed={!looking} onClick={() => setLooking(false)}>Write</button>
        <button type="button" aria-pressed={looking} onClick={() => setLooking(true)}>Look</button>
      </div>
      <div className="rooms-both">
        <div className="room-form">
          <h2 className="room-heading">The newspaper</h2>
          <p className="desk-hint">It lies on the hall’s floor. The first story has the large headline. What stands in {'{braces}'} is filled in from your rooms, so the paper stays up to date by itself; a story that has nothing to say that day is left out.</p>
          <div ref={faults}><Wrong wrong={wrong.get('') ?? []} /></div>
          <div className="room-form paper-stories">
            <Things<Story>
              all={stories} put={(stories) => change({ stories })} name={({ heading }) => heading} add="Add a story" remove="Delete the story"
              row={(one) => { const out = printed(one); return <><span dir="auto">{out?.heading || one.heading || 'No headline yet'}</span><small>{out ? SOURCES[one.source].name + (one === stories[0] ? ', the large one' : one.notice ? ', in a box' : '') : 'Has nothing to say now, so it isn’t printed'}</small></>; }}
              make={() => ({ id: newId(stories.map(({ id }) => id), '', 'story'), source: 'words', ...firstWords('words') })}
              only={() => (stories.length < 2 ? 'The paper needs at least one story. To take it out of the hall, untick it below.' : null)}
              form={(one, set) => <StoryForm story={one} set={set} say={say} addPictures={addPictures} pictureAt={(address) => pictures[address]?.src ?? address} />}
            />
          </div>
          <PaperForm paper={paper} change={change} />
          <BellForm bell={bell} change={setBell} />
          <DressForm dress={dressOf(room)} now={now} change={setDress} />
          {room.desk && <DeskForm desk={room.desk} change={(next) => write(ROOM, () => kept({ ...room, desk: { ...room.desk!, ...next } }))} />}
          {room.apart && <ApartForm apart={room.apart} change={(next) => write(ROOM, () => kept({ ...room, apart: { ...room.apart!, ...next } }))} />}
        </div>
        <div className="rooms-look"><Look room="hall" tell={{ hall: { paper, pictures } }} /></div>
      </div>
    </div>
  );
}

function StoryForm({ story, set, say, addPictures, pictureAt }: { story: Story; set: (next: Partial<Story>) => void; say: Say; addPictures: (more: Record<string, string>) => void; pictureAt: (address: string) => string }) {
  const { source, of, picture } = story, spec = SOURCES[source], which = source === 'now' || source === 'book' || source === 'note' || source === 'project' ? choices[source] : null;
  /** Where the writing was last: a blank goes in there. */
  const last = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const put = (blank: string) => {
    const at = last.current, part = (at?.dataset.part ?? 'text') as 'kicker' | 'heading' | 'text' | 'caption', words = story[part] ?? '', from = at?.selectionStart ?? words.length, to = at?.selectionEnd ?? from;
    set({ [part]: words.slice(0, from) + `{${blank}}` + words.slice(to) });
    if (at) requestAnimationFrame(() => { at.focus(); at.setSelectionRange(from + blank.length + 2, from + blank.length + 2); });
  };
  const field = (part: 'kicker' | 'heading' | 'text' | 'caption') => ({ value: story[part] ?? '', dir: 'auto', 'data-part': part }) as const;
  const own = !!picture && picture !== 'own' && !choices.pictures.some(([src]) => src === picture);
  return (
    <div className="paper-story" onFocus={({ target }) => { if ((target as HTMLElement).dataset.part) last.current = target as HTMLInputElement; }}>
      <div className="room-line">
        <label className="room-label">What it is about<select value={source} onChange={(event) => set(about(story, event.target.value as Source))}>{Object.entries(SOURCES).map(([id, { name }]) => <option key={id} value={id}>{name}</option>)}</select></label>
        {which && <label className="room-label">Which one<select value={of ?? ''} onChange={(event) => set({ of: event.target.value || undefined })}>
          <option value="">{source === 'book' ? 'The one I’m reading' : source === 'now' ? 'The first' : 'Always the newest'}</option>
          {which.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          {of && !which.some(([id]) => id === of) && <option value={of}>{of} (it isn’t there any more)</option>}
        </select></label>}
      </div>
      <label className="room-label">Over the headline<input {...field('kicker')} maxLength={60} onChange={(event) => set({ kicker: event.target.value })} /></label>
      <label className="room-label">Headline<input {...field('heading')} maxLength={140} autoFocus={!story.heading} onChange={(event) => set({ heading: event.target.value })} /></label>
      <label className="room-label">Story<textarea {...field('text')} rows={4} maxLength={900} onChange={(event) => set({ text: event.target.value.replace(/\n/g, ' ') })} /></label>
      <div className="paper-blanks" role="group" aria-label="Fill in by itself">
        <span className="desk-hint">Fills itself in:</span>
        {[...Object.entries(spec.blanks), ...Object.entries(ALWAYS)].map(([blank, words]) => <button key={blank} type="button" className="desk-plain" title={`Puts {${blank}} where you write`} onMouseDown={(event) => event.preventDefault()} onClick={() => put(blank)}>{blank === 'edition' ? 'the edition' : words}</button>)}
      </div>
      <div className="room-line">
        <label className="room-label">Picture<select value={own ? 'mine' : picture ?? ''} onChange={(event) => set({ picture: event.target.value || undefined })}>
          <option value="">None</option>
          {spec.picture && <option value="own">Its own ({source === 'project' ? 'running' : 'its cover'})</option>}
          {choices.pictures.map(([src, name]) => <option key={src} value={src}>{name}</option>)}
          {own && <option value="mine">One I brought</option>}
        </select></label>
        <PictureTools slug="" room="hall" say={say} words={own ? 'Another picture' : 'Bring a picture'} read={async (blob) => { const ready = await readPicture(blob); return ready && { still: ready.still }; }} file={(ready, called) => filed(PICTURES, `${plainName(called)}-${newMark()}`, ready)} take={(src, files) => { addPictures(files); set({ picture: src }); }} />
      </div>
      {picture && picture !== 'own' && <img className="paper-chosen" src={pictureAt(picture)} alt="The picture, before it is printed" />}
      {picture && <label className="room-label">Under the picture<input {...field('caption')} maxLength={140} onChange={(event) => set({ caption: event.target.value || undefined })} /></label>}
      <label className="room-label">Leads to<input value={story.link ?? ''} dir="ltr" placeholder={source === 'words' ? '/cv, or https://…' : 'What it is about, unless you write another address'} onChange={(event) => set({ link: event.target.value.trim() || undefined })} /></label>
      <label className="room-tick"><input type="checkbox" checked={!!story.notice} onChange={(event) => set({ notice: event.target.checked || undefined })} />In a box, like a small ad (not the first story)</label>
    </div>
  );
}

function BellForm({ bell, change }: { bell: Bell; change: (next: Partial<Bell>) => void }) {
  const [rung, setRung] = useState<number | null>(null);
  useEffect(() => { void askRings().then(setRung); }, []);
  const words = (key: 'words' | 'thanks' | 'after' | 'early', label: string) => <label className="room-label">{label}<input value={bell[key]} dir="auto" maxLength={24} onChange={(event) => change({ [key]: event.target.value })} /></label>;
  return (
    <section className="room-card">
      <h2 className="room-heading">The doorbell</h2>
      <p className="desk-hint">On the brass plate beside “About this site”. Each visitor is counted once.{rung !== null && <> So far <strong>{rung}</strong> {rung === 1 ? 'has' : 'have'} rung.</>}</p>
      <label className="room-tick"><input type="checkbox" checked={bell.shown} onChange={(event) => change({ shown: event.target.checked })} />Beside my name</label>
      <div className="room-line">{words('words', 'The plate, before they ring')}{words('thanks', 'When they ring')}</div>
      <div className="room-line">{words('after', 'On their next visits')}{words('early', 'While only a few have rung')}</div>
      <label className="room-label">Say the number once this many have rung<input type="number" min={1} max={10000} value={bell.from} onChange={(event) => change({ from: Number(event.target.value) })} /></label>
      <p className="desk-hint">{'{nth}'} is which one they are (43rd), {'{count}'} how many have rung (43).</p>
    </section>
  );
}

const onDay = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
function DressForm({ dress, now, change }: { dress: Dress; now: Date; change: (next: Partial<Dress>) => void }) {
  // The next of each, or the one it is; in a year's time all three have come round.
  const today = dayOf(now), coming = turns(today - 33, 400, dress.moon).filter(({ to }) => to > today).slice(0, 3);
  const move = (key: string, by: number) => {
    // (What was moved in years gone by is forgotten on the way.)
    const moon = Object.fromEntries(Object.entries(dress.moon).filter(([old]) => old !== key && coming.some((turn) => turn.key === old)));
    change({ moon: by ? { ...moon, [key]: by } : moon });
  };
  return (
    <section className="room-card">
      <h2 className="room-heading">Ramadan and the Eids</h2>
      <p className="desk-hint">Lanterns and lights in Ramadan, paper flags and balloons at Eid al-Fitr, flags and a sheep at Eid al-Adha. The hall puts them on and takes them off by itself, by the Saudi calendar, from six in the evening before.</p>
      <label className="room-label">The hall wears<select value={dress.wear} onChange={(event) => change({ wear: event.target.value as Dress['wear'] })}>
        <option value="calendar">What the calendar says</option>
        {(Object.keys(OCCASIONS) as Occasion[]).map((id) => <option key={id} value={id}>{OCCASIONS[id].name}, whatever the day</option>)}
        <option value="nothing">Nothing, ever</option>
      </select></label>
      <ul className="dress-turns">
        {coming.map(({ key, occasion, from }) => (
          <li key={key}>
            <span><strong>{OCCASIONS[occasion].name}</strong> {from <= today ? 'began' : 'begins'} on {onDay.format(dateOf(from))}. <a href={'/?dress=' + occasion} target="_blank" rel="noopener">See it</a></span>
            <select aria-label={`The moon of ${OCCASIONS[occasion].name}`} value={dress.moon[key] ?? 0} onChange={(event) => move(key, Number(event.target.value))}>
              <option value={-1}>A day earlier</option><option value={0}>As the calendar says</option><option value={1}>A day later</option>
            </select>
          </li>
        ))}
      </ul>
      <p className="desk-hint">If the moon is seen a day earlier or later, change it here and publish.</p>
    </section>
  );
}

function PaperForm({ paper, change }: { paper: Paper; change: (next: Partial<Paper>) => void }) {
  const line = (next: Partial<Paper['line']>) => change({ line: { ...paper.line, ...next } });
  return (
    <section className="room-card">
      <h3 className="room-heading">The paper itself</h3>
      <div className="room-line">
        <label className="room-tick"><input type="checkbox" checked={paper.shown} onChange={(event) => change({ shown: event.target.checked })} />In the hall</label>
        <label className="room-tick"><input type="checkbox" checked={paper.phones} onChange={(event) => change({ phones: event.target.checked })} />On phones too</label>
        <label className="room-tick"><input type="checkbox" checked={paper.rooms} onChange={(event) => change({ rooms: event.target.checked })} />“Inside”, with the rooms, at its foot</label>
      </div>
      <label className="room-label">What it is called<input value={paper.name} dir="auto" maxLength={40} onChange={(event) => change({ name: event.target.value })} /></label>
      <div className="room-line">
        <label className="room-label">Lettering<select value={paper.lettering} onChange={(event) => change({ lettering: event.target.value as Paper['lettering'] })}>{Object.entries(LETTERINGS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
        <label className="room-label">Printed on<select value={paper.colour} onChange={(event) => change({ colour: event.target.value as Paper['colour'] })}>{Object.entries(COLOURS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      </div>
      <label className="room-label">Turned on the floor, {paper.tilt}°<input type="range" min={-15} max={15} step={1} value={paper.tilt} onChange={(event) => change({ tilt: Number(event.target.value) })} /></label>
      <div className="room-line">
        <label className="room-label">Box left of the name<input value={paper.left} dir="auto" maxLength={80} onChange={(event) => change({ left: event.target.value })} /></label>
        <label className="room-label">Box right of it<input value={paper.right} dir="auto" maxLength={80} onChange={(event) => change({ right: event.target.value })} /></label>
      </div>
      <div className="room-line">
        <label className="room-label">Under it, left<input value={paper.line.left} dir="auto" maxLength={80} onChange={(event) => line({ left: event.target.value })} /></label>
        <label className="room-label">In the middle<input value={paper.line.middle} dir="auto" maxLength={80} onChange={(event) => line({ middle: event.target.value })} /></label>
        <label className="room-label">Right<input value={paper.line.right} dir="auto" maxLength={80} onChange={(event) => line({ right: event.target.value })} /></label>
      </div>
      <p className="desk-hint">These can fill themselves in too: {'{date}'}, {'{weekday}'}, {'{year}'}, {'{edition}'} (Morning, Afternoon, Evening or Night, by the clock where you live).</p>
    </section>
  );
}
