# 2. The hall: a 3D room behind an ordinary page

**In short:** the hall is a web page with a 3D drawing in the middle. The page owns every link, label and sound. The drawing owns the doors, walls and light. One small file, `layout.ts`, tells both where things stand, so they agree to the pixel.

After this chapter you can move, restyle, add or remove things in the hall without breaking the page around it.

## Build it up

### Step 1: four links

Start with what must never fail:

```html
<nav>
  <a href="/about">About</a> <a href="/work">Work</a> <a href="/library">Library</a> <a href="/garden">Garden</a>
</nav>
```

This is the hall. It works with a keyboard, a screen reader, an old phone and no JavaScript. The 3D is a *drawing of* these links. If you keep that sentence in mind, most design questions here answer themselves.

### Step 2: put a drawing under them

[Three.js](https://threejs.org/manual/#en/fundamentals) needs three things: a `Scene` (what exists), a `Camera` (from where you look) and a `WebGLRenderer` (which paints it on a `<canvas>`). A door is a group of boxes; the leaf hangs in its own group, the *pivot*, whose origin is at the hinge. Opening a door is then one number: `pivot.rotation.y`.

The camera is *orthographic*: far things are not smaller. That is why the four doors look equally straight, like a picture book, and it makes the next step possible.

### Step 3: labels that stay under their doors

A label is an HTML element. Its door is somewhere in 3D space. Every resize, someone has to say where on the page the door's foot is. The usual way is to *project* the 3D point with the camera, and `scene.ts` does that. But then the labels can only be placed after the 3D has loaded, and on a phone that takes seconds.

So the hall's plan was pulled out of the 3D into `layout.ts`: pure arithmetic from the window's size. Given a width and a height it says how large the doors are, whether they stand in a row or two by two, where the floor meets the wall, and where the book, the screen and the button go. No Three.js, no React, no DOM.

```ts src/components/doors/layout.ts
export const onPage = (plan: HallPlan, x: number, y: number, z: number) => ({ x: plan.centre + x * plan.unit, y: plan.floor - (y * COS - z * SIN) * plan.unit });
```

That line is the whole camera, written by hand. It can be so short only because the camera is orthographic.

### Step 4: show the hall before it exists

Now the plan can be used by three readers:

1. A tiny script inside the prerendered HTML (`placeHall`), before any other script has loaded. It puts the labels in place and shows finished *photographs* of the hall under them.
2. React, when it has started.
3. The 3D scene, when it is built.

All three call `planHall`, so when the real 3D fades in over the photograph, nothing moves. The photographs in `public/hall` are taken from the real scene by a script.

### Step 5: who owns what

| The page (React, HTML, CSS) | The scene (Three.js) |
|---|---|
| links, labels, focus, screen readers | doors, walls, lamp, clock, book, screen, button |
| sounds | light and shadow |
| the wooden floor, the rug, the chalk | shadows *on* that floor |
| what happens after a click | what it looks like while it happens |

They talk through a narrow door, `DoorGallery`. Down go *props* (`mood`, `hall`, `television`) and a few commands (`pullChain`, `hoverNuke`). Up come *callbacks*: `onHallLayout` reports where each thing is on screen, and the page lays an invisible real button over it. So the 3D lamp is clicked through an HTML `<button>` with a proper label. Nothing in the hall is only 3D.

### Step 6: walking through a door

Entering is one number, `progress`, from 0 to 1. `transition.ts` turns it into three others: how far the camera has gone, how opaque the room's colour is, how visible the labels are.

```ts src/components/doors/transition.ts
    travel: reduced ? 0 : ease((p - 0.16) / 0.78),
    veil: reduced ? ease(p) : ease((p - 0.66) / 0.30),
    labels: reduced ? 1 - p : 1 - ease(p / 0.25),
```

The veil hides the moment where the hall is swapped for the room. Coming back plays the same function backwards. Because it is a pure function, it has its own fast test, and someone who asks for less motion gets the same path with the camera standing still.

## Pieces

### `src/site/home/HomeRoom.tsx`
The hall as a page. It mounts `DoorGallery`, places real buttons over what the scene reports, starts the ambience, and moves the page's floor along with the camera. If you wonder "where is this wired?", it is here.

### `src/site/home/placeHall.ts`
Sets the page out before the 3D exists, and holds `HALL`: how much floor, side wall and headroom to keep. It runs once from inside the HTML, so it must stay free of React and Three.js.

### `src/site/home/home.css`, `src/site/home/home-first-paint.css`
How the hall's page parts look. The second file is **generated** by the build from the first: do not edit it.

### `src/components/doors/layout.ts`
The plan. Change a position here and the photograph, the labels and the 3D all follow.

### `src/components/doors/DoorGallery.tsx`
The React side of the 3D: it loads `scene.ts`, holds the status (`loading`, `ready`, `entering`, `arrived`, `exiting`, `error`), renders the labels, and rebuilds the hall if the browser takes the drawing away.

### `src/components/doors/scene.ts`
The largest file in the project. `createDoorScene` builds everything and returns the commands. Read it in this order: the comment above each function, then `fit` (where things stand), `setMood` (day and night), the function given to `setAnimationLoop` near the end (what happens each frame). Drawing it cheaply is [chapter 3](03-drawing-it-cheaply.md).

### `src/components/doors/transition.ts`
The timing of a walk through a door.

### `src/components/doors/types.ts`, `src/components/doors/catalog.ts`, `src/components/doors/index.ts`, `src/components/doors/README.md`
The contract between page and scene, the doors' names, and the folder's front door. Other code imports only from `index.ts` and `types.ts`.

### `src/components/doors/doors.css`
The labels, the stage and the veil.

### `src/components/doors/useSystemReducedMotion.ts`
Whether the visitor asked for less motion, as React state. It follows the setting while the page is open.

### `src/components/doors/art/models.ts`
The four doors, made of boxes, cylinders and drawn textures. `frame`, `crown` and `createDoorModel` take the door's number (0 About, 1 Work, 2 Library, 3 Garden). `mergeStill` joins parts that never move into one mesh: fewer orders to the graphics card.

### `src/components/doors/art/textures.ts`
Wood grain, paper, lettering and book spines, all drawn with canvas 2D when the hall is built. There are no image files for the doors.

### `src/components/doors/art/light.ts`
The window you never see. A spotlight carries a small picture of a window with a tree in front (a *gobo*, as in the theatre), so its light lands as four panes with moving leaves.

### `src/components/doors/art/occlusion.ts`
The soft dark in corners and under doors ([ambient occlusion](https://learnopengl.com/Advanced-Lighting/SSAO)). Without it things look pasted on the wall.

### `src/components/doors/art/sidewall.ts`
The right-hand wall in perspective, painted to continue the straight back wall, with the clock and the lamp.

### `src/components/doors/art/lectern.ts`, `src/components/doors/art/nuke.ts`, `src/components/doors/art/screen.ts`, `src/components/doors/art/clock.ts`
The guest book on its stand, the red button, the screen in the wall and the clock. Each file builds one thing and returns a small object: a `group` to place, and what it can do (`hover`, `arm`, `show`). What they *do* is [chapter 4](04-things-in-the-hall.md).

### `src/site/home/ChalkDoorLoader.tsx`
The chalk door while the hall loads. It is drawn by CSS, so it moves before any script has arrived.

### `src/site/home/ChalkLink.tsx`, `src/site/home/HallSign.tsx`
The chalk invitation on the floor and the sign with your face and links.

### `scripts/hall-pictures.mjs`, `scripts/hall-first-paint.mjs`, `src/site/home/hall-pictures.json`
The first photographs the real hall by day and night. The second makes `home-first-paint.css`. The JSON holds the pictures' sizes and a fingerprint, so browsers fetch new ones.

### `src/site/doorArt.tsx`, `src/site/share/doorMarkup.tsx`
The doors as small flat drawings, for the way out of each room and for link previews.

## Do it yourself

### Change something you can see

| You want | Look in |
|---|---|
| a door's caption | `src/content/catalog.ts` and `src/components/doors/catalog.ts` |
| the colour of a door, its frame, its handle | `art/models.ts`, near the word `brass` or the door's `type` number |
| the light of the afternoon or the night | `setMood` in `scene.ts` |
| doors further left or right | `LEFT` in `layout.ts` |
| more floor under the doors | `HALL.floorSpace` in `placeHall.ts` |

**After any visible change, take new photographs**, or visitors see the old hall for a second and then a jump:

```sh
npm run dev -- --port 5180
node scripts/hall-pictures.mjs      # in a second terminal
```

### Add a thing to the hall

Say, a coat rack left of the doors.

1. `art/coats.ts`: build a `THREE.Group` and return `{ group }`. Copy the shape of `nuke.ts`, a short one.
2. In `scene.ts`, make it where `createNuke()` is made and `scene.add` it. Place it in `fit`, next to the line that places `nuke.group`.
3. If it can be clicked, report its rectangle in `HallReport` (`types.ts`) and lay a real `<button>` or `<a>` over it in `HomeRoom.tsx`, as `NukeButton` does.
4. If it moves by itself, add it to `movers` in `placeMovers`. Otherwise it is painted into the kept picture and stands still. [Chapter 3](03-drawing-it-cheaply.md) explains why.
5. Say what phones get: there is no side space when doors stack two by two.
6. New photographs.

### Remove a thing

Take out its lines in `scene.ts` (made, placed, moved), its entry in `HallReport`, its control in `HomeRoom.tsx`, then its file. `npm run typecheck` finds what you forgot. `npm run test:doors` proves the rest still stands.

### Remove the 3D altogether

You can. Render the labels and drop `DoorGallery`: `HomeRoom` already has a version without a scene (`data-scene="none"` in `home.css`), because some visitors have no WebGL. That is a good sign about a design: the expensive part can be lifted out.

### Make it faster

That is the whole of the next chapter.

## The idea from the book

Chapter 3 measures how things are coupled with *connascence*: two pieces are connascent if changing one forces a change in the other. Before `layout.ts`, the page's CSS carried numbers copied from what the scene had worked out. Change the scene, and the numbers were silently wrong: on phones the hall jumped while loading (a [layout shift](https://web.dev/articles/cls) of 0.22, where 0.1 is already bad). Two far-apart files had to hold *equal values*, and nothing checked it.

Now both call `planHall`. They only have to agree on a *name*, the weakest form there is. That is the book's Rule of Degree, and its Rule of Locality explains why it mattered: the further apart two pieces are, the weaker their coupling should be.

## Try it

1. In the console on the local site, type `__hall.models[2].model.target = 1.1`. The Library's door swings open. `__hall` exists only in development.
2. Change `LEFT` in `layout.ts` to `2`. The labels and the 3D doors move together. The photograph under them does not, until you take new ones. Now you know what `hall-pictures.mjs` is for.
3. Turn WebGL off (Chrome: `chrome://flags`, or start it with `--disable-3d-apis`) and use the hall with the Tab key only.

## Check yourself

<details><summary>Why is the lamp's button an HTML element, when the lamp is 3D?</summary>

A pixel in a canvas has no name, cannot take focus, and does not exist for a screen reader. The button gives all three for free. The scene only reports where to put it.
</details>

<details><summary>Someone resizes the window while the 3D is still loading. What keeps the labels right?</summary>

A `ResizeObserver` in `HomeRoom` calls `placeHall` again. It needs only the plan, not the scene.
</details>

<details><summary>What would a perspective camera break?</summary>

`onPage`. Distance would change size, so one line of arithmetic would become a matrix, the photographs would no longer fit every window, and the inline script would have to carry far more code.
</details>
