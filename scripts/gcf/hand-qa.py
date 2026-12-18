#!/usr/bin/env python3
"""Hand QA over every probed frame (render-gcf.mjs --log with input prop probe:true).
usage: hand-qa.py [--cuts=f1,f2,...] LABEL=probe.log [LABEL=probe.log ...]
--cuts: first frames of new shots; the frame-to-frame smoothness skips steps across a cut (the pose may jump there).  → per-hand table of joint angles, spread, thumb, wrist, smoothness.
Angles in degrees. Flexion is signed with the coach rig's curl hinge (positive = toward the palm; negative = hyperextension).
"""
import json, sys
import numpy as np

FING = ['Index', 'Middle', 'Ring', 'Pinky']
LIM = {'MCP': (-10, 90), 'PIP': (0, 105), 'DIP': (0, 80)}
FINGER_R = 0.009  # m, approximate finger radius of the mesh


def load(path):
    rows = {}
    for l in open(path):
        l = l.strip()
        if not l:
            continue
        d = json.loads(l)
        rows[(d['x'], d['f'])] = {k: np.array(v) for k, v in d['bones'].items()}
    return rows


def seg_dist(p, a, b):
    ab = b - a
    t = np.clip(np.dot(p - a, ab) / np.dot(ab, ab), 0, 1)
    return np.linalg.norm(p - (a + t * ab))


def metrics(B, side):
    s = 1 if side == 'Left' else -1
    g = lambda n: B[f'{side}{n}']
    hand, fore = g('Hand'), g('ForeArm')
    u = g('HandMiddle1') - hand
    # palm normal toward the palm side (the thumb base is on the palm side of the knuckle plane)
    n = np.cross(g('HandIndex1') - hand, g('HandPinky1') - hand); n /= np.linalg.norm(n)
    if np.dot(g('HandThumb1') - hand, n) < 0:
        n = -n
    out = {}

    def flex(s0, s1, base=None):
        # flexion: rotation of s0 → s1 about the hinge (base × palm normal); positive = toward the palm.
        # The hinge is taken from the finger's metacarpal (base), constant along the finger: with s0 itself it
        # degenerates once a phalanx points along the palm normal (≈ 90° of curl) and gives false spikes.
        h = np.cross(s0 if base is None else base, n); h /= np.linalg.norm(h)
        return np.degrees(np.arctan2(np.dot(np.cross(s0, s1), h), np.dot(s0, s1)))

    def lateral(s0, s1):
        # sideways bend in the palm plane (about the palm normal): should stay near 0
        c = np.cross(s0 / np.linalg.norm(s0), s1 / np.linalg.norm(s1))
        return abs(np.degrees(np.arcsin(np.clip(np.dot(c, n), -1, 1))))

    for f in FING:
        p = [g(f'Hand{f}{j}') for j in range(1, 5)]
        segs = [p[0] - hand, p[1] - p[0], p[2] - p[1], p[3] - p[2]]
        for name, i in (('MCP', 0), ('PIP', 1), ('DIP', 2)):
            out[f'{f}.{name}'] = flex(segs[i], segs[i + 1], segs[0])
        out[f'{f}.lat'] = max(lateral(segs[i], segs[i + 1]) for i in (1, 2))
    pr = lambda v: v - np.dot(v, n) * n
    di, dp = pr(g('HandIndex2') - g('HandIndex1')), pr(g('HandPinky2') - g('HandPinky1'))
    out['spread'] = np.degrees(np.arccos(np.clip(np.dot(di, dp) / np.linalg.norm(di) / np.linalg.norm(dp), -1, 1)))
    t4 = g('HandThumb4')
    idx = [g(f'HandIndex{j}') for j in range(1, 5)]
    out['thumb_gap_cm'] = 100 * min(seg_dist(t4, idx[j], idx[j + 1]) for j in range(3))
    # thumb chain vs index chain: minimum distance between their segments (penetration check)
    th = [g(f'HandThumb{j}') for j in range(1, 5)]
    md = 9
    for j in range(3):
        for k in range(3):
            for q in np.linspace(0, 1, 6):
                md = min(md, seg_dist(th[j] + q * (th[j + 1] - th[j]), idx[k], idx[k + 1]))
    out['thumb_index_min_cm'] = 100 * md
    out['thumb_abd'] = np.degrees(np.arccos(np.clip(np.dot(t4 - th[0], idx[1] - idx[0]) / np.linalg.norm(t4 - th[0]) / np.linalg.norm(idx[1] - idx[0]), -1, 1)))
    fa = hand - fore
    out['wrist_flex'] = flex(fa, u) if np.linalg.norm(np.cross(fa, n)) > 1e-9 else 0.0
    dev = np.degrees(np.arcsin(np.clip(np.dot(np.cross(fa / np.linalg.norm(fa), u / np.linalg.norm(u)), n), -1, 1)))
    out['wrist_dev'] = dev
    # body clearance: closest hand/finger joint to the same-side thigh axis and to the pelvis–spine axis (cm).
    # The mesh is ≈ 8–9 cm from the thigh axis and ≈ 13 cm from the pelvis axis at hand height.
    if f'{side}UpLeg' in B:
        pts = [hand] + [g(f'Hand{f}{j}') for f in FING + ['Thumb'] for j in range(1, 5)]
        out['thigh_cm'] = 100 * min(seg_dist(q, B[f'{side}UpLeg'], B[f'{side}Leg']) for q in pts)
        out['pelvis_cm'] = 100 * min(seg_dist(q, B['Hips'], B['Spine']) for q in pts)
    return out


