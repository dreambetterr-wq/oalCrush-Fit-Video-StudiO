import * as THREE from 'three';
import {mixGait, WALK_3MPH, GaitParams} from '../coach/gait';
import {face, Face} from '../coach/face';
import type {CameraState} from '../engine/camera';
import type {Beat, EpisodeSpec, Side, WalkerCue} from './types';

/**
 * Walker motion and cameras: pure functions of (episode, time). Walkers move along +z. Position and gait phase are
 * integrated at the same speed the stance foot moves back in poseGait, so the feet stay planted; on a treadmill
 * (`inPlace`) the position stays and the belt moves at that speed instead.
 */
export const SIDES: Side[] = ['a', 'b'];
export const smooth = (x: number) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};

export const gait = (e: EpisodeSpec, key: string): GaitParams => ({...WALK_3MPH, ...(e.gaits[key] ?? {})});
export const beatAt = (e: EpisodeSpec, t: number) => e.beats.find((b) => t >= b.from && t < b.to) ?? e.beats[e.beats.length - 1];

const gaitAt = (e: EpisodeSpec, b: Beat, side: Side, u: number) => {
  const w = b.walkers[side];
  const base = gait(e, w.gait ?? e.characters[side].gait);
  if (!w.rampTo) return base;
  const k = smooth((u - (w.rampAt ?? 0)) / (w.rampDur ?? 1));
  return k <= 0 ? base : mixGait(base, gait(e, w.rampTo), k);
};

const DT = 1 / 120;
export type WalkerState = {x: number; z: number; phase: number; dist: number; g: GaitParams; face: Face; hidden: boolean; inPlace: boolean; heading: number; seat?: {sleep?: number; open?: number; pose?: 'phone' | 'type'}; sugar?: 'off' | 'on'; muscles?: WalkerCue['muscles']};

/** position, phase and distance travelled (belt distance on a treadmill) at local time u of a beat */
export const walkerState = (e: EpisodeSpec, b: Beat, side: Side, u: number): WalkerState => {
  const w = b.walkers[side];
  let dist = 0;
  let phase = side === 'a' ? 0.25 : 0;
  let t = 0;
  while (t < u - 1e-9) {
    const h = Math.min(DT, u - t);
    const g = gaitAt(e, b, side, t + h / 2);
    dist += g.speed * h;
    phase += h / g.period;
    t += h;
  }
  const fc = {...e.characters[side].face, ...(w.faceTo && u >= (w.faceAt ?? 0) ? w.faceTo : {})};
  const x0 = w.x ?? e.characters[side].x;
  const h = w.heading ?? 0;
  // seated or on a treadmill the walker stays put; otherwise it travels `dist` along its heading
  const go = w.inPlace || w.seat ? 0 : dist;
  return {x: x0 + Math.sin(h) * go, z: w.z0 + Math.cos(h) * go, phase, dist, g: gaitAt(e, b, side, u), face: face(fc), hidden: !!w.hidden, inPlace: !!w.inPlace, heading: h, seat: w.seat, sugar: w.sugar, muscles: w.muscles};
};

/** foot-contact times (s, composition clock) of a walker in a beat: phase crosses 0 (left) and 0.5 (right) */
export const footContacts = (e: EpisodeSpec, b: Beat, side: Side) => {
  const out: number[] = [];
  let prev = walkerState(e, b, side, 0).phase;
  for (let u = 1 / 60; u < b.to - b.from; u += 1 / 60) {
    const p = walkerState(e, b, side, u).phase;
    if (Math.floor(prev * 2) !== Math.floor(p * 2)) out.push(b.from + u);
    prev = p;
  }
  return out;
};

export const xrayAt = (b: Beat, u: number): number => (b.xray ? (b.xray.dur <= 0 ? 1 : smooth((u - b.xray.at) / b.xray.dur)) : 0);

export const cameraAt = (e: EpisodeSpec, b: Beat, u: number): CameraState => {
  const c = b.cam;
  const k = smooth(u / (b.to - b.from));
  const v = <K extends 'az' | 'dist' | 'height' | 'lookY' | 'fov'>(key: K) => c[key] + ((c.to?.[key] ?? c[key]) - c[key]) * k;
  const pos = (side: Side) => {
    const w = walkerState(e, b, side, u);
    return new THREE.Vector3(w.x, 0, w.z);
  };
  const f = c.follow === 'origin' ? new THREE.Vector3() : c.follow === 'mid' ? pos('a').add(pos('b')).multiplyScalar(0.5) : pos(c.follow);
  f.z += c.lead ?? 0;
  f.x += c.x ?? 0;
  const az = v('az');
  const dist = v('dist');
  const position: [number, number, number] = [f.x - Math.sin(az) * dist, v('height'), f.z + Math.cos(az) * dist];
  return {position, target: [f.x, v('lookY'), f.z], fov: v('fov')};
};
