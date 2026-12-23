// Stands in for the book catalogues in tests. Open Library knows the title and author and has a small
// cover; Google Books knows the page count and has a bigger one, and a grey "no image" card. The covers
// are generated: dark red on the left edge (where a left-to-right book's spine is), blue on the right.
import sharp from 'sharp';

// A printed cover has grain and detail everywhere (a catalogue's placeholder has none): start from noise.
const grain = (width, height) => sharp(Buffer.from(Array.from({ length: width * height * 3 }, (_, i) => 150 + ((i * 7919) % 97))), { raw: { width, height, channels: 3 } });
const cover = async (width, height) => sharp(await grain(width, height).png().toBuffer())
  .composite([
    { input: await sharp({ create: { width: Math.round(width * 0.13), height, channels: 3, background: '#7a1c22' } }).png().toBuffer(), left: 0, top: 0 },
    { input: await sharp({ create: { width: Math.round(width * 0.13), height, channels: 3, background: '#1c3a7a' } }).png().toBuffer(), left: width - Math.round(width * 0.13), top: 0 },
    // some detail, as a real cover has
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><text x="40%" y="40%" font-size="${height / 10}">Title</text><circle cx="55%" cy="65%" r="${width / 6}" fill="#c48a2c"/></svg>`), left: 0, top: 0 },
  ])
  .jpeg()
  .toBuffer();
const small = await cover(300, 450), big = await cover(600, 900);
const grey = await sharp({ create: { width: 128, height: 190, channels: 3, background: '#cccccc' } }).png().toBuffer();
const reply = (body, type = 'application/json') => new Response(body instanceof Uint8Array ? body : JSON.stringify(body), { status: 200, headers: { 'content-type': type } });

globalThis.fetch = async (input) => {
  const url = String(input);
  if (url.includes('openlibrary.org/api/books')) {
    // (A book whose author nobody has written down.)
    if (url.includes('9780000000026')) return reply({ 'ISBN:9780000000026': { title: 'A Book by Nobody' } });
    if (url.includes('9780000000002')) return reply({ 'ISBN:9780000000002': { title: 'A Catalogued Book', authors: [{ name: 'Ada Writer' }], cover: { large: 'https://covers.example/small.jpg' } } });
    return reply({});
  }
  // Searched by title: one book, in English, with a big cover (a title in Arabic must not take it).
  if (url.includes('openlibrary.org/search.json') && url.includes('title=')) return reply({ docs: [{ title: 'Searchable Book: A Subtitle', author_name: ['Bea Finder'], cover_i: 77, number_of_pages_median: 222 }] });
  if (url === 'https://covers.openlibrary.org/b/id/77-L.jpg') return reply(new Uint8Array(big), 'image/jpeg');
  if (url.includes('googleapis.com/books') && url.includes('intitle')) return reply({ totalItems: 0 });
  // Goodreads' search page: an Arabic edition with its cover (two of them: the more read one wins).
  if (url.startsWith('https://www.goodreads.com/search')) {
    if (!decodeURIComponent(url).includes('كتاب عربي')) return reply(new Uint8Array(Buffer.from('<html><body></body></html>')), 'text/html');
    const row = (cover, ratings) => `<tr itemscope itemtype="http://schema.org/Book"><td><img alt="كتاب عربي" class="bookCover" src="https://covers.example/${cover}._SX50_.jpg"></td><td><a class="authorName"><span>مؤلف</span></a><span class="minirating">4.1 avg rating — ${ratings} ratings</span></td></tr>`;
    return reply(new Uint8Array(Buffer.from('<html><body><table>' + row('gr-less', 3) + row('gr', '1,204') + '</table></body></html>')), 'text/html');
  }
  if (url === 'https://covers.example/gr.jpg') return reply(new Uint8Array(big), 'image/jpeg');
  if (url.includes('googleapis.com/books')) {
    if (!url.includes('9780000000002')) return reply({ totalItems: 0 });
    return reply({ items: [{ id: 'vol1', volumeInfo: { title: 'A Catalogued Book', authors: ['Ada Writer'], pageCount: 412, industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780000000002' }], imageLinks: { thumbnail: 'http://books.google.com/books/content?id=vol1&printsec=frontcover&img=1&zoom=1&edge=curl' } } }] });
  }
  if (url === 'https://covers.example/small.jpg') return reply(new Uint8Array(small), 'image/jpeg');
  if (url.includes('books.google.com/books/content') && url.includes('zoom=0')) return reply(new Uint8Array(big), 'image/jpeg');
  if (url.includes('books.google.com/books/content')) return reply(new Uint8Array(grey), 'image/png');
  if (url === 'https://covers.example/mine.jpg') return reply(new Uint8Array(big), 'image/jpeg');
  return new Response('not found', { status: 404 });
};
