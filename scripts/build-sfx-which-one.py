"""Sound bed for Reel #05 (EN version only). Pure numpy synthesis.

usage: python3 scripts/build-sfx-which-one.py events.json out.wav
events.json comes from scripts/which-one-events.ts (esbuild-bundled, run with node):
the time of every counter increment per coach, EGO's crack, MOTIVATION's landing.
Each coach ticks with its own pitch on every rep; a crack + thump when EGO hits the
floor; a soft ambience from day wind to night crickets."""
import json, sys, wave
import numpy as np

SR = 48000; DUR = 35.0
n = int(SR * DUR); out = np.zeros(n)
rng = np.random.default_rng(5)
t = np.arange(n) / SR
ev = json.load(open(sys.argv[1]))

def add(at, sig, gain=1.0):
    i = int(at * SR)
    if i < 0 or i >= n: return
    j = min(n, i + len(sig)); out[i:j] += gain * sig[: j - i]

def tick(freq, length=0.05, decay=120):
    tt = np.arange(int(SR * length)) / SR
    return (np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(2 * np.pi * freq * 2.01 * tt)) * np.exp(-tt * decay)

VOICE = {'motivation': (2900, 0.16), 'ego': (2300, 0.2), 'discipline': (1700, 0.3), 'obsession': (1250, 0.34)}
for coach, times in ev['reps'].items():
    if coach not in VOICE: continue
    f, g = VOICE[coach]
    for at in times:
        # OBSESSION gets a little louder as the night comes
        gain = g * (1 + 0.5 * np.clip((at - 19) / 6, 0, 1)) if coach == 'obsession' else g
        add(at, tick(f), gain)

# EGO crack: noise snap + low thump
L = int(SR * 0.6); tt = np.arange(L) / SR
snap = rng.standard_normal(L) * np.exp(-tt * 38)
thump = np.sin(2 * np.pi * (70 - 30 * tt) * tt) * np.exp(-tt * 9)
add(ev['crack'], 0.9 * snap + 0.9 * thump, 0.45)
# MOTIVATION drops off the bar: soft thud
add(ev['motLand'], np.sin(2 * np.pi * (90 - 40 * tt) * tt) * np.exp(-tt * 14), 0.35)

# ambience: filtered-noise wind by day → crickets at night (soft)
noise = rng.standard_normal(n)
wind = np.convolve(noise, np.ones(400) / 400, mode='same') * 6
day = np.clip(1 - (t - 16) / 6, 0, 1)
night = np.clip((t - 19) / 4, 0, 1)
chirp = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 28 * t) > 0.3) * (np.sin(2 * np.pi * 0.9 * t) > 0)
out += 0.1 * wind * day + 0.045 * chirp * night
# loop edge: the last second fades to the opening level (the picture cross-fades too)
f = int(SR * 0.8); out[-f:] *= np.linspace(1, 0.0, f); out[:int(SR * 0.3)] *= np.linspace(0.0, 1, int(SR * 0.3)) ** 0.5
out = out / max(1e-9, np.abs(out).max()) * 0.8
pcm = (np.stack([out, out], 1) * 32767).astype('<i2')
with wave.open(sys.argv[2], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
