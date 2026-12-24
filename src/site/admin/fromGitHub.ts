import { cleanReadme, slugOf } from '../../content/readme';
import { repositoryOf, type ProjectRecord, type Repo, type RepoDetails } from '../../content/workModel';
import { ask } from './desk';
import { fetchPicture, markOf, named, readPicture } from './workPictures';

/** Projects as GitHub knows them (server/repos.ts), made into a record and a page of this site. */
export const myRepos = async () => (await ask<{ repos: Repo[] }>('rooms/work/repos')).repos;
export const detailsOf = (name: string, folder = '') => ask<RepoDetails>(`rooms/work/repo?name=${encodeURIComponent(name)}&folder=${encodeURIComponent(folder)}`);
/** A project's name as somebody would say it: the title of its README, or its own with the dashes gone. */
export function titleOf({ name, readme }: RepoDetails) {
  const heading = /^\s*#\s+(.+?)\s*#*\s*$/m.exec((readme ?? '').split('\n').slice(0, 12).join('\n'))?.[1].replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/<[^>]+>|[*_`]|[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, '').trim();
  if (heading && heading.length <= 40) return heading;
  const plain = name.split('/')[1].replace(/[-_]+/g, ' ').trim();
  return plain[0].toUpperCase() + plain.slice(1);
}
/** What git knows of it. */
export const factsOf = ({ commits, first, last }: RepoDetails): Partial<ProjectRecord> => (commits ? { commits, first, last } : {});

/**
 * Its README as its page, with the pictures it shows. `now` is the page as it is: a picture it has already keeps its
 * address, so that a README that did not change changes nothing. Null if there is nothing in it for a page.
 */
export async function pageFrom(slug: string, title: string, { readme, base, raw }: RepoDetails, now: string | null) {
  const { body, images } = cleanReadme(readme ?? '', { title, base }), pictures: Record<string, string> = {};
  let text = body, some = false, lost = 0;
  for (const image of new Set(images)) {
    const blob = /\.svg$/i.test(image) ? null : await fetchPicture(new URL(image, raw).href).catch(() => { lost++; return null; }), mark = blob && (await markOf(blob)), file = decodeURIComponent(image.split('/').pop()!.replace(/\.\w+$/, ''));
    // (The first ones were brought over without a mark.)
    const plain = file.toLowerCase().replace(/[^a-z0-9]+/g, '-'), had = blob && [...(now ?? '').matchAll(/\]\((\/work\/[^)\s]+)/g)].map(([, src]) => src).find((src) => [plain, `${slugOf(file)}-${mark}`].includes(src.split('/').pop()!.replace(/\.\w+$/, '')) && src.startsWith(`/work/${slug}/`));
    const ready = blob && !had ? await readPicture(blob) : null, saved = had ? { src: had, files: {} } : ready && named(slug, file, ready, mark!);
    if (saved) { some = true; Object.assign(pictures, saved.files); text = text.replaceAll(`(picture:${image})`, `(${saved.src})`); }
    else text = text.split('\n').filter((line) => !(line.startsWith('![') && line.endsWith(`(picture:${image})`))).join('\n').replace(/\n{3,}/g, '\n\n');
  }
  // One that only says how to run it has nothing for a page.
  return { text: some || text.split(/\s+/).length >= 25 ? text.trim() + '\n' : null, pictures, lost };
}
/** Everything that GitHub has for a project that is on the page already: what git knows, and its README if its page is that. */
export async function broughtUpToDate(slug: string, record: ProjectRecord, now: string | null) {
  const where = repositoryOf(record.source ?? '');
  if (!where) return null;
  const details = await detailsOf(where.name, where.path), page = record.readme ? await pageFrom(slug, record.name, details, now) : null;
  // (Pictures that did not arrive are no reason to take them off the page.)
  return { facts: factsOf(details), page: page && !page.lost ? page : null };
}
