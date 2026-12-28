# 3. Drawing it cheaply

**In short:** lighting the hall takes longer than one frame lasts. So it is lit twice, kept as two pictures, and every frame only mixes those two and redraws the few things that move.

This is the most technical chapter. It is also the closest to the engine work you want to do later. After it you can add something moving without making the hall slow, and you can tell *why* a frame is slow.

## Build it up

### Step 1: the budget

A 60 Hz screen asks for a picture every **16.7 ms**. Everything has to fit in that: your code, the graphics card, the browser itself. The hall has soft shadows from two lights, reflections and corner shading. Drawn fully, it took 19 ms on an Intel laptop chip. Every second frame came late, and a late frame is what people call *lag*.

### Step 2: do not draw

The cheapest frame is the one you skip. The scene keeps a flag, `dirty`. Whatever changes something visible calls `invalidate()`. If nothing did, the loop returns at once:

```ts src/components/doors/scene.ts
    if (!dirty && !entry && !moodTransition) return;
```

A hall that stands still costs nothing. But this hall never stands still. A tree sways outside the window and its shadow moves over the walls.

### Step 3: what really changes?

Look at the tree's shadow. The wall does not change. The doors do not. The shape of the light on them does not. Only *how much* of the window's light gets through at each point changes.

So light every pixel at the two extremes:

- **dark**: the hall with the window's light off;
- **bright**: the hall with the window's light fully on.

Any moment in between is a mix of the two, and the mix is decided, pixel by pixel, by the leaves:

```
pixel = dark + (bright - dark) × how much light passes the leaves here
```

That is `plates.ts`. Three pictures are kept: dark, bright, and *place*, which stores for each pixel where it falls in the window's picture. The per-frame work becomes one rectangle with four texture reads. About ten times cheaper.

The word for this is *baking*, and lightmaps in games are the same idea. A 1996 game did it to run at all; you do it so a laptop fan stays quiet.

### Step 4: mix light, not colours

