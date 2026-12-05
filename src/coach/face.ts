import * as THREE from 'three';
import {BODY, faceFat} from './coachAsset';

/**
 * Cartoon face for the mannequin coach: eyes, eyebrows and mouth drawn into a
 * canvas every frame (kids'-short style) and shown on a thin curved shell that
 * wraps the front of the head. The shell is a child of the Head bone, placed with
 * the bone's inverse bind matrix, so it sits exactly on the face in every pose.
 */
export type Face = {
  /** eye openness: 0 closed · 1 normal · 1.5 wide (shock) */
  open: number;
  /** 0..1: eyes turn into happy ^ ^ arcs */
  happy: number;
  /** 0..1: upper lids droop (lazy, tired, smug) */
  lid: number;
  /** pupils, −1..1 (x: viewer's right, y: up) */
  lookX: number;
  lookY: number;
  /** brows: raise −1..1 · tilt +1 angry (inner ends down), −1 worried (inner ends up) */
  brow: number;
  tilt: number;
  /** mouth: smile −1 frown..1 smile · open 0..1 · wide 0.5..1.4 · smirk −1..1 (one corner up) */
  smile: number;
  mouth: number;
  wide: number;
  smirk: number;
  /** 0..1 clenched teeth showing */
  teeth: number;
  /** extras */
  sweat: number;
  blush: number;
  /** 0..1 chubby: puffy cheeks and eye bags (drawn, the head shape stays) */
  chub: number;
  /** 0..1 red, effortful face (straining) */
  flush?: number;
};

export const FACE0: Face = {open: 1, happy: 0, lid: 0, lookX: 0, lookY: 0, brow: 0, tilt: 0, smile: 0.2, mouth: 0, wide: 1, smirk: 0, teeth: 0, sweat: 0, blush: 0, chub: 0};
export const face = (f: Partial<Face>): Face => ({...FACE0, ...f});
export const mixFace = (a: Face, b: Face, k: number): Face => {
  const kk = Math.max(0, Math.min(1, k));
  const out = {...a};
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof Face>) out[key] = (a[key] ?? 0) + ((b[key] ?? 0) - (a[key] ?? 0)) * kk;
  return out;
};

const W = 512;
const H = 384;
const INK = '#141414';
const SKIN = '#ffffff';

