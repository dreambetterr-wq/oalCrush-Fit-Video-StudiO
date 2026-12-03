import gsap from 'gsap';
import {useMemo} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';

/**
 * Deterministic animation helpers.
 *
 * Remotion renders frames out of order across many browser tabs, so nothing
 * may depend on wall-clock time. We use GSAP purely as a maths engine:
 *  - `ease()` exposes GSAP's easing library (expo, power, back, elastic …)
 *  - `useGsap()` builds a *paused* GSAP timeline once and seeks it to the
 *    current frame on every render, so choreography authored with the
 *    familiar GSAP API stays frame-accurate.
 */

const easeCache = new Map<string, (t: number) => number>();
export const ease = (name = 'power2.inOut') => {
  let fn = easeCache.get(name);
  if (!fn) {
    fn = gsap.parseEase(name) as (t: number) => number;
    easeCache.set(name, fn);
  }
  return fn;
};

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix3 = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t),
  lerp(a[2], b[2], t),
];

/** Progress 0→1 between two frames with a GSAP ease. */
export const progress = (frame: number, from: number, to: number, easing = 'power2.inOut') =>
  ease(easing)(clamp01((frame - from) / Math.max(1, to - from)));

/** Rise/hold/fall envelope — handy for labels and captions. */
export const envelope = (frame: number, start: number, end: number, fadeIn = 12, fadeOut = 12) =>
  Math.min(progress(frame, start, start + fadeIn, 'power2.out'), 1 - progress(frame, end - fadeOut, end, 'power2.in'));

export type Key<T> = {at: number; value: T; ease?: string};

/** Keyframe track for numbers or numeric tuples, eased per segment. */
export function track<T extends number | readonly number[]>(keys: Key<T>[], frame: number): T {
  if (frame <= keys[0].at) return keys[0].value;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (frame <= b.at) {
      const t = ease(b.ease ?? 'power2.inOut')((frame - a.at) / Math.max(1, b.at - a.at));
      if (typeof a.value === 'number') return lerp(a.value, b.value as number, t) as T;
      return (a.value as readonly number[]).map((v, j) => lerp(v, (b.value as readonly number[])[j], t)) as unknown as T;
    }
  }
  return keys[keys.length - 1].value;
}

/**
 * Author choreography with the GSAP timeline API; read values per frame.
 *   const s = useGsap(() => ({x: 0}), (tl, s) => tl.to(s, {x: 1, duration: 2, ease: 'expo.out'}));
 */
export function useGsap<S extends object>(init: () => S, build: (tl: gsap.core.Timeline, state: S) => void, deps: unknown[] = []): S {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {tl, state} = useMemo(() => {
    const state = init();
    const tl = gsap.timeline({paused: true});
    build(tl, state);
    return {tl, state};
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  tl.seek(frame / fps, true);
  return {...state};
}

/** Deterministic pseudo-random generator (mulberry32). */
export const rng = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
