"""
Painted parts of the leg extension reel (no photos, no third-party art).

    python scripts/build-leg-extension-art.py      # needs numpy + pillow + scipy

Everything is painted in screen units around the hip (x to the front, y down),
so the light always comes from above. Writes public/textures/legext/*.webp and
src/reels/leg-extension/art.json (boxes, attachments, lengths).
"""
import json
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur, map_coordinates

OUT = Path('public/textures/legext')
C = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (0, 2, 4)], 'f4')
L = np.array([-0.30, -0.66, 0.66]); L /= np.linalg.norm(L)
H = L + np.array([0, 0, 1]); H /= np.linalg.norm(H)
LEANS = [0, -50]      # 90 and 140 degrees between trunk and thigh
N, FLEX = 23, 110     # knee angles on each muscle sheet, 0 = straight


def step(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def noise(seed, h, w, sy, sx):
    n = blur(np.random.default_rng(seed).standard_normal((h, w)).astype('f4'), (sy, sx), mode='wrap')
    return (n - n.mean()) / n.std()


def ramp(k, stops):
    k = np.clip(k, 0, 1)
    return np.dstack([np.interp(k, [s for s, _ in stops], [C(c)[i] for _, c in stops]) for i in range(3)]).astype('f4')


def light(z, gloss):
    gy, gx = np.gradient(z)
    inv = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    return np.clip((-gx * L[0] - gy * L[1] + L[2]) * inv, 0, 1), np.clip((-gx * H[0] - gy * H[1] + H[2]) * inv, 0, 1) ** gloss, np.clip(gy * inv, 0, 1) ** 2


def save(name, rgb, a):
    Image.fromarray((np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)]) * 255 + .5).astype('u1'), 'RGBA').save(OUT / f'{name}.webp', quality=93, method=4)


# ── skeleton ──────────────────────────────────────────────────────────
def trunk(i, f, u):
    """point of the pelvis or the back (front, up from the hip) on the screen"""
    a = np.radians(LEANS[i])
    return np.array([f * np.cos(a) + u * np.sin(a), f * np.sin(a) - u * np.cos(a)])


ORIGIN = (24, 33)


def patella(flex):
    """the kneecap slides round the end of the femur as the knee bends"""
    d = -26 + 0.66 * flex
    a = np.radians(d)
    return 186 + 24.5 * np.sin(a), -1 - 24.5 * np.cos(a), d


def line(kind, i, flex):
    px, py, d = patella(flex)
    a = np.radians(d)
    e = np.array([px - 11 * np.cos(a), py - 11 * np.sin(a)])
    bent = flex / FLEX
    if kind == 'rf':
        o = trunk(i, *ORIGIN)
        c = (o + e) / 2 + [0, -5]
    else:
        o = np.array([10., 2.])
        e = e + [0, 5]
        c = (o + e) / 2 + [6, 24]
    return o, c, e, bent


# ── muscles ───────────────────────────────────────────────────────────
K = 3
MBOX = {'rf': (-26, -78, 226, 18), 'vl': (-14, -48, 226, 48)}


