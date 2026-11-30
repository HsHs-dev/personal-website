import { loadBuffer } from 'cheerio';

async function request(url) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    return response.ok ? response : undefined;
  } catch {
    return undefined;
  }
}

export function googleEdition(bytes, isbn) {
  const $ = loadBuffer(bytes);
  const fields = new Map();
  $('.metadata_row').each((_, row) => {
    fields.set(
      $(row).find('.metadata_label').text().trim(),
      $(row).find('.metadata_value').text().trim(),
    );
  });
  const identifiers = fields
    .get('ISBN')
    ?.split(/[,;]/)
    .map((id) => id.replace(/[\s-]/g, '').toUpperCase());
  if (!identifiers?.includes(isbn.toUpperCase()) || !fields.get('Title'))
    return;
  const image = $('meta[property="og:image"]').attr('content');
  return {
    title: fields.get('Title'),
    author: fields.get('Author') || fields.get('Authors'),
    coverUrl:
      image && /^https:\/\/books\.google\.[a-z.]+\//i.test(image)
        ? image
        : undefined,
  };
}

export async function lookupBook(isbn) {
  const edition = await request(
    'https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:' +
      isbn,
  );
  const book = (await edition?.json().catch(() => undefined))?.['ISBN:' + isbn];
  let author = book?.authors?.map((a) => a.name).join(', ');
  if (book?.title && !author) {
    const search = await request(
      'https://openlibrary.org/search.json?isbn=' +
        isbn +
        '&fields=author_name&limit=1',
    );
    author = (
      await search?.json().catch(() => undefined)
    )?.docs?.[0]?.author_name?.join(', ');
  }
  if (book?.title && author) return { title: book.title, author };
  const google = await request(
    'https://books.google.com/books?hl=en&vid=ISBN' + isbn,
  );
  const bytes = await google?.arrayBuffer().catch(() => undefined);
  return (
    (bytes && googleEdition(Buffer.from(bytes), isbn)) ||
    (book?.title ? { title: book.title, author } : {})
  );
}
