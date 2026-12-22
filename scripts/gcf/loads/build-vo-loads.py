"""
GoalCrush Fit "Heavy vs medium vs light" (science reel): voice-over with edge-tts (free, no API key), the same voice
as the biceps reels. One request per phrase with its own pacing; real per-word timings (WordBoundary) drive the
captions, the spotlights, the bars and the rep schedule (build-audio-loads.py).

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/loads/build-vo-loads.py

Source of the claims: Lopez et al. 2021, Med Sci Sports Exerc 53(6):1206-1216 (28 studies, 747 healthy adults; all
loads trained to failure; hypertrophy similar across loads; 1RM strength greater with heavier loads).
Writes public/gcf/loads/vo.wav and src/gcf/experiments/load-curls/vo.json.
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
    ('hook', 'Heavy or light weights?', '+6%', '+1Hz', '+4%', 0.10),
    ('study', 'Twenty-eight studies, seven hundred forty-seven people.', '+16%', '+0Hz', '+0%', 0.10),
    ('failure', 'Every group trained to failure.', '+8%', '+0Hz', '+2%', 0.16),
    ('groups', 'Heavy: eight reps or less. Medium: nine to fifteen. Light: fifteen plus.', '+18%', '+0Hz', '+0%', 0.18),
    ('muscle', 'Muscle growth? The same.', '+8%', '+1Hz', '+2%', 0.20),
    ('strength', 'Strength? Heavy wins.', '+8%', '+1Hz', '+4%', 0.20),
    ('takeaway', 'Want muscle? Any weight, close to failure. Want strength? Go heavier.', '+16%', '+0Hz', '+0%', 0.14),
    ('cta', 'So, what do you lift?', '+4%', '+2Hz', '+4%', 0.0),
]
OUT_DIR = 'public/gcf/loads'
OUT_JSON = 'src/gcf/experiments/load-curls/vo.json'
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
