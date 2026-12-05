import {CameraState} from '../../engine/camera';
import {clamp01, ease} from '../../engine/timeline';
import {Face, face, FACE0, mixFace} from '../../coach/face';

/**
 * Reel #06 "5 types of people trying to lose weight" — a pull-up race, as pure functions of time.
 * Single source of truth for BOTH language versions: animation, timing, camera, counters and events.
 * No language-specific text lives here (see strings.ts).
 *
 * 35 s, morning → night. BUNNY 18 (falls on his treadmill, BRUK! ~0:07), MONDAY 25 (sits down ~0:12),
 * SCALE 39 (drops onto his scale ~0:18, +200 g, KRAK! ~0:21; one failed attempt in the final, out ~0:26),
 * PROTEIN wins with 70 (~0:33, gold crown). TOMORROW 0: phone on the green chair, asleep from ~0:23.
 */
export const SECONDS = 35;

export type CoachId = 'tomorrow' | 'bunny' | 'monday' | 'protein' | 'scale';
export const ORDER: CoachId[] = ['tomorrow', 'bunny', 'monday', 'protein', 'scale'];

export const ACCENT: Record<CoachId, string> = {
  tomorrow: '#A3A9B3',
  bunny: '#FFD23F',
  monday: '#FF3B3B',
  protein: '#3FA9FF',
  scale: '#B05CFF',
};
export const GOLD = '#FFC83D';

// ── stage: five bar stations along x (z = 0, coaches face +z, the camera) ──
export const PITCH = 0.98;
export const STATION_X: Record<CoachId, number> = Object.fromEntries(ORDER.map((id, i) => [id, (i - 2) * PITCH])) as Record<CoachId, number>;
/** BUNNY stands on his treadmill deck (0.2 m): his whole lane is raised, so every floor pose lands on the deck. */
export const DECK = 0.2;
export const LANE: Record<CoachId, [number, number, number]> = {
  tomorrow: [STATION_X.tomorrow, 0, 0.45],
  bunny: [STATION_X.bunny, DECK, 0],
  monday: [STATION_X.monday, 0, 0],
  protein: [STATION_X.protein, 0, 0],
  scale: [STATION_X.scale, 0, 0],
};
/** SCALE's bathroom scale (lane space of SCALE): centre and top height. */
export const SCALE_POS: [number, number, number] = [0, 0, -0.07];
export const SCALE_TOP = 0.045;
/** PROTEIN's crate stack beside him (lane space), top height. */
export const CRATE_POS: [number, number, number] = [-0.3, 0, 0.36];
export const CRATE_TOP = 0.78;

// ── helpers ────────────────────────────────────────────────────────────
export const pr = (t: number, a: number, b: number, e = 'power2.inOut') => ease(e)(clamp01((t - a) / Math.max(1e-4, b - a)));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** 1 inside [a, b] with soft edges (fade in/out over `f` s). */
export const win = (t: number, a: number, b: number, f = 0.2) => pr(t, a - f, a, 'power1.out') * (1 - pr(t, b, b + f, 'power1.in'));

/** Monotone cubic (Fritsch–Carlson) through (t, phase) keys; linear outside. Phase counts reps: n = top of rep n, n + 0.58 = dead hang. */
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
    if (t <= keys[0][0]) return keys[0][1];
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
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

// ── opening: everybody is on the ground, then jumps to the bar together; the race starts at 2.0 ──
export const JUMP = [1.4, 1.65] as const;
export const RACE = 2.0;
/** dead hang between the jump and the start (phase n + 0.58 = dead hang) */
const START = 0.58;

