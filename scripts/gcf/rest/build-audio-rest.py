"""
GoalCrush Fit "Rest 1 min vs 3 min": set/rest schedule, music, sound effects and the final mix.

    python3 scripts/gcf/rest/build-audio-rest.py   (after build-vo-rest.py)

1. Schedule (src/gcf/experiments/rest-times/sets.json): both lifters start set 1 at frame 0. Each rep plays one real
   squat of the MoveKit clip (frames 0 → 74 bottom → 100 standing), re-timed to REP s; the counter ticks when the
   lifter is back up. Example reps: LEFT 10 / 8 / 6 with the short rest (1:00 countdown), RIGHT 10 / 10 / 9 with the
   long rest (3:00 countdown); both countdowns are sped up (the 3:00 one runs twice as long on screen).
2. Music: the loads reel's procedural beat. 3. SFX: a tick per rep (panned), clock ticks during the rests, a bell
   at the end of each rest, pops on the result rows, blips on the cards. 4. Mix to -14 LUFS / -1.5 dBTP.
Writes public/gcf/rest/{music,sfx,mix}.wav.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[3]
# --v2: 2 squats per set (0.78 s each, in sync), 1.5 s rests for both (1:00 and 3:00 timers end together), set results
# shown when each set ends (no live count); the V2 voice; writes sets-v2.json and public/gcf/rest-v2/
V2 = '--v2' in sys.argv
OUT = ROOT / ('public/gcf/rest-v2' if V2 else 'public/gcf/rest')
SR = 48000
DUR = 20.8 if V2 else 20.0
N = int(SR * DUR)
rng = np.random.default_rng(11)
VO = json.loads((ROOT / ('src/gcf/experiments/rest-times/vo-v2.json' if V2 else 'src/gcf/experiments/rest-times/vo.json')).read_text())
PH = {p['id']: p for p in VO['phrases']}


def W(pid, key):
    return next(w['start'] for w in PH[pid]['words'] if w['text'].lower().replace('’', "'").startswith(key))


# ── 1. set / rest schedule ───────────────────────────────────────────────────────────────────────────────────────
REP = 0.2
SIDES = {'left': ([10, 8, 6], 0.7, 60), 'right': ([10, 10, 9], 1.4, 180)}  # reps per set, rest on screen, rest in s
if V2:
    REP = 0.78
    SIDES = {'left': ([2, 2, 2], 1.5, 60), 'right': ([2, 2, 2], 1.5, 180)}
    RESULTS = {'left': [10, 8, 6], 'right': [10, 10, 9]}
sched = {}
for side, (sets, rest, rest_s) in SIDES.items():
    t, out, rests = 0.0, [], []
    for k, n in enumerate(sets):
        reps = [{'start': round(t + i * REP, 4), 'end': round(t + (i + 1) * REP, 4)} for i in range(n)]
        out.append({'start': round(t, 4), 'end': round(t + n * REP, 4), 'reps': reps})
        t += n * REP
        if k < len(sets) - 1:
            rests.append({'start': round(t, 4), 'end': round(t + rest, 4), 'seconds': rest_s})
            t += rest
    if V2:
        for st, n in zip(out, RESULTS[side]):
            st['result'] = n
    sched[side] = {'sets': out, 'rests': rests}

cues = {
    'study': PH['study']['start'] - 0.1,
    'result': PH['result']['start'] - 0.1,
    'rowStrength': W('result', 'strength'),
    'rowMuscle': [w['start'] for w in PH['result']['words'] if w['text'].lower().startswith('muscle')][0],
    'advice': (15.2 if V2 else PH['advice']['start'] - 0.1),
    'advice2': W('advice', 'rest'),
    'cta': PH['cta']['start'] - 0.15,
}
if V2:
    cues['resultEnd'] = 15.2
(ROOT / ('src/gcf/experiments/rest-times/sets-v2.json' if V2 else 'src/gcf/experiments/rest-times/sets.json')).write_text(json.dumps({'sides': sched, 'cues': cues, 'rep': REP, 'duration': DUR}, indent=1))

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
RES = cues['result']  # results start: the beat lifts here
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
PAN = {'left': -0.5, 'right': 0.5}
for side, sd in sched.items():
    for st in sd['sets']:
        for r in st['reps']:
            place(sfx, tick(1700 if side == 'left' else 2100), r['end'], 0.22, PAN[side])
        if V2:
            place(sfx, pop(560 if side == 'left' else 660), st['end'], 0.4, PAN[side])
    for r in sd['rests']:
        k = 0
        while r['start'] + k * 0.1 < r['end'] - 0.05:
            place(sfx, tick(900), r['start'] + k * 0.1, 0.12, PAN[side])
            k += 1
        place(sfx, pop(880), r['end'] - 0.05, 0.4, PAN[side])
place(sfx, whoosh, cues['study'] - 0.25, 0.25)
place(sfx, whoosh, RES - 0.3, 0.3)
place(sfx, pop(620), cues['rowStrength'], 0.45, -0.2)
place(sfx, pop(740), cues['rowMuscle'], 0.45, 0.2)
place(sfx, whoosh, cues['advice'] - 0.25, 0.22)
place(sfx, blip, cues['advice'] + 0.1, 0.3)
place(sfx, blip, cues['advice2'], 0.3)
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
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(OUT / 'vo.wav'), '-i', str(OUT / 'sfx.wav'), '-i', str(OUT / 'music.wav'), '-filter_complex', graph, '-map', '[mix]', '-ar', str(SR), str(tmp)], check=True)
meas = subprocess.run(['ffmpeg', '-nostats', '-i', str(tmp), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(meas[meas.rindex('{'):meas.rindex('}') + 1])
ln = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'{ln},aresample={SR}', '-ar', str(SR), str(OUT / 'mix.wav')], check=True)
tmp.unlink()
chk = subprocess.run(['ffmpeg', '-nostats', '-i', str(OUT / 'mix.wav'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('mix:', ' '.join(l.strip() for l in chk.splitlines() if l.strip().startswith(('I:', 'Peak:'))))
for side, sd in sched.items():
    print(side, [len(x['reps']) for x in sd['sets']], 'sets end', sd['sets'][-1]['end'])
