#!/usr/bin/env node
/**
 * GOALCRUSH FIT — Procedural Anatomy Builder
 * -------------------------------------------
 * Generates an ORIGINAL, license-free anatomical human figure from signed
 * distance fields (SDF) and meshes it with Surface Nets + Newton projection.
 *
 * Output (public/anatomy/):
 *   anatomy.bin   – packed Float32/Uint32 buffers for every mesh
 *   anatomy.json  – manifest: offsets, counts, label anchors, metadata
 *
 * Meshes:
 *   skin       – full body surface (+ per-vertex `fat` thickness attribute)
 *   skeleton   – simplified skeleton for X-ray shots
 *   muscle:*   – one mesh per muscle group (both sides), with fiber direction
 *
 * Units: metres. Feet at y=0, body faces +Z, height ≈ 1.80.
 *
 * Usage: node scripts/build-anatomy.mjs [--res=0.0065]
 */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.resolve(__dirname, '../public/anatomy');
const argRes = process.argv.find((a) => a.startsWith('--res='));
const RES = argRes ? parseFloat(argRes.split('=')[1]) : 0.0065;

// ---------------------------------------------------------------------------
// SDF primitives (scalar math, no allocations in hot paths)
// ---------------------------------------------------------------------------
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
function smax(a, b, k) {
  return -smin(-a, -b, k);
}

/** Round cone / tapered capsule between a and b with radii r1→r2. */
function roundCone(a, b, r1, r2) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const baba = bax * bax + bay * bay + baz * baz;
  const R = Math.max(r1, r2);
  const fn = (x, y, z) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const t = clamp((pax * bax + pay * bay + paz * baz) / baba, 0, 1);
    const dx = pax - bax * t, dy = pay - bay * t, dz = paz - baz * t;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * t);
  };
  fn.bbox = [[Math.min(a[0], b[0]) - R, Math.min(a[1], b[1]) - R, Math.min(a[2], b[2]) - R], [Math.max(a[0], b[0]) + R, Math.max(a[1], b[1]) + R, Math.max(a[2], b[2]) + R]];
  return fn;
}

