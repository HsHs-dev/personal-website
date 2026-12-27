"""The Garden's still water: public/audio/garden-water.{webm,m4a}.

A few low notes of one chord, made here out of plain waves, that swell and sink each in its own time, in a long soft room.
Under them, very faint, a breath of real air:
  leaves.ogg  "Wind in the Trees" by Joseph Sardin, CC0       https://bigsoundbank.com/forest-wind-in-the-trees-s0904.html

  python3 scripts/garden-sounds.py <folder with leaves.ogg>      (needs numpy and ffmpeg)

It goes round for ever: every wave, swell and echo fits a whole number of times into the 64 seconds. The file runs half a
second past both ends of that round, so whatever a codec adds in front, the player can turn anywhere (src/site/sound.ts).
"""
import pathlib, subprocess, sys
import numpy as np

RATE, ROUND, MARGIN = 48000, 64, 0.5
n, t = ROUND * RATE, np.arange(ROUND * RATE) / RATE
dice = np.random.default_rng(7)
out = pathlib.Path(__file__).resolve().parent.parent / 'public/audio/garden-water'
whole = lambda hertz: round(hertz * ROUND) / ROUND
level = lambda x: x / np.sqrt((x ** 2).mean())

def shape(x, points):
    """Colours a sound: gain in dB at some frequencies, straight lines (over octaves) between them."""
    f = np.maximum(np.fft.rfftfreq(len(x), 1 / RATE), 1)
    gain = 10 ** (np.interp(np.log2(f), np.log2([p[0] for p in points]), [p[1] for p in points]) / 20)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * gain[:, None], len(x), axis=0)

def room(x, seconds):
    """A long soft room, different left and right. Its echo goes on over the turn of the round."""
    m = np.arange(int(seconds * RATE)) / RATE
    echo = dice.standard_normal((len(m), 2)) * (np.exp(-m * 6.9 / seconds) * np.minimum(m / 0.12, 1))[:, None]
    echo = shape(echo, [(80, -20), (200, 0), (1400, 0), (5600, -30), (20000, -60)])
    echo = np.concatenate([echo / np.sqrt((echo ** 2).sum(0)), np.zeros((n - len(m), 2))])
    return 0.3 * x + np.fft.irfft(np.fft.rfft(x, axis=0) * np.fft.rfft(echo, axis=0), n, axis=0)

# The chord, over a low D: how far above it, how loud, how many times it swells in a round, and when.
NOTES = [(1, 0.9, 2, 0), (1.5, 0.8, 3, 0.31), (2, 0.75, 3, 0.72), (2.25, 0.4, 5, 0.12), (2.5, 0.42, 4, 0.55), (3, 0.38, 5, 0.83), (3.75, 0.13, 3, 0.4)]
notes = np.zeros((n, 2))
for above, loud, times, when in NOTES:
    swell = (0.5 - 0.5 * np.cos(2 * np.pi * (times * t / ROUND + when))) ** 1.6 * loud
    for side in (0, 1):
        # Three voices a hair apart, so it moves like water and not like an organ.
        for apart, share in ((-0.12, 0.6), (0, 0.8), (0.14, 0.6)):
            f, start = whole(146.83 * above + apart * (1 if side else -1) * (1 + above * 0.3)), dice.uniform(0, 2 * np.pi)
            notes[:, side] += swell * share * (np.sin(2 * np.pi * f * t + start) + 0.16 * np.sin(4 * np.pi * f * t + start * 2) + 0.05 * np.sin(6 * np.pi * f * t))

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(pathlib.Path(sys.argv[1]) / 'leaves.ogg'), '-ar', str(RATE), '-ac', '2', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
wind = np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)[56 * RATE:]
turn = 6 * RATE; over = np.linspace(0, np.pi / 2, turn)[:, None]
air = wind[:n].copy(); air[:turn] = wind[:turn] * np.sin(over) + wind[n:n + turn] * np.cos(over)
air = shape(air, [(60, -26), (110, -4), (180, 0), (330, 0), (600, -9), (1200, -24), (2400, -42), (20000, -90)]) * (0.4 + 0.6 * (0.5 - 0.5 * np.cos(2 * np.pi * 4 * t / ROUND)))[:, None]

water = level(room(notes, 7)) + 0.35 * level(air)
water *= 0.05 / np.sqrt((water ** 2).mean())
said = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-af', 'ebur128', '-f', 'null', '-'], input=water.astype(np.float32).tobytes(), capture_output=True, check=True).stderr.decode()
loud = float(said[said.rindex('Integrated'):].split('I:')[1].split()[0])
water *= 10 ** ((-26 - loud) / 20)
print(f'{ROUND}s at -26 LUFS, peak {20 * np.log10(np.abs(water).max()):.1f} dB, step at the turn {np.abs(water[0] - water[-1]).max():.5f}')
m = int(MARGIN * RATE)
for ending, codec in (('webm', ['-c:a', 'libopus', '-b:a', '48k', '-frame_duration', '60']), ('m4a', ['-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart'])):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', *codec, '-fflags', '+bitexact', f'{out}.{ending}'], input=np.concatenate([water[-m:], water, water[:m]]).astype(np.float32).tobytes(), check=True)
