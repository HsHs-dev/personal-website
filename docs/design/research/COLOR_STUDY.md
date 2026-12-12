# Material and color trials

**Current proof:** [Compare two complete light/dark systems with the same typography and content](../studies/identity-foundations/README.md). This newer specimen reports contrast against both the page and actual reading surface, and shows keyboard focus examples.

![Three examples of the same content in colors from the bookmarks](color-trials.svg)

The two screenshots are collections of colors Hassan has saved. They include near-black neutrals, warm paper, ochre, evergreen, saturated blues, bright pinks and yellows. Their presence establishes interest. They do not establish a favorite or a final pairing. The desk photograph adds a relationship the swatches alone cannot show: dark squared equipment sits against a warm wall and a pale, gently patterned surface. The photograph's lighting makes direct color sampling unreliable. The swatches below use the saved hex values.

## Three uses of the same content

| Trial | Surface | Ink | Link | Illustration detail | Ink / surface | Link / surface |
| --- | --- | --- | --- | --- | --- | --- |
| Paper and pen | #FDF6E3 | #181818 | #192882 | #D3B68C | 16.46:1 | 11.68:1 |
| Lamp after dark | #1F2223 | #FDF6E3 | #FFC627 | #282828 | 14.85:1 | 10.19:1 |
| Cloth and equipment | #FAFAFA | #062626 | #325F4B | #B97169 | 15.32:1 | 7.00:1 |

The first trial asks whether a blue pen mark on paper feels like a place for study and writing. The second tests how much the illuminated monitor and keyboard could influence night mode while keeping long text comfortable. The third tests a familiar green from the earlier site on a near-white surface. It is a useful control: if it works as well as the new proposals, there is little reason to replace the color solely for novelty. None of the lettering, alignment or names in the sheet are homepage designs.

## Where a saved color can go wrong

| Pair | Contrast | Practical interpretation |
| --- | --- | --- |
| #FFB200 on #FDF6E3 | 1.68:1 | A lamp-lit highlight inside an illustration. Use dark lettering if the yellow becomes a button fill. |
| #B97169 on #FAFAFA | 3.57:1 | A warm cloth detail. Small labels need a different foreground. |
| #282828 against #1F2223 | 1.09:1 | Gentle layering in a scene. A control whose edge is essential needs a clearer boundary. |
| #FFC627 behind #181818 | 11.30:1 | A candidate for a selected setting with dark text and a visible check. |

These ratios use the WCAG relative luminance formula on solid sRGB fills. Underline text links in prose and provide visible focus and selected states. Recheck control boundaries over their actual rendered surroundings, including the darkest and brightest frames of the 3D entrance. Light and dark modes need independent decisions for scene light, cast shadow, text, focus, paper surfaces and visited links. WCAG uses 4.5:1 for ordinary text and 3:1 for large text; essential non-text details have their own criterion. [Text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

## Next proof

Place identical English and Arabic content in each trial. Add one unselected room link, one focused room link and a short paragraph from an actual entry. Compare at reading size in daylight and a dim room. Ask Hassan which he would read for ten minutes and which could carry a professional project link. Keep illustration-only colors separate in the tokens so they cannot accidentally become caption colors.
