"""Music + SFX for Reel #08 "Where does fat go?" (26 s). All synthesised here, no samples.

    python3 scripts/build-sfx-reel08.py out.wav

Times mirror src/reels/reel08/story.ts:
- HOOK: falling whoosh, BASS SLAM on the scale (0.38), fast scale ticks to 10.0, puff when the fat vanishes
- QUIZ (1.5-12.0): tense minimal pulse (heartbeat kick + dark drone + ticking hat), a whoosh into each guess,
  a hard X STAMP per wrong guess, toilet-roll flutter, muscle crack, thermal beep
- 12.0-14.5: SILENCE (open loop)
- REVEAL: a slow cold exhale, a satisfying warm swell, shimmer on the match cut to the molecules
- DATA: whoosh in, a soft DING on "84%", ticks on the rows · TWIST: low hit · CTA: pops
"""
import sys, wave
import numpy as np

SR = 48000
DUR = 26.0
n = int(SR * DUR)
music = np.zeros(n)
sfx = np.zeros(n)
rng = np.random.default_rng(808)


def ts(sec): return np.arange(int(SR * sec)) / SR


def add(buf, at, sig, gain=1.0):
    i = int(at * SR)
    if i >= n: return
    j = min(n, i + len(sig)); buf[i:j] += gain * sig[: j - i]


def bandpass(x, centers, widths, gains):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    H = sum(g * np.exp(-0.5 * ((f - c) / w) ** 2) for c, w, g in zip(centers, widths, gains))
    return np.fft.irfft(X * H, len(x))


def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))


def norm(x): return x / (np.abs(x).max() + 1e-9)


def env_ad(t, a, d): return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)


# ── SFX ──
def whoosh(d=0.45, f0=300, f1=2500):
    t = ts(d); x = rng.standard_normal(len(t))
    # sweeping band: filter in chunks
    out = np.zeros(len(t)); L = 1024
    for k in range(0, len(t), L):
        c = f0 + (f1 - f0) * (k / len(t)) ** 1.5
        seg = x[k:k + L]
        out[k:k + L] = bandpass(seg, [c], [c * 0.5], [1])[: len(seg)]
    return norm(out) * np.sin(np.pi * t / d) ** 2


def slam():
    t = ts(1.2)
    sub = np.sin(2 * np.pi * (38 + 70 * np.exp(-t * 18)) * t) * np.exp(-t * 3.2)
    thump = lowpass(rng.standard_normal(len(t)), 400) * np.exp(-t * 22)
    crack = bandpass(rng.standard_normal(len(t)), [2500], [1500], [1]) * np.exp(-t * 60)
    return norm(1.0 * sub + 0.8 * norm(thump) + 0.25 * norm(crack))


def tick(f=3200, d=0.025):
    t = ts(d); return np.sin(2 * np.pi * f * t) * np.exp(-t * 180)


def puff():
    t = ts(0.7); x = bandpass(rng.standard_normal(len(t)), [900, 2500], [600, 1500], [1, 0.5])
    return norm(x) * env_ad(t, 0.03, 0.18)


def stamp():
    t = ts(0.5)
    thud = np.sin(2 * np.pi * (60 + 90 * np.exp(-t * 30)) * t) * np.exp(-t * 9)
    buzz = np.sign(np.sin(2 * np.pi * 110 * t)) * np.exp(-t * 12) * (t < 0.22)
    hit = bandpass(rng.standard_normal(len(t)), [1800], [900], [1]) * np.exp(-t * 40)
    return norm(thud + 0.35 * lowpass(buzz, 1400) + 0.5 * norm(hit))


def flutter(d=1.3):
    t = ts(d); x = bandpass(rng.standard_normal(len(t)), [1500, 4000], [900, 1800], [1, 0.5])
    am = 0.5 + 0.5 * np.sign(np.sin(2 * np.pi * (14 + 10 * t) * t))
    return norm(x) * am * np.sin(np.pi * t / d)


def crack():
    t = ts(0.6); o = np.zeros(len(t))
    for k in range(6):
        a = int(rng.uniform(0, 0.12) * SR); L = int(0.03 * SR)
        o[a:a + L] += bandpass(rng.standard_normal(L), [3000], [2000], [1]) * np.exp(-np.arange(L) / SR * 120) * rng.uniform(0.5, 1)
    snap = np.sin(2 * np.pi * (90 + 60 * np.exp(-t * 25)) * t) * np.exp(-t * 14)
    return norm(norm(o) + 0.6 * snap)


def beep(f=2000, d=0.09):
    t = ts(d); return np.sin(2 * np.pi * f * t) * np.minimum(1, t * 300) * np.minimum(1, (d - t) * 300)


def exhale(d=1.4):
    t = ts(d); x = bandpass(rng.standard_normal(len(t)), [500, 1400], [350, 900], [1, 0.45])
    return norm(x) * env_ad(t, 0.18, 0.55)


def shimmer(d=1.6):
    t = ts(d); o = np.zeros(len(t))
    for f in [1318.5, 1760, 2217.5, 2637, 3520]:
        o += np.sin(2 * np.pi * f * t + rng.uniform(0, 6)) * (0.5 + 0.5 * np.sin(2 * np.pi * rng.uniform(5, 9) * t))
    return norm(o) * env_ad(t, 0.05, 0.5)


