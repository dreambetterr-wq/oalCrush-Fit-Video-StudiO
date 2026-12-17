#!/usr/bin/env node
/**
 * Elbow angle of the coach through a baked clip, measured on the real skeleton (no browser):
 *   node scripts/dev/coach-elbow.mjs pushup [fps=30]  → prints JSON {fps, duration, side, angle[], wrist[], elbow[], shoulder[]}
 * The interior angle between upper arm (Arm→ForeArm) and forearm (ForeArm→Hand), degrees (180 = straight).
 */
import fs from 'node:fs';
import * as THREE from 'three';

const [, , clipName = 'pushup', fpsArg = '30', side = 'Right'] = process.argv;
const fps = Number(fpsArg);
const b = fs.readFileSync('public/coach/coach3.glb');
const len = b.readUInt32LE(12);
const gltf = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
const objs = gltf.nodes.map((n) => {
  const o = n.mesh !== undefined || n.skin !== undefined ? new THREE.Object3D() : new THREE.Bone();
  o.name = (n.name ?? '').replace(/[.:]/g, '');
  if (n.matrix) new THREE.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale);
  if (n.translation) o.position.fromArray(n.translation);
  if (n.rotation) o.quaternion.fromArray(n.rotation);
  if (n.scale) o.scale.fromArray(n.scale);
  return o;
});
const scene = new THREE.Group();
const isChild = new Set();
gltf.nodes.forEach((n, i) => (n.children ?? []).forEach((c) => (objs[i].add(objs[c]), isChild.add(c))));
objs.forEach((o, i) => !isChild.has(i) && scene.add(o));
const clip = THREE.AnimationClip.parse(JSON.parse(fs.readFileSync(`public/coach/anims/${clipName}.anim.json`, 'utf8')));
const mixer = new THREE.AnimationMixer(scene);
mixer.clipAction(clip).play();
const get = (n) => scene.getObjectByName(`mixamorig${n}`);
const S = get(`${side}Arm`), E = get(`${side}ForeArm`), W = get(`${side}Hand`);
const out = {fps, duration: clip.duration, side, angle: [], shoulder: [], elbow: [], wrist: []};
const p = () => new THREE.Vector3();
for (let i = 0; i <= Math.round(clip.duration * fps); i++) {
  mixer.setTime(Math.min(i / fps, clip.duration - 1e-4));
  scene.updateMatrixWorld(true);
  const s = p().setFromMatrixPosition(S.matrixWorld), e = p().setFromMatrixPosition(E.matrixWorld), w = p().setFromMatrixPosition(W.matrixWorld);
  out.angle.push(+((s.clone().sub(e).angleTo(w.clone().sub(e)) * 180) / Math.PI).toFixed(2));
  for (const [k, v] of [['shoulder', s], ['elbow', e], ['wrist', w]]) out[k].push(v.toArray().map((x) => +x.toFixed(4)));
}
console.log(JSON.stringify(out));
