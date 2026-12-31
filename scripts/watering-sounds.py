"""The sounds of the watering can at the end of a note: public/audio/watering.{webm,m4a} and src/site/garden/watering-sprite.json.

Three real recordings, all CC0, as they are in the ESC-50 collection (https://github.com/karolpiczak/ESC-50, folder audio):
  3-157487-A-10.wav  rain_near_smooth by loopbasedmusic       https://freesound.org/people/loopbasedmusic/sounds/157487/
  2-117625-A-10.wav  rain on canvas by soundmary              https://freesound.org/people/soundmary/sounds/117625/
  5-205589-A-17.wav  WATER_INTO_GLASS_CLOSE_01 by justingregoire  https://freesound.org/people/justingregoire/sounds/205589/

  python3 scripts/watering-sounds.py <folder with them>      (needs numpy, scipy and ffmpeg)

What a rose throws is rain, so the pour is rain and not a tap. There are two: `earth`, dark and dull, and `leaves`, drier
and brighter; sound.ts goes from one to the other as the plant grows. Both go round without a seam. The small ones (the can
lifted with water in it, the last drops, the can put down, the meter's wheel, a butterfly) have no note to them: a note
rings, and a thing that rings is noticed. All are equally loud here; how loud they are in the Garden is in sound.ts.
"""
import json
import pathlib
import subprocess
import sys

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = pathlib.Path(__file__).resolve().parent.parent
RATE, ROUND, MARGIN, LEVEL = 48000, 3.6, 0.3, 10 ** (-24 / 20)
dice = np.random.default_rng(11)


def recording(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(pathlib.Path(sys.argv[1]) / name), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).astype(float)
    return x / np.sqrt((x ** 2).mean())


def band(x, low, high, steep=2):
    return sosfilt(butter(2, low, 'highpass', fs=RATE, output='sos'), sosfilt(butter(steep, high, 'lowpass', fs=RATE, output='sos'), x))


def slower(x, speed):
    return np.interp(np.arange(0, len(x) - 1, speed), np.arange(len(x)), x)


