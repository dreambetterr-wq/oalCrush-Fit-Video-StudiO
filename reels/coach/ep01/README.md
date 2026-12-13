# GoalCrush Fit — Episode 01: Why your muscles grow when you rest

**Final (English, v2 premium upgrade):** `GCF-Ep01-Rest-english.mp4`, 35.000 s, **1050 frames**, 1080×1920, 30 fps, H.264 High yuv420p, AAC 48 kHz, −15.2 LUFS, peak −1.57 dB.
**Backup of v1:** `v1-backup/` (v1 MP4 + source tarball; v1 source is also commit `be91dd4`).

## v2 upgrade (what changed, what was kept)

Kept unchanged: the English VO (same WAVs, same timings), the storyboard and all 8 scenes, palette, typography family, coach design, 35 s duration.

| Area | v1 | v2 |
|---|---|---|
| Hook 0–3 s | Wide shot, punch-in at 0.45 s with a white flash | Opens directly on a **biceps close-up mid-curl**; x-ray from 0.15 s; the biceps glows warm (stress) while lifting, then a **cool recovery wave** runs through it on "rest" (1.43 s). No flash. Headline builds with the VO: kicker YOUR MUSCLES GROW → WHEN YOU → **REST?** (lime). Brand mark hidden until 2.6 s |
| Character rig | Stick limbs, ball hands | Tapered upper arm/forearm with deltoid, biceps/triceps and brachioradialis volume, highlight + shade; real fist around the dumbbell, open relaxed hand with fingers; cheeks, lid creases, nostrils, closed-eye arcs and a relaxed sleeping mouth; breathing lifts the chest/head; subtle lean and two-frequency head motion so reps don't loop identically. Same design in every scene |
| Recovery scene | Clock + decorative biceps glow | Glow removed. New **MUSCLE REBUILDING 24–48 H** panel: schematic curve with the night band and a playhead that moves with the alarm clock (explicitly schematic, no numbers on the y-axis) |
| Protein / MPS | Floating decorative particles | Particles removed. Peptide bonds drawn and visibly **snap** (rings) as the protein splits; each amino acid is tagged and pops on arrival at the ribosome; the new chain turns into a lime filament inside the myofibril. Labels BLOOD VESSEL / MUSCLE FIBER / AMINO ACID |
| Adaptation | Week 12 ≈ +22 % fiber diameter | **+12 %** (more realistic for 12 weeks) |
| Typography | Solid pills, reserved empty lines | Frosted navy plates with a lime accent bar, kicker lines, lines appear exactly on their VO word and the plate grows with them |
| SFX | Library whooshes/hits | Added subtle synthesized cues (`build-sfx-coach.py`): chime on "rest"/"recover", clock ticks in the night, bond snap, amino-acid pops. Music/SFX stay under the VO |

**Voiceover:** `GCF-Ep01-Rest-voiceover-english.wav` (en-US-AndrewNeural, +8 %), every line placed on the 35 s timeline.
**Remotion compositions:** `GCF-Ep01-Rest` (English, default) · `GCF-Ep01-Rest-darija` (older Darija cut, kept as an alternate) — both from `src/reels/coach/ep01/Ep01.tsx` (`lang` prop).

## English voiceover → visual sync

| Line | Time (s) | Spoken | Synced visual |
|---|---|---|---|
| l01 | 0.15–1.85 | Do your muscles grow… when you rest? | biceps close-up + x-ray, heat → cool wave on "rest" (1.43), headline builds |
| l02 | 3.10–5.36 | Lift, and the biceps shortens and thickens. | biceps / fibers / tendon cards, contraction |
| l02b | 5.51–6.59 | That's mechanical tension. | MECHANICAL TENSION + bar (5.3) |
| l03 | 7.20–8.76 | Every controlled rep sends a signal. | x-ray lens, signal rings |
| l03b | 9.35–11.38 | Training is the stimulus, not the growth. | TRAINING = STIMULUS · NOT GROWTH… YET (10.55) |
| l04 | 12.20–14.44 | After training, your body rebuilds for hours. | RECOVERY MATTERS · REBUILDS FOR 24–48 H (13.7) |
| l04b | 14.85–15.87 | And good sleep helps. | asleep, dawn starts 14.9 |
| l05 | 17.20–19.55 | Protein is broken down into amino acids. | protein comes apart · AMINO ACIDS (18.5) |
| l05b | 19.75–21.42 | Your muscle builds new proteins with them. | MPS card, chain on the ribosome |
| l05c | 21.70–22.17 | Slowly. | SLOW: TAKES HOURS |
| l06–l06d | 23.20 / 23.78 / 24.42 / 25.12 | Train. Recover. Train. Recover. | TRAIN / RECOVER pills, growth steps |
| l06e | 26.30–28.39 | And over the weeks, your muscles get stronger. | WEEK 1→12, GROW., WEEK 1 vs WEEK 12 |
| l07 | 28.97–31.87 | Train smarter. Recover well. Build stronger. | payoff curl |
| l08 | 32.02–33.30 | Do you give your muscles enough rest? | CTA question |
| l09 | 33.55–34.56 | Tell us in the comments. | COMMENT / SHARE chips |

