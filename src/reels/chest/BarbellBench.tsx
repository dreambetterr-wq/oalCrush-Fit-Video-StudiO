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

/** one side of the rack: straight upright on a long foot, two bar hooks */
const Upright: React.FC<{far?: boolean}> = ({far}) => (
  <g transform={far ? 'translate(-296 -12)' : 'translate(-240 0)'}>
    <Tube far={far} w={16} p={[{x: 0, y: -84}, {x: 52, y: -24}]} />
    <Tube far={far} w={18} p={[{x: far ? -4 : -58, y: -16}, {x: 76, y: -16}]} />
    <Tube far={far} w={23} p={[{x: 0, y: -650}, {x: 0, y: -24}]} />
    <rect x={-13} y={-657} width={26} height={9} rx={3} fill="#262D29" stroke={DARK} strokeWidth={1.4} />
    {[-548, -432].map((h) => (
      <g key={h}>
        <path d={`M6 ${h} H28 V${h - 22}`} fill="none" stroke={DARK} strokeWidth={13} strokeLinejoin="round" strokeLinecap="round" />
        <path d={`M6 ${h} H28 V${h - 22}`} fill="none" stroke={far ? '#69756F' : '#C9D3CE'} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />
        <rect x={-14} y={h - 15} width={28} height={30} rx={4} fill={far ? '#5A665F' : '#8E9A94'} stroke={DARK} strokeWidth={1.5} />
        {far ? null : <circle cy={h} r={4} fill="#262D29" />}
      </g>
    ))}
    {far ? null : [-500, -385, -340, -295, -250, -205].map((h) => <circle key={h} cy={h} r={3.6} fill="#1B221E" />)}
  </g>
);
/** the far side with the beam between both sides: behind the athlete */
export const RackFar: React.FC = () => (
  <g>
    <Upright far />
    <Tube far w={18} p={[{x: -296, y: -119}, {x: -240, y: -107}]} />
  </g>
);
/** the near side: beyond the head, in front of the bench */
export const RackNear: React.FC = () => <Upright />;

/** seat and backrest turn on one pivot above the front leg; at(u, n) = point on the trunk */
export const Bench: React.FC<{k: number; hip: P2; at: (u: number, n: number) => P2}> = ({k, hip, at}) => {
  const BACK = -49;
  const THICK = 32;
  const pad = {fill: 'url(#bbPad)', stroke: DARK, strokeWidth: 1.6};
  const under = (u: number) => at(u, BACK - THICK - 6);
  const seat = (u: number): P2 => { // under the seat, u toward the knees
    const a = (-11 * k * Math.PI) / 180;
    const n = -BACK + THICK + 6;
    return {x: hip.x + u * Math.cos(a) - n * Math.sin(a), y: hip.y + u * Math.sin(a) + n * Math.cos(a)};
  };
  const pivot = {x: hip.x + lerp(2, 12, k), y: seat(0).y + lerp(4, 10, k)};
  const base = {a: hip.x - lerp(262, 218, k), b: hip.x + 74};
  const prop = {x: base.a + lerp(74, 92, k), y: -30};
  const hold = under(lerp(170, 196, k));
  return (
    <g>
      {/* strut from the toothed plate to the backrest */}
      <Tube w={14} p={[prop, hold]} />
      <path d={`M${base.a + 34} -28 ${[0, 1, 2, 3, 4].map((i) => `l4 -15 l12 7 l0 8`).join(' ')} Z`} fill="#8E9A94" stroke={DARK} strokeWidth={1.5} strokeLinejoin="round" />
      {/* base beam, front leg, frame under backrest and seat */}
      <Tube w={18} p={[{x: base.a, y: -22}, {x: base.b, y: -22}]} />
      <Tube w={22} p={[pivot, {x: hip.x + 34, y: -26}]} />
      <Tube w={13} p={[pivot, under(26), under(300)]} />
      <Tube w={13} p={[pivot, seat(26), seat(84)]} />
      <Foot x={base.a} w={44} />
      <Foot x={base.b} w={44} />
      <circle cx={pivot.x} cy={pivot.y} r={15} fill="#8E9A94" stroke={DARK} strokeWidth={1.8} />
      <Knob x={pivot.x} y={pivot.y} r={8} />
      <Knob x={hold.x} y={hold.y} r={7} />
      <g transform={`translate(${at(0, BACK).x} ${at(0, BACK).y}) rotate(${44 * k})`}>
        <rect x={-352} y={0} width={lerp(346, 334, k)} height={THICK} rx={12} {...pad} />
        <path d={`M-339 2.4 H${lerp(-18, -30, k)}`} stroke="#DCE5E0" strokeWidth={2} opacity={0.7} strokeLinecap="round" />
        <path d={`M-344 ${THICK * 0.62} H${lerp(-12, -24, k)}`} stroke={DARK} strokeWidth={1.4} opacity={0.6} />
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
const NEAR = {x: 81, y: 14};
const FAR = {x: -104, y: -19};
/** the far hand on the bar, seen from the near hand */
export const FAR_HAND: P2 = {x: -48, y: -9};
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
const Bar: React.FC<{a: P2; b: P2; w: number; round?: boolean}> = ({a, b, w, round}) => {
  const d = (o: number) => `M${a.x} ${a.y + o} L${b.x} ${b.y + o}`;
  return (
    <g fill="none" strokeLinecap={round ? 'round' : undefined}>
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
    <Bar a={{x: FAR.x + 3, y: FAR.y}} b={FAR_HAND} w={9} />
  </g>
);
/** between both hands: in front of the far fist, behind the near one */
export const BarbellMiddle: React.FC<{bar: number}> = ({bar}) => <g transform={`translate(0 ${bar})`}><Bar a={FAR_HAND} b={{x: 4, y: 0}} w={9.5} /></g>;
export const BarbellNear: React.FC<{bar: number}> = ({bar}) => (
  <g transform={`translate(0 ${bar})`}>
    <Bar a={{x: 6, y: 1}} b={NEAR} w={10} round />
    <ellipse cx={NEAR.x - 4} cy={NEAR.y + 7} rx={48} ry={82} fill="#000" opacity={0.35} filter="url(#soft)" />
    <g transform={`translate(${NEAR.x - 13} ${NEAR.y - 2})`}><Disc r={82} deep={14} /></g>
    <g transform={`translate(${NEAR.x} ${NEAR.y})`}><Disc r={66} deep={11} /></g>
    <Bar a={{x: NEAR.x, y: NEAR.y}} b={{x: NEAR.x + 32, y: NEAR.y + 5.5}} w={14} />
    <ellipse cx={NEAR.x + 32} cy={NEAR.y + 5.5} rx={5} ry={7.6} fill="#DCE5E0" stroke={DARK} strokeWidth={1.4} />
  </g>
);
