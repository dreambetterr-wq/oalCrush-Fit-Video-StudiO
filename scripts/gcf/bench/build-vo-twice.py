#!/usr/bin/env python3
"""Three takes of one suspense line, same narrator as "Flat, incline or both?" V2:
    "That's... about TWICE the upper chest growth."

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/bench/build-vo-twice.py

Same engine and voice as build-vo-bench.py (edge-tts, en-US-AndrewMultilingualNeural, same pitch/volume style), then
the same voice chain as the reel's mix (high-pass, de-esser, compressor, EQ). edge-tts takes no SSML, so the pause is
built by synthesising "That's" and the rest separately with a timed silence between them, and the emphasis on "twice"
is a gain lift on that word (its timing from the engine's word boundaries). No music, no effects.
Writes out/gcf/flat-incline-both-v2/twice-{1,2,3}.wav (48 kHz, mono, 16-bit, -16 LUFS, peak <= -1.5 dBTP).
"""
import asyncio, json, os, subprocess, tempfile, wave
from pathlib import Path

import edge_tts
import numpy as np

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'out/gcf/flat-incline-both-v2'
SR = 48000
VOICE = 'en-US-AndrewMultilingualNeural'
proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')
VO_CHAIN = 'highpass=f=75,deesser=i=0.35,acompressor=threshold=0.1:ratio=3:attack=8:release=120:makeup=2,equalizer=f=3200:t=q:w=1.2:g=2.5,equalizer=f=220:t=q:w=1:g=-1.5'

# take: rate/pitch for "That's", rate/pitch for the rest, pause after "That's" (s), lift on "twice" (dB)
TAKES = [
    dict(name='twice-1', a=('-4%', '+0Hz'), b=('+4%', '+0Hz'), pause=0.45, lift=4.0),    # normal
    dict(name='twice-2', a=('-10%', '-1Hz'), b=('-4%', '+0Hz'), pause=0.45, lift=4.5),   # slower
    dict(name='twice-3', a=('-14%', '-3Hz'), b=('-8%', '-2Hz'), pause=0.5, lift=6.0),    # more dramatic
]


async def fetch(text, rate, pitch, volume='+2%', tries=6):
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
        except edge_tts.exceptions.EdgeTTSException:
            if k == tries - 1:
                raise
            await asyncio.sleep(1.5 * 2 ** k)


async def synth(text, rate, pitch):
    mp3, words = await fetch(text, rate, pitch)
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
        f.write(mp3)
        f.flush()
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').copy()
    n = int(SR * 0.01)
    fr = len(x) // n
    db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
    v = np.where(db > db.max() - 42)[0]
    a, b = max(0, v[0] * n - 2 * n), min(len(x), (v[-1] + 6) * n)
    x = x[a:b]
    f6 = int(0.006 * SR)
    x[:f6] *= np.linspace(0, 1, f6)
    x[-f6:] *= np.linspace(1, 0, f6)
    return x, [{**w, 'start': w['start'] - a / SR, 'end': w['end'] - a / SR} for w in words]


async def take(t):
    x1, _ = await synth("That's", *t['a'])
    x2, words = await synth('about twice the upper chest growth.', *t['b'])
    # emphasis: lift "twice" (smooth 25 ms ramps), then let the compressor in the voice chain keep it natural
    w = next(w for w in words if w['text'].lower().startswith('twice'))
    g = np.ones(len(x2))
    i0, i1 = int((w['start'] - 0.02) * SR), int((w['end'] + 0.03) * SR)
    r = int(0.025 * SR)
    lift = 10 ** (t['lift'] / 20)
    g[i0:i1] = lift
    g[i0 - r:i0] = np.linspace(1, lift, r)
    g[i1:i1 + r] = np.linspace(lift, 1, r)
    x2 = x2 * g
    lead, tail = np.zeros(int(0.04 * SR)), np.zeros(int(0.06 * SR))
    y = np.concatenate([lead, x1, np.zeros(int(t['pause'] * SR)), x2, tail]).astype(np.float32)
    y /= max(1e-6, np.abs(y).max())
    raw = OUT / f"{t['name']}-raw.wav"
    with wave.open(str(raw), 'wb') as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR)
        f.writeframes((y * 0.9 * 32767).astype(np.int16).tobytes())
    pre = OUT / f"{t['name']}-pre.wav"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(raw), '-af', VO_CHAIN, '-ar', str(SR), str(pre)], check=True)
    m = subprocess.run(['ffmpeg', '-nostats', '-i', str(pre), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
    j = json.loads(m[m.rindex('{'):m.rindex('}') + 1])
    ln = f"loudnorm=I=-16:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
    out = OUT / f"{t['name']}.wav"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(pre), '-af', f'{ln},aresample={SR}', '-ar', str(SR), '-ac', '1', '-c:a', 'pcm_s16le', str(out)], check=True)
    raw.unlink(); pre.unlink()
    print(f"{out.name}: {len(y) / SR:.2f} s, pause {t['pause']} s, 'twice' +{t['lift']} dB")


async def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for t in TAKES:
        await take(t)


asyncio.run(main())
