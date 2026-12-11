# GoalCrush Math — E02–E06

One recurring series built on E01 ("How far to run to burn 1 kg of fat?", Reel 10 v2): same faceless
mannequin runner, same dark road with neon-lime edges, same Poppins 800 headlines with lime key words,
same lime chips, same music style (the E01 generator, 29 s cut), SFX from the project (tick, whoosh,
riser, hit, sting). No faces, no women, no stock footage, no AI photos: food = Noto emoji icons, the
Coke can is the drawn E01 can. English voice-over with the E01 voice (free edge-tts, script
`scripts/build-voice-goalcrush-math.py`, lines in `src/reels/goalcrush-math/vo-script.json`); every number is
said only after it is on screen, and the on-screen text still carries the whole story without sound.
Instagram captions: `GCF-Math-E0X-caption.txt`.

Source: `src/reels/goalcrush-math/` (`episodes.ts` = all numbers, `GoalCrushMath.tsx` = the edit,
`Track3D.tsx` = runner, road and camera). Compositions `GCF-Math-E02` … `GCF-Math-E06` (29 s,
1080×1920, 30 fps). Render: `node scripts/render.mjs --comp=GCF-Math-E02 --out=reels/goalcrush-math/GCF-Math-E02.mp4`.

## Series look (what is new on top of E01)

- Series tag **GoalCrush Math · E0X**, top-left, from 1 s (not on frame 0).
- The camera travels: front → push-in → orbit to his side → behind him → big pull-back for the reveal
  (one lime post per km rises along the road, the distance lights up lime) → back to the opening shot,
  so the last frame loops into frame 0.
- Counters use fixed-width digit boxes (no jitter). The KM counter climbs through the run and lands
  exactly on the reveal (15 s) with a flash, a hit and a sting.
- Every ending teases the next episode, with a FOLLOW chip, the GoalCrush logo and a tiny source line.

## Storyboard (every episode, 29 s)

| time | picture | text |
|---|---|---|
| 0–3 s | runner already running toward camera, front | HOW FAR TO RUN TO BURN **[FOOD]?** · food icon · **? KM** (pulsing) |
| 1 s | — | series tag slides in |
| 3–7 s | slow push-in, slight angle | [FOOD] · **≈ [kcal] kcal** (counter, tick SFX, lands at 4.4 s) · serving |
| 7–15 s | orbit: side view (11 s), behind him (14.7 s) | [kcal] kcal ÷ 70 = **[km counter climbs]** · at 9 s: *70 kg runner ≈ 70 kcal per km* |
| 15–21 s | pull way back, km posts rise, road lights up | **≈ [X] KM** (flash + hit) · TO BURN [FOOD] · at 18.2 s: *each lime post = 1 km* |
| 21–26 s | runner dims, camera back to the front | the twist (icons drop in, one number lands with a hit) |
| 26–29 s | opening shot again (loop) | tease · FOLLOW · logo · source line |

## Scripts

**E02 — pizza.** HOW FAR TO RUN TO BURN 1 SLICE OF PIZZA? → 1 slice of pizza ≈ 272 kcal (14" cheese
pizza, regular crust) → 272 kcal ÷ 70 = 3.9 km → ≈ 3.9 KM → THE WHOLE PIZZA (8 SLICES)? 8 slices drop
in · ≈ 31 km · Almost a marathon 😳 · Share it with your pizza friend. → NEXT: THE BIG MAC 🍔 · FOLLOW FOR E03.

**E03 — Big Mac.** … 1 BIG MAC? → 1 Big Mac ≈ 580 kcal → ≈ 8.3 KM → MAKE IT A MEAL 🍔🍟🥤 · medium fries +
Coke · = 1,170 kcal · ≈ 16.7 km → NEXT: ONE CAN OF COKE 🥤 · you'll be surprised · FOLLOW.

**E04 — Coke.** … 1 CAN OF COKE? → 1 can of Coke ≈ 139 kcal (330 ml) → ≈ 2.0 KM → 1 CAN A DAY FOR 30
DAYS (30 cans drop in) · ≈ 60 km · Coke Zero ≈ 0 km · Small swaps > long runs. → NEXT: THE CROISSANT 🥐 · FOLLOW.

**E05 — croissant.** … 1 CROISSANT? → 1 butter croissant ≈ 231 kcal (medium, 57 g) → ≈ 3.3 KM →
2 CROISSANTS 🥐🥐☕ · ≈ 6.6 km… · before 9 AM ☕ → FINAL EPISODE: THE BIG MAC MEAL 🍔🍟🥤 · FOLLOW.

**E06 — Big Mac meal.** … 1 BIG MAC MEAL? → 1 Big Mac meal ≈ 1,170 kcal (medium fries + medium Coke)
→ ≈ 16.7 KM → ≈ 40% OF A MARATHON (bar fills to 40 %) · for one lunch. · Enjoy it — just know the
numbers. → Which food next? · Comment it 👇 · FOLLOW.

