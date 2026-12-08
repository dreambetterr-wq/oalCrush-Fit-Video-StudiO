"""Light SFX for Reel #09 "3 Staircases" (26 s): footsteps + one slide. No music (added in the app).

    python3 scripts/build-sfx-reel09.py out.wav

Footfalls mirror src/reels/reel09/story.ts + Climber.stairWalk: footfall m lands when the
progress p crosses 1 + m*n (CONSISTENCY n=2, CRASH DIET n=3, MOTIVATION n=3).
- CONSISTENCY: soft, even steps (centre)        - CRASH DIET: quicker, harder steps (left)
- MOTIVATION: steps during its runs only (right) - one SLIDE (9.8 slip thump, 10.25-11.8 bumpy slide)
All synthesised here, no samples.
"""
import sys, wave
import numpy as np

SR = 48000
DUR = 26.0
n = int(SR * DUR)
L = np.zeros(n); R = np.zeros(n)
rng = np.random.default_rng(909)


def ts(sec): return np.arange(int(SR * sec)) / SR


def add(at, sig, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= n or at < 0: return
    j = min(n, i + len(sig))
    gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    L[i:j] += gain * gl * sig[: j - i]; R[i:j] += gain * gr * sig[: j - i]


def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))


def bandpass(x, c, w):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * np.exp(-0.5 * ((f - c) / w) ** 2), len(x))


def norm(x): return x / (np.abs(x).max() + 1e-9)


def step(hard=0.5):
    """a sneaker on stone: low knock + short scuff"""
    t = ts(0.16)
    knock = np.sin(2 * np.pi * (95 + 40 * hard) * t) * np.exp(-t / 0.025)
    scuff = bandpass(rng.standard_normal(len(t)), 1800 + 1400 * hard, 900) * np.exp(-t / (0.012 + 0.01 * hard))
    return norm(0.8 * knock + (0.35 + 0.4 * hard) * norm(scuff))


# ── progress curves (ported from story.ts) ──
def lin(t, a, b): return min(1.0, max(0.0, (t - a) / (b - a)))
def smooth(x): return x * x * (3 - 2 * x)


def monotone(keys):
    k = len(keys)
    d = [(keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]) for i in range(k - 1)]
    m = [d[0] if i == 0 else d[k - 2] if i == k - 1 else 0 if d[i - 1] * d[i] <= 0 else (d[i - 1] + d[i]) / 2 for i in range(k)]
    for i in range(k - 1):
        a, b = m[i] / d[i], m[i + 1] / d[i]
        s = a * a + b * b
        if s > 9:
            tau = 3 / np.sqrt(s); m[i] = tau * a * d[i]; m[i + 1] = tau * b * d[i]

    def f(t):
        if t <= keys[0][0]: return keys[0][1]
        if t >= keys[-1][0]: return keys[-1][1]
        i = 0
        while t > keys[i + 1][0]: i += 1
        h = keys[i + 1][0] - keys[i][0]; s = (t - keys[i][0]) / h
        return ((2 * s**3 - 3 * s**2 + 1) * keys[i][1] + (s**3 - 2 * s**2 + s) * h * m[i]
                + (-2 * s**3 + 3 * s**2) * keys[i + 1][1] + (s**3 - s**2) * h * m[i + 1])
    return f


cons = lambda t: 1 + 89 * min(1.0, max(0.0, t / 22.5))
crash = monotone([(0, 3), (2, 19), (4, 33), (6, 43), (8, 50), (9.7, 53)])
RUNS = [(0, 3.5, 2, 30), (5.0, 7.0, 30, 46), (14.6, 16.0, 46, 54)]


def mot(t):
    for a, b, p0, p1 in RUNS:
        if a <= t < b: return p0 + (p1 - p0) * (smooth(lin(t, a, b)) * 0.15 + lin(t, a, b) * 0.85)
    return None


def footfalls(prog, nstep, t0, t1):
    out, last = [], None
    for t in np.arange(t0, t1, 1 / 600):
        p = prog(t)
        if p is None: last = None; continue
        m = int(np.floor(max(0, (p - 1) / nstep)))
        if last is not None and m > last: out.append(t)
        last = m
    return out


for t in footfalls(cons, 2, 0, 22.5) + [22.9, 23.4]:  # + two steps onto the platform
    add(t, step(0.35), 0.22 * (0.9 + 0.2 * rng.random()), 0.0)
for t in footfalls(crash, 3, 0, 9.8):
    add(t, step(0.85), 0.26 * (0.85 + 0.3 * rng.random()), -0.45)
for t in footfalls(mot, 3, 0, 26):
    add(t, step(0.6), 0.22 * (0.85 + 0.3 * rng.random()), 0.45)

# ── the slide: slip thump, then a rough scrape with bumps over each step edge ──
t = ts(0.4)
add(9.85, norm(np.sin(2 * np.pi * 70 * t * (1 - 0.3 * t)) * np.exp(-t / 0.09)), 0.55, -0.3)
dur = 11.8 - 10.25
t = ts(dur + 0.25)
env = np.minimum(1, t / 0.08) * np.clip((dur + 0.25 - t) / 0.3, 0, 1)
scrape = lowpass(rng.standard_normal(len(t)), 900) * (0.6 + 0.4 * np.sin(2 * np.pi * 11 * t) ** 2)
add(10.25, norm(scrape) * env, 0.22, -0.3)
for k in range(13):  # 53 → 34: a bump every ~1.5 steps, slowing at the end
    s = k / 12
    tb = 10.25 + dur * (s ** 0.8)
    tt = ts(0.12)
    add(tb, norm(np.sin(2 * np.pi * 85 * tt) * np.exp(-tt / 0.03)), 0.32 * (1 - 0.4 * s), -0.3)
tt = ts(0.5)
add(11.8, norm(np.sin(2 * np.pi * 60 * tt) * np.exp(-tt / 0.12)), 0.5, -0.3)  # comes to rest

# clean loop: fade the very end
fade = np.ones(n); m = int(0.3 * SR); fade[-m:] = np.linspace(1, 0, m)
st = np.stack([L * fade, R * fade], 1)
st = st / max(1e-9, np.abs(st).max()) * 0.5  # -6 dBFS peak: light, sits under the user's music
pcm = (st * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('ok', sys.argv[1])
