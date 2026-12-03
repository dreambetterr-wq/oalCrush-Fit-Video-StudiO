"""
GOALCRUSH FIT — voice-over builder (Kokoro TTS, offline).

    /opt/kokoro/venv/bin/python scripts/build-voice.py <script.json> [--model-dir /opt/kokoro]

The script JSON lists lines. Each line is a list of tokens: a plain string
when the caption and the speech are the same, or [display, spoken] when the
caption shows "12-3-30" but the voice should say "twelve three thirty".

Outputs (paths come from the script JSON):
  public/<audioDir>/vo-01.wav ...   trimmed mono 24 kHz WAVs
  <manifest>                        durations + per-word timings for captions

Word timing: Kokoro (v1.0 ONNX) does not expose durations. Phrase boundaries
are matched to the real pauses in each take (positions estimated by
synthesising the line prefix), and words inside a phrase are spread by
phoneme count, snapped to the quietest nearby frame.
"""
import json
import re
import sys
import wave
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro

args = sys.argv[1:]
if not args:
    sys.exit(__doc__)
script_path = Path(args[0])
model_dir = Path(args[args.index('--model-dir') + 1]) if '--model-dir' in args else Path('/opt/kokoro')
spec = json.loads(script_path.read_text())
voice, speed, lang = spec['voice'], float(spec['speed']), spec.get('lang', 'en-us')
out_dir = Path('public') / spec['audioDir']
out_dir.mkdir(parents=True, exist_ok=True)

k = Kokoro(str(model_dir / 'kokoro-v1.0.onnx'), str(model_dir / 'voices-v1.0.bin'))

HOP = 0.01  # s


def envelope(x, sr):
    n = int(sr * HOP)
    frames = len(x) // n
    rms = np.sqrt(np.mean(x[: frames * n].reshape(frames, n) ** 2, axis=1) + 1e-12)
    return 20 * np.log10(rms / (rms.max() + 1e-12))


def silences(db, thresh=-38.0, min_len=0.04):
    quiet = db < thresh
    gaps, start = [], None
    for i, q in enumerate(list(quiet) + [False]):
        if q and start is None:
            start = i
        elif not q and start is not None:
            if (i - start) * HOP >= min_len:
                gaps.append((start * HOP, i * HOP))
            start = None
    return gaps


def phonemes(text):
    p = k.tokenizer.phonemize(text, lang)
    return len(re.sub(r'[\sˈˌː:,.!?;]', '', p))


def write_wav(path, x, sr):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(pcm.tobytes())


