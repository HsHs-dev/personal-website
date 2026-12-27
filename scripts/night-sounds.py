"""The hall at night, through its window: public/audio/night-{cricket,owl}.{webm,m4a}.

  field-cricket.ogg  "Field cricket" by Joseph Sardin, CC0                  https://bigsoundbank.com/field-cricket-s1020.html
  spotted-owl.mp3    a spotted owl in Yosemite, National Park Service       https://www.nps.gov/subjects/sound/sounds-spotted-owl.htm

  python3 scripts/night-sounds.py <folder with the two>      (needs ffmpeg)
"""
import pathlib, subprocess, sys
src, out = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parent.parent / 'public/audio'
# A little of the room on top, like the hall's afternoon sounds.
ROOM = 'aecho=0.8:0.5:23|41:0.16|0.1'

def make(name, file, shape, loud):
    for ending, codec in (('webm', ['-c:a', 'libopus', '-b:a', '32k']), ('m4a', ['-c:a', 'aac', '-b:a', '48k', '-movflags', '+faststart'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src / file), '-af', f'aformat=sample_rates=48000:channel_layouts=mono,{shape},{ROOM},volume={loud}dB', '-ar', '48000', '-ac', '1', *codec, '-fflags', '+bitexact', str(out / f'{name}.{ending}')], check=True)

# The cricket, a quarter slower: crickets sing slower on a cool night, and lower is softer. Only its note is kept, without
# the overtones that make it shrill, and each chirp begins a little less sharply.
make('night-cricket', 'field-cricket.ogg', 'atrim=0:22.7,asetrate=36000,aresample=48000,highpass=f=2300,highpass=f=2300,lowpass=f=3700,lowpass=f=3900,acompressor=threshold=0.05:ratio=3:attack=3:release=60,afade=t=in:d=0.05', 9)
# The owl, from beyond the garden: three soft hoots, with what hisses around them taken away.
make('night-owl', 'spotted-owl.mp3', 'atrim=0:5.2,highpass=f=420,highpass=f=420,lowpass=f=1100,afftdn=nr=18:nf=-38,aecho=0.8:0.6:90|170|260:0.22|0.14|0.08,afade=t=in:d=0.4,afade=t=out:st=4.5:d=0.7', -4)
