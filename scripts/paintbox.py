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
from PIL import Image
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
            mask = paint.map_coordinates(mask, [yy + push(), xx + push()], order=1)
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

    def clear(self, points):
        """What is in front hides what is behind: the paper is kept free for it."""
        big = Image.new('L', (self.W, self.H))
        paint.ImageDraw.Draw(big).polygon([tuple(at) for at in np.asarray(points) * self.z], fill=255)
        self.a *= 1 - gaussian_filter(np.asarray(big, float) / 255, self.z * 0.05)

    def light(self, points, how):
        """The far side of a thing is darker: a second, thin wash over it, that runs out towards the light."""
        points = np.asarray(points, float)
        lo, hi = points.min(0), points.max(0)
        big = Image.new('L', (self.W, self.H))
        paint.ImageDraw.Draw(big).polygon([tuple(at) for at in points * self.z], fill=255)
        mask = gaussian_filter(np.asarray(big, float) / 255, self.z * 0.25)
        y, x = np.mgrid[0:self.H, 0:self.W] / self.z
        far = np.clip((0.55 * (x - lo[0]) / max(1, hi[0] - lo[0]) + 0.6 * (y - lo[1]) / max(1, hi[1] - lo[1]) - 0.5) * 1.9, 0, 1)
        ragged = np.clip(far + 0.1 * self.noise(self.H, self.W, 7 * self.z), 0, 1)
        dark = paint.rgb('#2c4a55' if not self.night else '#0a1c22')
        self.lay(0, 0, mask * ragged * how * (self.a > 0.05), dark)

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

    def keep(self, name):
        colour = np.where(self.a[..., None] > 0.004, self.rgb, 0)
        whole = Image.fromarray((np.clip(np.concatenate([colour, self.a[..., None]], 2), 0, 1) * 255).round().astype(np.uint8), 'RGBA')
        OUT.mkdir(parents=True, exist_ok=True)
        end = '-night' if self.night else ''
        whole.save(OUT / f'{name}{end}.webp', quality=82, alpha_quality=85, method=6)
        whole.resize((208, 208), Image.LANCZOS).save(OUT / f'{name}{end}-s.webp', quality=80, alpha_quality=80, method=6)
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
    s.fill([(50, 66), (30, 74), (13, 60), (10, 38), (22, 18), (42, 10), (50, 7), (60, 10), (80, 18), (90, 38), (87, 60), (70, 74)], 'pine')
    paper = lambda pts: s.clear(ring(pts))
    for side in (-1, 1):
        for y0, y1, far in ((58, 68, 40), (44, 50, 42), (30, 32, 40), (20, 16, 30)):
            cut = [(50 + side * 17, y0), (50 + side * (far + 6), y1 - 4), (50 + side * (far + 7), y1 + 3)]
            paper(cut); s.line([cut[0], cut[1]], 0.8); s.line([cut[0], cut[2]], 0.8)
        for y0, y1, far in ((62, 66, 26), (52, 58, 32), (38, 40, 34), (26, 23, 28)):
            s.line([(50, y0), (50 + side * far, y1)], 0.6)
        for y in (48, 34):
            hole = oval(50 + side * 10, y, 2.4, 3.6, side * 0.8)
            s.clear(hole); s.line(np.concatenate([hole, hole[:3]]), 0.6)
    s.line([(50, 66), (50, 40), (50, 10)], 1.0)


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
    for x, y, a, k in ((37, 18, 0.3, 1), (31, 40, 2.7, 0.95), (35, 58, 0.2, 1.1), (46, 74, 2.8, 0.85), (44, 88, 0.4, 0.8)):
        u, v = A([cos(a), sin(a)]), A([-sin(a), cos(a)])
        o = A([x, y], float) + u * 6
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
    for i in range(72):
        a, q = i * 2.39996, 34 * ((i + 0.5) / 72) ** 0.5
        s.round(50 + cos(a) * q, 34 + sin(a) * q * 0.82, 5.2, 3.9, ('orange', 'honey', 'red', 'gold')[i % 4], s.r.uniform(0, 3), ink=0.5 if i % 2 else 0, shade=0.12, thick=0.8)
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
    for a, q in ((-2.1, 32), (-1.0, 32), (-1.57, 38), (-1.85, 26), (-1.28, 26)):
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
    s.fill([(50, 98), (44, 82), (38, 78), (50, 76), (62, 78), (56, 82), (52, 90)], 'paper', ink=0, over=True, shade=0)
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
    s.line([(44, 90), (50, 94), (57, 90)], 0.8); s.line([(28, 58), (26, 68)], 2.6, 'plum', 0.3)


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
    s.fill(np.concatenate([oval(50, 26, 46, 58, a=0, b=pi, n=50), [(4, 26)]]), 'pine', second='moss')
    s.fill(np.concatenate([oval(50, 26, 40.5, 51.5, a=0, b=pi, n=50), [(9.5, 26)]]), 'paper', ink=0, shade=0); s.fill(np.concatenate([oval(50, 26, 37.5, 48, a=0, b=pi, n=50), [(12.5, 26)]]), 'rose', second='red', ink=0.6)
    s.line([(4, 26), (50, 24.6), (96, 26)], 1.1)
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
    glow = A([(52, 74)])
    for r, a in ((26, 0.2), (17, 0.26)):
        y, x = np.mgrid[0:s.H, 0:s.W] / s.z
        s.lay(0, 0, a * np.exp(-(((x - glow[0, 0]) ** 2 + (y - glow[0, 1]) ** 2) / r ** 2) * 1.6), paint.rgb(s.c('yellow')))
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
    s.fill([(47, 46), (53, 46), (50, 49.6)], 'rose', ink=0.7); s.line([(50, 49.6), (50, 53), (45, 55.6)], 0.9); s.line([(50, 53), (55, 55.6)], 0.9)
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
    s.fill([(78, 56), (86, 36), (76, 22), (90, 24), (95, 32), (100, 24), (100, 40), (94, 58), (84, 74)], 'blue')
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
    s.fill([(18, 12), (12, 14), (0, 21), (1, 28), (10, 29), (20, 27), (22, 18)], 'gold'); s.fill([(18, 13), (21, 6), (24, 13)], 'gold'); s.eye(12.6, 18.4, 1.7); s.line([(2, 25), (7, 25.4)], 0.8)
    s.fill([(40, 40), (47, 33), (60, 33), (66, 42), (69, 62), (54, 65), (38, 62)], 'red', second='wine'); s.line([(39, 57), (54, 60), (68, 57)], 1.7, 'yellow'); s.line([(41, 45), (54, 47), (66, 45)], 1.0, 'paper', 0.9)
    for x in (42, 48, 54, 60, 66):
        s.line([(x, 63.6), (x, 68)], 1.0, 'yellow')


