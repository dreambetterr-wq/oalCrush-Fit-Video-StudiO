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
