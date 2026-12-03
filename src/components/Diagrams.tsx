import React from 'react';
import {useCurrentFrame} from 'remotion';
import {brand} from '../brand/theme';
import {clamp01, ease} from '../engine/timeline';
import {AnimatedNumber} from './Typography';

/** Shared reveal: fade + rise + un-blur. */
const useReveal = (start: number, end = Infinity, dur = 22) => {
  const frame = useCurrentFrame();
  const t = ease('expo.out')(clamp01((frame - start) / dur));
  const out = 1 - ease('power2.in')(clamp01((frame - (end - 12)) / 12));
  return {
    t,
    style: {opacity: t * out, transform: `translateY(${(1 - t) * 40}px) scale(${0.96 + 0.04 * t})`, filter: `blur(${(1 - t) * 10}px)`},
  };
};

export const Panel: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <div
    style={{
      background: 'linear-gradient(160deg, rgba(10,26,19,0.78), rgba(3,9,6,0.82))',
      border: `1px solid ${brand.colors.panelBorder}`,
      borderRadius: 26,
      boxShadow: '0 30px 80px rgba(0,0,0,0.55), inset 0 1px 0 rgba(255,255,255,0.06)',
      padding: '30px 36px',
      ...style,
    }}
  >
    {children}
  </div>
);

/** Big-number stat card. */
export const StatCard: React.FC<{
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  label: string;
  sub?: string;
  start: number;
  end?: number;
  color?: string;
  style?: React.CSSProperties;
  size?: number;
}> = ({value, decimals = 0, prefix, suffix, label, sub, start, end, color = brand.colors.green, style, size = 120}) => {
  const r = useReveal(start, end);
  return (
    <Panel style={{...r.style, ...style}}>
      <div style={{fontFamily: brand.fonts.mono, fontSize: 22, letterSpacing: '0.22em', textTransform: 'uppercase', color: brand.colors.muted}}>{label}</div>
      <div style={{fontFamily: brand.fonts.display, fontWeight: 700, fontSize: size, color, letterSpacing: '-0.04em', lineHeight: 1.05, textShadow: `0 0 40px ${color}55`}}>
        <AnimatedNumber value={value} start={start + 4} duration={45} decimals={decimals} prefix={prefix} suffix={suffix} />
      </div>
      {sub ? <div style={{fontFamily: brand.fonts.body, fontSize: 28, color: brand.colors.muted, marginTop: 4}}>{sub}</div> : null}
    </Panel>
  );
};

