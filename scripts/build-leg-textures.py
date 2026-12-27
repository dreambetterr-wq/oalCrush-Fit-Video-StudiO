"""
Procedural bones and muscles for the glass leg (no photos, no third-party art).

    python scripts/build-leg-textures.py      # needs numpy + pillow + scipy

Bones: each outline is inflated into a height field and lit from the upper
left. One picture per rigid part, S px per unit, drawn in the coordinates of
src/mannequin2d/glassLeg.ts. Muscles: (u, v) maps, u = back to front, v = top
to bottom, that the leg bends into shape row by row.
"""
import json
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur

OUT = Path('public/textures/leg')
S = 14
L = np.array([-0.55, -0.42, 0.72]); L /= np.linalg.norm(L)
H = L + np.array([0, 0, 1]); H /= np.linalg.norm(H)
C = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (0, 2, 4)], 'f4')


def step(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def noise(rng, h, w, sy, sx):
    n = blur(rng.standard_normal((h, w)).astype('f4'), (sy, sx), mode='wrap')
    return (n - n.mean()) / n.std()


def curve(p, n=14):
    """closed Catmull-Rom through the points"""
    p = np.array(p, 'f8'); k = len(p); out = []
    for i in range(k):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % k], p[(i + 2) % k]
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out)


def long_bone(a, b, r0, rm, r1):
    """outline of a small tube bone with wider ends"""
    a, b = np.array(a, 'f8'), np.array(b, 'f8'); d = b - a; ln = np.hypot(*d); d /= ln; n = np.array([-d[1], d[0]])
    prof = [(0.02, r0 * .96), (0.16, r0 * .82), (0.34, rm), (0.62, rm), (0.82, r1 * .84), (0.96, r1)]
    up = [a + d * ln * t + n * r for t, r in prof]; dn = [a + d * ln * t - n * r for t, r in prof][::-1]
    return [a - d * r0 * .6 - n * r0 * .5, a - d * r0 * .6 + n * r0 * .5] + up + [b + d * r1 * .75 + n * r1 * .5, b + d * r1 * .75 - n * r1 * .5] + dn


def render(name, box, bones):
    """bones: (outline, roundness radius in units, darkness), painted back to front"""
    x0, y0, x1, y1 = box
    w, h = int((x1 - x0) * S), int((y1 - y0) * S)
    rgb, alpha = np.zeros((h, w, 3), 'f4'), np.zeros((h, w), 'f4')
    for i, (pts, r, dark) in enumerate(bones):
        rng = np.random.default_rng(100 + i)
        im = Image.new('L', (w * 2, h * 2))
        ImageDraw.Draw(im).polygon([((x - x0) * S * 2, (y - y0) * S * 2) for x, y in curve(pts)], fill=255)
        a = np.asarray(im.resize((w, h), Image.BOX), 'f4') / 255
        R = r * S
        d = np.minimum(edt(a > 0.5), R) / R
        z = blur(np.sqrt(np.clip(1 - (1 - d) ** 2, 0, 1)) * R, R * 0.13 + 1.2)
        z += (noise(rng, h, w, 26, 14) * 0.55 + noise(rng, h, w, 5, 3) * 0.10) * a
        gy, gx = np.gradient(z)
        inv = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
        dif = np.clip((-gx * L[0] - gy * L[1] + L[2]) * inv, 0, 1)
        spec = np.clip((-gx * H[0] - gy * H[1] + H[2]) * inv, 0, 1) ** 26
        back = np.clip((gx * 0.75 + gy * 0.3) * inv, 0, 1) ** 2      # soft bounce on the far side
        k = np.clip(dif * 1.08, 0, 1)[..., None]
        col = C('4A3323') * (1 - k) + C('F6E9CC') * k
        col = np.where(k < .62, C('4A3323') + (C('CDB183') - C('4A3323')) * (k / .62), C('CDB183') + (C('FBF1DB') - C('CDB183')) * ((k - .62) / .38))
        col = col * (1 + 0.035 * noise(rng, h, w, 40, 10))[..., None] + spec[..., None] * 0.22 + back[..., None] * C('6F8A6A') * 0.22
        ends = step(0.0, 0.55, d)
        col = col * (0.62 + 0.38 * ends)[..., None] * (1 - dark)
        # contact shadow on whatever lies behind
        sh = np.clip(np.roll(blur(a, 7), (4, 5), (0, 1)), 0, 1) * 0.6
        rgb *= (1 - sh * (1 - a))[..., None]
        rgb = rgb * (1 - a[..., None]) + np.clip(col, 0, 1) * a[..., None]
        alpha = alpha + a * (1 - alpha)
    out = np.where(alpha[..., None] > 0, rgb / np.maximum(alpha, 1e-3)[..., None], 0)
    Image.fromarray((np.dstack([np.clip(out, 0, 1), alpha]) * 255 + .5).astype('u1'), 'RGBA').save(OUT / f'{name}.webp', quality=94, method=4)
    return name, box


