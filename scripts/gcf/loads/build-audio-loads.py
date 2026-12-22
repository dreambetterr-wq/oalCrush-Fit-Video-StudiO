"""
GoalCrush Fit "Heavy vs medium vs light": rep schedule, music, sound effects and the final mix.

    python3 scripts/gcf/loads/build-audio-loads.py   (after build-vo-loads.py)

1. Rep schedule (src/gcf/experiments/load-curls/reps.json): for each figure the time of every curl (start, top, end)
   and of the failed last attempt. The composition animates the arms and ticks the counters from this file, and the
   rep ticks below use the same times, so picture and sound cannot drift apart.
2. Music (procedural, no samples): a low electronic beat (kick, sub bass, soft hats, a minor pad), quieter under the
   rep section, a short riser into the results and a lift on the results.
3. SFX: a soft tick on every completed rep (panned to its figure), a pop on each FAILURE pill and each bar reveal,
   blips on the spotlights and the takeaway cards, a whoosh into the results.
4. Mix: the biceps reels' voice chain, SFX and music side-chain ducked under the voice, two-pass loudness
   normalisation to -14 LUFS / -1.5 dBTP.
Writes public/gcf/loads/{music,sfx,mix}.wav.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[3]
# --v4: HEAVY curls slower (its 8 reps run on to just before the LIGHT spotlight); writes reps-v4.json and
# public/gcf/loads-v4/ so V1-V3's schedule and sound stay as they are
V4 = '--v4' in sys.argv
OUT = ROOT / ('public/gcf/loads-v4' if V4 else 'public/gcf/loads')
SR = 48000
DUR = 21.6
N = int(SR * DUR)
rng = np.random.default_rng(11)
VO = json.loads((ROOT / 'src/gcf/experiments/load-curls/vo.json').read_text())
PH = {p['id']: p for p in VO['phrases']}


def W(pid, key):
    return next(w['start'] for w in PH[pid]['words'] if w['text'].lower().replace('’', "'").startswith(key))


# ── 1. rep schedule ───────────────────────────────────────────────────────────────────────────────────────────────
T0 = 0.4  # the curls start under the hook
FAIL_WORD = W('failure', 'failure')
FIGS = [  # id, reps, end of the last completed rep (the FAILURE pill pops 0.4 s later, around the word "failure")
    ('heavy', 8, (W('groups', 'light') - 0.4) if V4 else FAIL_WORD - 0.75),
    ('medium', 12, FAIL_WORD - 0.5),
    ('light', 20, FAIL_WORD - 0.25),
]
FATIGUE = 0.55  # the last rep takes 1 + FATIGUE times as long as the first
sched = {}
for fid, n, end in FIGS:
    w = [1 + FATIGUE * (i / (n - 1)) ** 2 for i in range(n)]
    p = (end - T0) / sum(w)
    t, reps = T0, []
    for wi in w:
        d = p * wi
        reps.append({'start': round(t, 4), 'top': round(t + d * 0.5, 4), 'end': round(t + d, 4)})
        t += d
    sched[fid] = {'reps': reps, 'fail': {'start': round(t + 0.05, 4), 'pill': round(t + 0.4, 4), 'end': round(t + 1.25, 4)}}

cues = {
    'spot': [W('groups', 'heavy'), W('groups', 'medium'), W('groups', 'light'), PH['groups']['end'] + 0.12],
    'muscleBars': W('muscle', 'growth'),
    'same': W('muscle', 'same'),
    'strengthBars': W('strength', 'strength') + 0.3,
    'wins': W('strength', 'heavy'),
    'goal1': W('takeaway', 'want'),
    'goal2': [w['start'] for w in PH['takeaway']['words'] if w['text'].lower() == 'want'][1],
    'cta': PH['cta']['start'] - 0.15,
}
cues['barStagger'] = 0.14
(ROOT / ('src/gcf/experiments/load-curls/reps-v4.json' if V4 else 'src/gcf/experiments/load-curls/reps.json')).write_text(json.dumps({'figs': sched, 'cues': cues, 'duration': DUR}, indent=1))

# ── helpers ───────────────────────────────────────────────────────────────────────────────────────────────────────
def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def lp(x, f):
    return sosfilt(butter(2, f, 'low', fs=SR, output='sos'), x)


def bp(x, lo, hi):
    return sosfilt(butter(2, [lo, hi], 'band', fs=SR, output='sos'), x)


def place(buf, sig, t, gain=1.0, pan=0.0):
    i = int(t * SR)
    if i >= N or i + len(sig) <= 0:
        return
    if i < 0:
        sig, i = sig[-i:], 0
    s = sig[: N - i] * gain
    th = (pan + 1) * np.pi / 4
    buf[i:i + len(s), 0] += s * np.cos(th)
    buf[i:i + len(s), 1] += s * np.sin(th)


def write(path, buf, peak=0.89):
    buf = buf / max(1e-9, np.abs(buf).max()) * peak
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((buf * 32767).astype(np.int16).tobytes())


def gain_curve(points):
    t = np.arange(N) / SR
    xs, ys = zip(*points)
    return np.interp(t, xs, ys)


# ── 2. music ──────────────────────────────────────────────────────────────────────────────────────────────────────
RES = cues['muscleBars'] - 0.25  # results start: the beat lifts here
BPM = 100
BEAT = 60 / BPM
mus = np.zeros((N, 2))


def kick():
    n = int(0.45 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(45 + 90 * np.exp(-t * 30)) / SR) * env(n, 0.001, 0.16)


def hat():
    n = int(0.06 * SR)
    return bp(rng.standard_normal(n), 7000, 12000) * env(n, 0.0005, 0.012)


def clap():
    n = int(0.25 * SR)
    return bp(rng.standard_normal(n), 900, 3500) * env(n, 0.002, 0.06)


CHORDS = [(57, 60, 64), (53, 57, 60), (48, 52, 55), (55, 59, 62)]  # Am F C G
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
tt = np.arange(N) / SR
bar_len = 4 * BEAT
pad = np.zeros(N)
sub = np.zeros(N)
for b in range(int(DUR / bar_len) + 1):
    ch = CHORDS[b % 4]
    a, z = int(b * bar_len * SR), min(N, int((b + 1) * bar_len * SR))
    seg = tt[a:z] - b * bar_len
    pad[a:z] = sum(np.sin(2 * np.pi * hz(m) * seg + 0.3 * np.sin(2 * np.pi * 0.25 * seg)) for m in ch) / 3
    for e in range(8):  # sub bass on the 8ths, the root an octave down
        s0 = int((b * bar_len + e * BEAT / 2) * SR)
        n = int(BEAT / 2 * SR * 0.9)
        if s0 + n < N:
            sub[s0:s0 + n] += np.sin(2 * np.pi * hz(ch[0] - 24) * np.arange(n) / SR) * env(n, 0.004, 0.12)
pad = lp(pad, 1400) * np.minimum(1, tt / 1.2)
pad_g = gain_curve([(0, 0.5), (RES - 1.5, 0.55), (RES, 0.8), (DUR - 0.6, 0.8), (DUR, 0)])
sub_g = gain_curve([(0, 0.55), (RES - 0.4, 0.55), (RES, 0.9), (DUR - 0.6, 0.9), (DUR, 0)])
mus[:, 0] += 0.16 * pad * pad_g + 0.42 * sub * sub_g
mus[:, 1] += 0.16 * pad * pad_g + 0.42 * sub * sub_g
nb = int(DUR / BEAT) + 1
for k in range(nb):
    t0 = k * BEAT
    if t0 > DUR - 0.5:
        break
    lifted = t0 >= RES
    if k % 2 == 0 or lifted:
        place(mus, kick(), t0, 0.55 if lifted else 0.4)
    if lifted and k % 4 == 2:
        place(mus, clap(), t0, 0.18)
    for h in range(2 if not lifted else 4):
        place(mus, hat(), t0 + h * BEAT / (2 if not lifted else 4), 0.05 if not lifted else 0.06, 0.3)
# riser into the results
n = int(1.2 * SR)
r = bp(rng.standard_normal(n), 1500, 7000) * np.linspace(0, 1, n) ** 2
place(mus, r, RES - 1.2, 0.12)
place(mus, kick(), RES, 0.8)
fade = np.ones(N)
fade[-int(0.5 * SR):] = np.linspace(1, 0, int(0.5 * SR))
mus *= fade[:, None]
write(OUT / 'music.wav', mus)

# ── 3. sfx ────────────────────────────────────────────────────────────────────────────────────────────────────────
sfx = np.zeros((N, 2))


def tick(f=1900):
    n = int(0.05 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * f * t) * env(n, 0.0008, 0.011)


def pop(f0=520):
    n = int(0.16 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(f0 + 700 * np.exp(-t * 60)) / SR) * env(n, 0.001, 0.045)


def load(name):
    with wave.open(str(ROOT / 'public/audio/gcf-vs' / name)) as w:
        a = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(float) / 32768
        return a.reshape(-1, w.getnchannels()).mean(axis=1)


whoosh, blip = load('sfx-whoosh.wav'), load('sfx-blip.wav')
PAN = {'heavy': -0.55, 'medium': 0.0, 'light': 0.55}
FREQ = {'heavy': 1500, 'medium': 1900, 'light': 2400}
GAIN = {'heavy': 0.32, 'medium': 0.26, 'light': 0.2}
for fid, s in sched.items():
    for r in s['reps']:
        place(sfx, tick(FREQ[fid]), r['top'], GAIN[fid], PAN[fid])
    place(sfx, pop(480), s['fail']['pill'], 0.5, PAN[fid])
for i, t0 in enumerate(cues['spot'][:3]):
    place(sfx, blip, t0, 0.3, [-0.5, 0, 0.5][i])
place(sfx, whoosh, RES - 0.35, 0.3)
for base in (cues['muscleBars'], cues['strengthBars']):
    for i in range(3):
        place(sfx, pop(620 + 120 * i), base + i * cues['barStagger'], 0.42, [-0.3, 0, 0.3][i])
place(sfx, pop(760), cues['same'], 0.35)
place(sfx, pop(760), cues['wins'], 0.35)
place(sfx, whoosh, cues['goal1'] - 0.3, 0.22)
place(sfx, blip, cues['goal1'], 0.3)
place(sfx, blip, cues['goal2'], 0.3)
place(sfx, whoosh, cues['cta'] - 0.25, 0.22)
place(sfx, pop(700), cues['cta'] + 0.3, 0.4)
sfx *= fade[:, None]
write(OUT / 'sfx.wav', sfx)

# ── 4. mix ────────────────────────────────────────────────────────────────────────────────────────────────────────
vo_chain = 'highpass=f=75,deesser=i=0.35,acompressor=threshold=0.1:ratio=3:attack=8:release=120:makeup=2,equalizer=f=3200:t=q:w=1.2:g=2.5,equalizer=f=220:t=q:w=1:g=-1.5,aformat=channel_layouts=stereo'
graph = (
    f'[0:a]{vo_chain},asplit=3[vo][k1][k2];'
    '[1:a]volume=-9dB[sfx];'
    '[2:a]volume=-7dB[mus];'
    '[sfx][k1]sidechaincompress=threshold=0.03:ratio=4:attack=15:release=250:makeup=1[duck];'
    '[mus][k2]sidechaincompress=threshold=0.015:ratio=5:attack=25:release=400:makeup=1[mduck];'
    f'[vo][duck][mduck]amix=inputs=3:duration=longest:normalize=0,apad=whole_dur={DUR},atrim=0:{DUR}[mix]'
)
tmp = OUT / 'mix-pre.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(ROOT / 'public/gcf/loads/vo.wav'), '-i', str(OUT / 'sfx.wav'), '-i', str(OUT / 'music.wav'), '-filter_complex', graph, '-map', '[mix]', '-ar', str(SR), str(tmp)], check=True)
meas = subprocess.run(['ffmpeg', '-nostats', '-i', str(tmp), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(meas[meas.rindex('{'):meas.rindex('}') + 1])
ln = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'{ln},aresample={SR}', '-ar', str(SR), str(OUT / 'mix.wav')], check=True)
tmp.unlink()
chk = subprocess.run(['ffmpeg', '-nostats', '-i', str(OUT / 'mix.wav'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('mix:', ' '.join(l.strip() for l in chk.splitlines() if l.strip().startswith(('I:', 'Peak:'))))
for fid, s in sched.items():
    print(fid, len(s['reps']), 'reps, first', s['reps'][0]['end'] - s['reps'][0]['start'], 's, pill at', s['fail']['pill'])
