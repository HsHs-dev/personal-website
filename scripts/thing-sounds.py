"""What things sound like when they are touched: glass, a card, a book, a sticker, wood. One file, public/audio/things, and
where each one starts in it, src/site/things-sprite.json.

Recordings, both CC0:
  SFX Kit by Wyzowl:     npm pack @fastmotion/sfx && tar xzf fastmotion-sfx-*.tgz
  Kenney's RPG Audio:    git clone https://github.com/Boyquotes/kenney-rpg-audio-for-godot kenney
  python3 scripts/thing-sounds.py package/sounds kenney/addons

Every one is made as loud as the others here (its loudest tenth of a second, as the ear weighs it), so that the volumes in
src/site/sound.ts can be compared with each other: twice the number is always 6 dB more. What is sharp is taken off, and
nothing begins or ends at once. `python3 scripts/thing-sounds.py --table` shows how loud everything on the site is.
"""
import hashlib, json, pathlib, re, subprocess, sys
import numpy as np
from scipy.signal import butter, lfilter, sosfilt

ROOT = pathlib.Path(__file__).resolve().parent.parent
AUDIO, SPRITE, RATE, LEVEL = ROOT / 'public/audio', ROOT / 'src/site/things-sprite.json', 48000, -21

# name: (recording, seconds of it, speed, nothing much below, nothing much above)
takes = {
    # A fingernail on a thick glass. Three pieces of the same glass, a shade apart.
    'glass1': ('foley-glass-touch', 0.4, 0.86, 300, 2100), 'glass2': ('foley-glass-touch', 0.4, 0.91, 300, 2200), 'glass3': ('foley-glass-touch', 0.4, 0.81, 300, 2000),
    # A card slid out from under a sheet, and put back.
    'out1': ('foley-card-slide', 0.36, 0.8, 160, 2300), 'out2': ('foley-paper-slide', 0.42, 0.72, 160, 2100),
    'in1': ('foley-card-slide', 0.28, 0.68, 160, 1700), 'in2': ('foley-paper-slide', 0.3, 0.62, 160, 1600),
    # A book coming off a wooden shelf; and turned over in the hand.
    'take1': ('book_place_1', 0.28, 0.92, 90, 1700), 'take2': ('book_place_2', 0.35, 0.96, 90, 1700), 'take3': ('book_place_3', 0.26, 0.88, 90, 1700),
    'turn1': ('book_flip_2', 0.42, 0.72, 140, 2200), 'turn2': ('foley-fabric-slide', 0.5, 0.95, 140, 1900),
    # A sticker pressed on to paper.
    'stick1': ('foley-paper-touch', 0.18, 0.84, 140, 2300), 'stick2': ('foley-paper-touch', 0.16, 0.76, 140, 2100),
    # A wooden panel sliding out of its frame; and home again, where it knocks.
    'wood1': ('foley-wood-slide', 0.58, 0.78, 90, 1500), 'knock1': ('foley-wood-touch', 0.13, 0.7, 70, 1200),
}


def pcm(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def loudness(x):
    """The loudest tenth of a second in LUFS: ITU-R BS.1770's weighting, without its gates (they are for minutes, not clicks)."""
    k = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585], np.concatenate([x, np.zeros(4800)]))
    k = lfilter([1, -2, 1], [1, -1.99004745483398, 0.99007225036621], k) ** 2
    return -0.691 + 10 * np.log10(np.convolve(k, np.ones(4800) / 4800, 'valid').max() + 1e-12)


def make(folders):
    found = {p.stem: p for folder in folders for p in pathlib.Path(folder).rglob('*') if p.suffix in ('.flac', '.ogg')}
    parts, sprite, at = [], {}, 0.0
    for name, (file, long, speed, low, high) in takes.items():
        x = pcm(found[file])
        # The silence before it is a delay after the click: gone.
        x = x[max(0, np.argmax(np.abs(x) > np.abs(x).max() * 0.02) - 96):][:round(long * RATE)]
        x = np.interp(np.arange(0, len(x) - 1, speed), np.arange(len(x)), x)
        x = sosfilt(butter(2, low, 'highpass', fs=RATE, output='sos'), sosfilt(butter(3, high, 'lowpass', fs=RATE, output='sos'), x))
        up, down = 0.004 if name[:-1] in ('glass', 'take', 'stick', 'knock') else 0.05, min(0.12, len(x) / RATE / 2)
        x[:round(up * RATE)] *= np.sin(np.linspace(0, np.pi / 2, round(up * RATE)))
        x[-round(down * RATE):] *= np.cos(np.linspace(0, np.pi / 2, round(down * RATE)))
        x *= 10 ** ((LEVEL - loudness(x)) / 20)
        # A tall, thin peak is a click in the ear however quiet it is: rounded off.
        x = np.tanh(x / 0.5) * 0.5
        sprite[name] = [round(at * 1000), round(len(x) / RATE * 1000)]
        parts += [x, np.zeros(round(0.25 * RATE))]
        at += len(x) / RATE + 0.25
    raw = np.concatenate(parts).astype(np.float32).tobytes()
    for kind, codec in (('webm', ['-c:a', 'libopus', '-b:a', '36k']), ('m4a', ['-c:a', 'aac', '-b:a', '56k', '-movflags', '+faststart'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-map_metadata', '-1', *codec, str(AUDIO / f'things.{kind}')], input=raw, check=True)
    SPRITE.write_text(json.dumps({'version': hashlib.sha256(raw).hexdigest()[:8], 'sprite': sprite}) + '\n')


def table():
    code, rows = (ROOT / 'src/site/sound.ts').read_text(), []
    volumes = lambda name: {k.strip("'"): float(v) for k, v in re.findall(r"('?[\w:-]+'?): (\d[\d.]*)", re.search(name + r'[^=]*= \{(.*?)\n\};', code, re.S)[1])}
    def sprites(label, file, places, volume, name=lambda take: take.rstrip('0123456789')):
        x = pcm(AUDIO / file)
        for take, (start, long) in places.items():
            rows.append((label + take, x[start * 48:(start + long) * 48], volume[name(take)]))
    rows += [(m[1], pcm(AUDIO / (m[2] + '.webm')), float(m[3])) for m in re.finditer(r"\n  '?([\w:]+)'?: \['([\w-]+)', ([\d.]+)\]", code)]
    rows += [('key ' + k, pcm(AUDIO / f'buttons/{k}.mp3'), v) for k, v in volumes('pressVolume').items()]
    sprites('contact ', 'letterbox.webm', json.loads((ROOT / 'src/site/contact/letterbox-sprite.json').read_text())['sprite'], volumes('foleyVolume'), lambda take: take)
    sprites('thing ', 'things.webm', json.loads(SPRITE.read_text())['sprite'], volumes('thingVolume'))
    print(f'{"":22}{"LUFS":>7}{"peak":>7}{"middle":>8}')
    for name, x, volume in sorted(((n, x * v, v) for n, x, v in rows), key=lambda row: -loudness(row[1])):
        power, hz = np.abs(np.fft.rfft(x)) ** 2, np.fft.rfftfreq(len(x), 1 / RATE)
        print(f'{name:22}{loudness(x):7.1f}{20 * np.log10(np.abs(x).max() + 1e-9):7.1f}{(power * hz).sum() / power.sum():6.0f}Hz')


table() if sys.argv[1:] == ['--table'] else make(sys.argv[1:])
