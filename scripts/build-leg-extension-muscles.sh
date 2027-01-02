#!/bin/sh
# Paints public/textures/{rf,vl}.webp: run again after a change in src/reels/leg-extension/thigh.ts
set -e
T=$(mktemp -d)
cat > "$T/in.ts" <<JS
import {writeFileSync} from 'node:fs';
import {FLEX, RF, VL, rfAt, rfField, vlAt, vlField} from '$PWD/src/reels/leg-extension/thigh';
const [NU, NV] = [40, 24];
const grid = (f, c) => Array.from({length: NU + 1}, (_, i) => Array.from({length: NV + 1}, (_, k) => { const p = f(i / NU, -1 + (2 * k) / NV); return [p.x - c.x, p.y - c.y]; }));
const flex = Array.from({length: FLEX.n}, (_, i) => FLEX.from + ((FLEX.to - FLEX.from) * i) / (FLEX.n - 1));
writeFileSync(process.argv[2], JSON.stringify({rf: {...RF, rf: [0, 1].flatMap((i) => flex.map((q) => grid(rfField(i, q), rfAt)))}, vl: {...VL, vl: [grid(vlField, vlAt)]}}));
JS
node_modules/.bin/esbuild "$T/in.ts" --bundle --platform=node --jsx=automatic --outfile="$T/out.js" --log-level=error
NODE_PATH=node_modules node "$T/out.js" "$T/grid.json"
python3 scripts/build-muscle-textures.py --glow "$T/grid.json"
rm -r "$T"
