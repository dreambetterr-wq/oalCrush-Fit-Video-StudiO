"""
GOALCRUSH FIT — original instrumental phonk-style beat for Reel #06 (no samples, no lyrics).

    python3 scripts/build-music-phonk.py out.wav [seconds=35]

Deterministic numpy synthesis, 130 BPM, F minor:
  - 808 bass with glides, soft saturation
  - phonk cowbell lead (two detuned square partials through a band-pass)
  - punchy kick, half-time clap, trap hats with 16th/32nd rolls
  - 0-2 s: filtered intro (title); the drop lands on 2.0 s (race start)
  - short drop-outs under the two impacts (6.9 s BRUK, 20.8 s KRAK)
  - ends with a tape-stop into silence at the end card
Normalised to peak 0.9; the mix sets the level.
"""
import sys, wave
import numpy as np

SR = 48000
DUR = float(sys.argv[2]) if len(sys.argv) > 2 else 35.0
N = int(SR * DUR)
BPM = 130.0
BEAT = 60 / BPM
S16 = BEAT / 4
DROP = 2.0           # the beat drops when the race starts
GAPS = [(6.9, 0.32), (20.8, 0.32)]   # impacts: music ducks out so BRUK/KRAK hit clean
END = 34.55          # tape-stop finishes here
rng = np.random.default_rng(606)


def ts(sec):
    return np.arange(int(SR * sec)) / SR


def place(buf, at, sig, g=1.0):
    i = int(round(at * SR))
    if i >= len(buf) or i + len(sig) <= 0:
        return
    if i < 0:
        sig, i = sig[-i:], 0
    j = min(len(buf), i + len(sig))
    buf[i:j] += g * sig[: j - i]


def bandpass(x, c, w):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * np.exp(-0.5 * ((f - c) / w) ** 2), len(x))


def highpass(x, c):
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X * (1 - np.exp(-0.5 * (f / c) ** 2)), len(x))


def hz(semi):  # semitones from F1 (43.65 Hz)
    return 43.654 * 2 ** (semi / 12)


# ---------- instruments ----------
def kick():
    t = ts(0.42)
    f = 48 + 120 * np.exp(-t * 38)
    ph = 2 * np.pi * np.cumsum(f) / SR
    body = np.sin(ph) * np.exp(-t * 7.5)
    click = rng.standard_normal(len(t)) * np.exp(-t * 400) * 0.25
    return np.tanh(1.6 * (body + click))


def clap():
    t = ts(0.35)
    n = rng.standard_normal(len(t))
    env = np.zeros(len(t))
    for d in (0.0, 0.011, 0.022):
        k = t >= d
        env[k] += np.exp(-(t[k] - d) * (60 if d < 0.02 else 16))
    return bandpass(n, 1500, 700) * env * 2.2


def hat(open_=False):
    t = ts(0.22 if open_ else 0.045)
    n = highpass(rng.standard_normal(len(t)), 7000)
    return n * np.exp(-t * (14 if open_ else 95)) * 0.9


def cowbell(semi, length):
    t = ts(length)
    f = hz(semi + 48)           # around F5
    sq = lambda fr: np.sign(np.sin(2 * np.pi * fr * t))
    tone = sq(f) + 0.8 * sq(f * 1.48)
    tone = bandpass(tone, f * 1.25, f * 0.55)
    env = np.exp(-t * 9) * np.clip(t / 0.002, 0, 1)
    return tone * env


def bass_line(buf, notes):
    """notes: list of (start, length, semi_from, semi_to) — 808 with an optional glide."""
    for at, ln, s0, s1 in notes:
        t = ts(ln + 0.06)
        glide = np.clip((t - ln * 0.55) / (ln * 0.35), 0, 1) if s1 != s0 else 0
        f = hz(s0 + (s1 - s0) * glide)
        ph = 2 * np.pi * np.cumsum(f * np.ones(len(t))) / SR
        env = np.clip(t / 0.004, 0, 1) * np.exp(-t * 1.1) * np.clip((ln + 0.06 - t) / 0.06, 0, 1)
        x = np.sin(ph) + 0.18 * np.sin(2 * ph)
        place(buf, at, np.tanh(2.4 * x) * env)


