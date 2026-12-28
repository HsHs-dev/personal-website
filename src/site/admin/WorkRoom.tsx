import { useEffect, useMemo, useState } from 'react';
import { written } from '../../content/files';
import { movingOf, type ProjectRecord, type WorkRoom as Room } from '../../content/workModel';
import type { CvFile } from '../cv/read';
import type { Shown } from '../pictures';
import { AddProject } from './AddProject';
import type { Say } from './Admin';
import { broughtUpToDate, detailsOf, factsOf, pageFrom, titleOf } from './fromGitHub';
import { ProjectForm } from './ProjectForm';
import { ProjectRows } from './ProjectRows';
import { textOf } from './roomFiles';
import { Look, NoKey, Older } from './roomParts';
import { FilesBar, Gone, useRoomFiles } from './useRoomFiles';
import { RoomForm, SectionsForm } from './WorkForms';
import { carried, changed, into, newAddress, pageOf, recordOf, ROOM, stands, without, WORK } from './workFiles';
import { shownAt } from './workPictures';

/**
 * The Work room, changed without touching a file: projects come from GitHub with their README, their pictures and
 * their dates, or by hand; stand in whichever section and place; and have a page to write on. The rest of the room
 * (its sections, its words, the cards, my CV) is changed here too. server/work.ts commits what is published.
 */
const asData = (name: string, base64: string) => `data:image/${name.split('.').pop()!.replace('jpg', 'jpeg')};base64,${base64}`;

