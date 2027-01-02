import React from 'react';
import {Mannequin2D, along, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {Fist} from '../curls/flat/Figures';

/**
 * The flat mannequin on a gym leg extension, side view, facing +x. Units
 * around the hip. The thigh never moves, the knee is the pivot.
 * flex: 110 bent .. 0 straight; lean: 0 upright .. 50 leaning back.
 */
export const FLOOR_Y = 232;
const HIP: P2 = {x: 0, y: 0};
const KNEE: P2 = {x: 186, y: 0};
const rad = Math.PI / 180;
const GRIP: P2 = {x: 12, y: 60};
// placed so that the pad meets the back at both ends of the tilt
const HINGE: P2 = {x: -64, y: 30};

export const seatPose = (lean: number, flex: number, breath = 0): Pose2D => {
  const shoulder = along(HIP, 180 + lean, 212);
  const [dx, dy] = [GRIP.x - shoulder.x, GRIP.y - shoulder.y];
  const [U, F] = [138, 140];
  const d = Math.min(U + F - 0.5, Math.hypot(dx, dy));
  const upper = Math.atan2(dx, dy) / rad - Math.acos((U * U + d * d - F * F) / (2 * U * d)) / rad;
  const e = along(shoulder, upper, U);
  const arm = {upper, elbow: Math.atan2(GRIP.x - e.x, GRIP.y - e.y) / rad - upper};
  const shin = 90 - flex;
  const leg = {thigh: 90, shin, foot: -shin + 3};
  return {lean: -lean, hip: HIP, nearLeg: leg, farLeg: leg, nearArm: arm, farArm: arm, head: -6 + breath * 0.5};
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
    <linearGradient id="lxPadY" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#A3AFA9" /><stop offset="0.1" stopColor="#737F78" /><stop offset="0.5" stopColor="#4A544F" /><stop offset="1" stopColor="#1C221F" /></linearGradient>
    <linearGradient id="lxPadX"><stop offset="0" stopColor="#262D2A" /><stop offset="0.5" stopColor="#48524D" /><stop offset="0.86" stopColor="#5D6862" /><stop offset="1" stopColor="#99A59F" /></linearGradient>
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

// ── the machine ─────────────────────────────────────────────────────────
const T = -230; // weight stack, on the far side
const TOP = -464;
const CAM = 30;
const PLATES = 14;
const Tower: React.FC<{lift: number}> = ({lift}) => {
  const y = (k: number) => 184 - 17 * k - (k > 6 ? lift : 0);
  const turn = (lift / 13) / rad;
  // stack, over the two top wheels, down, along the floor, up to the pivot
  const cable = `M${T} ${y(PLATES - 1) - 24} V${TOP + 24} A13 13 0 0 1 ${T + 13} ${TOP + 11} H${T + 62} A13 13 0 0 1 ${T + 75} ${TOP + 24} V172 A15 15 0 0 0 ${T + 90} 187 H${KNEE.x - CAM - 15} A15 15 0 0 0 ${KNEE.x - CAM} 172 V0`;
  return (
    <g>
      <rect x={T - 52} y={TOP + 14} width={104} height={660} fill="#050807" opacity={0.8} />
      {[-27, 27].map((x) => <rect key={x} x={T + x - 4} y={TOP + 14} width={8} height={660} fill="url(#lxRod)" />)}
      {Array.from({length: PLATES}, (_, k) => (
        <g key={k} transform={`translate(${T} ${y(k)})`}>
          <rect x={-44} width={88} height={15.5} rx={2.5} fill="url(#lxPlate)" />
          <rect x={-44} width={88} height={15.5} rx={2.5} fill="url(#lxPlateX)" />
          <rect x={-42} y={0.6} width={84} height={1.6} rx={0.7} fill="#D5DFDA" opacity={0.8} />
          <circle cy={8} r={3} fill="#040605" />
        </g>
      ))}
      <g transform={`translate(${T} ${y(PLATES - 1) - 12})`}>
        <rect x={-45} width={90} height={11} rx={3} fill="url(#lxSheet)" />
        <rect x={-6} y={-16} width={12} height={17} rx={2} fill="url(#lxRod)" />
      </g>
      <g transform={`translate(${T} ${y(7) + 8})`}><circle r={6} fill="#000" opacity={0.6} /><circle r={5.4} fill="url(#lxRim)" /><circle r={2.2} fill="#2B332F" /></g>
      <path d={cable} fill="none" stroke="#000" strokeWidth={7} opacity={0.5} transform="translate(2 3)" />
      <path d={cable} fill="none" stroke="#8F9C95" strokeWidth={4.6} />
      <path d={cable} fill="none" stroke="#E4EDE8" strokeWidth={1.7} transform="translate(-0.6 -0.6)" />
      <path d={cable} fill="none" stroke="#39433E" strokeWidth={4.6} strokeOpacity={0.6} strokeDasharray="2 6" strokeDashoffset={lift} />
      <Tube a={{x: T - 56, y: TOP + 6}} b={{x: T - 56, y: 210}} w={20} />
      <Tube a={{x: T + 56, y: TOP + 6}} b={{x: T + 56, y: 210}} w={20} />
      <rect x={T - 66} y={TOP - 6} width={154} height={22} rx={5} fill="url(#lxSheet)" />
      <path d={`M${T - 60} ${TOP - 3.6} H${T + 82}`} stroke="#fff" strokeWidth={2} opacity={0.75} strokeLinecap="round" />
      <Wheel x={T + 13} y={TOP + 24} r={13} turn={turn} />
      <Wheel x={T + 62} y={TOP + 24} r={13} turn={turn} />
    </g>
  );
};

/** plain flat pad seen from the side; along = true for the seat */
const Pad: React.FC<{x: number; y: number; w: number; h: number; lying?: boolean}> = ({x, y, w, h, lying}) => (
  <g>
    <rect x={x + 3} y={y + 5} width={w} height={h} rx={10} fill="#000" opacity={0.45} />
    <rect x={x} y={y} width={w} height={h} rx={10} fill={`url(#${lying ? 'lxPadY' : 'lxPadX'})`} />
    {lying
      ? <path d={`M${x + 8} ${y + h * 0.5} H${x + w - 8}`} stroke="#0B0F0D" strokeWidth={2} opacity={0.8} />
      : <path d={`M${x + w * 0.45} ${y + 8} V${y + h - 8}`} stroke="#0B0F0D" strokeWidth={2} opacity={0.8} />}
  </g>
);

const Frame: React.FC<{lean: number; flex: number}> = ({lean, flex}) => {
  const lift = CAM * 110 * rad * (1 - flex / 110) * 1.6;
  const shin = 90 - flex;
  const roller = along(KNEE, shin, 142, 50);
  return (
    <g>
      <Tower lift={lift} />
      {/* one frame, flat on the floor */}
      <Tube a={{x: -40, y: 118}} b={{x: -40, y: 205}} w={30} />
      <Tube a={{x: 128, y: 205}} b={{x: KNEE.x, y: 6}} w={34} />
      <Tube a={{x: -84, y: 113}} b={{x: 150, y: 101}} w={26} />
      <Tube a={{x: T - 66, y: 212}} b={{x: 262, y: 212}} w={28} />
      {[T - 66, 222].map((x) => <rect key={x} x={x} y={223} width={44} height={9} rx={3} fill="#0B0F0D" stroke="#5C6962" strokeOpacity={0.5} strokeWidth={1} />)}
      {[T - 56, T + 56, -40, 132].map((x) => <Bolt key={x} x={x} y={212} r={4.5} />)}
      {/* bracket of the hinge, backrest on its steel bar */}
      <Tube a={{x: HINGE.x - 4, y: HINGE.y}} b={{x: HINGE.x - 4, y: 122}} w={24} />
      <g transform={`rotate(${-lean} ${HINGE.x} ${HINGE.y})`}>
        <Tube a={{x: -96, y: -166}} b={{x: -94, y: 30}} w={17} />
        <rect x={-102} y={20} width={46} height={22} rx={6} fill="url(#lxSheet)" />
        <Pad x={-88} y={-194} w={50} h={210} />
      </g>
      <g transform="rotate(-3 0 60)"><rect x={-48} y={87} width={200} height={9} rx={3} fill="url(#lxSheet)" /><Pad x={-56} y={40} w={216} h={48} lying /></g>
      {/* round pivot at the knee, lever that turns with the shin */}
      <circle cx={KNEE.x + 3} cy={KNEE.y + 5} r={50} fill="#000" opacity={0.5} />
      <Tube a={along(KNEE, shin, 0, 14)} b={roller} w={30} />
      <circle cx={KNEE.x} cy={KNEE.y} r={49} fill="url(#lxSheet)" />
      <circle cx={KNEE.x} cy={KNEE.y} r={47} fill="none" stroke="url(#lxRim)" strokeWidth={4.5} />
      <g transform={`rotate(${flex} ${KNEE.x} ${KNEE.y})`}>{[0, 60, 120, 180, 240, 300].map((d) => <Bolt key={d} x={KNEE.x + 39 * Math.cos(d * rad)} y={KNEE.y + 39 * Math.sin(d * rad)} r={3.8} />)}</g>
    </g>
  );
};
/** thick roller on the front of the lower shin */
const Roller: React.FC<{flex: number}> = ({flex}) => {
  const p = along(KNEE, 90 - flex, 142, 50);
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
    <Tube a={{x: 46, y: 64}} b={{x: 46, y: 112}} w={13} />
    <rect x={-26} y={51} width={84} height={19} rx={9} fill="#000" opacity={0.45} transform="translate(2 4)" />
    <rect x={-26} y={51} width={84} height={19} rx={9} fill="url(#lxGrip)" />
    {Array.from({length: 11}, (_, k) => <path key={k} d={`M${-16 + k * 6} 52.5 V68.5`} stroke="#000" strokeOpacity={0.55} strokeWidth={1.6} />)}
    <path d="M-18 54.5 H50" stroke="#D8E2DC" strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
  </g>
);

export const LegExtension: React.FC<{lean: number; flex: number; breath?: number}> = ({lean, flex, breath = 0}) => {
  const pose = seatPose(lean, flex, breath);
  const j = solve(pose);
  return (
    <g>
      <Frame lean={lean} flex={flex} />
      <Mannequin2D
        pose={pose}
        activation={0}
        muscle={<g />}
        roundAnkles
        whiteFarArm
        farShift={{x: 0, y: 0}}
        neck="M-25 -26 C-22 0 -21 16 -12 52 L22 52 C19 20 24 -4 34 -22 Z"
        hands={{near: <Fist p={j.near.wrist} deg={j.near.foreDeg} />, far: <g />}}
        held={<><circle cx={HINGE.x + 2} cy={HINGE.y + 3} r={17} fill="#000" opacity={0.45} /><Bolt x={HINGE.x} y={HINGE.y} r={15} /><Handle /></>}
      />
      <Roller flex={flex} />
    </g>
  );
};