def muscle(kind, i, flex, K=2 * K, shape=None):
    """returns colour, sharp alpha, soft alpha, shadow"""
    g = shape or {}
    o, c, e, bent = g['line'] if g else line(kind, i, flex)
    x0, y0, x1, y1 = g['box'] if g else MBOX[kind]
    w, h = (x1 - x0) * K, (y1 - y0) * K
    Y, X = np.mgrid[0:h, 0:w].astype('f8')
    X, Y = X / K + x0, Y / K + y0
    ch = e - o
    ln = np.hypot(*ch)
    t = ((X - o[0]) * ch[0] + (Y - o[1]) * ch[1]) / ln ** 2
    B = lambda t: [(1 - t) ** 2 * o[m] + 2 * t * (1 - t) * c[m] + t * t * e[m] for m in (0, 1)]
    D = lambda t: [2 * (1 - t) * (c[m] - o[m]) + 2 * t * (e[m] - c[m]) for m in (0, 1)]
    for _ in range(4):
        b, d = B(t), D(t)
        t = np.clip(t - ((b[0] - X) * d[0] + (b[1] - Y) * d[1]) / (d[0] ** 2 + d[1] ** 2), -0.05, 1.05)
    b, d = B(t), D(t)
    nn = np.hypot(*d)
    dist = ((X - b[0]) * d[1] - (Y - b[1]) * d[0]) / nn   # up = positive
    along = np.maximum(np.maximum(-t, t - 1), 0) * ln
    # the belly: short and thick when the knee is straight, long and slim when it is bent
    if kind == 'rf':
        b0, b1 = 0.02 + 0.045 * (1 - bent), 0.93 - 0.10 * (1 - bent)
        W = (19 - 4.6 * bent) * (165 / ln) ** 0.35
        peak, ten0, ten1 = 0.94, 2.6, 4.2
    else:
        b0, b1 = -0.03, 0.97 - 0.07 * (1 - bent)
        W = 22.5 - 4.5 * bent
        peak, ten0, ten1 = 0.92, 2.0, 2.6
    if g:
        b0, b1, W, peak, ten0, ten1 = g['belly']
    s = np.clip((t - b0) / (b1 - b0), 0, 1)
    bell = np.sin(np.pi * s ** peak) ** 1.12
    half = ten0 + (ten1 - ten0) * np.clip(t, 0, 1) + (W - 2) * bell
    v = dist / half
    r = np.abs(v)
    # fibres sit on a round body: they crowd toward the edges
    ang = np.arcsin(np.clip(v, -1, 1)) / (np.pi / 2)
    nh, nw = 300, 900
    at = lambda sd, sy, sx, g=1: map_coordinates(noise(sd, nh, nw, sy, sx), [np.clip((ang * g + 1) / 2, 0, 1) * (nh - 1), np.clip(t, 0, 1) * (nw - 1)], order=1, mode='nearest')
    skew = g.get('skew', 0.0 if kind == 'rf' else 0.34)
    q = ang + skew * (t - 0.5) * np.sqrt(np.clip(1 - v * v, 0, 1)) + 0.035 * at(1, 26, 90) + 0.012 * at(2, 9, 40)
    wave = lambda n, ph=0.: np.abs(np.sin(np.pi * (q * n / 2 + ph)))
    bundle, strand, fine = wave(7, .3) ** 0.42, wave(25, .1) ** 0.6, wave(64) ** 0.8
    dome = np.sqrt(np.clip(1 - r ** 2.1, 0, 1))
    belly = step(0.0, 0.45, bell)
    z = (dome * half * 0.98 + (bundle * 2.3 * (0.35 + 0.65 * belly) + strand * 0.75 + fine * 0.28) * np.clip(half / 15, 0.25, 1.1) * dome ** 0.5) * K
    dif, spec, under = light(blur(z, 1.1), 46)
    wide, _, _ = light(blur(dome * half * K, 6), 10)
    groove = (1 - step(0.25, 0.80, bundle)) * (0.35 + 0.65 * belly)
    tone = 0.40 * dif + 0.60 * wide ** 1.25
    flesh = ramp(tone, [(0, '24040A'), (.22, '5A0B12'), (.45, 'A8181D'), (.66, 'DB3A33'), (.84, 'F4695A'), (1, 'FFA592')])
    flesh *= (1 + 0.07 * at(3, 2, 60) + 0.05 * at(4, 14, 40))[..., None]
    flesh *= (1 - 0.62 * groove - 0.16 * (1 - step(0.2, 0.75, strand)))[..., None]
    sinew = ramp(0.25 + 0.75 * tone, [(0, '4B3A30'), (.5, 'BBA68C'), (.8, 'EBDDC4'), (1, 'FFF8E8')]) * (0.80 + 0.20 * strand)[..., None]
    # tendon runs into the flesh in uneven tongues
    j = 0.030 * at(5, 3, 26) + 0.016 * at(6, 1.4, 30)
    edge0 = 0.105 if kind == 'rf' else 0.05
    edge1 = (0.845 - 0.07 * (1 - bent)) if kind == 'rf' else 0.87
    if g:
        edge0, edge1 = g['tendon']
    ten = np.maximum(1 - step(edge0 - 0.05, edge0 + 0.055, t + j + 0.05 * (1 - r)), step(edge1 - 0.075, edge1 + 0.06, t + j - 0.055 * (1 - r)))
    rgb = flesh + (sinew - flesh) * (ten * 0.93)[..., None]
    wet = spec * (0.55 + 0.45 * step(-0.6, 1.2, at(7, 8, 24)))
    rgb += wet[..., None] * np.array([1, .90, .84]) * (0.46 * (1 - 0.5 * ten))[..., None]
    rgb += under[..., None] * C('5E1A1C') * 0.16
    rgb *= (1 - 0.55 * step(0.80, 1.0, r))[..., None]
    aa = np.clip((half - np.abs(dist)) * K * 0.8 + 0.5, 0, 1) * step(-0.004, 0.028, t) * (1 - step(0.968, 1.004, t))
    fade = step(0.0, 0.07, t) * (1 - step(0.90, 0.985, t))
    soft = blur(aa * (1 - step(0.72, 1.02, r)) * fade, 4.4)
    return rgb, aa, soft


