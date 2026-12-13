# Composition register

This file records every Remotion composition: its Studio folder, its status, and its published output if there is one.

- The **ID** is what `scripts/render.mjs --comp=ID` and `scripts/stills.mjs --comp=ID` use.
- Folders in `src/Root.tsx` only group compositions in Studio. Moving a composition between folders does not change its ID or its output.

**Status**

| Status | Meaning |
|---|---|
| `production` | A published reel. Change it only with an explicit request. |
| `alternate` | A language alternate of a production reel. Kept intact. Darija is not the default for new content. |
| `earlier-cut` | An earlier version of a published episode, kept so it can be re-rendered. |
| `experimental` | A proof of concept or look test. Not published. |
| `dev` | A QC lab. Never published. |

**Output locations**

- "(tracked)" means the file is committed. The `out/` folder is git-ignored, but older masters were force-added there.
- "(local)" means the file exists only on disk in `out/` and is not committed.

## Episodes

| ID | Status | Published output |
|---|---|---|
| GCF-01-FatLoss | production | out/GCF-01-FatLoss.mp4 (local) |

## Reels

| ID | Status | Published output |
|---|---|---|
| GCF-03-1230vsRunning | production | out/GCF-03-1230vsRunning.mp4 (local) |
| GCF-03-1230vsRunning-Darija | alternate | out/GCF-03-1230vsRunning-Darija.mp4 (local) |
| GCF-05-WhichOne | production | out/GCF-05-WhichOne.mp4, out/GCF-05-WhichOne-social.mp4 (tracked) |
| GCF-05-WhichOne-Darija | alternate | out/GCF-05-WhichOne-Darija.mp4, out/GCF-05-WhichOne-Darija-social.mp4 (tracked) |
| GCF-06-LoseWeight | production | out/reel06-en.mp4, out/reel06-en-social.mp4 (local) |
| GCF-07-StartsToday | production | out/reel07-en.mp4, out/reel07-en-social.mp4 (tracked) |
| GCF-07-StartsToday-Darija | alternate | out/reel07-darija.mp4, out/reel07-darija-social.mp4 (tracked) |
| GCF-08-WhereFatGoes | production | out/reel08-en.mp4, out/reel08-en-social.mp4 (tracked) |
| GCF-09-3Staircases | production | out/reel09/reel09_3staircases_sfx.mp4 (tracked) |
| GCF-10-RunFor1kg | earlier-cut | out/reel10/reel10_run_for_1kg.mp4 (tracked) |
| GCF-10v2-RunFor1kg | production | out/reel10-v2/reel10v2_the_road.mp4 (tracked) |
| GCF-10v2-RunFor1kg-Darija | alternate | out/reel10-v2/reel10v2_the_road_darija.mp4 (tracked) |
| GCF-12-CyclicSigh | production | out/reel12/reel12_stanford_sigh.mp4 (tracked) |

### Reels / GoalCrush-Math

This Studio folder also holds two Coach-line reels, GCF-Muscle-Built and GCF-Ep01-Rest, for historical reasons.

| ID | Status | Published output |
|---|---|---|
| GCF-Math-E02 | production | reels/goalcrush-math/GCF-Math-E02.mp4 |
| GCF-Math-E03-v1 | earlier-cut | — |
| GCF-Math-E03-v2 | earlier-cut | — |
| GCF-Math-E03 | production | reels/goalcrush-math/GCF-Math-E03-english.mp4 |
| GCF-Math-E03-darija | alternate | reels/goalcrush-math/GCF-Math-E03-darija.mp4 |
| GCF-Math-E04 | production | reels/goalcrush-math/GCF-Math-E04.mp4 |
| GCF-Math-E05 | production | reels/goalcrush-math/GCF-Math-E05.mp4 |
| GCF-Math-E06 | production | reels/goalcrush-math/GCF-Math-E06.mp4 |
| GCF-Muscle-Built | production | reels/muscle/GCF-Muscle-Built.mp4 |
| GCF-Ep01-Rest | production | reels/coach/ep01/GCF-Ep01-Rest-youssef.mp4 (current source). Older renders: GCF-Ep01-Rest-english.mp4 (v2) and v1-backup/ |
| GCF-Ep01-Rest-darija | alternate | reels/coach/ep01/GCF-Ep01-Rest-darija.mp4 |

## Experimental

| ID | Status | Notes |
|---|---|---|
| GCF-Coach-CurlTest | experimental | 2D curl test. Review render in reels/coach/ |
| GCF-Coach-CurlXray | experimental | 2D internal-muscle proof of concept. Review render in reels/coach/ |
| GCF-Coach-YouLook | experimental | Review still of the cartoon look |

The villa 3D mannequin lab (GCF-Ep01-VillaLab) is not registered on `reels`. It lives on the local branch `wip/ep01-villa`.

## Dev

These QC labs are never published: R6QC-Wide, R6QC-Clip, FatLab, CollisionLab, HandLab, FaceLab, PullUpLab, CoachLab, AnatomyLab.
