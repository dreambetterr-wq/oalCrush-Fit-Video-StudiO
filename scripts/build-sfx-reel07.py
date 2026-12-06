"""SFX-only track for Reel #07 (no music, no voice: the trending sound is added in the app).

    python3 scripts/build-sfx-reel07.py out.wav

Times mirror src/reels/reel07/story.ts:
- bubble pops ("Monday..." / "Next Monday..."), chip crunches on every bite
- scale beeps while the reading climbs, a ding at 150 g, a soft set-down
- footsteps on both climbs, dumbbell clinks (pick up / set down), a soft grunt-less whoosh per curl
- phone swipe + pop for the plan callout, a soft pop for each text pill (open loops + CTA)
"""
import sys, wave
import numpy as np

SR = 48000
DUR = 17.5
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
for at in [1.0, 4.6, 8.3, 11.65]: add(at, pop(620), 0.35)
# chips: one crunch per bite (u ≈ .6 of 1.25 s)
for b in [1.7, 4.3, 6.9, 8.6, 12.3, 15.0]:
    add(b + 0.08, bandpass(rng.standard_normal(int(0.25 * SR)), [2500], [1500], [1]) * np.exp(-ts(0.25) * 18) * 0.25, 0.5)  # rustle
    add(b + 0.74, crunch(), 0.55); add(b + 0.98, crunch(), 0.35)
# scale: chicken lands, the reading climbs, ding at 150 g
add(1.2, thunk(), 0.25)
for k in range(5): add(1.3 + k * 0.12, beep(2300 + 80 * k), 0.12)
add(1.95, ding(), 0.3)
add(3.55 + 0.52 * 0.9, thunk(), 0.4)  # meal set on step 2
# climbs (heavy on DAY 1, lighter on WEEK 4)
for at, h in [(4.62, 1.0), (4.88, 1.0), (5.1, 0.9), (9.42, 0.7), (9.66, 0.7), (9.9, 0.6)]: add(at, step(h), 0.6)
# dumbbells: picked up, a soft swing per curl, set down
add(5.35 + 0.45 * 0.9, clink(), 0.35)
for k in range(4): add(6.25 + k * 0.55 + 0.1, whoosh(0.3, 300, 700), 0.08)
add(8.45 + 0.45 * 0.8, clink(), 0.35)
# the plan
add(12.5, whoosh(0.4, 600, 2200), 0.2)
add(13.05, pop(480), 0.45); add(13.1, ding() * 0.6, 0.18)
# open loops + CTA pills
for at in [2.0, 4.0, 8.0, 13.3]: add(at, pop(700), 0.3)
add(14.6, pop(900), 0.2)  # follow line
# hook: punch-out whoosh on frame 0
add(0.0, whoosh(0.45, 2400, 500), 0.35)
# BODY 3 surprise: zoom-in whoosh + a cartoon 'boing' as LEFT's jaw drops
add(10.25, whoosh(0.35, 500, 2600), 0.3)
tb = ts(0.6); add(10.5, np.sin(2 * np.pi * (220 + 140 * np.sin(2 * np.pi * 9 * tb) * np.exp(-tb * 4)) * tb) * np.exp(-tb * 5), 0.45)
add(11.3, whoosh(0.3, 2200, 600), 0.2)

out = out / max(1e-9, np.abs(out).max()) * 0.85
# 30 ms fades
f = int(0.03 * SR); out[:f] *= np.linspace(0, 1, f); out[-f:] *= np.linspace(1, 0, f)
pcm = (np.stack([out, out], 1) * 32767).astype(np.int16)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('wrote', sys.argv[1], f'{DUR:.1f}s')
