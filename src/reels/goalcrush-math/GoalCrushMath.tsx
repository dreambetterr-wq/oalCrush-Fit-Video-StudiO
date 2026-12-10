/**
 * "GoalCrush Math" — one component, five episodes (E02–E06), 29 s each, 1080×1920, 30 fps.
 * Built on the E01 identity (Reel #10 v2): dark background, the mannequin on the neon-lime road, Poppins
 * 800 uppercase headlines with the key words in lime, lime chips, the same motion system.
 * Beats (brief §3): 0 question + food + "? KM" (on screen at frame 0, no fade) · 3 kcal counter · 7 the
 * run, KM counter climbs · 15 reveal · 21 twist · 26 tease + FOLLOW + source.
 * Text ≥ 42 px (source line 30 px), inside x < 950 and y < 1536.
 */
import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Logo} from '../kit';
import {ACC, backOut, bez, C, clamp01, EMPH, IN, lin, OUT} from '../reel10v2/story';
import {B as B29, type Beats, beatsOf, episode, type Episode, SECONDS, secondsOf} from './episodes';
import {Track3D} from './Track3D';
import vo from './vo.json';

type VoLine = {file: string; text: string; start: number; duration: number};
const VO = vo as unknown as Record<Episode['id'], VoLine[]>;

const W = 1080;
const BOUNCE = bez(0.175, 0.885, 0.32, 1.275);
const EMOJI = '"Noto Color Emoji"';
/** beat envelope: eased in over IN, eased out over OUT; a < 0 = already on at frame 0 (no fade) */
const beat = (t: number, a: number, b: number) => (t < a || t >= b ? 0 : Math.min(a < 0 ? 1 : EMPH(lin(t, a, a + IN)), 1 - ACC(lin(t, b - OUT, b))));
const fmt = (v: number, d = 0) => v.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});

/** fixed-width digits: every character sits in its own box, so a counter never jitters */
const Digits: React.FC<{text: string}> = ({text}) => (
  <>
    {text.split('').map((ch, i) => (
      <span key={i} style={{display: 'inline-block', width: /\d/.test(ch) ? '0.64em' : ch === ',' || ch === '.' ? '0.28em' : 'auto', textAlign: 'center'}}>
        {ch}
      </span>
    ))}
  </>
);
const Lime: React.FC<{children: React.ReactNode}> = ({children}) => <span style={{color: C.lime}}>{children}</span>;
const Emo: React.FC<{children: string}> = ({children}) => <span style={{fontFamily: EMOJI, fontWeight: 400}}>{children}</span>;

/** a block of text that fades/rises in and accelerates out */
const Txt: React.FC<{k: number; x?: number; y: number; size: number; color?: string; weight?: number; w?: number; align?: 'left' | 'center'; upper?: boolean; pop?: number; children: React.ReactNode}> = ({k, x = 70, y, size, color = C.white, weight = 800, w = 860, align = 'left', upper, pop = 0, children}) =>
  k <= 0.001 ? null : (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: w,
        textAlign: align,
        opacity: k,
        transform: `translateY(${(1 - k) * 24}px) scale(${1 + pop})`,
        transformOrigin: align === 'center' ? '50% 50%' : '0% 50%',
        color,
        font: `${weight} ${size}px/1.08 ${C.font}`,
        letterSpacing: size > 70 ? -1 : 0,
        textTransform: upper ? 'uppercase' : 'none',
        textShadow: '0 4px 22px rgba(0,0,0,0.85)',
      }}
    >
      {children}
    </div>
  );

