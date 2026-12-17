# GoalCrush Fit: master production system

One shared visual system with one data file per episode. Everything runs locally and for free: Remotion and three.js
for the picture, edge-tts for the voice, and generated music, SFX and foley. There are no paid APIs.

```
src/gcf/
  types.ts              EpisodeSpec: beats, overlays, voice lines, claims (the whole contract)
  brand.ts              colours, type, glass cards, safe zones, per-location palettes
  motion.ts             walkers (planted feet, treadmill mode), foot contacts, cameras
  presets/camera.ts     named moves: heroFront, trackSide, rearHigh, close, lowWide, crane, labOrbit
  Stage.tsx             one 3D stage + light preset per location (fixed light count: no shader recompiles)
  sets/                 Lab (treadmills), Park (dusk path); the night Street is reused from src/gcf-vs
  cast/GcfCoach.tsx     the existing KitCoach (unchanged) + faceStyle: 'cartoon' (default) | 'subtle' | 'none'
  mograph/              Captions, HookTitle, TeamTag, Gauge, LineChart, Pointer, StudyCard, StatBars, Chip,
                        IconRow, Cta, CutDip, Vignette
  Episode.tsx           the renderer: EpisodeSpec + vo.json → video (nothing episode-specific)
  episodes/<id>/        script.ts (the only file you write), vo.json (generated), index.tsx (3 lines)
  dev/FaceStyles.tsx    face-style comparison (preview)
scripts/gcf/
  load.mjs              loads an episode in Node (prints JSON for the Python tools)
  build-voice.py        voice-over + word timings (free Edge neural TTS)
  build-foley.mjs       ambience per location, footsteps on real foot contacts, heartbeats synced to the x-ray
  lint.mjs              science + rhythm + sync checks (seconds, no render)
  produce.mjs           draft (540×960) or final (1080×1920): lint → render → −14 LUFS → QA + contact sheet
  qa.py                 format, loudness, cuts vs. script, frozen/black frames, 12-frame sheet
```

`src/gcf-vs/` and `src/reels/` are imported, never edited.

## A new episode

1. **Research first.** Find the study on PubMed (the allowed `eutils.ncbi.nlm.nih.gov` host). Read the abstract and
   write one `claims[]` entry per fact. Each entry has the exact statement, the numbers it allows, the source with
   PMID or DOI, PICO, how it was verified, and its caveat. Check that the study design matches what the video
   says, for example comparing walkers by pace versus the same walk at two speeds.
2. **Copy** `episodes/slow-vs-brisk/` to `episodes/<id>/` and rewrite `script.ts`:
   - characters and gaits
   - beats (≤ 5 s each; pick a set and a camera preset)
   - overlays
   - voice lines (write numbers as digits)
   - claims
3. Add 3 lines in `index.tsx` and one `<Composition>` in `src/Root.tsx`. Add the id in `produce.mjs` → `comps`.
4. `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/build-voice.py <id>`, then move each line's `at` so
   lines don't overlap. The linter gives the exact overlap.
5. `node scripts/gcf/build-foley.mjs <id>`. Re-run it whenever beats change.
6. `node scripts/gcf/lint.mjs <id>` until it reports 0 fail.
7. Stills (a few seconds each):
   `node scripts/stills.mjs --comp=<Comp> --frames=… --scale=0.5 --out=/tmp/…`
8. `node scripts/gcf/produce.mjs --id=<id> --mode=draft` gives you `out/gcf/<id>/<id>-draft.mp4`, the sheet and
   the QA report. **Approval.**
9. `node scripts/gcf/produce.mjs --id=<id> --mode=final`. After a small fix, use `--patch=<from>-<to>` to
   re-render only those frames.

## Rules built into the checks

- Every number shown or spoken belongs to a verified claim. `pending` fails the build. `guideline` is listed for a
  human check.
- Shots run ≤ 5 s (warning above 5 s, failure above 6 s). A cut or a new graphic appears at least every 5 s.
  Length is 35–45 s.
- The hook asks its question by 3 s. Voice lines never overlap. Cue words (result bars, rule icons) are actually
  spoken. The episode ends on a question.
- Final output is 1080×1920, 30 fps, −14 LUFS ±1, true peak ≤ −1 dBTP, with no black frames.

## Costs

- No AI or API credits.
- The draft renders at 540×960 with half-density WebGL, about 2× faster than full density. Measured: 90 x-ray
  frames took 31 s vs 64 s, bundling included.
- A full 1080p render takes ~12 min of CPU per 40 s.
- Stills take ~4 s each.
- After a change, only lines with new text get new voice audio, and `--patch` re-renders only the frames that changed.
