"""
MoveKit V4c audio: V4's voice-over and sound effects (unchanged files) + the dark documentary bed
(build-music-dark.py), side-chain ducked under the voice; two-pass loudness normalisation to -14 LUFS / -1.5 dBTP.
The bed carries its own impacts on the hook, "twist", the drop and the CTA, so the V4 SFX sit 3 dB lower than in V4.
Also writes the ducked music stem alone (same gain) for the voice-to-music check.

    python3 scripts/gcf/movekit/build-mix-v4c.py [--music-db=-6]
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
V4 = ROOT / 'public/gcf/movekit/v4'
OUT = ROOT / 'public/gcf/movekit/v4c'
SR, DUR = 48000, 35.0
OPT = dict(a[2:].split('=', 1) for a in sys.argv[1:] if a.startswith('--') and '=' in a)
MUS_DB = float(OPT.get('music-db', -6))
vo_chain = 'highpass=f=75,deesser=i=0.35,acompressor=threshold=0.1:ratio=3:attack=8:release=120:makeup=2,equalizer=f=3200:t=q:w=1.2:g=2.5,equalizer=f=220:t=q:w=1:g=-1.5,aformat=channel_layouts=stereo'


def graph(vo_g, sfx_g, mus_g):
    return (
        f'[0:a]{vo_chain},asplit=3[vo][k1][k2];[vo]volume={vo_g}[vog];'
        f'[1:a]volume=-12dB,volume={sfx_g}[sfx];'
        f'[2:a]volume={MUS_DB}dB,volume={mus_g}[mus];'
        '[sfx][k1]sidechaincompress=threshold=0.03:ratio=5:attack=15:release=300:makeup=1[duck];'
        '[mus][k2]sidechaincompress=threshold=0.015:ratio=4:attack=25:release=400:makeup=1[mduck];'
        f'[vog][duck][mduck]amix=inputs=3:duration=longest:normalize=0,apad=whole_dur={DUR},atrim=0:{DUR}[mix]'
    )


def run(g, out):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(V4 / 'vo.wav'), '-i', str(V4 / 'sfx.wav'), '-i', str(OUT / 'music.wav'),
                    '-filter_complex', g, '-map', '[mix]', '-ar', str(SR), str(out)], check=True)


tmp = OUT / 'mix-pre.wav'
run(graph(1, 1, 1), tmp)
meas = subprocess.run(['ffmpeg', '-nostats', '-i', str(tmp), '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
j = json.loads(meas[meas.rindex('{'):meas.rindex('}') + 1])
ln = f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true"
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'{ln},aresample={SR}', '-ar', str(SR), str(OUT / 'mix.wav')], check=True)
# stems at the same gain (normalisation is linear: one fixed offset)
off = float(j['target_offset']) + (-14 - float(j['input_i']))
for name, g in (('stem-voice', (1, 0, 0)), ('stem-music', (0, 0, 1))):
    run(graph(*g), tmp)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(tmp), '-af', f'volume={-14 - float(j["input_i"])}dB', str(OUT / f'{name}.wav')], check=True)
tmp.unlink()
chk = subprocess.run(['ffmpeg', '-nostats', '-i', str(OUT / 'mix.wav'), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
print('mix:', ' '.join(l.strip() for l in chk.splitlines() if l.strip().startswith(('I:', 'Peak:'))))