// BUNNY: already wrecked by cardio, frantic half reps, 18 at 6.2, hangs, lets go 6.6, BRUK! on the deck 6.9.
export const BUN_RELEASE = 6.6;
export const BUN_LAND = 6.9;
export const BUN_RANGE = [0.38, 1] as const;
const phBun = curve([
  [RACE, START],
  [3.4, 7.2],
  [4.8, 13.0],
  [6.2, 18.0],
  [6.5, 18.58],
]);
// MONDAY: steady, 25 at 11.4, "I start Monday…", lets go 12.4, sits down (soft thud 12.7).
export const MON_RELEASE = 12.4;
export const MON_FALL = 0.3;
export const MON_LAND = MON_RELEASE + MON_FALL;
const phMon = curve([
  [RACE, START],
  [5, 8.2],
  [8.5, 17.0],
  [11.4, 25.0],
  [12.2, 25.58],
]);
// SCALE: 39 at 18.2, lets go 18.5 and drops onto his scale; +200 g, panic, KRAK! (stomp) 20.8.
export const SCA_RELEASE = 18.5;
export const SCA_READ = 18.95;
export const SCA_STOMP = 20.8;
/** final: back on the bar 23.6, one failed attempt 24.2–25.8 (never reaches the bar: no count), lets go 26.5 */
export const SCA_REGRAB = [23.35, 23.65] as const;
export const SCA_TRY = [24.2, 25.9] as const;
export const SCA_OUT = 26.5;
const phSca = curve([
  [RACE, START],
  [6, 10.6],
  [12, 25.0],
  [18.2, 39.0],
  [18.45, 39.58],
]);
// PROTEIN: quiet and steady; 60 at 28.0, 70 at 32.8 (the win), holds the top, then lowers a little.
export const PRO_WIN = 32.8;
const phProCurve = curve([
  [RACE, START],
  [6, 10.5],
  [14, 30.0],
  [22, 47.0],
  [28, 60.0],
  [PRO_WIN, 70.0],
]);
const phPro = (t: number) => (t <= PRO_WIN ? phProCurve(t) : t <= 33.9 ? 70 : Math.min(70.45, 70 + 0.4 * (t - 33.9)));

export const PHASE: Record<Exclude<CoachId, 'tomorrow'>, (t: number) => number> = {
  bunny: (t) => Math.min(phBun(t), 18.58),
  monday: (t) => Math.min(phMon(t), 25.58),
  scale: (t) => Math.min(phSca(t), 39.58),
  protein: phPro,
};
/** final scores: a counter can never go past these (SCALE's failed attempt never counts) */
export const FINAL: Record<CoachId, number> = {tomorrow: 0, bunny: 18, monday: 25, scale: 39, protein: 70};

/** Counter: a rep counts when the chin reaches the bar. */
export const countOf = (id: CoachId, t: number) => (id === 'tomorrow' ? 0 : Math.min(FINAL[id], Math.max(0, Math.floor(PHASE[id](t)))));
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
/** when each one is out of the race (tag dims) */
export const quitAt: Partial<Record<CoachId, number>> = {bunny: BUN_RELEASE, monday: MON_RELEASE, scale: SCA_OUT};

// ── TOMORROW's chair actions ───────────────────────────────────────────
export const TOM = {
  laugh: [[2.6, 3.6], [7.2, 8.4]] as [number, number][],
  say: [12.6, 14.0] as const,
  yawn: [21.6, 22.9] as const,
  sleep: [22.9, 99] as const,
};
export const tomWeights = (t: number) => ({
  laugh: Math.max(...TOM.laugh.map(([a, b]) => win(t, a, b, 0.25))),
  wave: win(t, TOM.say[0] - 0.1, TOM.say[1], 0.3),
  stretch: win(t, TOM.yawn[0], TOM.yawn[1], 0.4),
  sleep: pr(t, TOM.sleep[0], TOM.sleep[0] + 1.0),
  raise: 0,
});
export const ZZZ_FROM = 23.5;

// ── speech bubbles / captions (keys into strings.ts) ───────────────────
export type LineKey = 'cardio' | 'monday' | 'later' | 'scale';
export type Line = {id: CoachId; key: LineKey; t0: number; t1: number};
export const LINES: Line[] = [
  {id: 'bunny', key: 'cardio', t0: 2.0, t1: 3.6},
  {id: 'monday', key: 'monday', t0: 11.4, t1: 12.8},
  {id: 'tomorrow', key: 'later', t0: 12.6, t1: 14.0},
  {id: 'scale', key: 'scale', t0: 19.0, t1: 20.6},
];
export const speaking = (id: CoachId, t: number) => LINES.some((l) => l.id === id && t >= l.t0 && t <= l.t1);
export type CaptionKey = 'smarter' | 'normal';
export const CAPTIONS: {key: CaptionKey; t0: number; t1: number}[] = [
  {key: 'smarter', t0: 6.9, t1: 8.6},
  {key: 'normal', t0: 20.9, t1: 22.6},
];
/** sound words */
export const BRUK_AT = BUN_LAND;
export const KRAK_AT = SCA_STOMP;

// ── faces ──────────────────────────────────────────────────────────────
const blink = (t: number, seed: number) => {
  const p = (t + seed * 1.37) % (2.7 + seed * 0.4);
  return p > 0 && p < 0.13 ? 1 - Math.sin((p / 0.13) * Math.PI) : 1;
};
const talk = (t: number) => 0.25 + 0.35 * Math.abs(Math.sin(t * 11));

