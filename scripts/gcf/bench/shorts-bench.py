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
- waist and hems are quadratic Bezier curves (wrapping the torso, bowed toward the knee), not ruler corners.
- lime #8CF24A trim, 3 px, along each hem curve, stopped at the leg silhouette and multiplied by the leg's
  shading (printed on the fabric).
- a soft dark crease where the thighs meet, fading toward the groin.
"""
import itertools, json, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]
W, H = 1936, 1072
LIME = np.array([0x8C, 0xF2, 0x4A], np.float32)

# Outlines: a point (x, y) is a corner; ('q', control, end) is a quadratic Bezier from the previous point to `end`,
# bent by `control` (a control point, not a corner). Waist and hems are curves; the top edge is cut by the body's own
# silhouette (it runs over the background).
CLIPS = {
    'flat': dict(
        src='assets/movekit/barbell-bench-press.mp4', out='assets/movekit/bench-flat-short.mp4',
        card='bench-flat-short-card', old_card='bench-flat-card', mirror=True, bar_down=70,
        # waist (bench side → top, bowed toward the chest), far thigh top edge, far hem (bowed toward the knee),
        # crotch, near hem (bowed toward the knee), near thigh outer edge
        poly=[(948, 602), ('q', (974, 534), (1046, 503)), (1100, 521), (1160, 535), (1212, 547),
              ('q', (1238, 598), (1226, 652)), (1180, 648), (1120, 641), (1108, 645), (1113, 704),
              ('q', (1060, 722), (1004, 688)), (996, 650), (978, 612)],
        hems=[((1212, 547), (1238, 598), (1226, 652)), ((1113, 704), (1060, 722), (1004, 688))],
        # where the thighs meet: from the crotch toward the groin, fading out
        crease=((1110, 642), (1102, 600), (1078, 566)),
    ),
    'incline': dict(
        src='assets/movekit/barbell-incline-bench-press.mp4', out='assets/movekit/bench-incline-short.mp4',
        card='bench-incline-short-card', old_card='bench-incline-card', mirror=False, bar_down=56,
        # the user's points: waist and hems as quadratic Beziers (middle point = control)
        poly=[(768, 508), ('q', (838, 530), (868, 604)), (850, 630), (820, 660), (770, 672), (728, 680),
              (706, 696), ('q', (655, 650), (650, 580)), (622, 606), ('q', (596, 585), (592, 555))],
        hems=[((706, 696), (655, 650), (650, 580)), ((622, 606), (596, 585), (592, 555))],
        crease=((636, 594), (684, 574), (736, 556)),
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


def qbez(p0, c, p1, n=32):
    t = np.linspace(0, 1, n)[:, None]
    return (1 - t) ** 2 * np.array(p0) + 2 * (1 - t) * t * np.array(c) + t ** 2 * np.array(p1)


def outline(poly):
    pts = []
    for it in poly:
        if isinstance(it, tuple) and it and it[0] == 'q':
            pts += [tuple(p) for p in qbez(pts[-1], it[1], it[2])[1:]]
        else:
            pts.append(it)
    return pts


def poly_mask(poly, ss=4):
    im = Image.new('L', (W * ss, H * ss), 0)
    ImageDraw.Draw(im).polygon([((x + SHIFT[0]) * ss, (y + SHIFT[1]) * ss) for x, y in outline(poly)], fill=255)
    m = np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255
    return ndimage.gaussian_filter(m, 0.6)  # soft ~1 px edge


def stroke(curves, width, ss=4, fade=False):
    """anti-aliased strokes along quadratic curves; with fade, the stroke fades out from start to end"""
    im = Image.new('L', (W * ss, H * ss), 0)
    d = ImageDraw.Draw(im)
    for p0, c, p1 in curves:
        pts = qbez(p0, c, p1, 48) + np.array(SHIFT)
        for i in range(len(pts) - 1):
            k = 1 - i / (len(pts) - 1) if fade else 1
            d.line([tuple(pts[i] * ss), tuple(pts[i + 1] * ss)], fill=int(255 * k), width=int(width * ss))
            if not fade:
                d.ellipse([*(pts[i] * ss - width * ss / 2), *(pts[i] * ss + width * ss / 2)], fill=255)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255


def lum(rgb):
    return rgb[..., 0] * 0.299 + rgb[..., 1] * 0.587 + rgb[..., 2] * 0.114


def process(name, c, cards=True):
    F = decode(c['src'])
    first = next(F)
    P = poly_mask(c['poly'])
    hem = stroke(c['hems'], 3)                                         # 3 px trim along each hem curve
    crease = ndimage.gaussian_filter(stroke([c['crease']], 7, fade=True), 3)
    ys, xs = np.nonzero(P > 0.001)
    y0, y1, x0, x1 = ys.min() - 30, ys.max() + 30, xs.min() - 30, xs.max() + 30
    out = ROOT / c['out']
    preview = '--preview' in sys.argv
    enc = None if preview else subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}',
                            '-r', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '12',
                            '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out)], stdin=subprocess.PIPE)
    # the body outline comes from frame 0 (bar up: nothing dark behind the hips) and is reused on every frame,
    # so a plate or upright passing behind the hips at bar-down is never painted
    L0 = lum(first[y0:y1, x0:x1].astype(np.float32))
    dark = np.clip((230 - ndimage.gaussian_filter(L0, 0.8)) / 22, 0, 1)
    m = ndimage.gaussian_filter(P[y0:y1, x0:x1] * dark, 0.7)
    # the trim stops exactly at the leg silhouette (a hard ramp, not the soft fabric one)
    sil = np.clip((222 - ndimage.gaussian_filter(L0, 0.6)) / 6, 0, 1)
    hm = hem[y0:y1, x0:x1] * sil
    cr = crease[y0:y1, x0:x1] * m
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
        fabric = fabric * (1 - 0.55 * np.clip(cr, 0, 1)[..., None])                     # soft dark crease where the thighs meet
        o = sub * (1 - m[..., None]) + fabric * m[..., None]
        # printed trim: the lime takes the leg's shading (its lightness relative to the leg's average)
        ls = ndimage.gaussian_filter(L, 1.5)
        shade = np.clip(ls / (float((ls * hm).sum() / (hm.sum() + 1e-4)) + 1e-4), 0.55, 1.15)[..., None] * 0.9
        o = o * (1 - hm[..., None]) + np.clip(LIME * shade, 0, 255) * hm[..., None]
        fr = frame.copy()
        fr[y0:y1, x0:x1] = np.clip(o + 0.5, 0, 255).astype(np.uint8)
        if preview:
            if n - 1 in (0, c['bar_down']):
                Image.fromarray(fr).save(ROOT / f'out/gcf/flat-incline-both/v2-shorts/preview-{name}-{n - 1}.png')
            if n - 1 >= c['bar_down']:
                return
            continue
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
