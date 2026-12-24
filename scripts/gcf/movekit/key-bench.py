"""
MoveKit "Barbell Bench Press" and "Barbell Incline Bench Press" (pre-rendered MP4s, no rig) → keyed frames for the
"Flat, incline or both?" reel.

    python3 scripts/gcf/movekit/key-bench.py

In:  assets/movekit/barbell-bench-press.mp4, barbell-incline-bench-press.mp4 (1936×1072, 30 fps, light studio
     background with soft bright spots; licences in assets/movekit/*-extras/LICENSE.txt)
Out (what the reel uses): public/gcf/movekit/bench-flat-card/ and bench-incline-card/: the full original frames
     (960×532 webp, the flat clip mirrored so its head points right) for the card layout, and meta.json with the bar
     height per frame (0 = arms locked out ... 1 = bar on the chest), measured from the moving-parts mask below.
     With --keyed also the cut-out frames (RGBA) in bench-flat/ and bench-incline/. The cut-out was tried and not
     clean enough (floor-shadow and background patches around the feet and benches), so the reel shows the cards.

Matte = one STATIC mask for the parts that do not move (camera, bench, rack, legs, torso, head) + a PER-FRAME mask
for the moving parts (barbell, plates, arms, hands):
  - background: a local estimate (wide normalised blur of the clearly-background pixels of the median frame), so the
    bright floor spots key out;
  - "differs from the background" = colour distance > 12 or saturation > 14 (keeps the light-grey head top and rack
    uprights, which are as light as the floor shadow);
  - static mask: pixels that differ from the background in EVERY frame (a static object, or one always covered by a
    plate); inside the hand-drawn FLOOR zone (below the bench and the feet) only dark pixels count (bench legs, feet),
    so the baked floor shadow is excluded; small holes filled, small specks removed; the same mask on every frame;
  - per-frame mask: the other differing pixels (same floor rule), small specks removed, smoothed over time (1-2-1);
  - edges: the binary matte is eroded by 1 px (drops the light background-mixed ring) and feathered (Gaussian
    σ 0.9 px, ~2 px soft edge); edge pixels are darkened in proportion to their transparency (no light halo).
The figure's pixels are never moved, warped or retimed here (the reel mirrors the flat clip at display time).
"""
import json
import sys
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_erosion, binary_fill_holes, gaussian_filter, label

ROOT = Path(__file__).resolve().parents[3]
W, H = 1936, 1072
# floor zones (source pixels), drawn on the median frames: the floor below the bench, the rack and the feet
FLOOR = {
    'bench-flat': [(560, 790), (700, 765), (850, 668), (1000, 652), (1180, 646), (1300, 705), (1430, 880), (1460, 1072), (560, 1072)],
    'bench-incline': [(250, 1072), (300, 905), (620, 865), (950, 848), (1200, 860), (1420, 885), (1700, 905), (1936, 1000), (1936, 1072)],
}
CLIPS = {'bench-flat': 'barbell-bench-press.mp4', 'bench-incline': 'barbell-incline-bench-press.mp4'}
KEYED = '--keyed' in sys.argv
DARK = 182  # inside the floor zone, only pixels darker than this belong to an object


