import { entries } from './house';
import { cardFor } from './share';

export const origin = 'https://hshsdev.pages.dev';
export const site = 'Hassan’s Digital Space';
const home = {
  title: site,
  description:
    'A personal space for Hassan’s projects, books, and ideas—what he’s learning, making, reading, and following.',
};

export function metadata(path: string, imageOrigin = origin) {
  const entry = path ? entries.find((e) => e.path === path) : home;
  const title = path ? (entry?.title ?? 'Page not found') + ' · ' + site : site;
  const description = entry?.description ?? 'This page could not be found.';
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
  return { title, tags, canonical: entry ? url : undefined };
}
