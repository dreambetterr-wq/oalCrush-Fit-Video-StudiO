import {PoseRig} from '../../coach/poses';
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {SETS} from '../brand';

/**
 * Dark lab / studio: glossy floor with a fine grid, two treadmills (one per lane) whose belts move at the walker's
 * speed (the feet stay planted), two light strips along the back wall, six soft overhead lights (fixed count).
 */
export const BELT_Y = 0.11;
const P = SETS.lab;

/** machine body material: satin PBR in the lab; in the premium (photo-plate) look a non-specular matte, because a low
 * camera sees the tops at grazing angles where even rough PBR reflects the warm room lights as a tan sheen */
const FrameMat: React.FC<{color: string; premium: boolean; fm: {roughness: number; metalness: number}}> = ({color, premium, fm}) =>
  premium ? <meshLambertMaterial color={color} /> : <meshStandardMaterial color={color} {...fm} />;

/** side cover of the stair-climber (x thickness 0.04): floor at the back up to just under the top step's nosing */
const coverCache = new Map<string, THREE.BufferGeometry>();
const stairCover = (rise: number, run: number, topY: number, topZ: number) => {
  const key = `${rise}:${run}:${topY}:${topZ}`;
  if (!coverCache.has(key)) {
    const yTop = topY - 0.05;
    const zTop = topZ + run / 2;
    const zBack = zTop - ((yTop - 0.14) * run) / rise; // follows the nosing line down to the base
    const sh = new THREE.Shape();
    // shape in (z, y), extruded along x
    sh.moveTo(zBack - 0.05, 0);
    sh.lineTo(zTop + 0.06, 0);
    sh.lineTo(zTop + 0.06, yTop);
    sh.lineTo(zTop, yTop);
    sh.lineTo(zBack, 0.14);
    sh.lineTo(zBack - 0.05, 0.14);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, {depth: 0.04, bevelEnabled: false});
    // extrusion is along +z with the shape in x/y: rotate so shape-x → z and depth → x
    g.rotateY(-Math.PI / 2);
    g.translate(0.04, 0, 0);
    coverCache.set(key, g);
  }
  return coverCache.get(key)!;
};

const beltTexture = (gym = false) => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = gym ? '#1b1d24' : '#121522';
  g.fillRect(0, 0, 64, 256);
  // gym: clearly visible slats, so the belt's motion reads in every shot
  g.fillStyle = gym ? '#5c6274' : '#1d2236';
  for (let i = 0; i < 8; i++) g.fillRect(0, i * 32, 64, gym ? 5 : 3);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 2);
  return t;
};

