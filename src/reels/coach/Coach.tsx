/**
 * Coach — GoalCrush Fit articulated 2D character (SVG rig), seated on a bench, front / slight 3/4 view.
 *
 * Every body part is its own group with an explicit pivot, so poses are joint angles, never a moved picture:
 *   head      pivot NECK            (tilt, bob, blink, brows, mouth)
 *   torso     pivot HIP             (breathing)
 *   R arm     SHOULDER → ELBOW → WRIST (the working arm, viewer's right): elbow angle 140° (down) … 40° (top)
 *   L arm     SHOULDER → ELBOW → hand resting on the knee
 * Look: 25-year-old, short brown hair, light stubble, green tank top, black shorts, white sneakers.
 * Canvas 1080×1920; all coordinates below are in that space.
 */
import React from 'react';

export type CoachPose = {
  /** interior elbow angle of the working arm, degrees (140 = arm down, 40 = fully curled) */
  elbow: number;
  /** small shoulder swing of the working arm, degrees (+ = forward/inward) */
  shoulder?: number;
  /** 0 = eyes open, 1 = closed */
  blink?: number;
  /** head tilt (deg) and bob (px) */
  tilt?: number;
  bob?: number;
  /** 0 = relaxed smile, 1 = effort (brows down, teeth) */
  effort?: number;
  /** breathing 0…1 */
  breath?: number;
  /** x-ray sweep 0…1 (0 = skin, 1 = whole arm revealed) */
  xray?: number;
  /** darkening of everything except the working arm, 0…1 */
  dim?: number;
  /** biceps activation 0…1 (highlight, bulge, tendon force) */
  act?: number;
  /** seconds, for the force pulses */
  time?: number;
  /** draw the dumbbell in the working hand (default true) */
  dumbbell?: boolean;
  /** 0…1 confident look: brows up, wider smile */
  confident?: number;
  /** long-term adaptation 0…1: slightly fuller biceps (never used within a single rep) */
  muscle?: number;
  /** unique id prefix when several coaches share one document */
  uid?: string;
  /** draw legs + sneakers (false when covered, e.g. lying under a duvet) */
  legs?: boolean;
  /** layer drawn over the body but under the arms (e.g. a duvet) */
  underArms?: React.ReactNode;
  /** upper-body lean, degrees, about the hips (+ = leans back / to the viewer's right) */
  lean?: number;
  /** x-ray biceps colouring: training stress 0…1, recovery wave 0…1 */
  heat?: number;
  cool?: number;
  /** character design: 'classic' (green tank coach) or 'youssef' (black tee, sand cargo joggers, grey slides, watch) */
  look?: 'classic' | 'youssef';
  /** 'sit' (default, on the bench) or 'stand' (full legs, both arms down) */
  stance?: 'sit' | 'stand';
};

/** Youssef look — colours */
export const Y = {
  tee: '#202429',
  teeShade: '#2E343B',
  teeFold: '#15181C',
  collar: '#343A42',
  hemLogo: '#8C939C',
  pants: '#D8C7A8',
  pantsShade: '#C2AF8E',
  pantsSeam: '#A8957A',
  slide: '#C9CDD2',
  slideSole: '#AEB3B9',
  watch: '#121315',
  watchFace: '#0A0B0C',
  watchGlint: '#3A4756',
  hair: '#2A1F19',
  hairShade: '#1B1410',
  beard: '#33261D',
  plate: '#16181B',
  plateRim: '#2F3338',
  plateHub: '#3B4046',
  mark: '#8BD23F',
};

/** where a world point on the upper body ends up after breathing + lean (for label anchors) */
export const bodyPoint = (p: {x: number; y: number}, pose: Pick<CoachPose, 'breath' | 'lean'>) => {
  const dy = -3 * (pose.breath ?? 0);
  const a = ((pose.lean ?? 0) * Math.PI) / 180;
  const x = p.x - HIP.x;
  const y = p.y + dy - HIP.y;
  return {x: HIP.x + x * Math.cos(a) - y * Math.sin(a), y: HIP.y + x * Math.sin(a) + y * Math.cos(a)};
};
const HIP = {x: 540, y: 1010};

import {FORE, K, LW, NECK, P, SH_L, SH_R, UPPER, armGeom} from './rig';
import {AnatomyArm} from './Anatomy';
export {NECK};

/** shape list for one limb segment; `mode` o = outline pass, f = fill pass (so overlapping shapes merge cleanly) */
type Mode = 'o' | 'f';
const sh = (mode: Mode, fill = K.skin) => (mode === 'o' ? {fill: K.line, stroke: K.line, strokeWidth: LW * 2, strokeLinejoin: 'round' as const} : {fill});

