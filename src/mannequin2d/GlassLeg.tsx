import React, {useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';
import {drawLeg, LEG_IMAGES, type LegImages, rig} from './glassLeg';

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
  /** growth of the calf, 0.15 = 15 % thicker */
  grow?: number;
};
/** close-ups reuse this sharpness: the leg hands over to a texture before it gets soft */
const MAX_Z = 6;
/** One glass leg on its own full-frame canvas. */
export const GlassLeg: React.FC<{t: number; leg: LegSpot; opacity?: number; /** canvas pixels per css pixel; low when the leg is shown small */ res?: number}> = ({t, leg, opacity = 1, res = 1}) => {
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
    ctx.scale(res, res);
    ctx.translate(leg.x, leg.y);
    ctx.scale(leg.z, leg.z);
    drawLeg(ctx, {heel: leg.heel, grow: leg.grow, t, glow: leg.glow, images, z: Math.min(leg.z * res, MAX_Z)});
    if (handle !== null) continueRender(handle);
  });
  // the thigh dissolves softly above the knee
  const knee = leg.y + rig(leg.heel).knee.y * leg.z;
  const mask = `linear-gradient(transparent ${knee - 105 * leg.z}px, rgba(0,0,0,0.45) ${knee - 76 * leg.z}px, #000 ${knee - 56 * leg.z}px)`;
  return <canvas ref={ref} width={Math.round(1080 * res)} height={Math.round(1920 * res)} style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920, opacity, maskImage: mask}} />;
};
