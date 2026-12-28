# One evening each

**In short:** four small things from this site that can be finished in one sitting. Each holds one idea that you will meet again.

## A barcode from thirteen digits

**The idea:** information can hide in *how* something is written. An EAN-13 has twelve drawn digits, and the thirteenth is not there: the choice of pattern for the first six tells you what it is.

1. **The last digit** is a check. Multiply the first twelve by 1, 3, 1, 3, …, add them up, and take what is missing to the next ten. *Check:* 978030640615 needs a 7.
2. **Seven bars a digit.** One table of ten patterns, `0001101` for 0 and so on. The right half uses the same table with black and white swapped. A third table is the right one read backwards.
3. **The first digit** picks, for each of the six on the left, the first or the third table.
4. **Put it together:** `101`, six digits, `01010`, six digits, `101`. *Check:* exactly 95.
5. **Draw it** as one SVG path. Leave white space at the sides, eleven bars on the left and seven on the right, or no scanner finds the beginning.

**Done when** a phone reads it. **Then** write the reader: a row of dots from a photograph back to thirteen digits.
**In the site:** `src/site/library/barcode.ts`. **Source:** [International Article Number](https://en.wikipedia.org/wiki/International_Article_Number), with all the tables.

## A hand-drawn line with fewer points

**The idea:** recursion you can see. Keep the two ends. Find the point that is farthest from the straight line between them. If it is near enough, throw everything between away. If not, keep it, and do the same on both sides of it.

1. A canvas you can draw on, with a dot for each point.
2. The distance from a point to a line, by the area of a triangle. *Check:* when both ends are the same point, you divide by zero.
3. The function, about ten lines, and a slider for "near enough".
4. Show how many points are left. *Check:* a signature keeps its look with a tenth of them.

**Done when** you can move the slider and watch corners survive while curves turn into straight pieces. **Then** try it on the outline of a country, and see why two neighbours simplified apart no longer fit together.
**In the site:** `plain` in `src/site/admin/pad.ts`. **Source:** [the Ramer–Douglas–Peucker algorithm](https://en.wikipedia.org/wiki/Ramer%E2%80%93Douglas%E2%80%93Peucker_algorithm).

## A calendar that knows Ramadan

**The idea:** a date is not a number. It is a number, a calendar, a place and an agreement about when a day begins.

1. Ask the browser: `new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' })`. *Check:* `resolvedOptions().calendar` is really `islamic-umalqura`. A browser that doesn't know it answers with another calendar, and says nothing.
2. There is no function for the other way. Walk through the days until the month is 9 and the day is 1.
3. In that calendar a day begins at sunset. So "is it Ramadan now?" is already yes on the evening before. The site simply takes six o'clock in Riyadh. Work out the real sunset, if you like astronomy.
4. The moon decides in the end. Leave a place where a person can move the beginning by one day.
5. Tests with a clock you hand in, never with the real one. *Check:* one minute before it begins, one after, and the last evening before Eid.

**Done when** a page counts down to the next one, for anybody, in any time zone.
**In the site:** `src/content/dress.ts` and `tests/dress.test.mjs`. **Source:** [`Intl.DateTimeFormat`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat) at MDN.

## A photograph printed in dots

**The idea:** a printer has one ink. It makes grey by changing the *size* of its dots. You can have that with no script: blurred dots plus the picture, and then so much contrast that every spot has to decide between black and white. Where the picture is dark, more of each blurred dot falls on the black side, so the dot grows.

1. A repeating `radial-gradient`, soft from black to white, a few pixels wide.
2. The picture in grey, laid over it with a blend mode (`multiply`, `screen` or `soft-light`: try all three).
3. `filter: contrast(…)` on the box *around both*, not on the picture. *Check:* take it away, and see what it really worked with.
4. Turn the dots by 45 degrees. Real newspapers do, because the eye is good at seeing upright rows.

**Done when** a portrait can be recognised from across the room and falls into dots up close. **Then** do it in four colours, each pattern turned by its own angle. Or do it properly, in a program, and compare.
**In the site:** `.paper-photo` in `src/site/paper/paper.css`. **Sources:** [CSS halftone patterns](https://css-irl.info/css-halftone-patterns/) by Michelle Barker, [a halftone in three declarations](https://frontendmasters.com/blog/pure-css-halftone-effect-in-3-declarations/), and [a longer one with colours](https://leanrada.com/notes/pure-css-halftone/).
