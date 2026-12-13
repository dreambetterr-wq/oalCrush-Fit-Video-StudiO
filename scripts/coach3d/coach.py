"""GoalCrush Fit coach — 3D anatomical character built from SDF primitives.

World: metres, z up, the coach faces -y (towards the camera). +x is the coach's LEFT
(screen right in a front view). Every body part is placed in a joint frame whose
columns are (lateral-out, forward, along-the-bone) so anatomy follows the pose.
"""
import numpy as np
from sdf import Prim, rot

I3 = np.eye(3)
FWD = np.array([0.0, -1.0, 0.0])
F0 = np.column_stack([(1.0, 0, 0), (0, -1.0, 0), (0, 0, 1.0)])   # local (lat, fwd, up) -> world


def frame(lat, fwd, along):
    return np.column_stack([lat, fwd, along])


def P(o, F, l):
    return np.asarray(o) + F @ np.asarray(l, float)


def ell(o, F, c, r, k=0.012, op='u', extra=None):
    Fw = F if extra is None else F @ extra
    return Prim('ell', op=op, k=k, c=P(o, F, c), F=Fw, r=r)


def cone(o, F, a, b, r1, r2, k=0.012, op='u'):
    return Prim('rcone', op=op, k=k, a=P(o, F, a), b=P(o, F, b), r1=r1, r2=r2)


DEFAULT_POSE = dict(
    lean=0.0, twist=0.0, breath=0.0, hip_shift=0.0,
    head_yaw=0.0, head_pitch=0.0, head_roll=0.0,
    # arms: flex (forward raise), abd (out), elbow (flex), pron (0 = palm forward/supinated, 1 = palm to thigh)
    armL=dict(flex=0.05, abd=0.10, elbow=0.18, pron=0.85, twist=0.0),
    armR=dict(flex=0.05, abd=0.10, elbow=0.18, pron=0.85, twist=0.0),
    gripL='relaxed', gripR='relaxed', act=0.0,
    legL=dict(flex=0.0, abd=0.03, knee=0.0), legR=dict(flex=0.0, abd=0.03, knee=0.0),
    seated=False,
    face=dict(smile=0.55, open=0.0, blink=0.0, brow=0.0, effort=0.0, look=(0.0, 0.0)),
)


def merge(base, over):
    out = dict(base)
    for k, v in (over or {}).items():
        out[k] = merge(base[k], v) if isinstance(v, dict) and isinstance(base.get(k), dict) else v
    return out


class Rig:
    """Forward kinematics -> joint positions + frames."""

    def __init__(self, pose):
        self.pose = p = merge(DEFAULT_POSE, pose)
        hipz = 0.93
        if p['seated']:
            hipz = 0.50
        self.pelvis_o = np.array([p['hip_shift'], 0.0, hipz + 0.02])
        Rp = rot([0, 0, 1], p['twist'] * 0.3)
        self.Rp = Rp
        self.Fpel = Fp = Rp @ F0
        Rc = Rp @ rot([1, 0, 0], p['lean']) @ rot([0, 0, 1], p['twist'] * 0.7)
        self.Rc = Rc
        self.Fch = Fc = Rc @ F0
        self.chest_o = self.pelvis_o + Fc @ np.array([0, 0.0, 0.35])
        b = p['breath']
        self.breath = b
        # shoulders
        self.sh = {}
        for side, key in ((1, 'armL'), (-1, 'armR')):
            self.sh[side] = self.chest_o + Fc @ np.array([0.185 * side, 0.0, 0.17 + 0.004 * b])
        self.neck_o = self.chest_o + Fc @ np.array([0, -0.005, 0.20])
        Rh = Rc @ rot([0, 0, 1], p['head_yaw']) @ rot([1, 0, 0], p['head_pitch']) @ rot([0, 1, 0], p['head_roll'])
        self.Fh = Fh = Rh @ F0
        self.head_o = self.neck_o + Fc @ np.array([0, 0.0, 0.065]) + Fh @ np.array([0, 0.0, 0.10])
        self.neck_top = self.neck_o + Fc @ np.array([0, 0.0, 0.065])
        # arms
        self.arm = {}
        for side, key in ((1, 'armL'), (-1, 'armR')):
            a = p[key]
            R = Rc @ rot([1, 0, 0], -a['flex']) @ rot([0, 1, 0], -side * a['abd']) @ rot([0, 0, 1], side * a.get('twist', 0))
            lat = R @ np.array([side, 0, 0.0])
            fwd = R @ FWD
            along = R @ np.array([0, 0, -1.0])
            Fu = frame(lat, fwd, along)
            S = self.sh[side]
            E = S + along * 0.300
            axis = np.cross(along, fwd)
            Rf = rot(axis, a['elbow'])
            # pronation spins the forearm about its long axis (0 = palm forward)
            Fo0 = Rf @ Fu
            Rp = rot(Fo0[:, 2], -side * a['pron'] * np.pi / 2)
            Fo = Rp @ Fo0
            W = E + Fo[:, 2] * 0.262
            self.arm[side] = dict(S=S, E=E, W=W, Fu=Fu, Fo=Fo, elbow=a['elbow'], grip=p['gripL' if side == 1 else 'gripR'])
        # legs
        self.leg = {}
        for side, key in ((1, 'legL'), (-1, 'legR')):
            g = p[key]
            H = self.pelvis_o + Fp @ np.array([0.095 * side, 0.0, -0.03])
            R = Rp @ rot([1, 0, 0], -g['flex']) @ rot([0, 1, 0], -side * g['abd'])
            Ft = frame(R @ np.array([side, 0, 0.0]), R @ FWD, R @ np.array([0, 0, -1.0]))
            K = H + Ft[:, 2] * 0.44
            axis = np.cross(Ft[:, 2], Ft[:, 1])
            Fs = rot(axis, -g['knee']) @ Ft
            A = K + Fs[:, 2] * 0.42
            self.leg[side] = dict(H=H, K=K, A=A, Ft=Ft, Fs=Fs)


