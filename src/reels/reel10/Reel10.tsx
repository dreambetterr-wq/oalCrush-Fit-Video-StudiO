/**
 * Reel #10 — "HOW FAR TO RUN FOR 1 KG OF FAT?" GoalCrush Fit narrated explainer (EN, ~88 s, 1080×1920).
 * Dark charcoal, lime for numbers, light blue for the second idea. Headline top-left, word captions
 * at y≈1330 (clear of the bottom 20 % / right 12 % app UI). The 3D runner (Runner3D) carries the hook,
 * the recap, the maths, "movement matters" and the end; everything else is flat 2D.
 */
import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {Captions, Logo} from '../kit';
import {project, Runner3D} from './Runner3D';
import {backOut, C, clamp01, easeInOut, easeOut, lerp, lin, pop, scene, type SceneId, SCENES, SECONDS, smooth, T} from './story';

const W = 1080;
const fmt = (v: number, d = 0) => v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
const w = (line: number, prefix: string, nth = 0) => T.word(line, prefix, nth);
const inScene = (t: number, id: SceneId) => {
  const s = scene(id);
  return t >= s.start && t < s.end;
};
/** scene envelope: quick fade in / out */
const envOf = (t: number, id: SceneId) => {
  const s = scene(id);
  const first = SCENES[0].id === id;
  return Math.min(first ? 1 : lin(t, s.start, s.start + 0.22), id === 'end' ? 1 : 1 - lin(t, s.end - 0.18, s.end));
};

// ── shared bits ──
const Headline: React.FC<{t: number; a: number; l1: string; l2: string; c2?: string; instant?: boolean}> = ({t, a, l1, l2, c2 = C.lime, instant}) => {
  const k1 = instant ? 1 : pop(t, a, 0.4);
  const k2 = instant ? 1 : pop(t, a + 0.12, 0.4);
  const line = (txt: string, k: number, color: string) => (
    <div style={{overflow: 'hidden', paddingBottom: 4}}>
      <div style={{transform: `translateY(${(1 - k) * 100}%)`, opacity: k, color}}>{txt}</div>
    </div>
  );
  return (
    <div style={{position: 'absolute', left: 70, top: 170, right: 150, font: `800 86px/1.02 ${C.font}`, letterSpacing: -1, textTransform: 'uppercase'}}>
      {line(l1, k1, C.white)}
      {line(l2, k2, c2)}
    </div>
  );
};
const Chip: React.FC<{x: number; y: number; k: number; children: React.ReactNode; solid?: boolean; color?: string; size?: number}> = ({x, y, k, children, solid, color = C.lime, size = 40}) =>
  k <= 0.001 ? null : (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * backOut(k, 2.2)})`,
        opacity: clamp01(k * 2),
        padding: '10px 22px',
        borderRadius: 14,
        border: `3px solid ${color}`,
        background: solid ? color : 'rgba(20,21,23,0.85)',
        color: solid ? '#101112' : color,
        font: `800 ${size}px/1 ${C.font}`,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </div>
  );
const Op: React.FC<{x: number; y: number; k: number; children: string}> = ({x, y, k, children}) =>
  k <= 0.001 ? null : <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%,-50%)', opacity: k, color: C.dim, font: `700 44px/1 ${C.font}`}}>{children}</div>;
const Big: React.FC<{x: number; y: number; value: string; unit?: string; k: number; color?: string; size?: number; align?: 'left' | 'center'}> = ({x, y, value, unit, k, color = C.lime, size = 150, align = 'center'}) =>
  k <= 0.001 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(${align === 'center' ? '-50%' : '0'}, -50%) scale(${0.85 + 0.15 * easeOut(k)})`, transformOrigin: align === 'center' ? '50% 50%' : '0 50%', opacity: k, whiteSpace: 'nowrap', color, font: `800 ${size}px/1 ${C.font}`, letterSpacing: -2}}>
      {value}
      {unit ? <span style={{fontSize: size * 0.32, marginLeft: 12, letterSpacing: 0, color: C.white}}>{unit}</span> : null}
    </div>
  );
