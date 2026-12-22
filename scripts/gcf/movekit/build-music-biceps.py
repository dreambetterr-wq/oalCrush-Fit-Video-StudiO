"""
GoalCrush Fit "Why are your biceps not growing?": dark cinematic documentary bed. Same instruments and voice-space
carving as build-music-dark.py (the squat V4c bed); only the arrangement is new, timed from the voice-over.

  python3 scripts/gcf/movekit/build-music-biceps.py

D minor, tempo set so the drop ("control the movement") and the CTA both land on bar lines (6 bars apart, ≈91 BPM).
  hook     impact on the first word, drone, ticking pulse
  problem  kick 1+3, 8th hats, bass pulse
  science  riser into the x-ray reveal (impact), then drums out: sub, pad and the tension cluster carry the anatomy
  build    half-time kick + clap under the other-flexors beat, riser + roll into the drop
  groove   four-on-the-floor, clap, 16th hats, pumping bass, fills (control, ROM, swinging, overload)
  break    "Remember: better reps beat ego lifting": drums out, riser + roll into the CTA
  cta      impact + full groove, final hit after "Comment below!", sub tail
Writes public/gcf/movekit/biceps/music.wav.
"""
import json
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[3]
OPT = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
VO = json.loads((ROOT / OPT.get('vo', 'src/gcf/experiments/movekit-curl/vo.json')).read_text())
OUT = ROOT / OPT.get('out', 'public/gcf/movekit/biceps/music.wav')
SR = 48000
DUR = float(OPT.get('dur', 34))
N = int(DUR * SR)
rng = np.random.default_rng(23)
PH = {p['id']: p for p in VO['phrases']}
W = lambda pid, k: next(w['start'] for w in PH[pid]['words'] if w['text'].lower().startswith(k))

DROP = PH['control']['start']
CTA = PH['cta']['start']
NB = int(OPT.get('bars', 6))  # bars from the drop to the CTA (6; the 19.8 s V4 uses 3)
BAR = (CTA - DROP) / NB
BEAT = BAR / 4
BPM = 60 / BEAT
bar = lambda k: DROP + k * BAR  # k < 0: before the drop
SCI = PH[OPT.get('sci', 'bend')]['start'] - 0.24  # x-ray reveal (the composition's scan line)
TWIST = SCI
END_HIT = float(OPT['endhit']) if 'endhit' in OPT else CTA + 5 * BEAT
L = np.zeros(N)
R = np.zeros(N)


def add(x, t, g=1.0, pan=0.0):
    i = int(round(t * SR))
    if i >= N or i + len(x) <= 0:
        return
    if i < 0:
        x, i = x[-i:], 0
    x = x[: N - i] * g
    th = (pan + 1) * np.pi / 4
    L[i:i + len(x)] += x * np.cos(th)
    R[i:i + len(x)] += x * np.sin(th)


def filt(x, kind, f, order=2):
    return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x)


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


mid = lambda m: 440.0 * 2 ** ((m - 69) / 12)
tt = np.arange(N) / SR


def section_gain(t, pts):
    """piecewise-linear automation from [(t, g), ...]"""
    ts, gs = zip(*pts)
    return np.interp(t, ts, gs)


# ── drone: D1 sub + D2/A2 fifth pad (detuned saws, low-passed, breathing filter)
sub = np.sin(2 * np.pi * mid(26) * tt) + 0.35 * np.sin(2 * np.pi * mid(38) * tt)
sub = np.tanh(1.6 * sub) / np.tanh(1.6)
sub_g = section_gain(tt, [(0, 0), (0.1, 0.9), (2.4, 0.7), (SCI, 0.9), (DROP - 1.2, 0.8), (DROP, 0.55), (bar(NB - 1), 0.55), (bar(NB - 1) + 0.3, 0.9),
                          (CTA, 0.7), (END_HIT, 0.9), (DUR - 0.2, 0)])
add(sub * sub_g * 0.16, 0)


