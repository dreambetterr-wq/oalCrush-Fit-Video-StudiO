"""
Upper arm from shoulder to elbow for the arm circles (procedural, no photos, no
third-party art): light grey mannequin skin, relaxed at the side, palm forward,
and the biceps with fibres from the shoulder to the elbow in two zones.

    python scripts/build-arm-front.py    # needs numpy + pillow + scipy

Units: x to the right, y down, elbow crease at y = 186. The body is on the left.
"""
import importlib.util
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur

spec = importlib.util.spec_from_file_location('chest', Path(__file__).with_name('build-chest-front.py'))
chest = importlib.util.module_from_spec(spec); spec.loader.exec_module(chest)
C, step, noise, mask, dome, seg, light = (getattr(chest, n) for n in 'C step noise mask dome seg light'.split())
OUT = Path('public/textures/arm')
BOX, S = (-130, -50, 130, 250), 8
ARM = [(-40, 2), (-14, -12), (12, -14), (36, -5), (52, 14), (58, 38), (55, 62), (46, 86), (40, 108), (38, 132), (35, 154), (36, 172), (42, 190), (45, 212), (41, 246), (34, 300), (4, 300), (-8, 250), (-15, 220), (-16, 198), (-13, 180), (-15, 162), (-20, 140), (-25, 116), (-27, 92), (-32, 68), (-46, 36)]
BODY = [(-170, -70), (-128, -62), (-100, -40), (-66, -24), (-30, -12), (0, 6), (-2, 40), (-22, 66), (-34, 84), (-40, 110), (-46, 160), (-54, 215), (-58, 310), (-170, 310)]
BIC = [(0, 34), (-10, 46), (-18, 66), (-23, 90), (-23.5, 114), (-19, 138), (-11, 158), (0, 176), (7, 190), (13, 191), (18, 178), (26, 160), (32, 138), (34, 114), (32, 92), (25, 70), (15, 50), (7, 36)]
MID = 112  # border of the two zones
h, w = [int((BOX[i + 2] - BOX[i]) * S) for i in (1, 0)]
yy, xx = np.mgrid[0:h, 0:w].astype('f4'); X, Y = xx / S + BOX[0], yy / S + BOX[1]
g = lambda d, s: np.exp(-(d / s) ** 2)


def save(rgb, a, n):
    OUT.mkdir(parents=True, exist_ok=True)
    Image.fromarray((np.dstack([np.clip(rgb, 0, 1), np.clip(a, 0, 1)]) * 255 + .5).astype('u1'), 'RGBA').save(OUT / f'{n}.webp', quality=93, method=4)


def skin():
    body, arm, bic = (mask(p, BOX, S) for p in (BODY, ARM, BIC))
    pad = lambda m: np.pad(m, S * 40, mode='edge')
    vol = lambda m, r, k: blur(dome(pad(m), r, S), 2 * S)[S * 40:-S * 40, S * 40:-S * 40] * k
    def shade(z, k=1):
        dif, _ = light(blur(z, 1.6 * S) * S * .62)
        d = dif[..., None]
        return C('F1F4F6') * (.10 + 1.0 * d ** 1.15) * k * np.array([.93, .97, 1.03], 'f4') ** ((1 - d) * 1.6)
    zb = vol(body, 46, 22) + 15 * blur(dome(mask([(-150, 0), (-70, -8), (-30, 6), (-16, 34), (-30, 62), (-58, 84), (-96, 92), (-150, 90)], BOX, S), 26, S), 3.4 * S)  # chest
    zb += 4 * g(seg(X, Y, [(-150, -26), (-90, -22), (-50, -14)]), 6)                                                              # collarbone
    za = vol(arm, 34, 30) + 12 * blur(dome(bic, 24, S), 3 * S)
    za += 11 * blur(dome(mask([(-34, 2), (-8, -10), (18, -11), (40, -2), (54, 20), (57, 44), (50, 72), (39, 104), (33, 98), (28, 72), (14, 48), (-6, 34), (-30, 30)], BOX, S), 24, S), 3.2 * S)  # shoulder muscle, pointed at the outside
    za += 5 * g(seg(X, Y, [(34, 172), (34, 204), (26, 250)]), 13) + 4 * g(seg(X, Y, [(-8, 190), (-4, 216), (4, 250)]), 11)        # two forearm muscles
    za -= 2.4 * g(seg(X, Y, [(12, 192), (14, 214), (18, 250)]), 9)                                                               # hollow between them
    za -= .9 * g(seg(X, Y, [(-6, 186), (10, 191), (26, 186)]), 2.5)                                                               # elbow crease
    rgb = shade(zb, .9)
    contact = np.clip(np.roll(blur(arm, 5 * S), -2 * S, 1) * 1.3, 0, 1)[..., None]
    rgb = rgb * (1 - .6 * contact * step(30, 80, Y)[..., None])
    # the arm grows out of the shoulder: no edge at the top left
    join = arm * step(-40, -6, X + np.clip(Y - 34, 0, 60) * 1.4)
    rgb = rgb * (1 - join[..., None]) + shade(za) * join[..., None]
    # the muscle lies in the arm, soft shadow around it
    rgb *= 1 - .45 * (np.clip(blur(bic, 3 * S) * 1.5, 0, 1) * (1 - bic))[..., None]
    save(rgb, np.maximum(body, arm), 'skin')


