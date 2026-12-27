"""
Suspense bed + sound hits for the triceps-swap reel (procedural, deterministic).

    python scripts/build-suspense.py        # needs numpy and ffmpeg

Reads vo.json + timing.json, so the week riser, the silence before "plus
twenty" and the impact always sit on the narration. The tempo is chosen so
that the reel holds a whole number of beats, which keeps the pulse steady
when it loops. music.wav is written at its final level: 11 LU under the
voice (integrated loudness, K-weighted).
"""
import json, math, re, subprocess, wave
from pathlib import Path
import numpy as np

SR = 48000
SRC = Path('src/reels/triceps-swap')
OUT = Path('public/audio/reel-triceps-swap')
UNDER = 11.0
vo = json.loads((SRC / 'vo.json').read_text())['lines']
cfg = json.loads((SRC / 'timing.json').read_text())
at, t = {}, cfg['start']
for l in vo:
    at[l['id']] = t
    end = t + l['duration']
    t = end + cfg['gap'] + cfg['pauseAfter'].get(str(l['id']), 0)
total = math.ceil((end + cfg['tail']) * 30) / 30
weeks, push, over_end, hit, why, go = at[3], at[4], at[5] + vo[4]['duration'], at[6], at[7], at[8]
ask, logo = at[9], end + 0.05  # closing question, logo reveal
rng = np.random.default_rng(7)
N = round(total * SR)
T = np.arange(N) / SR
beats = round(total * 98 / 60)
beat = total / beats


def lp(x, fc):  # zero-phase FFT low-pass, 12 dB/oct
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) / (1 + (f / fc) ** 2), len(x))


def hp(x, fc):
    return x - lp(x, fc)


def ramp(points):
    return np.interp(T, [p[0] for p in points], [p[1] for p in points])


def add(buf, s, x):
    i = round(s * SR)
    if i < len(buf):
        n = min(len(x), len(buf) - i)
        buf[i:i + n] += x[:n]


def env_t(d):
    return np.arange(round(d * SR)) / SR


# --- layers ---------------------------------------------------------------
def saw(f, det=0.0):
    ph = np.cumsum(np.full(N, f * (1 + det))) / SR
    return 2 * (ph % 1) - 1

drone = sum(saw(f, d) for f in (55, 110, 164.81) for d in (-0.003, 0.0035)) / 6
drone = lp(drone, 420) * (0.8 + 0.2 * np.sin(2 * np.pi * T / (beat * 8)))
# high tension: a minor second that never resolves until the last scene
def tone(f, vib):
    return np.sin(2 * np.pi * f * T + 1.2 * np.sin(2 * np.pi * vib * T))
tension = (tone(880, 5.1) + 0.8 * tone(932.33, 4.6)) * 0.5
resolve = (tone(880, 5.1) + 0.7 * tone(1108.73, 4.6) + 0.6 * tone(1318.5, 5.4)) * 0.4

pulse, clock, ost = np.zeros(N), np.zeros(N), np.zeros(N)
e = env_t(0.32)
thump = np.sin(2 * np.pi * (48 * e + 4.5 * (1 - np.exp(-e * 26)))) * np.exp(-e * 11) + 0.35 * np.sin(2 * np.pi * 150 * e) * np.exp(-e * 30)
c = env_t(0.05)
tick = hp(rng.standard_normal(len(c)), 3000) * np.exp(-c * 150) * 0.5 + np.sin(2 * np.pi * 1900 * c) * np.exp(-c * 120) * 0.6
p = env_t(0.3)
notes = [220, 261.63, 220, 233.08, 220, 261.63, 329.63, 233.08]
for b in range(beats):
    add(pulse, b * beat, thump)
    add(pulse, b * beat + beat * 0.28, thump * 0.45)  # heartbeat
    for h in range(2):
        add(clock, (b + h / 2) * beat, tick * (1 if h == 0 else 0.6))
        f = notes[(b * 2 + h) % 8]
        pl = (np.sin(2 * np.pi * f * p) + 0.5 * np.sin(4 * np.pi * f * p) + 0.25 * np.sin(6 * np.pi * f * p)) * np.exp(-p * 13)
        add(ost, (b + h / 2) * beat, pl)

rise_k = np.clip((T - weeks) / (push - weeks), 0, 1) * (T < push)
sweep = np.sin(2 * np.pi * np.cumsum(180 + 900 * rise_k ** 2) / SR)
noise = rng.standard_normal(N)
riser = (0.35 * sweep + 0.55 * hp(lp(noise, 5000), 900)) * rise_k ** 2
# second, shorter lift into "Overhead:"
lift_k = np.clip((T - (at[5] - 1.0)) / (over_end - at[5] + 1.0), 0, 1) * (T < over_end)
riser += (0.5 * hp(lp(noise, 6000), 1200)) * lift_k ** 2 * 0.7

