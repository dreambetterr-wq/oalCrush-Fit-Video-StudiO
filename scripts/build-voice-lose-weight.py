"""
GOALCRUSH FIT — Reel #06 character lines (one WAV per line and language).

    /opt/kokoro/venv/bin/python scripts/build-voice-lose-weight.py en
    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt /opt/edgetts/bin/python scripts/build-voice-lose-weight.py ary

en  = Kokoro (offline), a different voice per character.
ary = Microsoft Edge neural TTS ar-MA-JamalNeural (needs speech.platform.bing.com),
      one voice with a pitch/rate per character.

Each clip is trimmed, normalised and, if longer than its slot in the timeline,
sped up (at most 20 %). Scene timing never moves. Writes
public/lose-weight/vo-<lang>/<key>.wav and a manifest with durations.
"""
import json, os, subprocess, sys, tempfile, wave
from pathlib import Path
import numpy as np

LANG = sys.argv[1]
SR = 24000
OUT = Path('public/lose-weight') / f'vo-{LANG}'
OUT.mkdir(parents=True, exist_ok=True)

# key: (slot seconds = bubble time in story.ts LINES, en spoken, en voice, en speed, ary spoken, ary pitch, ary rate)
LINES = {
    'cardio': (1.6, 'Cardio is everything!', 'am_puck', 1.12, 'الكارديو هو كلشي!', '+14Hz', '+12%'),
    'monday': (1.4, 'I start Monday...', 'am_eric', 1.0, 'غادي نبدا الاثنين...', '-2Hz', '+6%'),
    'later': (1.4, 'Later... Tomorrow!', 'am_echo', 1.0, 'من بعد، غدا!', '-12Hz', '+4%'),
    'scale': (1.6, 'Why plus two hundred grams?!', 'am_fenrir', 1.15, 'علاش زادو ميتين غرام؟!', '+20Hz', '+14%'),
}


def synth_en(text, voice, speed):
    from kokoro_onnx import Kokoro
    global _k
    if '_k' not in globals():
        _k = Kokoro('/opt/kokoro/kokoro-v1.0.onnx', '/opt/kokoro/voices-v1.0.bin')
    x, sr = _k.create(text, voice=voice, speed=speed, lang='en-us')
    assert sr == SR
    return np.asarray(x, dtype=np.float32)


def synth_ary(text, pitch, rate):
    import asyncio, edge_tts

    async def run():
        c = edge_tts.Communicate(text, 'ar-MA-JamalNeural', rate=rate, pitch=pitch, proxy=os.environ.get('HTTPS_PROXY'))
        mp3 = b''
        async for ch in c.stream():
            if ch['type'] == 'audio':
                mp3 += ch['data']
        return mp3

    mp3 = asyncio.run(run())
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
        f.write(mp3)
        f.flush()
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').copy()


def trim(x):
    n = int(SR * 0.01)
    fr = len(x) // n
    db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
    v = np.where(db > db.max() - 40)[0]
    return x[max(0, v[0] * n - int(0.02 * SR)): min(len(x), (v[-1] + 1) * n + int(0.05 * SR))].copy()


def tempo(x, k):
    with tempfile.TemporaryDirectory() as d:
        a, b = Path(d) / 'a.f32', Path(d) / 'b.f32'
        x.astype('<f4').tofile(a)
        subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', str(a), '-af', f'atempo={k:.4f}', '-f', 'f32le', str(b)], check=True)
        return np.fromfile(b, '<f4')


manifest = {}
for key, (slot, en, voice, speed, ary, pitch, rate) in LINES.items():
    x = trim(synth_en(en, voice, speed) if LANG == 'en' else synth_ary(ary, pitch, rate))
    raw = len(x) / SR
    room = slot - 0.15  # the bubble pops in first
    k = 1.0
    if raw > room:
        k = min(1.2, raw / room)
        x = tempo(x, k)
    rms = np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2))
    x *= min(0.12 / rms, 0.89 / np.abs(x).max())
    f = int(0.008 * SR)
    x[:f] *= np.linspace(0, 1, f)
    x[-f:] *= np.linspace(1, 0, f)
    with wave.open(str(OUT / f'{key}.wav'), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    d = len(x) / SR
    manifest[key] = {'dur': round(d, 3), 'raw': round(raw, 3), 'tempo': round(k, 3), 'slot': slot, 'fits': d <= room + 0.02}
    print(f'{key:7s} raw {raw:.2f}s  tempo {k:.2f}  final {d:.2f}s  slot {slot}s  {"OK" if d <= room + 0.02 else "OVER"}')
(OUT / 'manifest.json').write_text(json.dumps(manifest, indent=1))
