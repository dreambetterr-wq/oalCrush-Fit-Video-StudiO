import React from 'react';
import {AbsoluteFill, Audio, Easing, Img, staticFile, useCurrentFrame} from 'remotion';
import {Logo} from '../../../reels/kit';
import {BRAND} from '../../brand';
import THIGH from '../../../../public/gcf/movekit/barbell-squat/thigh.json';
import VO from './vo-v4.json';
import {
  Backdrop, BODY, Beams, C, Cam, cl, COL, Dust, FEET, FLOOR, GREEN, H1, idx, k01, layerTf, RED, S, Slam, stagePt, Team, TeamTag, toScreen, TR, win, X0,
} from './MovekitSquatV2';

/**
 * EXPERIMENT V4 · MoveKit DEEP vs HALF squat with narration (≈35 s, 1080×1920, 30 fps).
 * Movement, mannequins and environment are V3's (imported). Everything that explains is driven by the voice-over's
 * real word timings (vo-v4.json, scripts/gcf/movekit/build-vo-v4.py): headlines appear on the spoken word, chart bars
 * grow on the spoken number, and the muscle the narrator names lights up on both lifters:
 *   quadriceps / gluteus maximus: per-muscle masks of the source's own overlay (build-masks-v4.py), the muscles not
 *   being discussed are desaturated meanwhile; adductors: an x-ray overlay on the inner thigh (they are hidden in this
 *   side view and the source has no overlay for them), placed on each frame's measured thigh axis (thigh.json).
 * Science: Kubo et al. 2019, Eur J Appl Physiol 119:1933-42 (17 young men, 10 weeks, MRI muscle volume).
 */
const FPS = 30;
export const MK4_SECONDS = 35;
type Ph = {id: string; start: number; end: number; words: {text: string; start: number; end: number}[]};
const PH = (VO as unknown as {phrases: Ph[]}).phrases;
const P = (id: string) => PH.find((p) => p.id === id)!;
/** start time of the n-th word of a phrase (or the first word whose text starts with `w`) */
const W = (id: string, w: number | string) => {
  const ws = P(id).words;
  return typeof w === 'number' ? ws[w].start : ws.find((x) => x.text.replace(/[^\w.%]/g, '').toLowerCase().startsWith(w.toLowerCase()))!.start;
};

// key times (s)
const T = {
  q: P('question').start,
  study: P('study').start,
  n17: W('study', '17'),
  n10: W('study', '10'),
  twist: P('twist').start,
  quads: P('quads').start,
  glutes: P('glutes').start,
  bigger: W('glutes', 'bigger'),
  g67: W('glutesNum', '6.7'),
  g22: W('glutesNum', '2.2'),
  add: P('adductors').start,
  a62: W('adductorsNum', '6.2'),
  a27: W('adductorsNum', '2.7'),
  concl: P('conclusion').start,
  cGlutes: W('conclusion', 'glutes'),
  cAdd: W('conclusion', 'adductors'),
  cStudy: W('conclusion', 'this'),
  quads2: P('quadsAgain').start,
  similar: P('similar').start,
  cta: P('cta').start,
  ctaOr: W('cta', 'or'),
  ctaHalf: W('cta', 3),
  ctaEnd: P('cta').end,
};
// layout phases
const CHARTS_FROM = T.quads - 0.1;
const SUMMARY_FROM = T.concl - 0.1;
const CTA_FROM = T.cta - 0.15;

