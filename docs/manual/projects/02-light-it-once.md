# Project 2: Light it once

**In short:** draw a lit room the slow way, keep the picture, and from then on only mix pictures. A switch shows that the eye can't tell and the clock can.

**Size:** two weeks. **Language:** JavaScript and GLSL, with WebGL2 and no library. **You need first:** vectors, matrices, a triangle on the screen. **In the site:** [chapter 3](../03-drawing-it-cheaply.md).

## What you are building

A room of five rectangles with a box in it, a lamp that swings, and one key:

- **Slow:** every pixel is lit again in every frame, with its shadow.
- **Kept:** two finished pictures, lamp dark and lamp bright, mixed by one number.

Beside it, the milliseconds of each.

## The idea

Light adds up. The light at a point is the light of lamp A *plus* the light of lamp B, and a lamp at half strength gives half as much. So if nothing moves but the lamps' strength, two pictures are enough for every strength in between:

```text
picture(s) = dark + s * (bright - dark)
```

One condition, and it is where everybody falls: this is true of **light**, not of the numbers in an image file. Those were bent to fit a screen (sRGB). Unbend them, mix, and bend them again.

## Build it in this order

1. **A room.** Five rectangles, a camera that stands still. *Check:* no lighting yet, one flat colour a wall.
2. **One lamp.** The light on a point is the cosine of the angle between the wall's normal and the way to the lamp, divided by distance squared. *Check:* halve the distance, and a wall facing the lamp gets four times the light.
3. **Its shadow.** Draw the depth of the room as the lamp sees it into a texture. When drawing a point, ask whether something was nearer to the lamp. *Check:* the box casts a shadow that follows the lamp.
4. **Soft edges.** Ask several neighbouring texels, and average. Now it is slow. Good.
5. **The clock.** `EXT_disjoint_timer_query_webgl2` measures the graphics card itself; not every browser offers it. Without it, make the canvas huge or draw the room 50 times, and measure the frame.
6. **Keep two pictures.** Draw into a texture instead of the screen, once with the lamp off, once with it full on. The slow shader now sleeps.
7. **Mix.** One rectangle over the whole screen, one shader that reads both and mixes.
8. **Mix wrongly on purpose.** Leave out the conversion to light and show it beside the right one. The middle tones go dark and muddy.
9. **Something that moves.** A ball flying in front of the kept room. It needs to know how deep each kept pixel is, so keep the depth as well.

## Traps

- **Shadow acne:** stripes on lit walls, because a wall shadows itself. Compare with a small offset. Too much offset, and the shadow comes off its object.
- **8 bits are too few for dark light.** Keep the pictures as `SRGB8_ALPHA8`, or as half floats, or you will see bands.
- **Resizing** throws the pictures away. Draw them again *after* the size has settled, not in every step.
- **What moves is never in the picture.** If the lamp itself moves, two pictures are not enough. Knowing where your trick ends is half of the project.

## How you know it works

Subtract the two ways from each other and multiply the difference by 20. You should see almost black. Any shape you can recognise is a mistake with a name: an edge is a depth problem, a flat tint is a colour problem.

**Done when:** a stranger presses the switch, sees no difference, and reads how much cheaper one of them is.

## Make it yours

Three lamps, each with its own kept picture. A moving pattern over the light, as leaves outside a window: that is what the hall does. Then let your **path tracer** make the kept pictures. That is a lightmapper, a real part of real engines.

## Then compare with the site

`src/components/doors/plates.ts`. Look for `toLight` and `toScreen`: the hall also has to undo its *tone curve*, not only sRGB. And look at what a third picture, `place`, is for.

## Sources, in this order

- [WebGL2 Fundamentals](https://webgl2fundamentals.org/): the lessons in order, up to **Shadows**.
- [Render to Texture](https://webgl2fundamentals.org/webgl/lessons/webgl-render-to-texture.html): step 6.
- [What every coder should know about gamma](https://blog.johnnovak.net/2016/09/21/what-every-coder-should-know-about-gamma/), John Novak: read it before step 7. Then [a friendly disagreement](https://linebender.gitbook.io/linebender-graphics-wiki/gamma) about when linear mixing looks better.
- [sRGB in WebGL](https://www.redblobgames.com/x/2445-srgb-webgl/), Amit Patel: the same question, tried out in the open.
- [The sRGB learning curve](https://medium.com/@tomforsyth/the-srgb-learning-curve-773b7f68cf7a), Tom Forsyth: why the bend exists at all.
