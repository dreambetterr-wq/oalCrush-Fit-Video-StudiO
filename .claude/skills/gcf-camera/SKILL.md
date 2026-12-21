---
name: gcf-camera
description: Use when planning or writing the camera for any GoalCrush Fit 3D episode or reel shot (beats in src/gcf/episodes/*/script.ts, CameraSpec, CAM presets, split screens, push-ins, x-ray entries, match cuts). Gives the shot grammar, shot lengths, FOV ranges, transition types and copy-ready code from the INCLINE WALK vs STAIRMASTER reel.
---

# gcf-camera: camera language for GCF 3D episodes

Before you start, look at the style reference in `refs/style/` (read `refs/style/README.md`).

## The two camera APIs that exist

1. **Episode engine (use this for every GCF episode)**: `CameraSpec` in `src/gcf/types.ts`, evaluated each frame by
   `cameraAt()` in `src/gcf/motion.ts`. A beat holds one `cam`; `to` eases every field from start to end of the beat
   (smoothstep), so a beat = one continuous, motivated move.
   ```ts
   type CameraSpec = {follow: 'a' | 'b' | 'mid' | 'origin'; az: number; dist: number; height: number; lookY: number; fov: number;
     to?: Partial<{az; dist; height; lookY; fov}>; lead?: number; x?: number};
   ```
   - `az`: 0 = in front of the characters (they face +z), + = toward their right. ±1.5 ≈ pure side profile, ±2.4 = from behind.
   - The camera sits at `follow + (−sin az · dist, height, cos az · dist)` and looks at `(follow.x, lookY, follow.z)`.
   - Shared presets: `CAM` in `src/gcf/presets/camera.ts` (`heroFront`, `trackSide`, `rearHigh`, `medium`, `close`,
     `lowWide`, `crane`, `labOrbit`).
2. **Low-level** `src/engine/camera.tsx` (the file is `.tsx`, there is no `camera.ts`): `CameraState {position, target, fov, roll}`,
   `CameraRig`, `projectToScreen`, `orbit`, `heroFrame`. Used by the older reels (`src/reels/pushup-types/*`) and by the
   push-up match cut (`src/reels/pushup-types/matchCut.tsx`, which pushes in and rolls the camera). Episodes get a
   `CameraState` from `cameraAt()` and the overlays project with `project()` from `src/gcf/Stage.tsx`, so labels lock to 3D points.

## Shot grammar

**establish (wide) → push-in → enter the body (x-ray) → macro (muscle / heart / mitochondria) → exit (back to wide)**

Every move must reveal something new: the machine's slope, the muscle that works, the heart. A move with nothing new to
show is cut. One idea per shot; the move ends on the thing the voice is naming.

| shot type | length | fov | dist (m) | example from the reel |
|---|---|---|---|---|
| establish / two-shot | 1.5–2.5 s | 38–40 | 5.5–6.6 | `hook`, `who`, `cta` |
| push-in | 1.5–3 s | 38 | start 5.2 → end 4.5 | `hook-push`, `payoff-close` |
| profile (mechanism) | 2–3 s | 40–42 | 3.3–4.0 | `incline`, `stair` |
| x-ray (inside the body) | 2–3 s | 38–42 | 2.8–3.6 | `incline-xray`, `incline-xray-back`, `stair-xray` |
| split-screen half | 2.5–3 s | **62** (each half shows only the middle 960 px band) | 3.6–4.6 | `split-side`, `split-front` |
| macro (organ / cell) | 1.5–2.5 s | 30–34 | < 1.8 (`CAM.close`) | heart x-ray, `Mitochondrion` (`src/engine/micro.tsx`) |

Hard limits enforced by `scripts/gcf/lint.mjs`: no beat longer than 6 s (warn above 5 s), none shorter than 1.2 s,
beats tile the episode with no gaps. Aim for 1.5–3 s.

## Rules learned on the reel

- **Side matters.** In a close-up of one character, put the camera on the side *away* from the other machine, or the
  other machine sits between camera and subject. RED (lane x −0.55) is shot with `az > 0`, GREEN (x +0.55) with `az < 0`.
- **Hide the partner** in single-character shots: `walkers: {a: {...}, b: {z0: 0, inPlace: true, hidden: true}}`.
- **Clear the consoles.** Machine consoles sit at chest height. For a front shot that must show the chest (heart x-ray),
  raise the camera: `height 2.15, lookY 1.45`.
- **Leave room for cards.** A chart card at `top: 170` covers heads in a front shot with `lookY 1.05`. Raise `lookY` (1.4–1.45) so the bodies sit lower.
- **Pointer labels follow the camera side**: with the camera on −x, the character's front (+z) is screen right; on +x it is screen left. Mirror `dx` when you swap sides.

## Transitions

| transition | how, with what exists |
|---|---|
| straight cut | the next beat starts; the cut is the default. A light exposure dip (`CutDip`) runs only on a change of `set`. |
| match cut | end beat N and start beat N+1 on the same subject at the same screen point (same `follow`, similar `lookY`, az mirrored or rotated ~1 rad). Reel: `incline-xray` (`az 1.25`) → `incline-xray-back` (`az −2.45`), same x-ray, new side. For an anatomy-card match cut see `src/reels/pushup-types/matchCut.tsx`. |
| whip pan | a short beat (≤ 0.5 s of motion) with a large `az` change in `to`, plus `sfx: {k: 'whoosh'}` on the cut. Use sparingly; it must land on new information. |
| through the skin into x-ray | stay on the same camera move and ramp the x-ray: `xray: {at: 0.15, dur: 0.5, anatomy: 'legs'}` (or no `anatomy` for the heart). The camera keeps pushing while the skin turns to glass. Add `sfx: {k: 'xray'}` at the ramp. |
| split screen | `split: {a: CameraSpec, b: CameraSpec, labels}` on a beat: top half = character a, bottom = b. |

## Code from INCLINE WALK vs STAIRMASTER (`src/gcf/episodes/incline-vs-stairmaster/script.ts`)

```ts
const cam = (follow: Side | 'mid', az: number, dist: number, height: number, lookY: number, to: CameraSpec['to'] = {}, fov = 38): CameraSpec =>
  ({follow, az, dist, height, lookY, fov, to});

// establish: both machines, slow orbit-in
{id: 'hook', role: 'hook', from: 0, to: 2.0, set: 'lab', cam: cam('mid', -0.28, 6.0, 1.45, 1.2, {az: -0.22, dist: 5.6}), walkers: FRONT},
// push-in
{id: 'hook-push', role: 'hook', from: 2.0, to: 3.7, set: 'lab', cam: cam('mid', 0.3, 5.2, 1.35, 1.15, {az: 0.22, dist: 4.6}), walkers: FRONT},
// split screen: side profiles so the slope and the staircase read
{id: 'split-side', role: 'setup', from: 3.7, to: 6.5, set: 'lab', cam: cam('mid', 0, 5, 1.3, 1.1), walkers: FRONT,
  split: {a: cam('a', -1.42, 4.6, 1.3, 1.25, {az: -1.3, dist: 4.3}, 62), b: cam('b', 1.42, 4.6, 1.3, 1.3, {az: 1.3, dist: 4.3}, 62),
          labels: {a: 'INCLINE WALK', b: 'STAIRMASTER'}}},
// profile, camera on the far side from the other machine, partner hidden
{id: 'incline', role: 'mechanism', from: 11.4, to: 13.75, set: 'lab', cam: cam('a', 1.5, 3.9, 1.15, 1.05, {az: 1.36, dist: 3.6}, 40), walkers: ONLY_A},
// enter the body: same push continues, skin turns to x-ray
{id: 'incline-xray', role: 'mechanism', from: 13.75, to: 16.4, set: 'lab', cam: cam('a', 1.25, 3.3, 1.1, 0.95, {az: 1.05, dist: 3.1}, 40),
  walkers: XRAY_A, xray: {at: 0.15, dur: 0.5, anatomy: 'legs'}},
// match cut to the back view (x-ray already on: dur 0)
{id: 'incline-xray-back', role: 'mechanism', from: 16.4, to: 18.95, set: 'lab', cam: cam('a', -2.45, 3.0, 1.15, 0.85, {az: -2.25, dist: 2.8}, 38),
  walkers: XRAY_A, xray: {at: 0, dur: 0, anatomy: 'legs'}},
// heart: high camera over the consoles
{id: 'heart', role: 'data', from: 26.25, to: 28.9, set: 'lab', cam: cam('mid', 0.15, 4.8, 2.15, 1.45, {az: 0.05, dist: 4.5}), walkers: FRONT, xray: {at: 0.1, dur: 0.5}},
// exit: wide, dimmed under the CTA
{id: 'cta', role: 'cta', from: 35.9, to: 40, set: 'lab', cam: cam('mid', -0.2, 6.2, 1.3, 1.05, {az: -0.12, dist: 6.6}), walkers: FRONT, dim: 0.5},
```

## Checklist

- [ ] Every beat 1.5–3 s (lint: ≤ 6 s hard), each move ends on what the voice names.
- [ ] Order follows establish → push → x-ray → macro → exit inside each science block.
- [ ] No other machine between camera and subject; partner hidden in singles.
- [ ] FOV in the table's range; 62 only for split halves.
- [ ] Stills checked with `gcf-qc` before any full render.
