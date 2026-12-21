"""
MoveKit DEEP vs HALF squat V4: voice-over (Microsoft Edge neural TTS via edge-tts: free, no API key; the same
service the GoalCrush Fit episodes use). One request per phrase so each phrase gets its own pacing: the numbers
are slower and slightly louder, and the pauses are placed by hand. Real per-word timings (WordBoundary events)
drive the captions, the chart bars and the muscle highlights.

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/movekit/build-vo-v4.py [--voice=en-US-AndrewMultilingualNeural]

Writes public/gcf/movekit/v4/vo.wav (48 kHz mono, raw: mixing happens at encode) and src/gcf/experiments/movekit-squat/vo-v4.json.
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
LEAD = 0.12  # the first words start almost at once: the first 2 s must hook

# (id, text, rate, pitch, volume, pause after in s). Words are the approved script, verbatim.
PHRASES = [
    ('hook', 'Deep squat or half squat?', '+6%', '+2Hz', '+0%', 0.30),
    ('question', 'Which one actually builds more muscle?', '+6%', '+0Hz', '+0%', 0.50),
    ('study', 'Researchers followed 17 men for 10 weeks.', '+3%', '+0Hz', '+0%', 0.40),
    ('twist', 'And here’s the twist…', '-4%', '+1Hz', '+0%', 0.65),
    ('quads', 'Both groups grew their quads.', '+4%', '+0Hz', '+0%', 0.45),
    ('glutes', 'But the deep squat group had bigger gains in glutes:', '+5%', '+0Hz', '+0%', 0.18),
    ('glutesNum', '6.7% versus 2.2%.', '-8%', '+1Hz', '+12%', 0.55),
    ('adductors', 'And inner thighs?', '+2%', '+2Hz', '+0%', 0.22),
    ('adductorsNum', '6.2% versus 2.7%.', '-8%', '+1Hz', '+12%', 0.60),
    ('conclusion', 'So, deeper squats had an advantage for glutes and adductors in this study.', '+5%', '+0Hz', '+0%', 0.40),
    ('quadsAgain', 'But your quads?', '+2%', '+2Hz', '+0%', 0.18),
    ('similar', 'Pretty similar.', '-3%', '+0Hz', '+0%', 0.60),
    ('cta', 'Team Deep or Team Half?', '+4%', '+3Hz', '+8%', 0.0),
]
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
    out = ROOT / 'public/gcf/movekit/v4'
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
    (ROOT / 'src/gcf/experiments/movekit-squat/vo-v4.json').write_text(json.dumps({'voice': VOICE, 'duration': round(total, 3), 'phrases': man}, indent=1))
    print(f'{VOICE}: {total:.2f} s')
    for p in man:
        print(f"{p['start']:6.2f}-{p['end']:6.2f} {p['id']:13s} {[w['text'] for w in p['words']]}")


asyncio.run(main())
