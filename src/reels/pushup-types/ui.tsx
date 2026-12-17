import React from 'react';
import {AbsoluteFill, Easing, interpolate} from 'remotion';
import {chunkWords, Logo, reel, TimedWord} from '../kit';
import {KIT} from './KitCoach';
import {H, W} from './stage';

/**
 * The "5 types" UI (after reel 06): type badge + big number at the top, speech bubble, big subtitles at the bottom,
 * the hook title, the HALF REP counter and the two CTAs.
 */
export const GREEN = KIT.stripe; // #8CF24A, the brand neon
/** the spoken word on a white pill: the neon is unreadable on white, so a deeper green of the same hue */
export const WORD_GREEN = '#1FA33A';
const EMOJI = '"Noto Color Emoji"';

const clampI = (t: number, a: number, b: number, e: (x: number) => number = (x) => x) => interpolate(t, [a, b], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e});
const pop = (t: number, a: number, d = 0.3) => clampI(t, a, a + d, Easing.out(Easing.back(1.8)));
const stroke = (px: number) => ({WebkitTextStroke: `${px}px #0a0a0a`, paintOrder: 'stroke fill', textShadow: '0 6px 22px rgba(0,0,0,0.45)'}) as const;

/** top: a big stroked number in the type colour, the type name on a colour pill beside it */
export const TypeBadge: React.FC<{n: number; name: string; color: string; t: number; from: number; dark?: boolean}> = ({n, name, color, t, from}) => {
  const k = pop(t, from, 0.35);
  if (k <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 22, opacity: Math.min(1, k * 2), transform: `scale(${0.6 + 0.4 * k})`, transformOrigin: '50% 50%'}}>
      <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 190, lineHeight: 0.85, color, letterSpacing: '-0.04em', ...stroke(8)}}>{n}</div>
      <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 68, lineHeight: 1, padding: '16px 28px 12px', borderRadius: 22, background: color, color: color === KIT.stripe || color === '#F5C518' ? '#0a0a0a' : '#fff', border: '5px solid #0a0a0a', boxShadow: '0 10px 28px rgba(0,0,0,0.35)', whiteSpace: 'nowrap', letterSpacing: '0.01em'}}>
        {name}
      </div>
    </div>
  );
};

/** reel 06's speech bubble: white box, coloured border, tail to the mouth */
export const Bubble: React.FC<{text: string; color: string; t: number; from: number; to: number; box: {x: number; y: number}; tip: {x: number; y: number}}> = ({text, color, t, from, to, box, tip}) => {
  const k = Math.min(pop(t, from, 0.28), 1 - clampI(t, to - 0.15, to));
  if (k <= 0.001) return null;
  const fs = 64;
  const h = fs * 1.2 + 40;
  const s = 0.4 + 0.6 * k;
  const baseX = Math.max(box.x - 200, Math.min(box.x + 200, tip.x));
  const top = box.y - h / 2;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: Math.min(1, k * 2.5), transformOrigin: `${tip.x}px ${tip.y}px`, transform: `scale(${s})`}}>
      <svg style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}} width={W} height={H}>
        <path d={`M ${baseX - 26} ${top + h - 6} L ${tip.x} ${tip.y} L ${baseX + 26} ${top + h - 6} Z`} fill="#fff" stroke={color} strokeWidth={6} strokeLinejoin="round" />
      </svg>
      <div style={{position: 'absolute', left: box.x, top, height: h, transform: 'translateX(-50%)', boxSizing: 'border-box', padding: '0 44px', display: 'flex', alignItems: 'center', background: '#fff', color: '#0a0a0a', fontFamily: reel.title, fontWeight: 800, fontSize: fs, lineHeight: 1, borderRadius: 40, whiteSpace: 'nowrap', letterSpacing: '-0.01em', border: `6px solid ${color}`, boxShadow: '0 12px 34px rgba(0,0,0,0.4)'}}>
        {text}
      </div>
      <div style={{position: 'absolute', left: baseX - 22, top: top + h - 12, width: 44, height: 8, background: '#fff'}} />
    </div>
  );
};

