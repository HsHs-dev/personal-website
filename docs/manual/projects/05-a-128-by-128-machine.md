# Project 5: A 128 by 128 machine

**In short:** a window with 16,384 dots, and everything on it is drawn by you. It is the first month of an engine.

**Size:** two to four weeks, an evening at a time. **Language:** C. **You need first:** pointers, arrays, a compiler that works. **In the site:** [chapter 4](../04-things-in-the-hall.md).

## What you are building

A program with channels. The keys 1 to 8 change them: a triangle, Life, fire, letters, orbs, Mandelbrot, a bouncing logo, and one of your own. All go through one small contract:

```c
typedef struct { uint32_t *at; int w, h; } Pixels;
typedef struct {
  const char *name;
  void (*draw)(Pixels p, float t, float dt);
} Channel;
```

## The idea

A picture is an array. The dot at `(x, y)` is number `y * w + x`, and its colour is one number, `0xRRGGBB`. Everything else in graphics, up to the largest games, is a clever way of deciding what goes into that array, quickly enough.

## Build it in this order

1. **No window at all.** Fill the array, and print it as a picture file. This whole program works, and there is nothing to install:

   ```c
   #include <stdint.h>
   #include <stdio.h>
   #define N 128
   static uint32_t pixels[N * N];

   static int edge(int ax, int ay, int bx, int by, int px, int py) {
     return (bx - ax) * (py - ay) - (by - ay) * (px - ax);
   }

   int main(void) {
     int ax = 64, ay = 10, bx = 118, by = 110, cx = 10, cy = 110;
     int area = edge(ax, ay, bx, by, cx, cy);
     for (int y = 0; y < N; y++) for (int x = 0; x < N; x++) {
       int a = edge(bx, by, cx, cy, x, y);
       int b = edge(cx, cy, ax, ay, x, y);
       int c = edge(ax, ay, bx, by, x, y);
       if (a < 0 || b < 0 || c < 0) continue;
       uint32_t red = 255 * a / area;
       uint32_t green = 255 * b / area;
       uint32_t blue = 255 * c / area;
       pixels[y * N + x] = red << 16 | green << 8 | blue;
     }
     printf("P6 %d %d 255\n", N, N);
     for (int i = 0; i < N * N; i++) {
       putchar(pixels[i] >> 16 & 255);
       putchar(pixels[i] >> 8 & 255);
       putchar(pixels[i] & 255);
     }
   }
   ```

   `gcc -Wall triangle.c -o triangle && ./triangle > triangle.ppm`, and open it. That is `pytri`'s big brother. Take `edge` apart on paper until you see why three of them know both the inside and the colours.
2. **A window.** SDL3, one streaming texture, and the array copied into it in every frame. *Check:* scale it with *nearest* filtering, so the dots stay square.
3. **Time.** `t` and `dt` in seconds, from `SDL_GetPerformanceCounter`. *Check:* something that crosses the screen in 4 seconds does so on every computer. [Project 3](03-a-spring-and-a-clock.md) is about nothing else.
4. **The fire.** Each dot takes the heat of the one under it, minus a little chance. Twenty lines, and you will sit and watch it.
5. **Life.** Two boards, never one: the next generation must not see itself being born.
6. **Letters.** A font is rows of bits: `0b01110` is a row of a letter. *Check:* write the frame's milliseconds on the screen with it. From now on you see what everything costs.
7. **Orbs.** Glow means adding. Add light into numbers larger than 255, and cut them down only at the end.
8. **Mandelbrot.** The first channel that is slow. Make it fast: one compiler flag, then SIMD, then threads. Write down what each one gave.
9. **Change it while it runs.** Put the channels into a shared library. The program looks whether the file is new, and loads it again with `dlopen` and `dlsym`. All memory belongs to the main program, so nothing is lost. Change a colour, save, and see it without a restart.
10. **Throw SDL out.** Open the window yourself, with X11 or Win32. It is a week of its own, and optional.

## Traps

- **Outside the array.** Writing at `x = 128` puts a dot on the next line, or crashes tomorrow. Build with `-fsanitize=address,undefined` from the first day.
- **Colour order.** Red and blue swapped means that the texture's format and your number disagree.
- **`dlopen` gives you the old library** if the path is the same and it is still open. Close it first, or load a copy with a new name.
- **`static` variables inside the library** are gone after each reload. Keep the state in memory that the main program owns.
- **Shared edges.** Two triangles side by side draw the dots between them twice. The *top-left rule* decides who owns them.

## How you know it works

Drawing goes into an array, so it can be tested without a screen: draw channel 3 at `t = 2`, and compare a checksum. For Life, a glider has to be one dot further down and right after four generations.

**Done when:** a key changes the channel, all eight run at 60 pictures a second, and `perf` can tell you which one costs the most.

## Make it yours

Sound: an array of numbers too, only 48,000 a second. A small game, in 128 dots. A cube, then a cube with a texture: now it is a software renderer. **Where it leads:** you will have a framebuffer, a clock, input and hot reloading.

## Then compare with the site

`src/site/tv/television.ts` has the same contract in TypeScript, and `src/site/tv/channels.ts` the channels. `src/site/tv/crt.ts` bends the finished picture into a glass tube, and never knows which channel is on.

## Sources, in this order

- [SDL3: streaming textures](https://examples.libsdl.org/SDL3/renderer/07-streaming-textures/): step 2, a complete program.
- [The rasterization stage](https://scratchapixel.com/lessons/3d-basic-rendering/rasterization-practical-implementation/rasterization-stage.html) at Scratchapixel: `edge`, the three weights and the top-left rule, with pictures.
- [Optimizing the basic rasterizer](https://fgiesen.wordpress.com/2013/02/10/optimizing-the-basic-rasterizer/), Fabian Giesen: the same triangle, made fast by someone who does it for a living.
- [How DOOM fire was done](https://fabiensanglard.net/doom_fire_psx/), Fabien Sanglard: step 4.
- [Interactive programming in C](https://nullprogram.com/blog/2014/12/23/), Chris Wellons: step 9, taken from Handmade Hero, with a small program to copy from.
