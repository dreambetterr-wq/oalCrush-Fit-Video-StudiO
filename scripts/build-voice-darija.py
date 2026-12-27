"""
GOALCRUSH FIT — Moroccan Darija voice-over (Microsoft Edge neural TTS,
ar-MA-JamalNeural, via edge-tts; needs speech.platform.bing.com).

    SSL_CERT_FILE=... /opt/edgetts/bin/python scripts/build-voice-darija.py <script.json>

Same contract as scripts/build-voice.py (Kokoro): one trimmed WAV per line
plus a manifest with per-word timings, so the reel timeline is driven by
the real narration. Word timings come straight from the engine's
WordBoundary events (exact, not estimated). Tokens may carry a 'key' (the
English beat word they stand for) so scene cues are shared across languages.
"""
import asyncio, json, os, subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np
import edge_tts

spec_path = Path(sys.argv[1])
spec = json.loads(spec_path.read_text())
SR = 24000
HOP = 0.01
proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
out_dir = Path('public') / spec['audioDir']
out_dir.mkdir(parents=True, exist_ok=True)


async def synth(text, rate):
    c = edge_tts.Communicate(text, spec['voice'], rate=f'{rate:+d}%', proxy=proxy, boundary='WordBoundary')
    mp3, bounds = b'', []
    async for ch in c.stream():
        if ch['type'] == 'audio':
            mp3 += ch['data']
        elif ch['type'] == 'WordBoundary':
            bounds.append((ch['offset'] / 1e7, (ch['offset'] + ch['duration']) / 1e7, ch['text']))
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
        f.write(mp3)
        f.flush()
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').copy(), bounds


def widen(x, bounds, length):
    """Stretch every pause (> 80 ms) inside a line to `length` seconds and move the word times with it."""
    n = int(SR * HOP)
    fr = len(x) // n
    db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
    v = np.where(db > db.max() - 42)[0]
    adds = [((a + 1 + b) / 2 * HOP, length - (b - a - 1) * HOP) for a, b in zip(v[:-1], v[1:]) if 0.08 < (b - a - 1) * HOP < length]
    out, last = [], 0
    for at, extra in adds:
        out += [x[last: int(at * SR)], np.zeros(int(extra * SR), x.dtype)]
        last = int(at * SR)
    shift = lambda t: t + sum(e for at, e in adds if at <= t + 0.02)
    return np.concatenate(out + [x[last:]]), [(shift(a), shift(b), w) for a, b, w in bounds]


def tighten(x, bounds, limit):
    """Shorten every silence inside a line to `limit` seconds and move the word times with it."""
    n = int(SR * HOP)
    fr = len(x) // n
    db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
    v = np.where(db > db.max() - 42)[0]
    cuts = []
    for a, b in zip(v[:-1], v[1:]):
        extra = (b - a - 1) * HOP - limit
        if extra > 0.01:
            mid = (a + 1 + b) / 2 * HOP
            cuts.append((mid - extra / 2, mid + extra / 2))
    keep = np.ones(len(x), bool)
    for a, b in cuts:
        keep[int(a * SR): int(b * SR)] = False
    shift = lambda t: t - sum(max(0.0, min(t, b) - a) for a, b in cuts)
    return x[keep], [(shift(a), shift(b), w) for a, b, w in bounds]


def write_wav(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2')
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


async def main():
    manifest = {'voice': spec['voice'], 'rate': spec['rate'], 'sampleRate': SR, 'lines': []}
    for li, tokens in enumerate(spec['lines']):
        toks = [(t, t, None) if isinstance(t, str) else (t[0], t[1], t[2] if len(t) > 2 else None) for t in tokens]
        spoken = ' '.join(s for _, s, _ in toks)
        for attempt in range(5):  # the service sometimes drops a connection
            try:
                x, bounds = await synth(spoken, spec['rate'])
                break
            except edge_tts.exceptions.EdgeTTSException if hasattr(edge_tts.exceptions, 'EdgeTTSException') else Exception:
                if attempt == 4:
                    raise
                await asyncio.sleep(2 + 3 * attempt)
        if spec.get('maxPause'):
            x, bounds = tighten(x, bounds, spec['maxPause'])
        if str(li + 1) in spec.get('widePause', {}):
            x, bounds = widen(x, bounds, spec['widePause'][str(li + 1)])
        # trim to voiced region
        n = int(SR * HOP)
        fr = len(x) // n
        db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
        v = np.where(db > db.max() - 42)[0]
        t0 = max(0.0, v[0] * HOP - 0.03)
        t1 = min(len(x) / SR, (v[-1] + 1) * HOP + 0.06)
        clip = x[int(t0 * SR): int(t1 * SR)].copy()
        rms = np.sqrt(np.mean(clip[np.abs(clip) > 0.01] ** 2))
        clip *= min(0.1 / rms, 0.89 / np.abs(clip).max())
        f = int(0.008 * SR)
        clip[:f] *= np.linspace(0, 1, f)
        clip[-f:] *= np.linspace(1, 0, f)
        dur = len(clip) / SR
        name = f'vo-{li + 1:02d}.wav'
        write_wav(out_dir / name, clip)
        # map engine word boundaries onto caption tokens
        need = sum(len(s.split()) for _, s, _ in toks)
        if len(bounds) != need:
            sys.exit(f'line {li + 1}: {len(bounds)} boundaries for {need} spoken words: {[b[2] for b in bounds]}')
        words, k = [], 0
        for d, s, key in toks:
            m = len(s.split())
            a, b = bounds[k][0] - t0, bounds[k + m - 1][1] - t0
            k += m
            w = {'text': d, 'start': round(max(0.0, a), 3), 'end': round(min(dur, b), 3)}
            if key:
                w['key'] = key
            words.append(w)
        # each word lasts until the next starts (captions stay lit through pauses)
        for i in range(len(words) - 1):
            words[i]['end'] = max(words[i]['end'], min(words[i + 1]['start'], words[i]['end'] + 0.25))
        manifest['lines'].append({'id': li + 1, 'file': f"{spec['audioDir']}/{name}", 'text': ' '.join(d for d, _, _ in toks), 'duration': round(dur, 3), 'words': words})
        print(f'{li + 1:2d} {dur:5.2f}s  {spoken}')
    Path(spec['manifest']).write_text(json.dumps(manifest, ensure_ascii=False, indent=1))
    print('total speech', round(sum(l['duration'] for l in manifest['lines']), 2), 's ->', spec['manifest'])

asyncio.run(main())
