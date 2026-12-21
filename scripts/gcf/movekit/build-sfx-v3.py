"""
EXPERIMENT v3 · MoveKit DEEP vs HALF squat: procedural sound track (no music, no paid services).
Gym room tone + distant plate clinks, lights-on clunk and title slams, whooshes on cuts, blips on graphics,
and movement foley synced to the shared rep cycle of MovekitSquatV2.tsx (both teams bottom and lock out together:
plate rattle at the bottom, bar clank at lockout, DEEP left / HALF right).
Writes public/gcf/movekit/deep-vs-half-v3-sfx.wav. Run: python3 scripts/gcf/movekit/build-sfx-v3.py
"""
import json
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[3]
SR = 48000
DUR = 24.0
FPS = 30
N = int(SR * DUR)
rng = np.random.default_rng(7)
out = np.zeros((N, 2))


def load(name):
    with wave.open(str(ROOT / 'public/audio/gcf-vs' / name)) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
        return a.reshape(-1, w.getnchannels()).mean(axis=1)


def place(sig, t, gain=1.0, pan=0.0):
    """pan -1 left … +1 right (equal power)"""
    i = int(t * SR)
    if i >= N:
        return
    s = sig[: N - i] * gain
    th = (pan + 1) * np.pi / 4
    out[i : i + len(s), 0] += s * np.cos(th)
    out[i : i + len(s), 1] += s * np.sin(th)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


# ── synthesized foley
def rattle(len_s=0.22):
    """plates shifting on the sleeve: a few metallic partials + short noise"""
    n = int(len_s * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for f, g in ((1830, 0.5), (2710, 0.35), (4120, 0.25), (5600, 0.15)):
        x += g * np.sin(2 * np.pi * f * (1 + 0.002 * rng.standard_normal()) * t)
    x *= env(n, 0.002, 0.05)
    x += 0.4 * bp(rng.standard_normal(n), 2500, 8000) * env(n, 0.001, 0.025)
    return x


def clank(len_s=0.5):
    """bar locking out: brighter strike, longer ring, plus a low floor thud"""
    n = int(len_s * SR)
    t = np.arange(n) / SR
    x = np.zeros(n)
    for f, g, d in ((620, 0.6, 0.18), (1510, 0.45, 0.12), (2380, 0.3, 0.09), (3900, 0.2, 0.05)):
        x += g * np.sin(2 * np.pi * f * t) * np.exp(-t / d)
    x *= np.minimum(1, t / 0.0015)
    thud = np.sin(2 * np.pi * (70 - 25 * np.minimum(1, t / 0.15)) * t) * env(n, 0.003, 0.07)
    return 0.55 * x + 0.9 * thud


def room():
    x = rng.standard_normal(N)
    x = sosfilt(butter(2, [80, 1400], 'band', fs=SR, output='sos'), x) * 0.012
    t = np.arange(N) / SR
    hum = 0.006 * (np.sin(2 * np.pi * 50 * t) + 0.5 * np.sin(2 * np.pi * 100 * t))
    swell = 0.85 + 0.15 * np.sin(2 * np.pi * t / 9)
    return (x + hum) * swell


# room tone, slightly decorrelated per channel
r = room() * 1.3
out[:, 0] += r
out[:, 1] += np.roll(r, 911)

whoosh, thump, blip, rise = (load(f'sfx-{k}.wav') for k in ('whoosh', 'thump', 'blip', 'rise'))

# distant gym: sparse plate clinks far off (quiet, deterministic)
for k in range(14):
    place(rattle(0.15) * 0.5, 0.8 + k * 1.63 + 0.4 * rng.random(), 0.06, rng.uniform(-0.9, 0.9))

# HOOK: lights slam on (clunk + sub), title words, first bottom
clunk = bp(rng.standard_normal(int(0.12 * SR)), 60, 900) * env(int(0.12 * SR), 0.001, 0.03)
place(clunk, 0.033, 0.9)
place(thump, 0.0, 1.0)
place(clank(1.0), 0.0, 0.4)
place(thump, 0.35, 0.45)
place(thump, 0.6, 0.6)
place(whoosh, 0.5, 0.3)
# camera cuts
for t in (3.0, 4.4, 6.6, 8.0, 10.5, 16.0, 21.0):
    place(whoosh, t - 0.12, 0.42)
for at in (8.6, 9.0):  # leaders
    place(blip, at, 0.3)
for at in (11.0, 11.2, 12.0, 12.2, 13.1):  # study rows
    place(blip, at, 0.3, -0.15 if at % 1 < 0.1 else 0.15)
place(thump, 16.3, 0.45)  # payoff headline
place(rise, 21.0 - len(rise) / SR, 0.5)
place(thump, 21.0, 0.7)  # CTA slam
place(blip, 22.45, 0.35)  # logo

# ── movement foley, synced to MovekitSquatV2.tsx: shared 123-frame cycle, OFFSET 51 → bottoms at 1.2 s + k·4.1 s
CYCLE, OFFSET = 123, 51
meta = json.loads((ROOT / 'public/gcf/movekit/barbell-squat/motion.json').read_text())
dd = np.array(meta['deep']['depth'])
BOTTOM = int(dd.argmax())
LOCK = int(np.argmax(dd[BOTTOM:] < 0.02)) + BOTTOM  # first standing frame after the bottom
IMPACT = (1.2, 17.6, 21.7)
for k in range(8):
    tb = (BOTTOM - OFFSET + k * CYCLE) / FPS
    tl = (LOCK - OFFSET + k * CYCLE) / FPS
    if 0 <= tb < DUR:
        big = any(abs(tb - i) < 0.05 for i in IMPACT)
        place(rattle(), tb, 0.3, -0.5)
        place(rattle(), tb + 0.012, 0.26, 0.5)
        if big:
            place(thump, tb, 0.9)
    if 0 <= tl < DUR:
        place(clank(), tl, 0.3, -0.5)
        place(clank(), tl + 0.01, 0.26, 0.5)

fade = np.ones(N)
fade[-int(0.6 * SR):] = np.linspace(1, 0, int(0.6 * SR))
out *= fade[:, None]
out /= max(1e-9, np.abs(out).max()) / 0.89
dst = ROOT / 'public/gcf/movekit/deep-vs-half-v3-sfx.wav'
with wave.open(str(dst), 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((out * 32767).astype(np.int16).tobytes())
print('wrote', dst, 'bottom idx', BOTTOM, 'lock idx', LOCK)
