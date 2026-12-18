import { useMemo } from 'react';
import { parseMarkdown } from '../../content/markdown';
import { garden } from '../../content/house';
import { Markdown } from '../Markdown';
import './reflection.css';

/**
 * A book's reflections, written in Markdown in content/books/<book>.md, as an essay on its page: the
 * same Markdown as the Garden's notes, [[links]] to notes and other books included.
 */
export function Reflection({ text }: { text: string }) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return <Markdown className="reflection" blocks={blocks} links={{ resolve: garden.resolve }} />;
}
