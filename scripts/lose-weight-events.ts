/** Prints Reel #06 sound events (JSON) from the story timing: every counter tick per coach, impacts, lines, the win. */
import {BRUK_AT, BUN_RELEASE, countOf, KRAK_AT, LINES, MON_LAND, ORDER, PRO_WIN, SCA_OUT, SCA_READ, SCA_RELEASE, SCA_TRY, SECONDS, ZZZ_FROM, END_CARD} from '../src/reels/lose-weight/story';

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
console.log(JSON.stringify({
  reps,
  bunRelease: BUN_RELEASE, bruk: BRUK_AT, monLand: MON_LAND, scaRelease: SCA_RELEASE, scaRead: SCA_READ, krak: KRAK_AT,
  scaTry: SCA_TRY, scaOut: SCA_OUT, zzz: ZZZ_FROM, win: PRO_WIN, endCard: END_CARD,
  lines: LINES.map((l) => ({key: l.key, t0: l.t0, t1: l.t1})),
}));