/** upper arm, local frame: shoulder at (0,0), elbow at (0,UPPER); side = +1 if anterior is −x (viewer-right arm), −1 mirrored */
const SLEEVE = UPPER * 0.46;
const UpperArm: React.FC<{mode: Mode; side: number; bicep: number; sleeve?: boolean}> = ({mode, side, bicep, sleeve}) => (
  <>
    <circle cx={0} cy={8} r={40} {...sh(mode, sleeve ? Y.tee : K.skin)} />
    <polygon points={`-36,22 36,22 29,${UPPER} -29,${UPPER}`} {...sh(mode)} />
    <ellipse cx={-12 * side} cy={UPPER * 0.5} rx={(sleeve ? 21 : 24) * bicep} ry={60} {...sh(mode)} />
    <ellipse cx={11 * side} cy={UPPER * 0.4} rx={21} ry={62} {...sh(mode)} />
    <circle cx={0} cy={UPPER} r={29} {...sh(mode)} />
    {mode === 'f' ? (
      <>
        <ellipse cx={-16 * side} cy={UPPER * 0.46} rx={9 * bicep} ry={30} fill="#fff" opacity={sleeve ? 0.1 : 0.18} />
        <path d={`M ${22 * side} ${UPPER * 0.2} Q ${30 * side} ${UPPER * 0.55} ${22 * side} ${UPPER * 0.85}`} stroke={K.skinShade} strokeWidth={8} fill="none" strokeLinecap="round" opacity={0.8} />
      </>
    ) : null}
    {sleeve ? <TeeSleeve mode={mode} side={side} /> : null}
  </>
);
/** short fitted T-shirt sleeve over the shoulder and top of the upper arm */
const TeeSleeve: React.FC<{mode: Mode; side: number}> = ({mode, side}) => (
  <>
    <path d={`M -47 ${SLEEVE} L -44 10 A 44 36 0 0 1 44 10 L 47 ${SLEEVE} Q 0 ${SLEEVE + 8} -47 ${SLEEVE} Z`} {...sh(mode, Y.tee)} />
    {mode === 'f' ? (
      <>
        <path d={`M -44 ${SLEEVE - 10} Q 0 ${SLEEVE - 2} 44 ${SLEEVE - 10}`} stroke={Y.collar} strokeWidth={5} fill="none" strokeLinecap="round" />
        <path d={`M ${20 * side} 20 Q ${30 * side} ${SLEEVE * 0.5} ${24 * side} ${SLEEVE - 18}`} stroke={Y.teeShade} strokeWidth={6} fill="none" strokeLinecap="round" />
        <path d={`M ${-26 * side} ${SLEEVE - 30} q ${10 * side} 8 ${22 * side} 6`} stroke={Y.teeFold} strokeWidth={4} fill="none" strokeLinecap="round" />
      </>
    ) : null}
  </>
);
/** forearm, local frame: elbow at (0,0), wrist at (0,FORE) */
const ForeArm: React.FC<{mode: Mode; side: number}> = ({mode, side}) => (
  <>
    <circle cx={0} cy={0} r={31} {...sh(mode)} />
    <polygon points={`-31,12 31,12 20,${FORE - 6} -20,${FORE - 6}`} {...sh(mode)} />
    <ellipse cx={-8 * side} cy={54} rx={30} ry={58} {...sh(mode)} />
    <circle cx={0} cy={FORE - 6} r={20} {...sh(mode)} />
    {mode === 'f' ? <path d={`M ${18 * side} 30 Q ${24 * side} 90 ${14 * side} ${FORE - 20}`} stroke={K.skinShade} strokeWidth={7} fill="none" strokeLinecap="round" opacity={0.75} /> : null}
  </>
);
/** relaxed open hand continuing the forearm (local frame of the forearm) */
const RelaxedHand: React.FC<{mode: Mode; side: number}> = ({mode, side}) => (
  <>
    <ellipse cx={0} cy={FORE + 22} rx={26} ry={30} {...sh(mode)} />
    {[-18, -6, 6, 18].map((x, i) => (
      <rect key={x} x={x - 6} y={FORE + 34} width={12} height={i === 0 || i === 3 ? 22 : 28} rx={6} {...sh(mode)} />
    ))}
    <ellipse cx={-26 * side} cy={FORE + 14} rx={9} ry={19} transform={`rotate(${-25 * side} ${-26 * side} ${FORE + 14})`} {...sh(mode)} />
    {mode === 'f' ? <path d={`M -12 ${FORE + 36} v 14 M 0 ${FORE + 36} v 16 M 12 ${FORE + 36} v 14`} stroke={K.skinShade} strokeWidth={3} strokeLinecap="round" /> : null}
  </>
);
/** fist wrapped round a dumbbell handle (level, world-aligned) */
const Fist: React.FC<{mode: Mode}> = ({mode}) => (
  <>
    <rect x={-31} y={-34} width={62} height={68} rx={22} {...sh(mode)} />
    <ellipse cx={-25} cy={-12} rx={13} ry={19} {...sh(mode)} />
    {mode === 'f' ? (
      <>
        {[-14, 0, 14].map((y) => (
          <path key={y} d={`M -10 ${y} Q 8 ${y + 4} 26 ${y}`} stroke={K.skinShade} strokeWidth={4} fill="none" strokeLinecap="round" />
        ))}
        <path d="M -32 -20 Q -24 -26 -16 -20" stroke={K.skinShade} strokeWidth={3} fill="none" strokeLinecap="round" />
      </>
    ) : null}
  </>
);

