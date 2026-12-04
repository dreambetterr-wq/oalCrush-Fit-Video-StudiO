/** Prints Reel #05 sound events (JSON): every counter increment per coach, the landings, the win. */
import {countOf, DIS_WIN, EGO_LAND, EGO_RELEASE, MOT_RELEASE, OBS_LAND, ORDER, SECONDS} from '../src/reels/which-one/story';

const reps: Record<string, number[]> = {};
for (const id of ORDER) {
  const out: number[] = [];
  let prev = countOf(id, 0);
  for (let f = 1; f <= SECONDS * 300; f++) {
    const t = f / 300;
    const c = countOf(id, t);
    if (c !== prev) out.push(+t.toFixed(4));
    prev = c;
  }
  reps[id] = out;
}
console.log(JSON.stringify({reps, egoRelease: EGO_RELEASE, egoLand: EGO_LAND, obsLand: OBS_LAND, motLand: MOT_RELEASE + 0.25, win: DIS_WIN}));