# ---------- arrangement ----------
bar = 16 * S16
bars = int(np.ceil(DUR / bar)) + 1
drums, bass, bell, intro = (np.zeros(N) for _ in range(4))
K, C, H, HO = kick(), clap(), hat(), hat(True)

# 4-bar F-minor progression in semitones from F: F, F, Db, C (i, i, VI, V)
ROOT = [0, 0, -4, -5]
# cowbell motif (16th steps, scale degrees as semitones above F) — two variants
MOTIF_A = [(0, 12), (3, 15), (6, 12), (8, 10), (10, 8), (12, 7), (14, 8)]
MOTIF_B = [(0, 12), (2, 12), (3, 15), (6, 17), (8, 15), (10, 12), (11, 10), (14, 12)]

start_bar = -int(np.ceil(DROP / bar))
for b in range(start_bar, bars):
    bt = DROP + b * bar
    if bt > END:
        break
    pre = bt < DROP
    r = ROOT[b % 4]
    # bell: always (it carries the filtered intro too)
    motif = MOTIF_A if b % 2 == 0 else MOTIF_B
    for st, semi in motif:
        place(bell if not pre else intro, bt + st * S16, cowbell(semi + r, S16 * 1.8), 0.55)
    if pre:
        continue
    # kick: phonk pattern
    for st in (0, 3, 6, 10, 11):
        place(drums, bt + st * S16, K, 0.95)
    # half-time clap on beat 3
    place(drums, bt + 8 * S16, C, 0.55)
    # hats: 8ths, with 32nd rolls on the last beat every 2nd bar
    for st in range(0, 16, 2):
        place(drums, bt + st * S16, H, 0.33 if st % 4 else 0.42)
    if b % 2 == 1:
        for k in range(8):
            place(drums, bt + 12 * S16 + k * S16 / 2, H, 0.18 + 0.03 * k)
    place(drums, bt + 14 * S16, HO, 0.16)
    # 808: root on 1, answer on the "and" of 2, glide into the next bar's root
    nxt = ROOT[(b + 1) % 4]
    bass_line(bass, [(bt, 5 * S16, r, r), (bt + 6 * S16, 4 * S16, r, r + 12 if b % 2 else r),
                     (bt + 11 * S16, 5 * S16, r, nxt)])

# intro: muffled (low-passed) bell only, rising into the drop
t = np.arange(N) / SR
intro = bandpass(intro, 900, 500) * np.clip(t / DROP, 0.25, 1)
# a short riser into the drop
rt = ts(1.0)
riser = highpass(rng.standard_normal(len(rt)), 2000) * (rt / 1.0) ** 2
place(intro, DROP - 1.0, bandpass(riser, 4000, 2500) * 0.6)

mix = 0.95 * drums + 0.75 * bass + 0.42 * bell + 0.5 * intro

# ducks under the impacts
for at, ln in GAPS:
    g = np.ones(N)
    a, b2 = int((at - 0.03) * SR), int((at + ln) * SR)
    g[a:b2] = 0.12
    rel = int(0.25 * SR)
    g[b2:b2 + rel] = np.linspace(0.12, 1, rel)
    mix *= g

# tape-stop: pitch and speed fall to zero over the last 0.7 s before END
ts_len = 0.7
a = int((END - ts_len) * SR)
seg = mix[a:].copy()
L = int(ts_len * SR)
speed = np.linspace(1, 0, L) ** 1.4
pos = np.cumsum(speed)
pos = np.clip(pos, 0, len(seg) - 2)
i0 = pos.astype(int)
fr = pos - i0
stop = seg[i0] * (1 - fr) + seg[i0 + 1] * fr
mix[a:a + L] = stop * np.linspace(1, 0.6, L)
mix[a + L:] = 0

mix /= np.abs(mix).max() + 1e-9
mix *= 0.9
pcm = (np.stack([mix, mix], 1) * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())
print('music', sys.argv[1], f'{DUR}s')
