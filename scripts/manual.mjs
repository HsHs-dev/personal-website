/**
 * The manual (docs/manual), read together with the real code: which file is described where, and who uses
 * whom. `npm run manual` puts it all into one interactive page, .tmp/manual.html; tests/manual.test.mjs
 * uses the same reading to keep the manual true.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Marked, marked } from 'marked';
import ts from 'typescript';

const FOLDER = 'docs/manual';
const REPO = 'https://github.com/HsHs-dev/personal-website/blob/main/';
const read = (path) => readFileSync(path, 'utf8');

/** Every file with something to understand in it: no pictures, fonts (nor the style sheets that scripts/fonts.py makes for them) or licences, and no content. */
export function sourceFiles() {
  const listed = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--',
    'src', 'server', 'functions', 'scripts', 'tests', '.github/workflows', 'index.html', 'package.json', 'knip.json',
    'tsconfig*.json', '*.config.ts', '*.config.js', 'public/_headers', 'public/_redirects', 'docs/manual/map.html'], { encoding: 'utf8' });
  return [...new Set(listed.split('\0'))].filter((path) => path && !/\.(woff2|png|webp|svg|jpg)$|(LICENSE|OFL)\.txt$|README\.md$|^src\/(fonts|demos)\//.test(path)).sort();
}

