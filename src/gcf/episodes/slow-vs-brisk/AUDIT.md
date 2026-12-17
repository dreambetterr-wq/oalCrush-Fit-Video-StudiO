# Episode 01 SLOW vs BRISK: technical audit (draft 2, commit 2c46e3c)

What was measured:
- 15 stills at 1080×1920.
- Foot and hand positions logged per frame for 195 frames × 2 walkers (input prop `probe`, see `GcfCoach`).
- Frame-to-frame luma of the whole draft (ffmpeg signalstats).
- Audio stems rebuilt with the episode gains.
- Caption chunks recomputed from `vo.json`.
- Study abstract fetched from Europe PMC.

The evidence files are in `out/gcf/slow-vs-brisk/audit/`. There was no full-resolution video render.

## Defects

| # | Area | Time / frames | Defect | Verified cause | Fix (reuses existing assets?) |
|---|---|---|---|---|---|
| A1 | Hands | 0–6.2 s (f0–186), 25.9–28.6 s (f775–858); most visible in the medium shot f120–186 | Fingers straight, spread and claw-like; thumb sticks out | `CoachRig.poseGait` → `curlFingers(0.45)` curls only Index–Pinky, the same amount for each; **the thumb is never posed** (bind pose); no adduction, so the Mixamo spread stays | Add a relaxed-hand pose in `GcfCoach.onPose` (after the gait, existing bones): graded curl (index ≈0.65 → pinky ≈0.95 rad per joint), fingers adducted toward the middle finger, thumb flexed/opposed ≈0.4 rad. No rig or gait.ts change. Yes |
| A2 | Hands | draft 1 at 5.6 s | Extreme hand close-up | already removed in draft 2 (medium shot `CAM.medium('b')`) | — |
| B1 | Walking | all walking shots | **Pass.** Stance toe slip: median 0.7–1.4 mm/frame (street, park); treadmill feet move back at belt speed (0.85 / 1.75 m/s measured) | position and phase use the same speed integral | none |
| C1 | Proportions | — | **Pass.** Medium-shot hand size is consistent with the body (camera 4.4 m, no wide-angle distortion) | — | — |
| D1 | Flicker | 11.0–12.4 s (f330–373), less at 9.25–11 s | Chest glow flashes on single frames: luma 47.7 → 49.7 → 47.9 at each beat | `beatPulse` Gaussian width 0.035 cycle = **17 ms at 2 Hz, shorter than one frame (33 ms)**, so some frames catch the peak and some miss it (temporal aliasing) | New heart module: pulse averaged over the frame (4 sub-samples), lub/dub ≥ 60 ms wide. New file |
| D2 | Transitions | f186, f377, f775 | Location change dips to dark for a single frame (luma 30 → 22 → 27), which reads as a blink | `CutDip` ±0.14 s, darkest exactly on the cut frame | Dip 0.3 s, easing, darkest 2 frames. Existing component |
| D3 | Compression | final pipeline | Picture is lossy-encoded 3 times: JPEG q95 frames → x264 crf 18 → splice crf 18 → master crf 17 | `render.mjs` imageFormat jpeg + `produce.mjs` re-encodes video on splice and mastering | Final: PNG frames, one x264 encode; mastering copies video (`-c:v copy`) and processes audio only |
| E1 | Shadows / z-fighting | f90, f820 crops | **Pass** in full-res stills (no acne, no stripe artifacts) | — | — |
| F1 | Camera | all | **Pass.** Camera is a smooth function of time (no shake); planned shots ≤ 3.4 s | — | — |
| G1 | Results | 19.2–25.85 s | −24% / −21% **count up through intermediate values** (−1% … −23%) | `StatBars`: `Math.round(value*kb)` | Final value only, revealed with the bar (scale/opacity). Yes |
| G2 | Captions | f0 | Faded caption (≈20% opacity) under the hook title on frame 0 | fade starts at word start −0.08 s = −0.03 s | First chunk hidden while the hook title is up, or starts at 0.4 s |
| G3 | Captions | 33 chunks | 8 chunks are on screen < 0.9 s; orphan "risk."; phrase split "a brisk pace was / associated…" | fixed 4-word chunking | Phrase-aware chunks (≤ 5 words, no orphans, ≥ 0.9 s) |
| G4 | Small text | results note (29 px grey), gauge source (24 px) | Low contrast and small on a phone | `BRAND.label` grey on glass | ≥ 34 px, lighter grey |
| G5 | Talk test | 31.0–34.35 s | Sub "Brisk = you can talk, but not sing" | script text | "You can talk, but you cannot comfortably sing." |
| H1 | Mix | speech windows | Voice is only **≈7.5 dB above the bed** (VO −16.6 dB RMS; music −28.4; foley −26.0) | music gain 0.13 and foley gain 1, no ducking | Bed ≥ 15 dB under the voice: foley −8 dB, music ducked −6 dB under speech (side-chain envelope from the VO) |
| H2 | Music | all | Dark low drone: spectral centroid 195 Hz, 21% energy < 120 Hz, ≈0% at 2–6 kHz | the vs-walk procedural pad | New procedural documentary bed (soft pulse, pads, sparse pluck), 80 Hz high-pass, small swell at results. New file |
| H3 | SFX | all | 22 SFX in 40 s, a whoosh on all 15 cuts | `B.slice(1,-1).map(whoosh)` | Whoosh only at the 3 location changes; heartbeat only in x-ray; low accent under −24% and −21%; soft hit on CTA |
| H4 | Voice | — | **Keep.** A 96 kbps re-request of the same voice was tested: energy > 8 kHz 0.19% vs 0.23% now, so no gain | 24 kHz source | none |
| I1 | Science | 16.3–28.6 s | **Pass.** Numbers and wording match the indexed abstract (PMID 29858463: 50,225 walkers, 11 surveys, brisk/fast −24% all-cause, −21% CVD vs slow; association, self-rated pace) | — | Full-text PDF (bjsm.bmj.com) is not reachable from this environment: checked against the abstract only |
| I2 | Heart | 9.25–12.55 s | Heart is a Valentine-shaped extrusion, not an organ | `gcf-vs/XrayHeart` heart shape | New `src/gcf/science/AnatomicalHeart.tsx`: ventricles with apex to the lower left, atria, aortic arch, pulmonary trunk, venae cavae. Arteries in red flow away from the heart. Same vessels and bones. New file |
| J1 | Export | draft | **Pass.** 540×960, 30 fps, 1200 frames, yuv420p, −14.0 LUFS, −1.5 dBTP | — | Final: 1080×1920, 30 fps, H.264 High, AAC 48 kHz, single encode (D3) |
