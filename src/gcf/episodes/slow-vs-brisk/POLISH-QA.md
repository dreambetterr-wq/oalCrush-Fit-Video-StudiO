# SLOW vs BRISK WALK: final polish, QA report (540×960 draft 4)

**Status:** 540×960 draft only. No 1080×1920 export has been made; it waits for your approval.

**Files**

| Item | Location |
|---|---|
| Branch | `claude/sweet-knuth-rzdelr` |
| Approved draft 3 (git tag) | `ep01-draft3-approved` |
| Approved draft 3 (files, untouched) | `out/gcf/slow-vs-brisk/draft3/` |
| Draft 4 | `out/gcf/slow-vs-brisk/slow-vs-brisk-draft.mp4` |
| Comparison images | `out/gcf/slow-vs-brisk/polish/` |

**Not changed:**
- topic, story and scene order
- characters, faces and clothing
- colours and sets
- study and results
- narration and captions text
- CTA
- voice, music and sound mix (bit-identical to draft 3)

## What changed (only these four things)

| # | Area | Change | Files |
|---|---|---|---|
| 1 | Hands | Relaxed hand pose refined on the existing finger bones: <ul><li>stronger knuckle bend and cascade toward the little finger</li><li>fingers closer together, as when curled</li><li>thumb resting along the side of the index instead of crossing the fingers (that read as a fist)</li><li>slight ulnar wrist deviation and 11° forearm pronation (palm turned slightly back)</li><li>a small wrist and finger follow-through on the arm swing</li><li>body clearance: the upper arm opens just enough to keep the fingers out of the thigh and shorts</li></ul>Fixed a hinge bug that twisted the last finger joint past ≈ 90° of curl. Rig, gait and mesh are unchanged. The pose applies wherever the hands are visible. | `src/gcf/cast/hands.ts`, `GcfCoach.tsx` |
| 2 | X-ray | The see-through body drew every surface behind its front one (far arm, inner hand, shorts folds), and the contour shading turned each of those into lines: the wireframe tangle. Now:<ul><li>a depth pre-pass keeps only the nearest body surface</li><li>a stencil depth reset lets the heart and vessels draw over the glass exactly as before</li><li>the face still draws on top during the fade</li><li>single-layer glass is slightly denser (32 % instead of 50 % transparency), so the back wall doesn't shine through</li></ul>Heart, vessels, colours and flow direction are unchanged. | `GcfCoach.tsx`, `Stage.tsx` (stencil buffer on) |
| 3 | Results | Card ≈ 880 × 470 px in the upper third. It was 960 × 590 px from y 430, across the walkers' chests. Values (−24 %, −21 %) shown directly, no count-up. | `src/gcf/mograph/index.tsx` (StatBars) |
| 4 | Talk test | "You can talk, but you cannot comfortably sing.":<ul><li>caption font, bold white, 50 px</li><li>on a solid dark pill (86 %)</li><li>in from the "talk" cue: ≈ 2.3 s on screen, was ≈ 0.5 s fully visible</li></ul>Icon cards are ≈ 15 % smaller and the block is 30 px higher, so the line clears the walkers' heads. | `src/gcf/mograph/index.tsx` (IconRow) |

## Pass / fail

