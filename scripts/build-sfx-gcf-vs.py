"""GCF VS series SFX (soft, shared by every episode): pure numpy synthesis.

    python3 scripts/build-sfx-gcf-vs.py   ->  public/audio/gcf-vs/sfx-{whoosh,thump,xray,blip,rise}.wav
"""
import wave
from pathlib import Path
import numpy as np

SR = 48000
OUT = Path('public/audio/gcf-vs')
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(11)


def ts(sec): return np.arange(int(SR * sec)) / SR


def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))


def write(name, x, peak=0.8):
    x = x / (np.abs(x).max() + 1e-9) * peak
    f = int(0.005 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    with wave.open(str(OUT / f'sfx-{name}.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())


# soft air whoosh for the cuts
t = ts(0.6)
write('whoosh', lowpass(rng.standard_normal(len(t)), 1100) * np.sin(np.linspace(0, np.pi, len(t))) ** 2, 0.5)
# heartbeat: lub-dub, low sine thumps
t = ts(0.5)
def thump(at, f0, g):
    x = np.zeros_like(t); i = int(at * SR); tt = t[: len(t) - i]
    x[i:] = np.sin(2 * np.pi * (f0 + 40 * np.exp(-tt / 0.02)) * tt) * np.exp(-tt / 0.07) * g
    return x
write('thump', thump(0.0, 52, 1.0) + thump(0.17, 46, 0.7), 0.85)
# x-ray: a soft shimmering rise
t = ts(1.2)
sh = sum(np.sin(2 * np.pi * f * t * (1 + 0.15 * t)) / (i + 1) for i, f in enumerate((660, 990, 1320, 1760)))
write('xray', sh * np.minimum(1, t / 0.5) * np.exp(-np.maximum(0, t - 0.5) / 0.3), 0.45)
# UI blip for cards / bars
t = ts(0.18)
write('blip', np.sin(2 * np.pi * (880 + 500 * t / 0.18) * t) * np.exp(-t / 0.05), 0.5)
# rise for the twist
t = ts(1.0)
write('rise', (lowpass(rng.standard_normal(len(t)), 900) * (1 - t) + lowpass(rng.standard_normal(len(t)), 3200) * t) * (t / 1.0) ** 2 * np.exp(-np.maximum(0, t - 0.85) / 0.05), 0.5)
print('ok')
