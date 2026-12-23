/** Reading GitHub READMEs: the profile's tables, and a project's README in the house's Markdown (src/content/markdown.ts). */

export const slugOf = (name) => name.normalize('NFKD').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const words = (text) => text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

/** The profile's "Explore by domain": ### sections, each with one line, a table of projects and a list of courses. */
export function parseProfile(source) {
  const text = source.replaceAll('\r\n', '\n');
  const start = text.indexOf('\n## Explore by domain');
  if (start < 0) throw new Error('The profile README has no "## Explore by domain" section any more.');
  const end = text.indexOf('\n## ', start + 5);
  const groups = text.slice(start, end < 0 ? undefined : end).split(/\n### /).slice(1).map((section) => {
    const [name, ...lines] = section.split('\n');
    const line = lines.find((l) => /^[A-Z“"]/.test(l)) ?? '';
    const projects = lines.flatMap((l) => {
      const row = /^\|\s*\*\*\[([^\]]+)\]\((https:[^)\s]+)\)\*\*(?:<br>\s*<sub>(.*?)<\/sub>)?\s*\|\s*(.*?)\s*\|$/.exec(l.trim());
      if (!row) return [];
      const [, title, source, tech = '', about] = row;
      const link = /\s*\[([^\]]+)\]\((https:[^)\s]+)\)\s*$/.exec(about);
      return [{ name: title, line: words(link ? about.slice(0, link.index) : about), tech: tech.split(',').map((t) => t.trim()).filter(Boolean), source, ...(link && { live: link[2], open: link[1] }) }];
    });
    const courses = [...(lines.find((l) => l.startsWith('**Courses:**')) ?? '').matchAll(/\[([^\]]+)\]\((https:[^)\s]+)\)/g)].map(([, name, href]) => ({ name, href }));
    return { name: words(name), line: words(line), projects, courses };
  });
  if (!groups.length || !groups.some((g) => g.projects.length)) throw new Error('No projects found in the profile README.');
  const building = /^- \*\*Building:\*\*\s*(.+)$/m.exec(text)?.[1];
  return { groups, building: building && words(building) };
}

/** Sections for somebody at a terminal, or about the repository itself. They stay on GitHub. */
const practical = /^(table of contents|contents|(project |repo(sitory)? )?(structure|layout)|getting started|get started|setup|set up|install(ation|ing)?|pre-?requisites|requirements|build(ing)?( and preview)?|compil(e|ation|ing)|clone.*|how to (run|compile|build|install).*|run(ning)?( locally| it)?|usage|local development|development|testing.*|deploy(ment|ing)?|github pages|licen[cs]e|contributing|change ?log|author|credits|acknowledge?ments|roadmap|extension settings|known issues|status|support|plugins and maintenance|verification and recovery|design references|customization|ai usage)$/i;

const emoji = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;
const tidy = (text) => text.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(emoji, '').replace(/\*\*\s*(.+?)\s*\*\*/g, '**$1**').replace(/[ \t]+/g, ' ').trim();

/**
 * A README as a page: its title goes (the page has one), headings become the page's two levels, tables
 * become lists, badges, markup and emoji go, and the practical sections stay behind. `images` are the
 * pictures it shows, left in the text as ![…](picture:<path>).
 */
