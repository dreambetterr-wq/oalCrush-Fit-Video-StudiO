import {CameraState} from '../../engine/camera';
import {clamp01, ease} from '../../engine/timeline';
import {Face, face, FACE0, mixFace} from '../../coach/face';

/**
 * Reel #05 v2 "Which one are you?" — a pull-up race, as pure functions of time.
 *
 * 35 s loop, time-lapse from morning to night. Story counters (no study, no claim):
 * MOTIVATION 23 (quits ~0:08), EGO 41 (falls ~0:16), OBSESSION 67 (collapses ~0:26),
 * DISCIPLINE keeps going alone under the street lamp and wins with 70. TOMORROW 0:
 * he sits on a chair in front with his phone the whole time.
 * Every function also works for t < 0: the last second cross-fades into t − 35.
 */
export const SECONDS = 35;
export const LOOP_FADE = 1;

export type CoachId = 'tomorrow' | 'motivation' | 'ego' | 'discipline' | 'obsession';
export const ORDER: CoachId[] = ['tomorrow', 'motivation', 'ego', 'discipline', 'obsession'];
export const BAR_COACHES: CoachId[] = ['motivation', 'ego', 'discipline', 'obsession'];

export const ACCENT: Record<CoachId, string> = {
  tomorrow: '#A3A9B3',
  motivation: '#FFD23F',
  ego: '#FF3B3B',
  discipline: '#8BD23F',
  obsession: '#B05CFF',
};
export const LIME = '#B5FF3A';

// ── stage: five bar stations along x (z = 0, coaches face +z, the camera) ──
export const PITCH = 0.98;
export const STATION_X: Record<CoachId, number> = Object.fromEntries(ORDER.map((id, i) => [id, (i - 2) * PITCH])) as Record<CoachId, number>;
/** Where each coach stands: TOMORROW sits on a chair in front of his empty bar (big, front left). */
export const LANE: Record<CoachId, [number, number, number]> = {
  // under his own (empty) bar, just in front of the row: same depth as the others in the front view
  tomorrow: [STATION_X.tomorrow, 0, 0.45],
  motivation: [STATION_X.motivation, 0, 0],
  ego: [STATION_X.ego, 0, 0],
  discipline: [STATION_X.discipline, 0, 0],
  obsession: [STATION_X.obsession, 0, 0],
};

// ── helpers ────────────────────────────────────────────────────────────
export const pr = (t: number, a: number, b: number, e = 'power2.inOut') => ease(e)(clamp01((t - a) / Math.max(1e-4, b - a)));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 1 inside [a, b] with soft edges (fade in/out over `f` s). */
export const win = (t: number, a: number, b: number, f = 0.2) => pr(t, a - f, a, 'power1.out') * (1 - pr(t, b, b + f, 'power1.in'));

/**
 * Monotone cubic (Fritsch–Carlson) through (t, phase) keys; linear outside.
 * Phase counts reps: an integer = arriving at the top (the counter ticks), n + 0.58 = dead hang.
 */
const curve = (keys: [number, number][]) => {
  const n = keys.length;
  const d = keys.slice(0, -1).map(([t0, p0], i) => (keys[i + 1][1] - p0) / (keys[i + 1][0] - t0));
  const m = keys.map((_, i) => (i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2));
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      m[i] = tau * a * d[i];
      m[i + 1] = tau * b * d[i];
    }
  }
  return (t: number) => {
    if (t <= keys[0][0]) return keys[0][1] + m[0] * (t - keys[0][0]);
    if (t >= keys[n - 1][0]) return keys[n - 1][1] + m[n - 1] * (t - keys[n - 1][0]);
    let i = 0;
    while (t > keys[i + 1][0]) i++;
    const [t0, p0] = keys[i];
    const [t1, p1] = keys[i + 1];
    const h = t1 - t0;
    const u = (t - t0) / h;
    const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
    const h10 = u ** 3 - 2 * u ** 2 + u;
    const h01 = -2 * u ** 3 + 3 * u ** 2;
    const h11 = u ** 3 - u ** 2;
    return h00 * p0 + h10 * h * m[i] + h01 * p1 + h11 * h * m[i + 1];
  };
};

