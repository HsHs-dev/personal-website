/**
 * npm run projects: brings my projects over from GitHub.
 *
 * The list is my GitHub profile README (HsHs-dev/HsHs-dev): its headings under "Explore by domain" are
 * the Work room's sections, and each row of their tables is a project. A project's page is its own
 * README, with the parts only a developer at a terminal needs (installing, building, the licence)
 * left on GitHub. So a new project is: write its README, add its row to the profile, run this.
 *
 *   content/work.json            the list, its links, and what git knows (dates, commits). Always rewritten.
 *   content/projects/<slug>.md   a project's page. Written from its README while its header says
 *                                "readme: true"; take that line out and the page is yours to write.
 *                                "page: false" gives it no page: its row leads to GitHub instead.
 *   public/work/<slug>/          the README's pictures, as WebP (a GIF gets a still as well).
 *
 * `npm run projects -- --from <folder>` reads clones that are already in <folder> instead of GitHub.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join, posix } from 'node:path';
import { cleanReadme, parseProfile, slugOf } from './readme.mjs';

const OWNER = 'HsHs-dev';
/** Addresses that were public before this list existed. */
const SLUGS = { 'x86-64-webserver': 'assembly-server' };
const cache = '.tmp/repos';
const from = process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from') + 1] : null;

process.once('uncaughtExceptionMonitor', () => console.error('It stopped before the end. Run it again: it starts over, and whatever is half done is put right.\n'));

