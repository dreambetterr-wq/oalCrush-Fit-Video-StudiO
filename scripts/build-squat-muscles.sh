#!/bin/sh
# Paints public/textures/{glute,adductor,adductor-stand}.webp: run again after a change in src/reels/squat-depth/fields.ts
set -e
T=$(mktemp -d)
cat > "$T/in.ts" <<JS
import {writeFileSync} from 'node:fs';
import {SHEET, STAND} from '$PWD/src/mannequin2d/GlowMuscle';
import {FRONT, adductorAt, adductorField, adductorStandAt, adductorStandField, frontState, gluteAt, gluteField} from '$PWD/src/reels/squat-depth/fields';
const [NU, NV] = [40, 24];
const grid = (f, c) => Array.from({length: NU + 1}, (_, i) => Array.from({length: NV + 1}, (_, k) => { const p = f(i / NU, -1 + (2 * k) / NV); return [p.x - c.x, p.y - c.y]; }));
const angles = (s) => Array.from({length: s.n}, (_, i) => s.from + ((s.to - s.from) * i) / (s.n - 1));
const knees = angles(SHEET);
writeFileSync(process.argv[2], JSON.stringify({...SHEET, glute: knees.map((k) => grid(gluteField(k), gluteAt(k))), adductor: knees.map((k) => grid(adductorField(k), adductorAt(frontState(k)))), stand: {...STAND, 'adductor-stand': angles(STAND).map((k) => grid(adductorStandField(k), adductorStandAt(frontState(k))))}}));
JS
node_modules/.bin/esbuild "$T/in.ts" --bundle --platform=node --jsx=automatic --outfile="$T/out.js" --log-level=error
NODE_PATH=node_modules node "$T/out.js" "$T/grid.json"
python3 scripts/build-muscle-textures.py --squat "$T/grid.json"
rm -r "$T"
