#!/usr/bin/env node
/**
 * GoalCrush Fit renderer (master template), separate from scripts/render.mjs.
 *   node scripts/gcf/render-gcf.mjs --comp=GcfSlowVsBrisk --out=f.mp4 [--props=file.json] [--frames=a-b]
 *     [--scale=0.5] [--crf=18] [--png] [--codec=h264|wav] [--log=probe.log] [--concurrency=4] [--bt709] [--audio-bitrate=192k]
 * --png: lossless PNG frames (one lossy encode in total). --codec=wav: audio only (stems).
 * --log: writes every browser console line that starts with PROBE to the file (QA probes, run at tiny scale).
 */
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {findBrowser} from '../env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const comp = args.comp ?? 'GcfSlowVsBrisk';
const inputProps = args.props ? (args.props.trim().startsWith('{') ? JSON.parse(args.props) : JSON.parse(fs.readFileSync(args.props, 'utf8'))) : undefined;
const codec = args.codec ?? 'h264';
const out = args.out ?? path.join(root, 'out', `${comp}.${codec === 'wav' ? 'wav' : 'mp4'}`);
const frameRange = args.frames ? args.frames.split('-').map(Number) : null;
const logFile = typeof args.log === 'string' ? args.log : null;
const probe = [];

const t0 = Date.now();
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
const browserExecutable = findBrowser() ?? null;
const chromiumOptions = {gl: 'angle'};
const composition = await selectComposition({serveUrl, id: comp, inputProps, browserExecutable, chromiumOptions});
let last = 0;
await renderMedia({
  serveUrl,
  composition,
  inputProps,
  codec,
  ...(codec === 'h264' ? {crf: Number(args.crf ?? 18), pixelFormat: 'yuv420p', audioCodec: 'aac', audioBitrate: args['audio-bitrate'] ?? '320k', x264Preset: 'slow'} : {}),
  // --bt709: tag and convert as Rec.709 limited (TV) range instead of the default (optional; default unchanged)
  ...(args.bt709 ? {colorSpace: 'bt709'} : {}),
  outputLocation: out,
  scale: Number(args.scale ?? 1),
  frameRange,
  concurrency: Number(args.concurrency ?? 4),
  browserExecutable,
  chromiumOptions,
  imageFormat: args.png ? 'png' : 'jpeg',
  ...(args.png ? {} : {jpegQuality: 90}),
  timeoutInMilliseconds: 120000,
  onBrowserLog: logFile ? (l) => { if (l.text.startsWith('PROBE')) probe.push(l.text.slice(6)); } : undefined,
  onProgress: ({renderedFrames, progress}) => {
    const now = Date.now();
    if (now - last > 20000 || progress === 1) {
      last = now;
      console.log(`  ${(progress * 100).toFixed(1)}%  rendered ${renderedFrames}  (${((now - t0) / 1000).toFixed(0)}s)`);
    }
  },
});
if (logFile) fs.writeFileSync(logFile, probe.join('\n') + '\n');
console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(0)}s → ${out}${logFile ? ` (+${probe.length} probe lines)` : ''}`);
