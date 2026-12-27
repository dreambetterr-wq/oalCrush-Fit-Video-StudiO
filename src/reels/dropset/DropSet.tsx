import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame} from 'remotion';
import {ART, L as BONE, legTo, pushdownPose, solve, type P2, type Pose2D} from '../../mannequin2d/Mannequin2D';
import {env, pr} from '../kit';
import {ARM, Defs, Dumbbells, FIG, FLOOR, FONT, holeY, inOut, LIME, Pull, Room, STACK_X, Station, Texture} from '../macro-test/MacroTest';
import {Titles, w, type Title} from '../titles';
import {buildVoTimeline, kf, type VoManifest} from '../voTimeline';
import vo from './vo.json';

/**
 * "3 sets or 1 drop set?"
 * Fink et al. 2018, doi:10.23736/S0022-4707.17.06838-4: 16 young men (8 per
 * group), 6 weeks of pushdowns. 3 x 12RM with 90 s rest vs one set with
 * three 20% drops. Triceps cross-section (MRI) +5.1% vs +10.0%; the
 * difference between the groups was not statistically significant.
 * Sødal et al. 2023, doi:10.1186/s40798-023-00620-5: meta-analysis, no
 * significant difference; some drop sets took half to a third of the time.
 */
const T = buildVoTimeline(vo as VoManifest, {start: 0.06, gap: 0.1, pauseAfter: {4: 0.85, 6: 0.2, 7: 0.45, 9: 0.15}});
const {S, word: W} = T;
export const DROPSET_SECONDS = Math.ceil((T.speechEnd + 0.4) * 30) / 30;
const END = DROPSET_SECONDS;
const RED = '#FF3B3B';
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ln = Math.log;
const lin = (x: number) => x;
const frame = (s: number) => Math.round(s * 30) / 30;

// ── cues ────────────────────────────────────────────────────────────────
const B = 760; // the second station stands this far to the right
const cut = {
  g1: S(4) - 0.35,
  g2: S(5) - 0.3,
  pin: W(6, 'lower') - 0.6, // dive to the weight stack
  back: W(6, 'keep') - 0.42,
  guess: S(7) - 0.15,
  dive: S(8) - 0.42,
  dive2: S(9) - 0.1,
  out: S(10) - 0.15,
  phone: frame(S(13) - 0.08),
};
const fail = W(6, 'failure') + 0.28;
const pinMove = {out: cut.pin + 0.48, up: cut.pin + 0.68, in: cut.pin + 1.06};
const ROW = {heavy: 9, light: 7}; // 100 LB, then 80 LB: one 20% drop

// ── repetitions: elbow flexion, 90 = top, 4 = locked out ─────────────────
const rep = (t: number, period: number) => {
  const x = (((t / period) % 1) + 1) % 1;
  return kf(x, [[0, 90], [0.42, 4], [0.52, 4], [0.96, 90], [1, 90]]);
};
const SETS = [0, 1, 2].map((i) => S(4) - 0.05 + i * 1.02);
const WORK = 0.62;
const flexA = (t: number) => {
  if (t > cut.g1 && t < cut.g2) {
    const s = SETS.find((x) => t >= x && t < x + WORK);
    return s === undefined ? 90 : rep(t - s, WORK);
  }
  return rep(t + 0.35, 1.5);
};
const flexB = (t: number) => {
  if (t <= cut.g1 || t >= cut.out) return rep(t + 1.05, 1.5);
  if (t < cut.back) {
    // two clean reps, then one that slows down, shakes and dies half way
    const start = fail - 0.95;
    if (t < start) return rep(t - start, 0.98);
    return kf(t, [[start, 90], [start + 0.55, 44], [fail, 38], [fail + 0.12, 40], [fail + 0.45, 90]]) + 1.5 * Math.sin(t * 95) * env(t, start + 0.3, fail + 0.2, 0.2, 0.2);
  }
  return rep(t - cut.back - 0.1, 0.72);
};

// ── camera ──────────────────────────────────────────────────────────────
const WIDE = {x: 1022, y: 826, z: 0.66};
const ONE = {x: 652, y: 955, z: 0.8};
const PIN = {x: STACK_X + B - 12, y: holeY(8) - 12, z: 3.3};
const logZoom = (t: number) =>
  kf(t, [
    [0, ln(WIDE.z)],
    [S(3), ln(WIDE.z * 1.035), lin],
    [cut.g1, ln(WIDE.z), lin],
    [cut.g1 + 0.6, ln(ONE.z)],
    [cut.g2, ln(ONE.z * 1.04), lin],
    [cut.g2 + 0.6, ln(ONE.z)],
    [cut.pin, ln(ONE.z * 1.03), lin],
    [cut.pin + 0.45, ln(PIN.z), inOut],
    [cut.back, ln(PIN.z * 1.06), lin],
    [cut.back + 0.5, ln(ONE.z), inOut],
    [cut.dive, ln(ONE.z * 1.05), lin],
    [cut.dive + 1.05, ln(84), inOut],
    [cut.dive2, ln(108), lin],
    [cut.dive2 + 0.85, ln(620), inOut],
    [cut.out, ln(720), lin],
    [cut.out + 0.95, ln(WIDE.z * 1.03), inOut],
    [cut.phone - 0.001, ln(WIDE.z), lin],
    [cut.phone, ln(0.74)],
    [END, ln(0.77), lin],
  ]);