def even(x, part=0.6, seconds=0.25):
    """Takes the gusts out: they are weather, and this is a hand with a can."""
    n = int(seconds * RATE)
    loud = np.sqrt(np.convolve(np.pad(x ** 2, n // 2, 'reflect'), np.ones(n) / n, 'same')[n // 2:n // 2 + len(x)]) + 1e-9
    return x / (loud / loud.mean()) ** part


def around(x, start):
    """A round without a seam, with a little of itself before and after (codecs add silence at a file's ends)."""
    n, turn, m = int(ROUND * RATE), int(0.7 * RATE), int(MARGIN * RATE)
    piece, over = x[int(start * RATE):][:n + turn], np.linspace(0, np.pi / 2, turn)
    whole = piece[:n].copy()
    whole[:turn] = piece[:turn] * np.sin(over) + piece[n:] * np.cos(over)
    return np.concatenate([whole[-m:], whole, whole[:m]])


t = lambda seconds: np.arange(int(seconds * RATE)) / RATE
swell = lambda x, up, down: x * np.sin(np.clip(np.arange(len(x)) / RATE / up, 0, 1) * np.pi / 2) ** 2 * np.sin(np.clip((len(x) - np.arange(len(x))) / RATE / down, 0, 1) * np.pi / 2) ** 2
hiss = lambda seconds: dice.standard_normal(int(seconds * RATE))


def thud(low, long, seconds=0.3):
    """Something soft and heavy on earth: the pitch falls as it goes, so there is none."""
    s = t(seconds)
    return np.sin(2 * np.pi * np.cumsum(low * (1 + 0.8 * np.exp(-s / 0.012))) / RATE) * np.exp(-s / long)


def pats(times):
    """The last drops, one by one, into wet soil."""
    out = np.zeros(int((times[-1][0] + 0.3) * RATE))
    for at, share in times:
        one = 0.8 * thud(dice.uniform(150, 210), 0.014, 0.12) + 0.5 * band(hiss(0.12), 300, 1500) * np.exp(-t(0.12) / 0.006)
        i = int(at * RATE)
        out[i:i + len(one)] += one * share
    return out


rain, canvas, pour = recording('3-157487-A-10.wav'), recording('2-117625-A-10.wav'), recording('5-205589-A-17.wav')
n = min(len(rain), len(canvas))
gurgle = np.tile(slower(band(pour[int(1.6 * RATE):int(3.9 * RATE)], 200, 900), 0.6), 4)[:n]
earth = even(0.75 * band(rain, 130, 1100)[:n] + 0.7 * band(canvas, 260, 1300)[:n] + 0.22 * gurgle)
leaves = even(0.3 * band(rain, 200, 1400)[:n] + 1.0 * band(canvas, 480, 2700)[:n] + 0.14 * gurgle)
water = slower(band(pour[int(1.8 * RATE):int(2.6 * RATE)], 160, 900), 0.5)
slosh = water[:int(0.62 * RATE)] * (0.35 + 0.65 * np.sin(np.pi * np.clip(t(0.62) / 0.3, 0, 2)) ** 2)
wings = np.zeros(int(2.5 * RATE))
for i in range(13):
    puff, at = swell(band(hiss(0.13), 120, 620), 0.05, 0.07), int(i * 0.19 * RATE)
    wings[at:at + len(puff)] += puff * (0.3 + 0.7 * np.sin(np.pi * (i + 1) / 14))
down = thud(92, 0.034) + 0.3 * band(hiss(0.3), 120, 700) * np.exp(-t(0.3) / 0.012)
down[int(0.05 * RATE):] += 0.16 * swell(water[:len(down) - int(0.05 * RATE)], 0.04, 0.2)
tick = lambda high: band(hiss(0.05), 500, high) * np.exp(-t(0.05) / 0.0035) + 0.5 * thud(230, 0.005, 0.05)

parts, sprite, at = [], {}, 0.0
for name, x in {'earth': around(earth, 0.6), 'leaves': around(leaves, 0.6), 'lift': swell(slosh, 0.06, 0.3), 'last1': pats([(0, 1), (0.17, 0.7), (0.46, 0.45)]), 'last2': pats([(0, 0.8), (0.24, 1), (0.41, 0.35)]), 'down': down, 'tick1': tick(1700), 'tick2': tick(1400), 'wings': wings}.items():
    x = x - x.mean()
    loudest = np.sqrt(np.convolve(x ** 2, np.ones(4800) / 4800, 'same').max())
    x = np.tanh(x / loudest * LEVEL * 1.0) if name in ('earth', 'leaves') else x / loudest * LEVEL
    peak = np.abs(x).max()
    if peak > 0.8:
        x *= 0.8 / peak
    inside = MARGIN if name in ('earth', 'leaves') else 0
    sprite[name] = [round((at + inside) * 1000), round((ROUND if inside else len(x) / RATE) * 1000)]
    parts += [x, np.zeros(int(0.35 * RATE))]
    at += len(x) / RATE + 0.35
    spectrum = np.abs(np.fft.rfft(x)) ** 2
    print(f'{name:7} peak {20 * np.log10(np.abs(x).max()):6.1f} dB, middle {np.interp(0.5, np.cumsum(spectrum) / spectrum.sum(), np.fft.rfftfreq(len(x), 1 / RATE)):5.0f} Hz')
whole = np.concatenate(parts)
for ending, codec in (('webm', ['-c:a', 'libopus', '-b:a', '56k']), ('m4a', ['-c:a', 'aac', '-b:a', '72k', '-movflags', '+faststart'])):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', *codec, str(ROOT / f'public/audio/watering.{ending}')], input=whole.astype(np.float32).tobytes(), check=True)
(ROOT / 'src/site/garden/watering-sprite.json').write_text(json.dumps(sprite) + '\n')
