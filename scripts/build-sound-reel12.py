"""Reel #12 sound (36 s = 30 s breathing loop + 6 s end cards).

Layers:
  1. BREATH FOLEY: nasal inhale 1 (2 s), short nasal inhale 2 (1 s), soft mouth exhale "haaa" (6 s, fading).
     Its loudness follows the airflow of the animation (d level / dt from the same timeline as the video),
     so the sound starts, peaks and stops exactly with the lungs, the dot and the airflow particles.
  2. AMBIENT BED: a very soft warm drone that opens a little as the lungs fill, a soft bell per round,
     continuing quietly under the end cards.

IMPORTANT — SYNTHETIC PLACEHOLDER BREATHS:
  No real human breathing recordings are available in this project. The breaths below are SYNTHESISED
  (filtered noise: a nasal band for the inhales, /a/ vowel formants for the "haaa"). They are NOT human
  recordings. Drop real studio recordings here and re-run this script; they replace the synthetic ones:
      public/audio/reel-12/foley/breath-in1.wav   nasal inhale, ~1.5–2 s
      public/audio/reel-12/foley/breath-in2.wav   short nasal top-up inhale, 0.5–0.8 s
      public/audio/reel-12/foley/breath-out.wav   soft mouth exhale "haaa", 4–6 s, natural fade
  (mono or stereo, 16-bit PCM WAV, any sample rate is resampled; each is placed at its phase start and
  faded so it ends with the phase.)

    python3 scripts/build-sound-reel12.py public/audio/reel-12/breath.wav
"""
import os, sys, wave
import numpy as np

SR = 48000
LOOP = 30.0
DUR = 36.0
REST, IN1, IN2, OUT = 3.0, 2.0, 1.0, 6.0
ROUND = IN1 + IN2 + OUT
STARTS = [REST + i * ROUND for i in range(3)]
n = int(SR * DUR)
t = np.arange(n) / SR
rng = np.random.default_rng(12)
FOLEY = os.path.join(os.path.dirname(__file__), '..', 'public', 'audio', 'reel-12', 'foley')


def sine(k): return 0.5 - 0.5 * np.cos(np.pi * np.clip(k, 0, 1))


# ── the timeline (same as src/reels/reel12/breath.ts) ──
u = t.copy()
lv = np.zeros_like(t)
r = np.where((u >= REST) & (u < LOOP), (u - REST) % ROUND, -1)
m1 = (r >= 0) & (r < IN1); m2 = (r >= IN1) & (r < IN1 + IN2); m3 = r >= IN1 + IN2
lv[m1] = 0.7 * sine(r[m1] / IN1)
lv[m2] = 0.7 + 0.3 * sine((r[m2] - IN1) / IN2)
lv[m3] = 1 - sine((r[m3] - IN1 - IN2) / OUT)
flow = np.gradient(lv) * SR  # level per second: >0 inhale, <0 exhale


def smooth(x, sec):
    k = max(1, int(sec * SR)); w = np.hanning(2 * k + 1); w /= w.sum()
    return np.convolve(x, w, mode='same')


def shaped_noise(N, shape):
    """white noise → spectrum shaped by shape(freqs) (zero-phase FFT filter)."""
    spec = np.fft.rfft(rng.standard_normal(N))
    f = np.fft.rfftfreq(N, 1 / SR)
    y = np.fft.irfft(spec * shape(f), N)
    return y / (np.abs(y).max() + 1e-9)


def peak(f, f0, bw): return 1 / (1 + ((f - f0) / (bw / 2)) ** 2)


def band(f, lo, hi, slope=2):
    return 1 / (1 + (lo / np.maximum(f, 1)) ** (2 * slope)) / (1 + (f / hi) ** (2 * slope))


# nasal inhale: airy band 400 Hz–6 kHz with nasal resonances (~1 kHz, ~2.6 kHz) and a little hiss
nasal = lambda f: band(f, 380, 6500) * (0.35 + 0.9 * peak(f, 1050, 500) + 0.6 * peak(f, 2600, 900) + 0.25 * peak(f, 4800, 1800))
# mouth exhale "haaa": breathy /a/ — formants F1 700, F2 1220, F3 2600, soft high roll-off
haa = lambda f: band(f, 150, 5200) * (0.15 + 1.0 * peak(f, 700, 160) + 0.75 * peak(f, 1220, 120) + 0.35 * peak(f, 2600, 220) + 0.12 * peak(f, 3400, 300))