export function cleanReadme(source, { title = '', base = '' } = {}) {
  const lines = source.replaceAll('\r\n', '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const levels = lines.filter((l, i) => /^#{1,6} /.test(l) && !inFence(lines, i)).map((l) => /^#+/.exec(l)[0].length).filter((n, i) => !(i === 0 && n === 1));
  const top = Math.min(...levels, 6);
  const images = [];
  const out = [];
  let skip = 0;
  const say = (...chunk) => { if (out.length && out.at(-1) !== '') out.push(''); out.push(...chunk, ''); };
  const link = (text) => text.replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '').replace(/(!?)\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (whole, picture, label, href) =>
    picture ? '' : /^https?:|^mailto:/.test(href) ? `[${label}](${href.replace(/[()]/g, encodeURIComponent)})` : href.startsWith('#') || !base ? label : `[${label}](${base}${href.replace(/^\.\//, '')})`);
  for (let i = 0, first = true; i < lines.length; i++) {
    const line = lines[i];
    if (/^```/.test(line)) {
      const code = [];
      for (i++; i < lines.length && !/^```/.test(lines[i]); i++) code.push(lines[i]);
      if (!skip) say(line.replace(/^```\s*([\w+-]*).*$/, '```$1'), ...code, '```');
      continue;
    }
    const heading = /^(#{1,6})\s+(.*?)\s*#*$/.exec(line);
    if (heading) {
      const depth = heading[1].length, name = tidy(link(heading[2])).replace(/^\d+[.)]\s*/, '').replace(/[*_`]/g, '');
      const isTitle = first && depth === 1;
      first = false;
      if (skip && depth > skip) continue;
      skip = 0;
      if (isTitle || name.toLowerCase() === title.toLowerCase()) continue;
      if (practical.test(name)) { skip = depth; continue; }
      say(`${depth <= top ? '##' : '###'} ${name}`);
      continue;
    }
    if (line.trim()) first = false;
    if (skip) continue;
    if (/^\s*\$\$/.test(line)) { if (!/\$\$\s*$/.test(line.trim().slice(2))) for (i++; i < lines.length && !/\$\$/.test(lines[i]); i++); continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line) || /^\s*>\s*\[!\w+\]\s*$/.test(line)) continue;
    // A picture on its own line (badges are pictures from somewhere else, and stay there).
    const picture = /^\s*!\[([^\]]*)\]\(([^)\s]+)[^)]*\)\s*$/.exec(line) ?? (/^\s*(?:<p[^>]*>)?\s*<img[^>]*>/i.test(line) ? [0, /alt="([^"]*)"/.exec(line)?.[1] ?? '', /src="([^"]*)"/.exec(line)?.[1] ?? ''] : null);
    if (picture) {
      const path = picture[2].replace(/^\.\//, '');
      if (path && !/^https?:|^\//.test(path)) { images.push(path); say(`![${tidy(picture[1])}](picture:${path})`); }
      continue;
    }
    if (/^\s*\|/.test(line)) {
      const rows = [];
      for (; i < lines.length && /^\s*\|/.test(lines[i]); i++) rows.push(lines[i].trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((cell) => tidy(link(cell.replaceAll('\\|', '|')))));
      i--;
      const body = rows.slice(rows[1]?.every((cell) => /^:?-+:?$/.test(cell)) ? 2 : 0).filter((row) => row.some(Boolean));
      const numbered = body.every((row) => /^\d+$/.test(row[0]));
      say(...body.map((cells) => { const [name, ...rest] = numbered ? cells.slice(1) : cells; return `- **${name.replace(/\*\*/g, '').replaceAll('`', '')}**${rest.filter(Boolean).length ? ': ' + rest.filter((c) => c && c !== '—').join('. ') : ''}`; }));
      continue;
    }
    const item = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ x]\]\s*)?(.*)$/.exec(line);
    if (item) {
      const text = tidy(link(item[1]));
      if (text) { if (out.at(-1) !== '' && /^(- |$)/.test(out.at(-1) ?? '')) out.push('- ' + text); else if (out.at(-1) === '' && /^- /.test(out.at(-2) ?? '') && !lines[i - 1]?.trim()) { out.pop(); out.push('- ' + text); } else { if (out.length && out.at(-1) !== '') out.push(''); out.push('- ' + text); } }
      continue;
    }
    const text = tidy(link(line));
    if (!text) { if (out.length && out.at(-1) !== '') out.push(''); continue; }
    if (/^(- |#)/.test(out.at(-1) ?? '')) { if (/^\s+\S/.test(line)) { out.push(out.pop() + ' ' + text); continue; } out.push(''); }
    // Wrapped lines are one paragraph here.
    if (out.length && out.at(-1) !== '' && !/^>/.test(text)) out.push(out.pop() + ' ' + text); else out.push(text);
  }
  // A heading with nothing left under it goes too.
  const blocks = out.join('\n').split(/\n{2,}(?=#{2,3} )/).map((b) => b.trim()).filter(Boolean);
  const kept = blocks.filter((b, i) => { const m = /^(#{2,3}) .*$/.exec(b); return !m || (m[1] === '##' && /^### .*\n/.test(blocks[i + 1] ?? '')); });
  return { body: kept.join('\n\n').replace(/\n{3,}/g, '\n\n') + '\n', images };
}

function inFence(lines, index) { let open = false; for (let i = 0; i < index; i++) if (/^```/.test(lines[i])) open = !open; return open; }
