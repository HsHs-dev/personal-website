/**
 * The Work room's files, and the rules they keep: a record for each project (content/projects/<project>.json), its
 * page beside it if it has one (<project>.md), and the room itself: its sections, what is in each, and its words
 * (content/work.json). The site, the back office's form, the server and the commands all read them here.
 */
export type Course = { name: string; href: string };
export type Section = {
  /** Its address on the page (/work#systems). It stays the same when the section gets another name. */ id: string;
  name: string; line: string;
  /** The ground of an icon that nobody drew. */ colour: string;
  /** Its projects, in order, by address. */ projects: string[];
  courses: Course[];
};
export type WorkRoom = {
  /** Under the title. */ lead: string;
  /** The projects on the large cards at the top, in order. */ cards: string[];
  sections: Section[];
  /** What is being built now; nothing, if nothing is. */ building: string;
  end: { title: string; line: string };
};
export type ProjectRecord = {
  name: string; line: string; tech: string[];
  /** Where its code is. Not everything has code that can be shown: then it runs somewhere. */ source?: string;
  /** Where it runs, and the word on that button. */ live?: string; open?: string;
  commits?: number; /** The days of the first commit and the last. */ first?: string; last?: string;
  /** What came of it, in a few words: shown on its page in place of the commits. */ result?: string;
  /** What is on its large card: a drawing of the site's (figure:notes), or a picture. */ card?: string;
  /** A picture as its icon, instead of the drawn one or its first letter. */ icon?: string;
  /** A picture of it running: before it is started on its page, and where its link is shared. */ still?: string;
  /** Its page is its README on GitHub, and is brought up to date with it. */ readme?: boolean;
};
const KEYS = ['name', 'line', 'tech', 'source', 'live', 'open', 'commits', 'first', 'last', 'result', 'card', 'icon', 'still', 'readme'];
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** (Two folders beside the projects' own hold what the site's drawings need.) */
export const isProjectAddress = (slug: string) => SLUG.test(slug) && slug.length <= 80 && !['challenges', 'keypad'].includes(slug);
const said = (value: unknown) => typeof value === 'string' && value.trim().length > 0;
const isLink = (value: unknown) => typeof value === 'string' && /^https:\/\/[^\s"<>\\]+$/.test(value) && URL.canParse(value);
const PICTURE = /^\/(?:work\/[a-z0-9-]+|project-images)\/[\w.-]+\.(webp|png|jpe?g|gif)$/;

/** What is wrong with a project's record, in words. `figures`: the drawings there are, where that is known. */
export function projectFaults(project: ProjectRecord, figures?: string[]): string[] {
  if (!project || typeof project !== 'object' || Array.isArray(project)) return ['It is no record of a project'];
  const faults: string[] = [], day = (value: unknown) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
  if (!said(project.name)) faults.push('It needs a name');
  if (!said(project.line)) faults.push('It needs a line that says what it is');
  if (!Array.isArray(project.tech) || !project.tech.every(said)) faults.push('What it is written in is a list of names');
  if (project.source === undefined && project.live === undefined) faults.push('It needs somewhere to look: its source, or where it runs');
  if (project.source !== undefined && !isLink(project.source)) faults.push('Its source is a link that begins with https://');
  if (project.live !== undefined && !isLink(project.live)) faults.push('Where it runs is a link that begins with https://');
  if (project.open !== undefined && !said(project.open)) faults.push('The word on its button is empty');
  if (project.commits !== undefined && !(Number.isInteger(project.commits) && project.commits > 0)) faults.push('Its commits are a whole number');
  if ((project.first !== undefined && !day(project.first)) || (project.last !== undefined && !day(project.last)) || !project.first !== !project.last) faults.push('It was made from one day to another');
  else if (project.first && project.first > project.last!) faults.push('It ends before it begins');
  if (project.result !== undefined && !(said(project.result) && project.result.length <= 60)) faults.push('Its result is a few words, 60 letters at most');
  const figure = /^figure:([\w-]+)$/.exec(project.card ?? '')?.[1];
  if (project.card !== undefined && !PICTURE.test(project.card) && (!figure || (figures && !figures.includes(figure)))) faults.push('Its card is a drawing there is, or a picture');
  for (const [key, what] of [['icon', 'icon'], ['still', 'picture of it running']] as const) if (project[key] !== undefined && !PICTURE.test(project[key])) faults.push(`Its ${what} is a picture`);
  if (project.readme !== undefined && project.readme !== true) faults.push('“readme” is true, or not there');
  for (const key of Object.keys(project)) if (!KEYS.includes(key)) faults.push(`It has a “${key}”, which means nothing here`);
  return faults;
}
/** What is wrong with the room, in words. `there`: every project there is. */
export function workFaults(room: WorkRoom, there: string[]): string[] {
  if (!room || !Array.isArray(room.sections) || !room.sections.length || !Array.isArray(room.cards)) return ['The Work room needs its sections'];
  const faults: string[] = [], ids = room.sections.map(({ id }) => id), listed = room.sections.flatMap(({ projects }) => projects ?? []);
  if (!said(room.lead)) faults.push('The line under the title is empty');
  if (!said(room.end?.title) || !said(room.end?.line)) faults.push('The end of the page has no words');
  if (typeof room.building !== 'string') faults.push('What is being built is words');
  if (new Set(ids).size < ids.length || !ids.every((id) => SLUG.test(id))) faults.push('Every section needs an id of its own, in small letters');
  for (const section of room.sections) {
    const called = section.name || section.id;
    if (!said(section.name)) faults.push('A section has no name');
    if (!said(section.line)) faults.push(`${called} needs a line`);
    if (!/^#[0-9a-f]{6}$/i.test(section.colour)) faults.push(`${called} needs a colour such as #3d6fd0`);
    if (!Array.isArray(section.projects) || !Array.isArray(section.courses)) faults.push(`${called} needs its list of projects, and of courses`);
    else if (!section.courses.every((course) => said(course.name) && isLink(course.href))) faults.push(`${called}: a course is a name and a link that begins with https://`);
  }
  for (const slug of new Set(listed)) if (!there.includes(slug)) faults.push(`There is no project ${slug}`);
  for (const slug of there) if (!listed.includes(slug)) faults.push(`${slug} is in no section`);
  if (new Set(listed).size < listed.length) faults.push('A project is in two places');
  if (room.cards.some((slug) => !there.includes(slug))) faults.push('A card is of a project that is not there');
  return faults;
}

/** A project as the site shows it. */
export type Project = Omit<ProjectRecord, 'name' | 'line' | 'readme'> & { slug: string; title: string; description: string; /** Its section: what it is called, its address, its colour. */ group: string; section: string; colour: string; /** It has a page here. Without one, its name leads to its source. */ page: boolean };
/** The sections with their projects in them, in order. (One that is listed but not there is passed over: the check says so.) */
export const assembled = (room: WorkRoom, records: Record<string, ProjectRecord | undefined>, hasPage: (slug: string) => boolean) => room.sections.map((section) => ({
  ...section,
  projects: section.projects.flatMap((slug): Project[] => {
    const record = records[slug];
    if (!record) return [];
    const { name, line, readme, ...rest } = record;
    void readme;
    return [{ slug, title: name, description: line, group: section.name, section: section.id, colour: section.colour, page: hasPage(slug), ...rest }];
  }),
}));
export type Sections = ReturnType<typeof assembled>;
/** Where a project's name leads: to its page, or else to its source, or to where it runs. */
export const wayTo = ({ slug, page, source, live }: Project) => (page ? '/work/' + slug : source ?? live!);

/** The pictures of its own that a project asks for, by name (<project>/<file>): on its page, its card, its icon. */
export const picturesOfProject = (record: ProjectRecord | null, page: string | null) => [...new Set([record?.card, record?.icon, record?.still, ...[...(page ?? '').matchAll(/^!\[[^\]\n]*\]\((\/work\/[^)\s]+)/gm)].map(([, src]) => src)].flatMap((path) => (path?.startsWith('/work/') ? [path.slice('/work/'.length)] : [])))];
/** The recording that belongs to a picture, if it has one: the same name, and "-moving". */
export const movingOf = (name: string) => name.replace(/\.\w+$/, '-moving');
/** The repository a source is of, and the folder in it. */
export const repositoryOf = (source: string) => { const [, name, path = ''] = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+?)(?:\.git)?\/?(?:tree\/[\w.-]+\/(.+?))?\/?$/.exec(source) ?? []; return name ? { name, path } : null; };

/** A project of mine as GitHub lists it, and what one of them says of itself (server/repos.ts reads them for the desk). */
export type Repo = { name: string; about: string; language: string | null; pushed: number; home: string; fork: boolean; archived: boolean };
export type RepoDetails = Omit<Repo, 'pushed' | 'fork' | 'archived' | 'language'> & { languages: string[]; commits?: number; first?: string; last?: string; readme: string | null; /** Where its README lies, for its links and pictures. */ base: string; raw: string };
