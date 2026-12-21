#!/usr/bin/env node
/**
 * GoalCrush Fit — one command per production step, cheapest first.
 *
 *   node scripts/gcf/produce.mjs --id=slow-vs-brisk --mode=draft     540×960 draft (≈4× faster) + sheet + QA
 *   node scripts/gcf/produce.mjs --id=slow-vs-brisk --mode=final     1080×1920 final + sheet + QA   (after approval)
 *   node scripts/gcf/produce.mjs --id=… --mode=final --patch=300-420 re-render only frames 300–420 and splice them
 *                                                                  into the existing final (picture only; audio kept)
 * Steps: lint (stops on FAIL) → render (Remotion, local CPU) → master audio to −14 LUFS / −1.5 dBTP (two-pass
 * loudnorm; the near-lossless render is encoded once, to standard-range yuv420p for the platforms) → QA report + 12-frame contact sheet. Output: out/gcf/<id>/<id>-<mode>.mp4
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const id = args.id;
const mode = args.mode ?? 'draft';
if (!id || !['draft', 'final'].includes(mode)) throw new Error('usage: --id=<episode> --mode=draft|final [--patch=a-b] [--concurrency=4]');
const comps = {'slow-vs-brisk': 'GcfSlowVsBrisk', '12-3-30-vs-running': 'Gcf12330VsRunning', 'sitting-vs-walk-breaks': 'GcfSittingVsWalkBreaks', 'incline-vs-stairmaster': 'GcfInclineVsStairmaster'};
const comp = args.comp ?? comps[id];
if (!comp) throw new Error(`no composition registered for ${id}: pass --comp=`);
const dir = path.join(root, 'out/gcf', id);
fs.mkdirSync(dir, {recursive: true});
const raw = path.join(dir, `${id}-${mode}-raw.mp4`);
const outFile = path.join(dir, `${id}-${mode}.mp4`);
const run = (cmd, a, opt = {}) => execFileSync(cmd, a, {cwd: root, stdio: 'inherit', ...opt});
const t0 = Date.now();

console.log('── lint');
run('node', ['scripts/gcf/lint.mjs', id]);

const conc = String(args.concurrency ?? 4);
// draft: half-res screenshot AND half-density WebGL (the 3D is the cost on CPU)
const propsFile = path.join(dir, `props-${mode}.json`);
fs.writeFileSync(propsFile, JSON.stringify({faceStyle: args.face ?? 'cartoon', draft: mode === 'draft'}));
// Single lossy encode: frames are captured as PNG and stored near-losslessly (x264 crf 1); the only real
// compression happens once, in the mastering step below. The splice of a patch is also crf 1.
const renderOpts = [`--concurrency=${conc}`, `--props=${propsFile}`, '--png', '--crf=1', `--scale=${mode === 'draft' ? 0.5 : 1}`];
if (args.patch) {
  const [a, b] = args.patch.split('-').map(Number);
  if (!fs.existsSync(raw)) throw new Error(`no ${raw} to patch: render the whole ${mode} first`);
  const seg = path.join(dir, `${id}-${mode}-patch.mp4`);
  console.log(`── render frames ${a}–${b} only`);
  run('node', ['scripts/gcf/render-gcf.mjs', `--comp=${comp}`, `--frames=${a}-${b}`, `--out=${seg}`, ...renderOpts]);
  const fps = 30;
  const spliced = path.join(dir, `${id}-${mode}-spliced.mp4`);
  console.log('── splice (picture only, audio track kept)');
  run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-i', seg, '-filter_complex',
    `[0:v]trim=end_frame=${a},setpts=PTS-STARTPTS[v0];[1:v]setpts=PTS-STARTPTS[v1];[0:v]trim=start_frame=${b + 1},setpts=PTS-STARTPTS[v2];[v0][v1][v2]concat=n=3:v=1:a=0[v]`,
    '-map', '[v]', '-map', '0:a', '-c:v', 'libx264', '-crf', '1', '-pix_fmt', 'yuv420p', '-r', String(fps), '-c:a', 'copy', spliced]);
  fs.renameSync(spliced, raw);
  fs.rmSync(seg, {force: true});
} else {
  console.log(`── render ${mode} (${mode === 'draft' ? '540×960' : '1080×1920'})`);
  run('node', ['scripts/gcf/render-gcf.mjs', `--comp=${comp}`, `--out=${raw}`, ...renderOpts]);
}

// target loudness from the episode (default −14 LUFS); a music-only bed for a later voice-over sits lower
const spec = JSON.parse(execFileSync('node', ['scripts/gcf/load.mjs', id], {cwd: root, encoding: 'utf8'}));
const LUFS = spec.master?.lufs ?? -14;
console.log(`── master audio: ${LUFS} LUFS, −1.5 dBTP`);
const meas = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', raw, '-af', `loudnorm=I=${LUFS}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-'], {cwd: root, encoding: 'utf8'}).stderr;
const j = JSON.parse(meas.slice(meas.lastIndexOf('{'), meas.lastIndexOf('}') + 1));
run('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-c:v', 'libx264', '-crf', mode === 'draft' ? '23' : '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-movflags', '+faststart', '-af',
  `loudnorm=I=${LUFS}:TP=-1.5:LRA=11:measured_I=${j.input_i}:measured_TP=${j.input_tp}:measured_LRA=${j.input_lra}:measured_thresh=${j.input_thresh}:offset=${j.target_offset}:linear=true`,
  '-ar', '48000', '-c:a', 'aac', '-b:a', '256k', outFile]);

console.log('── QA + contact sheet');
let qaOk = true;
try {
  run('python3', ['scripts/gcf/qa.py', outFile, id, `--expect=${mode === 'draft' ? '540x960' : '1080x1920'}`]);
} catch {
  qaOk = false;
}
console.log(`\n${qaOk ? 'Done' : 'Done WITH QA FAILURES'} in ${((Date.now() - t0) / 1000).toFixed(0)} s → ${path.relative(root, outFile)}`);
process.exit(qaOk ? 0 : 1);
