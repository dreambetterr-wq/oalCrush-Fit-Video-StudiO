# SLOW vs BRISK WALK: corrections 1–6, QA report (540×960 draft 3)

Draft 3: `out/gcf/slow-vs-brisk/slow-vs-brisk-draft.mp4` (540×960, 30 fps, 40.0 s). The comparison is with draft 2 (`out/gcf/slow-vs-brisk/draft2/`), which was audited in `AUDIT.md`.
Everything below was measured on the whole timeline (1200 frames), except where a range is named.
No 1080×1920 render was made. The story, script, voice, study figures, scenes, characters, faces and gait are unchanged.

## 1. Hands (both walkers, both hands, every frame of 0–6.2 s and 25.9–28.6 s)

The probe logs the world positions of all finger, thumb and wrist joints on each frame. The source is `scripts/gcf/hand-qa.py`, and the full table is in `audit/hand-qa.md`. Frames 0–186 and 775–858 were checked: 271 frames × 4 hands.

| Measure | Before (draft 2) | After (draft 3) |
|---|---|---|
| Sideways finger bend (PIP/DIP) | 26–27° on every frame | 0° |
| Joint-limit violations (MCP −10..90°, PIP 0..105°, DIP 0..80°) | 336–935 per hand per range | **0** |
| Finger flexion I/M/R/P (total) | −4…14° (flat, partly hyper-extended) | 83 / 95 / 102 / 109° (relaxed, more curl toward the pinky) |
| Index–pinky spread | 22° (splayed) | 0° (parallel, as at rest) |
| Thumb tip to index | 5.0–5.9 cm (sticking out) | 1.8 cm, resting along the index, no overlap (minimum 1.8 cm, overlap limit 0.9 cm) |
| Wrist flexion / deviation | 2° / ≤1° | 2° / ≤1° (neutral, unchanged) |
| Largest change per frame (jitter) | 0.7–1.0° | 0.6–0.8° |

**Cause.** The rig's finger curl rotated about the palm normal, so the fingers bent sideways instead of closing. The fix (`src/gcf/cast/hands.ts`) resets the fingers to the model's bind pose and flexes each joint about its real hinge. The rig, gait, mesh and face are untouched.
**Stills:** `audit/A-hands-before-after.jpg`, 14 pairs at 1.3, 3.0, 4.7, 5.5, 6.0, 26.7 and 28.0 s.

## 2. Anatomical heart

The Valentine-shaped heart is replaced by `src/gcf/science/AnatomicalHeart.tsx`.

