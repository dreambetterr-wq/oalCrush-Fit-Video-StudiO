"""
MoveKit V5: sound effects, a subtle music bed and the final mix (V4's sound design, timed to vo-v5.json).
V5 changes vs V4: fewer, quieter whooshes (one per chart change); the series' procedural score
(scripts/gcf/build-music.py, A minor 96 BPM, numpy only) under the voice, side-chain ducked about 10 dB more than the SFX.

  SFX (procedural + public/audio/gcf-vs/sfx-*.wav), timed from the voice-over's word timings (vo-v5.json):
    opening question: lights-on clunk + low hit on the first word, title hits on "or" / "half"
    scientific reveal: soft riser into "twist", low boom + shimmer on it
    chart transitions: whoosh at each chart change, a tick as each spoken number's bar lands
    final question: riser into "Team Deep", hit on it, accent on "Team Half"
    bed: gym room tone, quiet plate rattle / bar clank on the shared reps (bottoms 1.2 s + k·4.1 s)
  Mix: voice cleaned (high-pass, de-ess, compression, presence) and dominant; the SFX bed is side-chain ducked
  under the voice; the sum is loudness-normalized (two-pass) to -14 LUFS, -1.5 dBTP.
Writes public/gcf/movekit/v5/{music,sfx,mix}.wav (48 kHz stereo, 36 s).
Run: python3 scripts/gcf/movekit/build-mix-v5.py
"""
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'public/gcf/movekit/v5'
SR = 48000
DUR = 36.0
N = int(SR * DUR)
rng = np.random.default_rng(11)
out = np.zeros((N, 2))
VO = json.loads((ROOT / 'src/gcf/experiments/movekit-squat/vo-v5.json').read_text())
PH = {p['id']: p for p in VO['phrases']}


def W(pid, key):
    ws = PH[pid]['words']
    if isinstance(key, int):
        return ws[key]['start']
    return next(w['start'] for w in ws if w['text'].lower().replace('’', "'").startswith(key))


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
    out[i : i + len(s), 0] += s * np.cos(th)
    out[i : i + len(s), 1] += s * np.sin(th)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)


def env(n, a, d):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)


def rattle(len_s=0.22):
    n = int(len_s * SR)
    t = np.arange(n) / SR
    x = sum(g * np.sin(2 * np.pi * f * t) for f, g in ((1830, 0.5), (2710, 0.35), (4120, 0.25), (5600, 0.15)))
    x = x * env(n, 0.002, 0.05) + 0.4 * bp(rng.standard_normal(n), 2500, 8000) * env(n, 0.001, 0.025)
    return x


def clank(len_s=0.5):
    n = int(len_s * SR)
    t = np.arange(n) / SR
    x = sum(g * np.sin(2 * np.pi * f * t) * np.exp(-t / d) for f, g, d in ((620, 0.6, 0.18), (1510, 0.45, 0.12), (2380, 0.3, 0.09), (3900, 0.2, 0.05)))
    x = x * np.minimum(1, t / 0.0015)
    thud = np.sin(2 * np.pi * (70 - 25 * np.minimum(1, t / 0.15)) * t) * env(n, 0.003, 0.07)
    return 0.55 * x + 0.9 * thud


def boom(len_s=1.6):
    """cinematic low hit: falling sine + filtered noise tail"""
    n = int(len_s * SR)
    t = np.arange(n) / SR
    f = 52 + 60 * np.exp(-t * 9)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.004, 0.45)
    x += 0.25 * bp(rng.standard_normal(n), 60, 400) * env(n, 0.002, 0.25)
    return x


def shimmer(len_s=1.2):
    n = int(len_s * SR)
    t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t + rng.random() * 6) for f in (2093, 2637, 3136, 4186)) / 4
    return x * env(n, 0.03, 0.35)


def riser(len_s=1.4):
    n = int(len_s * SR)
    t = np.arange(n) / SR
    x = bp(rng.standard_normal(n), 300, 6000) * (t / len_s) ** 2.2
    x += 0.3 * np.sin(2 * np.pi * np.cumsum(200 + 900 * (t / len_s) ** 2) / SR) * (t / len_s) ** 2
    return x * 0.5


def tick():
    n = int(0.06 * SR)
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * 1760 * t) * env(n, 0.001, 0.015)


# bed: room tone (decorrelated) + distant plates
x = sosfilt(butter(2, [80, 1400], 'band', fs=SR, output='sos'), rng.standard_normal(N)) * 0.012
tt = np.arange(N) / SR
x += 0.006 * (np.sin(2 * np.pi * 50 * tt) + 0.5 * np.sin(2 * np.pi * 100 * tt))
out[:, 0] += x * 1.2
out[:, 1] += np.roll(x, 911) * 1.2
for k in range(18):
    place(rattle(0.15) * 0.5, 0.8 + k * 1.83 + 0.4 * rng.random(), 0.05, rng.uniform(-0.9, 0.9))

whoosh, thump, blip, rise = (load(f'sfx-{k}.wav') for k in ('whoosh', 'thump', 'blip', 'rise'))