def cell(job):
    kind, i, m = job
    rgb, aa, soft = muscle(kind, i, FLEX * m / (N - 1))
    half = lambda q: (q[::2, ::2] + q[1::2, ::2] + q[::2, 1::2] + q[1::2, 1::2]) / 4   # painted at twice the size
    rgb, aa, soft = half(rgb), half(aa), half(soft)
    # colour carried past the edge, so that the soft version has no dark rim
    f = lambda im, al: np.dstack([im, al])
    shadow = np.roll(blur(aa, 11), 15, 0) * 0.62 * (1 - aa)
    tot = aa + shadow
    sharp = f(rgb * (aa / np.maximum(tot, 1e-4))[..., None], tot)
    halo = (blur(soft, 30) * 0.55 + blur(soft, 12) * 0.30).clip(0, 1)
    tot2 = soft + halo * (1 - soft)
    lit = np.clip(rgb * 1.10 + C('FF2A2A') * 0.05, 0, 1)
    glow = f((lit * soft[..., None] + C('FF3030') * (halo * (1 - soft))[..., None]) / np.maximum(tot2, 1e-4)[..., None], tot2)
    return kind, i, m, sharp.astype('f4'), glow.astype('f4')


# ── bones ─────────────────────────────────────────────────────────────
def path(d, n=16):
    """closed outline(s) of an svg path made of M, C and Z"""
    out = []
    for sub in d.split('Z'):
        v = [float(a) for a in re.findall(r'-?\d+\.?\d*', sub)]
        if not v:
            continue
        p = np.array(v).reshape(-1, 2)
        pts, cur = [], p[0]
        for a, b, c in zip(p[1::3], p[2::3], p[3::3]):
            t = np.linspace(0, 1, n, endpoint=False)[:, None]
            pts.append((1 - t) ** 3 * cur + 3 * t * (1 - t) ** 2 * a + 3 * t * t * (1 - t) * b + t ** 3 * c)
            cur = c
        out.append(np.concatenate(pts))
    return out


def spline(p, n=14):
    """closed Catmull-Rom through the points"""
    p = np.array(p, 'f8'); m = len(p); out = []
    for i in range(m):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % m], p[(i + 2) % m]
        t = np.linspace(0, 1, n, endpoint=False)[:, None]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.concatenate(out)


def mask(outlines, box, k):
    x0, y0, x1, y1 = box
    w, h = int((x1 - x0) * k), int((y1 - y0) * k)
    im = Image.new('L', (w * 3, h * 3))
    for n, o in enumerate(outlines):
        ImageDraw.Draw(im).polygon([((x - x0) * k * 3, (y - y0) * k * 3) for x, y in o], fill=0 if n else 255)
    return np.asarray(im.resize((w, h), Image.BOX), 'f4') / 255