# ---------------------------------------------------------------- body parts

def torso(r, inflate=0.0, shirt=False):
    o, F, b = r.chest_o, r.Fch, r.breath
    i = inflate
    out = [
        ell(o, F, (0, 0.0, 0.02), (0.150 + i, 0.112 + i + 0.004 * b, 0.19 + i), k=0.03),           # rib cage
        ell(o, F, (0, -0.012, 0.135), (0.180 + i, 0.090 + i, 0.075 + i), k=0.03),                   # shoulder girdle
        ell(o, F, (0, 0.0, -0.16), (0.128 + i, 0.098 + i, 0.15 + i), k=0.035),                      # abdomen
        ell(o, F, (0, -0.005, -0.27), (0.142 + i, 0.104 + i, 0.10 + i), k=0.035),                   # waist / obliques
    ]
    for s in (1, -1):
        out += [
            # pectorals (flattened, upper-outer tilt)
            ell(o, F, (0.072 * s, 0.072 + 0.003 * b, 0.085), (0.088 + i, 0.040 + i, 0.066 + i), k=0.02,
                extra=rot([0, 1, 0], -s * 0.22)),
            ell(o, F, (0.122 * s, -0.025, 0.02), (0.055 + i, 0.075 + i, 0.13 + i), k=0.03),        # lats
            ell(o, F, (0.075 * s, -0.04, 0.200), (0.085 + i, 0.052 + i, 0.040 + i), k=0.025,       # trapezius
                extra=rot([0, 1, 0], s * 0.38)),
        ]
    po, Fp = r.pelvis_o, r.Fpel
    out += [ell(po, Fp, (0, 0.0, 0.0), (0.160 + i, 0.108 + i, 0.11 + i), k=0.04)]
    if not shirt:
        for s in (1, -1):
            out += [ell(po, Fp, (0.066 * s, -0.055, -0.035), (0.085 + i, 0.075 + i, 0.10 + i), k=0.03)]
    return out


def neck(r):
    o, F = r.neck_o, r.Fch
    out = [cone(o, F, (0, 0.0, -0.03), (0, 0.006, 0.075), 0.060, 0.052, k=0.025)]
    Fh, ho = r.Fh, r.head_o
    for s in (1, -1):
        a = ho + Fh @ np.array([0.048 * s, -0.012, -0.055])
        b = o + F @ np.array([0.016 * s, 0.05, -0.012])
        out.append(Prim('rcone', k=0.012, a=a, b=b, r1=0.016, r2=0.013))
    return out