/** Rotation matrix from Euler XYZ (radians). Returns row-major 3x3. */
function rotMat(rx = 0, ry = 0, rz = 0) {
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  // R = Rz * Ry * Rx ; we need inverse (transpose) to bring p into local space
  const m = [
    cy * cz, cz * sx * sy - cx * sz, cx * cz * sy + sx * sz,
    cy * sz, cx * cz + sx * sy * sz, -cz * sx + cx * sy * sz,
    -sy, cy * sx, cx * cy,
  ];
  // transpose
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

/** Approximate ellipsoid SDF (Inigo Quilez), optional rotation. */
function ellipsoid(c, r, rot) {
  const m = rot ? rotMat(...rot) : null;
  const R = Math.max(...r);
  const fn = (x, y, z) => {
    let px = x - c[0], py = y - c[1], pz = z - c[2];
    if (m) {
      const qx = m[0] * px + m[1] * py + m[2] * pz;
      const qy = m[3] * px + m[4] * py + m[5] * pz;
      const qz = m[6] * px + m[7] * py + m[8] * pz;
      px = qx; py = qy; pz = qz;
    }
    const k0 = Math.sqrt((px / r[0]) ** 2 + (py / r[1]) ** 2 + (pz / r[2]) ** 2);
    const k1 = Math.sqrt((px / (r[0] * r[0])) ** 2 + (py / (r[1] * r[1])) ** 2 + (pz / (r[2] * r[2])) ** 2);
    return k1 === 0 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  };
  fn.bbox = [[c[0] - R, c[1] - R, c[2] - R], [c[0] + R, c[1] + R, c[2] + R]];
  return fn;
}

/** Smooth union of a list of primitive fns. */
function unionOf(prims, k) {
  return (x, y, z) => {
    let d = prims[0](x, y, z);
    for (let i = 1; i < prims.length; i++) d = smin(d, prims[i](x, y, z), k);
    return d;
  };
}

/** Mirror across X (bilateral symmetry). */
const mirrorX = (f) => (x, y, z) => f(Math.abs(x), y, z);

// ---------------------------------------------------------------------------
// BODY — athletic, anatomical "A-pose" (arms slightly abducted, palms forward)
// ---------------------------------------------------------------------------
const L = {
  // key joints (right side, x > 0)
  shoulder: [0.2, 1.425, -0.01],
  elbow: [0.268, 1.135, -0.025],
  wrist: [0.318, 0.885, 0.01],
  hip: [0.092, 0.93, 0.0],
  knee: [0.105, 0.51, 0.012],
  ankle: [0.11, 0.085, -0.02],
  toe: [0.125, 0.022, 0.12],
};

const bodyParts = [
  // Head & neck
  ellipsoid([0, 1.665, 0.005], [0.077, 0.1, 0.092]),
  ellipsoid([0, 1.605, 0.04], [0.06, 0.055, 0.06]), // jaw/face
  roundCone([0, 1.5, -0.012], [0, 1.6, 0.0], 0.058, 0.05), // neck
  // Torso
  ellipsoid([0, 1.33, 0.0], [0.165, 0.15, 0.105]), // ribcage/chest
  ellipsoid([0.075, 1.335, 0.04], [0.085, 0.07, 0.07], [0, 0, -0.15]), // pec mass
  ellipsoid([0, 1.17, 0.0], [0.14, 0.13, 0.092]), // upper abdomen
  ellipsoid([0, 1.05, 0.005], [0.135, 0.1, 0.095]), // lower abdomen
  ellipsoid([0, 0.955, -0.008], [0.158, 0.095, 0.1]), // pelvis
  roundCone([0.0, 1.425, -0.015], L.shoulder, 0.075, 0.06), // shoulder girdle
  roundCone([0.045, 1.5, -0.035], [0.17, 1.445, -0.025], 0.05, 0.045), // traps
  ellipsoid([0.1, 1.26, -0.05], [0.07, 0.12, 0.06]), // lats
  // Arms
  ellipsoid([0.205, 1.4, -0.005], [0.064, 0.08, 0.07]), // deltoid
  roundCone(L.shoulder, L.elbow, 0.05, 0.038), // upper arm
  ellipsoid([0.235, 1.275, 0.012], [0.04, 0.085, 0.042], [0, 0, 0.22]), // biceps
  ellipsoid([0.232, 1.29, -0.045], [0.042, 0.095, 0.04], [0, 0, 0.22]), // triceps
  roundCone(L.elbow, L.wrist, 0.042, 0.026), // forearm
  ellipsoid([0.282, 1.07, 0.0], [0.042, 0.075, 0.04], [0, 0, 0.2]), // forearm belly
  ellipsoid([0.336, 0.8, 0.018], [0.022, 0.065, 0.042], [0, 0, 0.18]), // hand
  roundCone([0.335, 0.775, 0.045], [0.32, 0.83, 0.06], 0.012, 0.014), // thumb
  // Legs
  ellipsoid([0.085, 0.905, -0.07], [0.088, 0.09, 0.075]), // glutes
  roundCone(L.hip, L.knee, 0.088, 0.05), // thigh
  ellipsoid([0.105, 0.74, 0.03], [0.07, 0.16, 0.065]), // quad mass
  ellipsoid([0.11, 0.53, 0.025], [0.048, 0.045, 0.045]), // knee cap region
  roundCone(L.knee, L.ankle, 0.047, 0.028), // shin
  ellipsoid([0.11, 0.37, -0.035], [0.048, 0.1, 0.05]), // calf
  roundCone([0.11, 0.06, -0.035], L.toe, 0.036, 0.024), // foot
  ellipsoid([0.11, 0.035, -0.045], [0.034, 0.035, 0.045]), // heel
];

const bodyCore = mirrorX(unionOf(bodyParts, 0.035));
const body = bodyCore;

// Subcutaneous fat distribution (metres of thickness at the surface)
function gauss(x, y, z, c, s) {
  const dx = (x - c[0]) / s[0], dy = (y - c[1]) / s[1], dz = (z - c[2]) / s[2];
  return Math.exp(-(dx * dx + dy * dy + dz * dz));
}
function fatThickness(x, y, z) {
  const ax = Math.abs(x);
  return (
    0.004 +
    0.05 * gauss(ax, y, z, [0, 1.06, 0.1], [0.13, 0.12, 0.08]) + // belly
    0.032 * gauss(ax, y, z, [0.15, 1.0, 0.0], [0.06, 0.08, 0.1]) + // love handles
    0.03 * gauss(ax, y, z, [0.1, 0.9, -0.08], [0.08, 0.08, 0.06]) + // glutes/hips
    0.02 * gauss(ax, y, z, [0.13, 0.76, 0.0], [0.06, 0.12, 0.08]) + // thighs
    0.014 * gauss(ax, y, z, [0.08, 1.3, 0.08], [0.07, 0.06, 0.05]) + // chest
    0.012 * gauss(ax, y, z, [0.25, 1.28, -0.04], [0.04, 0.08, 0.04]) + // back of arm
    0.012 * gauss(ax, y, z, [0, 1.58, 0.06], [0.06, 0.03, 0.05]) // chin
  );
}

// ---------------------------------------------------------------------------
// MUSCLES — region volumes intersected with a thin shell under the skin
// ---------------------------------------------------------------------------
const muscleDefs = [
  {
    id: 'pectorals', name: 'Pectoralis Major', group: 'chest', facing: 'front', fiber: [1, 0.25, 0],
    region: [ellipsoid([0.09, 1.335, 0.07], [0.1, 0.078, 0.11], [0, 0, -0.2])],
  },
  {
    id: 'deltoids', name: 'Deltoids', group: 'shoulders', facing: 'side', fiber: [0.2, 1, 0],
    region: [ellipsoid([0.208, 1.405, -0.005], [0.072, 0.1, 0.1])],
  },
  {
    id: 'biceps', name: 'Biceps Brachii', group: 'arms', facing: 'front', fiber: [0.22, 1, 0],
    region: [roundCone([0.222, 1.33, 0.05], [0.262, 1.16, 0.035], 0.042, 0.03)],
  },
  {
    id: 'triceps', name: 'Triceps', group: 'arms', facing: 'back', fiber: [0.22, 1, 0],
    region: [roundCone([0.212, 1.36, -0.07], [0.26, 1.15, -0.065], 0.05, 0.036)],
  },
  {
    id: 'forearms', name: 'Forearm Flexors', group: 'arms', facing: 'front', fiber: [0.2, 1, 0],
    region: [roundCone([0.272, 1.115, 0.0], [0.316, 0.9, 0.015], 0.06, 0.04)],
  },
  {
    id: 'abs', name: 'Rectus Abdominis', group: 'core', facing: 'front', fiber: [0, 1, 0],
    region: [
      ellipsoid([0.043, 1.238, 0.1], [0.036, 0.036, 0.07]),
      ellipsoid([0.045, 1.162, 0.1], [0.037, 0.036, 0.07]),
      ellipsoid([0.045, 1.086, 0.1], [0.037, 0.035, 0.07]),
      ellipsoid([0.04, 0.99, 0.1], [0.033, 0.058, 0.07]),
    ],
    k: 0.002,
  },
  {
    id: 'serratus', name: 'Serratus Anterior', group: 'core', facing: 'side', fiber: [0.6, 1, 0],
    region: [ellipsoid([0.145, 1.245, 0.045], [0.045, 0.06, 0.07], [0, 0, 0.3])],
  },
  {
    id: 'obliques', name: 'Obliques', group: 'core', facing: 'side', fiber: [-0.5, 1, 0],
    region: [ellipsoid([0.13, 1.09, 0.03], [0.07, 0.13, 0.11], [0, 0, 0.2])],
  },
  {
    id: 'traps', name: 'Trapezius', group: 'back', facing: 'back', fiber: [1, -0.4, 0],
    region: [ellipsoid([0.06, 1.44, -0.075], [0.13, 0.11, 0.08], [0, 0, 0.3])],
  },
  {
    id: 'lats', name: 'Latissimus Dorsi', group: 'back', facing: 'back', fiber: [0.6, 1, 0],
    region: [ellipsoid([0.115, 1.225, -0.08], [0.09, 0.15, 0.09], [0, 0, -0.2])],
  },
  {
    id: 'erectors', name: 'Erector Spinae', group: 'back', facing: 'back', fiber: [0, 1, 0],
    region: [roundCone([0.03, 1.27, -0.1], [0.035, 0.99, -0.1], 0.03, 0.036)],
  },
  {
    id: 'glutes', name: 'Gluteus Maximus', group: 'legs', facing: 'back', fiber: [1, -0.7, 0],
    region: [ellipsoid([0.09, 0.9, -0.1], [0.1, 0.11, 0.1])],
  },
  {
    id: 'quadriceps', name: 'Quadriceps', group: 'legs', facing: 'front', fiber: [0.05, 1, 0],
    region: [
      roundCone([0.112, 0.87, 0.06], [0.112, 0.57, 0.05], 0.07, 0.05),
      ellipsoid([0.075, 0.6, 0.05], [0.035, 0.065, 0.045]),
    ],
  },
  {
    id: 'adductors', name: 'Adductors', group: 'legs', facing: 'front', fiber: [-0.3, 1, 0],
    region: [ellipsoid([0.04, 0.77, 0.0], [0.045, 0.12, 0.07], [0, 0, -0.15])],
  },
  {
    id: 'hamstrings', name: 'Hamstrings', group: 'legs', facing: 'back', fiber: [0.05, 1, 0],
    region: [roundCone([0.1, 0.83, -0.08], [0.11, 0.57, -0.06], 0.07, 0.05)],
  },
  {
    id: 'calves', name: 'Gastrocnemius', group: 'legs', facing: 'back', fiber: [0, 1, 0],
    region: [
      ellipsoid([0.088, 0.39, -0.055], [0.035, 0.095, 0.05]),
      ellipsoid([0.135, 0.39, -0.05], [0.035, 0.09, 0.05]),
    ],
    k: 0.002,
  },
  {
    id: 'tibialis', name: 'Tibialis Anterior', group: 'legs', facing: 'front', fiber: [0, 1, 0],
    region: [roundCone([0.13, 0.46, 0.03], [0.12, 0.13, 0.03], 0.032, 0.022)],
  },
];

// Region SDFs + mirrored bounding boxes
for (const def of muscleDefs) {
  def.sdf = mirrorX(unionOf(def.region, def.k ?? 0.01));
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const p of def.region) for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], p.bbox[0][a]); hi[a] = Math.max(hi[a], p.bbox[1][a]); }
  const mx = Math.max(Math.abs(lo[0]), Math.abs(hi[0]));
  def.bbox = [[-mx - 0.01, lo[1] - 0.01, lo[2] - 0.01], [mx + 0.01, hi[1] + 0.01, hi[2] + 0.01]];
}
const overlaps = (a, b) => a[0].every((v, i) => v <= b[1][i]) && b[0].every((v, i) => v <= a[1][i]);

