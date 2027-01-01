#!/usr/bin/env node
/**
 * Render only a composition's audio (WAV), e.g. a no-music stem:
 *   node scripts/render-audio.mjs --comp=GCF-03-1230vsRunning-Darija --props=props.json --out=out/x.wav
 */
import {bundle} from '@remotion/bundler';
import {renderMedia, selectComposition} from '@remotion/renderer';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {findBrowser} from './env.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const i = a.indexOf('=');
  return i < 0 ? [a.replace(/^--/, ''), true] : [a.slice(2, i), a.slice(i + 1)];
}));
const inputProps = args.props ? JSON.parse(fs.readFileSync(args.props, 'utf8')) : undefined;
const serveUrl = await bundle({entryPoint: path.join(root, 'src/index.ts'), publicDir: path.join(root, 'public')});
const browserExecutable = findBrowser() ?? null;
const chromiumOptions = {gl: 'angle'};
const composition = await selectComposition({serveUrl, id: args.comp, inputProps, browserExecutable, chromiumOptions});
await renderMedia({serveUrl, composition, inputProps, codec: 'wav', outputLocation: args.out, browserExecutable, chromiumOptions});
console.log('->', args.out);

// the bundle is a temporary copy of about 190 MB
(await import("node:fs")).rmSync(serveUrl, {recursive: true, force: true});
