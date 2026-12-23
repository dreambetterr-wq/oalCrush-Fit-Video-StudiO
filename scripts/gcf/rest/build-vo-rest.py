"""
GoalCrush Fit "Rest 1 min vs 3 min" (science reel): voice-over with edge-tts (free), same voice as the loads reel.
Real per-word timings drive captions, sets, cards and the sound (build-audio-rest.py).

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/rest/build-vo-rest.py

Claims: Schoenfeld et al. 2016, J Strength Cond Res 30(7):1805-1812: 21 resistance-trained young men, 8 weeks,
1 min vs 3 min rest between sets; 3 min gave greater 1RM strength (squat, bench) and greater muscle thickness
(significant at the anterior thigh).
Writes public/gcf/rest/vo.wav and src/gcf/experiments/rest-times/vo.json.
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
    ('hook', 'One minute or three? Your rest time changes your gains.', '+8%', '+1Hz', '+4%', 0.9),
    ('sets', 'Rest too little, and your next sets lose reps.', '+4%', '+0Hz', '+2%', 1.2),
    ('study', 'Researchers tested it on trained lifters for eight weeks.', '+8%', '+0Hz', '+0%', 0.25),
    ('result', 'Three minutes won. More strength, and more muscle.', '+4%', '+1Hz', '+4%', 0.3),
    ('advice', 'Big lifts? Rest two to three minutes.', '+4%', '+0Hz', '+2%', 0.35),
    ('cta', 'Follow for one study a day.', '+4%', '+2Hz', '+4%', 0.0),
]
# --v2: the same lines placed on the V2 timeline: each phrase at a set time, or anchored so that one of its words
# lands on a given time ('result': "strength" at 11.0 s, with the result card's rows). Writes rest-v2/ and vo-v2.json.
V2 = '--v2' in sys.argv
AT = {}
if V2:
    PHRASES = [
        ('hook', 'One minute or three? Your rest time changes your gains.', '+8%', '+1Hz', '+4%', 0.0),
        ('sets', 'Rest too little, and your next sets lose reps.', '+6%', '+0Hz', '+2%', 0.0),
        ('study', 'Researchers tested it on trained lifters for eight weeks.', '+14%', '+0Hz', '+0%', 0.0),
        ('result', 'Three minutes won. More strength, and more muscle.', '-4%', '+1Hz', '+4%', 0.0),
        ('advice', 'Big lifts? Rest two to three minutes.', '+4%', '+0Hz', '+2%', 0.0),
        ('cta', 'Follow for one study a day.', '+4%', '+2Hz', '+4%', 0.0),
    ]
    AT = {'hook': 0.06, 'sets': 3.55, 'study': 6.3, 'result': ('strength', 11.0), 'advice': 15.35, 'cta': 18.4}
OUT_DIR = 'public/gcf/rest'
OUT_JSON = 'src/gcf/experiments/rest-times/vo.json'
if V2:
    OUT_DIR, OUT_JSON = 'public/gcf/rest-v2', 'src/gcf/experiments/rest-times/vo-v2.json'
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
