import React from 'react';
import {staticFile} from 'remotion';
import {along, ART, C, L, SHORTS_HEM, SHORTS_LEG, type P2} from './Mannequin2D';

/**
 * Lower leg of the mannequin on a step, side view, facing +x.
 *
 * Origin = the ball of the foot on the step surface: the only fixed point.
 * `heel` is the ankle angle of the study: + = heel up, - = heel below the
 * step. The front of the shoe never moves; everything behind the ball
 * turns around it as one rigid piece and the leg follows the ankle. The calf
 * hangs between the back of the knee and the heel bone, so its length comes
 * from the geometry: heel down = long and thin, heel up = short and thick.
 */
const rad = Math.PI / 180;
const turn = (p: P2, deg: number): P2 => ({x: p.x * Math.cos(deg * rad) - p.y * Math.sin(deg * rad), y: p.x * Math.sin(deg * rad) + p.y * Math.cos(deg * rad)});
const ANKLE = {x: -44, y: -32};
const HEEL = {x: -74, y: -12}; // back of the heel
const BONE = {x: -68, y: -30}; // where the Achilles tendon is attached

export const legAt = (heel: number) => {
  const ankle = turn(ANKLE, heel);
  // the knee stays above the foot, the body simply rides up and down
  const shin = -5 - heel * 0.05;
  const thigh = 2;
  const knee = along(ankle, shin + 180, L.shin);
  const hip = along(knee, thigh + 180, L.thigh);
  const back = turn(BONE, heel);
  // the attachment in shin coordinates (y runs down the leg)
  const dx = back.x - knee.x;
  const dy = back.y - knee.y;
  const s = Math.sin(shin * rad);
  const c = Math.cos(shin * rad);
  const insert = {x: dx * c - dy * s, y: dx * s + dy * c};
  // the tendon hardly gives, so the belly takes the whole change in length
  const rest = 158;
  const belly = 112 + (insert.y - rest) * 1.35;
  return {ankle, knee, hip, shin, thigh, insert, belly, heel: turn(HEEL, heel), width: Math.pow(112 / belly, 1.25)};
};

/** Closed smooth curve through points; `sharp` points keep their corner. */
type Pt = P2 & {sharp?: boolean};
const smooth = (p: Pt[]) => {
  const n = p.length;
  const tan = (i: number) => (p[i].sharp ? {x: 0, y: 0} : {x: (p[(i + 1) % n].x - p[(i + n - 1) % n].x) / 6, y: (p[(i + 1) % n].y - p[(i + n - 1) % n].y) / 6});
  let d = `M${p[0].x.toFixed(2)} ${p[0].y.toFixed(2)}`;
  for (let i = 0; i < n; i++) {
    const a = p[i];
    const b = p[(i + 1) % n];
    const t = tan(i);
    const u = tan((i + 1) % n);
    d += `C${(a.x + t.x).toFixed(2)} ${(a.y + t.y).toFixed(2)} ${(b.x - u.x).toFixed(2)} ${(b.y - u.y).toFixed(2)} ${b.x.toFixed(2)} ${b.y.toFixed(2)}`;
  }
  return `${d}Z`;
};

const REAR: Pt[] = [
  {x: -8, y: -30}, {x: -20, y: -42}, {x: -30, y: -54}, // instep up to the collar
  {x: -62, y: -54}, {x: -70, y: -38}, {x: -74, y: -20}, {x: -74, y: -8}, {x: -69, y: -2}, {x: -58, y: -2, sharp: true},
];
const FRONT: Pt[] = [{x: 4, y: -2}, {x: 30, y: -2}, {x: 37, y: -8}, {x: 33, y: -17}, {x: 20, y: -23}, {x: 7, y: -26}];

const Bone: React.FC<{p: P2; deg: number; children: React.ReactNode}> = ({p, deg, children}) => <g transform={`translate(${p.x} ${p.y}) rotate(${-deg})`}>{children}</g>;

