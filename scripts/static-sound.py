"""The "shhh" between two channels of the hall's screen: noise as a tube set makes it, shaped here (nothing recorded).
   python3 scripts/static-sound.py     (needs numpy and ffmpeg) writes public/audio/static.webm and .m4a"""
import subprocess
import numpy as np

RATE, LONG = 48000, 0.46
n = int(RATE * LONG); t = np.arange(n) / RATE; rng = np.random.default_rng(1974)
# A small speaker: nothing low, nothing very high, a little nasal in the middle.
f = np.fft.rfftfreq(n, 1 / RATE)
tone = 1 / (1 + (700 / np.maximum(f, 1)) ** 4) / (1 + (f / 5600) ** 4) * (1 + 0.8 * np.exp(-(((f - 2300) / 900) ** 2)))
hiss = np.fft.irfft(np.fft.rfft(rng.standard_normal(n)) * tone, n); hiss /= np.abs(hiss).max()
# It comes at once, crackles a little, and is tuned away.
crackle = 1 + 0.35 * np.interp(t, np.linspace(0, LONG, 60), rng.standard_normal(60))
shape = np.minimum(t / 0.012, 1) * np.where(t < 0.2, 1, np.exp(-(t - 0.2) / 0.06)) * np.minimum((LONG - t) / 0.03, 1)
sound = hiss * crackle * shape * 0.8
raw = (np.clip(sound, -1, 1) * 32767).astype('<i2').tobytes()
for name, codec in (('webm', ['-c:a', 'libopus', '-b:a', '64k']), ('m4a', ['-c:a', 'aac', '-b:a', '80k', '-movflags', '+faststart'])):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', *codec, f'public/audio/static.{name}'], input=raw, check=True)