def head(r, face):
    o, F = r.head_o, r.Fh
    sm, op, ef, brow = face['smile'], face['open'], face['effort'], face['brow']
    out = [
        ell(o, F, (0, -0.012, 0.022), (0.079, 0.098, 0.103), k=0.02),              # cranium
        ell(o, F, (0, 0.034, -0.022), (0.070, 0.070, 0.085), k=0.025),             # face mass
        ell(o, F, (0, 0.040, -0.073 - 0.012 * op), (0.063, 0.062, 0.045), k=0.02),  # lower jaw
        ell(o, F, (0, 0.086, -0.100 - 0.012 * op), (0.030, 0.022, 0.022), k=0.015), # chin
        ell(o, F, (0, 0.086, 0.036 - 0.004 * ef), (0.066, 0.020, 0.016), k=0.012),  # brow ridge
    ]
    for s in (1, -1):
        out += [
            ell(o, F, (0.054 * s, 0.006, -0.072 - 0.010 * op), (0.020, 0.040, 0.030), k=0.02),       # jaw angle
            ell(o, F, (0.047 * s, 0.070, -0.004 + 0.006 * sm), (0.024, 0.020, 0.016), k=0.016),      # cheekbone
            ell(o, F, (0.034 * s, 0.083, -0.040 + 0.008 * sm), (0.020, 0.016, 0.017 - 0.002 * sm), k=0.014),  # cheek (smile)
            # ear + concha
            ell(o, F, (0.080 * s, -0.008, 0.004), (0.011, 0.024, 0.032), k=0.006, extra=rot([1, 0, 0], 0.25)),
            ell(o, F, (0.088 * s, -0.004, -0.002), (0.006, 0.013, 0.017), k=0.004, op='s'),
        ]
    # eye sockets
    for s in (1, -1):
        out.append(ell(o, F, (0.0335 * s, 0.092, 0.012), (0.022, 0.017, 0.0165), k=0.008, op='s'))
    # nose
    out += [
        cone(o, F, (0, 0.096, 0.016), (0, 0.116, -0.026), 0.0068, 0.0112, k=0.008),
        ell(o, F, (0, 0.108, -0.034), (0.010, 0.011, 0.0085), k=0.006),
    ]
    for s in (1, -1):
        out += [ell(o, F, (0.0125 * s, 0.100, -0.033), (0.0088, 0.0088, 0.0080), k=0.005)]
        out += [ell(o, F, (0.0095 * s, 0.103, -0.0405), (0.0035, 0.0045, 0.003), k=0.002, op='s')]   # nostrils
    # lips — corners rise and pull back with the smile
    cz = -0.060
    out += [
        ell(o, F, (0, 0.103, cz + 0.004), (0.023 + 0.003 * sm, 0.009, 0.0058), k=0.006),   # upper lip
        ell(o, F, (0, 0.099, cz - 0.0075 - 0.010 * op), (0.020 + 0.002 * sm, 0.0095, 0.0068), k=0.006),
        ell(o, F, (0, 0.098, cz + 0.016), (0.008, 0.006, 0.008), k=0.006),                  # philtrum
    ]
    # mouth line: a chain carved along a smile curve
    n = 9
    for j in range(n):
        u = -1 + 2 * j / (n - 1)
        x = 0.026 * u * (1 + 0.12 * sm)
        z = cz + 0.0005 + (0.0055 * sm - 0.002 * ef) * (u * u) - 0.004 * op * (1 - u * u)
        y = 0.104 - 0.012 * u * u
        rz = 0.0022 + 0.006 * op * (1 - u * u)
        out.append(ell(o, F, (x, y, z), (0.006, 0.010, rz), k=0.0025, op='s'))
    # eyelids (part of the skin)
    for s in (1, -1):
        out += eyelids(r, s, face)
    return out


EYE_R = 0.0136


def eye_center(r, s):
    return P(r.head_o, r.Fh, (0.0335 * s, 0.0745, 0.012))


def eyelids(r, s, face):
    o, F = r.head_o, r.Fh
    c = eye_center(r, s)
    bl = face['blink']
    ef = face['effort']
    sm = face['smile']
    # upper lid edge elevation: open 0.42 rad, closed -0.10
    up = 0.58 - 0.68 * bl - 0.16 * ef - 0.06 * sm
    lo = -0.50 + 0.38 * bl + 0.14 * sm + 0.08 * ef
    fwd = F[:, 1]
    upv = F[:, 2]
    nu = -np.sin(up) * fwd + np.cos(up) * upv          # keep above the edge
    nl = np.sin(lo) * fwd - np.cos(lo) * upv           # keep below the edge
    return [
        Prim('shell', k=0.0025, c=c, r=EYE_R + 0.0013, th=0.0013, n=nu, front=fwd, front_off=0.004),
        Prim('shell', k=0.0025, c=c, r=EYE_R + 0.0011, th=0.0011, n=nl, front=fwd, front_off=0.004),
    ]