# opening question
clunk = bp(rng.standard_normal(int(0.12 * SR)), 60, 900) * env(int(0.12 * SR), 0.001, 0.03)
place(clunk, 0.033, 0.8)
place(boom(), 0.1, 0.8)
place(thump, W('hook', 'or'), 0.35)
place(thump, W('hook', 'half'), 0.5)
place(whoosh, PH['question']['start'] - 0.15, 0.18)
# study numbers
place(blip, W('study', '17'), 0.4)
place(blip, W('study', '10'), 0.4)
# scientific reveal
tw = PH['twist']['start']
r = riser(1.2)
place(r, tw - len(r) / SR + 0.05, 0.55)
place(boom(2.0), W('twist', 'twist'), 0.9)
place(shimmer(), W('twist', 'twist'), 0.35)
# chart transitions + spoken numbers
for t0 in (PH['quads']['start'] - 0.1, W('glutesNum', 0) - 0.35, W('adductorsNum', 0) - 0.35, PH['conclusion']['start'] - 0.1):
    place(whoosh, t0 - 0.12, 0.22)
for t0 in (PH['quads']['start'] + 0.35, PH['quads']['start'] + 0.55):
    place(tick(), t0 + 0.5, 0.25)
for pid in ('glutesNum', 'adductorsNum'):
    for w in (0, 2):
        place(thump, W(pid, w), 0.28)
        place(tick(), W(pid, w) + 0.5, 0.3)
# final question
cta = PH['cta']['start']
r = riser(1.6)
place(r, cta - len(r) / SR, 0.6)
place(boom(1.8), cta, 0.9)
place(clank(1.0), cta, 0.3)
place(thump, W('cta', 3), 0.6)
place(shimmer(1.6), PH['cta']['end'] + 0.7, 0.3)  # logo

# rep foley (shared cycle: bottoms at 1.2 s + k·4.1 s, lockouts 2.07 s + k·4.1 s), quiet
for k in range(9):
    tb, tl = 1.2 + 4.1 * k, 2.067 + 4.1 * k
    for tt0, fn, g in ((tb, rattle, 0.16), (tl, clank, 0.16)):
        if tt0 < DUR:
            place(fn(), tt0, g, -0.5)
            place(fn(), tt0 + 0.012, g * 0.85, 0.5)

fade = np.ones(N)
fade[-int(0.8 * SR):] = np.linspace(1, 0, int(0.8 * SR))
out *= fade[:, None]
out /= max(1e-9, np.abs(out).max()) / 0.89
with wave.open(str(OUT / 'sfx.wav'), 'wb') as w:
    w.setnchannels(2)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes((out * 32767).astype(np.int16).tobytes())

# ── music: the series score on this timeline (story roles drive its energy)
spec = {'seconds': DUR, 'beats': [
    {'from': 0, 'to': PH['study']['start'], 'role': 'hook'},
    {'from': PH['study']['start'], 'to': PH['twist']['start'], 'role': 'study'},
    {'from': PH['twist']['start'], 'to': PH['quads']['start'], 'role': 'mechanism'},
    {'from': PH['quads']['start'], 'to': PH['conclusion']['start'], 'role': 'result'},
    {'from': PH['conclusion']['start'], 'to': PH['cta']['start'], 'role': 'rule'},
    {'from': PH['cta']['start'], 'to': DUR, 'role': 'cta'}]}
sp = OUT / 'music-spec.json'
sp.write_text(json.dumps(spec))
subprocess.run(['python3', str(ROOT / 'scripts/gcf/build-music.py'), f'--spec={sp}', f'--out={OUT / "music.wav"}'], check=True)
sp.unlink()

# ── mix: voice chain + ducked SFX + ducked music, then two-pass loudness normalization
vo_chain = 'highpass=f=75,deesser=i=0.35,acompressor=threshold=0.1:ratio=3:attack=8:release=120:makeup=2,equalizer=f=3200:t=q:w=1.2:g=2.5,equalizer=f=220:t=q:w=1:g=-1.5,aformat=channel_layouts=stereo'
graph = (
    f'[0:a]{vo_chain},asplit=2[vo][key];'
    '[1:a]volume=-9dB[sfx];'
    '[2:a]volume=-15dB[mus];'
    '[key]asplit=2[k1][k2];'
    '[sfx][k1]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=300:makeup=1[duck];'
    '[mus][k2]sidechaincompress=threshold=0.02:ratio=4:attack=30:release=450:makeup=1[mduck];'
    f'[vo][duck][mduck]amix=inputs=3:duration=longest:normalize=0,apad=whole_dur={DUR},atrim=0:{DUR}[mix]'
)
tmp = OUT / 'mix-pre.wav'
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(OUT / 'vo.wav'), '-i', str(OUT / 'sfx.wav'), '-i', str(OUT / 'music.wav'), '-filter_complex', graph, '-map', '[mix]', '-ar', str(SR), str(tmp)], check=True)
meas = subprocess.run(['ffmpeg', '-nostats', '-i', str(tmp), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(meas[meas.rindex('{') : meas.rindex('}') + 1])
ln = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'{ln},aresample={SR}', '-ar', str(SR), str(OUT / 'mix.wav')], check=True)
tmp.unlink()
chk = subprocess.run(['ffmpeg', '-nostats', '-i', str(OUT / 'mix.wav'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('mix:', ' '.join(l.strip() for l in chk.splitlines() if l.strip().startswith(('I:', 'Peak:'))))
