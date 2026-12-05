"""SFX track for Reel #06 (both languages; no music, no voice). Pure numpy synthesis.

usage: python3 scripts/build-sfx-lose-weight.py public/lose-weight/events.json out.wav
events.json comes from scripts/lose-weight-events.ts (esbuild-bundled, run with node).
- treadmill motor hum under BUNNY until he jumps; one whoosh + bar clank for the jump
- a pop + tick on every rep, each coach with its own pitch (PROTEIN brightest at the end)
- BRUK! when BUNNY hits the deck, with a crowd "ooh"
- a soft thud when MONDAY sits down
- SCALE: landing on the scale, two-tone scale beep, then KRAK! (glass crack)
- bar rattle during SCALE's failed attempt, light drop when he lets go
- TOMORROW snoring from the Zzz on
- the win chime (70) and a whoosh for the end card"""
import json, sys, wave
import numpy as np

SR = 48000; DUR = 35.0
n = int(SR * DUR); out = np.zeros(n)
rng = np.random.default_rng(6)
t = np.arange(n) / SR
ev = json.load(open(sys.argv[1]))


def add(at, sig, gain=1.0):
    i = int(at * SR)
    if i < 0: sig = sig[-i:]; i = 0
    if i >= n: return
    j = min(n, i + len(sig)); out[i:j] += gain * sig[: j - i]


def ts(sec): return np.arange(int(SR * sec)) / SR


def bandpass(x, centers, widths, gains):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    H = sum(g * np.exp(-0.5 * ((f - c) / w) ** 2) for c, w, g in zip(centers, widths, gains))
    return np.fft.irfft(X * H, len(x))


def norm(x): return x / (np.abs(x).max() + 1e-9)


def tick(freq):
    tt = ts(0.09)
    pop = np.sin(2 * np.pi * (freq * 0.5 * (1 + 2.5 * np.exp(-tt * 60))) * tt) * np.exp(-tt * 45)
    tk = (np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(2 * np.pi * freq * 2.01 * tt)) * np.exp(-tt * 110)
    return 0.6 * pop + tk


def impact(low, crunch, length=0.9):
    tt = ts(length)
    thump = np.sin(2 * np.pi * (low + 60 * np.exp(-tt * 25)) * tt) * np.exp(-tt * 7)
    snap = bandpass(rng.standard_normal(len(tt)), [crunch, crunch * 2.2], [crunch * 0.5, crunch], [1, 0.5]) * np.exp(-tt * 22)
    body = bandpass(rng.standard_normal(len(tt)), [500], [400], [1]) * np.exp(-tt * 9) * 0.5
    return norm(thump + 0.9 * norm(snap) + 0.6 * norm(body))


def whoosh(length, f0, f1):
    tt = ts(length)
    x = rng.standard_normal(len(tt))
    out_ = np.zeros(len(tt)); seg = int(0.02 * SR)
    for a in range(0, len(tt), seg):
        c = f0 + (f1 - f0) * (a / len(tt))
        out_[a:a + seg] = bandpass(x[a:a + seg * 2], [c], [c * 0.6], [1])[:len(out_[a:a + seg])]
    env = np.sin(np.pi * np.clip(tt / length, 0, 1)) ** 1.5
    return norm(out_ * env)


def clank(f=820):
    tt = ts(0.5)
    s = sum(np.sin(2 * np.pi * f * r * tt) * np.exp(-tt * d) for r, d in [(1, 9), (2.76, 14), (5.4, 22)])
    return norm(s + 0.3 * rng.standard_normal(len(tt)) * np.exp(-tt * 80))


# treadmill motor under BUNNY until the jump (low whine + belt slap)
tt = ts(ev['bunRelease'] - 0.0)
hum = (np.sin(2 * np.pi * 118 * tt) + 0.4 * np.sin(2 * np.pi * 236 * tt) + 0.15 * np.sin(2 * np.pi * 1450 * tt))
slap = bandpass(rng.standard_normal(len(tt)), [900], [500], [1]) * (np.sin(2 * np.pi * 2.9 * tt) > 0.85)
belt = norm(hum) * 0.6 + 0.4 * norm(slap)
belt *= np.clip(tt / 0.3, 0, 1) * np.clip((1.7 - tt) / 0.35, 0.25, 1)   # quieter once he's off it (1.4 s)
add(0, belt, 0.06)

# the jump to the bar: whoosh + grab clank
add(1.38, whoosh(0.32, 600, 2400), 0.18)
add(1.64, clank(), 0.12)

# reps
VOICE = {'bunny': (2600, 0.17), 'monday': (1900, 0.17), 'scale': (1150, 0.26), 'protein': (1500, 0.26)}
for coach, times in ev['reps'].items():
    if coach not in VOICE: continue
    f, g = VOICE[coach]
    for at in times:
        gain = g
        if coach == 'protein' and at > ev['win'] - 0.05: gain *= 1.7
        add(at, tick(f), gain)

