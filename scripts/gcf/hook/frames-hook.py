#!/usr/bin/env python3
"""Large single-mannequin frames for "incline-hook-v1", from the shorts clips (scripts/gcf/bench/shorts-bench.py).

Crop: 1240 x 1072 (full height) centred on each lifter's outline over the whole clip incl. plates and feet
(flat x 362-1393 mirrored, incline x 401-1572; y 25-1050), so the plates and feet are never cut. Flat is mirrored
(head to the right). Scaled to 1080 x 934, webp q90. meta.json: the bar-height phase (from the card meta), the crop,
and the upper-chest point (centroid of the red chest highlight over the clip, in 0-1 crop coordinates).
"""
import json, subprocess
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
CLIPS = {
    'flat': dict(src='assets/movekit/bench-flat-short.mp4', card='bench-flat-short-card', out='bench-flat-short-big',
                 mirror=True, x=437, chest=(0.472, 0.456)),
    'incline': dict(src='assets/movekit/bench-incline-short.mp4', card='bench-incline-short-card', out='bench-incline-short-big',
                    mirror=False, x=366, chest=(0.494, 0.430)),
}
for k, c in CLIPS.items():
    d = ROOT / 'public/gcf/movekit' / c['out']
    d.mkdir(parents=True, exist_ok=True)
    for p in d.glob('f*.webp'):
        p.unlink()
    vf = ('hflip,' if c['mirror'] else '') + f"crop=1240:1072:{c['x']}:0,scale=1080:934:flags=lanczos"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(ROOT / c['src']), '-vf', vf, '-c:v', 'libwebp', '-quality', '90',
                    '-start_number', '0', str(d / 'f%03d.webp')], check=True)
    meta = json.loads((ROOT / 'public/gcf/movekit' / c['card'] / 'meta.json').read_text())
    meta.update({'crop': {'x': c['x'], 'y': 0, 'w': 1240, 'h': 1072, 'mirrored_first': c['mirror']}, 'size': [1080, 934],
                 'chest': c['chest'], 'source': c['src']})
    (d / 'meta.json').write_text(json.dumps(meta))
    print(k, len(list(d.glob('f*.webp'))), 'frames ->', d.relative_to(ROOT))