**E06 re-cut (21 s, user notes).** Frame 0 is the question only: HOW FAR TO RUN TO BURN THIS MEAL? 🍔🍟🥤
plus a big "? KM" box — no kcal, no km. The "GoalCrush Math · E06" tag comes in at 3 s. Beats: 0 question ·
3 ≈ 1,170 kcal · 5.5 the run (counter climbs) · **12 ≈ 16.7 KM** · 14.5 ≈ 40% of a marathon · for one
lunch · Enjoy it — just know the numbers · **17.5 end card** (Which food next? · Comment it 👇 · FOLLOW ·
logo · source) · 21 end, camera back on the frame-0 shot (loop); music fades over the last second.
Timing lives in `episodes.ts` (`seconds`, `beats`, `hook`, `tagAt`); the other episodes keep 29 s.

## Numbers (brief §4, unchanged)

km = kcal ÷ 70: 272 → 3.9 · 580 → 8.3 · 139 → 2.0 · 231 → 3.3 · 1,170 → 16.7. Twists: 8 × 272 = 2,176 →
≈ 31 km · 30 × 2.0 ≈ 60 km · 2 × 3.3 ≈ 6.6 km · 16.7 km ≈ 40 % of a marathon.

Sources: pizza & croissant — USDA FoodData Central; Big Mac 580 kcal, Big Mac meal 1,170 kcal —
McDonald's USA nutrition; Coke 330 ml 139 kcal — Coca-Cola official; running ~1 kcal per kg per km
(estimate).

## QC (all 5 episodes)

| check | result |
|---|---|
| 1. Frame 0: question + food + ? KM readable | yes (frame0-all.jpg) |
| 2. Runner moving at frame 0, no intro/logo/fade | yes: frame 0 → 1 differ in the runner area in every episode |
| 3. No digit jitter | every digit sits in a fixed-width box |
| 4. Spelling | Coke, croissant, kcal checked; no "drink" on screen |
| 5. Numbers = brief §4 | 272/3.9 · 580/8.3 · 139/2.0 · 231/3.3 · 1,170/16.7 · 31 · 16.7 · 60 · 0 · 6.6 · 40 % |
| 6. Duration / size | 29.1 s, 1080×1920, 30 fps, H.264 + AAC, ~9.5 MB |
| 7. No faces, women, stock, AI photos, watermark | mannequin only, emoji + drawn can |
| 8. Different ending, teases the next | yes, E06 asks for comments |
| Audio | voice + E01-style music (ducks under the voice) + project SFX, leveled to ≈ −15 LUFS |
| KM counter | climbs through the run, reaches its number only on the 15 s reveal hit |

## E03 (MathCut template, 21 s, no audio)

E03 was rebuilt from the E03 master brief with your 9 stills, a beat-cut edit at 125 BPM and the series runner. The edit and how to make E04 are in [TEMPLATE.md](TEMPLATE.md). The old 29 s version is still available as the composition `GCF-Math-E03-v1`.

**E03 fix (28 s, with the series music).** Every number appears directly at its final value; there are no counters. The numbers are:
- 1 Big Mac = 580 kcal → ≈ 8.3 km ≈ 1h 02min
- breakdown: 580 + 320 (medium fries) + 270 (medium Coke) = 1,170 kcal → ≈ 16.7 km ≈ 2h 05min
- assumption: 70 kg runner, easy jog ~7.5 min/km

The breakdown runs from 15.8 to 20.2 s using burger-1, burger-8 and burger-9. The solution end card starts at 25 s: take the burger alone, skip fries + Coke, save 590 kcal, then FOLLOW. There are no emojis.

## E03 — cinematic Darija cut (35 s)
`GCF-Math-E03` = `src/reels/goalcrush-math/e03c/E03Cinema.tsx` (previous 28 s cut kept as `GCF-Math-E03-v2`).
Voice-over: `python3 scripts/build-voice-e03-darija.py` (script in `e03c/vo-script.json`, Microsoft neural TTS ar-MA-JamalNeural)
writes the WAVs + `e03c/vo.json` with word timings; every on-screen reveal is keyed to the word that says it.
Food cut-outs: `public/goalcrush-math/e03/cut/`. Music: `build-music-reel10v2.py 35`, ducked under the voice.
Calories confirmed by the owner from McDonald's USA official pages: Big Mac 580 · medium Coca-Cola 270 ·
Big Mac Meal (medium fries + medium Coke) 1,170 → medium fries 320 (derived). Running figures stay labelled as estimates.

### E03 English (main) + Darija alternate
`GCF-Math-E03` renders English (lang 'en', voice en-US-AndrewNeural, script `e03c/vo-script-en.json`);
`GCF-Math-E03-darija` renders the Darija cut (lang 'ar'). Voice build: `scripts/build-voice-e03.py en|ar`.
Files: GCF-Math-E03.mp4 (English), GCF-Math-E03-darija.mp4. The 580 kcal shot uses burger-11 (exploded layers).
Final tweaks (English): 36.5 s. End card 31.3–36.5 s, one by one: NEXT: ONE CAN OF COKE → FOLLOW line + button →
source line; no fade at the end. Every on-screen text (and subtitle chunk) is held ≥ 1.5 s before the next appears
(`GAP` / `textTimes()` in E03Cinema.tsx). Darija composition unchanged in length (35 s).
Opening shot: cover-english.jpg / cover-darija.jpg full screen 0–1.5 s (push-in 1.00→1.06), then vertical-strip
transition into the burger hook (no repeated question title). Exports: GCF-Math-E03-english.mp4 (36.5 s, Instagram),
GCF-Math-E03-darija.mp4 (37 s, TikTok), each with its own cover JPG.
