import React from 'react';
import {Img, staticFile} from 'remotion';
import {clamp01, ease} from '../engine/timeline';

/**
 * GOALCRUSH FIT reel kit. This is the minimal technical-documentary
 * language used for line-art reels:
 *  - #050505 background and white line-art
 *  - electric blue (#3D7BFF) ONLY for working muscles (3D shader)
 *  - lime (#B5FF3A) ONLY for numbers and selected data
 *  - Outfit 800 for titles, Inter 600 for captions and labels
 * All components are pure functions of time (seconds).
 */
export const reel = {
  bg: '#050505',
  white: '#FFFFFF',
  dim: 'rgba(255,255,255,0.62)',
  faint: 'rgba(255,255,255,0.28)',
  line: 'rgba(255,255,255,0.7)',
  blue: '#3D7BFF',
  lime: '#B5FF3A',
  title: '"Outfit", "Cairo", "Inter", sans-serif',
  body: '"Inter", "Cairo", sans-serif',
  W: 1080,
  H: 1920,
} as const;

/** 0→1 between a and b seconds with a GSAP ease. */
export const pr = (t: number, a: number, b: number, e = 'power3.out') => ease(e)(clamp01((t - a) / Math.max(1e-4, b - a)));
/** In/hold/out envelope in seconds. */
export const env = (t: number, a: number, b: number, fin = 0.3, fout = 0.3) => Math.min(pr(t, a, a + fin, 'power2.out'), 1 - pr(t, b - fout, b, 'power2.in'));

/** Words that should render in lime (numbers & selected data). */
export const isData = (w: string) => /\d/.test(w);

// ── typography ─────────────────────────────────────────────────────────
export const Title: React.FC<{text: React.ReactNode; x: number; y: number; size?: number; k: number; align?: 'center' | 'left' | 'right'; width?: number; color?: string; tracking?: number}> = ({
  text,
  x,
  y,
  size = 110,
  k,
  align = 'center',
  width = 1000,
  color = reel.white,
  tracking = -0.01,
}) => {
  if (k <= 0.001) return null;
  const left = align === 'center' ? x - width / 2 : align === 'right' ? x - width : x;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top: y,
        width,
        textAlign: align,
        fontFamily: reel.title,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 0.95,
        letterSpacing: `${tracking}em`,
        color,
        opacity: k,
        transform: `translateY(${(1 - k) * 26}px)`,
        // reveal from the top; the mask overhangs so tall glyphs (Arabic
        // hamza, dots below) are never cut
        clipPath: `inset(-30% -6% ${(1 - k) * 130 - 30}% -6%)`,
        textTransform: 'uppercase',
      }}
      className="reel-title"
    >
      {text}
    </div>
  );
};

export const Kicker: React.FC<{text: string; x: number; y: number; k: number; align?: 'center' | 'left' | 'right'; color?: string; size?: number}> = ({text, x, y, k, align = 'center', color = reel.dim, size = 26}) => {
  if (k <= 0.001) return null;
  const w = 900;
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  return (
    <div
      style={{
        position: 'absolute',
        left,
        top: y,
        width: w,
        textAlign: align,
        fontFamily: reel.body,
        fontWeight: 600,
        fontSize: size,
        letterSpacing: '0.22em',
        color,
        opacity: k,
        transform: `translateY(${(1 - k) * 12}px)`,
        textTransform: 'uppercase',
      }}
    >
      {text}
    </div>
  );
};

/**
 * Lime data number. It always shows the FINAL value: an intermediate
 * count-up frame (e.g. "5" on the way to 10) would be a wrong figure on
 * screen, so the number is revealed with a wipe + settle instead.
 */
