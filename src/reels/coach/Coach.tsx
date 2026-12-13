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
};

import {FORE, K, LW, NECK, P, SH_L, SH_R, UPPER, armGeom} from './rig';
import {AnatomyArm} from './Anatomy';
export {NECK};

/** a limb segment drawn from (0,0) straight down to (0,len): outline + fill, rounded ends */
const Seg: React.FC<{len: number; w: number; fill: string}> = ({len, w, fill}) => (
  <>
    <line x1={0} y1={0} x2={0} y2={len} stroke={K.line} strokeWidth={w + LW * 2} strokeLinecap="round" />
    <line x1={0} y1={0} x2={0} y2={len} stroke={fill} strokeWidth={w} strokeLinecap="round" />
  </>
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

const Head: React.FC<{blink: number; effort: number; confident?: number}> = ({blink, effort, confident = 0}) => {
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
      <path d="M 445 500 Q 450 575 495 600 Q 540 622 585 600 Q 630 575 635 500 Q 612 540 585 548 Q 540 532 495 548 Q 468 540 445 500 Z" fill={K.beard} />
      {/* hair */}
      <path d="M 428 455 Q 418 360 470 330 Q 520 300 585 318 Q 650 335 655 420 Q 657 448 650 462 Q 640 410 610 392 Q 560 404 500 388 Q 458 400 446 470 Z" fill={K.hair} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
      <path d="M 470 345 Q 530 322 600 338" fill="none" stroke={K.hairShade} strokeWidth={8} strokeLinecap="round" />
      {/* brows */}
      <g transform={`translate(0 ${browDrop})`}>
        <path d={`M 470 ${432 + (effort > 0 ? -4 * effort : 0)} Q 492 418 518 ${430 + 6 * effort}`} fill="none" stroke={K.hairShade} strokeWidth={13} strokeLinecap="round" />
        <path d={`M 562 ${430 + 6 * effort} Q 588 418 610 ${432 - 4 * effort}`} fill="none" stroke={K.hairShade} strokeWidth={13} strokeLinecap="round" />
      </g>
      {/* eyes (blink = scaleY 1 → 0.1 around the eye centre) */}
      {[495, 585].map((x) => (
        <g key={x} transform={`translate(${x} ${ey}) scale(1 ${eyeOpen}) translate(${-x} ${-ey})`}>
          <ellipse cx={x} cy={ey} rx={13} ry={17} fill="#2A1A12" />
          <circle cx={x + 4} cy={ey - 6} r={4.5} fill="#fff" />
        </g>
      ))}
      {/* nose */}
      <path d="M 542 480 Q 556 520 538 528" fill="none" stroke={K.skinShade} strokeWidth={6} strokeLinecap="round" />
      {/* mouth: smile → gritted effort */}
      {effort < 0.5 ? (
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

export const Coach: React.FC<{pose: CoachPose}> = ({pose}) => {
  const {elbow, shoulder = 0, blink = 0, tilt = 0, bob = 0, effort = 0, breath = 0, xray = 0, dim = 0, act = 0, time = 0, dumbbell = true, confident = 0, muscle = 0, uid = 'c', legs = true, underArms = null} = pose;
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
      <g display={legs ? undefined : 'none'}>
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

      {/* ── torso ── */}
      <g transform={`translate(540 1010) scale(${chest} ${chest}) translate(-540 -1010)`}>
        {[SH_L, SH_R].map((p, k) => (
          <circle key={k} cx={p.x} cy={p.y} r={50} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        ))}
        <path d="M 425 660 Q 455 650 478 640 Q 500 700 540 702 Q 580 700 602 640 Q 625 650 655 660 Q 650 720 662 780 Q 690 900 672 1012 L 408 1012 Q 390 900 418 780 Q 430 720 425 660 Z" fill={K.tank} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M 440 860 Q 540 890 640 860" fill="none" stroke={K.tankShade} strokeWidth={8} strokeLinecap="round" />
        <path d="M 478 640 Q 500 700 540 702 Q 580 700 602 640" fill="none" stroke={K.tankShade} strokeWidth={10} />
      </g>

      {/* ── head ── */}
      <g transform={`translate(0 ${bob}) rotate(${tilt} ${NECK.x} ${NECK.y})`}>
        <Head blink={blink} effort={effort} confident={confident} />
      </g>

      {underArms}
      {/* ── left arm (resting on the knee) ── */}
      <g transform={`translate(${SH_L.x} ${SH_L.y}) rotate(14)`}>
        <Seg len={UPPER} w={64} fill={K.skin} />
        <g transform={`translate(0 ${UPPER}) rotate(-62)`}>
          <Seg len={FORE - 10} w={56} fill={K.skin} />
          <ellipse cx={0} cy={FORE + 8} rx={34} ry={30} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        </g>
      </g>

      {/* cutaway dim: everything except the working arm */}
      {dim > 0 ? <rect x={-2000} y={-2000} width={5000} height={6000} fill="#0C1822" opacity={dim} /> : null}

      {/* ── working arm skin: shoulder → elbow → wrist (ghosted where the x-ray has passed) ── */}
      <g mask={xr ? `url(#${uid}-sk)` : undefined}>
        <g transform={`translate(${SH_R.x} ${SH_R.y}) rotate(${upperRot})`}>
          <Seg len={UPPER} w={68} fill={K.skin} />
          <ellipse cx={-14} cy={UPPER * 0.48} rx={30 * bicep} ry={58} fill={K.skin} stroke={K.line} strokeWidth={LW} />
          <ellipse cx={-6} cy={UPPER * 0.48} rx={30 * bicep - 4} ry={70} fill={K.skin} />
          <circle cx={0} cy={UPPER} r={34} fill={K.skin} />
          <g transform={`translate(0 ${UPPER}) rotate(${foreRot})`}>
            <Seg len={FORE} w={58} fill={K.skin} />
            <circle cx={0} cy={0} r={30} fill={K.skin} />
          </g>
        </g>
      </g>
      {xr ? (
        <g mask={`url(#${uid}-an)`}>
          <AnatomyArm g={g} act={act} time={time} />
        </g>
      ) : null}
      {/* scan line across the arm while the x-ray is moving */}
      {xray > 0.02 && xray < 0.98 ? (
        <g mask={`url(#${uid}-arm)`}>
          <rect x={300} y={sweepY - 3} width={600} height={6} fill="#B8FF7A" />
          <rect x={300} y={sweepY - 14} width={600} height={28} fill="#8CF24A" opacity={0.35} />
        </g>
      ) : null}
      {/* hand + dumbbell stay solid and level */}
      <g transform={`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`}>
        {dumbbell ? <Dumbbell /> : null}
        <ellipse cx={0} cy={0} rx={30} ry={36} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        <path d="M -18 -12 h 36 M -18 4 h 36" stroke={K.skinShade} strokeWidth={4} strokeLinecap="round" />
      </g>
    </g>
  );
};
void P;
