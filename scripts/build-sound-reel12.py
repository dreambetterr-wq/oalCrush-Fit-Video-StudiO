"""Reel #12 sound: a very soft low tone that swells on the inhales and fades on the exhale, plus a soft
bell at the start of each round. Synthesised here (no samples, no music with lyrics, no voice).
The envelope follows the same breathing timeline as the video (rest 3 s, then 3 × [in 2 s, in 1 s,
out 6 s]); every frequency is a whole number of Hz, so the 30 s file loops without a click.

    python3 scripts/build-sound-reel12.py public/audio/reel-12/breath.wav
"""
import sys, wave
import numpy as np

SR = 48000
DUR = 30.0
REST, IN1, IN2, OUT = 3.0, 2.0, 1.0, 6.0
ROUND = IN1 + IN2 + OUT
t = np.arange(int(SR * DUR)) / SR


def sine(k): return 0.5 - 0.5 * np.cos(np.pi * np.clip(k, 0, 1))


u = t.copy()
lv = np.zeros_like(t)
r = np.where(u >= REST, (u - REST) % ROUND, -1)
m1 = (r >= 0) & (r < IN1); m2 = (r >= IN1) & (r < IN1 + IN2); m3 = r >= IN1 + IN2
lv[m1] = 0.7 * sine(r[m1] / IN1)
lv[m2] = 0.7 + 0.3 * sine((r[m2] - IN1) / IN2)
lv[m3] = 1 - sine((r[m3] - IN1 - IN2) / OUT)

# the tone: a warm low drone (110 / 165 / 220 Hz, slow beating) that opens up as the lungs fill
amp = 0.18 + 0.82 * lv ** 1.3
low = np.sin(2 * np.pi * 110 * t) + 0.55 * np.sin(2 * np.pi * 165 * t + 0.4) + 0.35 * np.sin(2 * np.pi * 111 * t)
high = 0.35 * np.sin(2 * np.pi * 220 * t) + 0.18 * np.sin(2 * np.pi * 330 * t + 1.1) + 0.12 * np.sin(2 * np.pi * 441 * t)
tone = (low + high * lv) * amp
L = tone * 0.9; R = tone * 0.9
R = R + 0.15 * np.sin(2 * np.pi * 221 * t) * amp * lv  # a touch of width

# soft bell at each round start: inharmonic partials, slow decay
for s in [REST + i * ROUND for i in range(3)]:
    i0 = int(s * SR); n = int(5.5 * SR)
    tb = np.arange(n) / SR
    bell = sum(a * np.sin(2 * np.pi * f * tb) * np.exp(-tb / d) for f, a, d in ((660, 1.0, 1.8), (1320, 0.35, 1.0), (1782, 0.22, 0.7), (2406, 0.12, 0.45)))
    bell *= np.minimum(1, tb / 0.004)
    j = min(len(t), i0 + n)
    L[i0:j] += 0.55 * bell[: j - i0]; R[i0:j] += 0.5 * bell[: j - i0]

st = np.stack([L, R], 1)
st = st / np.abs(st).max() * 0.35
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((st * 32767).astype('<i2').tobytes())
print('ok', sys.argv[1])
