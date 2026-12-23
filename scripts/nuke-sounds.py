"""The red button in the hall: a soft beep for each second it counts, and the boom. Shaped here, nothing recorded.
   python3 scripts/nuke-sounds.py     (needs numpy and ffmpeg) writes public/audio/{beep,boom}.webm and .m4a"""
import subprocess
import numpy as np

RATE = 48000
rng = np.random.default_rng(1945)

def low(noise, cut):
    f = np.fft.rfftfreq(len(noise), 1 / RATE)
    return np.fft.irfft(np.fft.rfft(noise) / (1 + (f / cut) ** 4), len(noise))

def save(name, sound):
    raw = (np.clip(sound, -1, 1) * 32767).astype('<i2').tobytes()
    for ext, codec in (('webm', ['-c:a', 'libopus', '-b:a', '64k']), ('m4a', ['-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart'])):
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', *codec, f'public/audio/{name}.{ext}'], input=raw, check=True)

t = np.arange(int(RATE * 0.22)) / RATE
save('beep', (np.sin(2 * np.pi * 740 * t) + 0.18 * np.sin(2 * np.pi * 2220 * t)) * np.minimum(t / 0.004, 1) * np.exp(-t / 0.055) * 0.6)

n = int(RATE * 3.2)
t = np.arange(n) / RATE
hit = low(rng.standard_normal(n), 900); hit /= np.abs(hit).max()
roll = low(rng.standard_normal(n), 130); roll /= np.abs(roll).max()
thump = np.sin(2 * np.pi * (34 * t + 9 * (1 - np.exp(-t / 0.09)))) * np.exp(-t / 0.55)
roll *= (0.7 + 0.3 * np.sin(2 * np.pi * 1.7 * t + 1)) * np.minimum(t / 0.05, 1) * np.exp(-t / 1.0)
boom = np.tanh(1.5 * (0.85 * thump + 0.5 * hit * np.exp(-t / 0.12) + 0.95 * roll))
save('boom', boom * np.minimum(t / 0.004, 1) * np.minimum((3.2 - t) / 0.5, 1) * 0.85)
