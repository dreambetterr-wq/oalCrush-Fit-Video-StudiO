import {CameraState} from '../../engine/camera';
import {clamp01, ease} from '../../engine/timeline';

/**
 * Reel #05 "Which one are you?" — a pull-up race, as pure functions of time.
 *
 * 35 s loop. Five coaches on five bars side by side, front view. Each one is a
 * mindset. Counters are story counters (no study, no claim). Every function
 * also works for t < 0: the last second cross-fades into t − 35, so the final
 * frame flows straight into frame 0.
 */
export const SECONDS = 35;
export const LOOP_FADE = 1;

export type CoachId = 'tomorrow' | 'motivation' | 'ego' | 'discipline' | 'obsession';
export const ORDER: CoachId[] = ['tomorrow', 'motivation', 'ego', 'discipline', 'obsession'];

export const ACCENT: Record<CoachId, string> = {
  tomorrow: '#A3A9B3',
  motivation: '#FFD23F',
  ego: '#FF3B3B',
  discipline: '#3D7BFF',
  obsession: '#B05CFF',
};

// ── stage: five stations along x, bars at z = 0, coaches face the camera (+z) ──
export const PITCH = 0.98;
export const STATION_X: Record<CoachId, number> = Object.fromEntries(ORDER.map((id, i) => [id, (i - 2) * PITCH])) as Record<CoachId, number>;

// ── helpers ────────────────────────────────────────────────────────────
export const pr = (t: number, a: number, b: number, e = 'power2.inOut') => ease(e)(clamp01((t - a) / Math.max(1e-4, b - a)));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Rep-phase table from piecewise-linear rate keys (reps/s), integrated both ways from t = 0. */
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
  const i0 = Math.round(-T0 / DT);
  tab[i0] = start;
  for (let i = i0 + 1; i < n; i++) tab[i] = tab[i - 1] + ((rate(T0 + (i - 1) * DT) + rate(T0 + i * DT)) / 2) * DT;
  for (let i = i0 - 1; i >= 0; i--) tab[i] = tab[i + 1] - ((rate(T0 + (i + 1) * DT) + rate(T0 + i * DT)) / 2) * DT;
  const f = (t: number) => {
    const x = (Math.min(T1, Math.max(T0, t)) - T0) / DT;
    const i = Math.min(n - 2, Math.floor(x));
    return lerp(tab[i], tab[i + 1], x - i);
  };
  /** first time the phase reaches `ph` (bisection on the monotone table) */
  const when = (ph: number) => {
    let a = T0;
    let b = T1;
    for (let i = 0; i < 50; i++) {
      const m = (a + b) / 2;
      if (f(m) < ph) a = m;
      else b = m;
    }
    return b;
  };
  return Object.assign(f, {when});
};

// MOTIVATION: explodes out of the gate, fades, last rep = 23, hangs, lets go ~0:10.
const phMotivation = integrate(1.34, [
  [0, 3.0],
  [3, 3.0],
  [6, 2.0],
  [8.5, 1.2],
  [9.6, 0.9],
]);
/** phase where the last lowering ends in a dead hang (23rd rep done) */
const MOT_HANG_PH = 23.58;
export const MOT_HANG = phMotivation.when(MOT_HANG_PH);
export const MOT_RELEASE = Math.max(MOT_HANG + 0.15, 10.0);
export const MOT_STAND = 0.35; // after landing: settle on the feet
export const MOT_SIT = [MOT_RELEASE + 0.9, MOT_RELEASE + 1.9] as const;