/**
 * Muscles tile the body surface like an écorché: every point is claimed by the
 * nearest region (Voronoi-style), leaving a thin groove between neighbours.
 */
function makeMuscleSdf(def) {
  const region = def.sdf;
  const neighbours = muscleDefs.filter((o) => o !== def && overlaps(o.bbox, def.bbox)).map((o) => o.sdf);
  const GAP = 0.0035;
  return (x, y, z) => {
    const r = region(x, y, z);
    if (r > 0.02) return r;
    let other = Infinity;
    for (const n of neighbours) other = Math.min(other, n(x, y, z));
    const own = Math.max(r, (r - other) * 0.5 + GAP);
    const b = body(x, y, z);
    const bulge = 0.0045 * clamp(-own / 0.02, 0, 1);
    const outer = b + 0.0012 - bulge; // follows the skin, swelling in the belly
    const inner = -(b + 0.025); // ~25mm thick shell
    return smax(smax(own, outer, 0.004), inner, 0.003);
  };
}

// ---------------------------------------------------------------------------
// SKELETON — simplified, stylised (for X-ray shots)
// ---------------------------------------------------------------------------
function ribcage(x, y, z) {
  // thin ellipsoidal shell ∩ periodic rib bands, open at the sternum and below
  const e = ellipsoid([0, 1.28, -0.005], [0.135, 0.17, 0.088])(x, y, z);
  let d = Math.abs(e) - 0.006;
  const pitch = 0.042;
  const m = (((y - 1.1) % pitch) + pitch) % pitch;
  const band = Math.abs(m - pitch / 2) - 0.008; // ~16mm ribs, 26mm gaps
  d = Math.max(d, band);
  if (z > 0.03) d = Math.max(d, 0.022 - Math.abs(x)); // sternum gap
  d = Math.max(d, 1.12 - y, y - 1.44);
  return d;
}
const skeletonParts = [
  ellipsoid([0, 1.675, 0.0], [0.068, 0.085, 0.08]), // skull
  ellipsoid([0, 1.6, 0.035], [0.048, 0.035, 0.045]), // jaw
  roundCone([0, 1.58, -0.03], [0, 0.98, -0.045], 0.016, 0.02), // spine
  roundCone([0, 1.42, 0.075], [0, 1.24, 0.085], 0.016, 0.012), // sternum
  roundCone([0.02, 1.445, 0.03], [0.17, 1.455, -0.005], 0.011, 0.012), // clavicle
  ellipsoid([0, 0.95, -0.02], [0.12, 0.055, 0.06]), // pelvis
  roundCone([0.2, 1.425, -0.015], [0.266, 1.14, -0.028], 0.017, 0.014), // humerus
  roundCone([0.268, 1.13, -0.022], [0.318, 0.89, 0.008], 0.011, 0.01), // radius/ulna
  roundCone([0.095, 0.93, -0.005], [0.105, 0.52, 0.005], 0.022, 0.018), // femur
  roundCone([0.107, 0.5, 0.0], [0.11, 0.09, -0.02], 0.017, 0.012), // tibia
  ellipsoid([0.11, 0.525, 0.04], [0.022, 0.025, 0.012]), // patella
  roundCone([0.11, 0.06, -0.035], [0.124, 0.022, 0.11], 0.02, 0.012), // foot bones
];
const skeletonSdf = mirrorX((x, y, z) => {
  let d = unionOf(skeletonParts, 0.012)(x, y, z);
  return Math.min(d, ribcage(x, y, z));
});