def read_frames(src):
    raw = subprocess.run(['ffmpeg', '-v', 'quiet', '-i', str(src), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True).stdout
    return np.frombuffer(raw[: len(raw) // (H * W * 3) * H * W * 3], np.uint8).reshape(-1, H, W, 3)


def poly_mask(pts):
    im = Image.new('L', (W, H), 0)
    ImageDraw.Draw(im).polygon(pts, fill=1)
    return np.array(im, bool)


def drop_small(m, n):
    lab, k = label(m)
    if k == 0:
        return m
    sizes = np.bincount(lab.ravel())
    sizes[0] = 0
    return m & (sizes[lab] >= n)


def fill_small(m, n):
    holes = binary_fill_holes(m) & ~m
    lab, k = label(holes)
    if k == 0:
        return m
    sizes = np.bincount(lab.ravel())
    sizes[0] = n + 1
    return m | (sizes[lab] <= n)


for name, src in CLIPS.items():
    frames = read_frames(ROOT / 'assets/movekit' / src)
    n = len(frames)
    med = np.median(frames[::6], 0).astype(np.float32)
    L = med.mean(-1)
    ch = med.max(-1) - med.min(-1)
    m = ((L > 224) & (ch < 10)).astype(np.float32)
    bg = (np.dstack([gaussian_filter(med[..., c] * m, 70) for c in range(3)]) / np.maximum(gaussian_filter(m, 70), 1e-4)[..., None]).astype(np.float32)
    floor = poly_mask(FLOOR[name])

    def differs(f):
        ff = f.astype(np.float32)
        return (np.sqrt(((ff - bg) ** 2).sum(-1)) > 12) | ((ff.max(-1) - ff.min(-1)) > 14)

    def floor_ok(f):
        return ~floor | (f.astype(np.float32).mean(-1) < DARK)

    # static mask
    always = np.ones((H, W), bool)
    for f in frames:
        always &= differs(f)
    static = always & floor_ok(med)
    static = drop_small(fill_small(static, 2500), 400)

    # per-frame moving mask
    moving = []
    for f in frames:
        mv = differs(f) & ~static & floor_ok(f)
        moving.append(np.packbits(drop_small(mv, 300)))

    def mv_at(i):
        return np.unpackbits(moving[min(max(i, 0), n - 1)])[: H * W].reshape(H, W).astype(np.float32)

    def matte(i):
        # moving parts smoothed over time (1-2-1), then binarised again; union with the static mask
        mv = (mv_at(i - 1) + 2 * mv_at(i) + mv_at(i + 1)) / 4 >= 0.5
        b = binary_erosion(static | mv, iterations=1)
        return np.clip(gaussian_filter(b.astype(np.float32), 0.9) * 1.15, 0, 1)

    union = static.copy()
    for i in range(n):
        union |= mv_at(i) > 0
    ys, xs = np.nonzero(union)
    pad = 10
    x0, x1 = max(0, xs.min() - pad), min(W, xs.max() + pad)
    y0, y1 = max(0, ys.min() - pad), min(H, ys.max() + pad)

    out = ROOT / 'public/gcf/movekit' / name
    if KEYED:
        out.mkdir(parents=True, exist_ok=True)
        for old in out.glob('f*.webp'):
            old.unlink()
    yy = np.arange(H, dtype=np.float32)[:, None]
    bar = []
    for i, f in enumerate(frames):
        if KEYED:
            a = matte(i)
            col = f.astype(np.float32) * (0.45 + 0.55 * a)[..., None]  # darken the soft edge: no light halo
            Image.fromarray(np.dstack([col, a * 255]).astype(np.uint8)[y0:y1, x0:x1], 'RGBA').save(out / f'f{i:03d}.webp', quality=92, method=4)
        mv = mv_at(i)
        bar.append(float((mv * yy).sum() / max(mv.sum(), 1)))
    bar = np.array(bar)
    phase = (bar - bar.min()) / (bar.max() - bar.min())
    meta = {'source': f'assets/movekit/{src}', 'fps': 30, 'frames': n, 'crop': {'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0)},
            'phase': [round(float(p), 4) for p in phase]}
    if KEYED:
        (out / 'meta.json').write_text(json.dumps(meta))
    # card frames: the full original frame, the flat clip mirrored
    card = ROOT / 'public/gcf/movekit' / f'{name}-card'
    card.mkdir(parents=True, exist_ok=True)
    flip = 'hflip,' if name == 'bench-flat' else ''
    subprocess.run(['ffmpeg', '-v', 'quiet', '-y', '-i', str(ROOT / 'assets/movekit' / src), '-vf', f'{flip}scale=960:532:flags=lanczos', '-c:v', 'libwebp', '-quality', '88', '-start_number', '0', str(card / 'f%03d.webp')], check=True)
    meta.update(crop={'x': 0, 'y': 0, 'w': W, 'h': H}, mirrored=name == 'bench-flat', note='full frames (original background) for the card layout')
    (card / 'meta.json').write_text(json.dumps(meta))
    print(name, n, 'frames, crop', meta['crop'], flush=True)