// EGO: fast half reps the whole time; its counter jumps (it counts generously). Lets go at 0:20.
export const EGO_RELEASE = 20.0;
const phEgo = integrate(0.3, [
  [0, 2.2],
  [14, 2.3],
  [17, 2.8],
  [19.8, 3.0],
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
/** k range of a half rep: never straight arms, never chin over the bar */
export const EGO_RANGE = [0.45, 0.92] as const;

// DISCIPLINE: one full rep every ~1.7 s. Never changes.
const phDiscipline = integrate(0.3, [[0, 0.6]]);

// OBSESSION: steady, faster when the night comes, a slow last rep in the medium shot; ends highest.
const phObsession = integrate(0.25, [
  [0, 0.65],
  [19, 0.65],
  [23, 1.25],
  [27.8, 1.25],
  [28.2, 0.7],
  [30.4, 0.7],
  [31, 1.1],
]);

export const PHASE: Record<Exclude<CoachId, 'tomorrow'>, (t: number) => number> = {
  motivation: (t) => Math.min(phMotivation(t), MOT_HANG_PH),
  ego: (t) => phEgo(Math.min(t, EGO_RELEASE)),
  discipline: phDiscipline,
  obsession: phObsession,
};

const stepCount = (keys: [number, number][], t: number) => {
  let c = 0;
  for (const [tk, v] of keys) if (t >= tk) c = v;
  return c;
};

/** Counter shown on the scoreboard. A rep counts when the chin reaches the bar (integer phase). */
export const countOf = (id: CoachId, t: number) => {
  if (id === 'tomorrow') return 0;
  if (id === 'ego') return stepCount(EGO_COUNT, t);
  return Math.max(0, Math.floor(PHASE[id](t)));
};

/** Time the counter last changed (for the pop animation). */
export const countChangedAt = (id: CoachId, t: number) => {
  if (id === 'tomorrow') return -99;
  if (id === 'ego') {
    let last = -99;
    for (const [tk] of EGO_COUNT) if (t >= tk) last = tk;
    return last;
  }
  const c = countOf(id, t);
  let a = t - 2;
  let b = t;
  if (countOf(id, a) === c) return -99;
  for (let i = 0; i < 24; i++) {
    const m = (a + b) / 2;
    if (countOf(id, m) === c) b = m;
    else a = m;
  }
  return b;
};

/** Has this coach quit (scoreboard column greys out)? */
export const quitAt: Partial<Record<CoachId, number>> = {tomorrow: -99, motivation: MOT_RELEASE, ego: EGO_RELEASE};

// ── time of day: 0 = day, 1 = sunset, 2 = night (continuous) ───────────
export const dayPhase = (t: number) => {
  if (t < 0) return 0;
  return pr(t, 10, 17, 'sine.inOut') + pr(t, 18, 22, 'sine.inOut');
};
/** Clock in the corner (time-lapse 07:00 → 22:40). */
export const clockMinutes = (t: number) => {
  const k = t < 10 ? t / 10 : t < 22 ? 1 + (t - 10) / 12 : 2 + Math.min(1, (t - 22) / 12);
  const pts = [7 * 60, 12 * 60 + 30, 19 * 60 + 40, 22 * 60 + 40];
  const i = Math.min(2, Math.floor(Math.max(0, k)));
  return Math.round(lerp(pts[i], pts[i + 1], Math.max(0, k) - i));
};
export const LAMP_ON = 20.7;

// ── camera ─────────────────────────────────────────────────────────────
// FRONT view, long lens, close: the five bars fill the frame width. It never
// stops moving: a slow eased push-in, a gentle orbit drift (±~4°) and an up/down
// float, like a drone holding position. Two 3/4 medium shots (EGO's crack,
// OBSESSION's last rep) that keep drifting too.
const FOV = 22;
const FOCAL = 960 / Math.tan(((FOV / 2) * Math.PI) / 180); // px
const tanH = Math.tan(((FOV / 2) * Math.PI) / 180) * (1080 / 1920);
/**
 * Background plate (1080×1920, assets/bg): the camera is matched to it.
 * Horizon at y = PLATE_HORIZON, the stations centred on the gate at x = PLATE_GATE_X.
 */
export const PLATE_HORIZON = 1150;
export const PLATE_GATE_X = 585;
/** Camera height that puts the bars' feet on the sand at ~y 1790 (frame 5.05 m wide). */
const CAM_H = 2.95;
const TAU = Math.PI * 2;
/** Slow periodic wobble (period 35 s multiples, so the loop end matches the start). */
const wob = (t: number, a: [number, number][], ph = 0) => a.reduce((acc, [n, amp], i) => acc + amp * Math.sin((TAU * n * t) / SECONDS + ph + i * 1.7), 0);

/** Wide front camera framing `width` metres, orbiting `yaw` rad around the stage, floating `lift` m. */
const front = (width: number, yaw = 0, lift = 0): CameraState => {
  const d = width / 2 / tanH;
  // the stage is centred in frame (the bars fill it); the plate is shifted so its gate sits behind the middle bar
  const x = 0;
  return {
    position: [x + d * Math.sin(yaw), CAM_H + lift, d * Math.cos(yaw)],
    target: [x, CAM_H + (d * (PLATE_HORIZON - 960)) / FOCAL + lift * 0.6, 0],
    fov: FOV,
  };
};
const medium = (id: CoachId, k: number, t: number): CameraState => {
  // 3/4 from the camera side, the whole body in frame; slow arc + push while it plays
  const x = STATION_X[id];
  const e = ease('sine.inOut')(k);
  const d = 9.6 - e * 0.9;
  const a = 0.74 - e * 0.12;
  const lift = 0.05 * Math.sin(t * 1.3);
  return {position: [x + d * Math.sin(a), 2.0 + lift, d * Math.cos(a)], target: [x - 0.05, 2.12 + lift * 0.5, 0], fov: 30};
};

export type Shot = {cam: CameraState; focus: CoachId | null};
export const MED_EGO = [19.3, 22.4] as const;
export const MED_OBS = [28.0, 30.5] as const;

export const shot = (t: number): Shot => {
  if (t >= MED_EGO[0] && t < MED_EGO[1]) return {cam: medium('ego', (t - MED_EGO[0]) / (MED_EGO[1] - MED_EGO[0]), t), focus: 'ego'};
  if (t >= MED_OBS[0] && t < MED_OBS[1]) return {cam: medium('obsession', (t - MED_OBS[0]) / (MED_OBS[1] - MED_OBS[0]), t), focus: 'obsession'};
  return {cam: wideCam(t), focus: null};
};

export const WIDE_W0 = 5.05;
export const WIDE_W1 = 4.86;
/** The wide front camera at time t. */
export const wideCam = (t: number): CameraState => {
  const push = ease('sine.inOut')(clamp01(t / SECONDS));
  const yaw = wob(t, [[1, 0.055], [3, 0.012]], 0.4);
  const lift = wob(t, [[4, 0.07], [7, 0.025]], 1.1);
  return front(lerp(WIDE_W0, WIDE_W1, push), yaw, lift);
};
/** EGO hits the floor this long after letting go. */
export const EGO_FALL = 0.34;
export const EGO_CRACK = EGO_RELEASE + EGO_FALL;
