# GoalCrush Fit — visual style reference

Every GCF skill (`.claude/skills/gcf-*`) checks its output against this folder before stills are sent.

## What is in this folder

| file | what it is |
|---|---|
| `tonpremierdossard-reference.mp4` | 95.6 s reference video (pacing, typography, transitions). It is the only reference here today: **there are no still images yet**. |

To look at the reference as images, extract frames into your scratchpad (do not commit them unless asked):

```bash
ffmpeg -v error -i refs/style/tonpremierdossard-reference.mp4 -vf "fps=1/4,scale=360:-1,tile=6x4" -frames:v 1 /tmp/ref-sheet.jpg
```

If reference stills are added later, put them here as `refs/style/<topic>-NN.jpg` (e.g. `xray-01.jpg`, `caption-01.jpg`) and list them in the table above.

## The look

| token | value | use |
|---|---|---|
| background | dark navy `#121620` + a thin grid | every 3D set and every card background |
| titles | white, heavy (`BRAND.title`: Outfit 800) | hook title, CTA, card titles |
| highlight | green `BRAND.green` `#8CF24A` (everywhere) | "working" muscles, results, the GCF option |
| the other option | red (`BRAND.red` `#E5322D`) | the opponent / "other" choice, heart and cardio |
| glass card | `BRAND.glass` `rgba(10,16,38,0.74)`, 1.5 px `BRAND.glassLine` border, 26 px radius | charts, meters, rule cards |

### Current code vs this spec (read before you build)

The code in `src/gcf/brand.ts` predates this README. Until it is changed on purpose (with approval, since approved
episodes render from it), know the gaps:

- The lab set (`SETS.lab`) is `#05070f` with a `#2a3a6e` grid, and the episode background is `#050a1c`, darker than `#121620`.
- Captions: white 66 px on a dark pill, spoken word white, the rest dim (`Captions` in `src/gcf/mograph/index.tsx`): the house style.
- Pointer labels are 30 px and card labels (`LABEL`) 28 px in published episodes. New episodes use ≥ 42 px labels; published ones are not changed.
- Safe zone: x < 1020 (x < 950 where y > 1100, the Instagram buttons), y < 1536.
- Coaches keep the approved cartoon face. No real person and no women on screen.

New episodes follow this README. Never restyle an approved episode to match it without the owner's approval.