def saw(f, n, detune=0.0):
    t = np.arange(n) / SR
    ph = rng.uniform(0, 6.28)
    ff = f * 2 ** (detune / 1200)
    y = np.zeros(n)
    k = 1
    while k * ff < 2400:
        y += np.sin(2 * np.pi * k * ff * t + ph * k) / k
        k += 1
    return y


pad = np.zeros(N)
for m in (38, 45, 50):  # D2 A2 D3: open fifth, no third, no tune
    for d in (-9, 0, 8):
        pad += saw(mid(m), N, d)
# breathing low-pass: process in 50 ms blocks with a cutoff LFO (300 .. 900 Hz), crossfaded
blk = int(0.05 * SR)
out_pad = np.zeros(N)
for i in range(0, N, blk):
    seg = pad[max(0, i - blk):i + blk]
    fc = 420 + 260 * np.sin(2 * np.pi * (i / SR) / 7.2) + 260 * section_gain(i / SR, [(0, 0), (SCI, 0.3), (DROP, 1), (bar(NB - 1), 0.2), (CTA, 1), (DUR, 0.6)])
    y = filt(seg, 'low', fc, 2)
    off = i - max(0, i - blk)
    out_pad[i:i + blk] = y[off:off + blk][: N - i]
pad_g = section_gain(tt, [(0, 0), (0.6, 0.5), (SCI, 0.9), (DROP, 0.7), (bar(NB - 1), 0.85), (CTA, 0.8), (DUR - 0.3, 0)])
add(out_pad * pad_g * 0.018, 0, pan=-0.2)
add(np.roll(out_pad, 1777) * pad_g * 0.018, 0, pan=0.2)

# ── tension: very quiet high cluster (D6 + Eb6 beating), tremolo, only before drops and in the break
ten = (np.sin(2 * np.pi * mid(86) * tt) + 0.7 * np.sin(2 * np.pi * mid(87) * tt)) * (0.6 + 0.4 * np.sin(2 * np.pi * 5.5 * tt))
ten_g = section_gain(tt, [(0, 0), (1.5, 0.0), (4, 0.4), (SCI, 0.9), (SCI + 0.5, 0.45), (DROP - 2.6, 0.7), (DROP - 0.1, 1), (DROP, 0), (bar(NB - 1), 0), (bar(NB - 1) + 1, 0.6), (CTA - 0.1, 1), (CTA, 0)])
add(filt(ten, 'high', 900) * ten_g * 0.006, 0)

# ── drums
def kick(g=1.0):
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    f = 44 + 110 * np.exp(-t / 0.028)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.2)
    x += 0.35 * filt(rng.standard_normal(n), 'band', [1500, 5000]) * env(n, 0.0005, 0.004)
    return np.tanh(1.8 * x) * g


def clap(g=1.0):
    n = int(0.35 * SR)
    x = filt(rng.standard_normal(n), 'band', [900, 7000]) * env(n, 0.001, 0.09)
    for d in (0.008, 0.017):  # the three-hand flam of a clap
        k = int(d * SR)
        x[k:] += filt(rng.standard_normal(n - k), 'band', [900, 7000]) * env(n - k, 0.001, 0.012)
    t = np.arange(n) / SR
    x += 0.4 * np.sin(2 * np.pi * 190 * t) * env(n, 0.001, 0.04)
    return x * g


def hat(g=1.0, open_=False):
    n = int((0.25 if open_ else 0.06) * SR)
    return filt(rng.standard_normal(n), 'high', 7000) * env(n, 0.0005, 0.07 if open_ else 0.014) * g


def rim(g=1.0):
    n = int(0.08 * SR)
    t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 820 * t) + 0.5 * filt(rng.standard_normal(n), 'band', [2000, 6000])) * env(n, 0.0005, 0.018) * g


def tom(f0, g=1.0):
    n = int(0.5 * SR)
    t = np.arange(n) / SR
    f = f0 * (1 + 0.5 * np.exp(-t / 0.04))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.001, 0.16) * g


def tick(g=1.0):
    n = int(0.03 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * 2400 * t) * env(n, 0.0003, 0.006) * g