const Small: React.FC<{x: number; y: number; k: number; children: React.ReactNode; color?: string; size?: number; align?: 'left' | 'center'}> = ({x, y, k, children, color = C.dim, size = 30, align = 'center'}) =>
  k <= 0.001 ? null : (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(${align === 'center' ? '-50%' : '0'}, -50%)`, opacity: k, color, font: `700 ${size}px/1.2 ${C.font}`, letterSpacing: 2, textTransform: 'uppercase', whiteSpace: 'nowrap'}}>
      {children}
    </div>
  );
const Source: React.FC<{k: number; children: string}> = ({k, children}) => (
  <div style={{position: 'absolute', left: 70, top: 1262, opacity: 0.55 * k, color: C.dim, font: `500 22px/1.2 ${C.body}`}}>{children}</div>
);

/** battery: n cells, `fill` 0..1, optional drain from the top */
const Battery: React.FC<{x: number; y: number; s?: number; fill: number; label?: string; k?: number}> = ({x, y, s = 1, fill, label, k = 1}) => {
  const n = 10;
  const bw = 260, bh = 440;
  return (
    <svg style={{position: 'absolute', left: x - (bw / 2 + 20) * s, top: y - (bh / 2 + 40) * s, opacity: k}} width={(bw + 40) * s} height={(bh + 80) * s} viewBox={`-20 -40 ${bw + 40} ${bh + 80}`}>
      <rect x={bw / 2 - 45} y={-28} width={90} height={28} rx={8} fill={C.lime} />
      <rect x={0} y={0} width={bw} height={bh} rx={26} fill="none" stroke={C.lime} strokeWidth={8} />
      {Array.from({length: n}, (_, i) => {
        const cellK = clamp01(fill * n - i);
        const ch = (bh - 24) / n;
        return <rect key={i} x={14} y={bh - 12 - (i + 1) * ch + 4} width={bw - 28} height={ch - 8} rx={6} fill={C.lime} opacity={0.12 + 0.88 * cellK} />;
      })}
      {label ? (
        <text x={bw / 2} y={40} textAnchor="middle" fill="#101112" fontFamily="Poppins" fontWeight={800} fontSize={26} opacity={fill > 0.92 ? 1 : 0}>
          {label}
        </text>
      ) : null}
    </svg>
  );
};

/** soda cup: blue cup, lid, lime straw */
const Soda: React.FC<{x: number; y: number; s?: number; k: number}> = ({x, y, s = 1, k}) =>
  k <= 0.001 ? null : (
    <svg style={{position: 'absolute', left: x - 110 * s, top: y - 190 * s, opacity: clamp01(k * 2), transform: `scale(${0.7 + 0.3 * backOut(k, 2)})`}} width={220 * s} height={380 * s} viewBox="0 0 220 380">
      <line x1={128} y1={70} x2={160} y2={0} stroke={C.lime} strokeWidth={12} strokeLinecap="round" />
      <rect x={22} y={62} width={176} height={30} rx={12} fill="#e9eef2" />
      <path d="M36 96 L184 96 L166 370 L54 370 Z" fill={C.blue} />
      <path d="M44 150 L176 150 L172 210 L48 210 Z" fill="rgba(255,255,255,0.25)" />
      <circle cx={110} cy={270} r={34} fill="rgba(255,255,255,0.28)" />
    </svg>
  );
/** croissant: a crescent of five puffed segments, tips curled down */
const Croissant: React.FC<{x: number; y: number; s?: number; k: number}> = ({x, y, s = 1, k}) =>
  k <= 0.001 ? null : (
    <svg style={{position: 'absolute', left: x - 170 * s, top: y - 120 * s, opacity: clamp01(k * 2), transform: `scale(${0.7 + 0.3 * backOut(k, 2)})`}} width={340 * s} height={240 * s} viewBox="0 0 340 240">
      <path d="M22 196 C 30 95, 105 40, 170 40 C 235 40, 310 95, 318 196 C 300 160, 262 122, 170 118 C 78 122, 40 160, 22 196 Z" fill={C.lime} stroke="#6f9a24" strokeWidth={6} strokeLinejoin="round" />
      {[
        'M80 78 C 92 98, 100 112, 104 126',
        'M130 48 C 136 75, 138 98, 138 119',
        'M210 48 C 204 75, 202 98, 202 119',
        'M260 78 C 248 98, 240 112, 236 126',
      ].map((d, i) => (
        <path key={i} d={d} fill="none" stroke="#6f9a24" strokeWidth={6} strokeLinecap="round" />
      ))}
      <path d="M70 70 C 110 50, 140 46, 170 46" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth={6} strokeLinecap="round" />
    </svg>
  );
const Icon: React.FC<{x: number; y: number; k: number; kind: 'heart' | 'muscle' | 'lock'; label: string}> = ({x, y, k, kind, label}) => {
  if (k <= 0.001) return null;
  const glyph =
    kind === 'heart' ? (
      <path d="M50 78 C20 58 12 40 22 28 C32 16 46 22 50 32 C54 22 68 16 78 28 C88 40 80 58 50 78 Z" fill={C.lime} />
    ) : kind === 'muscle' ? (
      <g fill={C.lime}>
        <rect x={18} y={44} width={64} height={12} rx={4} />
        <rect x={14} y={32} width={12} height={36} rx={4} />
        <rect x={74} y={32} width={12} height={36} rx={4} />
        <rect x={6} y={38} width={8} height={24} rx={3} />
        <rect x={86} y={38} width={8} height={24} rx={3} />
      </g>
    ) : (
      <g>
        <path d="M34 46 V34 a16 16 0 0 1 32 0 V46" fill="none" stroke={C.lime} strokeWidth={7} />
        <rect x={26} y={46} width={48} height={36} rx={7} fill={C.lime} />
      </g>
    );
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%,-50%) scale(${0.5 + 0.5 * backOut(k, 2.4)})`, opacity: clamp01(k * 2), display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10}}>
      <svg width={130} height={130} viewBox="0 0 100 100">
        <circle cx={50} cy={50} r={46} fill="rgba(20,21,23,0.9)" stroke={C.lime} strokeWidth={3} />
        {glyph}
      </svg>
      <div style={{color: C.white, font: `800 30px/1 ${C.font}`, letterSpacing: 2, textTransform: 'uppercase'}}>{label}</div>
    </div>
  );
};

