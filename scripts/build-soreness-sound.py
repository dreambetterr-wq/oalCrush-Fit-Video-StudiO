"""Bed and effects for the soreness reel (procedural, stereo). Needs numpy.

The bed is exactly as long as the reel and periodic, so the loop has no seam.
"""
import wave
from pathlib import Path
import numpy as np
SR, OUT = 48000, Path('public/audio/reel-soreness')
LEN = 922 / 30  # frames of the reel
rng = np.random.default_rng(12)
T = lambda s: np.arange(int(s * SR)) / SR


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / (1 + (f / hi) ** 4) * (1 - 1 / (1 + (f / max(lo, 1)) ** 4)), len(x))


def write(name, l, peak, r=None, fade=True):
    x = np.stack([l, l if r is None else r], 1)
    x = x / np.abs(x).max() * peak
    if fade:
        x[:96] *= np.linspace(0, 1, 96)[:, None]; x[-960:] *= np.linspace(1, 0, 960)[:, None]
    with wave.open(str(OUT / f'{name}.wav'), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())


noise = lambda n: rng.standard_normal(n)
# ── bed: dark drone, heartbeat pulse, quiet ticking hats ──
t = np.arange(round(LEN * SR)) / SR
fit = lambda f: round(f * LEN) / LEN
def drone(seed):
    x = np.zeros_like(t)
    for f, a in ((55, .9), (82.4, .5), (110, .42), (130.8, .2), (164.8, .2), (220, .09)):
        x += a * np.sin(2 * np.pi * fit(f) * t + 0.6 * np.sin(2 * np.pi * fit(.2) * t + f + seed)) * (1 + .25 * np.sin(2 * np.pi * fit(.13) * t + f * seed))
    return x
STEPS = round(LEN / 0.3)
def hits(sound, at):
    x = np.zeros(len(t) + len(sound))
    for k, g in at:
        i = int(k * LEN / STEPS * SR); x[i:i + len(sound)] += sound * g
    x[:len(sound)] += x[len(t):]  # tails wrap round to the start
    return x[:len(t)]
e = T(.35); thump = np.sin(2 * np.pi * (46 * e + 4 * (1 - np.exp(-e * 26)))) * np.exp(-e * 11)
e = T(.06); hat = band(noise(len(e)), 6000, 13000) * np.exp(-e * 90)
beat = hits(thump, [(k, 1) for k in range(0, STEPS, 4)] + [(k + .6, .5) for k in range(0, STEPS, 4)])
h1, h2 = hits(hat, [(k, .5 + .5 * (k % 2)) for k in range(0, STEPS, 2)]), hits(hat, [(k, .7) for k in range(1, STEPS, 2)])
write('bed', drone(1) * .5 + beat * 1.5 + h1 * .16 + h2 * .05, .11, drone(2.3) * .5 + beat * 1.5 + h1 * .05 + h2 * .16, fade=False)

# ── effects ──
for k in range(3):  # shoe on a hard step
    e = T(.16); write(f'step{k + 1}', np.sin(2 * np.pi * (92 - 9 * k) * e) * np.exp(-e * 44) + band(noise(len(e)), 500, 2600 + 300 * k) * np.exp(-e * 75) * .55, .3)
for k in range(2):  # shoe on a rubber belt
    e = T(.13); write(f'belt{k + 1}', np.sin(2 * np.pi * (74 + 7 * k) * e) * np.exp(-e * 48) + band(noise(len(e)), 250, 1200) * np.exp(-e * 60) * .5, .3)
e = T(.35); write('cut', band(noise(len(e)), 500, 4200) * np.exp(-((e - .1) / .055) ** 2) + np.sin(2 * np.pi * 52 * e) * np.exp(-e * 16) * .9 * (e > .02), .32)
e = T(.09); write('tick', (np.sin(2 * np.pi * 1850 * e) + .4 * np.sin(2 * np.pi * 2790 * e)) * np.exp(-e * 75), .2)
e = T(1.5); f = 180 + 260 * (e / 1.5) ** 1.4; bub = np.zeros_like(e)
for s in rng.uniform(0, 1.35, 16):
    i = int(s * SR); q = T(.07); bub[i:i + len(q)] += (np.sin(2 * np.pi * np.cumsum(420 + 500 * rng.random() + 3500 * q) / SR) * np.sin(np.pi * q / .07) ** 2)[:len(bub) - i]
write('rise', np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * e / 1.5) ** .7 * .35 + bub * .45, .22)
for k in range(3):  # dry fibrous snap
    e = T(.2); g = np.zeros_like(e)
    for s in np.sort(rng.uniform(0, .07, 7)):
        i = int(s * SR); q = np.arange(len(e) - i) / SR; g[i:] += band(noise(len(q)), 900, 5200) * np.exp(-q * 260) * rng.uniform(.4, 1)
    write(f'tear{k + 1}', g + np.sin(2 * np.pi * 120 * e) * np.exp(-e * 50) * g.max() * .5, .3)
def shimmer(p):
    e = T(1.7); x = np.zeros_like(e)
    for i, f in enumerate((523.3, 659.3, 784, 1046.5, 1318.5)):
        q = np.clip(e - i * .11, 0, None); x += np.sin(2 * np.pi * f * q + p * i) * np.exp(-q * 3) * np.clip(q * 60, 0, 1) / (1 + i * .3)
    return x
write('repair', shimmer(0), .16, shimmer(.9))
e = T(1.1); write('hit', np.sin(2 * np.pi * (43 * e + 5 * (1 - np.exp(-e * 16)))) * np.exp(-e * 4.2) + band(noise(len(e)), 200, 2200) * np.exp(-e * 22) * .4 + sum(np.sin(2 * np.pi * f * e) for f in (220, 329.6, 440)) * np.exp(-e * 4) * .1, .42)