def bass_note(len_s, g=1.0):
    n = int(len_s * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * k * mid(38) * t) / k ** 1.4 for k in range(1, 6))
    x = filt(x, 'low', 220, 2)
    pump = np.minimum(1, t / 0.035) * np.exp(-t / 0.22)
    return np.tanh(1.5 * x) * pump * g


def boom(len_s=2.4, g=1.0):
    n = int(len_s * SR)
    t = np.arange(n) / SR
    f = 38 + 70 * np.exp(-t * 7)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003, 0.7)
    x += 0.5 * filt(rng.standard_normal(n), 'band', [40, 300]) * env(n, 0.002, 0.35)
    x += 0.25 * filt(rng.standard_normal(n), 'band', [3000, 9000]) * env(n, 0.001, 0.5)  # air of the hit
    return np.tanh(1.3 * x) * g


def swell(len_s, g=1.0):
    """reverse-cymbal style swell ending exactly at its length"""
    n = int(len_s * SR)
    x = filt(rng.standard_normal(n), 'band', [2500, 12000]) * env(n, 0.001, len_s * 0.35)
    return x[::-1] * g


def riser(len_s, g=1.0):
    n = int(len_s * SR)
    t = np.arange(n) / SR
    k = (t / len_s) ** 2.4
    x = filt(rng.standard_normal(n), 'band', [400, 9000]) * k
    x += 0.35 * np.sin(2 * np.pi * np.cumsum(60 + 260 * k) / SR) * k  # rising low tone, no melody
    return x * g


def roll(t0, t1, g=1.0):
    """snare-clap roll accelerating 8ths → 32nds with a crescendo"""
    t = t0
    while t < t1 - 0.01:
        p = (t - t0) / (t1 - t0)
        add(clap(0.25 + 0.6 * p), t, g, pan=rng.uniform(-0.15, 0.15))
        t += BEAT / (2 if p < 0.4 else 4 if p < 0.75 else 8)


def drums(k, kick_pat, clap_on=True, hats='16', bass=True, rims=True, g=1.0):
    t0 = bar(k)
    for b in kick_pat:
        add(kick(0.95), t0 + b * BEAT, g)
    if clap_on:
        for b in (1, 3):
            add(clap(0.55), t0 + b * BEAT, g)
    if hats:
        step = 4 if hats == '16' else 2
        for s in range(4 * step):
            v = (0.18 if s % step == 0 else 0.11 if s % 2 == 0 else 0.07) * (1 + rng.uniform(-0.15, 0.15))
            add(hat(v), t0 + s * BEAT / step, g, pan=0.35)
        add(hat(0.12, True), t0 + 3.5 * BEAT, g, pan=0.35)
    if rims:
        for b in (0.75, 2.25, 3.75):
            add(rim(0.18), t0 + b * BEAT, g, pan=-0.4)
    if bass:
        for s in range(8):
            add(bass_note(BEAT / 2 + 0.05, 0.22 if s % 2 == 0 else 0.16), t0 + s * BEAT / 2, g)


# hook: impact on the first word, ticking pulse, kick on 1
add(boom(2.6, 0.9), PH['hook']['start'] - 0.02)
add(swell(0.5, 0.15), PH['hook']['start'] - 0.5)
for k in (-5,):
    for s16 in range(16):
        if bar(k) + s16 * BEAT / 4 > 0.4:
            add(tick(0.06 if s16 % 4 else 0.1), bar(k) + s16 * BEAT / 4, pan=0.2)
    add(kick(0.75), bar(k) + 2 * BEAT)
# problem: kick 1+3, 8th hats, bass pulse
drums(-4, (0, 2), clap_on=False, hats='8', bass=True, rims=False, g=0.8)
# science: riser into the reveal, impact, drums out (ticks only), sparse low kick
R0 = bar(-3) if bar(-3) < SCI else SCI - 1.6  # a longer pre-drop section (V3) pushes bar -3 past the reveal
add(riser(SCI - R0, 0.06), R0)
add(swell(0.9, 0.2), SCI - 0.9)
add(boom(2.6, 1.0), SCI)
add(tom(68, 0.3), SCI, pan=-0.3)
for k in (-2,):
    add(kick(0.55), bar(k))
    for s16 in range(16):
        add(tick(0.035 if s16 % 4 else 0.06), bar(k) + s16 * BEAT / 4, pan=-0.2)
