"""Music bed and machine sounds (no voice) for leg-extension-machine.mp4. Needs numpy.

    python3 scripts/build-leg-extension-sound.py out.wav

Times follow src/reels/leg-extension/LegExtensionReel.tsx. 120 BPM, periodic:
the loop has no seam.
"""
import sys, wave
import numpy as np
SR, LEN = 48000, 16.0
N = round(LEN * SR)
t = np.arange(N) / SR
rng = np.random.default_rng(5)
T = lambda s: np.arange(int(s * SR)) / SR
soft = lambda x: (lambda k: k * k * k * (k * (6 * k - 15) + 10))(np.clip(x, 0, 1))


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / (1 + (f / hi) ** 4) * (1 - 1 / (1 + (f / lo) ** 4)), len(x))


def put(mix, x, at, g=1.0, pan=0.0):
    i = (round(at * SR) + np.arange(len(x))) % N
    for c, k in ((0, 1 - pan), (1, 1 + pan)):
        np.add.at(mix[:, c], i, x * g * k)


# ── bed ──
fit = lambda f: round(f * LEN) / LEN
def drone(seed):
    return sum(a * np.sin(2 * np.pi * fit(f) * t + .6 * np.sin(2 * np.pi * fit(.19) * t + f + seed)) * (1 + .25 * np.sin(2 * np.pi * fit(.125) * t + f * seed))
               for f, a in ((55, .9), (82.4, .5), (110, .42), (130.8, .24), (164.8, .24), (220, .12)))
mix = np.stack([drone(1), drone(2.3)], 1) * .035
e = T(.35); thump = np.sin(2 * np.pi * (48 * e + 4.5 * (1 - np.exp(-e * 26)))) * np.exp(-e * 10)
e = T(.07); hat = band(rng.standard_normal(len(e)), 6000, 13000) * np.exp(-e * 80)
e = T(.2); clap = band(rng.standard_normal(len(e)), 900, 5000) * np.exp(-e * 26)
for b in range(32):
    put(mix, thump, b * .5, .26)
    put(mix, hat, b * .5 + .25, .05, .4 if b % 2 else -.4)
    if b % 2: put(mix, clap, b * .5, .045)
    if b % 4 == 3: put(mix, thump, b * .5 + .375, .12)

# ── machine ──
x = (np.where(t < 6, t, np.where((t >= 8) & (t < 14), t - 8, 0)) % 3) / 3
flex = np.where(x < .46, 1 - soft((x - .03) / .4), np.where(x < .5, 0, soft((x - .5) / .47)))
speed = np.abs(np.gradient(flex, 1 / SR)); speed /= speed.max()
whirr = band(rng.standard_normal(N), 350, 1700) * (1 + .5 * np.sin(2 * np.pi * np.cumsum(speed) / SR * 46))
mix += (whirr * speed ** 1.2 * .020)[:, None] * [1.15, .85]
lean = soft((t - 6.1) / 1.75) - soft((t - 14.1) / 1.8)
turn = np.abs(np.gradient(lean, 1 / SR)); turn /= turn.max()
mix += (band(rng.standard_normal(N), 120, 620) * turn * .045)[:, None]


def metal(parts, decay, noise):
    e = T(.5)
    y = sum(a * np.sin(2 * np.pi * f * e + f) * np.exp(-e * decay * (1 + f / 4000)) for f, a in parts)
    return y / np.abs(y).max() + band(rng.standard_normal(len(e)), 1500, 7000) * np.exp(-e * 120) * noise
clank = metal([(212, 1), (487, .8), (913, .6), (1380, .45), (2270, .3), (3460, .18)], 15, .5)
click = metal([(640, .8), (1510, .7), (2890, .4)], 48, .6)
for at in (2.86, 5.86, 10.86, 13.86):   # the plates land
    put(mix, clank, at, .17, -.25); put(mix, clank, at + .07, .05, -.25)
for at in (.16, 3.16, 8.16, 11.16):     # the stack leaves the rest
    put(mix, click, at, .045, -.25)
for at in (6.12, 7.78, 14.12, 15.82):   # the hinge opens and locks
    put(mix, click, at, .10)

mix = np.tanh(mix * 1.5) * .8
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((mix * 32767).astype('<i2').tobytes())
print('peak', np.abs(mix).max().round(3), 'seam', np.abs(mix[0] - mix[-1]).max().round(4))
