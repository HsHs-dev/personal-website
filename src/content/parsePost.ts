export function parsePost(text: string) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .replaceAll('\r\n', '\n')
    .trim()
    .split('\n');
  const title = lines.shift();
  if (!title?.startsWith('# '))
    throw new Error('Start the post with # followed by its title.');
  const fields = new Map<string, string>();
  while (lines.length && lines[0].trim()) {
    const match = /^(Category|Summary|Order): (.+)$/.exec(lines.shift()!);
    if (!match || fields.has(match[1]))
      throw new Error(
        'Expected Category, Summary, and optionally Order above the first blank line.',
      );
    fields.set(match[1], match[2].trim());
  }
  const body = lines.join('\n').trim();
  const sections = body
    ? body.split(/\n(?=## )/).map((block) => {
        const match = /^## ([^\n]+)(?:\n([\s\S]*))?$/.exec(block.trim());
        return match
          ? [match[1].trim(), (match[2] || '').trim()]
          : ['', block.trim()];
      })
    : [];
  return {
    title: title.slice(2).trim(),
    topicSlug: fields.get('Category') || '',
    summary: fields.get('Summary') || '',
    order: fields.has('Order') ? Number(fields.get('Order')) : undefined,
    sections,
  };
}