English rebuild: `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt /opt/edgetts/bin/python scripts/build-voice-coach-ep01.py en` then render `GCF-Ep01-Rest`.

## Scene timing

| # | Scene | Time (s) | Visual | On-screen (EN) |
|---|---|---|---|---|
| 01 | Hook | 0.0–3.0 | Opens on the biceps close-up mid-curl, x-ray from 0.15 s. The biceps heats up (stress) while lifting; on "rest" a cool recovery wave runs from insertion to origin. Slow push, then pull-out at 3.0 s. | YOUR MUSCLES GROW / WHEN YOU / REST? |
| 02 | Inside the muscle | 3.0–7.0 | Biceps close-up: one rep. The biceps belly shortens and thickens, the fiber bands crowd together, the tendon glows with force pulses, the elbow bends, and the triceps lengthens on the other side. | BICEPS BRACHII / MUSCLE FIBERS / TENDON cards. MECHANICAL TENSION + tension bar at 5.3 s |
| 03 | Stimulus | 7.0–12.0 | Pull-out to the full coach while the x-ray fades. At 8.0 s an x-ray lens opens and shows the same arm's anatomy in sync with 2 external reps. Signal rings fire at the top of each rep. | TRAINING = STIMULUS · REPS 1 → 2 · NOT GROWTH… YET |
| 04 | Recovery | 12.0–17.0 | Strip wipe to the bedroom. The coach sleeps in bed on his back, head on the pillow, under the duvet (phone face-down on the nightstand, no scrolling). The alarm clock runs 23:00 → 07:00. Night → dawn → morning: moon, stars, lamp off, sun, light beam. He wakes at 15.6 s. A MUSCLE REBUILDING 24–48 H panel shows a schematic rebuilding curve with the night band; its playhead follows the clock. | AFTER TRAINING / RECOVERY MATTERS · MUSCLE REBUILDING 24–48 H |
| 05 | Protein + MPS | 17.0–23.0 | Iris into the biceps. Inside a muscle fiber, a protein arrives in a capillary and comes apart into amino acids. They leave the blood one by one, reach a ribosome and are linked into a new protein chain, which is laid along a myofibril. The fiber does not change size. | PROTEIN + AMINO ACIDS · AMINO ACID · MUSCLE PROTEIN SYNTHESIS (MPS) · NEW PROTEIN · SLOW: TAKES HOURS |
| 06 | Adaptation | 23.0–29.0 | Fiber cross-section. TRAIN = a stress flash, no size change. RECOVER = a small growth step. A dashed ring marks the starting size, weeks run 1 → 12, then a WEEK 1 vs WEEK 12 comparison (~+12 % fiber diameter). | RECOVER. ADAPT. GROW. · TRAIN / RECOVER · WEEK n · FIBER CROSS-SECTION |
| 07 | Payoff | 29.0–32.0 | Iris out of the fibers into the coach's biceps. A confident curl (brows up, smile, slightly fuller biceps) with a slow push-in. | TRAIN SMARTER. / RECOVER WELL. / BUILD STRONGER. (each on its VO word) |
| 08 | CTA | 32.0–35.0 | Strip wipe. The logo builds and the coach rises into frame. The question appears with COMMENT and SHARE chips. The card stays fully visible to the last frame, with no fade. | DO YOU GIVE YOUR MUSCLES ENOUGH REST? · COMMENT · SHARE |

The CTA starts at 32.0 s, 1 s earlier than in the brief, so the question card lands on the spoken question.

## Alternate: Darija voiceover (GCF-Ep01-Rest-darija)

