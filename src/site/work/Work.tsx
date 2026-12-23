import { useEffect, useRef, useState } from 'react';
import '@fontsource-variable/inter/opsz.css';
import { projects, workBuilding, workGroups } from '../../content/house';
import { AppIcon } from './AppIcon';
import { Drawing } from './Figure';
import { anchorOf, pages } from './pages';
import { Rows } from './Rows';
import './work.css';

const featured = projects.filter((project) => pages[project.slug]?.featured).sort((a, b) => pages[a.slug].featured! - pages[b.slug].featured!);

/** The sections, always one tap away. The one being read is marked. */
function Sections() {
  const [here, setHere] = useState<string | null>(null);
  const bar = useRef<HTMLElement>(null);
  useEffect(() => {
    const sections = workGroups.map((group) => document.getElementById(anchorOf(group.name))!);
    let frame = 0;
    const look = () => {
      frame = 0;
      const past = sections.filter((section) => section.getBoundingClientRect().top < innerHeight * 0.4);
      setHere(past.at(-1)?.id ?? null);
    };
    const onScroll = () => { frame ||= requestAnimationFrame(look); };
    look();
    addEventListener('scroll', onScroll, { passive: true });
    return () => { removeEventListener('scroll', onScroll); cancelAnimationFrame(frame); };
  }, []);
  // On a narrow screen the bar slides, and keeps the marked one in sight.
  useEffect(() => {
    const strip = bar.current, link = strip?.querySelector<HTMLElement>('[aria-current]');
    strip?.scrollTo({ left: link ? link.offsetLeft - strip.clientWidth / 2 + link.offsetWidth / 2 : 0, behavior: 'smooth' });
  }, [here]);
  return (
    <nav className="work-bar work-bar--sections" aria-label="Sections" ref={bar}>
      {workGroups.map((group) => { const id = anchorOf(group.name); return <a key={id} href={'#' + id} aria-current={here === id ? 'true' : undefined}>{group.name}</a>; })}
    </nav>
  );
}

export function Work() {
  // Arriving from a project's page at its section (/work#systems).
  useEffect(() => { if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' }); }, []);
  return (
    <div className="work">
      <Sections />
      <header className="work-top">
        <h1 tabIndex={-1}>Work</h1>
        <p>From the pixels down to the system calls.</p>
      </header>

      <section className="cards" aria-label="Start here">
        {featured.map((project) => (
          <article key={project.slug} className="card">
            <header>
              <AppIcon slug={project.slug} title={project.title} group={project.group} size={56} />
              <div><h2><a href={'/work/' + project.slug}>{project.title}</a></h2><p>{project.description}</p></div>
            </header>
            <Drawing name={pages[project.slug].card!} />
          </article>
        ))}
      </section>

      {workGroups.map((group) => (
        <section key={group.name} className="group" id={anchorOf(group.name)}>
          <header><h2>{group.name}</h2><p>{group.line}</p></header>
          <Rows projects={group.projects} />
          {group.courses.length > 0 && <p className="courses">Studied in {group.courses.map((course, i) => <span key={course.href}>{i > 0 && (i === group.courses.length - 1 ? ' and ' : ', ')}<a href={course.href}>{course.name}</a></span>)}.</p>}
        </section>
      ))}

      {workBuilding && <section className="group group--next"><header><h2>Being built</h2><p>{workBuilding}</p></header></section>}

      <section className="work-end">
        <h2>Yours could be next.</h2>
        <p>I’m looking for a frontend role, remote, in any arrangement.</p>
        <a className="pill pill--big" data-press="hi75-soft" href="/contact">Write me a letter</a>
      </section>
    </div>
  );
}
