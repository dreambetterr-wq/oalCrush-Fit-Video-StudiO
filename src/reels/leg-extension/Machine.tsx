import React from 'react';
import {staticFile} from 'remotion';
import {Mannequin2D, along, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {lerp} from '../../mannequin2d/solid';
import {Fist} from '../curls/flat/Figures';
import art from './art.json';

/**
 * The flat mannequin on a gym leg extension, side view, facing +x. Everything
 * is in units around the hip (floor = FLOOR_Y). i = 0 upright, 1 leaning back.
 * The thigh never moves; the knee is the pivot. flex: 110 bent .. 0 straight.
 * Pads, muscles and bones are painted by scripts/build-leg-extension-art.py.
 */
export const LEANS = [0, -50];
export const FLOOR_Y = 232;
const HIP: P2 = {x: 0, y: 0};
const KNEE: P2 = {x: 186, y: 0};
const rad = Math.PI / 180;
const GRIP: P2 = {x: -8, y: 62};
/** a point of the back (front, up from the hip) on the screen */
const back = (i: number, f: number, u: number): P2 => {
  const a = LEANS[i] * rad;
  return {x: f * Math.cos(a) + u * Math.sin(a), y: f * Math.sin(a) - u * Math.cos(a)};
};

export const seatPose = (i: number, flex: number, breath = 0): Pose2D => {
  const lean = LEANS[i];
  const shoulder = along(HIP, 180 - lean, 212);
  const [dx, dy] = [GRIP.x - shoulder.x, GRIP.y - shoulder.y];
  const [U, F] = [138, 140];
  const d = Math.min(U + F - 0.5, Math.hypot(dx, dy));
  const upper = Math.atan2(dx, dy) / rad - Math.acos((U * U + d * d - F * F) / (2 * U * d)) / rad;
  const e = along(shoulder, upper, U);
  const arm = {upper, elbow: Math.atan2(GRIP.x - e.x, GRIP.y - e.y) / rad - upper};
  const shin = 90 - flex;
  const leg = {thigh: 90, shin, foot: -shin + 12};
  return {lean, hip: HIP, nearLeg: leg, farLeg: leg, nearArm: arm, farArm: arm, head: -6 + breath * 0.5};
};

// ── steel ───────────────────────────────────────────────────────────────
export const MachineDefs: React.FC = () => (
  <>
    {/* round tube, lit from one side */}
    <linearGradient id="lxTube"><stop offset="0" stopColor="#39423D" /><stop offset="0.07" stopColor="#C9D4CE" /><stop offset="0.16" stopColor="#F1F6F3" /><stop offset="0.28" stopColor="#8C9992" /><stop offset="0.55" stopColor="#4B5650" /><stop offset="0.82" stopColor="#1F2622" /><stop offset="0.94" stopColor="#3C5447" /><stop offset="1" stopColor="#101512" /></linearGradient>
    <linearGradient id="lxDarkTube"><stop offset="0" stopColor="#1A201D" /><stop offset="0.08" stopColor="#7F8C85" /><stop offset="0.18" stopColor="#4C5751" /><stop offset="0.5" stopColor="#29312D" /><stop offset="0.85" stopColor="#111613" /><stop offset="0.95" stopColor="#274335" /><stop offset="1" stopColor="#090C0A" /></linearGradient>
    <linearGradient id="lxRod"><stop offset="0" stopColor="#4A544F" /><stop offset="0.3" stopColor="#FFFFFF" /><stop offset="0.6" stopColor="#8E9A94" /><stop offset="1" stopColor="#2A322E" /></linearGradient>
    <linearGradient id="lxPlate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8A9690" /><stop offset="0.14" stopColor="#4A544F" /><stop offset="0.6" stopColor="#2B322F" /><stop offset="1" stopColor="#0E1210" /></linearGradient>
    <linearGradient id="lxPlateX"><stop offset="0" stopColor="#000" stopOpacity="0.5" /><stop offset="0.2" stopColor="#fff" stopOpacity="0.16" /><stop offset="0.5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.55" /></linearGradient>
    <linearGradient id="lxSheet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#CBD5D0" /><stop offset="0.3" stopColor="#7C8982" /><stop offset="0.55" stopColor="#A7B3AC" /><stop offset="1" stopColor="#3B4540" /></linearGradient>
    <linearGradient id="lxRim" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.35" stopColor="#94A19A" /><stop offset="0.7" stopColor="#3A443F" /><stop offset="1" stopColor="#7C9486" /></linearGradient>
    <radialGradient id="lxFoam" cx="0.36" cy="0.26" r="0.85"><stop offset="0" stopColor="#8D9A93" /><stop offset="0.25" stopColor="#4A544F" /><stop offset="0.65" stopColor="#202724" /><stop offset="1" stopColor="#090C0A" /></radialGradient>
    <linearGradient id="lxGrip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6E7A74" /><stop offset="0.25" stopColor="#353E39" /><stop offset="1" stopColor="#0C100E" /></linearGradient>
    <linearGradient id="lxBaseG" gradientUnits="userSpaceOnUse" x1="0" y1="120" x2="0" y2="196"><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
    <mask id="lxBase" maskUnits="userSpaceOnUse" x="-600" y="-500" width="1300" height="900"><rect x={-600} y={-500} width={1300} height={900} fill="url(#lxBaseG)" /></mask>
    <linearGradient id="lxTopG"><stop offset="0" stopColor="#fff" /><stop offset="0.45" stopColor="#fff" /><stop offset="0.72" stopColor="#000" /></linearGradient>
    <mask id="lxTop" maskUnits="userSpaceOnUse" x="-40" y="-90" width="280" height="130"><rect x={-40} y={-90} width={280} height={130} fill="url(#lxTopG)" /></mask>
  </>
);
const Tube: React.FC<{a: P2; b: P2; w: number; dark?: boolean}> = ({a, b, w, dark}) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const t = Math.atan2(b.x - a.x, b.y - a.y);
  // the bright side of the tube looks up and to the left
  const flip = -Math.cos(t) * -0.45 + Math.sin(t) * -0.9 < 0 ? -1 : 1;
  return (
    <g transform={`translate(${a.x} ${a.y}) rotate(${-t / rad}) scale(${flip} 1)`}>
      <rect x={-w / 2 + 3} y={2} width={w + 5} height={len + 3} rx={4} fill="#000" opacity={0.4} />
      <rect x={-w / 2} width={w} height={len} rx={3} fill={`url(#${dark ? 'lxDarkTube' : 'lxTube'})`} />
    </g>
  );
};
const Bolt: React.FC<{x: number; y: number; r?: number}> = ({x, y, r = 5}) => (
  <g transform={`translate(${x} ${y})`}><circle cx={0.8} cy={1.6} r={r + 1} fill="#000" opacity={0.5} /><circle r={r} fill="url(#lxRim)" /><circle r={r * 0.62} fill="#6D7973" /><circle r={r * 0.3} fill="#1A201D" /></g>
);
const Wheel: React.FC<{x: number; y: number; r: number; turn: number}> = ({x, y, r, turn}) => (
  <g transform={`translate(${x} ${y})`}>
    <circle cx={2} cy={3} r={r} fill="#000" opacity={0.5} />
    <circle r={r} fill="#171C19" /><circle r={r - 1.5} fill="none" stroke="url(#lxRim)" strokeWidth={3} />
    <g transform={`rotate(${turn})`}>{[0, 72, 144, 216, 288].map((d) => <circle key={d} cx={Math.cos(d * rad) * r * 0.55} cy={Math.sin(d * rad) * r * 0.55} r={r * 0.17} fill="#050706" />)}</g>
    <circle r={r * 0.28} fill="url(#lxRim)" />
  </g>
);
const Art: React.FC<{name: keyof typeof art.boxes}> = ({name}) => {
  const [x0, y0, x1, y1] = art.boxes[name];
  return <image href={staticFile(`textures/legext/${name}.webp`)} x={x0} y={y0} width={x1 - x0} height={y1 - y0} preserveAspectRatio="none" />;
};

