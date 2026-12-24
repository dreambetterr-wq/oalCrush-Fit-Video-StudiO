"""
GoalCrush Fit "Flat, incline or both?" (science reel, 27 s): voice-over with edge-tts (free), same voice as the other
science reels. Each line starts at its section's time (AT); real per-word timings drive captions, bars and sound.

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/bench/build-vo-bench.py [--v2]

Claims: Chaves et al. 2020, Int J Exerc Sci 13(6):859-872 (PMID 32922646): untrained young men, 8 weeks, flat vs
incline vs both, sets equalised; upper-chest (2nd intercostal) thickness grew most with incline only; the other chest
sites did not differ between groups. Writes public/gcf/bench/vo.wav and src/gcf/experiments/bench-angles/vo.json.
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
    ('hook', 'You hit every bench angle? You may be wasting sets.', '+6%', '+1Hz', '+4%', 0.0),
    ('setup', 'Three groups. Same number of sets. Eight weeks.', '-8%', '+0Hz', '+2%', 0.0),
    ('groups', 'Flat only. Half and half. Incline only.', '-10%', '+0Hz', '+2%', 0.0),
    ('scan', 'Then they scanned the upper chest.', '-6%', '+0Hz', '+2%', 0.0),
    ('flat', 'Flat: four millimeters.', '+0%', '+0Hz', '+2%', 0.0),
    ('both', 'Both: four and a half.', '-8%', '+0Hz', '+2%', 0.0),
    ('incline', 'Incline only? Nine.', '-10%', '+1Hz', '+4%', 0.0),
    ('rest', 'The rest of the chest? No clear difference.', '-6%', '+0Hz', '+2%', 0.0),
    ('cta', 'Send this to your chest day partner.', '-6%', '+2Hz', '+4%', 0.0),
]
AT = {'hook': 0.06, 'setup': 3.35, 'groups': 8.1, 'scan': 12.1, 'flat': 14.1, 'both': 16.1, 'incline': 18.1, 'rest': 21.1, 'cta': 24.1}
OUT_DIR = 'public/gcf/bench'
OUT_JSON = 'src/gcf/experiments/bench-angles/vo.json'
# V2 (--v2, 28.5 s): shorter setup, everything after it earlier, and a new line before the CTA. Same voice and rates.
# V1's files are left as they are.
if '--v2' in sys.argv:
    PHRASES.insert(-1, ('swap', 'Upper chest lagging? Swap one flat set for incline.', '-6%', '+0Hz', '+2%', 0.0))
    # every gap between lines under 0.6 s (the results lines spread out, the rest line 0.35 s earlier than in V1)
    AT = {'hook': 0.06, 'setup': 3.2, 'groups': 6.95, 'scan': 10.85, 'flat': 12.6, 'both': 14.9, 'incline': 16.82,
          'rest': 19.15, 'swap': 22.1, 'cta': 26.15}
    OUT_DIR = 'public/gcf/bench-v2'
    OUT_JSON = 'src/gcf/experiments/bench-angles/vo-v2.json'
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