// (What git says when it fails becomes part of the error.)
const git = (repo, ...args) => execFileSync('git', ['-C', repo, ...args], { maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });
/** The repository on this computer: its history, and its files only as they are asked for. */
async function clone(name) {
  const local = join(from ?? cache, name);
  if (from && existsSync(local)) return local;
  const url = `https://github.com/${OWNER}/${name}.git`;
  if (existsSync(local)) execFileSync('git', ['-C', local, 'fetch', '-q', 'origin', '+HEAD:refs/heads/latest'], { stdio: 'pipe' });
  else {
    await mkdir(cache, { recursive: true });
    execFileSync('git', ['clone', '-q', '--filter=blob:none', '--no-checkout', url, local], { stdio: 'pipe', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
    execFileSync('git', ['-C', local, 'branch', '-f', 'latest', 'HEAD'], { stdio: 'pipe' });
  }
  return local;
}
const tip = (repo) => { try { git(repo, 'rev-parse', '--verify', 'latest'); return 'latest'; } catch { return 'HEAD'; } };
/**
 * A file of the repository, or null when it has none there. Its list of files is on this computer, so that
 * is known for certain; any other trouble (GitHub cannot be reached for the file itself) stops everything.
 * (A picture from outside the repository is not there either.)
 */
const show = (repo, path) => (!path.startsWith('../') && git(repo, 'ls-tree', tip(repo), '--', path).length ? git(repo, 'show', `${tip(repo)}:${path}`) : null);

/** README pictures: WebP, no wider than the page needs. A moving one keeps a still, for whoever asks for less motion. */
async function savePicture(bytes, slug, name) {
  const sharp = (await import('sharp')).default;
  const folder = join('public/work', slug);
  await mkdir(folder, { recursive: true });
  const file = name.split('/').pop().replace(/\.\w+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const { pages = 1, width, height, pageHeight = height } = await sharp(bytes).metadata();
  const fit = { width: Math.min(width, 1600), withoutEnlargement: true };
  await sharp(bytes).resize(fit).webp({ quality: 84 }).toFile(join(folder, file + '.webp'));
  if (pages > 1) await sharp(bytes, { animated: true, limitInputPixels: false }).resize({ width: Math.min(width, 640), withoutEnlargement: true }).webp({ quality: 60, effort: 5 }).toFile(join(folder, file + '-moving.webp'));
  return { src: `/work/${slug}/${file}.webp`, width: Math.min(width, 1600), height: Math.round(pageHeight * Math.min(1, 1600 / width)), ...(pages > 1 && { moving: true }) };
}

const profile = await clone(OWNER);
const { groups, building } = parseProfile(show(profile, 'README.md').toString());
const work = { groups: [], building, projects: {}, pictures: {} };
await mkdir('content/projects', { recursive: true });

for (const group of groups) {
  const slugs = [];
  for (const row of group.projects) {
    const [, owner, name, path = ''] = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)(?:\/tree\/[\w.-]+\/(.+))?$/.exec(row.source) ?? [];
    const slug = SLUGS[name] ?? slugOf(row.name);
    if (!slug) throw new Error(`“${row.name}” has no Latin letters or digits to make an address of: give it one in SLUGS`);
    slugs.push(slug);
    const project = work.projects[slug] = { ...row };
    const page = `content/projects/${slug}.md`;
    const existing = existsSync(page) ? (await readFile(page, 'utf8')).replaceAll('\r\n', '\n') : null; // (as git may hand it out on Windows)
    const mine = existing !== null && !/^---\n[\s\S]*?^readme: true$[\s\S]*?^---$/m.test(existing);
    if (owner === OWNER) {
      const repo = await clone(name);
      const log = git(repo, 'log', '--format=%an\t%as', tip(repo), ...(path ? ['--', path] : [])).toString().trim().split('\n').filter((line) => line && !line.includes('[bot]')).map((line) => line.split('\t')[1]).sort();
      if (log.length) Object.assign(project, { commits: log.length, first: log[0], last: log.at(-1) });
      if (!mine) {
        const readme = show(repo, posix.join(path, 'README.md'))?.toString() ?? '';
        const { body, images } = cleanReadme(readme, { title: row.name, base: `https://github.com/${OWNER}/${name}/blob/HEAD/${path ? path + '/' : ''}` });
        // Everything is read before anything is taken away.
        const files = new Map(images.map((image) => [image, show(repo, posix.join(path, decodeURI(image)))]));
        await rm(join('public/work', slug), { recursive: true, force: true });
        let text = body;
        for (const image of images) {
          const bytes = files.get(image);
          const saved = bytes && !/\.svg$/i.test(image) ? await savePicture(bytes, slug, image).catch(() => null) : null;
          if (saved) { work.pictures[saved.src] = saved; text = text.replaceAll(`(picture:${image})`, `(${saved.src})`); }
          else text = text.replace(new RegExp(`!\\[[^\\]]*\\]\\(picture:${image.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\)\\n*`, 'g'), '');
        }
        // A README that only says how to run it has nothing for a page: its row links to GitHub.
        if (text.split(/\s+/).length >= 25 || work.pictures[Object.keys(work.pictures).find((src) => src.startsWith(`/work/${slug}/`))]) await writeFile(page, `---\nreadme: true\n---\n\n${text.trim()}\n`);
        else if (existing !== null) await rm(page);
      }
    }
    if (mine) {
      // A page of my own may still borrow pictures from the README: ![…](readme:triangle.gif)
      const repo = owner === OWNER ? await clone(name) : null;
      let text = existing;
      for (const [, image] of existing.matchAll(/\]\(readme:([^)\s]+)\)/g)) {
        const bytes = repo && show(repo, posix.join(path, image));
        if (!bytes) throw new Error(`${page}: there is no ${image} in ${name}`);
        const saved = await savePicture(bytes, slug, image);
        work.pictures[saved.src] = saved;
        text = text.replaceAll(`(readme:${image})`, `(${saved.src})`);
      }
      if (text !== existing) await writeFile(page, text);
      // Pictures it already has keep their sizes.
      const sharp = (await import('sharp')).default;
      for (const [, src] of text.matchAll(/!\[[^\]]*\]\((\/work\/[^)\s]+)/g)) if (!work.pictures[src]) {
        const { width, height } = await sharp(join('public', src)).metadata();
        work.pictures[src] = { src, width, height, ...(existsSync(join('public', src.replace(/\.webp$/, '-moving.webp'))) && { moving: true }) };
      }
    }
    project.page = existsSync(page) && !/^page: false$/m.test(await readFile(page, 'utf8'));
    console.log(`${(!project.page ? 'row' : mine ? 'yours' : 'README').padEnd(7)} ${slug}`);
  }
  work.groups.push({ name: group.name, line: group.line, projects: slugs, courses: group.courses });
}

await writeFile('content/work.json', JSON.stringify(work, null, 2) + '\n');
const listed = new Set(Object.keys(work.projects));
for (const file of await readdir('content/projects')) if (file.endsWith('.md') && !listed.has(file.slice(0, -3))) console.warn(`content/projects/${file} is not in the profile README any more: it has no page.`);
