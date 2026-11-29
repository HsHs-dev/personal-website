import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { dirname, join } from 'node:path';
import { entries } from '../src/content/house.ts';

// Cloudflare Pages serves these HTML files directly and uses 404.html for unknown paths.
const dist = 'dist';
const template = await readFile(join(dist, 'index.html'), 'utf8');
const origin = process.env.CF_PAGES_BRANCH === 'codex/full-website' ? 'https://hshsdev.pages.dev' : process.env.CF_PAGES_URL || 'https://hshsdev.pages.dev';
const house = 'Hassan’s Digital Space';
const routes = [
  { path: '/', title: house, description: 'Explore Hassan’s projects, books and field notes.' },
  ...entries,
];
function escape(text) {
  return text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}
async function render(App, route, file) {
  const title = route.path === '/' ? house : route.title + ' · ' + house;
  const markup = renderToString(createElement(App, {initialPath: route.path === '/' ? '' : route.path || '/404'}));
  const html = template.replace(/<title>.*?<\/title>/s, '<title>' + escape(title) + '</title>')
    .replace(/<meta name="description"\s+content="[^"]*"/, '<meta name="description" content="' + escape(route.description) + '"')
    .replace('content="https://hshsdev.pages.dev/brand/link-card.png"', 'content="' + escape(new URL('/brand/link-card.png', origin).href) + '"')
    .replace('<meta property="og:title" content="Hassan’s Digital Space"', '<meta property="og:title" content="' + escape(title) + '"')
    .replace('</head>', '<meta property="og:description" content="' + escape(route.description) + '"/></head>')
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
