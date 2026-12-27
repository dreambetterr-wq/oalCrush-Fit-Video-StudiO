"""
Procedural muscle textures for the macro zoom (no photos, no third-party art).

    python scripts/build-muscle-textures.py      # needs numpy + pillow

Writes public/textures/{muscle,bundle,fibre,cell1-3}.webp. Every surface is a height
field that is lit from the upper left, so the three scales share one light.
"""
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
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


def fibre():
    rng = np.random.default_rng(23)
    h, w = 3200, 2000
    e = np.array([-560, 330, 1480, 1700, 2600], 'f4')
    wob = [noise(rng, h, 1, 700, 1)[:, 0] * k for k in (10, 13, 13, 8, 8)]
    x, y, idx, u, half = tubes(rng, h, w, e, wob)
    gap = idx == 2  # room for the capillary
    body = np.sqrt(np.clip(1 - np.abs(u) ** 2.15, 0, 1))
    P = 27.0
    bow = 15 * u ** 2 + noise(rng, h, w, 150, 70) * 3.2 + np.array([0, 9, 0, 4])[idx]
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
    d, s = light(height, 30)
    base = mix(np.broadcast_to(C('E97463'), (h, w, 3)), C('BE3431'), dark * 0.62)
    base = mix(base, C('DD6152'), hz * 0.6)
    base = mix(base, C('6A1218'), np.clip(z, 0, 1) * 0.6)
    base = mix(base, C('8A1B1E'), np.clip(seam, 0, 1) * 0.3)
    base = base * (1 + 0.07 * noise(rng, h, w, 320, 14))[..., None]
    rgb = base * (0.10 + 1.02 * d[..., None]) + s[..., None] * np.array([1, .86, .8]) * 0.24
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
    save('fibre', rgb, vignette(h, w))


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


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with ProcessPoolExecutor(3) as ex:
        for j in [ex.submit(f) for f in (muscle, bundle, fibre)] + [ex.submit(cell, k) for k in (1, 2, 3)]:
            j.result()
