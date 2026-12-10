"""GoalCrush Math (E02–E06) voice-over: Microsoft Edge neural TTS via edge-tts (free), the same voice and
rate as E01 (Reel 10 v2). One WAV per line + a manifest with each line's absolute start time.

Placement rule (same as E01: every number is on screen before it is said): a line starts at its `at`
time, later if the previous line is still playing, and later still if its `key` word would be said before
`keyAt`. Every line must end by its `by` time, or the build stops.

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt /opt/edgetts/bin/python scripts/build-voice-goalcrush-math.py [--force]

Outputs: public/audio/goalcrush-math/vo/E0X-NN.wav (mono 24 kHz, trimmed), src/reels/goalcrush-math/vo.json
"""
import asyncio, json, os, subprocess, sys, tempfile, wave
from pathlib import Path

import edge_tts
import numpy as np

SR = 24000
VOICE = 'en-US-AndrewNeural'
RATE = '+12%'
GAP = 0.12
OUT = Path('public/audio/goalcrush-math/vo')
MANIFEST = Path('src/reels/goalcrush-math/vo.json')
SPEC = json.loads(Path('src/reels/goalcrush-math/vo-script.json').read_text())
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
    words = [{'text': w['text'], 'start': round(max(0, w['start'] - off), 3)} for w in words]
    return x, words


def lines_for(ep):
    e = SPEC['episodes'][ep]
    # an episode with its own cut (E06, 21 s) overrides the common at/by times per line
    c = {k: {**v, **e.get('timing', {}).get(k, {})} for k, v in SPEC['common'].items() if k != '_'}
    ls = [
        {'text': e['hook'], **c['hook']},
        {**c['kcal'], 'keyAt': 4.45, **e['kcal']},
        dict(c['run']),
        dict(c['so']),
        {'text': e['reveal'], **c['reveal']},
    ]
    ls += [dict(x) for x in e['twist']]
    ls.append({'text': e['tease'], **c['tease']})
    return ls


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    old = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    man, bad = {}, []
    for ep in SPEC['episodes']:
        prev_end, out = 0.0, []
        oldl = {l['file']: l for l in old.get(ep, [])}
        for i, l in enumerate(lines_for(ep), 1):
            file = f'audio/goalcrush-math/vo/{ep}-{i:02d}.wav'
            o = oldl.get(file)
            if not force and o and o['text'] == l['text'] and Path('public', file).exists():
                dur, words = o['duration'], o['words']
            else:
                for attempt in range(6):
                    try:
                        x, words = await synth(l['text']); break
                    except Exception as ex:  # the service sometimes refuses a handshake: retry
                        print('  retry', attempt + 1, type(ex).__name__); await asyncio.sleep(2 + attempt)
                else:
                    sys.exit(f'failed: {l["text"]}')
                pcm = (np.clip(x / (np.abs(x).max() + 1e-9) * 0.89, -1, 1) * 32767).astype('<i2')
                with wave.open(str(Path('public', file)), 'wb') as w:
                    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
                dur = round(len(x) / SR, 3)
            start = max(l['at'], prev_end + GAP)
            if 'key' in l:
                kw = next((w for w in words if w['text'].replace(',', '').startswith(l['key'].replace(',', '')[:2])), None)
                if kw is None: sys.exit(f'{ep}: key "{l["key"]}" not found in {words}')
                start = max(start, l.get('keyAt', l['at']) - kw['start'])
            start = round(start, 3); end = round(start + dur, 3)
            flag = ''
            if 'by' in l and end > l['by']:
                flag = f'  !! ends {end:.2f} > {l["by"]}'; bad.append((ep, i))
            print(f'{ep} {i:02d} {start:6.2f}–{end:6.2f}  {l["text"]}{flag}')
            out.append({'file': file, 'text': l['text'], 'start': start, 'duration': dur, 'words': words})
            prev_end = end
        man[ep] = out
    MANIFEST.write_text(json.dumps(man, ensure_ascii=False, indent=1))
    if bad: sys.exit(f'lines too long: {bad}')
    print('ok', MANIFEST)


asyncio.run(main())
