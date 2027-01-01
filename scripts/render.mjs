#!/usr/bin/env node
/**
 * GOALCRUSH FIT render pipeline.
 *   npm run render                       → out/GCF-01-FatLoss.mp4 (1080x1920, H.264, CRF 18)
 *   npm run render:preview               → half-res fast preview
 *   node scripts/render.mjs --comp=ID --props=episode.json --frames=0-299 --out=file.mp4 --concurrency=4
 */
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {findBrowser} from './env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? true];
}));
const comp = args.comp ?? 'GCF-01-FatLoss';
const preview = Boolean(args.preview);
const inputProps = args.props ? JSON.parse(fs.readFileSync(args.props, 'utf8')) : undefined;
const out = args.out ?? path.join(root, 'out', `${comp}${preview ? '-preview' : ''}.mp4`);
const frameRange = args.frames ? args.frames.split('-').map(Number) : null;

const t0 = Date.now();
console.log('Bundling…');
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
const browserExecutable = findBrowser() ?? null;
const chromiumOptions = {gl: 'angle'};
const composition = await selectComposition({serveUrl, id: comp, inputProps, browserExecutable, chromiumOptions});
console.log(`Rendering ${composition.id}: ${composition.durationInFrames} frames @ ${composition.fps}fps, ${composition.width}x${composition.height}${preview ? ' (preview ×0.5)' : ''}`);
let last = 0;
await renderMedia({
  serveUrl,
  composition,
  inputProps,
  codec: 'h264',
  crf: args.crf ? Number(args.crf) : preview ? 26 : 18,
  colorSpace: args['color-space'] ?? 'default',
  pixelFormat: 'yuv420p',
  audioCodec: 'aac',
  audioBitrate: '256k',
  outputLocation: out,
  scale: preview ? 0.5 : 1,
  frameRange,
  concurrency: Number(args.concurrency ?? 3),
  browserExecutable,
  chromiumOptions,
  imageFormat: 'jpeg',
  jpegQuality: preview ? 85 : args.crf ? 100 : 95,
  timeoutInMilliseconds: 120000,
  onProgress: ({renderedFrames, encodedFrames, progress}) => {
    const now = Date.now();
    if (now - last > 15000 || progress === 1) {
      last = now;
      const el = (now - t0) / 1000;
      console.log(`  ${(progress * 100).toFixed(1)}%  rendered ${renderedFrames}  encoded ${encodedFrames}  (${el.toFixed(0)}s)`);
    }
  },
});
console.log(`Done in ${((Date.now() - t0) / 1000).toFixed(0)}s → ${out}`);

// the bundle is a temporary copy of about 190 MB
(await import("node:fs")).rmSync(serveUrl, {recursive: true, force: true});
