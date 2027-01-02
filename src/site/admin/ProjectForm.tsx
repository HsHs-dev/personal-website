import { useState } from 'react';
import type { Project } from '../../content/house';
import { repositoryOf, type ProjectRecord, type Section } from '../../content/workModel';
import { AppIcon, isDrawn } from '../work/AppIcon';
import { DEMOS } from '../demos';
import { FIGURES } from '../work/Figure';
import type { Say } from './Admin';
import { DrawingPad } from './DrawingPad';
import { PictureTools } from './PictureTools';
import { Words } from './Words';
import { named, readPicture } from './workPictures';

/** A project as a form: what it is, where it is on the page, how it looks, and its own page. */
export function ProjectForm({ project, record, page, sections, onCard, wrong, say, change, setSection, setCard, write, addPictures, pictureAt, onPage, onNamed, update, online, onOlder, remove }: {
  project: Project; record: ProjectRecord; /** What its page says; null if it has none. */ page: string | null;
  sections: Section[]; /** It has a large card at the top. */ onCard: boolean; wrong: string[]; say: Say;
  change: (next: Partial<ProjectRecord>) => void; setSection: (id: string) => void; setCard: (on: boolean) => void; write: (words: string | null) => void;
  addPictures: (files: Record<string, string>) => void; pictureAt: (address: string) => string; onPage: (page: boolean) => void;
  /** Its name is written: a project that began without one gets its address from it. */ onNamed: () => void; update: () => Promise<void>; online: boolean; onOlder?: () => void; remove: () => void;
}) {
  const { slug } = project, [busy, setBusy] = useState(false), [making, setMaking] = useState(false), fromGitHub = repositoryOf(record.source ?? '');
  // (Kept as they are typed: the list and the file have them tidied.)
  const [tech, setTech] = useState(record.tech.join(', '));
  const [cameTech, setCameTech] = useState(record.tech.join());
  if (cameTech !== record.tech.join()) { setCameTech(record.tech.join()); if (record.tech.join() !== listed(tech).join()) setTech(record.tech.join(', ')); }
  const [words, setWords] = useState(page ?? '');
  const [came, setCame] = useState(page);
  if (came !== page) { setCame(page); if ((page ?? '').trim() !== words.trim()) setWords(page ?? ''); }
  const picture = (key: 'icon' | 'card' | 'still') => (src: string, files: Record<string, string>) => { addPictures(files); change({ [key]: src }); };
  const figure = /^figure:(.+)$/.exec(record.card ?? '')?.[1];
  const day = (key: 'first' | 'last', label: string) => <label className="room-label">{label}<input type="date" value={record[key] ?? ''} onChange={(event) => { const { value } = event.target; change(value ? { [key]: value, ...(!record.first && !record.last && { first: value, last: value }) } : { first: undefined, last: undefined }); }} /></label>;
  return (
    <div className="room-in">
      <div className="room-form" onFocus={() => onPage(false)}>
        <div className="room-line">
          <label className="room-label">Name<input value={record.name} dir="auto" autoFocus={!record.name} onChange={(event) => change({ name: event.target.value })} onBlur={() => { if (!online) onNamed(); }} /></label>
          <label className="room-label">Section<select value={project.section} onChange={(event) => setSection(event.target.value)}>{sections.map(({ id, name }) => <option key={id} value={id}>{name || 'No name yet'}</option>)}</select></label>
        </div>
        <label className="room-label">What it is, in a line<textarea rows={2} value={record.line} dir="auto" onChange={(event) => change({ line: event.target.value.replace(/\n/g, ' ') })} /></label>
        <label className="room-label">Written in (commas between them)<input value={tech} dir="auto" onChange={(event) => { setTech(event.target.value); change({ tech: listed(event.target.value) }); }} /></label>
        <label className="room-label">Its result, in a few words (a true number is best)<input value={record.result ?? ''} dir="auto" maxLength={60} placeholder="20+ players on its leaderboard" onChange={(event) => change({ result: event.target.value || undefined })} /></label>
        <label className="room-label">Its source<input value={record.source ?? ''} type="url" dir="ltr" placeholder="https://github.com/…" onChange={(event) => change({ source: event.target.value.trim() || undefined })} /></label>
        <div className="room-line">
          <label className="room-label">Where it runs, if it does<input value={record.live ?? ''} type="url" dir="ltr" placeholder="https://…" onChange={(event) => change({ live: event.target.value.trim() || undefined })} /></label>
          <label className="room-label project-word">Its button says<input value={record.open ?? ''} dir="auto" maxLength={16} placeholder="Open" onChange={(event) => change({ open: event.target.value || undefined })} /></label>
        </div>
      </div>
      {wrong.length > 0 && <ul className="room-wrong">{wrong.map((words) => <li key={words}>{words}</li>)}</ul>}
      <fieldset className="room-kept">
        <legend>When it was made{record.commits ? `, in ${record.commits} commit${record.commits > 1 ? 's' : ''}` : ''}</legend>
        <div className="room-line">
          {day('first', 'From')}{day('last', 'To')}
          <label className="room-label project-word">Commits<input value={record.commits ?? ''} inputMode="numeric" maxLength={6} onChange={(event) => change({ commits: Number(event.target.value.replace(/\D/g, '')) || undefined })} /></label>
        </div>
        {fromGitHub && <div className="room-line"><button type="button" className="desk-plain" disabled={busy} onClick={() => { setBusy(true); void update().finally(() => setBusy(false)); }}>{busy ? 'Asking GitHub…' : 'Bring it up to date from GitHub'}</button><span className="desk-hint">{record.readme ? 'The dates, the commits, and its page.' : 'The dates and the commits. Its page is your own.'}</span></div>}
      </fieldset>
      <fieldset className="room-kept">
        <legend>Its icon</legend>
        <div className="room-line project-icon">
          {record.icon ? <img src={pictureAt(record.icon)} alt="" width={64} height={64} /> : <AppIcon project={project} />}
          <button type="button" className="desk-plain" onClick={() => setMaking(true)}>Make one</button>
          <PictureTools slug={slug} name="icon" square say={say} take={picture('icon')} />
          {record.icon && <button type="button" className="desk-plain" onClick={() => change({ icon: undefined })}>{isDrawn(slug) ? 'The drawn one again' : 'Its first letter again'}</button>}
        </div>
        {making && <DrawingPad icon={{ colour: project.colour, letter: [...record.name.trim()][0]?.toUpperCase() ?? '', take: (data) => void fetch(data).then((res) => res.blob()).then((blob) => readPicture(blob, true)).then((ready) => { if (ready) { const { src, files } = named(slug, 'icon', ready); picture('icon')(src, files); } }) }} onClose={() => setMaking(false)} />}
      </fieldset>
      <fieldset className="room-kept">
        <legend>At the top of the room</legend>
        <label className="room-tick"><input type="checkbox" checked={onCard} onChange={(event) => { setCard(event.target.checked); if (event.target.checked && !record.card && record.still) change({ card: record.still }); }} />On one of the large cards</label>
        {onCard && <>
          <div className="room-line">
            <label className="room-label">What the card shows<select value={record.card === undefined ? '' : figure ? record.card : 'picture'} onChange={(event) => { if (event.target.value !== 'picture') change({ card: event.target.value || undefined }); }}>
              <option value="">Only its name and its line</option>
              {record.card && !figure && <option value="picture">A picture of yours</option>}
              <optgroup label="Drawings of the site’s that work">{Object.entries(FIGURES).map(([name, what]) => <option key={name} value={'figure:' + name}>{what}</option>)}</optgroup>
            </select></label>
            <PictureTools slug={slug} name="card" words="Use a picture" say={say} take={picture('card')} />
          </div>
          {record.card && !figure && <img className="project-shot" src={pictureAt(record.card)} alt="" />}
        </>}
      </fieldset>
      {record.live && (
        <fieldset className="room-kept">
          <legend>A picture of it running</legend>
          <p className="desk-hint">Shown on its page before it is started there, and where its link is shared.</p>
          {record.still && <img className="project-shot" src={pictureAt(record.still)} alt="" />}
          <div className="room-line"><PictureTools slug={slug} name="running" say={say} take={picture('still')} />{record.still && <button type="button" className="desk-plain" onClick={() => change({ still: undefined })}>Take it off</button>}</div>
        </fieldset>
      )}
      <div className="room-form" onFocus={() => onPage(true)}>
        <Words
          page label="Its page" hint="What it is, how it came about, what was hard. An empty line starts a new paragraph. Left empty, it has no page: its name leads to its source."
          value={words} change={(next) => { setWords(next); write(next.trim() ? next.replace(/\n*$/, '\n') : null); }}
          more={(put) => <>
            <PictureTools slug={slug} words="Picture" link="Picture from a link" say={say} take={(src, files) => { addPictures(files); put(`![](${src})`); }} />
            <select className="desk-plain" aria-label="Put in a drawing" value="" onChange={(event) => { if (event.target.value) put(`![](${event.target.value})`); }}>
              <option value="">Drawing…</option>
              {record.live && <option value="figure:live">The project itself, running</option>}
              {Object.entries(FIGURES).map(([name, what]) => <option key={name} value={'figure:' + name}>{what}</option>)}
              <optgroup label="Demos">{DEMOS.map((name) => <option key={name} value={'demo:' + name}>{name}</option>)}</optgroup>
            </select>
          </>}
        />
        <p className="desk-hint">{record.readme ? 'It is its README on GitHub. Change a word here, and from then on it is yours: GitHub changes only its dates.' : <>What is written between the brackets of a picture, <code>![like this](…)</code>, stands under it.{fromGitHub && page !== null && <> <button type="button" className="desk-link" onClick={() => change({ readme: true })}>Follow its README instead</button></>}</>}</p>
      </div>
      <footer>
        {online && project.page && <a className="desk-plain" href={'/work/' + slug} target="_blank" rel="noopener">See it online</a>}
        {online && onOlder && <button type="button" className="desk-plain" onClick={onOlder}>Older versions</button>}
        <button type="button" className="desk-plain is-danger" onClick={remove}>Delete the project</button>
      </footer>
    </div>
  );
}
const listed = (words: string) => words.split(/[,،]/).map((word) => word.trim()).filter(Boolean);