# ── bones ─────────────────────────────────────────────────────────────
# knee frame, y down, front = +x
FEMUR = [(-20.5, -11), (-17.8, -2.4), (-10.5, 2.6), (-1.5, 3.9), (7.5, 3.7), (14, .2), (16, -7.5), (15.4, -15.5), (12.8, -26), (9, -39), (7.5, -60), (7, -95), (7, -135), (-7, -135), (-7, -95), (-7.2, -60), (-8.6, -42), (-12.5, -30), (-18, -20.5)]
PATELLA = [(18.5, -20), (22, -22), (25.5, -18), (26, -11), (23.5, -4), (20.5, -2.5), (18, -7), (17.3, -14)]
TIBIA = [(-17.4, 9.5), (-15.4, 6), (-8, 5.5), (0, 5.4), (8, 5.6), (14, 6.6), (16.6, 11.5), (18, 21), (15.5, 38), (13.8, 70), (12, 110), (10.5, 140), (11.5, 157), (12.3, 167), (9, 173.4), (5, 170.4), (0, 169.3), (-5, 170.4), (-9, 173.4), (-10, 164), (-6, 150), (-3, 130), (-2, 100), (-1.5, 70), (-3.5, 42), (-10, 26), (-16.6, 17)]
FIBULA = [(-16, 21), (-11.5, 16.5), (-6.8, 20), (-7.2, 32), (-8.2, 60), (-7.6, 100), (-6, 140), (-2, 160), (1.6, 173), (1, 185), (-3, 191.5), (-7, 185), (-7.6, 171), (-9.4, 148), (-11.8, 110), (-12.6, 60), (-13, 34)]
# foot frame: ball of the foot at 0, sole at y = 0, ankle joint at (-44, -32)
CALCANEUS = [(-71.4, -21), (-69.6, -26), (-65, -27.4), (-59.5, -27), (-55, -27.8), (-50, -24.6), (-44, -21.9), (-39, -21), (-36.8, -18.6), (-36.8, -12), (-41, -9.8), (-50, -9), (-58, -7.8), (-65, -6.6), (-70, -9), (-72, -14.6)]
TALUS = [(-54.4, -30), (-52.8, -36.8), (-48.4, -41), (-44, -42), (-39.6, -41), (-35.8, -37.4), (-33.4, -34), (-31.4, -31), (-31.2, -25.4), (-33.4, -22), (-39, -21.9), (-44, -22.8), (-50, -25.6), (-53.6, -28.4)]
NAVICULAR = [(-30.8, -32.6), (-28.4, -31.8), (-26.9, -28), (-27, -22.6), (-28.6, -20.4), (-30.8, -21.4), (-30.6, -27)]
CUNEI_1 = [(-26.3, -31), (-23, -29.6), (-20.2, -27.6), (-20.2, -22.6), (-23, -21.6), (-26.3, -22.2)]
CUNEI_3 = [(-26.6, -21.4), (-23, -21), (-20.8, -20.4), (-20.6, -16.4), (-23.4, -16.4), (-26.4, -17.2)]
CUBOID = [(-36.2, -19.6), (-31, -20), (-27, -17), (-22.8, -15.8), (-22, -12), (-22.6, -8.8), (-29, -8.2), (-36, -10)]
# metatarsals from the inner to the outer side: base, head, radii, darkness
META = [((-17.6, -25), (3, -11.4), 3.1, 1.8, 2.9, .4), ((-18.2, -21.2), (4.4, -9.9), 2.3, 1.35, 2.1, .3), ((-18.4, -17.8), (3.2, -8.6), 2.2, 1.3, 2.1, .2), ((-20, -14), (1.6, -7.3), 2.2, 1.3, 2.1, .1), ((-20.2, -10.4), (-.4, -6.2), 2.3, 1.35, 2.1, 0)]