export const faceOf = (id: CoachId, t: number): Face => {
  let f: Face;
  switch (id) {
    case 'tomorrow': {
      const w = tomWeights(t);
      f = face({lid: 0.45, smile: 0.65, smirk: 0.35, lookY: -0.7, lookX: -0.1, brow: 0.1});
      f = mixFace(f, face({happy: 1, smile: 1, mouth: 0.8, blush: 0.8, brow: 0.5}), w.laugh);
      f = mixFace(f, face({lid: 0.3, smile: 0.8, smirk: 0.4, brow: 0.3, lookY: 0, mouth: talk(t)}), win(t, TOM.say[0], TOM.say[1], 0.12));
      f = mixFace(f, face({open: 0, mouth: 1, wide: 0.75, smile: -0.1, brow: 0.6}), w.stretch);
      f = mixFace(f, face({open: 0, mouth: 0.18, wide: 0.5, smile: 0.1, brow: -0.2}), w.sleep);
      if (w.sleep < 0.5 && w.stretch < 0.5 && w.laugh < 0.5) f = {...f, open: f.open * blink(t, 0)};
      return f;
    }
    case 'bunny': {
      const hyped = face({open: 1.2, brow: 0.8, smile: 1, mouth: 0.55, wide: 1.1, sweat: 0.5});
      const effort = face({open: 0.75, tilt: 0.4, teeth: 0.9, smile: 0.1, brow: 0.1, sweat: 0.8});
      const wrecked = face({lid: 0.65, tilt: -0.8, brow: -0.2, smile: -0.5, mouth: 0.45, wide: 0.85, sweat: 1, lookY: -0.4});
      const dazed = face({open: 0.9, tilt: -0.7, brow: 0.3, mouth: 0.5, wide: 0.7, smile: -0.6, sweat: 1, lookY: -0.2});
      f = mixFace(hyped, effort, pr(t, 3.8, 4.8));
      f = mixFace(f, wrecked, pr(t, 5.4, 6.4));
      f = mixFace(f, dazed, pr(t, BUN_LAND, BUN_LAND + 0.4));
      if (speaking('bunny', t)) f = {...f, mouth: Math.max(f.mouth, talk(t))};
      return {...f, open: f.open * blink(t, 1)};
    }
    case 'monday': {
      const bored = face({lid: 0.4, brow: -0.1, smile: 0.05, lookX: 0.4});
      const effort = face({lid: 0.2, tilt: 0.4, teeth: 0.7, smile: -0.1, sweat: 0.5});
      const sheepish = face({lid: 0.3, brow: 0.6, tilt: -0.6, smile: 0.4, smirk: -0.4, lookX: -0.5, blush: 0.6});
      f = mixFace(bored, effort, pr(t, 8, 10));
      f = mixFace(f, sheepish, pr(t, 11.2, 11.6));
      if (speaking('monday', t)) f = {...f, mouth: Math.max(f.mouth, talk(t) * 0.8)};
      return {...f, open: f.open * blink(t, 2)};
    }
    case 'protein': {
      const calm = face({lid: 0.2, brow: -0.15, tilt: 0.25, smile: 0.15, lookY: 0.1});
      const sip = face({open: 0.2, lid: 0.6, smile: 0.4, mouth: 0.1});
      const proud = face({lid: 0.1, smile: 1, smirk: 0.35, mouth: 0.3, brow: 0.35});
      f = mixFace(calm, sip, win(t, 0.55, 0.95, 0.15));
      f = mixFace(f, proud, pr(t, PRO_WIN + 0.05, PRO_WIN + 0.45));
      return {...f, open: f.open * blink(t, 3)};
    }
    case 'scale': {
      const anxious = face({open: 1.1, brow: 0.6, tilt: -0.6, smile: -0.2, lookY: -0.8});
      const focus = face({open: 1, tilt: 0.6, teeth: 0.8, smile: -0.2, sweat: 0.4});
      const panic = face({open: 1.5, brow: 1, tilt: -1, mouth: 0.95, wide: 0.7, smile: -0.8, sweat: 1, lookY: -0.6});
      const rage = face({open: 1.2, tilt: 1, teeth: 1, mouth: 0.6, wide: 1.2, smile: -0.8, sweat: 1});
      const strain = face({open: 0.8, tilt: -0.9, teeth: 1, wide: 1.1, smile: -0.6, sweat: 1, brow: 0.5});
      const spent = face({lid: 0.7, tilt: -0.6, mouth: 0.4, wide: 0.8, smile: -0.5, sweat: 1, lookY: -0.5});
      f = mixFace(anxious, focus, pr(t, 1.6, 2.2));
      f = mixFace(f, anxious, pr(t, SCA_RELEASE, SCA_RELEASE + 0.3));
      f = mixFace(f, panic, pr(t, SCA_READ, SCA_READ + 0.2));
      if (speaking('scale', t)) f = {...f, mouth: 0.55 + 0.45 * Math.abs(Math.sin(t * 9))};
      f = mixFace(f, rage, win(t, SCA_STOMP - 0.35, SCA_STOMP + 0.5, 0.12));
      f = mixFace(f, strain, win(t, SCA_TRY[0], SCA_TRY[1], 0.2));
      f = mixFace(f, spent, pr(t, SCA_OUT + 0.4, SCA_OUT + 1.2));
      return {...f, open: f.open * blink(t, 4)};
    }
  }
  return FACE0;
};

