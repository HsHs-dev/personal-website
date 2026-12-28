/**
 * npm run cv (and every build): reads my CV, public/cv.pdf, into src/site/cv/cv.json, so the page at /cv
 * is the same sheet. To change the CV, replace public/cv.pdf (or do it at the desk), run this, and commit both.
 * What it expects of the PDF, and the reading itself: src/site/cv/read.ts.
 */
import { readFile, writeFile } from 'node:fs/promises';
import * as fontkit from 'fontkit';
import { getDocument, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { decompress } from 'wawoff2';
import { readCv, unreadable } from '../src/site/cv/read.ts';

const font = async (weight) => fontkit.create(Buffer.from(await decompress(await readFile(`src/site/cv/fonts/heros-${weight}.woff2`))));
const [regular, bold] = [await font('regular'), await font('bold')];
const widthOf = (text, isBold) => { const one = isBold ? bold : regular; return one.layout(text).advanceWidth / one.unitsPerEm; };
const doc = await getDocument({ data: new Uint8Array(await readFile('public/cv.pdf')), fontExtraProperties: true, verbosity: VerbosityLevel.ERRORS }).promise;
const cv = await readCv(doc, widthOf), why = unreadable(cv);
if (why) throw new Error('public/cv.pdf was read, but the page can’t be made from it: ' + why + '. See src/site/cv/read.ts for what it expects.');
await writeFile('src/site/cv/cv.json', JSON.stringify(cv, null, 1) + '\n');
const count = (kind) => cv.pages.flatMap((p) => p.blocks).filter((b) => b.kind === kind).length;
console.log(`CV of ${cv.updated}: ${cv.pages.length} page, ${count('heading')} sections, ${count('entry')} entries.`);
