/**
 * /guestbook/<page>: one guest's page. The book (the prerendered /guestbook document) opens at it; the
 * page's own title and picture go into the document's head, so a shared link shows that guest's page
 * ("Saud was here", with their drawing) in WhatsApp, X and the rest.
 * /guestbook/sign has a document of its own; /guestbook/admin is the book's document too (the page
 * itself asks the server, which checks the back office's password cookie).
 */
import type { Env } from '../../server/guestbook';

type Assets = { ASSETS: Fetcher };

export const onRequestGet: PagesFunction<Env & Assets> = async ({ request, env, params, next }) => {
  const id = String(params.id);
  if (id === 'sign') return next();
  const url = new URL(request.url);
  const shell = await env.ASSETS.fetch(new URL('/guestbook/', url));
  if (id === 'admin' || !/^[a-z0-9]{6,24}$/.test(id) || !env.GUESTBOOK) return new Response(shell.body, { status: id === 'admin' ? 200 : 404, headers: shell.headers });
  let row: { name: string; number: number; thumb_type: string | null } | null = null;
  try {
    row = await env.GUESTBOOK.prepare('SELECT name, number, thumb_type FROM pages WHERE id = ? AND hidden = 0 AND deleted IS NULL').bind(id).first();
  } catch { /* the database is not set up yet: the book says so itself */ }
  if (!row) return new Response(shell.body, { status: 404, headers: shell.headers });

  const title = `${row.name} was here · Hassan’s Digital Space`;
  const description = `Guest № ${String(row.number).padStart(4, '0')} in my guest book. Open it, replay it, or sign the next page.`;
  const page = `${url.origin}/guestbook/${id}/`;
  const image = row.thumb_type ? `${url.origin}/api/guestbook/pages/${id}/thumb` : null;
  const set = (attribute: 'name' | 'property', key: string, value: string) => ({
    element(el: Element) { if (el.getAttribute(attribute) === key) el.setAttribute('content', value); },
  });
  let rewriter = new HTMLRewriter()
    .on('title', { element(el) { el.setInnerContent(title); } })
    .on('meta[name="description"]', set('name', 'description', description))
    .on('meta[property="og:title"]', set('property', 'og:title', title))
    .on('meta[property="og:description"]', set('property', 'og:description', description))
    .on('meta[property="og:url"]', set('property', 'og:url', page))
    .on('meta[property="og:type"]', set('property', 'og:type', 'article'))
    .on('link[rel="canonical"]', { element(el) { el.setAttribute('href', page); } });
  if (image) {
    rewriter = rewriter
      .on('meta[property="og:image"]', set('property', 'og:image', image))
      .on('meta[property="og:image:type"]', set('property', 'og:image:type', row.thumb_type!))
      .on('meta[property="og:image:width"]', set('property', 'og:image:width', '900'))
      .on('meta[property="og:image:height"]', set('property', 'og:image:height', '700'))
      .on('meta[property="og:image:alt"]', set('property', 'og:image:alt', `${row.name}’s page in the guest book`))
      .on('meta[name="twitter:image:alt"]', set('name', 'twitter:image:alt', `${row.name}’s page in the guest book`));
  }
  const headers = new Headers(shell.headers);
  headers.set('cache-control', 'public, max-age=60');
  return rewriter.transform(new Response(shell.body, { status: 200, headers }));
};