const Chip: React.FC<{k: number; x: number; y: number; size?: number; solid?: boolean; pulse?: number; children: React.ReactNode}> = ({k, x, y, size = 52, solid, pulse = 0, children}) =>
  k <= 0.001 ? null : (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${(0.7 + 0.3 * backOut(clamp01(k), 2)) * (1 + 0.06 * pulse)})`,
        opacity: clamp01(k * 1.5),
        padding: '14px 28px',
        borderRadius: 18,
        border: `4px solid ${C.lime}`,
        background: solid ? C.lime : 'rgba(18,19,21,0.88)',
        color: solid ? '#0f1011' : C.lime,
        font: `800 ${size}px/1 ${C.font}`,
        whiteSpace: 'nowrap',
      }}
    >
      {children}
    </div>
  );

/** the E01 drink can (drawn, no photo) */
const Can: React.FC<{s?: number}> = ({s = 1}) => (
  <svg width={160 * s} height={280 * s} viewBox="0 0 160 280" style={{display: 'block'}}>
    <line x1={98} y1={60} x2={124} y2={4} stroke={C.lime} strokeWidth={10} strokeLinecap="round" />
    <rect x={22} y={50} width={116} height={222} rx={22} fill="#e04a3f" />
    <ellipse cx={80} cy={56} rx={56} ry={14} fill="#f2f2f2" />
    <ellipse cx={80} cy={56} rx={40} ry={8} fill="#cfcfcf" />
    <rect x={22} y={120} width={116} height={64} fill="#ffffff" opacity={0.92} />
    <path d="M38 152 q 21 -18 42 0 t 42 0" fill="none" stroke="#e04a3f" strokeWidth={8} strokeLinecap="round" />
    <rect x={40} y={78} width={14} height={30} rx={7} fill="#ffffff" opacity={0.35} />
  </svg>
);
const EMO: Record<Episode['food'], string> = {pizza: '🍕', bigmac: '🍔', coke: '', croissant: '🥐', meal: '🍔🍟🥤'};
/** the food icon, same style in every episode (Noto emoji, the drawn can for Coke) */
const Food: React.FC<{ep: Episode; size: number}> = ({ep, size}) =>
  ep.photo ? (
    <Img src={staticFile(ep.photo)} style={{display: 'block', width: size * 1.7}} />
  ) : ep.food === 'coke' ? <Can s={size / 250} /> : <div style={{fontFamily: EMOJI, fontSize: ep.food === 'meal' ? size * 0.52 : size, lineHeight: 1, whiteSpace: 'nowrap'}}>{EMO[ep.food]}</div>;

/** series tag, top-left, from 1 s (not on frame 0) */
const Tag: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const at = ep.tagAt ?? 1;
  const k = EMPH(lin(t, at, at + IN));
  return k <= 0.001 ? null : (
    <div style={{position: 'absolute', left: 70, top: 76, opacity: k, transform: `translateX(${(1 - k) * -24}px)`, padding: '8px 20px 10px', borderRadius: 12, background: 'rgba(181,255,58,0.12)', border: `3px solid ${C.lime}`, color: C.lime, font: `700 42px/1 ${C.font}`, whiteSpace: 'nowrap'}}>
      GoalCrush Math · {ep.id}
    </div>
  );
};

// ── beats ──
const HEAD_Y = 170;
const Hook: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const B = beatsOf(ep);
  const k = beat(t, -1, B.kcal);
  const pulse = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 0.9);
  const bob = Math.sin((2 * Math.PI * t) / 1.5) * 8;
  if (ep.hook)
    // question only (E06 re-cut): the headline with the food, and a big "? KM" box — no kcal, no km
    return (
      <>
        <Txt k={k} y={HEAD_Y} size={96} upper>
          How far to run to burn
          <br />
          <Lime>{ep.hook.q}</Lime>
        </Txt>
        {k > 0.001 ? (
          <div style={{position: 'absolute', left: 70, width: 860, top: 470 + bob, textAlign: 'center', opacity: k, fontFamily: EMOJI, fontSize: 150, lineHeight: 1, filter: 'drop-shadow(0 10px 28px rgba(0,0,0,0.6))'}}>
            {ep.hook.emoji}
          </div>
        ) : null}
        <Chip k={k} x={500} y={800} size={150} pulse={pulse}>
          ? KM
        </Chip>
      </>
    );
  return (
    <>
      <Txt k={k} y={HEAD_Y} size={92} upper>
        How far to run to burn
        <br />
        <Lime>{ep.q}</Lime>
      </Txt>
      {k > 0.001 ? (
        <div style={{position: 'absolute', left: 790, top: 640 + bob, transform: 'translate(-50%, -50%)', opacity: k, filter: 'drop-shadow(0 10px 28px rgba(0,0,0,0.6))'}}>
          <Food ep={ep} size={230} />
        </div>
      ) : null}
      <Chip k={k} x={220} y={640} size={76} pulse={pulse}>
        ? KM
      </Chip>
    </>
  );
};

const KcalBeat: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const B = beatsOf(ep);
  const a = B.kcal, b = B.run;
  const k = beat(t, a, b);
  const v = ep.fixedKcal || t >= a + 1.4 ? ep.kcal : Math.round(ep.kcal * (1 - Math.pow(1 - lin(t, a + 0.15, a + 1.4), 4)));
  const land = ep.fixedKcal ? 0 : EMPH(lin(t, a + 1.4, a + 1.6)) * (1 - lin(t, a + 1.6, a + 2.0));
  const fk = beat(t, a + 0.1, b);
  return (
    <>
      <Txt k={k} y={HEAD_Y + 20} size={64} upper>
        {ep.name}
      </Txt>
      <Txt k={k} y={HEAD_Y + 110} size={150} color={C.lime} pop={0.06 * land}>
        {ep.fixedKcal ? null : <>≈ </>}
        <Digits text={fmt(v)} />
        <span style={{fontSize: 60, color: C.white, marginLeft: 16, letterSpacing: 0}}>kcal</span>
      </Txt>
      <Txt k={beat(t, a + 1.6, b)} y={HEAD_Y + 300} size={46} weight={600} color={C.dim}>
        {ep.serving}
      </Txt>
      {fk > 0.001 ? (
        <div style={{position: 'absolute', left: 820, top: 700, transform: `translate(-50%, -50%) scale(${0.75 + 0.25 * fk})`, opacity: fk, filter: 'drop-shadow(0 10px 28px rgba(0,0,0,0.6))'}}>
          <Food ep={ep} size={180} />
        </div>
      ) : null}
    </>
  );
};

/** the KM counter climbs through the run (gentle start, steady climb) and only reaches its number on the
 *  reveal frame: values are floored to 0.1 until then, so the answer is never shown early */
const kmAt = (t: number, km: number, B: Beats = B29) => (t >= B.reveal ? km : Math.floor(km * Math.pow(lin(t, B.run + 0.6, B.reveal), 1.35) * 10 + 1e-6) / 10);
const RunBeat: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const B = beatsOf(ep);
  const a = B.run, b = B.reveal;
  const k = beat(t, a, b);
  return (
    <>
      <Txt k={k} y={HEAD_Y + 20} size={56} weight={700} color={C.dim}>
        <Digits text={fmt(ep.kcal)} /> kcal ÷ 70 =
      </Txt>
      <Txt k={k} y={HEAD_Y + 100} size={170} color={C.lime}>
        <Digits text={kmAt(t, ep.km, B).toFixed(1)} />
        <span style={{fontSize: 64, color: C.white, marginLeft: 16, letterSpacing: 0}}>km</span>
      </Txt>
      <Txt k={beat(t, a + 2, b)} y={HEAD_Y + 310} size={46} weight={600} color={C.white}>
        70 kg runner ≈ 70 kcal per km
      </Txt>
    </>
  );
};

const Reveal: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const B = beatsOf(ep);
  const a = B.reveal, b = B.twist;
  const k = beat(t, a, b);
  const hit = 1 - EMPH(lin(t, a, a + 0.5));
  return (
    <>
      {/* the hit: a quick flash */}
      {t < a + 0.4 ? <div style={{position: 'absolute', inset: 0, background: C.lime, opacity: 0.22 * (1 - lin(t, a, a + 0.4))}} /> : null}
      <Txt k={k} y={HEAD_Y + 40} size={200} color={C.lime} pop={0.18 * hit}>
        ≈ <Digits text={ep.km.toFixed(1)} />
        <span style={{fontSize: 80, color: C.white, marginLeft: 18, letterSpacing: 0}}>KM</span>
      </Txt>
      <Txt k={beat(t, a + 0.35, b)} y={HEAD_Y + 290} size={54} weight={700} upper>
        to burn {ep.q.replace('?', '')}
      </Txt>
      <Txt k={beat(t, a + 3.2, b)} y={HEAD_Y + 370} size={44} weight={600} color={C.dim}>
        each lime post = 1 km
      </Txt>
    </>
  );
};

/** icons dropping in one after another (the twists' visual counting) */
const Drop: React.FC<{t: number; at: number; x: number; y: number; children: React.ReactNode; out: number}> = ({t, at, x, y, children, out}) => {
  const e = lin(t, at, at + 0.4);
  const o = Math.min(EMPH(clamp01(e * 3)), 1 - ACC(lin(t, out - OUT, out)));
  if (o <= 0.001 || t >= out) return null;
  return <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) translateY(${(1 - BOUNCE(e)) * -80}px)`, opacity: o}}>{children}</div>;
};

