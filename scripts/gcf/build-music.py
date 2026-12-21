#!/usr/bin/env python3
"""GoalCrush Fit: procedural documentary score for one episode (numpy only, no samples, no services).

  python3 scripts/gcf/build-music.py slow-vs-brisk   → public/audio/gcf/<id>/music.wav (48 kHz stereo, 16-bit)

A minor, 96 BPM, i–VI–III–VII (Am F C G), one chord per bar. Layers, entering with the story:
  pad (warm detuned saws, brightness follows the section) · piano-like pluck arpeggio (melodic presence)
  · soft bass on the roots (from the first data beat) · soft kick + shaker (study, results, rule, CTA; never under
  the x-ray heartbeats) · a swell into the results · final resolution on A minor with a long tail.
Everything above 120 Hz except bass/kick; the voice band is left to the narration by the renderer's ducking
(src/gcf/Episode.tsx, `music.duckDb`). Levels: about −18 dBFS RMS before the episode gain.
"""
import json, os, subprocess, sys, wave
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
# optional: --spec=<json with seconds + beats[{from,to,role}]> --out=<wav>, for a timeline that is not an EpisodeSpec
OPT = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
POS = [a for a in sys.argv[1:] if not a.startswith('--')]
ID = POS[0] if POS else 'slow-vs-brisk'
E = json.load(open(OPT['spec'])) if 'spec' in OPT else json.loads(subprocess.run(['node', os.path.join(ROOT, 'scripts/gcf/load.mjs'), ID], capture_output=True, text=True, check=True).stdout)
SR = 48000
DUR = float(E['seconds'])
N = int(DUR * SR)
BPM = 96.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
rng = np.random.default_rng(7)

# energy by story role (0..1): controls brightness, density, rhythm
ROLE = {'hook': 0.55, 'setup': 0.55, 'data': 0.62, 'mechanism': 0.6, 'study': 0.68, 'result': 0.9, 'caveat': 0.5, 'rule': 0.62, 'cta': 0.8}
def beat_at(t):
    for b in E['beats']:
        if b['from'] <= t < b['to']:
            return b
    return E['beats'][-1]
def energy(t):
    return ROLE.get(beat_at(t).get('role', ''), 0.6)

mid = lambda m: 440.0 * 2 ** ((m - 69) / 12)
CHORDS = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]]  # Am F C G (close voicing around C4)
ROOTS = [45, 41, 48, 43]  # A2 F2 C3 G2

L = np.zeros(N); R = np.zeros(N)
def add(buf, x, s0):
    s0 = int(s0)
    if s0 >= N:
        return
    a, b = max(0, s0), min(N, s0 + len(x))
    buf[a:b] += x[a - s0:b - s0]

def saw(f0, n, fc, detune=0.0, phase=0.0):
    t = np.arange(n) / SR
    f = f0 * 2 ** (detune / 1200)
    y = np.zeros(n)
    k = 1
    while k * f < min(fc * 4, 9000):
        amp = (1.0 / k) / np.sqrt(1 + (k * f / fc) ** 4)
        y += amp * np.sin(2 * np.pi * k * f * t + phase * k)
        k += 1
    return y

def env_adsr(n, a, r, hold):
    e = np.ones(n)
    na, nr, nh = int(a * SR), int(r * SR), int(hold * SR)
    e[:na] = np.linspace(0, 1, na) ** 2
    if nh + nr <= n:
        e[nh:nh + nr] *= np.linspace(1, 0, nr) ** 1.5
        e[nh + nr:] = 0
    return e

# ── pad: one chord per bar, overlapping attack/release
nbars = int(np.ceil(DUR / BAR))
for bi in range(nbars):
    t0 = bi * BAR
    last = bi == nbars - 1
    ch = CHORDS[0] if last else CHORDS[bi % 4]
    en = energy(t0 + BAR / 2)
    fc = 900 + 2600 * en
    hold = (DUR - t0) if last else BAR + 0.15
    n = int((hold + 1.2) * SR)
    e = env_adsr(n, 0.5, 1.2, hold)
    lvl = 0.022 * (0.45 + 0.9 * en)  # the pad follows the story's energy
    for m in [ch[0], ch[1] + 12, ch[2], ch[0] + 12]:
        for d, pan in ((-7, 0.25), (0, 0.5), (7, 0.75)):
            y = saw(mid(m), n, fc, d, rng.uniform(0, 6.28)) * e * lvl
            add(L, y * np.sqrt(1 - pan), t0 * SR)
            add(R, y * np.sqrt(pan), t0 * SR)

# ── pluck arpeggio (piano-like: harmonics decaying faster as they go up)
def pluck(f0, vel, n=int(1.4 * SR)):
    t = np.arange(n) / SR
    y = np.zeros(n)
    for k in range(1, 9):
        y += (1 / k ** 1.15) * np.exp(-t * (1.8 + 1.3 * k)) * np.sin(2 * np.pi * k * f0 * t * (1 + 0.0004 * k * k))
    att = np.minimum(1, t / 0.004)
    return y * att * vel
PATTERN = [0, 1, 2, 3, 2, 1, 2, 1]
for bi in range(nbars - 1):
    ch = CHORDS[bi % 4]
    tones = [ch[0] + 12, ch[1] + 12, ch[2] + 12, ch[0] + 24]  # around C5
    for s in range(8):
        t = bi * BAR + s * BEAT / 2
        if t >= DUR - 2.5:
            break
        en = energy(t)
        if en < 0.6 and s % 2 == 1:  # quieter sections: quarter notes only
            continue
        vel = (0.16 if s % 4 == 0 else 0.11) * (0.35 + 0.9 * en) * (1 + rng.uniform(-0.08, 0.08))
        y = pluck(mid(tones[PATTERN[s]]), vel)
        pan = 0.35 + 0.3 * (PATTERN[s] / 3)
        add(L, y * np.sqrt(1 - pan), t * SR)
        add(R, y * np.sqrt(pan), t * SR)