FEMUR = 'M6 -12 C-4 -16 -13 -8 -12 2 C-13 6 -17 6 -23 7 C-31 9 -32 20 -28 30 C-24 40 -17 46 -15 60 C-12 92 -10 124 -13 148 C-15 162 -24 170 -25 184 C-26 200 -14 210 2 208 C18 207 27 197 24 183 C22 170 10 162 8 148 C4 120 2 92 1 62 C1 44 6 30 8 18 C16 12 16 -6 6 -12 Z'
PELVIS = 'M19 23 C20 27 25 28 25 33 C25 38 21 41 24 47 C27 53 40 56 39 65 C38 86 12 99 -14 94 C-38 89 -52 72 -48 56 C-46 47 -36 46 -35 36 C-34 24 -24 20 -25 8 C-26 -4 -37 -8 -39 -20 C-41 -38 -31 -52 -17 -50 C-4 -48 2 -40 13 -36 C24 -32 38 -28 38 -16 C37 -6 25 -6 21 3 C18 10 17 17 19 23 Z M-14 -22 C-20 -28 -20 -38 -12 -38 C-2 -38 12 -30 12 -24 C10 -17 -6 -15 -14 -22 Z'
PATELLA = 'M-6 -13 C2 -17 9 -10 10 0 C10 9 4 16 -2 15 C-7 12 -9 -6 -6 -13 Z'
KB = 5
BONE = [(0, '2E2118'), (.3, '7A6248'), (.55, 'C6AE88'), (.78, 'EEDFC0'), (1, 'FFF9EA')]


def bone(a, R, seed, extra=None, dark=None):
    """inflated, grained and lit; extra = height added in px, dark = 0..1 shade"""
    h, w = a.shape
    R *= KB
    d = np.minimum(edt(a > 0.5), R) / R
    z = blur(np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * R, R * 0.16 + 1)
    if extra is not None:
        z = z + extra
    z = z + (noise(seed, h, w, 13, 19) * 0.30 + noise(seed + 1, h, w, 2.4, 3.2) * 0.10)
    dif, spec, under = light(z, 24)
    col = ramp(dif * 1.06, BONE) * (1 + 0.035 * noise(seed + 2, h, w, 9, 26) - 0.05 * step(1.5, 2.6, noise(seed + 3, h, w, 2, 2)))[..., None]
    col += spec[..., None] * 0.20 + under[..., None] * C('6F8A6A') * 0.16
    col *= (0.66 + 0.34 * step(0, 0.5, d))[..., None]
    if dark is not None:
        col *= (1 - dark)[..., None]
    return col


def bones():
    info = {}
    box = (-26, -34, 216, 40)
    p = [np.stack([o[:, 1], -o[:, 0]], 1) for o in path(FEMUR)]
    a = mask(p, box, KB)
    save('femur', bone(a, 12, 20), a); info['femur'] = box
    # the same bone as a solid: middle and half height at every x
    cols = np.nonzero(a.max(0) > 0.5)[0]
    prof = []
    for c in np.unique(np.linspace(cols[0], cols[-1], 110).astype(int)):
        ys = np.nonzero(a[:, c] > 0.5)[0]
        prof.append([round(float(v), 2) for v in (c / KB + box[0], (ys[0] + ys[-1] + 1) / 2 / KB + box[1], (ys[-1] - ys[0] + 1) / 2 / KB)])
    (OUT / 'femur.json').write_text(json.dumps(prof))
    box = (-20, -20, 20, 20)
    a = mask([np.stack([o[:, 1], -o[:, 0]], 1) for o in path(PATELLA)], box, KB)
    save('patella', bone(a, 8, 30), a); info['patella'] = box
    for i in (0, 1):
        box = (-96, -104, 62, 62)
        p = [np.array([trunk(i, *q) for q in o]) for o in path(PELVIS)]
        a = mask(p, box, KB)
        h, w = a.shape
        Y, X = np.mgrid[0:h, 0:w] / KB
        X, Y = X + box[0], Y + box[1]
        g = lambda f, u, sf, su, al=0: (lambda c, t: np.exp(-(((X - c[0]) * np.cos(t) + (Y - c[1]) * np.sin(t)) / sf) ** 2 - ((-(X - c[0]) * np.sin(t) + (Y - c[1]) * np.cos(t)) / su) ** 2))(trunk(i, f, u), np.radians(LEANS[i] + al))
        # shallow wing with a thick crest, a ridge above the socket, the rim of the socket
        rr = np.hypot(X, Y)
        rim = np.exp(-((rr - 21) / 3.4) ** 2)
        extra = KB * (-9 * g(-6, 62, 24, 17) + 4.5 * g(-2, 31, 13, 9) + 6.5 * rim + 2.5 * g(23, 36, 7, 9) - 3 * g(-30, 52, 7, 10))
        dark = 0.5 * np.exp(-(rr / 20) ** 6)
        col = bone(a, 9, 40 + 10 * i, extra, dark)
        # head of the femur in the socket
        ball = np.clip((16.6 - rr) * KB * 0.8 + .5, 0, 1)
        zb = np.sqrt(np.clip(17 ** 2 - rr ** 2, 0, None)) * KB + noise(70, h, w, 10, 10) * 0.5
        dif, spec, _ = light(blur(zb, 1.5), 22)
        cb = ramp(dif, BONE) + spec[..., None] * 0.28
        cb *= (1 - 0.55 * step(12.5, 17, rr))[..., None]
        col = col * (1 - ball[..., None]) + cb * ball[..., None]
        save(f'pelvis-{i}', col, np.maximum(a, ball)); info[f'pelvis-{i}'] = box
    return info