// ---------------------------------------------------------------------------
// Surface Nets mesher with Newton projection and analytic normals
// ---------------------------------------------------------------------------
function gradient(f, x, y, z) {
  const e = 0.0008;
  const gx = f(x + e, y, z) - f(x - e, y, z);
  const gy = f(x, y + e, z) - f(x, y - e, z);
  const gz = f(x, y, z + e) - f(x, y, z - e);
  const l = Math.hypot(gx, gy, gz) || 1;
  return [gx / l, gy / l, gz / l];
}

function mesh(f, bounds, res, label) {
  const t0 = Date.now();
  const [min, max] = bounds;
  const nx = Math.ceil((max[0] - min[0]) / res) + 1;
  const ny = Math.ceil((max[1] - min[1]) / res) + 1;
  const nz = Math.ceil((max[2] - min[2]) / res) + 1;
  const field = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) {
    const z = min[2] + k * res;
    for (let j = 0; j < ny; j++) {
      const y = min[1] + j * res;
      for (let i = 0; i < nx; i++) field[id(i, j, k)] = f(min[0] + i * res, y, z);
    }
  }
  const cellIndex = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
  const pos = [];
  const nrm = [];
  const corners = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const edges = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];
  const v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          const [a, b, d] = corners[c];
          v[c] = field[id(i + a, j + b, k + d)];
          if (v[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [e0, e1] of edges) {
          const a = v[e0], b = v[e1];
          if ((a < 0) === (b < 0)) continue;
          const t = a / (a - b);
          const c0 = corners[e0], c1 = corners[e1];
          sx += c0[0] + (c1[0] - c0[0]) * t;
          sy += c0[1] + (c1[1] - c0[1]) * t;
          sz += c0[2] + (c1[2] - c0[2]) * t;
          n++;
        }
        let px = min[0] + (i + sx / n) * res;
        let py = min[1] + (j + sy / n) * res;
        let pz = min[2] + (k + sz / n) * res;
        // Newton projection onto the true surface (2 steps, bounded)
        for (let it = 0; it < 2; it++) {
          const d = f(px, py, pz);
          const g = gradient(f, px, py, pz);
          const step = clamp(d, -res * 0.6, res * 0.6);
          px -= g[0] * step; py -= g[1] * step; pz -= g[2] * step;
        }
        cellIndex[cid(i, j, k)] = pos.length / 3;
        pos.push(px, py, pz);
        nrm.push(...gradient(f, px, py, pz));
      }
    }
  }
  const idx = [];
  const pushQuad = (a, b, c, d) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const s0 = field[id(i, j, k)] < 0;
        // X edge
        if (s0 !== (field[id(i + 1, j, k)] < 0)) {
          pushQuad(cellIndex[cid(i, j - 1, k - 1)], cellIndex[cid(i, j, k - 1)], cellIndex[cid(i, j, k)], cellIndex[cid(i, j - 1, k)]);
        }
        if (s0 !== (field[id(i, j + 1, k)] < 0)) {
          pushQuad(cellIndex[cid(i - 1, j, k - 1)], cellIndex[cid(i, j, k - 1)], cellIndex[cid(i, j, k)], cellIndex[cid(i - 1, j, k)]);
        }
        if (s0 !== (field[id(i, j, k + 1)] < 0)) {
          pushQuad(cellIndex[cid(i - 1, j - 1, k)], cellIndex[cid(i, j - 1, k)], cellIndex[cid(i, j, k)], cellIndex[cid(i - 1, j, k)]);
        }
      }
    }
  }
  // Orient every triangle consistently with the SDF gradient (outward normals)
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    const nx_ = nrm[a] + nrm[b] + nrm[c], ny_ = nrm[a + 1] + nrm[b + 1] + nrm[c + 1], nz_ = nrm[a + 2] + nrm[b + 2] + nrm[c + 2];
    if (fx * nx_ + fy * ny_ + fz * nz_ < 0) {
      const tmp = idx[t + 1];
      idx[t + 1] = idx[t + 2];
      idx[t + 2] = tmp;
    }
  }
  console.log(`  ${label.padEnd(14)} ${String(pos.length / 3).padStart(7)} verts ${String(idx.length / 3).padStart(7)} tris  (${Date.now() - t0}ms)`);
  return {positions: new Float32Array(pos), normals: new Float32Array(nrm), indices: new Uint32Array(idx)};
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------
const BODY_BOUNDS = [[-0.42, -0.03, -0.22], [0.42, 1.8, 0.24]];

