"""SFX for "5 types of people doing push-ups": pure numpy synthesis, one short WAV each.

    python3 scripts/build-sfx-pushup-types.py   ->  public/audio/pushup-types/sfx-*.wav
"""
import wave
from pathlib import Path
import numpy as np

SR = 48000
OUT = Path('public/audio/pushup-types')
rng = np.random.default_rng(7)


def ts(sec): return np.arange(int(SR * sec)) / SR


def write(name, x, peak=0.9):
    x = x / (np.abs(x).max() + 1e-9) * peak
    f = int(0.004 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    with wave.open(str(OUT / f'sfx-{name}.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())


def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))


def bandpass(x, fc, q):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * np.exp(-((f - fc) / (fc / q)) ** 2), len(x))


# boing: a spring, pitch wobbling down
t = ts(0.7)
f = 180 + 140 * np.exp(-t / 0.25) * (1 + 0.35 * np.sin(2 * np.pi * 11 * t))
ph = 2 * np.pi * np.cumsum(f) / SR
write('boing', (np.sin(ph) + 0.3 * np.sin(2 * ph)) * np.exp(-t / 0.28), 0.8)

# record scratch: band-passed noise sweeping up then down, two strokes
t = ts(0.55)
n = rng.standard_normal(len(t))
x = np.zeros_like(t)
for a, b, f0, f1 in ((0.0, 0.22, 600, 2600), (0.24, 0.5, 2400, 500)):
    i, j = int(a * SR), int(b * SR)
    seg = n[i:j]
    fr = np.linspace(f0, f1, j - i)
    ph = 2 * np.pi * np.cumsum(fr) / SR
    seg = bandpass(seg, (f0 + f1) / 2, 2) * (0.6 + 0.4 * np.sin(ph * 0.05)) + 0.25 * np.sign(np.sin(ph)) * 0.3
    env = np.sin(np.linspace(0, np.pi, j - i)) ** 0.6
    x[i:j] += seg * env
write('scratch', x, 0.75)

# whoosh: noise with a moving band
t = ts(0.45)
n = rng.standard_normal(len(t))
env = np.sin(np.linspace(0, np.pi, len(t))) ** 2
write('whoosh', lowpass(n, 1800) * env, 0.5)

# pop: bubble in
t = ts(0.14)
f = 500 + 900 * (t / 0.14)
write('pop', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.04), 0.6)

# tick: counter
t = ts(0.05)
write('tick', np.sin(2 * np.pi * 2200 * t) * np.exp(-t / 0.008), 0.5)

# ding: the real one / card open
t = ts(1.2)
write('ding', sum(np.sin(2 * np.pi * 880 * k * t) * np.exp(-t / (0.5 / k)) / k for k in (1, 2.01, 3.02)), 0.6)
print('ok')
