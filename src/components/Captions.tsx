import React from 'react';
import {useCurrentFrame} from 'remotion';
import {brand, format} from '../brand/theme';
import {clamp01, ease} from '../engine/timeline';

export type CaptionCue = {from: number; to: number; text: string};

/**
 * Documentary narration captions (also the voice-over script).
 * Words light up progressively — the karaoke style that holds attention on
 * vertical platforms. *Asterisked* words are accented.
 */
export const Captions: React.FC<{cues: CaptionCue[]; bottom?: number}> = ({cues, bottom = format.safe.bottom + 10}) => {
  const frame = useCurrentFrame();
  const cue = cues.find((c) => frame >= c.from && frame < c.to);
  if (!cue) return null;
  const local = frame - cue.from;
  const len = cue.to - cue.from;
  const inT = ease('power3.out')(clamp01(local / 10));
  const outT = 1 - ease('power2.in')(clamp01((local - (len - 8)) / 8));
  const words = cue.text.split(' ');
  const speakDur = Math.max(10, len * 0.72);
  return (
    <div
      style={{
        position: 'absolute',
        left: format.safe.side,
        right: format.safe.side,
        bottom,
        display: 'flex',
        justifyContent: 'center',
        opacity: inT * outT,
        transform: `translateY(${(1 - inT) * 18}px)`,
      }}
    >
      <div
        style={{
          fontFamily: brand.fonts.body,
          fontWeight: 600,
          fontSize: 46,
          lineHeight: 1.28,
          textAlign: 'center',
          letterSpacing: '-0.01em',
          padding: '18px 30px',
          borderRadius: 18,
          background: 'linear-gradient(180deg, rgba(2,8,5,0.55), rgba(2,8,5,0.72))',
          border: `1px solid ${brand.colors.panelBorder}`,
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
          maxWidth: 900,
        }}
      >
        {words.map((raw, i) => {
          const accent = raw.startsWith('*') && raw.replace(/[.,!?—]+$/, '').endsWith('*');
          const word = raw.replace(/\*/g, '');
          const lit = clamp01((local - (i / words.length) * speakDur) / 6);
          return (
            <span
              key={i}
              style={{
                color: accent ? brand.colors.green : brand.colors.white,
                opacity: 0.38 + 0.62 * lit,
                textShadow: accent ? '0 0 24px rgba(53,255,140,0.5)' : undefined,
              }}
            >
              {word}{' '}
            </span>
          );
        })}
      </div>
    </div>
  );
};
