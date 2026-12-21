---
name: gcf-qc
description: Use before any GoalCrush Fit render (draft or final) and before telling anyone an episode is done. Stills at key moments, a 12-frame contact sheet, safe zone, text overlap, faces, clipping (hands on rails, feet on belt/steps), text size, audio and the approval gate. Commands and the faults actually caught on INCLINE WALK vs STAIRMASTER.
---

# gcf-qc: checks before any render

Compare every still with the style reference in `refs/style/` (`refs/style/README.md`).

## The gate

1. Lint: `node scripts/gcf/lint.mjs <id>` → 0 fail (science, rhythm, voice, sync, captions, CTA).
2. **Stills at key moments**: one per beat, at its middle, plus every card entrance and every x-ray ramp.
3. **Send the stills and wait for approval before the final render.** One final render, not several.
4. After the render, check the **rendered file** (QA report + contact sheet + a look at the video), not the script.
   **Never say "done" before checking the render.**

## Commands

```bash
# stills (half size for checking; --scale=1 for stills you send)
node scripts/stills.mjs --comp=GcfInclineVsStairmaster --frames=30,87,153,234,309,378,450,531,630,738,828,909,978,1041,1140 \
  --scale=0.5 --props='{"faceStyle":"cartoon"}' --tag=-s1 --out=out/gcf/<id>/stills
# frame for a time t: round(t * 30)

# 540p draft + QA + 12-frame contact sheet (one encode, loudnorm to spec.master.lufs)
node scripts/gcf/produce.mjs --id=<id> --mode=draft --concurrency=4
#   → out/gcf/<id>/<id>-draft.mp4, <id>-draft-qa.md, <id>-draft-sheet.jpg
# final (only after approval); re-render only changed frames with --patch=a-b
node scripts/gcf/produce.mjs --id=<id> --mode=final --concurrency=4
```

`produce.mjs` needs the episode in its `comps` map (`'incline-vs-stairmaster': 'GcfInclineVsStairmaster'`).
`scripts/gcf/qa.py` checks resolution, fps 30, duration, AAC 48 kHz, yuv420p, −14 LUFS ±1, true peak ≤ −1 dBTP,
detected cuts vs planned cuts, longest shot, frozen and black frames. The reel's draft: 0 fail, −14.0 LUFS, −1.5 dBTP, 14/14 cuts.

## What to look at in every still

| check | rule | caught on the reel (and the fix) |
|---|---|---|
| safe zone | x ≥ 60, y ≥ 150, y < 1536; x < 1020, and x < 950 where y > 1100 (Instagram buttons) | STEEP INCLINE and STEP UP vs GRAVITY clipped at the frame edge → anchor moved / `dx` mirrored |
| text overlap | no card over a caption, title or tag; no two labels touching | team tags over the hook title → tags removed from the hook; meter over the split tag → tag moved to y 1770 |
| faces / heads covered | no card over a head; approved cartoon face on every coach; no real person on screen | heart-rate card and payoff chip over heads → camera `lookY` raised, chip to y 210 |
| subject blocked | nothing between camera and subject | the other machine in front of the close-ups → camera moved to the far side, partner `hidden` |
| organ hidden | the organ the voice names is visible | GREEN's heart behind the console → higher camera; and the climber drew no heart at all (KitCoach pose mode renders no `attach`) → workaround in `GcfCoach`, still to be verified on a still |
| clipping | hands rest on rails without passing through; feet on the belt or the tread, never through or floating | probe: `--props='{"probe":true}' --log=1` logs `SHORT <frame> <shortfall>` (leg IK) and bone positions |
| text size | every label ≥ 42 px at 1080×1920 in new episodes | published episodes keep 30 px pointers: not touched |
| x-ray read | idle muscles faint, working muscles bright, labels on the right muscle | check `incline-xray`, `stair-xray` stills |

## Contact sheet

`produce.mjs` writes a 12-frame sheet. For your own sheet of stills:

```bash
python3 -c "
from PIL import Image; import glob
fs=sorted(glob.glob('out/gcf/<id>/stills/*-s1-*.jpg')); ims=[Image.open(f) for f in fs[:12]]
w,h=ims[0].size; S=Image.new('RGB',(w*6,h*2))
for i,im in enumerate(ims): S.paste(im,((i%6)*w,(i//6)*h))
S.save('out/gcf/<id>/stills-sheet.jpg')"
```

## Report to the owner

Send: the stills (or the 540p draft), the contact sheet, and the QA report, with every remaining defect listed
plainly (what, where, why it was left). Then wait. Do not start the final render on your own reading of approval.

## Checklist

- [ ] lint 0 fail; stills for every beat; sheet made.
- [ ] Safe zone, overlap, heads, blocked subjects, hidden organs, clipping, text ≥ 42 px (new episodes) all checked.
- [ ] Stills sent, approval received, then one final render.
- [ ] Final QA report read and the video watched before saying it is done.
