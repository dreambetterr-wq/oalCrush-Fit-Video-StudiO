"""GoalCrush Math E03 (cinematic cut): voice-over via Microsoft Edge neural TTS (edge-tts).
Language arg: ar (Moroccan Darija, ar-MA-JamalNeural; default) or en (English, voice set in vo-script-en.json). One trimmed WAV per line + a manifest with start times and word timings (for the subtitles).

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt /opt/edgetts/bin/python scripts/build-voice-e03.py [ar|en]

Placement: a line starts at its `at`, later if the previous one is still playing (+0.15 s); the build stops if
a line would end after its `by`.
"""
import asyncio, json, os, subprocess, sys, tempfile, wave
from pathlib import Path
import edge_tts
import numpy as np

SR = 24000
D = Path('src/reels/goalcrush-math/e03c')
LANG = sys.argv[1] if len(sys.argv) > 1 else 'ar'
SUF = '' if LANG == 'ar' else '-' + LANG
SPEC = json.loads((D / f'vo-script{SUF}.json').read_text())
SUB = 'e03c' if LANG == 'ar' else 'e03c/' + LANG
OUT = Path('public/audio/goalcrush-math') / SUB
proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')


async def synth(text):
    c = edge_tts.Communicate(text, SPEC['voice'], rate=SPEC['rate'], proxy=proxy, boundary='WordBoundary')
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
    a, b = max(0, v[0] * n - n), min(len(x), (v[-1] + 4) * n)
    x = x[a:b]
    f = int(0.008 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    off = a / SR
    return x, [{'text': w['text'], 'start': round(max(0, w['start'] - off), 3), 'end': round(max(0, w['end'] - off), 3)} for w in words]


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    prev, man, bad = 0.0, [], []
    for l in SPEC['lines']:
        for attempt in range(6):
            try:
                x, words = await synth(l['text']); break
            except Exception as ex:
                print('  retry', attempt + 1, type(ex).__name__); await asyncio.sleep(2 + attempt)
        else:
            sys.exit('failed: ' + l['id'])
        file = f"audio/goalcrush-math/{SUB}/{l['id']}.wav"
        pcm = (np.clip(x / (np.abs(x).max() + 1e-9) * 0.89, -1, 1) * 32767).astype('<i2')
        with wave.open(str(Path('public', file)), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
        dur = round(len(x) / SR, 3)
        start = round(max(l['at'], prev + 0.15), 3); end = round(start + dur, 3)
        flag = f'  !! ends {end:.2f} > {l["by"]}' if end > l['by'] else ''
        if flag: bad.append(l['id'])
        print(f"{l['id']:7s} {start:6.2f}–{end:6.2f} ({dur:.2f}s, {len(words)} words){flag}")
        man.append({'id': l['id'], 'file': file, 'cap': l['cap'], 'start': start, 'duration': dur, 'words': words})
        prev = end
    (D / f'vo{SUF}.json').write_text(json.dumps(man, ensure_ascii=False, indent=1))
    if bad: sys.exit(f'lines too long: {bad}')
    print('ok')


asyncio.run(main())
