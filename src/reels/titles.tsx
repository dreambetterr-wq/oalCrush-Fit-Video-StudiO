import React from 'react';
import {pr} from './kit';
import {FONT} from './macro-test/MacroTest';

export type Word = {text: string; at: number; color?: string; size?: number};
export type Title = {from: number; to: number; size?: number; rows: Word[][]};
export const w = (text: string, at: number, color?: string, size?: number): Word => ({text, at, color, size});
/** drawn check mark, used for the text '✓' */
const Check: React.FC = () => (
  <svg viewBox="0 0 60 50" style={{height: '0.62em', overflow: 'visible', filter: 'drop-shadow(0 4px 12px rgba(0,0,0,0.9))'}}><path d="M6 27 L23 43 L54 7" fill="none" stroke="currentColor" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/** Two or three big rows under the safe line; words appear on their spoken time (at < 0 = already there). */
export const Titles: React.FC<{t: number; list: Title[]}> = ({t, list}) => {
  const p = list.find((x) => t >= x.from && t < x.to);
  if (!p) return null;
  return (
    <div style={{position: 'absolute', left: 90, width: 900, top: 254, textAlign: 'center', fontFamily: FONT, fontWeight: 800, fontSize: p.size ?? 122, lineHeight: 0.96, color: '#fff', whiteSpace: 'nowrap', textShadow: '0 4px 26px rgba(0,0,0,0.9), 0 0 9px rgba(0,0,0,0.7)'}}>
      {p.rows.map((row, r) => (
        <div key={r}>
          {row.map((x, i) => {
            const k = x.at < 0 ? 1 : pr(t, x.at - 0.06, x.at + 0.1);
            return <span key={i} style={{display: 'inline-block', marginRight: i < row.length - 1 ? '0.22em' : 0, visibility: k > 0 ? 'visible' : 'hidden', opacity: k, transform: `translateY(${(1 - k) * 22}px)`, color: x.color ?? '#fff', fontSize: x.size}}>{x.text === '✓' ? <Check /> : x.text}</span>;
          })}
        </div>
      ))}
    </div>
  );
};