// MOTIVATION: explodes out of the gate, burns out. Last rep 23, hangs, lets go ~0:08.
export const MOT_RELEASE = 8.05;
const phMot = curve([
  [0, 0.3],
  [2, 9.2],
  [4, 15.6],
  [6, 20.4],
  [7.45, 23.0],
  [7.95, 23.58],
]);
// EGO: fast half reps, every half rep counts. 41 at ~0:16, then he lets go and falls (BRUK!).
export const EGO_RELEASE = 16.1;
export const EGO_FALL = 0.34;
export const EGO_LAND = EGO_RELEASE + EGO_FALL;
const phEgo = curve([
  [0, 0.4],
  [8, 20.8],
  [13, 33.6],
  [15.9, 41.2],
]);
export const EGO_RANGE = [0.45, 0.9] as const;
// OBSESSION: relentless, faster and faster ("MORE! MORE!"), then panic and collapse at ~0:26 (KRAK!).
export const OBS_RELEASE = 26.0;
export const OBS_FALL = 0.3;
export const OBS_LAND = OBS_RELEASE + OBS_FALL;
const phObs = curve([
  [0, 0.25],
  [6, 15.2],
  [13, 36.4],
  [20, 55.2],
  [24, 64.2],
  [25.35, 67.0],
  [25.95, 67.58],
]);
// DISCIPLINE: neck and neck with OBSESSION (1–3 reps behind) until OBSESSION collapses at
// ~0:26, then alone under the lamp, slower but steady; rep 70 at 0:29.6 (the win), then a calm hang.
export const DIS_WIN = 29.6;
const phDisCurve = curve([
  [0, 0],
  [6, 14.0],
  [13, 34.2],
  [20, 53.4],
  [24, 62.6],
  [25.35, 65.4],
  [26.4, 67.0],
  [28.0, 68.4],
  [DIS_WIN, 70.0],
]);
/** after the win he holds the top of rep 70 (chin over the bar) through the close-up, then lowers into the end card */
const phDis = (t: number) => (t <= DIS_WIN ? phDisCurve(t) : t <= END_CARD ? 70 : Math.min(70.58, 70 + 0.75 * (t - END_CARD)));

export const PHASE: Record<Exclude<CoachId, 'tomorrow'>, (t: number) => number> = {
  motivation: (t) => Math.min(phMot(t), 23.58),
  ego: (t) => phEgo(Math.min(t, EGO_RELEASE)),
  obsession: (t) => Math.min(phObs(t), 67.58),
  discipline: phDis,
};

/** Counter: a rep counts when the chin reaches the bar (EGO: every half rep). */
export const countOf = (id: CoachId, t: number) => (id === 'tomorrow' ? 0 : Math.max(0, Math.floor(PHASE[id](t))));
/** Time the counter last changed (for the pop). */
export const countChangedAt = (id: CoachId, t: number) => {
  if (id === 'tomorrow') return -99;
  const c = countOf(id, t);
  let a = t - 1.5;
  let b = t;
  if (countOf(id, a) === c) return -99;
  for (let i = 0; i < 22; i++) {
    const m = (a + b) / 2;
    if (countOf(id, m) === c) b = m;
    else a = m;
  }
  return b;
};
export const quitAt: Partial<Record<CoachId, number>> = {motivation: MOT_RELEASE, ego: EGO_RELEASE, obsession: OBS_RELEASE};

// ── TOMORROW's chair actions ───────────────────────────────────────────
export const TOM = {
  laugh: [[1.1, 2.5], [15.9, 17.2]] as [number, number][],
  wave: [3.3, 5.0] as const,
  yawn: [10.9, 12.5] as const,
  sleep: [19.4, 32.7] as const,
  wake: 32.75,
  say: [33.15, 34.35] as const,
};
export const tomWeights = (t: number) => ({
  laugh: Math.max(...TOM.laugh.map(([a, b]) => win(t, a, b, 0.25))),
  wave: win(t, TOM.wave[0], TOM.wave[1], 0.35),
  stretch: win(t, TOM.yawn[0], TOM.yawn[1], 0.45),
  sleep: pr(t, TOM.sleep[0], TOM.sleep[0] + 1.0) * (1 - pr(t, TOM.wake, TOM.wake + 0.25, 'power2.out')),
  raise: win(t, TOM.say[0] - 0.1, TOM.say[1], 0.25),
});

