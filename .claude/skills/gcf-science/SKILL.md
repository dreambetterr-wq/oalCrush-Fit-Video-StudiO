---
name: gcf-science
description: Use whenever a GoalCrush Fit script, voice-over line, card, chart, label or caption states a health or fitness fact or a number. Covers finding and checking PubMed sources, writing sources.md next to the episode, the claims[] block that scripts/gcf/lint.mjs enforces, and the on-screen caveats used in INCLINE WALK vs STAIRMASTER.
---

# gcf-science: accuracy

Look at `refs/style/README.md` for how caveats and cards look on screen.

## Rules

1. **Every number has a PubMed source**: PMID, n, population, effect size. A number with no claim fails the build:
   `scripts/gcf/lint.mjs` scans every voice line and overlay text for digits and fails any not listed in a claim's `numbers`.
   Write quantities as digits (the lint warns on spelled-out "twelve", "half", "percent").
2. **Save the sources** in `src/gcf/episodes/<id>/sources.md`, next to `script.ts`, one block per claim (template below).
   The `claims[]` array in `script.ts` holds the same data for the lint.
3. **No overclaims.**
   - Say only the direction the study supports ("more energy uphill than flat"), not a universal winner.
   - Association is not causation: observational data gets "linked to", never "causes".
   - EMG is muscle activity, not calories. Heart rate is effort, not calories.
4. **Caveats go on screen** when a viewer could draw the wrong conclusion. Reel examples:
   - `lineChart` note: "Shows effort, not calories burned"
   - rule card "Calories burned depend on: Body weight / Intensity / Duration"
   - chip "vs flat walking · same speed" (the comparison the study actually made)
5. **Weak or mixed evidence is said on screen** ("small lab study", "observational · not proof"). Ep 1 used the chip
   `'Observational · not proof'`; Ep 3 used `'Duran et al., 2023 · … · 11 adults, 8h sitting · small lab study'`.
6. **No invented numbers on graphics.** Meters and charts without a source carry no numbers: `meter` and `lineChart` (ECG)
   overlays have no axis values, and the meter levels sway so neither bar stays ahead.

## How to verify (allowed hosts: eutils.ncbi.nlm.nih.gov, pubmed.ncbi.nlm.nih.gov, pmc.ncbi.nlm.nih.gov)

```bash
# search
curl -s "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=Franz+Kram+grade+speed+muscle+walking&retmax=5"
# read the abstract (n, population, comparison, effect size)
curl -s "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=21962846&rettype=abstract&retmode=text"
```

Read the abstract yourself before writing the claim. `verified` values:
- `'abstract'`: the figure is in the abstract.
- `'fulltext'`: you read it in the full text.
- `'guideline'`: rests on a guideline or compendium; the lint warns, and a human checks before publish.
- `'press'`: from a press release; the lint warns.
- `'pending'`: fails the build.

## The claims block (from `src/gcf/episodes/incline-vs-stairmaster/script.ts`)

```ts
{
  id: 'incline-muscles',
  statement: 'Compared with level walking at the same speed, uphill walking increases hip (glutes, hamstrings), knee and ankle (calf) extensor muscle activity.',
  numbers: [],                       // nothing numeric is shown or spoken
  source: {cite: 'Franz JR, Kram R. The effects of grade and speed on leg muscle activations during walking. Gait Posture 2012;35(1):143-7.', pmid: '21962846', doi: '10.1016/j.gaitpost.2011.08.025'},
  pico: 'P: 10 young adults. E: treadmill walking up to +9° at 0.75–1.75 m/s. C: level walking at the same speed. O: stance EMG up — GMAX +345%, BF +635%, VM +366%, MG +175%, SOL +136% at +9°.',
  verified: 'abstract',
  caveat: 'EMG activity, not calories. The quads also rise; the video highlights glutes, hamstrings and calves.',
},
```

The reel's full source set:

| claim | source | PMID |
|---|---|---|
| incline-cost | Minetti 2002, J Appl Physiol: walking cost rises with slope | 12183501 |
| incline-muscles | Franz & Kram 2012, Gait Posture | 21962846 |
| stair-muscles | McFadyen & Winter 1988, J Biomech: knee extensors dominant, plantar flexors | 3182877 |
| stair-intensity | Teh & Aziz 2002, Med Sci Sports Exerc: n = 103, HR 159 bpm | 11932581 |
| hr-not-calories | Shcherbina 2017, J Pers Med: n = 60, HR measured well, energy expenditure error ≥ 20% | 28538708 |
| calorie-factors | Ainsworth 2011 Compendium (MET × kg × h), marked `guideline` | 21681120 |

## sources.md template (`src/gcf/episodes/<id>/sources.md`)

```markdown
## <claim id>
- On screen / in the voice: "<exact words>"
- Source: <authors, title, journal year;vol:pages> · PMID <id> · DOI <doi>
- n / population: <n, who>
- Comparison: <what vs what>
- Effect size: <number with CI, as in the abstract>
- Checked: abstract | full text | guideline (date)
- Limits / caveat shown: <the on-screen caveat, or "none needed: <why>">
```

## Checklist

- [ ] `node scripts/gcf/lint.mjs <id>`: 0 fail in the science area.
- [ ] Every claim has a PMID, n, population and effect size in `sources.md`.
- [ ] No sentence implies a universal winner, causation from association, or calories from heart rate or EMG.
- [ ] Weak or small studies are flagged on screen.
