"""The contact page's sounds, in one file: public/audio/letterbox.{webm,m4a} and src/site/contact/letterbox-sprite.json.

Recordings: SFX Kit by Wyzowl (CC0), as packed losslessly in the npm package @fastmotion/sfx.
  npm pack @fastmotion/sfx && tar xzf fastmotion-sfx-*.tgz
  python3 scripts/letterbox-sounds.py package/sounds
"""
import json, pathlib, subprocess, sys, tempfile
import numpy as np

RATE, GAP = 48000, 0.12
src, root = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent
# name: (file, speed; lower is deeper and longer)
sounds = {
    'air': ('whooshes/whoosh-medium-medium', 0.94),   # the envelope flies to the letterbox
    'puff': ('whooshes/whoosh-fast-soft', 0.9),       # ... and turns over
    'slide': ('foley/foley-paper-slide', 0.95),       # the letter goes into the envelope
    'paper': ('foley/foley-paper-touch', 1),          # the flap folds
    'wax': ('impacts/impact-medium-soft', 0.92),      # the seal is pressed on
    'postmark': ('impacts/impact-heavy-firm', 1.06),  # the hand stamp comes down
    'latch': ('mechanical/mechanical-latch-heavy', 0.9),  # the brass flap is pushed in
    'clack': ('interface/click-clip-firm', 0.62),     # ... and claps shut
    'mat': ('impacts/impact-light-soft', 0.95),       # the letter lands indoors
    'knock': ('notifications/notification-failure-knock', 1),  # something is missing: not yet
    'lift': ('foley/foley-card-slide', 1.08),         # a stamp is picked up
    'set': ('foley/foley-card-touch', 0.9),           # ... and put down
    'close': ('props/props-book-close', 1),           # the album
    'write': ('writing/writing-pen-write', 1), 'write2': ('writing/writing-pen-draw', 1),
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
mix = np.concatenate(track)
print(f'{len(mix) / RATE:.1f}s, peak {np.abs(mix).max():.2f}')
with tempfile.NamedTemporaryFile(suffix='.f32') as f:
    mix.astype(np.float32).tofile(f.name)
    for out, codec in (('webm', ['-c:a', 'libopus', '-b:a', '64k']), ('m4a', ['-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', f.name, *codec, str(root / f'public/audio/letterbox.{out}')], check=True)
(root / 'src/site/contact/letterbox-sprite.json').write_text(json.dumps(sprite) + '\n')
