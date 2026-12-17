""""5 types of people doing push-ups" music bed (reused from the reel #10 v2 generator): instrumental, no lyrics, synthesised here (no samples). Soft minor pads
(Am – F – C – G), a muted pluck, a light kick and hats at 100 bpm. Mixed low: it sits under the voice.

    python3 scripts/build-music-reel10v2.py <seconds> public/audio/reel-10-v2/music.wav

The last bar fades so the loop back to frame 0 is clean.
"""
import sys, wave
import numpy as np

SR = 48000
DUR = float(sys.argv[1])
n = int(SR * DUR)
L = np.zeros(n); R = np.zeros(n)
rng = np.random.default_rng(1010)
BPM = 100
beat = 60 / BPM
bar = 4 * beat


def ts(sec): return np.arange(int(SR * sec)) / SR


def add(at, sig, gain=1.0, pan=0.0):
    i = int(at * SR)
    if i >= n: return
    j = min(n, i + len(sig))
    gl, gr = np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4)
    L[i:j] += gain * gl * sig[: j - i]; R[i:j] += gain * gr * sig[: j - i]


def lowpass(x, fc):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))


def hz(m): return 440 * 2 ** ((m - 69) / 12)


CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
BASS = [45, 41, 48, 43]

t_bar = ts(bar + 0.6)
for b in range(int(DUR / bar) + 1):
    at = b * bar
    ch = CHORDS[b % 4]
    pad = sum(np.sin(2 * np.pi * hz(m) * t_bar * (1 + d)) for m in ch for d in (-0.003, 0.003))
    env = np.minimum(1, t_bar / 0.5) * np.clip((bar + 0.6 - t_bar) / 0.6, 0, 1)
    add(at, lowpass(pad, 1400) * env, 0.05, -0.2)
    add(at, lowpass(pad, 1400) * env, 0.05, 0.2)
    tb = ts(bar)
    bass = np.sin(2 * np.pi * hz(BASS[b % 4]) * tb) * np.exp(-tb / 1.2)
    add(at, bass, 0.16)
    for k in range(8):  # muted pluck arpeggio, eighth notes
        tp = ts(0.4)
        m = ch[k % 3] + (12 if k % 4 == 3 else 0)
        add(at + k * beat / 2, np.sin(2 * np.pi * hz(m + 12) * tp) * np.exp(-tp / 0.09), 0.05, 0.3 if k % 2 else -0.3)
    for k in range(4):  # kick on every beat, hats on the off-beats
        tk = ts(0.3)
        add(at + k * beat, np.sin(2 * np.pi * (55 + 70 * np.exp(-tk / 0.03)) * tk) * np.exp(-tk / 0.12), 0.32)
        th = ts(0.06)
        add(at + k * beat + beat / 2, lowpass(rng.standard_normal(len(th)), 9000) * np.exp(-th / 0.015) * 0.6, 0.06, 0.25)

fade = np.ones(n); m = int(1.2 * SR); fade[-m:] = np.linspace(1, 0, m)
fi = int(0.05 * SR); fade[:fi] *= np.linspace(0, 1, fi)
st = np.stack([L * fade, R * fade], 1)
st = st / max(1e-9, np.abs(st).max()) * 0.9
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype('<i2').tobytes())
print('ok', sys.argv[2])