const Twist: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const B = beatsOf(ep);
  const a = B.twist, b = B.tease;
  const k = beat(t, a, b);
  const big = (at: number, node: React.ReactNode, y = 900) => <Txt k={beat(t, at, b)} y={y} size={150} color={C.lime} pop={0.1 * (1 - EMPH(lin(t, at, at + 0.5)))}>{node}</Txt>;
  const line = (at: number, y: number, node: React.ReactNode, color: string = C.white, size = 56) => (
    <Txt k={beat(t, at, b)} y={y} size={size} weight={700} color={color}>
      {node}
    </Txt>
  );
  switch (ep.twist) {
    case 'pizza':
      return (
        <>
          <Txt k={k} y={HEAD_Y + 20} size={80} upper>
            The whole pizza
            <br />
            <Lime>(8 slices)?</Lime>
          </Txt>
          {Array.from({length: 8}, (_, i) => (
            <Drop key={i} t={t} at={a + 0.4 + i * 0.12} x={175 + (i % 4) * 200} y={600 + Math.floor(i / 4) * 160} out={b}>
              {ep.photo ? (
                <Img src={staticFile(ep.photo)} style={{display: 'block', width: 190}} />
              ) : (
                <div style={{fontSize: 130}}>
                  <Emo>🍕</Emo>
                </div>
              )}
            </Drop>
          ))}
          {big(a + 1.7, <>≈ <Digits text="31" /> <span style={{fontSize: 64, color: C.white}}>km</span></>)}
          {line(a + 2.5, 1100, <>Almost a marathon <Emo>😳</Emo></>)}
          {line(a + 3.3, 1190, <>Share it with your pizza friend.</>, C.lime, 52)}
        </>
      );
    case 'meal':
      return (
        <>
          <Txt k={k} y={HEAD_Y + 20} size={88} upper>
            Make it <Lime>a meal</Lime>
          </Txt>
          {['🍔', '🍟', '🥤'].map((e, i) => (
            <Drop key={e} t={t} at={a + 0.35 + i * 0.18} x={300 + i * 230} y={600} out={b}>
              <div style={{fontSize: 170}}>
                <Emo>{e}</Emo>
              </div>
            </Drop>
          ))}
          {line(a + 1.1, 740, <>medium fries + Coke</>, C.dim, 50)}
          {line(a + 1.8, 830, <>= <Digits text="1,170" /> kcal</>, C.white, 72)}
          {big(a + 2.6, <>≈ <Digits text="16.7" /> <span style={{fontSize: 64, color: C.white}}>km</span></>, 960)}
        </>
      );
    case 'cans':
      return (
        <>
          <Txt k={k} y={HEAD_Y + 20} size={80} upper>
            1 can a day
            <br />
            <Lime>for 30 days</Lime>
          </Txt>
          {Array.from({length: 30}, (_, i) => (
            <Drop key={i} t={t} at={a + 0.35 + i * 0.035} x={160 + (i % 10) * 76} y={560 + Math.floor(i / 10) * 132} out={b}>
              <Can s={0.42} />
            </Drop>
          ))}
          {big(a + 1.8, <>≈ <Digits text="60" /> <span style={{fontSize: 64, color: C.white}}>km</span></>, 880)}
          {line(a + 2.6, 1070, <>Coke Zero ≈ 0 km</>)}
          {line(a + 3.4, 1160, <>Small swaps &gt; long runs.</>, C.lime)}
        </>
      );
    case 'croissants':
      return (
        <>
          <Txt k={k} y={HEAD_Y + 20} size={88} upper>
            <Lime>2</Lime> croissants
          </Txt>
          {['🥐', '🥐', '☕'].map((e, i) => (
            <Drop key={i} t={t} at={a + 0.35 + i * 0.22} x={300 + i * 230} y={600} out={b}>
              <div style={{fontSize: 170}}>
                <Emo>{e}</Emo>
              </div>
            </Drop>
          ))}
          {big(a + 1.4, <>≈ <Digits text="6.6" /> <span style={{fontSize: 64, color: C.white}}>km…</span></>, 790)}
          {line(a + 2.4, 990, <>before 9 AM <Emo>☕</Emo></>, C.white, 64)}
        </>
      );
    case 'marathon': {
      // the short cut has 3 s for the twist (29 s cut: 5 s)
      const q = b - a < 4 ? 0.6 : 1;
      const fill = EMPH(lin(t, a + 0.9 * q, a + 2.4 * q)) * 0.4;
      const bk = beat(t, a + 0.5 * q, b);
      return (
        <>
          <Txt k={k} y={HEAD_Y + 20} size={92} upper>
            ≈ <Lime>40%</Lime> of a marathon
          </Txt>
          {bk > 0.001 ? (
            <div style={{position: 'absolute', left: 90, top: 640, width: 840, opacity: bk}}>
              <div style={{height: 56, borderRadius: 28, background: 'rgba(255,255,255,0.12)', border: '3px solid rgba(255,255,255,0.35)', overflow: 'hidden'}}>
                <div style={{width: `${fill * 100}%`, height: '100%', background: C.lime, borderRadius: 28}} />
              </div>
              <div style={{position: 'relative', height: 70, marginTop: 14, font: `700 44px/1 ${C.font}`, color: C.white}}>
                <span style={{position: 'absolute', left: `${fill * 100}%`, transform: 'translateX(-50%)', color: C.lime, whiteSpace: 'nowrap'}}>16.7 km</span>
                <span style={{position: 'absolute', right: 0, color: C.dim}}>marathon</span>
              </div>
            </div>
          ) : null}
          {line(a + 2.0 * q, 860, <>for one lunch.</>, C.white, 72)}
          {line(a + 3.0 * q, 980, <>
              Enjoy it —<br />
              just know the numbers.
            </>, C.lime, 52)}
        </>
      );
    }
  }
};