/** dumbbell with stacked black round plates (seen at an angle, so the discs read as ellipses) */
const PlateDumbbell: React.FC = () => (
  <g>
    <rect x={-96} y={-8} width={192} height={16} rx={6} fill="#5E656D" stroke={K.line} strokeWidth={LW - 1} />
    {[-1, 1].map((s) => (
      <g key={s}>
        {[0, 1, 2].map((k) => {
          const x = s * (46 + k * 15);
          const r = 58 - k * 3;
          return (
            <g key={k}>
              <ellipse cx={x} cy={0} rx={17} ry={r} fill={Y.plate} stroke={K.line} strokeWidth={LW - 1} />
              <ellipse cx={x + s * 2} cy={0} rx={11} ry={r - 9} fill="none" stroke={Y.plateRim} strokeWidth={3} />
            </g>
          );
        })}
        <ellipse cx={s * 84} cy={0} rx={9} ry={22} fill={Y.plateHub} stroke={K.line} strokeWidth={3} />
        <rect x={s * 92 - 5} y={-12} width={10} height={24} rx={3} fill="#4A5057" stroke={K.line} strokeWidth={3} />
        <path d={`M ${s * 46 - 6} -44 q 4 -6 8 -10`} stroke="#4C535B" strokeWidth={4} strokeLinecap="round" />
      </g>
    ))}
  </g>
);

/** small GoalCrush "G" mark for the chest (ring with gap + bar + arrow tip) */
const ChestMark: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g transform={`translate(${x} ${y})`}>
    <text x={0} y={12} textAnchor="middle" fill={Y.mark} style={{font: '900 36px Poppins, Arial, sans-serif'}}>
      G
    </text>
  </g>
);

/** black smartwatch, local frame: y along the forearm (towards the hand) */
const Watch: React.FC = () => (
  <g>
    <rect x={-34} y={-10} width={68} height={20} rx={8} fill={Y.watch} stroke={K.line} strokeWidth={4} />
    <rect x={-18} y={-17} width={36} height={34} rx={11} fill={Y.watch} stroke={K.line} strokeWidth={4} />
    <rect x={-12} y={-11} width={24} height={22} rx={7} fill={Y.watchFace} />
    <path d="M -7 -6 q 5 -3 10 -2" stroke={Y.watchGlint} strokeWidth={3} strokeLinecap="round" fill="none" />
    <rect x={18} y={-5} width={5} height={10} rx={2} fill="#2A2D31" />
  </g>
);

const Dumbbell: React.FC = () => (
  <g>
    <rect x={-70} y={-9} width={140} height={18} rx={6} fill={K.bell} stroke={K.line} strokeWidth={LW - 1} />
    {[-1, 1].map((s) => (
      <g key={s}>
        <rect x={s * 62 - 22} y={-52} width={44} height={104} rx={12} fill={K.bell} stroke={K.line} strokeWidth={LW} />
        <rect x={s * 62 - 12} y={-42} width={10} height={60} rx={4} fill={K.bellHi} />
      </g>
    ))}
  </g>
);