export const Counter: React.FC<{value: number; k: number; x: number; y: number; size?: number; prefix?: string; unit?: string; align?: 'center' | 'left'; decimals?: number}> = ({
  value,
  k,
  x,
  y,
  size = 150,
  prefix = '',
  unit = '',
  align = 'center',
  decimals = 0,
}) => {
  if (k <= 0.001) return null;
  const v = value.toFixed(decimals);
  const w = 500;
  const e = ease('power3.out')(clamp01(k));
  return (
    <div
      style={{
        position: 'absolute',
        left: align === 'center' ? x - w / 2 : x,
        top: y,
        width: w,
        textAlign: align,
        direction: 'ltr',
        opacity: Math.min(1, k * 4),
        clipPath: `inset(${(1 - e) * 100}% 0 0 0)`,
        transform: `translateY(${(1 - e) * 24}px) scale(${0.94 + 0.06 * e})`,
        transformOrigin: align === 'center' ? '50% 100%' : '0% 100%',
      }}
    >
      <span style={{fontFamily: reel.title, fontWeight: 800, fontSize: size, color: reel.lime, letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums'}}>
        {prefix}
        {v}
      </span>
      {unit ? <span style={{fontFamily: reel.body, fontWeight: 600, fontSize: size * 0.22, color: reel.white, marginLeft: 10, letterSpacing: '0.04em'}}>{unit}</span> : null}
    </div>
  );
};

/** Thin leader line from a 3D anchor (dot) to a text label, drawn on. */
export const Leader: React.FC<{from: {x: number; y: number}; to: {x: number; y: number}; k: number; label: React.ReactNode; sub?: string; side?: 'left' | 'right'; color?: string; size?: number; tailLen?: number}> = ({
  from,
  to,
  k,
  label,
  sub,
  side = 'right',
  color = reel.white,
  size = 42,
  tailLen = 60,
}) => {
  if (k <= 0.001) return null;
  const lineK = ease('power2.inOut')(clamp01(k * 1.6));
  const textK = ease('power3.out')(clamp01(k * 1.6 - 0.6));
  const elbow = {x: to.x, y: to.y};
  const len = Math.hypot(elbow.x - from.x, elbow.y - from.y);
  const ang = Math.atan2(elbow.y - from.y, elbow.x - from.x);
  const tail = tailLen * (side === 'right' ? 1 : -1);
  const gap = tailLen + 12;
  return (
    <>
      <div style={{position: 'absolute', left: from.x - 7, top: from.y - 7, width: 14, height: 14, borderRadius: 7, border: `2px solid ${color}`, opacity: lineK, transform: `scale(${0.4 + 0.6 * lineK})`}} />
      <div style={{position: 'absolute', left: from.x - 2.5, top: from.y - 2.5, width: 5, height: 5, borderRadius: 3, background: color, opacity: lineK}} />
      <div
        style={{
          position: 'absolute',
          left: from.x,
          top: from.y - 1,
          width: len * lineK,
          height: 2,
          background: reel.line,
          transformOrigin: '0 50%',
          transform: `rotate(${ang}rad)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: side === 'right' ? elbow.x : elbow.x + tail * clamp01(k * 1.6 - 0.5),
          top: elbow.y - 1,
          width: Math.abs(tail) * clamp01(k * 1.6 - 0.5),
          height: 2,
          background: reel.line,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: side === 'right' ? elbow.x + gap : undefined,
          right: side === 'left' ? reel.W - elbow.x + gap : undefined,
          top: elbow.y - size * 0.55,
          textAlign: side === 'right' ? 'left' : 'right',
          opacity: textK,
          transform: `translateX(${(1 - textK) * (side === 'right' ? -14 : 14)}px)`,
          whiteSpace: 'nowrap',
        }}
      >
        <div style={{fontFamily: reel.title, fontWeight: 800, fontSize: size, color: reel.white, lineHeight: 1, letterSpacing: '0.01em'}}>{label}</div>
        {sub ? <div style={{fontFamily: reel.body, fontWeight: 600, fontSize: 20, color: reel.dim, letterSpacing: '0.18em', marginTop: 8}}>{sub}</div> : null}
      </div>
    </>
  );
};

/** Render a label where digits/% are lime and words white. */
export const DataText: React.FC<{children: string}> = ({children}) => (
  <>
    {children.split(/(\d+(?:[-.]\d+)*%?(?:-\d+)*)/).map((part, i) =>
      /\d/.test(part) ? (
        <span key={i} style={{color: reel.lime, direction: 'ltr', unicodeBidi: 'isolate'}}>
          {part}
        </span>
      ) : (
        <span key={i}>{part}</span>
      ),
    )}
  </>
);

/** Horizontal progress bar on a thin track (lime fill = data). */
export const Bar: React.FC<{x: number; y: number; w: number; h?: number; value: number; k: number; track?: number}> = ({x, y, w, h = 16, value, k, track = 1}) => (
  <div style={{position: 'absolute', left: x, top: y, width: w, height: h, opacity: Math.min(1, k * 4)}}>
    <div style={{position: 'absolute', inset: 0, border: `1.5px solid rgba(255,255,255,${0.45 * track})`, borderRadius: h / 2}} />
    <div style={{position: 'absolute', left: 3, top: 3, bottom: 3, width: Math.max(0, (w - 6) * value * ease('power3.out')(k)), background: reel.lime, borderRadius: h / 2}} />
  </div>
);

/** Winner stamp: white plate with black type, punched in. */
export const Badge: React.FC<{text: string; x: number; y: number; k: number; strike?: number}> = ({text, x, y, k, strike = 0}) => {
  if (k <= 0.001) return null;
  const s = ease('back.out(2.2)')(clamp01(k));
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${0.6 + 0.4 * s}) rotate(-3deg)`, opacity: clamp01(k * 3)}}>
      <div style={{position: 'relative', padding: '14px 26px 12px', background: reel.white, color: '#050505', fontFamily: reel.title, fontWeight: 800, fontSize: 46, letterSpacing: '0.02em', whiteSpace: 'nowrap', borderRadius: 6}}>
        {text}
        <div style={{position: 'absolute', left: -10, right: -10, top: '50%', height: 6, background: '#050505', transformOrigin: '0 50%', transform: `scaleX(${strike})`, borderRadius: 3}} />
      </div>
    </div>
  );
};

/** Pill button for the CTA. */
export const Pill: React.FC<{text: string; x: number; y: number; k: number; solid?: boolean; icon?: React.ReactNode}> = ({text, x, y, k, solid, icon}) => {
  if (k <= 0.001) return null;
  const s = ease('back.out(1.8)')(clamp01(k));
  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: `translate(-50%, -50%) scale(${0.75 + 0.25 * s})`,
        opacity: clamp01(k * 3),
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '22px 40px',
        borderRadius: 60,
        border: `2px solid ${reel.white}`,
        background: solid ? reel.white : 'transparent',
        color: solid ? '#050505' : reel.white,
        fontFamily: reel.title,
        fontWeight: 800,
        fontSize: 44,
        letterSpacing: '0.03em',
        whiteSpace: 'nowrap',
      }}
    >
      {icon}
      {text}
    </div>
  );
};