def ding():
    t = ts(1.2)
    return norm(np.sin(2 * np.pi * 1568 * t) + 0.5 * np.sin(2 * np.pi * 2352 * t) + 0.25 * np.sin(2 * np.pi * 3136 * t)) * np.exp(-t * 4)


def pop(f0=600):
    t = ts(0.12); return np.sin(2 * np.pi * (f0 * (1 + 1.6 * np.exp(-t * 50))) * t) * np.exp(-t * 32)


def lowhit():
    t = ts(1.0); return np.sin(2 * np.pi * (45 + 40 * np.exp(-t * 12)) * t) * np.exp(-t * 3.5)


# HOOK
add(sfx, 0.0, whoosh(0.4, 200, 1800), 0.35)
add(sfx, 0.38, slam(), 1.0)
for k in range(10): add(sfx, 0.4 + k * 0.038, tick(2600 + 60 * k), 0.25)
add(sfx, 0.8, beep(2400, 0.12), 0.3)
add(sfx, 1.02, puff(), 0.55)
add(sfx, 1.5, whoosh(0.35, 400, 2600), 0.3)
# QUIZ
GUESS = [(3.0, 5.2), (5.2, 7.4), (7.4, 9.6), (9.6, 12.0)]
for a, b in GUESS:
    add(sfx, a - 0.12, whoosh(0.35, 500, 3000), 0.35)
    add(sfx, b - 0.6, stamp(), 0.95)
add(sfx, 3.4, bandpass(rng.standard_normal(int(0.25 * SR)), [5000], [2000], [1]) * np.exp(-ts(0.25) * 20), 0.08)  # drip
add(sfx, 5.3, flutter(1.3), 0.3)
add(sfx, 8.9, crack(), 0.7)
add(sfx, 9.75, beep(1900), 0.25); add(sfx, 9.9, beep(1900), 0.25)
# REVEAL
add(sfx, 14.85, exhale(1.4), 0.6)
add(sfx, 15.85, whoosh(0.5, 300, 4000), 0.25)
add(sfx, 16.05, shimmer(1.6), 0.25)
add(sfx, 16.4, pop(520), 0.35)
# DATA
add(sfx, 18.5, whoosh(0.35, 400, 2600), 0.3)
add(sfx, 19.3, ding(), 0.4)
add(sfx, 19.9, tick(2200, 0.04), 0.3); add(sfx, 20.2, tick(2400, 0.04), 0.3)
# TWIST + CTA
add(sfx, 21.95, whoosh(0.35, 400, 2600), 0.3)
add(sfx, 22.05, lowhit(), 0.6)
add(sfx, 24.2, pop(700), 0.45); add(sfx, 24.45, pop(900), 0.35)

# ── MUSIC ──
BPM = 120.0
beat = 60 / BPM
# quiz pulse 1.5 → 12.0 (hard stop): heartbeat kick on every beat, dark drone, ticking hat, rising tension
q0, q1 = 1.5, 12.0
k = 0
while q0 + k * beat < q1 - 0.05:
    at = q0 + k * beat
    lvl = 0.55 + 0.45 * (at - q0) / (q1 - q0)
    t = ts(0.35)
    kick = np.sin(2 * np.pi * (48 + 50 * np.exp(-t * 30)) * t) * np.exp(-t * 11)
    add(music, at, kick, 0.55 * lvl)
    add(music, at + beat * 0.25, kick, 0.25 * lvl)  # heartbeat double
    hat = bandpass(rng.standard_normal(int(0.05 * SR)), [8000], [2500], [1]) * np.exp(-ts(0.05) * 90)
    add(music, at + beat * 0.5, hat, 0.08 * lvl)
    k += 1
t = ts(q1 - q0)
drone = (np.sin(2 * np.pi * 55 * t) + 0.5 * np.sin(2 * np.pi * 82.4 * t) + 0.25 * np.sin(2 * np.pi * 110 * t * (1 + 0.002 * np.sin(2 * np.pi * 0.3 * t))))
drone *= np.minimum(1, t / 0.8) * (0.6 + 0.4 * t / (q1 - q0))
add(music, q0, drone, 0.12)
# hard stop at 12.0
music[int(12.0 * SR):int(14.5 * SR)] = 0
# reveal swell 14.5 → 26: warm A major pad, rises to 17, sits under the data card and CTA
s0 = 14.5
t = ts(DUR - s0)
pad = np.zeros(len(t))
for f, g in [(110, 0.5), (220, 0.6), (277.2, 0.45), (329.6, 0.45), (440, 0.3), (554.4, 0.18)]:
    pad += g * (np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * f * 1.003 * t))
swell = np.minimum(1, (t / 2.4) ** 2) * (1 - 0.35 * np.clip((t - 4.5) / 2, 0, 1))
fade = np.clip((DUR - s0 - t) / 0.4, 0, 1)
add(music, s0, lowpass(pad, 1800) * swell * fade, 0.09)

mix = 0.85 * music + sfx
mix = np.tanh(mix * 1.2) / np.tanh(1.2)
mix = mix / max(1e-9, np.abs(mix).max()) * 0.89
f = int(0.02 * SR); mix[:f] *= np.linspace(0, 1, f); mix[-f:] *= np.linspace(1, 0, f)
st = np.stack([mix, mix], 1)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((st * 32767).astype('<i2').tobytes())
print('wrote', sys.argv[1], f'{DUR}s')