/** E02: "272 kcal", fixed, top-right, on screen for the whole video (frame 0 included) */
const KcalBadge: React.FC<{ep: Episode}> = ({ep}) => (
  <div style={{position: 'absolute', right: 140, top: 70, padding: '10px 22px 12px', borderRadius: 14, background: 'rgba(18,19,21,0.88)', border: `3px solid ${C.lime}`, color: C.white, font: `800 46px/1 ${C.font}`, whiteSpace: 'nowrap'}}>
    <span style={{color: C.lime}}>{fmt(ep.kcal)}</span> kcal
  </div>
);

/** E02 end card (3 s): large, bold, centred — the full distance — then the next episode with its photo */
const BurnCard: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const B = beatsOf(ep);
  const a = B.tease, end = secondsOf(ep) + 1;
  const bg = EMPH(lin(t, a, a + 0.35));
  const n = ep.tease.line.split(': ');
  const pk = beat(t, a + 0.8, end);
  return (
    <>
      <div style={{position: 'absolute', inset: 0, background: 'rgba(12,13,14,0.72)', opacity: bg}} />
      <Txt k={beat(t, a, end)} x={70} w={860} y={470} size={76} align="center" upper>
        To burn it fully:
      </Txt>
      <Txt k={beat(t, a + 0.25, end)} x={70} w={860} y={580} size={230} align="center" color={C.lime} pop={0.12 * (1 - EMPH(lin(t, a + 0.25, a + 0.75)))}>
        <Digits text={ep.km.toFixed(1)} />
        <span style={{fontSize: 110, letterSpacing: 0}}> KM</span>
      </Txt>
      <Txt k={beat(t, a + 0.7, end)} x={70} w={860} y={930} size={46} weight={700} align="center" color={C.white}>
        {n[0]}: <Lime>{n[1]}</Lime> <span style={{color: C.dim, fontWeight: 600}}>— {ep.tease.sub}</span>
      </Txt>
      {ep.nextPhoto && pk > 0.001 ? (
        <div style={{position: 'absolute', left: 500, top: 1180, transform: `translate(-50%, -50%) scale(${0.85 + 0.15 * pk}) translateY(${Math.sin((2 * Math.PI * t) / 1.5) * 6}px)`, opacity: pk, filter: 'drop-shadow(0 10px 28px rgba(0,0,0,0.6))'}}>
          <Img src={staticFile(ep.nextPhoto)} style={{display: 'block', width: 330}} />
        </div>
      ) : null}
    </>
  );
};

