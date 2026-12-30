import React from 'react';
import {staticFile} from 'remotion';
import {C} from '../../mannequin2d/Mannequin2D';
import {LIME} from './SmithPress';

/**
 * Why the incline works the upper chest: the chest circle becomes a lens that
 * looks through the skin (collarbone, upper arm bone, upper fibres) and then
 * dives between the fibres. Units of ChestFront: y down, shoulders y = -212.
 */
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (x: number) => x * x * (3 - 2 * x);
const tex = (n: string) => staticFile(`textures/chest/${n}.webp`);
/** the upper fibres go from the collarbone down and out to the arm */
export const FIBRE_ANGLE = 29;

export const WhyDefs: React.FC = () => (
  <>
    <linearGradient id="wyRest" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1B3510" /><stop offset="0.28" stopColor="#5F8F38" /><stop offset="0.6" stopColor="#3C6622" /><stop offset="1" stopColor="#0E1D09" /></linearGradient>
    <linearGradient id="wyWork" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3C7F14" /><stop offset="0.26" stopColor="#D2FF9E" /><stop offset="0.58" stopColor={LIME} /><stop offset="1" stopColor="#245408" /></linearGradient>
    <linearGradient id="wyPulse"><stop offset="0" stopColor="#F4FFE6" stopOpacity="0" /><stop offset="0.5" stopColor="#F4FFE6" stopOpacity="0.85" /><stop offset="1" stopColor="#F4FFE6" stopOpacity="0" /></linearGradient>
    <linearGradient id="wyTendon" gradientUnits="userSpaceOnUse" x1={76} y1={0} x2={142} y2={0}><stop offset="0" stopColor="#8CF046" stopOpacity="0" /><stop offset="0.4" stopColor="#7DD63F" stopOpacity="0.9" /><stop offset="0.75" stopColor="#C9DDAE" /><stop offset="1" stopColor="#E9DCD2" /></linearGradient>
    <radialGradient id="wyEdge"><stop offset="0.6" stopColor="#020403" stopOpacity="0" /><stop offset="1" stopColor="#020403" stopOpacity="0.8" /></radialGradient>
    <radialGradient id="wyBack"><stop offset="0" stopColor="#173A25" /><stop offset="1" stopColor="#050C08" /></radialGradient>
    <filter id="wyGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={2.2} /></filter>
    <filter id="wyBone" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation={2} result="h" />
      <feDiffuseLighting in="h" surfaceScale={4} diffuseConstant={1.15} lightingColor="#FFFFFF" result="lit"><feDistantLight azimuth={-110} elevation={48} /></feDiffuseLighting>
      <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1={0.95} k2={0.1} k3={0} k4={0} result="c" /><feComposite in="c" in2="SourceAlpha" operator="in" />
    </filter>
  </>
);

const CLAVICLE = 'M7 -224 C14 -230 24 -228 38 -230 C56 -233 66 -243 84 -242 C94 -241 102 -238 108 -234 C102 -231 94 -233 86 -234 C70 -235 60 -225 42 -223 C28 -221 16 -219 9 -218 Z';
const HUMERUS = 'M114 -220 C119 -229 134 -229 139 -219 C142 -212 146 -209 156 -206 L206 -196 L204 -184 L152 -192 C143 -193 138 -196 131 -197 C119 -198 110 -210 114 -220 Z';
const SCAPULA = 'M84 -240 C96 -247 112 -243 120 -234 C112 -232 110 -226 111 -214 C112 -204 104 -196 98 -186 C92 -200 88 -222 84 -240 Z';
const RIBS = [-213, -200, -186, -171, -155, -138];
const Bones: React.FC<{glow: number; arm: number}> = ({glow, arm}) => (
  <g>
    {[1, -1].map((m) => (
      <g key={m} transform={`scale(${m} 1)`}>
        <g fill="none" stroke="#9AA79F" strokeWidth={6} strokeLinecap="round" opacity={0.42}>{RIBS.map((y, i) => <path key={y} d={`M8 ${y} C${34 + 3 * i} ${y + 2} ${66 + 4 * i} ${y + 2} ${78 + 3 * i} ${y - 20 + 2 * i}`} />)}</g>
        <path d={SCAPULA} fill="#8D9992" opacity={0.55} />
      </g>
    ))}
    {/* light from above for both sides, so the mirrored half is inside the filter */}
    <g filter="url(#wyBone)" fill={C.bone}>{[1, -1].map((m) => <g key={m} transform={`scale(${m} 1)`}><path d={HUMERUS} /><path d={CLAVICLE} /></g>)}</g>
    {[1, -1].map((m) => (
      <g key={m} transform={`scale(${m} 1)`} fill="none" stroke={LIME}>
        <path d={CLAVICLE} fill={LIME} opacity={0.5 * glow} /><path d={CLAVICLE} strokeWidth={1.6} opacity={glow} />
        <path d="M135 -207 C140 -204 145 -202 152 -201" strokeWidth={6} strokeLinecap="round" opacity={arm} />
      </g>
    ))}
    <path d="M-8 -226 C-4 -222 4 -222 8 -226 L7 -206 C6 -190 6 -170 5 -146 L0 -138 L-5 -146 C-6 -170 -6 -190 -7 -206 Z" fill={C.bone} filter="url(#wyBone)" opacity={0.85} />
  </g>
);
/** fibres from the collarbone to one place on the arm, drawn in that direction */
const STRANDS = Array.from({length: 8}, (_, i) => {
  const u = i / 7;
  const x = lerp(13, 62, u); // only the inner half of the collarbone
  const y = -221 - 13 * smooth(clamp((x - 34) / 46));
  const e = {x: 137 + 4 * u, y: -200 - 4 * u};
  return {u, d: `M${x} ${y} C${x + 26 * (1 - u) + 4} ${y + 13 - 3 * u} ${e.x - 34 + 18 * u} ${e.y - 3 - 4 * u} ${e.x} ${e.y}`};
});
const Strands: React.FC<{k: number}> = ({k}) => (
  <g fill="none" strokeLinecap="round">
    {[1, -1].map((m) => STRANDS.map(({u, d}) => {
      const p = smooth(clamp(1.5 * k - 0.5 * u));
      return p > 0.01 ? <g key={`${m}${u}`} transform={`scale(${m} 1)`} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={clamp(6 * p)}><path d={d} pathLength={1} stroke="#1F4A0A" strokeWidth={2.4} opacity={0.6} /><path d={d} pathLength={1} stroke="#DFFFC0" strokeWidth={1.1} /></g> : null;
    }))}
  </g>
);

