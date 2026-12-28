# Project 3: A spring and a clock

**In short:** one page that shows why movement in games and interfaces must not depend on the screen's speed, and why some springs explode.

**Size:** an evening or two. **Language:** JavaScript with a canvas; the same in C later. **You need first:** speed is the change of place, acceleration is the change of speed. **In the site:** [chapter 6](../06-about-and-library.md).

## What you are building

Four balls beside each other, all pulled to the same target by the same spring. One is stepped 144 times a second, one 60, one 30, one 10. Two sliders: stiffness and damping.

## The idea

A spring pulls towards its target, and something slows it down:

```text
acceleration = -k*k * (x - target) - 2*z*k * v
```

`k` says how fast (in radians a second), `z` how it lands: under 1 it swings past, at exactly 1 it arrives as fast as it can without swinging, over 1 it is lazy. A computer can't move smoothly, so it takes steps of length `h`:

```js
v += acceleration * h;
x += v * h;          // with the new v: this order matters
```

Every step is a small lie. With small steps nobody notices. With large ones the lie grows faster than the spring calms down, and the ball leaves the screen.

## Build it in this order

1. **The lazy way.** `x += (target - x) * 0.1` in each frame. Run it at 30 and at 144 steps a second. *Check:* after half a second, the first is 79% of the way there and the second 99.95%. The same code, two different movements.
2. **The spring**, with `h` as the real time since the last frame. *Check:* 60 and 144 look alike.
3. **Swap the two lines**, so that `x` moves with the old `v`. Remove the damping. *Check:* the ball swings wider and wider. You have met explicit and semi-implicit Euler.
4. **Find the explosion.** Raise `k` at 10 steps a second until it flies away. *Check:* with `z = 1` it goes at `k*h` of about 0.83, and with no damping at 2. So a spring with `k = 9` is fine at 60 steps a second and explodes at 10.
5. **Small steps.** Cut a long frame into pieces of 1/240 of a second. *Check:* the ball at 10 pictures a second no longer explodes.
6. **A fixed clock.** Save up the time that has passed, spend it in equal steps, and draw between the last two. *Check:* record two runs at different frame rates: the same places at the same times.
7. **No steps at all.** For `z = 1` the equation has an answer you can write down:

   ```js
   function spring(x, v, target, k, t) {
     const a = x - target, b = v + k * a, fade = Math.exp(-k * t);
     return [target + (a + b * t) * fade,        // place
             (b - k * (a + b * t)) * fade];      // speed
   }
   ```

   *Check:* one step of a second lands exactly where ten steps of a tenth do. There is nothing left that could explode.

## Traps

- **The tab that slept.** After a minute in the background the first step is 60 seconds long. Put an upper limit on it.
- **The spiral of death.** If computing a step takes longer than the step, the saved-up time only grows. Give up after a few steps a frame.
- **When is it finished?** Near the target *and* slow. Only near, and you stop it in the middle of a swing.

## How you know it works

Step 7 is the truth, so measure the others against it: draw the error over time for each step size. Halve the step, and the error should about halve. That is what "first order" means.

**Done when:** the page explains by itself why `x += (target - x) * 0.1` is wrong, to someone who has never heard of any of this.

## Make it yours

Catch the ball in flight and throw it: the spring keeps its speed, and no animation of fixed length can do that. Two springs, for x and y. A rope: many balls, each tied to the next, which leads to Verlet and to cloth.

## Then compare with the site

`stepSpring` in `src/site/library/LibraryShelf.tsx` cuts every frame into four. `src/site/boop.ts` uses pieces of 1/240 of a second. Which of them would survive a frame of 200 milliseconds? Work it out with the number from step 4, before you try it.

## Sources, in this order

- [Fix Your Timestep!](https://gafferongames.com/post/fix_your_timestep/), Glenn Fiedler: step 6, and the best-known page on the subject.
- [Damped Springs](https://www.ryanjuckett.com/damped-springs/), Ryan Juckett: step 7 for every kind of damping, with the mathematics.
- [Spring-It-On](https://theorangeduck.com/page/spring-roll-call), Daniel Holden: a long, beautiful collection of springs for games.
- [Advanced Character Physics](https://gamedeveloper.com/programming/advanced-character-physics), Thomas Jakobsen: ropes, cloth and bodies from the same few lines. For after.