// ── camera (V3 system: shots with hard cuts, eased framing, handheld drift, impact shake)
type Shot = {from: number; to: number; a: Cam; b: Cam; e?: (x: number) => number};
const io = Easing.inOut(Easing.cubic);
const SHOTS: Shot[] = [
  {from: 0, to: 1.9, a: {s: 1.42, cx: 540, cy: 1150, r: -1.6}, b: {s: 1.22, cx: 540, cy: 1110, r: -0.4}, e: Easing.out(Easing.cubic)},
  {from: 1.9, to: T.study - 0.05, a: {s: 1.22, cx: 540, cy: 1110, r: -0.4}, b: {s: 1.0, cx: 540, cy: 1000, r: 0}},
  {from: T.study - 0.05, to: T.twist - 0.05, a: {s: 1.0, cx: 540, cy: 1010, r: 0.4}, b: {s: 1.12, cx: 540, cy: 1070, r: -0.3}, e: io},
  {from: T.twist - 0.05, to: CHARTS_FROM, a: {s: 1.5, cx: 300, cy: 1150, r: -0.8}, b: {s: 1.64, cx: 310, cy: 1170, r: 0.4}, e: io},
  {from: CHARTS_FROM, to: T.glutes - 0.1, a: {s: 0.88, cx: 540, cy: 800, r: 0}, b: {s: 0.92, cx: 540, cy: 810, r: 0.3}, e: io},
  {from: T.glutes - 0.1, to: T.add - 0.1, a: {s: 0.9, cx: 520, cy: 800, r: -0.3}, b: {s: 0.98, cx: 520, cy: 830, r: 0.2}, e: io},
  {from: T.add - 0.1, to: SUMMARY_FROM, a: {s: 0.9, cx: 560, cy: 800, r: 0.3}, b: {s: 0.98, cx: 560, cy: 830, r: -0.2}, e: io},
  {from: SUMMARY_FROM, to: CTA_FROM, a: {s: 0.54, cx: 540, cy: 400, r: 0}, b: {s: 0.57, cx: 540, cy: 430, r: 0}, e: io},
  {from: CTA_FROM, to: MK4_SECONDS, a: {s: 1.14, cx: 540, cy: 1070, r: 0.8}, b: {s: 0.98, cx: 540, cy: 1000, r: 0}},
];
const IMPACTS = [1.2, T.twist + 1.05, T.cta];
const camAt = (t: number): Cam => {
  const sh = SHOTS.find((x) => t >= x.from && t < x.to) ?? SHOTS[SHOTS.length - 1];
  const k = (sh.e ?? Easing.out(Easing.quad))(cl((t - sh.from) / (sh.to - sh.from)));
  const L = (a: number, b: number) => a + (b - a) * k;
  const shake = IMPACTS.reduce((m, at) => m + (t >= at ? Math.exp(-(t - at) * 9) : 0), 0);
  return {
    s: L(sh.a.s, sh.b.s) * (1 + 0.012 * shake),
    cx: L(sh.a.cx, sh.b.cx) + 2.5 * Math.sin(t * 1.3) + 1.5 * Math.sin(t * 2.7 + 1) + 9 * shake * Math.sin(t * 61),
    cy: L(sh.a.cy, sh.b.cy) + 2 * Math.sin(t * 1.1 + 2) + 7 * shake * Math.sin(t * 53 + 1),
    r: L(sh.a.r, sh.b.r) + 0.18 * Math.sin(t * 0.8),
  };
};
const CUTS = SHOTS.slice(1).map((s) => s.from);

// ── which muscle is being talked about (0..1 each), eased
const on = (t: number, a: number, b: number) => win(t, a, b, 0.25);
const focus = (t: number) => ({
  quads: Math.max(on(t, T.quads - 0.1, T.glutes - 0.1), on(t, T.quads2 - 0.05, T.cta - 0.2)),
  glutes: Math.max(on(t, T.glutes - 0.1, T.add - 0.1), on(t, T.cGlutes - 0.05, T.quads2 - 0.1)),
  adductors: Math.max(on(t, T.add - 0.1, T.concl), on(t, T.cAdd - 0.05, T.quads2 - 0.1)),
});
type Focus = ReturnType<typeof focus>;