/**
 * GOALCRUSH FIT logo: the official mark (assets/brand/goalcrush-mark-source.png),
 * split into layers by scripts/split-logo.py, then the wordmark. Reveal: the
 * white G sweeps round its centre, the lime C draws, the arrow shoots out
 * toward the upper right, then the wordmark settles in.
 */
export const Logo: React.FC<{x: number; y: number; k: number; scale?: number; wordmark?: boolean}> = ({x, y, k, scale = 1, wordmark = true}) => {
  if (k <= 0.001) return null;
  const gK = ease('power3.inOut')(clamp01(k / 0.5));
  const cK = ease('power3.inOut')(clamp01((k - 0.18) / 0.42));
  const aK = ease('power3.out')(clamp01((k - 0.4) / 0.35));
  const pop = 1 + 0.05 * Math.sin(Math.PI * clamp01((k - 0.62) / 0.25));
  const word = ease('expo.out')(clamp01((k - 0.55) / 0.45));
  const S = 460; // layer box; the mark itself spans ~49% of it, centred
  const centre = '48.9% 51.1%';
  const sweep = (v: number, from: number) => `conic-gradient(from ${from}deg at ${centre}, #000 ${v * 360}deg, transparent ${v * 360 + 0.5}deg)`;
  const layer = (src: string, mask: string, extra: React.CSSProperties = {}) => (
    <Img src={staticFile(src)} style={{position: 'absolute', inset: 0, width: S, height: S, WebkitMaskImage: mask, maskImage: mask, ...extra}} />
  );
  const arrowMask = `linear-gradient(45deg, #000 ${aK * 100}%, transparent ${aK * 100 + 0.5}%)`;
  return (
    <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -50%) scale(${scale})`, display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
      <div style={{position: 'relative', width: S, height: S, margin: `${-0.25 * S}px 0`, transform: `scale(${pop})`}}>
        {layer('brand/mark-g.png', sweep(gK, 30), {opacity: clamp01(gK * 4)})}
        {layer('brand/mark-c.png', sweep(cK, 330), {opacity: clamp01(cK * 4)})}
        {layer('brand/mark-arrow.png', arrowMask, {transform: `translate(${-(1 - aK) * 26}px, ${(1 - aK) * 26}px)`, opacity: clamp01(aK * 3)})}
      </div>
      {wordmark ? (
        <div style={{marginTop: 26, fontFamily: reel.title, fontWeight: 800, fontSize: 92, letterSpacing: `${0.04 + (1 - word) * 0.25}em`, color: reel.white, opacity: word, lineHeight: 1, whiteSpace: 'nowrap'}}>
          GOALCRUSH <span style={{color: MARK_LIME}}>FIT</span>
        </div>
      ) : null}
    </div>
  );
};
/** The mark's own green (kept exact; the reel's data lime is reel.lime). */
export const MARK_LIME = '#8BD23F';

/** Word-by-word captions in 2–4 word chunks; the spoken word is lit. */
export type TimedWord = {text: string; start: number; end: number};
export const chunkWords = (words: TimedWord[]) => {
  const chunks: TimedWord[][] = [];
  let cur: TimedWord[] = [];
  words.forEach((w, i) => {
    cur.push(w);
    const punct = /[,.:;!?]$/.test(w.text);
    const next = words[i + 1];
    const remaining = words.length - i - 1;
    if (cur.length >= 4 || (punct && cur.length >= 2) || (cur.length >= 3 && remaining === 1) || !next) {
      if (remaining === 1 && cur.length < 4 && !punct) return; // avoid a single orphan word
      chunks.push(cur);
      cur = [];
    }
  });
  if (cur.length) chunks.push(cur);
  // merge single-word chunks into neighbours
  for (let i = chunks.length - 1; i >= 0; i--) {
    if (chunks[i].length === 1 && chunks.length > 1) {
      const target = i > 0 && chunks[i - 1].length < 4 ? i - 1 : i + 1 < chunks.length ? i + 1 : i - 1;
      if (target < i) chunks[target].push(...chunks[i]);
      else chunks[target].unshift(...chunks[i]);
      chunks.splice(i, 1);
    }
  }
  return chunks;
};

export const Captions: React.FC<{words: TimedWord[]; t: number; y: number; hideAfter?: number}> = ({words, t, y, hideAfter = 0.35}) => {
  const chunks = chunkWords(words);
  const idx = chunks.findIndex((c, i) => t >= c[0].start - 0.08 && (i === chunks.length - 1 ? t < c[c.length - 1].end + hideAfter : t < chunks[i + 1][0].start - 0.08));
  if (idx < 0) return null;
  const c = chunks[idx];
  const kIn = pr(t, c[0].start - 0.08, c[0].start + 0.1, 'power2.out');
  const kOut = idx === chunks.length - 1 ? 1 - pr(t, c[c.length - 1].end + hideAfter - 0.15, c[c.length - 1].end + hideAfter, 'power2.in') : 1;
  return (
    <div style={{position: 'absolute', left: 60, right: 60, top: y, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '0 18px', opacity: Math.min(kIn, kOut), transform: `translateY(${(1 - kIn) * 10}px)`}}>
      {c.map((w, i) => {
        const active = t >= w.start - 0.03;
        const now = t >= w.start - 0.03 && t < w.end + 0.05;
        const pop = now ? 1 + 0.06 * (1 - pr(t, w.start, w.start + 0.18, 'power2.out')) : 1;
        return (
          <span
            key={i}
            style={{
              fontFamily: reel.body,
              fontWeight: 600,
              fontSize: 60,
              lineHeight: 1.2,
              color: isData(w.text) && active ? reel.lime : active ? reel.white : 'rgba(255,255,255,0.38)',
              textShadow: '0 3px 18px rgba(0,0,0,0.9), 0 0 2px rgba(0,0,0,0.8)',
              transform: `scale(${pop})`,
              display: 'inline-block',
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};
