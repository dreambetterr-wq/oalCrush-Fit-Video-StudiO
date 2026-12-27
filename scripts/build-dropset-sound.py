"""Bed and effects for the dropset reel (procedural, stereo). Needs numpy.

usage: python scripts/build-dropset-sound.py <frames of the reel>
The bed is exactly as long as the reel and periodic, so the loop has no seam.
"""
import sys
import wave
from pathlib import Path
import numpy as np
SR, OUT = 48000, Path(sys.argv[2] if len(sys.argv) > 2 else 'public/audio/reel-dropset')
LEN = int(sys.argv[1]) / 30
rng = np.random.default_rng(21)
T = lambda s: np.arange(int(s * SR)) / SR
noise = lambda n: rng.standard_normal(n)
sin = lambda f, e: np.sin(2 * np.pi * f * e)
sweep = lambda f: np.sin(2 * np.pi * np.cumsum(f) / SR)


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


def place(n, items):
    x = np.zeros(int(n * SR))
    for at, s in items:
        i = int(at * SR); s = s[:len(x) - i]; x[i:i + len(s)] += s
    return x


# ── bed: dark drone, pulse, quiet hats ──
t = np.arange(round(LEN * SR)) / SR
fit = lambda f: round(f * LEN) / LEN
def drone(seed):
    x = np.zeros_like(t)
    for f, a in ((49, .9), (73.4, .5), (98, .42), (116.5, .2), (146.8, .2), (196, .09)):
        x += a * np.sin(2 * np.pi * fit(f) * t + 0.6 * np.sin(2 * np.pi * fit(.2) * t + f + seed)) * (1 + .25 * np.sin(2 * np.pi * fit(.13) * t + f * seed))
    return x
STEPS = round(LEN / 0.29 / 4) * 4
def hits(sound, at):
    x = np.zeros(len(t) + len(sound))
    for k, g in at:
        i = int(k * LEN / STEPS * SR); x[i:i + len(sound)] += sound * g
    x[:len(sound)] += x[len(t):]  # tails wrap round to the start
    return x[:len(t)]
e = T(.35); thump = np.sin(2 * np.pi * (46 * e + 4 * (1 - np.exp(-e * 26)))) * np.exp(-e * 11)
e = T(.06); hat = band(noise(len(e)), 6000, 13000) * np.exp(-e * 90)
beat = hits(thump, [(k, 1) for k in range(0, STEPS, 4)] + [(k + 1.5, .5) for k in range(0, STEPS, 4)])
h1, h2 = hits(hat, [(k, .5 + .5 * (k % 2)) for k in range(0, STEPS, 2)]), hits(hat, [(k, .7) for k in range(1, STEPS, 2)])
write('bed', drone(1) * .5 + beat * 1.5 + h1 * .16 + h2 * .05, .11, drone(2.3) * .5 + beat * 1.5 + h1 * .05 + h2 * .16, fade=False)

# ── effects ──
def metal(e, fs, d): return sum(sin(f, e) * np.exp(-e * d * (1 + i * .35)) / (1 + i * .5) for i, f in enumerate(fs))
e = T(.4); write('clank', metal(e, (410, 733, 1190, 1870, 2750), 17) * .7 + sin(88, e) * np.exp(-e * 28) + band(noise(len(e)), 800, 5000) * np.exp(-e * 90) * .5, .3)
e = T(.16); write('pin-out', band(noise(len(e)), 1800, 7000) * np.sin(np.pi * np.clip(e / .13, 0, 1)) ** 2 * .7 + metal(e, (2100, 3350), 60) * .3, .26)
e = T(.45); write('pin-in', metal(e, (640, 1420, 2310, 3700), 24) + sin(120, e) * np.exp(-e * 30) * 1.3 + band(noise(len(e)), 1500, 8000) * np.exp(-e * 130), .42)
e = T(.09); write('tick', (sin(1850, e) + .4 * sin(2790, e)) * np.exp(-e * 75), .2)
e = T(.08); write('pops', place(.62, [(i * .03, sweep(300 + 14 * i + 900 * e) * np.sin(np.pi * e / .08) ** 2) for i in range(16)]), .22)
e = T(.05); write('timer', place(.4, [(i * .065, sin(1250, e) * np.exp(-e * 60)) for i in range(5)]), .16)
e = T(.4); w = np.exp(-((e - .15) / .08) ** 2); write('swish', band(noise(len(e)), 500, 4200) * w, .28, band(noise(len(e)), 500, 4200) * w)
e = T(1.1); w = np.exp(-((e - .62) / .27) ** 2)
air = lambda: band(noise(len(e)), 120, 900) * w + band(noise(len(e)), 900, 3800) * w ** 2 * .6
low = sweep(60 + 90 * w) * w * .5
write('dive', air() + low * .6, .34, air() + low * .6)
write('pull', (air() + low * .6)[::-1], .3, (air() + low * .6)[::-1])
e = T(.75); write('strain', sweep(70 + 45 * e / .75) * np.sin(np.pi * e / .75) * (1 + .5 * sin(17, e)) + band(noise(len(e)), 200, 900) * np.sin(np.pi * e / .75) * .25, .24)
e = T(.2); c = metal(e, (900, 1900, 3100), 45) + sin(150, e) * np.exp(-e * 40); write('lock', place(.36, [(0, c), (.12, c)]), .3)
write('unlock', place(.7, [(0, c * .6), (.09, c), (.42, metal(T(.25), (1300, 2650, 4100), 16) * .35)]), .36)
def fill(top, s=.75):
    e = T(s); f = 170 + (top - 170) * (1 - (1 - e / s) ** 2.2); x = sweep(f) * np.sin(np.pi * np.clip(e / s, 0, 1)) ** .6 * .5 + sweep(f * 2) * np.sin(np.pi * e / s) * .12
    b = T(.07); return x + place(s, [(a, sweep(500 + 600 * rng.random() + 3000 * b) * np.sin(np.pi * b / .07) ** 2 * .3) for a in rng.uniform(0, s - .1, 10)])
write('fill1', fill(330), .24); write('fill2', fill(660), .26)
e = T(1.0); write('ding', sin(1046.5, e) * np.exp(-e * 6) + .45 * sin(2093, e) * np.exp(-e * 9) + .2 * sin(3140, e) * np.exp(-e * 16), .24)
e = T(1.1); write('hit', np.sin(2 * np.pi * (43 * e + 5 * (1 - np.exp(-e * 16)))) * np.exp(-e * 4.2) + band(noise(len(e)), 200, 2200) * np.exp(-e * 22) * .4 + sum(sin(f, e) for f in (196, 293.7, 392)) * np.exp(-e * 4) * .1, .42)
e = T(.9); w = np.exp(-((e - .28) / .16) ** 2); p = np.linspace(0, 1, len(e))
x = band(noise(len(e)), 900, 6000) * w * .7 + sweep(620 + 900 * p) * np.exp(-e * 9) * .7
write('send', x * (1 - .7 * p), .3, x * (.3 + .7 * p))
