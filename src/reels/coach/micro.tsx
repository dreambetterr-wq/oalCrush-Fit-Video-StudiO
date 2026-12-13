/**
 * Microscopic visualisations (screen space 1080×1920), driven by a local clock `lt` (s from scene start).
 *
 *   ProteinSynthesis — inside a muscle fiber. A dietary protein arrives in the capillary and comes apart into amino
 *     acids; one by one they leave the blood, reach a ribosome and are linked into a NEW protein chain, which is laid
 *     along a myofibril. The fiber itself does not change size: synthesis is slow and cumulative, never instant growth.
 *
 *   FiberBundle — muscle cross-section (fascicle): polygon-ish fibers with peripheral nuclei inside a perimysium.
 *     `grow` 0…1 enlarges each fiber (+12 % diameter ≈ +25 % cross-sectional area at 1, a realistic multi-week gain) — hypertrophy over weeks.
 *     `stress` 0…1 is the transient training signal (a flash), which never changes size by itself.
 */
import React from 'react';
import {random} from 'remotion';
import {V, add, lerpV, mul} from './rig';

export const AMINO = ['#FFD84D', '#5FD3FF', '#8CF24A', '#FF8F6B', '#C59BFF', '#FF6FAE'];
const sm = (x: number) => {
  const c = Math.max(0, Math.min(1, x));
  return c * c * (3 - 2 * c);
};
const bez = (a: V, c: V, b: V, k: number): V => lerpV(lerpV(a, c, k), lerpV(c, b, k), k);

const Bead: React.FC<{p: V; c: string; r?: number; o?: number}> = ({p, c, r = 17, o = 1}) => (
  <g opacity={o}>
    <circle cx={p.x} cy={p.y} r={r} fill={c} stroke="#07131D" strokeWidth={4} />
    <circle cx={p.x - r * 0.3} cy={p.y - r * 0.32} r={r * 0.3} fill="#fff" opacity={0.55} />
  </g>
);

// ── protein synthesis ──
const N = 14;
export const PS = {
  enter: [0, 0.75] as const, // protein drifts in
  split: [0.75, 1.35] as const, // comes apart into amino acids
  leave0: 1.45, // first amino acid leaves the capillary
  step: 0.24, // stagger
  travel: 0.72,
  ribosome: {x: 520, y: 860},
};
const chainPath: V[] = (() => {
  // ribosome exit → down to the myofibril → along its surface
  const pts: V[] = [];
  const a = {x: 610, y: 880};
  const c = {x: 790, y: 900};
  const b = {x: 830, y: 1072};
  for (let i = 0; i <= 20; i++) pts.push(bez(a, c, b, i / 20));
  for (let x = 850; x <= 1200; x += 10) pts.push({x, y: 1074});
  return pts;
})();
const cum: number[] = chainPath.reduce<number[]>((acc, p, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + Math.hypot(p.x - chainPath[i - 1].x, p.y - chainPath[i - 1].y));
  return acc;
}, []);
const onChain = (s: number): V => {
  const sc = Math.max(0, s);
  let i = 1;
  while (i < cum.length - 1 && cum[i] < sc) i++;
  const k = (sc - cum[i - 1]) / (cum[i] - cum[i - 1] || 1);
  return lerpV(chainPath[i - 1], chainPath[i], Math.min(1, k));
};
const FIBER_AT = cum[20]; // arc length where the chain reaches the myofibril