/** between the fibres, in px of the lens: +x runs along the fibres toward the arm */
const Fibres: React.FC<{load: number; squeeze: number; t: number}> = ({load, squeeze, t}) => {
  // working fibres get shorter and thicker: the bands move closer together
  const band = 30 * (1 - 0.2 * squeeze);
  const thick = 1 + 0.1 * squeeze;
  const row = (y: number, h: number, i: number, back: boolean) => {
    const slip = -46 * squeeze * (0.8 + 0.2 * Math.sin(i * 2.3)) + 13 * Math.sin(i * 1.7);
    const wave = (x: number) => 5 * Math.sin(x / 150 + i * 1.9);
    const xs = Array.from({length: 23}, (_, j) => -660 + 60 * j);
    const edge = (s: number) => xs.map((x) => `${x} ${(y + wave(x) + (s * h * thick) / 2).toFixed(1)}`);
    const d = `M${edge(-1).join('L')}L${edge(1).reverse().join('L')}Z`;
    const bands = xs.length ? Array.from({length: Math.ceil(1320 / band)}, (_, j) => { const x = -660 + ((j * band + slip + 6600) % 1320); const c = y + wave(x); const r = (h * thick) / 2 - 1.5; return `M${x.toFixed(1)} ${(c - r).toFixed(1)}Q${(x + 9).toFixed(1)} ${c.toFixed(1)} ${x.toFixed(1)} ${(c + r).toFixed(1)}`; }).join('') : '';
    const run = ((t * 620 + i * 260) % 1700) - 850;
    return (
      <g key={`${back}${i}`} opacity={back ? 0.5 : 1}>
        <path d={d} fill="url(#wyRest)" stroke="#071006" strokeWidth={5} />
        <path d={d} fill="url(#wyWork)" opacity={load} />
        <path d={bands} fill="none" stroke="#0C2204" strokeWidth={5} opacity={0.3} />
        <path d={bands} fill="none" stroke="#F1FFE0" strokeWidth={2} opacity={0.1 + 0.16 * load} transform="translate(6 0)" />
        {load > 0 && !back ? <rect x={-run - 170} y={y - h * 0.24} width={340} height={h * 0.3} rx={h * 0.15} fill="url(#wyPulse)" opacity={load * 0.8} /> : null}
      </g>
    );
  };
  return (
    <g>
      <rect x={-900} y={-900} width={1800} height={1800} fill="#0A1408" />
      {Array.from({length: 11}, (_, i) => row(-480 + 96 * i, 78, i + 20, true))}
      {Array.from({length: 13}, (_, i) => row(-474 + 79 * i + (i % 3) * 5, 69 + 7 * Math.sin(i * 2.1), i, false))}
    </g>
  );
};

/** a block arrow that points to -x, head at the origin side */
const Arrow: React.FC<{deg: number; move: number; ok: number; s: number}> = ({deg, move, ok, s}) => (
  <g transform={`rotate(${deg}) scale(${s}) translate(${-40 * move} 0)`}>
    <path d="M-190 0 L-92 -78 L-92 -34 L176 -34 L176 34 L-92 34 L-92 78 Z" fill="#000" opacity={0.45} transform="translate(0 12)" filter="url(#wyGlow)" />
    <path d="M-190 0 L-92 -78 L-92 -34 L176 -34 L176 34 L-92 34 L-92 78 Z" fill="#fff" stroke="#07110B" strokeWidth={9} strokeLinejoin="round" />
    <path d="M-190 0 L-92 -78 L-92 -34 L176 -34 L176 34 L-92 34 L-92 78 Z" fill={LIME} opacity={ok} stroke="#07110B" strokeWidth={9} strokeLinejoin="round" />
  </g>
);