const hex = (a: number) => Math.round(cl(a) * 255).toString(16).padStart(2, '0');
const maskCss = (url: string): React.CSSProperties => ({WebkitMaskImage: `url(${url})`, maskImage: `url(${url})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat'});

/** the adductor group seen "through" the thigh: from the pubis (front of the hip crease) along the back of the femur
 * to just above the inner knee, on this frame's measured thigh axis */
const AdductorXray: React.FC<{img: string; team: Team; k: number}> = ({img, team, k}) => {
  if (k <= 0.01) return null;
  const th = (THIGH as Record<string, number[]>)[img];
  if (!th) return null;
  const [hx, hy, kx, ky, w] = th;
  const P0 = stagePt(team, [hx, hy]);
  const P1 = stagePt(team, [kx, ky]);
  const ux = P1.x - P0.x;
  const uy = P1.y - P0.y;
  const len = Math.hypot(ux, uy);
  const u = [ux / len, uy / len];
  const n = [-u[1], u[0]]; // posterior side
  const ww = w * S;
  const at = (t: number, s: number) => [P0.x + u[0] * len * t + n[0] * ww * s, P0.y + u[1] * len * t + n[1] * ww * s];
  const pt = (p: number[]) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
  // tapered fan: wide origin near the hip, narrow insertion above the knee
  const a1 = at(0.08, -0.2);
  const a2 = at(0.12, 0.55);
  const b1 = at(0.86, 0.2);
  const b2 = at(0.9, 0.42);
  const c1 = at(0.5, -0.02);
  const c2 = at(0.5, 0.75);
  const d = `M ${pt(a1)} Q ${pt(c1)} ${pt(b1)} L ${pt(b2)} Q ${pt(c2)} ${pt(a2)} Z`;
  const id = `adx-${team}`;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', left: 0, top: 0, overflow: 'visible', opacity: k}}>
      <defs>
        <linearGradient id={id} x1={P0.x} y1={P0.y} x2={P1.x} y2={P1.y} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ff7a45" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ff3d2a" stopOpacity="0.75" />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#${id})`} style={{filter: 'blur(5px)', mixBlendMode: 'screen'}} />
      <path d={d} fill={`url(#${id})`} opacity={0.55} />
      {[0.15, 0.35, 0.55].map((s) => {
        const p = at(0.12, s);
        const q = at(0.86, 0.22 + s * 0.3);
        return <line key={s} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} stroke="#ffd0b8" strokeOpacity={0.45} strokeWidth={1.6} />;
      })}
      <path d={d} fill="none" stroke="#fff" strokeWidth={2.4} strokeDasharray="7 6" opacity={0.9} />
    </svg>
  );
};

/** bloom: 1 = V4 as approved; < 1 scales every glow layer (halo, muscle highlight, depth glow), nothing else */
const Lifter: React.FC<{team: Team; k: number; fo: Focus; depthGlow: number; bloom?: number}> = ({team, k, fo, depthGlow, bloom = 1}) => {
  const tr = TR[team];
  const img = tr.img[k];
  const c = COL[team];
  const d = cl(tr.depth[k]);
  const box: React.CSSProperties = {position: 'absolute', left: X0[team], top: FLOOR - FEET * S, width: C.w * S, height: C.h * S};
  const url = (p: string) => staticFile(`gcf/movekit/barbell-squat/${p}${img}.webp`);
  const anyFocus = Math.max(fo.quads, fo.glutes, fo.adductors);
  const live = 0.75 + 0.25 * d; // highlights breathe with the rep
  const layers: {m: string; glow: number; mute: number}[] = [
    {m: 'mq_', glow: fo.quads * live, mute: anyFocus * (1 - fo.quads)},
    {m: 'mg_', glow: fo.glutes * live, mute: anyFocus * (1 - fo.glutes)},
  ];
  const depthOnly = depthGlow * (1 - anyFocus) * Math.pow(d, 1.3);
  return (
    <div>
      <div style={{position: 'absolute', left: X0[team] + 300 * S - 200, top: FLOOR - 26, width: 400, height: 52, borderRadius: '50%', background: 'radial-gradient(ellipse, rgba(0,0,0,0.8) 0%, rgba(0,0,0,0.35) 45%, transparent 72%)'}} />
      <Img src={url('')} style={{...box, filter: `drop-shadow(0 0 ${1.5 * Math.min(1, bloom * 1.6)}px ${c}${hex(Math.min(1, bloom * 1.6))}) drop-shadow(0 0 ${20 * Math.sqrt(bloom)}px ${c}${hex(0.4 * bloom)}) brightness(${0.9 + 0.05 * d}) contrast(1.12)`}} />
      {/* masks must be decoded before capture */}
      {['m_', 'mq_', 'mg_'].map((m) => <Img key={m} src={url(m)} style={{position: 'absolute', width: 1, height: 1, opacity: 0}} />)}
      {layers.map((l) => (
        <React.Fragment key={l.m}>
          {l.mute > 0.01 ? <div style={{...box, ...maskCss(url(l.m)), background: '#8a8f99', mixBlendMode: 'saturation', opacity: 0.9 * l.mute}} /> : null}
          {l.glow > 0.01 ? (
            <>
              <div style={{...box, ...maskCss(url(l.m)), background: '#ff4a2a', mixBlendMode: 'screen', opacity: 0.6 * l.glow * bloom}} />
              <div style={{...box, ...maskCss(url(l.m)), background: '#ff7040', mixBlendMode: 'screen', opacity: 0.7 * l.glow * bloom, filter: `blur(${10 * Math.sqrt(bloom)}px)`}} />
            </>
          ) : null}
        </React.Fragment>
      ))}
      {depthOnly > 0.01 ? (
        <>
          <div style={{...box, ...maskCss(url('m_')), background: '#ff4a2a', mixBlendMode: 'screen', opacity: 0.55 * depthOnly * bloom}} />
          <div style={{...box, ...maskCss(url('m_')), background: '#ff6a3a', mixBlendMode: 'screen', opacity: 0.6 * depthOnly * bloom, filter: `blur(${9 * Math.sqrt(bloom)}px)`}} />
        </>
      ) : null}
      <AdductorXray img={img} team={team} k={fo.adductors} />
    </div>
  );
};