// ── scenes ──
const Hook: React.FC<{t: number}> = ({t}) => {
  const km = t * 3.1;
  return (
    <>
      <Headline t={t} a={0} l1="How far to run" l2="for 1 kg of fat?" instant />
      <Big x={70} y={440} value={fmt(km, 1)} unit="km" k={1} size={96} align="left" />
      <Small x={74} y={510} k={1} align="left" size={24}>
        and counting…
      </Small>
      <Chip x={880} y={440} k={pop(t, w(1, 'fat'), 0.35)}>
        1 KG FAT
      </Chip>
    </>
  );
};

const Recap: React.FC<{t: number}> = ({t}) => {
  const s = scene('recap');
  const MOUTH = project(t, new THREE.Vector3(0.13, 1.57, 0));
  const k = pop(t, s.start, 0.4);
  const co2 = pop(t, w(2, 'carbon'), 0.4);
  return (
    <>
      <Headline t={t} a={s.start} l1="Last time…" l2="" />
      <div style={{position: 'absolute', left: 80, top: 360, width: 820, height: 820, borderRadius: 28, border: `3px solid rgba(181,255,58,${0.55 * k})`, opacity: k}} />
      <Chip x={300} y={360} k={k} size={24} solid>
        PREVIOUSLY · WHERE DOES FAT GO?
      </Chip>
      {/* breath: three wisps drifting forward out of the mouth, every exhale */}
      <svg style={{position: 'absolute', left: 0, top: 0}} width={W} height={1920}>
        {[0, 1, 2].map((i) => {
          const ph = ((t - s.start) * 0.9 + i / 3) % 1;
          const x = MOUTH.x + ph * 230;
          const y = MOUTH.y - ph * 40 + i * 14 - 14;
          return <path key={i} d={`M${x} ${y} q 25 -18 50 0 t 50 0`} fill="none" stroke={C.blue} strokeWidth={5} strokeLinecap="round" opacity={(1 - ph) * k * 0.9} />;
        })}
      </svg>
      <Chip x={700} y={470} k={co2} size={46}>
        FAT → CO₂
      </Chip>
    </>
  );
};

const Energy: React.FC<{t: number}> = ({t}) => {
  const s = scene('energy');
  const e = w(4, 'Energy');
  const out = 1 - lin(t, e - 0.15, e + 0.05);
  return (
    <>
      <div style={{opacity: out}}>
        <Headline t={t} a={s.start} l1="What makes" l2="it leave?" />
      </div>
      <Big x={W / 2} y={820} value="ENERGY." k={pop(t, e - 0.05, 0.3)} size={190} />
    </>
  );
};