export const Treadmill: React.FC<{x: number; z: number; dist: number; slope?: number; /** lit incline edges (default GoalCrush green) */ accent?: string; /** frame colour (default: the lab's navy) */ frame?: string; /** belt tint (default white = the texture as is) */ belt?: string; /** satin-black gym look: matte frame, uprights + handrails, no floor wedge lines */ premium?: boolean; /** real-machine geometry in any look: uprights, handrails, deck rails, slatted belt */ gym?: boolean}> = ({x, z, dist, slope = 0, accent = '#8CF24A', frame = '#1a1f30', belt = '#ffffff', premium = false, gym = false}) => {
  const tex = useMemo(() => beltTexture(gym), [gym]);
  const fm = premium ? {roughness: 0.95, metalness: 0} : {roughness: 0.5, metalness: 0.4};
  // belt surface moves toward −z: texture v grows toward +z, so shift by +dist / belt length
  tex.offset.y = (dist / 1.9) * 2;
  return (
    <group position={[x, 0, z]}>
      {/* incline: the deck pivots about the belt surface under the walker; a riser holds up the front end */}
      {slope > 0 ? (
        <mesh position={[0, (BELT_Y + Math.sin(slope) * 0.95) / 2, 0.82]} castShadow receiveShadow>
          <boxGeometry args={[0.7, BELT_Y + Math.sin(slope) * 0.95, 0.3]} />
          <FrameMat color={frame} premium={premium} fm={fm} />
        </mesh>
      ) : null}
      {/* inclined decks only: a lit floor line under each side edge, so the sloped edge above and this level line
          converge into a visible wedge, also from front shots */}
      {slope > 0 && !premium
        ? [-1, 1].map((s) => (
            <mesh key={`f${s}`} position={[s * 0.395, 0.006, 0]}>
              <boxGeometry args={[0.012, 0.012, 2.08]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
          ))
        : null}
      {/* …closed by a vertical lit edge at each front corner: floor line, riser edge and deck edge make a triangle */}
      {slope > 0 && !premium
        ? [-1, 1].map((s) => {
            const h = BELT_Y + Math.sin(slope) * 1.04;
            return (
              <mesh key={`v${s}`} position={[s * 0.395, h / 2, Math.cos(slope) * 1.04]}>
                <boxGeometry args={[0.012, h, 0.012]} />
                <meshBasicMaterial color={accent} toneMapped={false} />
              </mesh>
            );
          })
        : null}
      <group position={[0, BELT_Y, 0]} rotation={[-slope, 0, 0]}>
      <group position={[0, -BELT_Y, 0]}>
      <mesh position={[0, BELT_Y / 2 - 0.01, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.78, BELT_Y, 2.1]} />
        <FrameMat color={frame} premium={premium} fm={fm} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, BELT_Y + 0.001, 0]} receiveShadow>
        <planeGeometry args={[0.6, 1.9]} />
        {premium ? <meshLambertMaterial map={tex} color={belt} /> : <meshStandardMaterial map={tex} color={belt} roughness={0.85} />}
      </mesh>
      {/* premium: brushed side rails along the deck top, so the slope reads as a bright line against the dark floor */}
      {premium || gym
        ? [-1, 1].map((s) => (
            <mesh key={`sr${s}`} position={[s * 0.35, BELT_Y + 0.012, 0]} castShadow>
              <boxGeometry args={[0.08, 0.024, 2.06]} />
              <meshLambertMaterial color="#8a8a90" />
            </mesh>
          ))
        : null}
      {/* inclined decks only: a lit edge along each side so the 12 % grade reads in a dark lab */}
      {slope > 0
        ? [-1, 1].map((s) => (
            <mesh key={`e${s}`} position={[s * 0.395, BELT_Y + 0.004, 0]}>
              <boxGeometry args={[0.012, 0.012, 2.08]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
          ))
        : null}
      {premium || gym ? (
        // commercial console across the upright tops, tilted toward the walker: dark screen, lit accent strip
        <group position={[0, BELT_Y + 1.12, 0.93]} rotation={[0.75, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.86, 0.05, 0.34]} />
            <FrameMat color={frame} premium={premium} fm={fm} />
          </mesh>
          <mesh position={[0, 0.027, 0.01]}>
            <boxGeometry args={[0.5, 0.004, 0.2]} />
            <meshBasicMaterial color="#0e1a2a" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.03, -0.12]}>
            <boxGeometry args={[0.44, 0.004, 0.012]} />
            <meshBasicMaterial color={accent} toneMapped={false} />
          </mesh>
        </group>
      ) : null}
      {premium || gym ? (
        // front uprights (outside the belt, so front shots still see the feet) and side handrails at hip height
        [-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.45, BELT_Y + 0.55, 0.98]} rotation={[-0.12, 0, 0]} castShadow>
              <boxGeometry args={[0.032, 1.1, 0.05]} />
              <FrameMat color={frame} premium={premium} fm={fm} />
            </mesh>
            <mesh position={[s * 0.45, BELT_Y + 0.9, 0.62]} castShadow>
              <boxGeometry args={[0.035, 0.035, 0.66]} />
              <meshStandardMaterial color="#1d1d20" metalness={0.5} roughness={0.35} />
            </mesh>
            <mesh position={[s * 0.45, BELT_Y + 0.92, 0.62]}>
              <boxGeometry args={[0.037, 0.006, 0.4]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
          </group>
        ))
      ) : (
        [-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[s * 0.4, 0.92, -0.2]}>
              <boxGeometry args={[0.03, 0.03, 0.7]} />
              <meshStandardMaterial color="#2a3150" metalness={0.6} roughness={0.35} />
            </mesh>
          </group>
        ))
      )}
      </group>
      </group>
    </group>
  );
};

const DARK = {color: '#1a1f30', roughness: 0.5, metalness: 0.4} as const;