# ── upholstery ────────────────────────────────────────────────────────
KP = 4
LEATHER = [(0, '040505'), (.3, '0F1311'), (.55, '222926'), (.8, '4A544E'), (1, 'A3AFA8')]


def pad(name, outline, box, axis, ribs=(), seed=1):
    """padded leather: round edges, piping, a double row of stitches, pulled ribs"""
    a = mask([spline(outline)], box, KP)
    h, w = a.shape
    Y, X = np.mgrid[0:h, 0:w] / KP
    X, Y = X + box[0], Y + box[1]
    d = edt(a > 0.5) / KP
    R = 17
    q = np.minimum(d, R) / R
    z = blur(np.sqrt(np.clip(1 - (1 - q) ** 2, 0, 1)) * R * 0.95, 1.5)
    s = X * axis[0] + Y * axis[1]
    c = -X * axis[1] + Y * axis[0]
    seam = np.exp(-((d - 11) / 0.75) ** 2)
    z -= 1.5 * seam + 0.5 * np.exp(-((d - 11) / 3) ** 2)
    z += 1.1 * np.exp(-((d - 2.4) / 1.3) ** 2) - 0.9 * np.exp(-((d - 4.6) / 0.8) ** 2)
    for r in ribs:
        z -= (1.7 * np.exp(-((s - r) / 0.9) ** 2) + 1.5 * np.exp(-((s - r) / 5) ** 2)) * step(9, 12, d)
    z += 0.22 * noise(seed, h, w, 16, 16) + 0.030 * noise(seed + 1, h, w, 1.5, 1.5) + 0.07 * noise(seed + 2, h, w, 6, 22)
    dif, spec, under = light(z * KP * 0.8, 16)
    col = ramp(dif * 0.98, LEATHER) + spec[..., None] * C('C9D6CE') * 0.20 + under[..., None] * C('1F6B45') * 0.30
    # thread
    on = step(0.30, 0.42, np.abs(((s + c * 0.9) / 5.4) % 1 - 0.5))
    for off in (8.9, 13.1):
        col += (np.exp(-((d - off) / 0.55) ** 2) * (1 - on))[..., None] * C('AEB9B2') * 0.62
    for r in ribs:
        for off in (-2.1, 2.1):
            tk = np.exp(-((s - r - off) / 0.5) ** 2) * step(12, 14, d) * (1 - step(0.30, 0.42, np.abs((c / 5.4) % 1 - 0.5)))
            col += tk[..., None] * C('AEB9B2') * 0.50
    save(name, col, a)
    return box


