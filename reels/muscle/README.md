# How a muscle gets built (GoalCrush Fit explainer)

`GCF-Muscle-Built` → `src/reels/muscle/MuscleBuilt.tsx`. 1080×1920, 30 fps, 12 scenes × 8 s = 96 s.
- Images: `public/muscle/s01–s12.jpg` (the owner's 12 illustrations, in order).
- Motion: head sway/nod (feathered head layer around the neck), blinking (skin-coloured lids on scenes with open
  eyes), arm-curl loop on the dumbbell scenes (forearm + dumbbell layer around the elbow), slow push-in, 0.6 s cross-fades.
  Coordinates per scene live in `RIGS`.
- Voice-over: `python scripts/build-voice-muscle.py` (edge-tts, en-US-AndrewNeural; script in `src/reels/muscle/vo-script.json`)
  → `public/audio/muscle/*.wav` + `src/reels/muscle/vo.json` (word timings drive the subtitles).
- Subtitles: bold white, black outline, ≤ 3 words per chunk. Titles per scene at the top. No watermark.
- Script: the owner's 12 lines (vo-script.json). Animation rules applied: blink every 3 s (eye closes to 10 % in 120 ms),
  head bob ±8 px + tilt ±3°, 0.4 s cross-fades. Positions are measured on the images (the normalized list supplied
  did not line up with these pictures). The arm curl stays a small swing (~6°) around the elbow: a full 140°→40° curl
  needs a separately drawn forearm, a flat illustration cannot be bent that far without visible tearing.
