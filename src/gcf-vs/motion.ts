import * as THREE from 'three';
import {mixGait, WALK_3MPH, GaitParams} from '../coach/gait';
import {face, Face} from '../coach/face';
import type {CameraState} from '../engine/camera';
import type {EpisodeScript, Shot, Side} from './types';

/**
 * Walker motion and cameras for a GCF VS episode. Pure functions of (script, time).
 * Walkers move along +z (the road); the coach faces +z. Position and gait phase are integrated from the shot's start,
 * at the same speed the stance foot moves back in poseGait, so the feet stay planted on the road.
 */
export const SIDES: Side[] = ['a', 'b'];
const smooth = (x: number) => {
  const k = Math.max(0, Math.min(1, x));
  return k * k * (3 - 2 * k);
};

export const gaitOf = (s: EpisodeScript, side: Side): GaitParams => ({...WALK_3MPH, ...s.characters[side].gait});

export const shotAt = (s: EpisodeScript, t: number) => s.shots.find((x) => t >= x.from && t < x.to) ?? s.shots[s.shots.length - 1];

/** gait of a walker at local time u in a shot */
const gaitAt = (s: EpisodeScript, shot: Shot, side: Side, u: number) => {
  const w = shot.walkers[side];
  const base = gaitOf(s, w.gait ?? side);
  if (!w.rampTo) return base;
  const k = smooth((u - (w.rampAt ?? 0)) / (w.rampDur ?? 1));
  return k <= 0 ? base : mixGait(base, gaitOf(s, w.rampTo), k);
};

const DT = 1 / 120;
/** z position (m) and gait phase (strides) at local time u: integrated speed and 1/period */
export const walkerState = (s: EpisodeScript, shot: Shot, side: Side, u: number) => {
  const w = shot.walkers[side];
  let z = w.z0;
  let phase = side === 'a' ? 0.25 : 0; // the two walkers out of step
  let t = 0;
  while (t < u - 1e-9) {
    const h = Math.min(DT, u - t);
    const g = gaitAt(s, shot, side, t + h / 2);
    z += g.speed * h;
    phase += h / g.period;
    t += h;
  }
  const g = gaitAt(s, shot, side, u);
  const fc = {...s.characters[side].face, ...(w.faceTo && u >= (w.faceAt ?? 0) ? w.faceTo : {})};
  return {x: s.characters[side].x, z, phase, g, face: face(fc) as Face, hidden: !!w.hidden};
};

export const xrayAt = (shot: Shot, u: number) => (shot.xray ? (shot.xray.dur <= 0 ? 1 : smooth((u - shot.xray.at) / shot.xray.dur)) : 0);

/** camera for a shot at local time u */
export const cameraAt = (s: EpisodeScript, shot: Shot, u: number): CameraState => {
  const c = shot.cam;
  const k = smooth(u / (shot.to - shot.from));
  const v = <K extends 'az' | 'dist' | 'height' | 'lookY' | 'fov'>(key: K) => c[key] + ((c.to?.[key] ?? c[key]) - c[key]) * k;
  const pos = (side: Side) => {
    const w = walkerState(s, shot, side, u);
    return new THREE.Vector3(w.x, 0, w.z);
  };
  const f = c.follow === 'mid' ? pos('a').add(pos('b')).multiplyScalar(0.5) : pos(c.follow);
  f.z += c.lead ?? 0;
  const az = v('az');
  const dist = v('dist');
  // az 0 = straight in front (+z), az > 0 swings toward −x (the coach's right, screen right in a front shot)
  const position: [number, number, number] = [f.x - Math.sin(az) * dist, v('height'), f.z + Math.cos(az) * dist];
  return {position, target: [f.x, v('lookY'), f.z], fov: v('fov')};
};
