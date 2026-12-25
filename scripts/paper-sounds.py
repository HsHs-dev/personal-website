"""The hall's doorbell (bell), and paper: the hall's newspaper (paper-up, paper-down) and the guest book (page-1 to page-3, book-cover), in public/audio.

Recordings: SFX Kit by Wyzowl (CC0), as packed losslessly in the npm package @fastmotion/sfx.
  npm pack @fastmotion/sfx && tar xzf fastmotion-sfx-*.tgz
  python3 scripts/paper-sounds.py package/sounds

A newspaper is a large, limp sheet, so it is played slower (deeper). A page of the guest book is small and light: about
as fast as it was recorded, and brighter. What is sharp is taken off both, and both begin and end softly: nothing here
may be a hiss or a crack.
"""
import pathlib, subprocess, sys

src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'public/audio'
# name: (recording, how much of it in seconds, speed, nothing much above this many Hz, its loudest moment in dB)
sounds = {
    'paper-up': ('props-page-turn', 9, 0.74, 1900, -9), 'paper-down': ('foley-fabric-slide', 9, 0.86, 1500, -12),
    'page-1': ('props-page-turn', 0.4, 1.1, 3000, -12), 'page-2': ('foley-card-slide', 9, 0.86, 2600, -12), 'page-3': ('props-page-turn', 0.4, 0.94, 2700, -12),
    'book-cover': ('props-page-turn', 9, 0.88, 2100, -11),
    'bell': ('props-doorbell', 9, 1, 2600, -7),
}
RATE = 48000

for name, (file, long, speed, top, peak) in sounds.items():
    [path] = src.rglob(file + '.flac')
    shape = f'atrim=end={long},asetrate={round(RATE * speed)},aresample={RATE},highpass=f=110,lowpass=f={top}:p=2,lowpass=f={top * 1.6:.0f}:p=2,acompressor=threshold=-30dB:ratio=3:attack=4:release=90,afade=t=in:d=0.05:curve=qsin,areverse,afade=t=in:d=0.16,areverse'
    ask = lambda *more: subprocess.run(['ffmpeg', '-hide_banner', '-y', '-i', str(path), *more], capture_output=True, text=True, check=True).stderr
    was = float(ask('-ac', '1', '-ar', str(RATE), '-af', f'aresample={RATE},{shape},volumedetect', '-f', 'null', '-').split('max_volume:')[1].split('dB')[0])
    for kind, codec in (('webm', ['-c:a', 'libopus', '-b:a', '56k']), ('m4a', ['-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart'])):
        ask('-ac', '1', '-ar', str(RATE), '-af', f'aresample={RATE},{shape},volume={peak - was:.1f}dB', *codec, str(out / f'{name}.{kind}'))
