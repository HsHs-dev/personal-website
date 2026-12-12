# Type for a name, a note and a book

**Current proof:** [Compare three bilingual type routes alongside the light/dark palette studies](../studies/identity-foundations/README.md). This newer specimen keeps the selected pen-loop mark and the copy constant so type can be judged independently of color.

Hassan chose an English site name and equal typographic care for Arabic content. The wordmark can have its own lettering. The type system still has to carry an Arabic title on a shelf, a paragraph about Arabic literature, a long English project title, and a message preview that mixes both scripts.

![Browser study with the same English site name, room names, Arabic book title and author in Rubik, Almarai and a Bricolage and Noto Naskh pairing](type-trial.png)

## What the first specimen tells us

Read the three columns at actual size. They use the same content, a 294 px text measure and a 40 px English title in Chrome. The English name breaks after “Hassan’s” in Rubik and after “Digital” in the other two. That changes which words a reader sees as a unit. Test a deliberate two-line lockup for compact uses. Keep article headings free to wrap with the text. This plate is a research specimen. The Arabic practice sentence is sample text, not a quotation from Hassan or Al-Manfaluti.

| Trial | What it buys | Where to challenge it |
| --- | --- | --- |
| Rubik for English and Arabic | A compact family can carry the name, labels and book metadata. Its soft corners could connect the desk equipment and illustrated doors. | A full page of Arabic prose and the same page in English. Judge reading comfort and whether the headings have enough character for a personal imprint. [Rubik source and license](https://github.com/google/fonts/tree/main/ofl/rubik) |
| Almarai for English and Arabic | An Arabic-led design gives the Arabic name and author a clear presence. The same letters work in compact interface labels. | Compare optical weight with the Latin paragraph, especially at small sizes. Check the long author name beside a short English shelf category. [Almarai source and license](https://github.com/google/fonts/tree/main/ofl/almarai) |
| Bricolage Grotesque for Latin with Noto Naskh Arabic | Bricolage brings an expressive display voice already familiar on this site. Naskh gives the book a different written rhythm and a candidate for longer reading. | In the trial the Arabic looks smaller at the same nominal size. Adjust size and line height separately; inspect dots, marks, short lines and a full paragraph before comparing again. Test a quieter Latin prose face if display character becomes tiring. [Bricolage source](https://github.com/google/fonts/tree/main/ofl/bricolagegrotesque) · [Noto Naskh Arabic source](https://github.com/google/fonts/tree/main/ofl/notonaskharabic) |

Keep the first two as controls when introducing more fonts. A two-script reading system is a successful candidate if it works with just one family. The screenshot establishes wrap and relative appearance for the given content; it does not settle preference or long-form legibility.

## The rest of the type bookmarks

| Faces | Useful trial | Cost or limit |
| --- | --- | --- |
| Karmina | Test a paragraph of reflective English prose beside a Naskh paragraph. Compare its text color and punctuation with the existing Literata. | Commercial font available through Adobe Fonts. Investigate the intended web and export license before selecting or bundling it. [Karmina](https://fonts.adobe.com/fonts/karmina) |
| PP Neue Montreal, Wotfard | A precise English UI beside warm illustrations. Put the two candidates on identical room labels. Inspect capital W, lowercase a, spacing and weight at actual label size. | A specimen or trial is insufficient evidence of permission to redistribute a webfont. PP's Arabic offering should be evaluated as a specific font package. Wotfard's Arabic coverage was not established here. [Pangram Pangram](https://pangrampangram.com/products/neue-montreal) · [Atipo](https://www.atipofoundry.com/fonts/wotfard) |
| Anton, Barlow Condensed, Lilita One | Test one doorplate or a large poster title if an individual illustration calls for lettering. | All three lack an advertised Arabic subset in Google Fonts. Condensed capitals and novelty display weights can overwhelm the small room label. [Anton](https://fonts.google.com/specimen/Anton) · [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) · [Lilita One](https://fonts.google.com/specimen/Lilita+One) |
| VT323, Space Mono, Iosevka, Sarasa | Compare a code fragment or a small technical annotation. A terminal accent might belong in Work or in a detail on the desk. | Keep enough width for technical strings on a phone. VT323 and Space Mono list no Arabic subset. Iosevka's many variants and Sarasa's CJK coverage solve different problems from Arabic paragraph setting. [VT323](https://fonts.google.com/specimen/VT323) · [Space Mono](https://fonts.google.com/specimen/Space+Mono) · [Iosevka](https://typeof.net/Iosevka/) · [Sarasa](https://picaq.github.io/sarasa/) |
| Sriracha | A handwritten note in an illustration. Compare with a simple drawing of actual pen marks when a note needs no literal words. | The Google Fonts metadata lists Thai and Latin coverage. Using it for Arabic handwriting would silently substitute a different face. [Sriracha](https://fonts.google.com/specimen/Sriracha) |

Google Fonts' family metadata identifies Rubik, Almarai and Noto Naskh Arabic as OFL families with Arabic and Latin subsets. Bricolage, Anton, Barlow Condensed, Sriracha, Lilita One, VT323 and Space Mono list OFL and omit an Arabic subset. Verify the **specific files** chosen for production, retain their license notices, and test glyph fallback. A Latin-only export of a multilingual family can still fail an Arabic title. [Google Fonts source repository](https://github.com/google/fonts)

## The proof to ask Hassan to read

1. Set the site name on one line, on two lines and beside a small one-color mark. Check apostrophe, baseline and space between symbol and name.
2. Set **النظرات** and **مصطفى لطفي المنفلوطي** in a Library listing, a share card and a narrow article byline. Put a year and a Latin term alongside Arabic. Check reading order, punctuation, clipping and line breaks. For an Arabic passage set language and direction on the passage; isolate unknown-direction inline titles.
3. Add a paragraph by Hassan in each language when available. A specimen with a title alone cannot tell us if he would enjoy reading a whole post. Add diacritics in a separate stress test. Test long words at 320 CSS px and increased browser text size.
4. Compare in daylight and night colors, loaded and fallback fonts, and a screenshot of the actual raster share export. For the selected family, record font file, weight, axes, subset, fallback order, size and line height for each role. Reuse the same definitions in the site and export process. [W3C inline bidirectional text guidance](https://www.w3.org/International/articles/inline-bidi-markup/)
