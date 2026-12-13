"""Clean the MediaPipe elbow-angle track (curl-ref-raw.json) into a 30 fps curve for the cartoon rig.

  python3 scripts/curl-curve.py src/reels/coach/ep01/curl-ref-raw.json src/reels/coach/ep01/curl-ref.json

- outliers (tracking glitches, |a - rolling median| > 20 deg) are replaced by the rolling median
- light smoothing (gaussian, sigma 50 ms) keeps the real speed, the hold at the top and the slow lowering
- tops = local minima of the angle (arm fully curled), starts = moment each lift begins
"""
import json
import sys

import numpy as np

src, dst = sys.argv[1], sys.argv[2]
d = json.load(open(src))
t = np.array([f['t'] for f in d['frames']])
a = np.array([f['angle'] for f in d['frames']], float)


def rolling_median(x, w):
    h = w // 2
    p = np.pad(x, h, mode='edge')
    return np.array([np.median(p[i:i + w]) for i in range(len(x))])


med = rolling_median(a, 15)
bad = np.abs(a - med) > 20
a2 = np.where(bad, med, a)
sig = 0.05 * d['fps']
k = np.arange(-int(4 * sig), int(4 * sig) + 1)
g = np.exp(-0.5 * (k / sig) ** 2)
g /= g.sum()
a3 = np.convolve(np.pad(a2, len(k) // 2, mode='edge'), g, mode='valid')

fps = 30
T = np.arange(0, t[-1], 1 / fps)
A = np.interp(T, t, a3)

# reps: local minima well below the straight-arm level
tops, starts = [], []
lo, hi = np.percentile(A, 3), np.percentile(A, 97)
thr = lo + 0.25 * (hi - lo)
i = 0
while i < len(A):
    if A[i] < thr:
        j = i
        while j < len(A) and A[j] < thr:
            j += 1
        m = i + int(np.argmin(A[i:j]))
        tops.append(round(float(T[m]), 3))
        # lift start: walk back from the top to where the arm was within 8 deg of straight
        s = m
        while s > 0 and A[s] < hi - 8:
            s -= 1
        starts.append(round(float(T[s]), 3))
        i = j
    i += 1
# hold at the top: time spent within 6 deg of each minimum
holds = []
for tp in tops:
    m = int(round(tp * fps))
    near = np.nonzero(np.abs(A - A[m]) < 6)[0]
    near = near[np.abs(near - m) < fps]
    holds.append(round(float((near.max() - near.min()) / fps), 3))

out = dict(src=d['src'], arm=d['side'], fps=fps, glitches_fixed=int(bad.sum()),
           tops=tops, starts=starts, holds=holds,
           min=round(float(A.min()), 1), max=round(float(A.max()), 1),
           angle=[round(float(x), 1) for x in A])
json.dump(out, open(dst, 'w'))
print(f'{len(A)} samples @30fps, {bad.sum()} glitch frames fixed, tops={tops}, starts={starts}, holds={holds}, range {A.min():.0f}-{A.max():.0f}')