// ── speech bubbles / sound words ───────────────────────────────────────
export type Line = {id: CoachId; key: 'gotThis' | 'monday' | 'best' | 'more' | 'later' | 'tomorrow'; t0: number; t1: number};
export const LINES: Line[] = [
  {id: 'motivation', key: 'gotThis', t0: 7.75, t1: 9.2},
  {id: 'tomorrow', key: 'later', t0: 3.55, t1: 5.0},
  {id: 'ego', key: 'best', t0: 5.6, t1: 7.4},
  {id: 'motivation', key: 'monday', t0: 9.4, t1: 10.9},
  {id: 'obsession', key: 'more', t0: 13.2, t1: 15.0},
  {id: 'tomorrow', key: 'tomorrow', t0: TOM.say[0], t1: TOM.say[1]},
];
export const speaking = (id: CoachId, t: number) => LINES.some((l) => l.id === id && t >= l.t0 && t <= l.t1);

// ── faces ──────────────────────────────────────────────────────────────
const blink = (t: number, seed: number) => {
  const p = (t + seed * 1.37) % (2.7 + seed * 0.4);
  return p > 0 && p < 0.13 ? 1 - Math.sin((p / 0.13) * Math.PI) : 1;
};
const talk = (t: number) => 0.25 + 0.35 * Math.abs(Math.sin(t * 11));
const closeEyes = (f: Face, k: number) => ({...f, open: lerp(f.open, 0, k), happy: f.happy * (1 - k)});

export const faceOf = (id: CoachId, t: number): Face => {
  let f: Face;
  switch (id) {
    case 'tomorrow': {
      const w = tomWeights(t);
      const lazy = face({lid: 0.45, smile: 0.65, smirk: 0.35, lookY: -0.7, lookX: -0.1, brow: 0.1});
      f = lazy;
      f = mixFace(f, face({happy: 1, smile: 1, mouth: 0.8, blush: 0.8, brow: 0.5}), w.laugh);
      f = mixFace(f, face({lid: 0.3, smile: 0.8, smirk: 0.4, mouth: 0.15, brow: 0.3, lookY: 0}), w.wave);
      f = mixFace(f, face({open: 0, mouth: 1, wide: 0.75, smile: -0.1, brow: 0.6}), w.stretch);
      f = mixFace(f, face({open: 0, mouth: 0.18, wide: 0.5, smile: 0.1, brow: -0.2}), w.sleep);
      // startled awake, then the promise
      const wake = win(t, TOM.wake, TOM.say[0], 0.12);
      f = mixFace(f, face({open: 1.45, brow: 1, mouth: 0.5, wide: 0.6}), wake);
      f = mixFace(f, face({lid: 0.15, smile: 0.9, brow: 0.6, mouth: talk(t), lookY: 0}), win(t, TOM.say[0], TOM.say[1], 0.12));
      if (w.sleep < 0.5 && w.stretch < 0.5 && w.laugh < 0.5) f = {...f, open: f.open * blink(t, 0)};
      return f;
    }
    case 'motivation': {
      const excited = face({open: 1.2, brow: 0.8, smile: 1, mouth: 0.55, wide: 1.1});
      const effort = face({open: 0.7, tilt: 0.3, teeth: 0.8, smile: 0.2, brow: 0.2, sweat: 0.4});
      const exhausted = face({lid: 0.6, tilt: -0.8, brow: -0.2, smile: -0.45, mouth: 0.35, wide: 0.8, sweat: 1, lookY: -0.4});
      f = mixFace(excited, effort, pr(t, 3.2, 5.2));
      f = mixFace(f, exhausted, pr(t, 6.0, 7.6));
      if (speaking('motivation', t)) f = {...f, mouth: Math.max(f.mouth, talk(t))};
      return {...f, open: f.open * blink(t, 1)};
    }
    case 'ego': {
      const smug = face({lid: 0.45, smirk: 0.8, smile: 0.6, brow: 0.35, tilt: -0.2, lookX: 0.6});
      const angry = face({tilt: 1, open: 0.85, teeth: 1, smile: -0.7, brow: -0.4, sweat: 0.5});
      const shock = face({open: 1.5, brow: 1, mouth: 0.95, wide: 0.6, smile: -0.2});
      const dazed = face({open: 0.9, tilt: -0.7, brow: 0.2, mouth: 0.4, wide: 0.7, smile: -0.6, sweat: 0.8, lookY: -0.3});
      f = smug;
      // looks at the others while bragging
      f = {...f, lookX: lerp(0.6, -0.9, win(t, 5.4, 7.4, 0.3))};
      f = mixFace(f, angry, pr(t, 12.4, 13.4));
      f = mixFace(f, shock, pr(t, EGO_RELEASE - 0.1, EGO_RELEASE + 0.12));
      f = mixFace(f, dazed, pr(t, EGO_LAND + 0.9, EGO_LAND + 1.6));
      if (speaking('ego', t)) f = {...f, mouth: Math.max(f.mouth, talk(t) * 0.8)};
      return {...f, open: f.open * blink(t, 2)};
    }
    case 'discipline': {
      const calm = face({lid: 0.2, brow: -0.15, tilt: 0.25, smile: 0.1, lookY: 0.1});
      const proud = face({happy: 1, smile: 1, mouth: 0.45, brow: 0.4});
      f = mixFace(calm, proud, pr(t, DIS_WIN + 0.05, DIS_WIN + 0.4));
      return {...f, open: f.open * blink(t, 3)};
    }
    case 'obsession': {
      const intense = face({open: 1.15, tilt: 0.9, brow: -0.2, teeth: 1, smile: -0.2, wide: 1.1, sweat: 0.3});
      const shout = face({open: 1.2, tilt: 1, mouth: 0.9, wide: 1.2, smile: -0.1, sweat: 0.4});
      const panic = face({open: 1.45, tilt: -1, brow: 0.9, mouth: 0.6, wide: 0.8, smile: -0.8, sweat: 1});
      const spent = face({lid: 0.7, tilt: -0.6, mouth: 0.5, wide: 0.8, smile: -0.5, sweat: 1, lookY: -0.5});
      f = intense;
      if (speaking('obsession', t)) f = {...shout, mouth: 0.55 + 0.45 * Math.abs(Math.sin(t * 9))};
      f = mixFace(f, panic, pr(t, 23.4, 24.4));
      f = mixFace(f, spent, pr(t, OBS_LAND + 0.5, OBS_LAND + 1.4));
      return {...f, open: f.open * blink(t, 4)};
    }
  }
  return FACE0;
};
void closeEyes;

