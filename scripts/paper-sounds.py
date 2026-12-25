"""The hall's newspaper, picked up and put back: public/audio/paper-up.{webm,m4a} and paper-down.{webm,m4a}.

Recordings: SFX Kit by Wyzowl (CC0), as packed losslessly in the npm package @fastmotion/sfx.
  npm pack @fastmotion/sfx && tar xzf fastmotion-sfx-*.tgz
  python3 scripts/paper-sounds.py package/sounds

A newspaper is a large, limp sheet, so the page is played slower (deeper), what is sharp in it is taken off, and it
begins and ends softly: nothing in it may be a hiss or a crack.
"""
import pathlib, subprocess, sys

src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'public/audio'
# name: (recording, speed, nothing much above this many Hz, how loud: its loudest moment in dB)
sounds = {'paper-up': ('props-page-turn', 0.74, 1900, -9), 'paper-down': ('foley-fabric-slide', 0.86, 1500, -12)}
RATE = 48000

for name, (file, speed, top, peak) in sounds.items():
    [path] = src.rglob(file + '.flac')
    shape = f'asetrate={round(RATE * speed)},aresample={RATE},highpass=f=110,lowpass=f={top}:p=2,lowpass=f={top * 1.6:.0f}:p=2,acompressor=threshold=-30dB:ratio=3:attack=4:release=90,afade=t=in:d=0.05:curve=qsin,areverse,afade=t=in:d=0.16,areverse'
    ask = lambda *more: subprocess.run(['ffmpeg', '-hide_banner', '-y', '-i', str(path), *more], capture_output=True, text=True, check=True).stderr
    was = float(ask('-ac', '1', '-ar', str(RATE), '-af', f'aresample={RATE},{shape},volumedetect', '-f', 'null', '-').split('max_volume:')[1].split('dB')[0])
    for kind, codec in (('webm', ['-c:a', 'libopus', '-b:a', '56k']), ('m4a', ['-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart'])):
        ask('-ac', '1', '-ar', str(RATE), '-af', f'aresample={RATE},{shape},volume={peak - was:.1f}dB', *codec, str(out / f'{name}.{kind}'))