def muscle():
    a = mask(BIC, BOX, S); rng = np.random.default_rng(12)
    rows = a > .5; has = rows.any(1)
    lo = np.where(has, rows.argmax(1), 0).astype('f4'); hi = np.where(has, w - 1 - rows[:, ::-1].argmax(1), 0).astype('f4')
    r = np.arange(h); ok = r[has]
    lo, hi = blur(np.interp(r, ok, lo[has]), 3 * S), blur(np.interp(r, ok, hi[has]), 3 * S)
    u = (xx - ((lo + hi) / 2)[:, None]) / np.maximum((hi - lo)[:, None] / 2, 2.5 * S)       # -1 .. 1 across the belly
    wide = np.clip((hi - lo) / 2 / S / 27, .15, 1)[:, None]
    q = np.arcsin(np.clip(u, -1, 1) * .97) * 3.6 + noise(rng, h, w, 170, 60) * .13
    fib = lambda f, o: np.sqrt(np.abs(np.sin(np.pi * (q * f + o))) + .02)
    ridge = 8 * fib(1, .2) + 3.6 * fib(2.7, .4) + 1.1 * fib(8.3, 0)
    d = np.minimum(edt(a > .5), 24 * S) / (24 * S)
    z = blur(np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * 24 * S * .62, 5) + ridge * wide * .72
    z -= 5 * g(Y - MID, 9)
    dif, spc = light(z); spc = spc ** 24
    streak = np.sin(q * 5.3 + noise(rng, h, w, 40, 24)) * .6 + noise(rng, h, w, 20, 9) * .35
    t = step(-1.5, 1.5, streak)[..., None]
    sh = (.16 + 1.12 * dif[..., None]) * (.68 + .32 * step(0, .22, d))[..., None]
    red = (C('A81A1E') + (C('FF3B3B') - C('A81A1E')) * t) * sh + spc[..., None] * np.array([1, .85, .8]) * .3
    lime = (C('4F9A1E') + (C('8CF046') - C('4F9A1E')) * t) * sh * 1.05 + spc[..., None] * .3
    pale = (np.maximum(step(162, 182, Y), .7 * (1 - step(38, 54, Y))) * .7)[..., None]
    red, lime = (c * (1 - pale) + C('E9DCD2') * (.25 + .85 * dif[..., None]) * pale for c in (red, lime))
    al = np.clip(blur(a, .9 * S) * 1.7 - .7, 0, 1) * step(36, 50, Y)
    up = 1 - step(MID - 11, MID + 11, Y + 3 * noise(rng, h, w, 30, 5))
    red = red * (.7 + .36 * up)[..., None]                                                    # the lower zone is a deeper red
    save(red, al, 'red'); save(lime, al, 'lime'); save(lime, al * up, 'upper'); save(lime, al * (1 - up), 'lower')


skin(); muscle()