def pads():
    info = {}
    front = [(-4, -45), (22, -50), (52, -46), (84, -36), (120, -42), (158, -52), (196, -48), (226, -38), (250, -28), (264, -32)]
    back = [(271, -50), (271, -82), (260, -97), (190, -100), (110, -100), (40, -100), (6, -97), (-4, -86), (-7, -62)]
    head = [(281, -42), (293, -32), (320, -27), (350, -26), (364, -34), (368, -52), (362, -74), (345, -82), (310, -83), (288, -80), (279, -66)]
    for i in (0, 1):
        ax = trunk(i, 0, 1)
        for name, o in (('back', front + back), ('head', head)):
            p = np.array([trunk(i, f, u) for u, f in o])
            lo, hi = np.floor(p.min(0) - 6), np.ceil(p.max(0) + 6)
            info[f'{name}-{i}'] = pad(f'{name}-{i}', p, (*lo.tolist(), *hi.tolist()), ax, (88, 176) if name == 'back' else (), 3 + i)
    seat = [(-46, 54), (-20, 49), (20, 50), (60, 52), (100, 47), (130, 44), (146, 52), (149, 70), (140, 88), (118, 97), (60, 99), (0, 99), (-34, 98), (-47, 88), (-50, 70)]
    info['seat'] = pad('seat', seat, (-58, 38, 158, 106), (1, 0), (16, 82), 9)
    return info


# ── the thigh from above ──────────────────────────────────────────────
# hip at the top, kneecap at the bottom; side -1: the outer side is on the left
KT, NT = 6, 10
TOP = {'rf': (-26, -12, 28, 192), 'vl': (-62, 2, 12, 196), 'vm': (-4, 46, 52, 200)}


def top_shape(m, side, p):
    """p = 0 relaxed, long and slim .. 1 contracted, short and thick"""
    f = lambda *q: np.array([-side * q[0], q[1]], 'f8')
    if m == 'rf':
        g = {'line': (f(-7, -6), f(2, 88), f(1, 184), 0), 'belly': (0.0 + 0.03 * p, 0.97 - 0.07 * p, 15.6 + 3.0 * p, 0.90, 3.0, 6.0), 'skew': 0, 'tendon': (0.075 + 0.02 * p, 0.83 - 0.05 * p)}
    elif m == 'vl':
        g = {'line': (f(-27, 8), f(-50, 104), f(-6, 189), 0), 'belly': (-0.04 + 0.02 * p, 0.97 - 0.05 * p, 19.5 + 2.8 * p, 0.95, 2.4, 4.0), 'skew': 0.55 * side, 'tendon': (0.03, 0.84 - 0.03 * p)}
    else:
        g = {'line': (f(13, 54), f(41, 134), f(8, 193), 0), 'belly': (-0.02 + 0.03 * p, 1.02 - 0.03 * p, 16.5 + 2.6 * p, 1.55, 2.0, 3.6), 'skew': -0.60 * side, 'tendon': (0.04, 0.88 - 0.02 * p)}
    x0, y0, x1, y1 = TOP[m]
    g['box'] = (x0, y0, x1, y1) if side < 0 else (-x1, y0, -x0, y1)
    return g


def top_cell(job):
    m, side, n = job
    g = top_shape(m, side, n / (NT - 1))
    rgb, aa, _ = muscle(m, 0, 0, 2 * KT, g)
    h = lambda q: (q[::2, ::2] + q[1::2, ::2] + q[::2, 1::2] + q[1::2, 1::2]) / 4
    rgb, aa = h(rgb), h(aa)
    sh = np.roll(blur(aa, 14), (10, 6), (0, 1)) * 0.75 * (1 - aa)
    tot = aa + sh
    return m, side, n, np.dstack([rgb * (aa / np.maximum(tot, 1e-4))[..., None], tot]).astype('f4'), g['box']


GLASS = (-72, -44, 72, 250)


def top_glass():
    """the leg as clear glass, brightest along its edge"""
    out = [(-46, -70), (-50, -36), (-56, 0), (-60, 46), (-57, 92), (-48, 140), (-36, 176), (-31, 200), (-32, 224), (-31, 270), (29, 270), (30, 224), (31, 200), (37, 176), (50, 130), (59, 80), (64, 30), (68, -10), (66, -40), (60, -70)]
    a = mask([spline(out)], GLASS, 5)
    h, w = a.shape
    Y, X = np.mgrid[0:h, 0:w] / 5
    X, Y = X + GLASS[0], Y + GLASS[1]
    d = edt(a > 0.5) / 5
    rim = np.exp(-d / 5.0)
    line = np.exp(-((d - 0.5) / 0.6) ** 2)
    shine = np.exp(-((d - 9) / 3.5) ** 2) * (X < 0) * step(20, 70, Y) * (1 - step(120, 170, Y))
    col = ramp(np.clip(0.15 + rim * 0.75 + line * 0.3, 0, 1), [(0, '1B4A37'), (.5, '4E8A72'), (.8, '86BDA6'), (1, 'C4EBDA')])
    al = np.clip(0.34 + 0.50 * rim + 0.35 * line + 0.10 * shine, 0, 1) * a
    save('top-glass', col, al * step(-42, -22, Y) * (1 - step(222, 247, Y)))


