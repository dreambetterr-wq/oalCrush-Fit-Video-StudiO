"""
GoalCrush Fit "Failure vs 2 reps left" (science reel, 25 s): voice-over with edge-tts (free), same voice as the
rest-time and loads reels. Each phrase is placed at its section's time; real per-word timings drive captions,
titles, cards and sound (build-audio-failure.py).

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/failure/build-vo-failure.py

Claims: Refalo et al. 2024, J Sports Sci 42(1):85-101 (PMID 38393985): 18 resistance-trained adults (12 M, 6 F),
8 weeks, each leg to momentary failure or 1-2 reps in reserve (leg press, leg extension); quadriceps thickness
+0.181 cm vs +0.182 cm; repetition and velocity loss (acute fatigue) consistently greater to failure.
Writes public/gcf/failure/vo.wav and src/gcf/experiments/failure-rir/vo.json.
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
PHRASES = [  # chained, every pause <= 0.55 s (no dead air; 0.45 s pauses, measured gaps < 0.6 s); the sections follow the voice
    ('hook', 'Do you really need to train to failure?', '-15%', '+1Hz', '+4%', 0.45),
    ('reps', 'One goes all the way. The other stops two reps short.', '-13%', '+0Hz', '+2%', 0.45),
    ('study', 'Researchers tested both on trained lifters, for eight weeks.', '-11%', '+0Hz', '+0%', 0.45),
    ('muscle', 'Muscle growth? Almost identical.', '-10%', '+1Hz', '+4%', 0.45),
    ('fatigue', 'But going to failure caused more fatigue.', '-11%', '+0Hz', '+2%', 0.45),
    ('advice', 'So push hard, but leave one or two reps in the tank.', '-11%', '+0Hz', '+2%', 0.45),
    ('cta', 'Team failure, or team two reps left?', '-11%', '+2Hz', '+4%', 0.0),
]
AT = {}
OUT_DIR = 'public/gcf/failure'
OUT_JSON = 'src/gcf/experiments/failure-rir/vo.json'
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