inh = shaped_noise(n, nasal)
exh = shaped_noise(n, haa)
# slow, organic flutter so the noise does not sound like a machine
flut = 1 + 0.12 * smooth(rng.standard_normal(n), 0.06) / 0.02
flut = np.clip(flut, 0.75, 1.25)

fin = np.clip(flow, 0, None); fout = np.clip(-flow, 0, None)
fin /= fin.max(); fout /= fout.max()
# inhale: loudness ~ airflow (attack 40 ms); exhale: a fuller start that fades out (sqrt keeps the long tail audible)
env_in = smooth(fin ** 0.8, 0.04)
env_out = smooth(fout ** 0.55 * np.where(m3, np.exp(-np.clip(r - IN1 - IN2, 0, None) / 4.5), 0), 0.06)
breath_syn = 0.55 * inh * env_in * flut + 0.62 * exh * env_out * flut


def load(name):
    p = os.path.join(FOLEY, name)
    if not os.path.exists(p): return None
    with wave.open(p) as w:
        sr, ch, sw = w.getframerate(), w.getnchannels(), w.getsampwidth()
        raw = np.frombuffer(w.readframes(w.getnframes()), dtype={2: '<i2', 4: '<i4'}[sw]).astype(float)
    x = raw.reshape(-1, ch).mean(1) / (2 ** (8 * sw - 1))
    if sr != SR: x = np.interp(np.arange(int(len(x) * SR / sr)) * sr / SR, np.arange(len(x)), x)
    return x / (np.abs(x).max() + 1e-9)


real = {k: load(f'breath-{k}.wav') for k in ('in1', 'in2', 'out')}
breath = breath_syn
if any(v is not None for v in real.values()):
    breath = breath_syn.copy()
    for s in STARTS:
        for k, a, d in (('in1', s, IN1), ('in2', s + IN1, IN2), ('out', s + IN1 + IN2, OUT)):
            x = real[k]
            if x is None: continue
            i0, i1 = int(a * SR), int((a + d) * SR)
            breath[i0:i1] -= breath_syn[i0:i1]  # replace the synthetic one in this phase
            x = x[: i1 - i0].copy(); fo = min(len(x), int(0.08 * SR)); x[-fo:] *= np.linspace(1, 0, fo)
            breath[i0:i0 + len(x)] += 0.6 * x
    print('real breath recordings used:', [k for k, v in real.items() if v is not None])
else:
    print('NOTE: no real breath recordings in', os.path.normpath(FOLEY), '— using SYNTHETIC placeholder breaths')

# ── ambient bed: warm drone (integer Hz → loops cleanly) ──
amp = 0.18 + 0.5 * lv ** 1.3
low = np.sin(2 * np.pi * 110 * t) + 0.55 * np.sin(2 * np.pi * 165 * t + 0.4) + 0.35 * np.sin(2 * np.pi * 111 * t)
high = 0.35 * np.sin(2 * np.pi * 220 * t) + 0.18 * np.sin(2 * np.pi * 330 * t + 1.1)
bed = (low + high * lv) * amp
bedR = bed + 0.12 * np.sin(2 * np.pi * 221 * t) * amp * lv
for s, g in [(x, 1.0) for x in STARTS] + [(LOOP + 0.05, 0.8)]:
    i0 = int(s * SR); nn = int(5.5 * SR); tb = np.arange(nn) / SR
    bell = sum(a * np.sin(2 * np.pi * f * tb) * np.exp(-tb / d) for f, a, d in ((660, 1.0, 1.8), (1320, 0.35, 1.0), (1782, 0.22, 0.7), (2406, 0.12, 0.45)))
    bell *= np.minimum(1, tb / 0.004) * g
    j = min(n, i0 + nn)
    bed[i0:j] += 0.45 * bell[: j - i0]; bedR[i0:j] += 0.42 * bell[: j - i0]

# mix: breath in front (centre), bed well under it
BED = 0.11
L = breath + BED * bed
R = breath + BED * bedR
st = np.stack([L, R], 1)
st = st / np.abs(st).max() * 0.7
os.makedirs(os.path.dirname(os.path.abspath(sys.argv[1])), exist_ok=True)
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype('<i2').tobytes())
print('ok', sys.argv[1])
