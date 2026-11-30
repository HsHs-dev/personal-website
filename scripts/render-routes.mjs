import {
  copyFile,
  mkdir,
  readdir,
  readFile,
  writeFile,
} from 'node:fs/promises';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { dirname, join } from 'node:path';
const dist = 'dist';
const template = await readFile(join(dist, 'index.html'), 'utf8');
function escape(text) {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
async function render(App, metadata, path, file) {
  const previewOrigin =
    process.env.CF_PAGES_BRANCH !== 'codex/full-website'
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
    .replace('</head>', () => tags.join('\n') + '</head>')
    .replace(
      '<div id="root"></div>',
      () => '<div id="root">' + markup + '</div>',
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
  const { entries } = await server.ssrLoadModule('/src/content/house.ts');
  const { metadata, origin } = await server.ssrLoadModule(
    '/src/content/metadata.ts',
  );
  const routes = ['', ...entries.map((e) => e.path)];
  for (const path of routes)
    await render(App, metadata, path, join(dist, path.slice(1), 'index.html'));
  await render(App, metadata, '/404', join(dist, '404.html'));
  const urls = routes.map(
    (path) => '<url><loc>' + escape(metadata(path).canonical) + '</loc></url>',
  );
  await writeFile(
    join(dist, 'sitemap.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      urls.join('\n') +
      '</urlset>',
  );
  await writeFile(
    join(dist, 'robots.txt'),
    'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n',
  );
  const licenses = join(dist, 'licenses');
  await mkdir(licenses, { recursive: true });
  for (const folder of [
    'src/components/doors/assets',
    'src/design-preview/assets',
  ]) {
    for (const name of await readdir(folder)) {
      if (name.endsWith('.txt'))
        await copyFile(join(folder, name), join(licenses, name));
    }
  }
  console.log(
    'Wrote ' + routes.length + ' public route documents and the 404 page.',
  );
} finally {
  await server.close();
}