const Tease: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const B = beatsOf(ep);
  const a = B.tease, end = secondsOf(ep) + 1;
  const sub = ep.tease.sub === 'follow' || ep.tease.sub.startsWith('follow') ? null : ep.tease.sub;
  const chip = ep.id === 'E02' ? 'FOLLOW FOR E03' : 'FOLLOW';
  return (
    <>
      <Txt k={beat(t, a, end)} y={HEAD_Y + 20} size={ep.id === 'E06' ? 104 : 88} upper={ep.id !== 'E06'}>
        {ep.id === 'E06' ? (
          <>
            Which food <Lime>next?</Lime>
          </>
        ) : (
          <>
            {ep.tease.line.split(': ')[0]}:
            <br />
            <Lime>{ep.tease.line.split(': ')[1]}</Lime>
            <span style={{whiteSpace: 'nowrap'}}>
              {' '}
              <Emo>{ep.tease.emoji}</Emo>
            </span>
          </>
        )}
      </Txt>
      {sub ? (
        <Txt k={beat(t, a + 0.4, end)} y={ep.id === 'E06' ? 446 : 500} size={60} weight={700} color={C.white}>
          {sub.replace('👇', '')}
          {sub.includes('👇') ? <Emo>👇</Emo> : null}
        </Txt>
      ) : null}
      <Chip k={beat(t, a + 0.7, end)} x={W * 0.44} y={ep.id === 'E06' ? 600 : 650} size={64} solid>
        {chip}
      </Chip>
      <Logo x={W * 0.44} y={ep.id === 'E06' ? 760 : 800} k={lin(t, a + 1.0, a + 2.1)} scale={0.42} />
    </>
  );
};

