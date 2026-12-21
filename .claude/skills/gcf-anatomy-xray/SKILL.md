---
name: gcf-anatomy-xray
description: Use when a GoalCrush Fit episode or reel goes inside the body: x-ray passes, muscle highlights, heart and vessels, leader-line labels, or choosing which muscles an exercise works and how to colour and label them. Lists the real anatomy assets by path and the x-ray code used in INCLINE WALK vs STAIRMASTER.
---

# gcf-anatomy-xray: going inside the body

Look at the style reference in `refs/style/` first (`refs/style/README.md`).

## Hard rules

1. **The 3D coach is faceless in new work: never add facial features** (no eyes, mouth, brows, sweat). Render with
   `faceStyle: 'none'` (supported by `GcfEpisode` / `GcfCoach`, hides the face decal).
   *Existing approved episodes (slow-vs-brisk, 12-3-30-vs-running, sitting-vs-walk-breaks, incline-vs-stairmaster)
   use the approved `cartoon` face. Changing an approved episode's face needs the owner's explicit approval; never do it silently.*
2. **No women or girls.** The cast is the male coach model `public/coach/coach3.glb` only. Do not add other models.
3. **Labels ≥ 42 px** on the 1080×1920 frame. *The current `Pointer` (`src/gcf/mograph/index.tsx`) draws 30 px text:
   raise its font size for new episodes (an opt-in prop, so approved episodes keep their look).*
4. Colour code: **green = working muscle**, **red = cardio (heart, blood, vessels)**, grey = idle. In a VS episode a
   character's muscles may glow in its team colour (`mode 'work'`); the heart stays red either way.

## Real assets (do not invent others)

| asset | path | what it gives |
|---|---|---|
| coach model | `public/coach/coach3.glb` | rigged male coach, muscle regions baked per vertex (`src/coach/coachAsset.ts`, `MUSCLES = glutes, quads, hamstrings, calves, core, shins, arms, back`) |
| coach animations | `public/coach/anims/*.anim.json` | 31 clips: bearcrawl, bicyclecrunch, burpee, buttkicks, deadbug, forearmplank, glutebridge, goblet, highknees, highlow, inchworm, jog, jumpingjack, jumplunge, jumprope, legraise, lunge, mountainclimber, plank, plankjack, punchsquat, pushup, reverselunge, row, russiantwist, shouldertaps, sideplank, skater, squat, squatjump, sumosquat |
| procedural poses | `src/coach/poses.ts` (`PoseRig`) | `stairClimb`, `sitChair`, `deskPhone`, `deskType`, push-up variants, `poseGait` (+ `src/coach/gait.ts`) |
| coach x-ray / muscle shader | `src/coach/coachMaterial.ts` | `uXray` (ghost skin), `uBlue` (muscle colour), per-muscle activation (`act`) |
| anatomy figure (separate muscles) | `public/anatomy/anatomy.bin` + `anatomy.json`, loaded by `src/engine/anatomy.ts`, drawn by `src/engine/AnatomyFigure.tsx` | 17 muscles (abs, adductors, biceps, calves, deltoids, erectors, forearms, glutes, hamstrings, lats, obliques, pectorals, quadriceps, serratus, tibialis, traps, triceps) + skeleton + skin; joints shoulder…toe |
| hologram / muscle / bone / glow materials | `src/engine/materials.ts` | `createHologramMaterial` (x-ray skin), `createMuscleMaterial`, `createBoneMaterial`, `createGlowMaterial`, `createFatCellMaterial` |
| heart + arteries | `src/gcf/science/AnatomicalHeart.tsx` | beating heart, systemic arteries along the limb bones; `beatHz`, `flow` |
| leg vessels + sugar particles | `legSugar()` in `src/gcf/cast/GcfCoach.tsx` | x-ray legs mode `'off' / 'on'` |
| micro scale | `src/engine/micro.tsx` | `Mitochondrion`, `Capillary` (flowing cells), `FatCells`, `Membrane`, `Molecule` (`fattyAcid`, `glycerol`, `co2`, `h2o`), `Particles` |
| AI anatomy frames | `public/pushup-types/anat/000–240.jpg` | the push-up anatomy clip used by the match cut (`src/reels/pushup-types/matchCut.tsx`) |

