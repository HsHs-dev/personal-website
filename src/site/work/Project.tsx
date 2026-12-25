import { useEffect, useRef, useState } from 'react';
import '../../fonts/inter-opsz.css';
import { garden, workGroups, type Project as Item } from '../../content/house';
import type { Block } from '../../content/markdown';
import type { Sections } from '../../content/workModel';
import { Markdown } from '../Markdown';
import { AppIcon } from './AppIcon';
import { Back } from './Back';
import { Figure } from './Figure';
import { Glass } from './Glass';
import { pages, span } from './pages';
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
      <a className="pill pill--quiet work-back" data-press="hi75-soft" href="/work"><Back />All work</a>
      {past && <span aria-hidden="true">{project.title}</span>}
      {past && <a className="pill" data-press="hi75-soft" href={project.live ?? project.source} aria-label={`${project.live ? project.open ?? 'Open' : 'Source of'} ${project.title}`}>{project.live ? project.open ?? 'Open' : 'Source'}</a>}
    </div>
  );
}

export function Project({ project, groups = workGroups, blocks = pages[project.slug] }: { project: Item; groups?: Sections; blocks?: Block[] }) {
  const { slug, title, description, group, section, tech, live, open, source, first, last, commits, result } = project;
  const heading = useRef<HTMLHeadingElement>(null);
  const others = groups.find(({ id }) => id === section)!.projects.filter((p) => p.slug !== slug);
  const facts: [string, React.ReactNode][] = tech.length ? [['Written in', tech.join(', ')]] : [];
  if (first && last) facts.push(['Made', span(first, last)]);
  if (result) facts.push(['Result', <span key="r" dir="auto">{result}</span>]);
  else if (commits && commits > 1) facts.push(['Commits', commits]);
  facts.push(['Part of', <a key="g" href={'/work#' + section}>{group}</a>]);
  return (
    <article className="work product">
      <ProductBar project={project} heading={heading} />
      <header className="product-top">
        <AppIcon project={project} size={128} />
        <div>
          <h1 ref={heading} tabIndex={-1}>{title}</h1>
          <p>{description}</p>
          <div className="product-actions">
            {live && <a className="pill" data-press="hi75-soft" href={live}>{open ?? 'Open'}</a>}
            {source && <a className={'pill' + (live ? ' pill--quiet' : '')} data-press="hi75-soft" href={source}>Source</a>}
          </div>
        </div>
      </header>
      <dl className="product-facts">{facts.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
      {blocks && <Markdown className="product-text" blocks={blocks} links={{ resolve: garden.resolve }} picture={(block) => <Figure block={block} project={project} />} />}
      {others.length > 0 && <section className="group product-more"><header><h2>More in {group}</h2></header><Rows projects={others.slice(0, 6)} /></section>}
    </article>
  );
}
