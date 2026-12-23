import type { Project } from '../../content/house';
import { AppIcon } from './AppIcon';

/** Projects as a list of apps: an icon, a name, one line, and a way straight in where there is one. */
export function Rows({ projects }: { projects: Project[] }) {
  return (
    <ul className="apps">
      {projects.map((project) => (
        <li key={project.slug}>
          <AppIcon slug={project.slug} title={project.title} group={project.group} />
          <div>
            <h3><a href={project.page ? '/work/' + project.slug : project.source}>{project.title}</a></h3>
            <p>{project.description}</p>
          </div>
          {project.live && <a className="pill pill--quiet pill--small" data-press="hi75-soft" href={project.live} aria-label={`${project.open ?? 'Open'} ${project.title}`}>{project.open ?? 'Open'}</a>}
        </li>
      ))}
    </ul>
  );
}