A detail that is easy to get wrong. The numbers in a finished picture are not amounts of light. They have been squeezed for the screen twice: by a *tone curve* (so that bright things do not burn out) and by [sRGB](https://en.wikipedia.org/wiki/SRGB) (so that dark shades get enough numbers). The average of two squeezed numbers is not the squeezed average. So the shader undoes both squeezes, mixes, and applies them again: `toLight` and `toScreen` in `plates.ts`.

### Step 5: things that do move

Doors swing, the clock's pendulum too, the lamp's chain is pulled. For each such *mover* the scene knows the rectangle on screen that it can touch, with room for its shadow. Each frame the kept hall is laid down first, and then only those rectangles are drawn the long way. The card is told to ignore everything outside them (a *scissor*), and the camera is told it is looking at a part of a bigger picture (`setViewOffset`).

If a mover's rectangle is too small, what sticks out never gets redrawn. That was the bug of the "detached" pendulum: the rectangle covered the clock's head only.

### Step 6: when the camera moves

Walking through a door changes every pixel, so nothing kept is of use. Then the scene is drawn whole, but smaller, down to 62%, and scaled up. In 0.9 seconds of motion nobody sees it.

This is where the picture shrank into a corner on 24 December. `layKept(0)` lays a picture fully over another by setting the card's blend amount to 0. Three.js remembers the last amount it sent, to avoid sending it twice. After other blending it resets its *memory* to 0 without telling the *card*. So it skipped the 0, and the card still used the last step of the day-to-night fade: nearly invisible. The fix does not send a better number. It stops blending at all when there is nothing to blend:

```ts src/components/doors/plates.ts
      overMaterial.blending = gone > 0 ? THREE.CustomBlending : THREE.NoBlending;
```

The lesson is general. **A cache that can disagree with the thing it caches will, one day.** When you see "it works until you first do X", look for remembered state.

### Step 7: starting without freezing

Building the hall takes about a second of work on a slow computer. Done in one go, the page freezes and the chalk door stops moving. So it is cut into slices, and between two slices the browser gets a turn. *Generators* make this pleasant to write:

```js
function* build() {
  makeWalls();  yield;
  makeDoors();  yield;
  makeShadows();
}
for (const _ of build()) await breathe();   // let the page live between steps
```

The worst offender is the first use of each *shader*, a small program that the graphics driver has to compile. `renderer.compile` starts them all at once, in parallel, and `firstFrame` then draws each kind of material once into a single pixel, one per slice.

### Step 8: judge the device by itself

You cannot know the visitor's machine. So the scene watches its own frames. It learns the display's pace, takes the typical length of 90 frames, and if that is too long, gives something up: first sharpness (a quarter step at a time), and only at the end the swaying tree. It uses the *median*, so a single hiccup proves nothing.

## Pieces

### `src/components/doors/plates.ts`
The kept pictures: `bake` lights the hall twice, `draw` mixes, `keep` and `layKept` hold one finished frame for the fade between day and night. Under 200 lines, and the most reusable idea in the project.

### `src/site/home/clockEngine.ts`, `src/site/home/ClockView.tsx`
The clock up close has its own small 3D view with finer geometry. `clockEngine` prepares it in idle time, in steps, so a click opens it at once. The hall behind it holds still meanwhile: two drawings at once would cost double.

The rest lives in `src/components/doors/scene.ts`. Search for these names: `invalidate`, `judge`, `placeMovers`, `drawKept`, `drawMoving`, `firstFrame`, `bakeSteps`.

## Do it yourself

### Find out why it is slow

1. Chrome DevTools, *Performance*, record two seconds in the hall. Is the time in *Scripting* (your code), *Rendering* (layout, CSS) or *GPU*?
2. The build steps of the hall are in the *Timings* row as `hall:build-room`, `hall:compile`, `hall:first-frame`.
3. In the console: `__hdsRenderer.info.render` gives draw calls and triangles of the last frame.
4. Change one thing. Measure again. Keep a note of both numbers. Without the second measurement you have an opinion, not an optimisation.

### Add something that moves by itself

- **It is small and stands in one place** (a cat's tail): add a mover in `placeMovers`: `displaced` says whether it differs from the kept picture, and the rectangle must contain everything it can reach, shadow included.
- **It glows or floats** (more fireflies): put it in `drifting`. It is drawn over the kept hall every frame, without shadows.
- **It is only light**: you may be able to put it in the gobo. Then it is free.

### Trade quality for speed, or back

| Knob | Where | Cheaper |
|---|---|---|
| sharpness limit | `maxPixelRatio` in `HomeRoom.tsx` | 1.25 |
| size while walking | `0.38` in `drawMoving` | 0.5 |
| shadow detail | `mapSize` of `sun` and `light` in `scene.ts` | 512 |
| corner shading | `samples` in `art/occlusion.ts` | 12 |
| tree's rate | `1 / 75` in the loop | `1 / 30` |

### Remove it

If you ever make the hall much simpler, delete `plates.ts` and let the scene draw itself: when `plates` is null the code already takes the long way (`drawLit`). Optimisations deserve a way out, and this one has it.

## The idea from the book

Chapter 6 says performance is not one number. This hall has at least four, and they pull against each other:

- **time to first picture**: solved by photographs, not by faster 3D;
- **time to first real frame**: solved by slicing and parallel shaders;
- **time per frame**: solved by baking;
- **behaviour under load**: solved by judging the device.

Each has a different fix. "Make it faster" is not a task until you say which one. And each fix has a price. Baking costs five screen-sized pictures in the graphics card's memory, and about 300 lines you now have to understand. That is the First Law of the book in one feature: everything is a trade-off. See [decision 6](decisions/006-light-the-hall-once.md).

## Try it

1. In the local hall's console: `__hall.plates.drop()`. The hall is lit again within a moment. Now do it every 100 ms with `setInterval` and watch the fans.
2. In `placeMovers`, give the clock's rectangle a height of a few pixels. You have rebuilt the pendulum bug.
3. In `plates.ts`, mix the colours without `toLight` and `toScreen`. Look at the edges of the leaves on the wall.

## Check yourself

<details><summary>Why are two lit pictures enough, and not one per position of the tree?</summary>

Because the tree only scales one light. Light adds up, so any amount of that light is a straight line between "none" and "all".
</details>

<details><summary>The lamp gets a flickering bulb. Can you use the same trick?</summary>

Yes, with one more picture: the hall with only the lamp's light at full. Two independent lights need one plate each, plus the dark one.
</details>

<details><summary>Why does the scene judge by the median and not the average?</summary>

One frame of 400 ms (another tab, a garbage collection) pulls an average far up. The median ignores it. The decision to lower quality should follow the usual frame, not the worst one.
</details>

## Build it apart

Two projects come out of this chapter: a [baked-light demo](14-build-it-apart.md#2-light-it-once) in WebGL, and the same idea in your own software renderer. The second fits your path tracer: a path tracer *is* the thing that bakes.
