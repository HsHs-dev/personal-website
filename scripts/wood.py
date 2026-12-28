"""The Library's wood: a grey tile of oak boards, the same at its left and right and its top and bottom, so that it
repeats without a seam. shelf.css gives it its colour, by day and by night. Made here and not photographed.

    python3 scripts/wood.py        (needs numpy, scipy and Pillow)
"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

W, H, BOARDS = 640, 640, 4
rng = np.random.default_rng(7)


def noise(sy, sx):
    """Soft noise that goes on round the edges, stretched by so much up and across."""
    n = gaussian_filter(rng.standard_normal((H, W)), (sy, sx), mode='wrap')
    return (n - n.mean()) / n.std()


y, x = np.mgrid[0:H, 0:W].astype(float)
wide = W // BOARDS
board = (x // wide).astype(int)
out = np.zeros((H, W))
for b in range(BOARDS):
    # The year rings, seen on the flat of a board: lines that run up it and wander, wider apart in its middle.
    wander = noise(120, 26) * 10 + noise(38, 12) * 2.2
    across = (x - b * wide - wide * (0.35 + 0.3 * rng.random())) + wander
    rings = np.sin(np.sign(across) * np.abs(across) ** 0.82 * 0.95)
    fine = noise(46, 0.7) * 0.5 + noise(16, 0.5) * 0.28
    face = rings * 0.34 + fine + noise(90, 34) * 0.5 + rng.normal(0, 0.5)
    out = np.where(board == b, face, out)
grey = 214 + out * 9.5
# Pores: short dark strokes along the grain.
pores = map_coordinates(noise(7, 0.45), [y, x], order=1, mode='grid-wrap')
grey -= np.clip(pores - 1.7, 0, 1.4) * 16
# Where two boards meet: a dark line and a worn edge beside it.
edge = np.minimum(x % wide, wide - x % wide)
grey -= 62 * np.exp(-(edge / 0.9) ** 2)
grey += 7 * np.exp(-((x % wide - 2.6) / 1.2) ** 2)
Image.fromarray(np.clip(grey, 90, 250).astype(np.uint8)).convert('RGB').save('public/hall/oak.webp', quality=62, method=6)
