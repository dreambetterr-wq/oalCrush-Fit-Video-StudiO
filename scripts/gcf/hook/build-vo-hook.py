"""
GoalCrush Fit "incline-hook-v1" (21 s): voice-over, same engine, narrator and settings as "Flat, incline or both?"
(edge-tts, en-US-AndrewMultilingualNeural). Each line starts at its scene's time (AT); real per-word timings drive
the cuts, the sound hits and the numbers.

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/hook/build-vo-hook.py

Claims: Chaves et al. 2020, Int J Exerc Sci 13(6):859-872: untrained men, 8 weeks, same number of sets; upper-chest
(2nd intercostal) thickness: flat +3.8 mm, incline +9.4 mm on average (about 2x); other chest sites: no clear
difference. Writes public/gcf/incline-hook/vo.wav and src/gcf/experiments/incline-hook/vo.json.
"""
import asyncio
import json
import os
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import edge_tts
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
SR = 48000
VOICE = next((a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--voice=')), 'en-US-AndrewMultilingualNeural')
LEAD = 0.06
# (id, text, rate, pitch, volume, pause after in s)
PHRASES = [
    ('hook', 'This bench angle grew the upper chest about twice as much.', '+8%', '+1Hz', '+4%', 0.0),
    ('verdict', 'Not flat. Incline.', '-6%', '+0Hz', '+4%', 0.0),
    ('setup', 'Beginners trained eight weeks, same number of sets.', '-2%', '+0Hz', '+2%', 0.0),
    ('results', 'Flat: four millimeters. Incline: nine.', '-4%', '+0Hz', '+2%', 0.0),
    ('rest', 'The rest of the chest? No clear difference.', '-4%', '+0Hz', '+2%', 0.0),
    ('swap', 'Upper chest lagging? Swap one flat set for incline.', '-4%', '+1Hz', '+4%', 0.0),
]
AT = {'hook': 0.03, 'verdict': 3.4, 'setup': 5.75, 'results': 9.65, 'rest': 13.4, 'swap': 16.45}
OUT_DIR = 'public/gcf/incline-hook'
OUT_JSON = 'src/gcf/experiments/incline-hook/vo.json'
proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')


async def fetch(text, rate, pitch, volume, tries=6):
    """the service sometimes closes a request before any audio: retry with backoff"""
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


async def synth(text, rate, pitch, volume):
    mp3, words = await fetch(text, rate, pitch, volume)
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
        f.write(mp3)
        f.flush()
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').copy()
    # trim silence (keep 20 ms before the first sound, 60 ms tail)
    n = int(SR * 0.01)
    fr = len(x) // n
    db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
    v = np.where(db > db.max() - 42)[0]
    a, b = max(0, v[0] * n - 2 * n), min(len(x), (v[-1] + 6) * n)
    x = x[a:b]
    f6 = int(0.006 * SR)
    x[:f6] *= np.linspace(0, 1, f6)
    x[-f6:] *= np.linspace(1, 0, f6)
    off = a / SR
    words = [{'text': w['text'], 'start': round(max(0, w['start'] - off), 3), 'end': round(min(len(x) / SR, w['end'] - off), 3)} for w in words]
    return x, words


async def main():
    out = ROOT / OUT_DIR
    out.mkdir(parents=True, exist_ok=True)
    t = LEAD
    pieces, man = [], []
    for pid, text, rate, pitch, vol, pause in PHRASES:
        x, words = await synth(text, rate, pitch, vol)
        if pid in AT:
            a = AT[pid]
            t = a if isinstance(a, float) else a[1] - next(w['start'] for w in words if w['text'].lower().startswith(a[0]))
        man.append({'id': pid, 'text': text, 'start': round(t, 3), 'end': round(t + len(x) / SR, 3), 'words': [{**w, 'start': round(w['start'] + t, 3), 'end': round(w['end'] + t, 3)} for w in words]})
        pieces.append((t, x))
        t += len(x) / SR + pause
    total = t + 0.05
    y = np.zeros(int(total * SR) + SR, np.float32)
    for s, x in pieces:
        i = int(s * SR)
        y[i : i + len(x)] += x
    y = y[: int(total * SR)]
    with wave.open(str(out / 'vo.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(y / max(1e-6, np.abs(y).max()) * 0.9, -1, 1) * 32767).astype(np.int16).tobytes())
    (ROOT / OUT_JSON).write_text(json.dumps({'voice': VOICE, 'duration': round(total, 3), 'phrases': man}, indent=1))
    print(f'{VOICE}: {total:.2f} s')
    for p in man:
        print(f"{p['start']:6.2f}-{p['end']:6.2f} {p['id']:13s} {[w['text'] for w in p['words']]}")


asyncio.run(main())