const Head: React.FC<{blink: number; effort: number; confident?: number; you?: boolean}> = ({blink, effort, confident = 0, you = false}) => {
  const hair = you ? Y.hair : K.hair;
  const hairShade = you ? Y.hairShade : K.hairShade;
  const ey = 470;
  const eyeOpen = 1 - 0.9 * blink; // blink: scale Y 1 → 0.1
  const browDrop = 10 * effort - 7 * confident;
  return (
    <g>
      {/* neck */}
      <rect x={505} y={560} width={70} height={90} rx={20} fill={K.skinShade} stroke={K.line} strokeWidth={LW} />
      {/* ears */}
      {[-1, 1].map((s) => (
        <g key={s}>
          <ellipse cx={540 + s * 108} cy={480} rx={24} ry={36} fill={K.skin} stroke={K.line} strokeWidth={LW} />
          <ellipse cx={540 + s * 110} cy={482} rx={10} ry={18} fill={K.skinShade} />
        </g>
      ))}
      {/* face */}
      <path d="M 435 430 Q 432 560 488 598 Q 540 628 592 598 Q 648 560 645 430 Q 640 350 540 345 Q 440 350 435 430 Z" fill={K.skin} stroke={K.line} strokeWidth={LW} />
      {/* stubble / beard */}
      {you ? (
        <>
          {/* short, neatly trimmed dark beard: jaw + chin, clean cheek line, moustache, lip patch */}
          <path d="M 441 492 Q 446 576 495 603 Q 540 626 585 603 Q 634 576 639 492 Q 634 540 612 556 Q 592 566 574 560 Q 540 548 506 560 Q 488 566 468 556 Q 446 540 441 492 Z" fill={Y.beard} />
          <ellipse cx={540} cy={571} rx={33} ry={14} fill={K.skin} />
          <path d="M 507 553 Q 522 540 540 545 Q 558 540 573 553 Q 557 557 540 553 Q 523 557 507 553 Z" fill={Y.beard} />
          <path d="M 528 590 Q 540 596 552 590" fill="none" stroke={Y.beard} strokeWidth={7} strokeLinecap="round" />
        </>
      ) : (
        <path d="M 445 500 Q 450 575 495 600 Q 540 622 585 600 Q 630 575 635 500 Q 612 540 585 548 Q 540 532 495 548 Q 468 540 445 500 Z" fill={K.beard} />
      )}
      {/* hair */}
      <path d="M 428 455 Q 418 360 470 330 Q 520 300 585 318 Q 650 335 655 420 Q 657 448 650 462 Q 640 410 610 392 Q 560 404 500 388 Q 458 400 446 470 Z" fill={hair} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
      <path d="M 470 345 Q 530 322 600 338" fill="none" stroke={hairShade} strokeWidth={8} strokeLinecap="round" />
      {you ? <path d="M 452 452 Q 450 410 470 392 M 628 452 Q 632 412 612 396" fill="none" stroke={hairShade} strokeWidth={6} strokeLinecap="round" /> : null}
      {/* brows */}
      <g transform={`translate(0 ${browDrop})`}>
        <path d={`M 470 ${432 + (effort > 0 ? -4 * effort : 0)} Q 492 418 518 ${430 + 6 * effort}`} fill="none" stroke={hairShade} strokeWidth={13} strokeLinecap="round" />
        <path d={`M 562 ${430 + 6 * effort} Q 588 418 610 ${432 - 4 * effort}`} fill="none" stroke={hairShade} strokeWidth={13} strokeLinecap="round" />
      </g>
      {/* cheeks */}
      {[478, 602].map((x) => (
        <ellipse key={x} cx={x} cy={528} rx={22} ry={11} fill="#E58F74" opacity={0.2} />
      ))}
      {/* eyes: open (blink = scaleY 1 → 0.1) or, when shut, soft closed lids */}
      {[495, 585].map((x) =>
        blink < 0.85 ? (
          <g key={x}>
            <g transform={`translate(${x} ${ey}) scale(1 ${eyeOpen}) translate(${-x} ${-ey})`}>
              <ellipse cx={x} cy={ey} rx={13} ry={17} fill="#2A1A12" />
              <circle cx={x + 4} cy={ey - 6} r={4.5} fill="#fff" />
            </g>
            <path d={`M ${x - 17} ${ey - 20 + 14 * blink} Q ${x} ${ey - 30 + 14 * blink} ${x + 17} ${ey - 20 + 14 * blink}`} stroke={K.line} strokeOpacity={0.55} strokeWidth={4} fill="none" strokeLinecap="round" />
          </g>
        ) : (
          <path key={x} d={`M ${x - 16} ${ey + 1} Q ${x} ${ey + 11} ${x + 16} ${ey + 1}`} stroke={K.line} strokeWidth={5.5} fill="none" strokeLinecap="round" />
        ),
      )}
      {/* nose */}
      <path d="M 542 480 Q 556 520 538 528" fill="none" stroke={K.skinShade} strokeWidth={6} strokeLinecap="round" />
      <path d="M 526 527 q 6 4 12 1 M 548 528 q 6 3 12 -1" fill="none" stroke={K.skinShade} strokeWidth={3.5} strokeLinecap="round" />
      {/* mouth: smile → gritted effort */}
      {blink >= 0.85 && effort < 0.2 && confident < 0.3 ? (
        <path d="M 522 566 Q 540 573 558 566" fill="none" stroke={K.line} strokeWidth={5} strokeLinecap="round" />
      ) : effort < 0.5 ? (
        <path d={`M ${505 - 8 * confident} ${560 - 4 * effort - 4 * confident} Q 540 ${585 - 30 * effort + 10 * confident} ${575 + 8 * confident} ${560 - 4 * effort - 4 * confident}`} fill="none" stroke={K.line} strokeWidth={6} strokeLinecap="round" />
      ) : (
        <g>
          <rect x={508} y={548} width={64} height={24} rx={10} fill="#fff" stroke={K.line} strokeWidth={5} />
          <line x1={508} y1={560} x2={572} y2={560} stroke={K.line} strokeWidth={3} />
        </g>
      )}
    </g>
  );
};