const pinK = (t: number) => pr(t, cut.pin, cut.pin + 0.45, 'power3.inOut') * (1 - pr(t, cut.back, cut.back + 0.5, 'power3.inOut'));
const wideAt = (t: number): P2 => {
  if (t >= cut.phone) return {x: 610, y: 912};
  if (t > (cut.dive2 + cut.out) / 2) return WIDE;
  const a = pr(t, cut.g1, cut.g1 + 0.6, 'power2.inOut');
  const b = pr(t, cut.g2, cut.g2 + 0.6, 'power2.inOut');
  const k = pinK(t);
  const x = WIDE.x + (ONE.x - WIDE.x) * a + B * b;
  const y = WIDE.y + (ONE.y - WIDE.y) * a;
  return {x: x + (PIN.x - x) * k, y: y + (PIN.y - y) * k};
};
const armAt = (flex: number): P2 & {deg: number} => {
  const pose = pushdownPose(flex);
  const j = solve(pose);
  const u = (pose.nearArm.upper * Math.PI) / 180;
  return {
    x: B + FIG.x + FIG.scale * (j.shoulder.x + Math.sin(u) * ARM.y + Math.cos(u) * ARM.x),
    y: FLOOR + FIG.scale * (j.shoulder.y + Math.cos(u) * ARM.y - Math.sin(u) * ARM.x),
    deg: pose.nearArm.upper,
  };
};

// ── the pin change, seen up close ───────────────────────────────────────
const PinMove: React.FC<{t: number}> = ({t}) => {
  if (t < cut.pin || t > cut.back + 0.5) return null;
  const out = pr(t, pinMove.out, pinMove.out + 0.18, 'power2.out') * (1 - pr(t, pinMove.in, pinMove.in + 0.13, 'power2.in'));
  const up = pr(t, pinMove.up, pinMove.up + 0.32, 'power2.inOut');
  const y = holeY(ROW.heavy) + (holeY(ROW.light) - holeY(ROW.heavy)) * up;
  const here = pr(t, cut.pin + 0.2, cut.pin + 0.46, 'power2.out') * (1 - pr(t, pinMove.in + 0.2, pinMove.in + 0.45, 'power2.in'));
  const x = STACK_X;
  const k = {x: x - 34 * out, y: y + 15 * out}; // the knob comes towards us
  const flash = env(t, pinMove.in + 0.1, pinMove.in + 0.5, 0.04, 0.34);
  const deg = 116; // from below, so the numbers stay readable
  const s = 1.12;
  const hand = {x: k.x - 150 * (1 - here), y: k.y + 75 * (1 - here)};
  return (
    <g>
      {/* holes: the old one stays empty, the new one lights up */}
      <circle cx={x} cy={holeY(ROW.light)} r={12 + 16 * (1 - flash)} fill="none" stroke={LIME} strokeWidth={4 * flash} opacity={flash} />
      <ellipse cx={k.x + 8 * out} cy={k.y + 16 * out} rx={13 + 5 * out} ry={9 + 5 * out} fill="#000" opacity={0.55} filter="url(#soft)" />
      {out > 0.02 ? (
        <>
          <line x1={x - 2} y1={y + 1} x2={k.x} y2={k.y} stroke="#0A0D0B" strokeWidth={9} strokeLinecap="round" />
          <line x1={x - 2} y1={y + 1} x2={k.x} y2={k.y} stroke="#C9D3CD" strokeWidth={6.4} strokeLinecap="round" />
          <line x1={x - 2} y1={y - 0.4} x2={k.x} y2={k.y - 1.4} stroke="#fff" strokeWidth={1.4} strokeLinecap="round" />
        </>
      ) : null}
      {here > 0.01 ? (
        <g filter="url(#m2d-vol-s)">
          <g transform={`translate(${hand.x} ${hand.y}) rotate(${-deg}) scale(${s}) translate(-2 -${BONE.fore + 28})`}>
            {/* long enough to leave the frame */}
            <path d={ART.fore} fill="#F3F5F7" transform="translate(0 118) scale(1.12 2.3) translate(0 -118)" />
            <path d="M-13 118 C-19 132 -18 146 -9 154 C2 158 15 153 17 142 C18 130 14 122 12 116 Z" fill="#F3F5F7" />
          </g>
        </g>
      ) : null}
      <circle cx={k.x} cy={k.y} r={11 + 3 * out} fill={LIME} filter="url(#glow)" opacity={0.5} />
      <circle cx={k.x} cy={k.y} r={10.5 + 2.6 * out} fill="url(#pin)" stroke="#23420E" strokeWidth={1.3} />
      {here > 0.01 ? (
        // thumb and two fingers close over the knob
        <g filter="url(#m2d-vol-s)" strokeLinecap="round" fill="none">
          <g transform={`translate(${hand.x} ${hand.y}) rotate(${-deg}) scale(${s})`} stroke="#F3F5F7">
            <path d="M-13 -16 C-15 -4 -10 5 -3 8" strokeWidth={9.5} />
            <path d="M11 -18 C16 -8 14 1 8 7" strokeWidth={8.5} />
          </g>
        </g>
      ) : null}
    </g>
  );
};

