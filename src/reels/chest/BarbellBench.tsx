import React from 'react';
import type {P2} from '../../mannequin2d/Mannequin2D';

/**
 * Adjustable bench in a barbell rack, in mannequin units (floor y = 0, the bar
 * moves on x = 0). Side view, turned a little toward the feet: whatever is
 * nearer to the viewer sits a little to the right and lower.
 */
export const BenchDefs: React.FC = () => (
  <>
    <radialGradient id="bbFace" cx="0.36" cy="0.24" r="0.95"><stop offset="0" stopColor="#D9E1DD" /><stop offset="0.45" stopColor="#A5B0AA" /><stop offset="1" stopColor="#66716B" /></radialGradient>
    <linearGradient id="bbRim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E6EDE9" /><stop offset="0.3" stopColor="#8E9A94" /><stop offset="1" stopColor="#3C4640" /></linearGradient>
    <linearGradient id="bbPad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7E8A84" /><stop offset="0.16" stopColor="#56615B" /><stop offset="0.72" stopColor="#3C4640" /><stop offset="1" stopColor="#262D29" /></linearGradient>
  </>
);
const DARK = '#0B100D';
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** square steel tube through some points, lit from the upper left */
const Tube: React.FC<{p: P2[]; w: number; far?: boolean}> = ({p, w, far}) => {
  // the light is moved across the tube only, so the ends stay straight
  const z = p[p.length - 1];
  const flat = Math.abs(z.x - p[0].x) > Math.abs(z.y - p[0].y);
  const d = (o: number) => p.map((q, i) => `${i ? 'L' : 'M'}${q.x + (flat ? 0 : o)} ${q.y + (flat ? o : 0)}`).join(' ');
  const [a, b, c] = far ? ['#4B5650', '#69756F', '#828E88'] : ['#6E7A74', '#A3AFA9', '#DCE5E0'];
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={d(0)} stroke={DARK} strokeWidth={w + 3} />
      <path d={d(0)} stroke={a} strokeWidth={w} />
      <path d={d(-w * 0.12)} stroke={b} strokeWidth={w * 0.62} />
      <path d={d(-w * 0.3)} stroke={c} strokeWidth={w * 0.14} />
    </g>
  );
};
const Foot: React.FC<{x: number; w: number}> = ({x, w}) => <rect x={x - w / 2} y={-12} width={w} height={12} rx={4} fill="#262D29" stroke="#98A49E" strokeWidth={1.2} />;
const Knob: React.FC<P2 & {r?: number}> = ({x, y, r = 7}) => <g><circle cx={x} cy={y} r={r} fill="#39433E" stroke={DARK} strokeWidth={1.5} /><circle cx={x - 1.5} cy={y - 1.5} r={r * 0.4} fill="#DCE5E0" /></g>;

/** upright, bent foot, bar hooks */
const Upright: React.FC<{x: number; y?: number; far?: boolean}> = ({x, y = 0, far}) => {
  const hook = (h: number) => <path key={h} d={`M${x + 6} ${h} H${x + 31} V${h - 17}`} fill="none" stroke={far ? '#69756F' : '#C9D3CE'} strokeWidth={8} strokeLinejoin="round" strokeLinecap="round" />;
  return (
    <g transform={`translate(0 ${y})`}>
      <Tube far={far} w={18} p={[{x: x - 92, y: -14}, {x: x + 62, y: -14}]} />
      <Tube far={far} w={23} p={[{x, y: -640}, {x, y: -190}, {x: x - 34, y: -20}]} />
      <g stroke={DARK} strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" fill="none">{[-560, -395].map((h) => <path key={h} d={`M${x + 6} ${h} H${x + 31} V${h - 17}`} />)}</g>
      {[-560, -395].map(hook)}
      {far ? null : [-520, -480, -440, -350, -310, -270].map((h) => <circle key={h} cx={x} cy={h} r={3.6} fill="#1B221E" />)}
      {far ? null : <Knob x={x - 15} y={-225} r={8} />}
    </g>
  );
};
export const Rack: React.FC = () => (
  <g>
    <Upright x={-92} y={-16} far />
    <Tube far w={14} p={[{x: -92, y: -150}, {x: -128, y: -138}]} />
    <Upright x={-128} />
  </g>
);

