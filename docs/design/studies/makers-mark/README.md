# Maker’s mark studies

**Status: Hassan selected A for refinement. The final master and full identity system are still open; the live site is unchanged.**

## Compare the proofs

- [Editable Figma board](https://www.figma.com/design/iCL6hwqjKY5TXJzODSKcAr/Hassans-Digital-Space-Makers-Mark-Studies?node-id=7-2)
- [Responsive browser proof](./index.html)
- [Browser proof image](./proof-board.png)
- [Figma board image](./figma-proof-board.png)
- [Pen-loop refinements and size tests](./pen-loop-refinement/README.md)

All three options use the same English wordmark, temporary navy ink and warm paper. Each is shown as a primary lockup, a 16/32/48 px favicon, a circular avatar, a 3:1 social banner and a 1.91:1 link preview with the Arabic title **النظرات**. In Figma, the names, captions and Arabic sample are native text layers; the marks and desk still life are editable vectors.

### A · Pen loop

Hassan chose this open stroke, which joins a handwritten line with the loose cable on his desk. The follow-up [refinement study](./pen-loop-refinement/README.md) compares the current form, a cleaned solid, and a single-stroke drawing at four favicon sizes and in two share formats.

### B · Bookplate

A folded-page silhouette, drawn as a solid stamp. It connects the habits of collecting and sharing, and has the strongest shape at favicon size. Check whether it reads as a book/page rather than a generic leaf or open-book icon.

### C · Wordmark only

The name carries the main lockup. A letter H from the wordmark fills the small avatar and favicon slots. This tests whether a separate symbol is needed at all.

## What is and is not being decided

This comparison isolates the mark. The type and color are held steady as controls, not proposed as the finished brand system. Arabic type is also open: the browser proof uses the bundled Noto Naskh Arabic; the Figma proof uses the available Amiri family. The title and author are real sample text; the English link-preview description and social banner are layout specimens, not final copy or exported metadata.

The desk still life is an original vector drawing based on the objects Hassan described. It is a secondary illustration for the banner and share card; the identity should still work when that drawing is absent.

## Source files

| File | Use |
| --- | --- |
| `loop.svg`, `fold.svg` | One-color symbol masters used in the browser proof |
| `initial.svg` | Wordmark-derived H option for the browser proof |
| `wordmark.svg` | Outlined reference wordmark used in the browser proof |
| `loop-lockup.svg`, `fold-lockup.svg` | Browser lockups assembled from the symbol and wordmark |
| `desk-print.svg` | Reusable desk still-life line drawing |
| `index.html` | Responsive side-by-side application proof |
| `proof-board.png` | Browser screenshot for quick review |
| `figma-proof-board.png` | Editable Figma board render |
| `naskh-arabic.woff2`, `NotoNaskh-OFL.txt` | Arabic specimen font and its SIL Open Font License |

The vectors were drawn in code. No AI-generated artwork or personal photo is used. Preserve the chosen source as an editable vector, then derive favicon, avatar, banner and link-preview exports from it after Hassan chooses or asks for another round.