// ── the friend's phone ──────────────────────────────────────────────────
const phonePose = (t: number): Pose2D => {
  const breathe = Math.sin((t - cut.phone) * 2.4);
  const tap = env(t, W(13, 'friend') - 0.15, W(13, 'friend') + 0.2, 0.12, 0.15);
  const hip = {x: -4, y: -391};
  return {
    lean: 3 + 0.8 * breathe,
    hip,
    nearLeg: legTo(hip, {x: -14, y: -30}),
    farLeg: legTo(hip, {x: 30, y: -30}),
    nearArm: {upper: 24 + 1.5 * breathe, elbow: 88 - 4 * tap},
    farArm: {upper: 34 + 1.5 * breathe, elbow: 74 + 9 * tap},
    head: 8 - 3 * tap,
  };
};
const Phone: React.FC<{t: number; at: P2}> = ({t, at}) => {
  const sent = pr(t, W(13, 'friend'), W(13, 'friend') + 0.25);
  const reply = pr(t, W(13, 'time'), W(13, 'time') + 0.25);
  return (
    <g transform={`translate(${at.x + 6} ${at.y - 34}) rotate(12)`}>
      <ellipse rx={52} ry={72} fill={LIME} opacity={0.22 + 0.12 * Math.sin(t * 5)} filter="url(#glow)" />
      <rect x={-27} y={-50} width={54} height={100} rx={9} fill="#0A0D0B" stroke="#93A099" strokeWidth={2.4} />
      <rect x={-23} y={-45} width={46} height={90} rx={5} fill="#16211A" />
      <rect x={-8} y={-43} width={16} height={3.4} rx={1.7} fill="#59645D" />
      {/* a small reel, then the message goes out */}
      <rect x={-18} y={-35} width={36} height={34} rx={4} fill="#26382D" />
      <path d="M-5 -26 L9 -18 L-5 -10 Z" fill="#fff" />
      <g opacity={sent} transform={`translate(${(1 - sent) * 14} 0)`}><rect x={-6} y={5} width={25} height={12} rx={5} fill={LIME} /></g>
      <g opacity={reply} transform={`translate(${(reply - 1) * 14} 0)`}><rect x={-19} y={22} width={27} height={12} rx={5} fill="#E8EEEA" /></g>
    </g>
  );
};
const Plane: React.FC<{t: number}> = ({t}) => {
  const a = W(13, 'friend') + 0.1;
  const k = clamp((t - a) / 1.15);
  if (k <= 0 || k >= 1) return null;
  const at = (u: number) => ({x: 520 + 560 * u, y: 1010 - 330 * u - 90 * Math.sin(Math.PI * u)});
  const p = at(k ** 0.8);
  return (
    <g opacity={1 - clamp((k - 0.8) / 0.2)}>
      {Array.from({length: 9}, (_, i) => {
        const q = at(Math.max(0, k ** 0.8 - 0.035 * (i + 1)));
        return <circle key={i} cx={q.x} cy={q.y} r={5 - i * 0.45} fill={LIME} opacity={0.75 - i * 0.075} />;
      })}
      <path transform={`translate(${p.x} ${p.y}) rotate(-28) scale(1.5)`} d="M-26 -18 L30 0 L-26 18 L-14 2 L8 0 L-14 -2 Z" fill={LIME} stroke="#0B120A" strokeWidth={1.5} strokeLinejoin="round" />
    </g>
  );
};

// ── the gym ─────────────────────────────────────────────────────────────
const Gym: React.FC<{t: number}> = ({t}) => {
  const phone = t >= cut.phone;
  const later = t > cut.out;
  const seeA = later ? 1 : 1 - pr(t, cut.g2, cut.g2 + 0.35);
  const seeB = later ? 1 : t < cut.g2 ? 1 - pr(t, cut.g1, cut.g1 + 0.3) : pr(t, cut.g2, cut.g2 + 0.35);
  const fa = flexA(t);
  const fb = flexB(t);
  const usedB = !later && t > cut.g1 ? (t < pinMove.up + 0.16 ? ROW.heavy : ROW.light) + 1 : 8;
  const moving = t > cut.pin + 0.2 && t < cut.back + 0.25;
  const pose = phonePose(t);
  return (
    <>
      <g transform={`translate(400 ${FLOOR}) scale(1.2) translate(0 ${-FLOOR})`}><g transform="translate(-220 0)"><Room rack={false} /></g></g>
      <g transform="translate(150 0)"><Dumbbells /></g>
      {phone ? (
        <Station t={t} flex={90} pose={pose} dx={-120} held={<Phone t={t} at={solve(pose).near.hand} />} />
      ) : (
        <>
          {seeA > 0.01 ? <g opacity={seeA}><Station t={t} flex={fa} glow={0.7 * (1 - fa / 90)} /></g> : null}
          {seeB > 0.01 ? (
            <g opacity={seeB} transform={`translate(${B} 0)`}>
              <Station t={t} flex={fb} used={usedB} pinIn={!moving} glow={(0.7 + 0.3 * env(t, fail - 0.5, fail + 0.4, 0.3, 0.3)) * (1 - fb / 90)} />
              {moving ? <PinMove t={t} /> : null}
            </g>
          ) : null}
        </>
      )}
      {phone ? <Plane t={t} /> : null}
    </>
  );
};

