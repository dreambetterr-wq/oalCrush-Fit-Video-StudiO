/**
 * Reel #12 — "The Stanford Sigh" (cyclic sighing), 1080×1920, 30 fps, 30 s, seamless loop.
 * Format: a breath curve scrolls right → left at constant speed, a dot rides it at the centre, the count
 * sits under the dot, the lungs fill like a glass of air (and widen a little), air flows down the trachea on
 * the inhales and back up on the exhale; a slow camera (hook push-in, closer on round 2). Then 3 end cards. Everything is
 * driven by breath.ts (one timeline). Text ≥ 42 px (source line 28 px at 84 %), x < 950, y < 1536.
 */
import React from 'react';
import {AbsoluteFill, Audio, Img, staticFile, useCurrentFrame} from 'remotion';
import {Logo} from '../kit';
import {countAt, fillAt, FPS, level, phaseAt, REST, SECONDS, segments, type Kind} from './breath';

const W = 1080;
const CX = 540;
const C = {
  bg: '#F6F3EC',
  green: '#2E8B1F',
  lime: '#B5FF3A',
  ink: '#0A2417',
  inkDim: 'rgba(10,36,23,0.62)',
  future: 'rgba(10,36,23,0.22)',
  serif: '"Fraunces", Georgia, serif',
  sans: '"Poppins", "Inter", sans-serif',
};

// ── motion system (motion-design skill): decelerate in (8 f), accelerate out (6 f) ──
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lin = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1e-4, b - a));
const bez = (x1: number, y1: number, x2: number, y2: number) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let s = x;
    for (let i = 0; i < 8; i++) {
      const e = ((ax * s + bx) * s + cx) * s - x;
      const d = (3 * ax * s + 2 * bx) * s + cx;
      if (Math.abs(e) < 1e-5 || Math.abs(d) < 1e-6) break;
      s -= e / d;
    }
    return ((ay * s + by) * s + cy) * s;
  };
};
const EMPH = bez(0.05, 0.7, 0.1, 1);
const ACC = bez(0.3, 0, 1, 1);
const IN_D = 8 / FPS;
const OUT_D = 6 / FPS;
const beat = (t: number, a: number, b: number) => (t < a || t >= b ? 0 : Math.min(EMPH(lin(t, a, a + IN_D)), 1 - ACC(lin(t, b - OUT_D, b))));

// ── curve geometry ──
const PX = 115; // px per second (constant scroll)
const Y0 = 770; // 0 % (empty lungs)
const H = 290; // 0 → 100 %
const yAt = (tau: number) => Y0 - H * level(tau);
const LABEL: Partial<Record<Kind, string>> = {in1: 'in', in2: '+ in', out: 'out'};

