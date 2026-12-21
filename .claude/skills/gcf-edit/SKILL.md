---
name: gcf-edit
description: Use when cutting, timing or writing on-screen text for a GoalCrush Fit episode or reel: hook, pacing of cuts, captions, cards, labels, safe zone, mid and end CTA, SFX placement, voice-over script style, and English/Darija versions. Timings and code come from INCLINE WALK vs STAIRMASTER.
---

# gcf-edit: montage and on-screen writing

Compare against the style reference in `refs/style/` (`refs/style/README.md`) before sending stills.

## Pacing

- **Hook in the first 1.5 s**: the title and both characters are on screen on frame 0 (`HookTitle` with `from: 0` has no
  fade-in). The question is spoken by ~3 s (lint warns after 3.0 s).
- **A cut or a visual change every 1.5–2.5 s**: a new beat, a new card, a new label, or the x-ray ramp. The lint reports
  the longest stretch without a cut or new graphic (the reel: 4.1 s detected, on the CTA hold).
- **Reel timeline (40 s, 15 shots)** as a model:

| s | beat | on screen |
|---|---|---|
| 0–2.0 | hook (wide) | title "INCLINE WALK vs STAIRMASTER" + "Which burns more?" |
| 2.0–3.7 | hook-push | title holds, camera pushes |
| 3.7–6.5 | split-side | split screen + labels |
| 6.5–9.2 | split-front | energy meter (no numbers) |
| 9.2–11.4 | who | "Who works harder?" + team tags |
| 11.4–13.75 | incline | pointers STEEP INCLINE → LIFT YOUR BODY |
| 13.75–18.95 | 2 x-ray shots | chip "vs flat walking · same speed", GLUTES, CALVES, MORE MUSCLE WORK |
| 18.95–26.25 | stair + stair-xray | STEP UP vs GRAVITY, QUADS, GLUTES, CALVES |
| 26.25–28.9 | heart | ECG heart-rate card "Shows effort, not calories burned" |
| 28.9–31.7 | rule | "Calories burned depend on" card |
| 31.7–35.9 | payoff ×2 | chip "The one YOU work harder at and stick with" |
| 35.9–40 | cta | "INCLINE WALK or STAIRMASTER? Which one are you? 👇" + logo |

## Captions (the house style: keep it)

- `Captions` in `src/gcf/mograph/index.tsx`: **white 66 px text (`BRAND.title`, 800) on a dark pill**
  (`rgba(6,10,28,0.5)`), at `BRAND.captionY` = 1300. Spoken words white, words not yet spoken dim, key words
  (`keys` in the VO line) underlined. Do not restyle it.
- Chunking by `src/gcf/captions.ts`: one line, `MAX_WORDS = 5`, `MAX_CHARS = 28`, min 0.8 s on screen; a chunk never spans
  two voice lines or a clause break and never ends on a weak word. The lint warns on single words and short chunks.

## Safe zone

**Safe zone**: x ≥ 60, y ≥ 150 (platform UI at the top), y < 1536; right edge **x < 1020**, except in the bottom area **y > 1100 (Instagram buttons), where the right edge is x < 950**.
`BRAND.safe` in `src/gcf/brand.ts` is `{top: 150, bottom: 1540, left: 60, right: 1020}`; the 950 edge below y 1100 is
not in the code: check it on the stills (pointers with `dy > 0` and labels low in the frame are the usual offenders).
On the reel, pointer labels at the frame edge were clipped twice (STEEP INCLINE, STEP UP vs GRAVITY); fix by moving the
anchor or mirroring `dx`, never by shrinking text below 42 px.

## Text on screen

- Titles white heavy (`BRAND.title`), team colours only for the two characters (red `#E5322D` = the other option, green `BRAND.green` `#8CF24A` = GCF).
- Labels and pointers ≥ 42 px in **new** episodes (published ones keep their 30 px pointers; do not touch them).
- One idea per card; card copy ≤ 6 words per line. Cards from `src/gcf/mograph/index.tsx`: `HookTitle`, `Chip`, `Pointer`,
  `LineChart` (`ecg` heart-rate trace, `note`), `Meter`, `RuleCard`, `StudyCard`, `StatBars`, `Gauge`, `IconRow`, `Cta`, `SplitTag`.

## CTAs

- **Mid CTA** (around 50–65 %): a short engagement line on a `chip`, e.g. `'Who works harder?'` at 9.2 s, or
  `'How many hours do YOU sit? 👇'` (Ep 3). Keep it a question.
- **End CTA with the logo**: `{kind: 'cta', from: B[14], to: B[15], text: ['INCLINE WALK', 'or STAIRMASTER?', 'Which one are you? 👇']}`.
  `Cta` draws the GoalCrush logo (`public/brand/mark-*.png` via `Logo` in `src/reels/kit.tsx`) under the text. Dim the scene (`dim: 0.5`).

## SFX on every cut and impact

Files: `public/audio/gcf-vs/sfx-{whoosh,xray,thump,blip,rise}.wav` (built by `scripts/build-sfx-gcf-vs.py`).

```ts
sfx: [
  {at: B[2] - 0.15, k: 'whoosh', v: 0.16},  // into the split screen
  {at: B[3] + 0.15, k: 'blip', v: 0.12},    // meter appears
  {at: B[6] + 0.1, k: 'xray', v: 0.2},      // skin → x-ray
  {at: B[9] + 0.1, k: 'xray', v: 0.2},
  {at: B[10] + 0.1, k: 'thump', v: 0.18},   // heart
  {at: B[11] - 0.1, k: 'whoosh', v: 0.12},  // rule card
  {at: B[14] - 0.2, k: 'rise', v: 0.16},    // into the CTA
],
```

The rule: every cut and every impact (x-ray, card slam, label pop) gets a sound, at 0.10–0.20 gain, so the voice stays on top.
Footsteps and heartbeats come from `scripts/gcf/build-foley.mjs` (stair climbers step on every tread). Music bed
`audio/gcf/slow-vs-brisk/music.wav` at gain ~0.4, ducked −12 dB under the voice. Master −14 LUFS.

## Script style

- Short, punchy, English first: one idea per line, ≤ 5 s per line, a question in the first line.
  Reel lines: "Which burns more calories: walking uphill, or climbing stairs?" · "Both feel brutal. So who works harder?" ·
  "So, which one wins? The one that lets you work harder, and stay consistent."
- Voice: `en-US-AndrewNeural`, rate `+6%` (`scripts/gcf/build-voice.py`, free edge-tts), word timings in `vo.json`.
- **Darija versions stay intact**: `src/reels/twelve-three-thirty/darija/` (`vo-darija.json`, `vo-script-darija.json`,
  built by `scripts/build-voice-darija.py`). Never overwrite or regenerate them when editing the English script.

## Checklist

- [ ] Something new on screen every 1.5–2.5 s; hook readable on frame 0.
- [ ] All text inside the safe zone (x < 1020, x < 950 below y 1100, y < 1536); labels ≥ 42 px (new episodes); captions in the house style.
- [ ] Mid CTA question + end CTA with logo.
- [ ] SFX on every cut and impact; lint 0 fail.
