import React from 'react';
import type {P2} from '../../mannequin2d/Mannequin2D';

/**
 * Smith machine and bench in mannequin units (floor y = 0, the bar slides on
 * the rail at x = 0). Side view, turned a little: the other side of the frame
 * stands to the right and is joined by the thick top beam. Few, thick shapes,
 * so that it still reads when three of them stand side by side.
 */
export const MachineDefs: React.FC = () => (
  <>
    <linearGradient id="mcPad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3A403D" /><stop offset="0.4" stopColor="#1C201E" /><stop offset="1" stopColor="#0B0D0C" /></linearGradient>
    <linearGradient id="mcRail"><stop offset="0" stopColor="#8D989E" /><stop offset="0.25" stopColor="#FFFFFF" /><stop offset="0.55" stopColor="#E4EBEE" /><stop offset="1" stopColor="#87939A" /></linearGradient>
    <linearGradient id="mcBlock"><stop offset="0" stopColor="#FFFFFF" /><stop offset="0.2" stopColor="#D3DBD7" /><stop offset="1" stopColor="#8F9B95" /></linearGradient>
    <radialGradient id="mcPlate" cx="0.36" cy="0.26" r="0.95"><stop offset="0" stopColor="#4A514D" /><stop offset="0.5" stopColor="#272C29" /><stop offset="1" stopColor="#121513" /></radialGradient>
  </>
);
const DARK = '#080B09';
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** thick steel beam along a path, bright rim on the upper left */
const Beam: React.FC<{d: string; w: number; far?: boolean; across?: 'x' | 'y'}> = ({d, w, far, across = 'x'}) => {
  const [shade, body, rim] = far ? ['#414B46', '#65716B', '#98A49E'] : ['#75817B', '#AAB5B0', '#F4F8F6'];
  const move = (o: number) => (across === 'x' ? `translate(${o} 0)` : `translate(0 ${o})`);
  return (
    <g fill="none" strokeLinejoin="round">
      <path d={d} stroke={DARK} strokeWidth={w + 5} />
      <path d={d} stroke={shade} strokeWidth={w} />
      <path d={d} stroke={body} strokeWidth={w * 0.72} transform={move(-w * 0.14)} />
      <path d={d} stroke={rim} strokeWidth={w * 0.16} transform={move(-w * 0.42)} />
    </g>
  );
};
const Cap: React.FC<{x: number; y: number; w: number; h: number}> = ({x, y, w, h}) => <rect x={x} y={y} width={w} height={h} rx={5} fill="#171B19" stroke={DARK} strokeWidth={2} />;

const TOP = -694;
const POST = -50; // upright, on the head side of the rail
const SIDE = {x: 124, y: -16}; // from this side of the frame to the other

