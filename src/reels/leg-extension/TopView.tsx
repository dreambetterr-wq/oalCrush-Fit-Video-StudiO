import React from 'react';
import {staticFile} from 'remotion';

/**
 * The two thighs seen from above, hip at the top, kneecap at the bottom:
 * left = mannequin 1, right = mannequin 2. A flat drawing in layers, painted
 * by scripts/build-leg-extension-art.py (--top); units as there.
 */
type Box = [number, number, number, number];
const MUSCLES = {vl: [-62, 2, 12, 196], vm: [-4, 46, 52, 200], rf: [-26, -12, 28, 192]} as Record<'vl' | 'vm' | 'rf', Box>;
const N = 10, COLS = 5;
export const TOP_S = 3.7; // px per unit
export const TOP_CENTRES = [266, 724];
const TOP_Y = 614; // height of unit 0
const FOCUS = {x: 495, y: 960}; // the zoom goes to this point
export const TOP_IMAGES = ['a', 'b'].flatMap((s) => [`top-body-${s}`, `top-shorts-${s}`, `top-knee-${s}`, ...Object.keys(MUSCLES).flatMap((m) => [`top-${m}-${s}`, `top-${m}-halo-${s}`])]);

const Pic: React.FC<{name: string; box: Box}> = ({name, box: [x0, y0, x1, y1]}) => <image href={staticFile(`textures/legext/${name}.webp`)} x={x0} y={y0} width={x1 - x0} height={y1 - y0} preserveAspectRatio="none" />;
const Muscle: React.FC<{m: keyof typeof MUSCLES; side: 'a' | 'b'; work: number; on: number; pulse: number}> = ({m, side, work, on, pulse}) => {
  const [a, y0, b, y1] = MUSCLES[m];
  const box: Box = side === 'a' ? [a, y0, b, y1] : [-b, y0, -a, y1];
  const [w, h] = [b - a, y1 - y0];
  const f = Math.min(N - 1.001, Math.max(0, work * (N - 1))), n = Math.floor(f);
  const cell = (k: number, o: number) => (
    <svg key={k} x={box[0]} y={y0} width={w} height={h} viewBox={`${(k % COLS) * w} ${Math.floor(k / COLS) * h} ${w} ${h}`} opacity={o}>
      <image href={staticFile(`textures/legext/top-${m}-${side}.webp`)} width={COLS * w} height={(N / COLS) * h} preserveAspectRatio="none" />
    </svg>
  );
  const pic = <>{cell(n, 1)}{f - n > 0.02 ? cell(n + 1, f - n) : null}</>;
  const halo = <Pic name={`top-${m}-halo-${side}`} box={[box[0] - 20, y0 - 20, box[2] + 20, y1 + 20]} />;
  const near = m === 'rf'; // its upper half, near the hip, is the brightest
  return (
    <g>
      {on > 0.01 ? <g opacity={on * (0.62 + 0.38 * pulse) * (near ? 0.3 : 1)}>{halo}</g> : null}
      {on > 0.01 && near ? <g mask="url(#lxNearHip)" opacity={on * (0.75 + 0.25 * pulse)}>{halo}</g> : null}
      <g style={{filter: `brightness(${(0.40 + on * ((near ? 0.36 : 0.72) + 0.14 * pulse)).toFixed(3)}) saturate(${(0.85 + 0.25 * on).toFixed(3)})`}}>{pic}</g>
      {on > 0.01 && near ? <g mask="url(#lxNearHip)" opacity={on} style={{filter: `brightness(${(1.2 + 0.2 * pulse).toFixed(3)}) saturate(1.1)`}}>{pic}</g> : null}
    </g>
  );
};

export const TopDefs: React.FC = () => (
  <>
    <linearGradient id="lxNearHipG" gradientUnits="userSpaceOnUse" x1="0" y1="66" x2="0" y2="128"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
    <mask id="lxNearHip" maskUnits="userSpaceOnUse" x="-90" y="-60" width="180" height="300"><rect x={-90} y={-60} width={180} height={300} fill="url(#lxNearHipG)" /></mask>
  </>
);

/** zoom = 1 when the view rests; tip = 1 seen straight from above, less while the camera is still on its way */
export const TopView: React.FC<{zoom: number; tip: number; vl: number; rf: number; work: number; pulse: number}> = ({zoom, tip, vl, rf, work, pulse}) => {
  // what is nearer to the eye moves a little more
  const layer = (depth: number, child: (side: 'a' | 'b') => React.ReactNode) => {
    const z = zoom ** depth;
    return (
      <g transform={`translate(${FOCUS.x} ${FOCUS.y}) scale(${z} ${z * tip}) translate(${-FOCUS.x} ${-FOCUS.y})`}>
        {TOP_CENTRES.map((x, i) => <g key={x} transform={`translate(${x} ${TOP_Y}) scale(${TOP_S})`}>{child(i ? 'b' : 'a')}</g>)}
      </g>
    );
  };
  return (
    <g>
      {layer(0.86, (s) => <Pic name={`top-body-${s}`} box={[-72, -24, 72, 226]} />)}
      {layer(1, (s) => <><Muscle m="vm" side={s} work={work} on={0} pulse={pulse} /><Muscle m="vl" side={s} work={work} on={vl} pulse={pulse} /></>)}
      {layer(1.1, (s) => <Muscle m="rf" side={s} work={work} on={rf} pulse={pulse} />)}
      {layer(1.14, (s) => <Pic name={`top-knee-${s}`} box={[-20, 168, 20, 226]} />)}
      {layer(1.05, (s) => <Pic name={`top-shorts-${s}`} box={[-72, -24, 72, 226]} />)}
    </g>
  );
};
