"""
GoalCrush Fit "Why are your biceps not growing?": sound effects + final mix.

  python3 scripts/gcf/movekit/build-mix-biceps.py   (after build-vo-biceps.py and build-music-biceps.py)

SFX (procedural + public/audio/gcf-vs/sfx-*.wav), timed from vo.json:
  whoosh on the problem cut, the x-ray scan into the anatomy and back (sfx-xray), soft blips as labels and chips
  appear, a low warning thump on "avoid swinging", ticks as the overload staircase climbs, a pop on "Comment below".
  Dumbbell foley: a quiet metal clink each time the clip's dumbbells reach the bottom of a rep (the clip's own rep
  timing, same loop/offset as the composition), muted during the anatomy section.
Mix: voice chain as in V4 (high-pass, de-ess, compression, presence), SFX and music side-chain ducked under the
voice; two-pass loudness normalisation to -14 LUFS / -1.5 dBTP.
Writes public/gcf/movekit/biceps/sfx.wav and mix.wav.
"""
import json
import subprocess
import wave
from pathlib import Path

import sys

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[3]
# --v2: the refined 27.5 s cut (BicepsNotGrowingV2.tsx): its voice, music, cut times and output folder
V2 = '--v2' in sys.argv
V3 = '--v3' in sys.argv  # the 28.7 s V3 (BicepsNotGrowingV3.tsx)
V4 = '--v4' in sys.argv  # the 19.8 s V4 (BicepsNotGrowingV4.tsx)
TAG = 'v4' if V4 else 'v3' if V3 else 'v2' if V2 else ''
OUT = ROOT / (f'public/gcf/movekit/biceps-{TAG}' if TAG else 'public/gcf/movekit/biceps')
SR = 48000
DUR = 19.7 if V4 else 28.7 if V3 else 27.5 if V2 else 34.0
N = int(SR * DUR)
rng = np.random.default_rng(5)
out = np.zeros((N, 2))
VO = json.loads((ROOT / (f'src/gcf/experiments/movekit-curl/vo-{TAG}.json' if TAG else 'src/gcf/experiments/movekit-curl/vo.json')).read_text())
PH = {p['id']: p for p in VO['phrases']}
META = json.loads((ROOT / 'public/gcf/movekit/dumbbell-curl/meta.json').read_text())
LOOP, OFFSET = META['loop'], 8  # as in BicepsNotGrowing.tsx


def W(pid, key):
    return next(w['start'] for w in PH[pid]['words'] if w['text'].lower().replace('’', "'").startswith(key))


def load(name):
    with wave.open(str(ROOT / 'public/audio/gcf-vs' / name)) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
        return a.reshape(-1, w.getnchannels()).mean(axis=1)


def place(sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i + len(sig) <= 0:
        return
    if i < 0:
        sig, i = sig[-i:], 0
    s = sig[: N - i] * gain
    th = (pan + 1) * np.pi / 4
    out[i:i + len(s), 0] += s * np.cos(th)
    out[i:i + len(s), 1] += s * np.sin(th)


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def bp(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)


def clink():
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    x = sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, g, d in ((1180, 0.5, 0.12), (2870, 0.35, 0.07), (4410, 0.22, 0.05)))
    return x * np.minimum(1, t / 0.001) + 0.25 * bp(rng.standard_normal(n), 2000, 7000) * env(n, 0.0005, 0.01)


def tick():
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * 1760 * t) * env(n, 0.001, 0.015)


def thump_low():
    n = int(0.7 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(48 + 60 * np.exp(-t * 14)) / SR) * env(n, 0.002, 0.22)


whoosh, thump, blip, xray = (load(f'sfx-{k}.wav') for k in ('whoosh', 'thump', 'blip', 'xray'))
if V4:
    sci = PH['heads']['start'] - 0.2
    back = PH['control']['start'] - 0.1
    place(whoosh, PH['how']['start'] - 0.08 - 0.15, 0.2)
    place(xray, sci - 0.05, 0.4)
    place(xray[::-1].copy(), back - 0.2, 0.25)
    for t0 in (W('heads', 'two'), W('heads', 'heads'), W('bend', 'bends'), W('bend', 'turns'), PH['flexors']['start'], W('flexors', 'brachialis'), W('flexors', 'brachioradialis')):
        place(blip, t0, 0.16, rng.uniform(-0.3, 0.3))
    place(blip, W('control', 'control'), 0.25)
    place(blip, W('control', 'full'), 0.25)
    place(thump_low(), PH['swing']['start'], 0.55)
    place(thump, PH['swing']['start'], 0.25)
    over, tend = PH['overload']['start'], W('overload', 'time')
    for i in range(5):
        place(tick(), over + 0.15 + i * ((tend - over - 0.15) / 4), 0.22)
    place(blip, W('overload', 'reps'), 0.25)
    place(blip, W('overload', 'resistance'), 0.25)
    place(blip, W('cta', 'comment'), 0.35)