// ── overlays ────────────────────────────────────────────────────────────
const TXT: React.CSSProperties = {position: 'absolute', fontFamily: FONT, fontWeight: 800, lineHeight: 1, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 3px 18px #000, 0 0 6px #000'};
const Tag: React.FC<{n: number; text: string; x: number; y: number; k: number; size?: number}> = ({n, text, x, y, k, size = 66}) =>
  k <= 0.01 ? null : (
    <div style={{...TXT, left: x, top: y, transform: `translate(-50%, 0) translateY(${(1 - k) * 18}px)`, opacity: k, fontSize: size, display: 'flex', alignItems: 'center', gap: 16}}><span style={{width: size * 1.12, height: size * 1.12, borderRadius: '50%', background: LIME, color: '#0B120A', textShadow: 'none', textAlign: 'center', lineHeight: `${size * 1.1}px`}}>{n}</span>{text}</div>
  );

const Drop: React.FC<{k: number; y: number}> = ({k, y}) =>
  k <= 0.01 ? null : (
    <div style={{...TXT, left: 690, top: y - 54, height: 108, padding: '0 26px', borderRadius: 18, background: LIME, color: '#0B120A', textShadow: 'none', fontSize: 92, lineHeight: '104px', opacity: Math.min(1, k * 2), transform: `scale(${0.8 + 0.2 * k})`}}>−20%</div>
  );

/** 8 + 8 small mannequins, one group above each machine. */
const Men: React.FC<{t: number; from: number; k: number; y: number; dim?: number}> = ({t, from, k, y, dim = 0}) =>
  k <= 0.01 ? null : (
    <svg width={1080} height={130} style={{position: 'absolute', left: 0, top: y, opacity: k}}>
      {Array.from({length: 16}, (_, i) => {
        const p = pr(t, from + i * 0.035, from + i * 0.035 + 0.22, 'back.out(2)');
        const x = 114 + i * 51 + (i > 7 ? 86 : 0);
        return (
          <g key={i} transform={`translate(${x} ${64 + 4 * Math.sin(t * 5 + i)}) scale(${Math.max(0, p)})`} opacity={1 - dim * 0.5}>
            <circle cy={-42} r={10} fill="#F3F5F7" />
            <path d="M-13 -26 Q0 -33 13 -26 L17 4 L11 5 L8 -12 L8 8 L-8 8 L-8 -12 L-11 5 L-17 4 Z" fill="#E4E9ED" />
            <path d="M-9 6 H9 L9 26 H1.5 L0 14 L-1.5 26 H-9 Z" fill="#2B3138" stroke="#4A525D" strokeWidth={1} />
            <path d="M-8 26 H-2 L-3 50 H-8 Z M2 26 H8 L8 50 H3 Z" fill="#CBD1D8" />
          </g>
        );
      })}
    </svg>
  );

const Weeks: React.FC<{t: number}> = ({t}) => {
  const a = W(3, 'six') - 0.1;
  const k = env(t, a, cut.g1 + 0.1, 0.15, 0.2);
  if (k <= 0.01) return null;
  return (
    <div style={{...TXT, left: 0, width: 1080, top: 645, display: 'flex', justifyContent: 'center', gap: 14, opacity: k}}>
      {Array.from({length: 6}, (_, i) => {
        const on = pr(t, a + 0.08 + i * 0.1, a + 0.2 + i * 0.1, 'back.out(2)');
        return <div key={i} style={{width: 74, height: 62, borderRadius: 10, border: `3px solid ${on > 0.5 ? LIME : '#59645D'}`, background: on > 0.5 ? 'rgba(140,240,70,0.92)' : 'rgba(5,8,7,0.7)', color: on > 0.5 ? '#0B120A' : '#A9B5AE', textShadow: 'none', fontSize: 44, lineHeight: '58px', textAlign: 'center', transform: `scale(${1 + 0.18 * Math.sin(Math.PI * clamp(on))})`}}>{i + 1}</div>;
      })}
    </div>
  );
};

/** SET 1 - rest - SET 2 - rest - SET 3. The 90 s rest runs in fast time. */
const SetTracker: React.FC<{t: number}> = ({t}) => {
  const k = env(t, S(4) + 0.1, cut.g2 + 0.15, 0.2, 0.2);
  if (k <= 0.01) return null;
  return (
    <div style={{...TXT, left: 90, width: 900, top: 386, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, opacity: k}}>
      {[0, 1, 2].map((i) => {
        const on = t >= SETS[i];
        const done = pr(t, SETS[i] + WORK - 0.06, SETS[i] + WORK + 0.08, 'back.out(2)');
        const r0 = SETS[i] + WORK;
        const rest = clamp((t - r0) / (1.02 - WORK));
        const resting = i < 2 && rest > 0 && rest < 1;
        return (
          <React.Fragment key={i}>
            <div style={{width: 168, height: 82, borderRadius: 14, border: `4px solid ${on ? LIME : '#4B564F'}`, background: done > 0.5 ? LIME : 'rgba(5,8,7,0.75)', color: done > 0.5 ? '#0B120A' : on ? '#fff' : '#87928B', textShadow: 'none', fontSize: 58, lineHeight: '76px', textAlign: 'center'}}>SET {i + 1}</div>
            {i < 2 ? (
              <svg width={96} height={96} viewBox="-48 -48 96 96" style={{transform: `scale(${resting ? 1.18 : 0.86})`, opacity: resting ? 1 : 0.5}}>
                <circle r={39} fill="#050807" stroke="#4B564F" strokeWidth={7} />
                <circle r={39} fill="none" stroke="#fff" strokeWidth={7} strokeDasharray={`${245 * (1 - rest)} 245`} transform="rotate(-90)" />
                <text y={13} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={36} fill="#fff">{Math.round(90 * (1 - rest))}</text>
              </svg>
            ) : null}
          </React.Fragment>
        );
      })}
    </div>
  );
};

/** Two sealed tubes: same scale for both, 12% = full. */
const TUBE = {x: [292, 788], top: 610, h: 640, w: 188};
const Lock: React.FC<{t: number; x: number; y: number; open: number; seed: number}> = ({t, x, y, open, seed}) => {
  if (open >= 1) return null;
  const turn = pr(open, 0, 0.35, 'back.out(2)');
  const fall = clamp((open - 0.35) / 0.65);
  const shake = Math.sin(t * 26 + seed) * 5 * Math.max(0, Math.sin(t * 3.1 + seed)) ** 6 * (1 - turn);
  return (
    <g transform={`translate(${x} ${y + 420 * fall * fall}) rotate(${shake + 26 * fall})`} opacity={1 - fall ** 2}>
      <ellipse cy={78} rx={76} ry={14} fill="#000" opacity={0.5 * (1 - fall)} filter="url(#soft)" />
      <g transform={`translate(0 ${-24 * turn}) rotate(${-34 * turn} 40 -30)`}>
        <path d="M-40 6 V-34 A40 40 0 0 1 40 -34 V6" fill="none" stroke="#0A0D0B" strokeWidth={27} />
        <path d="M-40 6 V-34 A40 40 0 0 1 40 -34 V6" fill="none" stroke="url(#shackle)" strokeWidth={20} />
      </g>
      <rect x={-70} y={-16} width={140} height={106} rx={17} fill="url(#lockBody)" stroke="#0B120A" strokeWidth={3} />
      <rect x={-63} y={-10} width={126} height={5} rx={2.5} fill="#F1FFE4" opacity={0.75} />
      <circle cy={28} r={13} fill="#0B120A" />
      <path d="M-6 30 H6 L9 60 H-9 Z" fill="#0B120A" />
    </g>
  );
};
const RESULT = [
  {pct: 5.1, digits: '5.1', at: W(8, 'plus') - 0.05, hit: W(8, 'five'), fill: ['#FFFFFF', '#D3DDD6', '#93A399']},
  {pct: 10, digits: '10', at: W(9, 'plus') - 0.05, hit: W(9, 'ten'), fill: ['#E6FFD0', LIME, '#4C9A1C']},
];
const Tubes: React.FC<{t: number}> = ({t}) => {
  const all = env(t, cut.guess, cut.out + 0.25, 0.25, 0.25);
  if (all <= 0.01) return null;
  // they step aside while the camera dives into the arm
  const aside = env(t, cut.dive + 0.1, cut.dive + 1.2, 0.3, 0.3);
  const {top, h, w: tw} = TUBE;
  return (
    <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, opacity: all * (1 - aside)}}>
      <defs>
        <linearGradient id="shackle" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8A958F" /><stop offset="0.4" stopColor="#F4F8F5" /><stop offset="1" stopColor="#66726B" /></linearGradient>
        <linearGradient id="lockBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#B9FF85" /><stop offset="0.35" stopColor={LIME} /><stop offset="1" stopColor="#4F9E1D" /></linearGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity={0.3} /><stop offset="0.16" stopColor="#fff" stopOpacity={0.05} /><stop offset="0.8" stopColor="#fff" stopOpacity={0.02} /><stop offset="1" stopColor="#fff" stopOpacity={0.18} /></linearGradient>
        {RESULT.map((r, i) => <linearGradient key={i} id={`fill${i}`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={r.fill[0]} /><stop offset="0.45" stopColor={r.fill[1]} /><stop offset="1" stopColor={r.fill[2]} /></linearGradient>)}
      </defs>
      {RESULT.map((r, i) => {
        const x = TUBE.x[i];
        const pop = pr(t, cut.guess + i * 0.12, cut.guess + 0.35 + i * 0.12, 'back.out(2)');
        const open = clamp((t - r.at) / 0.5);
        const grow = pr(t, r.hit - 0.05, r.hit + 0.55, 'power3.out');
        const level = (r.pct / 12) * h * grow;
        const ask = 1 - pr(t, r.at, r.at + 0.15);
        const wave = Array.from({length: 17}, (_, j) => `${-tw / 2 + (j * tw) / 16} ${(top + h - level + 4 * Math.sin(j * 0.7 + t * 8)).toFixed(1)}`).join('L');
        return (
          <g key={i} transform={`translate(${x} ${40 * (1 - pop)})`} opacity={clamp(pop)}>
            <rect x={-172} y={top - 34} width={344} height={h + 146} rx={30} fill="#050807" opacity={0.8} stroke={r.pct === 10 ? '#3F6B22' : '#3B4740'} strokeWidth={2.5} />
            <clipPath id={`tube${i}`}><rect x={-tw / 2} y={top} width={tw} height={h} rx={26} /></clipPath>
            <rect x={-tw / 2} y={top} width={tw} height={h} rx={26} fill="#0D1310" />
            <g clipPath={`url(#tube${i})`}>
              {grow > 0 ? <path d={`M${-tw / 2} ${top + h + 5} L${wave} L${tw / 2} ${top + h + 5} Z`} fill={`url(#fill${i})`} /> : null}
              {/* searching light while the result is sealed */}
              <rect x={-tw / 2} y={top + h * ((((t * 0.8 + i * 0.5) % 1.3) + 1.3) % 1.3) - 80} width={tw} height={80} fill={LIME} opacity={0.12 * ask} />
              <rect x={-tw / 2} y={top} width={tw} height={h} fill="url(#glass)" />
            </g>
            <rect x={-tw / 2} y={top} width={tw} height={h} rx={26} fill="none" stroke="#8D9A92" strokeWidth={5} />
            <g fontFamily={FONT} fontWeight={800} textAnchor="middle">
              <text y={top + 158 + 8 * Math.sin(t * 4 + i)} fontSize={150} fill="#fff" opacity={ask}>?</text>
              <circle cx={i ? -122 : -84} cy={top + h + 58} r={30} fill={LIME} />
              <text x={i ? -122 : -84} y={top + h + 76} fontSize={50} fill="#0B120A">{i + 1}</text>
              <text x={i ? 36 : 36} y={top + h + 77} fontSize={54} fill="#fff">{i ? '1 DROP SET' : '3 SETS'}</text>
            </g>
            <Lock t={t} x={0} y={top + h * 0.56} open={open} seed={i * 1.7} />
            <text y={top + h - level - 26} fontFamily={FONT} fontWeight={800} textAnchor="middle" fontSize={104} fill={i ? LIME : '#fff'} stroke="#050807" strokeWidth={12} paintOrder="stroke" opacity={clamp(grow * 3)}>+{grow > 0.98 ? r.digits : (r.pct * grow).toFixed(1)}%</text>
          </g>
        );
      })}
    </svg>
  );
};

