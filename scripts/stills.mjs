#!/usr/bin/env node
/**
 * Render QC stills: node scripts/stills.mjs --comp=CoachLab --frames=0,15,30 --props='{"view":"split"}' --scale=0.5 --out=out/stills
 * The bundle is cached under node_modules/.cache/bundle unless --rebundle.
 */
import {bundle} from '@remotion/bundler';
import {renderStill, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {findBrowser} from './env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const comp = args.comp ?? 'CoachLab';
const frames = String(args.frames ?? '0').split(',').map(Number);
const inputProps = args.props ? JSON.parse(args.props) : undefined;
const outDir = args.out ?? path.join(root, 'out', 'stills');
fs.mkdirSync(outDir, {recursive: true});
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
const browserExecutable = findBrowser() ?? null;
const chromiumOptions = {gl: 'angle'};
const composition = await selectComposition({serveUrl, id: comp, inputProps, browserExecutable, chromiumOptions});
const tag = args.tag ?? '';
for (const frame of frames) {
  const output = path.join(outDir, `${comp}${tag}-${String(frame).padStart(4, '0')}.jpg`);
  const t = Date.now();
  await renderStill({serveUrl, composition, inputProps, frame, output, browserExecutable, chromiumOptions, imageFormat: 'jpeg', jpegQuality: 88, onBrowserLog: (l) => { if (args.log || l.type === 'error') console.log('[browser]', l.type, l.text.slice(0, 600)); }, scale: Number(args.scale ?? 0.5), timeoutInMilliseconds: 120000});
  console.log(output, `${Date.now() - t}ms`);
}

// the bundle is a temporary copy of about 190 MB
(await import("node:fs")).rmSync(serveUrl, {recursive: true, force: true});
