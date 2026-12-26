import { entries, garden, projects, rooms } from './house';
import { lettersOf } from './gardenModel';
import { me } from './me';
import { cardFor } from './share';

export const origin = 'https://hshsdev.pages.dev';
export const site = 'Hassan’s Digital Space';
const home = {
  title: me.name,
  description:
    'I’m ' + me.name + ', a self-taught full-stack developer and medical student. The things I make, the books I read, and the ideas I’m still thinking through.',
};
/** What a search result is headed with, where the page's own name says too little by itself. */
const titles: Record<string, string> = { '/about': 'About ' + me.name, '/cv': me.name + '’s CV', '/now': 'What I’m doing now', '/uses': 'What’s on my desk' };

const person = { '@type': 'Person', '@id': origin + '/#me', name: me.name, alternateName: me.otherNames, url: origin + '/', image: origin + '/icon-512.png', jobTitle: 'Full-stack developer', sameAs: Object.values(me.links) };
const website = { '@type': 'WebSite', '@id': origin + '/#site', name: site, url: origin + '/', inLanguage: 'en', publisher: { '@id': person['@id'] } };

/** What the page is about, in the words search engines share (https://schema.org). */
function structured(path: string, title: string, description: string, url: string, image: string) {
  const by = { '@id': person['@id'] };
  const project = projects.find((p) => path === '/work/' + p.slug);
  const note = garden.notes.find((n) => path === '/garden/' + n.slug);
  const graph: object[] = [website, person];
  if (path === '/about' || path === '/cv') graph.push({ '@type': 'ProfilePage', '@id': url, url, name: title, description, mainEntity: by });
  if (project) graph.push({ '@type': 'SoftwareSourceCode', '@id': url, url, name: project.title, description, codeRepository: project.source, keywords: project.tech.join(', '), author: by, image, ...(project.first && { dateCreated: project.first }), ...(project.last && { dateModified: project.last }) });
  if (note) graph.push({ '@type': 'BlogPosting', '@id': url, url, headline: note.title, description, datePublished: note.planted, dateModified: note.tended, author: by, image, keywords: note.topics.map((t) => t.name).join(', ') });
  // Where the page is in the house: Hassan’s Digital Space › Work › Gitlet.
  const room = rooms.find((r) => path.startsWith('/' + r.id + '/'));
  if (path) graph.push({ '@type': 'BreadcrumbList', itemListElement: [{ name: site, item: origin + '/' }, ...(room ? [{ name: room.name, item: origin + '/' + room.id + '/' }] : []), { name: title, item: url }].map((item, i) => ({ '@type': 'ListItem', position: i + 1, ...item })) });
  return { '@context': 'https://schema.org', '@graph': graph };
}

export function metadata(path: string, imageOrigin = origin) {
  const entry = path ? entries.find((e) => e.path === path) : home;
  const title = path ? (titles[path] ?? entry?.title ?? (path === '/admin' ? 'Back office' : 'Page not found')) + ' · ' + site : home.title + ' · ' + site;
  const description = entry?.description ?? (path === '/admin' ? 'For Hassan only.' : 'This page could not be found.');
  const url = origin + (path || '') + '/';
  const card = cardFor(path);
  const image = new URL(card.image, imageOrigin).href;
  const tags: Record<string, string>[] = [
    { name: 'description', content: description },
    { name: 'robots', content: entry ? 'index,follow' : 'noindex,follow' },
  ];
  if (entry) {
    const values = {
      'og:title': title,
      'og:description': description,
      'og:url': url,
      'og:site_name': site,
      'og:type':
        path.startsWith('/garden/') && !path.startsWith('/garden/topics/')
          ? 'article'
          : 'website',
      'og:image': image,
      'og:image:type': /\.png(\?|$)/.test(card.image) ? 'image/png' : 'image/jpeg',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:image:alt': card.alt,
    };
    for (const [property, content] of Object.entries(values))
      tags.push({ property, content });
    tags.push({ name: 'twitter:card', content: 'summary_large_image' });
    tags.push({ name: 'twitter:image:alt', content: card.alt });
  }
  const changed = garden.notes.find((n) => path === '/garden/' + n.slug)?.tended ?? (path === '/now' ? lettersOf(garden.room.now)[0]?.date : undefined) ?? projects.find((p) => path === '/work/' + p.slug)?.last;
  return { title, tags, canonical: entry ? url : undefined, changed, data: entry ? structured(path, entry.title, description, url, new URL(card.image, origin).href) : undefined };
}
