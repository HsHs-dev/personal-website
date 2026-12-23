import { load, loadBuffer } from 'cheerio';

/** One catalogue request: two tries, fourteen seconds each, and never a thrown error (just nothing). */
async function request(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(14000) });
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
  return volumeOf(item);
}

function volumeOf(item) {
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
const googleKey = () => (process.env.GOOGLE_BOOKS_KEY ? '&key=' + encodeURIComponent(process.env.GOOGLE_BOOKS_KEY) : '');

const arabicScript = /[\u0600-\u06FF]/;
/** A title or name, folded for comparing: no accents or tashkeel, the alef, yaa and taa marbuta forms
 *  made one, lower case, punctuation as spaces. */
export function fold(text = '') {
  return text
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/\u0640/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}
/** A book's main title: what comes before its subtitle. */
export const mainTitle = (title) => title.split(/\s*[:«(]|\s+[-–—]\s+/)[0].replace(/[.…\s]+$/, '').trim() || title;
/** The family name of a book's first author ("David Thomas and Andrew Hunt" → "thomas"). */
export const surnameOf = (author = '') => fold(author.split(/,|\band\b|&|\s\u0648\s/)[0]).split(' ').filter((word) => word.length > 1).pop() ?? '';
/**
 * Whether two books are the same one: the same title (whoever is said to have written it: names are spelt in
 * many ways), or the same but for a subtitle that only one of them gives, by the same person. "Dune" by Frank
 * Herbert and "Dune: The Butlerian Jihad" by Brian Herbert are two, and so are the books on C and C++.
 */
export function sameBook(one, other) {
  const words = (title) => fold(title.replaceAll('+', ' plus ').replaceAll('#', ' sharp '));
  const [a, b] = [one, other].map(({ title }) => ({ whole: words(title), main: words(mainTitle(title)) }));
  if (a.whole === b.whole) return true;
  if (a.main !== b.main || (a.whole !== a.main && b.whole !== b.main)) return false;
  // "F. Herbert" is Frank Herbert; Brian Herbert is not. (A family name alone, or nobody, could be either.)
  const [mine, theirs] = [one, other].map(({ author }) => namesIn(author));
  if (!mine.length || !theirs.length || [...mine, ...theirs].some(({ family }) => family === 'unknown')) return true;
  return mine.some((me) => theirs.some((them) => me.family === them.family && (!me.first || !them.first || me.first === them.first)));
}
/** Everybody who wrote a book: the family name, and the first letter of the first name. */
function namesIn(author = '') {
  return author.split(/;|&|\band\b|\s\u0648\s/).flatMap((part) => {
    const names = part.split(/[,\u060C]/).map(fold).filter(Boolean);
    // "Herbert, Frank" is one person; "David Thomas, Andrew Hunt" are two.
    if (names.length > 1 && !names[0].includes(' ')) return [{ family: names[0], first: names[1][0] }];
    return names.map((name) => ({ family: name.split(' ').pop(), first: name.includes(' ') ? name[0] : '' }));
  });
}

/**
 * A book with no ISBN, found by its title and author: every cover worth trying and its page count, from
 * the editions whose title is this one. A title in Arabic only takes Arabic editions, so a translation
 * gets the cover of the edition in your hands, not the original's.
 */
export async function findBook(title, author) {
  const rtl = arabicScript.test(title);
  const wanted = fold(mainTitle(title));
  const surname = rtl ? '' : surnameOf(author);
  const sameTitle = (other) => {
    if (!other || rtl !== arabicScript.test(other)) return false;
    const found = fold(mainTitle(other));
    return found === wanted || found.startsWith(wanted + ' ') || wanted.startsWith(found + ' ');
  };
  const byAuthor = (names = []) => !surname || names.some((name) => fold(name).split(' ').includes(surname));
  const found = { pages: undefined, covers: [] };
  const fields = 'title,author_name,cover_i,number_of_pages_median';
  const query = '&title=' + encodeURIComponent(mainTitle(title)) + (surname ? '&author=' + encodeURIComponent(surname) : '');
  const docs = (await json('https://openlibrary.org/search.json?fields=' + fields + '&limit=12' + query))?.docs ?? [];
  for (const doc of docs.filter((entry) => sameTitle(entry.title) && byAuthor(entry.author_name))) {
    found.pages ??= doc.number_of_pages_median || undefined;
    if (doc.cover_i) found.covers.push('https://covers.openlibrary.org/b/id/' + doc.cover_i + '-L.jpg');
  }
  const google = await json(
    'https://www.googleapis.com/books/v1/volumes?maxResults=12&q=' +
      encodeURIComponent('intitle:' + mainTitle(title) + (surname ? ' inauthor:' + surname : '')) +
      googleKey(),
  );
  for (const item of google?.items ?? []) {
    const volume = item.volumeInfo;
    if (!sameTitle(volume?.title) || !byAuthor(volume?.authors)) continue;
    const edition = volumeOf(item);
    found.pages ??= edition?.pages;
    found.covers.push(...(edition?.covers ?? []));
  }
  // Goodreads knows the most editions, Arabic ones above all: its search page lists each with its
  // cover at full size (without the "._SX50_" size in the link).
  const page = await request('https://www.goodreads.com/search?q=' + encodeURIComponent(rtl ? mainTitle(title) : mainTitle(title) + ' ' + (author ?? '').split(/,|\band\b/)[0]));
  const html = await page?.text().catch(() => undefined);
  if (html) {
    const $ = load(html);
    const rows = $('img.bookCover')
      .map((_, img) => {
        const row = $(img).closest('tr');
        return {
          title: $(img).attr('alt') ?? '',
          author: row.find('.authorName').first().text().trim(),
          cover: ($(img).attr('src') ?? '').replace(/\._S[XY]\d+_/, ''),
          ratings: Number((/([\d,]+) rating/.exec(row.find('.minirating').text())?.[1] ?? '0').replace(/,/g, '')),
        };
      })
      .get()
      .filter((row) => /^https:\/\//.test(row.cover) && !/nophoto/.test(row.cover) && sameTitle(row.title) && byAuthor([row.author]))
      .sort((a, b) => b.ratings - a.ratings);
    found.covers.push(...rows.slice(0, 2).map((row) => row.cover));
  }
  found.covers = [...new Set(found.covers)].slice(0, 12);
  return found;
}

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
  const key = googleKey();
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
