import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { build } from 'esbuild';
import { createElement } from 'react';
import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { dirname, join } from 'node:path';
const dist = 'dist';
function escape(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
// Pages load their own CSS and code (src/site/pages.ts). A prerendered page links them from its HTML,
// so it shows styled at once and its code arrives with the main bundle, not after it.
const manifest = JSON.parse(await readFile(join(dist, '.vite', 'manifest.json'), 'utf8'));
// The simple site (src/simple/mode.ts) is a page's only code when it is asked for: index.html writes these in.
const simple = manifest['src/simple/main.tsx'], simpleCss = new Set(simple.css), simpleJs = new Set();
(function walk(entry) { for (const key of entry.imports ?? []) { const next = manifest[key]; if (simpleJs.has(next.file)) continue; simpleJs.add(next.file); walk(next); for (const css of next.css ?? []) simpleCss.add(css); } })(simple);
const simpleTags = [...[...simpleCss].map((href) => '<link rel="stylesheet" href="/' + href + '">'), ...[...simpleJs].map((href) => '<link rel="modulepreload" crossorigin href="/' + href + '">'), '<script type="module" crossorigin src="/' + simple.file + '"><\\/script>'].join('');
const page = await readFile(join(dist, 'index.html'), 'utf8');
if (!page.includes('__SIMPLE__')) throw new Error('index.html has lost its place for the simple site');
const template = page.replace('__SIMPLE__', () => simpleTags);
let routeSources = () => [];
function pageAssets(path) {
  const css = new Set(), js = new Set(), seen = new Set();
  const walk = (key) => {
    const entry = manifest[key];
    if (!entry || seen.has(key) || entry.isEntry) return;
    seen.add(key);
    js.add('/' + entry.file);
    // A page's own styles come after those it borrows, as they do in development, so they win.
    for (const next of entry.imports ?? []) walk(next);
    for (const file of entry.css ?? []) css.add('/' + file);
  };
  for (const source of routeSources(path)) walk(source);
  return [...[...css].map((href) => '<link rel="stylesheet" href="' + href + '">'), ...[...js].map((href) => '<link rel="modulepreload" crossorigin href="' + href + '">')];
}
// The home page sets its hall out by itself, before any script file has loaded (src/site/home/placeHall.ts):
// a few lines written into the page, right after the room they lay out.
const placed = await build({ stdin: { contents: "import { placeHall } from './src/site/home/placeHall.ts'; const room = document.querySelector('.home-room'); if (room) placeHall(room);", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, minify: true, format: 'iife', target: 'es2020', write: false });
const hallFirst = '<script>' + placed.outputFiles[0].text.trim().replaceAll('</script', '<\\/script') + '</script>';
async function render(App, metadata, path, file) {
  const previewOrigin =
    process.env.CF_PAGES_BRANCH !== 'main'
      ? process.env.CF_PAGES_URL
      : undefined;
  const meta = metadata(path, previewOrigin);
  const markup = renderToString(createElement(App, { initialPath: path }));
  const tags = meta.tags.map(
    (attributes) =>
      '<meta data-page-meta ' +
      Object.entries(attributes)
        .map(([key, value]) => key + '="' + escape(value) + '"')
        .join(' ') +
      '>',
  );
  if (meta.canonical)
    tags.push(
      '<link data-page-meta rel="canonical" href="' +
        escape(meta.canonical) +
        '">',
    );
  if (meta.data) tags.push('<script data-page-meta type="application/ld+json">' + JSON.stringify(meta.data).replaceAll('<', '\\u003c') + '</script>');
  const html = template
    .replace('<html lang="en">', () =>
      previewOrigin
        ? '<html lang="en" data-image-origin="' + escape(previewOrigin) + '">'
        : '<html lang="en">',
    )
    .replace(
      /<title>.*?<\/title>/s,
      () => '<title>' + escape(meta.title) + '</title>',
    )
    .replace('</head>', () => [...pageAssets(path), ...tags].join('\n') + '</head>')
    .replace(
      '<div id="root"></div>',
      () => '<div id="root">' + markup + '</div>' + (path === '' || path === '/' ? hallFirst : ''),
    );
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
});
try {
  const { default: App } = await server.ssrLoadModule('/src/App.tsx');
  // Pages load lazily in the browser; renderToString can't wait, so every page's code is in first.
  const pages = await server.ssrLoadModule('/src/site/pages.ts');
  await pages.preloadAllRoutes();
  routeSources = pages.routeSources;
  const { entries } = await server.ssrLoadModule('/src/content/house.ts');
  const { metadata, origin } = await server.ssrLoadModule(
    '/src/content/metadata.ts',
  );
  const routes = ['', ...entries.map((e) => e.path)];
  for (const path of routes)
    await render(App, metadata, path, join(dist, path.slice(1), 'index.html'));
  await render(App, metadata, '/404', join(dist, '404.html'));
  // Which commit this is: the back office waits for it to change after it has published something.
  await writeFile(join(dist, 'built.json'), JSON.stringify({ commit: process.env.CF_PAGES_COMMIT_SHA ?? 'local' }) + '\n');
  // Hassan's own page: a document of its own, in no list (not the sitemap, the search or the share cards).
  await render(App, metadata, '/admin', join(dist, 'admin', 'index.html'));
  const urls = routes.map(
    (path) => { const { canonical, changed } = metadata(path); return '<url><loc>' + escape(canonical) + '</loc>' + (changed ? '<lastmod>' + changed + '</lastmod>' : '') + '</url>'; },
  );
  await writeFile(
    join(dist, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.join('\n') +
      '</urlset>',
  );
  // The Garden's feed (Atom): every note, newest first, in full.
  const { garden } = await server.ssrLoadModule('/src/content/house.ts');
  const { Markdown } = await server.ssrLoadModule('/src/site/Markdown.tsx');
  const absolute = (html) => html.replace(/(href|src)="\/(?!\/)/g, '$1="' + origin + '/');
  const feedEntries = garden.notes.map((note) => {
    const link = origin + '/garden/' + note.slug + '/';
    const html = absolute(renderToStaticMarkup(createElement(Markdown, { blocks: note.blocks, links: { resolve: garden.resolve, plain: true } })));
    return [
      '<entry>',
      '<title>' + escape(note.title) + '</title>',
      '<link href="' + escape(link) + '"/>',
      '<id>' + escape(link) + '</id>',
      '<published>' + note.planted + 'T00:00:00Z</published>',
      '<updated>' + note.tended + 'T00:00:00Z</updated>',
      ...note.topics.map((t) => '<category term="' + escape(t.name) + '"/>'),
      note.summary ? '<summary>' + escape(note.summary) + '</summary>' : '',
      '<content type="html">' + escape(html) + '</content>',
      '</entry>',
    ].filter(Boolean).join('\n');
  });
  await mkdir(join(dist, 'garden'), { recursive: true });
  await writeFile(
    join(dist, 'garden', 'feed.xml'),
    '<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n' +
      '<title>Hassan’s Garden</title>\n<subtitle>Notes Hassan is growing in public.</subtitle>\n' +
      '<link href="' + origin + '/garden/"/>\n<link rel="self" href="' + origin + '/garden/feed.xml"/>\n' +
      '<id>' + origin + '/garden/</id>\n<author><name>Hassan Siddig</name></author>\n' +
      '<updated>' + (garden.notes[0]?.tended ?? '2026-01-01') + 'T00:00:00Z</updated>\n' +
      feedEntries.join('\n') + '\n</feed>\n',
  );
  // Link previews: a picture for every page (scripts/share-cards.mjs, cards listed in src/content/share.ts).
  const { shareCards } = await server.ssrLoadModule('/src/content/share.ts');
  const { doorMarkup } = await server.ssrLoadModule('/src/site/share/doorMarkup.tsx');
  const { bedOf } = await server.ssrLoadModule('/src/content/gardenModel.ts');
  const { createRenderer } = await import('./share-cards.mjs');
  const cards = await createRenderer();
  const missing = routes.filter((path) => !shareCards.some((card) => card.path === path));
  if (missing.length) throw new Error('Pages with no link preview (add them to src/content/share.ts): ' + missing.join(', '));
  const drawn = shareCards.filter((card) => card.drawn);
  for (const card of drawn) await cards.render(card, join(dist, card.image.slice(1).split('?')[0]), { door: doorMarkup, bedOf });
  console.log('Drew ' + drawn.length + ' link previews.');
  await writeFile(
    join(dist, 'robots.txt'),
    'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n',
  );
  console.log(
    'Wrote ' + routes.length + ' public route documents and the 404 page.',
  );
} finally {
  await server.close();
}