const coil = (j: number, c: V, rot: number): V => {
  const a = j * 0.9 + rot;
  const r = 18 + j * 5.2;
  return add(c, {x: Math.cos(a) * r, y: Math.sin(a) * r * 0.55});
};
const scatter = (j: number): V => ({x: 160 + random(`ps-x${j}`) * 760, y: 450 + random(`ps-y${j}`) * 90});
const capPos = (j: number, lt: number): V => {
  const c = lerpV({x: -160, y: 495}, {x: 330, y: 495}, sm((lt - PS.enter[0]) / (PS.enter[1] - PS.enter[0])));
  const k = sm((lt - PS.split[0]) / (PS.split[1] - PS.split[0]));
  const p = lerpV(coil(j, c, lt * 1.5), scatter(j), k);
  // drift with the blood flow + jiggle
  return add(p, {x: 26 * k * Math.sin(lt * 1.3 + j), y: 7 * Math.sin(lt * 4 + j * 2)});
};
const leaveAt = (j: number) => PS.leave0 + j * PS.step;
const arriveAt = (j: number) => leaveAt(j) + PS.travel;
const travelPos = (j: number, lt: number): V => {
  const s = capPos(j, leaveAt(j));
  const e = {x: PS.ribosome.x - 70, y: PS.ribosome.y - 30};
  const c = {x: (s.x + e.x) / 2 + (random(`ps-c${j}`) - 0.5) * 260, y: 700};
  return bez(s, c, e, sm((lt - leaveAt(j)) / PS.travel));
};
const arrivedCount = (lt: number) => {
  let n = 0;
  for (let j = 0; j < N; j++) n += sm((lt - arriveAt(j)) / 0.18);
  return n;
};
/** a free amino acid that stays in the capillary longest (label anchor) */
export const aminoAnchor = (lt: number): V => capPos(11, Math.min(lt, leaveAt(11)));
export const psChainTip = (lt: number): V => onChain(Math.max(0, arrivedCount(lt) - 1) * 32);

