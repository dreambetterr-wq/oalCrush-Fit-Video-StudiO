// Node-side QC of the procedural gait: IK reach, ground contact and foot slide vs belt.
import fs from 'node:fs'; import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {buildSync} from 'esbuild';
buildSync({entryPoints: ['src/coach/gait.ts'], bundle: true, format: 'esm', platform: 'node', external: ['three'], outfile: 'node_modules/.cache/gait.mjs', logLevel: 'error'});
const {CoachRig, WALK_3MPH, RUN} = await import(process.cwd() + '/node_modules/.cache/gait.mjs?' + Date.now());
const buf = fs.readFileSync('public/coach/coach3.glb');
const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
const rig = new CoachRig(gltf.scene);
const which = process.argv[2] || 'walk';
const g = which === 'run' ? RUN : WALK_3MPH;
const slope = which === 'run' ? 0 : Math.atan(0.12);
const sinA = Math.sin(slope), cosA = Math.cos(slope);
// heel/ball points in foot-local space (rest)
rig.reset();
const P = rig.restPositions;
const footInv = (side) => rig.bones[`${side}Foot`].matrixWorld.clone().invert();
const heelL = new THREE.Vector3(P.LeftFoot.x, 0, -0.14).applyMatrix4(footInv('Left'));
const ballL = new THREE.Vector3(P.LeftToeBase.x, 0, P.LeftToeBase.z).applyMatrix4(footInv('Left'));
const N = 120; let worstShort = 0; const rows = [];
let prev = null;
for (let i = 0; i <= N; i++) {
  const t = (i / N) * g.period;
  rig.poseGait(t, g, slope);
  worstShort = Math.max(worstShort, rig.shortfall);
  const fm = rig.bones.LeftFoot.matrixWorld;
  const h = heelL.clone().applyMatrix4(fm), b = ballL.clone().applyMatrix4(fm);
  const bc = (p) => ({s: p.y * sinA + p.z * cosA, n: p.y * cosA - p.z * sinA});
  const H = bc(h), B = bc(b);
  const knee = new THREE.Vector3().setFromMatrixPosition(rig.bones.LeftLeg.matrixWorld);
  const hip = new THREE.Vector3().setFromMatrixPosition(rig.bones.Hips.matrixWorld);
  const vel = prev ? {hs: (H.s - prev.H.s) / (g.period / N), bs: (B.s - prev.B.s) / (g.period / N)} : {hs: 0, bs: 0};
  prev = {H, B};
  if (i % 4 === 0) rows.push(`${(i / N).toFixed(2)} heel s=${H.s.toFixed(3)} n=${H.n.toFixed(3)} v=${vel.hs.toFixed(2)} | ball s=${B.s.toFixed(3)} n=${B.n.toFixed(3)} v=${vel.bs.toFixed(2)} | knee z=${knee.z.toFixed(2)} y=${knee.y.toFixed(2)} hipY=${hip.y.toFixed(3)} short=${rig.shortfall.toFixed(4)}`);
}
console.log(rows.join('\n'));
console.log(which, 'belt v', g.speed, 'worst IK shortfall', worstShort.toFixed(4));
// debug a single frame
rig.legIK = ((orig) => function (side, target, pole) { const before = this.shortfall; this.shortfall = 0; orig.call(this, side, target, pole);
  const H = new THREE.Vector3().setFromMatrixPosition(this.bones[`${side}UpLeg`].matrixWorld);
  console.log(side, 'target', target.toArray().map(v=>v.toFixed(3)).join(','), 'hipJ', H.toArray().map(v=>v.toFixed(3)).join(','), 'dist', target.distanceTo(H).toFixed(3), 'short', this.shortfall.toFixed(3));
  this.shortfall = Math.max(before, this.shortfall); })(rig.legIK);
for (const ph of [0, 0.13, 0.37, 0.6]) { console.log('phase', ph); rig.poseGait(ph * g.period, g, slope); }