def arm(r, side, act):
    a = r.arm[side]
    S, E, W, Fu, Fo = a['S'], a['E'], a['W'], a['Fu'], a['Fo']
    flex = np.clip((a['elbow'] - 0.2) / 2.0, 0, 1)
    c = np.clip(act * (0.35 + 0.65 * flex), 0, 1)          # biceps contraction
    out = [
        cone(S, Fu, (0, 0, 0.02), (0, 0, 0.29), 0.040, 0.034, k=0.02),                          # humerus core
        ell(S, Fu, (0.016, 0.032, 0.045), (0.045, 0.040, 0.078), k=0.02),                         # ant. deltoid
        ell(S, Fu, (0.040, 0.000, 0.052), (0.046, 0.052, 0.085), k=0.02),                         # lat. deltoid
        ell(S, Fu, (0.012, -0.036, 0.048), (0.042, 0.040, 0.074), k=0.02),                        # post. deltoid
        # biceps: shortens and thickens with contraction
        ell(S, Fu, (0.0, 0.030 + 0.010 * c, 0.160 + 0.012 * c), (0.035 + 0.008 * c, 0.033 + 0.013 * c, 0.088 - 0.020 * c), k=0.016),
        ell(S, Fu, (0.027, 0.012, 0.215), (0.022, 0.026, 0.055), k=0.014),                        # brachialis
        ell(S, Fu, (-0.004, -0.032, 0.140), (0.040, 0.036 - 0.004 * flex, 0.105 + 0.008 * flex), k=0.018),  # triceps long
        ell(S, Fu, (0.026, -0.022, 0.110), (0.028, 0.030, 0.075), k=0.016),                       # triceps lateral
        ell(S, Fu, (0.0, -0.006, 0.292), (0.034, 0.030, 0.030), k=0.016),                         # elbow
        ell(S, Fu, (0.0, -0.030, 0.300), (0.014, 0.014, 0.016), k=0.01),                          # olecranon
        cone(E, Fo, (0, 0, 0.02), (0, 0, 0.250), 0.031, 0.022, k=0.018),                          # forearm core
        ell(E, Fo, (0.018, 0.012, 0.075), (0.036, 0.032, 0.092), k=0.02),                         # brachioradialis/ext.
        ell(E, Fo, (-0.012, 0.006, 0.090), (0.033, 0.030, 0.095), k=0.02),                        # flexors
        ell(E, Fo, (0.0, 0.0, 0.252), (0.028, 0.018, 0.020), k=0.012),                            # wrist
    ]
    out += hand(W, Fo, side, a['grip'])
    return out


FINGERS = [  # lateral offset (thumb side +), segment lengths, radius
    (0.025, (0.046, 0.027, 0.021), 0.0098),
    (0.008, (0.049, 0.030, 0.023), 0.0100),
    (-0.009, (0.046, 0.028, 0.022), 0.0094),
    (-0.025, (0.038, 0.022, 0.019), 0.0085),
]
GRIPS = {
    'relaxed': [(0.25, 0.35, 0.20), (0.30, 0.40, 0.22), (0.35, 0.45, 0.25), (0.40, 0.50, 0.28)],
    'fist': [(1.45, 1.55, 0.95), (1.50, 1.60, 1.00), (1.50, 1.60, 1.00), (1.45, 1.55, 0.95)],
    'flat': [(0.05, 0.08, 0.05)] * 4,
}


