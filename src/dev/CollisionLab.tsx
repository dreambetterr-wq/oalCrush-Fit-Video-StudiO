import React, {useMemo} from 'react';
import {AbsoluteFill} from 'remotion';
import * as THREE from 'three';
import {cloneCoach, useCoachSource} from '../coach/coachAsset';
import {PoseRig} from '../coach/poses';
import {BAR_Y} from '../reels/which-one/pullup';
import {poseFor} from '../reels/which-one/ReelWhichOne';
import {CoachId} from '../reels/which-one/story';

/**
 * Numeric collision check (QC only): skins the coach on the CPU for a list of poses and
 * logs head ↔ bar, hand ↔ hand, hand ↔ bar and hand ↔ body clearances (metres).
 */
type Group = 'head' | 'handL' | 'handR' | 'torso' | 'legs' | 'arm' | 'other';
const groupOf = (bone: string): Group => {
  const b = bone.replace('mixamorig', '').replace(':', '');
  if (/^(Head|HeadTop_End)$/.test(b)) return 'head';
  if (/^LeftHand/.test(b)) return 'handL';
  if (/^RightHand/.test(b)) return 'handR';
  if (/^(Hips|Spine|Spine1|Spine2|Neck)$/.test(b)) return 'torso';
  if (/(UpLeg|Leg|Foot|ToeBase|Toe_End)$/.test(b)) return 'legs';
  if (/(Arm|ForeArm|Shoulder)$/.test(b)) return 'arm';
  return 'other';
};

const measure = (rig: PoseRig, mesh: THREE.SkinnedMesh, groups: Group[], lite = false) => {
  mesh.updateMatrixWorld(true);
  const pos = mesh.geometry.attributes.position;
  const inv = rig.root.matrixWorld.clone().invert();
  const pts: Record<Group, THREE.Vector3[]> = {head: [], handL: [], handR: [], torso: [], legs: [], arm: [], other: []};
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 2) {
    mesh.getVertexPosition(i, v);
    v.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv);
    pts[groups[i]].push(rig.toLane(v));
  }
  const minDist = (a: THREE.Vector3[], b: THREE.Vector3[]) => {
    let m = Infinity;
    for (let i = 0; i < a.length; i += 3) for (let j = 0; j < b.length; j += 3) m = Math.min(m, a[i].distanceToSquared(b[j]));
    return Math.sqrt(m);
  };
  const toBar = (p: THREE.Vector3) => Math.hypot(p.y - BAR_Y, p.z) - 0.019;
  const headBar = Math.min(...pts.head.map(toBar));
  const chin = Math.min(...pts.head.map((p) => p.y)) - (BAR_Y + 0.019);
  const handBar = Math.min(...[...pts.handL, ...pts.handR].map(toBar));
  const headFrontZ = Math.max(...pts.head.map((p) => p.z));
  if (lite) return {headBar: +headBar.toFixed(3), chinOverBar: +chin.toFixed(3), handBarMin: +handBar.toFixed(3)};
  return {
    headBar: +headBar.toFixed(3),
    chinOverBar: +chin.toFixed(3),
    headFrontZ: +headFrontZ.toFixed(3),
    handBarMin: +handBar.toFixed(3),
    handHand: +minDist(pts.handL, pts.handR).toFixed(3),
    handTorsoL: +minDist(pts.handL, [...pts.torso, ...pts.head]).toFixed(3),
    handTorsoR: +minDist(pts.handR, [...pts.torso, ...pts.head]).toFixed(3),
    handLegsL: +minDist(pts.handL, pts.legs).toFixed(3),
    handLegsR: +minDist(pts.handR, pts.legs).toFixed(3),
  };
};

