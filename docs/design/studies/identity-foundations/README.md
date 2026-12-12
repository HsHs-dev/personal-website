# Identity foundations: type and color

**Status: comparison study.** Hassan selected the pen-loop direction for refinement. A1, the cleaned filled mark, is the shared working sample. This file presents type and palette choices; it does not approve the logo, typography, colors, or homepage copy.

## Proofs

- [Responsive browser proof](./index.html)
- [Desktop capture](./type-color-desktop.png) · [Phone capture](./type-color-mobile.png)
- [Editable Figma typography board](https://www.figma.com/design/iCL6hwqjKY5TXJzODSKcAr/Hassans-Digital-Space-Makers-Mark-Studies?node-id=16-3)
- [Editable Figma color board](https://www.figma.com/design/iCL6hwqjKY5TXJzODSKcAr/Hassans-Digital-Space-Makers-Mark-Studies?node-id=16-53)
- [Typography board image](./figma-type-board.png) · [Color board image](./figma-color-board.png)

## What is being held steady

The name, room labels, sample English and Arabic copy, and selected pen-loop direction stay the same. The typography question is whether one bilingual family is enough, or whether the Latin display face and Arabic reading face should be separate. The color question is whether the site's interface should inherit the warm desk and green direction already in the design tokens, or move toward Hassan's paper, blue, charcoal, and amber swatches.

The copy is a specimen, not proposed homepage language. The English sample says: “I write about what I’m learning, the projects I make, books I return to, and small things I notice.” The Arabic passage includes the Latin term `health data` and year `2026` so mixed-direction text, punctuation, and numbers can be checked alongside the book title and author. It is not a quotation or final Arabic prose.

## Type candidates

| Candidate | Strength to test | Cost to test |
| --- | --- | --- |
| Rubik in both scripts | One friendly family could cover the wordmark setting, rooms, posts, metadata, and interface. | Check that its rounded familiarity still feels personal and that Arabic holds up over a full post. |
| Almarai in both scripts | Its Arabic-first construction gives the script a clear role while retaining a consistent family. | Judge how the Latin shapes sit beside the Arabic, especially the site name and tiny navigation labels. |
| Bricolage Grotesque + Noto Sans Arabic | The expressive Latin voice from the existing site paired with an Arabic family available in Figma and the browser. | Two font families require optical size and line-height tuning. Decide whether the extra character is worth the extra system. |

The three are loaded as local WOFF2 subsets containing the study's sample characters, so the proof works without fetching a font at viewing time. Their OFL license texts and the [CSS2 API response](./assets/google-font-subsets.css) are next to the assets. Bricolage Grotesque is loaded from the existing project asset. The [Google Fonts CSS2 API](https://developers.google.com/fonts/docs/css2) supports requesting particular families and weights; the trial uses glyph subsets solely to keep its assets small.

## Color candidates and contrast

Ratios below use the WCAG relative-luminance formula for the foreground and exact solid background. Results are rounded for display only; the pass/fail decision used the full calculated values. Ordinary text and link pairs all exceed 4.5:1. The focus colors also exceed 3:1 against their neighboring flat page and surface colors. The real homepage still needs a contrast check over illustration, shadow, and hover states.

| Candidate | Light pairings, page / surface | Dark pairings, page / surface |
| --- | --- | --- |
| Warm paper + evergreen | Text 10.91 / 11.92 · secondary 5.41 / 5.91 · link 8.95 / 9.78 · focus 5.20 / 5.68 | Text 12.85 / 10.20 · secondary 9.30 / 7.38 · link and focus 9.20 / 7.29 |
| Paper, blue ink + amber | Text 16.46 / 17.32 · secondary 7.59 / 7.99 · link and focus 11.68 / 12.29 | Text 14.85 / 13.03 · secondary 8.91 / 7.82 · link and focus 10.19 / 8.94 |

Button label contrast is 7.73:1 in light and 9.20:1 in dark for the warm system, and 11.30:1 in both themes for the paper/ink system. The browser proof shows the keyboard focus ring so its size and separation can be judged as well as its color.

Both candidates use separate day and night palettes rather than simply inverting colors. In the warm candidate, the dark action uses honey with deep-ocean text (9.20:1). In the paper/ink candidate, the light action uses blue with cream text (11.68:1), and the dark action uses amber with near-black text (11.30:1). The muted panels are for hierarchy, not for carrying essential boundaries.

The light warm-green colors are present in the existing [design token draft](../../tokens.json). They are still a candidate. That draft currently assigns different type families to individual rooms; this study tests whether a smaller site-wide type system is easier to recognize and maintain. Room illustration pigments may still differ while body text, links, and controls use these shared semantic roles.

## Research and source notes

- Google Fonts family source and license: [Rubik](https://github.com/google/fonts/tree/main/ofl/rubik), [Almarai](https://github.com/google/fonts/tree/main/ofl/almarai), [Noto Sans Arabic](https://github.com/google/fonts/tree/main/ofl/notosansarabic).
- Google Fonts documents the CSS2 API's family, axis, and weight syntax in its [official guide](https://developers.google.com/fonts/docs/css2).
- WCAG 2.2 requires at least 4.5:1 for ordinary text and 3:1 for large text under Success Criterion 1.4.3, and 3:1 for visual information necessary to identify a user interface component under 1.4.11: [text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).
- The desk photograph and saved swatches are directional references, not sampled production colors. The photograph's mixed lighting is not reliable evidence for exact hex values.
- The [reference atlas](../../research/REFERENCE_ATLAS.md) records what was and was not inspected from the portfolio references. This round uses the existing desk, Maggie Appleton, and Figmouse notes; it does not claim to have exhaustively studied every bookmark.

## Next decision

After comparing the local proof at desktop and phone sizes, choose a type route and a palette route—or point to a specific part that feels right and ask for a revised combination. Then stress-test the leading pair on an unillustrated paragraph, a project list, an Arabic Library record, and the home entrance in both themes. Only after that should these candidates be turned into identity-level tokens and used to change the live site.