/** Draw the face into a transparent canvas. Face-local coordinates: x right (viewer), y down. */
export const drawFace = (g: CanvasRenderingContext2D, f: Face) => {
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const ey = H * 0.43;
  // flush: a soft red wash over the face, strongest on the cheeks (fades out before the shell edge)
  const fl = f.flush ?? 0;
  if (fl > 0.01) {
    const gr = g.createRadialGradient(W / 2, H * 0.55, H * 0.05, W / 2, H * 0.52, H * 0.5);
    gr.addColorStop(0, `rgba(235, 70, 60, ${0.34 * fl})`);
    gr.addColorStop(0.6, `rgba(235, 70, 60, ${0.24 * fl})`);
    gr.addColorStop(1, 'rgba(235, 70, 60, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, W, H);
    g.fillStyle = `rgba(225, 45, 50, ${0.3 * fl})`;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(W / 2 + s * W * 0.25, ey + H * 0.2, W * 0.1, H * 0.075, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // blush
  if (f.blush > 0.01) {
    g.fillStyle = `rgba(255, 110, 130, ${0.45 * f.blush})`;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(W / 2 + s * W * 0.25, H * 0.6, W * 0.06, H * 0.04, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  // chubby: soft cheek bulges and bags under the eyes
  if (f.chub > 0.01) {
    for (const s of [-1, 1]) {
      const cx = W / 2 + s * W * 0.17;
      g.fillStyle = `rgba(150, 150, 160, ${0.09 * f.chub})`;
      g.beginPath();
      g.ellipse(W / 2 + s * W * 0.31, H * 0.7, W * 0.1, H * 0.15, s * 0.3, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = `rgba(20, 20, 20, ${0.55 * f.chub})`;
      g.lineWidth = 8;
      g.beginPath();
      g.arc(W / 2 + s * W * 0.27, H * 0.66, W * 0.1, s > 0 ? -0.2 * Math.PI : 0.75 * Math.PI, s > 0 ? 0.25 * Math.PI : 1.2 * Math.PI);
      g.stroke();
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(cx - W * 0.06, H * 0.43 + H * 0.15);
      g.quadraticCurveTo(cx, H * 0.43 + H * 0.2 * f.chub, cx + W * 0.06, H * 0.43 + H * 0.15);
      g.stroke();
    }
  }
  for (const s of [-1, 1]) {
    const cx = W / 2 + s * W * 0.17;
    const rx = W * 0.08;
    const ry = H * 0.13 * Math.min(1.25, Math.max(0.05, f.open));
    // eyes
    if (f.happy > 0.5) {
      // ^ arcs
      g.strokeStyle = INK;
      g.lineWidth = 15;
      g.beginPath();
      g.moveTo(cx - rx * 1.05, ey + H * 0.02);
      g.quadraticCurveTo(cx, ey - H * 0.09 * f.happy, cx + rx * 1.05, ey + H * 0.02);
      g.stroke();
    } else if (f.open < 0.12) {
      // closed: a soft downward curve (sleep / blink)
      g.strokeStyle = INK;
      g.lineWidth = 13;
      g.beginPath();
      g.moveTo(cx - rx, ey);
      g.quadraticCurveTo(cx, ey + H * 0.045, cx + rx, ey);
      g.stroke();
    } else {
      g.save();
      g.beginPath();
      g.ellipse(cx, ey, rx, ry, 0, 0, Math.PI * 2);
      g.fillStyle = '#fbfbfb';
      g.fill();
      g.clip();
      // pupil: smaller when the eyes are wide (shock)
      const pr = rx * (f.open > 1.2 ? 0.42 : 0.62);
      const px = cx + f.lookX * rx * 0.42;
      const py = ey - f.lookY * ry * 0.45 + ry * 0.08;
      g.fillStyle = INK;
      g.beginPath();
      g.ellipse(px, py, pr, pr * 1.12, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.beginPath();
      g.arc(px - pr * 0.35, py - pr * 0.4, pr * 0.3, 0, Math.PI * 2);
      g.fill();
      // upper lid
      if (f.lid > 0.01) {
        const ly = ey - ry + 2 * ry * Math.min(0.9, f.lid);
        g.fillStyle = SKIN;
        g.fillRect(cx - rx - 4, ey - ry - 4, rx * 2 + 8, ly - (ey - ry) + 4);
        g.strokeStyle = INK;
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(cx - rx, ly);
        g.lineTo(cx + rx, ly);
        g.stroke();
      }
      g.restore();
      g.strokeStyle = INK;
      g.lineWidth = 9;
      g.beginPath();
      g.ellipse(cx, ey, rx, ry, 0, 0, Math.PI * 2);
      g.stroke();
    }
    // brow
    const by = ey - H * 0.2 - f.brow * H * 0.06 - (f.open > 1.2 ? H * 0.03 : 0);
    const inner = cx - s * rx * 1.0;
    const outer = cx + s * rx * 1.05;
    g.strokeStyle = INK;
    g.lineWidth = 17;
    g.beginPath();
    g.moveTo(outer, by - f.tilt * H * 0.015 + Math.max(0, -f.tilt) * H * 0.02);
    g.quadraticCurveTo(cx, by - H * 0.025, inner, by + f.tilt * H * 0.06);
    g.stroke();
    // sweat drop at the temple
    if ((s === 1 && f.sweat > 0.01) || (s === -1 && f.sweat > 0.5 && (f.flush ?? 0) > 0.3)) {
      const sx = cx + s * rx * 1.9;
      const sy = ey - H * 0.12 + f.sweat * H * 0.08 + (s === -1 ? H * 0.06 : 0);
      g.fillStyle = `rgba(120, 200, 255, ${Math.min(1, f.sweat * 1.5)})`;
      g.strokeStyle = 'rgba(30, 90, 160, 0.9)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(sx, sy - H * 0.06);
      g.quadraticCurveTo(sx + W * 0.03, sy, sx, sy + H * 0.02);
      g.quadraticCurveTo(sx - W * 0.03, sy, sx, sy - H * 0.06);
      g.fill();
      g.stroke();
    }
  }
  // mouth
  const my = H * 0.8;
  const mcx = W / 2 + f.smirk * W * 0.025;
  const mw = W * 0.16 * f.wide;
  const lc = {x: mcx - mw, y: my - f.smile * H * 0.06 + f.smirk * H * 0.03};
  const rc = {x: mcx + mw, y: my - f.smile * H * 0.06 - f.smirk * H * 0.05};
  g.strokeStyle = INK;
  if (f.mouth < 0.06 && f.teeth < 0.05) {
    g.lineWidth = 14;
    g.beginPath();
    g.moveTo(lc.x, lc.y);
    g.quadraticCurveTo(mcx, my + f.smile * H * 0.08, rc.x, rc.y);
    g.stroke();
    return;
  }
  const open = Math.max(f.mouth, f.teeth * 0.25);
  const upY = my - H * 0.012 + f.smile * H * 0.02 - open * H * 0.04;
  const loY = my + H * 0.02 + open * H * 0.15 + Math.max(0, f.smile) * H * 0.05;
  g.beginPath();
  g.moveTo(lc.x, lc.y);
  g.quadraticCurveTo(mcx, upY, rc.x, rc.y);
  g.quadraticCurveTo(mcx, loY + (loY - my) * 0.6, lc.x, lc.y);
  g.closePath();
  g.save();
  g.fillStyle = '#4a1018';
  g.fill();
  g.clip();
  // teeth along the upper lip
  if (f.teeth > 0.02) {
    g.fillStyle = '#fff';
    g.fillRect(lc.x, upY - H * 0.06, rc.x - lc.x, H * (0.05 + 0.08 * f.teeth));
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const x = lc.x + ((rc.x - lc.x) * i) / 6;
      g.beginPath();
      g.moveTo(x, upY - H * 0.05);
      g.lineTo(x, upY + H * 0.08 * f.teeth);
      g.stroke();
    }
  }
  // tongue
  if (open > 0.3) {
    g.fillStyle = '#ff6f7d';
    g.beginPath();
    g.ellipse(mcx, loY + (loY - my) * 0.15, mw * 0.55, H * 0.07, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
  g.lineWidth = 11;
  g.beginPath();
  g.moveTo(lc.x, lc.y);
  g.quadraticCurveTo(mcx, upY, rc.x, rc.y);
  g.quadraticCurveTo(mcx, loY + (loY - my) * 0.6, lc.x, lc.y);
  g.closePath();
  g.stroke();
};

/** The face shell for one coach instance; call `set(face)` each frame. */
export class FaceDecal {
  readonly mesh: THREE.Mesh;
  private canvas: HTMLCanvasElement;
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  private last = '';

  constructor(root: THREE.Object3D) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = W;
    this.canvas.height = H;
    this.g = this.canvas.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.anisotropy = 4;
    const B = BODY;
    // the shell: a vertical elliptic cylinder segment around the front of the head
    const r = B.headHalfW + 0.004;
    const depth = (B.headFront - B.headBack) / 2 + 0.005;
    const cz = (B.headFront + B.headBack) / 2;
    const hgt = 0.16;
    const theta = 2.1;
    const geo = new THREE.CylinderGeometry(r, r * 0.93, hgt, 32, 1, true, -theta / 2, theta);
    const mat = new THREE.MeshStandardMaterial({map: this.tex, transparent: true, roughness: 0.6, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4});
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    // face transform in mesh bind space: centred on the eye band, the cylinder scaled to the head's depth
    const chin = B.headTop - 0.235;
    const faceM = new THREE.Matrix4().compose(new THREE.Vector3(B.cx, chin + 0.098, cz), new THREE.Quaternion(), new THREE.Vector3(1, 1, depth / r));
    // the shell rides on the fat cheeks: same displacement as the head mesh (morph target 0)
    {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const off = new Float32Array(pos.count * 3);
      const q = new THREE.Vector3();
      const o = new THREE.Vector3();
      const sz = depth / r;
      for (let k = 0; k < pos.count; k++) {
        q.fromBufferAttribute(pos, k).applyMatrix4(faceM);
        faceFat(q, o);
        off.set([o.x, o.y, o.z / sz], k * 3);
      }
      geo.morphAttributes.position = [new THREE.BufferAttribute(off, 3)];
      geo.morphTargetsRelative = true;
      this.mesh.updateMorphTargets();
      this.mesh.morphTargetInfluences![0] = 0;
    }
    let skinned: THREE.SkinnedMesh | null = null;
    root.traverse((o) => {
      if ((o as THREE.SkinnedMesh).isSkinnedMesh && !skinned) skinned = o as THREE.SkinnedMesh;
    });
    const sk = skinned as unknown as THREE.SkinnedMesh;
    const i = sk.skeleton.bones.findIndex((b) => b.name.replace('mixamorig', '').replace(':', '') === 'Head');
    const head = sk.skeleton.bones[i];
    // child of the head bone: local = boneInverse · bindMatrix · face (exact for a rigid head)
    const local = sk.skeleton.boneInverses[i].clone().multiply(sk.bindMatrix).multiply(faceM);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.matrix.copy(local);
    head.add(this.mesh);
  }

  set(f: Face) {
    const key = Object.values(f)
      .map((x) => x.toFixed(3))
      .join(',');
    if (key === this.last) return;
    this.last = key;
    drawFace(this.g, f);
    this.tex.needsUpdate = true;
  }
}