manifest = {'voice': voice, 'speed': speed, 'sampleRate': None, 'lines': []}
for li, tokens in enumerate(spec['lines']):
    pairs = [(t, t) if isinstance(t, str) else (t[0], t[1]) for t in tokens]
    display = ' '.join(d for d, _ in pairs)
    spoken = ' '.join(s for _, s in pairs)
    audio, sr = k.create(spoken, voice=voice, speed=speed, lang=lang)
    manifest['sampleRate'] = sr
    db = envelope(audio, sr)
    voiced = np.where(db > -42)[0]
    t0 = max(0.0, voiced[0] * HOP - 0.03)
    t1 = min(len(audio) / sr, (voiced[-1] + 1) * HOP + 0.06)
    clip = audio[int(t0 * sr): int(t1 * sr)].copy()
    # loudness: speech RMS → -20 dBFS (peak-limited to -1 dBFS)
    rms = np.sqrt(np.mean(clip[np.abs(clip) > 0.01] ** 2))
    clip *= min(0.1 / rms, 0.89 / np.abs(clip).max())
    # 8 ms fades to avoid clicks
    f = int(0.008 * sr)
    clip[:f] *= np.linspace(0, 1, f)
    clip[-f:] *= np.linspace(1, 0, f)
    dur = len(clip) / sr
    name = f'vo-{li + 1:02d}.wav'
    write_wav(out_dir / name, clip, sr)

    # Word timing. Kokoro gives no durations. Phrase boundaries (after
    # punctuation) are matched to the real pauses in this take; where each
    # boundary should fall is estimated by synthesising the line's prefix up
    # to it (same voice/speed; Kokoro is deterministic). Words inside a
    # phrase are spread by phoneme count and snapped to quiet frames.
    phrases, cur = [], []
    for i, (d, s) in enumerate(pairs):
        cur.append(i)
        if re.search(r'[,.:;!?]$', s) and i < len(pairs) - 1:
            phrases.append(cur)
            cur = []
    if cur:
        phrases.append(cur)
    weights = [phonemes(s) + 1.5 for _, s in pairs]
    db_c = envelope(clip, sr)
    gaps = [g for g in silences(db_c) if g[0] > 0.05 and g[1] < dur - 0.05]
    nb = len(phrases) - 1
    spoken_words = [s for _, s in pairs]
    expect = []
    for ph in phrases[:-1]:
        pa, _ = k.create(' '.join(spoken_words[: ph[-1] + 1]), voice=voice, speed=speed, lang=lang)
        v = np.where(envelope(pa, sr) > -42)[0]
        expect.append((v[-1] - v[0] + 1) * HOP - 0.08)  # minus final lengthening
    strength = [2 if re.search(r'[.!?]$', pairs[ph[-1]][1]) else 1 for ph in phrases[:-1]]
    # Monotonic DP: each boundary takes one real pause (or none). Cost is the
    # distance from the estimate, minus a bonus for longer pauses; very short
    # dips (< 60 ms) are usually inside a word.
    INF = float('inf')
    G = len(gaps)
    dp = [[INF] * (G + 1) for _ in range(nb + 1)]
    bk = [[None] * (G + 1) for _ in range(nb + 1)]
    for j in range(G + 1):
        dp[0][j] = 0.0
    for i in range(1, nb + 1):
        for j in range(G + 1):
            best, arg = dp[i - 1][j] + 0.5 * strength[i - 1], ('skip', j)
            if j > 0:
                a, b = gaps[j - 1]
                c = abs(a - expect[i - 1]) - 0.8 * (b - a) * strength[i - 1] + (0.3 if b - a < 0.06 else 0.0)
                for jj in range(j):
                    if dp[i - 1][jj] + c < best:
                        best, arg = dp[i - 1][jj] + c, ('take', jj)
                if dp[i][j - 1] < best:
                    best, arg = dp[i][j - 1], ('carry', j - 1)
            dp[i][j], bk[i][j] = best, arg
    fixed, i, j = {}, nb, G
    while i > 0:
        kind, jj = bk[i][j]
        if kind == 'carry':
            j = jj
            continue
        if kind == 'take':
            fixed[i - 1] = gaps[j - 1]
        i, j = i - 1, jj
    used = set(fixed)
    bounds = []
    for i in range(nb):
        if i in fixed:
            bounds.append(fixed[i])
        else:
            lo = bounds[-1][1] + 0.1 if bounds else 0.15
            x = max(lo, expect[i])
            bounds.append((x, x))
    spans = []
    start = 0.03
    for (a, b) in bounds:
        spans.append((start, a))
        start = b
    spans.append((start, dur - 0.06))

    def snap(t, lo, hi, win=0.07):
        # move a word boundary to the quietest 10 ms frame nearby
        i0 = max(int((t - win) / HOP), int(lo / HOP))
        i1 = min(int((t + win) / HOP), int(hi / HOP))
        if i1 <= i0:
            return t
        seg = db_c[i0:i1]
        j = int(np.argmin(seg))
        return (i0 + j) * HOP if seg[j] < db_c[int(t / HOP)] - 3 else t

    words = []
    for ph, (a, b) in zip(phrases, spans):
        w = [weights[i] for i in ph]
        tw = sum(w)
        t = a
        cuts = [a]
        for n, wi in enumerate(w[:-1]):
            t += (b - a) * wi / tw
            lo = cuts[-1] + 0.6 * (b - a) * wi / tw
            hi = b - 0.6 * (b - a) * sum(w[n + 1:]) / tw
            cuts.append(snap(t, lo, hi))
        cuts.append(b)
        for n, i in enumerate(ph):
            words.append({'text': pairs[i][0], 'start': round(cuts[n], 3), 'end': round(cuts[n + 1], 3)})
    manifest['lines'].append({'id': li + 1, 'file': f"{spec['audioDir']}/{name}", 'text': display, 'duration': round(dur, 3), 'words': words})
    print(f'{li + 1:2d} {dur:5.2f}s  pauses={len(used)}/{nb} gaps=' + ' '.join(f'{a:.2f}-{b:.2f}' for a, b in gaps) + f'  {display}')

Path(spec['manifest']).write_text(json.dumps(manifest, indent=1))
print('total speech', round(sum(l['duration'] for l in manifest['lines']), 2), 's ->', spec['manifest'])
