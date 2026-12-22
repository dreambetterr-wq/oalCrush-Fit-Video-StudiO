"""
Biceps episode: per-frame masks of the curl clip's own baked biceps highlight (red overlay) → mr_NNN.webp
(white + alpha), so the composition can pulse that highlight with the movement. Pixels of the figure are not changed.

  python3 scripts/gcf/movekit/curl-masks.py
"""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / 'public/gcf/movekit/dumbbell-curl'
meta = json.loads((OUT / 'meta.json').read_text())
c = meta['crop']
W, H = 1936, 1072
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(ROOT / meta['source']), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
frames = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
for i, f in enumerate(frames):
    f = f[c['y']:c['y'] + c['h'], c['x']:c['x'] + c['w']].astype(float)
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    red = np.clip(((r - (g + b) / 2) - 25) / 60, 0, 1)  # redness of the overlay
    m = Image.fromarray((red * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
    rgba = Image.merge('RGBA', [Image.new('L', m.size, 255)] * 3 + [m])
    rgba.save(OUT / f'mr_{i:03d}.webp', quality=85, method=4)
print(len(frames), 'masks')