// ── time of day: 0 = day, 1 = sunset, 2 = night ────────────────────────
export const dayPhase = (t: number) => (t < 0 ? 0 : pr(t, 8, 15, 'sine.inOut') + pr(t, 16, 20, 'sine.inOut'));
export const clockMinutes = (t: number) => {
  const k = t < 8 ? t / 8 : t < 20 ? 1 + (t - 8) / 12 : 2 + Math.min(1, (t - 20) / 15);
  const pts = [7 * 60, 12 * 60 + 30, 19 * 60 + 40, 23 * 60 + 10];
  const i = Math.min(2, Math.floor(Math.max(0, k)));
  return Math.round(lerp(pts[i], pts[i + 1], Math.max(0, k) - i));
};
export const LAMP_ON = 19.2;

// ── camera: cuts every ~2–4 s between wide, medium and face close-ups ──
/** A camera aimed at point (x, y, z) that shows `h` metres vertically, from `yaw` (rad) around +z, raised `el` m. */
type Spec = {x: number; y: number; z?: number; h: number; yaw?: number; el?: number; fov?: number};
const camOf = (s: Spec): CameraState => {
  const fov = s.fov ?? 28;
  const d = s.h / 2 / Math.tan(((fov / 2) * Math.PI) / 180);
  const yaw = s.yaw ?? 0;
  const z = s.z ?? 0;
  return {position: [s.x + d * Math.sin(yaw), s.y + (s.el ?? 0), z + d * Math.cos(yaw)], target: [s.x, s.y, z], fov};
};
const mixSpec = (a: Spec, b: Spec, k: number): Spec => ({
  x: lerp(a.x, b.x, k),
  y: lerp(a.y, b.y, k),
  z: lerp(a.z ?? 0, b.z ?? 0, k),
  h: lerp(a.h, b.h, k),
  yaw: lerp(a.yaw ?? 0, b.yaw ?? 0, k),
  el: lerp(a.el ?? 0, b.el ?? 0, k),
  fov: lerp(a.fov ?? 28, b.fov ?? 28, k),
});
export type ShotKind = 'wide' | 'medium' | 'close';
/** hold: seconds the camera stays on `a` before moving; still: no handheld drift */
type ShotDef = {t0: number; t1: number; kind: ShotKind; focus: CoachId | null; a: Spec; b: Spec; hold?: number; still?: boolean};