console.log(`GOALCRUSH FIT anatomy builder — resolution ${RES}m`);
const meshes = [];

const skin = mesh(body, BODY_BOUNDS, RES, 'skin');
const fat = new Float32Array(skin.positions.length / 3);
for (let i = 0; i < fat.length; i++) {
  fat[i] = fatThickness(skin.positions[i * 3], skin.positions[i * 3 + 1], skin.positions[i * 3 + 2]);
}
meshes.push({id: 'skin', kind: 'skin', ...skin, extra: {fat}});

const skel = mesh(skeletonSdf, BODY_BOUNDS, RES * 0.85, 'skeleton');
meshes.push({id: 'skeleton', kind: 'skeleton', ...skel});

for (const def of muscleDefs) {
  const m = mesh(makeMuscleSdf(def), def.bbox, RES * 0.7, def.id);
  // label anchor: average of right-side vertices facing the declared direction
  const want = def.facing === 'front' ? [0, 0, 1] : def.facing === 'back' ? [0, 0, -1] : [1, 0, 0];
  let ax = 0, ay = 0, az = 0, n = 0;
  for (let i = 0; i < m.positions.length; i += 3) {
    if (m.positions[i] <= 0.005) continue;
    const d = m.normals[i] * want[0] + m.normals[i + 1] * want[1] + m.normals[i + 2] * want[2];
    if (d < 0.75) continue;
    ax += m.positions[i]; ay += m.positions[i + 1]; az += m.positions[i + 2]; n++;
  }
  const anchor = n ? [ax / n, ay / n, az / n] : [0, 1, 0];
  const fl = Math.hypot(...def.fiber);
  meshes.push({
    id: `muscle:${def.id}`, kind: 'muscle', ...m,
    meta: {muscle: def.id, name: def.name, group: def.group, facing: def.facing, anchor, fiber: def.fiber.map((c) => c / fl)},
  });
}

