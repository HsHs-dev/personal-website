import { getDocument, GlobalWorkerOptions, VerbosityLevel } from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import bold from '../cv/fonts/heros-bold.woff2?url';
import regular from '../cv/fonts/heros-regular.woff2?url';
import { readCv, unreadable, type CvFile } from '../cv/read';

/** Reads a CV here in the browser, as the build will read it (scripts/cv.mjs). pdf.js comes only when somebody picks one. */
GlobalWorkerOptions.workerSrc = worker;

let pen: Promise<(text: string, isBold: boolean) => number> | undefined;
/** The widths of the sheet's own typeface, measured by the browser. */
const ruler = () => (pen ??= (async () => {
  const faces = await Promise.all([[regular, '400'], [bold, '700']].map(([url, weight]) => new FontFace('CV ruler', `url(${url})`, { weight }).load()));
  faces.forEach((face) => document.fonts.add(face));
  const paper = document.createElement('canvas').getContext('2d')!;
  return (text, isBold) => { paper.font = `${isBold ? 700 : 400} 1000px "CV ruler"`; return paper.measureText(text).width / 1000; };
})());

/** The CV in a PDF (as a data: address), or an Error that says in words why the page can't be made from it. */
export async function readPdf(data: string): Promise<CvFile> {
  const bytes = Uint8Array.from(atob(data.slice(data.indexOf(',') + 1)), (letter) => letter.charCodeAt(0));
  const widthOf = await ruler(), open = getDocument({ data: bytes, fontExtraProperties: true, verbosity: VerbosityLevel.ERRORS });
  let cv: CvFile;
  try { cv = await readCv(await open.promise, widthOf); } catch (error) { console.error(error); throw new Error((error as Error).name === 'PasswordException' ? 'it asks for a password' : 'it could not be read', { cause: error }); } finally { void open.destroy(); }
  const why = unreadable(cv);
  if (why) throw new Error(why);
  return cv;
}
