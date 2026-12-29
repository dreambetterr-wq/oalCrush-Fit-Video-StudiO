"""
Procedural rib cage, chest muscle and glass skin for the front view of the
mannequin (no photos, no third-party art). Same light, bone and fibre look as
scripts/build-leg-textures.py.

    python scripts/build-chest-textures.py    # needs numpy + pillow + scipy

Units of src/mannequin2d/Mannequin2D.tsx: hip line y = 0, shoulders y = -212,
y down, x = 0 is the middle of the body.
"""
import importlib.util
import tempfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur

spec = importlib.util.spec_from_file_location('leg', Path(__file__).with_name('build-leg-textures.py'))
leg = importlib.util.module_from_spec(spec); spec.loader.exec_module(leg)
C, L, H, step, noise, curve = leg.C, leg.L, leg.H, leg.step, leg.noise, leg.curve
OUT = Path('public/textures/chest'); leg.OUT = OUT
BOX = (-130, -290, 130, 20)     # bones and glass
S = 7                           # px per unit
mir = lambda pts: [(-x, y) for x, y in pts]


def band(path, r0, r1, n=26):
    """outline of a curved bone of changing width along a path"""
    p = np.array(path, 'f8'); k = np.linspace(0, len(p) - 1, n)
    c = PchipInterpolator(range(len(p)), p)(k)
    for _ in range(3): c[1:-1] = (c[:-2] + 2 * c[1:-1] + c[2:]) / 4
    d = np.gradient(c, axis=0); d /= np.hypot(*d.T)[:, None]; nrm = np.stack([-d[:, 1], d[:, 0]], 1)
    r = np.interp(np.linspace(0, 1, n), [0, .5, 1], [r0, (r0 + r1) / 2, r1])[:, None]
    # round ends
    r = r * np.sqrt(np.clip(np.minimum(np.linspace(0, 1, n), np.linspace(1, 0, n)) / .07 + .25, 0, 1))[:, None]
    return [tuple(q) for q in np.vstack([c + nrm * r, (c - nrm * r)[::-1]])]


# ribs from the breastbone outwards: joint, end of the cartilage, lowest point, side
RIB = [((9, -213), (22, -216), (33, -223), (31, -234)),
       ((9, -199), (26, -200), (46, -207), (53, -222)),
       ((9, -186), (30, -183), (55, -189), (66, -206)),
       ((9, -173), (32, -166), (60, -170), (74, -188)),
       ((9, -161), (33, -149), (62, -150), (78, -169)),
       ((9, -151), (33, -132), (62, -130), (79, -149)),
       ((8, -145), (32, -117), (60, -109), (78, -128)),
       ((17, -127), (36, -103), (59, -89), (75, -107)),
       ((28, -112), (42, -88), (58, -71), (71, -87))]


def part(a):
    """one bone, drawn on its own small canvas"""
    i, (pts, r, dark) = a; p = np.array(pts)
    b = [int(np.floor(p[:, 0].min())) - 6, int(np.floor(p[:, 1].min())) - 6, int(np.ceil(p[:, 0].max())) + 6, int(np.ceil(p[:, 1].max())) + 6]
    leg.S = S; leg.OUT = Path(tempfile.gettempdir())
    n, _ = leg.render(f'chest-bone-{i}', b, [(pts, r, dark)]); f = leg.OUT / f'{n}.webp'
    im = Image.open(f).convert('RGBA'); im.load(); f.unlink()
    return im, b


def bones(ex):
    out = front_bones(); compose(ex, out, BOX, OUTLINE, 'bones')
    compose(ex, side_bones(), SBOX, SOUTLINE, 'side-bones')