**Structures** (anterior view, the body's left on screen right):
- Chambers: LV forms the apex, RV is anterior, RA is on the right border, LA is posterior with the left auricle.
- Ascending aorta, arch and descending aorta.
- Arch branches: brachiocephalic, left common carotid, left subclavian.
- Pulmonary trunk, splitting into the left and right pulmonary arteries. The RPA passes behind the ascending aorta.
- SVC and IVC enter the RA.
- Four pulmonary veins enter the LA.

**Colour and flow:**
- Red = oxygen-rich: LA, LV, aorta and pulmonary veins.
- Blue = oxygen-poor: RA, RV, pulmonary trunk and arteries, venae cavae.
- Flow marks run in the true direction: out of the ventricles along the arteries, into the atria along the veins.
- Nothing decorative is added (no glow particles and no extra vessels).

**Rendering defects fixed:**

| Defect | Before | After |
|---|---|---|
| Flicker in the x-ray scene (9.25–12.55 s) | luma reversals over 1.2 on 6 frames (332, 333, 348, 362, 363, 377) | **0** |
| Heart pulse | 17 ms pulse, shorter than one frame | lub/dub ≥ 50 ms, frame-averaged; the beat timing still matches the heartbeat sound |
| Vessel ordering | transparent sorting put back vessels in front | depth pre-pass, correct self-occlusion |

**Preview:** `preview/heart-preview.mp4`, a labelled, slowly turning heart (6 s, 540×960).

## 3. Audio

**Kept as is:**
- The voice recording.
- Loudness −14.0 LUFS, true peak −1.5 dBTP.

**Changed:**
- **Music:** new procedural documentary score (`scripts/gcf/build-music.py`, no paid service). A minor, 96 BPM. It builds from a sparse pad to a fuller arrangement at the results, then thins for the caveat.
- **Ducking:** automatic, from the word timings. Music drops 12 dB during speech, attack 0.12 s, release 0.6 s; gaps under 0.5 s stay ducked.
- **Foley:** no longer re-amplified after mixing, so the reduced levels hold.

| Measure | Before | After |
|---|---|---|
| Voice above music + foley + SFX (whole file, RMS) | ≈ 7.5 dB | **14.5 dB** |
| Voice above background, 0.4 s windows during speech | not measured | median **15.9 dB**, lowest 10 % ≥ 12.0 dB |
| Voice above music during speech | ≈ 11.8 dB, no ducking | median 18.4 dB, lowest 10 % ≥ 15.0 dB |
| Music spectrum | centroid 195 Hz, 21 % of energy below 120 Hz (boomy) | centroid 682 Hz, 8 % below 120 Hz (stays clear of the voice's low end) |
| Footsteps and ambience, relative to the voice | foley 9.4 dB under the voice | foley 19.9 dB under the voice (≈ 10 dB quieter) |
| Sound effects | 22 (a whoosh on every cut) | 9: 3 whooshes (only street → lab → street → park), x-ray, 3 thumps, 1 blip, 1 rise |
| Heartbeat in the x-ray | louder than the voice in places | audible, under the voice |
| Loudness range | 3.5 LU | 3.5 LU |

**Files:**
- `preview/audio-preview.m4a`: the new mix, as in draft 3.
- `preview/audio-before-draft2.m4a`: the draft-2 mix, for A/B comparison.

## 4. Results

Both bars now appear with their final values, **−24 %** (any cause) and **−21 %** (cardiovascular). There is no count-up, so no intermediate numbers are ever shown. The values match Stamatakis et al. 2018 (brisk/fast vs slow pace; PMID 29858463).

## 5. Captions

| Measure | Before | After |
|---|---|---|
| Grouping | 33 word-count chunks | 30 phrase chunks, split at punctuation and natural phrase ends, never across a sentence end |
| Isolated words | "risk." alone | 0 single-word chunks |
| Chunks shown < 0.9 s | 8 | shortest 0.84 s (1 chunk; the next shortest is ≥ 0.9 s) |
| Ghost caption on frame 0 | yes | no |
| Width | could reach the edges | ≤ 28 characters, inside the 920 px safe box, above the bottom UI zone |
| Smallest text | 24 px (gauge source), 29 px (results note) | 28 px labels, 32 px source, 34 px note, in a brighter grey |
| Talk-test line | wrapped with an orphan "sing." | "You can talk, but you cannot comfortably sing." centred and balanced |

## 6. Whole-timeline QA (draft 3)

`out/gcf/slow-vs-brisk/slow-vs-brisk-draft-qa.md`: 0 fail, 1 warning.

| Check | Draft 2 | Draft 3 |
|---|---|---|
| Frame-to-frame luma reversals > 1.2 (flicker), whole film | 8 | 1: frame 576, a 1.5-level step (0.6 %) on the planned 19.2 s cut itself |
| Single-frame dips | frames 186, 377, 775 | none |
| Lossy encodes | 3 | 1 (PNG frames, near-lossless intermediate, one final encode) |
| Frozen / black frames | none | none |
| Loudness / true peak | −14 / −1.5 | −14.0 LUFS / −1.5 dBTP |
| Script lint, captions, sync cues | pass | 0 fail, 2 warnings (the WHO guideline lines; wording is unchanged and matches the source) |

The only warning is the longest unbroken shot: 6.1 s, the opening walk. It was approved in draft 2 and left as is.

**Unchanged and re-checked on the contact sheet:**
- the scenes and their order
- the faces (default face, not modified)
- the walking
- the study card (Stamatakis 2018, 11 British surveys, 50,225 walkers)
- the intensity bands
- the association-not-cause caveat
- the CTA

## Not done (waiting for approval)

- The 1080×1920 final render.
- The seven-episode batch.