/** bottom subtitles: black words on a white pill, the spoken word in green; ≥ 56 px */
export const Subtitles: React.FC<{words: TimedWord[]; t: number; y?: number; fs?: number}> = ({words, t, y = 1410, fs = 62}) => {
  const chunks = chunkWords(words);
  const idx = chunks.findIndex((c, i) => t >= c[0].start - 0.08 && (i === chunks.length - 1 ? t < c[c.length - 1].end + 0.4 : t < Math.min(chunks[i + 1][0].start - 0.08, c[c.length - 1].end + 0.9)));
  if (idx < 0) return null;
  const c = chunks[idx];
  const k = clampI(t, c[0].start - 0.08, c[0].start + 0.08, Easing.out(Easing.quad));
  return (
    <div style={{position: 'absolute', left: 50, right: 50, top: y, display: 'flex', justifyContent: 'center', opacity: k, transform: `translateY(${(1 - k) * 12}px)`}}>
      <div style={{background: '#fff', borderRadius: 30, padding: '16px 34px 18px', boxShadow: '0 10px 30px rgba(0,0,0,0.3)', textAlign: 'center', maxWidth: W - 100, boxSizing: 'border-box'}}>
        {c.map((w, i) => {
          const now = t >= w.start - 0.03 && (t < w.end + 0.05 || (i === c.length - 1 && t < w.end + 0.4));
          return (
            <span key={i} style={{fontFamily: reel.title, fontWeight: 800, fontSize: fs, lineHeight: 1.15, color: now ? WORD_GREEN : '#0a0a0a', letterSpacing: '-0.01em'}}>
              {w.text}
              {i < c.length - 1 ? ' ' : ''}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/** the hook, 0 – TITLE_END */
export const HookTitle: React.FC<{t: number; end: number}> = ({t, end}) => {
  const k = Math.min(pop(t, 0.05, 0.4), 1 - clampI(t, end - 0.25, end));
  if (k <= 0) return null;
  return (
    <div style={{position: 'absolute', left: 30, right: 30, top: 170, display: 'flex', flexDirection: 'column', alignItems: 'center', opacity: Math.min(1, k * 2), transform: `scale(${0.7 + 0.3 * k})`}}>
      {['5 TYPES OF PEOPLE', 'DOING PUSH-UPS'].map((ln, i) => (
        <div key={i} style={{fontFamily: reel.title, fontWeight: 800, fontSize: 92, lineHeight: 1.04, letterSpacing: '-0.02em', color: i === 0 ? '#fff' : GREEN, whiteSpace: 'nowrap', ...stroke(5)}}>
          {ln}
        </div>
      ))}
      <div style={{marginTop: 26, padding: '12px 30px 10px', borderRadius: 20, background: '#0a0a0a', border: `5px solid ${GREEN}`, fontFamily: `${reel.title}, ${EMOJI}`, fontWeight: 800, fontSize: 60, lineHeight: 1.05, color: '#fff', whiteSpace: 'nowrap'}}>
        Which one are you? 👇
      </div>
    </div>
  );
};

/** HALF REP counter: "47/50" with a pop on each new rep */
export const Counter: React.FC<{n: number; max: number; color: string; t: number; changedAt: number; x: number; y: number; show: number}> = ({n, max, color, t, changedAt, x, y, show}) => {
  if (show <= 0 || n < 1) return null;
  const p = 1 - clampI(t - changedAt, 0, 0.18);
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${(0.7 + 0.3 * show) * (1 + 0.12 * p)})`, opacity: show, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 40, letterSpacing: '0.08em', color: '#0a0a0a', background: '#fff', padding: '6px 18px 4px', borderRadius: 12, border: '4px solid #0a0a0a'}}>REPS</div>
      <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 170, lineHeight: 0.95, color, fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.03em', ...stroke(8)}}>
        {n}
        <span style={{fontSize: 90, color: '#fff'}}>/{max}</span>
      </div>
    </div>
  );
};

/** mid CTA over the frozen frame */
export const MidCta: React.FC<{t: number; from: number; to: number}> = ({t, from, to}) => {
  if (t < from || t >= to) return null;
  const out = 1 - clampI(t, to - 0.2, to);
  const k1 = pop(t, from + 0.05);
  const k2 = pop(t, from + 0.35);
  const k3 = pop(t, from + 0.7);
  return (
    <AbsoluteFill style={{opacity: out}}>
      <AbsoluteFill style={{background: 'rgba(6,8,10,0.55)', opacity: clampI(t, from, from + 0.15)}} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 600, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 46}}>
        <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 120, lineHeight: 1, color: '#fff', letterSpacing: '-0.02em', whiteSpace: 'nowrap', opacity: Math.min(1, k1 * 2), transform: `scale(${0.6 + 0.4 * k1})`, ...stroke(6)}}>
          Stop scrolling.
        </div>
        <div style={{background: GREEN, borderRadius: 999, padding: '30px 54px', border: '6px solid #0a0a0a', boxShadow: `0 0 50px ${GREEN}88, 0 14px 34px rgba(0,0,0,0.45)`, textAlign: 'center', opacity: Math.min(1, k2 * 2), transform: `scale(${0.6 + 0.4 * k2})`}}>
          <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 72, lineHeight: 1.05, color: '#0a0a0a', whiteSpace: 'nowrap'}}>Which type are you?</div>
          <div style={{fontFamily: `${reel.title}, ${EMOJI}`, fontWeight: 800, fontSize: 60, lineHeight: 1.1, color: '#0a0a0a', whiteSpace: 'nowrap'}}>Comment below 👇</div>
        </div>
        <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 58, color: '#fff', whiteSpace: 'nowrap', opacity: Math.min(1, k3 * 2), transform: `translateY(${(1 - k3) * 20}px)`, ...stroke(4)}}>I read all comments</div>
      </div>
    </AbsoluteFill>
  );
};

/** end CTA: who to comment, the logo, follow */
export const EndCta: React.FC<{t: number; from: number; names: {label: string; color: string}[]}> = ({t, from, names}) => {
  if (t < from) return null;
  const bg = clampI(t, from, from + 0.3);
  const k1 = pop(t, from + 0.15);
  const k2 = clampI(t, from + 0.45, from + 1.6);
  const k3 = pop(t, from + 1.2);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'rgba(8,9,11,0.93)', opacity: bg}} />
      <div style={{position: 'absolute', left: 40, right: 40, top: 330, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', opacity: Math.min(1, k1 * 2), transform: `scale(${0.7 + 0.3 * k1})`}}>
        <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 84, lineHeight: 1.05, color: '#fff', ...stroke(4)}}>Comment</div>
        <div style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '14px 18px', marginTop: 22, maxWidth: 940}}>
          {names.map((n, i) => (
            <div key={i} style={{fontFamily: reel.title, fontWeight: 800, fontSize: 64, lineHeight: 1, padding: '14px 24px 10px', borderRadius: 18, background: n.color, color: n.color === '#F5C518' || n.color === GREEN ? '#0a0a0a' : '#fff', border: '5px solid #0a0a0a'}}>
              {n.label}
            </div>
          ))}
        </div>
      </div>
      <Logo x={W / 2} y={1050} k={k2} scale={0.62} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 1330, display: 'flex', justifyContent: 'center', opacity: Math.min(1, k3 * 2), transform: `scale(${0.6 + 0.4 * k3})`}}>
        <div style={{background: GREEN, color: '#0a0a0a', fontFamily: reel.title, fontWeight: 800, fontSize: 70, padding: '22px 50px 18px', borderRadius: 26, letterSpacing: '0.03em', boxShadow: `0 0 44px ${GREEN}77`}}>FOLLOW FOR PART 2</div>
      </div>
    </AbsoluteFill>
  );
};

/** the anatomy card's title */
export const CardTitle: React.FC<{text: string; t: number; from: number}> = ({text, t, from}) => {
  const k = pop(t, from, 0.4);
  if (k <= 0) return null;
  const [a, b] = text.split(' = ');
  return (
    <div style={{position: 'absolute', left: 30, right: 30, top: 70, textAlign: 'center', opacity: Math.min(1, k * 2), transform: `translateY(${(1 - k) * -20}px)`}}>
      <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 84, lineHeight: 1.02, color: GREEN, letterSpacing: '-0.02em', ...stroke(5)}}>{a} =</div>
      <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: 52, lineHeight: 1.08, color: '#fff', marginTop: 4, ...stroke(4)}}>{b}</div>
    </div>
  );
};
