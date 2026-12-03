import {CameraState} from '../../engine/camera';
import {clamp01, ease} from '../../engine/timeline';

/**
 * Reel #05 "Which one are you?" — the whole story as pure functions of time.
 *
 * 35 s loop. Five coaches do push-ups side by side; each one is a mindset.
 * Counters are story counters (no study, no claim). Every function also
 * works for t < 0, because the last second cross-fades into t − 35 so the
 * final frame flows straight into frame 0.
 */
export const SECONDS = 35;
export const LOOP_FADE = 1; // last second: cross-fade into t − 35

export type CoachId = 'tomorrow' | 'motivation' | 'ego' | 'discipline' | 'obsession';
export const ORDER: CoachId[] = ['tomorrow', 'motivation', 'ego', 'discipline', 'obsession'];

export const ACCENT: Record<CoachId, string> = {
  tomorrow: '#A3A9B3',
  motivation: '#FFD23F',
  ego: '#FF3B3B',
  discipline: '#3D7BFF',
  obsession: '#B05CFF',
};

// ── stage layout ───────────────────────────────────────────────────────
// Each lane: toe pivot at the origin, body along +x (head to the right).
// Rows recede into depth so the vertical frame stacks them top → bottom.
export const LANE: Record<CoachId, [number, number, number]> = {
  tomorrow: [-0.55, 0, -6.4],
  motivation: [-0.3, 0, -4.8],
  ego: [-0.05, 0, -3.2],
  discipline: [0.2, 0, -1.6],
  obsession: [0.45, 0, 0],
};

// ── helpers ────────────────────────────────────────────────────────────
export const pr = (t: number, a: number, b: number, e = 'power2.inOut') => ease(e)(clamp01((t - a) / Math.max(1e-4, b - a)));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Rep-phase table from piecewise-linear rate keys (reps/s), integrated. */
const DT = 1 / 240;
const T0 = -3;
const T1 = SECONDS + 1;
const integrate = (start: number, keys: [number, number][]) => {
  const rate = (t: number) => {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [ta, ra] = keys[i - 1];
        const [tb, rb] = keys[i];
        return lerp(ra, rb, (t - ta) / (tb - ta));
      }
    }
    return keys[keys.length - 1][1];
  };
  const n = Math.ceil((T1 - T0) / DT) + 1;
  const tab = new Float64Array(n);
  // phase(0) = start; integrate both ways from t = 0
  const i0 = Math.round(-T0 / DT);
  tab[i0] = start;
  for (let i = i0 + 1; i < n; i++) tab[i] = tab[i - 1] + ((rate(T0 + (i - 1) * DT) + rate(T0 + i * DT)) / 2) * DT;
  for (let i = i0 - 1; i >= 0; i--) tab[i] = tab[i + 1] - ((rate(T0 + (i + 1) * DT) + rate(T0 + i * DT)) / 2) * DT;
  return (t: number) => {
    const x = (Math.min(T1, Math.max(T0, t)) - T0) / DT;
    const i = Math.min(n - 2, Math.floor(x));
    return lerp(tab[i], tab[i + 1], x - i);
  };
};

// MOTIVATION: explodes out of the gate (~20 by 0:05), fades, stalls on 23.
const phMotivation = integrate(3.18, [
  [0, 3.6],
  [3, 3.6],
  [5, 2.1],
  [7, 0.75],
  [8.6, 0.32],
  [9.05, 0.2],
]);
export const MOTIVATION_STOP = 9.05;
export const MOTIVATION_SIT = [9.5, 10.6] as const;

// EGO: fast half reps the whole time; its counter jumps (it counts generously).
export const EGO_CRACK = 20.0;
const phEgo = integrate(0.15, [
  [0, 2.1],
  [14, 2.3],
  [17, 3.0],
  [19.6, 3.4],
]);
const EGO_COUNT: [number, number][] = [
  [-99, 0],
  [-0.6, 1],
  [1.1, 3],
  [2.9, 5],
  [4.5, 6],
  [6.0, 8],
  [7.4, 9],
  [8.9, 11],
  [10.5, 12],
  [12.0, 14],
  [13.4, 15],
  [15.0, 16],
  [16.6, 17],
  [18.3, 18],
];

// DISCIPLINE: one perfect rep every 1.4 s. Never changes.
const phDiscipline = integrate(0.45, [[0, 1 / 1.4]]);