def hand(W, Fo, side, grip):
    lat, fwd, along = Fo[:, 0], Fo[:, 1], Fo[:, 2]
    Fh = frame(lat, fwd, along)
    out = [
        ell(W, Fh, (0.0, 0.0, 0.050), (0.040, 0.015, 0.050), k=0.012),             # palm
        ell(W, Fh, (0.022, 0.010, 0.030), (0.017, 0.015, 0.028), k=0.01),          # thenar
        ell(W, Fh, (-0.026, 0.006, 0.050), (0.012, 0.013, 0.035), k=0.01),         # hypothenar
    ]
    angs = GRIPS[grip]
    for (lo, segs, rad), (a1, a2, a3) in zip(FINGERS, angs):
        base = W + Fh @ np.array([lo, 0.0, 0.094 - abs(lo) * 0.25])
        d = along.copy()
        pt = base
        rr = rad
        for L, ang in zip(segs, (a1, a2, a3)):
            d = rot(lat, ang) @ d          # curl towards the palm (+fwd)
            nxt = pt + d * L
            out.append(Prim('rcone', k=0.004, a=pt, b=nxt, r1=rr, r2=rr * 0.93))
            pt = nxt
            rr *= 0.9
    # thumb
    tb = W + Fh @ np.array([0.030, 0.012, 0.028])
    if grip == 'fist':
        dirs = [np.array([0.55, 0.55, 0.62]), np.array([-0.15, 0.80, 0.58]), np.array([-0.75, 0.60, 0.25])]
    else:
        dirs = [np.array([0.62, 0.38, 0.68]), np.array([0.30, 0.45, 0.84]), np.array([0.15, 0.50, 0.85])]
    pt = tb
    for L, dl, rr in zip((0.036, 0.031, 0.026), dirs, (0.0125, 0.0108, 0.0098)):
        dl = dl / np.linalg.norm(dl)
        dw = Fh @ dl
        nxt = pt + dw * L
        out.append(Prim('rcone', k=0.005, a=pt, b=nxt, r1=rr, r2=rr * 0.92))
        pt = nxt
    return out


def leg(r, side, inflate=0.0, upto=None):
    g = r.leg[side]
    H, K, A, Ft, Fs = g['H'], g['K'], g['A'], g['Ft'], g['Fs']
    i = inflate
    out = [
        cone(H, Ft, (0, 0, 0.0), (0, 0, 0.43), 0.072 + i, 0.045 + i, k=0.03),
        ell(H, Ft, (0.0, 0.034, 0.19), (0.052 + i, 0.050 + i, 0.17), k=0.025),     # rectus femoris
        ell(H, Ft, (0.036, 0.0, 0.22), (0.046 + i, 0.050 + i, 0.16), k=0.025),     # vastus lateralis
        ell(H, Ft, (-0.030, 0.022, 0.335), (0.040 + i, 0.040 + i, 0.070), k=0.02), # vastus medialis
        ell(H, Ft, (0.0, -0.036, 0.20), (0.052 + i, 0.050 + i, 0.17), k=0.025),    # hamstrings
        ell(H, Ft, (-0.040, 0.0, 0.12), (0.045 + i, 0.050 + i, 0.12), k=0.025),    # adductors
    ]
    if upto == 'thigh':
        return out
    out += [
        ell(H, Ft, (0.0, 0.008, 0.435), (0.045, 0.046, 0.045), k=0.02),            # knee
        ell(H, Ft, (0.0, 0.046, 0.43), (0.022, 0.012, 0.026), k=0.01),             # patella
        cone(K, Fs, (0, 0.008, 0.0), (0, 0.0, 0.40), 0.044 + i, 0.027 + i, k=0.02),
        ell(K, Fs, (-0.017, -0.034, 0.115), (0.035 + i, 0.040 + i, 0.100), k=0.02), # gastroc medial
        ell(K, Fs, (0.020, -0.030, 0.105), (0.030 + i, 0.034 + i, 0.090), k=0.02),  # gastroc lateral
        ell(K, Fs, (0.0, 0.0, 0.40), (0.030 + i, 0.030 + i, 0.032), k=0.015),       # ankle
    ]
    return out


def shoe(r, side, part='upper'):
    g = r.leg[side]
    A = g['A']
    Fs = g['Fs']
    # foot frame: forward = horizontal component of the coach's forward
    fwd = r.Rp @ FWD
    lat = r.Rp @ np.array([side, 0, 0.0])
    Ff = frame(lat, fwd, np.array([0, 0, -1.0]))
    if part == 'upper':
        return [
            ell(A, Ff, (0.0, -0.035, 0.040), (0.044, 0.052, 0.048), k=0.03),
            ell(A, Ff, (0.003, 0.050, 0.058), (0.049, 0.072, 0.038), k=0.03),
            ell(A, Ff, (0.004, 0.125, 0.066), (0.044, 0.050, 0.030), k=0.03),
            cone(A, Ff, (0, -0.01, -0.035), (0, -0.01, 0.03), 0.038, 0.043, k=0.02),           # collar
        ]
    if part == 'sole':
        return [Prim('rbox', k=0.0, c=P(A, Ff, (0.002, 0.045, 0.090)), F=Ff, half=(0.050, 0.140, 0.014), round=0.012)]
    if part == 'sock':
        return [cone(A, Fs, (0, 0, -0.07), (0, 0, 0.0), 0.031, 0.033, k=0.01)]