// ── time of day: 0 = day, 1 = sunset, 2 = night ────────────────────────
export const dayPhase = (t: number) => (t < 0 ? 0 : pr(t, 8, 15, 'sine.inOut') + pr(t, 16, 20, 'sine.inOut'));
export const clockMinutes = (t: number) => {
  const k = t < 8 ? t / 8 : t < 20 ? 1 + (t - 8) / 12 : 2 + Math.min(1, (t - 20) / 15);
  const pts = [7 * 60, 12 * 60 + 30, 19 * 60 + 40, 23 * 60];
  const i = Math.min(2, Math.floor(Math.max(0, k)));
  return Math.round(lerp(pts[i], pts[i + 1], Math.max(0, k) - i));
};
export const LAMP_ON = 19.2;

// ── camera ─────────────────────────────────────────────────────────────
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
type ShotDef = {t0: number; t1: number; kind: ShotKind; focus: CoachId[] | null; a: Spec; b: Spec; hold?: number; still?: boolean};

const X = STATION_X;
export const SHOTS: ShotDef[] = [
  // 1 · front view, static 1 s then a slow push-in; everybody visible, counters at 0
  {t0: 0, t1: 2.0, kind: 'wide', focus: null, a: {x: 0, y: 2.0, z: 0.2, h: 9.4, yaw: 0, el: -0.5, fov: 30}, b: {x: 0, y: 1.97, z: 0.2, h: 9.1, yaw: 0, el: -0.48, fov: 30}, hold: 1.0, still: true},
  // 2 · BUNNY on the bar: "Cardio is everything!"
  {t0: 2.0, t1: 3.6, kind: 'close', focus: ['bunny'], a: {x: X.bunny, y: 2.55, h: 1.5, yaw: 0.15, el: 0.3, fov: 26}, b: {x: X.bunny, y: 2.55, h: 1.38, yaw: 0.08, el: 0.3, fov: 26}},
  // 3 · BUNNY and his treadmill, 3/4
  {t0: 3.6, t1: 6.0, kind: 'medium', focus: ['bunny'], a: {x: X.bunny, y: 1.75, h: 3.3, yaw: 0.45, el: 0.35}, b: {x: X.bunny, y: 1.75, h: 3.05, yaw: 0.36, el: 0.35}},
  // 4 · wide 3/4: he lets go, BRUK! on the deck
  {t0: 6.0, t1: 8.0, kind: 'wide', focus: null, a: {x: -0.75, y: 1.35, h: 4.6, yaw: 0.5, el: 0.55}, b: {x: -0.7, y: 1.3, h: 4.4, yaw: 0.46, el: 0.55}},
  // 5 · MONDAY grinding
  {t0: 8.0, t1: 11.0, kind: 'medium', focus: ['monday'], a: {x: X.monday, y: 1.95, h: 3.0, yaw: -0.2, el: 0.15}, b: {x: X.monday, y: 1.95, h: 2.75, yaw: -0.1, el: 0.15}},
  // 6 · MONDAY "I start Monday…", sits; TOMORROW answers (both in frame, BUNNY on his deck between them)
  {t0: 11.0, t1: 14.0, kind: 'medium', focus: ['monday', 'tomorrow', 'bunny'], a: {x: -0.95, y: 1.25, z: 0.2, h: 4.7, yaw: 0.14, el: 0.5}, b: {x: -0.95, y: 1.15, z: 0.2, h: 4.5, yaw: 0.18, el: 0.5}},
  // 7 · SCALE grinding
  {t0: 14.0, t1: 18.0, kind: 'medium', focus: ['scale'], a: {x: X.scale, y: 1.95, h: 3.0, yaw: -0.2, el: 0.15}, b: {x: X.scale, y: 1.95, h: 2.75, yaw: -0.1, el: 0.15}},
  // 8 · onto the scale: the display (72.4 → 72.6), a fast tilt up to his panic, hold on the face
  {t0: 18.0, t1: 19.15, kind: 'close', focus: ['scale'], a: {x: X.scale, y: 0.1, z: 0.14, h: 0.95, yaw: -0.1, el: 0.85, fov: 26}, b: {x: X.scale, y: 0.1, z: 0.14, h: 0.88, yaw: -0.1, el: 0.85, fov: 26}},
  {t0: 19.15, t1: 19.7, kind: 'close', focus: ['scale'], a: {x: X.scale, y: 0.1, z: 0.14, h: 0.88, yaw: -0.1, el: 0.85, fov: 26}, b: {x: X.scale, y: 1.62, z: 0.05, h: 1.45, yaw: -0.12, el: 0.18, fov: 26}},
  {t0: 19.7, t1: 20.8, kind: 'close', focus: ['scale'], a: {x: X.scale, y: 1.62, z: 0.05, h: 1.45, yaw: -0.12, el: 0.18, fov: 26}, b: {x: X.scale, y: 1.55, z: 0.05, h: 1.6, yaw: -0.15, el: 0.2, fov: 26}},
  // 9 · wide: KRAK!, the caption
  {t0: 20.8, t1: 22.0, kind: 'wide', focus: null, a: {x: 1.25, y: 1.3, h: 4.4, yaw: -0.5, el: 0.6}, b: {x: 1.2, y: 1.3, h: 4.25, yaw: -0.47, el: 0.6}},
  // 10 · the final: PROTEIN and SCALE
  {t0: 22.0, t1: 24.0, kind: 'medium', focus: ['protein', 'scale'], a: {x: 1.47, y: 1.95, h: 3.5, yaw: -0.25, el: 0.4}, b: {x: 1.47, y: 1.95, h: 3.3, yaw: -0.2, el: 0.4}},
  // 11 · SCALE's failed attempt, he lets go
  {t0: 24.0, t1: 26.8, kind: 'close', focus: ['scale'], a: {x: X.scale, y: 2.3, h: 2.0, yaw: -0.2, el: 0.35, fov: 26}, b: {x: X.scale, y: 1.9, h: 2.4, yaw: -0.24, el: 0.3, fov: 26}},
  // 12 · PROTEIN, controlled reps
  {t0: 26.8, t1: 30.0, kind: 'medium', focus: ['protein'], a: {x: X.protein, y: 1.95, h: 3.1, yaw: 0.2, el: 0.7}, b: {x: X.protein, y: 2.05, h: 2.8, yaw: 0.12, el: 0.65}},
  // 13 · night wide: TOMORROW asleep in front, PROTEIN under the lamp
  {t0: 30.0, t1: 32.6, kind: 'wide', focus: null, a: {x: 0.1, y: 1.75, h: 6.0, yaw: -0.62, el: 1.0}, b: {x: 0.15, y: 1.75, h: 5.7, yaw: -0.6, el: 0.95}},
  // 14 · the win (70, crown, smile); the end screen builds over the top of this shot
  {t0: 32.6, t1: 99, kind: 'medium', focus: ['protein'], a: {x: X.protein, y: 3.2, h: 2.6, yaw: 0.12, el: 0.1, fov: 26}, b: {x: X.protein, y: 3.2, h: 2.5, yaw: 0.08, el: 0.1, fov: 26}},
];

