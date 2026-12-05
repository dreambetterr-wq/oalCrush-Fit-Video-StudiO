"""SFX-only track for Reel #06 (no music, no voice). Pure numpy synthesis.

    python3 scripts/build-sfx-reel06.py events.json out.wav

events.json comes from scripts/reel06-events.ts (esbuild-bundled, run with node).
- a tick on every rep, each coach with its own pitch
- BRUK! (BUNNY hits the deck), a soft thud when MONDAY sits, KRAK! (SCALE)
- two bites, a light whoosh on each zoom
- the narrator lines (public/<path> WAVs at their story times), mixed over the SFX
- crowd "ooh" + chime when PROTEIN hits 40
"""
import json, sys, wave
import numpy as np

SR = 48000
ev = json.load(open(sys.argv[1]))
DUR = float(ev['seconds'])
n = int(SR * DUR); out = np.zeros(n)
rng = np.random.default_rng(606)


def ts(sec): return np.arange(int(SR * sec)) / SR


def add(at, sig, gain=1.0):
    i = int(at * SR)
    if i < 0: sig = sig[-i:]; i = 0
    if i >= n: return
    j = min(n, i + len(sig)); out[i:j] += gain * sig[: j - i]


def bandpass(x, centers, widths, gains):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    H = sum(g * np.exp(-0.5 * ((f - c) / w) ** 2) for c, w, g in zip(centers, widths, gains))
    return np.fft.irfft(X * H, len(x))


def norm(x): return x / (np.abs(x).max() + 1e-9)


def tick(freq):
    tt = ts(0.08)
    pop = np.sin(2 * np.pi * (freq * 0.5 * (1 + 2.5 * np.exp(-tt * 60))) * tt) * np.exp(-tt * 45)
    tk = (np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(2 * np.pi * freq * 2.01 * tt)) * np.exp(-tt * 110)
    return 0.6 * pop + tk


def impact(low, crunch, length=0.9):
    tt = ts(length)
    thump = np.sin(2 * np.pi * (low + 60 * np.exp(-tt * 25)) * tt) * np.exp(-tt * 7)
    snap = bandpass(rng.standard_normal(len(tt)), [crunch, crunch * 2.2], [crunch * 0.5, crunch], [1, 0.5]) * np.exp(-tt * 22)
    body = bandpass(rng.standard_normal(len(tt)), [500], [400], [1]) * np.exp(-tt * 9) * 0.5
    return norm(thump + 0.9 * norm(snap) + 0.6 * norm(body))


def whoosh(length, f0, f1):
    tt = ts(length); x = rng.standard_normal(len(tt)); o = np.zeros(len(tt)); seg = int(0.02 * SR)
    for a in range(0, len(tt), seg):
        c = f0 + (f1 - f0) * (a / len(tt))
        o[a:a + seg] = bandpass(x[a:a + seg * 2], [c], [c * 0.6], [1])[:len(o[a:a + seg])]
    return norm(o * np.sin(np.pi * np.clip(tt / length, 0, 1)) ** 1.5)


def beep(f, length):
    tt = ts(length)
    return np.sin(2 * np.pi * f * tt) * np.clip(tt / 0.004, 0, 1) * np.clip((length - tt) / 0.01, 0, 1)


# reps: one tick each (PROTEIN's quick final reps a little softer, so the run reads as a buzz)
VOICE = {'bunny': (2600, 0.16), 'monday': (1900, 0.16), 'scale': (1150, 0.24), 'protein': (1500, 0.24)}
for coach, times in ev['reps'].items():
    f, g = VOICE[coach]
    for at in times:
        gain = g
        if coach == 'protein' and at > ev['cleanAt']: gain *= 0.75
        if coach == 'protein' and at >= ev['win'] - 0.01: gain = g * 1.8
        add(at, tick(f), gain)

# zooms: a light whoosh in
for a, b in ev['zooms']:
    add(a - 0.02, whoosh(0.32, 700, 2600), 0.07)

# BRUK: heavy body drop
add(ev['bruk'], impact(48, 900), 0.95)
# MONDAY sits down: soft thud
tt = ts(0.6)
add(ev['monLand'], np.sin(2 * np.pi * (85 + 40 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 12), 0.45)
# KRAK: sharp crack + glass
krak = impact(55, 2600, 0.8)
tt = ts(0.8); crack = bandpass(rng.standard_normal(len(tt)), [3500], [1800], [1]) * np.exp(-tt * 55)
glass = sum(np.sin(2 * np.pi * rng.uniform(3000, 7500) * tt + rng.uniform(0, 6)) * np.exp(-tt * rng.uniform(8, 18)) * (tt > rng.uniform(0.01, 0.12)) for _ in range(14))
add(ev['krak'], norm(krak + 0.8 * norm(crack) + 0.35 * norm(glass)), 0.9)

# bites: a soft crunch each
for at in ev['bites']:
    add(at, norm(bandpass(rng.standard_normal(int(0.12 * SR)), [1800, 4200], [600, 1200], [1, 0.5])) * np.exp(-ts(0.12) * 30), 0.18)
# 40 (the win): crowd "ooh" + bright chime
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
add(ev['win'] + 0.05, norm(crowd), 0.5)
tt = ts(1.4); chime = np.zeros(len(tt))
for i, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
    d = int(i * 0.07 * SR); e = np.exp(-tt[: len(tt) - d] * 3.5)
    chime[d:] += (np.sin(2 * np.pi * f * tt[: len(tt) - d]) + 0.25 * np.sin(2 * np.pi * 2 * f * tt[: len(tt) - d])) * e
add(ev['win'] + 0.02, norm(chime), 0.28)
# end card whoosh
add(ev['endCard'] + 0.05, whoosh(0.6, 400, 3000), 0.12)

out = out / max(1e-9, np.abs(out).max()) * 0.55
# narrator on top (calm, clearly louder than the SFX)
import os
for at, rel in ev.get('narration', []):
    with wave.open(os.path.join('public', rel)) as w:
        sr, ch, n = w.getframerate(), w.getnchannels(), w.getnframes()
        v = np.frombuffer(w.readframes(n), '<i2').astype(float).reshape(-1, ch).mean(1) / 32768
    if sr != SR:
        v = np.interp(np.arange(int(len(v) * SR / sr)) * sr / SR, np.arange(len(v)), v)
    v = v / (np.abs(v).max() + 1e-9) * 0.85
    i = int(at * SR); j = min(len(out), i + len(v))
    out[i:j] = out[i:j] * 0.6 + v[: j - i]
out = np.clip(out, -0.98, 0.98)
pcm = (np.stack([out, out], 1) * 32767).astype('<i2')
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('sfx', sys.argv[2], f'{DUR}s')