# ---------------------------------------------------------------- families

def families(pose):
    r = Rig(pose)
    face = r.pose['face']
    act = r.pose['act']
    fam = {}
    skin = torso(r) + neck(r) + head(r, face)
    for s in (1, -1):
        skin += arm(r, s, act if s == 1 else act * 0.0)
    fam['skin'] = dict(prims=skin, h=0.0016)
    legs = []
    for s in (1, -1):
        legs += leg(r, s)
    legs += [ell(r.pelvis_o, r.Fpel, (0, 0.0, 0.0), (0.150, 0.100, 0.10), k=0.04)]
    fam['legs'] = dict(prims=legs, h=0.003)

    # tank top: inflated torso, cut at neckline / armholes / hem
    shirt = torso(r, inflate=0.007, shirt=True)
    o, F = r.chest_o, r.Fch
    cuts = [ell(o, F, (0, 0.06, 0.25), (0.088, 0.13, 0.092), op='s', k=0.01)]          # scoop neck front
    cuts += [ell(o, F, (0, -0.06, 0.26), (0.085, 0.10, 0.055), op='s', k=0.01)]        # back neck
    for s in (1, -1):
        cuts.append(ell(o, F, (0.222 * s, 0.0, 0.115), (0.092, 0.16, 0.11), op='s', k=0.01))   # armholes
    fam['shirt'] = dict(prims=shirt + cuts, h=0.0022, clip=_hem(r, -0.375), wrinkle=r)
    trim = torso(r, inflate=0.0095, shirt=True)
    band = [Prim('custom', k=0.0, lo=c.bbox()[0] - 0.02, hi=c.bbox()[1] + 0.02,
                 fn=_band(c)) for c in cuts]
    fam['trim'] = dict(prims=trim, h=0.0018, clip=_union_clip(band), extra_clip=None)

    # shorts
    shorts = [ell(r.pelvis_o, r.Fpel, (0, 0.0, 0.0), (0.156, 0.106, 0.115), k=0.05)]
    for s in (1, -1):
        shorts += leg(r, s, inflate=0.016, upto='thigh')
    fam['shorts'] = dict(prims=shorts, h=0.0028, clip=_shorts_clip(r))

    fam['socks'] = dict(prims=sum([shoe(r, s, 'sock') for s in (1, -1)], []), h=0.002)
    fam['shoes'] = dict(prims=sum([shoe(r, s, 'upper') for s in (1, -1)], []), h=0.0025)
    fam['soles'] = dict(prims=sum([shoe(r, s, 'sole') for s in (1, -1)], []), h=0.0025)

    fam['hair'] = dict(prims=hair(r), h=0.0016)
    fam['browL'] = dict(prims=brows(r, face, (1,)), h=0.0012)
    fam['browR'] = dict(prims=brows(r, face, (-1,)), h=0.0012)
    fam['beard'] = dict(prims=beard(r, face), h=0.0014)
    return r, fam


def _hem(r, z):
    o, F = r.chest_o, r.Fch
    up = F[:, 2]

    def clip(px, py, pz):
        return -((px - o[0]) * up[0] + (py - o[1]) * up[1] + (pz - o[2]) * up[2] - z)
    return clip


def _band(cut):
    def fn(px, py, pz):
        d = cut.eval(px, py, pz)
        return np.abs(d) - 0.0075
    return fn


def _union_clip(bands):
    def clip(px, py, pz):
        out = None
        for b in bands:
            lo, hi = b.bbox()
            d = b.p['fn'](px, py, pz)
            out = d if out is None else np.minimum(out, d)
        return out
    return clip