/**
 * A stair-climber (revolving staircase) for a climbing coach (lane space: the coach climbs in place facing +z; the
 * tread geometry is PoseRig.STAIR, so the feet ride the treads exactly). `travel` = treads moved so far (the pose's
 * return value): treads move down and back, appear under the console and disappear into the base. Lit nosings in the
 * coach's colour, side housings, a console with a glowing screen and two handrails outside the arm swing.
 */
export const StairMaster: React.FC<{x: number; z: number; travel: number; accent?: string; frame?: string; /** satin-black gym look: graphite treads, matte frame */ premium?: boolean; /** real-machine geometry in any look: side covers, metal treads */ gym?: boolean}> = ({x, z, travel, accent = '#8CF24A', frame = '#1a1f30', premium = false, gym = false}) => {
  const fm = premium ? {roughness: 0.95, metalness: 0} : {roughness: 0.45, metalness: 0.5};
  const {rise, run, topY, topZ} = PoseRig.STAIR;
  const fr = ((travel % 1) + 1) % 1;
  const ang = Math.atan2(rise, run);
  const len = Math.hypot(rise, run);
  const treads = [];
  for (let i = -1; i <= 4; i++) {
    const sPos = i + fr;
    if (sPos < -0.35 || sPos > 3.2) continue;
    treads.push(
      <group key={i} position={[0, topY - rise * sPos, topZ - run * sPos]}>
        <mesh position={[0, -0.016, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.52, 0.032, run - 0.008]} />
          {premium ? <meshLambertMaterial color="#5a5a5e" /> : <meshStandardMaterial color={gym ? '#9aa0b0' : '#4a5470'} roughness={0.5} metalness={0.45} />}
        </mesh>
        {/* riser under the nosing */}
        <mesh position={[0, -rise / 2, run / 2 - 0.006]}>
          <boxGeometry args={[0.52, rise, 0.01]} />
          {premium ? <meshLambertMaterial color="#1a1a1d" /> : <meshStandardMaterial color="#141826" roughness={0.7} metalness={0.3} />}
        </mesh>
        <mesh position={[0, -0.003, run / 2 - 0.002]}>
          <boxGeometry args={[0.5, 0.012, 0.014]} />
          <meshBasicMaterial color={accent} toneMapped={false} />
        </mesh>
        {/* lit step profile on both ends (tread edge + riser edge): the staircase reads in side shots */}
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.262, 0, 0]}>
            <mesh position={[0, -0.002, 0]}>
              <boxGeometry args={[0.008, 0.008, run]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
            <mesh position={[0, -rise / 2, run / 2]}>
              <boxGeometry args={[0.008, rise, 0.008]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>,
    );
  }
  const midS = 1.2;
  const mid = [0, topY - rise * midS - 0.25, topZ - run * midS] as const;
  return (
    <group position={[x, 0, z]}>
      {treads}
      {/* base */}
      <mesh position={[0, 0.07, topZ - run * 1.6]} castShadow receiveShadow>
        <boxGeometry args={[0.78, 0.14, 1.05]} />
        <FrameMat color={frame} premium={premium} fm={fm} />
      </mesh>
      {premium || gym ? (
        // side covers: a wedge on each side whose top edge runs just under the step nosings, from the floor at the back
        // up to the top step, as on a real revolving-stair machine; the moving steps show between them
        [-1, 1].map((sx) => (
          <group key={sx}>
            <mesh geometry={stairCover(rise, run, topY, topZ)} position={[sx * 0.3 - 0.02, 0, 0]} castShadow receiveShadow>
              <FrameMat color={frame} premium={premium} fm={fm} />
            </mesh>
            <mesh position={[sx * 0.3, (topY - 0.05 + 0.14) / 2 + 0.004, topZ + run / 2 - (topY - 0.19) / Math.tan(ang) / 2]} rotation={[-ang, 0, 0]}>
              <boxGeometry args={[0.046, 0.008, (topY - 0.19) / Math.sin(ang)]} />
              <meshBasicMaterial color={accent} toneMapped={false} />
            </mesh>
          </group>
        ))
      ) : (
        [-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.29, mid[1], mid[2]]} rotation={[-ang, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.05, 0.34, len * 4.4]} />
              <FrameMat color={frame} premium={premium} fm={fm} />
            </mesh>
          </group>
        ))
      )}
      {premium || gym ? (
        // console between the front uprights, above the handrails, tilted toward the climber
        <group position={[0, topY + 0.86, topZ + 0.3]} rotation={[0.7, 0, 0]}>
          <mesh castShadow>
            <boxGeometry args={[0.72, 0.05, 0.3]} />
            <FrameMat color={frame} premium={premium} fm={fm} />
          </mesh>
          <mesh position={[0, 0.027, 0.01]}>
            <boxGeometry args={[0.44, 0.004, 0.18]} />
            <meshBasicMaterial color="#0e1a2a" toneMapped={false} />
          </mesh>
          <mesh position={[0, 0.03, -0.11]}>
            <boxGeometry args={[0.4, 0.004, 0.012]} />
            <meshBasicMaterial color={accent} toneMapped={false} />
          </mesh>
        </group>
      ) : null}
      {/* two uprights at the front corners carry the handrails; no console in the middle, so front shots see the
          climber (as on the Ep 2 treadmill) */}
      {[-1, 1].map((sx) => (
        <group key={`r${sx}`}>
          <mesh position={[sx * 0.37, (topY + 0.8) / 2, topZ + 0.32]} castShadow>
            <boxGeometry args={[0.05, topY + 0.8, 0.05]} />
            <FrameMat color={frame} premium={premium} fm={fm} />
          </mesh>
          <mesh position={[sx * 0.37, topY + 0.8, topZ - 0.04]}>
            <boxGeometry args={[0.035, 0.035, 0.76]} />
            <meshStandardMaterial color={premium ? '#1d1d20' : '#2a3150'} metalness={0.5} roughness={0.35} />
          </mesh>
          <mesh position={[sx * 0.37, topY + 0.58, topZ + 0.32]}>
            <boxGeometry args={[0.054, 0.012, 0.054]} />
            <meshBasicMaterial color={accent} toneMapped={false} />
          </mesh>
        </group>
      ))}
    </group>
  );
};
/**
 * An office desk + swivel chair for a seated coach (lane space: the coach sits at x 0, z 0 facing +z, hips at
 * 0.52 m as in PoseRig.sitChair). The desk stands in front (top 0.74 m, from z 0.51), clear of the knees; the
 * chair's back leans with the pose (−0.14 rad).
 */