/** Donut chart with animated sweep and counters. */
export const DonutChart: React.FC<{
  segments: {value: number; label: string; color: string}[];
  start: number;
  end?: number;
  size?: number;
  title?: string;
  style?: React.CSSProperties;
}> = ({segments, start, end, size = 420, title, style}) => {
  const frame = useCurrentFrame();
  const r = useReveal(start, end);
  const total = segments.reduce((a, s) => a + s.value, 0);
  const R = size / 2 - 30;
  const C = 2 * Math.PI * R;
  let acc = 0;
  const sweep = ease('power3.inOut')(clamp01((frame - start - 8) / 50));
  return (
    <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', ...r.style, ...style}}>
      <div style={{position: 'relative', width: size, height: size}}>
        <svg width={size} height={size} style={{transform: 'rotate(-90deg)'}}>
          <circle cx={size / 2} cy={size / 2} r={R} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={34} />
          {segments.map((s, i) => {
            const frac = s.value / total;
            const dash = C * frac * sweep;
            const off = -C * acc * sweep;
            acc += frac;
            return (
              <circle
                key={i}
                cx={size / 2}
                cy={size / 2}
                r={R}
                fill="none"
                stroke={s.color}
                strokeWidth={34}
                strokeDasharray={`${Math.max(0, dash - 6)} ${C}`}
                strokeDashoffset={off}
                style={{filter: `drop-shadow(0 0 14px ${s.color}88)`}}
              />
            );
          })}
        </svg>
        <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{fontFamily: brand.fonts.display, fontWeight: 700, fontSize: size * 0.24, color: segments[0].color, letterSpacing: '-0.04em', lineHeight: 1}}>
            <AnimatedNumber value={segments[0].value} start={start + 8} duration={50} suffix="%" />
          </div>
          {title ? <div style={{fontFamily: brand.fonts.mono, fontSize: 22, letterSpacing: '0.2em', color: brand.colors.muted, textTransform: 'uppercase', marginTop: 8}}>{title}</div> : null}
        </div>
      </div>
      <div style={{display: 'flex', gap: 40, marginTop: 28}}>
        {segments.map((s, i) => {
          const lt = ease('expo.out')(clamp01((frame - start - 30 - i * 8) / 20));
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 14, opacity: lt, transform: `translateY(${(1 - lt) * 16}px)`}}>
              <span style={{width: 18, height: 18, borderRadius: 5, background: s.color, boxShadow: `0 0 12px ${s.color}`}} />
              <span style={{fontFamily: brand.fonts.body, fontWeight: 600, fontSize: 30, color: brand.colors.white}}>
                {s.value}% <span style={{color: brand.colors.muted, fontWeight: 500}}>{s.label}</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/** Animated line chart (e.g. fat oxidation vs exercise intensity). */
export const LineChart: React.FC<{
  points: [number, number][];
  xLabel: string;
  yLabel: string;
  title: string;
  highlightX?: number;
  highlightLabel?: string;
  start: number;
  end?: number;
  width?: number;
  height?: number;
  style?: React.CSSProperties;
}> = ({points, xLabel, yLabel, title, highlightX, highlightLabel, start, end, width = 860, height = 440, style}) => {
  const frame = useCurrentFrame();
  const r = useReveal(start, end);
  const pad = {l: 70, r: 30, t: 30, b: 70};
  const W = width - pad.l - pad.r;
  const H = height - pad.t - pad.b;
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const y1 = Math.max(...ys) * 1.15;
  const sx = (x: number) => pad.l + ((x - x0) / (x1 - x0)) * W;
  const sy = (y: number) => pad.t + H - (y / y1) * H;
  // smooth path (Catmull-Rom → Bezier)
  let d = `M ${sx(points[0][0])} ${sy(points[0][1])}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    const c1 = [sx(p1[0]) + (sx(p2[0]) - sx(p0[0])) / 6, sy(p1[1]) + (sy(p2[1]) - sy(p0[1])) / 6];
    const c2 = [sx(p2[0]) - (sx(p3[0]) - sx(p1[0])) / 6, sy(p2[1]) - (sy(p3[1]) - sy(p1[1])) / 6];
    d += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${sx(p2[0])} ${sy(p2[1])}`;
  }
  const draw = ease('power2.inOut')(clamp01((frame - start - 10) / 55));
  const L = 2000;
  const hl = highlightX !== undefined ? ease('back.out(2)')(clamp01((frame - start - 60) / 20)) : 0;
  const hy = highlightX !== undefined ? points.reduce((best, p) => (Math.abs(p[0] - highlightX) < Math.abs(best[0] - highlightX) ? p : best))[1] : 0;
  return (
    <Panel style={{...r.style, padding: '26px 26px 18px', ...style}}>
      <div style={{fontFamily: brand.fonts.display, fontWeight: 700, fontSize: 36, color: brand.colors.white, marginLeft: 10, letterSpacing: '-0.02em'}}>{title}</div>
      <svg width={width} height={height}>
        <defs>
          <linearGradient id="lc-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={brand.colors.green} stopOpacity={0.35} />
            <stop offset="100%" stopColor={brand.colors.green} stopOpacity={0} />
          </linearGradient>
          <clipPath id="lc-clip">
            <rect x={0} y={0} width={pad.l + W * draw} height={height} />
          </clipPath>
        </defs>
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line key={g} x1={pad.l} x2={pad.l + W} y1={pad.t + H * (1 - g)} y2={pad.t + H * (1 - g)} stroke="rgba(255,255,255,0.08)" strokeDasharray="4 8" />
        ))}
        <line x1={pad.l} x2={pad.l + W} y1={pad.t + H} y2={pad.t + H} stroke="rgba(255,255,255,0.35)" />
        <line x1={pad.l} x2={pad.l} y1={pad.t} y2={pad.t + H} stroke="rgba(255,255,255,0.35)" />
        {[x0, (x0 + x1) / 2, x1].map((x) => (
          <text key={x} x={sx(x)} y={pad.t + H + 34} fill={brand.colors.muted} fontFamily="JetBrains Mono" fontSize={20} textAnchor="middle">
            {x}%
          </text>
        ))}
        <text x={pad.l + W / 2} y={height - 6} fill={brand.colors.muted} fontFamily="JetBrains Mono" fontSize={20} textAnchor="middle" letterSpacing="2">
          {xLabel.toUpperCase()}
        </text>
        <text x={22} y={pad.t + H / 2} fill={brand.colors.muted} fontFamily="JetBrains Mono" fontSize={20} textAnchor="middle" letterSpacing="2" transform={`rotate(-90 22 ${pad.t + H / 2})`}>
          {yLabel.toUpperCase()}
        </text>
        <g clipPath="url(#lc-clip)">
          <path d={`${d} L ${sx(x1)} ${pad.t + H} L ${sx(x0)} ${pad.t + H} Z`} fill="url(#lc-fill)" />
        </g>
        <path d={d} fill="none" stroke={brand.colors.green} strokeWidth={5} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - draw)} style={{filter: 'drop-shadow(0 0 10px #35ff8c)'}} />
        {highlightX !== undefined ? (
          <g opacity={hl}>
            <line x1={sx(highlightX)} x2={sx(highlightX)} y1={sy(hy)} y2={pad.t + H} stroke={brand.colors.white} strokeDasharray="6 6" strokeOpacity={0.6} />
            <circle cx={sx(highlightX)} cy={sy(hy)} r={12 * hl} fill={brand.colors.white} style={{filter: 'drop-shadow(0 0 12px #fff)'}} />
            <text x={sx(highlightX)} y={sy(hy) - 30} fill={brand.colors.white} fontFamily="Space Grotesk" fontWeight={700} fontSize={30} textAnchor="middle">
              {highlightLabel}
            </text>
          </g>
        ) : null}
      </svg>
    </Panel>
  );
};