const BatteryScene: React.FC<{t: number}> = ({t}) => {
  const s = scene('battery');
  const a = w(5, 'stores');
  const b = w(5, 'calories') + 0.3;
  const f = smooth(lin(t, a, b));
  return (
    <>
      <Headline t={t} a={s.start} l1="1 kg of fat =" l2="a battery" />
      <Battery x={W / 2} y={760} fill={f} label="1 KG FAT" />
      <Big x={W / 2} y={1100} value={fmt(Math.round(7700 * f))} unit="kcal" k={pop(t, s.start + 0.2)} size={120} />
      <Source k={pop(t, s.start + 0.5)}>≈ 3,500 kcal per lb of body fat · Wishnofsky, 1958 (rounded)</Source>
    </>
  );
};

const Valve: React.FC<{t: number}> = ({t}) => {
  const s = scene('valve');
  const food = pop(t, w(6, 'eat'), 0.4);
  const need = pop(t, w(6, 'use'), 0.4);
  const open = smooth(lin(t, w(6, 'more'), w(6, 'more') + 0.5));
  const drain = 1 - 0.12 * open;
  const flow = (t * 1.6) % 1;
  return (
    <>
      <Headline t={t} a={s.start} l1="Used only when" l2="you need more" c2={C.blue} />
      <Battery x={260} y={820} s={0.62} fill={drain} label="1 KG FAT" />
      <Small x={260} y={1020} k={1} color={C.white} size={30}>
        7,700 kcal
      </Small>
      <svg style={{position: 'absolute', left: 0, top: 0}} width={W} height={1920}>
        <line x1={360} y1={820} x2={660} y2={820} stroke={C.faint} strokeWidth={6} />
        {/* the valve */}
        <g transform={`translate(510 820) rotate(${90 * (1 - open)})`}>
          <circle r={26} fill={C.bg} stroke={C.lime} strokeWidth={5} />
          <line x1={-18} y1={0} x2={18} y2={0} stroke={C.lime} strokeWidth={6} />
        </g>
        {open > 0.5 ? [0, 1, 2].map((i) => <circle key={i} cx={380 + ((flow + i / 3) % 1) * 260} cy={820} r={7} fill={C.lime} opacity={open} />) : null}
        <circle cx={760} cy={820} r={100} fill="none" stroke={C.white} strokeWidth={5} />
        <text x={760} y={832} textAnchor="middle" fill={C.white} fontFamily="Poppins" fontWeight={800} fontSize={34}>
          BODY
        </text>
        <g opacity={food}>
          <line x1={760} y1={520} x2={760} y2={700} stroke={C.white} strokeWidth={5} />
          <path d="M744 690 L760 716 L776 690 Z" fill={C.white} />
          <text x={760} y={500} textAnchor="middle" fill={C.white} fontFamily="Poppins" fontWeight={700} fontSize={28} letterSpacing={2}>
            FOOD IN
          </text>
        </g>
        <g opacity={need}>
          <line x1={760} y1={924} x2={760} y2={1080} stroke={C.lime} strokeWidth={5} />
          <path d="M744 1070 L760 1096 L776 1070 Z" fill={C.lime} />
          <text x={760} y={1140} textAnchor="middle" fill={C.lime} fontFamily="Poppins" fontWeight={700} fontSize={28} letterSpacing={2}>
            ENERGY NEEDED
          </text>
        </g>
      </svg>
    </>
  );
};

