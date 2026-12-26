# GOALCRUSH FIT — Video Studio

An automated, code-driven production system for premium 3D fitness-science documentaries in vertical 9:16.
It's built with **React + Remotion + Three.js (React Three Fiber) + GSAP**, with no stock footage and no licensed 3D assets.

**Episode 01:** *What Happens Inside Your Body When You Lose Fat?* (≈70 s, 1080×1920, 30 fps, with an original score)

## Quick start

```bash
npm install
npm run build:anatomy      # (re)generate the procedural anatomy meshes → public/anatomy/
node scripts/build-score.mjs   # (re)generate the soundtrack → public/audio/
npm run studio             # live preview + editable props in Remotion Studio
npm run render:preview     # half-res MP4 → out/GCF-01-FatLoss-preview.mp4
npm run render             # master MP4 → out/GCF-01-FatLoss.mp4
```

Rendering needs Chromium with WebGL. On machines without a GPU, ANGLE/SwiftShader is used automatically. Set `REMOTION_BROWSER=/path/to/chrome-headless-shell` to use a specific browser.

## Architecture

```
scripts/
  build-anatomy.mjs   SDF → Surface-Nets mesher: original anatomical body, 18 muscle groups,
                      skeleton, per-vertex subcutaneous-fat thickness. Output: anatomy.bin/.json
  build-score.mjs     Procedural cinematic score synced to the episode's scene cuts
  render.mjs          Bundle + render pipeline (preview / master / frame ranges / custom props)
src/
  brand/              Design tokens (colours, type, safe zones) and font loading
  engine/
    anatomy.ts        Loads the anatomy binary → THREE geometries (swap in a GLB here)
    AnatomyFigure.tsx One declarative figure: sculpture / hologram / muscles / bones / fat / activation
    materials.ts      Custom GLSL: hologram skin, striated muscle, X-ray bone, adipocytes …
    micro.tsx         Micro-world: fat cells, capillary + RBCs, molecules, mitochondrion, particles
    Stage.tsx         Cinematic environment: backdrop, platform, light shafts, dust, lights, bloom
    camera.tsx        Camera-as-data + 3D→2D projection (labels lock onto anatomy)
    timeline.ts       Deterministic animation: GSAP easing, keyframe tracks, seeded RNG
  components/         Overlays: kinetic headlines, karaoke captions, 3D callouts, stat cards,
                      donut and line charts, equations, HUD, film grain, transitions
  scenes/             Reusable scene kinds + registry.tsx (kind → component)
  videos/
    schema.ts         Zod schema for an Episode (editable in Studio)
    DocumentaryVideo  Generic renderer: scenes + transitions + chrome + score
    fat-loss/episode.ts  Episode 01 content: copy, timings, stats, sources
```

### Key ideas
- **Everything is a pure function of the frame number.** Remotion renders frames in parallel tabs, so camera paths, shaders, particles and counters never read wall-clock time. GSAP is used as a deterministic easing/timeline engine (`useGsap`, `track`, `ease`).
- **Camera as data.** One `CameraState` drives the WebGL camera *and* the SVG overlay projection, so labels track 3D anatomy exactly.
- **Original anatomy.** The body is defined as signed-distance primitives and meshed to about 60k vertices. Muscles tile the surface as a Voronoi-style partition with grooves, which gives an écorché look. Fat thickness is baked per vertex, so the shader can inflate or deflate the body and draw a fat heatmap.

## Making a new episode

1. Copy `src/videos/fat-loss/episode.ts` → `src/videos/<topic>/episode.ts` and edit the copy, timings and stats.
2. Reuse scene kinds (`bodyIntro`, `muscleMap`, `fatTissue`, `lipolysis`, `mitochondria`, `exercise`, `brandOutro`), or add a new kind in `videos/schema.ts` and `scenes/registry.tsx`.
3. Register it in `src/Root.tsx`, run `node scripts/build-score.mjs src/videos/<topic>/episode.ts public/audio/<topic>.wav`, and render.

You can also render any JSON episode without code changes: `node scripts/render.mjs --props=my-episode.json`.

## Content & sources
Scientific claims in Episode 01 are deliberately conservative and listed on-screen in the outro:
Meerman & Brown 2014 (BMJ), Spalding et al. 2008 (Nature), Achten & Jeukendrup 2004 (Nutrition), Hargreaves & Spriet 2020 (Nat Metab).
The fat-oxidation curve is labelled as illustrative.

## Known limitations / roadmap
- The figure is a static anatomical pose. For exercise motion (squats, running), add a rigged GLB via `engine/anatomy.ts` or skeletal deformation of the SDF.
- There's no voice-over yet. Caption cues double as the VO script, so a TTS track can drop into `DocumentaryVideo`.
- CPU (SwiftShader) rendering runs at roughly 2 fps at half resolution. A GPU machine is roughly 10× faster.

---

# Reels: 3D Coach line-art format (Reel #03 "12-3-30 vs RUNNING")