else:
    sci = PH['bend']['start'] - 0.44
    back = PH['control']['start'] - 0.1 if V3 else W('control', 'control') - 0.45 if V2 else PH['control']['start'] - 0.35
    others = PH['rotate']['end'] + 0.12
    # transitions
    if V3:  # cuts: hook → problem, overload → payoff (the other shot changes are continuous moves)
        place(whoosh, PH['genetics']['start'] - 0.11 - 0.15, 0.22)
        place(whoosh, PH['payoff']['start'] - 0.2 - 0.15, 0.14, -0.3)
    elif V2:
        place(whoosh, PH['genetics']['start'] - 0.11 - 0.15, 0.22)
        place(whoosh, PH['how']['start'] - 0.05 - 0.12, 0.14, 0.3)
        place(whoosh, PH['payoff']['start'] - 0.2 - 0.15, 0.14, -0.3)
    else:
        place(whoosh, 2.95 - 0.15, 0.22)
    place(xray, sci - 0.05, 0.4)
    place(whoosh, back - 0.1, 0.2)
    place(xray[::-1].copy(), back - 0.2, 0.25)
    # anatomy labels
    if V3:  # the other flexors light on their own words
        others = PH['flexors']['start']
        flex_blips = (others + 0.1, W('flexors', 'brachialis'), W('flexors', 'brachioradialis'))
    else:
        flex_blips = (others + 0.25, others + 0.55, others + 0.95)
    for t0 in (W('bend', 'biceps') + 0.45, W('bend', 'biceps') + 0.75, W('bend', 'bend'), W('rotate', 'rotate')) + flex_blips:
        place(blip, t0, 0.16, rng.uniform(-0.3, 0.3))
    # principles, mistake, overload
    place(blip, W('control', 'control'), 0.25)
    place(blip, W('rom', 'comfortable'), 0.25)
    place(thump_low(), W('swing', 'avoid'), 0.55)
    place(thump, W('swing', 'avoid'), 0.25)
    place(blip, PH['swing']['end'] - 0.25, 0.22)
    over, res = W('overload', 'over'), W('overload', 'resistance')
    for i in range(5):
        place(tick(), over + (0.2 if V3 else 0.5) + i * ((res - over - (0.2 if V3 else 0.5)) / 4), 0.22)
    place(blip, W('overload', 'reps'), 0.25)
    place(blip, res, 0.25)
    place(thump, W('payoff', 'better'), 0.3)
    place(blip, W('cta', 'comment'), 0.35)
# dumbbell foley: the clip's dumbbells reach the bottom at loop index 95
for f in range(int(DUR * 30)):
    if (f + OFFSET) % LOOP == 95:
        t0 = f / 30
        if not (sci - 0.2 < t0 < back + 0.3):
            place(clink(), t0, 0.07, -0.25)
            place(clink(), t0 + 0.014, 0.05, 0.25)

fade = np.ones(N)
fade[-int(0.6 * SR):] = np.linspace(1, 0, int(0.6 * SR))
out *= fade[:, None]
out /= max(1e-9, np.abs(out).max()) / 0.89
with wave.open(str(OUT / 'sfx.wav'), 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((out * 32767).astype(np.int16).tobytes())

vo_chain = 'highpass=f=75,deesser=i=0.35,acompressor=threshold=0.1:ratio=3:attack=8:release=120:makeup=2,equalizer=f=3200:t=q:w=1.2:g=2.5,equalizer=f=220:t=q:w=1:g=-1.5,aformat=channel_layouts=stereo'
graph = (
    f'[0:a]{vo_chain},asplit=3[vo][k1][k2];'
    '[1:a]volume=-10dB[sfx];'
    '[2:a]volume=-6dB[mus];'
    '[sfx][k1]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=300:makeup=1[duck];'
    '[mus][k2]sidechaincompress=threshold=0.015:ratio=4:attack=25:release=400:makeup=1[mduck];'
    f'[vo][duck][mduck]amix=inputs=3:duration=longest:normalize=0,apad=whole_dur={DUR},atrim=0:{DUR}[mix]'
)
tmp = OUT / 'mix-pre.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(OUT / 'vo.wav'), '-i', str(OUT / 'sfx.wav'), '-i', str(OUT / 'music.wav'), '-filter_complex', graph, '-map', '[mix]', '-ar', str(SR), str(tmp)], check=True)
meas = subprocess.run(['ffmpeg', '-nostats', '-i', str(tmp), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(meas[meas.rindex('{'):meas.rindex('}') + 1])
ln = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'{ln},aresample={SR}', '-ar', str(SR), str(OUT / 'mix.wav')], check=True)
tmp.unlink()
chk = subprocess.run(['ffmpeg', '-nostats', '-i', str(OUT / 'mix.wav'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('mix:', ' '.join(l.strip() for l in chk.splitlines() if l.strip().startswith(('I:', 'Peak:'))))