# final resolving note
for m, v in ((69, 0.12), (76, 0.07), (81, 0.06)):
    y = pluck(mid(m), v, int(3.0 * SR))
    add(L, y, (nbars - 1) * BAR * SR); add(R, y, (nbars - 1) * BAR * SR)

# ── bass: roots on beats 1 and 3, from the first data beat
first_data = min(b['from'] for b in E['beats'] if b.get('role') in ('data', 'mechanism'))
for bi in range(nbars):
    for half in (0, 2):
        t = bi * BAR + half * BEAT
        if t < first_data - 0.01 or t >= DUR - 0.5:
            continue
        root = ROOTS[0] if bi == nbars - 1 else ROOTS[bi % 4]
        n = int(BEAT * 2 * SR)
        tt = np.arange(n) / SR
        y = (np.sin(2 * np.pi * mid(root) * tt) + 0.25 * np.sin(4 * np.pi * mid(root) * tt)) * np.minimum(1, tt / 0.012) * np.exp(-tt / 0.5) * 0.075 * (0.4 + 0.8 * energy(t))
        add(L, y, t * SR); add(R, y, t * SR)

# ── rhythm: soft kick (beats 1, 3) + shaker (8ths; 16ths in the results), not in the x-ray / caveat beats
kick_n = int(0.3 * SR)
tk = np.arange(kick_n) / SR
kick = np.sin(2 * np.pi * (52 * tk + (120 - 52) * 0.03 * (1 - np.exp(-tk / 0.03)))) * np.exp(-tk / 0.12) * 0.16
shk_n = int(0.05 * SR)
def shaker(v):
    x = rng.standard_normal(shk_n)
    x = np.diff(np.diff(x, prepend=0), prepend=0)  # crude high-pass
    return x * np.exp(-np.arange(shk_n) / SR / 0.012) * v
RHY = {'study', 'result', 'rule', 'cta'}
for s16 in range(int(DUR / (BEAT / 4))):
    t = s16 * BEAT / 4
    b = beat_at(t)
    if b.get('role') not in RHY or b.get('xray') or t > DUR - 2.0:
        continue
    if s16 % 8 == 0:
        add(L, kick, t * SR); add(R, kick, t * SR)
    dense = b.get('role') == 'result'
    if s16 % 2 == 0 or dense:
        v = (0.035 if s16 % 4 == 2 else 0.018) * (1.2 if dense else 1)
        y = shaker(v)
        add(L, y * 0.8, t * SR); add(R, y * 1.1, t * SR + 40)

# ── swell into the results (filtered noise + pad lift over 1.6 s)
res = [b['from'] for b in E['beats'] if b.get('role') == 'result']
if res:
    t1 = res[0]
    n = int(1.6 * SR)
    x = np.cumsum(rng.standard_normal(n)); x -= np.convolve(x, np.ones(400) / 400, mode='same')
    x = x / (np.abs(x).max() + 1e-9) * np.linspace(0, 1, n) ** 3 * 0.05
    add(L, x, (t1 - 1.6) * SR); add(R, x[::-1][::-1], (t1 - 1.6) * SR)

# ── space: stereo exponential-decay reverb (FFT convolution), 22 % wet
def ir(seed, sec=1.9):
    r = np.random.default_rng(seed)
    n = int(sec * SR)
    x = r.standard_normal(n) * np.exp(-np.arange(n) / SR / 0.45)
    x[: int(0.012 * SR)] = 0
    return x / np.sqrt((x ** 2).sum())
def conv(x, h):
    m = len(x) + len(h) - 1
    nf = 1 << (m - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, nf) * np.fft.rfft(h, nf), nf)[: len(x)]
L, R = L + 0.22 * conv(L, ir(1)), R + 0.22 * conv(R, ir(2))

# ── master: high-pass 35 Hz, fades, soft limit, level
def hp1(x, fc):
    return x - lp1(x, fc)
def lp1(x, fc):
    a = 1 - np.exp(-2 * np.pi * fc / SR)
    # one-pole low-pass as an IIR: y[n] = y[n-1] + a (x[n] − y[n−1]); exact via FFT of its impulse response
    h = a * (1 - a) ** np.arange(int(SR * 0.25))
    return conv(x, h)
L, R = hp1(L, 35), hp1(R, 35)
fade_in = np.minimum(1, np.arange(N) / SR / 0.6)
fade_out = np.clip((DUR - np.arange(N) / SR) / 2.0, 0, 1) ** 1.5
L *= fade_in * fade_out; R *= fade_in * fade_out
rms = np.sqrt((np.concatenate([L, R]) ** 2).mean())
g = 10 ** (-18 / 20) / rms
L, R = np.tanh(L * g * 1.05) / 1.05, np.tanh(R * g * 1.05) / 1.05

out = OPT['out'] if 'out' in OPT else os.path.join(ROOT, 'public/audio/gcf', ID, 'music.wav')
os.makedirs(os.path.dirname(out), exist_ok=True)
pcm = (np.stack([L, R], 1).clip(-1, 1) * 32767).astype('<i2')
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print(f'{os.path.relpath(out, ROOT)}: {DUR:.1f} s, {nbars} bars at {BPM:.0f} BPM, peak {20*np.log10(np.abs(pcm).max()/32767):.1f} dBFS')
