"""The Garden's air: public/audio/garden-{stream,leaves,birds}.{webm,m4a} and src/site/garden/air.json.

Recordings, all CC0:
  stream.ogg  "Relaxing River Sound" by IceVFX                             https://freesound.org/s/722875/
  birds.ogg   "Forest quiet atmosphere with some birds" by Felix Blume     https://freesound.org/s/414098/
  (both as looped by https://github.com/funcoder/omarchy-ambient, sounds/)
  leaves.ogg  "Wind in the Trees" by Joseph Sardin                         https://bigsoundbank.com/forest-wind-in-the-trees-s0904.html

  python3 scripts/garden-sounds.py <folder with the three>      (needs numpy, scipy and ffmpeg)

The two beds are made to go round for ever: their end is laid over their beginning, and each file runs a little past both ends
of the round, so that whatever a codec adds in front, the player can turn anywhere (src/site/garden/air.ts).
"""
import hashlib, json, pathlib, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfiltfilt

RATE, MARGIN, OVERLAP = 48000, 0.5, 5.0
src, root = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent

def read(name, start, seconds):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(src / name), '-af', f'atrim={start}:{start + seconds}', '-ar', str(RATE), '-ac', '2', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float64)

def shape(x, points):
    """Colours a sound: gain in dB at some frequencies, straight lines (over octaves) between them. No delay, no ringing."""
    n = len(x); f = np.maximum(np.fft.rfftfreq(n, 1 / RATE), 1)
    gain = 10 ** (np.interp(np.log2(f), np.log2([p[0] for p in points]), [p[1] for p in points]) / 20)
    return np.fft.irfft(np.fft.rfft(x, axis=0) * gain[:, None], n, axis=0)

def loud(x, to):
    """To a loudness in LUFS, as ffmpeg measures it."""
    out = subprocess.run(['ffmpeg', '-hide_banner', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-af', 'loudnorm=print_format=json', '-f', 'null', '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stderr.decode()
    return x * 10 ** ((to - float(json.loads(out[out.rindex('{'):out.rindex('}') + 1])['input_i'])) / 20)

def round_(x, seconds):
    """`seconds` of it that go round: the overlap after the end fades out over the beginning (equal power, for sounds unlike each other)."""
    n, o, m = int(seconds * RATE), int(OVERLAP * RATE), int(MARGIN * RATE)
    t = np.linspace(0, np.pi / 2, o)[:, None]
    ring = x[:n].copy(); ring[:o] = x[:o] * np.sin(t) + x[n:n + o] * np.cos(t)
    return np.concatenate([ring[-m:], ring, ring[:m]])

def save(name, x, webm, m4a):
    print(f'{name}: {len(x) / RATE:.1f}s, peak {20 * np.log10(np.abs(x).max()):.1f} dB')
    for ending, codec in (('webm', ['-c:a', 'libopus', '-b:a', webm, '-frame_duration', '60']), ('m4a', ['-c:a', 'aac', '-b:a', m4a, '-movflags', '+faststart'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', *codec, '-fflags', '+bitexact', str(root / f'public/audio/garden-{name}.{ending}')], input=x.astype(np.float32).tobytes(), check=True)

STREAM, LEAVES = 41.3, 52.7   # seconds round; they meet again in the same place only after hours
# The stream, from further off: what is bright in it is close water. Falling 3 to 4 dB an octave it is as soft as distant water is.
# Recorded nearly in mono, so it is opened up: the difference between left and right is another stretch of the same water.
here, other = (read('stream.ogg', at, STREAM + OVERLAP + 0.1).mean(1) for at in (60, 150))
stream = shape(np.stack([here + 0.6 * other, here - 0.6 * other], 1), [(60, -30), (120, -6), (220, 0), (700, 0), (1400, -4), (2800, -8), (5600, -13), (11200, -21), (20000, -40)])
# The leaves, outdoors: only the rumble goes.
leaves = shape(read('leaves.ogg', 56, LEAVES + OVERLAP + 0.1), [(60, -40), (150, -9), (300, 0), (5000, 0), (9000, -3), (16000, -10), (20000, -30)])
save('stream', round_(loud(stream, -26), STREAM), '56k', '72k')
save('leaves', round_(loud(leaves, -26), LEAVES), '48k', '72k')

# The birds: single phrases out of a real forest, with the distance and the air they were recorded in. (Where each begins, how long.)
PHRASES = [(63.4, 3.4), (72.8, 2.2), (79.2, 3.4), (109.0, 2.8), (113.6, 3.4), (123.2, 2.8), (131.8, 2.4), (143.2, 2.4), (155.2, 3.0), (160.8, 2.4)]
band = butter(3, [1700, 7800], 'bandpass', fs=RATE, output='sos')
track, sprite, at = [np.zeros((int(0.1 * RATE), 2))], [], 0.1
for start, seconds in PHRASES:
    x = sosfiltfilt(band, read('birds.ogg', start - 0.5, seconds + 1), axis=0)[int(0.5 * RATE):int((0.5 + seconds) * RATE)]
    level = np.sqrt((x ** 2).mean(1)); loudest = np.sqrt(np.convolve(level ** 2, np.ones(RATE // 5) / (RATE // 5), 'same').max())
    x *= 10 ** (-24 / 20) / loudest   # every phrase as loud as the next, at its loudest fifth of a second
    rise, fall = int(0.35 * RATE), int(0.7 * RATE)
    x[:rise] *= np.sin(np.linspace(0, np.pi / 2, rise))[:, None] ** 2; x[-fall:] *= np.cos(np.linspace(0, np.pi / 2, fall))[:, None] ** 2
    sprite.append([round(at, 3), seconds]); at += seconds + 0.2
    track += [x, np.zeros((int(0.2 * RATE), 2))]
save('birds', np.concatenate(track), '56k', '72k')

files = [(root / f'public/audio/garden-{name}.webm').read_bytes() for name in ('stream', 'leaves', 'birds')]
(root / 'src/site/garden/air.json').write_text(json.dumps({'v': hashlib.sha256(b''.join(files)).hexdigest()[:8], 'margin': MARGIN, 'stream': STREAM, 'leaves': LEAVES, 'birds': sprite}) + '\n')
