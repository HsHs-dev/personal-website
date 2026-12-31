"""The Garden's paintings: ink and watercolour, made here by arithmetic. No photograph, stock drawing or picture model in it.

    python3 scripts/garden-paint.py [name ...]      (needs numpy, scipy and Pillow; into public/garden/paint)

A plant is a handful of outlines. Each is painted the way watercolour dries: thinner in the middle, darker where the
pool ended, a little grain from the paper, and a hue that drifts. Then a pen goes round it, not quite where the colour
is. Every picture is made twice with the same hand, for day and for a moonlit night, on nothing, so it lies on any page.
"""
import sys
from math import cos, pi, sin, tau
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

OUT = Path(__file__).resolve().parent.parent / 'public/garden/paint'
DAY = dict(greens=['#4f8a4c', '#7ba04c', '#98b25a', '#3a7860', '#5f9468'], wash=['#4c8f58', '#86ab55', '#3d8168'], terra='#bd6a42', brown='#8d6748', honey='#e3b049', pink='#d4818c', red='#c9584a', lilac='#8f84bd', blue='#6fa9ba', cream='#f3e7c8', grey='#a3aa98', ink='#24463c', pen=0.86)
NIGHT = dict(greens=['#3f8a6c', '#5a9d78', '#2f7565', '#6fae88', '#4a8f82'], wash=['#1f5a4c', '#2c6d58', '#1a4a48'], terra='#b9765a', brown='#86705e', honey='#e9c670', pink='#c98d9e', red='#bf6f68', lilac='#948fce', blue='#4f8bb0', cream='#d6d8c2', grey='#7f9490', ink='#bfe0c6', pen=0.5)


def rgb(colour):
    return np.array([int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)])