const Maths: React.FC<{t: number}> = ({t}) => {
  const s = scene('maths');
  const r1 = 1 - smooth(lin(t, w(10, 'whole'), w(10, 'whole') + 0.4)) * 0.6;
  const kmK = lin(t, w(10, 'About'), w(10, 'kilometres') + 0.4);
  const mar = pop(t, w(11, 'marathons') - 0.3, 0.4);
  return (
    <>
      <Headline t={t} a={s.start} l1="Let's do" l2="the maths" />
      <div style={{opacity: r1}}>
        <Chip x={150} y={440} k={pop(t, w(8, '1'))} size={34}>
          1 kcal
        </Chip>
        <Op x={262} y={440} k={pop(t, w(8, 'kilo'))}>×</Op>
        <Chip x={380} y={440} k={pop(t, w(9, '70'))} size={34} color={C.blue}>
          70 kg
        </Chip>
        <Op x={490} y={440} k={pop(t, w(8, 'kilometre'))}>×</Op>
        <Chip x={598} y={440} k={pop(t, w(8, 'kilometre'))} size={34}>
          1 km
        </Chip>
        <Op x={704} y={440} k={pop(t, w(9, '70', 1))}>=</Op>
        <Chip x={830} y={440} k={pop(t, w(9, '70', 1))} size={34} solid>
          70 kcal
        </Chip>
      </div>
      <Chip x={190} y={540} k={pop(t, w(10, 'whole'))} size={34}>
        7,700 kcal
      </Chip>
      <Op x={335} y={540} k={pop(t, w(10, 'whole') + 0.2)}>÷</Op>
      <Chip x={500} y={540} k={pop(t, w(10, 'whole') + 0.3)} size={34}>
        70 kcal/km
      </Chip>
      <Op x={665} y={540} k={pop(t, w(10, 'About'))}>=</Op>
      <Chip x={790} y={540} k={pop(t, w(10, '110'))} size={34} solid>
        110 km
      </Chip>
      <Big x={W / 2} y={665} value={fmt(Math.round(110 * easeInOut(kmK)))} unit="km" k={pop(t, w(10, 'About') - 0.1)} size={140} />
      <Small x={W / 2} y={752} k={mar} color={C.white} size={40}>
        ≈ 2.6 marathons
      </Small>
      <Source k={pop(t, w(8, 'Running'))}>≈ 1 kcal per kg per km · Margaria et al., 1963 (rounded)</Source>
    </>
  );
};

