"""Turns the renders of scripts/work-shots.py into the pictures the Work room loads (public/work), and
writes where things are in them (src/site/work/shots.json). Run: python3 scripts/work-shots-pack.py <folder of renders>
Needs opencv-python."""
import json, sys, glob, os
import cv2, numpy as np

SRC = sys.argv[1].rstrip('/') + '/'
OUT = 'public/work/'
os.makedirs(OUT, exist_ok=True)
# The panel each keypad photo lies on: a lit key is flattened onto it, so what it covers is really covered.
STAGE = {'day': (0xf5, 0xf5, 0xf7), 'night': (0x0b, 0x0b, 0x0d)}
Q = 88
shots = {}

def save(name, image, quality=Q): cv2.imwrite(OUT + name + '.webp', image, [cv2.IMWRITE_WEBP_QUALITY, quality])

def feather(image, margins):
    """The shadows fade to nothing over the empty margin round the object, so the picture's edge never shows."""
    h, w = image.shape[:2]; left, top, right, bottom = margins
    def ramp(length, start, end):
        i = np.arange(length); t = np.clip(np.minimum(i / max(1, start), (length - 1 - i) / max(1, end)), 0, 1); return t * t * (3 - 2 * t)
    mask = np.outer(ramp(h, top, bottom), ramp(w, left, right))
    image[..., 3] = (image[..., 3] * mask).astype('uint8'); return image

def box(names, pad):
    """The part of the frame with anything in it, the same for the day and the night photo."""
    alpha = np.max([cv2.imread(SRC + n + '.png', -1)[..., 3] for n in names], axis=0); h, w = alpha.shape
    solid = alpha > 150; ys, xs = np.where(solid.any(1))[0], np.where(solid.any(0))[0]
    x0, x1 = max(0, xs[0] - pad), min(w, xs[-1] + pad); y0, y1 = max(0, ys[0] - pad), min(h, ys[-1] + pad)
    return (x0, y0, (x1 - x0) // 2 * 2, (y1 - y0) // 2 * 2), (xs[0] - x0, ys[0] - y0, x1 - xs[-1], y1 - ys[-1])

for name, pad in (('family', 90), ('memory', 150), ('brutal', 220), ('server', 90), ('gitlet', 90), ('gallery', 90), ('types', 110)):
    files = [n for n in (name, name + '-day', name + '-night') if os.path.exists(SRC + n + '.png')]
    if not files: continue
    (x, y, w, h), margins = box(files, pad); frame = cv2.imread(SRC + files[0] + '.png', -1).shape
    shots[name] = {'size': [int(w), int(h)]}
    for n in files:
        image = feather(cv2.imread(SRC + n + '.png', -1)[y:y+h, x:x+w].copy(), margins)
        save(n, image); save(n + '-small', cv2.resize(image, (w // 2, h // 2), interpolation=cv2.INTER_AREA))
    fit = lambda px, py: [round((px * frame[1] - x) / w, 4), round((py * frame[0] - y) / h, 4)]
    if name == 'family':
        spots = json.load(open(SRC + 'family-spots.json'))
        shots[name]['spots'] = {k: [*fit(a, b), round(c * frame[1] / w, 4), round(d * frame[0] / h, 4)] for k, (a, b, c, d) in spots.items()}
    if name == 'memory':
        shots[name]['keys'] = [[fit(*p) for p in quad] for quad in json.load(open(SRC + 'memory-keys.json'))]
        boxes = json.load(open(SRC + 'memory-lit.json')); shots[name]['lit'] = []
        for i in range(9):
            a, b, c, d = boxes[str(i)]
            shots[name]['lit'].append([*fit(a, b), round(c * frame[1] / w, 4), round(d * frame[0] / h, 4)])
            for light, ground in STAGE.items():
                file = f'{SRC}memory-{light}-lit-{i}.png'
                if not os.path.exists(file): continue
                image = cv2.imread(file, -1); hh, ww = image.shape[:2]; alpha = image[..., 3:] / 255
                flat = image[..., :3] * alpha + np.array(ground[::-1]) * (1 - alpha)
                yy, xx = np.mgrid[0:hh, 0:ww]; far = np.hypot((xx / ww - .5) * 2, (yy / hh - .5) * 2)
                mask = np.clip((1 - far) / .4, 0, 1); mask = mask * mask * (3 - 2 * mask) * 255
                save(f'memory-{light}-lit-{i}', np.dstack([flat, mask]).astype('uint8'), 82)
json.dump(shots, open('src/site/work/shots.json', 'w'), separators=(',', ':'))
print({k: v['size'] for k, v in shots.items()})
