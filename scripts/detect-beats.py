"""Beat detection for the GoalCrush Math "MathCut" template.

Give it the music file you will use; it writes the beat times so the cuts land on that track's beats
instead of the fixed 125 BPM grid.

    python3 scripts/detect-beats.py music.mp3 [--episode src/reels/goalcrush-math/episodes/E04.json]

Prints the tempo and the first beats. With --episode, it replaces that config's "beat" with
{"beats": [...]} (seconds), which fx.beatTime() uses in place of the grid.

Method (numpy only): mono 22.05 kHz → spectral-flux onset envelope (hop 512) → tempo from the
autocorrelation peak in 80–170 BPM → phase = the offset whose beat comb collects the most onset energy
→ each beat snapped to the strongest onset within ±35 ms.
"""
import json, subprocess, sys
from pathlib import Path

import numpy as np

SR, HOP, N = 22050, 512, 2048


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4')


def onset_env(x):
    frames = 1 + (len(x) - N) // HOP
    win = np.hanning(N)
    spec = np.abs(np.fft.rfft(np.stack([x[i * HOP:i * HOP + N] * win for i in range(frames)]), axis=1))
    spec = np.log1p(spec * 10)
    flux = np.maximum(spec[1:] - spec[:-1], 0).sum(1)
    flux = np.concatenate([[0], flux])
    flux -= np.convolve(flux, np.ones(16) / 16, 'same')  # remove the slow trend
    return np.maximum(flux, 0)


def beats(x):
    env = onset_env(x)
    fps = SR / HOP
    ac = np.correlate(env, env, 'full')[len(env) - 1:]
    lags = np.arange(len(ac))
    bpm = 60 * fps / np.maximum(lags, 1)
    ok = (bpm >= 80) & (bpm <= 170)
    lag = int(lags[ok][np.argmax(ac[ok])])
    # parabolic interpolation around the peak: sub-frame tempo
    y0, y1, y2 = ac[lag - 1], ac[lag], ac[lag + 1]
    d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2) if (y0 - 2 * y1 + y2) != 0 else 0
    period = (lag + d) / fps
    # phase: the offset whose comb collects the most onset energy
    best, off = -1, 0.0
    for o in np.arange(0, period, 1 / fps):
        idx = np.round((np.arange(o, len(env) / fps, period)) * fps).astype(int)
        idx = idx[idx < len(env)]
        s = env[idx].sum()
        if s > best:
            best, off = s, o
    out, w = [], int(0.035 * fps)
    for b in np.arange(off, len(env) / fps, period):
        i = int(round(b * fps))
        lo, hi = max(0, i - w), min(len(env), i + w + 1)
        j = lo + int(np.argmax(env[lo:hi])) if hi > lo else i
        out.append(round(j / fps + N / 2 / SR, 3))  # frame time = the centre of its analysis window
    return 60 / period, out


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    tempo, bs = beats(load(sys.argv[1]))
    print(f'tempo ≈ {tempo:.1f} BPM, {len(bs)} beats, first: {bs[:8]}')
    if '--episode' in sys.argv:
        p = Path(sys.argv[sys.argv.index('--episode') + 1])
        cfg = json.loads(p.read_text())
        cfg['beat'] = {'beats': bs}
        p.write_text(json.dumps(cfg, ensure_ascii=False, indent=2) + '\n')
        print('beats written to', p)