export type LensState = {
  /** 0..1: skin turns to glass, collarbone lights up, fibres are drawn, arm end lights up */
  xray: number; bone: number; trace: number; arm: number;
  /** 0..1: camera to the upper chest, then in between the fibres */
  near: number; dive: number;
  /** 0 flat, 1 incline; arrow 0..1 visible; load 0..1; squeeze 0..1 the press */
  k: number; arrow: number; load: number; squeeze: number;
};
export const Lens: React.FC<{x: number; y: number; r: number; t: number} & LensState> = ({x, y, r, t, xray, bone, trace, arm, near, dive, k, arrow, load, squeeze}) => {
  const focus = {x: lerp(lerp(0, 76, near), 76, dive), y: lerp(lerp(-172, -207, near), -213, dive)};
  const wide = lerp(116, 80, near) * (dive > 0 ? (7 / 80) ** dive : 1); // units from the centre to the ring
  const inside = smooth(clamp((dive - 0.45) / 0.4));
  const z = r / wide;
  return (
    <g>
      <defs><clipPath id="wyClip"><circle cx={x} cy={y} r={r} /></clipPath>
        <linearGradient id="wyWipeG" gradientUnits="userSpaceOnUse" x1={lerp(-30, 124, trace)} y1={-240} x2={lerp(-2, 152, trace)} y2={-226}><stop offset="0" stopColor="#fff" /><stop offset="1" stopColor="#000" /></linearGradient>
        <mask id="wyWipe" maskUnits="userSpaceOnUse" x={-20} y={-260} width={200} height={160}><rect x={-20} y={-260} width={200} height={160} fill="url(#wyWipeG)" /></mask>
      </defs>
      <circle cx={x} cy={y} r={r + 14} fill="#000" opacity={0.55} filter="url(#soft)" />
      <circle cx={x} cy={y} r={r} fill="url(#wyBack)" />
      <g clipPath="url(#wyClip)">
        {inside < 1 ? (
          <g transform={`translate(${x} ${y}) scale(${z}) translate(${-focus.x} ${-focus.y})`}>
            <image href={tex('skin')} x={-150} y={-290} width={300} height={290} opacity={lerp(1, 0.2, xray)} />
            {xray > 0 ? <g opacity={xray}><Bones glow={bone} arm={arm} /></g> : null}
            {(['l', 'r'] as const).map((s) => {
              const box = {x: s === 'r' ? 0 : -120, y: -236, width: 120, height: 120};
              return (
                <g key={s}>
                  <image href={tex(`pec-${s}`)} {...box} opacity={lerp(1, 0.1, xray)} style={{filter: 'brightness(1.12)'}} />
                  {xray < 1 ? <image href={tex(`upper-${s}`)} {...box} opacity={1 - xray} style={{filter: 'brightness(0.8)'}} /> : null}
                  {trace > 0 ? (
                    <g transform={s === 'l' ? 'scale(-1 1)' : undefined}>
                      <g mask="url(#wyWipe)"><g transform={s === 'l' ? 'scale(-1 1)' : undefined}><image href={tex(`upper-${s}`)} {...box} style={{filter: 'brightness(1.1)'}} /></g></g>
                      <path d="M70 -217 C92 -211 118 -210 136 -207.5 L143 -200 C126 -195 108 -190 72 -192 Z" fill="url(#wyTendon)" opacity={clamp(3 * trace - 2)} />
                    </g>
                  ) : null}
                </g>
              );
            })}
            <g opacity={xray}><Strands k={trace} /></g>
          </g>
        ) : null}
        {inside > 0 ? (
          <g opacity={inside}>
            <g transform={`translate(${x} ${y}) rotate(${FIBRE_ANGLE}) scale(${(r / 330) * lerp(0.35, 1, smooth(clamp((dive - 0.4) / 0.6)))})`}><Fibres load={load} squeeze={squeeze} t={t} /></g>
            {arrow > 0 ? <g opacity={clamp(arrow * 1.6)}><g transform={`translate(${x} ${y})`}><Arrow deg={FIBRE_ANGLE * k} move={squeeze} ok={load} s={(r / 330) * lerp(0.7, 1, arrow)} /></g></g> : null}
          </g>
        ) : null}
        <circle cx={x} cy={y} r={r} fill="url(#wyEdge)" opacity={Math.max(xray, dive)} />
      </g>
      <circle cx={x} cy={y} r={r - 3} fill="none" stroke={LIME} strokeWidth={6} />
    </g>
  );
};
