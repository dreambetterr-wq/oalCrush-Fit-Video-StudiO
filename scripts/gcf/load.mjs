// Load a GoalCrush Fit episode (src/gcf/episodes/<id>/script.ts) and the motion helpers in Node, via esbuild.
//   import {loadEpisode} from './load.mjs'; const {SCRIPT, motion} = await loadEpisode('slow-vs-brisk');
// CLI: node scripts/gcf/load.mjs <id>  → prints the script as JSON (for the Python builders)
import {buildSync} from 'esbuild';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import fs from 'node:fs';
import os from 'node:os';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

export const loadEpisode = async (id) => {
  const entry = path.join(os.tmpdir(), `gcf-entry-${id}.ts`);
  fs.writeFileSync(entry, `export {SCRIPT} from ${JSON.stringify(path.join(root, `src/gcf/episodes/${id}/script.ts`))};\nexport * as motion from ${JSON.stringify(path.join(root, 'src/gcf/motion.ts'))};\nexport * as captions from ${JSON.stringify(path.join(root, 'src/gcf/captions.ts'))};\n`);
  const out = path.join(os.tmpdir(), `gcf-episode-${id}-${process.pid}.mjs`);
  buildSync({entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', outfile: out, logLevel: 'error', nodePaths: [path.join(root, 'node_modules')],
    // the face/coach asset modules touch the browser only when used; stub remotion for Node
    alias: {remotion: path.join(root, 'scripts/gcf/remotion-stub.mjs')}});
  const m = await import(pathToFileURL(out).href);
  fs.rmSync(out, {force: true});
  return m;
};

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const id = process.argv[2];
  if (!id) throw new Error('usage: node scripts/gcf/load.mjs <episode-id>');
  const {SCRIPT} = await loadEpisode(id);
  process.stdout.write(JSON.stringify(SCRIPT));
}
