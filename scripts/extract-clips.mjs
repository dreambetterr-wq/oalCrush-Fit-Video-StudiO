#!/usr/bin/env node
/**
 * Extracts embedded animation clips from a legacy coach GLB and retargets the
 * track names to the coach3 rig ("mixamorig:Hips" → "mixamorigHips").
 * Output: public/coach/anims/<name>.anim.json (THREE.AnimationClip JSON).
 * Usage: node scripts/extract-clips.mjs assets/coach-kit/coach.glb jog
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

const [file, ...names] = process.argv.slice(2);
const buf = fs.readFileSync(file);
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
new GLTFLoader().parse(ab, '', (gltf) => {
  for (const clip of gltf.animations) {
    if (names.length && !names.includes(clip.name)) continue;
    for (const t of clip.tracks) t.name = t.name.replace('mixamorig:', 'mixamorig');
    // drop root translation in the travel axes; keep vertical bounce
    const json = THREE.AnimationClip.toJSON(clip);
    const out = path.join('public/coach/anims', `${clip.name}.anim.json`);
    fs.writeFileSync(out, JSON.stringify(json));
    console.log(`${clip.name}: ${clip.duration.toFixed(3)}s, ${clip.tracks.length} tracks → ${out}`);
  }
}, (e) => { console.error(e); process.exit(1); });
