# The paper of the hall's newspaper, made out of noise: a tile of fibres (public/hall/newsprint.webp), and the light
# on a sheet that has been handled and folded (public/hall/creases.webp; middle grey is flat paper).
#   python3 scripts/newsprint.py      (needs numpy and Pillow)
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

rng = np.random.default_rng(7)

def smooth(shape, by, seed):
    """Noise blurred by so many pixels, whose edges meet."""
    f = np.fft.fft2(np.random.default_rng(seed).normal(size=shape))
    y, x = np.fft.fftfreq(shape[0])[:, None], np.fft.fftfreq(shape[1])[None]
    out = np.fft.ifft2(f * np.exp(-2 * (np.pi * by) ** 2 * (x ** 2 + y ** 2))).real
    return out / out.std()

N = 384
tile = 236 + smooth((N, N), 0.7, 1) * 3.4 + smooth((N, N), 4, 2) * 2.4 + smooth((N, N), 18, 3) * 2.2
sheet = Image.new('L', (N * 3, N * 3), 0)
pen = ImageDraw.Draw(sheet)
for _ in range(700):
    x, y, turn, bend = rng.uniform(0, N), rng.uniform(0, N), rng.uniform(0, 6.3), rng.normal(0, 0.06)
    line = [(x, y)]
    for _ in range(int(rng.uniform(4, 18))):
        turn += bend
        line.append((line[-1][0] + np.cos(turn), line[-1][1] + np.sin(turn)))
    for dx in (0, N, 2 * N):
        for dy in (0, N, 2 * N):
            pen.line([(a + dx, b + dy) for a, b in line], fill=int(rng.uniform(16, 60)))
fibres = np.asarray(sheet.filter(ImageFilter.GaussianBlur(0.5)))[N:2 * N, N:2 * N].astype(float)
tile -= fibres * 0.4 * np.where(smooth((N, N), 8, 5) > -0.6, 1, -0.6)
Image.fromarray(np.clip(tile, 0, 255).astype('uint8')).convert('RGB').save('public/hall/newsprint.webp', quality=88)

W, H = 900, 630
yy, xx = np.mgrid[0:H, 0:W].astype(float)
high = smooth((H, W), 60, 11) * 7
for _ in range(22):  # soft folds, here and there
    a, px, py, long = rng.uniform(0, np.pi), rng.uniform(0, W), rng.uniform(0, H), rng.uniform(80, 300)
    across, along = (xx - px) * np.cos(a) + (yy - py) * np.sin(a), (yy - py) * np.cos(a) - (xx - px) * np.sin(a)
    high += rng.normal(0, 1) * 2.4 * np.exp(-np.abs(across) / 26) * np.exp(-(along / long) ** 2)
high -= 4.2 * np.exp(-np.abs(xx - W / 2 - 3 * np.sin(yy / 90)) / 14)  # folded down the middle once, for the postman
dy, dx = np.gradient(high)
light = -(dx * 0.8 + dy * 0.6) * 130
light = np.asarray(Image.fromarray(np.clip(128 + light - light.mean(), 20, 236).astype('uint8')).filter(ImageFilter.GaussianBlur(1.4)))
Image.fromarray(light).convert('RGB').save('public/hall/creases.webp', quality=76)
