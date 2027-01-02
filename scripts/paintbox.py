"""The Paintbox: a hundred small things, in the Garden's ink and watercolour (the brushes are in garden-paint.py).

    python3 scripts/paintbox.py [name ...]        paints them all, or some, into public/garden/drawings
    python3 scripts/paintbox.py --sheet out.png   all of them on one sheet, to look at

Each stands on a square of 100 by 100, y going down, and is painted 1000 wide: by day, by night, and both small for the
pages. To add one, write a function here and give it a line in src/content/paintbox.ts. Nothing here is a photograph, a
stock drawing or a picture model's.
"""
import sys

sys.dont_write_bytecode = True
from importlib import import_module
from math import cos, pi, sin, tau
from multiprocessing import Pool
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter

paint = import_module('garden-paint')
OUT = Path(__file__).resolve().parent.parent / 'public/garden/drawings'
A = np.array
MORE = [dict(orange='#dd8a3e', yellow='#efc84f', plum='#8d5f8c', slate='#7d919b', paper='#f8f1de', dark='#46565c', black='#22332f', skin='#e8bd98', rose='#cf6673', wine='#9c3f4a', gold='#d9a440', sky='#9cc4d2', leaf='#7ba04c', pine='#3a7860', moss='#5f9468'),
        dict(orange='#d68f52', yellow='#ecd07a', plum='#a684b4', slate='#8199a6', paper='#dcdcc8', dark='#566f78', black='#10201f', skin='#cfa98c', rose='#c97681', wine='#a45562', gold='#d9b25e', sky='#6b9fbb', leaf='#5a9d78', pine='#2f7565', moss='#4a8f82')]


def ring(points, n=90):
    """A closed line through these points, rounded."""
    p = np.asarray(points, float)
    k = len(p)
    t = np.linspace(0, k, n, endpoint=False)
    i, f = t.astype(int), (t % 1)[:, None]
    a, b, c, d = p[(i - 1) % k], p[i % k], p[(i + 1) % k], p[(i + 2) % k]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def oval(x, y, rx, ry, turn=0, n=60, a=0, b=tau):
    t = np.linspace(a, b, n, endpoint=b - a < tau - 0.01)
    return np.stack([x + np.cos(t) * rx * cos(turn) - np.sin(t) * ry * sin(turn), y + np.cos(t) * rx * sin(turn) + np.sin(t) * ry * cos(turn)], 1)


