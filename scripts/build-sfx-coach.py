"""GoalCrush coach SFX, synthesised here (no samples):
  clink.wav     dumbbell metal clink (inharmonic partials + transient + low thud)
  ambience.wav  quiet gym room tone with distant, reverberant plate clanks (35 s)
  pop.wav       soft click: an amino acid joining the new protein chain
  chime.wav     soft two-note chime: recovery step
  clocktick.wav wooden clock tick (hours passing)
  snap.wav      quick bright snap: protein bonds breaking

    python3 scripts/build-sfx-coach.py public/audio/coach-ep01
"""
import sys, wave
from pathlib import Path
import numpy as np

SR = 48000
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(2026)


def save(name, x):
    x = x / (np.abs(x).max() + 1e-9) * 0.8
    with wave.open(str(OUT / name), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((x * 32767).astype('<i2').tobytes())


def clink(dur=0.6, base=1.0):
    t = np.arange(int(SR * dur)) / SR
    x = np.zeros_like(t)
    for f, a, d in [(1720, 1.0, 0.22), (2610, 0.7, 0.16), (4090, 0.45, 0.10), (5330, 0.3, 0.07), (6980, 0.2, 0.05)]:
        x += a * np.sin(2 * np.pi * f * base * t + rng.random() * 6) * np.exp(-t / d)
    x += 0.6 * rng.standard_normal(len(t)) * np.exp(-t / 0.004)
    x += 0.9 * np.sin(2 * np.pi * 110 * t) * np.exp(-t / 0.05)
    return x


def lowpass(x, a):
    y = np.zeros_like(x); acc = 0.0
    for i, v in enumerate(x):
        acc += a * (v - acc); y[i] = acc
    return y


save('clink.wav', clink())

# ambience: pinkish room tone + distant clanks through a small noise reverb
n = int(SR * 35)
room = lowpass(rng.standard_normal(n), 0.02) * 0.6 + lowpass(rng.standard_normal(n), 0.15) * 0.08
dry = np.zeros(n)
t = 0.8
while t < 34:
    c = clink(0.5, 0.7 + rng.random() * 0.5) * (0.15 + 0.15 * rng.random())
    i = int(t * SR); dry[i:i + len(c)] += c[: n - i]
    t += 1.4 + rng.random() * 2.2
ir = rng.standard_normal(int(SR * 0.9)) * np.exp(-np.arange(int(SR * 0.9)) / (SR * 0.25))
wet = np.convolve(dry, ir)[:n] * 0.02
amb = room + lowpass(dry, 0.25) * 0.25 + wet
f = int(SR * 0.5); amb[:f] *= np.linspace(0, 1, f); amb[-f:] *= np.linspace(1, 0, f)
save('ambience.wav', amb)
t = np.arange(int(SR * 0.12)) / SR
save('pop.wav', np.sin(2 * np.pi * (900 + 1400 * np.exp(-t / 0.01)) * t) * np.exp(-t / 0.025))
t = np.arange(int(SR * 1.4)) / SR
ch = sum(a * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, a, d in [(880, 1, 0.5), (1320, 0.6, 0.4), (2640, 0.15, 0.2)])
ch[int(SR * 0.09):] += 0.8 * ch[: len(ch) - int(SR * 0.09)] * 0.6
save('chime.wav', ch * np.minimum(1, t / 0.005))
t = np.arange(int(SR * 0.08)) / SR
save('clocktick.wav', (np.sin(2 * np.pi * 2400 * t) * 0.5 + rng.standard_normal(len(t)) * 0.5) * np.exp(-t / 0.008))
t = np.arange(int(SR * 0.25)) / SR
sn = sum(np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t / 0.04) for f in [2100, 3300, 4700])
save('snap.wav', sn + rng.standard_normal(len(t)) * np.exp(-t / 0.006))
print('ok')
