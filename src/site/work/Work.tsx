import type { CSSProperties } from 'react';
import '@fontsource-variable/inter/opsz.css';
import { workbench } from '../../content/workbench';
import { projects } from '../../content/house';
import { facts, familySpots, hasShot } from './facts';
import { KeyPad } from './KeyPad';
import { Photo, ProjectPhoto } from './Shot';
import './work.css';

type Item = typeof projects[number];
const bySlug = (slug: string) => projects.find((project) => project.slug === slug);
/** Shown large, in this order; the two after them share a row, then the gallery. Anything new joins the list below. */
const large = ['memory-sequence', 'brutal-tomato', 'assembly-server'];
const pair = ['gitlet', 'typescript-applications'];
const wide = ['frontend-mentor-gallery'];
const staged = [...large, ...pair, ...wide];

function Words({ project, played }: { project: Item; played: boolean }) {
  const fact = facts[project.slug];
  return (
    <div className="stage-words">
      <h2><a href={'/work/' + project.slug}>{project.title}</a></h2>
      <p className="stage-claim">{fact.claim}</p>
      <div className="stage-actions">
        {!played && (project.live && <a className="pill" data-press="hi75-soft" href={project.live} aria-label={`${fact.open}: ${project.title}`}>{fact.open}</a>)}
        <a className="pill pill--quiet" data-press="hi75-soft" href={'/work/' + project.slug} aria-label={'Learn more about ' + project.title}>Learn more</a>
      </div>
    </div>
  );
}

function Stage({ slug, className = '' }: { slug: string; className?: string }) {
  const project = bySlug(slug);
  if (!project) return null;
  return (
    <section className={'stage ' + className} id={slug} data-project={slug}>
      <Words project={project} played={slug === 'memory-sequence'} />
      {slug === 'memory-sequence' ? <KeyPad wide="(max-width: 900px) 100vw, 900px" /> : <ProjectPhoto slug={slug} wide={className ? '(max-width: 800px) 100vw, 50vw' : '(max-width: 1100px) 100vw, 1100px'} />}
    </section>
  );
}

export function Work() {
  const compared = staged.map(bySlug).filter((project): project is Item => !!project);
  const rest = projects.filter((project) => !staged.includes(project.slug) || !hasShot(project.slug));
  const rows: [string, (slug: string) => string][] = [
    ['Written in', (slug) => facts[slug].written], ['Runs', (slug) => facts[slug].runs], ['Made', (slug) => facts[slug].made], ['Why', (slug) => facts[slug].why],
  ];
  return (
    <div className="work">
      <header className="work-top">
        <h1 tabIndex={-1}>Work</h1>
        <p>From the pixels down to the system calls.</p>
      </header>
      <div className="lineup"><div className="lineup-table">
        <Photo name="family" alt="My projects as real objects, side by side: a row of screens, a red timer, a white keypad, a black chip, a chain of steel commits and a blue block of shapes." wide="(max-width: 1600px) 100vw, 1600px" first />
        <ul>
          {compared.map(({ slug, title }) => {
            const [left, top, width, height] = familySpots[slug];
            return <li key={slug} style={{ '--x': left * 100 + '%', '--y': top * 100 + '%', '--w': width * 100 + '%', '--h': height * 100 + '%' } as CSSProperties}><a href={'#' + slug}><span>{title}</span></a></li>;
          })}
        </ul>
      </div></div>

      {large.map((slug) => <Stage key={slug} slug={slug} />)}
      <div className="stage-pair">{pair.map((slug) => <Stage key={slug} slug={slug} className="stage--half" />)}</div>
      {wide.map((slug) => <Stage key={slug} slug={slug} />)}

      <section className="work-section">
        <h2>Side by side</h2>
        <div className="compare" tabIndex={0} role="region" aria-label="The projects compared">
          <table>
            <thead><tr><td />{compared.map((project) => <th key={project.slug} scope="col">{hasShot(project.slug) && <ProjectPhoto slug={project.slug} wide="200px" />}<a href={'/work/' + project.slug}>{project.title}</a></th>)}</tr></thead>
            <tbody>{rows.map(([name, value]) => <tr key={name}><th scope="row">{name}</th>{compared.map((project) => <td key={project.slug}>{value(project.slug)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </section>

      <section className="work-section">
        <h2>Also on the bench</h2>
        <ul className="bench">
          {rest.map((project) => <li key={project.slug}><a href={'/work/' + project.slug}>{project.title}</a><p>{project.description}</p></li>)}
          <li><a href="https://github.com/oovaa/bro/pull/12">Bro</a><p>Open source. My progress bars and output for somebody else’s command-line tool, reviewed and merged.</p></li>
          {workbench.map(([name, , summary, repo]) => <li key={repo}><a href={'https://github.com/HsHs-dev/' + repo}>{name}</a><p>{summary}</p></li>)}
        </ul>
        <p className="work-more"><a href="https://github.com/HsHs-dev?tab=repositories">Everything else is on GitHub</a></p>
      </section>

      <section className="work-end">
        <h2>Yours could be next.</h2>
        <p>I’m looking for a frontend role, remote, in any arrangement.</p>
        <a className="pill pill--big" data-press="hi75-soft" href="/contact">Write me a letter</a>
      </section>
    </div>
  );
}