export type Shot = {cam: CameraState; focus: CoachId[] | null; kind: ShotKind; t0: number};
const TAU = Math.PI * 2;
export const shot = (t: number): Shot => {
  const s = SHOTS.find((x) => t >= x.t0 && t < x.t1) ?? SHOTS[0];
  const t0 = s.t0 + (s.hold ?? 0);
  const k = ease('sine.inOut')(clamp01((t - t0) / (s.t1 === 99 ? SECONDS - t0 : s.t1 - t0)));
  const sp = mixSpec(s.a, s.b, k);
  const amp = s.still ? 0 : s.kind === 'close' ? 0.35 : 1;
  sp.x += amp * 0.03 * Math.sin((TAU * t) / 4.1 + 0.4);
  sp.y += amp * 0.025 * Math.sin((TAU * t) / 3.3 + 1.1);
  sp.yaw = (sp.yaw ?? 0) + amp * 0.012 * Math.sin((TAU * t) / 5.2);
  return {cam: camOf(sp), focus: s.focus, kind: s.kind, t0: s.t0};
};

/** end screen: lines build from 32.8, all four readable from 34.0 to the last frame */
export const END_CARD = 32.8;
export const END_FULL = 34.0;
/** opening title + hook */
export const TITLE_END = 2.0;
export const HOOK_AT = 0.9;
