/** Prints the Reel #06 SFX cue sheet (JSON) from the story timing. Bundled with esbuild, run with node. */
import {BEAT_A, BEAT_B, BEAT_C, BUN_LAND, BUN_RELEASE, countOf, END_AT, MON_LAND, MON_RELEASE, ORDER, PRO_OFF1, PRO_OFF2, PRO_WIN, SCA_LAND, SCA_RELEASE, SECONDS, ZOOMS} from '../src/reels/reel06/story';

const reps: Record<string, number[]> = {};
for (const id of ORDER) {
  if (id === 'tomorrow') continue;
  const out: number[] = [];
  let prev = countOf(id, 0);
  for (let i = 1; i <= SECONDS * 1000; i++) {
    const t = i / 1000;
    const c = countOf(id, t);
    if (c > prev) out.push(t);
    prev = c;
  }
  reps[id] = out;
}
console.log(
  JSON.stringify({
    reps,
    bunRelease: BUN_RELEASE,
    bruk: BUN_LAND,
    monRelease: MON_RELEASE,
    monLand: MON_LAND,
    scaRelease: SCA_RELEASE,
    krak: SCA_LAND,
    proOff: [PRO_OFF1, PRO_OFF2],
    beep: BEAT_A[0] + 0.55,
    bites: [BEAT_B[0] + 0.6, BEAT_B[0] + 1.2],
    steps: BEAT_C,
    win: PRO_WIN,
    endCard: END_AT,
    zooms: ZOOMS.map((z) => [z.t0, z.t1]),
    seconds: SECONDS,
  }),
);
