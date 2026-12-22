"""
MoveKit dumbbell curl (pre-rendered MP4, no rig) → keyed frames for the biceps episode.

  python3 scripts/gcf/movekit/key-curl.py

In:  assets/movekit/dumbbell-curl.mp4 (1936×1072, 30 fps, 192 frames, light-grey studio background; licence:
     assets/movekit/dumbbell-curl-extras/LICENSE.txt)
Out: public/gcf/movekit/dumbbell-curl/fNNN.webp (RGBA, cropped to the union of the figure over all frames)
     public/gcf/movekit/dumbbell-curl/meta.json: crop, the loop (frames 0..LOOP-1: frame LOOP matches frame 0),
     per-frame curl phase (0 = arms down … 1 = top) and the tracked tip of the front dumbbell (crop coordinates).

Keying as for the squat (key-frames.py): alpha from the colour distance to the background, semi-transparent
pixels un-mixed from it, so the baked floor shadow stays a faint dark contact shadow. The figure's pixels are never
moved, warped or retimed.
"""
import json
import subprocess
from pathlib import Path

import sys

import numpy as np
from PIL import Image
from scipy.ndimage import label, median_filter

ROOT = Path(__file__).resolve().parents[3]
SRC = ROOT / 'assets/movekit/dumbbell-curl.mp4'
# --clean (used from V3 on): the clip's baked red glow tints the light background pink around the arms; the plain
# colour-distance key keeps that tint as a whitish fringe. With --clean a reddish pixel only counts as figure in
# proportion to how strongly coloured it is (the muscles are strongly red, the haze is a faint tint of the background),
# and the matte gets a 3×3 median (no specks in the shaded gap between forearm and torso). Frames only, written to
# dumbbell-curl-clean/ (the original folder and its meta.json are left as they are).
CLEAN = '--clean' in sys.argv
OUT = ROOT / ('public/gcf/movekit/dumbbell-curl-clean' if CLEAN else 'public/gcf/movekit/dumbbell-curl')
W, H = 1936, 1072

raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(SRC), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True, check=True).stdout
frames = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
n = len(frames)
edge = np.concatenate([frames[0, :40].reshape(-1, 3), frames[0, -40:].reshape(-1, 3), frames[0, :, :40].reshape(-1, 3)]).astype(float)
bg = np.median(edge, 0)

alphas, union = [], np.zeros((H, W), bool)
for f in frames:
    d = np.sqrt(((f.astype(float) - bg) ** 2).sum(-1))
    a = np.clip((d - 5.0) / 20.0, 0, 1)
    if CLEAN:
        ff = f.astype(float)
        dr = bg[0] - ff[..., 0]  # red darkening vs the background
        chroma = (bg[1] - ff[..., 1] + bg[2] - ff[..., 2]) / 2 - np.maximum(dr, 0)
        tint = (ff[..., 0] >= ff[..., 1] + 6) & (dr < 14)  # bright reddish: the glow haze or the red muscles
        a = np.where(tint, np.clip((chroma - 40.0) / 34.0, 0, 1), a)
        a = median_filter(a, size=3)
        a = np.where(a < 0.5, np.minimum(a, median_filter(a, size=7)), a)  # thin semi-transparent wisps off the edge
        # drop small detached islands (leftover haze crumbs); the figure is one large component
        lab, nl = label(a > 0.06)
        if nl > 1:
            sizes = np.bincount(lab.ravel())
            sizes[0] = 0
            a = a * (sizes[lab] >= 1500)
    alphas.append(a)
    union |= a > 0.02
ys, xs = np.nonzero(union)
pad = 16
x0, x1 = max(0, xs.min() - pad), min(W, xs.max() + pad)
y0, y1 = max(0, ys.min() - pad), min(H, ys.max() + pad)

# loop: the frame after the first rep that best matches frame 0
reg = (slice(40, 1060), slice(700, 1100))
dif = [float(np.abs(frames[i][reg].astype(float) - frames[0][reg]).mean()) for i in range(n)]
LOOP = int(np.argmin(dif[90:]) + 90)

OUT.mkdir(parents=True, exist_ok=True)
tips = []
for i, (f, a) in enumerate(zip(frames, alphas)):
    im = f.astype(float)
    aa = np.maximum(a, 1e-3)[..., None]
    col = np.clip((im - (1 - a[..., None]) * bg) / aa, 0, 255)
    rgba = np.dstack([col, a * 255]).astype(np.uint8)[y0:y1, x0:x1]
    Image.fromarray(rgba, 'RGBA').save(OUT / f'f{i:03d}.webp', quality=94, method=6)
    if CLEAN:
        continue
    # front dumbbell tip: the left-most opaque column of the figure, mean of its opaque rows
    m = a[y0:y1, x0:x1] > 0.5
    cols = np.nonzero(m.any(0))[0]
    cx = int(cols.min())
    rows = np.nonzero(m[:, cx:cx + 6].any(1))[0]
    tips.append([cx, float(rows.mean())])

if CLEAN:
    print(f'{n} clean frames → {OUT.relative_to(ROOT)}')
    raise SystemExit
tip = np.array(tips)
yy = tip[:, 1]
phase = np.clip((yy.max() - yy) / (yy.max() - yy.min()), 0, 1)  # dumbbell height: 0 = down, 1 = top
meta = {
    'source': 'assets/movekit/dumbbell-curl.mp4', 'fps': 30, 'frames': n, 'loop': LOOP,
    'loopError': round(dif[LOOP], 2), 'stepError': round(float(np.median(np.abs(np.diff(dif)))), 2),
    'crop': {'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0)}, 'bg': [round(float(c), 1) for c in bg],
    'phase': [round(float(p), 4) for p in phase], 'tip': [[round(float(x), 1), round(float(y), 1)] for x, y in tip],
}
(OUT / 'meta.json').write_text(json.dumps(meta))
print(f'{n} frames → {OUT.relative_to(ROOT)}  crop {meta["crop"]}  loop {LOOP} (err {meta["loopError"]}, step {meta["stepError"]})')
