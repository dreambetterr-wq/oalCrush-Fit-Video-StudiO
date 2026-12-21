"""
MoveKit DEEP vs HALF squat: motion schedules for both mannequins (iteration 2).

Both teams move along the REAL pose path of the source's second rep (frames 128 → 204, the deepest rep).
A squat's pose is, to a good approximation, a function of depth, so a half squat is that same descent path
turned around earlier. No pose is swapped, translated or warped.

  TEAM DEEP  every movement frame is a real source frame, at the source's own timing: standing 114 → descent
             128 → 204 (bottom, hip drop 158 px in source pixels) → real ascent → 231, then 5 in-betweens settle the
             last frame (still a few px off) onto standing frame 114 and the loop repeats.
  TEAM HALF  the same real descent pose path, turned around at frame 157 (hip drop 70 px, 44 % of DEEP), moving in
             lockstep with DEEP (see below).
             Fractional path positions (the slow-down and the way up) are quantized to 1/4 frame. The in-between
             images are made from the two neighbouring real frames with dense optical flow (OpenCV DIS):
             each neighbour is shifted along the measured motion by its share and the two are blended. Neighbouring
             frames are 1/30 s apart, so the motion between them is a few pixels.

Writes public/gcf/movekit/barbell-squat/motion.json and the in-betweens iNNN_QQ.webp (only those used).
Run: python3 scripts/gcf/movekit/build-motion.py [--force]
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
DIR = ROOT / 'public/gcf/movekit/barbell-squat'
meta = json.loads((DIR / 'meta.json').read_text())
depth = np.array(meta['depth'])
glutes = np.array([g if g else [np.nan, np.nan] for g in meta['anchors']['glutes']], float)
quads = np.array([q if q else [np.nan, np.nan] for q in meta['anchors']['quads']], float)

# ── TEAM DEEP: real frames, real timing
DEEP = list(range(114, 232))  # 118 frames, 3.93 s; loops 231 → 114

# ── TEAM HALF (iteration 3: synchronized with DEEP)
# HALF moves in lockstep with DEEP: at every output frame its hip depth is a fixed fraction of DEEP's (smoothed,
# measured) hip depth, and its pose is the real descent-path pose at that depth. Both teams start down, reach the
# bottom, turn and lock out on the same frame; HALF inherits DEEP's real slow-down into the bottom and its real
# tempo out of it. The path and the turn depth (frame 157, hip drop 70 px) are the approved iteration-2 ones.
TOP, TURN = 128, 157
SETTLE = 6
d_deep = np.concatenate([depth[DEEP], np.zeros(SETTLE - 1)])  # depth of every DEEP output frame (settle = standing)
n = len(d_deep)
ker = np.exp(-0.5 * (np.arange(-4, 5) / 1.6) ** 2)
ker /= ker.sum()
d_s = np.clip(np.array([sum(ker[j] * d_deep[(i + j - 4) % n] for j in range(9)) for i in range(n)]), 0, 1)
d_s = d_s * d_s / (d_s + 0.02)  # soft floor: standing measurement noise (< 0.01) fades out without a snap
path = np.arange(TOP, 205)
d_path = np.maximum.accumulate(np.convolve(np.pad(depth[TOP - 2:207], 0), np.ones(5) / 5, 'valid')[: len(path)])  # monotone
d_path -= d_path[0]
K = float(np.interp(TURN, path, d_path)) / d_s.max()
q = lambda v: round(v * 4) / 4
HALF = [q(float(np.interp(K * d, d_path, path))) for d in d_s]
HALF[0] = max(HALF[0], TOP)


def name(s):
    i = int(np.floor(s))
    fr = round((s - i) * 100)
    return f'f{i:03d}' if fr == 0 else f'i{i:03d}_{fr:02d}'


def load(i):
    return np.asarray(Image.open(DIR / f'f{i:03d}.webp').convert('RGBA')).astype(np.float32) / 255


def inbetween(i, a, j=None):
    """image at path position i + a (0 < a < 1) from real frames i and i+1 (or i and j: the loop settle)"""
    A, B = load(i), load(i + 1 if j is None else j)
    gray = lambda X: cv2.cvtColor((np.clip(X[..., :3] * X[..., 3:] + 0.5 * (1 - X[..., 3:]), 0, 1) * 255).astype(np.uint8), cv2.COLOR_RGB2GRAY)
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    fAB = dis.calc(gray(A), gray(B), None)
    fBA = dis.calc(gray(B), gray(A), None)
    h, w = A.shape[:2]
    gx, gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))

    def warp(X, f, t):
        pm = X.copy()
        pm[..., :3] *= pm[..., 3:]
        return cv2.remap(pm, gx - t * f[..., 0], gy - t * f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)

    # I(a)(x) ≈ A(x − a·F_AB) blended with B(x − (1−a)·F_BA)
    C = (1 - a) * warp(A, fAB, a) + a * warp(B, fBA, 1 - a)
    al = C[..., 3:]
    rgb = np.where(al > 1e-4, C[..., :3] / np.maximum(al, 1e-4), 0)
    out = np.concatenate([np.clip(rgb, 0, 1), np.clip(al, 0, 1)], axis=2)
    return (out * 255 + 0.5).astype(np.uint8)


force = '--force' in sys.argv
# DEEP loop settle: the clip's last frame (231) is still settling a few px away from standing frame 114,
# so 5 in-betweens of those two standing poses close the loop
for k in range(1, SETTLE):
    p = DIR / f'l231_114_{k}.webp'
    if force or not p.exists():
        Image.fromarray(inbetween(231, k / SETTLE, 114), 'RGBA').save(p, quality=92, method=6)
made = 0
for s in sorted(set(HALF)):
    if s != int(s):
        p = DIR / f'{name(s)}.webp'
        if force or not p.exists():
            i = int(np.floor(s))
            Image.fromarray(inbetween(i, s - i), 'RGBA').save(p, quality=92, method=6)
            made += 1


used = {name(v) for v in HALF} | {f'f{i:03d}' for i in DEEP} | {f'l231_114_{k}' for k in range(1, SETTLE)}
for p in DIR.glob('i*.webp'):
    if p.stem not in used:
        p.unlink()


def muscle_mask(nm):
    """alpha = the baked red muscle overlay of this exact image (so a glow can follow the muscles frame by frame)"""
    X = np.asarray(Image.open(DIR / f'{nm}.webp').convert('RGBA')).astype(np.float32)
    r, g, b, a = (X[..., k] for k in range(4))
    red = np.clip((r - (g + b) / 2 - 18) / 55, 0, 1) * (a / 255)
    red = cv2.GaussianBlur(red, (0, 0), 1.2)
    m = np.zeros(X.shape[:2] + (4,), np.uint8)
    m[..., :3] = 255
    m[..., 3] = (red * 255).astype(np.uint8)
    Image.fromarray(m, 'RGBA').resize((X.shape[1] // 2, X.shape[0] // 2), Image.BILINEAR).save(DIR / f'm_{nm}.webp', quality=80, method=6)


for nm in sorted(used):
    if force or not (DIR / f'm_{nm}.webp').exists():
        muscle_mask(nm)
for p in DIR.glob('m_*.webp'):
    if p.stem[2:] not in used:
        p.unlink()


def lerp(arr, s):
    i = int(np.floor(s))
    a = s - i
    return (arr[i] if a == 0 else (1 - a) * arr[i] + a * arr[i + 1]).tolist()


def track(seq, extra=()):
    return {
        'img': [name(s) for s in seq] + [e[0] for e in extra],
        'pos': seq if isinstance(seq[0], float) else [float(s) for s in seq],
        'depth': [round(float(np.interp(s, np.arange(len(depth)), depth)), 4) for s in seq] + [0.0 for _ in extra],
        'glutes': [[round(v, 1) for v in lerp(glutes, s)] for s in seq] + [[round(v, 1) for v in ((1 - e[1]) * glutes[231] + e[1] * glutes[114])] for e in extra],
        'quads': [[round(v, 1) for v in lerp(quads, s)] for s in seq] + [[round(v, 1) for v in ((1 - e[1]) * quads[231] + e[1] * quads[114])] for e in extra],
    }


out = {
    'about': 'see scripts/gcf/movekit/build-motion.py',
    'deep': track([float(s) for s in DEEP], [(f'l231_114_{k}', k / SETTLE) for k in range(1, SETTLE)]),
    'half': track(HALF),
    'hipDropPx': {'deep': round(float(glutes[204][1] - glutes[TOP][1]), 1), 'half': round(float(glutes[TURN][1] - glutes[TOP][1]), 1)},
}
(DIR / 'motion.json').write_text(json.dumps(out))
print(f'deep cycle {len(DEEP) + SETTLE - 1} f, half cycle {len(HALF)} f, K {K:.3f}, in-betweens made {made}, used {sum(1 for s in set(HALF) if s != int(s))}')
print('hip drop px', out['hipDropPx'])