class Card(paint.Sheet):
    """A square of paper, and a few more ways to paint on it. Colours go by name."""

    def __init__(self, night, seed=3, zoomed=10, w=100, h=100):
        super().__init__(w, h, night, seed, zoomed)
        self.night, self.p = night, {**self.p, **MORE[night]}
        rough = np.random.default_rng(2)
        self.tooth = sum(gaussian_filter(rough.standard_normal((512, 512)), q * zoomed / 10, mode='wrap') * q for q in (0.8, 1.7, 3.2))
        self.tooth /= self.tooth.std()

    loose = 0.3

    def cloud(self, h, w, *sizes):
        """Noise of several sizes at once, the largest the strongest; about -1 to 1."""
        return sum(self.noise(h, w, size * self.z) * 0.62 ** i for i, size in enumerate(sizes)) / sum(0.62 ** i for i in range(len(sizes)))

    def wash(self, points, colour, thick=0.78, second=None, wobble=1.1, pool=5, soft=0.5, holes=()):
        """Watercolour, near enough to be looked at closely: a sharp wet edge where the pigment dries last, pale places and
        back-runs where the water stood, and the tooth of the paper all through it."""
        z, points = self.z, np.asarray(points, float) * self.z
        x0, y0 = np.maximum(0, np.floor(points.min(0)).astype(int) - 3 * z)
        x1, y1 = np.minimum((self.W, self.H), np.ceil(points.max(0)).astype(int) + 3 * z)
        w, h = x1 - x0, y1 - y0
        if w < 3 or h < 3:
            return
        big = Image.new('L', (w * 2, h * 2))
        paint.ImageDraw.Draw(big).polygon([((x - x0) * 2, (y - y0) * 2) for x, y in points], fill=255)
        mask = np.asarray(big.resize((w, h), Image.BOX), float) / 255
        size = min(np.ptp(points[:, 0]), np.ptp(points[:, 1])) / z
        if wobble:
            yy, xx = np.mgrid[0:h, 0:w].astype(float)
            push = lambda: (self.noise(h, w, 8 * z) * 0.42 + self.noise(h, w, 1.1 * z) * 0.1) * wobble * z * min(1, 0.3 + size / 14)
            mask = paint.map_coordinates(mask, [yy + push(), xx + push()], order=1, mode='nearest')
        rim = np.clip(mask - gaussian_filter(mask, 0.32 * z), 0, 1) * 1.7
        pooled = np.clip(mask - gaussian_filter(mask, 2.1 * z), 0, 1) * 1.7
        drift = np.clip(self.cloud(h, w, 19, 7, 2.6), -1.3, 1.3)
        water = self.cloud(h, w, 13, 4)
        runs = np.exp(-((water - 0.42) / 0.045) ** 2) * min(1, size / 22)
        tile = lambda s: np.tile(s, (h // 512 + 2, w // 512 + 2))[y0 % 512:y0 % 512 + h, x0 % 512:x0 % 512 + w]
        tooth = tile(self.tooth)
        alpha = mask * np.clip(thick * (0.79 + 0.17 * drift) + 0.34 * rim + 0.16 * pooled + 0.1 * runs - 0.1 * (water > 0.42) * min(1, size / 22) + 0.055 * tooth, 0.05, 0.98)
        one, two = paint.rgb(colour), paint.rgb(second or self.shift(colour))
        mix = np.clip(0.36 + 0.62 * self.cloud(h, w, 26, 9), 0, 1)[..., None]
        dark = 1 - 0.2 * np.clip(rim + 0.45 * pooled + 0.3 * runs, 0, 1)
        self.lay(y0, x0, np.clip(alpha, 0, 1), np.clip((one * (1 - mix) + two * mix) * dark[..., None], 0, 1))

    def c(self, name):
        return self.p.get(name, name) if isinstance(name, str) else name

    def around(self, points, more=1.5):
        """The part of the sheet a shape is on, and the shape as a mask there."""
        points = np.asarray(points, float) * self.z
        x0, y0 = np.maximum(0, np.floor(points.min(0) - more * self.z).astype(int))
        x1, y1 = np.minimum((self.W, self.H), np.ceil(points.max(0) + more * self.z).astype(int))
        big = Image.new('L', (max(1, x1 - x0), max(1, y1 - y0)))
        paint.ImageDraw.Draw(big).polygon([(x - x0, y - y0) for x, y in points], fill=255)
        return x0, y0, np.asarray(big, float) / 255

    def clear(self, points):
        """What is in front hides what is behind: the paper is kept free for it."""
        x, y, mask = self.around(points)
        self.a[y:y + mask.shape[0], x:x + mask.shape[1]] *= 1 - gaussian_filter(mask, self.z * 0.05)

    def light(self, points, how):
        """The far side of a thing is darker: a second, thin wash over it, that runs out towards the light."""
        points = np.asarray(points, float)
        lo, hi = points.min(0), points.max(0)
        x0, y0, mask = self.around(points)
        h, w = mask.shape
        if min(h, w) < 3:
            return
        y, x = (np.mgrid[0:h, 0:w] + A([y0, x0])[:, None, None]) / self.z
        far = np.clip((0.55 * (x - lo[0]) / max(1, hi[0] - lo[0]) + 0.6 * (y - lo[1]) / max(1, hi[1] - lo[1]) - 0.5) * 1.9, 0, 1)
        ragged = np.clip(far + 0.1 * self.noise(h, w, 7 * self.z), 0, 1)
        dark = paint.rgb('#2c4a55' if not self.night else '#0a1c22')
        self.lay(y0, x0, gaussian_filter(mask, self.z * 0.25) * ragged * how * (self.a[y0:y0 + h, x0:x0 + w] > 0.05), dark)

    def fill(self, points, colour, ink=1.0, thick=0.9, over=False, shade=0.3, sharp=False, second=None, wobble=0.7):
        """A shape: rounded, or with its corners (`sharp`). `over` glazes it on what is there."""
        shape = np.asarray(points, float) if sharp or len(points) > 40 else ring(points)
        if not over:
            self.clear(shape)
        if colour:
            self.wash(shape, self.c(colour), thick, self.c(second), wobble=wobble)
            if shade:
                self.light(shape, shade)
        if ink:
            if sharp:
                for a, b in zip(shape, np.roll(shape, -1, 0)):
                    d = (b - a) / (np.hypot(*(b - a)) + 1e-6) * 0.5
                    self.pen([a - d, (a * 2 + b) / 3 + self.r.normal(0, 0.15, 2), (a + b * 2) / 3 + self.r.normal(0, 0.15, 2), b + d], ink, fade=False, shake=0.18)
            else:
                self.pen(np.concatenate([shape, shape[:4]]) + self.r.normal(0, 0.28, 2), ink, shake=0.22)
        return shape

    def round(self, x, y, rx, ry, colour, turn=0, **more):
        return self.fill(oval(x, y, rx, ry, turn), colour, **more)

    def box(self, x0, y0, x1, y1, colour, r=0, **more):
        if not r:
            return self.fill([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], colour, sharp=True, **more)
        corners = [oval(cx, cy, r, r, n=8, a=a, b=a + pi / 2 - 0.02) for cx, cy, a in ((x0 + r, y0 + r, pi), (x1 - r, y0 + r, 1.5 * pi), (x1 - r, y1 - r, 0), (x0 + r, y1 - r, pi / 2))]
        edges = np.concatenate(corners)
        t = np.linspace(0, len(edges), 120, endpoint=False)
        loop = np.concatenate([edges, edges[:1]])
        return self.fill(np.stack([np.interp(t, np.arange(len(loop)), loop[:, k]) for k in (0, 1)], 1), colour, **more)

    def line(self, points, width=0.9, colour=None, dark=None, fade=True):
        if colour not in (None, 'paper', 'black') and width >= 1.3:
            # A broad stroke is a stroke of the brush, not of the pen.
            path = paint.smooth(np.asarray(points, float), 50)
            d = np.gradient(path, axis=0)
            side = np.stack([-d[:, 1], d[:, 0]], 1) / (np.hypot(*d.T)[:, None] + 1e-6) * width * 0.52
            shape = np.concatenate([path + side, (path - side)[::-1]])
            self.clear(shape)
            return self.wash(shape, self.c(colour), 0.95, wobble=0.35)
        self.pen(np.asarray(points, float), width, self.c(colour) if colour else None, fade=fade, shake=0.2, dark=dark or (0.95 if colour else None))

    def glint(self, points, width=1.3):
        self.line(points, width, 'paper', 0.8)

    def dot(self, x, y, r=0.9, colour='black'):
        self.wash(oval(x, y, r, r, n=20), self.c(colour), 0.97, wobble=0.15, pool=1, soft=0.2)

    def eye(self, x, y, r=1.5):
        self.dot(x, y, r)
        self.dot(x - r * 0.3, y - r * 0.35, r * 0.32, 'paper')

    def tube(self, points, wide, colour, ink=0.9, shade=0.25, ends=None):
        """A ribbon along a line, as wide as said (or from one width to another)."""
        path = paint.smooth(np.asarray(points, float), 60)
        d = np.gradient(path, axis=0)
        side = np.stack([-d[:, 1], d[:, 0]], 1) / (np.hypot(*d.T)[:, None] + 1e-6)
        w = np.linspace(wide, ends if ends is not None else wide, 60)[:, None] / 2
        return self.fill(np.concatenate([path + side * w, (path - side * w)[::-1]]), colour, ink=ink, shade=shade)

    def leaves(self, pairs, colour=None, wide=0.45, rib=True):
        for a, b in pairs:
            a, b = A(a, float), A(b, float)
            self.leaf(a, b, np.hypot(*(b - a)) * wide, self.c(colour) if colour else None, bend=0.1, rib=rib)

    def rim(self, x, y, rx, ry, wide, colour, turn=0):
        """A ring, whole all the way round."""
        a, b = oval(x, y, rx, ry, turn, 80), oval(x, y, rx - wide, ry - wide, turn, 80)
        self.wash(np.concatenate([a, a[:1], b[::-1], b[-1:]]), self.c(colour), 0.95, wobble=0.25)
        for loop in (a, b):
            self.line(np.concatenate([loop, loop[:6]]), 0.8, fade=False)

    def glow(self, x, y, rx, ry, how, colour='yellow'):
        """Light, on the paper round what gives it. It ends before the paper does."""
        v, u = np.mgrid[0:self.H, 0:self.W] / self.z
        self.lay(0, 0, how * np.clip(1 - ((u - x) / rx) ** 2 - ((v - y) / ry) ** 2, 0, 1) ** 1.6, paint.rgb(self.c(colour)))

    def keep(self, name):
        colour = np.where(self.a[..., None] > 0.004, self.rgb, 0)
        whole = Image.fromarray((np.clip(np.concatenate([colour, self.a[..., None]], 2), 0, 1) * 255).round().astype(np.uint8), 'RGBA')
        OUT.mkdir(parents=True, exist_ok=True)
        end = '-night' if self.night else ''
        whole.save(OUT / f'{name}{end}.webp', quality=60, alpha_quality=60, method=6)
        whole.resize((208, 208), Image.LANCZOS).save(OUT / f'{name}{end}-s.webp', quality=66, alpha_quality=60, method=6)
        return whole


DRAWN = {}


def draws(f):
    DRAWN[f.__name__.rstrip('_').replace('_', '-')] = f
    return f


# ——— Flowers ———
def bloom(s, x, y, r, n, colour, wide=0.5, heart='yellow', core=0.3, turn=None, tip=1.0, rib=False, squash=1.0):
    turn = s.r.uniform(0, 1) if turn is None else turn
    for i in range(n):
        a = turn + tau * i / n
        s.leaf((x + cos(a) * r * core * 0.6, y + sin(a) * r * core * 0.6 * squash), (x + cos(a) * r * tip, y + sin(a) * r * tip * squash), r * wide, s.c(colour), bend=0, rib=rib, thick=0.88, width=0.75)
    if heart:
        s.round(x, y, r * core, r * core * squash, heart, ink=0.8, shade=0.2)


def stalk(s, points, leaves=(), colour='moss', wide=1.7):
    for a, b in leaves:
        s.leaves([(a, b)], colour)
    s.line(points, wide, colour, 0.95, fade=False)
    s.line(A(points, float) + (0.8, 0), 0.6)


@draws
def daisy(s):
    stalk(s, [(50, 95), (49, 72), (50, 44)], [((49.5, 80), (28, 66)), ((49.5, 74), (71, 58))])
    bloom(s, 50, 33, 25, 13, 'paper', 0.34, 'yellow', 0.3)
    for i in range(14):
        a, q = s.r.uniform(0, tau), s.r.uniform(0, 5.5)
        s.dot(50 + cos(a) * q, 33 + sin(a) * q, 0.5, 'gold')


@draws
def poppy(s):
    stalk(s, [(52, 95), (48, 72), (50, 48)], [((50, 84), (30, 74)), ((49, 78), (70, 66))])
    s.fill([(26, 30), (32, 14), (50, 18), (50, 40), (38, 48)], 'red'); s.fill([(74, 30), (68, 14), (50, 18), (50, 40), (62, 48)], 'red')
    s.fill([(50, 22), (68, 28), (72, 42), (60, 53), (50, 54), (40, 53), (28, 42), (32, 28)], 'red', second='orange')
    s.round(50, 38, 5.5, 4.6, 'black', ink=0)
    for i in range(16):
        a = tau * i / 16
        s.line([(50 + cos(a) * 5, 38 + sin(a) * 4), (50 + cos(a) * 9, 38 + sin(a) * 7.4)], 0.5, 'black'); s.dot(50 + cos(a) * 9.4, 38 + sin(a) * 7.8, 0.7)


@draws
def tulip(s):
    stalk(s, [(50, 95), (50, 72), (50, 48)], [((50, 94), (24, 46)), ((50, 94), (75, 52))], 'moss', 2.2)
    s.fill([(34, 24), (38, 10), (46, 22), (48, 48), (38, 46), (33, 36)], 'pink'); s.fill([(66, 24), (62, 10), (54, 22), (52, 48), (62, 46), (67, 36)], 'pink')
    s.fill([(50, 6), (60, 24), (59, 42), (50, 51), (41, 42), (40, 24)], 'pink', second='rose')
    s.line([(50, 14), (50, 30), (50, 42)], 0.5)


@draws
def rose(s):
    stalk(s, [(50, 96), (47, 74), (50, 52)], [((48, 78), (27, 66)), ((48, 84), (71, 72))], 'pine', 2.0)
    s.line([(47.5, 70), (51.5, 67)], 0.8); s.line([(47.6, 86), (43.5, 83.5)], 0.8)
    s.leaves([((50, 54), (33, 58)), ((50, 54), (67, 58))], 'pine', 0.35)
    s.fill([(26, 30), (30, 14), (48, 8), (68, 13), (75, 30), (68, 48), (50, 57), (31, 48)], 'rose')
    for pts in ([(28, 30), (40, 42), (50, 56), (32, 48)], [(73, 30), (60, 42), (50, 56), (68, 48)]):
        s.fill(pts, 'rose', over=True, thick=0.4)
    s.fill([(36, 24), (50, 14), (64, 24), (61, 38), (50, 45), (39, 38)], 'wine', thick=0.6, over=True)
    t = np.linspace(0, 4.2 * pi, 60)
    s.line(np.stack([50 + np.cos(t) * (1.5 + t * 0.95), 28 + np.sin(t) * (1.2 + t * 0.78)], 1), 0.9)


@draws
def sunflower(s):
    stalk(s, [(50, 97), (51, 76), (50, 52)], [((50, 84), (25, 72)), ((50, 78), (76, 66))], 'moss', 2.6)
    bloom(s, 50, 34, 31, 17, 'gold', 0.27, None, 0.4, 0.1); bloom(s, 50, 34, 28, 15, 'yellow', 0.27, None, 0.4, 0.3)
    s.round(50, 34, 12.5, 12.5, 'brown', shade=0.35)
    for i in range(70):
        a, q = i * 2.39996, 1.36 * i ** 0.5
        s.dot(50 + cos(a) * q, 34 + sin(a) * q, 0.62, 'black' if i % 3 else 'gold')


@draws
def lavender(s):
    for x0, x1, top in ((44, 26, 16), (50, 50, 7), (56, 75, 18)):
        path = paint.smooth(A([(x0, 95), ((x0 + x1) / 2 + (x0 - x1) * 0.12, 62), (x1, top)], float), 60)
        s.line(path[::6], 1.4, 'moss', fade=False)
        for i in range(17):
            at = path[max(24, 59 - i * 2)]
            for side in (-1, 1):
                s.round(at[0] + side * (2.3 + i * 0.06), at[1] + side * 0.8, 2.9, 2.1, 'lilac' if i % 3 else 'plum', side * 0.6, ink=0.45 if i % 2 else 0, shade=0, thick=0.86)
    s.leaves([((46, 94), (30, 70)), ((54, 94), (71, 72))], 'moss', 0.2)


@draws
def bluebell(s):
    s.line([(40, 96), (42, 60), (52, 24), (68, 14), (78, 20)], 2.0, 'moss', fade=False)
    s.leaves([((41, 95), (18, 48)), ((42, 95), (60, 56))], 'moss', 0.2)
    for x, y, k in ((78, 24, 0.8), (66, 20, 0.95), (55, 30, 1.05), (48, 46, 1.1)):
        s.line([(x - 4, y - 4), (x, y)], 0.9, 'moss')
        s.fill(A([(x, y), (x + 4.6 * k, y + 4), (x + 5 * k, y + 11 * k), (x + 8 * k, y + 16 * k), (x + 3.2 * k, y + 14 * k), (x, y + 18 * k), (x - 3.2 * k, y + 14 * k), (x - 8 * k, y + 16 * k), (x - 5 * k, y + 11 * k), (x - 4.6 * k, y + 4)]), 'lilac', second='blue')
        s.line([(x, y + 3), (x, y + 12 * k)], 0.5)


@draws
def hibiscus(s):
    s.leaves([((50, 56), (16, 78)), ((50, 56), (84, 80))], 'pine', 0.46)
    for i in range(5):
        a = -pi / 2 + tau * i / 5
        s.fill(A([(50, 48)] + [(50 + cos(a + d) * q, 48 + sin(a + d) * q) for d, q in ((-0.52, 24), (-0.42, 36), (-0.1, 38), (0.12, 36), (0.42, 37), (0.54, 24))]), 'rose', second='pink')
        for d in (-0.2, 0, 0.2):
            s.line([(50 + cos(a + d) * 8, 48 + sin(a + d) * 8), (50 + cos(a + d) * 25, 48 + sin(a + d) * 25)], 0.45, 'wine')
    s.round(50, 48, 5, 5, 'wine', ink=0)
    s.line([(50, 48), (60, 38), (72, 32)], 2.4, 'yellow', fade=False)
    for i in range(12):
        s.dot(61 + i + s.r.normal(0, 1), 37.4 - i * 0.5 + s.r.normal(0, 2), 1.0, 'gold')


@draws
def jasmine(s):
    s.line([(12, 84), (36, 64), (64, 56), (90, 32)], 1.7, 'pine', fade=False)
    s.leaves([((26, 72), (22, 48)), ((40, 63), (52, 84)), ((66, 55), (84, 66)), ((78, 44), (74, 20)), ((18, 80), (34, 92))], 'pine', 0.4)
    for x, y, r in ((40, 40, 17), (66, 36, 15), (62, 68, 13)):
        bloom(s, x, y, r, 5, 'paper', 0.62, 'honey', 0.16)
    s.fill([(86, 30), (92, 20), (95, 12), (89, 17), (84, 27)], 'paper')


@draws
def dandelion(s):
    stalk(s, [(48, 96), (46, 74), (50, 42)], [], 'moss', 1.8)
    s.leaves([((47, 95), (22, 82)), ((47, 95), (74, 84))], 'moss', 0.26)
    for i in range(46):
        a, q = i * 2.39996, 20 * (0.45 + 0.55 * (i / 46) ** 0.5)
        x, y = 50 + cos(a) * q, 34 + sin(a) * q
        s.line([(50 + cos(a) * 3, 34 + sin(a) * 3), (x, y)], 0.35)
        for d in (-0.6, -0.2, 0.2, 0.6):
            s.line([(x, y), (x + cos(a + d) * 5, y + sin(a + d) * 5)], 0.38, 'slate')
    s.round(50, 34, 3.6, 3.6, 'brown')
    for x, y in ((80, 20), (90, 34), (86, 8)):
        s.line([(x, y), (x - 3, y + 6)], 0.5)
        for d in (-0.7, -0.25, 0.25, 0.7):
            s.line([(x, y), (x + cos(-1.1 + d) * 5, y + sin(-1.1 + d) * 5)], 0.42, 'slate')


@draws
def waterlily(s):
    s.round(50, 76, 42, 11, 'pine', second='moss'); s.line([(50, 76), (88, 71)], 1.0); s.line([(50, 76), (30, 84)], 0.5); s.line([(50, 76), (62, 86)], 0.5); s.line([(50, 76), (14, 73)], 0.5)
    for a, q in ((-2.75, 31), (-0.39, 31), (-2.45, 35), (-0.69, 35)):
        s.leaf((50, 72), (50 + cos(a) * q, 72 + sin(a) * q), 13, s.c('pink'), bend=0, rib=False)
    for a, q in ((-2.1, 40), (-1.04, 40), (-1.57, 45)):
        s.leaf((50, 74), (50 + cos(a) * q, 74 + sin(a) * q), 16, s.c('pink'), bend=0, rib=True)
    for a in (-2.35, -1.83, -1.31, -0.79):
        s.leaf((50, 76), (50 + cos(a) * 28, 76 + sin(a) * 28), 13, s.c('paper'), bend=0, rib=False, thick=0.9)
    s.round(50, 70, 7, 4, 'yellow')


@draws
def blossom(s):
    s.line([(8, 88), (30, 66), (56, 54), (90, 18)], 3.4, 'brown', fade=False); s.line([(44, 60), (54, 78), (68, 84)], 2.2, 'brown', fade=False); s.line([(8, 86), (30, 64), (56, 52), (89, 17)], 0.8)
    for x, y, r in ((34, 46, 17), (64, 34, 16), (66, 70, 14)):
        bloom(s, x, y, r, 5, 'pink', 0.78, None, 0.1)
        for i in range(9):
            a = tau * i / 9
            s.line([(x, y), (x + cos(a) * r * 0.42, y + sin(a) * r * 0.42)], 0.4, 'wine'); s.dot(x + cos(a) * r * 0.46, y + sin(a) * r * 0.46, 0.75, 'gold')
    for x, y in ((88, 20), (22, 68), (84, 40)):
        s.round(x, y, 4, 4.4, 'rose')


@draws
def forget_me_not(s):
    s.line([(48, 95), (46, 66), (40, 40)], 1.5, 'moss', fade=False); s.line([(47, 70), (62, 46), (70, 34)], 1.3, 'moss', fade=False); s.line([(47, 74), (28, 58)], 1.2, 'moss', fade=False)
    s.leaves([((48, 90), (24, 84)), ((48, 84), (74, 74))], 'moss', 0.34)
    for x, y, r in ((40, 26, 13), (70, 28, 12), (24, 50, 11), (58, 50, 10.5), (54, 10, 8.5)):
        for i in range(5):
            a = 0.3 + tau * i / 5
            s.round(x + cos(a) * r * 0.56, y + sin(a) * r * 0.56, r * 0.42, r * 0.42, 'blue', shade=0.12, ink=0.8)
        s.round(x, y, r * 0.24, r * 0.24, 'yellow', ink=0.6); s.dot(x, y, r * 0.09, 'wine')


# ——— Leaves, trees and what stands under them ———
@draws
def sprout(s):
    s.fill([(18, 86), (34, 77), (50, 75), (68, 77), (83, 87), (66, 93), (34, 93)], 'brown'); s.line([(50, 78), (49, 60), (50, 44)], 2.4, 'moss', fade=False)
    s.fill([(50, 46), (36, 46), (20, 36), (14, 18), (32, 20), (46, 32)], 'leaf'); s.fill([(50, 46), (62, 44), (80, 32), (86, 12), (68, 16), (54, 30)], 'moss')
    s.line([(48, 44), (34, 32), (20, 22)], 0.7); s.line([(52, 44), (66, 30), (80, 18)], 0.7)
    for x, y in ((32, 86), (44, 88), (60, 84), (70, 88)):
        s.dot(x, y, 0.8)


@draws
def fern(s):
    path = paint.smooth(A([(40, 97), (44, 64), (52, 32), (66, 6)], float), 80)
    s.line(path[::8], 1.6, 'pine', fade=False)
    for i in range(16):
        f = 0.12 + 0.85 * i / 16
        at, d = path[int(f * 79)], path[min(79, int(f * 79) + 3)] - path[int(f * 79)]
        a, q = np.arctan2(d[1], d[0]), 31 * (1 - f) ** 0.75 * min(1, 0.55 + f * 2) + 2
        for side in (-1, 1):
            end = at + A([cos(a + side * (1.1 - 0.3 * f)), sin(a + side * (1.1 - 0.3 * f))]) * q
            s.leaf(at, end, q * 0.27 + 1, s.c('pine' if i % 2 else 'moss'), bend=-0.12 * side, rib=q > 14, width=0.7)


@draws
def sprig(s):
    paint.sprig(s, 46, 96, 78, 14, 10, s.c('moss'), 0.3)


@draws
def monstera(s):
    s.line([(50, 97), (52, 80), (50, 62)], 2.4, 'pine', fade=False)
    half = [(50, 68), (60, 74), (74, 74), (79, 68), (62, 60), (84, 63), (90, 52), (66, 49), (91, 44), (89, 32), (66, 37), (86, 25), (77, 14), (61, 25), (68, 9), (56, 6), (50, 9)]
    s.fill(half + [(100 - x, y) for x, y in half[-2:0:-1]], 'pine', second='moss')
    for side in (-1, 1):
        for y0, x, y1 in ((60, 26, 68), (50, 34, 56), (38, 34, 38), (26, 28, 20)):
            s.line([(50, y0), (50 + side * x, y1)], 0.6)
        for y in (43, 31):
            hole = oval(50 + side * 9, y, 2.2, 3.6, side * 0.8)
            s.clear(hole); s.line(np.concatenate([hole, hole[:6]]), 0.6)
    s.line([(50, 66), (50, 40), (50, 12)], 1.0)


@draws
def clover(s):
    s.line([(54, 96), (47, 78), (50, 52)], 2.0, 'moss', fade=False)
    for i in range(4):
        a = -pi / 2 + pi / 4 + i * pi / 2
        u, v = A([cos(a), sin(a)]), A([-sin(a), cos(a)])
        o = A([50, 44.0])
        s.fill([o + u * 2, o + u * 15 - v * 15, o + u * 28 - v * 16, o + u * 32 - v * 7, o + u * 27, o + u * 32 + v * 7, o + u * 28 + v * 16, o + u * 15 + v * 15], 'moss', second='leaf')
        s.line([o + u * 3, o + u * 22], 0.6); s.line([o + u * 14 - v * 9, o + u * 20, o + u * 14 + v * 9], 1.4, 'paper', 0.45)


@draws
def ivy(s):
    s.line([(30, 4), (38, 24), (28, 48), (46, 70), (42, 97)], 1.6, 'brown', fade=False)
    for x, y, a, k in ((37, 18, 0.3, 1), (31, 40, 2.7, 0.78), (35, 58, 0.2, 1.05), (45, 72, 2.8, 0.85), (44, 80, 0.25, 0.8)):
        u, v = A([cos(a), sin(a)]), A([-sin(a), cos(a)])
        o = A([x, y], float) + u * 5
        s.line([(x, y), o + u * 4], 0.9)
        s.fill(A([o, o - u * 2 - v * 12 * k, o + u * 9 * k - v * 9 * k, o + u * 13 * k - v * 15 * k, o + u * 17 * k - v * 6 * k, o + u * 31 * k, o + u * 17 * k + v * 6 * k, o + u * 13 * k + v * 15 * k, o + u * 9 * k + v * 9 * k, o - u * 2 + v * 12 * k]), 'pine', second='moss')
        for end in (o + u * 27 * k, o + u * 12 * k - v * 12 * k, o + u * 12 * k + v * 12 * k):
            s.line([o, end], 0.5)


@draws
def autumn_leaf(s):
    side = [(52, 74), (66, 76), (62, 68), (82, 62), (77, 56), (91, 40), (80, 41), (78, 32), (64, 46), (67, 22), (59, 26), (50, 6)]
    s.line([(50, 97), (53, 84), (50, 70)], 1.8, 'brown', fade=False)
    s.fill(side + [(100 - x, y) for x, y in side[-2::-1]], 'orange', second='red', sharp=True, shade=0.25)
    for end in ((50, 12), (76, 38), (24, 38), (74, 62), (26, 62)):
        s.line([(50, 72), end], 0.8)
    for a, b in (((62, 54), (74, 54)), ((38, 54), (26, 54)), ((50, 40), (60, 32)), ((50, 40), (40, 32))):
        s.line([a, b], 0.5)


@draws
def acorn(s):
    s.leaves([((52, 26), (88, 14))], 'moss', 0.34); s.line([(50, 28), (48, 14), (40, 8)], 2.2, 'brown', fade=False)
    s.fill([(26, 44), (24, 60), (32, 78), (50, 93), (68, 78), (76, 60), (74, 44), (50, 40)], 'gold', second='brown')
    s.glint([(35, 54), (35, 66), (41, 77)], 1.8)
    s.fill([(18, 46), (22, 30), (38, 22), (62, 22), (78, 30), (82, 46), (66, 51), (50, 52), (34, 51)], 'brown')
    for i in range(4):
        for j in range(7 - i % 2):
            x, y = 26 + j * 8 + (i % 2) * 4, 30 + i * 5.4
            if abs(x - 50) < 31 - (3 - i) * 4:
                s.line([(x - 3, y), (x, y + 3), (x + 3, y)], 0.6)


@draws
def pinecone(s):
    s.leaves([((50, 14), (22, 4)), ((50, 14), (80, 3)), ((50, 12), (34, 1))], 'pine', 0.14, False)
    s.fill([(50, 12), (70, 24), (78, 48), (70, 74), (50, 95), (30, 74), (22, 48), (30, 24)], 'brown')
    for i in range(8):
        y, half = 88 - i * 9.6, [6, 14, 20, 23.5, 24, 21, 15, 8][i]
        n = [2, 3, 4, 5, 5, 4, 3, 2][i]
        for j in range(n):
            x = 50 + (j - (n - 1) / 2) * half * 2 / n
            s.fill([(x - half / n - 1.4, y - 6), (x, y - 10), (x + half / n + 1.4, y - 6), (x + 2, y + 2.6), (x - 2, y + 2.6)], 'brown', second='terra', shade=0.35, ink=0.8)


@draws
def wheat(s):
    for x0, x1, top in ((46, 28, 18), (50, 52, 6), (54, 76, 20)):
        path = paint.smooth(A([(x0, 97), ((x0 * 1.4 + x1 * 0.6) / 2, 62), (x1, top)], float), 60)
        s.line(path[::6], 1.3, 'gold', fade=False)
        for i in range(7):
            at, d = path[57 - i * 4], path[59] - path[52]
            a = np.arctan2(d[1], d[0])
            for side in (-1, 1):
                s.leaf(at, at + A([cos(a + side * 0.55), sin(a + side * 0.55)]) * 10, 4.8, s.c('gold' if i % 2 else 'honey'), bend=0.1 * side, rib=False, width=0.7)
                s.line([at + A([cos(a + side * 0.55), sin(a + side * 0.55)]) * 9, at + A([cos(a + side * 0.4), sin(a + side * 0.4)]) * 17], 0.35)


@draws
def cactus(s):
    s.fill([(28, 72), (72, 72), (67, 95), (33, 95)], 'terra', sharp=True); s.box(25, 66, 75, 74, 'terra')
    s.tube([(40, 48), (24, 46), (23, 30)], 10, 'moss'); s.tube([(60, 42), (77, 40), (78, 22)], 9, 'moss')
    s.fill([(39, 66), (37, 40), (38, 20), (50, 9), (62, 20), (63, 40), (61, 66)], 'pine')
    for x in (44, 50, 56):
        s.line([(x, 16), (x + (x - 50) * 0.1, 40), (x, 64)], 0.5)
    for i in range(22):
        x, y = s.r.uniform(40, 60), s.r.uniform(16, 62)
        s.line([(x - 1.4, y - 1.4), (x + 1.2, y + 1.2)], 0.45); s.line([(x + 1.3, y - 1.2), (x - 1.3, y + 1.2)], 0.45)
    bloom(s, 50, 10, 8, 7, 'rose', 0.5, 'yellow', 0.25)


@draws
def aloe(s):
    for x, y, w in ((14, 42, 9), (86, 40, 9), (24, 22, 10), (77, 20, 10), (38, 10, 11), (63, 9, 11), (50, 20, 12)):
        s.leaf((50 + (x - 50) * 0.16, 74), (x, y), w, s.c('moss' if x % 4 else 'pine'), bend=0.1 * (1 if x < 50 else -1), rib=False)
        for f in (0.35, 0.5, 0.65):
            at = A([50 + (x - 50) * 0.16, 74]) * (1 - f) + A([x, y]) * f
            s.line([at, at + (1.6, -1)], 0.9, 'paper', 0.7)
    s.fill([(28, 72), (72, 72), (66, 95), (34, 95)], 'blue', sharp=True); s.line([(31, 81), (50, 83), (69, 81)], 1.6, 'paper', 0.8)


@draws
def mushroom(s):
    s.fill([(40, 50), (42, 72), (36, 92), (50, 95), (65, 92), (59, 72), (61, 50)], 'paper'); s.line([(46, 62), (46, 86)], 0.5); s.line([(54, 62), (55, 84)], 0.5)
    s.fill([(36, 56), (50, 53), (65, 56), (62, 64), (50, 62), (39, 64)], 'paper')
    s.fill([(8, 50), (14, 28), (32, 11), (50, 7), (68, 11), (86, 28), (92, 50), (72, 56), (50, 58), (28, 56)], 'red', second='terra')
    for x, y, r in ((30, 26, 5.5), (52, 17, 6), (72, 30, 5), (48, 38, 7), (20, 43, 3.6), (78, 46, 4), (64, 45, 3)):
        s.round(x, y, r, r * 0.82, 'paper', ink=0.6, shade=0.1)
    paint.grass(s, 22, 80, 95, 13, 6, 0.4)


@draws
def chanterelles(s):
    for x, y, k in ((68, 94, 0.8), (36, 95, 1.05)):
        s.fill(A([(x - 5 * k, y), (x - 6 * k, y - 24 * k), (x - 20 * k, y - 46 * k), (x - 27 * k, y - 62 * k), (x, y - 56 * k), (x + 27 * k, y - 64 * k), (x + 18 * k, y - 44 * k), (x + 7 * k, y - 24 * k), (x + 6 * k, y)]), 'honey', second='orange')
        for d in (-15, -8, 0, 8, 15):
            s.line([(x + d * k, y - 55 * k), (x + d * 0.5 * k, y - 36 * k), (x + d * 0.24 * k, y - 18 * k)], 0.6)
        s.fill(A([(x - 28 * k, y - 62 * k), (x - 14 * k, y - 71 * k), (x + 2 * k, y - 66 * k), (x + 16 * k, y - 74 * k), (x + 29 * k, y - 64 * k), (x + 12 * k, y - 57 * k), (x - 10 * k, y - 55 * k)]), 'yellow')
    paint.grass(s, 16, 84, 96, 11, 7, 0.3)


@draws
def fir(s):
    s.fill([(46, 78), (54, 78), (55, 96), (45, 96)], 'brown', sharp=True)
    for i in range(5):
        top, wide = 60 - i * 13.4, 37 - i * 6.2
        s.fill([(50, top), (50 + wide * 0.5, top + 15), (50 + wide, top + 26), (50 + wide * 0.62, top + 25), (50 + wide * 0.4, top + 29), (50, top + 26), (50 - wide * 0.4, top + 29), (50 - wide * 0.62, top + 25), (50 - wide, top + 26), (50 - wide * 0.5, top + 15)], 'pine', second='moss')
        for f in (-0.5, 0, 0.5):
            s.line([(50 + wide * f, top + 21), (50 + wide * f * 0.7, top + 14)], 0.5)


@draws
def oak(s):
    s.fill([(44, 96), (46, 78), (45, 60), (36, 50), (40, 46), (50, 56), (60, 44), (64, 48), (55, 62), (55, 78), (59, 96)], 'brown')
    for x, y, r in ((24, 44, 17), (76, 42, 17), (34, 26, 19), (66, 24, 19), (50, 40, 19), (50, 16, 15)):
        s.fill([(x + cos(tau * i / 11) * r * (1 + 0.1 * (-1) ** i), y + sin(tau * i / 11) * r * 0.86 * (1 + 0.1 * (-1) ** i)) for i in range(11)], 'moss' if x % 4 else 'leaf', second='pine')
    for i in range(16):
        x, y = s.r.uniform(18, 82), s.r.uniform(12, 50)
        s.line([(x - 2.4, y), (x, y + 1.8), (x + 2.4, y)], 0.5)


@draws
def autumn_tree(s):
    s.fill([(45, 96), (47, 70), (49, 46), (52, 46), (54, 70), (57, 96)], 'brown')
    for a, b in (((50, 60), (30, 38)), ((51, 54), (70, 32)), ((50, 48), (48, 22))):
        s.line([a, b], 1.6, 'brown')
    for i in s.r.permutation(92):
        a, q = i * 2.39996, 35 * ((i + 0.5) / 92) ** 0.5
        s.round(50 + cos(a) * q, 34 + sin(a) * q * 0.82, 5.2, 3.9, ('orange', 'honey', 'red', 'gold', 'orange')[s.r.integers(5)], s.r.uniform(0, 3), ink=0.5 if i % 2 else 0, shade=0.12, thick=0.8)
    for x, y in ((24, 80), (76, 74), (32, 94), (72, 93), (86, 88)):
        s.round(x, y, 3.4, 2.2, 'orange', 0.5, ink=0.6)


@draws
def palm(s):
    s.tube([(44, 96), (47, 70), (56, 44), (60, 34)], 10, 'brown', ends=5.5)
    for i in range(9):
        f = i / 9
        x, y = 44.5 + 15 * f ** 1.4, 91 - 54 * f
        s.line([(x - 4 + f, y), (x, y + 2.4), (x + 4 - f, y - 0.6)], 0.7)
    for a, q in ((-2.9, 42), (-0.2, 36), (-2.4, 38), (-0.75, 36), (2.8, 34), (0.45, 32), (-1.6, 30)):
        end = A([60 + cos(a) * q, 32 + sin(a) * q * 0.8 + 12])
        mid = A([60 + cos(a) * q * 0.55, 32 + sin(a) * q * 0.7 - 3])
        path = paint.smooth(A([(60, 32), mid, end], float), 24)
        s.line(path[::3], 1.2, 'pine')
        for k in range(3, 24, 2):
            d = path[k] - path[k - 1]
            for side in (-1, 1):
                b = np.arctan2(d[1], d[0]) + side * 0.95
                s.leaf(path[k], path[k] + A([cos(b), sin(b)]) * (11 - abs(k - 11) * 0.45), 2.8, s.c('moss' if k % 4 else 'leaf'), bend=0, rib=False, width=0.5)
    for x, y in ((57, 36), (62, 38), (60, 34)):
        s.round(x, y, 3.2, 3.2, 'terra')


@draws
def olive_branch(s):
    path = paint.smooth(A([(6, 78), (36, 58), (64, 46), (94, 22)], float), 60)
    s.line(path[::6], 1.8, 'brown', fade=False)
    for i in range(9):
        at, d = path[4 + i * 6], path[min(59, 7 + i * 6)] - path[4 + i * 6]
        a = np.arctan2(d[1], d[0])
        for side in (-1, 1):
            s.leaf(at, at + A([cos(a + side * 0.75), sin(a + side * 0.75)]) * (25 - i), 6.6, s.c('moss' if side > 0 else 'slate'), bend=0.08 * side, width=0.75)
    for x, y in ((38, 72), (52, 66), (68, 58)):
        s.line([(x, y - 8), (x, y - 16)], 0.8); s.round(x, y, 5, 7.4, 'plum' if x == 52 else 'leaf', 0.2); s.glint([(x - 1.8, y - 3.6), (x - 2.2, y)], 1.1)


# ——— From the kitchen garden ———
@draws
def carrot(s):
    for a, q in ((-2.1, 32), (-1.0, 32), (-1.57, 34), (-1.85, 25), (-1.28, 26)):
        path = paint.smooth(A([(50, 42), (50 + cos(a) * q * 0.5, 42 + sin(a) * q * 0.55), (50 + cos(a) * q, 42 + sin(a) * q)], float), 24)
        s.line(path[::3], 1.0, 'pine')
        for k in range(8, 24, 3):
            for side in (-1, 1):
                b = a + side * 0.8
                s.leaf(path[k], path[k] + A([cos(b), sin(b)]) * 8, 3.2, s.c('pine'), bend=0, rib=False, width=0.6)
    s.fill([(50, 39), (63, 41), (67, 48), (61, 68), (53, 92), (50, 97), (47, 92), (39, 68), (33, 48), (37, 41)], 'orange')
    for x, y, w in ((37, 52, 9), (54, 58, 9), (41, 66, 7), (52, 74, 6), (46, 82, 4)):
        s.line([(x, y), (x + w, y + 1.2)], 0.7)
    s.glint([(40, 47), (41, 56), (44, 66)], 1.4)


@draws
def radish(s):
    s.leaves([((50, 44), (26, 6)), ((50, 44), (74, 8)), ((50, 44), (50, 3))], 'moss', 0.36)
    s.fill([(50, 40), (68, 44), (77, 58), (70, 72), (56, 82), (52, 98), (48, 82), (30, 72), (23, 58), (32, 44)], 'rose', second='wine')
    s.fill([(50, 97), (47.6, 84), (40, 78), (50, 79.4), (60, 78), (52.4, 84)], 'paper', ink=0, shade=0)
    s.glint([(33, 52), (31, 58), (34, 65)], 1.9)


@draws
def beetroot(s):
    for x, y in ((28, 6), (50, 2), (73, 8)):
        s.leaves([((50 + (x - 50) * 0.35, 34), (x, y))], 'moss', 0.44); s.line([(50, 46), (50 + (x - 50) * 0.4, 30), (x, y + 6)], 1.6, 'rose', fade=False)
    s.fill([(50, 42), (70, 46), (78, 60), (68, 76), (54, 84), (50, 98), (47, 84), (32, 76), (22, 60), (30, 46)], 'wine', second='plum')
    for y, w in ((54, 20), (64, 22), (73, 14)):
        s.line([(50 - w, y), (50, y + 3), (50 + w, y)], 0.5)
    s.glint([(31, 56), (31, 64), (36, 70)], 1.4)


@draws
def onion(s):
    s.line([(50, 28), (47, 14), (52, 4)], 1.5, 'gold', fade=False); s.line([(50, 28), (55, 14)], 1.1, 'gold')
    s.fill([(50, 18), (57, 34), (78, 48), (82, 66), (70, 84), (50, 90), (30, 84), (18, 66), (22, 48), (43, 34)], 'honey', second='terra')
    for d in (-24, -15, -5, 5, 15, 24):
        s.line([(50 + d * 0.12, 24), (50 + d * 1.06, 58), (50 + d * 0.3, 88)], 0.55)
    for d in (-5, -2, 1, 4):
        s.line([(50 + d * 0.5, 89), (50 + d * 1.4, 97)], 0.6)
    s.glint([(28, 54), (26, 64), (31, 74)], 1.8)


@draws
def garlic(s):
    s.fill([(47, 4), (54, 5), (55, 24), (64, 40), (80, 56), (80, 74), (64, 86), (50, 88), (36, 86), (20, 74), (20, 56), (36, 40), (46, 24)], 'paper', second='pink')
    for d in (-17, -7, 7, 17):
        s.line([(50 + d * 0.2, 28), (50 + d * 1.35, 62), (50 + d * 0.8, 86)], 0.8)
    s.line([(44, 90), (50, 94), (57, 90)], 0.8); s.line([(29, 58), (27, 68)], 0.7)


@draws
def aubergine(s):
    s.fill([(58, 24), (74, 32), (76, 52), (64, 78), (42, 92), (22, 84), (18, 66), (28, 50), (42, 34)], 'plum', second='wine')
    s.glint([(32, 56), (26, 68), (30, 78)], 2.4)
    s.fill([(50, 32), (44, 22), (58, 18), (64, 10), (71, 20), (82, 28), (74, 34), (72, 44), (64, 34), (56, 40)], 'moss'); s.line([(64, 18), (68, 8), (76, 4)], 3.0, 'moss', fade=False)


@draws
def tomato(s):
    s.fill([(50, 28), (70, 24), (88, 40), (88, 62), (72, 84), (50, 89), (28, 84), (12, 62), (12, 40), (30, 24)], 'red', second='orange')
    s.glint([(24, 42), (21, 54), (26, 66)], 2.4)
    for a in range(6):
        t = -pi / 2 + 0.4 + a * tau / 6
        s.leaf((50, 28), (50 + cos(t) * 21, 28 + sin(t) * 11), 5.5, s.c('moss'), bend=0.15, rib=False)
    s.line([(50, 28), (51, 18), (57, 10)], 2.6, 'moss', fade=False)


@draws
def chili(s):
    s.fill([(28, 24), (40, 22), (54, 36), (62, 56), (78, 76), (92, 86), (72, 88), (50, 78), (34, 58), (24, 38)], 'red', second='wine')
    s.glint([(36, 34), (42, 52), (54, 70)], 1.7); s.fill([(22, 28), (28, 17), (42, 20), (40, 28), (31, 33)], 'moss'); s.line([(30, 20), (24, 10), (14, 7)], 2.8, 'moss', fade=False)


@draws
def pumpkin(s):
    for x, w in ((20, 15), (80, 15), (33, 17), (67, 17), (50, 17)):
        s.fill([(x, 32), (x + w, 42), (x + w, 74), (x, 88), (x - w, 74), (x - w, 42)], 'orange', second='terra', shade=0.22)
    s.fill([(44, 34), (47, 22), (42, 10), (52, 8), (54, 22), (58, 34)], 'moss')
    s.line([(54, 24), (68, 14), (76, 22), (84, 14)], 0.9, 'moss'); s.leaves([((54, 27), (80, 34))], 'moss', 0.5)


@draws
def peas(s):
    s.fill([(6, 38), (24, 36), (50, 46), (78, 44), (95, 30), (86, 56), (60, 72), (32, 66), (14, 52)], 'moss')
    for x, y in ((24, 48), (37, 54.5), (51, 57.5), (65, 55), (77, 48)):
        s.round(x, y, 7.2, 7.2, 'leaf'); s.glint([(x - 3, y - 2), (x - 2, y - 4)], 1.3)
    s.fill([(6, 38), (20, 46), (48, 66), (74, 62), (95, 30), (86, 58), (60, 75), (32, 69), (14, 54)], 'pine', thick=0.8)
    s.line([(8, 38), (2, 30), (4, 22)], 1.8, 'moss', fade=False); s.line([(14, 40), (10, 26), (18, 22), (22, 28)], 0.8, 'moss')


@draws
def corn(s):
    s.fill([(50, 5), (62, 16), (66, 40), (62, 70), (50, 84), (38, 70), (34, 40), (38, 16)], 'yellow')
    for i in range(14):
        half = 14.5 * min(1, (i + 2) / 5)
        for j in range(5):
            x = 50 + (j - 2) * half * 0.42
            s.round(x, 12 + i * 4.7, half * 0.2 + 0.3, 2.3, 'honey' if (i + j) % 3 else 'yellow', ink=0.45, shade=0.15)
    s.fill([(46, 96), (28, 84), (20, 58), (24, 32), (34, 56), (46, 76)], 'moss'); s.fill([(54, 96), (72, 84), (81, 56), (76, 30), (66, 56), (54, 76)], 'leaf'); s.fill([(44, 96), (40, 74), (50, 58), (60, 74), (56, 96)], 'moss')
    s.line([(50, 64), (50, 92)], 0.5); s.line([(28, 46), (34, 74)], 0.5); s.line([(73, 46), (66, 74)], 0.5)


@draws
def lemon(s):
    s.leaves([((66, 24), (94, 12)), ((64, 24), (62, 2))], 'pine', 0.42)
    s.fill([(10, 66), (16, 56), (28, 36), (48, 24), (66, 24), (76, 34), (76, 54), (64, 74), (42, 86), (22, 84), (14, 76)], 'yellow', second='honey')
    for i in range(20):
        s.dot(s.r.uniform(28, 68), s.r.uniform(38, 74), 0.5, 'gold')
    s.glint([(30, 44), (40, 34)], 2.2)


@draws
def orange(s):
    s.leaves([((50, 18), (78, 4))], 'pine', 0.46)
    s.round(46, 52, 34, 33, 'orange', second='honey'); s.line([(46, 21), (48, 14), (53, 9)], 1.6, 'moss')
    for i in range(26):
        a, q = i * 2.4, 5.8 * i ** 0.5
        s.dot(46 + cos(a) * q, 52 + sin(a) * q, 0.5, 'terra')
    s.glint([(22, 44), (28, 34)], 2.4)
    s.round(70, 74, 20, 20, 'orange', shade=0.15); s.round(70, 74, 17, 17, 'paper', ink=0, shade=0)
    for i in range(8):
        a = tau * i / 8
        s.fill([(70 + cos(a) * 3, 74 + sin(a) * 3), (70 + cos(a - 0.3) * 13.5, 74 + sin(a - 0.3) * 13.5), (70 + cos(a) * 15.6, 74 + sin(a) * 15.6), (70 + cos(a + 0.3) * 13.5, 74 + sin(a + 0.3) * 13.5)], 'honey', ink=0.5, shade=0)


@draws
def strawberry(s):
    s.fill([(50, 28), (74, 24), (86, 38), (80, 60), (64, 84), (50, 95), (36, 84), (20, 60), (14, 38), (26, 24)], 'red', second='rose')
    for i in range(5):
        for j in range(5 - abs(i - 1)):
            n = 5 - abs(i - 1)
            x, y = 50 + (j - (n - 1) / 2) * 13, 42 + i * 11
            if abs(x - 50) < 34 - i * 5:
                s.round(x, y, 1.3, 2, 'yellow', ink=0.5, shade=0)
    for a in range(7):
        t = pi * (0.02 + a * 0.16)
        s.leaf((50, 25), (50 + cos(t) * 25, 25 + sin(t) * 13), 7, s.c('moss'), bend=0.1, rib=False)
    s.line([(50, 25), (50, 14), (58, 6)], 2.2, 'moss', fade=False)


@draws
def cherries(s):
    s.line([(30, 62), (40, 30), (64, 8)], 1.6, 'moss', fade=False); s.line([(70, 66), (68, 34), (64, 8)], 1.6, 'moss', fade=False)
    s.leaves([((64, 9), (94, 24)), ((62, 9), (36, 10))], 'moss', 0.44)
    for x, y in ((30, 74), (70, 78)):
        s.fill([(x, y - 14), (x + 12, y - 15), (x + 18, y), (x + 11, y + 14), (x - 2, y + 17), (x - 14, y + 11), (x - 18, y - 3), (x - 11, y - 15)], 'red', second='wine'); s.glint([(x - 9, y - 6), (x - 10, y + 2)], 2.2)


@draws
def apple(s):
    s.fill([(50, 28), (66, 21), (84, 30), (88, 52), (78, 78), (62, 92), (50, 88), (38, 92), (22, 78), (12, 52), (16, 30), (34, 21)], 'red', second='honey')
    s.fill([(40, 28), (50, 33), (60, 28), (50, 26)], 'brown', thick=0.5, over=True, ink=0.6); s.line([(50, 31), (49, 18), (54, 8)], 2.4, 'brown', fade=False); s.leaves([((52, 18), (78, 6))], 'moss', 0.44)
    s.glint([(25, 42), (22, 54), (26, 66)], 2.6)


@draws
def pear(s):
    s.fill([(50, 18), (60, 22), (64, 40), (78, 58), (80, 78), (66, 93), (50, 95), (34, 93), (20, 78), (22, 58), (36, 40), (40, 22)], 'leaf', second='honey')
    s.line([(50, 20), (49, 10), (55, 4)], 2.2, 'brown', fade=False); s.leaves([((51, 14), (78, 8))], 'moss', 0.4); s.glint([(32, 62), (30, 72), (34, 82)], 2.2)
    for i in range(16):
        s.dot(s.r.uniform(42, 72), s.r.uniform(56, 88), 0.45, 'brown')


@draws
def grapes(s):
    s.line([(50, 28), (50, 14), (62, 6)], 2.4, 'brown', fade=False)
    for row, n in enumerate((4, 5, 4, 3, 2, 1)):
        for j in range(n):
            x, y = 50 + (j - (n - 1) / 2) * 14.4, 34 + row * 11.6
            s.round(x, y, 7.7, 7.7, 'plum' if (row + j) % 3 else 'lilac'); s.glint([(x - 3, y - 2), (x - 2, y - 4)], 1.2)
    s.fill([(46, 24), (30, 30), (12, 24), (18, 14), (12, 4), (28, 8), (38, 3), (44, 12)], 'moss'); s.line([(46, 22), (30, 16), (18, 9)], 0.6); s.line([(34, 18), (22, 23)], 0.5)
    s.line([(54, 18), (66, 24), (72, 16), (80, 24)], 0.9, 'moss')


@draws
def watermelon(s):
    s.fill(oval(50, 26, 46, 58, a=0, b=pi, n=50), 'pine', second='moss', ink=0, sharp=True); s.line(oval(50, 26, 46, 58, a=0, b=pi, n=30), 1.0, fade=False)
    s.fill(np.concatenate([oval(50, 26, 40.5, 51.5, a=0, b=pi, n=50), [(9.5, 26)]]), 'paper', ink=0, shade=0); s.fill(np.concatenate([oval(50, 26, 37.5, 48, a=0, b=pi, n=50), [(12.5, 26)]]), 'rose', second='red', ink=0.6)
    s.line([(4, 26), (50, 25.4), (96, 26)], 1.0)
    for x, y in ((28, 36), (44, 38), (60, 36), (74, 38), (36, 50), (52, 53), (66, 50), (46, 64), (58, 64)):
        s.leaf((x, y - 2.6), (x, y + 2.6), 3, s.c('black'), bend=0, rib=False, ink=False, thick=0.95)


@draws
def fig(s):
    s.fill([(36, 8), (43, 10), (46, 24), (60, 40), (64, 62), (52, 80), (32, 84), (14, 72), (10, 52), (22, 34), (34, 22)], 'plum', second='wine')
    for d in (-12, -3, 7):
        s.line([(38 + d * 0.2, 22), (36 + d * 1.5, 50), (34 + d * 0.7, 80)], 0.5)
    s.fill([(70, 42), (84, 52), (92, 70), (84, 88), (68, 94), (52, 86), (48, 70), (56, 52)], 'moss'); s.fill([(70, 47), (81, 56), (87, 70), (80, 84), (68, 89), (56, 82), (53, 70), (60, 56)], 'paper', ink=0.5, shade=0); s.fill([(70, 54), (79, 62), (82, 72), (76, 82), (68, 85), (60, 80), (57, 70), (62, 60)], 'rose', ink=0.5)
    for i in range(26):
        a, q = i * 2.4, 2.4 * i ** 0.5
        s.dot(69 + cos(a) * q * 0.85, 71 + sin(a) * q, 0.65, 'yellow')


@draws
def pomegranate(s):
    s.fill([(40, 20), (34, 6), (43, 12), (50, 4), (57, 12), (66, 6), (60, 20), (80, 32), (88, 54), (78, 78), (56, 92), (34, 88), (14, 70), (14, 44), (26, 28)], 'red', second='wine')
    s.fill([(50, 40), (66, 46), (74, 60), (64, 76), (48, 78), (38, 62), (42, 48)], 'paper', shade=0.1)
    for i in range(22):
        a, q = i * 2.4, 3.1 * i ** 0.5
        s.round(56 + cos(a) * q * 1.02, 60 + sin(a) * q * 1.08, 2.9, 3.3, 'rose' if i % 3 else 'wine', a, ink=0.45, shade=0.1)
    s.glint([(24, 42), (21, 54), (25, 66)], 2.2)


@draws
def dates(s):
    s.round(50, 74, 42, 15, 'paper', second='sky'); s.round(50, 72, 33, 10, 'sky', ink=0.6, thick=0.5, shade=0.1)
    for x, y, a in ((30, 66, 0.3), (70, 66, -0.4), (48, 72, 0.1), (38, 56, -0.3), (60, 56, 0.4), (49, 44, 0.05)):
        s.round(x, y, 14, 7.6, 'brown', a, second='wine')
        for d in (-3, 0.5, 3.6):
            s.line([(x - 9 * cos(a) - d * sin(a), y - 9 * sin(a) + d), (x, y + d * 1.2), (x + 9 * cos(a) - d * sin(a), y + 9 * sin(a) + d)], 0.45)
        s.glint([(x - 7, y - 3.4), (x - 1, y - 4.8)], 1.1); s.round(x + 12.6 * cos(a), y + 12.6 * sin(a), 2.2, 2.6, 'honey', ink=0.6)


@draws
def avocado(s):
    s.fill([(50, 5), (62, 14), (72, 38), (84, 62), (76, 86), (50, 96), (24, 86), (16, 62), (28, 38), (38, 14)], 'pine'); s.fill([(50, 11), (59, 20), (67, 41), (77, 62), (70, 81), (50, 89), (30, 81), (23, 62), (33, 41), (41, 20)], 'leaf', second='honey', ink=0.6, shade=0.1)
    s.round(50, 64, 15.5, 16, 'brown', second='terra', shade=0.4); s.glint([(41, 58), (45, 53)], 2.4)


# ——— Who lives here ———
@draws
def butterfly(s):
    for k in (-1, 1):
        s.fill(A([(50 + k * 2, 46), (50 + k * 14, 24), (50 + k * 34, 12), (50 + k * 45, 20), (50 + k * 42, 38), (50 + k * 28, 52), (50 + k * 8, 54)]), 'honey', second='orange')
        s.fill(A([(50 + k * 2, 52), (50 + k * 20, 54), (50 + k * 33, 62), (50 + k * 33, 78), (50 + k * 20, 87), (50 + k * 9, 74)]), 'honey', second='terra')
        s.round(50 + k * 32, 26, 5, 4.4, 'paper', ink=0.6, shade=0); s.round(50 + k * 22, 69, 5, 5.6, 'terra', ink=0.6, shade=0.1); s.dot(50 + k * 22, 69, 1.8, 'black')
        for end in ((34, 16), (40, 32), (26, 46)):
            s.line([(50 + k * 4, 48), (50 + k * end[0], end[1])], 0.5)
        for end in ((30, 66), (22, 82)):
            s.line([(50 + k * 4, 54), (50 + k * end[0], end[1])], 0.5)
        s.line([(50 + k, 34), (50 + k * 8, 20), (50 + k * 15, 14)], 0.8); s.dot(50 + k * 15.4, 13.6, 1.3)
    s.fill([(50, 32), (53.6, 38), (53, 56), (50, 76), (47, 56), (46.4, 38)], 'brown')


@draws
def moth(s):
    for k in (-1, 1):
        s.fill(A([(50 + k * 2, 36), (50 + k * 24, 26), (50 + k * 46, 34), (50 + k * 40, 52), (50 + k * 26, 64), (50 + k * 8, 60)]), 'slate', second='brown')
        s.fill(A([(50 + k * 4, 56), (50 + k * 22, 62), (50 + k * 28, 76), (50 + k * 16, 84), (50 + k * 6, 74)]), 'brown', second='slate')
        s.line([(50 + k * 12, 32), (50 + k * 18, 44), (50 + k * 14, 58)], 0.8, 'paper', 0.9); s.line([(50 + k * 26, 28), (50 + k * 33, 42), (50 + k * 26, 60)], 1.2, 'paper', 0.8)
        s.round(50 + k * 23, 43, 4, 4, 'honey', ink=0.7); s.dot(50 + k * 23, 43, 1.7)
        path = paint.smooth(A([(50 + k * 2, 28), (50 + k * 9, 18), (50 + k * 17, 14)], float), 9)
        s.line(path, 0.7)
        for at in path[2:]:
            s.line([at, at + (k * 1, -3)], 0.45); s.line([at, at + (k * 1.6, 2.4)], 0.45)
    s.fill([(50, 26), (56, 34), (56, 54), (50, 78), (44, 54), (44, 34)], 'paper', second='brown')
    for y in (54, 60, 66):
        s.line([(46, y), (50, y + 1.6), (54, y)], 0.6)


@draws
def bee(s):
    for k, turn in ((-1, -0.5), (1, 0.35)):
        s.round(46 + k * 14, 28, 11, 20, 'sky', turn, thick=0.45, shade=0.05); s.line([(48 + k * 5, 44), (46 + k * 14, 26)], 0.45)
    s.round(50, 58, 33, 22, 'honey', second='yellow')
    for x, w in ((42, 6), (56, 6), (69, 5)):
        h = 22 * (1 - ((x - 50) / 33) ** 2) ** 0.5
        s.fill([(x - w / 2, 58 - h), (x + w / 2 + 1, 58 - h * 0.99), (x + w / 2 + 3, 58), (x + w / 2 + 1, 58 + h * 0.98), (x - w / 2, 58 + h), (x - w / 2 + 2, 58)], 'black', ink=0.5, shade=0)
    s.round(20, 56, 12, 13, 'brown', second='black'); s.eye(16, 53, 2.4); s.line([(12, 61), (16, 64), (21, 63)], 0.8, 'paper', 0.9)
    for x in (13, 21):
        s.line([(x, 45), (x - 5, 34), (x - 10, 31)], 0.9); s.dot(x - 10.5, 30.8, 1.4)
    s.fill([(82, 55), (91, 59), (82, 62)], 'black', sharp=True, ink=0.5)
    for x in (38, 50, 62):
        s.line([(x, 78), (x - 2, 87), (x - 6, 90)], 1.0)


@draws
def ladybird(s):
    for x, y in ((18, 44), (13, 62), (22, 78)):
        s.line([(30, y), (x, y - 3), (x - 6, y + 2)], 1.2); s.line([(70, y), (100 - x, y - 3), (106 - x, y + 2)], 1.2)
    s.round(50, 26, 17, 13, 'black'); s.round(41, 24, 3.6, 3.2, 'paper', ink=0, shade=0); s.round(59, 24, 3.6, 3.2, 'paper', ink=0, shade=0); s.dot(41.6, 24.4, 1.4); s.dot(58.4, 24.4, 1.4)
    s.line([(44, 15), (38, 6), (32, 5)], 0.9); s.line([(56, 15), (62, 6), (68, 5)], 0.9)
    s.round(50, 60, 33, 32, 'red', second='orange'); s.line([(50, 28), (50.6, 60), (50, 92)], 1.2)
    for x, y, r in ((34, 46, 5), (28, 64, 5.4), (38, 78, 4.6), (66, 46, 5), (72, 64, 5.4), (62, 78, 4.6), (50, 35, 5.4)):
        s.round(x, y, r, r, 'black', ink=0, shade=0)
    s.glint([(24, 50), (29, 41)], 2.0)


@draws
def firefly(s):
    s.glow(52, 72, 34, 27, 0.6)
    for a in range(9):
        t = tau * a / 9 + 0.2
        s.line([(52 + cos(t) * 24, 74 + sin(t) * 18), (52 + cos(t) * 31, 74 + sin(t) * 23)], 1.0, 'gold')
    s.round(28, 44, 9, 25, 'sky', 0.9, thick=0.5, shade=0.05); s.round(76, 44, 9, 25, 'sky', -0.9, thick=0.5, shade=0.05)
    s.fill([(40, 34), (52, 28), (64, 34), (67, 54), (62, 72), (52, 76), (42, 72), (37, 54)], 'brown', second='black'); s.line([(52, 32), (52, 72)], 0.9)
    s.fill([(42, 68), (52, 72), (62, 68), (61, 80), (52, 89), (43, 80)], 'yellow', second='honey', shade=0.05); s.line([(44, 76), (52, 79), (60, 76)], 0.6)
    s.round(52, 24, 10, 8.4, 'terra'); s.eye(47.6, 22.6, 1.9); s.eye(56.4, 22.6, 1.9); s.line([(47, 17), (42, 8), (35, 6)], 0.9); s.line([(57, 17), (62, 8), (69, 6)], 0.9)


@draws
def dragonfly(s):
    for a, b, w in (((46, 34), (6, 18), 11), ((54, 34), (94, 18), 11), ((46, 40), (8, 48), 12), ((54, 40), (92, 48), 12)):
        s.leaf(a, b, w, s.c('sky'), bend=0.04 * (1 if b[0] > 50 else -1), rib=True, thick=0.5)
        for f in (0.35, 0.55, 0.75):
            m = A(a) * (1 - f) + A(b) * f
            s.line([m - (0, w * 0.4), m + (1, w * 0.4)], 0.4)
        s.dot(*(A(a) * 0.13 + A(b) * 0.87 - (0, 1.6)), 1.3, 'terra')
    s.tube([(50, 42), (51, 66), (48, 96)], 6.4, 'pine', ends=3.4)
    for y in range(50, 94, 7):
        s.line([(47, y), (50, y + 1), (53, y)], 0.6)
    s.round(50, 37, 6.6, 10, 'moss'); s.round(50, 23, 5, 5, 'moss'); s.round(45.4, 21, 4.4, 4.8, 'pine'); s.round(54.6, 21, 4.4, 4.8, 'pine'); s.glint([(43.6, 19.6), (44.6, 18.4)], 1.0); s.glint([(53, 19.6), (54, 18.4)], 1.0)


@draws
def caterpillar(s):
    s.fill([(4, 80), (30, 74), (66, 76), (97, 68), (90, 84), (60, 93), (24, 92)], 'pine'); s.line([(5, 80), (50, 84), (96, 69)], 0.8)
    for i, (x, y) in enumerate(((84, 64), (74, 58), (63, 60), (53, 65), (42, 64), (33, 56))):
        for d in (-2.5, 2.5):
            s.line([(x + d, y + 8), (x + d - 1, y + 14)], 1.1)
        s.round(x, y, 9.4, 9.8, 'leaf' if i % 2 else 'moss'); s.dot(x, y - 2, 1.6, 'honey')
        s.line([(x, y - 9.6), (x + 1.5, y - 14)], 0.5)
    s.round(24, 44, 13, 12.6, 'leaf', second='yellow'); s.eye(18, 42, 2.5); s.eye(28, 42, 2.5); s.line([(18, 49), (22, 51.6), (27, 49.4)], 0.9); s.round(14, 47.6, 2.4, 1.6, 'rose', ink=0, shade=0, over=True)
    s.line([(20, 32), (16, 22), (10, 20)], 1.0); s.line([(29, 32), (33, 22), (39, 20)], 1.0); s.dot(9.6, 19.8, 1.9, 'terra'); s.dot(39.6, 19.8, 1.9, 'terra')


@draws
def snail(s):
    s.fill([(6, 88), (14, 80), (34, 76), (64, 76), (73, 58), (76, 42), (86, 38), (94, 46), (92, 62), (84, 80), (74, 90), (40, 91)], 'paper', second='honey')
    s.line([(82, 40), (78, 26)], 1.2); s.line([(90, 41), (95, 27)], 1.2); s.dot(77.6, 25, 2); s.dot(95.4, 26, 2); s.eye(85, 48, 1.7); s.line([(87, 55), (90, 56), (93, 53)], 0.8)
    s.round(41, 52, 30, 30, 'terra', second='orange')
    t = np.linspace(0, 5.2 * pi, 110)
    s.line(np.stack([41 + np.cos(t) * 28 * (1 - t / 17.6), 53 + np.sin(t) * 28 * (1 - t / 17.6)], 1), 1.2)
    for a in np.arange(0.2, tau, 0.42):
        s.line([(41 + cos(a) * 22, 53 + sin(a) * 22), (41 + cos(a) * 27, 53 + sin(a) * 27)], 0.45)


@draws
def spider(s):
    s.line([(50, 0), (50, 34)], 0.7)
    for k in (-1, 1):
        for y0, x, y, x1, y1 in ((48, 24, 26, 34, 12), (52, 32, 38, 42, 30), (56, 32, 62, 42, 76), (60, 24, 74, 32, 92)):
            s.line([(50 + k * 7, y0), (50 + k * x, y), (50 + k * x1, y1)], 1.4)
    s.round(50, 64, 17, 19, 'dark', second='plum'); s.round(50, 44, 11, 10, 'dark'); s.fill([(50, 54), (55, 60), (50, 72), (45, 60)], 'honey', ink=0.6)
    for x in (45.6, 54.4):
        s.round(x, 43, 3.4, 3.6, 'paper', ink=0.5, shade=0); s.dot(x + 0.4, 43.6, 1.7)
    s.line([(47, 50), (50, 51.4), (53, 50)], 0.7, 'paper', 0.9)


@draws
def ant(s):
    for k, x in enumerate((42, 50, 58)):
        for d in (-1, 1):
            s.line([(x, 60), (x + (k - 1) * 8 + d * 5, 74), (x + (k - 1) * 13 + d * 8, 88)], 1.2)
    s.round(76, 52, 19, 14, 'brown', 0.15, second='black'); s.line([(66, 42), (69, 52), (66, 63)], 0.6); s.line([(76, 39), (80, 52), (76, 66)], 0.6)
    s.round(50, 56, 10.5, 8, 'brown'); s.round(27, 48, 13.5, 12, 'brown', second='terra'); s.eye(22, 46, 2.4); s.line([(18, 54), (22, 56), (26, 55)], 0.8)
    s.line([(22, 37), (15, 26), (6, 28)], 1.1); s.line([(30, 37), (30, 24), (20, 18)], 1.1)
    s.leaves([((40, 30), (88, 10))], 'moss', 0.44); s.line([(40, 46), (42, 32)], 1.0)


@draws
def frog(s):
    s.fill([(14, 82), (10, 66), (22, 58), (34, 70), (30, 88)], 'moss'); s.fill([(86, 82), (90, 66), (78, 58), (66, 70), (70, 88)], 'moss')
    s.fill([(50, 28), (74, 34), (82, 56), (74, 82), (50, 88), (26, 82), (18, 56), (26, 34)], 'leaf', second='moss'); s.fill([(50, 56), (66, 62), (68, 78), (50, 86), (32, 78), (34, 62)], 'paper', ink=0, over=True, shade=0, thick=0.6)
    for x in (31, 69):
        s.round(x, 27, 11, 11.4, 'leaf'); s.round(x, 26, 6.8, 7, 'paper', ink=0.7, shade=0); s.eye(x + (0.6 if x < 50 else -0.6), 26.6, 3.4)
    s.line([(26, 48), (38, 55), (50, 56.6), (62, 55), (74, 48)], 1.1); s.dot(46, 42, 0.8); s.dot(54, 42, 0.8)
    s.round(25, 53, 4, 2.6, 'rose', ink=0, over=True, shade=0, thick=0.5); s.round(75, 53, 4, 2.6, 'rose', ink=0, over=True, shade=0, thick=0.5)
    for x, k in ((30, -1), (70, 1)):
        for d in (-1, 0, 1):
            s.line([(x, 86), (x + d * 7 + k * 2, 93)], 1.6, 'moss'); s.dot(x + d * 7 + k * 2, 93, 1.5, 'moss')


@draws
def hedgehog(s):
    for x in (36, 48, 62, 72):
        s.round(x, 83, 4.6, 4, 'terra')
    s.fill([(26, 78), (22, 54), (38, 32), (62, 26), (84, 40), (92, 64), (84, 82), (54, 84)], 'brown', second='black')
    for row in range(6):
        for i in range(13 - row):
            a = pi * (1.02 + (i + 0.5 * (row % 2)) / (13 - row) * 1.04)
            q = 36 - row * 5
            x, y = 58 + cos(a) * q * 0.94, 78 + sin(a) * q * 1.34
            s.line([(x, y), (x + cos(a) * 7.4 + 1.8, y + sin(a) * 7.4)], 0.85, 'paper' if (i + row) % 4 == 0 else None, 0.9)
    s.fill([(4, 70), (14, 60), (24, 48), (36, 48), (40, 62), (36, 80), (22, 82), (10, 76)], 'skin', second='paper'); s.dot(5, 69.6, 3.2); s.eye(20, 62, 2.2); s.round(33, 52, 5.4, 6, 'terra'); s.line([(12, 75), (17, 77), (22, 75)], 0.8); s.round(26, 70, 3.4, 2.2, 'rose', ink=0, over=True, shade=0, thick=0.5)


@draws
def robin(s):
    s.line([(44, 84), (43, 94)], 1.2); s.line([(54, 84), (55, 94)], 1.2)
    for x in (43, 55):
        s.line([(x - 5, 95), (x, 93.6), (x + 5, 95)], 1.1)
    s.fill([(76, 58), (96, 72), (98, 80), (84, 78), (68, 72)], 'brown')
    s.fill([(40, 16), (56, 14), (66, 26), (72, 44), (80, 60), (72, 78), (54, 87), (34, 82), (22, 64), (22, 44), (28, 26)], 'brown', second='slate')
    s.fill([(30, 26), (42, 24), (50, 34), (54, 50), (48, 66), (34, 70), (22, 58), (22, 40)], 'orange', second='red', ink=0.6); s.fill([(34, 70), (48, 66), (60, 70), (56, 85), (40, 85), (28, 76)], 'paper', ink=0, shade=0.1)
    s.fill([(60, 42), (74, 50), (84, 66), (74, 72), (60, 64), (55, 52)], 'slate', second='brown'); s.line([(62, 54), (72, 62), (80, 66)], 0.6); s.line([(61, 60), (70, 67)], 0.6)
    s.eye(42, 28, 2.7); s.fill([(28, 28), (12, 33), (28, 36)], 'gold', sharp=True)


@draws
def owl(s):
    s.line([(4, 88), (50, 90), (96, 86)], 4.0, 'brown')
    s.fill([(24, 12), (38, 18), (50, 16), (62, 18), (76, 12), (80, 34), (80, 62), (68, 84), (50, 90), (32, 84), (20, 62), (20, 34)], 'brown', second='terra')
    s.fill([(50, 44), (66, 54), (66, 72), (50, 84), (34, 72), (34, 54)], 'paper', ink=0.6)
    for i in range(4):
        for j in range(3 + i % 2):
            x, y = 50 + (j - (2 + i % 2) / 2) * 8.4, 56 + i * 6.4
            s.line([(x - 2.6, y), (x, y + 2.8), (x + 2.6, y)], 0.7)
    for k in (-1, 1):
        s.fill(A([(50 + k * 29, 38), (50 + k * 34, 58), (50 + k * 26, 80), (50 + k * 19, 64), (50 + k * 21, 46)]), 'terra', second='brown'); s.line([(50 + k * 28, 50), (50 + k * 26, 70)], 0.6)
        s.round(50 + k * 13, 35, 13, 13, 'paper'); s.round(50 + k * 12, 35.4, 7.6, 7.6, 'honey', ink=0.8); s.eye(50 + k * 12, 35.6, 4.4)
        for d in (-3.4, 0, 3.4):
            s.line([(50 + k * 9 + d, 87), (50 + k * 9 + d, 93)], 1.9, 'gold')
    s.fill([(46, 40), (54, 40), (50, 50)], 'gold', sharp=True)


@draws
def cat(s):
    s.tube([(74, 86), (92, 78), (88, 58), (94, 44)], 8, 'orange', ends=6)
    s.fill([(34, 52), (66, 52), (76, 74), (74, 93), (26, 93), (24, 74)], 'orange', second='honey')
    s.fill([(22, 8), (38, 22), (22, 36)], 'orange', sharp=True); s.fill([(78, 8), (62, 22), (78, 36)], 'orange', sharp=True); s.fill([(25.5, 16), (33, 23), (25, 29)], 'pink', sharp=True, ink=0, shade=0); s.fill([(74.5, 16), (67, 23), (75, 29)], 'pink', sharp=True, ink=0, shade=0)
    s.round(50, 40, 30, 24, 'orange', second='honey'); s.fill([(50, 40), (62, 47), (60, 58), (50, 62), (40, 58), (38, 47)], 'paper', ink=0, shade=0)
    for x in (43, 50, 57):
        s.line([(x, 17.5), (x + (50 - x) * 0.1, 26)], 1.7, 'terra')
    for x in (37, 63):
        s.round(x, 39, 5, 5.6, 'leaf', ink=0.8, shade=0); s.round(x, 39.4, 1.9, 4.6, 'black', ink=0, shade=0, thick=0.97)
    s.fill([(47, 46), (53, 46), (50, 49.6)], 'rose', ink=0.7); s.line([(50, 49.6), (50, 53)], 0.9); s.line([(50, 53), (46.4, 56), (42.6, 53.6)], 0.9); s.line([(50, 53), (53.6, 56), (57.4, 53.6)], 0.9)
    for k in (-1, 1):
        for d in (-3, 0.6, 4):
            s.line([(50 + k * 16, 50 + d * 0.5), (50 + k * 39, 47 + d * 1.6)], 0.5)
    s.fill([(40, 64), (60, 64), (58, 92), (42, 92)], 'paper', ink=0, shade=0.05, over=True, thick=0.7); s.line([(50, 78), (50, 93)], 0.8); s.line([(37, 93), (44, 90), (50, 93), (56, 90), (63, 93)], 0.8)


@draws
def tortoise(s):
    for x in (24, 68):
        s.fill([(x - 7, 70), (x + 8, 70), (x + 9, 87), (x - 7, 87)], 'moss')
    s.fill([(78, 66), (84, 50), (92, 42), (99, 48), (98, 58), (90, 64), (86, 76)], 'moss', second='leaf'); s.eye(93.4, 50, 1.6); s.line([(94, 57), (98, 56)], 0.7); s.fill([(8, 72), (1, 79), (12, 78)], 'moss', sharp=True)
    s.fill([(6, 74), (10, 50), (26, 30), (48, 24), (68, 32), (82, 52), (86, 74), (46, 80)], 'pine', second='brown')
    for hexa in ([(38, 36), (54, 36), (62, 50), (54, 64), (38, 64), (30, 50)],):
        s.line(hexa + hexa[:1], 1.0, None, 0.9, fade=False)
    for a, b in (((38, 36), (32, 28)), ((54, 36), (60, 28)), ((62, 50), (80, 52)), ((54, 64), (60, 78)), ((38, 64), (34, 79)), ((30, 50), (11, 52))):
        s.line([a, b], 0.9)
    s.round(46, 50, 9, 7.4, 'leaf', ink=0, over=True, shade=0, thick=0.5); s.tube([(4, 75), (46, 82), (88, 75)], 5, 'honey')


@draws
def rabbit(s):
    s.round(82, 76, 8, 8, 'paper')
    s.fill([(34, 48), (24, 26), (26, 6), (36, 4), (42, 22), (44, 44)], 'brown', second='skin'); s.fill([(33, 40), (29, 24), (31, 11), (36, 22), (39, 40)], 'pink', ink=0, shade=0)
    s.fill([(48, 44), (50, 22), (60, 5), (70, 9), (66, 30), (56, 48)], 'brown', second='skin'); s.fill([(53, 40), (56, 24), (64, 12), (63, 28), (56, 42)], 'pink', ink=0, shade=0)
    s.fill([(40, 62), (66, 56), (82, 70), (82, 90), (60, 95), (34, 94), (30, 78)], 'brown', second='skin'); s.fill([(28, 44), (44, 38), (60, 46), (62, 62), (48, 72), (30, 70), (20, 58)], 'brown', second='skin')
    s.round(33, 64, 11, 7, 'paper', ink=0, shade=0); s.eye(34, 54, 2.6); s.fill([(21, 58), (27, 58), (24, 61.4)], 'rose', ink=0.7); s.line([(24, 61.4), (26, 65), (31, 65)], 0.8)
    for d in (-2, 1, 4):
        s.line([(36, 62 + d * 0.6), (52, 60 + d * 1.6)], 0.45)
    s.round(48, 92, 14, 4.6, 'skin'); s.round(74, 91, 12, 5, 'skin')


@draws
def duck(s):
    for y, x0, x1 in ((88, 4, 60), (93, 26, 96), (84, 74, 98)):
        s.line([(x0, y), ((x0 + x1) / 2, y - 1.4), (x1, y)], 1.4, 'blue')
    s.fill([(22, 62), (40, 54), (62, 54), (82, 50), (95, 40), (94, 60), (84, 78), (60, 88), (34, 86), (20, 76)], 'yellow', second='honey')
    s.fill([(44, 62), (62, 58), (78, 62), (70, 76), (52, 78)], 'honey', second='gold'); s.line([(52, 70), (62, 72), (72, 67)], 0.6)
    s.round(33, 36, 20, 20, 'yellow'); s.fill([(24, 50), (40, 52), (44, 62), (24, 66)], 'yellow', ink=0, shade=0); s.eye(31, 33, 2.8)
    s.fill([(16, 36), (4, 38), (2, 43), (10, 45), (18, 44)], 'orange'); s.line([(4, 41), (17, 40.4)], 0.7); s.line([(34, 16), (36, 9), (41, 8)], 1.0)


@draws
def fish(s):
    s.fill([(74, 50), (96, 28), (92, 50), (97, 74)], 'orange', second='red'); s.fill([(34, 32), (48, 14), (64, 22), (62, 36)], 'orange'); s.fill([(44, 68), (52, 84), (62, 80), (60, 66)], 'orange')
    s.fill([(4, 50), (18, 34), (42, 28), (64, 38), (80, 50), (64, 62), (42, 72), (18, 66)], 'orange', second='honey')
    s.line([(28, 32), (34, 50), (28, 68)], 0.9)
    for i in range(4):
        for j in range(4 - i % 2):
            x, y = 42 + i * 8, 50 + (j - (3 - i % 2) / 2) * 8.4
            s.line([(x - 1.4, y - 4), (x + 2.6, y), (x - 1.4, y + 4)], 0.6)
    s.round(18, 46, 5, 5, 'paper', ink=0.8, shade=0); s.dot(17.4, 46.2, 2.5); s.line([(6, 54), (11, 57), (16, 56)], 0.8); s.fill([(36, 54), (48, 58), (42, 66)], 'red')
    for x, y, r in ((8, 28, 3), (14, 18, 2.2), (7, 11, 1.6)):
        s.round(x, y, r, r, 'sky', ink=0.7, shade=0, thick=0.4)


@draws
def whale(s):
    s.fill([(78, 56), (86, 36), (75, 23), (87, 25), (91, 32), (96, 25), (95, 40), (91, 58), (84, 74)], 'blue')
    s.fill([(4, 56), (14, 38), (38, 32), (62, 42), (82, 56), (90, 58), (80, 78), (50, 90), (20, 86), (6, 74)], 'blue', second='slate'); s.fill([(5, 66), (24, 72), (50, 74), (68, 78), (48, 89), (20, 86), (7, 76)], 'paper', ink=0.7)
    for y in (76, 80, 84):
        s.line([(14, y), (32, y + 1.6), (54, y - 0.6)], 0.5)
    s.eye(20, 60, 2.3); s.fill([(44, 70), (56, 74), (62, 88), (50, 84)], 'slate')
    s.line([(34, 31), (34, 20), (26, 12), (19, 17)], 1.6, 'sky'); s.line([(34, 31), (35, 20), (43, 11), (50, 16)], 1.6, 'sky')
    for x, y in ((16, 22), (53, 21), (34, 7)):
        s.round(x, y, 1.6, 2.2, 'sky', ink=0.5, shade=0)


@draws
def camel(s):
    for x in (30, 40, 62, 72):
        s.tube([(x, 62), (x + 0.6, 78), (x - 1, 93)], 6.4, 'gold', ends=4.6); s.box(x - 5, 92, x + 3, 95.6, 'brown', 1.4)
    s.line([(82, 56), (89, 66), (87, 76)], 1.6, 'gold'); s.dot(87, 78, 2, 'brown')
    s.fill([(18, 60), (10, 42), (12, 22), (18, 18), (22, 28), (24, 44), (34, 48), (42, 38), (48, 26), (58, 26), (66, 40), (78, 48), (85, 58), (78, 72), (50, 74), (28, 72)], 'gold', second='honey')
    s.fill([(18, 12), (12, 14), (4, 21), (4, 27), (10, 29), (20, 27), (22, 18)], 'gold'); s.fill([(18, 13), (21, 6), (24, 13)], 'gold'); s.eye(12.6, 18.4, 1.7); s.line([(5, 25), (9, 25.4)], 0.8)
    s.fill([(40, 40), (47, 33), (60, 33), (66, 42), (69, 62), (54, 65), (38, 62)], 'red', second='wine'); s.line([(39, 57), (54, 60), (68, 57)], 1.7, 'yellow'); s.line([(41, 45), (54, 47), (66, 45)], 1.0, 'paper', 0.9)
    for x in (42, 48, 54, 60, 66):
        s.line([(x, 63.6), (x, 68)], 1.0, 'yellow')


# ——— Out in the garden ———
def can(s):
    """The watering can, with nothing coming out."""
    s.rim(25, 57, 21, 19, 5, 'blue')
    s.fill([(58, 62), (80, 34), (87, 39), (66, 76)], 'blue', sharp=True, second='sky'); s.fill([(74, 28), (80, 21), (96, 37), (91, 42)], 'gold', sharp=True)
    s.fill([(28, 40), (66, 40), (72, 86), (22, 86)], 'blue', sharp=True, second='sky'); s.round(47, 40, 19, 5.4, 'pine')
    s.line([(25, 76), (47, 79), (70, 76)], 0.7); s.glint([(33, 54), (31, 70)], 2.0)


@draws
def watering_can(s):
    can(s)
    for x, y in ((93, 50), (97, 59), (89, 58), (94, 69), (87, 71), (97, 77)):
        s.leaf((x, y), (x + 0.6, y + 7), 2.8, s.c('blue'), bend=0, rib=False, width=0.5)


@draws
def flowerpot(s):
    paint.sprig(s, 50, 52, 36, 3, 6, s.c('moss'), 0.44)
    s.fill([(27, 58), (73, 58), (66, 96), (34, 96)], 'terra', sharp=True, second='orange'); s.box(22, 48, 78, 61, 'terra', second='orange'); s.line([(31, 70), (50, 72), (69, 70)], 0.6); s.glint([(33, 74), (36, 88)], 1.8)


@draws
def trowel(s):
    s.fill([(8, 92), (10, 70), (24, 52), (38, 62), (48, 76), (30, 90)], 'slate', second='sky')
    s.line([(14, 86), (24, 74), (35, 65)], 0.8); s.line([(36, 64), (46, 58), (52, 48)], 3.4, 'slate')
    s.tube([(52, 48), (70, 30), (86, 14)], 11, 'red', ends=10); s.round(88, 12, 6, 6, 'red'); s.line([(56, 41), (63, 48)], 1.6, 'gold'); s.glint([(66, 28), (78, 16)], 1.6); s.dot(88, 12, 1.4, 'black')


@draws
def wheelbarrow(s):
    s.line([(28, 62), (60, 66), (97, 46)], 3.0, 'brown'); s.line([(58, 66), (66, 90)], 3.0, 'brown')
    for x, y, r, c in ((36, 30, 11, 'moss'), (54, 26, 12, 'leaf'), (70, 32, 10, 'moss')):
        s.round(x, y, r, r * 0.86, c)
    bloom(s, 42, 24, 9, 9, 'paper', 0.4, 'yellow', 0.3); bloom(s, 62, 20, 9, 7, 'rose', 0.5, 'yellow', 0.3); s.round(74, 28, 5, 5, 'honey')
    s.fill([(14, 34), (88, 38), (72, 66), (32, 64)], 'pine', sharp=True, second='moss'); s.line([(12, 34), (50, 35), (90, 38)], 1.6)
    s.round(24, 80, 14, 14, 'dark'); s.round(24, 80, 9.4, 9.4, 'paper', ink=0.8, shade=0)
    for i in range(6):
        a = tau * i / 6
        s.line([(24, 80), (24 + cos(a) * 9.4, 80 + sin(a) * 9.4)], 0.8)
    s.dot(24, 80, 2.2, 'terra'); s.line([(30, 64), (24, 80)], 2.0, 'brown')


@draws
def birdhouse(s):
    s.box(46, 74, 54, 98, 'brown'); s.box(24, 36, 76, 78, 'sky', second='blue')
    for x in (37, 50, 63):
        s.line([(x, 40), (x, 77)], 0.5)
    s.round(50, 53, 9.4, 9.4, 'black', shade=0); s.line([(50, 68), (50, 73)], 3.0, 'gold'); s.fill([(50, 6), (90, 38), (84, 45), (50, 18), (16, 45), (10, 38)], 'terra', sharp=True, second='red')
    s.fill([(44, 56), (46, 48), (54, 47), (57, 54), (52, 60)], 'yellow', ink=0.7); s.eye(49, 51, 1.2); s.fill([(45, 52), (40, 54), (45, 55.4)], 'orange', sharp=True, ink=0.6)


@draws
def beehive(s):
    s.box(20, 84, 80, 91, 'brown', 2); s.line([(28, 91), (26, 98)], 2.4, 'brown'); s.line([(72, 91), (74, 98)], 2.4, 'brown')
    for y, w in ((78, 30), (66, 32), (54, 31), (42, 27), (30, 20), (19, 11)):
        s.round(50, y, w, 7.6, 'honey', second='gold')
        for d in (-0.6, -0.2, 0.2, 0.6):
            s.line([(50 + w * d - 3, y - 4), (50 + w * d + 3, y + 4)], 0.45)
    s.round(50, 73, 8.4, 7.4, 'black', shade=0)
    for x, y in ((88, 30), (12, 44), (84, 58)):
        s.round(x - 2, y - 4.6, 2.4, 4, 'sky', -0.4, thick=0.5, ink=0.6, shade=0); s.round(x + 2.4, y - 4.6, 2.4, 4, 'sky', 0.4, thick=0.5, ink=0.6, shade=0); s.round(x, y, 5.4, 3.8, 'yellow', ink=0.8); s.line([(x - 1, y - 3.6), (x - 1, y + 3.6)], 1.2); s.line([(x + 2, y - 3), (x + 2, y + 3)], 1.0)


@draws
def basket(s):
    s.line([(16, 50), (22, 16), (50, 6), (78, 16), (84, 50)], 4.4, 'gold'); s.line([(14, 50), (20, 14), (50, 3.6), (80, 14), (86, 50)], 0.8); s.line([(18.6, 50), (24, 18), (50, 8.4), (76, 18), (81.4, 50)], 0.7)
    for x, y, r, c in ((30, 42, 11, 'red'), (50, 36, 12, 'leaf'), (70, 42, 11, 'orange'), (40, 46, 9, 'yellow'), (61, 47, 9, 'red')):
        s.round(x, y, r, r, c)
    s.line([(50, 25), (52, 18)], 1.2); s.leaves([((51, 21), (64, 16))], 'moss', 0.5)
    s.fill([(10, 50), (90, 50), (78, 94), (22, 94)], 'gold', sharp=True, second='brown')
    for i in range(5):
        for j in range(9):
            y, half = 56 + i * 8, 38 - i * 2.4
            x = 50 + (j - 4 + 0.5 * (i % 2)) * half * 0.235
            s.line([(x - 3.4, y), (x, y - 2), (x + 3.4, y)], 1.0)
    s.tube([(8, 50), (50, 52), (92, 50)], 6, 'gold')


@draws
def seeds(s):
    s.fill([(20, 14), (72, 8), (80, 80), (28, 87)], 'paper', sharp=True, second='honey'); s.fill([(20, 14), (72, 8), (73.6, 22), (21.8, 28)], 'moss', sharp=True)
    s.line([(28, 22), (46, 19.6), (64, 17.4)], 1.6, 'paper', 0.95); s.line([(53, 74), (51, 58), (49, 48)], 1.7, 'moss'); s.leaves([((52, 66), (38, 56)), ((52, 64), (66, 56))], 'moss')
    bloom(s, 48, 44, 13, 9, 'orange', 0.44, 'brown', 0.32)
    for x, y, a in ((84, 88, 0.4), (72, 93, -0.5), (91, 95, 1.2), (60, 95, 0.2)):
        s.round(x, y, 4, 2.4, 'brown', a, ink=0.9)


@draws
def boots(s):
    for d, back in ((22, True), (0, False)):
        s.fill([(12 + d, 12), (38 + d, 12), (38 + d, 56), (44 + d, 68), (64 + d, 74), (66 + d, 86), (12 + d, 86)], 'yellow' if not back else 'honey', sharp=False, second='honey')
        s.fill([(10 + d, 85), (66 + d, 85), (66 + d, 92), (40 + d, 92), (38 + d, 90), (32 + d, 93), (10 + d, 93)], 'brown', sharp=True); s.fill([(11 + d, 11), (39 + d, 11), (39 + d, 20), (11 + d, 20)], 'paper', sharp=True)
        s.glint([(18 + d, 30), (18 + d, 54)], 1.8)
    s.line([(4, 95), (50, 97), (96, 95)], 1.6, 'blue')


@draws
def lantern(s):
    s.line([(40, 14), (42, 4), (58, 4), (60, 14)], 1.4); s.fill([(50, 8), (66, 22), (72, 30), (28, 30), (34, 22)], 'slate', sharp=True)
    s.fill([(28, 30), (72, 30), (76, 80), (24, 80)], 'yellow', sharp=True, thick=0.55, shade=0, second='honey')
    s.fill([(44, 56), (56, 56), (56, 80), (44, 80)], 'paper', sharp=True); s.line([(50, 56), (50, 52)], 1.0)
    s.fill([(50, 34), (56, 44), (55, 51), (50, 54), (45, 51), (44, 44)], 'orange', second='yellow', shade=0); s.fill([(50, 42), (52.6, 47), (50, 52), (47.4, 47)], 'yellow', ink=0, shade=0)
    s.line([(40, 30), (38, 80)], 1.0); s.line([(60, 30), (62, 80)], 1.0); s.box(18, 80, 82, 88, 'slate', 2); s.box(26, 88, 74, 94, 'slate', 1.6)


@draws
def bench(s):
    for x in (20, 80):
        s.line([(x, 30), (x, 92)], 3.4, 'slate')
    for y in (30, 42):
        s.box(8, y, 92, y + 8.4, 'brown', 1.6, second='terra')
    s.fill([(12, 60), (88, 60), (96, 72), (4, 72)], 'brown', sharp=True, second='terra'); s.line([(8, 66), (50, 66), (92, 66)], 0.7); s.box(4, 71, 96, 76, 'brown', 1); s.line([(10, 76), (10, 94)], 3.4, 'slate'); s.line([(90, 76), (90, 94)], 3.4, 'slate')
    s.round(64, 55, 9, 6.4, 'orange'); s.round(55, 51, 5, 4.6, 'orange'); s.fill([(51.4, 49), (52, 43), (55.6, 47)], 'orange', sharp=True, ink=0.8); s.fill([(55.6, 47), (59, 43), (59.4, 49)], 'orange', sharp=True, ink=0.8); s.line([(53, 51.4), (54.6, 52)], 0.7); s.line([(56.4, 52), (58, 51.4)], 0.7); s.line([(72, 58), (79, 62), (77, 68)], 2.4, 'orange')


# ——— Overhead ———
@draws
def sun(s):
    for i in range(12):
        a = tau * i / 12
        q = 46 if i % 2 else 41
        s.fill([(50 + cos(a - 0.12) * 28, 50 + sin(a - 0.12) * 28), (50 + cos(a) * q, 50 + sin(a) * q), (50 + cos(a + 0.12) * 28, 50 + sin(a + 0.12) * 28)], 'orange' if i % 2 else 'honey', sharp=True, shade=0)
    s.round(50, 50, 24, 24, 'yellow', second='honey', shade=0.15)
    s.line([(39, 47), (42, 44.6), (45, 47)], 1.1); s.line([(55, 47), (58, 44.6), (61, 47)], 1.1); s.line([(41, 55), (50, 62), (59, 55)], 1.2); s.round(37, 54, 3.4, 2.4, 'orange', ink=0, over=True, shade=0, thick=0.6); s.round(63, 54, 3.4, 2.4, 'orange', ink=0, over=True, shade=0, thick=0.6)


def star(s, x, y, r, colour='yellow', turn=-pi / 2, inner=0.46, **more):
    s.fill([(x + cos(turn + i * pi / 5) * r * (1 if i % 2 == 0 else inner), y + sin(turn + i * pi / 5) * r * (1 if i % 2 == 0 else inner)) for i in range(10)], colour, sharp=True, **more)


@draws
def crescent(s):
    s.fill([(62, 8), (38, 12), (18, 32), (14, 56), (26, 80), (48, 93), (70, 90), (84, 78), (64, 76), (48, 62), (43, 42), (50, 22)], 'honey', second='yellow')
    for x, y, r in ((27, 50, 3.6), (37, 72, 4.6), (34, 30, 2.8)):
        s.round(x, y, r, r * 0.86, 'gold', ink=0.6, shade=0, over=True)
    star(s, 74, 32, 12, second='honey'); star(s, 88, 56, 6); star(s, 64, 54, 5)


@draws
def star_(s):
    star(s, 50, 53, 45, 'yellow', second='honey', inner=0.5); s.eye(42, 50, 2.4); s.eye(58, 50, 2.4); s.line([(44, 58), (50, 62), (56, 58)], 1.1); s.round(36, 57, 3.4, 2.2, 'orange', ink=0, over=True, shade=0, thick=0.6); s.round(64, 57, 3.4, 2.2, 'orange', ink=0, over=True, shade=0, thick=0.6)


def puff(s, x, y, k=1.0, colour='sky', second='paper'):
    s.fill(A([(-40, 10), (-36, -4), (-24, -8), (-18, -22), (-2, -26), (12, -18), (24, -18), (34, -6), (42, 2), (38, 13), (20, 16), (-20, 16)]) * k + (x, y), colour, second=second, shade=0.22)


@draws
def cloud(s):
    puff(s, 50, 54, 1.12)
    s.line([(28, 52), (34, 46), (42, 49)], 0.7); s.line([(58, 46), (66, 44), (70, 51)], 0.7)


@draws
def rain(s):
    puff(s, 50, 36, 1.05, 'slate', 'sky')
    for x, y in ((24, 62), (40, 68), (56, 62), (72, 68), (32, 82), (48, 86), (64, 82)):
        s.fill([(x, y - 4), (x + 3.4, y + 5), (x, y + 8.6), (x - 3.4, y + 5)], 'blue', ink=0.8, shade=0.15)


@draws
def storm(s):
    s.fill([(52, 46), (30, 72), (44, 72), (34, 97), (68, 64), (54, 64), (66, 46)], 'yellow', sharp=True, second='honey', shade=0.1); puff(s, 50, 34, 1.08, 'dark', 'slate')
    for x in (18, 80):
        s.line([(x, 56), (x - 4, 68)], 1.8, 'blue'); s.line([(x + 6, 66), (x + 2, 78)], 1.8, 'blue')


@draws
def rainbow(s):
    for r, c in ((44, 'red'), (37, 'orange'), (30, 'yellow'), (23, 'leaf'), (16, 'blue')):
        s.fill(np.concatenate([oval(50, 72, r, r * 1.18, a=pi, b=tau, n=40), oval(50, 72, r - 7, (r - 7) * 1.18, a=pi, b=tau, n=40)[::-1]]), c, ink=0.7, shade=0.1)
    puff(s, 19, 76, 0.44, 'paper', 'sky'); puff(s, 81, 76, 0.44, 'paper', 'sky')


@draws
def snowflake(s):
    for i in range(6):
        a = tau * i / 6 - pi / 2
        u, v = A([cos(a), sin(a)]), A([-sin(a), cos(a)])
        o = A([50, 50.0])
        s.line([o, o + u * 44], 2.6, 'blue'); s.line([o + v, o + u * 45 + v], 0.6)
        for q, r in ((16, 9), (27, 12), (36, 7)):
            for k in (-1, 1):
                s.line([o + u * q, o + u * (q + r * 0.75) + v * k * r], 2.0, 'sky' if q == 27 else 'blue')
        s.round(*(o + u * 45), 2.6, 2.6, 'sky', ink=0.7)
    s.round(50, 50, 5.4, 5.4, 'sky', ink=0.9)


@draws
def umbrella(s):
    s.line([(50, 14), (50, 82), (56, 92), (64, 88), (65, 82)], 2.8, 'brown'); s.line([(50, 12), (50, 5)], 2.4, 'brown')
    edge = [(4, 54), (12, 32), (30, 17), (50, 12), (70, 17), (88, 32), (96, 54)]
    s.fill(np.concatenate([paint.smooth(A(edge, float), 40)] + [oval(x, 54, 11.5, 6.4, a=0, b=-pi, n=12) for x in (84.5, 61.5, 38.5, 15.5)]), 'red', second='orange')
    s.fill(np.concatenate([paint.smooth(A([(27, 54), (30, 32), (50, 12)], float), 14), paint.smooth(A([(50, 12), (70, 32), (73, 54)], float), 14), oval(61.5, 54, 11.5, 6.4, a=0, b=-pi, n=12), oval(38.5, 54, 11.5, 6.4, a=0, b=-pi, n=12)]), 'paper', over=False, shade=0.15, second='honey', ink=0.9)
    s.line([(50, 12), (50, 53)], 0.8)


@draws
def planet(s):
    ringed = lambda a, b: np.concatenate([oval(50, 52, 47, 14, -0.32, 44, a, b), oval(50, 52, 35, 8.4, -0.32, 44, a, b)[::-1]])
    s.fill(ringed(pi, tau), 'honey', second='gold', ink=0.8); s.round(50, 52, 26, 26, 'terra', second='honey')
    for y, w in ((40, 21), (49, 25), (60, 24), (68, 19)):
        s.line([(50 - w, y + 4), (50, y + 2), (50 + w, y - 4)], 1.9, 'orange')
    s.line(np.concatenate([oval(50, 52, 26, 26, n=60), oval(50, 52, 26, 26, n=60)[:3]]), 1.0); s.fill(ringed(0, pi), 'honey', second='gold', ink=0.8); star(s, 14, 18, 6); star(s, 86, 84, 5); star(s, 84, 14, 3.4)


@draws
def balloon(s):
    s.line([(38, 66), (43, 80)], 0.8); s.line([(62, 66), (57, 80)], 0.8); s.line([(50, 68), (50, 80)], 0.6)
    body = [(50, 4), (72, 10), (84, 30), (78, 50), (62, 67), (38, 67), (22, 50), (16, 30), (28, 10)]
    s.fill(body, 'red', second='orange')
    s.fill([(50, 4), (62, 10), (67, 32), (62, 52), (55, 67), (45, 67), (38, 52), (33, 32), (38, 10)], 'yellow', second='honey', ink=0.8); s.fill([(50, 4), (55, 12), (57, 34), (54, 54), (51, 67), (49, 67), (46, 54), (43, 34), (45, 12)], 'blue', ink=0.7)
    s.box(41, 80, 59, 94, 'brown', 2, second='gold'); s.line([(41, 85), (59, 85)], 0.7); s.line([(41, 89.6), (59, 89.6)], 0.7)


@draws
def mountains(s):
    s.round(74, 22, 10, 10, 'yellow', shade=0.05); s.fill([(48, 88), (72, 34), (99, 88)], 'slate', sharp=True, second='sky'); s.fill([(1, 88), (36, 18), (72, 88)], 'slate', sharp=True, second='pine')
    s.fill([(36, 18), (48, 42), (42, 38), (37, 46), (31, 39), (24, 43)], 'paper', sharp=True, shade=0.1); s.fill([(72, 34), (80, 52), (75, 48), (71, 54), (64, 52)], 'paper', sharp=True, shade=0.1)
    for x, t in ((14, 20), (26, 26), (76, 24), (88, 18)):
        paint.fir(s, x, 93, t, s.c('pine'))
    s.line([(2, 93), (50, 94.6), (98, 93)], 1.0)


@draws
def campfire(s):
    s.fill([(50, 6), (62, 26), (74, 44), (72, 64), (58, 76), (42, 76), (28, 64), (27, 46), (38, 38), (40, 22)], 'orange', second='red', shade=0); s.fill([(52, 28), (60, 44), (63, 58), (56, 72), (44, 72), (38, 60), (44, 48)], 'yellow', second='honey', shade=0, ink=0.7); s.fill([(50, 50), (55, 60), (52, 71), (46, 70), (45, 60)], 'paper', ink=0, shade=0)
    s.tube([(14, 94), (50, 84), (88, 76)], 10, 'brown'); s.tube([(12, 76), (50, 85), (86, 94)], 10, 'brown'); s.round(87, 94, 4.2, 5, 'honey'); s.round(13, 94.6, 4.2, 5, 'honey')
    for x, y in ((30, 20), (72, 24), (66, 10)):
        s.dot(x, y, 1.2, 'orange')


@draws
def wave(s):
    s.fill([(2, 88), (6, 60), (20, 34), (44, 16), (68, 16), (84, 30), (84, 46), (74, 52), (72, 42), (60, 38), (52, 48), (54, 62), (70, 74), (90, 78), (95, 85), (88, 91), (50, 93), (12, 93)], 'blue', second='pine')
    for pts in ([(12, 80), (18, 54), (38, 30)], [(24, 84), (28, 60), (44, 36)], [(38, 86), (40, 66), (50, 48)]):
        s.line(pts, 1.6, 'paper', 0.7)
    for x, y, r in ((84, 42, 6), (78, 52, 5), (88, 32, 5), (80, 24, 5.6), (70, 50, 3.6), (66, 17, 4.6), (92, 54, 2.4), (94, 44, 2)):
        s.round(x, y, r, r, 'paper', ink=0.7, shade=0.1)


# ——— More for the shed ———
def handle(s, a, b, wide=5, colour='brown'):
    s.tube([a, (A(a, float) + A(b)) / 2 + (0.6, 0), b], wide, colour, shade=0.2)


@draws
def spade(s):
    s.line([(38, 6), (62, 6)], 5.6, 'brown'); s.line([(38, 3), (62, 3)], 0.8); s.line([(38, 8.8), (62, 8.8)], 0.8); s.line([(42, 8), (47, 18)], 2.4, 'brown'); s.line([(58, 8), (53, 18)], 2.4, 'brown')
    handle(s, (50, 16), (50, 58)); s.fill([(44, 52), (56, 52), (55, 64), (45, 64)], 'slate', sharp=True); s.fill([(32, 60), (68, 60), (69, 76), (62, 90), (50, 98), (38, 90), (31, 76)], 'slate', second='sky'); s.line([(50, 63), (50, 84)], 0.8); s.glint([(38, 68), (39, 80)], 2.0)
    for x, y in ((40, 92), (58, 94), (50, 90)):
        s.round(x, y, 4, 2.4, 'brown', ink=0.5)


@draws
def garden_fork(s):
    s.line([(38, 6), (62, 6)], 5.6, 'red'); s.line([(38, 3), (62, 3)], 0.8); s.line([(38, 8.8), (62, 8.8)], 0.8); s.line([(42, 8), (47, 18)], 2.4, 'brown'); s.line([(58, 8), (53, 18)], 2.4, 'brown')
    handle(s, (50, 16), (50, 60))
    for x in (32, 44, 56, 68):
        s.tube([(x, 66), (x + (x - 50) * 0.04, 82), (x + (x - 50) * 0.02, 97)], 4.4, 'slate', ends=1.4)
    s.fill([(29, 60), (50, 57), (71, 60), (71, 68), (50, 66), (29, 68)], 'slate', second='sky')


@draws
def rake(s):
    handle(s, (76, 4), (38, 74), 5); s.line([(37, 74), (30, 84)], 3.0, 'slate'); s.line([(37, 74), (46, 88)], 2.0, 'slate')
    s.tube([(8, 74), (32, 85), (58, 96)], 5, 'red')
    for i in range(8):
        x, y = 10 + i * 6.6, 77 + i * 2.8
        s.line([(x, y), (x - 3.4, y + 9)], 1.7, 'slate')
    for x, y, c, a in ((74, 84, 'orange', 0.3), (86, 76, 'honey', -0.4), (82, 92, 'red', 0.8)):
        s.round(x, y, 6, 3.4, c, a, ink=0.8); s.line([(x - 5, y), (x + 5, y)], 0.5)


@draws
def hoe(s):
    handle(s, (80, 4), (34, 78), 5); s.line([(35, 77), (26, 86), (16, 84)], 2.8, 'slate'); s.fill([(6, 76), (26, 82), (20, 97), (2, 90)], 'slate', sharp=True, second='sky'); s.line([(5, 86), (20, 91)], 0.6)
    for x, y, r in ((44, 94, 7), (60, 95, 5.4), (74, 94, 7.4)):
        s.round(x, y, r, r * 0.55, 'brown')
    s.line([(74, 90), (74, 82)], 1.3, 'moss'); s.leaves([((74, 84), (66, 77)), ((74, 84), (83, 76))], 'leaf', 0.6)


@draws
def shears(s):
    s.fill([(48, 52), (54, 48), (66, 24), (72, 2), (62, 16), (50, 40)], 'slate', second='sky'); s.fill([(52, 52), (46, 48), (34, 24), (28, 2), (38, 16), (50, 40)], 'slate', second='sky')
    s.tube([(49, 50), (60, 64), (68, 80), (70, 95)], 7, 'red', ends=9); s.tube([(51, 50), (40, 64), (32, 80), (30, 95)], 7, 'red', ends=9); s.round(50, 49, 4.4, 4.4, 'gold'); s.dot(50, 49, 1.1)
    s.glint([(36, 74), (33, 88)], 1.5); s.glint([(66, 76), (68, 90)], 1.5)


@draws
def secateurs(s):
    s.fill([(46, 44), (34, 32), (28, 16), (34, 4), (44, 14), (52, 28), (56, 42)], 'slate', second='sky'); s.fill([(52, 46), (62, 34), (66, 18), (72, 22), (71, 38), (60, 52)], 'slate')
    s.fill([(50, 42), (60, 50), (74, 66), (82, 86), (76, 95), (68, 84), (56, 66), (46, 52)], 'red', second='orange'); s.fill([(54, 44), (46, 50), (30, 66), (20, 84), (26, 95), (34, 86), (46, 68), (57, 53)], 'red', second='orange')
    s.round(51, 47, 4, 4, 'gold'); s.dot(51, 47, 1)
    s.glint([(66, 66), (74, 80)], 1.4)
    s.line([(12, 44), (20, 34), (26, 22)], 1.6, 'moss'); s.leaves([((17, 38), (6, 28)), ((21, 32), (10, 14)), ((26, 22), (22, 6))], 'moss', 0.46)


@draws
def gloves(s):
    for dx, back in ((24, True), (0, False)):
        c = 'honey' if back else 'yellow'
        s.fill(A([(20, 66), (12, 48), (4, 38), (9, 31), (18, 37), (23, 42), (20, 20), (24, 10), (31, 12), (32, 28), (34, 8), (40, 4), (45, 9), (44, 28), (49, 12), (55, 11), (58, 18), (54, 34), (60, 24), (66, 25), (67, 32), (60, 50), (54, 66)]) + (dx, 0), c, second='honey')
        s.fill(A([(18, 64), (56, 64), (60, 90), (14, 90)]) + (dx, 0), 'moss', sharp=True, second='pine')
        for y in (72, 80):
            s.line([(16.6 + dx, y), (37 + dx, y + 2), (58 + dx, y)], 0.7)
        for x, y in ((30, 50), (40, 48), (35, 57), (46, 55)):
            s.dot(x + dx, y, 0.8, 'terra')


@draws
def hose(s):
    for r in (34, 26, 18):
        s.fill(np.concatenate([oval(46, 60, r, r * 0.92, n=60), oval(46, 60, r, r * 0.92, n=60)[:1], oval(46, 60, r - 7, (r - 7) * 0.9, n=60)[::-1], oval(46, 60, r - 7, (r - 7) * 0.9, n=60)[-1:]]), 'moss', second='pine', ink=0)
        for q in (r, r - 7):
            loop = oval(46, 60, q, q * 0.92, n=60)
            s.line(np.concatenate([loop, loop[:2]]), 0.9, fade=False)
    s.tube([(78, 56), (80, 36), (70, 22)], 7, 'moss'); s.fill([(74, 25), (66, 28), (56, 12), (62, 6)], 'gold', sharp=True, second='orange'); s.line([(58, 14), (65, 9)], 0.7)
    for x, y in ((52, 6), (46, 10), (44, 3), (38, 14), (36, 6), (30, 12)):
        s.round(x, y, 1.6, 2.2, 'blue', 0.7, ink=0.6, shade=0)


@draws
def sprayer(s):
    s.fill([(34, 44), (62, 44), (72, 58), (72, 94), (24, 94), (24, 58)], 'sky', second='blue', thick=0.6); s.fill([(25, 68), (71, 68), (71, 93), (25, 93)], 'leaf', sharp=True, ink=0.5, thick=0.7); s.box(40, 32, 56, 45, 'red', 1.5)
    s.fill([(28, 14), (62, 12), (72, 20), (70, 30), (58, 34), (36, 32), (30, 26)], 'red', second='orange'); s.box(17, 15, 29, 26, 'gold', 1); s.line([(38, 31), (32, 38), (33, 46)], 2.8, 'red')
    for x, y in ((8, 10), (10, 21), (7, 32), (2, 16), (2, 26)):
        s.dot(x, y, 1.3, 'blue')
    s.leaves([((48, 88), (38, 74)), ((48, 88), (59, 73))], 'pine', 0.5); s.glint([(30, 58), (29, 66)], 1.6)


@draws
def greenhouse(s):
    s.fill([(6, 44), (50, 10), (94, 44), (94, 90), (6, 90)], 'sky', sharp=True, thick=0.4, shade=0.1)
    for x, t, c in ((20, 26, 'moss'), (32, 20, 'pine'), (70, 22, 'moss'), (82, 28, 'pine')):
        s.box(x - 5, 79, x + 5, 89, 'terra', 1); paint.sprig(s, x, 79, t, 1, 5, s.c(c), 0.42)
    s.fill([(40, 50), (60, 50), (60, 90), (40, 90)], 'paper', sharp=True, thick=0.5, shade=0.05); s.line([(50, 50), (50, 90)], 1.0); s.line([(40, 70), (60, 70)], 1.0); s.dot(57, 73, 1.2, 'gold')
    s.fill([(50, 5), (98, 42), (95, 47), (50, 12), (5, 47), (2, 42)], 'paper', sharp=True, second='sky'); s.line([(6, 46), (50, 46), (94, 46)], 1.4, fade=False)
    for x in (24, 76):
        s.line([(x, 90), (x, 32)], 1.1, fade=False)
    s.line([(50, 10), (50, 46)], 1.1); s.line([(6, 66), (40, 66)], 0.8); s.line([(60, 66), (94, 66)], 0.8); s.box(3, 89, 97, 95, 'terra', 1); s.glint([(12, 60), (18, 52)], 1.4)


@draws
def straw_hat(s):
    s.round(50, 68, 47, 17, 'honey', second='gold'); s.fill([(24, 66), (26, 40), (38, 25), (50, 23), (62, 25), (74, 40), (76, 66), (50, 74)], 'yellow', second='gold'); s.fill([(24.4, 56), (50, 64), (75.6, 56), (76, 67), (50, 75), (24, 67)], 'red')
    for y, w in ((32, 16), (39, 22), (46, 24), (53, 25)):
        s.line([(50 - w, y), (50, y + 5), (50 + w, y)], 0.5)
    for r in (0.72, 0.88):
        s.line(oval(50, 68, 47 * r, 17 * r, a=0.25, b=pi - 0.25, n=30), 0.5)
    bloom(s, 70, 60, 8.4, 8, 'paper', 0.44, 'orange', 0.3)


@draws
def bucket(s):
    s.line([(16, 34), (22, 14), (50, 6.4), (78, 14), (84, 34)], 1.6, 'slate'); s.tube([(42, 7.8), (50, 6.6), (58, 7.8)], 5, 'brown')
    s.fill([(15, 34), (85, 34), (74, 93), (26, 93)], 'slate', sharp=True, second='sky'); s.round(50, 34, 35, 8, 'blue', second='pine'); s.line([(28, 34), (42, 32), (54, 35)], 1.0, 'paper', 0.7)
    s.line([(20, 56), (50, 62), (80, 56)], 1.0); s.line([(24, 78), (50, 83.4), (76, 78)], 1.0); s.glint([(26, 48), (30, 80)], 2.2); s.dot(17, 36, 1.8, 'gold'); s.dot(83, 36, 1.8, 'gold')


@draws
def crate(s):
    for x, y, r, c in ((22, 38, 10, 'red'), (40, 32, 11, 'orange'), (58, 34, 11, 'red'), (76, 38, 10, 'leaf'), (32, 42, 9, 'yellow'), (50, 43, 9, 'leaf'), (67, 43, 9, 'orange')):
        s.round(x, y, r, r, c)
    s.leaves([((40, 22), (52, 14)), ((58, 24), (70, 17))], 'moss', 0.5)
    for y in (46, 61, 76):
        s.box(6, y, 94, y + 13, 'gold', 1, second='brown'); s.line([(14, y + 5), (40, y + 6), (60, y + 4.4)], 0.5)
    for x in (6, 84):
        s.box(x, 44, x + 10, 92, 'brown', 1, second='terra')
        for y in (52, 67, 82):
            s.dot(x + 5, y, 1.1)


@draws
def plant_label(s):
    s.fill([(18, 26), (82, 18), (85, 50), (21, 58)], 'paper', sharp=True, second='honey'); s.fill([(46, 55), (56, 53.6), (54, 92), (50, 98), (47, 92)], 'brown', sharp=True)
    s.leaves([((34, 46), (26, 34)), ((34, 46), (43, 32))], 'moss', 0.5); s.line([(34, 51), (34, 44)], 1.4, 'moss')
    for y, w in ((32, 24), (39, 18), (45, 21)):
        s.line([(50, y), (50 + w * 0.5, y - 2.2), (50 + w, y - 3)], 1.0, 'terra', 0.9)
    paint.grass(s, 28, 76, 96, 12, 6, 0.4)


@draws
def twine(s):
    s.line([(66, 78), (84, 86), (94, 76), (86, 66), (78, 76), (92, 95)], 1.6, 'gold'); s.round(46, 56, 36, 33, 'gold', second='brown')
    inside = lambda pts: [p for p in paint.smooth(A(pts, float), 40) if ((p[0] - 46) / 35.4) ** 2 + ((p[1] - 56) / 32.4) ** 2 < 1]
    for k in range(9):
        path = inside([(4, 40 + k * 5.4), (44, 22 + k * 5.4), (90, 34 + k * 5.4)])
        if len(path) > 6:
            s.line(path[::3], 0.65)
    s.fill([(28, 26), (42, 22), (50, 40), (54, 60), (50, 82), (40, 91), (26, 84), (34, 58)], 'honey', second='gold', shade=0.15)
    for k in range(5):
        s.line([(31 + k * 3.4, 26 - k * 0.6), (38 + k * 3.6, 56), (29 + k * 4.4, 85 + k)], 0.65)


@draws
def ladder(s):
    s.tube([(26, 97), (32, 50), (38, 4)], 5.6, 'brown'); s.tube([(74, 97), (68, 50), (62, 4)], 5.6, 'brown')
    for i in range(6):
        y = 88 - i * 14.6
        d = (97 - y) * 0.129
        s.tube([(27 + d, y), (50, y + 0.6), (73 - d, y)], 4.4, 'gold')
    s.leaves([((30, 74), (12, 66)), ((33, 52), (14, 40)), ((69, 60), (88, 52)), ((66, 30), (84, 22))], 'moss', 0.5); s.line([(24, 97), (31, 74), (28, 60), (34, 46)], 1.3, 'moss')


@draws
def fence(s):
    for y in (50, 74):
        s.box(1, y, 99, y + 6, 'paper', 1)
    for x in (4, 23, 42, 61, 80):
        s.fill([(x, 34), (x + 8, 24), (x + 16, 34), (x + 16, 95), (x, 95)], 'paper', sharp=True, second='sky'); s.dot(x + 8, 53, 0.9); s.dot(x + 8, 77, 0.9)
    for x, t, c in ((14, 44, 'rose'), (52, 54, 'yellow'), (88, 40, 'red')):
        s.line([(x, 97), (x + 1, 97 - t)], 1.5, 'moss'); s.leaves([((x, 88), (x - 10, 78)), ((x, 84), (x + 10, 74))], 'moss', 0.5); bloom(s, x + 1, 97 - t, 9, 7, c, 0.55, 'honey', 0.3)


@draws
def well(s):
    s.line([(24, 60), (24, 26)], 3.6, 'brown'); s.line([(76, 60), (76, 26)], 3.6, 'brown'); s.line([(20, 38), (80, 38)], 3.0, 'brown'); s.line([(50, 38), (50, 50)], 1.0)
    s.fill([(50, 2), (92, 28), (86, 33), (14, 33), (8, 28)], 'terra', sharp=True, second='red')
    for y, w in ((14, 16), (21, 28), (28, 38)):
        s.line([(50 - w, y), (50, y + 1.6), (50 + w, y)], 0.6)
    s.fill([(43, 49), (57, 49), (55, 60), (45, 60)], 'gold', sharp=True); s.fill([(12, 62), (88, 62), (84, 95), (16, 95)], 'slate', sharp=True)
    for i in range(4):
        for j in range(6):
            x = 18 + j * 12.6 + (i % 2) * 6
            if x < 80:
                s.box(x - 4.6, 66 + i * 7.2, x + 6, 72 + i * 7.2, 'slate' if (i + j) % 3 else 'sky', 2, ink=0.6, shade=0.1)
    s.tube([(9, 61), (50, 63), (91, 61)], 6, 'slate')


@draws
def scarecrow(s):
    s.line([(50, 20), (50, 98)], 3.4, 'brown'); s.line([(6, 48), (94, 44)], 3.2, 'brown')
    for x, k in ((10, -1), (90, 1)):
        for d in (-4, 0, 4):
            s.line([(x, 46), (x + k * 9, 46 + d * 1.5)], 1.3, 'gold')
    s.fill([(50, 40), (66, 41), (88, 38), (90, 52), (68, 56), (66, 80), (34, 80), (32, 58), (11, 55), (10, 42), (34, 43)], 'blue', second='pine')
    s.box(54, 60, 64, 70, 'red', 0, ink=0.8); s.line([(50, 44), (50, 79)], 0.8)
    for y in (52, 62, 72):
        s.dot(50, y, 1.2, 'gold')
    s.round(50, 28, 13, 13, 'honey', second='paper'); s.eye(45, 27, 1.7); s.eye(55, 27, 1.7); s.line([(44, 33), (50, 36), (56, 33)], 0.9); s.fill([(49, 28), (52, 32), (48, 32)], 'orange', sharp=True, ink=0.6)
    s.fill([(28, 20), (72, 17), (74, 21), (29, 24)], 'brown', sharp=True); s.fill([(37, 19), (42, 4), (56, 3), (63, 17)], 'brown', sharp=True); s.line([(37, 17), (62, 15)], 1.8, 'red')


@draws
def mower(s):
    s.line([(92, 10), (82, 12), (60, 62)], 2.8, 'red'); s.line([(94, 8), (83, 9.4)], 4.0, 'black')
    s.fill([(16, 62), (40, 54), (70, 58), (78, 72), (74, 82), (14, 82), (10, 72)], 'red', second='orange'); s.box(28, 42, 54, 58, 'dark', 3); s.line([(32, 48), (50, 48)], 0.8, 'paper', 0.8); s.round(40, 40, 5, 3, 'slate')
    for x, r in ((22, 10), (68, 12)):
        s.round(x, 94 - r, r, r, 'dark'); s.round(x, 94 - r, r * 0.5, r * 0.5, 'yellow', ink=0.8)
    paint.grass(s, 5, 14, 97, 24, 4, 0.4); paint.grass(s, 80, 94, 97, 9, 4, 0.4)


@draws
def sack(s):
    s.fill([(26, 26), (50, 30), (74, 26), (84, 52), (82, 88), (50, 95), (18, 88), (16, 52)], 'gold', second='brown'); s.fill([(28, 26), (22, 10), (36, 16), (50, 8), (64, 16), (78, 10), (72, 26), (50, 30)], 'gold', second='honey'); s.tube([(27, 27), (50, 31), (73, 27)], 4, 'red')
    s.round(50, 64, 17, 16, 'paper', ink=0.7, shade=0); s.line([(50, 76), (50, 62)], 1.6, 'moss'); s.leaves([((50, 66), (38, 56)), ((50, 66), (62, 54))], 'moss', 0.55)
    for x, y in ((24, 60), (28, 78), (74, 56), (76, 76)):
        s.line([(x - 2, y), (x + 2, y)], 0.5); s.line([(x, y - 2), (x, y + 2)], 0.5)


# ——— On the desk ———
@draws
def book(s):
    s.fill([(16, 18), (72, 10), (86, 78), (30, 90)], 'paper', sharp=True); s.fill([(12, 16), (68, 8), (80, 72), (24, 82)], 'red', sharp=True, second='wine'); s.fill([(12, 16), (19, 15), (31, 81), (24, 82)], 'wine', sharp=True)
    s.fill([(24, 82), (19, 83), (24, 90), (30, 92), (88, 81), (86, 77), (32, 87), (28, 85)], 'red', sharp=True, ink=0.8)
    s.fill([(27, 24), (63, 18.6), (72, 63), (36, 69)], None, sharp=True, ink=0.7, over=True); star(s, 49, 44, 9, 'gold'); s.fill([(62, 82), (69, 81), (71, 97), (66, 93), (63, 98)], 'honey', sharp=True)


@draws
def open_book(s):
    s.fill([(2, 28), (50, 36), (98, 28), (98, 84), (50, 92), (2, 84)], 'blue', sharp=True)
    s.fill([(50, 34), (36, 22), (18, 20), (6, 26), (6, 78), (20, 74), (36, 76), (50, 86)], 'paper', sharp=False); s.fill([(50, 34), (64, 22), (82, 20), (94, 26), (94, 78), (80, 74), (64, 76), (50, 86)], 'paper', sharp=False)
    for i in range(6):
        y = 34 + i * 7
        s.line([(13, y), (28, y - 3), (43, y + 5)], 0.7, 'slate', 0.9)
        if i > 2:
            s.line([(57, y + 5), (72, y - 3), (87, y)], 0.7, 'slate', 0.9)
    paint.sprig(s, 73, 50, 24, 3, 6, s.c('moss'), 0.4); s.line([(50, 34), (50, 86)], 1.0)


@draws
def pencil(s):
    u, v = A([0.72, -0.69]), A([0.69, 0.72])
    o = A([10, 90.0])
    s.fill([o, o + u * 20 - v * 8, o + u * 20 + v * 8], 'skin', sharp=True); s.fill([o, o + u * 7 - v * 2.8, o + u * 7 + v * 2.8], 'black', sharp=True, shade=0)
    s.fill([o + u * 20 - v * 8, o + u * 88 - v * 8, o + u * 88 + v * 8, o + u * 20 + v * 8], 'yellow', sharp=True, second='honey')
    for k in (-2.8, 2.8):
        s.line([o + u * 20 + v * k, o + u * 88 + v * k], 0.7)
    s.fill([o + u * 88 - v * 8.4, o + u * 98 - v * 8.4, o + u * 98 + v * 8.4, o + u * 88 + v * 8.4], 'slate', sharp=True); s.fill([o + u * 98 - v * 7.6, o + u * 108 - v * 7, o + u * 111, o + u * 108 + v * 7, o + u * 98 + v * 7.6], 'pink', sharp=True)
    s.line([(6, 96), (22, 98), (40, 93), (56, 97)], 1.2)


@draws
def fountain_pen(s):
    u, v = A([0.7, -0.71]), A([0.71, 0.7])
    o = A([14, 84.0])
    s.fill([o, o + u * 11 - v * 7, o + u * 22 - v * 5, o + u * 22 + v * 5, o + u * 11 + v * 7], 'gold', sharp=True); s.line([o, o + u * 13], 0.8); s.dot(*(o + u * 13.4), 1.4)
    s.fill([o + u * 21 - v * 5, o + u * 34 - v * 7.4, o + u * 34 + v * 7.4, o + u * 21 + v * 5], 'black', sharp=True); s.fill([o + u * 34 - v * 8, o + u * 92 - v * 8, o + u * 104 - v * 5, o + u * 104 + v * 5, o + u * 92 + v * 8, o + u * 34 + v * 8], 'pine', sharp=True, second='blue')
    s.fill([o + u * 54 - v * 8.6, o + u * 59 - v * 8.6, o + u * 59 + v * 8.6, o + u * 54 + v * 8.6], 'gold', sharp=True); s.line([o + u * 94 - v * 5, o + u * 92 - v * 11, o + u * 66 - v * 11], 2.4, 'gold'); s.glint([o + u * 38 - v * 3, o + u * 50 - v * 3], 1.5)
    s.line([(6, 90), (18, 95), (30, 90), (42, 96), (58, 91)], 1.4, 'blue')


@draws
def inkpot(s):
    s.fill([(24, 44), (76, 44), (88, 58), (86, 90), (14, 90), (12, 58)], 'sky', second='slate', thick=0.6); s.fill([(16, 66), (50, 69), (84, 66), (85, 89), (15, 89)], 'blue', ink=0.5, second='plum', sharp=True); s.box(34, 32, 66, 45, 'sky', 2, thick=0.6); s.box(30, 22, 70, 34, 'black', 3)
    s.box(34, 56, 66, 78, 'paper', 1); s.line([(39, 63), (50, 61), (61, 63)], 0.9); s.line([(39, 70), (48, 69), (57, 71)], 0.9); s.glint([(20, 58), (19, 72)], 2.0)
    path = [(58, 24), (66, 10), (82, 0)]
    s.line(path, 1.4, 'slate')


@draws
def notebook(s):
    s.box(20, 8, 86, 94, 'moss', 5, second='pine'); s.box(26, 13, 82, 90, 'paper', 2, ink=0.7)
    for y in range(24, 86, 9):
        s.line([(34, y), (56, y + 0.6), (76, y)], 0.55, 'blue', 0.7)
    for y in range(16, 92, 9):
        s.dot(28, y, 1.6); s.line([(28, y), (18, y - 3.6), (13, y), (18, y + 2.6)], 1.5, 'slate')
    s.line([(36, 32), (46, 30), (62, 32.6)], 1.2); s.line([(36, 41), (52, 39.6), (70, 41)], 1.2); s.line([(36, 50), (44, 49), (55, 50.6)], 1.2); s.line([(58, 70), (66, 64), (70, 72), (60, 78), (56, 70)], 1.0, 'red')


@draws
def desk_lamp(s):
    y, x = np.mgrid[0:s.H, 0:s.W] / s.z
    s.lay(0, 0, np.clip(1 - np.abs(x - 68) / (5 + np.maximum(y - 42, 0) * 0.5), 0, 1) ** 0.7 * np.clip((y - 42) / 3, 0, 1) * np.clip((96 - y) / 34, 0, 1) * 0.5, paint.rgb(s.c('yellow')))
    s.round(26, 91, 20, 5.4, 'red'); s.line([(26, 88), (16, 58), (44, 24)], 3.0, 'slate'); s.round(16, 58, 4, 4, 'gold'); s.round(45, 23, 4, 4, 'gold')
    s.round(70, 43, 8, 5, 'yellow', shade=0); s.fill([(44, 20), (60, 10), (74, 14), (94, 38), (72, 44), (48, 47), (46, 32)], 'red', second='orange'); s.glint([(56, 18), (66, 16)], 1.8)


@draws
def coffee(s):
    for x in (36, 50, 64):
        s.line([(x, 24), (x - 5, 17), (x + 3, 10), (x - 2, 3)], 1.2, 'slate', 0.7)
    s.round(46, 90, 40, 6.4, 'paper', second='sky'); s.fill([(74, 42), (90, 40), (95, 54), (86, 68), (70, 70), (70, 63), (82, 60), (87, 52), (82, 47), (74, 49)], 'paper', sharp=False)
    s.fill([(14, 32), (78, 32), (75, 62), (66, 84), (26, 84), (17, 62)], 'paper', second='sky'); s.round(46, 32, 32, 7.4, 'brown', second='terra'); s.line([(36, 31), (44, 34), (54, 30.6)], 1.1, 'paper', 0.8)
    s.fill([(46, 74), (33, 60), (33, 52), (40, 49), (46, 55), (52, 49), (59, 52), (59, 60)], 'red', ink=0.8)


@draws
def teapot(s):
    s.line([(18, 44), (4, 46), (6, 68), (24, 74)], 3.6, 'sky'); s.fill([(74, 58), (84, 50), (88, 32), (97, 30), (94, 52), (84, 72), (72, 76)], 'sky', second='blue')
    s.fill([(20, 40), (50, 34), (76, 40), (84, 62), (74, 84), (50, 90), (26, 84), (14, 62)], 'sky', second='blue'); s.round(48, 37, 22, 5.4, 'sky'); s.fill([(28, 36), (38, 26), (58, 26), (68, 36), (48, 40)], 'sky'); s.round(48, 21, 5, 5, 'gold')
    for x, y in ((36, 62), (58, 58), (48, 74)):
        bloom(s, x, y, 7.6, 5, 'paper', 0.7, 'orange', 0.26)
    s.leaves([((44, 62), (50, 56)), ((62, 66), (70, 70))], 'moss', 0.5); s.glint([(22, 52), (21, 64)], 2.0)


@draws
def glasses(s):
    s.line([(12, 44), (20, 24), (34, 18)], 2.6, 'brown'); s.line([(88, 44), (80, 24), (66, 18)], 2.6, 'brown')
    for x in (27, 73):
        s.round(x, 56, 20, 18, 'sky', thick=0.35, ink=0, shade=0.05); s.rim(x, 56, 22, 20, 3.4, 'brown'); s.glint([(x - 11, 52), (x - 4, 44)], 1.8)
    s.line([(46, 53), (50, 49), (54, 53)], 2.8, 'brown')


@draws
def laptop(s):
    s.box(15, 14, 85, 66, 'dark', 3); s.box(19, 18, 81, 61, 'black', 1.4, ink=0.7, second='pine', shade=0.1)
    for i, (x, w, c) in enumerate(((24, 16, 'plum'), (30, 26, 'leaf'), (30, 18, 'yellow'), (36, 24, 'sky'), (30, 12, 'orange'), (24, 8, 'plum'))):
        s.line([(x, 25 + i * 6), (x + w, 25 + i * 6)], 1.8, c)
    s.line([(58, 49), (66, 49)], 1.6, 'leaf')
    s.fill([(12, 67), (88, 67), (98, 84), (2, 84)], 'slate', sharp=True, second='sky'); s.box(1, 84, 99, 88, 'slate', 1.6)
    for i in range(3):
        for j in range(12):
            y, half = 69.6 + i * 3.4, 33 + i * 2.6
            s.line([(50 - half + j * half / 5.7, y), (50 - half + (j + 0.7) * half / 5.7, y)], 1.5, 'black', 0.85)
    s.fill([(41, 79.6), (59, 79.6), (60, 83), (40, 83)], 'sky', sharp=True, ink=0.5)


@draws
def computer(s):
    s.box(12, 6, 88, 70, 'paper', 5, second='honey'); s.box(20, 13, 80, 58, 'dark', 5, ink=0.9); s.box(23, 16, 77, 55, 'pine', 5, ink=0.5, second='black', shade=0.1)
    s.line([(30, 25), (35, 29), (30, 33)], 1.2, 'yellow', 0.95); s.line([(39, 33), (47, 33)], 1.3, 'yellow', 0.95); s.line([(30, 42), (58, 42)], 1.2, 'yellow', 0.95); s.line([(30, 48), (48, 48)], 1.2, 'yellow', 0.95)
    s.dot(76, 64, 1.7, 'red'); s.line([(24, 64), (40, 64)], 0.9); s.box(36, 70, 64, 76, 'honey', 0); s.fill([(12, 78), (88, 78), (96, 95), (4, 95)], 'paper', sharp=True, second='honey')
    for i in range(3):
        for j in range(11):
            y, half = 81.4 + i * 4.2, 34 + i * 2.6
            s.line([(50 - half + j * half / 5.3, y), (50 - half + (j + 0.7) * half / 5.3, y)], 2.2, 'slate' if (i + j) % 7 else 'orange')


@draws
def floppy(s):
    s.fill([(12, 10), (80, 10), (90, 20), (90, 90), (12, 90)], 'blue', sharp=True, second='slate'); s.box(28, 10, 72, 38, 'slate', 1, second='sky'); s.box(54, 14, 65, 34, 'dark', 0.8); s.box(22, 50, 80, 90, 'paper', 1.4)
    for y, w in ((60, 44), (68, 36), (76, 41)):
        s.line([(29, y), (29 + w * 0.5, y - 0.8), (29 + w, y)], 0.9, 'red' if y == 60 else None)
    s.box(15, 80, 19, 86, 'black', 0, ink=0.5)


@draws
def light_bulb(s):
    for a in np.linspace(-pi * 1.08, pi * 0.08, 9):
        s.line([(50 + cos(a) * 38, 40 + sin(a) * 34.6), (50 + cos(a) * 45, 40 + sin(a) * 38.6)], 1.7, 'gold')
    s.fill([(50, 8), (70, 14), (81, 32), (78, 50), (64, 66), (61, 76), (39, 76), (36, 66), (22, 50), (19, 32), (30, 14)], 'yellow', thick=0.62, second='honey', shade=0.12)
    s.line([(43, 75), (41, 54), (36, 44), (44, 48), (50, 42), (56, 48), (64, 44), (59, 54), (57, 75)], 1.1, 'terra'); s.glint([(29, 28), (36, 18)], 2.6)
    for y, w in ((78, 12), (83.6, 11.4), (89, 9)):
        s.tube([(50 - w, y), (50, y + 1.2), (50 + w, y)], 5, 'slate')
    s.round(50, 93.6, 5, 2.6, 'black')


@draws
def magnifier(s):
    s.tube([(60, 62), (76, 78), (92, 94)], 9, 'brown', ends=11); s.line([(57, 58), (64, 66)], 4.4, 'gold')
    s.round(38, 38, 32, 32, 'gold'); s.clear(oval(38, 38, 26, 26)); s.round(38, 38, 26, 26, 'sky', thick=0.36, shade=0.05); s.line([(38, 58), (38, 38)], 1.7, 'moss'); s.leaves([((38, 46), (22, 34)), ((38, 44), (55, 28))], 'moss', 0.55); s.glint([(18, 34), (26, 20)], 2.4)


@draws
def letter(s):
    s.box(6, 24, 94, 84, 'paper', 1.6, second='honey'); s.line([(6, 84), (40, 52)], 0.9); s.line([(94, 84), (60, 52)], 0.9); s.fill([(6, 24), (94, 24), (50, 62)], 'paper', sharp=True, second='honey')
    s.fill([(50, 48), (60, 52), (63, 62), (55, 71), (44, 70), (37, 61), (41, 51)], 'red', second='wine'); s.fill([(50, 66), (43.6, 59), (45, 55), (50, 57.6), (55, 55), (56.4, 59)], 'wine', ink=0.6, over=True)


@draws
def key(s):
    for a in range(3):
        t = -pi / 2 + (a - 1) * 2.1
        s.round(50 + cos(t) * 13, 24 + sin(t) * 12, 11.4, 11.4, 'gold', second='honey')
    for a in range(3):
        t = -pi / 2 + (a - 1) * 2.1
        hole = oval(50 + cos(t) * 13.6, 24 + sin(t) * 12.6, 5.6, 5.6, n=30)
        s.clear(hole); s.line(np.concatenate([hole, hole[:3]]), 0.8)
    s.box(45.6, 34, 54.4, 94, 'gold', 1, second='honey'); s.box(42, 38, 58, 43, 'gold', 1.4)
    s.fill([(54, 74), (72, 74), (72, 80), (66, 80), (66, 84), (72, 84), (72, 92), (54, 92)], 'gold', sharp=True); s.glint([(48, 48), (48, 68)], 1.2)


@draws
def hourglass(s):
    s.box(16, 4, 84, 13, 'brown', 2, second='terra'); s.box(16, 87, 84, 96, 'brown', 2, second='terra'); s.line([(22, 13), (22, 87)], 2.6, 'gold'); s.line([(78, 13), (78, 87)], 2.6, 'gold')
    s.fill([(29, 14), (71, 14), (70, 28), (54, 47), (54, 53), (70, 72), (71, 86), (29, 86), (30, 72), (46, 53), (46, 47), (30, 28)], 'sky', thick=0.36, sharp=False, shade=0.08)
    s.fill([(35, 32), (50, 34), (65, 32), (52, 47), (48, 47)], 'honey', ink=0.6, sharp=True); s.line([(50, 46), (50, 74)], 1.2, 'gold', 0.95); s.fill([(32, 85), (38, 76), (50, 68), (62, 76), (68, 85)], 'honey', ink=0.6); s.glint([(34, 20), (35, 27)], 1.6)


@draws
def alarm_clock(s):
    s.line([(28, 84), (20, 95)], 3.4, 'gold'); s.line([(72, 84), (80, 95)], 3.4, 'gold'); s.line([(50, 14), (50, 6)], 2.4, 'gold'); s.round(28, 17, 14, 10, 'gold', -0.6); s.round(72, 17, 14, 10, 'gold', 0.6)
    s.round(50, 54, 37, 36, 'red', second='orange'); s.round(50, 54, 29, 28, 'paper', shade=0.1)
    for i in range(12):
        a = tau * i / 12
        s.line([(50 + cos(a) * 25, 54 + sin(a) * 24), (50 + cos(a) * (20 if i % 3 == 0 else 22.4), 54 + sin(a) * (19 if i % 3 == 0 else 21.4))], 1.3 if i % 3 == 0 else 0.7)
    s.line([(50, 54), (38, 45)], 1.9); s.line([(50, 54), (62, 39)], 1.5); s.round(50, 54, 2.6, 2.6, 'red')


@draws
def paper_plane(s):
    s.fill([(4, 46), (97, 8), (46, 62)], 'paper', sharp=True, second='sky'); s.fill([(46, 62), (97, 8), (40, 88)], 'slate', sharp=True, second='sky'); s.fill([(46, 62), (97, 8), (76, 80)], 'paper', sharp=True, second='sky')
    for a, b in (((32, 90), (28, 94)), ((22, 95), (16, 95)), ((10, 91), (6, 86)), ((5, 80), (8, 74))):
        s.line([a, b], 1.0)


@draws
def paintbrush(s):
    u, v = A([0.7, -0.71]), A([0.71, 0.7])
    o = A([10, 90.0])
    s.fill([(4, 84), (22, 78), (38, 86), (54, 84), (60, 92), (40, 97), (16, 97)], 'blue', second='plum', ink=0.6, thick=0.7)
    s.fill([o, o + u * 9 - v * 7, o + u * 26 - v * 7.4, o + u * 26 + v * 7.4, o + u * 9 + v * 7], 'brown'); s.fill([o, o + u * 6 - v * 5, o + u * 14 - v * 6, o + u * 12 + v * 5.4, o + u * 6 + v * 5], 'blue', ink=0, second='plum', over=True)
    s.fill([o + u * 25 - v * 7, o + u * 42 - v * 5, o + u * 42 + v * 5, o + u * 25 + v * 7], 'gold', sharp=True); s.fill([o + u * 42 - v * 5, o + u * 64 - v * 5.6, o + u * 112 - v * 1.8, o + u * 114, o + u * 112 + v * 1.8, o + u * 64 + v * 5.6, o + u * 42 + v * 5], 'red', sharp=False, second='orange')


@draws
def palette(s):
    s.fill([(50, 10), (80, 18), (96, 42), (90, 62), (72, 62), (64, 72), (68, 88), (48, 94), (18, 84), (4, 56), (10, 30), (28, 14)], 'skin', second='gold')
    hole = oval(56, 74, 6, 5, 0.4)
    s.clear(hole); s.line(np.concatenate([hole, hole[:3]]), 0.9)
    for x, y, c, r in ((24, 34, 'red', 8), (44, 24, 'orange', 7.4), (65, 28, 'yellow', 7.6), (82, 44, 'leaf', 7), (18, 54, 'blue', 7.6), (30, 72, 'plum', 7.4)):
        s.fill([(x + cos(tau * i / 7) * r * (1 + 0.14 * (-1) ** i), y + sin(tau * i / 7) * r * 0.86) for i in range(7)], c, ink=0.8); s.glint([(x - 3, y - 2), (x - 1, y - 4)], 1.0)


@draws
def headphones(s):
    s.line([(16, 60), (16, 34), (32, 12), (50, 7), (68, 12), (84, 34), (84, 60)], 5.4, 'dark'); s.line([(12.8, 58), (13, 33), (30, 9.4), (50, 4), (70, 9.4), (87, 33), (87.2, 58)], 0.8); s.line([(19, 58), (19.6, 36), (34, 16), (50, 10.4), (66, 16), (80.4, 36), (81, 58)], 0.7)
    for x, k in ((20, 1), (80, -1)):
        s.box(x - 8 + k * 6, 52, x + 8 + k * 6, 88, 'plum', 6); s.box(x - 9 - k * 2, 50, x + 6 - k * 1 + (0 if k > 0 else 3), 90, 'orange', 7, second='red')


@draws
def gamepad(s):
    s.fill([(26, 28), (50, 32), (74, 28), (90, 40), (98, 70), (90, 84), (76, 74), (66, 64), (50, 66), (34, 64), (24, 74), (10, 84), (2, 70), (10, 40)], 'slate', second='plum')
    s.box(26, 38, 32, 58, 'dark', 1.4, ink=0.7); s.box(19, 45, 39, 51, 'dark', 1.4, ink=0.7)
    for x, y, c in ((72, 40, 'yellow'), (80, 48, 'red'), (72, 56, 'leaf'), (64, 48, 'blue')):
        s.round(x, y, 4.2, 4.2, c, ink=0.8)
    s.line([(45, 44), (48, 44)], 1.8, 'dark'); s.line([(53, 44), (56, 44)], 1.8, 'dark'); s.line([(50, 32), (52, 20), (44, 12), (50, 3)], 1.4)


@draws
def scissors(s):
    s.fill([(48, 56), (54, 54), (74, 14), (76, 2), (66, 12), (47, 48)], 'slate', second='sky'); s.fill([(52, 56), (46, 54), (26, 14), (24, 2), (34, 12), (53, 48)], 'slate', second='sky')
    for x, k in ((28, 1), (72, -1)):
        s.line([(50, 54), (x + k * 9, 70)], 5.0, 'red'); s.round(x, 80, 15, 14, 'red', second='orange'); hole = oval(x, 80, 8, 7.4)
        s.clear(hole); s.line(np.concatenate([hole, hole[:3]]), 0.9)
    s.round(50, 53, 3, 3, 'gold')


@draws
def map_(s):
    s.fill([(4, 24), (34, 14), (66, 24), (96, 14), (96, 80), (66, 90), (34, 80), (4, 90)], 'paper', sharp=True, second='honey'); s.fill([(34, 14), (66, 24), (66, 90), (34, 80)], 'gold', sharp=True, over=True, thick=0.25, ink=0.8, shade=0)
    s.fill([(5, 58), (20, 50), (34, 58), (44, 68), (60, 66), (66, 78), (66, 89), (34, 79), (5, 89)], 'sky', ink=0.5, thick=0.7); s.fill([(70, 30), (84, 26), (94, 34), (86, 46), (72, 44)], 'leaf', ink=0.5, thick=0.7)
    for i in range(7):
        t = i / 7
        s.line([(16 + t * 58, 42 - 12 * sin(t * 5)), (20 + t * 58, 42 - 12 * sin((t + 0.07) * 5))], 1.3, 'red')
    s.line([(76, 54), (86, 64)], 2.2, 'red'); s.line([(86, 54), (76, 64)], 2.2, 'red'); paint.fir(s, 22, 38, 16, s.c('pine')); paint.fir(s, 13, 42, 13, s.c('pine'))


# ——— From the ward ———
@draws
def stethoscope(s):
    s.line([(24, 8), (18, 26), (24, 46), (40, 54), (56, 46), (62, 26), (56, 8)], 4.0, 'pine'); s.line([(24, 6), (30, 5)], 3.4, 'black'); s.line([(56, 6), (50, 5)], 3.4, 'black')
    s.line([(40, 54), (40, 74), (52, 90), (70, 90), (80, 78), (80, 66)], 4.0, 'pine'); s.line([(21.4, 10), (15.6, 26), (22, 48), (39, 56.6), (58, 48), (64.6, 26), (58.6, 10)], 0.7); s.line([(37.6, 58), (37.6, 75), (51, 92.4), (71, 92.4), (82.4, 79), (82.4, 68)], 0.7)
    s.round(80, 56, 12.6, 12.6, 'slate', second='sky'); s.round(80, 56, 8, 8, 'paper', ink=0.8, shade=0.1); s.glint([(75, 54), (78, 50)], 1.2); s.round(40, 55, 4, 4, 'gold')


@draws
def heart(s):
    s.fill([(50, 92), (24, 70), (8, 48), (8, 26), (22, 12), (38, 13), (50, 28), (62, 13), (78, 12), (92, 26), (92, 48), (76, 70)], 'red', second='rose')
    s.line([(6, 52), (28, 52), (36, 36), (46, 68), (56, 44), (62, 54), (94, 52)], 1.9, 'paper', 0.95); s.glint([(18, 34), (23, 23), (31, 20)], 2.6)


@draws
def real_heart(s):
    s.tube([(38, 34), (34, 18), (30, 4)], 9, 'blue'); s.tube([(62, 32), (74, 18), (84, 14)], 8, 'blue'); s.tube([(46, 38), (46, 18), (58, 10), (68, 18), (68, 34)], 11, 'red'); s.tube([(54, 12), (55, 2)], 5, 'red'); s.tube([(62, 14), (67, 4)], 5, 'red')
    s.fill([(40, 32), (58, 30), (76, 36), (84, 54), (74, 76), (54, 96), (38, 88), (22, 66), (22, 44), (30, 34)], 'red', second='wine'); s.fill([(22, 44), (32, 33), (42, 36), (40, 50), (30, 58), (22, 54)], 'rose', ink=0.8, over=True); s.tube([(24, 56), (18, 72), (20, 84)], 7, 'blue')
    for pts in ([(56, 34), (60, 52), (56, 72), (54, 90)], [(60, 52), (70, 60), (72, 70)], [(58, 62), (48, 70), (42, 82)], [(60, 46), (50, 54), (44, 64)]):
        s.line(pts, 1.4, 'blue')
    s.glint([(72, 46), (76, 54)], 1.8)


@draws
def brain(s):
    s.fill([(56, 78), (68, 76), (70, 94), (60, 95)], 'pink', second='skin'); s.fill([(62, 70), (80, 66), (90, 74), (82, 84), (66, 84)], 'rose', second='pink')
    for y in (72, 76, 80):
        s.line([(66, y), (78, y - 1.4), (87, y)], 0.6)
    s.fill([(50, 10), (72, 14), (90, 32), (94, 52), (84, 68), (64, 70), (48, 76), (28, 76), (10, 62), (6, 42), (16, 22), (32, 12)], 'pink', second='rose')
    for pts in ([(50, 12), (46, 24), (54, 32), (48, 42), (56, 50)], [(28, 16), (30, 28), (22, 34), (28, 44), (20, 50)], [(70, 16), (66, 26), (74, 34), (68, 42), (76, 50), (72, 60)], [(8, 46), (16, 42), (14, 34)], [(38, 14), (36, 24), (42, 30), (36, 40), (42, 48), (36, 56)], [(12, 60), (26, 58), (40, 64), (56, 60), (66, 66)], [(84, 28), (80, 38), (88, 44), (84, 56)], [(56, 58), (62, 52), (60, 42)], [(26, 70), (34, 66), (46, 72)]):
        s.line(pts, 1.1)


@draws
def lungs(s):
    s.tube([(50, 2), (50, 20), (50, 34)], 8, 'skin')
    for y in (7, 13, 19, 25):
        s.line([(46.4, y), (50, y + 1.4), (53.6, y)], 0.7)
    for k in (-1, 1):
        s.fill(A([(50 + k * 10, 36), (50 + k * 18, 16), (50 + k * 30, 16), (50 + k * 42, 40), (50 + k * 46, 72), (50 + k * 40, 90), (50 + k * 26, 86), (50 + k * 11, 76)]), 'rose', second='pink')
        s.line([(50, 34), (50 + k * 14, 44), (50 + k * 26, 54), (50 + k * 34, 70)], 2.0, 'skin'); s.line([(50 + k * 16, 45), (50 + k * 26, 36), (50 + k * 28, 26)], 1.4, 'skin'); s.line([(50 + k * 22, 50), (50 + k * 20, 64), (50 + k * 24, 76)], 1.4, 'skin'); s.line([(50 + k * 27, 55), (50 + k * 38, 56)], 1.3, 'skin')


@draws
def eye(s):
    for a in np.linspace(-pi * 0.86, -pi * 0.14, 8):
        s.line([(50 + cos(a) * 45, 56 + sin(a) * 28), (50 + cos(a) * 54, 56 + sin(a) * 44)], 1.6)
    s.fill([(3, 56), (24, 34), (50, 27), (76, 34), (97, 56), (76, 75), (50, 81), (24, 75)], 'paper'); s.round(50, 54, 21, 21, 'blue', second='pine')
    for i in range(20):
        a = tau * i / 20
        s.line([(50 + cos(a) * 11, 54 + sin(a) * 11), (50 + cos(a) * 18.6, 54 + sin(a) * 18.6)], 0.5)
    s.round(50, 54, 9.4, 9.4, 'black', shade=0); s.round(44, 47, 4, 3.4, 'paper', ink=0, shade=0); s.line([(8, 56), (16, 58), (14, 64)], 0.5, 'red'); s.line([(92, 56), (84, 58), (87, 64)], 0.5, 'red')


@draws
def tooth(s):
    s.fill([(50, 20), (66, 10), (84, 16), (89, 36), (82, 56), (77, 80), (69, 94), (62, 82), (58, 64), (50, 58), (42, 64), (38, 82), (31, 94), (23, 80), (18, 56), (11, 36), (16, 16), (34, 10)], 'paper', second='sky')
    s.line([(38, 14), (50, 24), (60, 22)], 0.9); s.eye(38, 40, 2.4); s.eye(62, 40, 2.4); s.line([(44, 47), (50, 51), (56, 47)], 1.1); s.round(31, 46, 3.6, 2.4, 'pink', ink=0, shade=0); s.round(69, 46, 3.6, 2.4, 'pink', ink=0, shade=0)


@draws
def bone(s):
    u, v = A([0.7, -0.71]), A([0.71, 0.7])
    o = A([50, 50.0])
    s.fill([o - u * 30 - v * 6, o - u * 38 - v * 15, o - u * 52 - v * 12, o - u * 50, o - u * 52 + v * 12, o - u * 38 + v * 15, o - u * 30 + v * 6, o + v * 5, o + u * 30 + v * 6, o + u * 38 + v * 15, o + u * 52 + v * 12, o + u * 50, o + u * 52 - v * 12, o + u * 38 - v * 15, o + u * 30 - v * 6, o - v * 5], 'paper', second='honey')
    s.line([o - u * 24 + v * 1, o + u * 4 + v * 1], 0.6); s.line([o + u * 10 - v * 1, o + u * 24 - v * 1], 0.6)


@draws
def skull(s):
    s.fill([(50, 6), (74, 12), (90, 34), (86, 58), (72, 68), (70, 88), (50, 93), (30, 88), (28, 68), (14, 58), (10, 34), (26, 12)], 'paper', second='honey')
    for k in (-1, 1):
        s.fill(A([(50 + k * 9, 46), (50 + k * 18, 38), (50 + k * 29, 42), (50 + k * 29, 55), (50 + k * 18, 60), (50 + k * 9, 56)]), 'dark', shade=0, second='black')
    s.fill([(50, 56), (55, 68), (45, 68)], 'dark', shade=0)
    for x in (38, 44, 50, 56, 62):
        s.line([(x, 77), (x, 88)], 0.9)
    s.line([(34, 77), (50, 79), (66, 77)], 0.9); s.line([(64, 10), (60, 19), (67, 24), (64, 32)], 0.8)


@draws
def pills(s):
    u, v = A([0.78, -0.62]), A([0.62, 0.78])
    o = A([42, 38.0])
    cap = lambda a, b, r=13: np.concatenate([A([o + u * a + (v * sin(t) + u * cos(t)) * r for t in np.linspace(pi / 2, 1.5 * pi, 24)]), A([o + u * b + (v * sin(t) + u * cos(t)) * r for t in np.linspace(-pi / 2, pi / 2, 24)])])
    s.fill(cap(-22, 22), 'paper', sharp=False); half = A([o + u * 22 + (v * sin(t) + u * cos(t)) * 13 for t in np.linspace(-pi / 2, pi / 2, 40)])
    s.fill(np.concatenate([[o - v * 13], half, [o + v * 13]]), 'red', second='orange'); s.glint([o - u * 20 - v * 6, o - u * 6 - v * 6], 1.6); s.glint([o + u * 8 - v * 6, o + u * 20 - v * 6], 1.6)
    s.round(72, 74, 17, 15, 'sky', second='blue'); s.line([(60, 82), (72, 74), (84, 66)], 1.0); s.round(28, 82, 12, 9.4, 'yellow', second='honey'); s.line([(18, 82), (28, 83.4), (38, 82)], 0.9)


@draws
def syringe(s):
    u, v = A([0.71, -0.7]), A([0.7, 0.71])
    o = A([6, 94.0])
    s.line([o, o + u * 24], 1.2); s.fill([o + u * 24 - v * 3, o + u * 32 - v * 5, o + u * 32 + v * 5, o + u * 24 + v * 3], 'slate', sharp=True); s.fill([o + u * 32 - v * 9, o + u * 84 - v * 9, o + u * 84 + v * 9, o + u * 32 + v * 9], 'sky', sharp=True, thick=0.4, shade=0.08); s.fill([o + u * 32 - v * 8, o + u * 60 - v * 8, o + u * 60 + v * 8, o + u * 32 + v * 8], 'leaf', sharp=True, ink=0.4, second='yellow')
    s.fill([o + u * 60 - v * 8.4, o + u * 65 - v * 8.4, o + u * 65 + v * 8.4, o + u * 60 + v * 8.4], 'dark', sharp=True); s.line([o + u * 65, o + u * 104], 2.6, 'slate')
    for i in range(6):
        s.line([o + u * (38 + i * 7.4) - v * 9, o + u * (38 + i * 7.4) - v * (4 if i % 2 else 2)], 0.8)
    s.line([o + u * 84 - v * 14, o + u * 84 + v * 14], 3.4, 'slate'); s.line([o + u * 105 - v * 10, o + u * 105 + v * 10], 4.0, 'slate'); s.dot(4, 97, 1.4, 'leaf')


@draws
def microscope(s):
    s.box(14, 86, 82, 95, 'dark', 3); s.fill([(50, 28), (70, 36), (82, 54), (80, 74), (70, 88), (56, 88), (68, 72), (69, 56), (60, 45), (46, 40)], 'dark', second='slate')
    s.box(14, 66, 60, 72, 'slate', 1.4); s.box(28, 63.4, 48, 66, 'sky', 0, ink=0.7); s.box(32, 76, 46, 86, 'yellow', 2)
    u, v = A([0.34, 0.94]), A([-0.94, 0.34])
    t = lambda a, b, r, c: s.fill([o + u * a - v * r, o + u * b - v * r, o + u * b + v * r, o + u * a + v * r], c, sharp=True)
    o = A([22, 6.0])
    t(0, 6, 6, 'black'); t(6, 30, 5.2, 'slate'); t(30, 44, 8, 'red'); t(44, 54, 5, 'gold'); t(54, 60, 3, 'slate'); s.round(74, 62, 6.4, 6.4, 'gold'); s.round(74, 62, 2.4, 2.4, 'dark', ink=0.5)


@draws
def test_tubes(s):
    for x, c, top in ((18, 'red', 52), (39, 'yellow', 44), (60, 'leaf', 58), (81, 'blue', 48)):
        s.box(x - 7, 11, x + 7, 91, 'sky', 6.8, thick=0.3, shade=0.05); s.fill(np.concatenate([[(x - 6.2, top), (x + 6.2, top - 1)], oval(x, 83.6, 6.2, 6.6, a=0, b=pi, n=46)]), c, ink=0, sharp=True, wobble=0.3); s.line([(x - 6.4, top), (x + 6.4, top - 1)], 0.7)
        s.box(x - 9, 8, x + 9, 13, 'sky', 1.6, thick=0.5); s.glint([(x - 3.6, 20), (x - 3.6, 38)], 1.1)
        s.round(x + 1, top + 10, 1.5, 1.5, 'paper', ink=0.4, shade=0); s.round(x - 1.6, top + 20, 1.1, 1.1, 'paper', ink=0.4, shade=0)
    s.box(3, 30, 97, 36, 'brown', 1, thick=0.9, second='terra'); s.box(3, 66, 97, 72, 'brown', 1, second='terra')


@draws
def dna(s):
    y = np.linspace(2, 98, 80)
    a, b = 50 + np.sin(y / 96 * tau * 1.25 + 0.4) * 27, 50 - np.sin(y / 96 * tau * 1.25 + 0.4) * 27
    for i in range(3, 78, 5):
        if abs(a[i] - b[i]) > 9:
            m = (a[i] + b[i]) / 2
            one, two = (('red', 'leaf'), ('blue', 'yellow'), ('yellow', 'blue'), ('leaf', 'red'))[i // 5 % 4]
            s.line([(a[i], y[i]), (m, y[i])], 3.0, one); s.line([(m, y[i]), (b[i], y[i])], 3.0, two)
    cuts = [0] + [i for i in range(1, 80) if (a[i] > b[i]) != (a[i - 1] > b[i - 1])] + [80]
    for path, c in ((b, 'plum'), (a, 'blue')):
        s.tube(np.stack([path, y], 1)[::4], 5.4, c)


@draws
def thermometer(s):
    s.fill(np.concatenate([[(43, 14)], oval(50, 12, 8, 8, a=pi, b=tau, n=24), [(58, 14), (58, 64)], oval(50, 78, 16, 16, a=-pi * 0.33, b=pi * 1.33, n=44), [(42, 64)]]), 'sky', thick=0.36, shade=0.06, second='paper')
    s.round(50, 78, 11.6, 11.6, 'red', second='rose'); s.line([(50, 78), (50, 34)], 6.0, 'red'); s.glint([(44, 74), (46, 70)], 1.8)
    for i in range(8):
        s.line([(59, 18 + i * 6), (66 if i % 2 else 70, 18 + i * 6)], 1.1)


@draws
def bacteria(s):
    s.fill([(28, 22), (50, 14), (74, 22), (88, 42), (86, 66), (68, 82), (42, 86), (20, 74), (12, 52), (16, 34)], 'leaf', second='moss')
    for i in range(16):
        a = tau * i / 16
        x, y = 50 + cos(a) * 38, 50 + sin(a) * 36
        s.line([(x, y), (x + cos(a) * 7 + 1, y + sin(a) * 7 + 1)], 1.6, 'moss'); s.dot(x + cos(a) * 8 + 1, y + sin(a) * 8 + 1, 1.6, 'moss')
    s.eye(40, 44, 4.6); s.eye(62, 44, 4.6); s.line([(44, 58), (51, 63), (58, 58)], 1.3)
    for x, y, r in ((28, 60, 4), (70, 62, 5), (52, 74, 3.4), (50, 27, 4), (74, 40, 2.6), (27, 38, 2.6)):
        s.round(x, y, r, r * 0.86, 'pine', ink=0.6, over=True, shade=0, thick=0.5)


@draws
def plaster(s):
    u, v = A([0.78, -0.62]), A([0.62, 0.78])
    o = A([50, 50.0])
    r = 14
    s.fill(np.concatenate([A([o - u * 32 + (v * sin(t) + u * cos(t)) * r for t in np.linspace(pi / 2, 1.5 * pi, 24)]), A([o + u * 32 + (v * sin(t) + u * cos(t)) * r for t in np.linspace(-pi / 2, pi / 2, 24)])]), 'skin', second='gold')
    s.fill([o - u * 14 - v * 13, o + u * 14 - v * 13, o + u * 14 + v * 13, o - u * 14 + v * 13], 'paper', sharp=True, ink=0.7)
    for a in (-6, 0, 6):
        for b in (-6, 0, 6):
            s.dot(*(o + u * a + v * b), 0.9)
    for a in (-34, -26, 26, 34):
        for b in (-5, 5):
            s.dot(*(o + u * a + v * b), 0.8, 'brown')


# ——— From home ———
@draws
def fanous(s):
    s.rim(50, 6.6, 5, 5, 1.8, 'gold'); s.fill([(50, 11), (56, 18), (62, 26), (38, 26), (44, 18)], 'gold', second='honey'); s.fill([(32, 34), (38, 26), (62, 26), (68, 34)], 'gold', sharp=True)
    s.fill([(32, 34), (68, 34), (76, 54), (68, 76), (32, 76), (24, 54)], 'yellow', sharp=True, thick=0.6, shade=0)
    for pts, c in (([(32, 34), (42, 34), (39, 54), (42, 76), (32, 76), (24, 54)], 'red'), ([(68, 34), (58, 34), (61, 54), (58, 76), (68, 76), (76, 54)], 'blue'), ([(42, 34), (58, 34), (61, 54), (58, 76), (42, 76), (39, 54)], 'yellow')):
        s.fill(pts, c, sharp=True, thick=0.72, shade=0.08)
    s.fill([(50, 46), (54.6, 55), (50, 63), (45.4, 55)], 'orange', second='yellow', ink=0.7, shade=0); s.line([(24, 54), (76, 54)], 1.0); s.fill([(32, 76), (68, 76), (72, 84), (28, 84)], 'gold', sharp=True); s.fill([(36, 84), (64, 84), (70, 93), (30, 93)], 'gold', sharp=True); star(s, 50, 30, 3.4, 'red', ink=0.5)


@draws
def coffee_pot(s):
    s.fill([(32, 38), (18, 30), (5, 14), (3, 20), (8, 34), (18, 48), (32, 56)], 'gold', second='honey'); s.line([(74, 36), (94, 34), (92, 58), (76, 74)], 4.4, 'gold'); s.line([(74, 33), (97, 31), (95, 60), (78, 77)], 0.8); s.line([(74, 39), (90, 37.6), (89, 56), (74, 71)], 0.7)
    s.fill([(28, 28), (66, 28), (62, 46), (76, 70), (72, 90), (24, 90), (20, 70), (32, 46)], 'gold', second='honey'); s.fill([(30, 28), (36, 16), (47, 12), (58, 16), (64, 28)], 'gold'); s.line([(47, 12), (47, 5)], 1.8, 'gold'); s.round(47, 4, 2.6, 2.6, 'red')
    s.line([(25, 62), (48, 66), (71, 62)], 1.2); s.line([(21, 72), (48, 76), (75, 72)], 1.2)
    for x in (28, 38, 48, 58, 68):
        s.fill([(x - 4, 68), (x, 65), (x + 4, 68), (x, 71.6)], 'red', sharp=True, ink=0.5)
    s.round(48, 92, 27, 4, 'gold'); s.glint([(36, 48), (29, 60)], 2.0)


@draws
def incense(s):
    for x, d in ((42, -1), (56, 1)):
        s.line([(x, 42), (x - 6 * d, 32), (x + 6 * d, 22), (x - 2 * d, 12), (x + 4 * d, 2)], 2.0, 'slate', 0.6)
    s.fill([(16, 40), (84, 40), (72, 62), (28, 62)], 'gold', sharp=True, second='honey')
    for x in (24, 36, 48, 60, 72):
        s.fill([(x, 44), (x + 5, 44), (x + 4, 56), (x + 1.4, 56)], 'terra', sharp=True, ink=0.5)
    for x, y in ((34, 40), (46, 38), (58, 38), (67, 41)):
        s.round(x, y, 6, 4, 'black', ink=0.6); s.dot(x + 1, y - 1, 1.6, 'orange')
    s.fill([(44, 62), (56, 62), (54, 74), (46, 74)], 'gold', sharp=True); s.fill([(26, 92), (36, 76), (64, 76), (74, 92)], 'gold', sharp=True, second='brown'); s.box(22, 91, 78, 96, 'gold', 1)
    for x in (38, 50, 62):
        s.round(x, 84, 2.6, 2.6, 'red', ink=0.6)


@draws
def mosque(s):
    s.box(80, 30, 92, 92, 'paper', 0, second='honey'); s.box(77, 44, 95, 48, 'gold', 1); s.fill([(80, 30), (80, 24), (86, 10), (92, 24), (92, 30)], 'pine', sharp=True); s.line([(86, 10), (86, 3)], 1.2, 'gold')
    s.fill([(22, 54), (18, 40), (28, 24), (42, 14), (56, 24), (66, 40), (62, 54)], 'pine', second='moss'); s.line([(42, 15), (42, 8)], 1.4, 'gold'); s.fill(np.concatenate([oval(43, 5, 4, 4, a=0.9, b=5.2, n=24), oval(44.6, 5, 2.8, 2.8, a=0.9, b=5.2, n=24)[::-1]]), 'gold', ink=0.4, shade=0)
    s.box(8, 54, 76, 92, 'paper', 0, second='honey'); s.box(6, 50, 78, 56, 'gold', 1)
    arch = lambda x, w, top, c: s.fill(np.concatenate([[(x - w, 92), (x - w, top + w)], oval(x, top + w, w, w * 1.15, a=pi, b=tau, n=36), [(x + w, 92)]]), c, sharp=False if w > 100 else True, ink=0, shade=0.1)
    for x, w, top, c in ((42, 8, 66, 'brown'), (20, 5, 70, 'blue'), (64, 5, 70, 'blue')):
        arch(x, w, top, c); s.line(np.concatenate([[(x - w, 92), (x - w, top + w)], oval(x, top + w, w, w * 1.15, a=pi, b=tau, n=20), [(x + w, 92)]]), 0.9, fade=False)
    s.line([(2, 93), (50, 94), (98, 93)], 1.2); s.box(83, 58, 89, 68, 'blue', 0, ink=0.7)


@draws
def house(s):
    s.box(64, 10, 74, 32, 'terra'); s.line([(69, 8), (66, 3), (72, 0)], 1.4, 'slate', 0.7); s.box(16, 44, 84, 92, 'paper', 0, second='honey'); s.fill([(50, 10), (94, 46), (88, 51), (50, 21), (12, 51), (6, 46)], 'terra', sharp=True, second='red'); s.fill([(50, 21), (84, 48), (16, 48)], 'paper', sharp=True, ink=0, shade=0, second='honey')
    s.fill(np.concatenate([[(43, 92), (43, 70)], oval(51, 70, 8, 8, a=pi, b=tau, n=30), [(59, 92)]]), 'moss', sharp=True, ink=0); s.line(np.concatenate([[(43, 92), (43, 70)], oval(51, 70, 8, 8, a=pi, b=tau, n=20), [(59, 92)]]), 0.9, fade=False); s.dot(56, 80, 1.1, 'gold')
    for x in (23, 67):
        s.box(x, 60, x + 12, 74, 'yellow', 0, thick=0.7); s.line([(x + 6, 60), (x + 6, 74)], 0.8); s.line([(x, 67), (x + 12, 67)], 0.8); s.box(x - 1.4, 74, x + 13.4, 78, 'brown', 0)
        for d in (1, 5, 9):
            s.dot(x + d + 1, 73, 1.9, 'rose')
    s.round(50, 38, 5, 5, 'sky'); paint.grass(s, 4, 96, 95, 8, 6, 0.3)


@draws
def candle(s):
    s.glow(50, 24, 34, 24, 0.6)
    s.fill([(50, 6), (59, 22), (57, 33), (50, 37), (43, 33), (41, 22)], 'orange', second='yellow', shade=0); s.fill([(50, 18), (54, 27), (50, 35), (46, 27)], 'yellow', ink=0, shade=0); s.line([(50, 32), (50, 43)], 1.3); s.box(37, 42, 63, 84, 'paper', 2, second='honey'); s.fill([(37, 42), (63, 42), (62, 54), (58, 50), (55, 60), (51, 48), (45, 52), (42, 47), (38, 56)], 'paper', ink=0.7)
    s.round(50, 86, 30, 7, 'gold', second='honey'); s.line([(78, 84), (92, 80), (94, 90), (79, 90)], 2.6, 'gold')


@draws
def balloons(s):
    for x, y, r, c in ((26, 28, 16, 'yellow'), (72, 24, 16, 'blue'), (49, 38, 18, 'red')):
        s.line([(x, y + r * 1.2), ((x + 100) / 3 + 1, 76), (50, 98)], 0.8); s.fill([(x, y - r * 1.16), (x + r * 0.84, y - r * 0.7), (x + r, y), (x + r * 0.55, y + r * 0.86), (x, y + r * 1.16), (x - r * 0.55, y + r * 0.86), (x - r, y), (x - r * 0.84, y - r * 0.7)], c); s.fill([(x - 2.4, y + r * 1.3), (x, y + r * 1.12), (x + 2.4, y + r * 1.3)], c, sharp=True, ink=0.7); s.glint([(x - r * 0.55, y - r * 0.2), (x - r * 0.3, y - r * 0.66)], 2.0)


@draws
def bunting(s):
    s.line([(3, 26), (28, 38), (52, 42), (76, 38), (97, 25)], 1.3)
    for x, y, a, c in ((15, 32, 0.44, 'red'), (32, 39, 0.2, 'yellow'), (50, 42, 0, 'moss'), (69, 39.6, -0.2, 'blue'), (85, 33, -0.5, 'orange')):
        u, v = A([cos(a), sin(a)]), A([-sin(a), cos(a)])
        o = A([x, y], float)
        s.fill([o - u * 8, o + u * 8, o + v * 30], c, sharp=True)
        for d in (6, 13):
            s.dot(*(o + v * d), 1.5, 'paper')



def sign(night):
    """The way back to the Garden: a board that points left (its words are the page's own, over it)."""
    s = Card(night, 5, 4, 200, 64)
    wood, dark = ('#5b4838', '#7a6048') if night else ('#d9b98c', '#c79a68')
    s.fill([(5, 33), (25, 11), (90, 9.4), (191, 11), (193, 33), (190, 54), (100, 55), (26, 54)], wood, sharp=True, second=dark, shade=0.18, ink=1.3)
    for pts in ([(30, 20), (80, 18.4), (130, 20.6), (184, 18.6)], [(22, 45.6), (70, 47), (120, 45), (186, 47)], [(150, 30), (166, 31.4), (187, 30)], [(24, 34), (34, 33), (42, 34.4)]):
        s.line(pts, 0.55, None, 0.32)
    s.line(oval(170, 38, 5, 2.3, 0.1, n=20), 0.5, None, 0.4)
    for x, y in ((31, 27), (182, 24)):
        s.round(x, y, 2, 2, 'dark', ink=0.5)
    s.line([(196, 58), (188, 44), (191, 26), (182, 8)], 1.5, 'moss')
    s.leaves([((190, 48), (174, 58)), ((190, 40), (199, 30)), ((190.6, 28), (177, 20)), ((186, 15), (197, 5)), ((182, 8), (170, 2))], 'moss', 0.52)
    whole = np.concatenate([np.where(s.a[..., None] > 0.004, s.rgb, 0), s.a[..., None]], 2)
    Image.fromarray((np.clip(whole, 0, 1) * 255).round().astype(np.uint8), 'RGBA').resize((520, 166), Image.LANCZOS).save(OUT.parent / 'paint' / f'sign{"-night" if night else ""}.webp', quality=76, method=6)



STEPS = 11


def growing(s, step):
    """The plant that is watered at the end of a note: its pot, and what has come up after so many cans (none to ten)."""
    s.fill([(25, 112), (75, 112), (68, 146), (32, 146)], 'terra', sharp=True, second='orange'); s.box(20, 102, 80, 114, 'terra', second='orange'); s.line([(29, 124), (50, 126), (71, 124)], 0.6); s.glint([(32, 128), (35, 139)], 1.8)
    s.round(50, 102, 26, 4.6, 'brown', shade=0.2)
    s.r = np.random.default_rng(20 + step)  # (the pot is the same on every step; what grows is drawn anew)
    high = 5 + step * 6.6
    path = paint.smooth(A([(50, 102), (50 - high * 0.05, 102 - high * 0.5), (50 + high * 0.03, 102 - high)], float), 60)
    for i, up in enumerate((13, 27, 41, 54)):
        size = min(1, (high - up) / 26) * (25 - i * 3)
        if size > 3:
            foot = path[int(59 * up / high)]
            for side in (-1, 1):
                rise = 0.62 + 0.1 * i
                s.leaf(foot + (0, side * 1.4), foot + A([side * size, -size * rise + side * 1.4]), size * 0.5, s.c('moss' if (i + side) % 3 else 'leaf'), bend=0.12 * side, rib=size > 9)
    s.line(path[::6], 1.6 + step * 0.09, 'moss', fade=False)
    top = path[-1]
    if step < 6:
        k = 5 + step * 1.3
        for side in (-1, 1):
            s.leaf(top + (0, 1), top + A([side * k, -k * 0.8]), k * 0.62, s.c('leaf'), bend=0.1 * side, rib=k > 9)
    elif step < 9:
        k = (step - 4) * 2.1
        s.fill([top + A(at) * k for at in ((0, 0.5), (0.8, -0.1), (0.62, -1.2), (0, -1.9), (-0.62, -1.2), (-0.8, -0.1))], 'pink', second='rose')
        for side in (-1, 1):
            s.leaf(top + (0, k * 0.55), top + A([side * k * 0.85, -k * 0.5]), k * 0.5, s.c('moss'), bend=0.1 * side, rib=False)
    else:
        size = 15 if step == 9 else 21
        if step == 10:
            bloom(s, top[0], top[1] - 4, size, 12, 'rose', 0.42, None, 0.3, 0.13)
        bloom(s, top[0], top[1] - 4, size * 0.9, 9, 'pink', 0.5, 'yellow', 0.3, 0.3)
        for i in range(12):
            a, q = i * 2.4, size * 0.07 * i ** 0.5
            s.dot(top[0] + cos(a) * q, top[1] - 4 + sin(a) * q, 0.55, 'gold')


def picture(s, size):
    whole = np.concatenate([np.where(s.a[..., None] > 0.004, s.rgb, 0), s.a[..., None]], 2)
    return Image.fromarray((np.clip(whole, 0, 1) * 255).round().astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)


def watering(night):
    """What a note is watered with (Watering.tsx): the can, and the plant's eleven steps side by side."""
    end = '-night' if night else ''
    s = Card(night, 3, 6)
    can(s)
    picture(s, (300, 300)).save(OUT.parent / 'paint' / f'can{end}.webp', quality=76, method=6)
    strip = Image.new('RGBA', (300 * STEPS, 450))
    for step in range(STEPS):
        s = Card(night, 4, 6, 100, 150)
        growing(s, step)
        strip.paste(picture(s, (300, 450)), (300 * step, 0))
    strip.save(OUT.parent / 'paint' / f'growing{end}.webp', quality=66, alpha_quality=70, method=6)


WEEKS, TALL = 53, 7


def bed(night):
    """The year's raised bed (Year.tsx): boards round dark soil, with a hollow for every day, and a strip with what comes up."""
    from scipy.ndimage import binary_fill_holes
    end = '-night' if night else ''
    s = Card(night, 2, 2, 524, 142)
    wood, dark = ('#5b4838', '#7a6048') if night else ('#d9b98c', '#c79a68')
    s.fill([(2, 5), (522, 5), (522, 122), (2, 122)], wood, 1.2, sharp=True, second=dark, shade=0.2)
    s.fill([(9, 12), (515, 12), (515, 119), (9, 119)], '#3a2a20' if night else '#6b4a35', 1, sharp=True, second='#2c1f18' if night else '#573a29', shade=0.3, thick=0.97)
    s.fill([(0, 118), (524, 118), (524, 136), (0, 136)], wood, 1.2, sharp=True, second=dark, shade=0.16)
    for y, x0, x1 in ((123, 20, 180), (130.5, 60, 300), (124.5, 260, 500), (131, 350, 505)):
        s.line([(x0, y), ((x0 + x1) / 2, y + 0.7), (x1, y - 0.3)], 0.5, None, 0.26)
    for x in (5, 519):
        s.round(x, 127, 1.3, 1.3, 'dark', ink=0.4)
    whole, hollows = Image.new('RGBA', (2096, 568)), Image.new('RGBA', (2096, 568))
    paint.ImageDraw.Draw(whole).rectangle((44, 56, 2052, 480), '#1d140e' if night else '#4a3022')
    painted = picture(s, (2096, 568))
    earth = painted.crop((40, 52, 2056, 484)); earth.putalpha(earth.getchannel('A').point(lambda v: v * 0.55)); painted.paste(earth, (40, 52))
    whole.alpha_composite(painted)
    for week in range(WEEKS):
        for day in range(TALL):
            x, y = 4 * (12 + (week + 0.5) * 500 / WEEKS), 4 * (20 + (day + 0.5) * 98 / TALL)
            paint.ImageDraw.Draw(hollows).ellipse((x - 9, y - 5, x + 9, y + 5), '#120b0799')
    whole.alpha_composite(hollows.filter(ImageFilter.GaussianBlur(2)))
    whole.resize((1572, 426), Image.LANCZOS).save(OUT.parent / 'paint' / f'year{end}.webp', quality=52, alpha_quality=60, method=6)
    names = ['', '', '', '', 'daisy', 'poppy', 'tulip', 'lavender', 'sunflower', 'rose', 'bluebell', 'hibiscus', 'plant-label']
    strip = Image.new('RGBA', (90 * len(names), 120))
    for i, name in enumerate(names):
        if name:
            it = Image.open(OUT / f'{name}{end}.webp').convert('RGBA')
        else:
            g = Card(night, 4, 6, 100, 150); growing(g, (1, 2, 4, 5)[i])
            it = picture(g, (600, 900)).crop((0, 0, 600, 572))
        it = it.crop(it.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox())
        tall = (44, 54, 76, 84, 84, 92, 94, 96, 116, 110, 112, 112, 92)[i]
        k = min(tall / it.height, 88 / it.width); it = it.resize((round(it.width * k), round(it.height * k)), Image.LANCZOS)
        # On dark earth, so nothing may shine through: its own paper is behind it.
        kept = Image.new('RGBA', it.size, '#9fb0a0' if night else '#f8f4e6'); solid = np.asarray(it.getchannel('A')) > 70
        kept.putalpha(Image.fromarray(((solid if name == 'bluebell' else binary_fill_holes(solid)) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.5)))
        kept.alpha_composite(it); it = kept
        strip.alpha_composite(it, (90 * i + (90 - it.width) // 2, 120 - it.height))
    strip.save(OUT.parent / 'paint' / f'year-plants{end}.webp', quality=82, method=6)


def by_hand(sheet, words, x, y, size, colour='#8f4a2b', at='mm'):
    """Words in the Garden's handwriting: the site's own font, which comes packed for browsers."""
    from fontTools.ttLib import TTFont
    from io import BytesIO
    font, file = TTFont(OUT.parents[2] / 'node_modules/@fontsource-variable/caveat/files/caveat-latin-wght-normal.woff2'), BytesIO()
    font.flavor = None; font.save(file); file.seek(0)
    hand = paint.ImageFont.truetype(file, size); hand.set_variation_by_axes([650])
    paint.ImageDraw.Draw(sheet).text((x, y), words, colour, hand, at)


def both_ways():
    """A link between two notes, and how the other one knows of it."""
    s = Card(False, 12, 10, 150, 60)
    for x, tilt in ((6, -1.1), (96, 1.3)):
        s.fill([(x, 9 - tilt), (x + 48, 9 + tilt), (x + 48 - tilt, 49 + tilt), (x - tilt, 49 - tilt)], 'paper', 0.5, sharp=True, shade=0.1)
        for i, long in enumerate((34, 37, 29, 35)):
            s.line([(x + 6, 23 + i * 6), (x + 6 + long * 0.5, 23.5 + i * 6), (x + 6 + long, 23 + i * 6)], 0.35, dark=0.4)
    s.wash([(26, 32.4), (44, 32.2), (44, 37), (26, 37.2)], s.p['yellow'], 0.8)
    s.tube([(46, 34), (62, 22), (78, 15), (92, 20)], 1.5, 'terra', 0.4); s.fill([(95, 22.5), (91, 17), (88.6, 22.4)], 'terra', 0.5, sharp=True)
    s.line([(95, 43), (82, 52), (66, 52), (57, 46)], 0.6); s.line([(61, 46.2), (56.6, 45.6), (57.6, 50)], 0.6)
    sheet = Image.new('RGBA', (1500, 600), '#f8f4e6'); sheet.alpha_composite(picture(s, (1500, 600)))
    for name, x, y in (('sprout', 120, 92), ('fir', 1016, 92)):
        sheet.alpha_composite(Image.open(OUT / f'{name}.webp').convert('RGBA').resize((110, 110), Image.LANCZOS), (x - 30, y))
    by_hand(sheet, 'this note', 330, 160, 72); by_hand(sheet, 'another note', 1250, 166, 72)
    by_hand(sheet, 'a link', 690, 108, 62, '#1f3a37'); by_hand(sheet, 'and the way back', 760, 566, 54, '#1f3a37')
    sheet.convert('RGB').save(OUT.parent / 'images' / 'a-link-goes-both-ways.webp', quality=80, method=6)


def scene():
    """The drawing over "About this garden": its three phases, in three beds, and a path that goes past all of them. A cover
    is one picture for day and night, so it brings its own paper. What stands in it comes out of the Paintbox."""
    from scipy.ndimage import binary_fill_holes
    s = Card(False, 8, 10, 234, 99)
    x = np.linspace(-10, 244, 50)
    far, near = 47 + 4 * np.sin(x / 31 + 0.4) + 2 * np.sin(x / 13), 61 + 3 * np.sin(x / 40 + 2.4) + 1.4 * np.sin(x / 17)
    for line, colour, thick in ((far, s.p['wash'][1], 0.34), (near, s.p['wash'][0], 0.42)):
        s.wash(np.concatenate([np.stack([x, line], 1), [(244, 112), (-10, 112)]]), colour, thick, wobble=2)
    path = [(97, 112), (90, 101), (83, 92), (84, 84), (97, 78), (120, 74), (143, 71), (148, 67), (138, 63.5), (124, 61), (118, 58), (119, 53)]
    way, wide = paint.smooth(A(path, float), 90), 1.1 + 7 * np.linspace(1, 0, 90) ** 1.5
    d = np.gradient(way, axis=0); side = np.stack([-d[:, 1], d[:, 0]], 1) / np.hypot(*d.T)[:, None] * wide[:, None]
    s.fill(np.concatenate([way + side, (way - side)[::-1]]), 'paper', 0.7, 0.9, second='honey', shade=0)
    for x0, x1, y in ((9, 70, 84), (106, 160, 84.5), (170, 228, 84)):
        s.fill([(x0, y), (x0 + 8, y - 3.4), ((x0 + x1) / 2, y - 4.4), (x1 - 8, y - 3.4), (x1, y), (x1 - 9, y + 3), ((x0 + x1) / 2, y + 3.8), (x0 + 9, y + 3)], 'brown', 0.8, shade=0.2)
    sheet = Image.new('RGBA', (2340, 990), '#f8f4e6'); sheet.alpha_composite(picture(s, (2340, 990)))

    def put(name, at, foot, size, turned=False, tilt=0, drawing=None):
        """A drawing, by the middle of its foot. Nothing shines through it: the paper is kept free for it, as everywhere."""
        it = drawing or Image.open(OUT / f'{name}.webp').convert('RGBA')
        it = it.crop(it.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox())
        k = size * 10 / max(it.size); it = it.resize((round(it.width * k), round(it.height * k)), Image.LANCZOS)
        it = it.transpose(Image.FLIP_LEFT_RIGHT) if turned else it
        it = it.rotate(tilt, Image.BICUBIC, True) if tilt else it
        whole = binary_fill_holes(np.asarray(it.getchannel('A')) > 60)
        kept = Image.new('RGBA', it.size, '#f8f4e6'); kept.putalpha(Image.fromarray((gaussian_filter(whole.astype(float), 0.8) * 255).astype(np.uint8)))
        corner = (round(at * 10 - it.width / 2), round(foot * 10 - it.height))
        for layer in (kept, it):
            sheet.alpha_composite(layer, (max(0, corner[0]), max(0, corner[1])), (max(0, -corner[0]), max(0, -corner[1])))

    def grown(step):
        g = Card(False, 4, 6, 100, 150); growing(g, step)
        return picture(g, (600, 900)).crop((0, 0, 600, 604))  # (without its pot)

    put('cloud', 44, 20, 24); put('cloud', 162, 15, 17, True); put('sun', 207, 27, 20)
    put('house', 119, 57, 15); put('greenhouse', 31, 64, 33); put('autumn-tree', 93, 57, 20); put('fir', 168, 59, 21); put('fir', 180, 61, 27); put('oak', 196, 63, 30); put('bench', 153, 66, 15)
    put('beehive', 58, 68, 14); put('scarecrow', 77, 79, 23)
    for at, size in ((18, 9), (30, 11), (43, 10), (55, 12)): put('sprout', at, 84.5, size)
    put('seeds', 66, 88, 11, tilt=-6)
    for at, step, size in ((114, 5, 14), (124, 7, 18), (134, 6, 16), (144, 8, 21), (153, 5, 13)): put('', at, 83, size, drawing=grown(step))
    put('sunflower', 179, 83, 27); put('poppy', 189, 84, 17); put('fir', 206, 84, 34); put('lavender', 219, 84.5, 18); put('mushroom', 226, 86, 8)
    put('watering-can', 92, 96, 15); put('hedgehog', 167, 95, 10, True); put('snail', 9, 95, 9); put('boots', 226, 97.5, 9); put('robin', 70, 97, 8)
    put('bee', 107, 44, 7); put('butterfly', 138, 47, 8, tilt=14); put('butterfly', 9, 74, 7, tilt=-16)
    for words, at in (('seedling', 38), ('budding', 131), ('evergreen', 198)):
        by_hand(sheet, words, at * 10, 945, 74)
    sheet.convert('RGB').resize((1560, 660), Image.LANCZOS).save(OUT.parent / 'covers' / 'about-this-garden.webp', quality=80, method=6)


def one(job):
    name, night, save = job
    card = Card(night)
    DRAWN[name](card)
    if save:
        return name, card.keep(name).resize((300, 300), Image.LANCZOS)
    colour = np.concatenate([card.rgb, card.a[..., None]], 2)
    return name, Image.fromarray((np.clip(colour, 0, 1) * 255).round().astype(np.uint8), 'RGBA').resize((300, 300), Image.LANCZOS)


if __name__ == '__main__':
    asked = sys.argv[1:]
    if 'year' in asked:
        bed(False); bed(True)
        sys.exit()
    if 'about' in asked:
        scene(); both_ways()
        sys.exit()
    if 'watering' in asked:
        with Pool() as pool:
            pool.map(watering, (False, True))
        sys.exit()
    if 'sign' in asked:
        sys.exit([sign(night) for night in (False, True)] and 0)
    sheet = Path(asked.pop(asked.index('--sheet') + 1)) if '--sheet' in asked else None
    names, nights = [name for name in asked if name in DRAWN] or list(DRAWN), (False, True)
    if '--day' in asked:
        nights = (False,)
    with Pool() as pool:
        done = pool.map(one, [(name, night, not sheet) for night in nights for name in names], chunksize=1)
    if sheet:
        across = min(6, len(names))
        rows = -(-len(names) // across)
        for k, night in enumerate(nights):
            page = Image.new('RGB', (across * 300, rows * 300), '#0c1a1a' if night else '#f7f3e6')
            for i, (name, picture) in enumerate(done[k * len(names):(k + 1) * len(names)]):
                page.paste(picture, (i % across * 300, i // across * 300), picture)
            page.save(sheet.with_stem(sheet.stem + ('-night' if night else '')))
    print(len(names), 'painted')