# ——— Out in the garden ———
@draws
def watering_can(s):
    s.line([(66, 66), (72, 60), (80, 44), (85, 32)], 7.5, 'blue'); s.line([(62, 68), (70, 60), (77, 44), (82, 31)], 0.9); s.line([(69, 70), (76, 62), (84, 46), (89, 34)], 0.9)
    s.fill([(75, 26), (81, 20), (97, 32), (93, 38)], 'gold', sharp=True)
    s.line([(24, 46), (8, 48), (6, 68), (22, 76)], 4.0, 'blue'); s.line([(24, 44), (6, 46), (4, 69), (22, 78)], 0.8); s.line([(24, 48), (11, 50), (9, 66), (22, 74)], 0.7)
    s.line([(30, 38), (36, 18), (52, 16), (60, 36)], 3.0, 'blue'); s.line([(28.6, 38), (35, 16.4), (53, 14.4), (62, 36)], 0.8)
    s.fill([(24, 40), (66, 40), (72, 88), (18, 88)], 'blue', sharp=True, second='sky'); s.round(45, 40, 21, 5, 'pine'); s.line([(22, 54), (45, 57), (68, 54)], 0.8); s.line([(20, 78), (45, 81), (70, 78)], 0.8)
    s.glint([(29, 60), (28, 74)], 2.0)
    for x, y in ((94, 46), (99, 54), (91, 56), (96, 66), (89, 68)):
        s.line([(x, y), (x + 0.6, y + 5)], 1.6, 'blue')


@draws
def flowerpot(s):
    paint.sprig(s, 50, 52, 46, 4, 6, s.c('moss'), 0.44)
    s.fill([(27, 58), (73, 58), (66, 96), (34, 96)], 'terra', sharp=True, second='orange'); s.box(22, 48, 78, 61, 'terra', second='orange'); s.line([(31, 70), (50, 72), (69, 70)], 0.6); s.glint([(33, 74), (36, 88)], 1.8)


@draws
def trowel(s):
    s.fill([(26, 74), (18, 60), (24, 44), (38, 36), (50, 50), (42, 64)], 'slate', second='sky') if False else s.fill([(8, 92), (10, 70), (24, 52), (38, 62), (48, 76), (30, 90)], 'slate', second='sky')
    s.line([(14, 86), (24, 74), (35, 65)], 0.8); s.line([(36, 64), (46, 58), (52, 48)], 3.4, 'slate')
    s.tube([(52, 48), (70, 30), (86, 14)], 11, 'red', ends=10); s.round(88, 12, 6, 6, 'red'); s.line([(56, 41), (63, 48)], 1.6, 'gold'); s.glint([(66, 28), (78, 16)], 1.6); s.dot(88, 12, 1.4, 'black')


@draws
def wheelbarrow(s):
    s.line([(28, 62), (60, 66), (97, 46)], 3.0, 'brown'); s.line([(58, 66), (66, 90)], 3.0, 'brown'); s.line([(48, 65), (74, 90)], 0.1) if False else None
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
    y, x = np.mgrid[0:s.H, 0:s.W] / s.z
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
    s.fill([(2, 88), (6, 60), (20, 34), (44, 16), (68, 16), (84, 30), (84, 46), (74, 52), (72, 42), (60, 38), (52, 48), (54, 62), (70, 74), (98, 80), (98, 90), (50, 94)], 'blue', second='pine')
    for pts in ([(12, 80), (18, 54), (38, 30)], [(24, 84), (28, 60), (44, 36)], [(38, 86), (40, 66), (50, 48)]):
        s.line(pts, 1.6, 'paper', 0.7)
    for x, y, r in ((84, 42, 6), (78, 52, 5), (88, 32, 5), (80, 24, 5.6), (70, 50, 3.6), (66, 17, 4.6), (92, 54, 2.4), (94, 44, 2)):
        s.round(x, y, r, r, 'paper', ink=0.7, shade=0.1)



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