/** A heading's address, as GitHub makes it. */
const slug = (text) => text.toLowerCase().replace(/<[^>]+>|&[a-z]+;/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').trim().replace(/\s/g, '-');

/** The chapters, the decisions and the projects: their words, their headings, and the quoted code. */
export function documents() {
  const names = [...readdirSync(FOLDER).filter((name) => name.endsWith('.md')), ...['decisions', 'projects'].flatMap((folder) => readdirSync(`${FOLDER}/${folder}`).map((name) => `${folder}/${name}`))].sort();
  return names.map((name) => {
    const text = read(`${FOLDER}/${name}`);
    const tokens = marked.lexer(text);
    const headings = tokens.filter((t) => t.type === 'heading').map((t) => ({ depth: t.depth, text: t.text, slug: slug(t.text) }));
    const quotes = [], links = [];
    marked.walkTokens(tokens, (t) => {
      if (t.type === 'code' && t.lang?.includes(' ')) quotes.push({ path: t.lang.split(' ')[1], text: t.text });
      if (t.type === 'link') links.push(t.href);
    });
    return { name, text, title: headings[0]?.text ?? name, headings, quotes, links };
  });
}

/** Which chapter describes a file, and with which words. */
export function descriptions(docs = documents()) {
  const found = new Map();
  for (const doc of docs.filter((d) => /^\d/.test(d.name))) {
    const lines = doc.text.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const row = /^\| (`[^|]+) \| ([^|]+) \|$/.exec(lines[i]), heading = /^### (`.+)$/.exec(lines[i]);
      if (!row && !heading) continue;
      let words = row?.[2] ?? '';
      if (heading) { let end = i + 1; while (end < lines.length && !/^#{2,3} /.test(lines[end])) end++; words = lines.slice(i + 1, end).join('\n').trim(); }
      for (const [, path] of (row?.[1] ?? heading[1]).matchAll(/`([^`]+)`/g)) {
        if (row && !path.startsWith('tests/')) continue;
        found.set(path, [...(found.get(path) ?? []), { doc: doc.name, words }]);
      }
    }
  }
  return found;
}

/** Who uses whom: [from, to, how]. Read from the code itself: imports, files named in it, and the server's addresses it asks. */
export function connections(files = sourceFiles()) {
  const known = new Set(files), edges = new Map();
  const add = (from, to, how) => { if (known.has(to) && from !== to && (how === 'imports' || !edges.has(from + '\n' + to))) edges.set(from + '\n' + to, [from, to, how]); };
  const asks = (text) => /^\/api\/contact/.test(text) ? 'functions/api/contact.ts' : /^\/api\/guestbook/.test(text) ? 'functions/api/guestbook/[[path]].ts' : null;
  for (const file of files) {
    const text = read(file);
    if (!/\.(ts|tsx|mjs|js)$/.test(file)) {
      if (/\.(json|yml|py|html)$/.test(file) && file !== 'docs/manual/map.html') for (const [path] of text.matchAll(/[\w@[\].-]+(?:\/[\w@[\].-]+)+\.\w+/g)) add(file, path, 'names');
      if (file.endsWith('.yml')) add(file, 'package.json', 'names');
      continue;
    }
    const near = (name) => {
      const path = posix.join(posix.dirname(file), name);
      return ['', '.ts', '.tsx', '/index.ts'].map((end) => path + end).find((path) => known.has(path));
    };
    const visit = (node) => {
      const from = node.moduleSpecifier ?? (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword ? node.arguments[0] : undefined);
      if (from?.text?.startsWith('.')) { const to = near(from.text.split('?')[0]); if (to) add(file, to, 'imports'); }
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node)) {
        const to = asks(node.text);
        if (to && file.startsWith('src/')) add(file, to, 'asks');
        else if (!/(settings|manual)\.test\.mjs$|scripts\/manual\.mjs$/.test(file)) for (const word of node.text.split(/[\s'"]+/)) add(file, word.startsWith('../') ? posix.join(posix.dirname(file), word) : word.replace(/^\.?\//, ''), 'names');
      }
      ts.forEachChild(node, visit);
    };
    visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : undefined));
  }
  add('scripts/manual.mjs', 'docs/manual/map.html', 'names');
  return [...edges.values()];
}

/** The journeys: a name, and steps of one file and a few words. */
export function journeys() {
  return read(`${FOLDER}/journeys.md`).split(/^## /m).slice(1).map((part) => {
    const [name, ...rest] = part.split('\n');
    return { name, steps: rest.flatMap((line) => { const m = /^\d+\. `([^`]+)` (.+)$/.exec(line); return m ? [{ path: m[1], words: m[2] }] : []; }) };
  });
}

/** The room of the house a file stands in. */
function roomOf(path) {
  const of = [[/^tests\//, 'inspectors'], [/^(server|functions)\//, 'cellar'], [/^src\/simple\//, 'shed'], [/^src\/content\//, 'pantry'],
    [/^src\/(components\/doors|site\/(home|tv))\//, 'hall'], [/^src\/(site\/)?guestbook\//, 'guestbook'], [/^src\/site\/admin\//, 'desk'],
    [/^src\/site\/(about|work|cv|library|garden|contact)\//, null], [/^src\/site\/(colophon|lost|search|share)\/|Rooms\.tsx$/, 'corners'], [/^src\/|^index\.html/, 'attic']];
  for (const [pattern, room] of of) { const m = pattern.exec(path); if (m) return room ?? m[1]; }
  return 'workshop';
}

const id = (path) => 'f-' + path.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');

function build() {
  const files = sourceFiles(), known = new Set(files), docs = documents(), told = descriptions(docs);
  const short = (name) => name === 'README.md' ? 'start' : name === 'journeys.md' ? 'journeys' : name === 'decisions/README.md' ? 'decisions' : name.startsWith('decisions/') ? 'd' + name.slice(10, 13) : name.startsWith('projects/') ? 'p' + name.slice(9, 11) : 'c' + name.slice(0, 2);
  const html = (text, doc) => {
    const seen = new Map();
    const renderer = {
      heading({ tokens, depth, text: raw }) {
        const base = slug(raw), n = seen.get(base) ?? 0; seen.set(base, n + 1);
        return `<h${depth} id="${short(doc)}--${base}${n ? '-' + n : ''}">${this.parser.parseInline(tokens)}</h${depth}>\n`;
      },
      link({ href, tokens }) {
        const inside = this.parser.parseInline(tokens);
        if (/^https?:/.test(href)) return `<a href="${href}" target="_blank" rel="noopener">${inside}</a>`;
        const [file, part] = href.split('#');
        const to = file ? posix.normalize(posix.join(posix.dirname(doc), file)) : doc;
        if (docs.some((d) => d.name === to)) return `<a href="#${short(to)}${part ? '--' + part : ''}">${inside}</a>`;
        return `<a href="${REPO}${posix.join(FOLDER, posix.dirname(doc), file)}${part ? '#' + part : ''}" target="_blank" rel="noopener">${inside}</a>`;
      },
      codespan({ text: raw }) {
        const safe = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        return known.has(raw) ? `<a class="file" href="#${id(raw)}"><code>${safe}</code></a>` : `<code>${safe}</code>`;
      },
      code({ text: raw, lang }) {
        const path = lang?.split(' ')[1], safe = raw.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        return `<figure class="code">${path ? `<figcaption>From <a href="#${id(path)}">${path}</a></figcaption>` : ''}<pre tabindex="0"><code>${safe}</code></pre></figure>\n`;
      },
      table(token) {
        const row = (cells, tag) => '<tr>' + cells.map((cell) => `<${tag}>${this.parser.parseInline(cell.tokens)}</${tag}>`).join('') + '</tr>';
        const head = token.header.some((cell) => cell.text) ? `<thead>${row(token.header, 'th')}</thead>` : '';
        return `<div class="scroll" tabindex="0"><table>${head}<tbody>${token.rows.map((cells) => row(cells, 'td')).join('')}</tbody></table></div>\n`;
      },
    };
    return new Marked({ renderer }).parse(text);
  };
  const place = new Map(files.map((path, i) => [path, i]));
  const data = {
    repo: REPO,
    files: files.map((path) => {
      const about = told.get(path)?.[0];
      return { path, id: id(path), room: roomOf(path), lines: read(path).split('\n').length - 1, chapter: about && short(about.doc), html: about ? html(about.words, about.doc) : '' };
    }),
    edges: connections(files).map(([from, to, how]) => [place.get(from), place.get(to), how]),
    journeys: journeys().map(({ name, steps }) => ({ name, steps: steps.map(({ path, words }) => ({ file: place.get(path), html: html(words, 'journeys.md').replace(/^<p>|<\/p>\s*$/g, '') })) })),
    docs: docs.map((doc) => ({ id: short(doc.name), title: doc.title, html: html(doc.text, doc.name), parts: doc.headings.filter((h) => h.depth > 1 && !h.text.startsWith('`')).map((h) => [h.text.replace(/`/g, ''), h.slug, h.depth]) })),
  };
  const ids = new Set(data.files.map((file) => file.id));
  if (ids.size !== files.length) throw new Error('Two files have the same address in the map.');
  mkdirSync('.tmp', { recursive: true });
  writeFileSync('.tmp/manual.html', read(`${FOLDER}/map.html`).replace('"DATA"', () => JSON.stringify(data).replace(/</g, '\\u003c')));
  console.log(`.tmp/manual.html: ${files.length} files, ${data.edges.length} connections, ${docs.length} pages.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