/** black fitted crew-neck tee: medium build, slightly soft belly, small grey hem logo, small GoalCrush G on the chest */
const YouTorso: React.FC = () => (
  <>
    {[SH_L, SH_R].map((p, k) => (
      <ellipse key={k} cx={p.x + (k ? -4 : 4)} cy={p.y + 6} rx={46} ry={40} fill={Y.tee} stroke={K.line} strokeWidth={LW} />
    ))}
    <ellipse cx={540} cy={650} rx={50} ry={18} fill={K.skinShade} stroke={K.line} strokeWidth={LW} />
    <path d="M 418 664 Q 452 648 494 643 Q 540 674 586 643 Q 628 648 662 664 Q 658 722 666 782 Q 698 900 686 1018 Q 540 1030 394 1018 Q 382 900 414 782 Q 422 722 418 664 Z" fill={Y.tee} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
    {/* crew collar */}
    <path d="M 494 643 Q 540 674 586 643" fill="none" stroke={Y.collar} strokeWidth={12} strokeLinecap="round" />
    {/* chest + soft belly shading, a couple of fabric folds */}
    <path d="M 452 790 Q 500 812 532 798 M 548 798 Q 580 812 628 790" fill="none" stroke={Y.teeShade} strokeWidth={7} strokeLinecap="round" />
    <path d="M 430 930 Q 540 992 650 930" fill="none" stroke={Y.teeShade} strokeWidth={9} strokeLinecap="round" />
    <path d="M 445 965 Q 540 1010 635 965" fill="none" stroke={Y.teeFold} strokeWidth={5} strokeLinecap="round" opacity={0.7} />
    <path d="M 426 700 q 14 30 10 60 M 654 700 q -14 30 -10 60" fill="none" stroke={Y.teeFold} strokeWidth={5} strokeLinecap="round" />
    <path d="M 396 1004 Q 540 1016 684 1004" fill="none" stroke={Y.teeShade} strokeWidth={5} />
    <ChestMark x={606} y={752} />
    {/* small grey logo near the bottom hem */}
    <text x={436} y={994} fill={Y.hemLogo} style={{font: '800 17px Arial, sans-serif', letterSpacing: 2}}>
      GCF
    </text>
  </>
);

/** sand cargo joggers, seated on the bench (front view): knees towards the viewer, cuffs, bare ankles, grey slides */
const YouLegsSit: React.FC = () => (
  <g>
    {[
      {x1: 455, x2: 440},
      {x1: 625, x2: 640},
    ].map((l, k) => (
      <g key={k}>
        <line x1={l.x1} y1={1130} x2={l.x2} y2={1318} stroke={K.line} strokeWidth={90} strokeLinecap="round" />
        <line x1={l.x1} y1={1130} x2={l.x2} y2={1318} stroke={Y.pants} strokeWidth={78} strokeLinecap="round" />
        <path d={`M ${l.x1 - 22} 1190 Q ${l.x1 - 10} 1250 ${l.x2 - 20} 1300`} stroke={Y.pantsShade} strokeWidth={6} fill="none" strokeLinecap="round" />
        {/* ribbed ankle cuff */}
        <rect x={l.x2 - 40} y={1306} width={80} height={34} rx={14} fill={Y.pantsShade} stroke={K.line} strokeWidth={LW} />
        {[-22, -8, 6, 20].map((dx) => (
          <line key={dx} x1={l.x2 + dx} y1={1312} x2={l.x2 + dx} y2={1334} stroke={Y.pantsSeam} strokeWidth={3} />
        ))}
        <Slide x={l.x2} y={1340} />
      </g>
    ))}
    {/* hips / thighs coming towards the viewer */}
    <path d="M 390 1000 L 690 1000 Q 712 1080 696 1156 L 592 1164 Q 562 1124 540 1124 Q 518 1124 488 1164 L 384 1156 Q 368 1080 390 1000 Z" fill={Y.pants} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
    <path d="M 540 1010 L 540 1118" stroke={Y.pantsSeam} strokeWidth={4} />
    {[455, 625].map((x) => (
      <ellipse key={x} cx={x} cy={1150} rx={52} ry={28} fill={Y.pants} stroke={K.line} strokeWidth={LW} />
    ))}
    {/* cargo pockets on the outer thighs */}
    {[
      {x: 372, s: -1},
      {x: 670, s: 1},
    ].map(({x, s}) => (
      <g key={x}>
        <rect x={x} y={1040} width={38} height={78} rx={8} fill={Y.pantsShade} stroke={K.line} strokeWidth={4} />
        <path d={`M ${x - 2} 1060 H ${x + 40}`} stroke={K.line} strokeWidth={4} />
        <circle cx={x + 19} cy={1052} r={3.5} fill={Y.pantsSeam} />
        <path d={`M ${x + (s > 0 ? 30 : 8)} 1068 V 1110`} stroke={Y.pantsSeam} strokeWidth={3} />
      </g>
    ))}
  </g>
);

