// Print a GCF VS episode script (src/gcf-vs/<ep>/script.ts) as JSON, for the Python audio builders.
//   node scripts/gcf-vs-script.mjs vs-walk
import {buildSync} from 'esbuild';
const ep = process.argv[2];
if (!ep) throw new Error('usage: node scripts/gcf-vs-script.mjs <episode>');
const out = buildSync({entryPoints: [`src/gcf-vs/${ep}/script.ts`], bundle: true, platform: 'node', format: 'cjs', write: false, logLevel: 'error'});
const m = {exports: {}};
new Function('module', 'exports', 'require', out.outputFiles[0].text)(m, m.exports, () => ({}));
process.stdout.write(JSON.stringify(m.exports.SCRIPT));