def _shorts_clip(r):
    clips = []
    for s in (1, -1):
        g = r.leg[s]
        H, Ft = g['H'], g['Ft']
        clips.append((H + Ft[:, 2] * 0.20, Ft[:, 2], s))
    o, F = r.pelvis_o, r.Fpel
    top = o + F @ np.array([0, 0, 0.095])
    up = F[:, 2]

    def clip(px, py, pz):
        d_top = (px - top[0]) * up[0] + (py - top[1]) * up[1] + (pz - top[2]) * up[2]
        # each leg opening: a plane across the thigh, only for that leg's half
        out = d_top
        for c, n, s in clips:
            dl = (px - c[0]) * n[0] + (py - c[1]) * n[1] + (pz - c[2]) * n[2]
            half = (px - o[0]) * s > 0
            out = np.where(half, np.maximum(out, dl), out)
        return out
    return clip


def hair(r):
    o, F = r.head_o, r.Fh
    out = [
        ell(o, F, (0, -0.015, 0.027), (0.083, 0.102, 0.100), k=0.02),
        ell(o, F, (0, 0.030, 0.082), (0.064, 0.066, 0.040), k=0.03),        # volume on top
        ell(o, F, (0.010, 0.066, 0.074), (0.054, 0.036, 0.028), k=0.025),   # front quiff
        ell(o, F, (0, -0.040, 0.075), (0.072, 0.075, 0.045), k=0.03),
    ]
    out += [
        ell(o, F, (0, 0.105, -0.02), (0.105, 0.075, 0.075), op='s', k=0.012),     # face opening / forehead
        ell(o, F, (0, 0.000, -0.105), (0.12, 0.14, 0.085), op='s', k=0.015),      # below hairline
        ell(o, F, (0, -0.07, -0.085), (0.11, 0.09, 0.06), op='s', k=0.02),        # nape
    ]
    for s in (1, -1):
        out.append(ell(o, F, (0.086 * s, 0.000, -0.004), (0.030, 0.034, 0.050), op='s', k=0.008))  # around ears
    return out


def brows(r, face, sides=(1, -1)):
    o, F = r.head_o, r.Fh
    out = []
    lift = 0.006 * face['brow'] - 0.004 * face['effort']
    inner = -0.004 * face['effort'] + 0.002 * face['brow']
    for s in sides:
        pts = [(0.014, 0.103, 0.031 + inner), (0.033, 0.102, 0.036), (0.052, 0.088, 0.032)]
        for j, (x, y, z) in enumerate(pts):
            out.append(ell(o, F, (x * s, y, z + lift), (0.012, 0.007, 0.0048 - 0.0006 * j), k=0.006,
                           extra=rot([0, 1, 0], -s * (0.25 - 0.25 * j))))
    return out


def beard(r, face):
    """Short beard: the jaw/chin mass, inflated a few mm, kept below a cheek line, mouth cut out."""
    o, F = r.head_o, r.Fh
    op = face['open']
    sm = face['smile']
    i = 0.0012
    out = [
        ell(o, F, (0, 0.040, -0.073 - 0.012 * op), (0.063 + i, 0.062 + i, 0.045 + i), k=0.02),
        ell(o, F, (0, 0.086, -0.100 - 0.012 * op), (0.030 + i, 0.022 + i, 0.022 + i), k=0.015),
        ell(o, F, (0, 0.034, -0.03), (0.070 + i, 0.070 + i, 0.07), k=0.02),
    ]
    for s in (1, -1):
        out.append(ell(o, F, (0.054 * s, 0.006, -0.072 - 0.010 * op), (0.020 + i, 0.040 + i, 0.030 + i), k=0.02))
        out.append(ell(o, F, (0.072 * s, -0.004, -0.010), (0.010, 0.020, 0.040), k=0.015))   # sideburn
    out += [
        ell(o, F, (0, 0.11, 0.02), (0.12, 0.08, 0.052), op='s', k=0.012),               # cheeks stay clean
        ell(o, F, (0, 0.11, -0.058 + 0.002 * sm), (0.030 + 0.004 * sm, 0.05, 0.0105 + 0.006 * op), op='s', k=0.004),  # lips
        ell(o, F, (0, -0.06, -0.02), (0.12, 0.06, 0.14), op='s', k=0.02),               # nothing behind the ears
        ell(o, F, (0, 0.11, -0.046), (0.034, 0.05, 0.013), op='s', k=0.006),           # no moustache
    ]
    return out
