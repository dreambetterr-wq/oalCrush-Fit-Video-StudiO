# GoalCrush Math: MathCut template (E03 onwards)

Each episode is built from two inputs:

- **A config file:** `src/reels/goalcrush-math/episodes/E0X.json`
- **Your food stills:** `public/goalcrush-math/e0x/`

The template reuses the same 3D runner, neon track, Poppins fonts and lime accent `#8CF24A` for every episode. Each video is 1080×1920 at 30 fps, about 21 s long, and has no music.

| File | What it holds |
|---|---|
| `src/reels/goalcrush-math/fx.tsx` | The effects. Each one is a parameterised function of time: beat grid (`beatTime`, `beatOf`), `KenBurns` push-in, `StripReveal` (vertical strips that merge into one image), `StripWipe`, `BandParallax` (layers drifting apart), `speedRamp`, `impact` (punch, shake and glow), `Flash`, `counterValue` with `Digits` (tabular digits, no jitter), `SplitScreen`, and `Grade` (grain, teal/green grade and vignette). |
| `src/reels/goalcrush-math/MathCut.tsx` | The edit: 7 scenes in a fixed order (see below), driven entirely by the config. |
| `src/reels/goalcrush-math/episodes/E03.json` | The E03 settings, to copy for the next episode. |
| `scripts/detect-beats.py` | Writes the beat times of a music file into the config, replacing the fixed 125 BPM grid. |

## Scenes

All times are in beats; at 125 BPM, 1 beat = 0.48 s.

1. **hook** (0–4): five strips slide in on half-beats, then merge into the hero still with a push-in. The question and the "? KM" box are on screen at frame 0.
2. **kcal** (4–10): the kcal counter climbs over a slow zoom, then lands with a flash, a small shake and a glow.
3. **bridge** (10–12): the layers image drifts apart, then a vertical-strip wipe leads to the "food on the track" still.
4. **run** (12–24): the runner, cut on the beat between 3 camera angles. Each cut has a speed-ramp kick and motion blur. The KM counter climbs and only shows the final number at the end of the scene.
5. **impact** (24–29): slow-mo pull-back while the km posts rise, with a huge "≈ X KM" (punch, shake and green glow).
6. **twist** (29–35): quick cuts slide in from the right, then a split-screen of the meal over the runner, then the full meal. The kcal counter climbs, then "= Y KM" lands with an impact.
7. **end** (35–end): the end-card still fades in and zooms slowly. The text pops in on beats: NEXT, FOLLOW, the logo icon, then the source line.

The series tag ("GoalCrush Math · E0X") appears top-left from `tagFrom` (3 s), never on frame 0.

## Making E04

1. **Add the stills** to `public/goalcrush-math/e04/`: real food photos only, with no logos or lettering on them.
2. **Copy the config:** `cp src/reels/goalcrush-math/episodes/E03.json src/reels/goalcrush-math/episodes/E04.json`.
3. **Edit E04.json:**
   - set `id` to `"E04"`
   - fill in `numbers` (`kcal`, `km` = kcal ÷ 70 to 1 decimal, `twistKcal`, `twistKm`), using only numbers from the brief
   - point `images` at the new stills (`strips` lists 5 images for the hook)
   - rewrite every line in `text`
   - change `timeline` only if a scene needs to be longer or shorter
4. **Register the episode** in `MathCut.tsx`: `import E04 from './episodes/E04.json'`, then add it to `CUT_EPISODES = {E03, E04}`.
5. **Add the composition** in `src/Root.tsx`, inside the GoalCrush-Math folder, by copying the `GCF-Math-E03` line with `E04`. The old E04 composition from the 29 s series must be renamed first (as was done with `GCF-Math-E03-v1`).
6. **Optional:** to cut on the beats of your own music, run `python3 scripts/detect-beats.py song.mp3 --episode src/reels/goalcrush-math/episodes/E04.json`.
7. **QC stills:** `node scripts/stills.mjs --comp=GCF-Math-E04 --frames=0,75,165,375,465,570 --scale=0.5 --out=out/qc --rebundle`. Check each still:
   - the question is readable at frame 0
   - nothing important is in the bottom 20% (y > 1536) or the right 12% (x > 950)
   - no digit jitter, no brand graphics
8. **Render:** `node scripts/render.mjs --comp=GCF-Math-E04 --out=out/E04.mp4`. Then strip the audio and take the cover:
   - `ffmpeg -i out/E04.mp4 -c:v copy -an -movflags +faststart reels/goalcrush-math/GCF-Math-E04.mp4`
   - `ffmpeg -i reels/goalcrush-math/GCF-Math-E04.mp4 -frames:v 1 -q:v 2 reels/goalcrush-math/GCF-Math-E04-cover.jpg`
