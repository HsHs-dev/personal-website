import { useState, type ReactNode } from 'react';
import type { Sections, WorkRoom } from '../../content/workModel';
import { AppIcon } from '../work/AppIcon';
import { Handle, useReorder } from './Reorder';
import { lines } from './workFiles';

/**
 * The room as one list: a section's name, and its projects under it, each opening into its form. A project is taken
 * by its handle (or moved with the arrow keys) and put elsewhere, in its own section or in another. While something
 * is looked for, nothing can be moved.
 */
export function ProjectRows({ room, groups, pictureAt, open, setOpen, wrong, updating, mark, move, onAdd, onSections, onRoom, onUpdate, form }: {
  room: WorkRoom; groups: Sections; pictureAt: (address: string) => string; open: string | null; setOpen: (slug: string | null) => void; wrong: Map<string, string[]>; updating: string | null; mark: (slug: string) => string | null;
  move: (from: number, to: number) => void; onAdd: () => void; onSections: () => void; onRoom: () => void; onUpdate: () => void; form: ReactNode;
}) {
  const [words, setWords] = useState('');
  const asked = words.trim().toLowerCase(), all = lines(room), projects = new Map(groups.flatMap((group) => group.projects.map((project) => [project.slug, project] as const)));
  const fits = (slug: string) => { const it = projects.get(slug); return !!it && (!asked || [it.title, it.description, it.slug, it.group, ...it.tech].join(' ').toLowerCase().includes(asked)); };
  const { list, handle } = useReorder(all.length, move), count = [...projects.keys()].filter(fits).length;
  return (
    <>
      <div className="room-line books-top">
        <button type="button" className="desk-main" onClick={onAdd}>Add a project</button>
        <input className="desk-find" type="search" value={words} onChange={(event) => setWords(event.target.value)} placeholder="Find a project" aria-label="Find a project" />
      </div>
      <div className="room-line">
        <button type="button" className="desk-plain" onClick={onRoom}>The page itself</button>
        <button type="button" className="desk-plain" onClick={onSections}>The sections</button>
        <button type="button" className="desk-plain" disabled={!!updating} onClick={onUpdate}>{updating ? 'Asking GitHub: ' + updating : 'Bring all up to date from GitHub'}</button>
      </div>
      {asked && <p className="desk-hint" role="status">{count === 1 ? 'One project' : count ? count + ' projects' : 'No such project on the page. Is it a new one? Add it'}.</p>}
      <ol ref={list} className="room-stops books-rows">
        {all.map(({ id, slug }, at) => {
          if (!slug) { const { name, colour, projects: its } = room.sections.find((section) => section.id === id)!; return !asked && <li key={'section ' + id} className="project-section"><h2 dir="auto"><i className="section-dot" style={{ background: colour }} />{name || 'No name yet'}</h2>{!its.length && <span className="desk-hint">Nothing in it yet</span>}</li>; }
          const project = projects.get(slug), isOpen = open === slug, said = mark(slug);
          if (!project || !(fits(slug) || isOpen)) return null;
          return (
            // (The open one keeps its place when it gets another address, and whoever is writing in it, theirs.)
            <li key={isOpen ? ' open' : slug} className="room-card" data-open={isOpen || undefined}>
              <h2>
                {!asked && !open && <Handle name={project.title} at={room.sections.find((section) => section.id === id)!.projects.indexOf(slug)} of={room.sections.find((section) => section.id === id)!.projects.length} {...handle(at)} />}
                <button type="button" className="books-one" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : slug)}>
                  <span className="project-thumb">{project.icon ? <img src={pictureAt(project.icon)} alt="" /> : <AppIcon project={project} size={40} />}</span>
                  <span className="books-name"><b dir="auto">{project.title || 'No name yet'}</b><small dir="auto">{project.description}</small></span>
                  {room.cards.includes(slug) && <small className="project-card">On a card</small>}
                  {said && <em>{said}</em>}
                </button>
              </h2>
              {!isOpen && wrong.has(slug) && <p className="room-wrong">{wrong.get(slug)![0]}</p>}
              {isOpen && form}
            </li>
          );
        })}
      </ol>
    </>
  );
}
