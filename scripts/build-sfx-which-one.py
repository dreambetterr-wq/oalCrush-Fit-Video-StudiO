"""SFX track for Reel #05 v2 (both versions; no music, no voice). Pure numpy synthesis.

usage: python3 scripts/build-sfx-which-one.py events.json out.wav
events.json comes from scripts/which-one-events.ts (esbuild-bundled, run with node).
- a pop + tick on every rep, each coach with its own pitch
- BRUK! when EGO hits the sand, with a crowd "ooh"
- KRAK! when OBSESSION collapses
- a soft thud when MOTIVATION drops, a sparkle chime on DISCIPLINE's 70
- a very low ambience (day wind → night crickets)"""
import json, sys, wave
import numpy as np

SR = 48000; DUR = 35.0
n = int(SR * DUR); out = np.zeros(n)
rng = np.random.default_rng(5)
t = np.arange(n) / SR
ev = json.load(open(sys.argv[1]))

def add(at, sig, gain=1.0):
    i = int(at * SR)
    if i < 0: sig = sig[-i:]; i = 0
    if i >= n: return
    j = min(n, i + len(sig)); out[i:j] += gain * sig[: j - i]

def ts(sec): return np.arange(int(SR * sec)) / SR

def bandpass(x, centers, widths, gains):
    """FFT formant filter: sum of gaussian bands."""
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    H = sum(g * np.exp(-0.5 * ((f - c) / w) ** 2) for c, w, g in zip(centers, widths, gains))
    return np.fft.irfft(X * H, len(x))

def tick(freq):
    tt = ts(0.09)
    # pop: a fast downward blip, then the bright tick
    pop = np.sin(2 * np.pi * (freq * 0.5 * (1 + 2.5 * np.exp(-tt * 60))) * tt) * np.exp(-tt * 45)
    tk = (np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(2 * np.pi * freq * 2.01 * tt)) * np.exp(-tt * 110)
    return 0.6 * pop + tk

VOICE = {'motivation': (2600, 0.17), 'ego': (2100, 0.2), 'discipline': (1500, 0.3), 'obsession': (1150, 0.3)}
for coach, times in ev['reps'].items():
    if coach not in VOICE: continue
    f, g = VOICE[coach]
    for at in times:
        gain = g * (1 + 0.5 * np.clip((at - 19) / 6, 0, 1)) if coach == 'obsession' else g
        if coach == 'discipline' and at > ev['win'] - 0.05: gain *= 1.6
        add(at, tick(f), gain)

def impact(low, crunch, length=0.9):
    tt = ts(length)
    thump = np.sin(2 * np.pi * (low + 60 * np.exp(-tt * 25)) * tt) * np.exp(-tt * 7)
    snap = bandpass(rng.standard_normal(len(tt)), [crunch, crunch * 2.2], [crunch * 0.5, crunch], [1, 0.5]) * np.exp(-tt * 22)
    sand = bandpass(rng.standard_normal(len(tt)), [600], [500], [1]) * np.exp(-tt * 9) * 0.5
    s = thump + 0.9 * snap / (np.abs(snap).max() + 1e-9) + 0.6 * sand / (np.abs(sand).max() + 1e-9)
    return s / np.abs(s).max()

# BRUK: heavy body drop (low thump + sand)
add(ev['egoLand'], impact(48, 900), 0.95)
# KRAK: sharper crack on top of the thump
krak = impact(55, 2600, 0.8)
tt = ts(0.8); crack = bandpass(rng.standard_normal(len(tt)), [3500], [1800], [1]) * np.exp(-tt * 55)
add(ev['obsLand'], krak + 0.8 * crack / np.abs(crack).max(), 0.9)
# MOTIVATION drops off the bar: soft thud
tt = ts(0.6)
add(ev['motLand'], np.sin(2 * np.pi * (85 + 40 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 12), 0.4)

# crowd "ooh" while EGO falls: ~40 voices on an "oo" vowel, rising then sinking
L = 2.4; tt = ts(L); crowd = np.zeros(len(tt))
for k in range(40):
    f0 = rng.uniform(105, 270)
    glide = 1 + 0.12 * np.sin(np.pi * np.clip(tt / 1.6, 0, 1)) - 0.1 * np.clip((tt - 1.0) / 1.4, 0, 1)
    vib = 1 + 0.012 * np.sin(2 * np.pi * rng.uniform(4.5, 6.5) * tt + rng.uniform(0, 6))
    ph = 2 * np.pi * np.cumsum(f0 * glide * vib) / SR
    v = sum(np.sin(h * ph) / h for h in range(1, 12))
    d = rng.uniform(0, 0.12)
    env = np.clip((tt - d) / 0.18, 0, 1) * np.exp(-np.clip(tt - 0.9 - d, 0, None) * 1.6)
    crowd += v * env * rng.uniform(0.6, 1.0)
crowd = bandpass(crowd, [320, 800, 2400], [120, 220, 500], [1, 0.45, 0.06])
breath = bandpass(rng.standard_normal(len(tt)), [500], [400], [1]) * np.clip(tt / 0.2, 0, 1) * np.exp(-tt * 1.8)
crowd = crowd / np.abs(crowd).max() + 0.12 * breath / np.abs(breath).max()
add(ev['egoRelease'] + 0.05, crowd, 0.55)

# the win: a bright arpeggio + sparkle
tt = ts(1.4); chime = np.zeros(len(tt))
for i, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
    d = int(i * 0.07 * SR)
    e = np.exp(-tt[: len(tt) - d] * 3.5)
    chime[d:] += (np.sin(2 * np.pi * f * tt[: len(tt) - d]) + 0.25 * np.sin(2 * np.pi * 2 * f * tt[: len(tt) - d])) * e
spark = bandpass(rng.standard_normal(len(tt)), [7000], [2500], [1]) * (rng.random(len(tt)) > 0.997) * 30 * np.exp(-tt * 2.5)
add(ev['win'] + 0.02, chime / np.abs(chime).max() + 0.25 * np.clip(spark, -1, 1), 0.35)

# very low ambience: wind by day → crickets at night
noise = rng.standard_normal(n)
wind = np.convolve(noise, np.ones(400) / 400, mode='same') * 6
day = np.clip(1 - (t - 16) / 6, 0, 1)
night = np.clip((t - 19) / 4, 0, 1)
chirp = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 28 * t) > 0.3) * (np.sin(2 * np.pi * 0.9 * t) > 0)
out += 0.05 * wind * day + 0.022 * chirp * night
# loop edge: the last second fades to the opening level (the picture cross-fades too)
f = int(SR * 0.8); out[-f:] *= np.linspace(1, 0.0, f); out[:int(SR * 0.3)] *= np.linspace(0.0, 1, int(SR * 0.3)) ** 0.5
out = out / max(1e-9, np.abs(out).max()) * 0.8
pcm = (np.stack([out, out], 1) * 32767).astype('<i2')
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
