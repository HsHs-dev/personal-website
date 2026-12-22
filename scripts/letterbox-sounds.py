"""The contact page's sounds, in one file: public/audio/letterbox.{webm,m4a} and src/site/contact/letterbox-sprite.json.

Recordings: SFX Kit by Wyzowl (CC0), as packed losslessly in the npm package @fastmotion/sfx.
  npm pack @fastmotion/sfx && tar xzf fastmotion-sfx-*.tgz
  python3 scripts/letterbox-sounds.py package/sounds
"""
import hashlib, json, pathlib, subprocess, sys, tempfile
import numpy as np

RATE, GAP = 48000, 0.12
src, root = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent
# name: (file, speed; lower is deeper and longer)
sounds = {
    'air': ('whooshes/whoosh-medium-medium', 0.94),   # the envelope flies to the letterbox
    'puff': ('whooshes/whoosh-fast-soft', 0.9),       # a short breath: writing to the address on the card
    'slide': ('foley/foley-paper-slide', 0.95),       # the letter goes into the envelope
    'postmark': ('impacts/impact-heavy-firm', 1.06),  # the hand stamp comes down
    'clack': ('interface/click-clip-firm', 0.62),     # the brass flap claps shut behind it
    'knock': ('notifications/notification-failure-knock', 1),  # something is missing: not yet
    'lift': ('foley/foley-card-slide', 1.08),         # a stamp is picked up
    'set': ('foley/foley-card-touch', 0.9),           # ... and put down
    'close': ('props/props-book-close', 1),           # the album
    'bell1': ('tones/tone-ding-low', 0.75), 'bell2': ('tones/tone-ding-mid', 0.75), 'bell3': ('tones/tone-ding-high', 0.75), 'bell4': ('tones/tone-ding-low', 1.5),
}

def read(path, speed):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-af', f'asetrate={round(RATE * speed)},aresample={RATE}', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).copy()

files = {p.stem: p for p in src.rglob('*.flac')}
track, sprite = [np.zeros(int(RATE * 0.05), np.float32)], {}
for name, (file, speed) in sounds.items():
    x = read(files[file.split('/')[-1]], speed)
    fade = min(len(x) // 4, RATE // 100); x[-fade:] *= np.linspace(1, 0, fade)
    start = sum(map(len, track)) / RATE
    sprite[name] = [round(start * 1000), round(len(x) / RATE * 1000) + 20]
    track += [x, np.zeros(int(RATE * GAP), np.float32)]
# The pen: one long take of a hand writing, made of the recording's own words. They come in another order and
# at slightly another speed each time, with the small lifts between them, so it never sounds like a loop.
rng = np.random.default_rng(7)
def word(speed):
    x = read(files['writing-pen-write'], speed)
    level = np.array([np.sqrt((x[i:i + 480] ** 2).mean()) for i in range(0, len(x) - 480, 480)])
    loud, words, start = level > level.max() * 0.1, [], None
    for i, on in enumerate([*loud, False]):
        if on and start is None: start = i
        if not on and start is not None:
            if i - start >= 6: words.append(x[max(0, start - 1) * 480:(i + 1) * 480].copy())
            start = None
    return words
hand, last = [], None
while sum(map(len, hand)) < RATE * 9:
    words = word(float(rng.uniform(0.84, 0.96)))
    pick = int(rng.integers(len(words)))
    if pick == last: continue
    last, w = pick, words[pick]
    edge = 240; w[:edge] *= np.linspace(0, 1, edge); w[-edge:] *= np.linspace(1, 0, edge)
    # No stroke much louder than the next: it is a background, not an event.
    hand += [w * (0.05 / np.sqrt((w ** 2).mean())) * float(rng.uniform(0.8, 1)), np.zeros(int(RATE * rng.uniform(0.01, 0.06)), np.float32)]
take = np.concatenate(hand).astype(np.float32)
sprite['write'] = [round(sum(map(len, track)) / RATE * 1000), round(len(take) / RATE * 1000)]
track += [take, np.zeros(int(RATE * GAP), np.float32)]
mix = np.concatenate(track)
print(f'{len(mix) / RATE:.1f}s, peak {np.abs(mix).max():.2f}')
with tempfile.NamedTemporaryFile(suffix='.f32') as f:
    mix.astype(np.float32).tofile(f.name)
    for out, codec in (('webm', ['-c:a', 'libopus', '-b:a', '64k']), ('m4a', ['-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', f.name, *codec, str(root / f'public/audio/letterbox.{out}')], check=True)
# (The version goes into the file's address: a browser that kept the last one must not play it by this map.)
version = hashlib.md5(mix.tobytes()).hexdigest()[:8]
(root / 'src/site/contact/letterbox-sprite.json').write_text(json.dumps({'version': version, 'sprite': sprite}) + '\n')