S = 0.02
level = lambda *v: ramp(list(v))
mix = (
    drone * level((0, .55), (weeks, .6), (push, .75), (over_end, .8), (hit, 1), (why, .7), (go, .9), (total, .6))
    + tension * level((0, .10), (weeks, .12), (push, .2), (push + S, .1), (over_end, .22), (over_end + S, 0), (hit, 0), (why, 0), (why + .4, .1), (go, .12), (go + S, 0), (total, 0))
    + resolve * level((0, 0), (hit, 0), (hit + .3, .16), (why - .1, .1), (why + .2, 0), (go, 0), (go + .15, .2), (ask - .1, .16), (ask, .04), (logo, .04), (logo + .1, .26), (total, .12))
    + pulse * level((0, .8), (weeks, .8), (hit, .8), (hit + S, 1.05), (why, 1), (why + S, .7), (go, .7), (go + S, 1.05), (ask, .8), (logo, .8), (logo + S, .7), (total, .8))
    + clock * level((0, .22), (weeks, .3), (push, .5), (push + S, .25), (over_end, .35), (why, .25), (ask, .25), (logo, .4), (logo + S, .12), (total, .22))
    + ost * level((0, .3), (weeks, .32), (push, .5), (push + S, .32), (over_end, .45), (why, .4), (why + S, .24), (go, .28), (go + S, .5), (ask, .35), (logo, .4), (logo + S, .2), (total, .3))
    + riser * 0.6
)
# full stop before "plus twenty"
gate = np.ones(N)
a, b_ = round((over_end + 0.0) * SR), round(hit * SR)
f = round(0.03 * SR)
gate[a:a + f] = np.linspace(1, 0, f)
gate[a + f:b_] = 0
mix *= gate
mix = np.tanh(mix * 0.9)
edge = round(0.004 * SR)
mix[:edge] *= np.linspace(0, 1, edge)
mix[-edge:] *= np.linspace(1, 0, edge)
side = lp(rng.standard_normal(N), 2500) * 0.02 * gate
L, R = mix + side, mix - side


def write(name, l, r=None):
    r = l if r is None else r
    x = np.stack([l, r], 1)
    with wave.open(str(OUT / name), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())


def lufs(args):
    r = subprocess.run(['ffmpeg', '-hide_banner', *args, '-f', 'null', '-'], capture_output=True, text=True).stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])

write('music.wav', L * 0.5, R * 0.5)
m = lufs(['-i', str(OUT / 'music.wav'), '-af', 'ebur128'])
ins = sum((['-i', f"public/{l['file']}"] for l in vo), [])
v = lufs([*ins, '-filter_complex', f'concat=n={len(vo)}:v=0:a=1,ebur128'])
g = 10 ** ((v - UNDER - m) / 20) * 0.5
write('music.wav', L * g, R * g)
print(f'{total:.2f}s  {beats} beats  {60 / beat:.1f} bpm  voice {v} LUFS  music {lufs(["-i", str(OUT / "music.wav"), "-af", "ebur128"])} LUFS  silence {over_end:.2f}-{hit:.2f}')

# --- hits -------------------------------------------------------------------
def hit_wav(name, dur, f0, drop, body, snap, extra, peak):
    e = env_t(dur)
    x = np.sin(2 * np.pi * (f0 * e + drop / 14 * (1 - np.exp(-e * 14)))) * np.exp(-e * body)
    x += 0.5 * np.sin(2 * np.pi * (f0 * 3 * e + drop / 14 * (1 - np.exp(-e * 14)))) * np.exp(-e * body * 2)
    x += lp(rng.standard_normal(len(e)), 3800) * np.exp(-e * snap) * 1.6
    x = np.tanh((x + extra(e)) * 1.5)
    x[-600:] *= np.linspace(1, 0, 600)
    write(name, x / np.abs(x).max() * peak)

slash = lambda e: hp(lp(rng.standard_normal(len(e)), 7000), 1500) * np.exp(-((e - 0.09) / 0.05) ** 2) * 1.2
hit_wav('hit-swap.wav', 0.7, 62, 110, 8, 38, slash, 0.42)
hit_wav('hit-red.wav', 0.7, 52, 60, 7, 30, lambda e: 0.4 * np.sin(2 * np.pi * 155.56 * e) * np.exp(-e * 9), 0.42)
bell = lambda e: sum(k * np.sin(2 * np.pi * q * e) for q, k in ((440, .35), (659.25, .3), (880, .25), (1318.5, .15))) * np.exp(-e * 3.2)
hit_wav('hit-logo.wav', 1.9, 46, 50, 4, 60, lambda e: sum(k * np.sin(2 * np.pi * q * e) for q, k in ((440, .4), (554.37, .35), (659.25, .3), (1108.73, .15))) * np.exp(-e * 2.4), 0.4)
hit_wav('hit-lime.wav', 1.6, 42, 95, 3.2, 20, bell, 0.62)
