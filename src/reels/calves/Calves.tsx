import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {GlassLegs} from '../../mannequin2d/GlassLeg';
import {heelPath, heelR} from '../../mannequin2d/glassLeg';
import {Defs, FLOOR, FONT, LIME, Room} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';

/**
 * "Calves won't grow?"
 * Kassiano et al. 2023, doi:10.1519/JSC.0000000000004460: 42 young women,
 * 8 weeks, 3 days a week, calf raise on a horizontal leg press. Thickness of
 * the inner calf (medial gastrocnemius): top half (0 to +25 deg) +3.4%, full
 * rep (-25 to +25) +6.7%, bottom half (-25 to 0) +15.2%, p <= 0.009.
 *
 * Work in progress: only the hook of the glass-leg version exists. The still
 * shows the leg twice, stretched and shortened.
 */
export const CALVES_SECONDS = 4;
const RED = '#FF3B3B';
const TXT: React.CSSProperties = {position: 'absolute', fontFamily: FONT, fontWeight: 800, lineHeight: 1, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 3px 18px #000, 0 0 6px #000'};
/** The step: a solid block; its edge sits right under the ball of the foot. */
const Step: React.FC<{w?: number; h?: number; id: string}> = ({w: width = 150, h = 90, id}) => (
  <g>
    <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3B4640" /><stop offset="0.18" stopColor="#1C2320" /><stop offset="1" stopColor="#0B0F0D" /></linearGradient>
    <rect x={-3} y={0} width={width} height={h} rx={3} fill={`url(#${id}-front)`} stroke="#050807" strokeWidth={1} />
    <rect x={-3} y={0} width={width} height={6} rx={2.5} fill="#59665F" />
    <rect x={-3} y={0} width={width} height={1.6} rx={0.8} fill="#B9C5BE" />
    <rect x={-3} y={0} width={5} height={h} rx={2} fill="#4A564F" opacity={0.75} />
    <rect x={10} y={11} width={width - 26} height={2} rx={1} fill={LIME} opacity={0.65} />
  </g>
);

const arcD = (a: number, b: number, r: number) => {
  const p = heelPath(a, r);
  const q = heelPath(b, r);
  const R = heelR + r;
  return `M${p.x} ${p.y} A${R} ${R} 0 0 ${b > a ? 1 : 0} ${q.x} ${q.y}`;
};
/** Range of the heel as a lime arc; the knob is where the heel is now. */
const HeelArc: React.FC<{from: number; to: number; heel: number; ghost?: boolean; r?: number; s?: number}> = ({from, to, heel, ghost = true, r = 17, s = 1}) => {
  const tick = (a: number) => {
    const p = heelPath(a, r - 5 * s);
    const q = heelPath(a, r + 5 * s);
    return `M${p.x} ${p.y} L${q.x} ${q.y}`;
  };
  const k = heelPath(heel, r);
  return (
    <g fill="none" strokeLinecap="round">
      {ghost ? <path d={arcD(-25, 25, r)} stroke="#6F7B74" strokeWidth={2 * s} strokeDasharray={`${1 * s} ${5 * s}`} /> : null}
      <path d={arcD(from, to, r)} stroke="#050807" strokeWidth={7.5 * s} opacity={0.6} />
      <path d={arcD(from, to, r)} stroke={LIME} strokeWidth={4 * s} />
      <path d={`${tick(from)} ${tick(to)}`} stroke={LIME} strokeWidth={3 * s} />
      <circle cx={k.x} cy={k.y} r={6.2 * s} fill="#fff" stroke="#0B120A" strokeWidth={1.6 * s} />
    </g>
  );
};

const TITLES: Title[] = [{from: -1, to: 99, size: 150, rows: [[w('CALVES', -1)], [w("WON'T GROW?", -1, RED)]]}];
const Z = 3.1;
const Y = 1345;
const PAIR = [
  {x: 352, heel: -25, glow: 1, tag: 'HEEL DOWN'},
  {x: 820, heel: 25, glow: 0, tag: 'HEEL UP'},
];

export const Calves: React.FC = () => {
  const f = useCurrentFrame();
  const t = f / 30;
  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        <Defs />
        <g style={{filter: 'blur(6px) brightness(1.15)'}}><g transform={`translate(540 ${Y + 160}) scale(1.35) translate(-400 ${-FLOOR})`}><Room /></g></g>
        <radialGradient id="behind"><stop offset="0" stopColor="#2F7A4B" stopOpacity="0.55" /><stop offset="1" stopColor="#2F7A4B" stopOpacity="0" /></radialGradient>
        {PAIR.map((p) => <ellipse key={p.x} cx={p.x - 70} cy={930} rx={300} ry={480} fill="url(#behind)" />)}
        {PAIR.map((p, i) => <g key={p.x} transform={`translate(${p.x} ${Y}) scale(${Z})`}><Step id={`st${i}`} w={44} h={34} /></g>)}
      </svg>
      <AbsoluteFill style={{background: 'linear-gradient(rgba(3,5,4,0.97) 0%, rgba(3,5,4,0.94) 22%, rgba(3,5,4,0.8) 26%, rgba(3,5,4,0) 32%, rgba(3,5,4,0) 76%, rgba(3,5,4,0.85) 88%)'}} />
      <div style={{position: 'absolute', inset: 0, maskImage: 'linear-gradient(transparent 480px, #000 580px)'}}>
        <GlassLegs t={t} legs={PAIR.map((p) => ({...p, y: Y, z: Z}))} />
      </div>
      <svg width={1080} height={1920} style={{position: 'absolute', inset: 0}}>
        {PAIR.map((p) => <g key={p.x} transform={`translate(${p.x} ${Y}) scale(${Z})`}><HeelArc from={-25} to={25} heel={p.heel} r={16} /></g>)}
      </svg>
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        <Titles t={t} list={TITLES} />
        {PAIR.map((p, i) => <div key={i} style={{...TXT, left: p.x - 270, width: 400, top: 1462, textAlign: 'center', fontSize: 56, color: i ? '#fff' : LIME}}>{p.tag}</div>)}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
