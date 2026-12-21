"""
MoveKit barbell squat (pre-rendered MP4, no rig) → keyed frames for the experimental reel.

  python3 scripts/gcf/movekit/key-frames.py

In:  assets/movekit/barbell-squat_2.mp4 (1936×1072, 30 fps, 232 frames, light-grey studio background)
Out: public/gcf/movekit/barbell-squat/fNNN.webp (RGBA, cropped to the union of the figure over all frames)
     public/gcf/movekit/barbell-squat/meta.json (crop box, per-frame depth 0 = standing … 1 = deepest)

Keying: alpha from the colour distance to the background; semi-transparent pixels are un-mixed from the
background colour, so the baked floor shadow becomes a faint dark contact shadow instead of a light halo.
Depth: the mean height of the red muscle overlay (it rides on the hips and thighs), normalised per clip.
The pixels of the figure are never moved, warped or retimed here.
"""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / 'assets/movekit/barbell-squat_2.mp4'
OUT = ROOT / 'public/gcf/movekit/barbell-squat'
W, H = 1936, 1072
import sys
SKIP = '--anchors-only' in sys.argv

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
frames = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
n = len(frames)
edge = np.concatenate([frames[0, :40].reshape(-1, 3), frames[0, -40:].reshape(-1, 3), frames[0, :, :40].reshape(-1, 3)]).astype(float)
bg = np.median(edge, 0)

alphas = []
union = np.zeros((H, W), bool)
for f in frames:
    d = np.sqrt(((f.astype(float) - bg) ** 2).sum(-1))
    a = np.clip((d - 5.0) / 20.0, 0, 1)
    alphas.append(a)
    union |= a > 0.02
ys, xs = np.nonzero(union)
pad = 16
x0, x1 = max(0, xs.min() - pad), min(W, xs.max() + pad)
y0, y1 = max(0, ys.min() - pad), min(H, ys.max() + pad)

OUT.mkdir(parents=True, exist_ok=True)
depth = []
for i, (f, a) in enumerate(zip(frames, alphas)):
    if SKIP:
        r, g, b = f[..., 0].astype(int), f[..., 1].astype(int), f[..., 2].astype(int); m = (r > 170) & (g < 130) & (b < 130); yy = np.nonzero(m)[0]; depth.append(float(yy.mean()) if len(yy) else float('nan')); continue
    im = f.astype(float)
    # un-mix the background: c = (im − (1 − a)·bg) / a
    aa = np.maximum(a, 1e-3)[..., None]
    col = np.clip((im - (1 - a[..., None]) * bg) / aa, 0, 255)
    rgba = np.dstack([col, a * 255]).astype(np.uint8)[y0:y1, x0:x1]
    Image.fromarray(rgba, 'RGBA').save(OUT / f'f{i:03d}.webp', quality=92, method=6)
    r, g, b = f[..., 0].astype(int), f[..., 1].astype(int), f[..., 2].astype(int)
    m = (r > 170) & (g < 130) & (b < 130)
    yy = np.nonzero(m)[0]
    depth.append(float(yy.mean()) if len(yy) else float('nan'))

dep = np.array(depth)
lo, hi = np.nanpercentile(dep, 2), np.nanpercentile(dep, 99)
norm = np.clip((dep - lo) / (hi - lo), 0, 1)
meta = {
    'source': 'assets/movekit/barbell-squat_2.mp4',
    'fps': 30,
    'frames': n,
    'crop': {'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0)},
    'bg': [round(float(c), 1) for c in bg],
    'depth': [round(float(x), 4) for x in norm],
}
(OUT / 'meta.json').write_text(json.dumps(meta))
print(f'{n} frames → {OUT.relative_to(ROOT)}  crop {meta["crop"]}  bg {meta["bg"]}')

# ── per-frame anchors for leader labels (crop coordinates): quads = saturated red, glutes = the pink part of the
# overlay behind the hip (lighter, less saturated)
anch = {'quads': [], 'glutes': []}
for f in frames:
    r, g, b = f[..., 0].astype(int), f[..., 1].astype(int), f[..., 2].astype(int)
    q = (r > 180) & (g < 110) & (b < 110)
    p = (r > 190) & (g >= 120) & (g < 185) & (b >= 110) & (b < 180) & (r - g > 35)
    for k, m in (('quads', q), ('glutes', p)):
        yy, xx = np.nonzero(m)
        anch[k].append([round(float(xx.mean()) - x0, 1), round(float(yy.mean()) - y0, 1)] if len(yy) > 30 else None)
meta['anchors'] = anch
(OUT / 'meta.json').write_text(json.dumps(meta))
print('anchors written')
