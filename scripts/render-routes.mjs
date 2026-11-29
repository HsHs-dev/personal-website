import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { dirname, join } from 'node:path';
import { entries } from '../src/content/house.ts';

// Cloudflare Pages serves these HTML files directly and uses 404.html for unknown paths.
const dist = 'dist';
const template = await readFile(join(dist, 'index.html'), 'utf8');
const house = 'Hassan’s Digital Space';
const routes = [
  { path: '/', title: house, description: 'Explore Hassan’s projects, books and field notes.' },
  ...entries,
  { path: '/search', title: 'Search the house', description: 'Find a project, book, room or field note.' },
];
function escape(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
async function render(App, route, file) {
  const title = route.path === '/' ? house : route.title + ' · ' + house;
  const markup = renderToString(createElement(App, {initialPath: route.path === '/' ? '' : route.path || '/404'}));
  const html = template.replace(/<title>.*?<\/title>/s, '<title>' + escape(title) + '</title>')
    .replace(/<meta name="description"\s+content="[^"]*"/, '<meta name="description" content="' + escape(route.description) + '"')
    .replace('<div id="root"></div>', '<div id="root">' + markup + '</div>');
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}
const server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
try {
  const { default: App } = await server.ssrLoadModule('/src/App.tsx');
  for (const route of routes) await render(App, route, join(dist, route.path.slice(1), 'index.html'));
  await render(App, { path: null, title: 'Page not found', description: 'Choose a room to return to the house.' }, join(dist, '404.html'));
  const licenses = join(dist, 'licenses');
  await mkdir(licenses, { recursive: true });
  for (const folder of ['src/components/doors/assets', 'src/design-preview/assets']) {
    for (const name of await readdir(folder)) {
      if (name.endsWith('.txt')) await copyFile(join(folder, name), join(licenses, name));
    }
  }
  console.log('Wrote ' + routes.length + ' public route documents and the 404 page.');
} finally {
  await server.close();
}