/** Equal growth, then unequal time. */
const Compare: React.FC<{t: number}> = ({t}) => {
  const a = env(t, W(11, 'growth') - 0.1, W(12, 'take') - 0.05, 0.2, 0.2);
  const b = env(t, W(12, 'take'), cut.phone, 0.2, 0.01);
  const len = 300 * pr(t, W(11, 'growth'), W(11, 'same'), 'power2.inOut');
  const X = [308, 772];
  return (
    <svg width={1080} height={300} style={{position: 'absolute', left: 0, top: 505, overflow: 'visible'}}>
      {a > 0.01 ? (
        <g opacity={a}>
          {X.map((x, i) => (
            <g key={i} transform={`translate(${x} 120)`}>
              <rect x={-150} y={-36} width={300} height={72} rx={14} fill="#050807" opacity={0.85} stroke="#59645D" strokeWidth={3} />
              <rect x={-150} y={-36} width={len} height={72} rx={14} fill={i ? LIME : '#E8EEEA'} />
            </g>
          ))}
          <g transform={`translate(540 120) scale(${pr(t, W(11, 'same') - 0.05, W(11, 'same') + 0.2, 'back.out(2)')})`} fill={LIME}><rect x={-28} y={-20} width={56} height={13} rx={4} /><rect x={-28} y={8} width={56} height={13} rx={4} /></g>
        </g>
      ) : null}
      {b > 0.01
        ? X.map((x, i) => {
            // "some took half to one-third of the time": drawn as half
            const go = pr(t, W(12, 'take') + 0.05, W(12, 'time') + 0.35, 'power1.inOut');
            const part = i ? Math.min(go, 0.5) : go;
            const stop = i ? pr(go, 0.5, 0.62, 'back.out(2)') : 0;
            const e = part * 2 * Math.PI - 1e-3;
            return (
              <g key={i} transform={`translate(${x} 122) scale(${(0.8 + 0.2 * b) * (1 + 0.1 * Math.sin(Math.PI * clamp(stop)))})`} opacity={b}>
                <rect x={-15} y={-106} width={30} height={16} rx={5} fill="#93A099" />
                <circle r={88} fill="#050807" stroke={i && stop > 0 ? LIME : '#E8EEEA'} strokeWidth={8} />
                <path d={`M0 0 L0 -74 A74 74 0 ${part > 0.5 ? 1 : 0} 1 ${74 * Math.sin(e)} ${-74 * Math.cos(e)} Z`} fill={i ? LIME : '#A9B5AE'} opacity={0.75} />
                {Array.from({length: 12}, (_, j) => <rect key={j} x={-2} y={-78} width={4} height={j % 3 ? 8 : 15} fill="#fff" transform={`rotate(${j * 30})`} />)}
                <line y2={-64} stroke="#fff" strokeWidth={7} strokeLinecap="round" transform={`rotate(${part * 360})`} />
                <circle r={7} fill="#fff" />
              </g>
            );
          })
        : null}
    </svg>
  );
};

