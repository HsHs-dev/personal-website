import { useEffect, useRef, useState } from 'react';
import '@fontsource-variable/inter/opsz.css';
import { projects, workBuilding, workGroups } from '../../content/house';
import { AppIcon } from './AppIcon';
import { Drawing } from './Figure';
import { Glass } from './Glass';
import { anchorOf, pages } from './pages';
import { Rows } from './Rows';
import './work.css';

const featured = projects.filter((project) => pages[project.slug]?.featured).sort((a, b) => pages[a.slug].featured! - pages[b.slug].featured!);

/** The sections, always one tap away. The one being read lies under a drop of glass, which flows to the next. */
function Sections() {
  const [here, setHere] = useState<string | null>(null);
  const strip = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLElement>(null);
  // Where a tap is taking the page. Until it gets there, the sections flying past are not marked.
  const aim = useRef<string | null>(null);
  useEffect(() => {
    const sections = workGroups.map((group) => document.getElementById(anchorOf(group.name))!);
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
  }, []);

  useEffect(() => {
    const view = strip.current!, glass = drop.current!, row = glass.parentElement!;
    const link = row.querySelector<HTMLElement>('[aria-current]');
    const place = (moving: boolean) => {
      if (!link) { glass.removeAttribute('data-on'); return; }
      const left = link.offsetLeft, right = row.clientWidth - left - link.offsetWidth;
      const from = parseFloat(glass.style.left);
      // It appears in place, and moves only from somewhere to somewhere else.
      if (moving && glass.dataset.on !== undefined && from !== left) glass.dataset.going = left > from ? 'right' : 'left';
      else glass.removeAttribute('data-going');
      glass.style.left = left + 'px';
      glass.style.right = right + 'px';
      glass.dataset.on = '';
    };
    place(true);
    // On a narrow screen the strip slides, and keeps the marked one in sight.
    view.scrollTo({ left: link ? link.offsetLeft - view.clientWidth / 2 + link.offsetWidth / 2 : 0, behavior: 'smooth' });
    // The type arriving changes every width.
    const width = row.clientWidth;
    const resized = new ResizeObserver(() => { if (row.clientWidth !== width) place(false); });
    resized.observe(row);
    return () => resized.disconnect();
  }, [here]);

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
      <div className="work-bar-strip" ref={strip}>
        <div className="work-bar-row">
          <i className="work-bar-drop" ref={drop} aria-hidden="true" />
          {workGroups.map((group) => { const id = anchorOf(group.name); return <a key={id} href={'#' + id} onClick={() => go(id)} aria-current={here === id ? 'true' : undefined}>{group.name}</a>; })}
        </div>
      </div>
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