// ── the machine ─────────────────────────────────────────────────────────
const T = -336; // weight tower
const TOP = -196;
const CAM = 21;
const Tower: React.FC<{lift: number; travel: number}> = ({lift, travel}) => {
  const n = 13;
  const y = (k: number) => 188 - 17 * k - (k > 5 ? lift : 0);
  const turn = (travel / 15) / rad;
  // stack, over two wheels, down, along the floor, up to the wheel on the pivot
  const cable = `M${T} ${y(n - 1) - 24} V-182 A15 15 0 0 1 ${T + 15} -197 H${T + 61} A15 15 0 0 1 ${T + 76} -182 V176 A15 15 0 0 0 ${T + 91} 191 H${KNEE.x - CAM - 15} A15 15 0 0 0 ${KNEE.x - CAM} 176 V0`;
  return (
    <g>
      <rect x={T - 54} y={TOP + 14} width={108} height={392} fill="#050807" />
      <rect x={T - 54} y={TOP + 14} width={108} height={392} fill="url(#lxPlateX)" opacity={0.5} />
      {[-27, 27].map((x) => <rect key={x} x={T + x - 4} y={TOP + 14} width={8} height={392} fill="url(#lxRod)" />)}
      {Array.from({length: n}, (_, k) => (
        <g key={k} transform={`translate(${T} ${y(k)})`}>
          <rect x={-45} y={0} width={90} height={15.5} rx={2.5} fill="url(#lxPlate)" />
          <rect x={-45} y={0} width={90} height={15.5} rx={2.5} fill="url(#lxPlateX)" />
          <rect x={-43} y={0.6} width={86} height={1.5} rx={0.7} fill="#D5DFDA" opacity={0.75} />
          <circle cy={8} r={3} fill="#040605" />
        </g>
      ))}
      {/* head plate with its stem, selector pin */}
      <g transform={`translate(${T} ${y(n - 1) - 12})`}>
        <rect x={-46} width={92} height={11} rx={3} fill="url(#lxSheet)" />
        {[-27, 27].map((x) => <rect key={x} x={x - 8} y={-9} width={16} height={10} rx={2} fill="url(#lxTube)" />)}
        <rect x={-6} y={-16} width={12} height={17} rx={2} fill="url(#lxRod)" />
      </g>
      <g transform={`translate(${T} ${y(6) + 8})`}><circle r={6} fill="#000" opacity={0.6} /><circle r={5} fill="url(#lxRim)" /><circle r={2.2} fill="#2B332F" /></g>
      <path d={cable} fill="none" stroke="#000" strokeWidth={6} opacity={0.45} transform="translate(2.5 3)" />
      <path d={cable} fill="none" stroke="#1B211E" strokeWidth={5.6} />
      <path d={cable} fill="none" stroke="#8F9C95" strokeWidth={4} />
      <path d={cable} fill="none" stroke="#DCE6E0" strokeWidth={1.5} transform="translate(-0.6 -0.6)" />
      <path d={cable} fill="none" stroke="#39433E" strokeWidth={4} strokeOpacity={0.55} strokeDasharray="1.6 5" strokeDashoffset={travel} />
      <Tube a={{x: T - 60, y: TOP + 8}} b={{x: T - 60, y: 214}} w={20} />
      <Tube a={{x: T + 60, y: TOP + 8}} b={{x: T + 60, y: 214}} w={20} />
      <Wheel x={T + 15} y={-182} r={15} turn={turn} />
      <Wheel x={T + 61} y={-182} r={15} turn={turn} />
      {/* head of the tower: bracket that carries the wheels */}
      <path d={`M${T - 72} ${TOP + 22} V${TOP + 4} Q${T - 72} ${TOP - 6} ${T - 62} ${TOP - 6} H${T + 76} Q${T + 86} ${TOP - 6} ${T + 86} ${TOP + 4} V${TOP + 8} H${T - 10} L${T - 24} ${TOP + 22} Z`} fill="url(#lxSheet)" />
      <path d={`M${T - 66} ${TOP - 3.5} H${T + 78}`} stroke="#fff" strokeWidth={2} opacity={0.75} strokeLinecap="round" />
      {[T - 60, T + 78].map((x) => <Bolt key={x} x={x} y={TOP + 3} r={3.6} />)}
    </g>
  );
};

