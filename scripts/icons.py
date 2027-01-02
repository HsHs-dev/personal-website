"""
The site's icons: my face, for browser tabs, phones and installed apps. Everything is made from public/brand/mark.svg,
where the portrait is drawn with squares (134 by 162 of them), so a large icon is that many squares made larger by a
whole number, and is as sharp as the screen it is on. A tab's icon is smaller than the portrait: there the dark lines
(glasses, brows, beard) are given more weight than the skin, so that they stay, and the smallest has its eyes by hand.

python3 scripts/icons.py            writes public/favicon*, icon-*, apple-touch-icon.png
python3 scripts/icons.py 4096 x.png writes the face alone that high, for anywhere else
"""
import io, re, struct, sys
import numpy as np
from PIL import Image, ImageFilter

BEHIND = '#f7efe2'  # an iPhone and Android fill what is see-through themselves, so there it stands on plain paper
TABS = {16: (3, 80), 20: (2, 70), 24: (2, 60), 32: (1.5, 60), 40: (1.2, 50), 48: (1, 40), 64: (0.5, 30), 96: (0.3, 20), 192: (0, 0)}
rgb = lambda h: tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def portrait():
    svg = open('public/brand/mark.svg').read()
    left, top, width, height = (int(n) for n in re.search(r'viewBox="([^"]+)"', svg).group(1).split())
    grid = np.zeros((height, width, 4), 'uint8')
    for fill, path in re.findall(r'<path fill="(#\w+)" d="([^"]+)"', svg):
        for x, y, w, h in (map(int, one) for one in re.findall(r'M(-?\d+) (-?\d+)h(\d+)v(\d+)', path)):
            grid[y - top:y - top + h, x - left:x - left + w] = (*rgb(fill), 255)
    face = Image.fromarray(grid, 'RGBA')
    return np.array(face.crop(face.getbbox()))

FACE = portrait()

def times(n): return Image.fromarray(FACE.repeat(n, 0).repeat(n, 1), 'RGBA')

def small(size, dark, sharp):
    """The face, size pixels high: each pixel is the squares under it, the dark ones counting for more."""
    a = FACE.astype(float); light = a[..., :3] @ [.3, .59, .11]
    if size < 96:  # the hair a little lighter, or it is gone on a dark tab
        hair = (light > 28) & (light < 110) & (np.ptp(a[..., :3], -1) < 34) & (np.arange(len(a))[:, None] < 95)
        a[hair, :3] = a[hair, :3] * 1.2 + 10
    a = (a / 255).repeat(12, 0).repeat(12, 1); high, wide = a.shape[:2]; width = round(wide * size / high)
    at = ((np.arange(high) * size // high)[:, None], (np.arange(wide) * width // wide)[None, :])
    weight = a[..., 3] * (1 + dark * (1 - a[..., :3] @ [.3, .59, .11]) ** 2)
    def add(what): out = np.zeros((size, width)); np.add.at(out, at, what); return out
    total = np.maximum(add(weight), 1e-6)
    out = np.stack([add(a[..., c] * weight) / total for c in range(3)] + [add(a[..., 3]) / add(np.ones((high, wide)))], -1)
    face = Image.fromarray((out.clip(0, 1) * 255).round().astype('uint8'), 'RGBA')
    if sharp: crisp = face.convert('RGB').filter(ImageFilter.UnsharpMask(1, sharp, 0)); crisp.putalpha(face.getchannel('A')); face = crisp
    if size == 16:
        ink = dict(K='#170d0b', S='#f7a97d', L='#ffcaa6', D='#d98258')
        for y, row in enumerate(('.SSSSSSSSSSS.', '.KKKKKSKKKKK.', '.KLKLKKKLKLK.', '.DKKKDSDKKKD.')):
            for x, c in enumerate(row):
                if c != '.': face.putpixel((x, 6 + y), (*rgb(ink[c]), 255))
    return face

def on(size, face, behind=None):
    sheet = Image.new('RGBA', (size, size), (*rgb(behind), 255) if behind else (0, 0, 0, 0))
    sheet.alpha_composite(face, ((size - face.width) // 2, (size - face.height) // 2))
    return sheet.convert('RGB') if behind else sheet

def png(image): out = io.BytesIO(); image.save(out, 'PNG', optimize=True); return out.getvalue()
def write(name, data): open('public/' + name, 'wb').write(data); print(name, len(data))

if len(sys.argv) > 1:
    size = int(sys.argv[1]); on(size, times(size // len(FACE))).save(sys.argv[2], optimize=True); sys.exit()
tab = {size: on(size, small(size, *how)) for size, how in TABS.items()}
for size in (16, 32, 48, 96): write(f'favicon-{size}.png', png(tab[size]))
inside = [(size, png(tab[size])) for size in (16, 20, 24, 32, 40, 48, 64)]; ico = struct.pack('<HHH', 0, 1, len(inside)); start = 6 + 16 * len(inside)
for size, data in inside: ico += struct.pack('<BBBBHHII', size, size, 0, 0, 1, 32, len(data), start); start += len(data)
write('favicon.ico', ico + b''.join(data for _, data in inside))
write('icon-192.png', png(tab[192])); write('icon-512.png', png(on(512, times(3)))); write('icon-1024.png', png(on(1024, times(6))))
write('apple-touch-icon.png', png(on(180, times(1), BEHIND)))
# Android cuts its own shape out of this one: what is in the middle four fifths is always seen.
write('icon-maskable-1024.png', png(on(1024, times(5), BEHIND))); write('icon-maskable-512.png', png(on(1024, times(5), BEHIND).resize((512, 512), Image.BOX)))