const X = STATION_X;
const TX = LANE.tomorrow[0];
const TZ = LANE.tomorrow[2];
/** head heights: hanging ≈ 2.3, sitting on the chair ≈ 1.45, sitting on the floor ≈ 0.85 */
const SHOTS: ShotDef[] = [
  // establishing: straight front view at chest height, the five bars one row parallel to the screen,
  // static for 1 s, then a slow push-in; side angles start only after the 2.5 s cut
  {t0: -9, t1: 2.5, kind: 'wide', focus: null, a: {x: 0, y: 2.0, z: 0.2, h: 9.4, yaw: 0, el: -0.5, fov: 30}, b: {x: 0, y: 1.95, z: 0.2, h: 8.9, yaw: 0, el: -0.47, fov: 30}, hold: 1.0, still: true},
  // TOMORROW laughs at his phone, then waves "Later…" at the camera
  {t0: 2.5, t1: 5.3, kind: 'close', focus: 'tomorrow', a: {x: TX + 0.05, y: 1.22, z: TZ, h: 1.5, yaw: 0.1, el: 0.08, fov: 26}, b: {x: TX + 0.05, y: 1.25, z: TZ, h: 1.3, yaw: -0.02, el: 0.08, fov: 26}},
  // EGO "I'm the best!", looking at the others
  {t0: 5.3, t1: 7.6, kind: 'medium', focus: 'ego', a: {x: X.ego + 0.15, y: 1.95, h: 3.0, yaw: -0.2, el: 0.1}, b: {x: X.ego, y: 1.95, h: 2.75, yaw: -0.08, el: 0.1}},
  // MOTIVATION lets go and sits
  {t0: 7.6, t1: 9.3, kind: 'medium', focus: 'motivation', a: {x: X.motivation, y: 1.85, h: 3.0, yaw: 0.22, el: 0.2}, b: {x: X.motivation, y: 1.15, h: 2.7, yaw: 0.16, el: 0.3}},
  // ... close on his exhausted face: "Monday…"
  {t0: 9.3, t1: 11.0, kind: 'close', focus: 'motivation', a: {x: X.motivation, y: 0.68, z: 0.35, h: 1.35, yaw: 0.25, el: 0.12, fov: 26}, b: {x: X.motivation, y: 0.68, z: 0.35, h: 1.2, yaw: 0.18, el: 0.12, fov: 26}},
  // sunset wide: TOMORROW yawns, the race goes on
  {t0: 11.0, t1: 13.1, kind: 'wide', focus: null, a: {x: -0.4, y: 1.25, h: 6.4, yaw: -0.6, el: 1.0}, b: {x: -0.35, y: 1.25, h: 6.2, yaw: -0.62, el: 1.1}},
  // OBSESSION "MORE! MORE!"
  {t0: 13.1, t1: 15.2, kind: 'close', focus: 'obsession', a: {x: X.obsession, y: 2.4, h: 1.5, yaw: -0.15, el: 0.32, fov: 26}, b: {x: X.obsession, y: 2.4, h: 1.38, yaw: -0.08, el: 0.32, fov: 26}},
  // EGO angry → lets go → BRUK!
  {t0: 15.2, t1: 17.2, kind: 'medium', focus: 'ego', a: {x: X.ego, y: 1.95, h: 3.0, yaw: 0.2, el: 0.1}, b: {x: X.ego, y: 1.25, h: 3.0, yaw: 0.26, el: 0.2}},
  // ... close on his shocked face on the floor
  {t0: 17.2, t1: 18.7, kind: 'close', focus: 'ego', a: {x: X.ego, y: 0.72, z: 0.35, h: 1.35, yaw: 0.2, el: 0.2, fov: 26}, b: {x: X.ego, y: 0.72, z: 0.35, h: 1.2, yaw: 0.15, el: 0.2, fov: 26}},
  // night falls, TOMORROW nods off
  {t0: 18.7, t1: 21.8, kind: 'wide', focus: null, a: {x: -0.35, y: 1.25, h: 6.4, yaw: -0.63, el: 1.1}, b: {x: -0.4, y: 1.25, h: 6.2, yaw: -0.6, el: 1.0}},
  // DISCIPLINE calm under the lamp
  {t0: 21.8, t1: 23.7, kind: 'close', focus: 'discipline', a: {x: X.discipline, y: 2.35, h: 1.7, yaw: 0.12, el: 0.35, fov: 26}, b: {x: X.discipline, y: 2.35, h: 1.55, yaw: 0.05, el: 0.35, fov: 26}},
  // OBSESSION panics → lets go → KRAK!
  // (two continuous moves: camera above the bar through his last reps, then down with the fall)
  {t0: 23.7, t1: 26.0, kind: 'medium', focus: 'obsession', a: {x: X.obsession, y: 2.25, h: 3.0, yaw: -0.2, el: 0.45}, b: {x: X.obsession, y: 2.2, h: 2.95, yaw: -0.24, el: 0.45}},
  {t0: 26.0, t1: 26.9, kind: 'medium', focus: 'obsession', a: {x: X.obsession, y: 2.2, h: 2.95, yaw: -0.24, el: 0.45}, b: {x: X.obsession, y: 1.3, h: 2.9, yaw: -0.28, el: 0.2}},
  // ... close on his spent face
  {t0: 26.9, t1: 28.4, kind: 'close', focus: 'obsession', a: {x: X.obsession, y: 0.68, z: 0.35, h: 1.35, yaw: -0.2, el: 0.12, fov: 26}, b: {x: X.obsession, y: 0.68, z: 0.35, h: 1.2, yaw: -0.15, el: 0.12, fov: 26}},
  // DISCIPLINE alone: his last rep, 70, the win (camera above the bar so the chin reads over it)
  {t0: 28.4, t1: 29.95, kind: 'medium', focus: 'discipline', a: {x: X.discipline, y: 1.95, h: 3.1, yaw: -0.22, el: 0.7}, b: {x: X.discipline, y: 2.05, h: 2.8, yaw: -0.14, el: 0.65}},
  // ... close on his proud face
  {t0: 29.95, t1: 31.0, kind: 'close', focus: 'discipline', a: {x: X.discipline, y: 2.42, h: 1.45, yaw: 0.1, el: 0.32, fov: 26}, b: {x: X.discipline, y: 2.42, h: 1.32, yaw: 0.06, el: 0.32, fov: 26}},
  // end card over the night diagonal; the scene sits low under the question. TOMORROW wakes up: "Tomorrow!"
  {t0: 31.0, t1: 99, kind: 'wide', focus: null, a: {x: 0.3, y: 2.75, h: 7.2, yaw: -0.72, el: 1.3}, b: {x: 0.3, y: 2.7, h: 6.9, yaw: -0.72, el: 1.25}},
];

