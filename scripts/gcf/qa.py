"""GoalCrush Fit — post-render QA for one episode video: format, loudness, cuts vs. the script, frozen or black
stretches, and a 12-frame contact sheet. Free tools only (ffmpeg, PIL).

    python3 scripts/gcf/qa.py <video.mp4> <episode-id> [--expect=1080x1920]

Writes <video>-qa.md and <video>-sheet.jpg next to the video. Exit 1 if a hard check fails.
"""
import json, re, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

video = Path(sys.argv[1])
ep = sys.argv[2]
expect = next((a.split('=')[1] for a in sys.argv[3:] if a.startswith('--expect=')), '1080x1920')
E = json.loads(subprocess.run(['node', 'scripts/gcf/load.mjs', ep], capture_output=True, check=True, text=True).stdout)
rows = []
def say(lvl, check, msg): rows.append((lvl, check, msg))

# ── format
p = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(video)], capture_output=True, check=True, text=True).stdout)
v = next(s for s in p['streams'] if s['codec_type'] == 'video')
a = next((s for s in p['streams'] if s['codec_type'] == 'audio'), None)
W, H = v['width'], v['height']
num, den = map(int, v['r_frame_rate'].split('/'))
fps = num / den
dur = float(p['format']['duration'])
say('OK' if f'{W}x{H}' == expect else 'FAIL', 'resolution', f'{W}x{H} (expected {expect})')
say('OK' if abs(fps - E['fps']) < 0.01 else 'FAIL', 'fps', f'{fps:.2f}')
dmin, dmax = (12, 20) if E.get('format') == 'short' else (35, 45)
say('OK' if abs(dur - E['seconds']) < 0.2 and dmin <= dur <= dmax else 'FAIL', 'duration', f'{dur:.2f} s (script {E["seconds"]} s, target {dmin}–{dmax} s)')
say('OK' if a else 'FAIL', 'audio', f"{a['codec_name']} {a['sample_rate']} Hz, {a['channels']} ch" if a else 'no audio stream')
say('OK' if v.get('pix_fmt') == 'yuv420p' else 'WARN', 'pixel format', v.get('pix_fmt', '?'))

# ── loudness (EBU R128)
if a:
    r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(video), '-filter_complex', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
    summ = r[r.rfind('Summary:'):]
    I = float(re.search(r'I:\s+(-?[\d.]+) LUFS', summ).group(1))
    TP = float(re.search(r'Peak:\s+(-?[\d.]+) dBFS', summ).group(1))
    LRA = float(re.search(r'LRA:\s+(-?[\d.]+) LU', summ).group(1))
    L = (E.get('master') or {}).get('lufs', -14)
    say('OK' if abs(I - L) <= 1 else 'FAIL', 'loudness', f'{I:.1f} LUFS integrated (target {L} ±1)')
    say('OK' if TP <= -1.0 else 'WARN', 'true peak', f'{TP:.1f} dBTP (≤ −1)')
    say('OK', 'loudness range', f'{LRA:.1f} LU')

# ── cuts: detected scene changes vs the script's beat boundaries
r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(video), '-vf', "select='gt(scene,0.12)',showinfo", '-an', '-f', 'null', '-'], capture_output=True, text=True).stderr
cuts = [float(m) for m in re.findall(r'pts_time:([\d.]+)', r)]
planned = [b['from'] for b in E['beats'][1:]]
hit = [c for c in planned if any(abs(c - x) < 0.2 for x in cuts)]
say('OK', 'cuts', f'{len(cuts)} detected scene changes; {len(hit)}/{len(planned)} planned cuts found (moving-camera and same-set cuts can read as soft)')
gaps = [b - a for a, b in zip([0] + sorted(cuts), sorted(cuts) + [dur])]
say('OK' if max(gaps) <= 6 else 'WARN', 'longest unbroken shot (detected)', f'{max(gaps):.1f} s')

# ── frozen / black stretches
r = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(video), '-vf', 'freezedetect=n=0.002:d=1.2,blackdetect=d=0.25:pix_th=0.06', '-an', '-f', 'null', '-'], capture_output=True, text=True).stderr
frz = re.findall(r'freeze_start: ([\d.]+)', r)
blk = re.findall(r'black_start:([\d.]+) black_end:([\d.]+)', r)
say('OK' if not frz else 'WARN', 'frozen picture', 'none' if not frz else ', '.join(f'{float(x):.1f} s' for x in frz))
say('OK' if not blk else 'FAIL', 'black frames', 'none' if not blk else ', '.join(f'{float(s):.1f}–{float(e):.1f} s' for s, e in blk))

# ── contact sheet: 12 frames at the middle of evenly spaced slots, with time and beat id
n = 12
tw, th = 270, 480
sheet = Image.new('RGB', (6 * tw, 2 * th), 'black')
try:
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 16)
except OSError:
    font = ImageFont.load_default()
for i in range(n):
    t = (i + 0.5) * dur / n
    png = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', str(video), '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-'], capture_output=True, check=True).stdout
    from io import BytesIO
    im = Image.open(BytesIO(png)).convert('RGB').resize((tw, th))
    beat = next((b['id'] for b in E['beats'] if b['from'] <= t < b['to']), '')
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, tw, 24], fill=(0, 0, 0))
    d.text((6, 3), f'{t:4.1f}s  {beat}', fill=(140, 242, 74), font=font)
    sheet.paste(im, ((i % 6) * tw, (i // 6) * th))
sheet_path = video.with_name(video.stem + '-sheet.jpg')
sheet.save(sheet_path, quality=88)

fails = sum(1 for r in rows if r[0] == 'FAIL')
warns = sum(1 for r in rows if r[0] == 'WARN')
md = [f'# QA · {E["title"]} · {video.name}', '', f'**{fails} fail · {warns} warn** · contact sheet: `{sheet_path.name}`', '', '| | check | result |', '|---|---|---|']
md += [f'| {l} | {c} | {m} |' for l, c, m in rows]
md += ['', '## Shots (script)', '', '| # | beat | role | set | from | to | len |', '|---|---|---|---|---|---|---|']
md += [f'| {i + 1} | {b["id"]} | {b["role"]} | {b["set"]} | {b["from"]:.1f} | {b["to"]:.1f} | {b["to"] - b["from"]:.1f} s |' for i, b in enumerate(E['beats'])]
qa_path = video.with_name(video.stem + '-qa.md')
qa_path.write_text('\n'.join(md) + '\n')
for l, c, m in rows: print(f'{l:4} {c:34} {m}')
print(f'\n{fails} fail, {warns} warn → {qa_path}  ·  {sheet_path}')
sys.exit(1 if fails else 0)
