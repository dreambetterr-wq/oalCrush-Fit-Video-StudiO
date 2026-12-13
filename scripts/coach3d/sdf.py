"""Small signed-distance-field modeller: primitives -> smooth union/subtract -> marching cubes.

Every primitive is evaluated only inside its own bounding box, so a full character
(~150 primitives) builds in seconds at 1.5 mm voxels.
"""
import numpy as np
from skimage.measure import marching_cubes

F32 = np.float32


def rot(axis, ang):
    axis = np.asarray(axis, float)
    axis = axis / np.linalg.norm(axis)
    x, y, z = axis
    c, s = np.cos(ang), np.sin(ang)
    C = 1 - c
    return np.array([
        [c + x * x * C, x * y * C - z * s, x * z * C + y * s],
        [y * x * C + z * s, c + y * y * C, y * z * C - x * s],
        [z * x * C - y * s, z * y * C + x * s, c + z * z * C],
    ])


class Prim:
    """kind: ell (c,F,r) | rcone (a,b,r1,r2) | rbox (c,F,half,round) | shell (c,r,th,n) | custom(fn,bbox)."""

    def __init__(self, kind, op='u', k=0.01, **p):
        self.kind, self.op, self.k, self.p = kind, op, k, p

    def bbox(self):
        p = self.p
        if self.kind == 'ell':
            m = max(p['r'])
            c = np.asarray(p['c'])
            return c - m, c + m
        if self.kind == 'rcone':
            a, b = np.asarray(p['a']), np.asarray(p['b'])
            m = max(p['r1'], p['r2'])
            return np.minimum(a, b) - m, np.maximum(a, b) + m
        if self.kind == 'rbox':
            m = np.linalg.norm(p['half']) + p.get('round', 0)
            c = np.asarray(p['c'])
            return c - m, c + m
        if self.kind == 'shell':
            m = p['r'] + p['th'] * 2
            c = np.asarray(p['c'])
            return c - m, c + m
        if self.kind == 'custom':
            return np.asarray(p['lo']), np.asarray(p['hi'])
        raise ValueError(self.kind)

    def eval(self, px, py, pz):
        p = self.p
        if self.kind == 'ell':
            c, F, r = np.asarray(p['c']), np.asarray(p['F']), np.asarray(p['r'], float)
            dx, dy, dz = px - c[0], py - c[1], pz - c[2]
            lx = (F[0, 0] * dx + F[1, 0] * dy + F[2, 0] * dz) / r[0]
            ly = (F[0, 1] * dx + F[1, 1] * dy + F[2, 1] * dz) / r[1]
            lz = (F[0, 2] * dx + F[1, 2] * dy + F[2, 2] * dz) / r[2]
            k0 = np.sqrt(lx * lx + ly * ly + lz * lz)
            k1 = np.sqrt((lx / r[0]) ** 2 + (ly / r[1]) ** 2 + (lz / r[2]) ** 2)
            return (k0 * (k0 - 1) / np.maximum(k1, 1e-9)).astype(F32)
        if self.kind == 'rcone':
            a, b = np.asarray(p['a'], float), np.asarray(p['b'], float)
            r1, r2 = p['r1'], p['r2']
            ba = b - a
            l2 = ba @ ba
            rr = r1 - r2
            a2 = l2 - rr * rr
            il2 = 1.0 / l2
            pax, pay, paz = px - a[0], py - a[1], pz - a[2]
            y = pax * ba[0] + pay * ba[1] + paz * ba[2]
            z = y - l2
            qx, qy, qz = pax * l2 - ba[0] * y, pay * l2 - ba[1] * y, paz * l2 - ba[2] * y
            x2 = qx * qx + qy * qy + qz * qz
            y2 = y * y * l2
            z2 = z * z * l2
            k = np.sign(rr) * rr * rr * x2
            d3 = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
            d1 = np.sqrt(x2 + z2) * il2 - r2
            d2 = np.sqrt(x2 + y2) * il2 - r1
            out = np.where(np.sign(y) * a2 * y2 < k, d2, d3)
            out = np.where(np.sign(z) * a2 * z2 > k, d1, out)
            return out.astype(F32)
        if self.kind == 'rbox':
            c, F, h, rd = np.asarray(p['c']), np.asarray(p['F']), np.asarray(p['half']), p.get('round', 0)
            dx, dy, dz = px - c[0], py - c[1], pz - c[2]
            q = [np.abs(F[0, i] * dx + F[1, i] * dy + F[2, i] * dz) - h[i] + rd for i in range(3)]
            outside = np.sqrt(sum(np.maximum(qi, 0) ** 2 for qi in q))
            inside = np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0)
            return (outside + inside - rd).astype(F32)
        if self.kind == 'shell':
            # spherical shell (eyelid) kept on the side of plane normal n through c
            c, r, th, n = np.asarray(p['c']), p['r'], p['th'], np.asarray(p['n'], float)
            dx, dy, dz = px - c[0], py - c[1], pz - c[2]
            ds = np.abs(np.sqrt(dx * dx + dy * dy + dz * dz) - r) - th
            dp = -(dx * n[0] + dy * n[1] + dz * n[2])
            fr = p.get('front')
            out = np.maximum(ds, dp)
            if fr is not None:
                out = np.maximum(out, -(dx * fr[0] + dy * fr[1] + dz * fr[2]) + p.get('front_off', 0.0))
            return out.astype(F32)
        if self.kind == 'custom':
            return p['fn'](px, py, pz).astype(F32)
        raise ValueError(self.kind)


