import React from 'react';
import {LIME, Pulley} from '../macro-test/MacroTest';

/**
 * Smith machine, side view, in screen px. Pulleys, guide rods, weight stack and
 * cable are the parts of the cable machine in the macro-test and drop set
 * reels, in a lighter steel.
 *
 * The bar is bolted to a carriage that slides on a chrome rod. A cable of
 * fixed length runs from the carriage over two wheels to a counterweight, so
 * the stack rises by exactly the distance the bar goes down.
 */
export const MACHINE = {x: 404, floor: 1520, half: 115, post: 38, beam: 502, beamH: 38, plate: 93};
const {x: X, floor: FL, half: HALF, post: PW, beam: BY, beamH: BH} = MACHINE;
const R = 20; // wheels
const WY = BY + 18;
const CABLE = X - 28; // on the carriage
const W1 = CABLE - R;
const STACK = 184;
const W2 = STACK + R;
const REST = {bar: 630, stack: 1352}; // top of the stack when the bar is at the very top
const PH = 25;
const PLATES = 4;
export const stackY = (bar: number) => REST.stack - (bar - REST.bar);

export const MachineDefs: React.FC = () => (
  <>
    <linearGradient id="mcPost"><stop offset="0" stopColor="#C4CEC8" /><stop offset="0.09" stopColor="#84908A" /><stop offset="0.55" stopColor="#66716B" /><stop offset="0.9" stopColor="#465049" /><stop offset="1" stopColor="#7D8983" /></linearGradient>
    <linearGradient id="mcBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C4CEC8" /><stop offset="0.12" stopColor="#88948E" /><stop offset="0.6" stopColor="#626D67" /><stop offset="1" stopColor="#3F4943" /></linearGradient>
    <linearGradient id="mcChrome"><stop offset="0" stopColor="#7C8892" /><stop offset="0.16" stopColor="#E9F0F4" /><stop offset="0.36" stopColor="#FFFFFF" /><stop offset="0.52" stopColor="#C3CED4" /><stop offset="0.72" stopColor="#6C7881" /><stop offset="0.86" stopColor="#DDE6EA" /><stop offset="1" stopColor="#88949C" /></linearGradient>
    <linearGradient id="mcBlock"><stop offset="0" stopColor="#F0F5F2" /><stop offset="0.1" stopColor="#B9C4BE" /><stop offset="0.5" stopColor="#98A49E" /><stop offset="1" stopColor="#5E6963" /></linearGradient>
    <linearGradient id="mcStack" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#87938D" /><stop offset="0.3" stopColor="#59645E" /><stop offset="1" stopColor="#363F3A" /></linearGradient>
    <radialGradient id="mcPlate" cx="0.36" cy="0.26" r="0.9"><stop offset="0" stopColor="#66726C" /><stop offset="0.5" stopColor="#434D48" /><stop offset="1" stopColor="#2A322E" /></radialGradient>
  </>
);
const edge = {stroke: '#0B100D', strokeWidth: 2};
const Bolt: React.FC<{x: number; y: number; r?: number}> = ({x, y, r = 5.5}) => (
  <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill="url(#steel)" stroke="#161C19" strokeWidth={1.6} />
    <path d={`M${-r * 0.5} 0 H${r * 0.5}`} stroke="#2A322E" strokeWidth={1.6} />
  </g>
);

const WeightPlate: React.FC<{r: number}> = ({r}) => (
  <g>
    <circle r={r} fill="url(#mcPlate)" {...edge} />
    <circle r={r - 3.5} fill="none" stroke="#C3CEC8" strokeWidth={3} opacity={0.9} />
    <circle r={r - 15} fill="none" stroke="#1B221E" strokeWidth={5} />
    <circle r={r - 19} fill="none" stroke="#87938D" strokeWidth={1.6} />
    {[60, 180, 300].map((d) => <path key={d} transform={`rotate(${d}) scale(${r / 77})`} d="M-19 -49 Q0 -56 19 -49 L15 -36 Q0 -41 -15 -36 Z" fill="#0F1412" stroke="#87938D" strokeWidth={1.3} strokeLinejoin="round" />)}
    <circle r={r * 0.36} fill="#39433E" stroke="#B4C0BA" strokeWidth={2.4} />
  </g>
);

