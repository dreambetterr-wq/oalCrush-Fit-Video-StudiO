"""
Front view of a muscular chest for the chest circle (procedural, no photos, no
third-party art): light grey mannequin skin, and the chest muscle with fibres
that fan out from the breastbone and collarbone and meet at the armpit.

    python scripts/build-chest-front.py    # needs numpy + pillow + scipy

Units of src/mannequin2d/Mannequin2D.tsx: shoulders y = -212, y down, x = 0 is
the middle of the body. Arms are held out to the side, as in a press.
"""
import importlib.util
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur

spec = importlib.util.spec_from_file_location('leg', Path(__file__).with_name('build-leg-textures.py'))
leg = importlib.util.module_from_spec(spec); spec.loader.exec_module(leg)
C, step, noise, curve = leg.C, leg.step, leg.noise, leg.curve
L = np.array([-.2, -.62, .76]); L /= np.linalg.norm(L)      # from above, a little from the left
H = L + np.array([0, 0, 1]); H /= np.linalg.norm(H)
OUT = Path('public/textures/chest')
BOX = (-150, -290, 150, 0); S = 8
PBOX = (0, -236, 120, -116); PS = 14
BODY = [(0, -296), (30, -296), (31, -262), (40, -249), (62, -242), (92, -243), (118, -243), (156, -232), (170, -200), (156, -164), (128, -160), (104, -163), (95, -152), (94, -136), (89, -112), (80, -80), (73, -45), (72, 10), (0, 10)]
PEC = [(3, -207), (9, -217), (27, -223), (48, -229), (66, -230), (82, -221), (97, -207), (110, -196), (112, -185), (103, -174), (96, -160), (88, -146), (76, -135), (58, -129), (38, -128.5), (19, -133), (6, -143), (2.6, -158), (2.4, -185)]
INS = (120., -189.)


def mask(pts, box, s, smooth=True):
    x0, y0, x1, y1 = box; w, h = int((x1 - x0) * s), int((y1 - y0) * s)
    im = Image.new('L', (w * 2, h * 2))
    ImageDraw.Draw(im).polygon([((x - x0) * s * 2, (y - y0) * s * 2) for x, y in (curve(pts) if smooth else pts)], fill=255)
    return np.asarray(im.resize((w, h), Image.BOX), 'f4') / 255


def dome(a, r, s):
    """rounded volume from an outline, radius r units"""
    d = np.minimum(edt(a > .5), r * s) / (r * s)
    return np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1))


def seg(X, Y, pts):
    """distance to a polyline"""
    out = np.full(X.shape, 1e9, 'f4')
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        dx, dy = bx - ax, by - ay
        t = np.clip(((X - ax) * dx + (Y - ay) * dy) / (dx * dx + dy * dy), 0, 1)
        out = np.minimum(out, np.hypot(X - ax - t * dx, Y - ay - t * dy))
    return out


def light(z):
    gy, gx = np.gradient(z); inv = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    return np.clip((-gx * L[0] - gy * L[1] + L[2]) * inv, 0, 1), np.clip((-gx * H[0] - gy * H[1] + H[2]) * inv, 0, 1)


def skin():
    half = (0, BOX[1], BOX[2], BOX[3])
    a = mask(BODY, half, S, False); a = np.clip((blur(a, 3 * S, mode='nearest') - .5) * 3 * S * 2.5 + .5, 0, 1)
    h, w = a.shape; yy, xx = np.mgrid[0:h, 0:w].astype('f4'); X, Y = xx / S, yy / S + BOX[1]
    full = np.pad(np.hstack([a[:, ::-1], a]), ((S * 40, S * 40), (S * 40, S * 40)), mode='edge')
    z = (blur(dome(full, 52, S), 2 * S) * 27)[S * 40:-S * 40, S * 40 + w:-S * 40]
    g = lambda d, s: np.exp(-(d / s) ** 2)
    p = mask(PEC, half, S)
    z = z + blur(dome(p, 30, S), 3 * S) * 15
    z += 4 * g(seg(X, Y, [(9, -225), (26, -229), (48, -234), (68, -238)]), 5)                 # collarbone
    z -= 2.6 * g(seg(X, Y, [(20, -238), (44, -244)]), 7) + 4 * g(np.hypot(X, Y + 231), 8)                      # hollows of the neck
    z += 4 * g(seg(X, Y, [(7, -228), (17, -258), (27, -296)]), 7)                                             # neck muscle
    z -= 3.5 * g(X, 3) * step(-216, -205, Y) * (1 - step(-148, -128, Y))                                      # breastbone
    z += 11 * blur(dome(mask([(82, -236), (106, -241), (136, -234), (152, -214), (150, -186), (128, -172), (112, -184), (98, -206)], half, S), 30, S), 5 * S)
    z -= 3.2 * g(seg(X, Y, [(80, -230), (95, -211), (110, -196)]), 5)                                       # shoulder against chest
    z -= 2.6 * g(X, 4) * step(-134, -112, Y)                                                                # middle of the abs
    for t, b, o in ((-124, -100, 27), (-95, -70, 30), (-65, -38, 31)):
        m = mask([(2, t + 3), (12, t), (o - 6, t + 3), (o, (t + b) / 2), (o - 5, b - 3), (12, b), (2, b - 3)], half, S)
        z += 7 * blur(dome(m, 13, S), 2.4 * S)
    z -= 2.6 * g(seg(X, Y, [(34, -126), (42, -100), (43, -60), (38, -20)]), 6)                                # edge of the abs
    for x, y in ((84, -137), (81, -121), (77, -105), (72, -90)):                                              # serratus
        z += 3.4 * g(seg(X, Y, [(x, y - 3), (x - 15, y + 7)]), 6.5)
    z -= 2.6 * g(seg(X, Y, [(100, -160), (92, -120), (84, -80)]), 5)                                          # side of the back
    # chest edge: the muscle lies on the ribs, soft shadow below it
    shade = np.clip(blur(p, 4 * S) * 1.5, 0, 1) * (1 - p)
    zz = blur(np.hstack([z[:, ::-1], z]), 1.8 * S) * S * .62
    dif, spc = light(zz); sh = np.hstack([shade[:, ::-1], shade])[..., None]
    rgb = C('F1F4F6') * (.10 + 1.0 * dif[..., None] ** 1.15) * (1 - .5 * sh)
    rgb *= np.array([.93, .97, 1.03], 'f4') ** ((1 - dif[..., None]) * 1.6)
    al = np.hstack([a[:, ::-1], a])
    Image.fromarray((np.dstack([np.clip(rgb, 0, 1), al]) * 255 + .5).astype('u1'), 'RGBA').save(OUT / 'skin.webp', quality=93, method=4)


