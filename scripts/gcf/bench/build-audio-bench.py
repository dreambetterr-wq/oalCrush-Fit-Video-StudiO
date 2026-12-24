"""
GoalCrush Fit "Flat, incline or both?" (27 s): cue times, music, sound effects and the final mix.

    python3 scripts/gcf/bench/build-audio-bench.py [--v2]   (after build-vo-bench.py [--v2])

1. Cues (src/gcf/experiments/bench-angles/cues.json): section starts from the brief (3, 8, 12, 14, 16, 18, 21, 24 s),
   the row spotlights on "Flat", "Half", "Incline", the result numbers on the spoken numbers. Reps: one rep every
   REP s on all rows in sync (the clip frames are picked in the composition).
2. Music: the loads/rest reels' procedural beat. SFX: soft rep ticks, a week tick per week, whooshes, a pop per
   spotlight, a rising fill and a pop per result bar, a bigger hit on the incline result.
3. Mix to -14 LUFS / -1.5 dBTP. Writes public/gcf/bench/{music,sfx,mix}.wav.
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[3]
V2 = '--v2' in sys.argv  # V2: 28.5 s, new timeline, the "swap" line; V1's files are left as they are
OUT = ROOT / ('public/gcf/bench-v2' if V2 else 'public/gcf/bench')
SR = 48000
DUR = 28.5 if V2 else 27.0
N = int(SR * DUR)
rng = np.random.default_rng(17)
VO = json.loads((ROOT / f"src/gcf/experiments/bench-angles/{'vo-v2' if V2 else 'vo'}.json").read_text())
PH = {p['id']: p for p in VO['phrases']}


def W(pid, key):
    return next(w['start'] for w in PH[pid]['words'] if w['text'].lower().startswith(key))


REP = 1.5  # one rep per 1.5 s (>= 1.2 s); 27 s = 18 reps, so the last frame loops into frame 0
cues = {
    'setup': 3.0, 'weeks': [3.3, 7.7], 'groups': 8.0,
    'spot': [W('groups', 'flat'), W('groups', 'half'), W('groups', 'incline')], 'spotEnd': 11.9,
    'scan': 12.0, 'fill': [14.0, 16.0, 18.0], 'value': [W('flat', 'four'), W('both', 'four'), W('incline', 'nine')],
    'rest': 21.0, 'cta': 24.0, 'rep': REP, 'duration': DUR,
}
if V2:
    # 28.5 s = 19 reps (seamless loop). Cuts follow the voice: setup 3.0, spotlights 6.85, scan 10.75, results 12.5,
    # rest 19.05, swap 22.0, CTA 26.05; the bars reset in the last 0.3 s.
    cues = {
        'setup': 3.0, 'weeks': [3.2, 6.4], 'groups': 6.85,
        'spot': [W('groups', 'flat'), W('groups', 'half'), W('groups', 'incline')], 'spotEnd': 10.6,
        'scan': 10.75, 'fill': [12.5, 14.8, 16.72], 'value': [W('flat', 'four'), W('both', 'four'), W('incline', 'nine')],
        'rest': 19.05, 'swap': 22.0, 'cta': 26.05, 'reset': DUR - 0.3, 'rep': REP, 'duration': DUR,
    }
(ROOT / f"src/gcf/experiments/bench-angles/{'cues-v2' if V2 else 'cues'}.json").write_text(json.dumps(cues, indent=1))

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
RES = cues['scan']  # results start: the beat lifts here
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
k = 1
while k * REP < DUR - 0.2:
    place(sfx, tick(1500), k * REP, 0.08)
    k += 1
for i in range(8):
    place(sfx, tick(2400), cues['weeks'][0] + i * (cues['weeks'][1] - cues['weeks'][0]) / 7, 0.3)
for key in ('setup', 'groups', 'scan', 'rest', 'swap', 'cta') if V2 else ('setup', 'groups', 'scan', 'rest', 'cta'):
    place(sfx, whoosh, cues[key] - 0.25, 0.22)
for i, ts in enumerate(cues['spot']):
    place(sfx, pop(520 + 110 * i), ts, 0.4, (i - 1) * 0.3)
for i, (f, v) in enumerate(zip(cues['fill'], cues['value'])):
    n = int((v - f) * SR)
    rise = bp(rng.standard_normal(n), 1200, 6000) * np.linspace(0, 1, n) ** 2
    place(sfx, rise, f, 0.1)
    place(sfx, pop(620 + 120 * i), v, 0.5 if i < 2 else 0.7)
place(sfx, blip, cues['value'][2] + 0.05, 0.45)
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
print('cues', cues)
