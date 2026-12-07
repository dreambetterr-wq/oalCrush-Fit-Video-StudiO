"""Reel #01 "WHERE DOES FAT GO?" — English voice-over (Microsoft Edge neural TTS via edge-tts; needs
speech.platform.bing.com) + final mix over the music/SFX bed (ducked under the voice).

    SSL_CERT_FILE=/root/.ccr/ca-bundle.crt /opt/edgetts/bin/python scripts/build-voice-reel01.py <bed.wav> <out.wav> [A|B|C|D|E] [en|dar]

Each line is placed at its scene start (times mirror src/reels/reel01/story.ts) and must end before `max`;
a line that is too long is re-synthesised faster (up to +25 %). Science wording follows Meerman & Brown,
BMJ 2014: the mass leaves as CO2 (84 %) and water (16 %) only when fat is used for energy.
"""
import asyncio, os, subprocess, sys, tempfile, wave
import numpy as np
import edge_tts

VOICE = 'en-US-AndrewNeural'
SR = 48000
bed_path, out_path = sys.argv[1], sys.argv[2]
HOOK = sys.argv[3] if len(sys.argv) > 3 else 'A'
HOOKS = {
    'A': (0.15, 2.8, 'Ten kilos of fat vanished. Where did it actually go?'),
    'B': (0.15, 2.8, 'Where does fat go when you lose it?'),
    'C': (0.15, 2.8, 'Even many doctors get this wrong. Where does fat go?'),
    'D': (0.45, 2.5, 'Is this... your fat?'),
    'E': (0.15, 2.8, 'Your fat leaves through your... mouth? Nose? Skin?'),
}
LINES = [HOOKS[HOOK],
         (3.15, 1.95, 'Sweated out? Nope.'),
         (5.35, 1.95, 'Pooped out? Nope.'),
         (7.55, 1.95, 'Turned into muscle? Nope.'),
         (9.75, 2.1, 'Just burned off as heat? Nope.'),
         (12.05, 2.45, 'The answer? Something you do seventeen thousand times a day.'),
         (15.95, 1.5, 'You breathe it out.'),
         (17.4, 2.15, 'Fat plus oxygen: C O two and water.'),
         (19.45, 2.55, 'Cells, blood, heart, lungs, out.'),
         (22.0, 2.55, 'Eighty-four percent as C O two. The rest, water.'),
         (24.55, 1.28, 'So why not just breathe faster?'),
         (25.82, 1.18, 'Part two. Follow.')]
LANG = sys.argv[4] if len(sys.argv) > 4 else 'en'
if LANG == 'dar':
    # Moroccan Darija, Arabic script (hook A only)
    VOICE = 'ar-MA-JamalNeural'
    LINES = [(0.05, 3.05, 'عشرة كيلو د الشحمة تبخّرات. فين مشات؟'),
             (3.15, 2.0, 'فالعرق؟ لا.'),
             (5.35, 2.0, 'فالطواليط؟ لا.'),
             (7.55, 2.0, 'ولّات عضلات؟ لا.'),
             (9.75, 2.15, 'ولّات سخانة؟ لا.'),
             (12.0, 2.8, 'حاجة كدّيرها سبعطاش ألف مرة فالنهار.'),
             (15.9, 1.55, 'كتخرّجها بالنّفَس.'),
             (17.3, 2.2, 'الشحمة و الأوكسجين: سي أو تو و ما.'),
             (19.5, 2.45, 'الدم، القلب، الرية، و برّا.'),
             (22.0, 2.5, 'ربعة و تمانين فالمية: سي أو تو.'),
             (24.5, 1.3, 'علاش ما تتنفّسش بالزربة؟'),
             (25.82, 1.18, 'تابعنا.')]
proxy = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy')


async def synth(text, rate):
    c = edge_tts.Communicate(text, VOICE, rate=f'{rate:+d}%', proxy=proxy)
    mp3 = b''
    async for ch in c.stream():
        if ch['type'] == 'audio':
            mp3 += ch['data']
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:
        f.write(mp3); f.flush()
        raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f.name, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, '<f4').copy()
    n = int(SR * 0.01); fr = len(x) // n
    db = 20 * np.log10(np.sqrt(np.mean(x[: fr * n].reshape(fr, n) ** 2, 1)) + 1e-9)
    v = np.where(db > db.max() - 40)[0]
    x = x[max(0, v[0] * n - n): (v[-1] + 3) * n]
    f = int(0.006 * SR); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f)
    return x


async def main():
    with wave.open(bed_path) as w:
        bed = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, 2).astype(np.float32) / 32767
    vo = np.zeros(len(bed), np.float32)
    for at, mx, text in LINES:
        for rate in ((8, 15, 20, 25) if LANG == 'en' else (10, 20, 30, 35)):
            for attempt in range(5):
                try:
                    x = await synth(text, rate)
                    break
                except Exception as e:  # the service sometimes refuses a handshake: retry
                    print('  retry', attempt + 1, type(e).__name__)
                    await asyncio.sleep(2 + 2 * attempt)
            else:
                sys.exit(f'TTS failed: {text}')
            if len(x) / SR <= mx: break
        d = len(x) / SR
        flag = '' if d <= mx else f'  !! {d - mx:.2f}s over'
        print(f'{at:5.2f}s  {d:4.2f}/{mx:.2f}s  +{rate}%  {text}{flag}')
        x = x / (np.sqrt(np.mean(x[np.abs(x) > 0.01] ** 2)) + 1e-9) * 0.12
        i = int(at * SR); j = min(len(vo), i + len(x)); vo[i:j] += x[: j - i]
    # duck the bed ~7 dB under the voice (smoothed gate)
    act = (np.abs(vo) > 0.003).astype(np.float32)
    k = int(0.12 * SR); act = np.convolve(act, np.ones(k) / k, 'same') > 0.02
    g = np.where(act, 0.45, 1.0).astype(np.float32)
    k2 = int(0.08 * SR); g = np.convolve(g, np.ones(k2) / k2, 'same')
    mix = bed * g[:, None] + vo[:, None]
    mix = np.tanh(mix * 1.1) / np.tanh(1.1)
    mix = mix / np.abs(mix).max() * 0.89
    with wave.open(out_path, 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((mix * 32767).astype('<i2').tobytes())
    print('wrote', out_path)

asyncio.run(main())