def top_bones():
    """pelvis, thigh bone and shin from the front"""
    global KB
    KB = 8
    h, w = (GLASS[3] - GLASS[1]) * KB, (GLASS[2] - GLASS[0]) * KB
    Y = np.mgrid[0:h, 0:w][0] / KB + GLASS[1]
    pel = [(-24, -80), (-25, -40), (-21, -18), (-13, -4), (-6, 3), (2, 8), (9, 16), (17, 25), (27, 31), (40, 36), (50, 42), (57, 41), (60, 34), (56, 27), (46, 22), (38, 16), (35, 8), (41, -2), (48, -14), (52, -30), (50, -80)]
    fem = [(-28, 14), (-25, 6), (-18, 6), (-12, 13), (-4, 14), (6, 8), (14, 0), (24, 0), (29, 8), (26, 17), (17, 20), (6, 25), (-1, 33), (-4, 48), (-3, 90), (-1, 130), (4, 156), (15, 172), (22, 184), (19, 198), (9, 203), (0, 197), (-9, 203), (-19, 198), (-22, 185), (-15, 172), (-11, 156), (-13, 130), (-17, 90), (-19, 48), (-25, 30)]
    tib = [(-21, 210), (-12, 207), (0, 209), (12, 207), (21, 210), (22, 219), (14, 230), (10, 242), (9, 280), (-9, 280), (-10, 242), (-14, 230), (-22, 219)]
    col, al = np.zeros((h, w, 3)), np.zeros((h, w))
    for pts, r, seed in ((pel, 13, 70), (tib, 10, 71), (fem, 9, 72)):
        m = mask([spline(pts)], GLASS, KB)
        sh = np.roll(blur(m, 12), (10, 6), (0, 1)) * 0.6 * (1 - m)
        b = bone(m, r, seed) * C("D8D6CC") * 0.86
        col = col * (1 - sh)[..., None]
        al = al + sh * (1 - al)
        col = col * (1 - m)[..., None] + b * m[..., None]
        al = al * (1 - m) + m
    save('top-bones', col, al * step(-42, -20, Y) * (1 - step(222, 246, Y)))
    # kneecap and its ligament, in front of everything
    box = (-20, 168, 20, 232)
    hh, ww = (box[3] - box[1]) * 10, (box[2] - box[0]) * 10
    yy, xx = np.mgrid[0:hh, 0:ww] / 10
    xx, yy = xx + box[0], yy + box[1]
    lig = mask([spline([(-7, 194), (-5.5, 208), (-4, 224), (4, 224), (5.5, 208), (7, 194)])], box, 10)
    zz = np.sqrt(np.clip(1 - (xx / 7.4) ** 2, 0, 1)) * 26 + 2.2 * np.abs(np.sin(xx * 3.1 + 0.3 * noise(92, hh, ww, 60, 6)))
    dl, sl, _ = light(zz, 30)
    cl = ramp(0.2 + 0.72 * dl, [(0, '4B3A30'), (.5, 'BBA68C'), (.8, 'EBDDC4'), (1, 'FFF8E8')]) + sl[..., None] * 0.2
    cap = mask([spline([(-12.5, 184), (-8, 177), (0, 175), (9, 177), (13, 184), (12, 193), (6, 201), (0, 204.5), (-6, 201), (-12, 193)])], box, 10)
    KB = 10
    cb = bone(cap, 11, 95)
    sh = np.roll(blur(cap, 9), 10, 0) * 0.6
    col = cl * (1 - sh)[..., None]
    save('top-knee', col * (1 - cap[..., None]) + cb * cap[..., None], np.maximum(cap, lig * (1 - step(212, 223, yy))))


