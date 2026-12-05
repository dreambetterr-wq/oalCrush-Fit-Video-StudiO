"""Reel #06 audio mix, one per language: voices + SFX + phonk bed -> 48 kHz stereo WAV, 35.000 s.

    python3 scripts/mix-lose-weight.py en|ary

Inputs (public/lose-weight/): vo-<lang>/<key>.wav, sfx.wav, music.wav, events.json
Voice line n starts 0.05 s after its bubble pops (story.ts LINES), never on top of the previous line.
The music bed lands near -26 LUFS (about 5 %); the master is brought to about -14 LUFS
(gain, then a brick-wall limiter at -2 dBFS, so true peak stays under -1 dBTP).
Writes public/lose-weight/mix-<lang>.wav and prints where each line lands.
"""
import json, subprocess, sys, wave
from pathlib import Path
import numpy as np

LANG = sys.argv[1]
D = Path('public/lose-weight')
SR = 48000; N = int(SR * 35.0)
ev = json.loads((D / 'events.json').read_text())


def read(p):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(p), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').astype(np.float64)


def fit(x):
    return np.pad(x, (0, max(0, N - len(x))))[:N]


voice = np.zeros(N)
prev_end = 0.0
for l in ev['lines']:
    x = read(D / f'vo-{LANG}' / f"{l['key']}.wav")
    at = max(l['t0'] + 0.05, prev_end + 0.05)
    end = at + len(x) / SR
    assert end <= l['t1'] + 0.05, f"{l['key']} ends {end:.2f}s after its bubble ({l['t1']}s)"
    i = int(at * SR); voice[i:i + len(x)] += x
    print(f"  {l['key']:7s} {at:6.2f} -> {end:6.2f}s (bubble {l['t0']}-{l['t1']})")
    prev_end = end

sfx = fit(read(D / 'sfx.wav'))
music = fit(read(D / 'music.wav'))
DB = lambda d: 10 ** (d / 20)
MUSIC = DB(-20.3)  # the bed lands near -26 LUFS in the -14 LUFS master (about 5 %)
# duck the bed a little more while someone speaks
duck = np.ones(N)
env = np.convolve((np.abs(voice) > 0.01).astype(float), np.ones(int(0.15 * SR)) / int(0.15 * SR), mode='same')
duck -= 0.5 * np.clip(env * 4, 0, 1)
mix = 1.0 * voice + 0.55 * sfx + MUSIC * music * duck
mix = np.stack([mix, mix], 1)
tmp = D / f'.premix-{LANG}.wav'
with wave.open(str(tmp), 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(mix / max(1.0, np.abs(mix).max() / 0.95), -1, 1) * 32767).astype('<i2').tobytes())

# master: gain to -14 LUFS, then a brick-wall limiter (-1 dBFS) catches the impacts
def lufs(path):
    r = subprocess.run(['ffmpeg', '-v', 'info', '-i', str(path), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    summ = r[r.rindex('Summary'):].splitlines()
    pick = lambda k: float([x for x in summ if x.strip().startswith(k)][0].split()[1])
    return pick('I:'), pick('Peak:')


out = D / f'mix-{LANG}.wav'
gain = -14.0 - lufs(tmp)[0]
for _ in range(3):  # the limiter shaves a little loudness off: nudge until within 0.3 LU
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af',
                    f'volume={gain:.2f}dB,alimiter=limit=0.79:attack=3:release=60:level=false,aresample=48000,atrim=0:35',
                    '-c:a', 'pcm_s16le', str(out)], check=True)
    I, P = lufs(out)
    if abs(I + 14.0) < 0.3:
        break
    gain += -14.0 - I
tmp.unlink()
print(f'{out}: integrated {I} LUFS, true peak {P} dBFS, master gain {gain:+.1f} dB')
