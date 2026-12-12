# How a muscle gets built (GoalCrush Fit explainer)

`GCF-Muscle-Built` → `src/reels/muscle/MuscleBuilt.tsx`. 1080×1920, 30 fps, 12 scenes × 8 s = 96 s.
- Images: `public/muscle/s01–s12.jpg` (the owner's 12 illustrations, in order).
- Motion: head sway/nod (feathered head layer around the neck), blinking (skin-coloured lids on scenes with open
  eyes), arm-curl loop on the dumbbell scenes (forearm + dumbbell layer around the elbow), slow push-in, 0.6 s cross-fades.
  Coordinates per scene live in `RIGS`.
- Voice-over: `python scripts/build-voice-muscle.py` (edge-tts, en-US-AndrewNeural; script in `src/reels/muscle/vo-script.json`)
  → `public/audio/muscle/*.wav` + `src/reels/muscle/vo.json` (word timings drive the subtitles).
- Subtitles: bold white, black outline, ≤ 3 words per chunk. Titles per scene at the top. No watermark.
- Claims: ~10 hard sets/muscle/week, 1–2 reps in reserve, 7–9 h sleep, ~1.6 g protein/kg/day (general evidence-based guidance).