| Check | Method | Result |
|---|---|---|
| Hand flexion, both walkers, both hands, every frame of 0–6.2 s and 25.9–28.6 s (271 frames × 4 hands) | Bone probe + `scripts/gcf/hand-qa.py` | **PASS**. Total curl I/M/R/P 93–95 / 110–111 / 116–118 / 120–122° (draft 3: 80 / 95 / 102 / 106°). 0 joint-limit violations, 0–1° sideways bend. |
| Finger spacing | same | **PASS**. Index-to-pinky convergence 15–16° (draft 3: 0°, parallel with even gaps). |
| Thumb | same | **PASS**. Tip 1.5–1.8 cm from the index axis: resting against it, no overlap. |
| Wrist | same | **PASS**. Flexion −2…6° (follows the swing), ulnar deviation 3–4°, no unnatural rotation. |
| Hands vs body | Fingertip distance to the thigh axis / pelvis axis | **PASS**. ≥ 11.5 cm / ≥ 24.8 cm. Draft 3 was 3.0 cm from the thigh axis: fingers inside the shorts. |
| Hand smoothness | Largest change per frame within shots (cuts excluded, where each shot restarts its walk phase) | **PASS**. ≤ 1.1° per frame. |
| Hand close-up at 5.0 s (medium side shot) | Visual, full-res strip 4.2–6.0 s | **PASS, with a note**. From this camera, the hand at the front of the swing curls straight away from the lens, so it reads as short, straight fingers at that one moment. The rest of the shot reads relaxed. The camera was left unchanged (approved composition). |
| X-ray: noisy lines | Visual, 1080 stills 9.6–12.3 s | **PASS**. No inner contours on the arms, hands, abdomen or shorts. |
| X-ray: heart and flow | Visual | **PASS**. Same anatomical heart, red/blue and flow direction; drawn as clearly as in draft 3. |
| Flicker / sudden brightness | Frame-to-frame luma reversals > 1.2, all 1200 frames | **PASS**. 1, at frame 576, the planned 19.2 s cut itself (same as draft 3). 0 in the x-ray. 0 single-frame dips. |
| Frozen or black frames | ffmpeg freeze/black detect | **PASS**. None. |
| What changed vs draft 3 | Per-second frame difference | **PASS**. Large differences only in the x-ray (11–12 s), results (19–26 s) and talk test (31–34 s). Small differences elsewhere come from the hand pose. |
| Results values | Visual + script | **PASS**. −24 % (any cause) and −21 % (cardiovascular), shown directly, no intermediate numbers. |
| Results composition | Visual, 19.6 / 21.7 / 23.5 / 25.0 s | **PASS**. Both walkers visible below the card in all three result shots. |
| Talk test readability | Visual, 31.2–34.3 s | **PASS**. Full sentence in bold white on a solid pill, ≈ 2.3 s on screen, inside the safe zone, no overlap with the bottom caption or the heads. |
| Caption spelling and timing | Caption chunks from the voice timings + lint | **PASS**. 30 phrase chunks, 0 single words, shortest 0.84 s, widest 28 chars, all cues in sync. |
| Audio: voice, music, footsteps, sound effects | Unchanged | **PASS**. Decoded audio bit-identical to draft 3 (max sample difference 0). Voice 15.9 dB above everything else (median) during speech. |
| Clipping | Decoded samples | **PASS**. Sample peak 0.84, 0 samples ≥ 0.999. True peak −1.5 dBTP. |
| Abrupt transitions | 0.4 s RMS steps per stem | **PASS**. Music bed: largest step 12.7 dB, the final fade-out. Voice: only its own pauses. |
| Loudness | EBU R128 | **PASS**. −14.0 LUFS, LRA 3.5 LU. |
| Draft dimensions / frame rate / duration | ffprobe | **PASS**. 540×960, 30 fps, 40.00 s, H.264 + AAC 48 kHz. |
| Longest unbroken shot | Scene detect | **WARN**. 6.1 s, the opening walk. Approved as is. |

## Final export, for after your approval

```
node scripts/gcf/produce.mjs --id=slow-vs-brisk --mode=final
```

- Renders 1080×1920, 30 fps, about 40 s, from the project sources (not from the draft).
- Frames are captured losslessly as PNG and kept in a near-lossless intermediate (x264 crf 1).
- The master is then encoded once to H.264 (crf 17, yuv420p, high bitrate), with AAC 256 kbps 48 kHz at −14 LUFS / −1.5 dBTP.

About the "512×910" draft: the file delivered here is 540×960, so the 512×910 copy was probably a re-encode by the app it was viewed in.