/** Chemical / scientific equation with terms that pop in one by one. */
export const Equation: React.FC<{terms: {text: string; color?: string; op?: boolean}[]; start: number; end?: number; size?: number; style?: React.CSSProperties}> = ({
  terms,
  start,
  end,
  size = 44,
  style,
}) => {
  const frame = useCurrentFrame();
  const r = useReveal(start, end);
  return (
    <Panel style={{...r.style, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '10px 18px', padding: '26px 30px', ...style}}>
      {terms.map((term, i) => {
        const t = ease('back.out(2.2)')(clamp01((frame - start - 6 - i * 5) / 16));
        return (
          <span
            key={i}
            style={{
              fontFamily: term.op ? brand.fonts.body : brand.fonts.mono,
              fontWeight: term.op ? 400 : 500,
              fontSize: term.op ? size * 0.9 : size,
              color: term.color ?? brand.colors.white,
              opacity: t,
              transform: `scale(${0.6 + 0.4 * t})`,
              display: 'inline-block',
              textShadow: term.color ? `0 0 20px ${term.color}66` : undefined,
            }}
            dangerouslySetInnerHTML={{__html: term.text.replace(/(\d+)(?=[A-Z]|$)/g, (m, d, off, str) => (off > 0 && /[A-Za-z)]/.test(str[off - 1]) ? `<sub style="font-size:0.6em">${d}</sub>` : m))}}
          />
        );
      })}
    </Panel>
  );
};

/** Animated flow arrow (SVG) between two screen points. */
export const FlowArrow: React.FC<{from: [number, number]; to: [number, number]; start: number; end?: number; color?: string; curve?: number; label?: string}> = ({
  from,
  to,
  start,
  end = Infinity,
  color = brand.colors.green,
  curve = 0.25,
  label,
}) => {
  const frame = useCurrentFrame();
  const t = ease('power3.inOut')(clamp01((frame - start) / 24));
  const out = 1 - clamp01((frame - (end - 10)) / 10);
  if (t <= 0) return null;
  const mx = (from[0] + to[0]) / 2 - (to[1] - from[1]) * curve;
  const my = (from[1] + to[1]) / 2 + (to[0] - from[0]) * curve;
  const d = `M ${from[0]} ${from[1]} Q ${mx} ${my} ${to[0]} ${to[1]}`;
  const L = 1600;
  const ang = Math.atan2(to[1] - my, to[0] - mx);
  const flow = (frame * 3) % 40;
  return (
    <svg style={{position: 'absolute', inset: 0, overflow: 'visible', opacity: out}} width="100%" height="100%">
      <path d={d} fill="none" stroke={color} strokeOpacity={0.25} strokeWidth={10} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - t)} />
      <path d={d} fill="none" stroke={color} strokeWidth={4} strokeDasharray="14 26" strokeDashoffset={-flow} strokeLinecap="round" opacity={t} style={{filter: `drop-shadow(0 0 8px ${color})`}} />
      <g transform={`translate(${to[0]} ${to[1]}) rotate(${(ang * 180) / Math.PI})`} opacity={t > 0.95 ? 1 : 0}>
        <path d="M -22 -14 L 4 0 L -22 14" fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {label ? (
        <text x={mx} y={my} fill={color} fontFamily="JetBrains Mono" fontSize={24} textAnchor="middle" letterSpacing="2" opacity={t}>
          {label}
        </text>
      ) : null}
    </svg>
  );
};