// Pack into one binary + manifest
fs.mkdirSync(OUT_DIR, {recursive: true});
const chunks = [];
let offset = 0;
const manifest = {
  generator: 'goalcrush-anatomy-builder@1',
  units: 'metres',
  resolution: RES,
  height: 1.8,
  joints: L,
  meshes: [],
};
const addBuffer = (arr) => {
  const buf = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength);
  const entry = {offset, length: arr.length, type: arr instanceof Uint32Array ? 'u32' : 'f32'};
  chunks.push(buf);
  offset += buf.byteLength;
  return entry;
};
for (const m of meshes) {
  const entry = {
    id: m.id, kind: m.kind,
    position: addBuffer(m.positions),
    normal: addBuffer(m.normals),
    index: addBuffer(m.indices),
    ...(m.meta ? {meta: m.meta} : {}),
  };
  if (m.extra) {
    entry.attributes = {};
    for (const [k, arr] of Object.entries(m.extra)) entry.attributes[k] = addBuffer(arr);
  }
  manifest.meshes.push(entry);
}
fs.writeFileSync(path.join(OUT_DIR, 'anatomy.bin'), Buffer.concat(chunks));
fs.writeFileSync(path.join(OUT_DIR, 'anatomy.json'), JSON.stringify(manifest, null, 2));
console.log(`Wrote ${(offset / 1e6).toFixed(1)} MB → public/anatomy/anatomy.bin (+ anatomy.json)`);
