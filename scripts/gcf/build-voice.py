"""GoalCrush Fit master template — voice-over for one episode (Microsoft Edge neural TTS via edge-tts), one WAV per line + a manifest
with real per-word timings (WordBoundary events) for the captions. Voice, rate and lines come from the episode's
script.ts (src/gcf/episodes/<ep>/script.ts). Free service, no API key.

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/build-voice.py slow-vs-brisk [--force]

Outputs: public/audio/gcf/<ep>/vo-XX.wav and src/gcf/episodes/<ep>/vo.json. Lines already built are kept unless --force.
"""
import asyncio, json, os, subprocess, sys, tempfile, wave
from pathlib import Path

import edge_tts
import numpy as np

SR = 24000
EP = [a for a in sys.argv[1:] if not a.startswith('--')][0]
SCRIPT = json.loads(subprocess.run(['node', 'scripts/gcf/load.mjs', EP], capture_output=True, check=True, text=True).stdout)
VOICE = SCRIPT['voice']['name']
RATE = SCRIPT['voice']['rate']
OUT = Path(f'public/audio/gcf/{EP}')
MANIFEST = Path(f'src/gcf/episodes/{EP}/vo.json')
LINES = [l['text'] for l in SCRIPT['vo']]
proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
force = '--force' in sys.argv


async def synth(text):
    c = edge_tts.Communicate(text, VOICE, rate=RATE, proxy=proxy, boundary='WordBoundary')
    mp3, words = b'', []
    async for ch in c.stream():
        if ch['type'] == 'audio':
            mp3 += ch['data']
        elif ch['type'] == 'WordBoundary':
            s = ch['offset'] / 1e7
            words.append({'text': ch['text'], 'start': s, 'end': s + ch['duration'] / 1e7})
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
        f.write(mp3); f.flush()
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').copy()
    n = int(SR * 0.01); fr = len(x) // n
    db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
    v = np.where(db > db.max() - 40)[0]
    a, b = max(0, v[0] * n - n), min(len(x), (v[-1] + 3) * n)
    x = x[a:b]
    f = int(0.006 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    off = a / SR
    dur = len(x) / SR
    words = [{'text': w['text'], 'start': round(max(0, w['start'] - off), 3), 'end': round(min(dur, w['end'] - off), 3)} for w in words]
    cur = 0  # put the punctuation of the line back on the words (the chunked captions break on it)
    for w in words:
        i = text.find(w['text'], cur)
        if i < 0: continue
        j = i + len(w['text'])
        while j < len(text) and text[j] in ',.:;!?': j += 1
        w['text'] = text[i:j]; cur = j
    return x, words


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    old = {l['id']: l for l in json.loads(MANIFEST.read_text())['lines']} if MANIFEST.exists() else {}
    out = []
    for i, text in enumerate(LINES, 1):
        file = f'audio/gcf/{EP}/vo-{i:02d}.wav'
        if not force and i in old and old[i]['text'] == text and Path('public', file).exists():
            out.append(old[i]); continue
        for attempt in range(6):
            try:
                x, words = await synth(text); break
            except Exception as e:  # the service sometimes refuses a handshake: retry
                print('  retry', attempt + 1, type(e).__name__); await asyncio.sleep(2 + attempt)
        else:
            sys.exit(f'failed: {text}')
        pcm = (np.clip(x / (np.abs(x).max() + 1e-9) * 0.89, -1, 1) * 32767).astype('<i2')
        with wave.open(str(Path('public', file)), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
        d = round(len(x) / SR, 3)
        out.append({'id': i, 'file': file, 'text': text, 'duration': d, 'words': words})
        print(f'{i:02d} {d:5.2f}s  {text}')
    MANIFEST.write_text(json.dumps({'lines': out}, ensure_ascii=False, indent=1))
    print('total', round(sum(l['duration'] for l in out), 2), 's')


asyncio.run(main())
