"""Bed, dive and pull-back sounds for the macro test (procedural). Needs numpy."""
import wave
from pathlib import Path
import numpy as np
SR, OUT = 48000, Path('public/audio/reel-macro-test')
rng = np.random.default_rng(4)


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) * (1 / (1 + (f / hi) ** 4)) * (1 - 1 / (1 + (f / max(lo, 1)) ** 4)), len(x))


def write(name, x, peak):
    x = x / np.abs(x).max() * peak
    e = 480
    x[:e] *= np.linspace(0, 1, e); x[-e:] *= np.linspace(1, 0, e)
    with wave.open(str(OUT / name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())


def sweep(n, a, b):
    """noise whose band glides from a to b Hz"""
    src, out, k = rng.standard_normal(n), np.zeros(n), 14
    for i in range(k):
        c = a * (b / a) ** (i / (k - 1))
        out += band(src, c * 0.6, c * 1.5) * np.exp(-((np.arange(n) / n - i / (k - 1)) * k * 0.9) ** 2)
    return out

t = np.arange(int(8.4 * SR)) / SR
bed = sum(np.sin(2 * np.pi * f * t + 0.6 * np.sin(2 * np.pi * 0.21 * t + f)) * a for f, a in ((55, .9), (82.4, .5), (110, .45), (164.8, .22), (220, .1)))
beat = np.zeros_like(t); e = np.arange(int(.35 * SR)) / SR
thump = np.sin(2 * np.pi * (46 * e + 4 * (1 - np.exp(-e * 26)))) * np.exp(-e * 11)
for b in np.arange(0, 8.0, 0.6):
    for d, g in ((0, 1), (.17, .5)):
        i = int((b + d) * SR); beat[i:i + len(e)] += thump[:len(beat) - i] * g
write('bed.wav', bed * 0.5 + beat * 1.5 + band(rng.standard_normal(len(t)), 1500, 5000) * 0.03, 0.10)
n = int(1.25 * SR); q = np.arange(n) / n; s = q * 1.25
sub = np.where(s > .62, np.sin(2 * np.pi * (44 * (s - .62) + 5 * (1 - np.exp(-(s - .62) * 14)))) * np.exp(-(s - .62) * 6), 0)
write('dive.wav', sweep(n, 260, 3200) * np.exp(-((q - .46) / .2) ** 2) * 3 + sub * 1.6, 0.34)
n = int(1.5 * SR); q = np.arange(n) / n
write('pull.wav', sweep(n, 3400, 220) * np.exp(-((q - .45) / .24) ** 2), 0.3)