def smin(a, b, k):
    if k <= 0:
        return np.minimum(a, b)
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def build(prims, h, clip=None, pad=0.01, displace=None):
    """Return (verts, faces) for the smooth union/subtraction of prims (in order).
    clip(px,py,pz)->sdf is intersected at the end; displace adds a field (wrinkles)."""
    los, his = zip(*[p.bbox() for p in prims if p.op == 'u'])
    lo = np.min(los, axis=0) - pad
    hi = np.max(his, axis=0) + pad
    n = np.ceil((hi - lo) / h).astype(int) + 1
    X = (lo[0] + h * np.arange(n[0])).astype(F32)
    Y = (lo[1] + h * np.arange(n[1])).astype(F32)
    Z = (lo[2] + h * np.arange(n[2])).astype(F32)
    D = np.full(n, 1.0, F32)
    for pr in prims:
        a, b = pr.bbox()
        m = pr.k + 3 * h
        i0 = np.clip(np.floor((a - m - lo) / h).astype(int), 0, n)
        i1 = np.clip(np.ceil((b + m - lo) / h).astype(int) + 1, 0, n)
        if np.any(i1 <= i0):
            continue
        sl = (slice(i0[0], i1[0]), slice(i0[1], i1[1]), slice(i0[2], i1[2]))
        px = X[sl[0], None, None]
        py = Y[None, sl[1], None]
        pz = Z[None, None, sl[2]]
        d = pr.eval(px, py, pz)
        d = np.broadcast_to(d, (i1[0] - i0[0], i1[1] - i0[1], i1[2] - i0[2]))
        cur = D[sl]
        if pr.op == 'u':
            D[sl] = smin(d, cur, pr.k)
        elif pr.op == 's':
            D[sl] = -smin(-cur, d, pr.k)  # smooth max(cur, -d)
        elif pr.op == 'i':
            D[sl] = -smin(-cur, -d, pr.k)
    if clip is not None or displace is not None:
        px, py, pz = X[:, None, None], Y[None, :, None], Z[None, None, :]
        if displace is not None:
            D += displace(px, py, pz).astype(F32)
        if clip is not None:
            D = np.maximum(D, clip(px, py, pz).astype(F32))
    D[0, :, :] = D[-1, :, :] = 1
    D[:, 0, :] = D[:, -1, :] = 1
    D[:, :, 0] = D[:, :, -1] = 1
    if D.min() >= 0:
        return np.zeros((0, 3)), np.zeros((0, 3), int)
    v, f, _, _ = marching_cubes(D, 0.0, spacing=(h, h, h), gradient_direction='ascent', allow_degenerate=False)
    return v + lo, f