// ── typography
const pop = (t: number, at: number) => (t < at ? 0 : k01(t, at, at + 0.16, Easing.out(Easing.back(2.4))));
const Word: React.FC<{t: number; at: number; color?: string; children: React.ReactNode}> = ({t, at, color, children}) => {
  const k = pop(t, at);
  if (k <= 0) return null;
  return <span style={{display: 'inline-block', color, transform: `scale(${1.35 - 0.35 * k})`, opacity: cl((t - at) / 0.06)}}>{children}</span>;
};
/** headline block at the top; fades out at `until` */
const Head: React.FC<{t: number; from: number; until: number; children: React.ReactNode; size?: number; top?: number}> = ({t, from, until, children, size = 96, top = 170}) => {
  if (t < from - 0.02 || t > until + 0.02) return null;
  const o = 1 - k01(t, until - 0.18, until);
  return <div style={{position: 'absolute', left: 30, right: 30, top, textAlign: 'center', ...H1, fontSize: size, lineHeight: 1.04, opacity: o}}>{children}</div>;
};

// ── charts: Kubo et al. 2019, change in muscle volume after 10 weeks (mean %)
type Row = {key: keyof Focus; name: string; sub?: string; deep: number; half: number; sig: boolean; tDeep: number; tHalf: number; from: number};
const ROWS: Row[] = [
  {key: 'quads', name: 'QUADRICEPS', deep: 4.9, half: 4.6, sig: false, tDeep: T.quads + 0.35, tHalf: T.quads + 0.55, from: CHARTS_FROM},
  {key: 'glutes', name: 'GLUTEUS MAXIMUS', deep: 6.7, half: 2.2, sig: true, tDeep: T.g67, tHalf: T.g22, from: T.glutes - 0.1},
  {key: 'adductors', name: 'ADDUCTORS', sub: '(inner thigh)', deep: 6.2, half: 2.7, sig: true, tDeep: T.a62, tHalf: T.a27, from: T.add - 0.1},
];
const Chart: React.FC<{row: Row; t: number; big: boolean; hl: number}> = ({row, t, big, hl}) => {
  const maxW = big ? 600 : 520;
  const px = maxW / 7;
  const barH = big ? 62 : 38;
  const label = big ? 44 : 38;
  const val = big ? 54 : 44;
  return (
    <div style={{padding: big ? '26px 34px 26px' : '12px 26px 12px', borderRadius: 26, background: 'rgba(8,12,30,0.84)', border: `2px solid ${hl > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(150,175,255,0.22)'}`, boxShadow: '0 20px 60px rgba(0,0,0,0.5)'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: big ? 14 : 8}}>
        <div style={{fontFamily: BRAND.title, fontWeight: 800, fontSize: big ? 56 : 44, color: '#fff', letterSpacing: '0.01em', whiteSpace: 'nowrap'}}>
          {row.name}
          {row.sub ? <span style={{fontFamily: BRAND.body, fontWeight: 700, fontSize: big ? 36 : 30, color: BRAND.labelHi, marginLeft: 12}}>{row.sub}</span> : null}
        </div>
        <div style={{fontFamily: BRAND.body, fontWeight: 800, fontSize: big ? 32 : 28, padding: '6px 16px', borderRadius: 999, whiteSpace: 'nowrap', color: row.sig ? '#0a0f24' : '#fff', background: row.sig ? GREEN : 'rgba(150,175,255,0.22)'}}>{row.sig ? 'SIGNIFICANT' : 'NOT SIGNIFICANT'}</div>
      </div>
      {(['deep', 'half'] as Team[]).map((tm) => {
        const v = tm === 'deep' ? row.deep : row.half;
        const at = tm === 'deep' ? row.tDeep : row.tHalf;
        const k = t < at ? 0 : k01(t, at, at + 0.55, Easing.out(Easing.cubic));
        return (
          <div key={tm} style={{display: 'flex', alignItems: 'center', height: barH + 12}}>
            <div style={{width: big ? 250 : 210, fontFamily: BRAND.body, fontWeight: 800, fontSize: label, color: COL[tm], whiteSpace: 'nowrap'}}>{tm === 'deep' ? 'FULL' : 'HALF'}</div>
            <div style={{width: v * px * k, height: barH, borderRadius: 10, background: `linear-gradient(90deg, ${COL[tm]}77, ${COL[tm]})`, boxShadow: `0 0 ${k > 0.98 && t < at + 0.9 ? 30 : 12}px ${COL[tm]}aa`}} />
            <div style={{marginLeft: 18, fontFamily: BRAND.title, fontWeight: 800, fontSize: val, color: '#fff', opacity: cl((k - 0.35) * 2.5), fontVariantNumeric: 'tabular-nums'}}>+{v.toFixed(1)}%</div>
          </div>
        );
      })}
    </div>
  );
};
const NOTE = 'Change in muscle volume after 10 weeks · Kubo et al. 2019 · 17 young men · MRI';

