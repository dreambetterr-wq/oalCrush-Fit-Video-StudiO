#!/usr/bin/env python3
"""Charcoal fitted shorts with a thin lime hem line on the MoveKit bench mannequins.

Writes NEW clips next to the originals (never overwrites them):
  assets/movekit/bench-flat-short.mp4, assets/movekit/bench-incline-short.mp4  (same size, fps, frame count)
and, unless --no-cards, the card frames for the reel (flat mirrored, as before):
  public/gcf/movekit/bench-flat-short-card/, bench-incline-short-card/  (960x532 webp + meta.json, phase copied)

Method
- The hips and thighs do not move (block-matching the hip region against frame 0: 0 px shift on every frame), so one
  hand-drawn polygon per clip, waist to mid-thigh on both legs, is reused on every frame (SHIFT stays 0).
- mask = polygon (anti-aliased, 1 px soft edge) x "pixel darker than the light studio background"
  (no bar, hand or elbow passes in front of the hips in either clip: checked at bar-down).
- fabric = luminance blurred inside the mask (sigma 11 px) x 0.26 on average, its shading stretched 2.6x around
  that average: the folds and the curve of the thigh read, the muscle lines go.
- lime #8CF24A hem line (about 6 px in the source, ~2 px on the card) along each leg's hem, clipped to the body.
"""
import itertools, json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]
W, H = 1936, 1072
LIME = np.array([0x8C, 0xF2, 0x4A], np.float32)

CLIPS = {
    'flat': dict(
        src='assets/movekit/barbell-bench-press.mp4', out='assets/movekit/bench-flat-short.mp4',
        card='bench-flat-short-card', old_card='bench-flat-card', mirror=True,
        # waist (bench side → top), far thigh top edge, far hem, crotch, near hem, near thigh outer edge
        poly=[(948, 602), (1000, 548), (1046, 503), (1100, 521), (1160, 535), (1212, 547),
              (1226, 652), (1180, 648), (1120, 641), (1108, 645), (1113, 704),
              (1004, 688), (996, 650), (978, 612)],
        hems=[[(1212, 547), (1226, 652)], [(1113, 704), (1004, 688)]],
    ),
    'incline': dict(
        src='assets/movekit/barbell-incline-bench-press.mp4', out='assets/movekit/bench-incline-short.mp4',
        card='bench-incline-short-card', old_card='bench-incline-card', mirror=False,
        # the user's starting points, checked against the clip
        poly=[(768, 508), (838, 530), (868, 604), (850, 630), (820, 660), (770, 672), (728, 680),
              (706, 696), (650, 580), (622, 606), (592, 555)],
        hems=[[(706, 696), (650, 580)], [(622, 606), (592, 555)]],
    ),
}
SHIFT = (0, 0)  # measured hip motion: 0 px on both clips (threshold 2 px)


def decode(path):
    """frames one at a time (a whole clip in memory is ~1.2 GB)"""
    p = subprocess.Popen(['ffmpeg', '-v', 'quiet', '-i', str(ROOT / path), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'],
                         stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3:
            break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
    p.wait()


def poly_mask(poly, ss=4):
    im = Image.new('L', (W * ss, H * ss), 0)
    ImageDraw.Draw(im).polygon([((x + SHIFT[0]) * ss, (y + SHIFT[1]) * ss) for x, y in poly], fill=255)
    m = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255
    return ndimage.gaussian_filter(m, 0.6)  # soft ~1 px edge


def hem_mask(hems, width=6, ss=4):
    im = Image.new('L', (W * ss, H * ss), 0)
    d = ImageDraw.Draw(im)
    for seg in hems:
        d.line([((x + SHIFT[0]) * ss, (y + SHIFT[1]) * ss) for x, y in seg], fill=255, width=width * ss)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255


def lum(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def process(name, c, cards=True):
    F = decode(c['src'])
    first = next(F)
    P = poly_mask(c['poly'])
    hem = hem_mask(c['hems'])
    ys, xs = np.nonzero(P > 0.001)
    y0, y1, x0, x1 = ys.min() - 30, ys.max() + 30, xs.min() - 30, xs.max() + 30
    out = ROOT / c['out']
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                            '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '12',
                            '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out)], stdin=subprocess.PIPE)
    # the body outline comes from frame 0 (bar up: nothing dark behind the hips) and is reused on every frame,
    # so a plate or upright passing behind the hips at bar-down is never painted
    L0 = lum(first[y0:y1, x0:x1].astype(np.float32))
    dark = np.clip((230 - ndimage.gaussian_filter(L0, 0.8)) / 22, 0, 1)
    m = ndimage.gaussian_filter(P[y0:y1, x0:x1] * dark, 0.7)
    hm = hem[y0:y1, x0:x1] * dark
    n = 0
    for frame in itertools.chain([first], F):
        n += 1
        f = frame.astype(np.float32)
        sub = f[y0:y1, x0:x1]
        L = lum(sub)
        # fabric: blurred luminance inside the mask (normalised convolution), x 0.26
        num = ndimage.gaussian_filter(L * m, 11)
        den = ndimage.gaussian_filter(m, 11) + 1e-4
        lb = num / den
        mu = float((lb * m).sum() / (m.sum() + 1e-4))
        # x 0.26 on average; the large-scale shading (folds, the curve of the thigh) is stretched 2.6x around that
        # average so the fabric reads as cloth, not a flat sticker; the 11 px blur still removes the muscle lines
        v = np.clip(0.26 * (mu + 2.6 * (lb - mu)), 14, 120)
        fabric = np.stack([v * 0.97, v * 0.99, v * 1.06], -1)       # charcoal, a touch cool
        o = sub * (1 - m[..., None]) + fabric * m[..., None]
        shade = np.clip(0.75 + 0.45 * (L / 200), 0.75, 1.1)[..., None]
        o = o * (1 - hm[..., None]) + np.clip(LIME * shade, 0, 255) * hm[..., None]
        fr = frame.copy()
        fr[y0:y1, x0:x1] = np.clip(o + 0.5, 0, 255).astype(np.uint8)
        enc.stdin.write(fr.tobytes())
    enc.stdin.close()
    enc.wait()
    print(name, n, 'frames ->', out.relative_to(ROOT))
    if cards:
        d = ROOT / 'public/gcf/movekit' / c['card']
        d.mkdir(parents=True, exist_ok=True)
        for p in d.glob('f*.webp'):
            p.unlink()
        vf = ('hflip,' if c['mirror'] else '') + 'scale=960:532'
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(out), '-vf', vf, '-c:v', 'libwebp', '-quality', '88',
                        '-start_number', '0', str(d / 'f%03d.webp')], check=True)
        meta = json.loads((ROOT / 'public/gcf/movekit' / c['old_card'] / 'meta.json').read_text())
        meta['source'] = c['out']
        (d / 'meta.json').write_text(json.dumps(meta))
        print('  cards ->', d.relative_to(ROOT), len(list(d.glob('f*.webp'))))


if __name__ == '__main__':
    which = [a for a in sys.argv[1:] if not a.startswith('--')] or list(CLIPS)
    for k in which:
        process(k, CLIPS[k], cards='--no-cards' not in sys.argv)