export function WorkRoom({ say, onSignedOut }: { say: Say; onSignedOut: () => void }) {
  const { work, setWork, error, failed, load, write, addPictures, back, forget, wrong, deleted, nameOf, bar } = useRoomFiles(WORK, say, onSignedOut);
  const [open, setOpen] = useState<string | null>(null);
  /** Which opening of a form this is: a project that gets another address meanwhile is still the same one. */
  const [visit, setVisit] = useState(0);
  const [looking, setLooking] = useState(false);
  const [page, setPage] = useState(false);
  const [dialog, setDialog] = useState<'add' | 'sections' | 'room' | 'older' | null>(null);
  /** The project that is coming from GitHub, and why it did not. */
  const [coming, setComing] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  /** How far bringing all of them up to date is. */
  const [updating, setUpdating] = useState<string | null>(null);
  const now = useMemo(() => work && stands(work.online, work.edits), [work]);

  // Pictures that are only here yet, as the page will show them: with their size, and their recording.
  const here = work?.pictures, [sizes, setSizes] = useState<Record<string, { width: number; height: number }>>({});
  useEffect(() => {
    for (const [name, data] of Object.entries(here ?? {})) if (name !== 'cv.pdf' && !/-moving\.\w+$/.test(name)) { const image = new Image(); image.onload = () => setSizes((all) => (all[name] ? all : { ...all, [name]: { width: image.naturalWidth, height: image.naturalHeight } })); image.src = shownAt(name, data); }
  }, [here]);
  const pictures = useMemo(() => Object.fromEntries(Object.keys(here ?? {}).flatMap((name): [string, Shown][] => {
    if (name === 'cv.pdf' || /-moving\.\w+$/.test(name)) return [];
    const moving = ['gif', 'webp'].map((kind) => `${movingOf(name)}.${kind}`).find((other) => here![other]);
    return [['/work/' + name, { src: shownAt(name, here![name]), ...sizes[name], ...(moving && { moving: shownAt(moving, here![moving]) }) }]];
  })), [here, sizes]);
  // A new CV that waits here: what is in it, and whether its page is looked at instead of the room.
  const cv = here?.['cv.pdf'], [reading, setReading] = useState<{ of: string; file: CvFile } | null>(null), [atCv, setAtCv] = useState(false);
  useEffect(() => {
    if (!cv) return;
    let gone = false;
    void import('./cvReading').then(({ readPdf }) => readPdf(cv)).then((file) => { if (!gone) setReading({ of: cv, file }); }, () => undefined);
    return () => { gone = true; };
  }, [cv]);
  const newCv = cv && reading?.of === cv ? reading.file : undefined;
  if (!work || !now) return error ? <p className="desk-error" role="alert">{error} <button type="button" onClick={() => void load()}>Try again</button></p> : <p className="desk-wait">Opening the room…</p>;

  const { room, groups, records } = now, project = groups.flatMap(({ projects }) => projects).find(({ slug }) => slug === open), slugs = Object.keys(records);
  const words = open === null ? null : textOf(pageOf(open), work.online, work.edits);
  const setRoom = (make: (room: Room) => Room) => write(ROOM, (text) => written(make(JSON.parse(text!) as Room)));
  const setProject = (slug: string, next: Partial<ProjectRecord>) => write(recordOf(slug), (text) => text && changed(text, next));
  const show = (slug: string | null) => { setOpen(slug); setVisit((n) => n + 1); setPage(false); setAtCv(false); setDialog(null); };
  const start = (slug: string, record: ProjectRecord, section: string) => { write(recordOf(slug), () => changed(written(record), {})); setRoom((it) => into(it, slug, section, 0)); show(slug); };

  /** One that began without a name has an address nobody would type; until it is online, its name can still give it a better one. */
  const named = (slug: string) => {
    const { name } = records[slug], to = newAddress([...slugs, ...deleted], name);
    if (!/^project-[a-z0-9]{8}$/.test(slug) || to.startsWith('project-')) return;
    const moved = (words: string) => words.replaceAll(`/work/${slug}/`, `/work/${to}/`), [record, its] = [recordOf(slug), pageOf(slug)].map((file) => textOf(file, work.online, work.edits));
    setWork((w) => w && { ...w, pictures: Object.fromEntries(Object.entries(w.pictures).map(([picture, data]) => [moved('/work/' + picture).slice('/work/'.length), data])) });
    write(recordOf(slug), () => null); write(pageOf(slug), () => null); write(recordOf(to), () => moved(record!)); write(pageOf(to), () => its && moved(its));
    setRoom((it) => ({ ...it, cards: it.cards.map((one) => (one === slug ? to : one)), sections: it.sections.map((one) => ({ ...one, projects: one.projects.map((other) => (other === slug ? to : other)) })) }));
    setOpen(to);
  };
  const fromGitHub = async (name: string, section: string) => {
    setComing(name); setFailure(null);
    try {
      const details = await detailsOf(name), title = titleOf(details), slug = newAddress([...slugs, ...deleted], title, name.split('/')[1]), its = await pageFrom(slug, title, details, null);
      addPictures(its.pictures);
      if (its.text) write(pageOf(slug), () => its.text);
      start(slug, { name: title, line: details.about.trim(), tech: details.languages, source: 'https://github.com/' + details.name, ...(details.home && { live: details.home }), ...factsOf(details), ...(its.text && { readme: true }) }, section);
      say(its.lost ? `“${title}” is in the form, but ${its.lost === 1 ? 'a picture' : its.lost + ' pictures'} of its README didn’t arrive` : `“${title}” is in the form`);
    } catch (e) { if ((e as { status?: number }).status === 401) failed(e); else setFailure((e as Error).message); } finally { setComing(null); }
  };
  /** Says whether anything was different. */
  const update = async (slug: string) => {
    const record = records[slug], before = textOf(pageOf(slug), work.online, work.edits), its = await broughtUpToDate(slug, record, before);
    if (!its) return false;
    const next = changed(textOf(recordOf(slug), work.online, work.edits)!, { ...its.facts, ...(its.page && !its.page.text && { readme: undefined }) }), differs = next !== textOf(recordOf(slug), work.online, work.edits) || (!!its.page?.text && its.page.text !== before);
    if (its.page?.text) { addPictures(its.page.pictures); write(pageOf(slug), () => its.page!.text); }
    write(recordOf(slug), () => next);
    return differs;
  };
  const updateOne = async (slug: string) => { try { back((await update(slug)) ? 'Brought up to date' : 'Nothing is different on GitHub'); } catch (e) { say((e as Error).message); } };
  const updateAll = async () => {
    const all = slugs.filter((slug) => /^https:\/\/github\.com\//.test(records[slug].source ?? '')), different: string[] = [], silent: string[] = [];
    for (const [i, slug] of all.entries()) {
      setUpdating(`${i + 1} of ${all.length}…`);
      try { if (await update(slug)) different.push(records[slug].name); } catch (e) { if ((e as { status?: number }).status === 401) { failed(e); break; } silent.push(records[slug].name); }
    }
    setUpdating(null);
    back((different.length ? `Something is new in ${different.length === 1 ? different[0] : different.length + ' projects'}` : 'Nothing is different on GitHub') + (silent.length ? `. GitHub didn’t answer for ${silent.length > 3 ? silent.length + ' of them' : silent.join(', ')}` : ''));
  };
  const remove = (slug: string) => { const { name } = records[slug]; write(recordOf(slug), () => null); write(pageOf(slug), () => null); setRoom((it) => without(it, slug)); setOpen(null); back(`“${name || 'The project'}” is deleted`); };
  /** One that was deleted comes back to where it was: its section, and its place in it as far as that can be. */
  const again = (slug: string) => {
    const was = JSON.parse(work.online[ROOM].text) as Room, home = was.sections.find(({ projects }) => projects.includes(slug));
    forget(slug); setRoom((it) => { const to = it.sections.find(({ id }) => id === home?.id) ?? it.sections[0]; return { ...into(it, slug, to.id, home ? home.projects.indexOf(slug) : 0), cards: was.cards.includes(slug) ? it.cards.toSpliced(was.cards.indexOf(slug), 0, slug) : it.cards }; });
  };

  return (
    <div className="rooms" data-looking={looking || undefined}>
      <FilesBar bar={bar} showWrong={() => { const first = [...wrong.keys()].find(Boolean); if (first) show(first); else setDialog((wrong.get('') ?? []).some((words) => /title|end of|built/.test(words)) ? 'room' : 'sections'); setLooking(false); }} />
      {work.noKey && <NoKey say={say} />}
      <div className="desk-filters rooms-switch" role="group" aria-label="Write or look">
        <button type="button" aria-pressed={!looking} onClick={() => setLooking(false)}>Write</button>
        <button type="button" aria-pressed={looking} onClick={() => setLooking(true)}>Look</button>
      </div>
      <div className="rooms-both">
        <div className="room-form">
          <ProjectRows
            room={room} groups={groups} pictureAt={(address) => pictures[address]?.src ?? address} open={open} setOpen={show} wrong={wrong} updating={updating}
            mark={(slug) => (!work.edits[recordOf(slug)] && !work.edits[pageOf(slug)] ? null : work.edits[recordOf(slug)]?.was === null ? 'New' : 'Changed')}
            move={(from, to) => setRoom((it) => carried(it, from, to))} onAdd={() => { setFailure(null); setDialog('add'); }} onSections={() => setDialog('sections')} onRoom={() => setDialog('room')} onUpdate={() => void updateAll()}
            form={project && (
              <ProjectForm
                key={visit} project={project} record={records[project.slug]} page={words} sections={room.sections} onCard={room.cards.includes(project.slug)} wrong={wrong.get(project.slug) ?? []} say={say}
                change={(next) => setProject(project.slug, next)} setSection={(id) => setRoom((it) => into(it, project.slug, id))}
                setCard={(on) => setRoom((it) => ({ ...it, cards: on ? [...it.cards.filter((slug) => slug !== project.slug), project.slug] : it.cards.filter((slug) => slug !== project.slug) }))}
                write={(text) => { write(pageOf(project.slug), () => text); if (records[project.slug].readme) setProject(project.slug, { readme: undefined }); }}
                addPictures={addPictures} pictureAt={(address) => pictures[address]?.src ?? address} onPage={setPage} onNamed={() => named(project.slug)} update={() => updateOne(project.slug)}
                online={!!work.online[recordOf(project.slug)]} onOlder={work.noKey ? undefined : () => setDialog('older')} remove={() => remove(project.slug)}
              />
            )}
          />
          <Gone slugs={deleted} nameOf={nameOf} forget={again} />
        </div>
        <div className="rooms-look">
          {(project || newCv) && (
            <div className="desk-filters" role="group" aria-label="Look at">
              <button type="button" aria-pressed={!page && !(newCv && atCv)} onClick={() => { setPage(false); setAtCv(false); }}>In the room</button>
              {project && <button type="button" aria-pressed={page && !(newCv && atCv)} onClick={() => { setPage(true); setAtCv(false); }}>Its page</button>}
              {newCv && <button type="button" aria-pressed={atCv} onClick={() => setAtCv(true)}>The new CV</button>}
            </div>
          )}
          <Look room="work" tell={{ cv: newCv && atCv ? { file: newCv, groups } : null, work: { room, groups, pictures, show: project?.slug ?? null, page: project && page ? words ?? '' : null } }} />
        </div>
      </div>
      {dialog === 'add' && <AddProject records={records} sections={room.sections} busy={coming} failure={failure} add={(name, section) => void fromGitHub(name, section)} byHand={(name, section) => start(newAddress([...slugs, ...deleted], name), { name, line: '', tech: [] }, section)} show={show} onSignedOut={onSignedOut} onClose={() => setDialog(null)} />}
      {dialog === 'sections' && <SectionsForm room={room} change={(next) => setRoom(() => next)} wrong={wrong.get('') ?? []} onClose={() => setDialog(null)} />}
      {dialog === 'room' && <RoomForm room={room} groups={groups} read={newCv} lookAtCv={() => { setAtCv(true); setLooking(true); setDialog(null); }} records={records} change={(next) => setRoom(() => next)} wrong={wrong.get('') ?? []} say={say} cv={cv && shownAt('cv.pdf' + cv.length, cv)} setCv={(data) => (data ? addPictures({ 'cv.pdf': data }) : setWork((w) => w && { ...w, pictures: Object.fromEntries(Object.entries(w.pictures).filter(([name]) => name !== 'cv.pdf')) }))} onClose={() => setDialog(null)} />}
      {dialog === 'older' && project && (
        <Older<{ text: string; words: string | null; pictures: Record<string, string> }>
          from={'rooms/work/versions?of=' + project.slug} one={(id) => `rooms/work/versions?of=${project.slug}&at=${id}`} hint={`“${project.title}” as it was, its page included. It goes into the form first: nothing changes online until you publish it.`}
          onClose={() => setDialog(null)} onSignedOut={onSignedOut}
          take={({ text, words: old, pictures: gone }) => {
            back('The older version is in the form');
            addPictures(Object.fromEntries(Object.entries(gone).map(([name, data]) => [name, asData(name, data)])));
            write(recordOf(project.slug), () => changed(text, {})); write(pageOf(project.slug), () => old);
          }}
        />
      )}
    </div>
  );
}