const Frame: React.FC<{i: number; flex: number}> = ({i, flex}) => {
  const k = 1 - flex / 110;
  const travel = CAM * 110 * rad * k * 1.55;
  const shin = 90 - flex;
  const hinge: P2 = {x: -72, y: 84};
  const arm = along(KNEE, shin, 158, 30);
  const sector = (d: number, r: number): P2 => ({x: hinge.x - Math.cos(d * rad) * r, y: hinge.y - Math.sin(d * rad) * r});
  const A = sector(-4, 80), B = sector(98, 80);
  const strut = i ? 34 : 84;
  return (
    <g>
      <Tower lift={travel} travel={travel} />
      {/* base: long beam, cross feet on rubber */}
      <Tube a={{x: T - 66, y: 209}} b={{x: 146, y: 209}} w={28} />
      {[[T - 72, 100], [-62, 0], [66, 104]].filter((q) => q[1]).map(([x, w]) => (
        <g key={x}>
          <rect x={x} y={205} width={w} height={20} rx={4} fill="url(#lxSheet)" /><rect x={x + 3} y={206} width={w - 6} height={2} rx={1} fill="#fff" opacity={0.7} />
          <rect x={x - 3} y={223} width={w + 6} height={9} rx={3} fill="#0B0F0D" /><rect x={x - 1} y={223.5} width={w + 2} height={1.6} fill="#5C6962" opacity={0.7} />
          <Bolt x={x + 13} y={215} r={4} /><Bolt x={x + w - 13} y={215} r={4} />
        </g>
      ))}
      {/* column, rear brace, seat rail, arm that carries the pivot */}
      <Tube a={{x: -150, y: 198}} b={{x: -52, y: 112}} w={24} dark />
      <Tube a={{x: 20, y: 110}} b={{x: 20, y: 198}} w={42} />
      <Tube a={{x: -90, y: 110}} b={{x: 132, y: 110}} w={27} />
      <Tube a={{x: 112, y: 112}} b={{x: KNEE.x - 4, y: 8}} w={34} />
      <path d="M-6 122 H46 L42 150 Q20 158 -2 150 Z" fill="url(#lxSheet)" /><Bolt x={7} y={135} /><Bolt x={33} y={135} />
      <path d="M88 96 H130 L146 84 L152 100 L128 126 H96 Z" fill="url(#lxSheet)" /><Bolt x={106} y={111} /><Bolt x={132} y={104} />
      {/* backrest: turns on the hinge, held by a pin in the sector plate */}
      <path d={`M${hinge.x + 14} ${hinge.y + 10} L${A.x} ${A.y + 6} A84 84 0 0 1 ${B.x} ${B.y} L${hinge.x + 18} ${hinge.y - 8} Z`} fill="#000" opacity={0.45} transform="translate(3 5)" />
      <path d={`M${hinge.x + 14} ${hinge.y + 10} L${A.x} ${A.y + 6} A84 84 0 0 1 ${B.x} ${B.y} L${hinge.x + 18} ${hinge.y - 8} Z`} fill="url(#lxSheet)" stroke="#E9F0EC" strokeOpacity={0.55} strokeWidth={1.4} />
      <Tube a={hinge} b={back(i, -108, i ? 70 : 20)} w={26} />
      <Tube a={back(i, -109, i ? 40 : -4)} b={back(i, -109, 330)} w={22} />
      <Tube a={back(i, -104, 322)} b={back(i, -72, 322)} w={14} />
      {[6, 24, 42, 60, 78, 94].map((d) => { const p = sector(d, 69); return <circle key={d} cx={p.x} cy={p.y} r={4.2} fill="#0A0E0C" stroke="#E9F0EC" strokeOpacity={0.5} strokeWidth={1} />; })}
      <Bolt {...sector(strut - (i ? -8 : 6), 69)} r={7} />
      <Art name={i ? 'head-1' : 'head-0'} />
      <Art name={i ? 'back-1' : 'back-0'} />
      <Art name="seat" />
      <circle cx={hinge.x + 2} cy={hinge.y + 3} r={19} fill="#000" opacity={0.5} />
      <circle {...{cx: hinge.x, cy: hinge.y}} r={18} fill="url(#lxSheet)" /><circle cx={hinge.x} cy={hinge.y} r={16} fill="none" stroke="url(#lxRim)" strokeWidth={3} /><Bolt x={hinge.x} y={hinge.y} r={8} />
      {/* pivot at the knee and the lever that turns with the shin */}
      <circle cx={KNEE.x + 3} cy={KNEE.y + 5} r={54} fill="#000" opacity={0.5} />
      <Tube a={along(KNEE, shin, 0, 28)} b={arm} w={32} />
      <circle cx={KNEE.x} cy={KNEE.y} r={53} fill="url(#lxSheet)" />
      <circle cx={KNEE.x} cy={KNEE.y} r={51} fill="none" stroke="url(#lxRim)" strokeWidth={4.5} />
      <circle cx={KNEE.x} cy={KNEE.y} r={37} fill="#1B211E" stroke="#0A0E0C" strokeWidth={2} />
      <g transform={`rotate(${flex} ${KNEE.x} ${KNEE.y})`}>{[0, 45, 90, 135, 180, 225, 270, 315].map((d) => <Bolt key={d} x={KNEE.x + 43.5 * Math.cos(d * rad)} y={KNEE.y + 43.5 * Math.sin(d * rad)} r={3.6} />)}</g>
    </g>
  );
};
/** thick roller on the front of the lower shin, on its axle */
const Roller: React.FC<{flex: number}> = ({flex}) => {
  const p = along(KNEE, 90 - flex, 140, 45);
  return (
    <g transform={`translate(${p.x} ${p.y})`}>
      <circle cx={3} cy={5} r={30} fill="#000" opacity={0.45} />
      <circle r={30} fill="url(#lxFoam)" />
      <circle r={28.6} fill="none" stroke="#B5C1BA" strokeOpacity={0.35} strokeWidth={1.4} />
      <circle r={22} fill="none" stroke="#050706" strokeWidth={2} /><circle r={23.4} fill="none" stroke="#98A59E" strokeOpacity={0.6} strokeWidth={1} strokeDasharray="4 3" />
      <circle r={12} fill="url(#lxSheet)" /><circle r={11} fill="none" stroke="url(#lxRim)" strokeWidth={2.4} /><circle r={4.5} fill="#151A17" />
    </g>
  );
};
const Handle: React.FC = () => (
  <g>
    <Tube a={{x: 34, y: 66}} b={{x: 34, y: 116}} w={13} />
    <rect x={-41} y={55} width={88} height={20} rx={9} fill="#000" opacity={0.45} transform="translate(2 4)" />
    <rect x={-42} y={53} width={88} height={19} rx={9} fill="url(#lxGrip)" />
    {Array.from({length: 12}, (_, k) => <path key={k} d={`M${-32 + k * 6} 54.5 V70.5`} stroke="#000" strokeOpacity={0.55} strokeWidth={1.6} />)}
    <path d="M-34 56.5 H38" stroke="#D8E2DC" strokeWidth={1.6} strokeLinecap="round" opacity={0.5} />
    <rect x={38} y={51} width={11} height={23} rx={4} fill="url(#lxSheet)" />
  </g>
);

