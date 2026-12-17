// Stands in for the book catalogues in tests: Open Library knows the title and author, Google Books the
// page count, and the cover is a small generated JPEG (dark red on its left edge, where the spine is).
import sharp from 'sharp';

const cover = await sharp({ create: { width: 300, height: 450, channels: 3, background: '#e8e0d0' } })
  .composite([{ input: await sharp({ create: { width: 40, height: 450, channels: 3, background: '#7a1c22' } }).png().toBuffer(), left: 0, top: 0 }])
  .jpeg()
  .toBuffer();
const reply = (body, type = 'application/json') => new Response(typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body), { status: 200, headers: { 'content-type': type } });

globalThis.fetch = async (input) => {
  const url = String(input);
  if (url.includes('openlibrary.org/api/books')) return reply({ 'ISBN:9780000000002': { title: 'A Catalogued Book', authors: [{ name: 'Ada Writer' }], cover: { large: 'https://covers.example/large.jpg' } } });
  if (url.includes('googleapis.com/books')) return reply({ items: [{ volumeInfo: { title: 'A Catalogued Book', authors: ['Ada Writer'], pageCount: 412, industryIdentifiers: [{ type: 'ISBN_13', identifier: '9780000000002' }] } }] });
  if (url === 'https://covers.example/large.jpg') return reply(new Uint8Array(cover), 'image/jpeg');
  return new Response('not found', { status: 404 });
};