const Other: React.FC<{t: number}> = ({t}) => {
  const s = scene('other');
  const g0 = w(14, 'Skip');
  const icons = 1 - smooth(lin(t, g0 - 0.2, g0 + 0.2));
  const grid = pop(t, g0, 0.3);
  const days = Math.floor(30 * clamp01(lin(t, g0 + 0.2, w(15, 'calories') + 0.2)));
  const kg = pop(t, w(15, 'Roughly'), 0.4);
  const gridOut = 1 - lin(t, w(15, 'Roughly') - 0.1, w(15, 'Roughly') + 0.2);
  return (
    <>
      <Headline t={t} a={s.start} l1="The other" l2="side" c2={C.blue} />
      <div style={{opacity: icons}}>
        <Soda x={300} y={780} k={pop(t, w(13, 'soda'), 0.45)} />
        <Big x={300} y={1040} value="≈200" unit="kcal" k={pop(t, w(13, '200'))} size={80} color={C.blue} />
        <Croissant x={760} y={800} k={pop(t, w(13, 'croissant'), 0.45)} />
        <Big x={760} y={1040} value="≈250" unit="kcal" k={pop(t, w(13, '250'))} size={80} />
      </div>
      {grid > 0 && gridOut > 0 ? (
        <div style={{opacity: Math.min(grid, gridOut)}}>
          <Small x={W / 2} y={470} k={1} size={28}>
            One month · skip ≈230 kcal a day
          </Small>
          {Array.from({length: 30}, (_, i) => {
            const cx = 190 + (i % 6) * 140, cy = 560 + Math.floor(i / 6) * 120;
            const on = i < days;
            return (
              <div key={i} style={{position: 'absolute', left: cx - 52, top: cy, width: 104, height: 96, borderRadius: 16, border: `3px solid ${on ? C.lime : C.faint}`, background: on ? 'rgba(181,255,58,0.14)' : 'transparent'}}>
                {on ? (
                  <svg width={98} height={90} viewBox="0 0 98 90">
                    <path d="M28 46 L44 62 L72 30" fill="none" stroke={C.lime} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null}
              </div>
            );
          })}
          <Big x={W / 2} y={1200} value={`−${fmt(days * 230)}`} unit="kcal" k={1} size={100} />
        </div>
      ) : null}
      {kg > 0 ? (
        <>
          <Chip x={W / 2} y={800} k={kg} size={90}>
            ≈ 1 KG
          </Chip>
          <Small x={W / 2} y={920} k={kg} size={30}>
            on paper
          </Small>
        </>
      ) : null}
    </>
  );
};

const Outrun: React.FC<{t: number}> = ({t}) => {
  const s = scene('outrun');
  const a = w(16, 'outrun') - 0.2;
  const k = smooth(lin(t, a, a + 1.4));
  return (
    <>
      <Headline t={t} a={s.start} l1="You can't" l2="outrun a bad diet" />
      <Soda x={210} y={760} s={0.85} k={pop(t, s.start + 0.1, 0.4)} />
      <Op x={390} y={760} k={pop(t, s.start + 0.3)}>=</Op>
      <Big x={680} y={720} value={fmt(2.9 * k, 1)} unit="km run" k={pop(t, s.start + 0.3)} size={130} />
      <svg style={{position: 'absolute', left: 470, top: 810}} width={460} height={40}>
        <line x1={10} y1={20} x2={450} y2={20} stroke={C.faint} strokeWidth={6} strokeLinecap="round" />
        <line x1={10} y1={20} x2={10 + 440 * k} y2={20} stroke={C.lime} strokeWidth={6} strokeLinecap="round" />
        <circle cx={10 + 440 * k} cy={20} r={12} fill={C.lime} />
      </svg>
      <Small x={680} y={890} k={pop(t, s.start + 0.6)} size={26}>
        ≈200 kcal ÷ 70 kcal/km
      </Small>
    </>
  );
};

const Movement: React.FC<{t: number}> = ({t}) => {
  const s = scene('movement');
  return (
    <>
      <Headline t={t} a={s.start} l1="But movement" l2="still matters" />
      <Icon x={250} y={620} k={pop(t, w(18, 'heart'), 0.4)} kind="heart" label="Heart" />
      <Icon x={830} y={760} k={pop(t, w(18, 'muscles'), 0.4)} kind="muscle" label="Muscles" />
      <Icon x={210} y={1080} k={pop(t, w(18, 'off'), 0.4)} kind="lock" label="Keeps it off" />
    </>
  );
};

const Slider: React.FC<{x: number; k: number; color: string; label: string; value: string; sub: string; t: number; a: number}> = ({x, k, color, label, value, sub, t, a}) => {
  const top = 520, bot = 1060;
  const y = lerp(bot, top + 80, easeInOut(k));
  return (
    <>
      <svg style={{position: 'absolute', left: x - 30, top: top - 20}} width={60} height={bot - top + 60}>
        <line x1={30} y1={20} x2={30} y2={bot - top + 20} stroke={C.faint} strokeWidth={6} strokeLinecap="round" />
        <line x1={30} y1={y - top + 20} x2={30} y2={bot - top + 20} stroke={color} strokeWidth={6} strokeLinecap="round" />
        <circle cx={30} cy={y - top + 20} r={20} fill={C.bg} stroke={color} strokeWidth={6} />
      </svg>
      <Small x={x} y={bot + 60} k={1} color={color} size={30}>
        {label}
      </Small>
      <Small x={x} y={y - 120} k={pop(t, a + 0.3)} color={C.white} size={36}>
        {value}
      </Small>
      <Small x={x} y={y - 72} k={pop(t, a + 0.3)} size={22}>
        {sub}
      </Small>
    </>
  );
};
const Both: React.FC<{t: number}> = ({t}) => {
  const s = scene('both');
  const m = w(19, 'move');
  const e = w(19, 'eat');
  const km = smooth(lin(t, m, m + 0.8));
  const ke = smooth(lin(t, e, e + 0.8));
  const deficit = 150 * km + 225 * ke;
  const barH = (deficit / 375) * 440;
  return (
    <>
      <Headline t={t} a={s.start} l1="Best deal:" l2="both" />
      <Slider x={170} k={km} color={C.lime} label="Move +" value="+150 kcal" sub="≈ 30 min walk" t={t} a={m} />
      <Slider x={455} k={ke} color={C.blue} label="Eat −" value="−225 kcal" sub="one snack less" t={t} a={e} />
      <svg style={{position: 'absolute', left: 680, top: 600}} width={220} height={480}>
        <rect x={40} y={20} width={140} height={440} rx={14} fill="none" stroke={C.faint} strokeWidth={4} />
        <rect x={40} y={460 - barH} width={140} height={barH} rx={14} fill={C.lime} opacity={0.9} />
      </svg>
      <Big x={790} y={540} value={fmt(Math.round(deficit))} unit="kcal" k={pop(t, m)} size={84} />
      <Small x={790} y={1120} k={1} size={30} color={C.white}>
        Deficit / day
      </Small>
    </>
  );
};

const Catch: React.FC<{t: number}> = ({t}) => {
  const s = scene('catch');
  const x0 = 130, y0 = 520, gw = 820, gh = 600;
  const paper = smooth(lin(t, w(20, 'straight') - 0.2, w(20, 'line') + 0.4));
  const real = smooth(lin(t, w(21, 'lighter') - 0.3, w(21, 'down') + 0.3));
  const curve = (u: number) => [x0 + u * gw, y0 + gh * 0.85 * (1 - Math.exp(-2.2 * u)) / (1 - Math.exp(-2.2))] as const;
  const pts = Array.from({length: 61}, (_, i) => curve((i / 60) * real));
  const end = pts[pts.length - 1];
  return (
    <>
      <Headline t={t} a={s.start} l1="One" l2="catch" />
      <svg style={{position: 'absolute', left: 0, top: 0}} width={W} height={1920}>
        <g opacity={pop(t, s.start + 0.2)}>
          <line x1={x0} y1={y0 - 20} x2={x0} y2={y0 + gh} stroke={C.white} strokeWidth={4} />
          <line x1={x0} y1={y0 + gh} x2={x0 + gw} y2={y0 + gh} stroke={C.white} strokeWidth={4} />
          <text x={x0 + 16} y={y0 - 34} fill={C.dim} fontFamily="Poppins" fontWeight={700} fontSize={26} letterSpacing={2}>
            WEIGHT LOST ↓
          </text>
          <text x={x0 + gw} y={y0 + gh + 50} textAnchor="end" fill={C.dim} fontFamily="Poppins" fontWeight={700} fontSize={26} letterSpacing={2}>
            MONTHS →
          </text>
        </g>
        <line x1={x0} y1={y0} x2={x0 + gw * paper} y2={y0 + gh * paper} stroke={C.white} strokeWidth={5} strokeDasharray="16 14" opacity={0.75} />
        {paper > 0.95 ? (
          <text x={x0 + gw * 0.5 + 30} y={y0 + gh * 0.5 - 20} fill={C.white} fontFamily="Poppins" fontWeight={700} fontSize={30} opacity={0.75}>
            on paper
          </text>
        ) : null}
        {real > 0 ? (
          <>
            <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke={C.lime} strokeWidth={8} strokeLinecap="round" />
            <circle cx={end[0]} cy={end[1]} r={14} fill={C.lime} />
            {real > 0.9 ? (
              <text x={x0 + gw - 10} y={end[1] - 30} textAnchor="end" fill={C.lime} fontFamily="Poppins" fontWeight={800} fontSize={34}>
                real
              </text>
            ) : null}
          </>
        ) : null}
      </svg>
      <Source k={pop(t, s.start + 0.4)}>Schematic · body adapts as weight drops · Hall et al., Lancet 2011</Source>
    </>
  );
};

const SmallWins: React.FC<{t: number}> = ({t}) => {
  const s = scene('small');
  const n = Math.floor(365 * smooth(lin(t, s.start + 0.2, scene('small').end - 0.3)));
  const cols = 19;
  return (
    <>
      <Headline t={t} a={s.start} l1="Small changes" l2="you keep, win" />
      {Array.from({length: 365}, (_, i) => {
        const cx = 120 + (i % cols) * 46, cy = 480 + Math.floor(i / cols) * 36;
        return <div key={i} style={{position: 'absolute', left: cx - 13, top: cy - 13, width: 26, height: 26, borderRadius: 13, background: i < n ? C.lime : C.faint}} />;
      })}
      <Small x={W / 2} y={1210} k={pop(t, s.start + 0.3)} size={28}>
        One year · one small habit a day
      </Small>
    </>
  );
};

const OneLine: React.FC<{t: number}> = ({t}) => {
  const s = scene('oneline');
  const r1 = pop(t, w(23, 'kilo'));
  const tab = smooth(lin(t, w(24, 'faster') - 0.1, w(24, 'faster') + 0.5));
  const trk = smooth(lin(t, w(24, 'track') - 0.3, w(24, 'track') + 1.6));
  const r3 = pop(t, w(25, 'breathe'));
  return (
    <>
      <Headline t={t} a={s.start} l1="The maths" l2="in one line" />
      <Battery x={150} y={500} s={0.28} fill={1} k={r1} />
      <Big x={240} y={490} value="7,700" unit="kcal" k={r1} size={96} align="left" />
      <Small x={244} y={560} k={r1} size={24} align="left">
        ≈ 1 kg of body fat
      </Small>
      <Small x={90} y={690} k={pop(t, S24(t))} size={26} align="left" color={C.lime}>
        Table · eat less
      </Small>
      <Bar y={730} k={tab} color={C.lime} show={pop(t, S24(t))} />
      <Small x={90} y={800} k={pop(t, S24(t))} size={26} align="left" color={C.blue}>
        Track · run more
      </Small>
      <Bar y={840} k={trk * 0.45} color={C.blue} show={pop(t, S24(t))} />
      <Chip x={170} y={1010} k={r3} size={34}>
        1 kg
      </Chip>
      <Op x={290} y={1010} k={r3}>→</Op>
      <Big x={370} y={1010} value="2.8" unit="kg CO₂" k={pop(t, w(25, '3'))} size={110} align="left" />
      <Source k={r3}>Meerman & Brown, BMJ 2014 · 1 kg of fat → ≈ 2.8 kg CO₂ exhaled</Source>
    </>
  );
};
const S24 = (_t: number) => T.S(24);
const Bar: React.FC<{y: number; k: number; color: string; show: number}> = ({y, k, color, show}) => (
  <svg style={{position: 'absolute', left: 90, top: y - 14, opacity: show}} width={900} height={28}>
    <rect x={0} y={0} width={900} height={28} rx={14} fill={C.faint} />
    <rect x={0} y={0} width={Math.max(28, 900 * k)} height={28} rx={14} fill={color} />
  </svg>
);

const End: React.FC<{t: number}> = ({t}) => {
  const s = scene('end');
  const logo = lin(t, T.speechEnd + 0.2, T.speechEnd + 1.6);
  return (
    <>
      <Headline t={t} a={s.start} l1="That's the maths" l2="of burning fat." />
      <Logo x={W / 2} y={600} k={logo} scale={0.42} />
    </>
  );
};

const SCENE_EL: Record<SceneId, React.FC<{t: number}>> = {
  hook: Hook,
  recap: Recap,
  energy: Energy,
  battery: BatteryScene,
  valve: Valve,
  maths: Maths,
  other: Other,
  outrun: Outrun,
  movement: Movement,
  both: Both,
  catch: Catch,
  small: SmallWins,
  oneline: OneLine,
  end: End,
};

const Cover: React.FC<{at: number}> = ({at}) => (
  <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0d0e0f 100%)`, overflow: 'hidden'}}>
    <Runner3D t={at} />
    <div style={{position: 'absolute', left: 70, right: 140, top: 200, font: `800 112px/1.0 ${C.font}`, letterSpacing: -2, textTransform: 'uppercase', color: C.white}}>
      How far
      <br />
      to run for
      <br />
      <span style={{color: C.lime}}>1 kg of fat?</span>
    </div>
    <Chip x={540} y={1330} k={1} size={56}>
      ? KM
    </Chip>
  </AbsoluteFill>
);

export const Reel10: React.FC<{voice?: boolean; cover?: boolean; coverAt?: number}> = ({voice = true, cover = false, coverAt = 1.12}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  if (cover) return <Cover at={coverAt} />;
  const cur = SCENES.find((s) => t >= s.start && t < s.end) ?? SCENES[SCENES.length - 1];
  const El = SCENE_EL[cur.id];
  const capOff = cur.id === 'energy' && t > w(4, 'Energy') - 0.2;
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0d0e0f 100%)`, overflow: 'hidden'}}>
      <Runner3D t={t} />
      <AbsoluteFill style={{opacity: envOf(t, cur.id)}}>
        <El t={t} />
      </AbsoluteFill>
      {capOff
        ? null
        : T.lines.map((l) => (t > l.start - 0.3 && t < l.end + 0.6 ? <Captions key={l.id} words={l.words} t={t} y={1330} /> : null))}
      {voice
        ? T.lines.map((l) => (
            <Sequence key={l.id} from={Math.round(l.start * fps)} durationInFrames={Math.ceil((l.end - l.start + 0.3) * fps)}>
              <Audio src={staticFile(l.file)} />
            </Sequence>
          ))
        : null}
    </AbsoluteFill>
  );
};
export const REEL10_SECONDS = SECONDS;
export {THREE, inScene};
