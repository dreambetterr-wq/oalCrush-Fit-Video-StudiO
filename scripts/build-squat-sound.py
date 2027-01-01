"""Voice, bed and effects for squat-depth-en-voice.mp4. Needs numpy.

    python3 scripts/build-squat-sound.py out.wav [--no-voice]

The picture is fixed (CUE in src/reels/squat-depth/SquatFilm.tsx), so every
line has a start time here. The bed is periodic: the loop has no seam.
"""
import json, sys, wave
from pathlib import Path
import numpy as np
SR, LEN = 48000, 45.0
N = round(LEN * SR)
rng = np.random.default_rng(12)
T = lambda s: np.arange(int(s * SR)) / SR
VOICE = [0.1, 2.2, 3.9, 6.25, 8, 9.75, 11.5, 13.55, 18.1, 21.55, 25.25, 30.35, 35.1, 39.5]
WINDOW = [2.2, 3.9, 6.25, 8, 9.75, 11.5, 13.55, 18.1, 21.55, 25.25, 30.3, 35, 39.45, 44.5]  # a line must end before this
FX = [('swish', 5.95, .35), ('swish', 7.85, .35), ('swish', 13.75, .5), ('swish', 18, .4), ('swish', 21.25, .4), ('swish', 24.85, .4), ('swish', 39.4, .5),
      ('tick', 15.2, .5), ('tick', 15.75, .5), ('tick', 19.1, .5), ('tick', 19.65, .5), ('tick', 22.6, .5), ('tick', 23.15, .5), ('hit', 35.05, .45)]


def read(p):
    with wave.open(str(p)) as w:
        x = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, w.getnchannels()).astype('f8') / 32768
        sr = w.getframerate()
    if sr != SR:
        n = round(len(x) * SR / sr)
        x = np.stack([np.interp(np.arange(n) * sr / SR, np.arange(len(x)), c) for c in x.T], 1)
    return np.repeat(x, 2, 1) if x.shape[1] == 1 else x


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / (1 + (f / hi) ** 4) * (1 - 1 / (1 + (f / max(lo, 1)) ** 4)), len(x))


t = np.arange(N) / SR
fit = lambda f: round(f * LEN) / LEN
def drone(seed):
    return sum(a * np.sin(2 * np.pi * fit(f) * t + .6 * np.sin(2 * np.pi * fit(.2) * t + f + seed)) * (1 + .25 * np.sin(2 * np.pi * fit(.13) * t + f * seed))
               for f, a in ((55, .9), (82.4, .5), (110, .42), (130.8, .2), (164.8, .2), (220, .09)))
STEPS = 148  # 0.304 s
def hits(sound, at):
    x = np.zeros(N + len(sound))
    for k, g in at:
        i = int(k * N / STEPS); x[i:i + len(sound)] += sound * g
    x[:len(sound)] += x[N:]
    return x[:N]
e = T(.35); thump = np.sin(2 * np.pi * (46 * e + 4 * (1 - np.exp(-e * 26)))) * np.exp(-e * 11)
e = T(.06); hat = band(rng.standard_normal(len(e)), 6000, 13000) * np.exp(-e * 90)
beat = hits(thump, [(k, 1) for k in range(0, STEPS, 4)] + [(k + .6, .5) for k in range(0, STEPS, 4)])
h1, h2 = hits(hat, [(k, .5 + .5 * (k % 2)) for k in range(0, STEPS, 2)]), hits(hat, [(k, .7) for k in range(1, STEPS, 2)])
bed = np.stack([drone(1) * .5 + beat * 1.5 + h1 * .16 + h2 * .05, drone(2.3) * .5 + beat * 1.5 + h1 * .05 + h2 * .16], 1)
mix = bed / np.abs(bed).max() * .11

def put(x, at, g=1):
    i = round(at * SR); x = x[:N - i]; mix[i:i + len(x)] += x * g
for name, at, g in FX:
    put(read(f'public/audio/reel-dropset/{name}.wav'), at, g)
for l, at, end in zip(json.loads(Path('src/reels/squat-depth/vo.json').read_text())['lines'], VOICE, WINDOW):
    last = at + l['duration']
    print(f"{at:6.2f} {last:6.2f} / {end:5.2f} {'' if last <= end else 'TOO LONG '}", ' '.join(f"{w['text']}@{at + w['start']:.1f}" for w in l['words']))
    if '--no-voice' not in sys.argv:
        put(read('public/' + l['file']), at)
mix = np.tanh(mix * 1.25) / np.tanh(1.25) if np.abs(mix).max() > 1 else mix
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(mix, -1, 1) * 32767).astype('<i2').tobytes())
print('peak', np.abs(mix).max().round(3))
