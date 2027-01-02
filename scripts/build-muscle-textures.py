"""
Procedural muscle textures for the macro zoom (no photos, no third-party art).

    python scripts/build-muscle-textures.py      # needs numpy + pillow

Writes public/textures/{muscle,bundle,fibre,fibre-torn,fibre-glow,quad,cell1-3}.webp. Every surface is a height
field that is lit from the upper left, so the three scales share one light.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import json
import sys
import numpy as np
from PIL import Image

OUT = Path('public/textures')
LIGHT = np.array([-0.52, -0.34, 0.78]); LIGHT /= np.linalg.norm(LIGHT)
HALF = LIGHT + np.array([0, 0, 1]); HALF /= np.linalg.norm(HALF)


def noise(rng, h, w, sy, sx):
    """Gaussian-filtered noise (feature size sy, sx px), unit variance."""
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    g = np.exp(-2 * (np.pi ** 2) * ((fy * sy) ** 2 + (fx * sx) ** 2))
    n = np.fft.irfft2(np.fft.rfft2(rng.standard_normal((h, w)).astype('f4')) * g, (h, w))
    return ((n - n.mean()) / n.std()).astype('f4')


def light(height, gloss=40):
    gy, gx = np.gradient(height)
    inv = 1 / np.sqrt(gx ** 2 + gy ** 2 + 1)
    d = np.clip((-gx * LIGHT[0] - gy * LIGHT[1] + LIGHT[2]) * inv, 0, 1)
    s = np.clip((-gx * HALF[0] - gy * HALF[1] + HALF[2]) * inv, 0, 1) ** gloss
    return d, s


def mix(a, b, k):
    return a + (b - a) * k[..., None]


def step(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


def save(name, rgb, alpha):
    h, w = alpha.shape
    im = np.dstack([np.clip(rgb, 0, 1), np.clip(alpha, 0, 1)])
    Image.fromarray((im * 255 + 0.5).astype('u1'), 'RGBA').save(OUT / f'{name}.webp', quality=93, method=4)
    print(name, w, h, round((OUT / f'{name}.webp').stat().st_size / 1e6, 2), 'MB')


def vignette(h, w):
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    r = np.hypot((x / w - 0.5) * 2, (y / h - 0.5) * 2)
    return 1 - step(0.62, 0.98, r)


C = lambda s: np.array([int(s[i:i + 2], 16) / 255 for i in (0, 2, 4)], 'f4')


def muscle():
    """Whole triceps: spindle belly, three heads, fascicles running into tendon."""
    rng = np.random.default_rng(3)
    h, w = 2800, 1000
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    v = y / h
    half = 470 * (np.sin(np.pi * np.clip(v * 0.93 + 0.035, 0, 1)) ** 0.72) * (1 - 0.28 * step(0.62, 1.0, v))
    half = np.maximum(half, 34)
    mid = w / 2 + 26 * np.sin(v * 5.2)
    u = (x - mid) / half
    a = 1 - step(0.985, 1.0, np.abs(u))
    warp = noise(rng, h, w, 260, 60) * 0.030
    uu = u + warp
    belly = np.sqrt(np.clip(1 - np.clip(u, -1, 1) ** 2, 0, 1)) * half * 0.62
    ridges = np.zeros_like(u)
    for n, amp in ((15, 7.5), (41, 2.6), (118, 0.9)):
        ph = uu * n + noise(rng, h, w, 420, 90) * 0.30
        ridges += amp * np.sqrt(np.abs(np.sin(np.pi * ph / 2)) + 0.02)
    # grooves between the heads
    g1 = np.exp(-((uu - 0.34 + 0.25 * (v - 0.4)) / 0.035) ** 2)
    g2 = np.exp(-((uu + 0.46 - 0.2 * (v - 0.4)) / 0.03) ** 2) * 0.7
    d, s = light(belly + ridges - 22 * (g1 + g2), 34)
    streak = noise(rng, h, w, 190, 3.2)
    base = mix(np.broadcast_to(C('7E1214'), (h, w, 3)), C('D8413A'), step(-1.5, 1.7, streak * 0.7 + noise(rng, h, w, 300, 40) * 0.7))
    # tendon: pale, reaching into the belly as streaks
    reach = noise(rng, h, w, 260, 7) * 0.045
    ten = np.maximum(step(0.80, 0.93, v + reach), 1 - step(0.04, 0.13, v + reach))
    aponeurosis = step(0.52, 0.95, v + reach) * np.exp(-((uu + 0.05) / 0.22) ** 2) * 0.75
    ten = np.maximum(ten, aponeurosis)
    base = mix(base, C('EADFCB') * 0.94, ten)
    rgb = base * (0.13 + 1.02 * d[..., None]) + s[..., None] * np.array([1, 0.86, 0.8]) * 0.42
    rgb *= (1 - 0.55 * (g1 + g2) * (1 - ten))[..., None]
    rgb *= (0.45 + 0.55 * np.sqrt(np.clip(1 - np.abs(u) ** 3, 0, 1)))[..., None]
    save('muscle', rgb, a)


def tubes(rng, h, w, edges, wob):
    """Side-by-side cylinders. Returns per-pixel (index, u in -1..1, half width)."""
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    idx, u, half = np.full((h, w), -1), np.full((h, w), 9, 'f4'), np.ones((h, w), 'f4')
    for i in range(len(edges) - 1):
        l = edges[i] + wob[i][:, None]
        r = edges[i + 1] + wob[i + 1][:, None]
        m = (x >= l) & (x < r)
        hw = (r - l) / 2
        uu = (x - (l + r) / 2) / hw
        idx[m], u[m], half[m] = i, uu[m], np.broadcast_to(hw, m.shape)[m]
    return x, y, idx, u, half


def bundle():
    rng = np.random.default_rng(11)
    h, w = 3200, 2000
    n = 15
    e = np.concatenate([[0], np.cumsum(rng.uniform(0.72, 1.3, n))]); e = e / e[-1] * (w + 160) - 80
    wob = [noise(rng, h, 1, 330, 1)[:, 0] * 9 for _ in range(n + 1)]
    x, y, idx, u, half = tubes(rng, h, w, e, wob)
    tone = rng.uniform(-1, 1, n)[idx]
    lift = rng.uniform(-14, 14, n)[idx]
    body = np.sqrt(np.clip(1 - np.abs(u) ** 2.2, 0, 1))
    height = body * half * 0.86 + lift * body
    phase = rng.uniform(0, 6.28, n)[idx]
    stri = np.sin(y * 2 * np.pi / 11.5 + phase + 1.6 * u ** 2 + noise(rng, h, w, 60, 26) * 0.7)
    height = height + noise(rng, h, w, 150, 3) * 0.55 + noise(rng, h, w, 34, 16) * 0.5 + stri * 0.17
    d, s = light(height, 26)
    base = mix(np.broadcast_to(C('8E1B1D'), (h, w, 3)), C('E2574C'), step(-1.8, 1.8, tone + noise(rng, h, w, 240, 9) * 0.7))
    base = base * (1 + 0.075 * stri)[..., None]
    rgb = base * (0.09 + 1.08 * d[..., None]) + s[..., None] * np.array([1, .85, .78]) * (0.30 + 0.10 * noise(rng, h, w, 45, 12))[..., None]
    # dark clefts with pale connective tissue strands
    cleft = step(0.90, 0.995, np.abs(u))
    rgb = mix(rgb, C('24070A'), cleft * 0.9)
    web = np.clip(noise(rng, h, w, 95, 2.4) - 1.0, 0, 1) * step(0.74, 0.97, np.abs(u))
    rgb = mix(rgb, C('F0C9B6'), web * 0.55)
    save('bundle', rgb, vignette(h, w))


# x, y, length, half width, seed: thin irregular splits between myofibrils
TEARS = [
    (842, 1560, 330, 13, 1), (1105, 1735, 250, 17, 2), (716, 1905, 210, 9, 3), (985, 1330, 170, 8, 4), (1012, 1985, 280, 11, 5),
    (1232, 1455, 130, 6, 6), (628, 1500, 120, 5, 7), (905, 1800, 95, 5, 8), (566, 1735, 110, 6, 9), (1062, 1560, 80, 4, 10),
]


def tears(h, w):
    """How open the fibre is at each pixel, the pull on the stripes around it and the torn threads left inside."""
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    gap, sag, near = np.zeros((h, w), 'f4'), np.zeros((h, w), 'f4'), np.zeros((h, w), 'f4')
    for cx, cy, ln, hw, seed in TEARS:
        rng = np.random.default_rng(900 + seed)
        a, b, l, r = cy - ln, cy + ln, cx - 130, cx + 130
        yy, xx = y[a:b, l:r], x[a:b, l:r]
        n = b - a
        t = (yy - cy) / (ln / 2)
        mid = cx + (noise(rng, n, 1, 46, 1) * 7 + noise(rng, n, 1, 9, 1) * 2.2) + t * rng.uniform(-9, 9)
        # each side frays on its own, so that the outline never looks drawn
        prof = np.clip(1 - np.abs(t) ** 1.7, 0, 1)
        side = np.where(xx < mid, noise(rng, n, 1, 13, 1), noise(rng, n, 1, 13, 1)) * 0.34 + np.where(xx < mid, noise(rng, n, 1, 3, 1), noise(rng, n, 1, 3, 1)) * 0.16
        width = hw * prof * np.clip(0.8 + side, 0.12, 2)
        d = np.abs(xx - mid)
        g = np.clip((width - d) / 2.2 + 0.5, 0, 1) * (prof > 0.02)
        gap[a:b, l:r] = np.maximum(gap[a:b, l:r], g)
        fall = np.exp(-(d / (18 + hw * 1.6)) ** 2) * np.exp(-(t / 0.9) ** 4)
        sag[a:b, l:r] += fall * hw * 0.75 * np.tanh(t * 2)
        near[a:b, l:r] = np.maximum(near[a:b, l:r], np.exp(-(np.maximum(d - width, 0) / 9) ** 2) * (np.abs(t) < 1.05) * np.clip(prof * 3, 0, 1))
    return gap, sag, near


def fibre(torn=False):
    rng = np.random.default_rng(23)
    h, w = 3200, 2000
    gapk, sag, near = tears(h, w) if torn else (np.zeros((h, w), 'f4'),) * 3
    e = np.array([-560, 330, 1480, 1700, 2600], 'f4')
    wob = [noise(rng, h, 1, 700, 1)[:, 0] * k for k in (10, 13, 13, 8, 8)]
    x, y, idx, u, half = tubes(rng, h, w, e, wob)
    gap = idx == 2  # room for the capillary
    body = np.sqrt(np.clip(1 - np.abs(u) ** 2.15, 0, 1))
    P = 27.0
    bow = 15 * u ** 2 + noise(rng, h, w, 150, 70) * 3.2 + np.array([0, 9, 0, 4])[idx] + sag
    # neighbouring myofibrils are almost, not perfectly, in register
    lanes = np.floor((u + 1) * 23 + noise(rng, h, w, 500, 60) * 0.25).astype(int)
    jit = np.random.default_rng(5).normal(0, 1.0, 64)[np.clip(lanes, 0, 63)]
    c = ((y + bow + jit) / P) % 1
    dark = step(0.10, 0.17, c) * (1 - step(0.60, 0.67, c))        # A band
    hz = np.exp(-((c - 0.385) / 0.045) ** 2)                       # H zone
    z = np.exp(-((((c + 0.115) % 1) - 0.0) / 0.022) ** 2) + np.exp(-((((c + 0.115) % 1) - 1.0) / 0.022) ** 2)
    f = ((u + 1) * 23 + noise(rng, h, w, 500, 60) * 0.25) % 1
    seam = np.exp(-((f - 0.0) / 0.10) ** 2) + np.exp(-((f - 1.0) / 0.10) ** 2)
    height = body * half * 0.78 - seam * 0.8 + dark * 1.0 + noise(rng, h, w, 80, 30) * 1.4
    height = height - gapk * 15 + (near - gapk).clip(0) * 3.2
    d, s = light(height, 30)
    base = mix(np.broadcast_to(C('E97463'), (h, w, 3)), C('BE3431'), dark * 0.62)
    base = mix(base, C('DD6152'), hz * 0.6)
    base = mix(base, C('6A1218'), np.clip(z, 0, 1) * 0.6)
    base = mix(base, C('8A1B1E'), np.clip(seam, 0, 1) * 0.3)
    base = base * (1 + 0.07 * noise(rng, h, w, 320, 14))[..., None]
    rgb = base * (0.10 + 1.02 * d[..., None]) + s[..., None] * np.array([1, .86, .8]) * 0.24
    if torn:
        r2 = np.random.default_rng(77)
        rgb = rgb * (1 - 0.30 * near * (1 - gapk))[..., None]
        # deep tissue in the split, crossed by a few stretched threads
        deep = C('3B0A0E') * (0.75 + 0.35 * step(-1, 2, noise(r2, h, w, 30, 3)))[..., None]
        thread = np.clip(noise(r2, h, w, 2.2, 9) - 1.35, 0, 1)
        deep = mix(deep, C('E98D78'), thread * 0.8)
        rgb = mix(rgb, deep, gapk * 0.95)
    # membrane sheen at the rim
    rim = step(0.93, 0.985, np.abs(u))
    rgb = mix(rgb, C('F3B7A4') * 0.62, rim * 0.55 * (~gap))
    # nuclei just under the membrane
    for cx, cy, a, b, r in ((452, 560, 40, 128, 4), (1352, 1130, 42, 135, -4), (446, 1890, 40, 125, 3), (1360, 2560, 42, 130, -3), (1880, 1700, 44, 135, 3)):
        t = np.deg2rad(r)
        dx, dy = (x - cx) * np.cos(t) + (y - cy) * np.sin(t), -(x - cx) * np.sin(t) + (y - cy) * np.cos(t)
        q = np.hypot(dx / a, dy / b)
        k = 1 - step(0.93, 1.04, q)
        bump = np.sqrt(np.clip(1 - q ** 2, 0, 1)) * a * 0.8
        nd, ns = light(bump + noise(rng, h, w, 9, 9) * 1.3, 24)
        col = C('5B2340') * (0.25 + 0.95 * nd[..., None]) + ns[..., None] * 0.28
        rgb *= (1 - 0.45 * (1 - step(1.0, 1.35, q)) * (1 - k))[..., None]
        rgb = mix(rgb, col, k)
    # capillary: a glassy tube with red cells
    ctr = 1592 + 26 * np.sin(y / h * 2 * np.pi * 1.5) + 8 * np.sin(y / 170)
    q = (x - ctr) / 66
    tube = 1 - step(0.94, 1.02, np.abs(q))
    td, ts = light(np.sqrt(np.clip(1 - q ** 2, 0, 1)) * 66 * 0.8, 40)
    col = C('8E1420') * (0.2 + 0.95 * td[..., None])
    for k in range(22):
        cy = 70 + k * 148 + rng.uniform(-28, 28)
        cx = 1592 + 26 * np.sin(cy / h * 2 * np.pi * 1.5) + 8 * np.sin(cy / 170) + rng.uniform(-9, 9)
        r = np.hypot((x - cx) / 40, (y - cy) / 54)
        disc = 1 - step(0.93, 1.03, r)
        hd, hs = light((np.sqrt(np.clip(1 - r ** 2, 0, 1)) - 0.6 * np.exp(-(r / 0.42) ** 2)) * 26, 24)
        col = mix(col, C('E2362F') * (0.25 + 0.95 * hd[..., None]) + hs[..., None] * 0.3, disc)
    col += ts[..., None] * np.array([1, .9, .85]) * 0.5
    cleft = np.where(gap[..., None], C('1C0508') * (0.7 + 0.3 * step(-1, 2, noise(rng, h, w, 120, 5)))[..., None], rgb)
    rgb = mix(cleft, col, tube)
    # shadow of the fibres on the gap
    save('fibre-torn' if torn else 'fibre', rgb, vignette(h, w))
    if torn:
        # repair light, only where the fibre is open
        blur = lambda k, r: np.fft.irfft2(np.fft.rfft2(k) * np.exp(-2 * np.pi ** 2 * ((np.fft.fftfreq(h)[:, None] * r) ** 2 + (np.fft.rfftfreq(w)[None] * r) ** 2)), (h, w))
        core = np.clip(blur(gapk, 2.5) * 1.5, 0, 1)
        halo = np.clip(blur(gapk, 13) * 1.9, 0, 1)
        glow = mix(np.broadcast_to(C('8CF046'), (h, w, 3)), C('F3FFE6'), np.clip(blur(gapk, 4) * 1.3 - 0.45, 0, 1))
        save('fibre-glow', glow, np.clip(np.maximum(core, halo * 0.62), 0, 1).astype('f4'))


def quad():
    """See-through window on the thigh (side view): 100 x 200 figure units, knee at y = 186."""
    rng = np.random.default_rng(41)
    k = 16
    h, w = 200 * k, 100 * k
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    X, Y = x / k - 50, y / k
    at = lambda *kv: np.interp(Y[:, 0], [a for a, _ in kv], [b for _, b in kv])
    def curve(*kv):  # smooth interpolation
        c = at(*kv)
        n = 9 * k
        return np.convolve(np.pad(c, n, mode='edge'), np.hanning(2 * n + 1) / n, 'valid')[:, None].astype('f4')
    left = curve((0, -30), (50, -37), (100, -31), (146, -17), (176, -8), (200, -5))
    right = curve((0, 37), (62, 39), (120, 31), (160, 25), (200, 24))
    soft = 6.5
    alpha = step(0, soft, X - left) * step(0, soft, right - X) * step(14, 34, Y) * (1 - step(184, 194, Y))
    rgb = mix(np.broadcast_to(C('1D0709'), (h, w, 3)), C('4A1214'), step(-1.5, 2, noise(rng, h, w, 160, 14)))
    grain = noise(rng, h, w, 200, 3.4)
    def belly(rgb, c, hw, skew, tendon, seed):
        r = np.random.default_rng(seed)
        u = (X - c) / hw
        m = 1 - step(0.95, 1.02, np.abs(u))
        shade = 1 - step(1.0, 1.5, np.abs(u))
        rgb = rgb * (1 - 0.55 * shade * (1 - m))[..., None]
        uu = u + skew * (Y - 90) / 90 + noise(r, h, w, 260, 70) * 0.03
        dome = np.sqrt(np.clip(1 - np.abs(u) ** 2.2, 0, 1)) * hw * k * 0.6
        ridge = sum(a * np.sqrt(np.abs(np.sin(np.pi * (uu * n + noise(r, h, w, 380, 90) * 0.25) / 2)) + 0.02) for n, a in ((9, 6.5), (25, 2.4), (66, 0.9)))
        d, s = light(dome + ridge, 34)
        base = mix(np.broadcast_to(C('8A1416'), (h, w, 3)), C('E0463D'), step(-1.5, 1.7, grain * 0.7 + noise(r, h, w, 300, 40) * 0.7))
        ten = step(tendon, tendon + 16, Y + noise(r, h, w, 200, 7) * 3.2 - 5 * np.abs(u))
        base = mix(base, C('E6DAC6') * 0.95, ten)
        col = base * (0.15 + 1.02 * d[..., None]) + s[..., None] * np.array([1, .86, .8]) * 0.36
        return mix(rgb, col, m)
    # hamstring in the shade, then vastus lateralis, then rectus femoris on the front
    rgb = mix(rgb, belly(rgb, curve((0, -34), (90, -31), (150, -19), (200, -14)), curve((0, 9), (80, 11), (150, 7), (200, 4)), 0, 400, 1), np.full((h, w), 0.38, 'f4'))
    rgb = belly(rgb, curve((0, -8), (60, -4), (105, 0), (145, 8), (172, 13), (200, 13)), curve((0, 11), (55, 21), (100, 19), (140, 11.5), (168, 5), (200, 4)), 0.55, 143, 2)
    rgb = belly(rgb, curve((0, 15), (60, 23), (105, 21), (145, 16), (172, 14), (200, 14)), curve((0, 8), (55, 13.5), (92, 13), (130, 7.5), (160, 5.5), (200, 5)), -0.15, 122, 3)
    # kneecap: both muscles end on it through one tendon
    q = np.hypot((X - 13.5) / 7.6, (Y - 179) / 9.5)
    kd, ks = light(np.sqrt(np.clip(1 - q ** 2, 0, 1)) * 9 * k * 0.6 + noise(rng, h, w, 14, 14) * 0.5, 26)
    rgb = mix(rgb, C('D9CFBD') * (0.3 + 0.72 * kd[..., None]) + ks[..., None] * 0.06, 1 - step(0.93, 1.03, q))
    edge = np.minimum(np.minimum(X - left, right - X) / 13, 1).clip(0, 1)
    rgb = rgb * (0.5 + 0.5 * edge)[..., None]
    save('quad', rgb, alpha)


def cell(seed):
    """Immune cell: soft ruffled body with a darker lobed nucleus showing through."""
    rng = np.random.default_rng(seed)
    n = 640
    y, x = (np.mgrid[0:n, 0:n].astype('f4') - n / 2) / (n / 2)
    th, r = np.arctan2(y, x), np.hypot(x, y)
    edge = 0.76 + sum(a * np.sin(k * th + p) for k, a, p in zip((2, 3, 5, 7, 11), (.055, .065, .045, .022, .008), rng.uniform(0, 6.28, 5)))
    q = r / edge
    dome = np.sqrt(np.clip(1 - q ** 2, 0, 1))
    folds = noise(rng, n, n, 34, 34) * 9 + noise(rng, n, n, 15, 15) * 1.6
    d, s = light(dome * 150 + folds * dome, 30)
    base = mix(np.broadcast_to(C('DCE6DE'), (n, n, 3)), C('FFFFFF'), step(-1.5, 1.5, noise(rng, n, n, 60, 60)))
    lobes = np.zeros((n, n), 'f4')
    for k in range(3):
        cx, cy = 0.24 * np.cos(k * 2.1 + seed), 0.24 * np.sin(k * 2.1 + seed)
        lobes = np.maximum(lobes, 1 - step(0.16, 0.34, np.hypot(x - cx, y - cy)))
    base = mix(base, C('7E4C86'), lobes * 0.72)
    grain = step(1.7, 2.3, noise(rng, n, n, 6, 6)) * (1 - lobes)
    base = mix(base, C('B58FB4'), grain * 0.45)
    # soft, jelly-like: light wraps around and leaks through the thin rim
    rgb = base * (0.44 + 0.62 * d[..., None]) + s[..., None] * 0.3
    rgb += (step(0.72, 1.0, q) * 0.3)[..., None] * C('E6FFD8')
    save(f'cell{seed}', rgb, 1 - step(0.955, 1.0, q))


def strip(kind, h=900, w=640):
    """The same flesh as quad(), unrolled: fibres run down (u), v goes across. Returns rgb and alpha."""
    rng = np.random.default_rng({'glute': 51, 'adductor': 52, 'rf': 53, 'vl': 54}[kind])
    y, x = np.mgrid[0:h, 0:w].astype('f4')
    U, V = y / h, x / w * 2 - 1
    vv = V + noise(rng, h, w, 260, 70) * 0.03
    grain = noise(rng, h, w, 150, 3.0)
    heads = {'glute': [-1.2, 1.2], 'adductor': [-1.15, -0.4, 0.2, 1.15], 'rf': [-1.15, 0, 1.15], 'vl': [-1.2, 1.2]}[kind]
    rgb = np.broadcast_to(C('3A0C0F'), (h, w, 3)).astype('f4')
    for a, b in zip(heads, heads[1:]):
        u = (V - (a + b) / 2 - 0.03 * np.sin(3 * U + a)) / ((b - a) / 2)
        m = 1 - step(0.9, 1.1, np.abs(u)) * 0.75
        hw = (b - a) / 4 * w
        dome = np.sqrt(np.clip(1 - np.abs(u) ** 2.2, 0, 1)) * hw * 0.5
        ridge = sum(q * np.sqrt(np.abs(np.sin(np.pi * (vv * n + noise(rng, h, w, 300, 60) * 0.25) / 2)) + 0.02) for n, q in ((13, 6.5), (34, 2.4), (80, 0.9)))
        d, s = light(dome + ridge, 34)
        base = mix(np.broadcast_to(C('8A1416'), (h, w, 3)), C('E0463D'), step(-1.5, 1.7, grain * 0.7 + noise(rng, h, w, 240, 40) * 0.7))
        ins = {'glute': 0.78, 'adductor': 0.84, 'rf': 0.86, 'vl': 0.9}[kind]
        ten = np.maximum(step(ins, ins + 0.1, U + noise(rng, h, w, 120, 6) * 0.02 - 0.03 * np.abs(u)), (1 - step(0.05, 0.14, U + noise(rng, h, w, 120, 6) * 0.015)) * (kind in ('adductor', 'rf')))
        base = mix(base, C('E6DAC6') * 0.95, ten * 0.85)
        col = base * (0.15 + 1.02 * d[..., None]) + s[..., None] * np.array([1, .86, .8]) * 0.36
        rgb = mix(rgb, col, m)
    # feathered on all sides, round corners
    q = ((np.abs(2 * U - 1)) ** 5 + np.abs(V) ** 5) ** 0.2
    if kind == 'rf':  # stays whole up to both bones
        q = ((np.abs(2 * U - 1) * 0.9) ** 9 + np.abs(V) ** 5) ** 0.2
    return rgb * (0.5 + 0.5 * (1 - step(0.6, 0.95, q)))[..., None], 1 - step(0.68, 0.98, q)


def squat_sheet(kind, d):
    """One picture per knee angle on a sheet; d comes from scripts/build-squat-muscles.sh"""
    k = 3
    n, cols, size = d['n'], d['cols'], d['box'] * k
    rgb, a = strip(kind.split('-')[0])
    h, w = a.shape
    fu, fv = np.linspace(0, 40, h, dtype='f4'), np.linspace(0, 24, w, dtype='f4')
    iu, iv = np.minimum(fu.astype(int), 39), np.minimum(fv.astype(int), 23)
    ku, kv = (fu - iu)[:, None], (fv - iv)[None]
    sheet = np.zeros((-(-n // cols) * size, cols * size, 4), 'f4')
    def blur(im, s):
        r = np.arange(-3 * s, 3 * s + 1); g = np.exp(-(r / s) ** 2 / 2); g /= g.sum()
        im = np.apply_along_axis(np.convolve, 0, im, g, 'same')
        return np.apply_along_axis(np.convolve, 1, im, g, 'same').astype('f4')
    for i, grid in enumerate(np.array(d[kind], 'f4')):
        g = [grid[iu + a1][:, iv + b1] for a1, b1 in ((0, 0), (0, 1), (1, 0), (1, 1))]
        p = (g[0] * ((1 - ku) * (1 - kv))[..., None] + g[1] * ((1 - ku) * kv)[..., None] + g[2] * (ku * (1 - kv))[..., None] + g[3] * (ku * kv)[..., None]) * k + size / 2
        # every texel goes to its place; four neighbours share it
        acc = np.zeros((size * size, 5))
        fl = np.floor(p - 0.5).astype(int); fr = p - 0.5 - fl
        for ox in (0, 1):
            for oy in (0, 1):
                xx, yy = fl[..., 0] + ox, fl[..., 1] + oy
                wt = np.abs(1 - ox - fr[..., 0]) * np.abs(1 - oy - fr[..., 1])
                ok = (xx >= 0) & (yy >= 0) & (xx < size) & (yy < size)
                idx = (yy * size + xx)[ok]
                for c, val in enumerate([rgb[..., 0], rgb[..., 1], rgb[..., 2], a, None]):
                    acc[:, c] += np.bincount(idx, (wt if val is None else wt * val)[ok], size * size)
        im = (acc[:, :4] / np.maximum(acc[:, 4:], 1e-6)).reshape(size, size, 4).astype('f4')
        alpha = im[..., 3] * np.clip(acc[:, 4].reshape(size, size) * 3, 0, 1)
        halo = np.clip(blur(alpha, 20), 0, 1) * 0.42  # red light on the fabric
        total = alpha + halo * (1 - alpha)
        col = (im[..., :3] * alpha[..., None] + C('FF3B3B') * (halo * (1 - alpha))[..., None]) / np.maximum(total, 1e-4)[..., None]
        r, c = i // cols * size, i % cols * size
        sheet[r:r + size, c:c + size] = np.dstack([col, total])
    save(kind, sheet[..., :3], sheet[..., 3])


if __name__ == '__main__' and '--glow' in sys.argv:
    with ProcessPoolExecutor(2) as ex:
        for j in [ex.submit(squat_sheet, q, d) for q, d in json.loads(Path(sys.argv[-1]).read_text()).items()]:
            j.result()
elif __name__ == '__main__' and '--squat' in sys.argv:
    grids = json.loads(Path(sys.argv[-1]).read_text())
    with ProcessPoolExecutor(2) as ex:
        for j in [ex.submit(squat_sheet, q, d) for q, d in (('glute', grids), ('adductor', grids), ('adductor-stand', grids['stand']))]:
            j.result()
elif __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(3) as ex:
        for j in [ex.submit(f) for f in (muscle, bundle, fibre, quad)] + [ex.submit(fibre, True)] + [ex.submit(cell, k) for k in (1, 2, 3)]:
            j.result()