def toe(pts, radii, dark, gap=.35):
    """chain of toe bones that almost touch: joints, (base, shaft, head) radii"""
    out = []
    for (a, b), (r0, rm, r1) in zip(zip(pts, pts[1:]), radii):
        a, b = np.array(a, 'f8'), np.array(b, 'f8'); d = (b - a) / np.hypot(*(b - a))
        out.append((tuple(a + d * (r0 * .6 + gap)), tuple(b - d * (r1 * .75 + gap)), r0, rm, r1))
    return out + [dark]


TOES = [toe([(5.5, -11), (18.5, -10.2), (32.5, -7.6)], [(2.9, 1.9, 2.5), (2.6, 1.9, 1.9)], .52),
        toe([(6.3, -9.6), (17.5, -10), (24.4, -8), (30.4, -5.8)], [(2.1, 1.3, 1.8), (1.8, 1.3, 1.5), (1.5, 1.1, 1.1)], .42),
        toe([(5.1, -8.3), (15.2, -8.8), (21.6, -7), (27, -5.4)], [(2.1, 1.3, 1.8), (1.8, 1.3, 1.5), (1.5, 1.1, 1.1)], .3),
        toe([(3.5, -7.1), (12.6, -7.6), (18.2, -6.1), (23, -5.1)], [(2.05, 1.3, 1.75), (1.7, 1.25, 1.45), (1.4, 1.05, 1.1)], .16),
        toe([(1.5, -6), (9.6, -6.5), (14.4, -5.4), (18.4, -4.8)], [(2, 1.25, 1.7), (1.6, 1.2, 1.4), (1.3, 1, 1)], 0)]


def job(j):
    if j == 'femur': return render('femur', (-26, -138, 22, 6), [(FEMUR, 9, 0)])
    if j == 'patella': return render('patella', (14, -26, 30, 2), [(PATELLA, 5, 0)])
    if j == 'shin': return render('shin', (-24, 0, 24, 198), [(TIBIA, 7.5, 0), (FIBULA, 3.4, 0)])
    if j == 'foot': return render('foot', (-78, -46, 12, 0), [(TALUS, 7, .05), (NAVICULAR, 2.6, .08), (CUNEI_1, 3.2, .1), (CUNEI_3, 2.6, .05)] + [(long_bone(*m[:5]), 1.9, m[5]) for m in META] + [(CALCANEUS, 8, 0), (CUBOID, 5, .0)])
    if j == 'toes': return render('toes', (-2, -16, 38, 0), [(long_bone(*b), 1.7, t[-1]) for t in TOES for b in t[:-1]])
    return muscle(*j)


