import { loadBuffer } from 'cheerio';

/** One catalogue request: two tries, eight seconds each, and never a thrown error (just nothing). */
async function request(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (response.ok) return response;
      if (response.status < 500 && response.status !== 429) return undefined;
    } catch {
      // a network hiccup: try once more
    }
    await new Promise((resolve) => setTimeout(resolve, 600));
  }
  return undefined;
}
const json = async (url) => (await request(url))?.json().catch(() => undefined);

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
  const pages = Number.parseInt(fields.get('Length') ?? '', 10);
  return {
    title: fields.get('Title'),
    author: fields.get('Author') || fields.get('Authors'),
    pages: Number.isFinite(pages) ? pages : undefined,
    coverUrl:
      image && /^https:\/\/books\.google\.[a-z.]+\//i.test(image)
        ? image
        : undefined,
  };
}

/** Google Books' public API, for the edition with exactly this ISBN. */
export function googleVolume(data, isbn) {
  const volume = data?.items?.find((item) =>
    item.volumeInfo?.industryIdentifiers?.some((id) => id.identifier.toUpperCase() === isbn.toUpperCase()),
  )?.volumeInfo;
  if (!volume?.title) return undefined;
  const thumbnail = volume.imageLinks?.extraLarge ?? volume.imageLinks?.large ?? volume.imageLinks?.medium ?? volume.imageLinks?.thumbnail;
  return {
    title: volume.subtitle && volume.title.length < 12 ? volume.title + ': ' + volume.subtitle : volume.title,
    author: volume.authors?.join(', '),
    pages: volume.pageCount || undefined,
    // Bigger than the default thumbnail, over HTTPS, without the curled-page effect.
    coverUrl: thumbnail?.replace(/^http:/, 'https:').replace('&edge=curl', '').replace(/&zoom=\d/, '&zoom=0'),
  };
}

/**
 * Everything the catalogues know about an ISBN: title, author, page count, and every cover worth trying,
 * best first. Open Library first, then Google Books (its API, then its web page). Each source only fills
 * in what is still missing, so a gap in one is covered by the next.
 */
export async function lookupBook(isbn) {
  const found = { title: undefined, author: undefined, pages: undefined, covers: [] };
  const take = (source) => {
    if (!source) return;
    found.title ??= source.title || undefined;
    found.author ??= source.author || undefined;
    found.pages ??= source.pages || undefined;
    if (source.coverUrl) found.covers.push(source.coverUrl);
  };
  const openLibrary = (await json('https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:' + isbn))?.['ISBN:' + isbn];
  take(openLibrary && {
    title: openLibrary.title,
    author: openLibrary.authors?.map((a) => a.name).join(', '),
    pages: openLibrary.number_of_pages,
    coverUrl: openLibrary.cover?.large,
  });
  found.covers.push('https://covers.openlibrary.org/b/isbn/' + isbn + '-L.jpg?default=false');
  if (found.title && !found.author) {
    const search = await json('https://openlibrary.org/search.json?isbn=' + isbn + '&fields=author_name,number_of_pages_median&limit=1');
    take({ author: search?.docs?.[0]?.author_name?.join(', '), pages: search?.docs?.[0]?.number_of_pages_median });
  }
  if (!found.title || !found.author || !found.pages) take(googleVolume(await json('https://www.googleapis.com/books/v1/volumes?q=isbn:' + isbn), isbn));
  if (!found.title || !found.author) {
    const page = await request('https://books.google.com/books?hl=en&vid=ISBN' + isbn);
    const bytes = await page?.arrayBuffer().catch(() => undefined);
    take(bytes && googleEdition(Buffer.from(bytes), isbn));
  }
  found.title &&= tidyTitle(found.title);
  found.author &&= found.author.replace(/(\w)'(\w)/g, '$1’$2');
  return found;
}

/** Catalogue titles, shelf-ready: no "(3rd Edition)" on the end, and proper apostrophes. */
export function tidyTitle(title) {
  return title
    .replace(/\s*[([](?:[^)\]]*\b(?:edition|ed\.)|revised|updated)[^)\]]*[)\]]\s*$/i, '')
    .replace(/(\w)'(\w)/g, '$1’$2')
    .trim();
}