export const CollisionLab: React.FC<{mode: 'pull' | 'reel' | 'grip'; ks?: number[]; id?: CoachId; times?: number[]; lite?: boolean; sweep?: [number, number, number]}> = ({mode, ks = [], id = 'tomorrow', times = [], lite = false, sweep}) => {
  const src = useCoachSource();
  const lines = useMemo(() => {
    if (!src) return [];
    const root = cloneCoach(src);
    const rig = new PoseRig(root);
    let mesh: THREE.SkinnedMesh | null = null;
    root.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh && !mesh) mesh = o as THREE.SkinnedMesh;
    });
    const sk = mesh as unknown as THREE.SkinnedMesh;
    const si = sk.geometry.attributes.skinIndex;
    const sw = sk.geometry.attributes.skinWeight;
    const groups: Group[] = [];
    const boneOf: string[] = [];
    for (let i = 0; i < si.count; i++) {
      let best = 0;
      let bw = -1;
      for (let c = 0; c < 4; c++) if (sw.getComponent(i, c) > bw) ((bw = sw.getComponent(i, c)), (best = si.getComponent(i, c)));
      groups.push(groupOf(sk.skeleton.bones[best].name));
      boneOf.push(sk.skeleton.bones[best].name.replace('mixamorig', '').replace(':', ''));
    }
    const out: string[] = [];
    if (mode === 'grip') {
      // phone grip: per finger, the deepest point inside the phone (< 0 = through it) and the
      // closest distal-phalanx point (≈ 0 = touching); palm and the free hand too; wrist bend
      const pos = sk.geometry.attributes.position;
      const v = new THREE.Vector3();
      for (const t of times) {
        poseFor('tomorrow', t, {phone: null})(rig);
        const g = rig.lastGrip!;
        sk.updateMatrixWorld(true);
        const inv = rig.root.matrixWorld.clone().invert();
        const res: Record<string, number> = {};
        const put = (k: string, d: number) => (res[k] = Math.min(res[k] ?? Infinity, d));
        for (let i = 0; i < pos.count; i++) {
          const b = boneOf[i];
          if (!/^(Right|Left)Hand/.test(b)) continue;
          sk.getVertexPosition(i, v);
          const p = rig.toLane(v.clone().applyMatrix4(sk.matrixWorld).applyMatrix4(inv));
          const d = g.sd(p);
          if (b.startsWith('Left')) {
            put('freeHand', d);
            continue;
          }
          const m = b.match(/^RightHand(Thumb|Index|Middle|Ring|Pinky)(\d)/);
          if (!m) put('palm', d);
          else {
            put(m[1], d);
            if (m[2] === '3') put(m[1] + 'Tip', d);
          }
        }
        const r = rig as unknown as {rigPos: (b: THREE.Object3D) => THREE.Vector3; bones: Record<string, THREE.Bone>};
        const fa = r.rigPos(r.bones.RightHand).sub(r.rigPos(r.bones.RightForeArm)).normalize();
        const hd = r.rigPos(r.bones.RightHandMiddle1).sub(r.rigPos(r.bones.RightHand)).normalize();
        res.wristDeg = (fa.angleTo(hd) * 180) / Math.PI;
        // screen normal (local −y) vs direction to the face
        const nS = new THREE.Vector3(0, -1, 0).applyQuaternion(g.quat);
        const head = rig.joint('Head');
        res.screenToFaceDeg = (nS.angleTo(head.clone().sub(g.C).normalize()) * 180) / Math.PI;
        for (const k of Object.keys(res)) res[k] = +(k.endsWith('Deg') ? res[k].toFixed(1) : (res[k] * 1000).toFixed(1));
        out.push(`grip t=${t} (mm) ` + JSON.stringify(res));
        if (g.dbg) out.push(g.dbg.join(' | '));
      }
    } else if (mode === 'pull')
      for (const k of ks) {
        rig.pullUp({k, bar: BAR_Y});
        out.push(`k=${k} ` + JSON.stringify(measure(rig, sk, groups)));
      }
    else
    if (sweep) {
      // worst clearances over a time range, every frame
      let worst = {headBar: Infinity, handBar: Infinity, tHead: 0, tHand: 0};
      for (let t = sweep[0]; t <= sweep[1]; t += sweep[2]) {
        poseFor(id, t, {phone: null})(rig);
        const m = measure(rig, sk, groups, true);
        if (m.headBar < worst.headBar) worst = {...worst, headBar: m.headBar, tHead: +t.toFixed(3)};
        if (m.handBarMin < worst.handBar) worst = {...worst, handBar: m.handBarMin, tHand: +t.toFixed(3)};
      }
      out.push(`${id} sweep ${sweep.join('..')} ` + JSON.stringify(worst));
    } else
      for (const t of times) {
        poseFor(id, t, {phone: null})(rig);
        out.push(`${id} t=${t} ` + JSON.stringify(measure(rig, sk, groups, lite)));
      }
    out.forEach((l) => console.log('[lab]', l));
    return out;
  }, [src, mode, ks, id, times, lite, sweep]);
  return (
    <AbsoluteFill style={{background: '#111', color: '#fff', fontSize: 22, fontFamily: 'monospace', padding: 30, whiteSpace: 'pre-wrap'}}>
      {lines.join('\n')}
    </AbsoluteFill>
  );
};
