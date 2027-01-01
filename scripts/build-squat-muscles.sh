#!/bin/sh
# Paints public/textures/{glute,adductor,adductor-stand}.webp: run again after a change in src/reels/squat-depth/fields.ts
set -e
T=$(mktemp -d)
cat > "$T/in.ts" <<JS
import {writeFileSync} from 'node:fs';
import {SHEET} from '$PWD/src/mannequin2d/GlowMuscle';
import {FRONT, adductorAt, adductorField, STAND, frontState, gluteAt, gluteField, standAt, standField} from '$PWD/src/reels/squat-depth/fields';
const [NU, NV] = [40, 24];
const grid = (f, c) => Array.from({length: NU + 1}, (_, i) => Array.from({length: NV + 1}, (_, k) => { const p = f(i / NU, -1 + (2 * k) / NV); return [p.x - c.x, p.y - c.y]; }));
const knees = Array.from({length: SHEET.n}, (_, i) => SHEET.from + ((SHEET.to - SHEET.from) * i) / (SHEET.n - 1));
writeFileSync(process.argv[2], JSON.stringify({...SHEET, glute: knees.map((k) => grid(gluteField(k), gluteAt(k))), adductor: knees.map((k) => grid(adductorField(k), adductorAt(frontState(k)))), stand: {...STAND, 'adductor-stand': [grid(standField, standAt)]}}));
JS
node_modules/.bin/esbuild "$T/in.ts" --bundle --platform=node --jsx=automatic --outfile="$T/out.js" --log-level=error
NODE_PATH=node_modules node "$T/out.js" "$T/grid.json"
python3 scripts/build-muscle-textures.py --squat "$T/grid.json"
rm -r "$T"