const Source: React.FC<{t: number; ep: Episode}> = ({t, ep}) => {
  const B = beatsOf(ep);
  const k = EMPH(lin(t, B.tease + 0.6, B.tease + 0.6 + IN));
  return k <= 0.001 ? null : (
    <div style={{position: 'absolute', left: 60, width: 880, top: 1430, opacity: k, color: C.dim, font: `500 30px/1.25 ${C.font}`, textAlign: 'center', padding: '10px 16px', borderRadius: 14, background: 'rgba(10,11,12,0.8)', boxSizing: 'border-box'}}>
      {ep.source}
    </div>
  );
};

/** sound: the E01 music bed + local SFX (tick, whoosh, riser, hit, sting from the project) */
const SFX: React.FC<{ep: Episode}> = ({ep}) => {
  const {fps} = useVideoConfig();
  const B = beatsOf(ep);
  const at = (s: number, file: string, vol: number, key: string) => (
    <Sequence key={key} from={Math.round(s * fps)} durationInFrames={Math.round(3 * fps)}>
      <Audio src={staticFile(`audio/reel-1230/${file}.wav`)} volume={vol} />
    </Sequence>
  );
  const ticks: number[] = [];
  for (let s = B.kcal + 0.15; s < B.kcal + 1.4; s += 0.1) ticks.push(s);
  for (let s = B.run + 0.7; s < B.reveal - 0.2; s += 0.5) ticks.push(s);
  const drops = ep.twist === 'pizza' ? 8 : ep.twist === 'cans' ? 30 : ep.twist === 'marathon' ? 0 : 3;
  const dropGap = ep.twist === 'pizza' ? 0.12 : ep.twist === 'cans' ? 0.035 : ep.twist === 'croissants' ? 0.22 : 0.18;
  const twistBig = {pizza: 1.7, meal: 2.6, cans: 1.8, croissants: 1.4, marathon: 0.9}[ep.twist];
  return (
    <>
      {[B.kcal, B.run, B.twist, B.tease].map((s, i) => at(s - 0.12, 'whoosh', 0.5, `w${i}`))}
      {ticks.map((s, i) => at(s, 'tick', 0.35, `t${i}`))}
      {at(B.kcal + 1.4, 'hit', 0.35, 'kh')}
      {at(B.reveal - 1.2, 'riser', 0.45, 'r')}
      {at(B.reveal, 'hit', 0.9, 'h')}
      {at(B.reveal + 0.02, 'sting', 0.5, 's')}
      {Array.from({length: drops}, (_, i) => at(B.twist + 0.35 + i * dropGap + 0.1, 'tick', 0.3, `d${i}`))}
      {at(B.twist + twistBig, 'hit', 0.6, 'th')}
      {VO[ep.id].map((l) => (
        <Sequence key={l.file} from={Math.round(l.start * fps)} durationInFrames={Math.ceil((l.duration + 0.2) * fps)}>
          <Audio src={staticFile(l.file)} volume={1} />
        </Sequence>
      ))}
      {/* the music steps back under the voice (as in E01), up again in the gaps */}
      <Audio src={staticFile('audio/goalcrush-math/music.wav')} volume={(f) => musicVol(ep, f / fps)} />
    </>
  );
};