| Line | Time (s) | Spoken |
|---|---|---|
| l01 | 0.15–2.10 | واش العضلات كيكبرو ملي كترتاح؟ |
| l02 | 3.10–6.37 | البايسيبس كيتقاد وكيغلاض: هادا شد ميكانيكي. |
| l03 | 7.20–11.38 | كل تكرار كيعطي إشارة. التمرين إشارة، ماشي نمو. |
| l04 | 12.20–15.86 | من بعد التمرين، الجسم كيبني لساعات، والنعاس كيعاون. |
| l05 | 17.20–22.41 | البروتين كيولي أحماض أمينية، والعضلة كتبني بيهم بروتينات جداد، بشوية. |
| l06 | 23.20–28.82 | تمرين، راحة، تمرين، راحة… ومع الأسابيع، العضلة كتولي أقوى. |
| l07 | 28.97–31.85 | درب بذكاء، ريّح مزيان، وابني القوة. |
| l08 | 32.00–33.37 | واش كتريّح مزيان؟ |
| l09 | 33.52–34.41 | كتب لينا تحت. |

Key sync points (word time → visual):

| Word (time) | Visual |
|---|---|
| "كيتقاد" (3.64) | fibers card |
| "وكيغلاض" (4.07) | biceps thickening at the top of the rep |
| "شد ميكانيكي" (5.35) | MECHANICAL TENSION |
| "إشارة" (8.23) | lens + first signal ring |
| "ماشي نمو" (10.57) | NOT GROWTH… YET |
| "لساعات" (13.98) | 24–48 H tag (13.7) |
| "النعاس" (14.84) | still asleep, dawn begins at 14.9 |
| "أحماض أمينية" (18.11) | protein comes apart, AMINO ACIDS |
| "كتبني" (19.75) | MPS card |
| "بشوية" (21.76) | SLOW: TAKES HOURS |
| تمرين / راحة (23.2 / 23.78 / 24.42 / 25.12) | TRAIN / RECOVER pills + growth steps |
| "الأسابيع" (26.58) | week counter, GROW. |
| "واش كتريّح" (32.0) | CTA card |

## Science guardrails used

- **Contraction ≠ hypertrophy.** During a rep the biceps only changes shape: it gets shorter and thicker at roughly constant volume, its tendons don't stretch, and the triceps lengthens. Fiber size changes only in scene 06, across weeks.
- **Training = stimulus.** Growth comes from recovery after the stimulus. Repair is shown as lasting 24–48 h (muscle protein synthesis stays elevated after resistance training), not "only during sleep". The VO says sleep *helps*.
- **Protein.** It is broken down into amino acids, and those are used for muscle protein synthesis. No instant size change, and the process is labelled slow.
- **Anatomy.**
  - Biceps: coracoid / supraglenoid → radial tuberosity.
  - Brachialis: distal anterior humerus → ulnar tuberosity.
  - Triceps → olecranon.
  - Bones: humerus, radius, ulna.
  - Cross-section: polygonal fibers with peripheral nuclei inside the perimysium.

## Reusable components (`src/reels/coach/`)

| File | What |
|---|---|
| `rig.ts` | Rig constants + `armGeom()` (joint frames; anterior/posterior) |
| `Coach.tsx` | Jointed coach. Pose props: elbow, shoulder, blink, tilt, bob, effort, confident, breath, lean, heat, cool, xray, dim, act, muscle, dumbbell, uid, legs. `bodyPoint()` maps label anchors through breathing/lean |
| `Anatomy.tsx` | `AnatomyArm`: bones, muscles and tendons computed from joint geometry every frame (fibers, sarcomere bands, glow, force pulses) |
| `sets.tsx` | `BedroomSet` + `Duvet` (scene 04), `HomeSet` (unused), `HomeLight` |
| `micro.tsx` | `ProteinSynthesis` (capillary → amino acids → ribosome → chain on a myofibril), `FiberBundle` (cross-section with growth / stress) |
| `ui.tsx` | `Keyword`, `Tag`, `Card` (live leader lines), `BrandBug` |
| `CurlTest.tsx` / `CurlXray.tsx` | 5 s reference tests (`SetShapes` park background) |
| `ep01/Ep01.tsx` | The episode: reps, cameras, transitions, SFX cue list |

## Audio

| Layer | Source | Level |
|---|---|---|
| VO | `scripts/build-voice-coach-ep01.py` → `public/audio/coach-ep01/l01–l09.wav` + `src/reels/coach/ep01/vo.json` | full |
| Music | `scripts/build-music-reel10v2.py 35` | 0.12 under the VO, 0.22 on the CTA |
| Gym ambience + dumbbell clink | synthesized by `scripts/build-sfx-coach.py` | ambience only in the training scenes |
| Transition / impact SFX | `public/audio/reel-1230` (whoosh, swish, hit, tick, riser, sting) + synthesized chime, pop, snap, clocktick | cue list in `Ep01.tsx` |

## Rebuild