export type Shot = {cam: CameraState; focus: CoachId | null; kind: ShotKind; t0: number};
const TAU = Math.PI * 2;
export const shot = (t: number): Shot => {
  const s = SHOTS.find((x) => t >= x.t0 && t < x.t1) ?? SHOTS[0];
  // the first shot is long in negative time (loop crossfade); its move is measured from 0
  const t0 = (s.t0 < 0 ? 0 : s.t0) + (s.hold ?? 0);
  const k = ease('sine.inOut')(clamp01((t - t0) / (s.t1 - t0)));
  const sp = mixSpec(s.a, s.b, k);
  // handheld/drone float: never still
  const amp = s.still ? 0 : s.kind === 'close' ? 0.35 : 1;
  sp.x += amp * 0.03 * Math.sin((TAU * t) / 4.1 + 0.4);
  sp.y += amp * 0.025 * Math.sin((TAU * t) / 3.3 + 1.1);
  sp.yaw = (sp.yaw ?? 0) + amp * 0.012 * Math.sin((TAU * t) / 5.2);
  return {cam: camOf(sp), focus: s.focus, kind: s.kind, t0: s.t0};
};

export const END_CARD = 31.0;
/** Opening title over the establishing shot (also shown in the loop cross-fade, t < 0). */
export const TITLE_END = 1.5;
