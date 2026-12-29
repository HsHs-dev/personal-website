import { useEffect, useRef, useState } from 'react';
import '../../fonts/inter-opsz.css';
import { cvFile, workGroups, workRoom } from '../../content/house';
import { wayTo, type Sections as Groups, type WorkRoom } from '../../content/workModel';
import { preloadThings, touch } from '../sound';
import { AppIcon } from './AppIcon';
import { CardArt } from './Figure';
import { Glass } from './Glass';
import { GlassStrip } from './GlassStrip';
import { Rows } from './Rows';
import './work.css';

/** The sections, always one tap away. The one being read lies under a drop of glass, which flows to the next. */
function Sections({ groups }: { groups: Groups }) {
  const [here, setHere] = useState<string | null>(null);
  // Where a tap is taking the page. Until it gets there, the sections flying past are not marked.
  const aim = useRef<string | null>(null);
  useEffect(() => {
    const sections = groups.map((group) => document.getElementById(group.id)!);
    let frame = 0, still = 0;
    const look = () => {
      frame = 0;
      if (aim.current) return;
      setHere(sections.filter((section) => section.getBoundingClientRect().top < 200).at(-1)?.id ?? null);
    };
    // Where it was going, it stays marked until the page is moved by hand. Stopped anywhere else, it looks again.
    const arrive = () => {
      const top = aim.current ? document.getElementById(aim.current)!.getBoundingClientRect().top : Infinity;
      const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      aim.current = null;
      if (top < -100 || (top > 100 && !end)) look();
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(look);
      if (!aim.current) return;
      window.clearTimeout(still);
      still = window.setTimeout(arrive, 160);
    };
    // Taking hold of the page again ends the journey.
    const take = () => { aim.current = null; };
    look();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('wheel', take, { passive: true });
    addEventListener('touchmove', take, { passive: true });
    return () => { removeEventListener('scroll', onScroll); removeEventListener('wheel', take); removeEventListener('touchmove', take); cancelAnimationFrame(frame); window.clearTimeout(still); };
  }, [groups]);


  useEffect(preloadThings, []);
  function go(id: string) {
    // Already there: nothing will scroll, so there is nothing to wait for.
    const section = document.getElementById(id)!;
    const end = document.documentElement.scrollHeight - innerHeight;
    const to = Math.min(end, section.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(section).scrollMarginTop) || 0));
    aim.current = Math.abs(to - scrollY) > 2 ? id : null;
    setHere(id);
  }
  return (
    <nav className="work-bar work-bar--glass work-bar--sections" aria-label="Sections">
      <Glass />
      <GlassStrip marked={here}>
        {groups.map((group) => { const id = group.id; return <a key={id} href={'#' + id} onClick={() => { touch('glass'); go(id); }} aria-current={here === id ? 'true' : undefined}>{group.name}</a>; })}
      </GlassStrip>
    </nav>
  );
}

export function Work({ room = workRoom, groups = workGroups }: { room?: WorkRoom; groups?: Groups }) {
  const all = groups.flatMap(({ projects }) => projects), cards = room.cards.flatMap((slug) => all.find((project) => project.slug === slug) ?? []);
  // Arriving from a project's page at its section (/work#systems); coming back to it, it is found as it was left.
  useEffect(() => { if (location.hash && history.state?.scroll === undefined) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }); }, []);
  return (
    <div className="work">
      <Sections groups={groups} />
      <header className="work-top">
        <h1 tabIndex={-1}>Work</h1>
        <div>
          <p dir="auto">{room.lead}</p>
          {/* (The end's own line, said here too: most people never get down there.) */}
          {room.end.line && <p className="work-top-role" dir="auto">{room.end.line}</p>}
          <div className="work-top-cv"><a className="pill" data-press="hi75-soft" href="/cv">See my CV</a><a className="pill pill--quiet" data-press="hi75-soft" href="/cv.pdf" download={cvFile}>Download PDF</a><a className="pill pill--quiet" data-press="hi75-soft" href="/contact">Write to me</a></div>
        </div>
      </header>

      {cards.length > 0 && <section className="cards" aria-label="Start here">
        {cards.map((project) => (
          <article key={project.slug} className="card">
            <header>
              <AppIcon project={project} size={56} />
              <div><h2><a href={wayTo(project)}>{project.title}</a></h2><p>{project.description}</p></div>
            </header>
            <CardArt project={project} />
          </article>
        ))}
      </section>}

      {groups.map((group) => (
        <section key={group.id} className="group" id={group.id}>
          <header><h2>{group.name}</h2><p>{group.line}</p></header>
          {group.projects.length > 0 && <Rows projects={group.projects} />}
          {group.courses.length > 0 && <p className="courses">Studied in {group.courses.map((course, i) => <span key={course.href}>{i > 0 && (i === group.courses.length - 1 ? ' and ' : ', ')}<a href={course.href}>{course.name}</a></span>)}.</p>}
        </section>
      ))}

      {room.building && <section className="group group--next"><header><h2>Being built</h2><p>{room.building}</p></header></section>}

      <section className="work-end">
        <h2>{room.end.title}</h2>
        <p>{room.end.line}</p>
        <div className="work-end-actions"><a className="pill pill--big" data-press="hi75-soft" href="/cv">See my CV</a><a className="pill pill--big pill--quiet" data-press="hi75-soft" href="/contact">Write me a letter</a></div>
      </section>
    </div>
  );
}