// opening in the skin, in shin coordinates
const WINDOW = 'M-20 6 C-34 30 -37 66 -25 104 C-19 126 -16 144 -15.5 162 C-10 167 0 167 4 162 C5 138 10 112 13 82 C15 52 14 26 10 6 C2 1 -12 1 -20 6 Z';

/** Same light as the mannequin; the light map is smoothed so that a close-up shows no contour rings. */
export const CalfDefs: React.FC = () => (
  <>
    {([['calf-vol', 13, 15, 3], ['calf-vol-s', 11, 12, 3.4]] as const).map(([id, blur, depth, soft]) => (
      <filter key={id} id={id} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
        <feGaussianBlur in="SourceAlpha" stdDeviation={blur} result="h" />
        <feDiffuseLighting in="h" surfaceScale={depth} diffuseConstant={1.14} lightingColor="#FFFFFF" result="raw">
          <feDistantLight azimuth={-62} elevation={56} />
        </feDiffuseLighting>
        <feGaussianBlur in="raw" stdDeviation={soft} result="lit" />
        <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1={0.86} k2={0.16} k3={0} k4={0} result="shaded" />
        <feComposite in="shaded" in2="SourceAlpha" operator="in" />
      </filter>
    ))}
  </>
);

export const CalfLeg: React.FC<{
  heel: number;
  id: string;
  /** 0..1 lime tension lines in the calf */
  tension?: number;
  t?: number;
  far?: boolean;
  shorts?: boolean;
}> = ({heel, id, tension = 0, t = 0, far, shorts = true}) => {
  const g = legAt(heel);
  const fill = far ? C.far : C.body;
  const shade = far ? C.farShade : C.shade;
  const bulge = (g.width - 1) * 16;
  const shin = `M-24 0 C${-41 - bulge} 34 ${-42 - bulge} 74 -27 112 C-20 136 -17 158 -16 186 L16 186 C16 150 24 104 26 62 C27 34 27 16 25 0 A24 24 0 0 0 -24 0 Z`;
  const shoe = smooth([...REAR.map((p) => ({...turn(p, heel), sharp: p.sharp})), ...FRONT]);
  const sole = [turn({x: -68.5, y: 0}, heel), turn({x: -36, y: 0}, heel), turn({x: -8, y: 0}, heel), {x: 6, y: 0}, {x: 33, y: 0}].map((p) => `${p.x.toFixed(2)} ${(p.y - 4).toFixed(2)}`);
  const W = 53 * g.width;
  const end = {x: -9, y: 8 + g.belly};
  // tendon: from the sheet at the end of the belly to the heel bone
  const ten = (k: number) => `M${end.x + k * 5.5} ${end.y - 18} C${end.x + k * 3.4 - 1} ${end.y + 12} ${g.insert.x + 7 + k * 3} ${g.insert.y - 26} ${g.insert.x + 5 + k * 4} ${g.insert.y + 4}`;
  const Skin = (
    <>
      <g filter="url(#calf-vol)">
        <Bone p={g.hip} deg={g.thigh}>
          <path d={ART.thigh} fill={fill} />
          {shorts ? <><path d={SHORTS_LEG} fill={far ? '#15181C' : C.shorts} /><path d={SHORTS_HEM} fill="none" stroke="#4A525D" strokeWidth={2} /></> : null}
        </Bone>
      </g>
      <g filter="url(#calf-vol)">
        <Bone p={g.knee} deg={g.shin}><path d={shin} fill={fill} /></Bone>
      </g>
    </>
  );
  return (
    <g>
      {Skin}
      {far ? null : (
        <>
          <circle cx={g.knee.x + 5} cy={g.knee.y} r={12} fill="none" stroke={C.seam} strokeWidth={2} opacity={0.75} />
          <Bone p={g.knee} deg={g.shin}>
            <clipPath id={`${id}-win`}><path d={WINDOW} /></clipPath>
            <path d={WINDOW} fill="#16070A" />
            <g clipPath={`url(#${id}-win)`}>
              {/* deeper calf muscle (soleus) in front of the tendon */}
              <path d={`M-6 40 C14 46 16 84 10 116 C6 138 0 152 -4 170 L-16 170 C-14 140 -20 110 -16 80 Z`} fill={`url(#${id}-sol)`} />
              <g stroke="#3A0C10" strokeWidth={0.9} fill="none" opacity={0.7}>{[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M${-2 + i * 3} 50 C${3 + i * 3} 84 ${1 + i * 2.4} 116 ${-6 + i * 1.6} 160`} />)}</g>
              <linearGradient id={`${id}-sol`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5E1013" /><stop offset="0.6" stopColor="#A5302C" /><stop offset="1" stopColor="#4A0C10" /></linearGradient>
              <path d={ten(0)} stroke="#5D5344" strokeWidth={13} fill="none" />
              <path d={ten(0)} stroke="#E6DCC8" strokeWidth={10.5} fill="none" />
              {[-0.75, -0.3, 0.2, 0.7].map((k) => <path key={k} d={ten(k)} stroke={k < -0.5 ? '#FFFDF6' : '#A79B85'} strokeWidth={0.8} fill="none" opacity={0.8} />)}
              {/* the belly itself */}
              <ellipse cx={-10} cy={8 + g.belly * 0.5} rx={W * 0.52} ry={g.belly * 0.5} fill="#000" opacity={0.45} filter="url(#soft)" />
              <image href={staticFile('textures/calf.webp')} x={-36.5 - (W - 53) * 0.62} y={6} width={W} height={g.belly + 4} preserveAspectRatio="none" style={{filter: `brightness(${1.1 + 0.18 * tension})`}} />
              {tension > 0.01 ? (
                <g fill="none" stroke="#8CF046" strokeLinecap="round" opacity={tension}>
                  {[-0.62, -0.2, 0.24, 0.62].map((k, i) => {
                    const x = -10 + k * W * 0.36;
                    const d = `M${x * 0.5 - 5} 18 C${x - k * -6} ${8 + g.belly * 0.32} ${x} ${8 + g.belly * 0.62} ${end.x + k * 5} ${end.y - 8}`;
                    return (
                      <React.Fragment key={k}>
                        <path d={d} strokeWidth={1.5} opacity={0.75} />
                        <path d={d} strokeWidth={2.6} stroke="#E9FFD6" pathLength={100} strokeDasharray="14 86" strokeDashoffset={-((t * 85 + i * 27) % 100)} />
                      </React.Fragment>
                    );
                  })}
                </g>
              ) : null}
            </g>
            {/* clean rim of the opening */}
            <path d={WINDOW} fill="none" stroke="#0B0D10" strokeWidth={2.4} opacity={0.55} />
            <path d={WINDOW} fill="none" stroke="#FFFFFF" strokeWidth={1.1} opacity={0.9} />
          </Bone>
        </>
      )}
      {/* one-piece shoe over the ankle */}
      <g filter="url(#calf-vol-s)">
        <path d={shoe} fill={fill} />
        <path d={`M${sole.join('L')}`} fill="none" stroke={shade} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
      </g>
      {(() => {
        const a = turn({x: -31, y: -52}, heel);
        const b = turn({x: -62, y: -52}, heel);
        const m = turn({x: -47, y: -45}, heel);
        return <path d={`M${a.x} ${a.y} Q${m.x} ${m.y} ${b.x} ${b.y}`} fill="none" stroke={far ? C.farShade : C.seam} strokeWidth={1.8} strokeLinecap="round" opacity={0.8} />;
      })()}
    </g>
  );
};

/** Point on the path of the heel, `r` outside the shoe. */
export const heelPath = (deg: number, r: number): P2 => {
  const len = Math.hypot(HEEL.x, HEEL.y);
  return turn({x: (HEEL.x / len) * (len + r), y: (HEEL.y / len) * (len + r)}, deg);
};
