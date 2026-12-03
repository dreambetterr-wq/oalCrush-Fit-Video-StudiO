#!/usr/bin/env node
/**
 * Retargets Mixamo FBX animations onto coach3.glb (same Mixamo skeleton).
 * Usage: node scripts/import-mixamo.mjs "assets/mixamo/Pull Up.fbx" pullup [more pairs…]
 * Output: public/coach/anims/<name>.anim.json (THREE.AnimationClip JSON, loadable with loadClip).
 *
 * - track names "mixamorig:Hips" / "mixamorig1:Hips" → "mixamorigHips" (coach3 bone names)
 * - Mixamo FBX is in centimetres; coach3 hips translation is in the rig's own units, so the
 *   hips position track is rescaled by (coach hips height / FBX hips height at frame 0)
 * - only rotations + hips position are kept (bone lengths stay the coach's own)
 */
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {FBXLoader} from 'three/examples/jsm/loaders/FBXLoader.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';

const args = process.argv.slice(2);
if (args.length < 2 || args.length % 2) {
  console.error('usage: import-mixamo.mjs <file.fbx> <name> [<file.fbx> <name> …]');
  process.exit(1);
}
const ab = (f) => {
  const b = fs.readFileSync(f);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const coach = await new GLTFLoader().parseAsync(ab('public/coach/coach3.glb'), '');
let coachHips = null;
coach.scene.traverse((o) => {
  if (o.isBone && o.name.endsWith('Hips')) coachHips = o.position.y;
});
const clean = (n) => n.replace(/mixamorig\d*:/, 'mixamorig');
for (let i = 0; i < args.length; i += 2) {
  const [file, name] = [args[i], args[i + 1]];
  const fbx = new FBXLoader().parse(ab(file), path.dirname(file) + '/');
  const clip = fbx.animations[0];
  if (!clip) throw new Error(`${file}: no animation`);
  let fbxHips = null;
  fbx.traverse((o) => {
    if (o.isBone && /Hips$/.test(o.name) && fbxHips === null) fbxHips = o.position.y;
  });
  const k = coachHips && fbxHips ? coachHips / fbxHips : 1;
  clip.tracks = clip.tracks
    .filter((t) => t.name.endsWith('.quaternion') || /Hips\.position$/.test(t.name))
    .map((t) => {
      t.name = clean(t.name);
      if (t.name.endsWith('.position')) for (let j = 0; j < t.values.length; j++) t.values[j] *= k;
      return t;
    });
  clip.name = name;
  const out = path.join('public/coach/anims', `${name}.anim.json`);
  fs.writeFileSync(out, JSON.stringify(THREE.AnimationClip.toJSON(clip)));
  console.log(`${name}: ${clip.duration.toFixed(2)} s, ${clip.tracks.length} tracks, hips scale ${k.toFixed(4)} → ${out}`);
}