export const MovekitSquatV4: React.FC<{bloom?: number; audio?: string}> = ({bloom = 1, audio = 'gcf/movekit/v4/mix.wav'}) => {
  const f = useCurrentFrame();
  const t = f / FPS;
  const cam = camAt(t);
  const k = idx(f);
  const d = {deep: TR.deep.depth[k], half: TR.half.depth[k]};
  const fo = focus(t);
  const lights = f === 0 ? 1 : t < 0.35 ? (Math.floor(t * 40) % 3 === 1 ? 0.35 : 1) : 1;
  const deepBoost = Math.max(on(t, T.cGlutes - 0.1, T.quads2 - 0.1) * 0.8, 0);
  const sweep = CUTS.map((at) => (t >= at && t < at + 0.35 ? (t - at) / 0.35 : -1)).find((v) => v >= 0) ?? -1;
  const flash = Math.max(f >= 1 ? 0.4 * Math.exp(-(t - 0.033) * 14) : 0, ...IMPACTS.map((at) => (t >= at ? 0.06 * Math.exp(-(t - at) * 18) : 0)));
  const depthGlow = t < CHARTS_FROM || t >= CTA_FROM ? 1 : 0;
  const head = (tm: Team) => toScreen(cam, stagePt(tm, [300, 30]));
  const single = t >= CHARTS_FROM && t < SUMMARY_FROM;
  const summary = t >= SUMMARY_FROM && t < CTA_FROM;
  const chartRow = single ? (t < T.glutes - 0.1 ? ROWS[0] : t < T.add - 0.1 ? ROWS[1] : ROWS[2]) : null;
  const chartIn = chartRow ? k01(t, chartRow.from, chartRow.from + 0.3) : 0;

  return (
    <AbsoluteFill style={{background: '#04060c', overflow: 'hidden'}}>
      <Backdrop cam={cam} t={t} lights={lights} deepBoost={deepBoost} pool={bloom === 1 ? 1 : 0.6} />
      <Dust cam={cam} t={t} front={false} lights={lights} />
      <Beams cam={cam} lights={lights} pulse={{deep: cl(d.deep), half: cl(d.half / 0.5)}} deepBoost={deepBoost} />
      <AbsoluteFill style={{transform: layerTf(cam, 1), transformOrigin: '0 0'}}>
        {(['deep', 'half'] as Team[]).map((tm) => (
          <Lifter key={tm} team={tm} k={k} fo={fo} depthGlow={depthGlow} bloom={bloom} />
        ))}
      </AbsoluteFill>
      <Dust cam={cam} t={t} front lights={lights} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 55%, transparent 42%, rgba(0,0,0,0.7) 100%)'}} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(2,4,10,0.85) 0%, rgba(2,4,10,0.35) 26%, transparent 40%, transparent 78%, rgba(2,4,10,0.85) 100%)'}} />
      {sweep >= 0 ? <AbsoluteFill style={{background: `linear-gradient(115deg, transparent ${-30 + sweep * 130}%, rgba(255,255,255,0.2) ${-15 + sweep * 130}%, transparent ${sweep * 130}%)`, mixBlendMode: 'screen'}} /> : null}

      {/* ── headlines, each on its spoken word */}
      {t < 1.94 ? (
        <Head t={t} from={0} until={1.92} size={128}>
          <Slam t={t} at={0.12} poster={f === 0} style={{color: GREEN}}>DEEP SQUAT</Slam>
          <br />
          <Slam t={t} at={W('hook', 'or')} poster={f === 0}>OR</Slam> <Slam t={t} at={W('hook', 'half')} poster={f === 0} style={{color: RED}}>HALF SQUAT?</Slam>
        </Head>
      ) : null}
      <Head t={t} from={T.q} until={T.study - 0.08} size={104}>
        <Word t={t} at={T.q}>WHICH ONE</Word> <Word t={t} at={W('question', 'builds')}>BUILDS</Word>
        <br />
        <Word t={t} at={W('question', 'more')} color={GREEN}>MORE MUSCLE?</Word>
      </Head>
      {t >= T.q + 0.2 && t < T.study ? (['deep', 'half'] as Team[]).map((tm) => <TeamTag key={tm} team={tm} x={head(tm).x} y={head(tm).y - 26} k={win(t, T.q + 0.2 + (tm === 'half' ? 0.1 : 0), T.study, 0.2)} />) : null}
      <Head t={t} from={T.study} until={T.twist - 0.08} size={128} top={200}>
        <div style={{...BODY, fontSize: 44, letterSpacing: '0.14em', color: '#fff', marginBottom: 18, opacity: k01(t, T.study, T.study + 0.25)}}>THE STUDY</div>
        <Word t={t} at={T.n17} color={GREEN}>17 MEN</Word>
        <br />
        <Word t={t} at={T.n10}>10 WEEKS</Word>
        <div style={{...BODY, fontSize: 40, marginTop: 20, opacity: k01(t, T.n10 + 0.3, T.n10 + 0.6)}}>Kubo et al. 2019 · MRI scans</div>
      </Head>
      <Head t={t} from={T.twist} until={CHARTS_FROM} size={112}>
        <Word t={t} at={T.twist}>HERE’S</Word> <Word t={t} at={W('twist', 'the')}>THE</Word>
        <br />
        <Word t={t} at={W('twist', 'twist')} color={GREEN}>TWIST…</Word>
      </Head>

      {/* single chart phase: headline + one large chart */}
      <Head t={t} from={T.quads} until={T.glutes - 0.1} size={88}>
        <Word t={t} at={T.quads}>QUADS:</Word> <Word t={t} at={W('quads', 'grew')} color={GREEN}>BOTH GREW</Word>
      </Head>
      <Head t={t} from={T.glutes} until={T.add - 0.1} size={88}>
        <Word t={t} at={T.bigger}>GLUTES:</Word>{' '}
        <Word t={t} at={T.g67} color={GREEN}>6.7%</Word> <Word t={t} at={W('glutesNum', 'versus')}>vs</Word> <Word t={t} at={T.g22} color={RED}>2.2%</Word>
      </Head>
      <Head t={t} from={T.add} until={T.concl - 0.1} size={88}>
        <Word t={t} at={T.add}>INNER THIGHS:</Word>
        <br />
        <Word t={t} at={T.a62} color={GREEN}>6.2%</Word> <Word t={t} at={W('adductorsNum', 'versus')}>vs</Word> <Word t={t} at={T.a27} color={RED}>2.7%</Word>
      </Head>
      {chartRow ? (
        <div style={{position: 'absolute', left: 50, right: 50, top: chartRow.key === 'adductors' ? 410 : 320, opacity: chartIn, transform: `translateY(${(1 - chartIn) * 30}px)`}}>
          <Chart row={chartRow} t={t} big hl={0} />
          <div style={{...BODY, fontSize: 34, marginTop: 12, textAlign: 'center', textShadow: '0 2px 12px #000'}}>{NOTE}</div>
        </div>
      ) : null}

      {/* summary: the three charts + the conclusion */}
      {summary ? (
        <>
          <Head t={t} from={SUMMARY_FROM} until={T.quads2 - 0.1} size={70} top={150}>
            <Word t={t} at={W('conclusion', 'deeper')}>DEEPER SQUATS:</Word>
            <br />
            <Word t={t} at={T.cGlutes} color={GREEN}>MORE GLUTES</Word> <Word t={t} at={T.cAdd} color={GREEN}>& ADDUCTORS</Word>
            <div style={{...BODY, fontSize: 40, color: '#fff', marginTop: 6, opacity: k01(t, T.cStudy, T.cStudy + 0.25)}}>(in this study)</div>
          </Head>
          <Head t={t} from={T.quads2} until={CTA_FROM} size={76} top={170}>
            <Word t={t} at={T.quads2}>QUADS?</Word> <Word t={t} at={T.similar} color={GREEN}>PRETTY SIMILAR</Word>
          </Head>
          <div style={{position: 'absolute', left: 60, right: 60, top: 440, display: 'flex', flexDirection: 'column', gap: 10, opacity: k01(t, SUMMARY_FROM, SUMMARY_FROM + 0.35)}}>
            {[ROWS[1], ROWS[2], ROWS[0]].map((r) => {
              const hl = r.key === 'quads' ? fo.quads : Math.max(fo.glutes * (r.key === 'glutes' ? 1 : 0), fo.adductors * (r.key === 'adductors' ? 1 : 0));
              const dimmed = Math.max(fo.quads, fo.glutes, fo.adductors) > 0.5 && hl < 0.5;
              return (
                <div key={r.key} style={{filter: dimmed ? 'brightness(0.45) saturate(0.6)' : undefined, transform: `scale(${1 + 0.02 * hl})`}}>
                  <Chart row={{...r, tDeep: SUMMARY_FROM, tHalf: SUMMARY_FROM}} t={t} big={false} hl={hl} />
                </div>
              );
            })}
          </div>
          <div style={{position: 'absolute', left: 60, right: 60, top: 372, ...BODY, fontSize: 32, textAlign: 'center', textShadow: '0 2px 12px #000', opacity: k01(t, SUMMARY_FROM, SUMMARY_FROM + 0.35)}}>{NOTE}</div>
        </>
      ) : null}

      {/* CTA */}
      {t >= CTA_FROM ? (
        <div style={{position: 'absolute', left: 30, right: 30, top: 200, textAlign: 'center'}}>
          <div style={{...H1, fontSize: 122}}>
            <Slam t={t} at={T.cta} style={{color: GREEN}}>TEAM DEEP</Slam>
          </div>
          <div style={{...H1, fontSize: 122, marginTop: 6}}>
            <Slam t={t} at={T.ctaOr}>OR</Slam> <Slam t={t} at={T.ctaHalf} style={{color: RED}}>TEAM HALF?</Slam>
          </div>
          <div style={{...H1, fontSize: 84, marginTop: 30, opacity: k01(t, T.ctaEnd + 0.1, T.ctaEnd + 0.3), transform: `scale(${0.8 + 0.2 * k01(t, T.ctaEnd + 0.1, T.ctaEnd + 0.35, Easing.out(Easing.back(2.5)))})`}}>WHO WINS?</div>
          <div style={{display: 'inline-block', marginTop: 22, padding: '16px 42px', borderRadius: 999, background: '#fff', color: '#0a0f24', fontFamily: BRAND.title, fontWeight: 800, fontSize: 60, opacity: k01(t, T.ctaEnd + 0.5, T.ctaEnd + 0.7)}}>COMMENT BELOW! 👇</div>
        </div>
      ) : null}
      {t >= T.ctaEnd + 0.7 ? <Logo x={540} y={1430} k={k01(t, T.ctaEnd + 0.7, T.ctaEnd + 1.6, (x) => x)} scale={0.8} /> : null}

      <AbsoluteFill style={{background: '#fff', opacity: flash, pointerEvents: 'none'}} />
      <Audio src={staticFile(audio)} />
    </AbsoluteFill>
  );
};

/** V4 with one change: glow / bloom reduced (figure halo, muscle highlight glow, depth glow, floor light pools). */
export const MK4B_BLOOM = 0.4;
export const MovekitSquatV4b: React.FC = () => <MovekitSquatV4 bloom={MK4B_BLOOM} />;
/** V4b + the dark documentary music bed (public/gcf/movekit/v4c/mix.wav: build-music-dark.py, build-mix-v4c.py). */
export const MovekitSquatV4c: React.FC = () => <MovekitSquatV4 bloom={MK4B_BLOOM} audio="gcf/movekit/v4c/mix.wav" />;
