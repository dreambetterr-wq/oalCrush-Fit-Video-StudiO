#!/usr/bin/env python3
"""Background removal for "incline-stage-v1": the flat and incline clips WITH the shorts (assets/movekit/
bench-{flat,incline}-short.mp4, before any card, zoom, text or glow), cut out with rembg, model "isnet-general-use".

- one alpha per frame from rembg (bench, rack, bar and plates kept: they are part of the foreground)
- alpha smoothed over time (1-2-1 over 3 frames) where it changes little, so still edges don't flicker; where it
  changes a lot (the bar and arms moving) the frame's own alpha is kept, so nothing ghosts
- no white halo: edge colours are un-mixed from the light studio background (colour decontamination), then the
  alpha edge is pulled in by ~0.5 px
- mannequin brightened ~20 % (the red muscle, black shorts and lime hem keep their colours, just lighter)
- flat mirrored (head to the right), as in the other reels
Writes public/gcf/movekit/bench-{flat,incline}-stage/fNNN.webp (RGBA, 1936x1072) + meta.json (phase from the card meta).

    python3 scripts/gcf/stage/cutout-stage.py [flat|incline] [--test N]
"""
import io, json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage
from rembg import new_session, remove

ROOT = Path(__file__).resolve().parents[3]
W, H = 1936, 1072
BG = np.array([236, 236, 236], np.float32)  # the studio background
CLIPS = {
    'flat': dict(src='assets/movekit/bench-flat-short.mp4', out='bench-flat-stage', card='bench-flat-short-card', mirror=True),
    'incline': dict(src='assets/movekit/bench-incline-short.mp4', out='bench-incline-stage', card='bench-incline-short-card', mirror=False),
}


def frames(path):
    p = subprocess.Popen(['ffmpeg', '-v', 'quiet', '-i', str(ROOT / path), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3:
            break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    p.wait()


def run(name, c, test=None):
    sess = new_session('isnet-general-use')
    out = ROOT / 'public/gcf/movekit' / c['out']
    out.mkdir(parents=True, exist_ok=True)
    # pass 1: raw alphas (uint8, small) — the frames are re-read in pass 2
    alphas = []
    for i, f in enumerate(frames(c['src'])):
        if test and i >= test:
            break
        m = remove(Image.fromarray(f), session=sess, only_mask=True, post_process_mask=False)
        alphas.append(np.asarray(m.convert('L'), np.uint8))
        if i % 20 == 0:
            print(name, 'mask', i, flush=True)
    n = len(alphas)
    for i, f in enumerate(frames(c['src'])):
        if i >= n:
            break
        a = alphas[i].astype(np.float32) / 255
        avg = 0.5 * a + 0.25 * (alphas[max(0, i - 1)] / 255 + alphas[min(n - 1, i + 1)] / 255)
        a = np.where(np.abs(avg - a) < 0.25, avg, a)           # smooth only where the edge is still
        a = ndimage.grey_erosion(a, size=(2, 2)) * 0.5 + a * 0.5  # pull the edge in ~0.5 px
        a = np.clip((a - 0.04) / 0.96, 0, 1)
        rgb = f.astype(np.float32)
        # un-mix the light background from semi-transparent edge pixels (no white halo)
        ae = np.maximum(a, 0.05)[..., None]
        dec = (rgb - (1 - ae) * BG) / ae
        edge = ((a > 0.02) & (a < 0.98))[..., None]
        rgb = np.where(edge, np.clip(dec, 0, 255), rgb)
        rgb = np.clip(rgb * 1.2, 0, 255)                        # ~20 % brighter
        img = np.dstack([rgb, a * 255]).astype(np.uint8)
        if c['mirror']:
            img = img[:, ::-1]
        Image.fromarray(img, 'RGBA').save(out / f'f{i:03d}.webp', quality=92, method=4)
    meta = json.loads((ROOT / 'public/gcf/movekit' / c['card'] / 'meta.json').read_text())
    meta.update({'source': c['src'], 'cutout': 'rembg isnet-general-use', 'size': [W, H], 'mirrored': c['mirror'], 'frames': n})
    (out / 'meta.json').write_text(json.dumps(meta))
    print(name, n, 'frames ->', out.relative_to(ROOT))


if __name__ == '__main__':
    test = int(sys.argv[sys.argv.index('--test') + 1]) if '--test' in sys.argv else None
    for k in [a for a in sys.argv[1:] if a in CLIPS] or list(CLIPS):
        run(k, CLIPS[k], test)
