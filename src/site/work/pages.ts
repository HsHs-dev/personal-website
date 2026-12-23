import { frontMatter, parseMarkdown, type Block } from '../../content/markdown';
import work from '../../../content/work.json';

/** What a project's page says: content/projects/<slug>.md. Loaded with the Work room, not with the rest of the house. */
export type Page = { blocks: Block[]; featured?: number; card?: string };
const files = import.meta.glob<string>('../../../content/projects/*.md', { eager: true, query: '?raw', import: 'default' });
export const pages: Record<string, Page> = Object.fromEntries(Object.entries(files).map(([path, text]) => {
  const { fields, body } = frontMatter(text);
  return [path.split('/').pop()!.slice(0, -3), { blocks: parseMarkdown(body), featured: Number(fields.featured) || undefined, card: fields.card as string | undefined }];
}));

/** The size of each picture on those pages, so a page keeps its place while they load. */
export const pictures: Record<string, { width: number; height: number; moving?: boolean } | undefined> = work.pictures;

const month = (date: string) => new Date(date + 'T00:00:00Z').toLocaleString('en', { month: 'short', timeZone: 'UTC' });
/** "Aug to Oct 2026", "Nov 2025 to Apr 2026", "Mar 2026". */
export function span(first: string, last: string) {
  const [a, b] = [first, last].map((d) => ({ m: month(d), y: d.slice(0, 4) }));
  return a.y !== b.y ? `${a.m} ${a.y} to ${b.m} ${b.y}` : a.m !== b.m ? `${a.m} to ${b.m} ${b.y}` : `${b.m} ${b.y}`;
}
export const anchorOf = (group: string) => group.toLowerCase().replace(/[^a-z0-9]+/g, '-');
