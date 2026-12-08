"""Reel #10 v2 Darija cut: the soundtrack (no voice, so the music carries the reel). Synthesised here, no
samples, no lyrics. A North-African flavoured groove at 104 bpm in A minor pentatonic: a plucked
low "guembri" riff, shuffled metal "krakeb" clicks, kick + clap, a soft pad. Synced to the edit:
a whoosh on every scene change, a riser into the 110 km pull-back, an impact on every number, and a
small tick for each can dropping into the 30-can grid.

    python3 scripts/build-music-reel10v2-darija.py src/reels/reel10v2/music-cues-darija.json public/audio/reel-10-v2-darija/music.wav
"""
import json, sys, wave
import numpy as np

cues = json.load(open(sys.argv[1]))
SR = 48000
DUR = cues['seconds']
n = int(SR * DUR) + SR // 10
L = np.zeros(n); R = np.zeros(n)
rng = np.random.default_rng(1010)
BPM = 104
beat = 60 / BPM
bar = 4 * beat


def ts(sec): return np.arange(int(SR * sec)) / SR


def add(at, sig, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= n or i + len(sig) <= 0: return
    if i < 0: sig = sig[-i:]; i = 0
    j = min(n, i + len(sig))
    gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    L[i:j] += gain * gl * sig[: j - i]; R[i:j] += gain * gr * sig[: j - i]


def filt(x, lo=None, hi=None):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    if hi: X = X / (1 + (f / hi) ** 4)
    if lo: X = X * (1 - 1 / (1 + (f / lo) ** 4))
    return np.fft.irfft(X, len(x))


def hz(m): return 440 * 2 ** ((m - 69) / 12)


def pluck(m, dur=0.45, bright=1.0):
    t = ts(dur)
    saw = sum(np.sin(2 * np.pi * hz(m) * k * t) / k * np.exp(-t * (3 + k * 3 / bright)) for k in range(1, 9))
    return saw * np.minimum(1, t / 0.004)


# A minor pentatonic riff (guembri-like), 8 eighths per bar, 2-bar phrase
RIFF = [[45, None, 45, 48, 50, None, 52, 50], [48, None, 45, 43, 45, None, 40, 43]]
SWING = 0.08 * beat  # shuffled off-beats
nbars = int(DUR / bar) + 1
for b in range(nbars):
    at = b * bar
    # pad: Am / G / F / Em, low and soft
    ch = [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 55, 59]][b % 4]
    tb = ts(bar + 0.5)
    pad = sum(np.sin(2 * np.pi * hz(m) * tb * (1 + d)) for m in ch for d in (-0.002, 0.002))
    env = np.minimum(1, tb / 0.4) * np.clip((bar + 0.5 - tb) / 0.5, 0, 1)
    add(at, filt(pad, hi=1200) * env, 0.035, -0.25); add(at, filt(pad, hi=1200) * env, 0.035, 0.25)
    for k, m in enumerate(RIFF[b % 2]):
        if m is None: continue
        add(at + k * beat / 2 + (SWING if k % 2 else 0), filt(pluck(m), hi=1800), 0.22)
    for k in range(4):
        tk = ts(0.35)  # kick on 1 and 3, a ghost kick before 3
        if k in (0, 2): add(at + k * beat, np.sin(2 * np.pi * (50 + 80 * np.exp(-tk / 0.025)) * tk) * np.exp(-tk / 0.14), 0.55)
        if k in (1, 3):  # clap
            tc = ts(0.18)
            c = filt(rng.standard_normal(len(tc)), lo=900, hi=6000) * (np.exp(-tc / 0.03) + 0.6 * np.exp(-np.maximum(0, tc - 0.012) / 0.05) * (tc > 0.012))
            add(at + k * beat, c, 0.16, 0.1)
        # krakeb: two metal clicks per beat in a shuffle (on the beat + the last triplet)
        for off, g in ((0, 0.11), (2 * beat / 3, 0.075)):
            tq = ts(0.07)
            q = filt(rng.standard_normal(len(tq)), lo=3500, hi=11000) * np.exp(-tq / 0.012)
            q2 = np.concatenate([np.zeros(int(0.012 * SR)), q[: len(q) - int(0.012 * SR)]])  # the double "clack"
            add(at + k * beat + off, q + 0.7 * q2, g, 0.35 if off else -0.35)

# whoosh on each scene change
for s in cues['scenes']:
    tw = ts(0.45)
    sw = filt(rng.standard_normal(len(tw)), lo=400, hi=5000) * np.sin(np.pi * tw / 0.45) ** 2
    add(s - 0.3, sw, 0.12)
# riser into the 110 km pull-back
a, b = cues['riser']
tr = ts(b - a)
noise = rng.standard_normal(len(tr))
ris = np.zeros(len(tr)); seg = int(0.05 * SR)
for i in range(0, len(tr), seg):  # a sweep: band moves up over time
    k = i / len(tr)
    ris[i:i + seg] = filt(noise[i:i + seg] if len(noise[i:i + seg]) == seg else np.pad(noise[i:], (0, seg - len(noise[i:]))), lo=300 + 3000 * k, hi=800 + 7000 * k)[: len(ris[i:i + seg])]
add(a, ris * (tr / tr[-1]) ** 2, 0.25)
# impact on every number
for h in cues['hits']:
    ti = ts(0.9)
    boom = np.sin(2 * np.pi * (42 + 60 * np.exp(-ti / 0.04)) * ti) * np.exp(-ti / 0.35)
    shim = filt(rng.standard_normal(len(ti)), lo=5000, hi=12000) * np.exp(-ti / 0.25)
    add(h, boom, 0.55); add(h, shim, 0.06)
# a tick for each can landing in the grid
for i, c in enumerate(cues['cans']):
    tt = ts(0.08)
    add(c, np.sin(2 * np.pi * hz(76 + (i // 6) * 2) * tt) * np.exp(-tt / 0.02), 0.07, -0.5 + (i % 6) / 5)

L = L[: int(SR * DUR)]; R = R[: int(SR * DUR)]
fade = np.ones(len(L)); m = int(1.0 * SR); fade[-m:] = np.linspace(1, 0, m)
fi = int(0.02 * SR); fade[:fi] *= np.linspace(0, 1, fi)
st = np.stack([L * fade, R * fade], 1)
st = np.tanh(st / np.abs(st).max() * 1.6) / np.tanh(1.6) * 0.92  # gentle glue / limiter
with wave.open(sys.argv[2], 'wb') as wv:
    wv.setnchannels(2); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((st * 32767).astype('<i2').tobytes())
print('ok', sys.argv[2])