// OBSESSION: steady, then speeds up when the night comes; ends highest.
const phObsession = integrate(0.2, [
  [0, 0.74],
  [19.5, 0.76],
  [23, 1.45],
  [27.6, 1.5],
  [28.6, 1.1],
  [31, 1.2],
]);

export const depthOf = (ph: number) => 0.5 - 0.5 * Math.cos(ph * Math.PI * 2);

export type CoachState =
  | {pose: 'plank'; depth: number; look?: number; sag?: number; shake?: number; count: number}
  | {pose: 'phone'; count: number}
  | {pose: 'blend'; from: 'plank' | 'prone'; to: 'prone' | 'sit'; k: number; depth: number; count: number}
  | {pose: 'prone'; count: number}
  | {pose: 'sit'; count: number};

const stepCount = (keys: [number, number][], t: number) => {
  let c = 0;
  for (const [tk, v] of keys) if (t >= tk) c = v;
  return c;
};

/** Time when a stepped counter last changed (for the pop animation). */
export const countChangedAt = (id: CoachId, t: number) => {
  if (id === 'ego') {
    let last = -99;
    for (const [tk] of EGO_COUNT) if (t >= tk) last = tk;
    return last;
  }
  const ph = id === 'motivation' ? phMotivation : id === 'discipline' ? phDiscipline : id === 'obsession' ? phObsession : null;
  if (!ph) return -99;
  // walk back to the last integer crossing (coarse search is fine: rates ≤ 4/s)
  const c = Math.floor(ph(t));
  let a = t - 1.5;
  let b = t;
  if (Math.floor(ph(a)) === c) return -99;
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (Math.floor(ph(m)) === c) b = m;
    else a = m;
  }
  return b;
};

export const coachState = (id: CoachId, t: number): CoachState => {
  switch (id) {
    case 'tomorrow':
      return {pose: 'phone', count: 0};
    case 'motivation': {
      const tt = Math.min(t, MOTIVATION_STOP);
      const ph = phMotivation(tt);
      const count = Math.max(0, Math.floor(ph));
      if (t < MOTIVATION_STOP) {
        const tired = pr(t, 5.5, 9);
        return {pose: 'plank', depth: depthOf(ph), sag: 0.12 * tired, shake: 0.02 * tired, count};
      }
      // stall at the bottom, drop, then sit up exhausted
      const drop = pr(t, MOTIVATION_STOP, MOTIVATION_STOP + 0.35, 'power2.in');
      if (t < MOTIVATION_SIT[0]) return {pose: 'blend', from: 'plank', to: 'prone', k: drop, depth: depthOf(ph), count};
      const sit = pr(t, MOTIVATION_SIT[0], MOTIVATION_SIT[1], 'power2.inOut');
      if (sit < 1) return {pose: 'blend', from: 'prone', to: 'sit', k: sit, depth: 1, count};
      return {pose: 'sit', count};
    }
    case 'ego': {
      const count = stepCount(EGO_COUNT, t);
      if (t < EGO_CRACK) {
        const ph = phEgo(t);
        // half range only (never below ~40 % depth)
        const d = 0.38 * depthOf(ph);
        const look = 0.55 * (pr(t, 1.6, 2.1) - pr(t, 3.4, 3.9) + pr(t, 6.3, 6.8) - pr(t, 8.9, 9.4) + pr(t, 12.2, 12.7) - pr(t, 13.6, 14.1) + pr(t, 16.0, 16.4) - pr(t, 17.4, 17.9));
        return {pose: 'plank', depth: d, look, shake: 0.03 * pr(t, 16, 19.8), sag: 0.05 * pr(t, 15, 19.8), count};
      }
      const k = pr(t, EGO_CRACK, EGO_CRACK + 0.22, 'power3.in');
      if (k < 1) return {pose: 'blend', from: 'plank', to: 'prone', k, depth: 0.38 * depthOf(phEgo(EGO_CRACK)), count};
      return {pose: 'prone', count};
    }
    case 'discipline': {
      const ph = phDiscipline(t);
      return {pose: 'plank', depth: depthOf(ph), count: Math.max(0, Math.floor(ph))};
    }
    case 'obsession': {
      const ph = phObsession(t);
      return {pose: 'plank', depth: depthOf(ph), count: Math.max(0, Math.floor(ph))};
    }
  }
};