const TITLES: Title[] = [
  {from: -1, to: S(3) - 0.06, size: 146, rows: [[w('3 SETS', -1), w('OR', -1)], [w('1 DROP SET?', -1, LIME)]]},
  {from: S(3) - 0.05, to: cut.g1 + 0.1, size: 132, rows: [[w('16 MEN,', W(3, 'sixteen'))], [w('6 WEEKS', W(3, 'six'), LIME)]]},
  {from: S(4) - 0.1, to: cut.g2 + 0.05, size: 122, rows: [[w('GROUP 1:', S(4)), w('3 SETS', W(4, 'three'), LIME)]]},
  {from: S(5) - 0.1, to: S(6) - 0.05, size: 122, rows: [[w('GROUP 2:', S(5))], [w('1 DROP SET', W(5, 'one'), LIME)]]},
  {from: S(6) - 0.05, to: W(6, 'lower') - 0.1, size: 150, rows: [[w('GO TO', W(6, 'go'))], [w('FAILURE', W(6, 'failure'), RED)]]},
  {from: W(6, 'lower') - 0.1, to: W(6, 'keep') - 0.08, size: 136, rows: [[w('LOWER', W(6, 'lower'))], [w('THE WEIGHT', W(6, 'the'), LIME)]]},
  {from: W(6, 'keep') - 0.08, to: cut.guess, size: 150, rows: [[w('KEEP', W(6, 'keep'))], [w('GOING', W(6, 'going'), LIME)]]},
  {from: cut.guess, to: cut.dive + 0.2, size: 150, rows: [[w('GUESS:', S(7))], [w('1 OR 2?', W(7, 'before'), LIME)]]},
  {from: S(8) + 0.1, to: cut.out + 0.1, size: 122, rows: [[w('TRICEPS', S(8) + 0.15), w('GROWTH', S(8) + 0.3, LIME)]]},
  {from: S(10) - 0.05, to: S(11) - 0.05, size: 150, rows: [[w('SMALL', W(10, 'small'))], [w('STUDY', W(10, 'study'))]]},
  {from: S(11) - 0.05, to: S(12) - 0.04, size: 128, rows: [[w('OVERALL:', S(11))], [w('SIMILAR GROWTH', W(11, 'growth'), LIME)]]},
  {from: S(12) - 0.04, to: cut.phone, size: 128, rows: [[w('DROP SETS:', S(12))], [w('LESS TIME', W(12, 'less') - 0.1, LIME)]]},
  {from: cut.phone, to: END + 1, size: 118, rows: [[w('SEND THIS TO', S(13))], [w('THE FRIEND', W(13, 'the'))], [w('WITH NO TIME', W(13, 'no'), LIME)]]},
];