def front_bones():
    out = []
    for i in range(12):                                   # spine, far behind
        y = -232 + i * 19
        out.append(([(-9, y - 7), (9, y - 7), (8, y), (9.5, y + 7), (-9.5, y + 7), (-8, y)], 5, .74))
    for i in range(9):                                    # back of the ribs
        y = -228 + i * 17.5; w = [34, 54, 66, 73, 77, 78, 77, 74, 70][i]
        p = band([(9, y), (w * .5, y - 5), (w * .86, y + 6), (w, y + 22)], 2.6, 2.6)
        out += [(p, 2.4, .74), (mir(p), 2.4, .74)]
    for i, r in list(enumerate(RIB))[::-1]:
        (x1, y1), (x2, y2), (x3, y3) = r[1:]
        bone = band([(x1, y1), ((x1 + x2) / 2 + 1, (y1 + y2) / 2 + 1.6), (x2, y2), (x2 + (x3 - x2) * .62, y2 + (y3 - y2) * .3), (x3 + .5, y2 + (y3 - y2) * .68), (x3 - 1, y3)], 3.8, 2.7)
        cart = band([r[0], ((r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2 + (1.5 if i > 3 else 0)), (r[1][0] + 1.5, r[1][1])], 3, 3.3)
        out += [(cart, 2.6, .2), (mir(cart), 2.6, .2), (bone, 3, .04), (mir(bone), 3, .04)]
    stern = [(-13, -221), (0, -217.5), (13, -221), (15, -213), (9.5, -204), (8, -198), (8.6, -185), (10, -165), (9, -152), (4, -147), (2.6, -137), (0, -133)]
    out.append((stern + mir(stern)[::-1][1:-2], 6, 0))
    # upper arm bone and shoulder blade edge, then the collarbones
    hum = [(86, -222), (96, -226), (104, -221), (106, -211), (102, -201), (100, -185), (99, -150), (91, -150), (91, -186), (85, -206)]
    out += [(hum, 7, .18), (mir(hum), 7, .18)]
    clav = band([(11, -222), (28, -227), (48, -228), (66, -233), (84, -231)], 5, 4.4)
    out += [(clav, 3.6, 0), (mir(clav), 3.6, 0)]
    return out


# side view, front of the body = +x (trunk of Mannequin2D)
SBOX = (-66, -250, 72, -40)


def side_bones():
    out = []
    sx = lambda y: np.interp(y, [-236, -200, -160, -120, -84, -50], [-25, -36, -39, -33, -28, -29])
    out.append(([(-44, -207), (-30, -215), (-8, -217), (-3, -208), (-14, -196), (-22, -176), (-32, -150), (-39, -152), (-43, -180)], 4, .5))  # shoulder blade
    for i in range(14):                                   # spine
        y = -234 + i * 14; x = sx(y)
        out.append(([(x - 5, y - 5), (x + 6, y - 5), (x + 5, y), (x + 6.5, y + 5), (x - 5, y + 5), (x - 12, y + 6), (x - 11, y + 1), (x - 5, y - 1)], 3.4, .42))
    st = lambda y: np.interp(y, [-212, -180, -150], [41, 47, 48.5])
    for i in range(10)[::-1]:
        y = -217 + i * 13.2; w = [26, 33, 36, 37, 37, 36, 34, 30, 24, 15][i]; x = sx(y) + 5
        e = (w, y + 27 + i * .5)
        rib = band([(x, y), (x + (w - x) * .2, y + 1), (x + (w - x) * .52, y + 10 + i * .3), (x + (w - x) * .8, y + 21 + i * .4), e], 3.1, 3.4)
        if i < 9:
            j = (st(e[1] - 3), e[1] - 3) if i < 5 else (43 - (i - 5) * 2, e[1] - 11 - (i - 5) * 2)
            out.append((band([(e[0] - 1, e[1]), ((e[0] + j[0]) / 2 + 1, e[1] + .5), j], 2.8, 2.6), 2.4, .22))
        out.append((rib, 2.7, .04))
    out.append((band([(40, -214), (44, -200), (48, -178), (50, -160), (48, -148)], 4.2, 2.6), 3, 0))
    out.append((band([(41, -215), (28, -219), (14, -225), (0, -224)], 4.2, 3.8), 3, 0))
    return out


def compose(ex, out, BOX, outline, name):
    pic = Image.new('RGBA', ((BOX[2] - BOX[0]) * S, (BOX[3] - BOX[1]) * S))
    for im, b in ex.map(part, enumerate(out)):
        at = ((b[0] - BOX[0]) * S, (b[1] - BOX[1]) * S)
        sh = im.getchannel('A').filter(ImageFilter.GaussianBlur(7)).point(lambda v: v * .6)   # contact shadow on what lies behind
        dark = Image.new('RGBA', im.size, (0, 0, 0, 0)); dark.putalpha(sh)
        under = Image.new('RGBA', pic.size); under.paste(dark, (at[0] + 5, at[1] + 4))
        under.putalpha(ImageChops.multiply(under.getchannel('A'), pic.getchannel('A')))
        pic.alpha_composite(under); pic.alpha_composite(im, at)
    a = np.asarray(pic.getchannel('A'), 'f4') * glass_edge(0, BOX, outline)              # nothing sticks out of the glass
    pic.putalpha(Image.fromarray((a + .5).astype('u1')))
    pic.save(OUT / f'{name}.webp', quality=94, method=4)


# ── chest muscle, one side (x > 0) ─────────────────────────────────────
PBOX = (0, -232, 104, -122); PS = 14
PEC = [(4.5, -212), (12, -219), (28, -222.5), (46, -223), (62, -219), (76, -211), (88, -201), (96, -191), (95, -182), (88, -174), (81, -163), (73, -150), (58, -139), (40, -134.5), (22, -136), (9, -143), (4.8, -156), (4.2, -185)]
INS = np.array([106., -190.])    # the fibres run together towards the upper arm
SIDE = (0, 122, 64, 214)         # side view in the trunk frame, y up
PECS = [(7, 207), (22, 212.5), (38, 211), (50, 201), (55, 184), (57, 168), (55, 153), (49, 142), (38, 139), (26, 145), (15, 158), (7, 174), (4, 190)]


def pec(name, box, s, pts, ins, border, seed, up=1):
    """border: fibre angle (deg) between the collarbone part and the rest"""
    x0, y0, x1, y1 = box; w, h = int((x1 - x0) * s), int((y1 - y0) * s)
    rng = np.random.default_rng(seed)
    pts = [(x, y if up > 0 else y0 + y1 - y) for x, y in pts]; ins = (ins[0], ins[1] if up > 0 else y0 + y1 - ins[1])
    im = Image.new('L', (w * 2, h * 2)); ImageDraw.Draw(im).polygon([((x - x0) * s * 2, (y - y0) * s * 2) for x, y in curve(pts)], fill=255)
    a = np.asarray(im.resize((w, h), Image.BOX), 'f4') / 255
    yy, xx = np.mgrid[0:h, 0:w].astype('f4'); X, Y = xx / s + x0, yy / s + y0
    dx, dy = ins[0] - X, ins[1] - Y
    dist = np.hypot(dx, dy)
    ang = np.degrees(np.arctan2(dy, np.abs(dx) + 1e-3)) if name != 'pec-side' else np.degrees(np.arctan2(Y - ins[1], X - ins[0]))
    if name != 'pec-side': ang = -ang                    # grows from top to bottom
    k = s / 14
    q = ang / 4.6 + noise(rng, h, w, 110 * k, 110 * k) * .16
    ridge = 9 * np.sqrt(np.abs(np.sin(np.pi * q)) + .02) + 3.4 * np.sqrt(np.abs(np.sin(np.pi * q * 3.1)) + .02) + .9 * np.sqrt(np.abs(np.sin(np.pi * q * 9.3)) + .02)
    glow = np.abs(np.sin(np.pi * q * 1.55)) ** 7; fine = np.abs(np.sin(np.pi * q * 9.3)) ** 9
    R = 17 * s
    d = np.minimum(edt(a > .5), R) / R
    belly = np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * R * .62
    grow = np.clip(dist / 60, .35, 1)
    # the two parts run into each other fibre by fibre
    cut = ang - border + 2.6 * np.sin(q * 11) * step(6, 40, dist) + noise(rng, h, w, 26 * k, 26 * k) * 1.6
    groove = np.exp(-((ang - border) / 2.4) ** 2) * .3
    z = blur(belly, 5 * k) + ridge * grow * k * 1.25 - groove * 15 * k
    gy, gx = np.gradient(z); inv = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    dif = np.clip((-gx * L[0] - gy * L[1] + L[2]) * inv, 0, 1); spc = np.clip((-gx * H[0] - gy * H[1] + H[2]) * inv, 0, 1) ** 28
    streak = np.sin(q * 5.3 + noise(rng, h, w, 40 * k, 40 * k)) * .6 + noise(rng, h, w, 16 * k, 16 * k) * .35
    base = C('8E1218') + (C('DC3A34') - C('8E1218')) * step(-1.5, 1.5, streak)[..., None]
    # pale tendon edge where the muscle starts, and at the arm
    ten = (1 - step(0, 2.6 * s, edt(a > .5))) * .55 + (1 - step(10, 26, dist)) * .8 * (name != 'pec-side')
    base = base * (1 - np.clip(ten, 0, .85)[..., None]) + C('DDBFA6') * np.clip(ten, 0, .85)[..., None]
    rgb = base * (.15 + 1.06 * dif[..., None]) + spc[..., None] * np.array([1, .87, .8]) * .34
    rgb *= (1 - .55 * groove)[..., None] * (.55 + .45 * step(0, .35, d))[..., None]
    Image.fromarray((np.dstack([np.clip(rgb, 0, 1), a]) * 255 + .5).astype('u1'), 'RGBA').save(OUT / f'{name}.webp', quality=94, method=4)
    # collarbone part: the same picture in lime, and its fibres as light
    m = a * (1 - step(-5.5, 4.5, cut))
    lum = np.clip(rgb @ np.array([.5, .3, .2], 'f4') * 2.1, 0, 1)[..., None]
    lime = C('123006') * (1 - lum) + C('8CF046') * lum + spc[..., None] * .3
    Image.fromarray((np.dstack([np.clip(lime, 0, 1), m]) * 255 + .5).astype('u1'), 'RGBA').save(OUT / f'{name}-upper.webp', quality=94, method=4)
    g = np.clip(glow * .9 + fine * .4, 0, 1) * m * step(0, .3, d) * step(8, 30, dist)
    col = C('8CF046') + (C('F6FFEA') - C('8CF046')) * step(.35, .95, g)[..., None]
    Image.fromarray((np.dstack([np.broadcast_to(col, (h, w, 3)), g]) * 255).astype('u1'), 'RGBA').save(OUT / f'{name}-glow.webp', quality=92, method=4)


# ── glass skin of the torso: dark body, frost towards the edge, thin rim ─
HALF = [(0, -262), (24, -262), (25, -250), (33, -243), (52, -238), (74, -236), (94, -228), (100, -205), (93, -186), (89, -172), (86, -150), (79, -118), (71, -86), (65, -58), (62, -40), (62, -20), (0, -20)]


OUTLINE = HALF + mir(HALF)[::-1]


def bez(*p):
    t = np.linspace(0, 1, 14)[:-1, None]; a, b, c, d = (np.array(q, 'f8') * (1, -1) for q in p)
    return [tuple(q) for q in (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d]


# the trunk of Mannequin2D
SOUTLINE = sum((bez(*q) for q in [
    ((-42, 45), (-41, 62), (-39, 70), (-39, 84)), ((-39, 84), (-40, 124), (-56, 158), (-50, 196)), ((-50, 196), (-46, 226), (-26, 240), (2, 240)),
    ((2, 240), (28, 240), (42, 226), (50, 202)), ((50, 202), (60, 174), (56, 146), (47, 122)), ((47, 122), (41, 96), (42, 70), (42, 45))]), [])


def glass_edge(o, BOX, outline):
    x0, y0, x1, y1 = BOX; w, h = (x1 - x0) * S, (y1 - y0) * S
    im = Image.new('L', (w * 2, h * 2)); ImageDraw.Draw(im).polygon([((x - x0) * S * 2, (y - y0) * S * 2) for x, y in outline], fill=255)
    f = blur(np.asarray(im.resize((w, h), Image.BOX), 'f4') / 255, 2.5 * S)
    return np.clip((f - .5) * 2.5 * S * 2.507 + .5 + o, 0, 1)


def glass(BOX, outline, name, front):
    x0, y0, x1, y1 = BOX; w, h = (x1 - x0) * S, (y1 - y0) * S
    a = glass_edge(0, BOX, outline); rim = glass_edge(1.0 * S, BOX, outline) - a
    Image.fromarray((np.dstack([np.broadcast_to(C('111C18'), (h, w, 3)), a * .42]) * 255).astype('u1'), 'RGBA').save(OUT / f'{name}-back.webp', quality=92, method=4)
    fr = sum(p * a * (1 - blur(a, r * S)) for r, p in ((13, .6), (5, .6), (1.5, .7)))
    yy, xx = np.mgrid[0:h, 0:w].astype('f4'); X, Y = xx / S + x0, yy / S + y0
    # soft reflections: along both flanks and over the chest
    ref = .20 * np.exp(-(((np.abs(X) - 74 + (Y + 150) * -.10) / 3.2) ** 2)) * step(-168, -140, Y) * (1 - step(-95, -60, Y)) if front else .16 * np.exp(-(((X + 41 + (Y + 150) * .05) / 2.6) ** 2)) * step(-205, -175, Y) * (1 - step(-130, -100, Y))
    al = np.clip(1 - (1 - np.clip(fr, 0, 1)) * (1 - ref * a) * (1 - rim), 0, 1)
    col = C('D8EEE2') + (1 - C('D8EEE2')) * np.clip(rim + ref * 2, 0, 1)[..., None]
    Image.fromarray((np.dstack([col, al]) * 255).astype('u1'), 'RGBA').save(OUT / f'{name}-front.webp', quality=92, method=4)


def job(j):
    if j == 'glass': glass(BOX, OUTLINE, 'glass', True)
    if j == 'side-glass': glass(SBOX, SOUTLINE, 'side-glass', False)
    if j == 'front': pec('pec', PBOX, PS, PEC, INS, -2.5, 21)
    if j == 'side': pec('pec-side', SIDE, 16, PECS, (-4, 198), 24, 23, up=-1)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: r = [ex.submit(job, j) for j in ('glass', 'side-glass', 'front', 'side')]; bones(ex); [x.result() for x in r]