def report(label, path):
    R = load(path)
    lines = []
    for x in sorted({k[0] for k in R}):
        fr = sorted(f for (xx, f) in R if xx == x)
        for side in ('Left', 'Right'):
            M = [metrics(R[(x, f)], side) for f in fr]
            keys = M[0].keys()
            arr = {k: np.array([m[k] for m in M]) for k in keys}
            viol = 0
            for k, v in arr.items():
                j = k.split('.')[-1]
                if j in LIM:
                    viol += int(((v < LIM[j][0]) | (v > LIM[j][1])).sum())
            ang = [k for k in keys if not k.endswith('cm') and not k.endswith('lat')]
            frs = np.array(fr)
            ok1 = ~np.isin(frs[1:], CUTS)  # step i → i+1 does not land on a cut
            ok2 = ok1[1:] & ok1[:-1]
            step = max(np.abs(np.diff(arr[k]))[ok1].max(initial=0) for k in ang) if len(fr) > 1 else 0
            jerk = max(np.abs(np.diff(arr[k], 2))[ok2].max(initial=0) for k in ang) if len(fr) > 2 else 0
            clr = f"{arr['thigh_cm'].min():.1f} / {arr['pelvis_cm'].min():.1f}" if 'thigh_cm' in arr else 'n/a'
            cur = lambda f: f"{arr[f + '.MCP'].mean() + arr[f + '.PIP'].mean() + arr[f + '.DIP'].mean():.0f}"
            lines.append(
                f"| {label} | {'SLOW' if x < 0 else 'BRISK'} {side[0]} | {fr[0]}–{fr[-1]} ({len(fr)}) | "
                f"{cur('Index')}/{cur('Middle')}/{cur('Ring')}/{cur('Pinky')} | {arr['spread'].min():.0f}–{arr['spread'].max():.0f} | "
                f"{arr['thumb_gap_cm'].min():.1f}–{arr['thumb_gap_cm'].max():.1f} | {arr['thumb_index_min_cm'].min():.1f} | "
                f"{max(arr[f + '.lat'].max() for f in FING):.0f} | {arr['wrist_flex'].min():.0f}–{arr['wrist_flex'].max():.0f} / {arr['wrist_dev'].min():.0f}–{arr['wrist_dev'].max():.0f} | "
                f"{viol} | {step:.1f} / {jerk:.1f} | {clr} |")
    return lines


print('| run | hand | frames (n) | total flexion I/M/R/P ° | index–pinky spread ° | thumb tip–index cm | thumb–index min cm (<0.9 = overlap) | max sideways bend PIP/DIP ° | wrist flex / dev ° | joint-limit violations | max step / max 2nd diff °/frame (within shots) | min clearance to thigh / pelvis axis cm |')
print('|---|---|---|---|---|---|---|---|---|---|---|---|')
CUTS = []
for arg in sys.argv[1:]:
    if arg.startswith('--cuts='):
        CUTS = [int(v) for v in arg[7:].split(',') if v]
        continue
    label, path = arg.split('=', 1)
    print('\n'.join(report(label, path)))