const SMALL: React.CSSProperties = {...TXT, left: 90, width: 900, textAlign: 'center', fontWeight: 600, fontSize: 34, textShadow: '0 0 3px #000, 0 0 7px #000, 0 2px 12px #000'};

export const DropSet: React.FC<{samples: number}> = ({samples}) => {
  const f = useCurrentFrame();
  const t = samples === 1 ? f / 30 : (Math.floor(f / samples) + ((f % samples) / samples) * 0.6) / 30;
  const lz = logZoom(t);
  const z = Math.exp(lz);
  const inside = t > cut.dive && t < cut.phone;
  const fade = (a: number, b: number) => (inside ? clamp((lz - ln(a)) / ln(b / a)) : 0);
  const flex = flexB(t);
  const target = armAt(flex);
  const wide = wideAt(t);
  const z0 = t > (cut.dive2 + cut.out) / 2 ? WIDE.z * 1.03 : ONE.z * 1.05;
  const lock = inside && z > z0 ? 1 - (z0 / z) ** 1.5 : 0;
  const c = {x: wide.x + (target.x - wide.x) * lock, y: wide.y + (target.y - wide.y) * lock};
  const work = 1 - flex / 90;
  const muscleK = fade(1.9, 4);
  const bundleK = fade(13, 30);
  const mw = 42 * FIG.scale * z * (1 + 0.1 * work);
  const mh = 114 * FIG.scale * z;
  const guess = env(t, cut.guess, cut.dive + 0.35, 0.3, 0.3);
  // each result thickens the fibres a little, twice as much for the second
  const thick = 0.05 * pr(t, RESULT[0].hit, RESULT[0].hit + 0.6) + 0.1 * pr(t, RESULT[1].hit, RESULT[1].hit + 0.6);
  const pull = env(t, cut.dive + 0.9, cut.out + 0.4, 0.4, 0.4);
  const tags = 1 - pr(t, S(3) - 0.2, S(3));
  const fink = t > S(3) - 0.05 && t < S(11) - 0.05;
  const sodal = t >= S(11) - 0.05 && t < cut.phone;
  const small = env(t, W(10, 'small') - 0.05, S(11) - 0.05, 0.15, 0.1);

  return (
    <AbsoluteFill style={{background: '#050706', overflow: 'hidden'}}>
      {z < 13 ? (
        <svg width={1080} height={1920} style={{position: 'absolute', inset: 0, filter: `brightness(${(1 - 0.55 * fade(2, 7)) * (1 - 0.62 * guess)}) blur(${(7 * fade(2.2, 9) + 6 * guess).toFixed(2)}px)`, opacity: 1 - fade(7, 13)}}>
          <Defs />
          <g transform={`translate(540 960) scale(${z}) translate(${-c.x} ${-c.y})`}><Gym t={t} /></g>
        </svg>
      ) : null}
      {muscleK > 0 && z < 75 ? (
        <Img src={staticFile('textures/muscle.webp')} style={{position: 'absolute', left: 540 + (target.x - c.x) * z - mw / 2, top: 960 + (target.y - c.y) * z - mh / 2, width: mw, height: mh, opacity: muscleK * (1 - fade(48, 75)), transform: `rotate(${-target.deg}deg)`, filter: `brightness(${0.95 + 0.35 * work})`}} />
      ) : null}
      {inside && z < 520 ? (
        <Texture src="bundle" aim={1131} scale={z / 80} k={bundleK * (1 - fade(330, 520))} sx={1 + thick} bright={0.95}>
          {[238, 560, 815, 1010, 1330, 1610].map((x, i) => <Pull key={x} x={x} t={t} speed={0.75 + (i % 3) * 0.12} offset={(i * 0.37) % 1} k={pull * 0.8} w={7} />)}
        </Texture>
      ) : null}
      <Texture src="fibre" scale={z / 780} k={fade(115, 240)} sx={1 + thick} bright={0.95}>
        <Pull x={905} t={t} speed={0.8} offset={0.2} k={0.9} w={14} />
        <Pull x={620} t={t} speed={0.7} offset={0.6} k={0.5} w={8} />
      </Texture>
      <AbsoluteFill style={{background: 'linear-gradient(rgba(3,5,4,0.82) 8%, rgba(3,5,4,0.45) 22%, rgba(3,5,4,0) 34%, rgba(3,5,4,0) 70%, rgba(3,5,4,0.7) 80%, rgba(3,5,4,0.8) 100%)'}} />

      <AbsoluteFill style={{opacity: pinK(t), background: 'linear-gradient(rgba(3,5,4,0.94) 0%, rgba(3,5,4,0.93) 27%, rgba(3,5,4,0) 35%, rgba(3,5,4,0) 68%, rgba(3,5,4,0.94) 74%, rgba(3,5,4,0.97) 100%)'}} />

      {/* rebuilt for every frame, see Soreness.tsx */}
      <AbsoluteFill key={f} style={{willChange: 'transform'}}>
        <Tag n={1} text="3 SETS" x={300} y={600} k={tags} />
        <Tag n={2} text="1 DROP SET" x={790} y={600} k={tags} />
        <Men t={t} from={W(3, 'sixteen')} k={env(t, S(3) - 0.05, cut.g1 + 0.1, 0.05, 0.2)} y={520} />
        <Weeks t={t} />
        <SetTracker t={t} />
        <Drop k={env(t, pinMove.in + 0.05, cut.back + 0.12, 0.15, 0.12)} y={960 + (holeY(ROW.light) - PIN.y) * z} />
        <Tubes t={t} />
        <Men t={t} from={W(10, 'small') - 0.1} k={env(t, W(10, 'small') - 0.1, S(11) - 0.05, 0.05, 0.1)} y={552} />
        {small > 0.01 ? <div style={{...SMALL, top: 672, fontSize: 40, opacity: small}}>8 men per group · difference not significant</div> : null}
        <Compare t={t} />
        <Titles t={t} list={TITLES} />
        {fink ? <div style={{...SMALL, top: 1436}}>Fink et al., 2018 · 16 young men</div> : null}
        {sodal ? <div style={{...SMALL, top: 1436}}>Sødal et al., 2023</div> : null}
        <div style={{...SMALL, top: 1478, fontSize: 32, opacity: fade(8, 30)}}>Illustration, not to scale</div>
      </AbsoluteFill>
      {samples === 1 ? (
        <>
          {T.lines.map((l) => <Sequence key={l.id} from={Math.round(l.start * 30)} layout="none"><Audio src={staticFile(l.file)} /></Sequence>)}
        </>
      ) : null}
    </AbsoluteFill>
  );
};