`GCF-03-1230vsRunning`: 60 s, 1080×1920, 30 fps. It is one continuous 3D split screen. On the left the official GOALCRUSH Coach walks uphill (12%, 3 mph). On the right the same coach runs on a flat treadmill.

```bash
# 1. voice-over (Kokoro TTS, am_michael, speed 1.0; offline, venv in /opt/kokoro)
/opt/kokoro/venv/bin/python scripts/build-voice.py src/reels/twelve-three-thirty/vo-script.json
# 2. music bed + SFX (procedural, deterministic)
node scripts/build-reel-audio.mjs public/audio/reel-1230 60
# 3. QC
node scripts/dev/qc-gait.mjs walk     # foot-contact / belt-slip / IK-reach report
node scripts/stills.mjs --comp=GCF-03-1230vsRunning --frames=45,285,640
# 4. render
node scripts/render.mjs --comp=GCF-03-1230vsRunning --preview      # half-res
node scripts/render.mjs --comp=GCF-03-1230vsRunning --concurrency=4
```

| Module | What it does |
|---|---|
| `src/coach/coachAsset.ts` | Loads `public/coach/coach3.glb` (Mixamo rig, 52 joints). Bakes black shorts (kit rule) and 8 soft muscle-group masks into the bind pose. Provides a per-instance `SkeletonUtils` clone. |
| `src/coach/coachMaterial.ts` | Matte white mannequin material. Electric-blue activation per muscle group and per side. `uXray` gives the anatomical line-art mode: a dark body, white contours, and blue muscles with fibre lines. |
| `src/coach/gait.ts` | `CoachRig`: a procedural biomechanical gait (walk / run) on the real skeleton with analytic two-bone leg IK. Stance feet move at exactly the belt speed, so they don't slide. It also handles heel and toe rockers, pelvis bob/sway/yaw/list, thorax counter-rotation, arm swing and finger curl, and supports inclined belts. |
| `src/coach/Coach.tsx`, `Lane.tsx`, `Treadmill.tsx` | The posed coach with gait-synced muscle activation, and a self-lit lane (floor, spot rig, treadmill). The treadmill has an incline that pivots on the rear roller, a scrolling belt, and a live console. |
| `src/engine/SplitStage.tsx` | One WebGL canvas, N cameras, scissored viewports. Panel rects and cameras are data, so the split can animate. `projectPanel` locks 2D labels onto 3D points. |
| `src/coach/useGaitProbe.ts` | A headless twin rig, so leader lines can track live joints (hand, knee, glutes…). |
| `src/reels/kit.tsx` | Reel design system: titles (Outfit 800), captions (Inter 600, 2–4 words, word-by-word highlight), leader labels, lime counters/bars, badges, pills and the code-drawn logo. |
| `src/reels/voTimeline.ts` | Builds the VO manifest into an absolute timeline (`S(line)`, `word(line, "13")`) plus the freeze clock. Every scene beat is keyed to the real narration. |

Colour rules are enforced by the kit: electric blue `#3D7BFF` only for working muscles (in the shader), lime `#B5FF3A` only for numbers and data, and white line-art on `#050505`.

**Missing asset → solution used.** The coach kit has no walking clip, and Mixamo cannot be reached from the build machine (it needs an Adobe login). Retargeting the `jog` clip from `coach.glb` needs a −90° root fix-up, and it is a jog-in-place without belt-locked feet. So both gaits are generated procedurally on the real rig. To use mocap later, export Mixamo "Walking" / "Running" (In Place) for `coach3.glb` as glTF and drop them into `public/coach/anims/`. `scripts/dev/probe-clip.mjs` shows how to inspect and fix up a clip.

---

# Reel #04 "Overhead vs Pushdown" (2D mannequin)

`GCF-04-OverheadVsPushdown`: 1080×1920, 30 fps, pure SVG (no WebGL, so it renders quickly).

```bash
python scripts/build-voice-darija.py src/reels/triceps-overhead/vo-script.json   # edge-tts voice + word timings
node scripts/render.mjs --comp=GCF-04-OverheadVsPushdown --concurrency=4
```

- `src/mannequin2d/Mannequin2D.tsx`: a reusable side-view vector mannequin. A `Pose2D` (joint angles) drives it and `legTo` plants the feet. `MannequinDefs` holds the lighting filters (render it once per `<svg>`). `xray` shows the arm bones, and `longHead` solves the triceps long head from scapula to olecranon, so its length follows the pose. A new exercise is a new pose function, like `pushdownPose` and `overheadPose`. Only the triceps are drawn as a working muscle so far.
- `src/reels/triceps-overhead/ReelTriceps.tsx`: the reel. Every cue is keyed to the narration.
- Source: Maeo et al. 2023, doi:10.1080/17461391.2022.2100279 (whole triceps +19.9% vs +13.9%, so 43% greater in relative terms, not percentage points).
- Audio master: two-pass `ffmpeg loudnorm` to -14 LUFS, -1.5 dBTP on the rendered MP4 (`render.mjs` does not do this).
