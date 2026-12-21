"""
MoveKit V4: per-muscle masks so the narration can light one muscle group at a time.

The source's baked overlay covers the quadriceps and the gluteus maximus. The two are told apart by geometry: the
thigh axis is found from the saturated quadriceps strips, and the overlay behind / above the hip end of that axis is
the gluteus maximus; the rest is the quadriceps. For every image the motion uses, this writes
  mq_<frame>.webp  quadriceps mask (alpha)     mg_<frame>.webp  gluteus maximus mask (alpha)
and thigh.json: the thigh axis of each image (hip end and knee end of the quadriceps overlay, by principal axis),
used to place the adductor x-ray overlay: the adductors lie on the inner thigh, hidden in this side view, and have no
overlay in the source.
Run: python3 scripts/gcf/movekit/build-masks-v4.py [--force]
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
DIR = ROOT / 'public/gcf/movekit/barbell-squat'
M = json.loads((DIR / 'motion.json').read_text())
names = sorted(set(M['deep']['img']) | set(M['half']['img']))
force = '--force' in sys.argv
thigh = {}


def save(alpha, path, shape):
    m = np.zeros(alpha.shape + (4,), np.uint8)
    m[..., :3] = 255
    m[..., 3] = (np.clip(alpha, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(m, 'RGBA').resize((shape[1] // 2, shape[0] // 2), Image.BILINEAR).save(path, quality=80, method=6)


for nm in names:
    X = np.asarray(Image.open(DIR / f'{nm}.webp').convert('RGBA')).astype(np.float32)
    r, g, b, a = (X[..., k] for k in range(4))
    red = np.clip((r - (g + b) / 2 - 18) / 55, 0, 1) * (a / 255)  # any overlay (as m_)
    sat = np.clip((r - g - 60) / 40, 0, 1)  # saturated red: the quadriceps strips
    # thigh axis from the solid quadriceps strips
    yy, xx = np.nonzero(sat * red > 0.5)
    P = np.stack([xx, yy], 1).astype(float)
    c = P.mean(0)
    w, v = np.linalg.eigh(np.cov((P - c).T))
    ax = v[:, -1]
    proj = (P - c) @ ax
    e1, e2 = c + ax * np.percentile(proj, 3), c + ax * np.percentile(proj, 97)
    hip, knee = (e1, e2) if e1.sum() < e2.sum() else (e2, e1)  # hip end: up / back of the knee end
    width = float(np.percentile(np.abs((P - c) @ v[:, 0]), 90) * 2)
    thigh[nm] = [round(float(hip[0]), 1), round(float(hip[1]), 1), round(float(knee[0]), 1), round(float(knee[1]), 1), round(width, 1)]
    # region by geometry: t along the thigh (0 hip end, 1 knee end), s across it (+ = posterior side)
    L = np.linalg.norm(knee - hip)
    u = (knee - hip) / L
    n = np.array([-u[1], u[0]])  # posterior normal (figure faces right)
    H, W = r.shape
    gy, gx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = ((gx - hip[0]) * u[0] + (gy - hip[1]) * u[1]) / L
    sp = (gx - hip[0]) * n[0] + (gy - hip[1]) * n[1]
    glute_zone = np.clip((0.15 - t) / 0.12, 0, 1) * np.clip((sp + 0.3 * width) / 20, 0, 1)  # behind and above the hip end
    glute_zone = np.maximum(glute_zone, np.clip((sp - 0.9 * width) / 15, 0, 1) * (t < 0.45))  # buttock, posterior
    q = cv2.GaussianBlur(red * (1 - glute_zone), (0, 0), 1.2)
    pink = np.clip((r - (g + b) / 2 - 6) / 28, 0, 1) * (a / 255)  # the glute overlay is a paler pink
    gl = cv2.GaussianBlur(pink * glute_zone, (0, 0), 1.2)
    if force or not (DIR / f'mq_{nm}.webp').exists():
        save(q, DIR / f'mq_{nm}.webp', X.shape)
        save(gl, DIR / f'mg_{nm}.webp', X.shape)

(DIR / 'thigh.json').write_text(json.dumps(thigh))
print(len(names), 'images; e.g.', {k: thigh[k] for k in ('f128', 'f157', 'f201') if k in thigh})