## The x-ray pass (episode engine)

A beat gets `xray: {at, dur, anatomy?}`; `xrayAt()` ramps 0→1 (smoothstep). `anatomy: 'legs'` lights the leg muscles;
no `anatomy` attaches the heart (`AnatomicalHeart`) to every visible character.

Ghost body + highlighted muscles + leader-line labels:

```ts
// src/gcf/episodes/incline-vs-stairmaster/script.ts
const MUSCLES_A: WalkerCue['muscles'] = ['glutes', 'hamstrings', 'calves'];   // incline walk
const MUSCLES_B: WalkerCue['muscles'] = ['quads', 'glutes', 'calves'];        // StairMaster
const XRAY_A = {a: {z0: 0, inPlace: true, muscles: MUSCLES_A}, b: {z0: 0, inPlace: true, hidden: true}};

{id: 'incline-xray', from: 13.75, to: 16.4, set: 'lab', cam: cam('a', 1.25, 3.3, 1.1, 0.95, {az: 1.05, dist: 3.1}, 40),
  walkers: XRAY_A, xray: {at: 0.15, dur: 0.5, anatomy: 'legs'}, role: 'mechanism'},

// leader-line labels, staggered 0.5–0.6 s, on the muscle's 3D point (metres above the belt, relative to the character)
{kind: 'pointer', from: B[6] + 0.7, to: B[7], side: 'a', text: 'GLUTES', at: [0, 0.92, -0.1], dx: -200, dy: -220},
{kind: 'pointer', from: B[6] + 1.3, to: B[7], side: 'a', text: 'CALVES', at: [0, 0.3, -0.05], dx: -210, dy: 160},
```

`muscles` switches the leg x-ray to mode `'work'` (`LegsXray` in `GcfCoach.tsx`): listed muscles pulse at 0.82–1.0 in
the character colour, the others stay at 0.12, no sugar particles. Heart beat for both characters:
`{id: 'heart', ..., xray: {at: 0.1, dur: 0.5}}` with `heart: {beatHz: {a: 2.3, b: 2.4}, flow: {a: 1.2, b: 1.25}}`.

Label placement: the anchor is on the muscle; the label sits **outside** the body silhouette, away from the
caption band (y ≈ 1300) and inside the safe zone. With the camera on −x the character's front is screen right, on +x
screen left: mirror `dx` when the camera side changes. One label per muscle, max 3 on screen.

## Muscles per exercise (primary / secondary)

Only claim what a source supports (see `gcf-science`). Rows used so far, with their sources:

| exercise | primary | secondary | source in the repo |
|---|---|---|---|
| incline walk (vs flat, same speed) | glutes, hamstrings, calves | quads | Franz & Kram 2012, PMID 21962846 (claim `incline-muscles`) |
| stair climbing / StairMaster | quads | glutes, calves | McFadyen & Winter 1988, PMID 3182877 (claim `stair-muscles`) |
| walking (any pace) | calves, glutes | quads, hamstrings, shins | simplified EMG profile in `src/coach/Coach.tsx`: **no PMID recorded yet, add one before reuse** |
| push-up | pectorals, triceps | deltoids, core | push-up reel `src/reels/pushup-types/`: **no PMID recorded yet, add one before reuse** |

For a new exercise, add a row only with a PMID, and match names to the asset you will light (`coachAsset` MUSCLES for
the coach, `anatomy.json` ids for `AnatomyFigure`).

## Checklist

- [ ] Face hidden (`faceStyle: 'none'`) in new work, or the approved face untouched in existing episodes.
- [ ] Only male coach model; no women or girls.
- [ ] Green = working, red = heart/blood; idle muscles grey or faint.
- [ ] Every label ≥ 42 px, outside the body, inside the safe zone, not on the caption band.
- [ ] Every highlighted muscle has a claim with a PMID.
