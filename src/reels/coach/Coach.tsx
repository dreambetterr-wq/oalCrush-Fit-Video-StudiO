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
};

const K = {
  line: '#1E2A33',
  skin: '#F3C7A1',
  skinShade: '#E2AE87',
  hair: '#5B3A22',
  hairShade: '#4A2F1B',
  tank: '#3FAE4F',
  tankShade: '#2F9140',
  shorts: '#1C1E21',
  shoe: '#FFFFFF',
  sole: '#D9DEE3',
  bell: '#2B3440',
  bellHi: '#46525F',
  beard: 'rgba(120,84,58,0.35)',
};
const LW = 6;

// joints
export const NECK = {x: 540, y: 610};
const SH_R = {x: 682, y: 690}; // working shoulder (viewer's right)
const SH_L = {x: 398, y: 690};
const UPPER = 215; // shoulder → elbow
const FORE = 185; // elbow → wrist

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

const Head: React.FC<{blink: number; effort: number}> = ({blink, effort}) => {
  const ey = 470;
  const eyeOpen = 1 - 0.9 * blink; // blink: scale Y 1 → 0.1
  const browDrop = 10 * effort;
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
        <path d={`M 505 ${560 - 4 * effort} Q 540 ${585 - 30 * effort} 575 ${560 - 4 * effort}`} fill="none" stroke={K.line} strokeWidth={6} strokeLinecap="round" />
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
  const {elbow, shoulder = 0, blink = 0, tilt = 0, bob = 0, effort = 0, breath = 0} = pose;
  // working arm: upper arm hangs slightly outward; forearm rotates toward the shoulder as the elbow closes
  const upperRot = -6 + shoulder; // deg, clockwise positive (SVG); negative = tip outward (right)
  const foreRot = (140 - elbow) * 1.05; // 0° (hanging at the side) at 140, ~105° (hand at the shoulder) at 40
  const bicep = 1 + 0.22 * Math.max(0, Math.min(1, (140 - elbow) / 100)); // bicep bulges as it curls
  const chest = 1 + 0.012 * breath;
  return (
    <g>
      {/* ── legs (behind torso) ── */}
      <g>
        {/* shins */}
        {[
          {x1: 455, x2: 440},
          {x1: 625, x2: 640},
        ].map((l, k) => (
          <g key={k}>
            <line x1={l.x1} y1={1130} x2={l.x2} y2={1360} stroke={K.line} strokeWidth={84} strokeLinecap="round" />
            <line x1={l.x1} y1={1130} x2={l.x2} y2={1360} stroke={K.skin} strokeWidth={72} strokeLinecap="round" />
          </g>
        ))}
        {/* sneakers */}
        {[400, 600].map((x) => (
          <g key={x}>
            <path d={`M ${x - 22} 1352 Q ${x + 5} 1330 ${x + 55} 1350 Q ${x + 100} 1362 ${x + 102} 1392 L ${x - 22} 1396 Z`} fill={K.shoe} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
            <path d={`M ${x - 22} 1392 L ${x + 102} 1390`} stroke={K.sole} strokeWidth={10} strokeLinecap="round" />
            <path d={`M ${x + 20} 1356 l 18 -6 M ${x + 30} 1366 l 18 -6`} stroke={K.line} strokeWidth={4} strokeLinecap="round" />
          </g>
        ))}
        {/* thighs / shorts (seated, coming toward the camera) */}
        <path d="M 395 1000 L 685 1000 Q 705 1080 690 1150 L 590 1160 Q 560 1120 540 1120 Q 520 1120 490 1160 L 390 1150 Q 375 1080 395 1000 Z" fill={K.shorts} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
        {/* knees */}
        {[455, 625].map((x) => (
          <ellipse key={x} cx={x} cy={1150} rx={48} ry={26} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        ))}
      </g>

      {/* ── torso (breathing, pivot at the hip) ── */}
      <g transform={`translate(540 1010) scale(${chest} ${chest}) translate(-540 -1010)`}>
        {/* shoulders / deltoids (skin) */}
        {[SH_L, SH_R].map((p, k) => (
          <circle key={k} cx={p.x} cy={p.y} r={50} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        ))}
        {/* tank top */}
        <path d="M 425 660 Q 455 650 478 640 Q 500 700 540 702 Q 580 700 602 640 Q 625 650 655 660 Q 650 720 662 780 Q 690 900 672 1012 L 408 1012 Q 390 900 418 780 Q 430 720 425 660 Z" fill={K.tank} stroke={K.line} strokeWidth={LW} strokeLinejoin="round" />
        <path d="M 440 860 Q 540 890 640 860" fill="none" stroke={K.tankShade} strokeWidth={8} strokeLinecap="round" />
        <path d="M 478 640 Q 500 700 540 702 Q 580 700 602 640" fill="none" stroke={K.tankShade} strokeWidth={10} />
      </g>

      {/* ── head (pivot at the neck: tilt + bob) ── */}
      <g transform={`translate(0 ${bob}) rotate(${tilt} ${NECK.x} ${NECK.y})`}>
        <Head blink={blink} effort={effort} />
      </g>

      {/* ── left arm (resting on the knee) ── */}
      <g transform={`translate(${SH_L.x} ${SH_L.y}) rotate(14)`}>
        <Seg len={UPPER} w={64} fill={K.skin} />
        <g transform={`translate(0 ${UPPER}) rotate(-62)`}>
          <Seg len={FORE - 10} w={56} fill={K.skin} />
          <ellipse cx={0} cy={FORE + 8} rx={34} ry={30} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        </g>
      </g>

      {/* ── working arm: shoulder → elbow → wrist ── */}
      <g transform={`translate(${SH_R.x} ${SH_R.y}) rotate(${upperRot})`}>
        <Seg len={UPPER} w={68} fill={K.skin} />
        {/* bicep bulge (inner side) */}
        <ellipse cx={-14} cy={UPPER * 0.48} rx={30 * bicep} ry={58} fill={K.skin} stroke={K.line} strokeWidth={LW} />
        <ellipse cx={-6} cy={UPPER * 0.48} rx={30 * bicep - 4} ry={70} fill={K.skin} />
        {/* elbow joint */}
        <circle cx={0} cy={UPPER} r={34} fill={K.skin} />
        <g transform={`translate(0 ${UPPER}) rotate(${foreRot})`}>
          <Seg len={FORE} w={58} fill={K.skin} />
          <circle cx={0} cy={0} r={30} fill={K.skin} />
          {/* hand + dumbbell: the bell stays level (counter-rotated) */}
          <g transform={`translate(0 ${FORE + 10}) rotate(${-foreRot - upperRot})`}>
            <Dumbbell />
            <ellipse cx={0} cy={0} rx={30} ry={36} fill={K.skin} stroke={K.line} strokeWidth={LW} />
            <path d="M -18 -12 h 36 M -18 4 h 36" stroke={K.skinShade} strokeWidth={4} strokeLinecap="round" />
          </g>
        </g>
      </g>
    </g>
  );
};