```
SSL_CERT_FILE=/root/.ccr/ca-bundle.crt /opt/edgetts/bin/python scripts/build-voice-coach-ep01.py
python3 scripts/build-sfx-coach.py public/audio/coach-ep01
python3 scripts/build-music-reel10v2.py 35 public/audio/coach-ep01/music.wav
node scripts/render.mjs --comp=GCF-Ep01-Rest --out=raw.mp4 --concurrency=3
ffmpeg -i raw.mp4 -t 35 -vf "scale=in_range=full:out_range=tv,format=yuv420p" -c:v libx264 -preset slow -crf 17 -profile:v high \
  -color_range tv -af "loudnorm=I=-15:TP=-1.5:LRA=11,atrim=0:35" -ar 48000 -c:a aac -b:a 192k -movflags +faststart GCF-Ep01-Rest-english.mp4
```

## Render quality report

| Check | Result |
|---|---|
| Duration / frames | 35.000 s · **1050** video frames (counted by decoding) · audio 35.000 s |
| Format | 1080×1920, 30/1 fps, H.264 High, yuv420p (TV range), faststart |
| Decode | full decode with ffmpeg: no errors |
| Loudness | −15.2 LUFS integrated, peak −1.57 dBFS |
| Beginning / middle / end | Checked at 0.0, 0.7, 1.5, 3.3, 5.0, 6.3, 8.3, 10, 11.5, 12.5, 14, 15.7, 16.8, 18, 19, 20, 21.7, 23, 24, 25, 25.3, 26.7, 27.7, 29.0, 29.1, 30.3, 30.6, 31.7, 33.0 and the last frame (`GCF-Ep01-Rest-qc-frames.jpg`, v1). v2: 0.0, 0.5, 1.0, 1.6, 2.3, 3.2, 6.3, 9.9, 14.2, 17.8, 20.8, 25.5, 28.2, 31.3, 34.9 (`GCF-Ep01-Rest-qc-frames-v2.jpg`) plus per-scene stills sheets during the upgrade |
| Character consistency | The same rig in every coach scene (park, x-ray lens, home, payoff, CTA): face, green tank, black shorts, white sneakers |
| Anatomy placement | Biceps on the flexor side, brachialis deep to it, triceps posterior. Tendon insertions follow the bones as the elbow bends |
| Text | All English keywords proofread. Every text is ≥42 px, inside x<950 and y<1536, and held ≥1.5 s |
| Fixed during QC | The brand mark turned navy on a dark frame at 29.0 s; the REPS card showed "0" before the first rep; the CTA arm gesture read badly (now a relaxed confident pose); the brand mark crossed the face during the punch-in (now hidden 0.4–1.1 s) |

**Known limits**
- This is a stylized 2D medical illustration, and the curl is drawn in the picture plane (front view).
- The Darija alternate (`GCF-Ep01-Rest-darija`) shares the v2 visuals, but its on-screen text timings now follow the English VO; its MP4 is still the v1-era render.
- The Darija voice is edge-tts JamalNeural. Its Moroccan pronunciation is decent but not a human voice actor.

## Youssef character version (review render)

`GCF-Ep01-Rest-youssef.mp4` — v1 scenes, texts, timing, colours and audio, with the coach replaced by a flat cartoon of Youssef (`look: 'youssef'` in `Coach.tsx`; the classic coach stays the default for the other coach reels).

- Black fitted tee (crew neck, short sleeves, small grey "GCF" hem logo, small lime "G" on the chest), sand cargo joggers with side pockets and ribbed ankle cuffs, light grey slides, black smartwatch on his LEFT wrist (the working arm), medium build with a slightly soft belly, short dark hair and a neat short dark beard.
- Dumbbell: stacked black round plates.
- Scene 03 curl (7.0–12.0 s) is driven by Youssef's real elbow angle: `scripts/extract-curl-angle.py` (MediaPipe Pose, heavy model) on `refs/youssef/IMG_4777.mov` → `curl-ref-raw.json` → `scripts/curl-curve.py` (2 glitch frames removed, 50 ms smoothing, 30 fps) → `curl-ref.json`. Played at real speed; rep tops at 8.0 s and 11.4 s (REPS counter, signal rings and tick SFX follow them). Chart: `GCF-Ep01-curl-curve.png`.
- Bedroom wall: flat zellige tiles (`BedroomSet zellige`).
- Review: `GCF-Ep01-Rest-youssef-contact-sheet.jpg` (12 frames), `GCF-Coach-Youssef-standing.jpg` (composition `GCF-Coach-YouLook`).
- The reference videos are look/motion references only and are git-ignored; no real footage is used in the video.
