---
name: gcf-episode
description: Use when starting or producing a whole GoalCrush Fit episode or reel (a new VS comparison, explainer or short). Chains the other skills in order: script, gcf-science, shot list with gcf-camera and gcf-anatomy-xray, gcf-edit, stills with gcf-qc, approval, one render. Shows the file layout and commands used for INCLINE WALK vs STAIRMASTER.
---

# gcf-episode: the workflow

Look at the style reference in `refs/style/` (`refs/style/README.md`) before step 3.

```
script → gcf-science → shot list (gcf-camera + gcf-anatomy-xray) → on-screen writing (gcf-edit)
       → stills + sheet (gcf-qc) → owner approval → ONE final render → QA of the render (gcf-qc) → report
```

## Ground rules

- Reuse what exists: characters, rigs, gaits, machines (`src/gcf/sets/Lab.tsx`), cameras (`src/gcf/presets/camera.ts`),
  overlays (`src/gcf/mograph/index.tsx`). New engine features are **opt-in** so approved episodes render unchanged.
- Never modify approved episodes, `src/gcf-vs/` or `src/reels/`, or their assets and renders.
- No paid APIs. Voice is free edge-tts; music, foley and SFX are procedural.
- Render once. Use stills for every check; `--patch=a-b` re-renders only changed frames.

## Files of an episode (`src/gcf/episodes/<id>/`)

| file | made by |
|---|---|
| `script.ts` | you: `export const SCRIPT: EpisodeSpec = {...}; export default SCRIPT;` (the named export is needed by `scripts/gcf/load.mjs`) |
| `sources.md` | you (gcf-science) |
| `vo.json` + `public/audio/gcf/<id>/vo-XX.wav` | `SSL_CERT_FILE=/root/.ccr/ca-bundle.crt python3 scripts/gcf/build-voice.py <id>` |
| `public/audio/gcf/<id>/foley.wav` | `node scripts/gcf/build-foley.mjs <id>` |
| `index.tsx` | `<GcfEpisode e={SCRIPT} vo={VO as VoManifest} faceStyle={faceStyle} draft={draft} />` |
| registration | a `<Composition id="Gcf…">` in `src/Root.tsx` and an entry in the `comps` map of `scripts/gcf/produce.mjs` |

## Steps

1. **Script**: the takeaway in one sentence; 8–10 voice lines, the first a question; four stages:
   - hook (0–4 s)
   - conflict (4–12 s)
   - science (12–27 s)
   - payoff and CTA (27–40 s)
   Reel: 10 lines, 34.2 s of speech in 40 s. If the speech is too long, shorten lines rather than speed up the voice.
2. **gcf-science**: verify each claim on PubMed, write `claims[]` and `sources.md`, and add the on-screen caveats.
3. **Shot list** (gcf-camera + gcf-anatomy-xray):
   - Write `B = [...]` shot boundaries and `VO = [...]` line starts.
   - Each science block runs establish → push → x-ray → label.
   - Build the voice first, then set `B` and `VO` from the real line durations. The gap between lines should be ≥ 0.25 s; the lint fails on overlap.
4. **gcf-edit**: cards, labels, chips, CTAs, SFX; then run `node scripts/gcf/lint.mjs <id>` until it reports 0 fail.
5. **gcf-qc**:
   - Render one still per beat; fix and re-render only the changed stills.
   - Optionally make the 540p draft: `produce.mjs --mode=draft`.
   - Send the stills, sheet and QA, then wait for approval.
6. **Final**: `node scripts/gcf/produce.mjs --id=<id> --mode=final --concurrency=4`, then read the QA report and watch the video before reporting.
7. **Commit** on the working branch with the required trailer lines. Push only where the session allows it.

## Reel reference (INCLINE WALK vs STAIRMASTER, `src/gcf/episodes/incline-vs-stairmaster/`)

- Cast and machines reused from the approved diagnostic: `gaits: DIAGNOSTIC.gaits, characters: DIAGNOSTIC.characters`.
- 40 s, 15 shots (1.7–4.1 s), 10 voice lines, 6 claims (PMIDs 12183501, 21962846, 3182877, 11932581, 28538708, 21681120).
- Engine features added for it, all opt-in:
  - `Beat.split` (stacked split screen)
  - `WalkerCue.muscles` (x-ray 'work' mode)
  - overlay `meter`
  - `lineChart.ecg` and `note`
  - stair footsteps in the foley
- Draft QA: 0 fail, 40.00 s, −14.0 LUFS, 14/14 cuts.

## Checklist

- [ ] Claims verified, `sources.md` written, lint 0 fail.
- [ ] Shot list follows the camera grammar; x-ray labels sourced.
- [ ] Stills approved before the one final render.
- [ ] Final render checked end to end before saying "done".