# build (other flexors): half-time kick + clap, riser and roll into the drop
add(kick(0.75), bar(-1))
add(clap(0.4), bar(-1) + 2 * BEAT)
for s8 in range(8):
    add(hat(0.07), bar(-1) + s8 * BEAT / 2, pan=0.35)
add(riser(BAR, 0.07), DROP - BAR)
roll(DROP - BAR / 2, DROP, 0.42)
add(swell(0.6, 0.18), DROP - 0.6)
# groove
add(boom(1.8, 0.75), DROP)
for k in range(0, NB - 1):
    drums(k, (0, 1, 2, 3))
    if k % 2 == 1:
        for j, f0 in enumerate((110, 90, 72)):
            add(tom(f0, 0.25), bar(k) + 3 * BEAT + j * BEAT / 3, pan=0.3 - 0.3 * j)
# break: the payoff line over sub + pad; riser + roll into the CTA
add(boom(2.0, 0.5), bar(NB - 1))
add(riser(BAR, 0.08), CTA - BAR)
roll(CTA - BAR / 2, CTA, 0.4)
add(swell(1.2, 0.22), CTA - 1.2)
# cta: impact + groove, final hit after "Comment below!"
add(boom(2.4, 1.0), CTA)
drums(NB, (0, 1, 2, 3), g=0.9)
add(boom(DUR - END_HIT, 1.0), END_HIT)
add(kick(1.0), END_HIT)
add(clap(0.5), END_HIT)
add(swell(0.6, 0.2), END_HIT - 0.6)

# ── space: short dark room reverb on everything except the sub
def ir(seed, sec=1.4):
    r = np.random.default_rng(seed)
    n = int(sec * SR)
    x = r.standard_normal(n) * np.exp(-np.arange(n) / SR / 0.32)
    x = filt(x, 'low', 5000)
    x[: int(0.01 * SR)] = 0
    return x / np.sqrt((x ** 2).sum())


def conv(x, h):
    m = len(x) + len(h) - 1
    nf = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nf) * np.fft.rfft(h, nf), nf)[: len(x)]


L, R = L + 0.18 * filt(conv(L, ir(1)), 'high', 150), R + 0.18 * filt(conv(R, ir(2)), 'high', 150)

# ── voice space: cut the 700 Hz-4 kHz band by ~7 dB (band split, parallel)
def carve(x):
    band = filt(x, 'band', [700, 4000], 2)
    return x - 0.55 * band


L, R = carve(L), carve(R)
# master: high-pass 28 Hz, fade-in on the first 30 ms only (the hook hits at once), fade-out tail, level, soft limit
L, R = filt(L, 'high', 28), filt(R, 'high', 28)
fade = np.minimum(1, tt / 0.03) * np.clip((DUR - tt) / 1.2, 0, 1) ** 1.3
L *= fade
R *= fade
rms = np.sqrt((np.concatenate([L, R]) ** 2).mean())
g = 10 ** (-17 / 20) / rms
L, R = np.tanh(L * g * 1.2) / 1.2, np.tanh(R * g * 1.2) / 1.2
OUT.parent.mkdir(parents=True, exist_ok=True)
with wave.open(str(OUT), 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((np.stack([L, R], 1).clip(-1, 1) * 32767).astype('<i2').tobytes())
print(f'{OUT.relative_to(ROOT)}: {DUR:.1f} s, {BPM:.1f} BPM, drop {DROP:.2f} s, science {SCI:.2f} s, CTA bar {CTA:.2f} s, '
      f'final hit {END_HIT:.2f} s, peak {20 * np.log10(max(np.abs(L).max(), np.abs(R).max())):.1f} dBFS')