# ── muscles ───────────────────────────────────────────────────────────
def muscle(name, seed, dark, light, lean, tip, w=700, h=2400):
    rng = np.random.default_rng(seed)
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    v, u = y / h, x / w * 2 - 1
    # fibres run a little from back-top to front-bottom (pennate), bowed by the belly
    q = u + lean * (v - .5) * (1 - u * u) * 1.2 + noise(rng, h, w, 200, 40) * .02
    ridge = np.zeros_like(u); glow = np.zeros_like(u)
    for n, amp in ((11, 9), (17, 5), (83, 1.5)):
        ph = q * n / 2 + noise(rng, h, w, 260, 50) * .12
        c = np.abs(np.sin(np.pi * ph)); ridge += amp * np.sqrt(c + .015)
        if n == 17: glow = c ** 7
        if n == 83: fine = c ** 10
    belly = np.sqrt(np.clip(1 - (u * .985) ** 2, 0, 1)) * w * .30
    gy, gx = np.gradient(belly + ridge)
    inv = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    dif = np.clip((-gx * L[0] - gy * L[1] + L[2]) * inv, 0, 1)
    spec = np.clip((-gx * H[0] - gy * H[1] + H[2]) * inv, 0, 1) ** 30
    streak = noise(rng, h, w, 150, 2.4) * .7 + noise(rng, h, w, 260, 30) * .6
    k = step(-1.6, 1.7, streak)[..., None]
    base = C(dark) * (1 - k) + C(light) * k
    r = noise(rng, h, w, 170, 5) * .035
    ten = np.maximum(step(tip, tip + .11, v + r), (1 - step(.035, .1, v + r)) * .95)
    base = base * (1 - ten[..., None]) + C('E9DDC4') * ten[..., None]
    rgb = base * (.16 + 1.04 * dif[..., None]) + spec[..., None] * np.array([1, .87, .8]) * .38
    rgb *= (.42 + .58 * np.sqrt(np.clip(1 - np.abs(u) ** 5, 0, 1)))[..., None]
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype('u1')).save(OUT / f'{name}.webp', quality=93, method=4)
    # the same fibres as light
    g = np.clip(glow * .9 + fine * .5 * step(-.2, 1.2, noise(rng, h, w, 160, 8)), 0, 1) * (.35 + .65 * step(-1.2, 1, noise(rng, h, w, 220, 16)))
    g *= np.clip(1 - np.abs(u) ** 6, 0, 1) * step(.05, .14, v) * (1 - step(tip - .02, tip + .1, v))
    col = C('8CF046') + (C('F6FFEA') - C('8CF046')) * step(.35, .95, g)[..., None]
    Image.fromarray((np.dstack([np.broadcast_to(col, (h, w, 3)), g]) * 255).astype('u1'), 'RGBA').save(OUT / f'{name}-glow.webp', quality=92, method=4)
    return name, None


def tendon():
    rng = np.random.default_rng(9); h, w = 1600, 240
    y, x = np.mgrid[0:h, 0:w].astype('f4'); u = x / w * 2 - 1
    z = np.sqrt(np.clip(1 - (u * .98) ** 2, 0, 1)) * w * .34 + 3.4 * np.sqrt(np.abs(np.sin(np.pi * (u * 7 + noise(rng, h, w, 200, 20) * .15)))) + noise(rng, h, w, 120, 1.6) * .7
    gy, gx = np.gradient(z); inv = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    dif = np.clip((-gx * L[0] - gy * L[1] + L[2]) * inv, 0, 1); spec = np.clip((-gx * H[0] - gy * H[1] + H[2]) * inv, 0, 1) ** 24
    rgb = C('F1E8D4') * (.2 + .92 * dif[..., None]) + spec[..., None] * .22
    Image.fromarray((np.clip(rgb, 0, 1) * 255).astype('u1')).save(OUT / 'tendon.webp', quality=93, method=4)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    tendon()
    with ProcessPoolExecutor(4) as ex:
        for n, b in ex.map(job, ['shin', 'femur', 'patella', 'foot', 'toes', ('gastroc', 5, '94161A', 'EA4B40', .5, .86), ('soleus', 8, '5C0D12', 'A82B2A', -.35, .84)]):
            print(n, b)
