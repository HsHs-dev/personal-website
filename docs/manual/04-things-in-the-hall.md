# 4. Things in the hall

**In short:** the lamp, the clock, the rug, the screen, the newspaper, the doorbell and the red button. Each is one small idea with its own file. The screen is the one to study: it takes new channels without being changed itself.

After this chapter you can add a channel in ten minutes, change what the button does, and hide a new secret.

## Build it up

### Step 1: a screen that shows one thing

```ts
const canvas = document.createElement('canvas');
function frame(t) { c.fillRect(0, 0, 128, 128); drawFire(c, t); }
```

### Step 2: a second thing

`if (channel === 0) drawFire(c); else drawLife(c);` At the third channel the screen's file knows about fire, cells and fractals. At the eighth, nobody wants to open it.

### Step 3: say what a channel is

Turn it around. The screen says what it needs, and knows nothing more:

```ts src/site/tv/television.ts
export interface Channel {
  /** What is on, in a few words, for whoever cannot see it. It may change by itself (the time of day). */
  name: () => string;
```

plus `draw(c, t, dt)`. That is the whole contract. A channel gets a 128 by 128 canvas, the time since the set was turned on, and the time since the last picture. All channels are listed in one line at the end of `channels.ts`. The order of the list is the order on the remote.

The red button uses the same contract. When it counts down, it hands the screen a channel through `interrupt(...)`, and gives it back with `null`. The screen never learned that there is a button.

### Step 4: one picture, two sets

On a computer the screen is in the 3D wall. On a phone it stands on the floor as HTML. Both show the same `theTelevision()`, one object for the whole house, and both put it behind the same glass: `crt.ts`, a fragment shader that bends the picture, splits the three colours at the edges, and adds the lines.

### Step 5: light that never flashes

The screen lights the wall around it. The first version followed the picture directly, and a flashing picture made a flashing room. That is not a matter of taste: [flashing can cause seizures](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html). Now the glow follows the picture seconds behind, and at nearly the same strength whatever is on:

```ts src/site/tv/television.ts
const most = Math.max(r, g, b, 1), level = 0.34 + 0.16 * (most / 255), soon = still ? 1 : 1 - Math.exp(-dt / 1.8);
```

`1 - Math.exp(-dt / time)` is worth memorising. It moves a value towards a target at the same speed on a 30 Hz and a 144 Hz screen. The naive `value += (target - value) * 0.1` does not.

## Pieces

### `src/site/tv/television.ts`
The set: what is on, when the next picture is due, the snow between channels, the glow. It loads the channels only once somebody looks.

### `src/site/tv/channels.ts`
Five of the channels and the list of all eight: the sign, your day, Life, the bouncing letters (`bouncing`), Mandelbrot, the triangle, the fire, the orbs.

### `src/site/tv/mascot.ts`
Your pixel portrait through the day in Riyadh: asleep, at breakfast, studying. The hour picks the scene.

### `src/site/tv/mandelbrot.ts`
A zoom without end. Numbers run out of digits after some forty turns, so it zooms at a point where the set repeats itself, and quietly steps back by exactly one repetition.

### `src/site/tv/orbs.ts`
Eight lights, each at its own steady pace. The dance comes from the differences; nothing steers it.

### `src/site/tv/crt.ts`
The glass. Used by the 3D screen and the one on the floor.

### `src/site/tv/letters.ts`, `src/site/tv/plate.ts`
A 5 by 7 pixel font packed into hexadecimal, and a small picture you set dot by dot through a `Uint32Array`.

### `src/site/home/HallScreen.tsx`
The page's side of the screen: the button over the 3D one, and the whole set on phones.

### `src/site/pullChain.ts`
How a chain is grabbed. It gives easily, then harder (`1 - e^(-x)` again), clicks at a set point, and springs back. Click, Enter and Space are a short tug. The hall's lamp and every room's chain use it.

### `src/site/theme.ts`, `src/site/night.css`
Day and night for the whole house. `theme.ts` is a *store* in 57 lines: a value, a set of listeners, and `useSyncExternalStore` to connect React. You need no Zustand for one value.

### `src/site/HouseCorner.tsx`
What stands in every room: the sound switch, the light chain, and the little door back to the hall.

### `src/site/home/NukeButton.tsx`, `src/site/home/countdown.ts`, `src/site/home/blast.ts`
The red button: a countdown you can call off, its channel on the screen, and the explosion. What is left afterwards is in [chapter 11](11-when-things-break.md).

### `src/site/home/Rug.tsx`, `src/site/home/rugFold.ts`, `src/site/home/RugEgg.tsx`
The Sadu rug as SVG, the geometry of its folding corner, and the secret under it. Folding at 45° is only a swap of x and y, so the flap is a true mirror image of the corner.

### `src/site/home/konami.ts`, `src/site/home/KonamiPad.tsx`, `src/site/home/TrophyCard.tsx`
The code, the pad for phones, and the prize. Reading the code is a small state machine: right key, one step on; wrong key, back to the start (or to step one, if the wrong key happens to be the first).

