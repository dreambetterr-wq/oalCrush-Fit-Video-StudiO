import React from 'react';
import {staticFile} from 'remotion';
import {benchesAt} from '../Benches';

/** Moving camera for the parts of the curls reel: exercises, and the large arm. */
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const sm = (x: number) => { const c = clamp(x); return c * c * (3 - 2 * c); };

/** lift 1.25 s, short squeeze, slow way down 1.9 s, short stop */
export const REP = {up: 1.25, top: 0.15, down: 1.9, stop: 0.2};
export const CYCLE = REP.up + REP.top + REP.down + REP.stop;
export const repAt = (c: number) => {
  const x = ((c % CYCLE) + CYCLE) % CYCLE;
  if (x < REP.up) return sm(x / REP.up);
  if (x < REP.up + REP.top) return 1;
  if (x < REP.up + REP.top + REP.down) return 1 - sm((x - REP.up - REP.top) / REP.down);
  return 0;
};
export type Cam = {ex: number; rep: number; yaw: number; tilt?: number; /** drawing units, from the hip's place on the floor */ look: [number, number]; at: [number, number]; z: number};
export const Shot: React.FC<Cam & {glow?: number; breath?: number; children?: (p: (q: {x: number; y: number}) => [number, number]) => React.ReactNode}> = ({ex, rep, yaw, tilt = 15, look, at, z, glow = 0, breath = 0, children}) => {
  const {InclineCurl, PreacherCurl} = benchesAt(yaw, tilt);
  const Ex = ex === 0 ? InclineCurl : PreacherCurl;
  const [x, floor] = [at[0] - look[0] * z, at[1] - look[1] * z];
  return (
    <>
      <Ex rep={rep} x={x} floor={floor} z={z} glow={glow} breath={breath} />
      {children?.((q) => [x + q.x * z, floor + q.y * z])}
    </>
  );
};

/** units of scripts/build-arm-front.py; the three measured regions, from the shoulder down */
export const ZONES: [number, number][] = [[34, 87], [87, 138], [138, 193]];
export const SPOT = [64, 112, 158];
/** half width of the muscle at each spot */
export const HALF = [[-17.5, 23], [-23.5, 34], [-11, 26.5]];
const tex = (n: string) => staticFile(`textures/arm/${n}.webp`);
const box = {x: -130, y: -50, width: 260, height: 300};
export type ArmCam = {/** place on the arm */ look: [number, number]; at: [number, number]; s: number};
/** lit: how far the light has run down each region (0..1); power: brightness of that light */
export const Arm: React.FC<ArmCam & {id: string; lit?: number[]; power?: number[]; dim?: number; skin?: number; children?: React.ReactNode}> = ({id, look, at, s, lit = [0, 0, 0], power = [1, 1, 1], dim = 0, skin = 1, children}) => (
  <g transform={`translate(${at[0]} ${at[1]}) scale(${s}) translate(${-look[0]} ${-look[1]})`}>
    <defs>
      <linearGradient id={`${id}f`} gradientUnits="userSpaceOnUse" x1={0} y1={-50} x2={0} y2={250}><stop offset="0" stopColor="#000" /><stop offset="0.09" stopColor="#fff" /><stop offset="0.86" stopColor="#fff" /><stop offset="0.985" stopColor="#000" /></linearGradient>
      <mask id={`${id}m`} maskUnits="userSpaceOnUse" {...box}><rect {...box} fill={`url(#${id}f)`} /></mask>
      {ZONES.map(([a, b], i) => {
        // next to a lit region the light starts a little earlier, so no red shows between them
        const [y0, y1] = [a - (i > 0 && lit[i - 1] > 0.98 ? 4 : 0), lerp(a, b, lit[i])];
        const o = (y: number) => clamp((y + 50) / 300);
        const soft = i === 0 ? 0.5 : 4;
        return (
          <React.Fragment key={i}>
            <linearGradient id={`${id}g${i}`} gradientUnits="userSpaceOnUse" x1={0} y1={-50} x2={0} y2={250}><stop offset={o(y0 - soft)} stopColor="#000" /><stop offset={o(y0 + soft)} stopColor="#fff" /><stop offset={o(Math.max(y0 + soft, y1 - 4))} stopColor="#fff" /><stop offset={o(Math.max(y0 + soft, y1 + 4))} stopColor="#000" /></linearGradient>
            <mask id={`${id}z${i}`} maskUnits="userSpaceOnUse" {...box}><rect {...box} fill={`url(#${id}g${i})`} /></mask>
          </React.Fragment>
        );
      })}
    </defs>
    <g mask={`url(#${id}m)`}>
      <image href={tex('skin')} {...box} style={skin < 1 ? {filter: `brightness(${skin})`} : undefined} />
      <image href={tex('red')} {...box} style={dim > 0 ? {filter: `brightness(${1 - 0.45 * dim})`} : undefined} />
      {ZONES.map((_, i) => (lit[i] > 0.01 ? (
        <g key={i} mask={`url(#${id}z${i})`}>
          {power[i] > 0.9 ? <image href={tex('lime')} {...box} style={{filter: 'blur(4px)'}} opacity={0.75} /> : null}
          <image href={tex('lime')} {...box} style={{filter: `brightness(${1.12 * power[i]}) saturate(${0.45 + 0.55 * power[i]})`}} />
        </g>
      ) : null))}
    </g>
    {children}
  </g>
);

/** sideways or vertical whip between two scenes: a short move with motion blur along it */
export const Whip: React.FC<{t: number; cuts: {at: number; dir: [number, number]}[]; children: React.ReactNode}> = ({t, cuts, children}) => {
  const L = 0.15;
  const c = cuts.find((q) => t > q.at - L && t < q.at + L);
  if (!c) return <>{children}</>;
  const x = (t - c.at) / L;
  const k = x < 0 ? -((1 + x) ** 2) : (1 - x) ** 2;
  const b = Math.abs(k) * 46;
  const [dx, dy] = c.dir;
  // the zoom keeps the moving picture past every edge of the screen
  return (
    <div style={{position: 'absolute', inset: 0, transform: `translate(${dx * k * 210}px, ${dy * k * 210}px) scale(${1 + 0.6 * Math.abs(k)})`, filter: 'url(#whip)'}}>
      <svg width={0} height={0} style={{position: 'absolute'}}><filter id="whip" x="0" y="0" width="1" height="1"><feGaussianBlur stdDeviation={`${dx ? b : 0.01} ${dy ? b : 0.01}`} /></filter></svg>
      {children}
    </div>
  );
};
