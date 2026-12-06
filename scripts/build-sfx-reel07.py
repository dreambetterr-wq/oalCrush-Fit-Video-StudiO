"""SFX-only track for Reel #07 (no music, no voice: the trending sound is added in the app).

    python3 scripts/build-sfx-reel07.py out.wav

Times mirror src/reels/reel07/story.ts (V6, 16 s):
- bubble pops ("Monday..." / "Next Monday..."), a soft pop for each caption pill + the CTA
- DAY 1: fork clinks, two bites, the plate pops away · footsteps on the 3 climbs
- WEEK 4: phone pop, a double beep for the nutrition bubble
- WEEK 8: dumbbells hop into his hands (whoosh + clink), a whoosh per curl, a thunk when set down
- WEEK 12: scale beeps + ding (-12kg), steps off, fist whoosh, "I DID IT!" pop, crown ding
"""
import sys, wave
import numpy as np

SR = 48000
DUR = 16.0
n = int(SR * DUR); out = np.zeros(n)
rng = np.random.default_rng(707)


def ts(sec): return np.arange(int(SR * sec)) / SR


def add(at, sig, gain=1.0):
    i = int(at * SR)
    if i >= n: return
    j = min(n, i + len(sig)); out[i:j] += gain * sig[: j - i]


def bandpass(x, centers, widths, gains):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    H = sum(g * np.exp(-0.5 * ((f - c) / w) ** 2) for c, w, g in zip(centers, widths, gains))
    return np.fft.irfft(X * H, len(x))


def norm(x): return x / (np.abs(x).max() + 1e-9)


def pop(f0=520):
    t = ts(0.12)
    return np.sin(2 * np.pi * (f0 * (1 + 1.6 * np.exp(-t * 50))) * t) * np.exp(-t * 32)


def beep(f=2400, d=0.07):
    t = ts(d)
    return np.sin(2 * np.pi * f * t) * np.minimum(1, t * 400) * np.minimum(1, (d - t) * 400)


def ding():
    t = ts(0.9)
    return (np.sin(2 * np.pi * 1760 * t) + 0.5 * np.sin(2 * np.pi * 2640 * t) + 0.25 * np.sin(2 * np.pi * 3520 * t)) * np.exp(-t * 5)


def crunch():
    t = ts(0.32); o = np.zeros(len(t))
    for k in range(5):
        a = int(rng.uniform(0, 0.2) * SR); L = int(0.05 * SR)
        burst = bandpass(rng.standard_normal(L), [3500, 6500], [1500, 2500], [1, 0.6]) * np.exp(-np.arange(L) / SR * 70)
        o[a:a + L] += norm(burst) * rng.uniform(0.5, 1)
    return norm(o)


def step(heavy=1.0):
    t = ts(0.18)
    thud = np.sin(2 * np.pi * (70 + 50 * np.exp(-t * 40)) * t) * np.exp(-t * 28)
    scuff = bandpass(rng.standard_normal(len(t)), [900], [700], [1]) * np.exp(-t * 45)
    return norm(heavy * thud + 0.35 * norm(scuff))


def clink():
    t = ts(0.5)
    return norm(sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) for f, d in [(1320, 9), (2210, 12), (3480, 18)]) + 0.5 * norm(bandpass(rng.standard_normal(len(t)), [4000], [2000], [1])) * np.exp(-t * 60))


def thunk():
    t = ts(0.25)
    return norm(np.sin(2 * np.pi * (140 + 80 * np.exp(-t * 50)) * t) * np.exp(-t * 22) + 0.3 * bandpass(rng.standard_normal(len(t)), [1200], [600], [1]) * np.exp(-t * 50))


def whoosh(length, f0, f1):
    t = ts(length); x = rng.standard_normal(len(t)); o = np.zeros(len(t)); seg = int(0.02 * SR)
    for a in range(0, len(t), seg):
        c = f0 + (f1 - f0) * (a / len(t))
        o[a:a + seg] = bandpass(x[a:a + seg * 2], [c], [c * 0.6], [1])[:len(o[a:a + seg])]
    return norm(o) * np.sin(np.pi * t / length)


# bubbles
for at in [1.0, 5.0, 9.0]: add(at, pop(620), 0.35)
# captions + CTA (+ follow line, phone mockup)
for at in [0.02, 2.0, 4.0, 8.0, 14.0]: add(at, pop(700), 0.3)
add(14.1, pop(520), 0.25); add(14.25, pop(900), 0.2)
# DAY 1: fork picked up / put back, two bites, the plate pops away
add(0.8, clink() * 0.5, 0.15); add(3.0, clink() * 0.5, 0.15)
for a, b in [(0.7, 1.75), (1.85, 2.9)]:
    add(a + 0.4, crunch(), 0.3); add(a + 0.6, crunch(), 0.2)
add(3.22, pop(420), 0.35)
# climbs
for a in [3.45, 7.45, 11.35]:
    for k, d in enumerate([0.15, 0.4, 0.65]): add(a + d, step(1.0 - 0.15 * k), 0.55)
# WEEK 4: phone, nutrition beeps
add(4.3, pop(560), 0.3)
add(4.75, beep(2300), 0.15); add(4.88, beep(2600), 0.15)
# WEEK 8: dumbbells hop into his hands, 2 curls, they pop away as he climbs on
add(7.47, whoosh(0.35, 400, 1400), 0.18); add(7.85, clink(), 0.35)
for a in [8.55, 9.7]: add(a + 0.1, whoosh(0.5, 300, 700), 0.08)
add(11.37, pop(460), 0.3)
# WEEK 12: scale reading, step off, fist, I DID IT, crown
for k in range(4): add(12.15 + k * 0.1, beep(2300 + 80 * k), 0.12)
add(12.3, ding(), 0.3)
add(14.12, step(0.7), 0.45); add(14.35, step(0.6), 0.4)
# the fist rises 14.0→14.3; fist + crown + "I DID IT!" land together at 14.3
add(14.0, whoosh(0.3, 500, 2200), 0.2)
add(14.3, pop(800), 0.4)
add(14.3, ding(), 0.35); add(14.33, ding() * 0.5, 0.15)

out = out / max(1e-9, np.abs(out).max()) * 0.85
# 30 ms fades
f = int(0.03 * SR); out[:f] *= np.linspace(0, 1, f); out[-f:] *= np.linspace(1, 0, f)
pcm = (np.stack([out, out], 1) * 32767).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', sys.argv[1], f'{DUR:.1f}s')