### `src/site/boop.ts`
A nudge that springs back by itself, for the icons on the sign.

### `src/site/home/Doorbell.tsx`, `src/site/home/useDoorbell.ts`
The doorbell beside my name. Whoever rings it is counted, once: the server keeps the same salted hash of an address that it tells guests apart by, and the browser only remembers that it has rung. What the plate says is in `content/hall.json`. The number stays unsaid until enough have rung.

### `src/site/paper/Newspaper.tsx`, `src/site/paper/paper.css`
The newspaper: the front page (`FrontPage`), folded on the floor (`Folded`), and picked up (`Unfolded`), which is a dialog. The photographs are printed in dots with CSS alone: grey, times a screen of dots, with the contrast turned up. On the floor, a picture under the fold is left out (`folded`), and fetched when a hand comes near.

### `src/site/paper/facts.ts`
What the rooms have to tell the paper today, for each thing a story can be about.

### `src/content/dress.ts`, `src/site/home/useDress.ts`
What the hall wears, and when: Ramadan and the two Eids. The dates come from the Umm al-Qura calendar, which `Intl.DateTimeFormat` knows, so nobody writes them down. The new day begins at six in the evening in Riyadh, close to sunset. The moon can move a beginning by a day; that is said at the desk, for one year (`moon` in `content/hall.json`). It is asked in the browser, not in the build, because a page can be weeks old. `/?dress=ramadan`, `fitr` or `adha` shows one on any day.

### `src/site/home/HallDress.tsx`, `src/site/home/hall-dress.css`
The dress itself, drawn in SVG and placed with `planHall`, like everything in the hall: in the gaps between the doors, over none of them. On other days it isn't even loaded. **To add an occasion:** a line in `OCCASIONS`, and what hangs for it in `Hung`.

### `src/content/hallModel.ts`
What a story and a paper are, the blanks that each kind of story knows, how they are filled in, and everything that can be wrong, in words. Used by the site, the desk, the server and the check before a build. [Why it fills itself in](decisions/024-the-paper-fills-itself-in.md).

### `scripts/newsprint.py`
Makes the two textures: the fibres of the paper, which repeat, and how light falls on a sheet that was folded.

### `scripts/nuke-sounds.py`
Makes the button's beep and boom.

## Do it yourself

### Add a channel

1. In `channels.ts` (or a file of its own, if it is long) write:

```ts
function rain(): Channel {
  const drops = Array.from({ length: 60 }, () => ({ x: Math.random() * SIZE, y: Math.random() * SIZE }));
  return {
    name: () => 'rain on a window',
    draw(c, _, dt) {
      clear(c, '#0b1420');
      c.fillStyle = '#7fb0d8';
      for (const d of drops) { d.y = (d.y + 90 * dt) % SIZE; c.fillRect(d.x, d.y, 1, 5); }
    },
  };
}
```

2. Add `rain` to the list `all`.

That is all. The number in the corner, the name for screen readers, the glow and the phone version come by themselves. Two rules: use `dt` for every movement, and never flash.

### Remove or reorder channels

Edit the list `all`. The first one is what everybody sees first, so keep the sign there.

### Hide another secret

Copy the shape of `RugEgg.tsx`: state in the component, a listener that lives only while the hall is `active`, and a line for screen readers. Decide what phones do, since they have no keyboard.

### Change what the button does

`press` and the first effect in `NukeButton.tsx` are the countdown. The one line that matters is the callback given to `blast`: `setSimple(true); location.reload()`.

### Optimise a channel

The screen asks for a picture 30 times a second (60 if the channel says `smooth`). If one is slow, first make it smaller: Mandelbrot draws 96 by 96 dots and is scaled up. A quarter of the dots is a quarter of the work, and behind that glass nobody can tell.

## The idea from the book

Chapter 12 describes the *microkernel* style: a small core that does little, and plug-ins that bring the features. Editors, browsers and payment systems are built like this. The television is one in miniature:

| The book | Here |
|---|---|
| core system | `television.ts` |
| plug-in contract | `Channel` |
| registry | the list `all` |
| plug-in | `fire`, `life`, `orbs`, `countdown` |

What you gain: a new channel cannot break the others. What you pay: the contract is now hard to change, since every channel depends on it. That is why it has only two required parts. Use this shape when you expect *more of the same kind*. Do not use it for one of a kind: the red button is no plug-in, it is just a button. See [decision 14](decisions/014-channels-as-plugins.md).

## Try it

Write a channel that shows the current time in Khartoum in the pixel font. You need `write` from `letters.ts` and `Intl.DateTimeFormat` with a `timeZone`. Then break it on purpose: throw an error in `draw`. What happens to the hall, and where would you catch it?

## Check yourself

<details><summary>Why is there exactly one television object in the house?</summary>

When the window becomes narrow, the hall switches from the wall screen to the floor screen. With two objects you would lose your channel. One object with two viewers keeps it.
</details>

<details><summary>Why does a channel receive dt, and not just the time?</summary>

Things with a memory (a bouncing position, a glider gun) must move by how much time has passed. If they moved one step per picture, they would run at half speed on a slow device.
</details>