// ── muscles and bones ───────────────────────────────────────────────────
type Sheet = 'rf' | 'vl';
const Cell: React.FC<{s: Sheet; glow: boolean; k: number; o?: number}> = ({s, glow, k, o = 1}) => {
  const {box: [x0, y0, x1, y1], cols, rows} = art.sheets[s];
  const [w, h] = [x1 - x0, y1 - y0];
  return (
    <svg x={x0} y={y0} width={w} height={h} viewBox={`${(k % cols) * w} ${Math.floor(k / cols) * h} ${w} ${h}`} opacity={o}>
      <image href={staticFile(`textures/legext/${s}${glow ? '-glow' : ''}.webp`)} width={cols * w} height={rows * h} preserveAspectRatio="none" />
    </svg>
  );
};
const frameOf = (flex: number) => { const f = Math.min(art.n - 1.001, Math.max(0, (flex / art.flex) * (art.n - 1))); return {n: Math.floor(f), k: f - Math.floor(f)}; };
const Muscle: React.FC<{s: Sheet; i: number; flex: number; pulse: number; glow?: boolean; /** extra light on the half near the hip */ top?: number}> = ({s, i, flex, pulse, glow = false, top = 0}) => {
  const {n, k} = frameOf(flex);
  const at = (s === 'rf' ? i * art.n : 0) + n;
  const pic = <><Cell s={s} glow={glow} k={at} />{k > 0.02 ? <Cell s={s} glow={glow} k={at + 1} o={k} /> : null}</>;
  return (
    <g>
      <g style={{filter: `brightness(${(1 + 0.16 * pulse - 0.2 * top).toFixed(3)})`}}>{pic}</g>
      {top > 0 ? <g mask="url(#lxTop)" opacity={top} style={{filter: `brightness(${(1.12 + 0.2 * pulse).toFixed(3)}) saturate(1.1)`}}>{pic}</g> : null}
    </g>
  );
};
/** ends of the rectus femoris on the two bones */
export const endsAt = (i: number, flex: number) => {
  const {n, k} = frameOf(flex);
  const [a, b] = [art.ends[i][n], art.ends[i][n + 1]];
  const mix = (p: number[], q: number[]): P2 => ({x: lerp(p[0], q[0], k), y: lerp(p[1], q[1], k)});
  return {o: mix(a.o, b.o), e: mix(a.e, b.e), knee: [0, 1, 2].map((m) => lerp(art.knee[n][m], art.knee[n + 1][m], k))};
};
const Bones: React.FC<{i: number; flex: number; k: number; line: number; pulse: number; solid?: number}> = ({i, flex, k, line, pulse, solid}) => {
  const {o, e, knee} = endsAt(i, flex);
  const len = Math.hypot(e.x - o.x, e.y - o.y);
  const n = {x: (e.y - o.y) / len, y: -(e.x - o.x) / len};
  const off = 46;
  const [a, b] = [{x: o.x + n.x * off, y: o.y + n.y * off}, {x: e.x + n.x * off, y: e.y + n.y * off}];
  const to = {x: lerp(a.x, b.x, line), y: lerp(a.y, b.y, line)};
  const tick = (p: P2, r = 7) => `M${p.x - n.x * r} ${p.y - n.y * r}L${p.x + n.x * r} ${p.y + n.y * r}`;
  const shape = `M${a.x} ${a.y}L${to.x} ${to.y}${tick(a)}${line > 0.98 ? tick(b) : ''}`;
  return (
    <g opacity={k}>
      {solid === undefined ? <Art name="femur" /> : null}
      <g opacity={solid}><Art name={i ? 'pelvis-1' : 'pelvis-0'} /></g>
      {solid !== undefined ? null : <Muscle s="rf" i={i} flex={flex} pulse={pulse} />}
      {solid === undefined ? <g transform={`translate(${knee[0]} ${knee[1]}) rotate(${knee[2]})`}><Art name="patella" /></g> : null}
      {line > 0.001 ? (
        <>
          <path d={shape} stroke="#050B08" strokeOpacity={0.75} strokeWidth={6} strokeLinecap="round" fill="none" />
          <path d={shape} stroke={i ? '#B5FF3A' : '#E6EEEA'} strokeWidth={2.2} strokeLinecap="round" fill="none" />
        </>
      ) : null}
    </g>
  );
};