def pec(side):
    """side 1 = right half of the picture, -1 = left half (same muscle, light still from the left)"""
    s = PS; k = s / 14; a = mask(PEC, PBOX, s); h, w = a.shape
    rng = np.random.default_rng(31)
    yy, xx = np.mgrid[0:h, 0:w].astype('f4'); X, Y = xx / s + PBOX[0], yy / s + PBOX[1]
    dx, dy = INS[0] - X, INS[1] - Y; dist = np.hypot(dx, dy)
    # fibres bow a little downwards on their way to the arm
    ang = -np.degrees(np.arctan2(dy, dx + 1e-3)) + 5 * np.sin(np.pi * np.clip(dist / 118, 0, 1))
    q = ang / 4.2 + noise(rng, h, w, 110 * k, 150 * k) * .14
    env = np.clip(dist / 60, .3, 1)
    ridge = 8 * np.sqrt(np.abs(np.sin(np.pi * q)) + .02) + 3.6 * np.sqrt(np.abs(np.sin(np.pi * q * 2.7 + 1)) + .02) + 1.1 * np.sqrt(np.abs(np.sin(np.pi * q * 8.3)) + .02)
    border = 3 + 1.1 * np.sin(q * 9) * step(6, 40, dist) + noise(rng, h, w, 40 * k, 90 * k) * 1.2
    cut = ang - border
    d = np.minimum(edt(a > .5), 30 * s) / (30 * s)
    belly = np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * 30 * s * .5
    groove = np.exp(-((ang - 3) / 3.2) ** 2)
    z = blur(belly, 5 * k) + ridge * env * k * 1.15 - groove * 9 * k
    if side < 0: dif, spc = [v[:, ::-1] for v in light(z[:, ::-1])]
    else: dif, spc = light(z)
    spc = spc ** 24
    streak = np.sin(q * 5.3 + noise(rng, h, w, 40 * k, 40 * k)) * .6 + noise(rng, h, w, 16 * k, 16 * k) * .35
    t = step(-1.5, 1.5, streak)[..., None]
    sh = (.16 + 1.12 * dif[..., None]) * (.68 + .32 * step(0, .22, d))[..., None]
    red = (C('A81A1E') + (C('FF3B3B') - C('A81A1E')) * t) * sh + spc[..., None] * np.array([1, .85, .8]) * .3
    lime = (C('4F9A1E') + (C('8CF046') - C('4F9A1E')) * t) * sh * 1.05 + spc[..., None] * .3
    # soft edge, and the fibres run out into the pale tendon at the arm
    al = np.clip(blur(a, .9 * s) * 1.7 - .7, 0, 1) * (1 - .8 * step(98, 113, X))
    pale = (step(84, 106, X) * .5)[..., None]
    red, lime = (c * (1 - pale) + C('E9DCD2') * (.25 + .85 * dif[..., None]) * pale for c in (red, lime))
    up = 1 - step(-7.5, 6.5, cut)
    tag = 'r' if side > 0 else 'l'
    save = lambda c, m, n: Image.fromarray((np.dstack([np.clip(c, 0, 1), np.clip(m, 0, 1)]) * 255 + .5).astype('u1')[:, ::side], 'RGBA').save(OUT / f'{n}-{tag}.webp', quality=93, method=4)
    save(red, al, 'pec'); save(lime, al * up, 'upper')
    glow = (np.abs(np.sin(np.pi * q * 1.35)) ** 6 * .8) * up * al * step(0, .25, d) * step(10, 40, dist) * (1 - pale[..., 0])
    save(np.broadcast_to(C('E4FFC8'), (h, w, 3)), glow * .7, 'glow')


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(3) as ex:
        for r in [ex.submit(skin), ex.submit(pec, 1), ex.submit(pec, -1)]: r.result()
