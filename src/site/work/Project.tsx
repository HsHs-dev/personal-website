import { useEffect, useRef, useState } from 'react';
import '@fontsource-variable/inter/opsz.css';
import { workGroups, type Project as Item } from '../../content/house';
import { Markdown } from '../Markdown';
import { AppIcon } from './AppIcon';
import { Figure } from './Figure';
import { Glass } from './Glass';
import { anchorOf, pages, span } from './pages';
import { Rows } from './Rows';
import './work.css';

/** The way back to the room. Once the name has scrolled away, it brings the name and the main button along. */
function ProductBar({ project, heading }: { project: Item; heading: React.RefObject<HTMLHeadingElement | null> }) {
  const [past, setPast] = useState(false);
  useEffect(() => {
    if (!heading.current) return;
    const seen = new IntersectionObserver((news) => setPast(!news.at(-1)!.isIntersecting));
    seen.observe(heading.current);
    return () => seen.disconnect();
  }, [heading]);
  return (
    <div className={'work-bar' + (past ? ' work-bar--glass work-bar--named' : '')}>
      {past && <Glass />}
      <a href="/work">All work</a>
      {past && <span aria-hidden="true">{project.title}</span>}
      {past && <a className="pill" data-press="hi75-soft" href={project.live ?? project.source} aria-label={`${project.live ? project.open ?? 'Open' : 'Source of'} ${project.title}`}>{project.live ? project.open ?? 'Open' : 'Source'}</a>}
    </div>
  );
}

export function Project({ project }: { project: Item }) {
  const { slug, title, description, group, tech, live, open, source, first, last, commits } = project;
  const heading = useRef<HTMLHeadingElement>(null);
  const others = workGroups.find((g) => g.name === group)!.projects.filter((p) => p.slug !== slug);
  const facts: [string, React.ReactNode][] = [['Written in', tech.join(', ')]];
  if (first && last) facts.push(['Made', span(first, last)]);
  if (commits && commits > 1) facts.push(['Commits', commits]);
  facts.push(['Part of', <a key="g" href={'/work#' + anchorOf(group)}>{group}</a>]);
  return (
    <article className="work product">
      <ProductBar project={project} heading={heading} />
      <header className="product-top">
        <AppIcon slug={slug} title={title} group={group} size={128} />
        <div>
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          <p>{description}</p>
          <div className="product-actions">
            {live && <a className="pill" data-press="hi75-soft" href={live}>{open ?? 'Open'}</a>}
            <a className={'pill' + (live ? ' pill--quiet' : '')} data-press="hi75-soft" href={source}>Source</a>
          </div>
        </div>
      </header>
      <dl className="product-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      {pages[slug] && <Markdown className="product-text" blocks={pages[slug].blocks} picture={(block) => <Figure block={block} project={project} />} />}
      {others.length > 0 && <section className="group product-more"><header><h2>More in {group}</h2></header><Rows projects={others.slice(0, 6)} /></section>}
    </article>
  );
}
