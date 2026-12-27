import React, {useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import {drawLeg, LEG_IMAGES, type LegImages} from './glassLeg';

let cache: LegImages | null = null;
const load = () =>
  Promise.all(
    LEG_IMAGES.map(async (n) => {
      const img = new Image();
      img.src = staticFile(`textures/leg/${n}.webp`);
      await img.decode();
      return [n, img] as const;
    }),
  ).then((e) => (cache = Object.fromEntries(e) as LegImages));

export type LegSpot = {
  heel: number;
  /** ball of the foot on the screen, px per unit */
  x: number;
  y: number;
  z: number;
  glow: number;
  alpha?: number;
};
/** Any number of glass legs on one full-frame canvas. */
export const GlassLegs: React.FC<{t: number; legs: LegSpot[]}> = ({t, legs}) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const [images, setImages] = useState(cache);
  const [handle] = useState(() => (cache ? null : delayRender('leg textures')));
  useLayoutEffect(() => {
    if (!images) load().then(setImages);
  }, [images]);
  useLayoutEffect(() => {
    if (!images || !ref.current) return;
    const ctx = ref.current.getContext('2d')!;
    ctx.reset();
    for (const l of legs) {
      ctx.save();
      ctx.globalAlpha = l.alpha ?? 1;
      ctx.translate(l.x, l.y);
      ctx.scale(l.z, l.z);
      drawLeg(ctx, {heel: l.heel, t, glow: l.glow, images, z: l.z});
      ctx.restore();
    }
    if (handle !== null) continueRender(handle);
  });
  return <canvas ref={ref} width={1080} height={1920} style={{position: 'absolute', inset: 0}} />;
};