# BRUK: heavy body drop + crowd "ooh"
add(ev['bruk'], impact(48, 900), 0.95)
L = 2.4; tt = ts(L); crowd = np.zeros(len(tt))
for k in range(40):
    f0 = rng.uniform(105, 270)
    glide = 1 + 0.12 * np.sin(np.pi * np.clip(tt / 1.6, 0, 1)) - 0.1 * np.clip((tt - 1.0) / 1.4, 0, 1)
    vib = 1 + 0.012 * np.sin(2 * np.pi * rng.uniform(4.5, 6.5) * tt + rng.uniform(0, 6))
    ph = 2 * np.pi * np.cumsum(f0 * glide * vib) / SR
    v = sum(np.sin(h * ph) / h for h in range(1, 12))
    d = rng.uniform(0, 0.12)
    env = np.clip((tt - d) / 0.18, 0, 1) * np.exp(-np.clip(tt - 0.9 - d, 0, None) * 1.6)
    crowd += v * env * rng.uniform(0.6, 1.0)
crowd = bandpass(crowd, [320, 800, 2400], [120, 220, 500], [1, 0.45, 0.06])
add(ev['bunRelease'] + 0.05, norm(crowd), 0.45)

# MONDAY sits down: soft thud
tt = ts(0.6)
add(ev['monLand'], np.sin(2 * np.pi * (85 + 40 * np.exp(-tt * 30)) * tt) * np.exp(-tt * 12), 0.4)

# SCALE drops onto the scale (small thump + plastic click), then the beep-beep reading
add(ev['scaRelease'] + 0.27, impact(70, 1800, 0.5), 0.35)
for k, f in enumerate([2093.0, 2637.0]):
    tt = ts(0.11)
    add(ev['scaRead'] + k * 0.14, np.sin(2 * np.pi * f * tt) * np.clip(tt / 0.004, 0, 1) * np.clip((0.11 - tt) / 0.01, 0, 1), 0.22)
# KRAK: sharp crack + glass
krak = impact(55, 2600, 0.8)
tt = ts(0.8); crack = bandpass(rng.standard_normal(len(tt)), [3500], [1800], [1]) * np.exp(-tt * 55)
glass = sum(np.sin(2 * np.pi * rng.uniform(3000, 7500) * tt + rng.uniform(0, 6)) * np.exp(-tt * rng.uniform(8, 18)) * (tt > rng.uniform(0.01, 0.12)) for _ in range(14))
add(ev['krak'], norm(krak + 0.8 * norm(crack) + 0.35 * norm(glass)), 0.9)

# failed attempt: bar rattle while he strains, light drop when he lets go
a, b = ev['scaTry']
tt = ts(b - a)
rattle = bandpass(rng.standard_normal(len(tt)), [1400, 3100], [300, 600], [1, 0.5]) * (0.5 + 0.5 * np.sin(2 * np.pi * 9 * tt) ** 8)
add(a, norm(rattle) * np.clip(tt / 0.2, 0, 1) * np.clip((b - a - tt) / 0.2, 0, 1), 0.08)
add(ev['scaOut'] + 0.3, impact(60, 700, 0.5), 0.32)

# TOMORROW snores from the Zzz on: inhale (rough low) + exhale (breath), 2.6 s cycle
cyc = 2.6; at = ev['zzz']
while at < ev['endCard'] + 2.2:
    tt = ts(1.2)
    rough = np.sin(2 * np.pi * 38 * tt) > 0.2
    inh = bandpass(rng.standard_normal(len(tt)), [250, 700], [120, 250], [1, 0.5]) * (0.35 + 0.65 * rough) * np.sin(np.pi * tt / 1.2) ** 2
    tt2 = ts(0.9)
    exh = bandpass(rng.standard_normal(len(tt2)), [900], [600], [1]) * np.sin(np.pi * tt2 / 0.9) ** 2
    g = 0.11 if at < ev['endCard'] else 0.06
    add(at, norm(inh), g)
    add(at + 1.35, norm(exh), g * 0.45)
    at += cyc

# the win (70): bright arpeggio + sparkle; end card whoosh
tt = ts(1.4); chime = np.zeros(len(tt))
for i, f in enumerate([1046.5, 1318.5, 1568.0, 2093.0]):
    d = int(i * 0.07 * SR)
    e = np.exp(-tt[: len(tt) - d] * 3.5)
    chime[d:] += (np.sin(2 * np.pi * f * tt[: len(tt) - d]) + 0.25 * np.sin(2 * np.pi * 2 * f * tt[: len(tt) - d])) * e
spark = bandpass(rng.standard_normal(len(tt)), [7000], [2500], [1]) * (rng.random(len(tt)) > 0.997) * 30 * np.exp(-tt * 2.5)
add(ev['win'] + 0.02, norm(chime) + 0.25 * np.clip(spark, -1, 1), 0.35)
add(ev['endCard'] + 0.1, whoosh(0.7, 400, 3000), 0.16)

# very low ambience: wind by day -> crickets at night (fades out at the very end, no loop)
noise = rng.standard_normal(n)
wind = np.convolve(noise, np.ones(400) / 400, mode='same') * 6
day = np.clip(1 - (t - 16) / 6, 0, 1)
night = np.clip((t - 19) / 4, 0, 1)
chirp = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 28 * t) > 0.3) * (np.sin(2 * np.pi * 0.9 * t) > 0)
out += 0.04 * wind * day + 0.018 * chirp * night
f = int(SR * 0.4); out[-f:] *= np.linspace(1, 0.0, f)
out = out / max(1e-9, np.abs(out).max()) * 0.8
pcm = (np.stack([out, out], 1) * 32767).astype('<i2')
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
print('sfx', sys.argv[2])