const musicVol = (ep: Episode, t: number) => {
  // distance (s) to the nearest voice line, smoothed over 0.25 s so the duck never clicks
  let d = 9;
  for (const l of VO[ep.id]) d = Math.min(d, t < l.start ? l.start - t : t > l.start + l.duration ? t - l.start - l.duration : 0);
  const k = clamp01(d / 0.25);
  // a shorter cut than the 29 s music bed: fade it out over the last second
  const tail = ep.seconds ? clamp01((ep.seconds - t) / 1.0) : 1;
  return (0.16 + (0.4 - 0.16) * k) * tail;
};

export const GoalCrushMath: React.FC<{ep: Episode['id']; sound?: boolean}> = ({ep: id, sound = true}) => {
  const ep = episode(id);
  const B = beatsOf(ep);
  const frame = useCurrentFrame();
  const t = frame / 30;
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 30%, ${C.bg2} 0%, ${C.bg} 60%, #0c0d0e 100%)`, overflow: 'hidden'}}>
      <Track3D t={t} km={ep.km} B={B} S={secondsOf(ep)} />
      {/* a soft dark band under the text so it reads over the road */}
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 760, background: 'linear-gradient(180deg, rgba(12,13,14,0.72) 0%, rgba(12,13,14,0.45) 60%, rgba(12,13,14,0) 100%)'}} />
      <Tag t={t} ep={ep} />
      {t < B.kcal ? <Hook t={t} ep={ep} /> : null}
      {t >= B.kcal && t < B.run ? <KcalBeat t={t} ep={ep} /> : null}
      {t >= B.run && t < B.reveal ? <RunBeat t={t} ep={ep} /> : null}
      {t >= B.reveal && t < B.twist ? <Reveal t={t} ep={ep} /> : null}
      {t >= B.twist && t < B.tease ? <Twist t={t} ep={ep} /> : null}
      {t >= B.tease ? ep.burnCard ? <BurnCard t={t} ep={ep} /> : <Tease t={t} ep={ep} /> : null}
      {ep.fixedKcal ? <KcalBadge ep={ep} /> : null}
      <Source t={t} ep={ep} />
      {sound ? <SFX ep={ep} /> : null}
    </AbsoluteFill>
  );
};
export const MATH_SECONDS = SECONDS;