/** standing: sand cargo joggers to the ankle cuffs, grey slides */
const YouLegsStand: React.FC = () => (
  <g>
    {[
      {hx: 470, kx: 462, ax: 458, s: -1},
      {hx: 610, kx: 618, ax: 622, s: 1},
    ].map(({hx, kx, ax, s}) => (
      <g key={hx}>
        <path d={`M ${hx - 62} 1040 L ${hx + 58} 1040 L ${kx + 50} 1330 L ${ax + 40} 1560 L ${ax - 40} 1560 L ${kx - 52} 1330 Z`} fill={Y.pants} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
        <path d={`M ${kx - 30} 1300 q 30 14 60 0 M ${kx - 26} 1360 q 26 10 52 0`} stroke={Y.pantsShade} strokeWidth={5} fill="none" strokeLinecap="round" />
        {/* cargo pocket on the outer thigh */}
        <g transform={`translate(${hx + s * 62} 1170)`}>
          <rect x={-26} y={0} width={52} height={92} rx={9} fill={Y.pantsShade} stroke={K.line} strokeWidth={4} />
          <path d="M -28 24 H 28" stroke={K.line} strokeWidth={4} />
          <circle cx={0} cy={14} r={4} fill={Y.pantsSeam} />
        </g>
        <rect x={ax - 44} y={1548} width={88} height={36} rx={14} fill={Y.pantsShade} stroke={K.line} strokeWidth={LW} />
        {[-24, -9, 6, 21].map((dx) => (
          <line key={dx} x1={ax + dx} y1={1554} x2={ax + dx} y2={1578} stroke={Y.pantsSeam} strokeWidth={3} />
        ))}
        <Slide x={ax} y={1584} />
      </g>
    ))}
    <path d="M 396 1000 L 684 1000 L 680 1070 L 400 1070 Z" fill={Y.pants} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
    <path d="M 540 1010 L 540 1110" stroke={Y.pantsSeam} strokeWidth={4} />
  </g>
);

/** bare ankle + foot in a light grey slide (front view), y = bottom of the trouser cuff */
const Slide: React.FC<{x: number; y: number}> = ({x, y}) => (
  <g>
    <rect x={x - 20} y={y - 4} width={40} height={22} rx={8} fill={K.skinShade} stroke={K.line} strokeWidth={4} />
    <ellipse cx={x} cy={y + 50} rx={58} ry={17} fill={Y.slideSole} stroke={K.line} strokeWidth={LW} />
    <path d={`M ${x - 34} ${y + 44} Q ${x - 36} ${y + 14} ${x} ${y + 12} Q ${x + 36} ${y + 14} ${x + 34} ${y + 44} Z`} fill={K.skin} stroke={K.line} strokeWidth={4} strokeLinejoin="round" />
    {[-24, -12, 0, 12, 24].map((dx, i) => (
      <ellipse key={dx} cx={x + dx} cy={y + 46} rx={i === 0 || i === 4 ? 6 : 7} ry={6} fill={K.skin} stroke={K.line} strokeWidth={3} />
    ))}
    <path d={`M ${x - 40} ${y + 30} Q ${x} ${y + 14} ${x + 40} ${y + 30} L ${x + 38} ${y + 42} Q ${x} ${y + 32} ${x - 38} ${y + 42} Z`} fill={Y.slide} stroke={K.line} strokeWidth={4} strokeLinejoin="round" />
  </g>
);

