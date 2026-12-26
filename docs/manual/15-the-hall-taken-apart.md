# 15. The hall, taken apart

**In short:** `/apart` builds the same hall as the home page, takes it over, and moves its layers away from each other in space. Because the hall's camera sees near and far at the same size, moving a layer towards you changes nothing until the camera walks round.

People will ask you about this page more than about any other. After this chapter you can explain each of the eight layers yourself. Read it with `/apart` open, and take each layer out as you go.

## Build it up

### Step 1: a pile of glass

Draw a house on one sheet of glass, its shadow on a second, its name on a third. Stack them and look from the front: one picture. Look from the side: three sheets. That is the whole trick, and the home page was already built that way.

### Step 2: why the lever can lie at zero and nothing shows

In most 3D, things that come nearer grow. The hall's camera is *orthographic*: size does not depend on distance. So a sheet can stand anywhere along the line you look down, and the picture is the same to the pixel. Each layer has two depths, together and apart:

```ts src/site/apart/takeApart.ts
const DEPTH: Record<LayerId, [together: number, apart: number]> = { words: [3.2, 10.5],
```

The lever only mixes the two. What makes you *see* it is the camera, which walks round to the left at the same time.

### Step 3: the real hall, not a copy

A copy would be out of date after your next change to a door. So `takeApart` calls the same `createDoorScene` as the home page and then says `handOver()`: the scene stops drawing and listening, and gives its parts away. From there on this page draws them.

### Step 4: what isn't 3D

The words, the floor and the patch of sun on it are HTML and CSS. They come as photographs of the page with everything else hidden (`scripts/apart-pictures.mjs`), each laid on a flat sheet.

The shade is different: it depends on what stands in the hall. Take the doors out, and their shade has to go too. So `workOutShade` works it out again, from the hall's own camera, and keeps it on a sheet.

### Step 5: only for those who come

Three.js is 146 KB. The page's words arrive as plain HTML, and `takeApart.ts` is imported after that. Without 3D the page is those eight texts, to read.

## The eight layers, as you would tell them

| Layer | What to say | If they ask further |
|---|---|---|
| The words | "Everything you can click is HTML over the canvas. The 3D is a drawing of those links." | It works without JavaScript, and a screen reader never meets the canvas. [Chapter 2](02-the-hall.md) |
| The shade | "Ambient occlusion: less light gets into corners. It's worked out from depth at half the resolution, and blurred." | It is laid over the picture with its own alpha, because the page's floor shows through the canvas and must get dark too. |
| The doors | "Boxes and cylinders. The wood and the book spines are drawn with canvas 2D when the page opens, so there are no image files." | Parts that never move are merged into one mesh: fewer orders to the graphics card. |
| The window | "A spotlight that carries a picture, a *gobo*, as in a theatre. The leaves move in the picture." | The hall is lit twice, with and without this light, and every frame mixes the two. [Chapter 3](03-drawing-it-cheaply.md) |
| The walls | "An orthographic camera would see a side wall as a line. So it faces you, and is painted in perspective." | Its normals point into the room, so the light still falls on it as if it were turned. |
| The floor | "CSS. The sun on it is an SVG: the window's corners, projected with the same arithmetic as the spotlight." | `reportFloorLight` in `scene.ts` |
| The photograph | "Shown until the 3D is ready. `layout.ts` places both, so nothing jumps." | That arithmetic runs in a tiny script inside the HTML, before any other script has loaded. |
| Behind the wall | "Two functions on Cloudflare and one SQL database. Everything else is files." | [Chapter 9](09-the-server.md) |

And the question that always comes: *why do all this for a portfolio?* An honest answer is better than a clever one. You wanted a place that feels like a home, and each of these tricks is there because the simple way was too slow or jumped.

## Pieces

### `src/site/apart/Apart.tsx`, `src/site/apart/apart.css`
The page: the lever, the names, the card about a layer, and the plain text where there is no 3D. It holds what was chosen, and tells `takeApart` with `look`.

### `src/site/apart/takeApart.ts`
The hall coming apart. Read it in this order: `DEPTH`, then `place` (where everything stands), then `frame` (what happens each frame), then `workOutShade`.

### `src/site/apart/backstage.ts`
The chalk drawing behind the wall.

### `src/site/apart/stage.ts`, `src/site/apart/theApart.ts`, `src/site/apart/pictures.json`
The size of the window the hall is seen in, your words out of `content/hall.json`, and the photographs' fingerprint.

### `scripts/apart-pictures.mjs`
Photographs the page's own layers, by day and by night.

### `src/site/admin/ApartForm.tsx`
The words about each layer, in the back office under the hall.

## Do it yourself

| You want | Look in |
|---|---|
| other words, another order | the back office, *Rooms*, *Hall*, or `apart` in `content/hall.json` |
| layers further apart | `DEPTH` in `takeApart.ts`, the second number |
| to look from another side | `yaw` and `pitch` in `place` |
| a heavier or lighter lever | the two numbers of the spring in `frame`: `81` is its strength, `18` its brake. For no overshoot, the brake is twice the square root of the strength |

**After changing the rug, the sign, the names or the floor**, take new photographs, as for the hall:

```sh
npm run dev -- --port 5180
node scripts/apart-pictures.mjs      # in a second terminal
```

## Try it

1. Set the first number of `words` in `DEPTH` to `9`. Pull the lever back to zero. Nothing has changed. Why?
2. Now set `camera` in `place` to turn a little even at zero (`turn.x + 0.2`). What do you see, and which door gives it away first?
3. Take out the window, then the shade. Which of the two makes the hall look more like a drawing?

## Check yourself

<details><summary>Why is the shade worked out again when the doors are taken out, but not when the light is turned down?</summary>

The shade comes from how close things stand to each other, not from the light. Light changes nothing about that. A missing door does.
</details>

<details><summary>Why is this page not simply part of the colophon?</summary>

It needs the 3D code, which is heavy, and the colophon doesn't. It also has an address of its own now, and an address can be sent to somebody.
</details>