export const SmithMachine: React.FC<{bar: number}> = ({bar}) => (
  <g>
    {/* the other side, and the beam that joins both */}
    <g transform={`translate(${SIDE.x} ${SIDE.y})`}>
      <Beam far across="y" w={24} d={`M${POST - 60} 0 H${POST + 34}`} />
      <Beam far w={30} d={`M${POST} ${TOP + 8} V-10`} />
    </g>
    <Beam across="y" w={34} d={`M${POST} ${TOP + 17} L${POST + SIDE.x + 17} ${TOP + 17 + SIDE.y}`} />
    {/* rear brace, foot, upright */}
    <Beam w={27} d={`M-206 -24 L-146 -408 Q-138 -446 -104 -452 L${POST} -456`} />
    <Beam across="y" w={26} d="M-222 -14 H112" />
    <Cap x={-230} y={-28} w={16} h={28} />
    <Cap x={106} y={-28} w={16} h={28} />
    <Beam w={36} d={`M${POST} ${TOP} V-26`} />
    {/* guide rail between two brackets */}
    <circle cx={5} cy={bar + 6} r={81} fill="#000" opacity={0.4} filter="url(#soft)" />
    <Plate y={bar} />
    <rect x={-10} y={TOP + 20} width={20} height={-TOP - 46} fill="url(#mcRail)" stroke={DARK} strokeWidth={2.5} />
    <rect x={POST - 22} y={TOP - 4} width={96} height={42} rx={7} fill="url(#mcBlock)" stroke={DARK} strokeWidth={2.5} />
    <rect x={POST + 14} y={-62} width={56} height={36} rx={6} fill="url(#mcBlock)" stroke={DARK} strokeWidth={2.5} />
    {/* the sleeve on the rail that carries the bar */}
    <rect x={-25} y={bar - 58} width={50} height={116} rx={9} fill="url(#mcBlock)" stroke={DARK} strokeWidth={3} />
  </g>
);
const Plate: React.FC<{y: number}> = ({y}) => (
  <g transform={`translate(0 ${y})`}>
    <circle r={78} fill="url(#mcPlate)" stroke={DARK} strokeWidth={2} />
    <circle r={74.5} fill="none" stroke="#C3CCC8" strokeWidth={5} />
    <circle r={54} fill="none" stroke="#5C6761" strokeWidth={4} />
  </g>
);

/** black pads on a plain steel frame; at(u, n) = point on the trunk, k: 0 flat, 1 incline */
export const Bench: React.FC<{k: number; hip: P2; at: (u: number, n: number) => P2}> = ({k, hip, at}) => {
  const BACK = -49;
  const THICK = 36;
  const pad = {fill: 'url(#mcPad)', stroke: DARK, strokeWidth: 2.5};
  const pivot = {x: hip.x + lerp(4, 14, k), y: hip.y - BACK + THICK + lerp(8, 14, k)};
  const hold = at(lerp(236, 226, k), BACK - THICK - 5);
  const foot = {x: hip.x - lerp(222, 192, k), y: -14};
  const front = hip.x + 70;
  const BAR = -92; // crossbar, from the rear leg to the front leg
  const onLeg = (a: P2, b: P2) => a.x + ((b.x - a.x) * (BAR - a.y)) / (b.y - a.y);
  return (
    <g>
      <Beam w={20} across="y" d={`M${onLeg(foot, hold)} ${BAR} H${onLeg({x: front, y: -12}, {x: pivot.x + 30, y: pivot.y - 4})}`} />
      <Beam w={20} d={`M${hold.x} ${hold.y} L${foot.x} ${foot.y}`} />
      <Beam w={24} d={`M${pivot.x + 30} ${pivot.y - 4} L${front} -12`} />
      <Cap x={foot.x - 24} y={-14} w={48} h={14} />
      <Cap x={front - 22} y={-14} w={48} h={14} />
      <g transform={`translate(${at(0, BACK).x} ${at(0, BACK).y}) rotate(${44 * k})`}>
        <Beam w={14} across="y" d={`M-300 ${THICK + 4} H${lerp(-10, -30, k)}`} />
        <rect x={-368} y={0} width={lerp(362, 350, k)} height={THICK} rx={13} {...pad} />
        <path d={`M-354 4 H${lerp(-20, -32, k)}`} stroke="#C3CCC8" strokeWidth={4} strokeLinecap="round" />
      </g>
      <g transform={`translate(${hip.x} ${hip.y}) rotate(${-11 * k})`}>
        <Beam w={14} across="y" d={`M${lerp(-10, -8, k)} ${-BACK + THICK + 4} H${lerp(84, 90, k)}`} />
        <rect x={lerp(-4, -20, k)} y={-BACK} width={lerp(100, 122, k)} height={THICK} rx={13} {...pad} />
        <path d={`M${lerp(10, -6, k)} ${-BACK + 4} H${lerp(84, 90, k)}`} stroke="#C3CCC8" strokeWidth={4} strokeLinecap="round" />
      </g>
    </g>
  );
};