export type Show = {dim: number; vl: number; rf: number; xray: number; line: number; pulse: number; /** hides the lower part of the frame */ noBase: boolean; /** muscle, femur and kneecap are drawn by the 3D view; value = what is left of the pelvis */ solid?: number};
export const LegExtension: React.FC<{i: number; flex: number; breath?: number} & Show> = ({i, flex, breath = 0, dim, vl, rf, xray, line, pulse, noBase, solid}) => {
  const pose = seatPose(i, flex, breath);
  const j = solve(pose);
  const light = (b: number) => ({filter: `brightness(${(0.999 * b * (1 - 0.7 * dim)).toFixed(3)})`});
  return (
    <g>
      <g style={light(1 - 0.72 * xray)}><g mask={noBase ? 'url(#lxBase)' : undefined}><Frame i={i} flex={flex} /></g></g>
      <g style={light(1 - 0.70 * xray)}>
        <Mannequin2D
          pose={pose}
          activation={0}
          muscle={<g />}
          roundAnkles
          whiteFarArm
          farShift={{x: 0, y: 0}}
          neck="M-25 -26 C-22 0 -21 16 -12 52 L22 52 C19 20 24 -4 34 -22 Z"
          hands={{near: <Fist p={j.near.wrist} deg={j.near.foreDeg} />, far: <g />}}
          quads={{far: null, near: (
            <g transform="rotate(90)">
              {vl > 0.01 ? <g opacity={vl}><Muscle s="vl" i={i} flex={flex} pulse={pulse} glow /></g> : null}
              {rf > 0.01 ? <g opacity={rf} transform="translate(0 8)"><Muscle s="rf" i={i} flex={flex} pulse={pulse} glow top={1} /></g> : null}
            </g>
          )}}
          held={<Handle />}
        />
        <Roller flex={flex} />
      </g>
      {xray > 0.01 ? <Bones i={i} flex={flex} k={xray} line={line} pulse={pulse} solid={solid} /> : null}
    </g>
  );
};