export const DeskChair: React.FC<{x: number; z: number; ghost?: number}> = ({x, z, ghost = 0}) => {
  // x-ray beats: the furniture fades to a faint glass outline so the legs read through it
  const m = {transparent: true, opacity: 1 - 0.82 * ghost, depthWrite: ghost < 0.5};
  const inner = x < 0 ? 1 : -1;
  return (
    <group position={[x, 0, z]}>
      {/* desk: top with a lit front edge, four legs */}
      <mesh position={[0, 0.74, 0.82]} castShadow receiveShadow>
        <boxGeometry args={[0.74, 0.035, 0.62]} />
        <meshStandardMaterial {...DARK} {...m} />
      </mesh>
      <mesh position={[0, 0.74, 1.131]}>
        <boxGeometry args={[0.74, 0.006, 0.004]} />
        <meshBasicMaterial color="#5f86ff" toneMapped={false} />
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [0.55, 1.09].map((zz) => (
          <mesh key={`${sx}${zz}`} position={[sx * 0.34, 0.36, zz]} castShadow>
            <boxGeometry args={[0.035, 0.72, 0.035]} />
            <meshStandardMaterial {...DARK} {...m} />
          </mesh>
        )),
      )}
      {/* laptop (the same on every desk): base + keyboard, lid opened ~107°, screen toward the coach */}
      <mesh position={[0, 0.7655, 0.695]} castShadow>
        <boxGeometry args={[0.32, 0.016, 0.22]} />
        <meshStandardMaterial color="#323a4f" roughness={0.35} metalness={0.6} {...m} />
      </mesh>
      <mesh position={[0, 0.7745, 0.67]}>
        <boxGeometry args={[0.28, 0.002, 0.11]} />
        <meshStandardMaterial color="#121624" roughness={0.6} {...m} />
      </mesh>
      <group position={[0, 0.7735, 0.805]} rotation={[0.42, 0, 0]}>
        <mesh position={[0, 0.095, 0]} castShadow>
          <boxGeometry args={[0.32, 0.19, 0.008]} />
          <meshStandardMaterial color="#3a4459" roughness={0.3} metalness={0.65} {...m} />
        </mesh>
        <mesh position={[0, 0.095, -0.0045]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.295, 0.168]} />
          <meshBasicMaterial color="#2c4cb0" toneMapped={false} {...m} />
        </mesh>
        <mesh position={[0, 0.1, 0.0045]}>
          <circleGeometry args={[0.013, 24]} />
          <meshBasicMaterial color="#aab6d4" toneMapped={false} {...m} />
        </mesh>
      </group>
      {/* a mug on the inner corner */}
      <mesh position={[inner * 0.25, 0.805, 0.96]} castShadow>
        <cylinderGeometry args={[0.038, 0.034, 0.095, 20]} />
        <meshStandardMaterial color="#d9deea" roughness={0.4} {...m} />
      </mesh>
      {/* chair: seat, low backrest (it stays below the laptop lid when the chair is empty), column, five-star base */}
      <mesh position={[0, 0.425, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.06, 0.44]} />
        <meshStandardMaterial color="#141826" roughness={0.7} {...m} />
      </mesh>
      <mesh position={[0, 0.66, -0.28]} rotation={[-0.14, 0, 0]} castShadow>
        <boxGeometry args={[0.44, 0.28, 0.05]} />
        <meshStandardMaterial color="#141826" roughness={0.7} {...m} />
      </mesh>
      <mesh position={[0, 0.48, -0.265]} rotation={[-0.14, 0, 0]}>
        <boxGeometry args={[0.05, 0.12, 0.03]} />
        <meshStandardMaterial {...DARK} {...m} />
      </mesh>
      <mesh position={[0, 0.25, -0.02]}>
        <cylinderGeometry args={[0.025, 0.025, 0.32, 12]} />
        <meshStandardMaterial {...DARK} {...m} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.sin((i * 2 * Math.PI) / 5) * 0.15, 0.06, -0.02 + Math.cos((i * 2 * Math.PI) / 5) * 0.15]} rotation={[0, (i * 2 * Math.PI) / 5, 0]}>
          <boxGeometry args={[0.035, 0.03, 0.3]} />
          <meshStandardMaterial {...DARK} {...m} />
        </mesh>
      ))}
    </group>
  );
};