class Sheet:
    """Paper of w by h, painted at twice that size. Points are in its own measure, y going down."""

    loose = 0.55  # how far the pen may be from the colour

    def __init__(self, w, h, night, seed, zoomed=2):
        self.w, self.h, self.z, self.p = w, h, zoomed, NIGHT if night else DAY
        self.W, self.H = round(w * zoomed), round(h * zoomed)
        self.rgb, self.a = np.zeros((self.H, self.W, 3)), np.zeros((self.H, self.W))
        self.r = np.random.default_rng(seed)
        self.fine = max(1, round(zoomed / 3))  # painted large, a line needs more points to stay round
        self.grain = gaussian_filter(np.random.default_rng(1).standard_normal((512, 512)), 0.9, mode='wrap')
        self.grain /= self.grain.std()

    def green(self, i=None):
        return self.p['greens'][self.r.integers(5) if i is None else i % 5]

    def noise(self, h, w, size):
        n = self.r.standard_normal((max(2, int(h / size) + 4), max(2, int(w / size) + 4)))
        n = zoom(n, (h / (n.shape[0] - 3), w / (n.shape[1] - 3)), order=3)[:h, :w]
        return n if n.shape == (h, w) else np.pad(n, ((0, h - n.shape[0]), (0, w - n.shape[1])), mode='edge')

    def lay(self, y, x, alpha, colour):
        """One layer over what is there."""
        h, w = alpha.shape
        old, under = self.rgb[y:y + h, x:x + w], self.a[y:y + h, x:x + w]
        whole = alpha + under * (1 - alpha)
        self.rgb[y:y + h, x:x + w] = (colour * alpha[..., None] + old * (under * (1 - alpha))[..., None]) / np.maximum(whole, 1e-6)[..., None]
        self.a[y:y + h, x:x + w] = whole

    def wash(self, points, colour, thick=0.78, second=None, wobble=1.1, pool=5, soft=0.5, holes=()):
        z, points = self.z, np.asarray(points, float) * self.z
        pad = int(8 * z)
        x0, y0 = np.maximum(0, np.floor(points.min(0)).astype(int) - pad)
        x1, y1 = np.minimum((self.W, self.H), np.ceil(points.max(0)).astype(int) + pad)
        w, h = x1 - x0, y1 - y0
        if w < 3 or h < 3:
            return
        big = Image.new('L', (w * 2, h * 2))
        draw = ImageDraw.Draw(big)
        draw.polygon([((x - x0) * 2, (y - y0) * 2) for x, y in points], fill=255)
        for hole in holes:
            draw.polygon([((x * z - x0) * 2, (y * z - y0) * 2) for x, y in hole], fill=0)
        mask = np.asarray(big.resize((w, h), Image.BOX), float) / 255
        if wobble:
            yy, xx = np.mgrid[0:h, 0:w].astype(float)
            mask = map_coordinates(mask, [yy + self.noise(h, w, 9 * z) * wobble * z * 0.5, xx + self.noise(h, w, 9 * z) * wobble * z * 0.5], order=1)
        mask = gaussian_filter(mask, soft * z * 0.6)
        edge = np.clip(mask - gaussian_filter(mask, pool * z * 0.5), 0, 1) * 2
        drift = np.clip(self.noise(h, w, 26 * z) * 0.5, -1, 1)
        grain = np.tile(self.grain, (h // 512 + 2, w // 512 + 2))[y0 % 512:y0 % 512 + h, x0 % 512:x0 % 512 + w]
        alpha = np.clip(mask * np.clip(thick * (0.8 + 0.16 * drift) + 0.3 * edge + 0.035 * grain, 0.05, 0.97), 0, 1)
        one, two = rgb(colour), rgb(second or self.shift(colour))
        mix = np.clip(0.35 + 0.5 * self.noise(h, w, 34 * z), 0, 1)[..., None]
        self.lay(y0, x0, alpha, (one * (1 - mix) + two * mix) * (1 - 0.2 * edge[..., None]))

    def shift(self, colour):
        return '#' + ''.join('%02x' % int(np.clip(c + self.r.normal(0, 0.045), 0, 1) * 255) for c in rgb(colour))

    def pen(self, points, width=1.0, colour=None, fade=True, shake=0.35, dark=None):
        """A line of ink: it swells and thins, shakes a little, and lifts at its ends."""
        points = smooth(np.asarray(points, float), max(8, int(length(points) / 2.2)))
        n, z = len(points), self.z
        shaken = points + np.stack([np.interp(np.arange(n), np.linspace(0, n - 1, max(3, n // 5)), self.r.normal(0, shake, max(3, n // 5))) for _ in 'xy'], 1)
        press = 0.72 + 0.28 * np.interp(np.arange(n), np.linspace(0, n - 1, max(3, n // 9)), self.r.uniform(-1, 1, max(3, n // 9)))
        if fade:
            press = press * np.clip(np.minimum(np.arange(n) + 2, n - np.arange(n) + 1) / (n * 0.22 + 1), 0.35, 1)
        if self.fine > 1:
            shaken, press, n = smooth(shaken, n * self.fine), np.interp(np.linspace(0, n - 1, n * self.fine), np.arange(n), press), n * self.fine
        pts, pad = shaken * z, int(4 * z + width * z)
        x0, y0 = np.clip(np.floor(pts.min(0)).astype(int) - pad, 0, None)
        x1, y1 = np.minimum((self.W, self.H), np.ceil(pts.max(0)).astype(int) + pad)
        w, h = x1 - x0, y1 - y0
        if w < 2 or h < 2:
            return
        big = Image.new('L', (w * 3, h * 3))
        draw, at = ImageDraw.Draw(big), (pts - (x0, y0)) * 3
        for i in range(n - 1):
            r = press[i] * width * z * 1.5
            draw.line([tuple(at[i]), tuple(at[i + 1])], fill=255, width=max(1, round(r * 2)))
            draw.ellipse([at[i][0] - r, at[i][1] - r, at[i][0] + r, at[i][1] + r], fill=255)
        mask = np.asarray(big.resize((w, h), Image.LANCZOS), float) / 255
        self.lay(y0, x0, np.clip(mask * (dark or self.p['pen']), 0, 1), rgb(colour or self.p['ink']))

    def blob(self, x, y, rx, ry, colour, turn=0, thick=0.78, ink=True, rough=0.06, width=0.9, second=None):
        t = np.linspace(0, tau, 40, endpoint=False)
        k = 1 + sum(self.r.normal(0, rough / (i + 1)) * np.cos((i + 2) * t + self.r.uniform(0, tau)) for i in range(3))
        px, py = np.cos(t) * rx * k, np.sin(t) * ry * k
        points = np.stack([x + px * cos(turn) - py * sin(turn), y + px * sin(turn) + py * cos(turn)], 1)
        self.wash(points, colour, thick, second)
        if ink:
            self.pen(np.concatenate([points, points[:3]]) + self.r.normal(0, 0.5, 2), width)
        return points

    def leaf(self, a, b, wide, colour=None, bend=0.12, ink=True, rib=True, thick=0.76, width=0.9):
        a, b = np.asarray(a, float), np.asarray(b, float)
        along = b - a
        size = np.hypot(*along) + 1e-6
        side = np.array([-along[1], along[0]]) / size
        t = np.linspace(0, 1, 18 * self.fine)
        mid = a + along * t[:, None] + side * (np.sin(t * pi) * bend * size)[:, None]
        half = (np.sin(t ** 0.82 * pi) ** 0.9 * wide / 2)[:, None] * side
        shape = np.concatenate([mid + half, (mid - half)[::-1]])
        self.wash(shape, colour or self.green(), thick)
        if ink:
            off = self.r.normal(0, self.loose, 2)
            self.pen(mid + half + off, width); self.pen(mid - half + off, width)
            if rib:
                self.pen(mid[:-3 * self.fine] + off, width * 0.75)
        return mid

    def stem(self, points, width=1.6, colour=None):
        self.pen(points, width, colour or self.green(3), dark=0.9, fade=False)
        self.pen(np.asarray(points, float) + (0.7, 0), 0.6)

    def blade(self, x, y, tall, lean, wide=4, colour=None, ink=0.0):
        t = np.linspace(0, 1, 14)
        mx, my = x + lean * t ** 2, y - tall * t * (1 - 0.12 * abs(lean) / (tall + 1) * t)
        half = wide / 2 * (1 - t) ** 0.7
        self.wash(np.concatenate([np.stack([mx - half, my], 1), np.stack([mx + half, my], 1)[::-1]]), colour or self.green(), 0.74, wobble=0.5, pool=3)
        if self.r.random() < ink:
            self.pen(np.stack([mx + half * 0.7, my], 1), 0.8)

    def save(self, name):
        OUT.mkdir(parents=True, exist_ok=True)
        colour = np.where(self.a[..., None] > 0.004, self.rgb, 0)
        whole = np.concatenate([colour, self.a[..., None]], 2)
        Image.fromarray((np.clip(whole, 0, 1) * 255).round().astype(np.uint8), 'RGBA').save(OUT / f'{name}.webp', quality=58 if self.W > 1000 else 74, alpha_quality=60, method=6)
        print(name, self.W, 'by', self.H, (OUT / f'{name}.webp').stat().st_size // 1024, 'KB')


def length(points):
    return float(np.hypot(*np.diff(np.asarray(points, float), axis=0).T).sum())


def smooth(points, n):
    """The same line through more points, rounded (Catmull-Rom)."""
    p = np.concatenate([points[:1] * 2 - points[1:2], points, points[-1:] * 2 - points[-2:-1]])
    t = np.linspace(0, len(points) - 1 - 1e-6, n)
    i, f = t.astype(int), (t % 1)[:, None]
    a, b, c, d = p[i], p[i + 1], p[i + 2], p[i + 3]
    return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2 + (3 * b - a - 3 * c + d) * f ** 3)


def curve(x, y, tall, lean, n=9):
    t = np.linspace(0, 1, n)
    return np.stack([x + lean * t ** 1.7, y - tall * t], 1)


# ——— What grows ———
def fern(s, x, y, tall, lean=0, pairs=9, colour=None):
    path = smooth(curve(x, y, tall, lean), 60)
    s.stem(path[::6], 1.3)
    c = colour or s.green(3)
    for i in range(pairs):
        f = 0.14 + 0.8 * i / pairs
        at, up = path[int(f * 58)], path[min(59, int(f * 58) + 2)] - path[int(f * 58)]
        a, long = np.arctan2(up[1], up[0]), tall * 0.27 * (1 - f) ** 0.7 + 4
        for side in (-1, 1):
            t = a + side * (1.05 - 0.25 * f)
            s.leaf(at, at + np.array([cos(t), sin(t)]) * long, long * 0.32, c, bend=-0.1 * side, rib=False, width=0.7)


def sprig(s, x, y, tall, lean=0, leaves=7, colour=None, size=0.3, up=0.75):
    path = smooth(curve(x, y, tall, lean), 60)
    s.stem(path[::6], 1.4)
    for i in range(leaves):
        f = 0.2 + 0.72 * i / max(1, leaves - 1)
        at, step = path[int(f * 58)], path[min(59, int(f * 58) + 2)] - path[int(f * 58)]
        a = np.arctan2(step[1], step[0]) + (-1) ** i * up
        long = tall * size * (1.1 - 0.5 * f)
        s.leaf(at, at + np.array([cos(a), sin(a)]) * long, long * 0.42, colour, bend=0.1 * (-1) ** i)
    tip, step = path[-1], path[-1] - path[-5]
    s.leaf(tip, tip + step / np.hypot(*step) * tall * size * 0.6, tall * size * 0.26, colour)


def daisy(s, x, y, tall, lean=0, r=11, colour=None, petals=9, heart=None):
    path = curve(x, y, tall, lean)
    s.stem(path, 1.3)
    s.leaf(path[3], path[3] + (r * 1.4, -r * 0.9), r * 0.6); s.leaf(path[2], path[2] + (-r * 1.3, -r * 0.8), r * 0.55)
    cx, cy = path[-1]
    turn = s.r.uniform(0, 1)
    for i in range(petals):
        a = turn + tau * i / petals
        s.leaf((cx + cos(a) * r * 0.25, cy + sin(a) * r * 0.22), (cx + cos(a) * r, cy + sin(a) * r * 0.86), r * 0.5, colour or s.p['cream'], bend=0, rib=False, width=0.7, thick=0.86)
    s.blob(cx, cy, r * 0.32, r * 0.28, heart or s.p['honey'], width=0.7, thick=0.92)


def poppy(s, x, y, tall, lean=0, r=11, colour=None):
    path = curve(x, y, tall, lean)
    s.stem(path, 1.2)
    s.leaf(path[1], path[1] + (-r * 1.5, -r), r * 0.5); s.leaf(path[2], path[2] + (r * 1.4, -r * 0.8), r * 0.45)
    cx, cy = path[-1]
    c = colour or s.p['red']
    for dx, dy in ((-0.5, -0.12), (0.5, -0.12), (0, 0.18), (0, -0.36)):
        s.blob(cx + dx * r, cy + dy * r, r * 0.66, r * 0.56, c, rough=0.12, thick=0.66, width=0.75)
    s.blob(cx, cy, r * 0.2, r * 0.18, s.p['ink'] if s.p is DAY else s.p['brown'], ink=False, thick=0.85)


def tulip(s, x, y, tall, lean=0, r=10, colour=None):
    path = curve(x, y, tall, lean)
    s.stem(path, 1.6)
    s.leaf(path[0], path[0] + (-r * 1.3, -tall * 0.6), r * 0.75, bend=-0.16); s.leaf(path[0], path[0] + (r * 1.2, -tall * 0.5), r * 0.7, bend=0.16)
    cx, cy = path[-1]
    c = colour or s.p['pink']
    for dx in (-0.42, 0.42, 0):
        s.leaf((cx + dx * r * 0.3, cy + r * 0.6), (cx + dx * r * 1.5, cy - r * 1.25), r * 1.05, c, bend=0.1 * np.sign(-dx), rib=dx == 0, thick=0.72)


def lavender(s, x, y, tall, lean=0, colour=None):
    path = smooth(curve(x, y, tall, lean), 50)
    s.stem(path[::7], 1.0)
    for i in range(11):
        at = path[max(20, 49 - i * 3)]
        s.blob(at[0] + (-1) ** i * 2.3, at[1], 2.9 - 0.04 * i, 2.3, colour or s.p['lilac'], ink=i % 3 == 0, width=0.5, thick=0.8)


def mushroom(s, x, y, r, colour=None):
    c = colour or s.p['terra']
    s.wash([(x - r * 0.24, y - r * 0.9), (x + r * 0.24, y - r * 0.9), (x + r * 0.34, y), (x - r * 0.32, y)], s.p['cream'], 0.9)
    s.pen([(x - r * 0.24, y - r * 0.85), (x - r * 0.2, y - r * 0.4), (x - r * 0.32, y)], 0.9); s.pen([(x + r * 0.24, y - r * 0.85), (x + r * 0.22, y - r * 0.4), (x + r * 0.34, y)], 0.9)
    t = np.linspace(pi, tau, 22)
    cap = np.concatenate([np.stack([x + np.cos(t) * r, y - r * 0.82 + np.sin(t) * r * 0.86], 1), [(x + r * 0.5, y - r * 0.66), (x, y - r * 0.62), (x - r * 0.5, y - r * 0.66)]])
    s.wash(cap, c, 0.86)
    for dx, dy, q in ((-0.45, -1.2, 0.13), (0.1, -1.42, 0.16), (0.52, -1.12, 0.11), (0.02, -1.0, 0.09)):
        s.blob(x + dx * r, y + dy * r, q * r, q * r * 0.8, s.p['cream'], ink=False, thick=0.92)
    s.pen(np.concatenate([cap, cap[:1]]), 1.0)


def bush(s, x, y, r, colour=None):
    for dx, dy, q in ((-0.62, -0.38, 0.5), (0.62, -0.36, 0.5), (-0.22, -0.74, 0.56), (0.32, -0.7, 0.52), (0, -0.34, 0.6)):
        s.blob(x + dx * r, y + dy * r, q * r, q * r * 0.9, colour or s.green(), rough=0.1, thick=0.66, width=0.8)


def fir(s, x, y, tall, colour=None):
    c = colour or s.green(3)
    s.wash([(x - tall * 0.03, y), (x + tall * 0.03, y), (x + tall * 0.025, y - tall * 0.2), (x - tall * 0.025, y - tall * 0.2)], s.p['brown'], 0.85)
    for i in range(4):
        top, wide = y - tall * (0.42 + 0.19 * i), tall * (0.27 - 0.052 * i)
        low = top + tall * 0.27
        tri = [(x, top), (x + wide * 0.55, low - tall * 0.07), (x + wide, low), (x + wide * 0.3, low - tall * 0.02), (x - wide * 0.3, low - tall * 0.02), (x - wide, low), (x - wide * 0.55, low - tall * 0.07)]
        s.wash(tri, c, 0.7); s.pen(tri + tri[:1], 0.9)


def reeds(s, x, y, tall):
    for i in range(3):
        path = curve(x + i * 7, y, tall * (1 - 0.13 * i), s.r.uniform(-5, 7))
        s.stem(path, 1.0)
        cx, cy = path[-1]
        s.blob(cx, cy + 6, 2.6, 8.5, s.p['brown'], width=0.7, thick=0.9)
    s.blade(x - 5, y, tall * 0.85, -14); s.blade(x + 20, y, tall * 0.75, 16)


def water(s, x, y, wide, rows=3):
    for i in range(rows):
        for _ in range(2):
            at, long = x + s.r.uniform(-0.5, 0.35) * wide, wide * s.r.uniform(0.2, 0.5)
            s.pen([(at, y + i * 5), (at + long * 0.5, y + i * 5 - 1), (at + long, y + i * 5 + 0.6)], 1.7, s.p['blue'], dark=0.8)


def grass(s, x0, x1, y, tall, step=5, ink=0.2, ground=None):
    for x in np.arange(x0, x1, step):
        s.blade(x + s.r.normal(0, step * 0.4), (ground(x) if ground else y) + 3, tall * s.r.uniform(0.45, 1.1), s.r.normal(0, tall * 0.28), 3.4 * s.r.uniform(0.7, 1.3), ink=ink)


def snail(s, x, y, r):
    body = [(x - r * 1.5, y), (x - r * 0.9, y - r * 0.42), (x + r * 0.7, y - r * 0.4), (x + r * 1.15, y - r * 1.15), (x + r * 1.6, y - r * 1.2), (x + r * 1.72, y - r * 0.8), (x + r * 1.4, y - r * 0.12), (x + r * 1.1, y)]
    s.wash(smooth(np.array(body + body[:1]), 60), s.p['cream'], 0.92, second=s.p['honey']); s.pen(np.array(body + body[:1]), 1.0)
    s.pen([(x + r * 1.35, y - r * 1.15), (x + r * 1.3, y - r * 1.75)], 0.9); s.pen([(x + r * 1.55, y - r * 1.15), (x + r * 1.72, y - r * 1.7)], 0.9)
    s.blob(x + r * 1.3, y - r * 1.8, r * 0.09, r * 0.09, s.p['ink'], thick=0.95); s.blob(x + r * 1.74, y - r * 1.76, r * 0.09, r * 0.09, s.p['ink'], thick=0.95)
    s.blob(x - r * 0.12, y - r * 0.98, r * 0.92, r * 0.86, s.p['terra'], rough=0.02, thick=0.84)
    t = np.linspace(0, 4.6 * pi, 60)
    s.pen(np.stack([x - r * 0.12 + np.cos(t) * r * 0.82 * (1 - t / 15.5), y - r * 0.96 + np.sin(t) * r * 0.78 * (1 - t / 15.5)], 1), 1.0)


def butterfly(s, x, y, r, turn=0.0, colour=None):
    c = colour or s.p['honey']
    for side in (-1, 1):
        for a, long, wide in ((-0.75, 1.0, 0.72), (0.5, 0.72, 0.56)):
            t = turn + (a if side > 0 else pi - a)
            s.leaf((x, y), (x + cos(t) * r * long, y + sin(t) * r * long), r * wide, c, bend=0.1 * side, rib=False, thick=0.82)
    s.pen([(x - sin(turn) * -r * 0.3, y - r * 0.32), (x, y), (x + sin(turn) * r * 0.3, y + r * 0.42)], 1.7)
    s.pen([(x, y - r * 0.3), (x - r * 0.2, y - r * 0.66)], 0.7); s.pen([(x, y - r * 0.3), (x + r * 0.22, y - r * 0.64)], 0.7)


def pot(s, x, y, r):
    body = [(x - r * 0.72, y - r * 1.1), (x + r * 0.72, y - r * 1.1), (x + r * 0.5, y), (x - r * 0.5, y)]
    s.wash(body, s.p['terra'], 0.86); s.pen(body[1:] + body[:1], 1.0, fade=False)
    rim = [(x - r * 0.88, y - r * 1.42), (x + r * 0.88, y - r * 1.42), (x + r * 0.84, y - r * 1.05), (x - r * 0.84, y - r * 1.05)]
    s.wash(rim, s.p['terra'], 0.94)
    for i in range(4):
        s.pen([rim[i], (np.array(rim[i]) + rim[(i + 1) % 4]) / 2, rim[(i + 1) % 4]], 1.0, fade=False)


def can(s, x, y, r):
    """A watering can, and what comes out of it."""
    c = s.p['blue']
    spout = [(x + r * 0.6, y - r * 0.35), (x + r * 1.62, y - r * 1.36), (x + r * 1.78, y - r * 1.22), (x + r * 0.72, y - r * 0.02)]
    s.wash(spout, c, 0.8); s.pen(spout[:2], 1.0, fade=False); s.pen(spout[2:], 1.0, fade=False)
    rose = [(x + r * 1.42, y - r * 1.56), (x + r * 1.98, y - r * 1.06), (x + r * 1.86, y - r * 0.98), (x + r * 1.36, y - r * 1.42)]
    s.wash(rose, s.p['honey'], 0.92); s.pen(rose + rose[:1], 0.9)
    t = np.linspace(-0.62 * pi, 0.6 * pi, 16)
    s.pen(np.stack([x - r * 0.62 - np.cos(t) * r * 0.62, y - r * 0.62 + np.sin(t) * r * 0.5], 1), 2.2, c, dark=0.9, fade=False)
    s.pen(np.stack([x - r * 0.62 - np.cos(t) * r * 0.7, y - r * 0.62 + np.sin(t) * r * 0.56], 1), 0.9)
    body = [(x - r * 0.62, y - r * 1.08), (x + r * 0.58, y - r * 1.08), (x + r * 0.74, y), (x - r * 0.76, y)]
    s.wash(body, c, 0.88)
    for i in range(4):
        s.pen([body[i], (np.array(body[i]) + body[(i + 1) % 4]) / 2, body[(i + 1) % 4]], 1.1, fade=False)
    s.blob(x - r * 0.02, y - r * 1.08, r * 0.6, r * 0.14, s.p['greens'][3], width=0.9)
    for dx, dy in ((2.02, -0.78), (2.22, -0.5), (1.86, -0.52), (2.06, -0.22), (2.3, -0.12)):
        s.pen([(x + dx * r, y + dy * r), (x + (dx + 0.03) * r, y + (dy + 0.15) * r)], 1.5, c, dark=0.9)


def carrot(s, x, y, r):
    """What is under the ground: a root."""
    for dx, tall in ((-0.7, 1.25), (0.0, 1.55), (0.7, 1.2)):
        fern(s, x + dx * r * 0.16, y - r * 0.05, r * tall, dx * r * 0.8, 6)
    body = [(x - r * 0.42, y), (x, y - r * 0.12), (x + r * 0.42, y), (x + r * 0.3, y + r * 0.75), (x + r * 0.05, y + r * 1.7), (x - r * 0.04, y + r * 1.7), (x - r * 0.28, y + r * 0.75)]
    s.wash(smooth(np.array(body + body[:1]), 50), s.p['honey'] if s.p is NIGHT else '#dd8a3e', 0.92); s.pen(np.array(body + body[:1]), 1.0)
    for f, side in ((0.35, 1), (0.62, -1), (0.9, 1), (1.2, -1)):
        s.pen([(x + side * r * 0.32 * (1 - f * 0.45), y + f * r), (x + side * r * 0.06, y + f * r + 1)], 0.7)


# ——— The pictures ———
def wash_top(night):
    """What hangs over every page: a green wash along the top, and leaves coming down through it."""
    s = Sheet(1600, 150, night, 11, 1.5)
    x = np.linspace(-20, 1620, 70)
    wave = lambda base, size, seed: base + size * (np.sin(x / 210 + seed) + 0.6 * np.sin(x / 97 + seed * 2.1) + 0.35 * np.sin(x / 41 + seed * 3.7))
    for base, size, seed, colour, thick in ((44, 9, 0.4, 1, 0.34), (31, 8, 2.2, 0, 0.42), (17, 6, 4.1, 2, 0.5)):
        s.wash(np.concatenate([[(-20, -30)], np.stack([x, wave(base, size, seed)], 1), [(1620, -30)]]), s.p['wash'][colour], thick, wobble=5, pool=9, soft=1.4)
    for x0, tall, lean, kind in ((34, 96, 20, 0), (78, 66, -8, 1), (132, 112, 14, 0), (196, 58, 12, 1), (268, 74, -14, 0), (352, 44, 8, 1), (520, 50, -10, 0), (640, 34, 6, 1), (905, 40, -8, 0), (1010, 58, 12, 1), (1118, 46, -6, 0), (1240, 70, 10, 0), (1318, 48, -10, 1)):
        path = curve(x0, -8, -tall, lean)
        s.stem(path, 1.2)
        line = smooth(path, 40)
        for i in range(max(4, int(tall / 11))):
            at = line[min(39, int(6 + i * 33 / max(4, int(tall / 11))))]
            a, long = pi / 2 + (-1) ** i * 0.85, (17 if kind == 0 else 12) * s.r.uniform(0.8, 1.1)
            s.leaf(at, at + np.array([cos(a), sin(a)]) * long, long * (0.5 if kind == 0 else 0.62), bend=0.1 * (-1) ** i, width=0.75)
        s.leaf(line[-1], line[-1] + (lean * 0.1, 14), 7, width=0.75)
    return s


def bed(night):
    """The strip under the title: a small bed, with water at both ends."""
    s = Sheet(440, 76, night, 5)
    water(s, 34, 62, 60); water(s, 398, 62, 60)
    y = 66
    s.wash([(70, y), (150, y - 4), (250, y - 3), (372, y), (360, y + 6), (220, y + 7), (84, y + 6)], s.p['brown'], 0.5)
    fern(s, 92, y, 34, -8, 7); daisy(s, 116, y, 36, 3, 9); grass(s, 76, 372, y, 13, 6)
    fir(s, 150, y, 50); mushroom(s, 178, y + 2, 9); poppy(s, 200, y, 34, 4, 9); lavender(s, 217, y, 34, 3); lavender(s, 225, y, 28, 5)
    bush(s, 256, y, 20); tulip(s, 290, y, 34, 2, 8); tulip(s, 303, y, 27, 5, 7, s.p['honey']); snail(s, 326, y + 3, 7.5); fern(s, 352, y, 32, 10, 7)
    grass(s, 80, 368, y + 3, 9, 8, 0.4)
    return s


def meadow(night):
    """Where every page ends: the bottom of the garden, with a pond in it."""
    s = Sheet(1600, 270, night, 23, 1.5)
    x = np.linspace(-20, 1620, 60)
    land = lambda base, size, k: base + size * (np.sin(x / 260 + k) + 0.5 * np.sin(x / 120 + k * 1.7))
    hill = lambda ys, c, thick: s.wash(np.concatenate([np.stack([x, ys], 1), [(1620, 300), (-20, 300)]]), c, thick, wobble=3, pool=8, soft=1)
    far, near = land(168, 14, 0.6), land(212, 9, 2.6)
    hill(far, s.p['wash'][1], 0.34)
    for at, tall in ((60, 84), (110, 112), (158, 78), (1392, 92), (1446, 126), (1500, 88), (1556, 108)):
        fir(s, at, np.interp(at, x, far) + 12, tall)
    for at, r in ((236, 34), (560, 26), (1290, 36), (1040, 24)):
        bush(s, at, np.interp(at, x, far) + 12, r)
    hill(near, s.p['wash'][0], 0.5)
    pond = [(690, 236), (740, 222), (820, 217), (905, 221), (962, 234), (930, 249), (830, 256), (735, 251)]
    s.wash(smooth(np.array(pond + pond[:1], float), 60), s.p['blue'], 0.8, wobble=2)
    s.pen(np.array(pond + pond[:1]), 1.1)
    for at, row in ((780, 233), (850, 240), (884, 229), (812, 247)):
        s.pen([(at - 16, row), (at, row - 1), (at + 18, row + 0.6)], 1.3, s.p['cream'], dark=0.7)
    reeds(s, 694, 238, 74); reeds(s, 938, 240, 62)
    ground = lambda at: float(np.interp(at, x, near)) + 26
    clear = lambda at: not 676 < at < 976
    for at in np.arange(4, 1600, 7.5):
        if clear(at):
            s.blade(at, ground(at) + s.r.uniform(-6, 30), s.r.uniform(18, 46), s.r.normal(0, 10), 4.4, ink=0.25)
    plants = [(fern, 70, 0), (daisy, 118, 0), (daisy, 146, 0), (poppy, 200, 0), (lavender, 236, 0), (lavender, 250, 0), (lavender, 264, 0), (sprig, 316, 0), (tulip, 366, 0), (tulip, 392, 1), (mushroom, 438, 0), (mushroom, 462, 0), (fern, 512, 0), (daisy, 566, 1), (poppy, 610, 0), (sprig, 650, 0),
              (tulip, 1004, 0), (fern, 1056, 0), (poppy, 1106, 0), (poppy, 1134, 0), (daisy, 1182, 0), (lavender, 1226, 0), (lavender, 1240, 0), (sprig, 1290, 0), (mushroom, 1336, 0), (daisy, 1384, 1), (tulip, 1430, 1), (fern, 1486, 0), (poppy, 1534, 0), (daisy, 1570, 0)]
    for kind, at, other in plants:
        y, lean, k = ground(at) + s.r.uniform(6, 24), s.r.uniform(-10, 10), s.r.uniform(0.85, 1.2)
        if kind is mushroom: kind(s, at, y, 15 * k)
        elif kind is fern: kind(s, at, y, 78 * k, lean * 1.6, 10)
        elif kind is sprig: kind(s, at, y, 74 * k, lean, 8)
        elif kind is lavender: kind(s, at, y, 62 * k, lean)
        else: kind(s, at, y, 60 * k, lean, 14 * k, [None, s.p['pink'] if kind is daisy else s.p['honey']][other])
    for at in np.arange(0, 1600, 9):
        if clear(at) or at % 27 < 9:
            s.blade(at, 274, s.r.uniform(14, 34), s.r.normal(0, 9), 4.6, ink=0.4)
    snail(s, 1016, 256, 11)
    butterfly(s, 410, 92, 13, 0.3); butterfly(s, 1180, 70, 11, -0.35, s.p['pink'])
    return s


def small(paint, w=88, h=88):
    def make(night):
        s = Sheet(w, h, night, 3)
        paint(s)
        return s
    return make


def cover(which):
    """What stands in for a drawing that is not made yet: four beds, one of them for each note."""
    def make(night):
        s = Sheet(560, 240, night, 40 + which)
        y = 212
        s.wash([(24, y - 2), (180, y - 9), (390, y - 7), (538, y - 1), (520, y + 12), (280, y + 16), (40, y + 12)], s.p['brown'], 0.4, wobble=3)
        rows = [
            [(fern, 70, 128, -24), (sprig, 128, 150, 8), (lavender, 176, 104, -6), (lavender, 192, 120, 4), (lavender, 208, 98, 10), (tulip, 256, 122, 0), (daisy, 306, 140, 8), (mushroom, 352, 24, 0), (mushroom, 386, 16, 0), (fern, 432, 118, 14), (poppy, 484, 116, 8)],
            [(poppy, 66, 118, -10), (poppy, 104, 146, 4), (fern, 152, 132, -8), (daisy, 206, 118, 0), (sprig, 262, 164, -8), (tulip, 318, 112, 4), (tulip, 350, 92, 10), (lavender, 398, 122, 0), (lavender, 414, 102, 8), (fern, 462, 124, 20), (mushroom, 512, 18, 0)],
            [(sprig, 64, 128, -14), (daisy, 116, 148, -4), (daisy, 152, 108, 8), (mushroom, 196, 26, 0), (fern, 244, 152, 0), (lavender, 296, 110, -4), (poppy, 338, 138, 6), (tulip, 388, 118, 0), (sprig, 440, 136, 12), (daisy, 496, 104, 6)],
            [(fern, 66, 118, -18), (tulip, 114, 104, -4), (tulip, 146, 132, 2), (sprig, 200, 156, 0), (mushroom, 244, 20, 0), (poppy, 286, 122, -4), (lavender, 332, 128, 0), (lavender, 348, 108, 6), (daisy, 396, 144, 6), (fern, 450, 130, 16), (mushroom, 500, 22, 0)],
        ][which]
        for kind, at, tall, lean in rows:
            if kind is mushroom: kind(s, at, y + 2, tall)
            elif kind in (fern, sprig, lavender): kind(s, at, y, tall, lean)
            else: kind(s, at, y, tall, lean, 19)
        grass(s, 36, 526, y, 22, 7, 0.3); grass(s, 40, 520, y + 6, 12, 9, 0.4)
        [lambda: butterfly(s, 232, 62, 15, 0.3), lambda: snail(s, 238, y + 6, 11), lambda: butterfly(s, 292, 44, 14, -0.3, s.p['pink']), lambda: butterfly(s, 340, 52, 14, 0.2)][which]()
        return s
    return make


PICTURES = {
    'top': wash_top, 'bed': bed, 'meadow': meadow,
    'can': small(lambda s: can(s, 33, 72, 25)),
    'pot': small(lambda s: (sprig(s, 44, 50, 40, 3, 5, size=0.42), pot(s, 44, 80, 21))),
    'root': small(lambda s: carrot(s, 44, 42, 23)),
    'fir': small(lambda s: (fir(s, 44, 80, 74), grass(s, 24, 66, 80, 10, 5))),
    'mushroom': small(lambda s: (mushroom(s, 36, 78, 25), mushroom(s, 66, 80, 13, s.p['honey']), grass(s, 16, 78, 80, 9, 6))),
    'tulip': small(lambda s: (tulip(s, 36, 80, 56, -4, 14), tulip(s, 58, 80, 40, 5, 11, s.p['honey']))),
    'snail': small(lambda s: (snail(s, 40, 74, 20), grass(s, 8, 82, 78, 9, 7))),
    'butterfly': small(lambda s: butterfly(s, 44, 48, 34, 0.25)),
    **{f'cover-{i + 1}': cover(i) for i in range(4)},
}

if __name__ == '__main__':
    for name in sys.argv[1:] or PICTURES:
        for night in (False, True):
            PICTURES[name](night).save(name + ('-night' if night else ''))
