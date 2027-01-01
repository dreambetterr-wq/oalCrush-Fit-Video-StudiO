import React, {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

/**
 * Muscles that glow through the shorts. First made for the soreness reel; the
 * textures come from scripts/build-muscle-textures.py.
 */
const RED = '#FF3B3B';
const look = (pulse: number) => ({filter: `brightness(${1.02 + 0.34 * pulse}) saturate(${1 + 0.2 * pulse})`});

/** thigh from the side, in thigh coordinates. Needs a blur filter with the id "glow" */
export const Quad: React.FC<{red: number; pulse: number}> = ({red, pulse}) =>
  red <= 0.01 ? null : (
    <g opacity={red}>
      <ellipse cx={4} cy={92} rx={44} ry={92} fill={RED} opacity={0.12 + 0.3 * pulse} filter="url(#glow)" />
      <image href={staticFile('textures/quad.webp')} x={-50} y={0} width={100} height={200} style={look(pulse)} />
    </g>
  );

/** sheets with one picture per knee angle: the muscle bends and stretches with the squat */
export const SHEET = {from: 6, to: 141, n: 56, cols: 8, box: 168};
/** the whole inner thigh of somebody who stands with soft knees */
export const STAND = {from: 4, to: 18, n: 8, cols: 4, box: 228};
export const GlowSheet: React.FC<{name: 'glute' | 'adductor' | 'adductor-stand'; knee: number; pulse: number}> = ({name, knee, pulse}) => {
  const {from, to, n, cols, box} = name === 'adductor-stand' ? STAND : SHEET;
  const f = Math.min(n - 1.001, Math.max(0, ((knee - from) / (to - from)) * (n - 1)));
  const i = Math.floor(f);
  const rows = Math.ceil(n / cols);
  const cell = (k: number, o: number) => (
    <svg x={-box / 2} y={-box / 2} width={box} height={box} viewBox={`${(k % cols) * box} ${Math.floor(k / cols) * box} ${box} ${box}`} opacity={o}>
      <image href={staticFile(`textures/${name}.webp`)} width={cols * box} height={rows * box} />
    </svg>
  );
  return <g style={look(pulse)}>{cell(i, 1)}{f - i > 0.02 ? cell(i + 1, f - i) : null}</g>;
};

/** waits until the pictures are there */
export const useGlowTextures = () => {
  const [handle] = useState(() => delayRender('muscle textures'));
  useEffect(() => {
    Promise.all(['quad', 'glute', 'adductor', 'adductor-stand'].map((n) => { const im = new Image(); im.src = staticFile(`textures/${n}.webp`); return im.decode(); })).then(() => continueRender(handle));
  }, [handle]);
};
