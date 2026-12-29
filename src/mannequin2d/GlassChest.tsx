import React from 'react';
import {staticFile} from 'remotion';
import {ART, C} from './Mannequin2D';

/**
 * The same mannequin seen from the front, with a torso of glass like the glass
 * leg: ribs, collarbones, breastbone and the chest muscle. Units, colours and
 * light (MannequinDefs) of Mannequin2D; origin between the hips, y down.
 */
const VOL = 'url(#m2d-front)';
const VOL_S = 'url(#m2d-front-s)';
/** the light of MannequinDefs, smoothed: this view is shown large */
const Light: React.FC = () => (
  <defs>
    {([['m2d-front', 13, 15], ['m2d-front-s', 8, 10]] as const).map(([id, blur, depth]) => (
      <filter key={id} id={id} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation={blur} result="h" />
        <feDiffuseLighting in="h" surfaceScale={depth} diffuseConstant={1.14} lightingColor="#FFFFFF" result="raw">
          <feDistantLight azimuth={-62} elevation={56} />
        </feDiffuseLighting>
        <feGaussianBlur in="raw" stdDeviation={3.2} result="lit" />
        <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1={0.86} k2={0.16} k3={0} k4={0} result="shaded" />
        <feComposite in="shaded" in2="SourceAlpha" operator="in" />
      </filter>
    ))}
  </defs>
);
const tex = (n: string) => staticFile(`textures/chest/${n}.webp`);
const BOX = {x: -130, y: -290, width: 260, height: 310};
const PEC = {x: 0, y: -232, width: 104, height: 110};

const Arm: React.FC<{side: 1 | -1}> = ({side}) => (
  <g>
    <g filter={VOL}>
      <g transform={`translate(${side * 100} -206) rotate(${side * -12}) scale(${side * -0.74} 1)`}>
        <path d={ART.upper} fill={C.body} />
        <path d={ART.upperShade} fill={C.shade} opacity={0.35} />
      </g>
    </g>
    <g filter={VOL_S}>
      <g transform={`translate(${side * 128} -72) rotate(${side * -5}) scale(${side * -0.78} 0.97)`}>
        <g transform="translate(0 122)"><path d={ART.hand} fill={C.body} /></g>
        <path d={ART.fore} fill={C.body} />
      </g>
    </g>
    <g filter={VOL_S}>
      <g transform={`translate(${side * 100} -208) rotate(${side * -12}) scale(${side * -0.76} 0.94)`}><path d={ART.deltoid} fill={C.body} /></g>
    </g>
    <g transform={`translate(${side * 100} -208) rotate(${side * -12}) scale(${side * -0.76} 0.94)`}>
      <path d="M-24 26 C-15 44 -5 56 4 64 C16 54 27 40 32 20" fill="none" stroke={C.seam} strokeWidth={2} strokeLinecap="round" opacity={0.7} />
    </g>
    <circle cx={side * 128} cy={-72} r={9} fill={C.body} stroke={C.seam} strokeWidth={2} />
  </g>
);

export type GlassChestProps = {
  /** 0..1 collarbone part of the muscle in lime */
  upper: number;
  /** 0..1 light in its fibres */
  glow?: number;
  /** real growth in mm of the upper part, kept small on purpose */
  grow?: number;
  /** 0..1 dims the middle and lower part */
  dimLower?: number;
  children?: React.ReactNode;
};
export const GlassChest: React.FC<GlassChestProps> = ({upper, glow = 0, grow = 0, dimLower = 0, children}) => {
  const g = 1 + grow * 0.004; // 9.4 mm = 3.8 % on screen
  return (
    <g>
      <Light />
      <image href={tex('glass-back')} {...BOX} preserveAspectRatio="none" />
      <image href={tex('bones')} {...BOX} preserveAspectRatio="none" />
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <g transform="translate(1.6 2.4)" opacity={0.55}><image href={tex('pec')} {...PEC} style={{filter: 'brightness(0) blur(2.5px)'}} /></g>
          <image href={tex('pec')} {...PEC} style={dimLower ? {filter: `brightness(${1 - 0.5 * dimLower})`} : undefined} />
          <g transform={`translate(96 -191) scale(${g}) translate(-96 191)`}>
            <image href={tex('pec-upper')} {...PEC} opacity={upper} />
            <image href={tex('pec-glow')} {...PEC} opacity={glow} />
          </g>
        </g>
      ))}
      <image href={tex('glass-front')} {...BOX} preserveAspectRatio="none" />
      {/* the solid parts: arms, shorts, neck and head */}
      <Arm side={1} />
      <Arm side={-1} />
      <g filter={VOL}>
        <path d="M-66 -46 C-30 -39 30 -39 66 -46 C70 -20 74 4 77 30 L79 112 C54 121 28 120 8 113 L0 40 L-8 113 C-28 120 -54 121 -79 112 L-77 30 C-74 4 -70 -20 -66 -46 Z" fill={C.shorts} />
        <path d="M-65 -60 C-30 -52 30 -52 65 -60 L67 -42 C30 -34 -30 -34 -67 -42 Z" fill="#3A414B" />
      </g>
      <g filter={VOL}>
        <path d="M-24 -292 C-22 -270 -23 -258 -30 -247 C-14 -240 14 -240 30 -247 C23 -258 22 -270 24 -292 Z" fill={C.shade} />
        <path d="M0 -375 C27 -375 43 -356 42 -330 C41 -306 32 -286 20 -275 C13 -269 -13 -269 -20 -275 C-32 -286 -41 -306 -42 -330 C-43 -356 -27 -375 0 -375 Z" fill={C.body} />
        <path d="M-35 -352 C-28 -330 -28 -304 -23 -279 M35 -352 C28 -330 28 -304 23 -279" fill="none" stroke={C.seam} strokeWidth={2} opacity={0.5} />
      </g>
      <path d="M-29 -247 C-14 -240 14 -240 29 -247" fill="none" stroke={C.seam} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
      {children}
    </g>
  );
};