export const ProteinSynthesis: React.FC<{lt: number}> = ({lt}) => {
  const n = arrivedCount(lt);
  const chainLen = Math.max(0, n - 1) * 32;
  const fibLen = Math.max(0, chainLen - FIBER_AT);
  const drift = lt * 14;
  // chain beads (arrived): bead j at arc length (n - 1 - j)·32
  const chain: {p: V; c: string; o: number}[] = [];
  const free: React.ReactNode[] = [];
  for (let j = 0; j < N; j++) {
    const c = AMINO[j % AMINO.length];
    const arr = sm((lt - arriveAt(j)) / 0.18);
    if (lt < leaveAt(j)) free.push(<Bead key={j} p={capPos(j, lt)} c={c} o={sm((lt - 0.05) / 0.3)} />);
    else if (arr < 1) free.push(<Bead key={j} p={lerpV(travelPos(j, lt), onChain(0), arr)} c={c} />);
    const sArc = (n - 1 - j) * 32;
    if (arr > 0) chain.push({p: onChain(sArc), c, o: 1 - sm((sArc - FIBER_AT - 40) / 80)});
  }
  // ribosome "working" pulse whenever a bead is joining
  let busy = 0;
  for (let j = 0; j < N; j++) busy = Math.max(busy, Math.sin(Math.PI * Math.max(0, Math.min(1, (lt - arriveAt(j) + 0.1) / 0.3))));
  return (
    <svg viewBox="0 0 1080 1920" width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
      <defs>
        <radialGradient id="ps-bg" cx="0.5" cy="0.45" r="0.75">
          <stop offset="0" stopColor="#173A57" />
          <stop offset="1" stopColor="#050D16" />
        </radialGradient>
        <linearGradient id="ps-fib" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C9464D" />
          <stop offset="1" stopColor="#7E2229" />
        </linearGradient>
        <linearGradient id="ps-cap" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5B1A2A" />
          <stop offset="0.5" stopColor="#8E2B3E" />
          <stop offset="1" stopColor="#5B1A2A" />
        </linearGradient>
        <filter id="ps-soft">
          <feGaussianBlur stdDeviation={3} />
        </filter>
      </defs>
      <rect width={1080} height={1920} fill="url(#ps-bg)" />
      {/* capillary with red blood cells */}
      <rect x={-20} y={420} width={1120} height={150} rx={60} fill="url(#ps-cap)" opacity={0.85} />
      <rect x={-20} y={420} width={1120} height={150} rx={60} fill="none" stroke="#E7A0AE" strokeOpacity={0.5} strokeWidth={6} strokeDasharray="22 14" />
      {Array.from({length: 7}, (_, i) => {
        const x = ((i * 170 + lt * 120) % 1260) - 90;
        return <ellipse key={i} cx={x} cy={470 + (i % 3) * 30} rx={34} ry={14} fill="#D9445A" stroke="#7A1E2C" strokeWidth={3} opacity={0.75} />;
      })}
      {/* myofibrils: sarcomere bands drifting slowly */}
      <rect x={-20} y={1080} width={1120} height={330} rx={30} fill="url(#ps-fib)" />
      {Array.from({length: 22}, (_, i) => {
        const x = ((i * 60 - drift * 0.6) % 1320) - 60;
        return <rect key={i} x={x} y={1084} width={i % 2 ? 26 : 12} height={322} fill={i % 2 ? '#E06A70' : '#5E1A21'} opacity={i % 2 ? 0.45 : 0.5} />;
      })}
      {[1150, 1220, 1290, 1360].map((y) => (
        <line key={y} x1={-20} y1={y} x2={1100} y2={y} stroke="#3E0F15" strokeOpacity={0.55} strokeWidth={5} />
      ))}
      {/* newly made protein incorporated into the myofibril: a new filament inside the fiber */}
      {fibLen > 0 ? (
        <g>
          <line x1={850} y1={1112} x2={850 + fibLen} y2={1112} stroke="#8CF24A" strokeWidth={16} strokeLinecap="round" opacity={0.35} filter="url(#ps-soft)" />
          <line x1={850} y1={1112} x2={850 + fibLen} y2={1112} stroke="#B8FF7A" strokeWidth={7} strokeLinecap="round" />
          <path d={`M 836 1074 Q 846 1100 852 1112`} stroke="#B8FF7A" strokeWidth={7} fill="none" strokeLinecap="round" />
        </g>
      ) : null}
      {/* dietary protein = amino acids held together by bonds, which break apart (digestion) */}
      {lt < PS.split[1] + 0.1 ? (
        <g>
          <polyline points={Array.from({length: N}, (_, j) => capPos(j, lt)).map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#E9F7FF" strokeWidth={6} strokeOpacity={0.9 * (1 - sm((lt - PS.split[0]) / 0.25))} />
          {Array.from({length: N - 1}, (_, j) => {
            const u = (lt - PS.split[0] - j * 0.02) / 0.25;
            if (u < 0 || u > 1) return null;
            const p = lerpV(capPos(j, lt), capPos(j + 1, lt), 0.5);
            return <circle key={j} cx={p.x} cy={p.y} r={6 + 18 * u} fill="none" stroke="#FFF6B0" strokeWidth={3} opacity={1 - u} />;
          })}
        </g>
      ) : null}
      {/* chain bonds */}
      {chain.length > 1 ? <polyline points={chain.filter((c) => c.o > 0.02).map((c) => `${c.p.x},${c.p.y}`).join(' ')} fill="none" stroke="#E9F7FF" strokeWidth={6} strokeOpacity={0.85} /> : null}
      {chain.map((c, i) => (c.o > 0.02 ? <Bead key={i} p={c.p} c={c.c} r={15} o={c.o} /> : null))}
      {/* ribosome (large + small subunit) */}
      <g transform={`translate(${PS.ribosome.x} ${PS.ribosome.y}) scale(${1 + 0.05 * busy})`}>
        <ellipse cx={0} cy={-26} rx={92} ry={62} fill="#8D7BF0" stroke="#251A5E" strokeWidth={5} />
        <ellipse cx={-20} cy={-40} rx={40} ry={18} fill="#fff" opacity={0.18} />
        <ellipse cx={4} cy={44} rx={78} ry={34} fill="#6B58D8" stroke="#251A5E" strokeWidth={5} />
        <circle cx={0} cy={6} r={70 + 30 * busy} fill="#B9AEFF" opacity={0.18 * busy} />
      </g>
      {free}
    </svg>
  );
};

// ── fiber cross-section ──
type Fib = {x: number; y: number; r: number; a: number; n1: number; n2: number};
const FIBERS: Fib[] = (() => {
  const out: Fib[] = [];
  const sp = 86;
  for (let row = -4; row <= 4; row++) {
    for (let col = -4; col <= 4; col++) {
      const x = col * sp + (row % 2 ? sp / 2 : 0) + (random(`fx${row}${col}`) - 0.5) * 12;
      const y = row * sp * 0.87 + (random(`fy${row}${col}`) - 0.5) * 12;
      if (Math.hypot(x, y) > 232) continue;
      out.push({x, y, r: 38 + (random(`fr${row}${col}`) - 0.5) * 8, a: random(`fa${row}${col}`) * 6.28, n1: random(`fn${row}${col}`) * 6.28, n2: random(`fm${row}${col}`) * 6.28});
    }
  }
  return out;
})();
const blob = (f: Fib, k: number) => {
  // rounded hexagon-ish fiber outline
  const pts: string[] = [];
  for (let i = 0; i < 12; i++) {
    const a = f.a + (i / 12) * Math.PI * 2;
    const rr = f.r * k * (1 + 0.07 * Math.cos(3 * a + f.a));
    pts.push(`${(f.x * k + Math.cos(a) * rr).toFixed(1)},${(f.y * k + Math.sin(a) * rr).toFixed(1)}`);
  }
  return pts.join(' ');
};
export const FiberBundle: React.FC<{cx: number; cy: number; scale: number; grow: number; stress?: number; ghost?: boolean; t: number}> = ({cx, cy, scale, grow, stress = 0, ghost = false, t}) => {
  const k = 1 + 0.12 * grow;
  const R = 262 * k;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${scale})`}>
      <circle r={R + 18} fill="#F2C9C4" stroke="#7E2229" strokeWidth={8} />
      <circle r={R + 6} fill="#E8B2AD" />
      {FIBERS.map((f, i) => {
        const w = 0.5 + 0.5 * Math.sin(t * 2 + i);
        return (
          <g key={i}>
            <polygon points={blob(f, k)} fill={i % 5 === 0 ? '#B83A43' : '#C9464D'} stroke="#6E1F25" strokeWidth={3.5} strokeLinejoin="round" />
            {/* myofibril speckle */}
            {[0.3, 0.55, 0.15].map((q, m) => (
              <circle key={m} cx={f.x * k + Math.cos(f.a + m * 2.1) * f.r * k * q} cy={f.y * k + Math.sin(f.a + m * 2.1) * f.r * k * q} r={3.2 * k} fill="#E77A7F" opacity={0.6} />
            ))}
            {/* peripheral nuclei */}
            {[f.n1, f.n2].map((a, m) => (
              <ellipse key={m} cx={f.x * k + Math.cos(a) * f.r * k * 0.8} cy={f.y * k + Math.sin(a) * f.r * k * 0.8} rx={6 * k} ry={4 * k} fill="#4B2A7A" transform={`rotate(${(a * 180) / Math.PI} ${f.x * k + Math.cos(a) * f.r * k * 0.8} ${f.y * k + Math.sin(a) * f.r * k * 0.8})`} />
            ))}
            {stress > 0 ? <polygon points={blob(f, k)} fill="#FFE27A" opacity={0.35 * stress * (0.6 + 0.4 * w)} /> : null}
          </g>
        );
      })}
      {ghost ? <circle r={262 + 18} fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={5} strokeDasharray="16 12" /> : null}
    </g>
  );
};
export const fiberRadius = (grow: number) => (262 * (1 + 0.12 * grow) + 18);
void mul;

/** arrival time (local s) of each amino acid at the ribosome — used for sound cues */
export const psArrivals = () => Array.from({length: N}, (_, j) => arriveAt(j));
