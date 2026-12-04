/** Prints Reel #05 sound events (JSON): every counter increment per coach, the crack, the landings. */
import {countOf, EGO_CRACK, MOT_RELEASE, ORDER, SECONDS} from '../src/reels/which-one/story';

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
console.log(JSON.stringify({reps, crack: EGO_CRACK, motLand: MOT_RELEASE + 0.25}));
