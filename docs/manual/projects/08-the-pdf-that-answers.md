# Project 8: The PDF that answers

**In short:** drop a CV as a PDF, and get the same sheet back as a real web page on which every claim can open its proof. Nothing is uploaded.

**Size:** three weeks for something others can use. **Language:** TypeScript in the browser. **You need first:** the DOM, a little typography. **In the site:** [chapter 7](../07-rooms-of-words.md).

## What you are building

A page with one large field: "Drop your CV here". A second later the sheet stands there, looking the same, with words that can be selected and links that work. You mark a phrase and attach something to it: a link, a picture, a running demo. **Save** gives one HTML file that can be put anywhere.

## First ask, then build

Before any code: show five people your own `/cv` page, and ask how they send their CV today and what annoyed them last time. Don't ask "would you use this?", because everybody says yes. If nobody has the problem, you have saved three weeks.

## The idea

A PDF has no paragraphs. It has orders like "put *Hel* at (72, 700), put *lo* at (93, 700)". Lines, columns and headings exist only in the reader's eye. Your program has to do what the eye does: things at the same height are a line, a bigger gap is a new paragraph, larger and bold is a heading. That is guessing, and good guessing is a skill of its own.

## Build it in this order

1. **Get the pieces.** pdf.js, then `page.getTextContent()`. Each piece has its text and a `transform` of six numbers: the last two are its place, and the size is in the others. *Check:* print them all for your own CV.
2. **Turn it over.** A PDF counts from the bottom, the web from the top. *Check:* put each piece at its place as an absolutely positioned `span` over a picture of the page. They cover each other.
3. **Lines.** Sort by height, and join what differs by less than a small part of the text size. Within a line, a gap that is wide enough is a space, because many PDFs contain none.
4. **Links.** They are not in the text. `page.getAnnotations()` gives rectangles with an address. Whatever text lies inside one is the link.
5. **Blocks.** Heading, entry, item, text: from size, weight, bullets, and the space above. *Check:* colour each kind on the page, and look at ten different CVs.
6. **Draw it as HTML**, with real headings and lists. Width is the hard part, since your font is not theirs. Measure each line, and correct the space between its words.
7. **Marks.** Remember a mark by its *words* and what stands around them, not by its position, so that it survives the next version of the CV.
8. **Save as one file**, with everything inside.
9. **Accessibility.** Read the result with a screen reader. Here you are better than the PDF, and that is a thing to say out loud.

## Traps

- **Two columns.** Joined by height, the left and the right column become one line of nonsense. Look for an empty strip from top to bottom first.
- **Letters that lie.** Some PDFs draw *fi* as one sign, or say nothing at all about which letters their signs stand for. Notice it, and say so honestly on the page.
- **Pictures of text.** A scanned CV has no text. That is a different project. Say so.
- **Arabic and Hebrew** arrive in the order they are *drawn*. pdf.js tells you the direction of each piece. Test with a real Arabic CV early.
- **Private things.** A CV holds a phone number and an address. Nothing may leave the browser: turn the network off, and see that everything still works. Offer to leave the phone number out.

## How you know it works

A folder with twenty different CVs (made with Word, LaTeX, Canva, Google Docs) and, for each, a text file with the lines as a person reads them. The test counts how many lines are right. That number is your progress for three weeks.

**Done when:** three people who are not you have used it for an application.

## Make it yours

A version for lecture slides, a paper, a menu. A mark that shows a *running* thing instead of a link, as your own CV does.

**Why this could be a product:** everybody has a CV, few people like the tools for it, and the hard part, lines with their exact places, you have done once already.

## Then compare with the site

`src/site/cv/read.ts` reads one CV, yours, and may assume a lot. `src/site/cv/model.ts` finds its claims by their words. Make a list of everything it takes for granted. That list is the difference between a script and a product.

## Sources, in this order

- [pdf.js: getting started](https://mozilla.github.io/pdf.js/getting_started/) and its [examples](https://mozilla.github.io/pdf.js/examples/).
- [Text with its exact place](https://gist.github.com/hubgit/600ec0c224481e910d2a0f883a7b98e3): one short, old page that does steps 1 and 2. The names have changed since, the arithmetic has not.
- [Extracting text with pdf.js](https://www.nutrient.io/blog/pdfjs-server-side-text-extraction/): what is in each piece, explained.
- [pdf-text-reader](https://www.npmjs.com/package/pdf-text-reader): a small package that only does step 3. Compare its rule for lines with yours.
