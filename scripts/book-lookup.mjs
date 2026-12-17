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

/** Google Books' public API, for the edition with exactly this ISBN, with every size of its cover. */
export function googleVolume(data, isbn) {
  const item = data?.items?.find((entry) =>
    entry.volumeInfo?.industryIdentifiers?.some((id) => id.identifier.toUpperCase() === isbn.toUpperCase()),
  );
  const volume = item?.volumeInfo;
  if (!volume?.title) return undefined;
  const links = volume.imageLinks ?? {};
  const https = (url) => url?.replace(/^http:/, 'https:').replace('&edge=curl', '');
  const covers = [links.extraLarge, links.large, links.medium].map(https).filter(Boolean);
  if (links.thumbnail || links.smallThumbnail) {
    // The front cover at its largest: zoom=0 is the full scan, and "fife" asks for a set width.
    covers.push('https://books.google.com/books/content?id=' + item.id + '&printsec=frontcover&img=1&zoom=0&source=gbs_api');
    covers.push('https://books.google.com/books/content?id=' + item.id + '&printsec=frontcover&img=1&source=gbs_api&fife=w1000');
    covers.push(https(links.thumbnail ?? links.smallThumbnail).replace(/&zoom=\d/, '&zoom=1'));
  }
  return {
    title: volume.subtitle && volume.title.length < 12 ? volume.title + ': ' + volume.subtitle : volume.title,
    author: volume.authors?.join(', '),
    pages: volume.pageCount || undefined,
    covers,
  };
}

/**
 * Everything the catalogues know about an ISBN: title, author, page count, and every cover worth trying
 * (the caller downloads them and keeps the best). Open Library first, then Google Books (its API, then
 * its web page). Each source fills in only what is still missing; every source adds its covers.
 */
export async function lookupBook(isbn) {
  const found = { title: undefined, author: undefined, pages: undefined, covers: [] };
  const take = (source) => {
    if (!source) return;
    found.title ??= source.title || undefined;
    found.author ??= source.author || undefined;
    found.pages ??= source.pages || undefined;
    found.covers.push(...(source.covers ?? []), ...(source.coverUrl ? [source.coverUrl] : []));
  };
  const openLibrary = (await json('https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:' + isbn))?.['ISBN:' + isbn];
  take(openLibrary && {
    title: openLibrary.title,
    author: openLibrary.authors?.map((a) => a.name).join(', '),
    pages: openLibrary.number_of_pages,
    covers: [openLibrary.cover?.large].filter(Boolean),
  });
  // Open Library's search knows the work's best cover (by cover ID, the most reliable way to fetch it).
  const search = (await json('https://openlibrary.org/search.json?isbn=' + isbn + '&fields=author_name,number_of_pages_median,cover_i&limit=1'))?.docs?.[0];
  take({
    author: search?.author_name?.join(', '),
    pages: search?.number_of_pages_median,
    covers: [
      ...(search?.cover_i ? ['https://covers.openlibrary.org/b/id/' + search.cover_i + '-L.jpg'] : []),
      'https://covers.openlibrary.org/b/isbn/' + isbn + '-L.jpg?default=false',
    ],
  });
  // Google Books' API answers anonymous requests from shared servers (like GitHub's) only now and then; a
  // free API key, in GOOGLE_BOOKS_KEY, makes it answer every time.
  const key = process.env.GOOGLE_BOOKS_KEY ? '&key=' + encodeURIComponent(process.env.GOOGLE_BOOKS_KEY) : '';
  const google = await json('https://www.googleapis.com/books/v1/volumes?q=isbn:' + isbn + key);
  if (!google) console.warn('  Google Books did not answer' + (key ? '.' : ' (a free API key in GOOGLE_BOOKS_KEY helps).'));
  take(googleVolume(google, isbn));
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