/** seat and backrest on one frame; at(u, n) = point on the trunk */
export const Bench: React.FC<{k: number; hip: P2; at: (u: number, n: number) => P2}> = ({k, hip, at}) => {
  const BACK = -49;
  const THICK = 32;
  const pad = {fill: 'url(#bbPad)', stroke: DARK, strokeWidth: 1.6};
  const seat = hip.y - BACK + THICK;
  const front = hip.x + 62;
  const hinge = {x: hip.x - 8, y: seat + 14};
  const back = hip.x - lerp(285, 215, k);
  const prop = at(lerp(230, 200, k), BACK - THICK - 5);
  const rung = {x: back + lerp(36, 70, k), y: -34};
  const under = (u: number) => at(u, BACK - THICK - 5);
  return (
    <g>
      {/* strut behind, main rail, front leg */}
      <Tube w={15} p={[rung, prop]} />
      <Tube w={19} p={[{x: back, y: -22}, {x: hip.x - 40, y: -52}, {x: front, y: seat + 12}]} />
      {[0, 1, 2, 3].map((i) => <path key={i} d={`M${back + 34 + i * 19} ${-37 - i * 3} l5 -12 l9 9`} fill="#A3AFA9" stroke={DARK} strokeWidth={1.4} strokeLinejoin="round" />)}
      <Tube w={20} p={[{x: front - 8, y: seat + 4}, {x: front + 10, y: -14}]} />
      <Foot x={back} w={46} />
      <Foot x={front + 12} w={56} />
      <Tube w={13} p={[under(34), under(lerp(320, 300, k))]} />
      <Tube w={13} p={[hinge, {x: front + 14, y: seat + 6}]} />
      <Knob x={hinge.x} y={hinge.y - 4} r={9} />
      <g transform={`translate(${at(0, BACK).x} ${at(0, BACK).y}) rotate(${44 * k})`}>
        <rect x={-368} y={0} width={lerp(362, 350, k)} height={THICK} rx={12} {...pad} />
        <path d={`M-355 2.4 H${lerp(-18, -30, k)}`} stroke="#DCE5E0" strokeWidth={2} opacity={0.7} strokeLinecap="round" />
        <path d={`M-360 ${THICK * 0.62} H${lerp(-12, -24, k)}`} stroke={DARK} strokeWidth={1.4} opacity={0.6} />
      </g>
      <g transform={`translate(${hip.x} ${hip.y}) rotate(${-11 * k})`}>
        <rect x={lerp(-4, -20, k)} y={-BACK} width={lerp(100, 122, k)} height={THICK} rx={12} {...pad} />
        <path d={`M${lerp(10, -6, k)} ${-BACK + 2.4} H${lerp(84, 90, k)}`} stroke="#DCE5E0" strokeWidth={2} opacity={0.7} strokeLinecap="round" />
        <path d={`M${lerp(2, -14, k)} ${-BACK + THICK * 0.62} H${lerp(90, 96, k)}`} stroke={DARK} strokeWidth={1.4} opacity={0.6} />
      </g>
    </g>
  );
};

// ── barbell: the bar runs from the far plate through both fists to the near plate ──
const NEAR = {x: 86, y: 14};
const FAR = {x: -82, y: -14};
const SIDE = 0.56; // width of a plate in this view
const Disc: React.FC<{r: number; deep: number; far?: boolean}> = ({r, deep, far}) => {
  const rx = r * SIDE;
  return (
    <g>
      <path d={`M${-deep} ${-r - deep * 0.16} A${rx} ${r} 0 0 0 ${-deep} ${r - deep * 0.16} L0 ${r} A${rx} ${r} 0 0 0 0 ${-r} Z`} fill="url(#bbRim)" stroke={DARK} strokeWidth={2} strokeLinejoin="round" />
      <ellipse rx={rx} ry={r} fill="url(#bbFace)" stroke={DARK} strokeWidth={1.6} />
      <ellipse rx={rx - 2.5} ry={r - 3.5} fill="none" stroke="#F1F6F3" strokeWidth={2} opacity={0.75} />
      <ellipse rx={rx * 0.82} ry={r * 0.82} fill="none" stroke="#59645E" strokeWidth={4} />
      <ellipse rx={rx * 0.79} ry={r * 0.79} fill="none" stroke="#DCE5E0" strokeWidth={1.4} opacity={0.6} />
      <ellipse rx={rx * 0.4} ry={r * 0.4} fill="#8E9A94" stroke="#4B5650" strokeWidth={2.4} />
      {far ? <ellipse rx={rx} ry={r} fill="#0B1A12" opacity={0.3} /> : null}
    </g>
  );
};
const Bar: React.FC<{a: P2; b: P2; w: number}> = ({a, b, w}) => {
  const d = (o: number) => `M${a.x} ${a.y + o} L${b.x} ${b.y + o}`;
  return (
    <g fill="none">
      <path d={d(0)} stroke={DARK} strokeWidth={w + 3} />
      <path d={d(0)} stroke="#87938D" strokeWidth={w} />
      <path d={d(-w * 0.18)} stroke="#F4F8F6" strokeWidth={w * 0.34} />
    </g>
  );
};
export const BarbellFar: React.FC<{bar: number}> = ({bar}) => (
  <g transform={`translate(0 ${bar})`}>
    <Bar a={FAR} b={{x: FAR.x - 44, y: FAR.y - 7}} w={13} />
    <g transform={`translate(${FAR.x} ${FAR.y})`}><Disc r={72} deep={13} far /></g>
    <Bar a={{x: FAR.x + 3, y: FAR.y}} b={{x: 9, y: 2}} w={9} />
  </g>
);
export const BarbellNear: React.FC<{bar: number}> = ({bar}) => (
  <g transform={`translate(0 ${bar})`}>
    <Bar a={{x: 1, y: 0}} b={NEAR} w={10} />
    <circle cx={1} r={6.4} fill="#87938D" stroke={DARK} strokeWidth={1.4} />
    <ellipse cx={NEAR.x - 4} cy={NEAR.y + 7} rx={48} ry={82} fill="#000" opacity={0.35} filter="url(#soft)" />
    <g transform={`translate(${NEAR.x - 13} ${NEAR.y - 2})`}><Disc r={82} deep={14} /></g>
    <g transform={`translate(${NEAR.x} ${NEAR.y})`}><Disc r={66} deep={11} /></g>
    <Bar a={{x: NEAR.x, y: NEAR.y}} b={{x: NEAR.x + 40, y: NEAR.y + 6.5}} w={14} />
    <ellipse cx={NEAR.x + 40} cy={NEAR.y + 6.5} rx={5} ry={7.6} fill="#DCE5E0" stroke={DARK} strokeWidth={1.4} />
  </g>
);
