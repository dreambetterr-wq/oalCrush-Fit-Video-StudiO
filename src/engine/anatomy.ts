import {useEffect, useState} from 'react';
import {cancelRender, continueRender, delayRender, staticFile} from 'remotion';
import * as THREE from 'three';

/**
 * Loads the procedurally generated anatomy (see scripts/build-anatomy.mjs) and
 * turns it into THREE.BufferGeometry objects. Cached per browser tab.
 *
 * To swap in a scanned / artist-made model later, provide the same shape:
 * {skin, skeleton, muscles[]} — every scene consumes this interface only.
 */

type BufEntry = {offset: number; length: number; type: 'f32' | 'u32'};
type MeshEntry = {
  id: string;
  kind: 'skin' | 'skeleton' | 'muscle';
  position: BufEntry;
  normal: BufEntry;
  index: BufEntry;
  attributes?: Record<string, BufEntry>;
  meta?: MuscleMeta;
};
export type MuscleMeta = {
  muscle: string;
  name: string;
  group: string;
  facing: 'front' | 'back' | 'side';
  anchor: [number, number, number];
  fiber: [number, number, number];
};
export type Manifest = {meshes: MeshEntry[]; joints: Record<string, [number, number, number]>};

export type MuscleMesh = {id: string; geometry: THREE.BufferGeometry; meta: MuscleMeta};
export type Anatomy = {
  skin: THREE.BufferGeometry;
  skeleton: THREE.BufferGeometry;
  muscles: MuscleMesh[];
  muscleById: Record<string, MuscleMesh>;
  joints: Manifest['joints'];
};

let cache: Promise<Anatomy> | null = null;

const view = (bin: ArrayBuffer, e: BufEntry) =>
  e.type === 'u32' ? new Uint32Array(bin, e.offset, e.length) : new Float32Array(bin, e.offset, e.length);

const build = (bin: ArrayBuffer, m: MeshEntry) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(view(bin, m.position), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(view(bin, m.normal), 3));
  g.setIndex(new THREE.BufferAttribute(view(bin, m.index), 1));
  for (const [name, e] of Object.entries(m.attributes ?? {})) {
    g.setAttribute(name, new THREE.BufferAttribute(view(bin, e), 1));
  }
  g.computeBoundingSphere();
  return g;
};

export const loadAnatomy = (): Promise<Anatomy> => {
  if (!cache) {
    cache = (async () => {
      const [manifest, bin] = await Promise.all([
        fetch(staticFile('anatomy/anatomy.json')).then((r) => r.json() as Promise<Manifest>),
        fetch(staticFile('anatomy/anatomy.bin')).then((r) => r.arrayBuffer()),
      ]);
      const muscles: MuscleMesh[] = [];
      let skin: THREE.BufferGeometry | null = null;
      let skeleton: THREE.BufferGeometry | null = null;
      for (const m of manifest.meshes) {
        const g = build(bin, m);
        if (m.kind === 'skin') skin = g;
        else if (m.kind === 'skeleton') skeleton = g;
        else muscles.push({id: m.meta!.muscle, geometry: g, meta: m.meta!});
      }
      if (!skin || !skeleton) throw new Error('anatomy.bin is missing skin/skeleton — run npm run build:anatomy');
      return {
        skin,
        skeleton,
        muscles,
        muscleById: Object.fromEntries(muscles.map((m) => [m.id, m])),
        joints: manifest.joints,
      };
    })();
  }
  return cache;
};

/** React hook: suspends the Remotion render until the anatomy is ready. */
export const useAnatomy = (): Anatomy | null => {
  const [data, setData] = useState<Anatomy | null>(null);
  const [handle] = useState(() => delayRender('Loading anatomy meshes'));
  useEffect(() => {
    loadAnatomy()
      .then((a) => {
        setData(a);
        continueRender(handle);
      })
      .catch((e) => cancelRender(e));
  }, [handle]);
  return data;
};