export const Coach: React.FC<{pose: CoachPose}> = ({pose}) => {
  const {elbow, shoulder = 0, blink = 0, tilt = 0, bob = 0, effort = 0, breath = 0, xray = 0, dim = 0, act = 0, time = 0, dumbbell = true, confident = 0, muscle = 0, uid = 'c', legs = true, underArms = null, lean = 0, heat = 0, cool = 0, look = 'classic', stance = 'sit'} = pose;
  const you = look === 'youssef';
  const stand = stance === 'stand';
  const upperRot = -6 + shoulder;
  const foreRot = 180 - elbow; // true interior elbow angle: 180 = straight, 40 = fully flexed
  const g = armGeom(upperRot, foreRot);
  const bicep = (1 + 0.22 * Math.max(0, Math.min(1, (170 - elbow) / 120))) * (1 + 0.1 * muscle);
  const chest = 1 + 0.012 * breath;
  const hand = {x: g.E.x + g.fd.x * (FORE + 10), y: g.E.y + g.fd.y * (FORE + 10)};
  // x-ray sweep runs down the arm (world y 600 → 1230)
  const sweepY = 600 + 630 * xray;
  const xr = xray > 0.001;
  return (
    <g>
      {xr ? (
        <defs>
          <linearGradient id={`${uid}-grad-an`} gradientUnits="userSpaceOnUse" x1={0} y1={sweepY - 28} x2={0} y2={sweepY + 4}>
            <stop offset="0" stopColor="#fff" />
            <stop offset="1" stopColor="#000" />
          </linearGradient>
          <linearGradient id={`${uid}-grad-sk`} gradientUnits="userSpaceOnUse" x1={0} y1={sweepY - 28} x2={0} y2={sweepY + 4}>
            <stop offset="0" stopColor="#3a3a3a" />
            <stop offset="1" stopColor="#fff" />
          </linearGradient>
          <mask id={`${uid}-an`} maskUnits="userSpaceOnUse" x={-2000} y={-2000} width={5000} height={6000}>
            <rect x={-2000} y={-2000} width={5000} height={6000} fill={`url(#${uid}-grad-an)`} />
          </mask>
          <mask id={`${uid}-sk`} maskUnits="userSpaceOnUse" x={-2000} y={-2000} width={5000} height={6000}>
            <rect x={-2000} y={-2000} width={5000} height={6000} fill={`url(#${uid}-grad-sk)`} />
          </mask>
          <mask id={`${uid}-arm`} maskUnits="userSpaceOnUse" x={-2000} y={-2000} width={5000} height={6000}>
            <line x1={g.S.x} y1={g.S.y} x2={g.E.x} y2={g.E.y} stroke="#fff" strokeWidth={84} strokeLinecap="round" />
            <line x1={g.E.x} y1={g.E.y} x2={g.W.x} y2={g.W.y} stroke="#fff" strokeWidth={74} strokeLinecap="round" />
          </mask>
        </defs>
      ) : null}
      {/* ── legs (behind torso) ── */}
      {legs && you ? (stand ? <YouLegsStand /> : <YouLegsSit />) : null}
      {/* ── legs (behind torso) ── */}
      <g display={legs && !you ? undefined : 'none'}>
        {[
          {x1: 455, x2: 440},
          {x1: 625, x2: 640},
        ].map((l, k) => (
          <g key={k}>
            <line x1={l.x1} y1={1130} x2={l.x2} y2={1360} stroke={K.line} strokeWidth={84} strokeLinecap="round" />
            <line x1={l.x1} y1={1130} x2={l.x2} y2={1360} stroke={K.skin} strokeWidth={72} strokeLinecap="round" />
          </g>
        ))}
        {[400, 600].map((x) => (
          <g key={x}>
            <path d={`M ${x - 22} 1352 Q ${x + 5} 1330 ${x + 55} 1350 Q ${x + 100} 1362 ${x + 102} 1392 L ${x - 22} 1396 Z`} fill={K.shoe} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
            <path d={`M ${x - 22} 1392 L ${x + 102} 1390`} stroke={K.sole} strokeWidth={10} strokeLinecap="round" />
            <path d={`M ${x + 20} 1356 l 18 -6 M ${x + 30} 1366 l 18 -6`} stroke={K.line} strokeWidth={4} strokeLinecap="round" />
          </g>
        ))}
        <path d="M 395 1000 L 685 1000 Q 705 1080 690 1150 L 590 1160 Q 560 1120 540 1120 Q 520 1120 490 1160 L 390 1150 Q 375 1080 395 1000 Z" fill={K.shorts} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
        {[455, 625].map((x) => (
          <ellipse key={x} cx={x} cy={1150} rx={48} ry={26} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        ))}
      </g>

      {/* upper body breathes (shoulders rise) and can lean about the hips */}
      <g transform={`rotate(${lean} ${HIP.x} ${HIP.y}) translate(0 ${-3 * breath})`}>
      {/* ── torso ── */}
      <g transform={`translate(540 1010) scale(${chest} ${chest}) translate(-540 -1010)`}>
        {you ? (
          <YouTorso />
        ) : (
          <>
        {[SH_L, SH_R].map((p, k) => (
          <circle key={k} cx={p.x} cy={p.y} r={50} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        ))}
        <path d="M 425 660 Q 455 650 478 640 Q 500 700 540 702 Q 580 700 602 640 Q 625 650 655 660 Q 650 720 662 780 Q 690 900 672 1012 L 408 1012 Q 390 900 418 780 Q 430 720 425 660 Z" fill={K.tank} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M 440 860 Q 540 890 640 860" fill="none" stroke={K.tankShade} strokeWidth={8} strokeLinecap="round" />
        <path d="M 478 640 Q 500 700 540 702 Q 580 700 602 640" fill="none" stroke={K.tankShade} strokeWidth={10} />
          </>
        )}
      </g>

      {/* ── head (slightly smaller than v1 for adult proportions) ── */}
      <g transform={`translate(0 ${bob - 1.5 * breath}) rotate(${tilt} ${NECK.x} ${NECK.y}) translate(540 640) scale(0.93) translate(-540 -640)`}>
        <Head blink={blink} effort={effort} confident={confident} you={you} />
      </g>

      {underArms}
      {/* ── left arm (resting on the knee) ── */}
      {(['o', 'f'] as Mode[]).map((m) => (
        <g key={m} transform={`translate(${SH_L.x} ${SH_L.y}) rotate(${stand ? 7 : 14})`}>
          <UpperArm mode={m} side={-1} bicep={1} sleeve={you} />
          <g transform={`translate(0 ${UPPER}) rotate(${stand ? -10 : -62})`}>
            <ForeArm mode={m} side={-1} />
            <RelaxedHand mode={m} side={-1} />
          </g>
        </g>
      ))}

      {/* cutaway dim: everything except the working arm */}
      {dim > 0 ? <rect x={-2000} y={-2000} width={5000} height={6000} fill="#0C1822" opacity={dim} /> : null}

      {/* ── working arm skin: shoulder → elbow → wrist (ghosted where the x-ray has passed) ── */}
      <g mask={xr ? `url(#${uid}-sk)` : undefined}>
        {(['o', 'f'] as Mode[]).map((m) => (
          <g key={m} transform={`translate(${SH_R.x} ${SH_R.y}) rotate(${upperRot})`}>
            <UpperArm mode={m} side={1} bicep={bicep} sleeve={you} />
            <g transform={`translate(0 ${UPPER}) rotate(${foreRot})`}>
              <ForeArm mode={m} side={1} />
              {dumbbell ? null : <RelaxedHand mode={m} side={1} />}
            </g>
          </g>
        ))}
      </g>
      {xr ? (
        <g mask={`url(#${uid}-an)`}>
          <AnatomyArm g={g} act={act} time={time} heat={heat} cool={cool} uid={uid} />
        </g>
      ) : null}
      {/* scan line across the arm while the x-ray is moving */}
      {xray > 0.02 && xray < 0.98 ? (
        <g mask={`url(#${uid}-arm)`}>
          <rect x={300} y={sweepY - 3} width={600} height={6} fill="#B8FF7A" />
          <rect x={300} y={sweepY - 14} width={600} height={28} fill="#8CF24A" opacity={0.35} />
        </g>
      ) : null}
      {/* smartwatch on the coach's LEFT wrist (= the working arm, viewer's right) */}
      {you ? (
        <g transform={`translate(${(g.E.x + g.fd.x * (FORE - 22)).toFixed(2)} ${(g.E.y + g.fd.y * (FORE - 22)).toFixed(2)}) rotate(${((Math.atan2(g.fd.y, g.fd.x) * 180) / Math.PI - 90).toFixed(2)})`}>
          <Watch />
        </g>
      ) : null}
      {/* fist + dumbbell stay solid and level */}
      {dumbbell ? (
        <g transform={`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`}>
          {you ? <PlateDumbbell /> : <Dumbbell />}
          <Fist mode="o" />
          <Fist mode="f" />
        </g>
      ) : null}
      </g>
    </g>
  );
};
void P;