/** bar: height of the bar; low: its lowest position in this exercise */
export const SmithMachine: React.FC<{bar: number; low: number}> = ({bar, low}) => {
  const travel = bar - REST.bar;
  const turn = (travel / R) * 57.3; // bar down = cable runs to the right over the wheels
  const s = stackY(bar);
  const top = bar - 68; // carriage
  const cable = `M${CABLE} ${top - 6} V${WY} A${R} ${R} 0 0 0 ${W1} ${WY - R} H${W2} A${R} ${R} 0 0 0 ${STACK} ${WY} V${s - 16}`;
  const L = X - HALF;
  const Rr = X + HALF;
  const stop = low + 16;
  return (
    <g>
      <ellipse cx={360} cy={FL + 5} rx={250} ry={14} fill="#000" opacity={0.75} filter="url(#soft)" />
      {/* counterweight on two thin guides, beside the left upright */}
      {[-27, 27].map((d) => <rect key={d} x={STACK + d - 4} y={BY + BH - 4} width={8} height={FL - 40 - BY - BH} fill="url(#rod)" />)}
      {Array.from({length: PLATES}, (_, i) => (
        <g key={i} transform={`translate(${STACK} ${s + 18 + i * PH})`}>
          <rect x={-43} y={0} width={86} height={PH - 2} rx={3} fill="url(#mcStack)" stroke="#0B100D" strokeWidth={1.4} />
          <rect x={-41} y={1.4} width={82} height={2.2} rx={1} fill="#D3DDD7" opacity={0.75} />
          <circle cy={PH / 2} r={4.5} fill="#0B100D" stroke="#A4B0AA" strokeWidth={1.2} />
          <path d={`M14 ${PH / 2 - 3} h20 M14 ${PH / 2 + 3} h20`} stroke="#0B100D" strokeWidth={2} opacity={0.7} />
        </g>
      ))}
      <rect x={STACK - 45} y={s} width={90} height={19} rx={4} fill="url(#mcBeam)" {...edge} />
      {[-27, 27].map((d) => <rect key={d} x={STACK + d - 8} y={s - 8} width={16} height={9} rx={2.5} fill="#2A322E" stroke="#A4B0AA" strokeWidth={1.2} />)}
      <rect x={STACK - 7} y={s - 18} width={14} height={20} rx={3} fill="url(#steel)" stroke="#161C19" strokeWidth={1.2} />

      {/* frame: floor base, two uprights */}
      {[L, Rr].map((c) => (
        <g key={c}>
          <rect x={c - PW / 2} y={BY + BH - 6} width={PW} height={FL - 24 - BY - BH + 6} fill="url(#mcPost)" {...edge} />
          <rect x={c - 3} y={BY + BH + 24} width={6} height={FL - 110 - BY - BH} rx={3} fill="#2A322E" opacity={0.55} />
        </g>
      ))}
      <rect x={STACK - 62} y={FL - 32} width={Rr + 48 - STACK + 62} height={24} rx={5} fill="url(#mcBeam)" {...edge} />
      {[STACK - 58, Rr - 4].map((fx) => <rect key={fx} x={fx} y={FL - 10} width={48} height={10} rx={4} fill="#1B221E" stroke="#87938D" strokeWidth={1.2} />)}
      {[L, Rr].map((c) => <g key={c}><path d={`M${c - 34} ${FL - 32} L${c - 19} ${FL - 62} H${c + 19} L${c + 34} ${FL - 32} Z`} fill="url(#mcBeam)" {...edge} /><Bolt x={c - 10} y={FL - 46} /><Bolt x={c + 10} y={FL - 46} /></g>)}

      {/* safety stops: a clamp on each upright with a short arm toward the bar */}
      {[[L, 1], [Rr, -1]].map(([c, m]) => (
        <g key={c} transform={`translate(${c} ${stop}) scale(${m} 1)`}>
          <rect x={10} y={0} width={48} height={15} rx={4} fill="url(#steel)" {...edge} />
          <rect x={48} y={-9} width={11} height={24} rx={4} fill="#2A322E" stroke="#A4B0AA" strokeWidth={1.3} />
          <rect x={-25} y={-46} width={50} height={64} rx={6} fill="url(#mcBlock)" {...edge} />
          <Bolt x={0} y={-30} r={6.5} />
        </g>
      ))}

      {/* the plate is on the far end of the bar, behind the rod */}
      <g transform={`translate(${X} ${bar})`}>
        <circle cx={4} cy={7} r={MACHINE.plate} fill="#000" opacity={0.5} filter="url(#soft)" />
        <WeightPlate r={MACHINE.plate} />
      </g>

      {/* chrome guide rod */}
      <rect x={X - 15} y={BY + BH - 4} width={30} height={FL - 28 - BY - BH} fill="#000" opacity={0.35} filter="url(#soft)" />
      <rect x={X - 11} y={BY + BH - 4} width={22} height={FL - 28 - BY - BH} fill="url(#mcChrome)" stroke="#1B2226" strokeWidth={1.4} />
      <rect x={X - 21} y={FL - 48} width={42} height={18} rx={4} fill="url(#mcBeam)" {...edge} />

      {/* top beam */}
      <rect x={STACK - 50} y={BY} width={Rr + 32 - STACK + 50} height={BH} rx={6} fill="url(#mcBeam)" {...edge} />
      <rect x={X - 21} y={BY + BH - 5} width={42} height={12} rx={4} fill="url(#mcBeam)" {...edge} />
      {[Rr - 10, Rr + 10].map((bx) => <Bolt key={bx} x={bx} y={BY + BH / 2} />)}
      {[L - 9, L + 9].map((bx) => <Bolt key={bx} x={bx} y={BY + BH / 2 + 5} r={4.5} />)}

      {/* wheels and cable */}
      <path d={cable} fill="none" stroke="#020302" strokeWidth={8} opacity={0.5} transform="translate(2 4)" />
      {[W1, W2].map((wx) => <g key={wx} transform={`translate(${wx} ${WY}) scale(${R / 40})`}><Pulley x={0} y={0} r={40} turn={turn} /></g>)}

      {/* carriage: sleeve block around the rod, bolted to the bar */}
      <g transform={`translate(${X} ${bar})`}>
        <rect x={-47} y={-65} width={98} height={150} rx={9} fill="#000" opacity={0.45} filter="url(#soft)" />
        <rect x={-45} y={-64} width={90} height={142} rx={8} fill="url(#mcBlock)" {...edge} />
        {[-64, 66].map((y) => <rect key={y} x={-45} y={y} width={90} height={12} rx={5} fill="#39433E" stroke="#C3CEC8" strokeWidth={1.4} />)}
        <path d="M-15 -50 V64 M15 -50 V64" stroke="#2A322E" strokeWidth={2} opacity={0.6} />
        {[[-34, -40], [34, -40], [-34, 54], [34, 54]].map(([bx, by]) => <Bolt key={`${bx}${by}`} x={bx} y={by} r={6.5} />)}
        <rect x={CABLE - X - 7} y={-76} width={14} height={17} rx={3} fill="url(#steel)" stroke="#161C19" strokeWidth={1.3} />
      </g>
      <path d={cable} fill="none" stroke={LIME} strokeWidth={8} opacity={0.3} filter="url(#glow)" />
      <path d={cable} fill="none" stroke="#2F5A12" strokeWidth={6.4} />
      <path d={cable} fill="none" stroke={LIME} strokeWidth={4.6} />
      {/* marks on the cable, so that its movement shows */}
      <path d={cable} fill="none" stroke="#F2FFE6" strokeWidth={3.4} strokeLinecap="round" strokeDasharray="16 74" strokeDashoffset={0} opacity={0.9} />
    </g>
  );
};

/** the same machine for small pictures, in mannequin units (floor y = 0, bar path x = 0): uprights, beam, chrome rod, carriage, plate */
export const SmithLite: React.FC<{bar: number}> = ({bar}) => (
  <g>
    <rect x={-104} y={-14} width={208} height={14} rx={4} fill="url(#mcBeam)" {...edge} />
    {[-80, 80].map((c) => <rect key={c} x={c - 13} y={-700} width={26} height={690} fill="url(#mcBlock)" {...edge} />)}
    <rect x={-104} y={-722} width={208} height={34} rx={6} fill="url(#mcBlock)" {...edge} />
    <g transform={`translate(0 ${bar})`}><WeightPlate r={76} /></g>
    <rect x={-9} y={-690} width={18} height={678} fill="url(#mcChrome)" stroke="#1B2226" strokeWidth={2} />
    <g transform={`translate(0 ${bar})`}>
      <rect x={-33} y={-46} width={66} height={98} rx={7} fill="url(#mcBlock)" {...edge} />
      {[-46, 40].map((y) => <rect key={y} x={-33} y={y} width={66} height={12} rx={4} fill="#39433E" stroke="#C3CEC8" strokeWidth={1.6} />)}
    </g>
  </g>
);
