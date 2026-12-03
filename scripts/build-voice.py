"""
GOALCRUSH FIT — voice-over builder (Kokoro TTS, offline).

    /opt/kokoro/venv/bin/python scripts/build-voice.py <script.json> [--model-dir /opt/kokoro]

The script JSON lists lines. Each line is a list of tokens: a plain string
when the caption and the speech are the same, or [display, spoken] when the
caption shows "12-3-30" but the voice should say "twelve three thirty".

Outputs (paths come from the script JSON):
  public/<audioDir>/vo-01.wav ...   trimmed mono 24 kHz WAVs
  <manifest>                        durations + per-word timings for captions

Word timing: Kokoro (v1.0 ONNX) does not expose durations. We therefore
detect the pauses Kokoro inserts at punctuation, anchor phrase boundaries to
them, and spread each phrase's speech across its words by phoneme count.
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


def silences(db, thresh=-38.0, min_len=0.06):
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

    # phrases split after tokens that end with punctuation
    phrases, cur = [], []
    for i, (d, s) in enumerate(pairs):
        cur.append(i)
        if re.search(r'[,.:;!?]$', s) and i < len(pairs) - 1:
            phrases.append(cur)
            cur = []
    if cur:
        phrases.append(cur)
    weights = [phonemes(s) + 1.5 for _, s in pairs]
    total_w = sum(weights)
    db_c = envelope(clip, sr)
    gaps = [g for g in silences(db_c) if g[0] > 0.05 and g[1] < dur - 0.05]
    # expected boundary times by weight, then snap to the nearest real pause
    bounds = []
    acc = 0.0
    used = set()
    for ph in phrases[:-1]:
        acc += sum(weights[i] for i in ph)
        expect = acc / total_w * dur
        best = None
        for gi, (a, b) in enumerate(gaps):
            if gi in used:
                continue
            c = (a + b) / 2
            if abs(c - expect) < 0.6 and (best is None or abs(c - expect) < abs((gaps[best][0] + gaps[best][1]) / 2 - expect)):
                best = gi
        if best is not None:
            used.add(best)
            bounds.append(gaps[best])
        else:
            bounds.append((expect, expect))
    spans = []
    start = 0.03
    for (a, b) in bounds:
        spans.append((start, a))
        start = b
    spans.append((start, dur - 0.06))
    words = []
    for ph, (a, b) in zip(phrases, spans):
        w = [weights[i] for i in ph]
        tw = sum(w)
        t = a
        for i, wi in zip(ph, w):
            d = (b - a) * wi / tw
            words.append({'text': pairs[i][0], 'start': round(t, 3), 'end': round(t + d, 3)})
            t += d
    manifest['lines'].append({'id': li + 1, 'file': f"{spec['audioDir']}/{name}", 'text': display, 'duration': round(dur, 3), 'words': words})
    print(f'{li + 1:2d} {dur:5.2f}s  phrases={len(phrases)} pauses_found={len(used)}/{len(phrases) - 1}  {display}')

Path(spec['manifest']).write_text(json.dumps(manifest, indent=1))
print('total speech', round(sum(l['duration'] for l in manifest['lines']), 2), 's ->', spec['manifest'])