const Curve: React.FC<{t: number}> = ({t}) => {
  const pts: [number, number][] = [];
  for (let x = -12; x <= W + 12; x += 3) pts.push([x, yAt(t + (x - CX) / PX)]);
  const past = pts.filter(([x]) => x <= CX).concat([[CX, yAt(t)]]);
  const fut = [[CX, yAt(t)] as [number, number]].concat(pts.filter(([x]) => x > CX));
  const d = (p: [number, number][]) => p.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const fill = `${d(past)} L${CX} ${Y0 + 60} L${past[0][0]} ${Y0 + 60} Z`;
  const tA = t - CX / PX, tB = t + (W - CX) / PX;
  const labels = segments(tA - 1, tB + 1)
    .filter((s) => LABEL[s.kind])
    .map((s) => {
      // place the label on the steepest/most readable point: the segment's middle
      const tm = (s.start + s.end) / 2;
      const x = CX + (tm - t) * PX;
      const y = yAt(tm);
      const dy = (yAt(tm + 0.05) - yAt(tm - 0.05)) / (0.1 * PX);
      const ang = (Math.atan(dy) * 180) / Math.PI;
      const done = tm <= t;
      return {key: `${s.kind}${s.start.toFixed(2)}`, x, y, ang, done, text: LABEL[s.kind]!};
    });
  return (
    <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
      <defs>
        <linearGradient id="edge" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.08" stopColor="#fff" stopOpacity="1" />
          <stop offset={820 / W} stopColor="#fff" stopOpacity="1" />
          <stop offset={940 / W} stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id="edges">
          <rect x={0} y={0} width={W} height={1920} fill="url(#edge)" />
        </mask>
        <linearGradient id="under" x1="0" x2="0" y1={(Y0 - H) / 1920} y2={(Y0 + 60) / 1920} gradientUnits="objectBoundingBox">
          <stop offset="0" stopColor={C.lime} stopOpacity="0.32" />
          <stop offset="1" stopColor={C.lime} stopOpacity="0" />
        </linearGradient>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>
      <g mask="url(#edges)">
        <path d={fill} fill="url(#under)" />
        <path d={d(fut)} fill="none" stroke={C.future} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
        <path d={d(past)} fill="none" stroke={C.lime} strokeWidth={16} strokeOpacity={0.55} filter="url(#glow)" strokeLinecap="round" />
        <path d={d(past)} fill="none" stroke={C.green} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        {labels.map((l) => (
          <text
            key={l.key}
            x={0}
            y={0}
            transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)}) rotate(${l.ang.toFixed(1)}) translate(0 -30)`}
            textAnchor="middle"
            style={{font: `600 44px ${C.sans}`, fill: l.done ? C.green : C.inkDim}}
          >
            {l.text}
          </text>
        ))}
      </g>
    </svg>
  );
};

const Dot: React.FC<{t: number}> = ({t}) => {
  const y = yAt(t);
  const lv = level(t);
  return (
    <svg width={W} height={1920} style={{position: 'absolute', inset: 0}}>
      <defs>
        <radialGradient id="dg">
          <stop offset="0" stopColor={C.lime} stopOpacity="0.85" />
          <stop offset="1" stopColor={C.lime} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={CX} cy={y} r={52 + 14 * lv} fill="url(#dg)" opacity={0.55 + 0.45 * lv} />
      <circle cx={CX} cy={y} r={23} fill={C.green} stroke="#ffffff" strokeWidth={7} />
    </svg>
  );
};

const Count: React.FC<{t: number}> = ({t}) => {
  const c = countAt(t);
  if (!c) return null;
  const k = lin(t, c.at, c.at + 0.25);
  // the last number of each exhale fades just before the next round (and before the loop point)
  const tail = c.phase.kind === 'out' && c.n === 6 ? 1 - ACC(lin(t, c.phase.end - 0.4, c.phase.end - 0.12)) : 1;
  const o = (0.55 + 0.45 * EMPH(clamp01(k * 3))) * tail; // visible on the very frame its second starts
  if (o <= 0.001) return null;
  return (
    <div style={{position: 'absolute', left: CX, top: yAt(t) + 82, transform: `translate(-50%, -50%) scale(${1.22 - 0.22 * EMPH(k)})`, opacity: o, font: `700 78px/1 ${C.sans}`, color: C.green, textShadow: '0 0 18px rgba(181,255,58,0.6)'}}>
      {c.n}
    </div>
  );
};

const LUNGS_W = 520;
const LUNGS_CY = 1125;
const IMG = 1254; // lungs-transparent.png is 1254 × 1254 (its alpha is the glass)
const BOTTOM = 1215; // lowest point of the lobes (image px)
const APEX = 225; // top of the lobes: 100 % full
const TAU = Math.PI * 2;
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** the lungs as a glass that fills with air: same timeline (and easing) as the dot */
const Lungs: React.FC<{t: number}> = ({t}) => {
  const f = fillAt(t);
  const p = phaseAt(t);
  const surf = BOTTOM - (BOTTOM - APEX) * f;
  // the surface moves with the breath: livelier while filling, a splash on the top-up, calming on the exhale
  const speed = Math.abs(fillAt(t + 0.05) - fillAt(t - 0.05)) / 0.1; // fill per second
  let amp = 10 + 60 * speed;
  if (p.kind === 'in2' || (p.kind === 'out' && p.r < 4)) {
    const ts = p.kind === 'in2' ? p.start : p.start - 1;
    const dt = t - ts;
    amp += 34 * Math.exp(-dt / 0.45) * Math.abs(Math.sin(TAU * dt * 2.2));
  }
  if (p.kind === 'out') amp *= 1 - 0.5 * clamp01((p.r - 3) / 6); // the wave settles as the air leaves
  // periods 1.5 s and 2.5 s: whole numbers of cycles in 30 s, so the loop is seamless
  const wave = (x: number) => surf + amp * (0.65 * Math.sin((TAU * x) / 520 + (TAU * t) / 1.5) + 0.35 * Math.sin((TAU * x) / 310 - (TAU * t) / 2.5));
  const pts: string[] = [];
  for (let x = 0; x <= IMG; x += 12) pts.push(`${x} ${wave(x).toFixed(1)}`);
  const liquid = `M0 ${IMG} L${pts.join(' L')} L${IMG} ${IMG} Z`;
  const line = `M${pts.join(' L')}`;
  // tiny bubbles rising inside the liquid (periods that divide 30 s)
  const bubbles = Array.from({length: 14}, (_, i) => {
    const left = i % 2 === 0;
    const x = left ? 200 + rnd(i) * 330 : 730 + rnd(i) * 330;
    const per = [2.5, 3, 5][i % 3];
    const k = (((t + rnd(i + 20) * per) % per) + per) % per / per;
    const y = BOTTOM - 40 - k * (BOTTOM - 40 - APEX);
    const below = surf + 10 - y; // distance under the surface
    const o = clamp01(below / 60) * clamp01(k * 6) * 0.85;
    return {x: x + 10 * Math.sin(TAU * k * 2 + i), y, r: 7 + 7 * rnd(i + 40), o};
  }).filter((b) => b.o > 0.02);
  const glow = 0.25 + 0.75 * (f - 0.15) / 0.85;
  // the chest: the lungs widen a little more than they lengthen (ribs out, diaphragm down); trachea stays put
  const lv = level(t);
  const sx = 0.97 + 0.055 * lv, sy = 0.985 + 0.03 * lv;
  return (
    <>
      <div style={{position: 'absolute', left: CX, top: LUNGS_CY, width: 800, height: 800, transform: `translate(-50%, -50%) scale(${0.75 + 0.3 * glow})`, borderRadius: '50%', opacity: glow, background: 'radial-gradient(circle, rgba(181,255,58,0.34) 0%, rgba(46,139,31,0.14) 42%, rgba(246,243,236,0) 68%)'}} />
      <div style={{position: 'absolute', left: CX - LUNGS_W / 2, top: LUNGS_CY - LUNGS_W / 2, width: LUNGS_W, height: LUNGS_W, transform: `scale(${sx}, ${sy})`, transformOrigin: '50% 4%'}}>
        {/* the drawing, faint, so the branches show through the air */}
        <Img src={staticFile('reel-12/lungs.png')} style={{position: 'absolute', inset: 0, width: LUNGS_W, height: LUNGS_W, opacity: 0.35}} />
        {/* the air: masked by the lungs' alpha */}
        <div style={{position: 'absolute', inset: 0, WebkitMaskImage: `url(${staticFile('reel-12/lungs.png')})`, maskImage: `url(${staticFile('reel-12/lungs.png')})`, WebkitMaskSize: '100% 100%', maskSize: '100% 100%'}}>
          <svg viewBox={`0 0 ${IMG} ${IMG}`} width={LUNGS_W} height={LUNGS_W} style={{position: 'absolute', inset: 0}}>
            <defs>
              <linearGradient id="air" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={BOTTOM} y2={surf - 20}>
                <stop offset="0" stopColor={C.green} />
                <stop offset="1" stopColor={C.lime} />
              </linearGradient>
              <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="5" />
              </filter>
            </defs>
            <path d={liquid} fill="url(#air)" opacity={0.72} />
            {bubbles.map((b, i) => (
              <circle key={i} cx={b.x} cy={b.y} r={b.r} fill="none" stroke="#ffffff" strokeWidth={5} opacity={b.o} />
            ))}
            <path d={line} fill="none" stroke="#eaffc4" strokeWidth={16} opacity={0.7} filter="url(#soft)" />
            <path d={line} fill="none" stroke="#f4ffe0" strokeWidth={6} opacity={0.95} />
          </svg>
        </div>
        {/* thin glowing lime outline around the lungs shape */}
        <svg viewBox={`0 0 ${IMG} ${IMG}`} width={LUNGS_W} height={LUNGS_W} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
          <defs>
            <filter id="outline" x="-5%" y="-5%" width="110%" height="110%">
              <feMorphology in="SourceAlpha" operator="dilate" radius="4" result="d" />
              <feComposite in="d" in2="SourceAlpha" operator="out" result="ring" />
              <feFlood floodColor={C.lime} />
              <feComposite in2="ring" operator="in" result="lr" />
              <feGaussianBlur in="lr" stdDeviation="4" result="g" />
              <feMerge>
                <feMergeNode in="g" />
                <feMergeNode in="lr" />
              </feMerge>
            </filter>
          </defs>
          <image href={staticFile('reel-12/lungs.png')} x={0} y={0} width={IMG} height={IMG} filter="url(#outline)" />
        </svg>
        <Airflow t={t} />
      </div>
    </>
  );
};

/** air moving through the nose → trachea → bronchi (down on the inhales, back up on the exhale), with a
 *  small chevron each side of the trachea. Position is tied to the lung level, speed to the airflow. */
const TRACHEA_X = 628; // image px (centre of the windpipe)
const FORK_Y = 540; // where it splits into the two bronchi
const airPath = (s: number, side: number, jit: number) => {
  // s 0 → 0.6: down the trachea; 0.6 → 1: along a bronchus into the lobe
  if (s < 0.6) return {x: TRACHEA_X + jit * 26, y: -40 + (s / 0.6) * (FORK_Y + 40)};
  const k = (s - 0.6) / 0.4;
  return {x: TRACHEA_X + jit * 18 + side * (60 + 230 * k), y: FORK_Y + 250 * k - 40 * k * k};
};
const Airflow: React.FC<{t: number}> = ({t}) => {
  const lv = level(t);
  const flow = (level(t + 0.03) - level(t - 0.03)) / 0.06; // level per second (+ in, − out)
  const a = Math.pow(clamp01(Math.abs(flow) / 0.25), 0.7);
  if (a < 0.02) return null;
  const N = 16;
  const parts = Array.from({length: N}, (_, i) => {
    const s = (((i / N + 2.4 * lv + rnd(i + 60) * 0.03) % 1) + 1) % 1;
    const side = i % 2 === 0 ? -1 : 1;
    const p = airPath(s, side, rnd(i + 80) * 2 - 1);
    const o = a * clamp01(s * 7) * clamp01((1 - s) * 5) * 0.9;
    return {...p, r: 11 + 7 * rnd(i + 90), o};
  });
  const down = flow > 0;
  const chev = (cx: number) =>
    [0, 1, 2].map((j) => {
      // a light runs through the three chevrons in the direction of the air
      const ph = (((t * 2.2 - (down ? j : 2 - j) / 3) % 1) + 1) % 1;
      const y = 70 + j * 52;
      const d = down ? `M${cx - 34} ${y} L${cx} ${y + 26} L${cx + 34} ${y}` : `M${cx - 34} ${y + 26} L${cx} ${y} L${cx + 34} ${y + 26}`;
      return <path key={`${cx}${j}`} d={d} fill="none" stroke={C.green} strokeWidth={11} strokeLinecap="round" strokeLinejoin="round" opacity={a * (0.3 + 0.7 * Math.max(0, 1 - Math.abs(ph - 0.5) * 3))} />;
    });
  return (
    <svg viewBox={`0 0 ${IMG} ${IMG}`} width={LUNGS_W} height={LUNGS_W} style={{position: 'absolute', inset: 0, overflow: 'visible'}}>
      {chev(TRACHEA_X - 170)}
      {chev(TRACHEA_X + 170)}
      {parts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={down ? '#ffffff' : '#f1ffd9'} stroke={C.green} strokeWidth={4} opacity={p.o} />
      ))}
    </svg>
  );
};

/** the camera: hook push-in held through round 1, a close-up on the lungs for round 2, wide on round 3,
 *  a breath of drift; everything is back at 1.0 at the loop point */
const CAM_Y = 1300;
const inOut = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(x));
const camAt = (t: number) => (1 + 0.03 * inOut(t / 3) - 0.03 * inOut((t - 11.4) / 1.3)) * (1 + 0.012 * level(t));
const CLOSE_Y = 1000; // the lungs' close-up pivots here (keeps them clear of the curve and the text)
const closeAt = (t: number) => 1 + 0.07 * inOut((t - 11.4) / 1.3) - 0.07 * inOut((t - 20.5) / 1.4);

const TEXT: Record<Kind, [string, string]> = {
  rest: ['Feeling stressed?', 'Try the physiological sigh.'],
  in1: ['Take a deep breath', 'through your nose.'],
  in2: ['One more short inhale', 'through your nose.'],
  out: ['Now slowly exhale', 'through your mouth.'],
};
const Instruction: React.FC<{t: number}> = ({t}) => {
  // each text leads its phase by IN_D, so it is fully on screen the moment the phase starts (and the hook
  // comes back by itself in the last IN_D of the loop)
  // the very last exhale stays on until the end card cuts in (the hook returns at frame 0)
  const last = t + IN_D >= SECONDS;
  const p = last ? phaseAt(t) : phaseAt(t + IN_D);
  const k = last ? beat(t, p.start - IN_D, SECONDS + 1) : beat(t, p.start - IN_D, p.end - IN_D);
  // the hook: words rise in one after the other, with a slow push-in
  const words = (text: string, a: number) =>
    text.split(' ').map((w, i) => {
      const kw = EMPH(lin(t, a + 0.07 * i, a + 0.07 * i + 0.4));
      return (
        <span key={i} style={{display: 'inline-block', opacity: kw, transform: `translateY(${(1 - kw) * 22}px)`, marginRight: '0.26em'}}>
          {w}
        </span>
      );
    });
  const hook = (kk: number) =>
    kk <= 0.001 ? null : (
      <div key="hook" style={{position: 'absolute', left: CX - 420, width: 840, top: 1384, textAlign: 'center', opacity: kk, transform: `scale(${0.96 + 0.04 * inOut(t / 3)})`}}>
        <div style={{font: `600 70px/1.1 ${C.serif}`, color: C.ink, whiteSpace: 'nowrap'}}>{words(TEXT.rest[0], -0.6)}</div>
        <div style={{marginTop: 12, font: `600 48px/1.15 ${C.sans}`, color: C.green, whiteSpace: 'nowrap'}}>{words(TEXT.rest[1], 0.15)}</div>
      </div>
    );
  const block = (kind: Kind, kk: number) =>
    kind === 'rest' ? hook(kk) : kk <= 0.001 ? null : (
      <div key={kind} style={{position: 'absolute', left: CX - 410, width: 820, top: 1404, textAlign: 'center', opacity: kk, transform: `translateY(${(1 - kk) * 16}px)`}}>
        <div style={{font: `700 62px/1.1 ${C.sans}`, color: C.green, whiteSpace: 'nowrap'}}>{TEXT[kind][0]}</div>
        <div style={{marginTop: 10, font: `500 46px/1.1 ${C.sans}`, color: C.inkDim}}>{TEXT[kind][1]}</div>
      </div>
    );
  return (
    <>
      {block(p.kind, k)}
    </>
  );
};

const Title: React.FC<{follow?: boolean}> = ({follow = true}) => (
  <div style={{position: 'absolute', left: CX - 410, width: 820, top: 150, textAlign: 'center', color: C.ink}}>
    <div style={{font: `600 88px/1.05 ${C.serif}`, letterSpacing: -1, whiteSpace: 'nowrap'}}>The Stanford Sigh</div>
    <div style={{marginTop: 22, font: `500 46px/1.1 ${C.sans}`, color: C.inkDim}}>2 breaths in · 1 long breath out</div>
    <div style={{marginTop: 18, font: `600 42px/1.1 ${C.sans}`, color: C.green, visibility: follow ? 'visible' : 'hidden'}}>
      Follow for Part 3 <span style={{fontFamily: '"Noto Color Emoji"'}}>👆</span>
    </div>
  </div>
);

/** series pill, top-left, the whole video */
const PartPill: React.FC = () => (
  <div style={{position: 'absolute', left: 56, top: 52, padding: '8px 24px 10px', borderRadius: 999, background: C.green, color: '#ffffff', font: `700 42px/1.1 ${C.sans}`, boxShadow: '0 4px 16px rgba(46,139,31,0.25)'}}>Part 2</div>
);

/** end cards after round 3, then a cut back to frame 0 (the loop): 1 the takeaway, 2 save + comment, 3 the brand */
export const CARD1 = 2;
export const CARD2 = 2;
export const CARD3 = 2;
export const END_CARD = CARD1 + CARD2 + CARD3;
const EndCard: React.FC<{t: number}> = ({t}) => {
  const c1 = SECONDS, c2 = c1 + CARD1, c3 = c2 + CARD2, c4 = SECONDS + END_CARD + 1;
  const line = (a: number, i: number, out: number, node: React.ReactNode, top: number) => {
    const kk = Math.min(EMPH(lin(t, a + 0.3 * i, a + 0.3 * i + 0.4)), 1 - ACC(lin(t, out - OUT_D, out)));
    return kk <= 0.001 || t >= out ? null : (
      <div style={{position: 'absolute', left: CX - 420, width: 840, top, textAlign: 'center', opacity: kk, transform: `translateY(${(1 - kk) * 18}px)`}}>{node}</div>
    );
  };
  const emoji = (e: string) => <span style={{fontFamily: '"Noto Color Emoji"'}}>{e}</span>;
  const lk = EMPH(lin(t, c3 + 0.05, c3 + 1.25));
  return (
    <>
      {/* card 1: the takeaway (no medical claim: "may help") */}
      {line(
        c1 + 0.05,
        0,
        c2,
        <div style={{font: `600 76px/1.18 ${C.serif}`, color: C.ink}}>
          This breathing pattern
          <br />
          may help you
          <br />
          feel <span style={{background: C.lime, padding: '0 16px 4px', borderRadius: 12}}>calmer.</span>
        </div>,
        700,
      )}
      {/* card 2: save + comment */}
      {line(
        c2 + 0.05,
        0,
        c3,
        <div style={{font: `600 56px/1.25 ${C.sans}`, color: C.ink}}>
          Save this technique for your
          <br />
          next stressful moment {emoji('📌')}
        </div>,
        640,
      )}
      {line(
        c2 + 0.05,
        1,
        c3,
        <div style={{font: `700 56px/1.3 ${C.sans}`, color: C.green}}>
          Comment <span style={{background: C.lime, color: C.ink, padding: '2px 14px', borderRadius: 12}}>CALM</span> if
          <br />
          you feel calmer {emoji('👇')}
        </div>,
        900,
      )}
      {/* card 3: the brand, quietly */}
      {lk > 0.001 ? (
        <div style={{position: 'absolute', left: CX - 88, top: 600, width: 176, height: 176, borderRadius: '50%', background: C.ink, opacity: clamp01(lk * 3), transform: `scale(${0.9 + 0.1 * lk})`, boxShadow: '0 10px 30px rgba(10,36,23,0.18)'}}>
          <Logo x={88} y={88} k={lin(t, c3 + 0.05, c3 + 1.25)} scale={0.62} wordmark={false} />
        </div>
      ) : null}
      {line(
        c3 + 0.25,
        0,
        c4,
        <div style={{font: `800 60px/1 ${C.sans}`, color: C.ink, letterSpacing: '0.04em'}}>
          GOALCRUSH <span style={{color: C.green}}>FIT</span>
        </div>,
        830,
      )}
      {line(
        c3 + 0.25,
        1,
        c4,
        <div style={{font: `500 46px/1.3 ${C.sans}`, color: C.inkDim}}>
          Follow <b style={{color: C.green, fontWeight: 700}}>GoalCrush Fit</b> for more
          <br />
          science-based fitness
          <br />
          and wellness tips.
        </div>,
        950,
      )}
    </>
  );
};

export const Reel12: React.FC<{cover?: boolean; sound?: boolean}> = ({cover = false, sound = true}) => {
  const frame = useCurrentFrame();
  const t = cover ? REST + 3 : frame / FPS; // cover: the top of the breath (lungs biggest)
  const end = !cover && t >= SECONDS;
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, #FBF9F3 0%, ${C.bg} 55%, #EFEADF 100%)`, overflow: 'hidden'}}>
      <Title follow={!end} />
      <PartPill />
      {end ? (
        <EndCard t={t} />
      ) : (
        <>
          <div style={{position: 'absolute', inset: 0, transform: `scale(${camAt(t)})`, transformOrigin: `${CX}px ${CAM_Y}px`}}>
            <div style={{position: 'absolute', inset: 0, transform: `scale(${closeAt(t)})`, transformOrigin: `${CX}px ${CLOSE_Y}px`}}>
              <Lungs t={t} />
            </div>
            <Curve t={t} />
            <Dot t={t} />
            {cover ? null : <Count t={t} />}
          </div>
          {cover ? null : <Instruction t={t} />}
        </>
      )}
      <div style={{position: 'absolute', left: 60, width: 890, top: 1596, textAlign: 'center', font: `500 28px/1.2 ${C.sans}`, color: C.inkDim}}>
        Cyclic sighing · Balban et al., Cell Reports Medicine 2023
      </div>
      {sound && !cover ? <Audio src={staticFile('audio/reel-12/breath.wav')} /> : null}
    </AbsoluteFill>
  );
};
export const REEL12_SECONDS = SECONDS + END_CARD;