// ── time of day ────────────────────────────────────────────────────────
/** 0 = day, 1 = sunset, 2 = night (continuous). */
export const dayPhase = (t: number) => {
  if (t < 0) return 0;
  return pr(t, 10, 17, 'sine.inOut') + pr(t, 18, 22, 'sine.inOut');
};
/** Clock shown in the corner (time-lapse 07:00 → 22:40). */
export const clockMinutes = (t: number) => {
  const k = t < 10 ? t / 10 : t < 22 ? 1 + (t - 10) / 12 : 2 + Math.min(1, (t - 22) / 12);
  // 0→07:00, 1→12:30, 2→19:40, 3→22:40 (piecewise)
  const pts = [7 * 60, 12 * 60 + 30, 19 * 60 + 40, 22 * 60 + 40];
  const i = Math.min(2, Math.floor(Math.max(0, k)));
  return Math.round(lerp(pts[i], pts[i + 1], Math.max(0, k) - i));
};
export const STREETLAMP_ON = 20.7;

// ── camera ─────────────────────────────────────────────────────────────
const WIDE: CameraState = {position: [2.05, 7.4, 6.6], target: [0.2, 0.15, -3.45], fov: 37};
const mixCam = (a: CameraState, b: CameraState, k: number): CameraState => ({
  position: [lerp(a.position[0], b.position[0], k), lerp(a.position[1], b.position[1], k), lerp(a.position[2], b.position[2], k)],
  target: [lerp(a.target[0], b.target[0], k), lerp(a.target[1], b.target[1], k), lerp(a.target[2], b.target[2], k)],
  fov: lerp(a.fov, b.fov, k),
  roll: lerp(a.roll ?? 0, b.roll ?? 0, k),
});
const offset = (c: CameraState, d: [number, number, number]): CameraState => ({
  ...c,
  position: [c.position[0] + d[0], c.position[1] + d[1], c.position[2] + d[2]],
  target: [c.target[0] + d[0], c.target[1] + d[1], c.target[2] + d[2]],
});
/** A low three-quarter close-up from in front of the coach's head. */
const close = (id: CoachId, dolly: number, side = 1): CameraState => {
  const [x, , z] = LANE[id];
  return {
    position: [x + 4.7 - dolly * 0.45, 1.45 - dolly * 0.15, z + side * (1.25 - dolly * 0.2)],
    target: [x + 0.75, 0.32, z],
    fov: 34,
  };
};

export type Shot = {cam: CameraState; focus: CoachId | null};
export const CLOSE_QUIT = [8.6, 11.6] as const;
export const CLOSE_CRACK = [19.55, 21.9] as const;
export const CLOSE_OBS = [28, 29.6] as const;
export const CLOSE_DIS = [29.6, 31] as const;

export const shot = (t: number): Shot => {
  if (t >= CLOSE_QUIT[0] && t < CLOSE_QUIT[1]) return {cam: close('motivation', pr(t, CLOSE_QUIT[0], CLOSE_QUIT[1], 'none'), -1), focus: 'motivation'};
  if (t >= CLOSE_CRACK[0] && t < CLOSE_CRACK[1]) {
    const c = close('ego', pr(t, CLOSE_CRACK[0], CLOSE_CRACK[1], 'none'));
    return {cam: c, focus: 'ego'};
  }
  if (t >= CLOSE_OBS[0] && t < CLOSE_OBS[1]) return {cam: close('obsession', 0.4 + pr(t, CLOSE_OBS[0], CLOSE_OBS[1], 'none')), focus: 'obsession'};
  if (t >= CLOSE_DIS[0] && t < CLOSE_DIS[1]) return {cam: close('discipline', 0.4 + pr(t, CLOSE_DIS[0], CLOSE_DIS[1], 'none'), -1), focus: 'discipline'};
  // wide: gentle lateral dolly through the day; night pushes in toward the last two
  const drift = 0.12 * Math.sin((t / SECONDS) * Math.PI * 2);
  let cam = offset(WIDE, [drift, 0, 0]);
  if (t >= 22 && t < 28) {
    const k = 0.6 * pr(t, 22, 28, 'sine.inOut');
    cam = mixCam(cam, {position: [1.95, 5.7, 5.5], target: [0.3, 0.2, -2.1], fov: 37}, k);
  }
  return {cam, focus: null};
};
