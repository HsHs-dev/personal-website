import { parseMarkdown, type Block } from '../../content/markdown';

/** What a project's page says: content/projects/<slug>.md. Loaded with the Work room, not with the rest of the house. */
const files = import.meta.glob<string>('../../../content/projects/*.md', { eager: true, query: '?raw', import: 'default' });
export const pages: Record<string, Block[] | undefined> = Object.fromEntries(Object.entries(files).map(([path, text]) => [path.split('/').pop()!.slice(0, -3), parseMarkdown(text)]));

const month = (date: string) => new Date(date + 'T00:00:00Z').toLocaleString('en', { month: 'short', timeZone: 'UTC' });
/** "Aug to Oct 2026", "Nov 2025 to Apr 2026", "Mar 2026". */
export function span(first: string, last: string) {
  const [a, b] = [first, last].map((d) => ({ m: month(d), y: d.slice(0, 4) }));
  return a.y !== b.y ? `${a.m} ${a.y} to ${b.m} ${b.y}` : a.m !== b.m ? `${a.m} to ${b.m} ${b.y}` : `${b.m} ${b.y}`;
}
