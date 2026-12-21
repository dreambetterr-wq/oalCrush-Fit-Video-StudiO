"""
MoveKit DEEP vs HALF squat V5: voice-over. Keeps the approved V4 narration (public/gcf/movekit/v4/vo.wav) phrase by
phrase, cut at V4's own phrase bounds, and re-synthesises only the line whose wording changed in the V5 script:
  quads: "Both groups grew their quads." -> "Both groups grew their quads by about the same amount."
Same voice and service as V4 (edge-tts, free, no key). The phrases are re-laid with V4's pauses, so every timing after
the changed line moves by the same amount; the composition reads all times from vo-v5.json.

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/movekit/build-vo-v5.py

Writes public/gcf/movekit/v5/vo.wav and src/gcf/experiments/movekit-squat/vo-v5.json.
"""
import asyncio
import json
import os
import subprocess
import tempfile
import wave
from pathlib import Path

import edge_tts
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
SR = 48000
V4 = json.loads((ROOT / 'src/gcf/experiments/movekit-squat/vo-v4.json').read_text())
VOICE = V4['voice']
NEW = {'quads': ('Both groups grew their quads by about the same amount.', '+4%', '+0Hz', '+0%')}
PAUSE = {'hook': 0.30, 'question': 0.50, 'study': 0.40, 'twist': 0.65, 'quads': 0.45, 'glutes': 0.18, 'glutesNum': 0.55,
         'adductors': 0.22, 'adductorsNum': 0.60, 'conclusion': 0.40, 'quadsAgain': 0.18, 'similar': 0.60, 'cta': 0.0}
proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')


def read_wav(p):
    with wave.open(str(p)) as w:
        return np.frombuffer(w.readframes(w.getnframes()), '<i2').astype(np.float32) / 32767


async def fetch(text, rate, pitch, volume, tries=6):
    for k in range(tries):
        try:
            c = edge_tts.Communicate(text, VOICE, rate=rate, pitch=pitch, volume=volume, proxy=proxy, boundary='WordBoundary')
            mp3, words = b'', []
            async for ch in c.stream():
                if ch['type'] == 'audio':
                    mp3 += ch['data']
                elif ch['type'] == 'WordBoundary':
                    s = ch['offset'] / 1e7
                    words.append({'text': ch['text'], 'start': s, 'end': s + ch['duration'] / 1e7})
            return mp3, words
        except edge_tts.exceptions.EdgeTTSException as e:
            if k == tries - 1:
                raise
            print(f'  retry {k + 1} ({type(e).__name__})')
            await asyncio.sleep(1.5 * 2 ** k)


async def synth(text, rate, pitch, volume, ref_peak):
    mp3, words = await fetch(text, rate, pitch, volume)
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
        f.write(mp3)
        f.flush()
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').copy()
    n = int(SR * 0.01)
    fr = len(x) // n
    db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
    v = np.where(db > db.max() - 42)[0]
    a, b = max(0, v[0] * n - 2 * n), min(len(x), (v[-1] + 6) * n)
    x = x[a:b]
    f6 = int(0.006 * SR)
    x[:f6] *= np.linspace(0, 1, f6)
    x[-f6:] *= np.linspace(1, 0, f6)
    x *= ref_peak / max(1e-6, np.abs(x).max())  # V4's vo.wav was peak-normalised as a whole: match the neighbours
    off = a / SR
    return x, [{'text': w['text'], 'start': round(max(0, w['start'] - off), 3), 'end': round(min(len(x) / SR, w['end'] - off), 3)} for w in words]


async def main():
    src = read_wav(ROOT / 'public/gcf/movekit/v4/vo.wav')
    out = ROOT / 'public/gcf/movekit/v5'
    out.mkdir(parents=True, exist_ok=True)
    t = V4['phrases'][0]['start']
    pieces, man = [], []
    for p in V4['phrases']:
        if p['id'] in NEW:
            neigh = [q for q in V4['phrases'] if q['id'] in ('twist', 'glutes')]
            ref = np.mean([np.abs(src[int(q['start'] * SR):int(q['end'] * SR)]).max() for q in neigh])
            text, rate, pitch, vol = NEW[p['id']]
            x, words = await synth(text, rate, pitch, vol, ref)
        else:
            text = p['text']
            x = src[int(round(p['start'] * SR)):int(round(p['end'] * SR))].copy()
            words = [{**w, 'start': round(w['start'] - p['start'], 3), 'end': round(w['end'] - p['start'], 3)} for w in p['words']]
        man.append({'id': p['id'], 'text': text, 'start': round(t, 3), 'end': round(t + len(x) / SR, 3),
                    'words': [{**w, 'start': round(w['start'] + t, 3), 'end': round(w['end'] + t, 3)} for w in words]})
        pieces.append((t, x))
        t += len(x) / SR + PAUSE[p['id']]
    total = t + 0.05
    y = np.zeros(int(total * SR) + SR, np.float32)
    for s, x in pieces:
        i = int(round(s * SR))
        y[i:i + len(x)] += x
    y = y[:int(total * SR)]
    with wave.open(str(out / 'vo.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(y, -1, 1) * 32767).astype(np.int16).tobytes())
    (ROOT / 'src/gcf/experiments/movekit-squat/vo-v5.json').write_text(json.dumps({'voice': VOICE, 'duration': round(total, 3), 'phrases': man}, indent=1))
    print(f'{VOICE}: {total:.2f} s')
    for p in man:
        print(f"{p['start']:6.2f}-{p['end']:6.2f} {p['id']:13s} {[w['text'] for w in p['words']]}")


asyncio.run(main())
