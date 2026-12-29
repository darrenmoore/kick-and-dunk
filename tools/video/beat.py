"""npm run video -- tune <file>    Beats a minute, where the first beat is, and how loud each bar of a tune is, for `music` in film.mjs. Needs numpy."""
import subprocess
import sys

import numpy as np

RATE, HOP = 22050, 256
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], stdout=subprocess.PIPE, check=True).stdout
sound = np.frombuffer(raw, dtype=np.float32)
frames = np.lib.stride_tricks.sliding_window_view(sound, 1024)[::HOP]
spectrum = np.abs(np.fft.rfft(frames * np.hanning(1024), axis=1))
hits = np.maximum(0, np.diff(np.log1p(spectrum * 10), axis=0)).sum(1)
hits -= hits.mean()
per_second = RATE / HOP


def fit(period, phase):
    """How well hits fall on beats this far apart, beginning at `phase`."""
    at = ((np.arange(0, len(hits) / per_second, period) + phase) * per_second).astype(int)
    return hits[np.clip(at, 0, len(hits) - 1)].mean()


tempos = sorted(np.arange(90, 150, 0.25), key=lambda bpm: -max(fit(60 / bpm, phase) for phase in np.arange(0, 60 / bpm, 0.01)))
beat = 60 / tempos[0]
first = max(np.arange(0, beat, 0.005), key=lambda phase: fit(beat, phase))
bar = 4 * beat
print('Beats a minute, best first:', ', '.join(str(bpm) for bpm in tempos[:4]))
print(f'First beat at {first:.3f} s, {len(sound) / RATE / bar:.2f} bars long')
print('Bar  loud  bass')
for i in range(int(len(sound) / RATE / bar)):
    loud = np.sqrt((sound[int(i * bar * RATE):int((i + 1) * bar * RATE)] ** 2).mean())
    bass = spectrum[int(i * bar * per_second):int((i + 1) * bar * per_second), :6].sum(1).mean()
    print(f'{i:3}  {loud:.2f}  {bass:4.0f}  {"#" * int(loud * 100)}')
