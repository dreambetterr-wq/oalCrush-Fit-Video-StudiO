"""
GoalCrush Fit "Why are your biceps not growing?": voice-over (Microsoft Edge neural TTS via edge-tts: free, no API key; the same
service the GoalCrush Fit episodes use). One request per phrase so each phrase gets its own pacing: the numbers
are slower and slightly louder, and the pauses are placed by hand. Real per-word timings (WordBoundary events)
drive the captions, the chart bars and the muscle highlights.

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/movekit/build-vo-biceps.py [--voice=en-US-AndrewMultilingualNeural]

Writes public/gcf/movekit/biceps/vo.wav (48 kHz mono) and src/gcf/experiments/movekit-curl/vo.json.
The 2.6 s pause after 'forearm' is deliberate: the anatomy shows the other elbow flexors there (text only).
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
    ('hook', 'Training your biceps… but they’re still not growing?', '+4%', '+1Hz', '+0%', 0.45),
    ('genetics', 'Maybe it’s not your genetics.', '+2%', '+0Hz', '+0%', 0.20),
    ('how', 'Maybe it’s how you train.', '+0%', '+1Hz', '+4%', 0.55),
    ('bend', 'Your biceps do more than bend your elbow.', '+3%', '+0Hz', '+0%', 0.25),
    ('rotate', 'They also help rotate your forearm.', '-2%', '+1Hz', '+4%', 2.60),
    ('control', 'To train them effectively, control the movement,', '+4%', '+0Hz', '+0%', 0.15),
    ('rom', 'use a comfortable full range of motion,', '+3%', '+0Hz', '+0%', 0.15),
    ('swing', 'and avoid swinging the weight.', '+0%', '+0Hz', '+4%', 0.50),
    ('overload', 'And over time, gradually challenge your muscles with more reps or resistance.', '+5%', '+0Hz', '+0%', 0.50),
    ('payoff', 'Remember: better reps beat ego lifting.', '-2%', '+1Hz', '+6%', 0.55),
    ('cta', 'How many times do you train biceps per week? Comment below!', '+5%', '+2Hz', '+4%', 0.0),
]
# --v2 (refined, 25-28 s cut): the same words and voice, delivered a little faster, with the pauses tightened; the
# 2.6 s anatomy pause shrinks to 0.9 s. Writes public/gcf/movekit/biceps-v2/vo.wav and movekit-curl/vo-v2.json.
V2 = '--v2' in sys.argv
if V2:
    LEAD = 0.08
    PHRASES = [
        ('hook', 'Training your biceps… but they’re still not growing?', '+14%', '+1Hz', '+0%', 0.22),
        ('genetics', 'Maybe it’s not your genetics.', '+12%', '+0Hz', '+0%', 0.10),
        ('how', 'Maybe it’s how you train.', '+10%', '+1Hz', '+4%', 0.30),
        ('bend', 'Your biceps do more than bend your elbow.', '+13%', '+0Hz', '+0%', 0.12),
        ('rotate', 'They also help rotate your forearm.', '+6%', '+1Hz', '+4%', 0.90),
        ('control', 'To train them effectively, control the movement,', '+14%', '+0Hz', '+0%', 0.08),
        ('rom', 'use a comfortable full range of motion,', '+13%', '+0Hz', '+0%', 0.08),
        ('swing', 'and avoid swinging the weight.', '+10%', '+0Hz', '+4%', 0.28),
        ('overload', 'And over time, gradually challenge your muscles with more reps or resistance.', '+15%', '+0Hz', '+0%', 0.28),
        ('payoff', 'Remember: better reps beat ego lifting.', '+8%', '+1Hz', '+6%', 0.32),
        ('cta', 'How many times do you train biceps per week? Comment below!', '+14%', '+2Hz', '+4%', 0.0),
    ]
# --v3: as --v2, with one added line naming the other elbow flexors (so the anatomy's brachialis / brachioradialis
# highlights are said as they light), and slightly tighter pauses. Writes biceps-v3/vo.wav and vo-v3.json.
V3 = '--v3' in sys.argv
if V3:
    LEAD = 0.08
    PHRASES = [
        ('hook', 'Training your biceps… but they’re still not growing?', '+14%', '+1Hz', '+0%', 0.16),
        ('genetics', 'Maybe it’s not your genetics.', '+12%', '+0Hz', '+0%', 0.07),
        ('how', 'Maybe it’s how you train.', '+10%', '+1Hz', '+4%', 0.20),
        ('bend', 'Your biceps do more than bend your elbow.', '+13%', '+0Hz', '+0%', 0.10),
        ('rotate', 'They also help rotate your forearm.', '+6%', '+1Hz', '+4%', 0.16),
        ('flexors', 'But the brachialis and brachioradialis bend your elbow too.', '+20%', '+0Hz', '+2%', 0.18),
        ('control', 'To train them effectively, control the movement,', '+14%', '+0Hz', '+0%', 0.08),
        ('rom', 'use a comfortable full range of motion,', '+13%', '+0Hz', '+0%', 0.08),
        ('swing', 'and avoid swinging the weight.', '+10%', '+0Hz', '+4%', 0.20),
        ('overload', 'And over time, gradually challenge your muscles with more reps or resistance.', '+15%', '+0Hz', '+0%', 0.20),
        ('payoff', 'Remember: better reps beat ego lifting.', '+8%', '+1Hz', '+6%', 0.24),
        ('cta', 'How many times do you train biceps per week? Comment below!', '+14%', '+2Hz', '+4%', 0.0),
    ]
# --v4 (18-20 s cut): a shorter script with the same meaning and the same voice, at a natural pace.
V4 = '--v4' in sys.argv
if V4:
    LEAD = 0.06
    PHRASES = [
        ('hook', 'Biceps still not growing?', '+4%', '+1Hz', '+2%', 0.14),
        ('how', 'It might be your form.', '+2%', '+1Hz', '+4%', 0.20),
        ('heads', 'Your biceps has two heads.', '+4%', '+0Hz', '+0%', 0.06),
        ('bend', 'It bends your elbow, and turns your palm up.', '+4%', '+0Hz', '+0%', 0.14),
        ('flexors', 'The brachialis and brachioradialis bend the elbow too.', '+8%', '+0Hz', '+2%', 0.16),
        ('control', 'Control every rep, and use a full range of motion.', '+6%', '+0Hz', '+0%', 0.06),
        ('swing', 'Don’t swing the weight.', '+2%', '+0Hz', '+4%', 0.16),
        ('overload', 'Then add reps or resistance over time.', '+5%', '+0Hz', '+0%', 0.20),
        ('cta', 'How often do you train biceps? Comment below!', '+6%', '+2Hz', '+4%', 0.0),
    ]
TAG = 'v4' if V4 else 'v3' if V3 else 'v2' if V2 else ''
OUT_DIR = f'public/gcf/movekit/biceps-{TAG}' if TAG else 'public/gcf/movekit/biceps'
OUT_JSON = f'src/gcf/experiments/movekit-curl/vo-{TAG}.json' if TAG else 'src/gcf/experiments/movekit-curl/vo.json'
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