def top_view():
    """everything for the view from above; both thighs use the same drawing"""
    with ProcessPoolExecutor(4) as ex:
        b = [ex.submit(top_glass), ex.submit(top_bones)]
        cells = list(ex.map(top_cell, [(m, -1, n) for m in TOP for n in range(NT)], chunksize=2))
        [q.result() for q in b]
    for m in TOP:
        mine = [c for c in cells if c[0] == m]
        sh = np.concatenate([np.concatenate([c[3] for c in mine[k:k + 5]], 1) for k in (0, 5)], 0)
        save(f'top-{m}', sh[..., :3], sh[..., 3])
        a = np.pad(mine[NT // 2][3][..., 3], 20 * KT)[::4, ::4]   # light around the muscle
        a = np.where(a > 0.9, 1, 0).astype('f4')
        save(f'top-{m}-halo', np.broadcast_to(C('FF5A2E'), (*a.shape, 3)), blur(a, 9) * 0.55 + blur(a, 4) * 0.35)


def skin():
    """surface of the rectus femoris unrolled for the 3D view: along x, once around y (seamless).
    red = height, green = groove, blue = where the tendon starts to run in"""
    h, w = 1536, 2048
    Y, X = np.mgrid[0:h, 0:w].astype('f8')
    t, q = X / w, (Y / h - 0.5) * 4          # q = 1 is a quarter turn, as in muscle()
    q = q + 0.035 * noise(81, h, w, 70, 200) + 0.012 * noise(82, h, w, 24, 90)
    wave = lambda n, ph=0.: np.abs(np.sin(np.pi * (q * n / 2 + ph)))
    bundle, strand, fine = wave(7, .3) ** 0.42, wave(25, .1) ** 0.6, wave(64) ** 0.8
    z = bundle * 2.3 + strand * 0.75 + fine * 0.28
    tongue = 0.030 * noise(83, h, w, 9, 60) + 0.016 * noise(84, h, w, 4, 70)
    save('rf-skin', np.dstack([z / 3.4, 1 - step(0.25, 0.80, bundle), 0.5 + tongue * 4]), np.ones((h, w)))


if __name__ == '__main__' and '--top' in sys.argv:
    top_view()
elif __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    top_view()
    jobs = [('rf', i, m) for i in (0, 1) for m in range(N)] + [('vl', 0, m) for m in range(N)]
    with ProcessPoolExecutor(4) as ex:
        fb, fp, fs = ex.submit(bones), ex.submit(pads), ex.submit(skin)
        cells = list(ex.map(cell, jobs, chunksize=4))
        fs.result(); boxes = {**fb.result(), **fp.result()}
    cols = 4
    sheets = {}
    for kind in ('rf', 'vl'):
        mine = [c for c in cells if c[0] == kind]
        h, w = mine[0][3].shape[:2]
        rows = -(-len(mine) // cols)
        for nm, ch in ((kind, 3), (f'{kind}-glow', 4)):
            sh = np.zeros((rows * h, cols * w, 4), 'f4')
            for c in mine:
                k = c[1] * N + c[2]
                sh[k // cols * h:(k // cols + 1) * h, k % cols * w:(k % cols + 1) * w] = c[ch]
            save(nm, sh[..., :3], sh[..., 3])
        sheets[kind] = {'box': MBOX[kind], 'cols': cols, 'rows': rows}
    r = lambda a: [round(float(x), 2) for x in a]
    ends = [[(lambda l: {'o': r(l[0]), 'e': r(l[2])})(line('rf', i, FLEX * m / (N - 1))) for m in range(N)] for i in (0, 1)]
    Path('src/reels/leg-extension/art.json').write_text(json.dumps({'femur': json.loads((OUT / 'femur.json').read_text()), 'n': N, 'flex': FLEX, 'boxes': boxes, 'sheets': sheets, 'ends': ends, 'knee': [r(patella(FLEX * m / (N - 1))) for m in range(N)]}))
    (OUT / 'femur.json').unlink()
    for f in sorted(OUT.glob('*.webp')):
        print(f.name, Image.open(f).size, round(f.stat().st_size / 1e6, 2), 'MB')