export const Lab: React.FC<{lanes: {x: number; z: number; dist: number; slope?: number; desk?: boolean; ghost?: number; stair?: boolean; accent?: string; gym?: boolean}[]}> = ({lanes}) => {
  const grid = useMemo(() => {
    const g = new THREE.GridHelper(40, 80, P.grid, P.grid);
    (g.material as THREE.Material).transparent = true;
    (g.material as THREE.Material).opacity = 0.35;
    g.position.y = 0.002;
    return g;
  }, []);
  const z = lanes[0]?.z ?? 0;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, z]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color={P.floor} roughness={0.35} metalness={0.3} />
      </mesh>
      <primitive object={grid} position={[0, 0.002, z]} />
      {/* back wall (behind the walkers, they face +z) with vertical light strips */}
      <mesh position={[0, 3, z - 6]}>
        <boxGeometry args={[24, 6, 0.2]} />
        <meshStandardMaterial color="#080b16" roughness={0.9} />
      </mesh>
      {/* horizontal strips (vertical ones would cut through the heads in front shots) */}
      {[0.45, 3.4].map((y) => (
        <mesh key={y} position={[0, y, z - 5.88]}>
          <boxGeometry args={[22, 0.05, 0.02]} />
          <meshBasicMaterial color="#5f86ff" toneMapped={false} />
        </mesh>
      ))}
      {lanes.map((l, i) => (l.desk ? <DeskChair key={i} x={l.x} z={l.z} ghost={l.ghost} /> : l.stair ? <StairMaster key={i} x={l.x} z={l.z} travel={l.dist} accent={l.accent} gym={l.gym} /> : <Treadmill key={i} x={l.x} z={l.z} dist={l.dist} slope={l.slope} accent={l.accent} gym={l.gym} />))}
      {/* six overhead soft lights: fixed count */}
      {[-2.4, 0, 2.4].map((x) =>
        [-1.5, 1.8].map((dz) => <pointLight key={`${x}${dz}`} position={[x, 3.6, z + dz]} color={P.light} intensity={7} distance={9} decay={1.6} />),
      )}
    </group>
  );
};
