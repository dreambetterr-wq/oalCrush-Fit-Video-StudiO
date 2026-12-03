"""Sound bed for Reel #05 (EN version only): rep ticks for DISCIPLINE (its steady
metronome), quick ticks for MOTIVATION's opening burst, the EGO crack, and a soft
ambience that moves from day wind to night crickets. Pure numpy synthesis."""
import numpy as np, wave, sys
SR = 48000; DUR = 35.0
n = int(SR * DUR); out = np.zeros(n)
rng = np.random.default_rng(5)
t = np.arange(n) / SR

def add(at, sig, gain=1.0):
    i = int(at * SR)
    if i < 0 or i >= n: return
    j = min(n, i + len(sig)); out[i:j] += gain * sig[: j - i]

def tick(freq=2400, length=0.035):
    tt = np.arange(int(SR * length)) / SR
    return np.sin(2 * np.pi * freq * tt) * np.exp(-tt * 140)

# DISCIPLINE: phase = 0.45 + t/1.4 → a rep completes at t = (k − 0.45)·1.4
k = 1
while (k - 0.45) * 1.4 < DUR:
    add((k - 0.45) * 1.4, tick(1800, 0.05), 0.35); k += 1
# MOTIVATION burst (first ~5 s, getting quieter)
k = 4
for tt in np.arange(0.24, 5.5, 1 / 3.6):
    add(tt, tick(2900, 0.025), 0.12 * (1 - tt / 6))
# EGO crack at 20.0 s: noise snap + low thump
L = int(SR * 0.6); tt = np.arange(L) / SR
snap = rng.standard_normal(L) * np.exp(-tt * 38)
thump = np.sin(2 * np.pi * (70 - 30 * tt) * tt) * np.exp(-tt * 9)
add(20.0, 0.9 * snap + 0.9 * thump, 0.9)
# ambience: filtered noise wind (day) → crickets (night)
noise = rng.standard_normal(n)
wind = np.convolve(noise, np.ones(400) / 400, mode='same') * 6
day = np.clip(1 - (t - 16) / 6, 0, 1)
night = np.clip((t - 19) / 4, 0, 1)
chirp = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 28 * t) > 0.3) * (np.sin(2 * np.pi * 0.9 * t) > 0)
out += 0.05 * wind * day + 0.025 * chirp * night
# loop edges: fade the last 0.6 s into the first 0.6 s level
f = int(SR * 0.6); out[-f:] *= np.linspace(1, 0.0, f); out[:f] *= np.linspace(0.0, 1, f) ** 0.5
out = out / max(1e-9, np.abs(out).max()) * 0.8
pcm = (np.stack([out, out], 1) * 32767).astype('<i2')
with wave.open(sys.argv[1], 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
