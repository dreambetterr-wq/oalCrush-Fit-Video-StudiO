import React, {useMemo} from 'react';
import * as THREE from 'three';

/**
 * Treadmill in the GOALCRUSH line-art style: dark matte solids, thin white
 * edges, a scrolling slatted belt and a console with a live display.
 *
 * Local frame: the rear roller axis sits on the floor at the origin and the
 * user faces +z. The deck tilts about the rear axis (incline in radians),
 * so the front rises the way a real incline motor lifts it.
 */
export const TM = {
  deckTop: 0.2,
  deckLen: 1.95,
  beltLen: 1.62,
  beltStart: 0.12,
  beltWidth: 0.54,
  frameWidth: 0.8,
  standAt: 0.95, // where the user's mid-stance sits, measured along the deck from the rear
  railHeight: 1.12,
  railX: 0.4,
} as const;

/** Where to put the coach's root for a given incline (treadmill-local). */
export const treadmillAnchor = (incline: number, s: number = TM.standAt) =>
  new THREE.Vector3(0, TM.deckTop, s).applyAxisAngle(new THREE.Vector3(1, 0, 0), -incline);

/** Grade (rise/run) → angle. 12% → 6.84°. */
export const gradeToAngle = (grade: number) => Math.atan(grade);

const edgeMat = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.6});
const edgeSoft = new THREE.LineBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.28});

/** A dark solid with crisp white edge lines. */
const Solid: React.FC<{geometry: THREE.BufferGeometry; material: THREE.Material; position?: [number, number, number]; rotation?: [number, number, number]; soft?: boolean; threshold?: number}> = ({
  geometry,
  material,
  position,
  rotation,
  soft,
  threshold = 25,
}) => {
  const edges = useMemo(() => new THREE.EdgesGeometry(geometry, threshold), [geometry, threshold]);
  return (
    <group position={position} rotation={rotation}>
      <mesh geometry={geometry} material={material} castShadow receiveShadow />
      <lineSegments geometry={edges} material={soft ? edgeSoft : edgeMat} />
    </group>
  );
};

const roundedBox = (w: number, h: number, d: number, r: number) => {
  const shape = new THREE.Shape();
  const x = -d / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + d - r, y);
  shape.quadraticCurveTo(x + d, y, x + d, y + r);
  shape.lineTo(x + d, y + h - r);
  shape.quadraticCurveTo(x + d, y + h, x + d - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(shape, {depth: w, bevelEnabled: false, curveSegments: 6});
  g.translate(0, 0, -w / 2);
  g.rotateY(Math.PI / 2); // profile in the z–y plane, extruded along x
  return g;
};

export type ConsoleDraw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export type TreadmillProps = {
  incline: number; // radians
  beltTravel: number; // metres the belt surface has moved (speed × time)
  drawConsole?: ConsoleDraw;
  consoleKey?: string; // changes → redraw
  /** hide the console box on top of the uprights (keeps a coach behind it visible from the front) */
  noConsole?: boolean;
};

export const Treadmill: React.FC<TreadmillProps> = ({incline, beltTravel, drawConsole, consoleKey, noConsole = false}) => {
  const parts = useMemo(() => {
    const body = new THREE.MeshStandardMaterial({color: '#141414', roughness: 0.72, metalness: 0.15});
    const dark = new THREE.MeshStandardMaterial({color: '#0b0b0b', roughness: 0.85, metalness: 0.05});
    const metal = new THREE.MeshStandardMaterial({color: '#2a2a2a', roughness: 0.4, metalness: 0.6});
    // belt texture: fine transverse slats
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 512;
    const g = c.getContext('2d')!;
    g.fillStyle = '#121212';
    g.fillRect(0, 0, 64, 512);
    for (let i = 0; i < 512; i += 16) {
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(0, i, 64, 2);
    }
    g.fillStyle = 'rgba(255,255,255,0.22)';
    g.fillRect(0, 0, 64, 4); // seam marker, makes the motion legible
    const beltTex = new THREE.CanvasTexture(c);
    beltTex.wrapS = beltTex.wrapT = THREE.RepeatWrapping;
    beltTex.colorSpace = THREE.SRGBColorSpace;
    beltTex.anisotropy = 4;
    const belt = new THREE.MeshStandardMaterial({map: beltTex, roughness: 0.92, metalness: 0});
    // console display
    const dc = document.createElement('canvas');
    dc.width = 512;
    dc.height = 200;
    const dispTex = new THREE.CanvasTexture(dc);
    dispTex.colorSpace = THREE.SRGBColorSpace;
    const display = new THREE.MeshBasicMaterial({map: dispTex, toneMapped: false});

    const frameSide = roundedBox(0.07, 0.17, TM.deckLen, 0.04);
    const hood = roundedBox(TM.frameWidth, 0.17, 0.34, 0.06);
    const deck = new THREE.BoxGeometry(TM.beltWidth + 0.04, 0.06, TM.beltLen);
    const beltGeo = new THREE.PlaneGeometry(TM.beltWidth, TM.beltLen, 1, 1);
    beltGeo.rotateX(-Math.PI / 2);
    const upright = roundedBox(0.06, 1.16, 0.09, 0.025);
    const rail = new THREE.CylinderGeometry(0.019, 0.019, 0.52, 16);
    rail.rotateX(Math.PI / 2);
    const consoleBody = roundedBox(0.74, 0.3, 0.07, 0.03);
    const consoleScreen = new THREE.PlaneGeometry(0.46, 0.18);
    const roller = new THREE.CylinderGeometry(0.05, 0.05, TM.frameWidth - 0.02, 20);
    roller.rotateZ(Math.PI / 2);
    const foot = new THREE.BoxGeometry(TM.frameWidth + 0.04, 0.04, 0.12);
    const strut = new THREE.BoxGeometry(0.05, 1, 0.05);
    return {body, dark, metal, belt, beltTex, display, dispTex, dc, frameSide, hood, deck, beltGeo, upright, rail, consoleBody, consoleScreen, roller, foot, strut};
  }, []);

  // belt moves toward the rear (−z) under the user's feet
  parts.beltTex.repeat.set(1, TM.beltLen / 0.5);
  parts.beltTex.offset.y = (((-beltTravel / 0.5) % 1) + 1) % 1;

  useMemo(() => {
    const ctx = parts.dc.getContext('2d')!;
    ctx.fillStyle = '#060806';
    ctx.fillRect(0, 0, parts.dc.width, parts.dc.height);
    drawConsole?.(ctx, parts.dc.width, parts.dc.height);
    parts.dispTex.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consoleKey, parts]);

  const deckMidY = TM.deckTop - 0.03;
  const frontLift = Math.sin(incline) * (TM.deckLen - 0.12);
  return (
    <group>
      {/* floor feet: rear stays planted, front lift strut shows the incline */}
      <Solid geometry={parts.foot} material={parts.dark} position={[0, 0.02, 0.06]} soft />
      <group position={[0, 0, TM.deckLen - 0.16]}>
        <Solid geometry={parts.foot} material={parts.dark} position={[0, 0.02, 0]} soft />
        {frontLift > 0.004 ? (
          <group position={[0, 0.04 + frontLift / 2, 0.02]} scale={[1, frontLift + 0.04, 1]}>
            <mesh geometry={parts.strut} material={parts.metal} position={[0.26, 0, 0]} />
            <mesh geometry={parts.strut} material={parts.metal} position={[-0.26, 0, 0]} />
          </group>
        ) : null}
      </group>
      {/* everything above the floor pivots about the rear roller */}
      <group rotation={[-incline, 0, 0]}>
        <Solid geometry={parts.frameSide} material={parts.body} position={[TM.frameWidth / 2 - 0.035, deckMidY - 0.02, TM.deckLen / 2]} />
        <Solid geometry={parts.frameSide} material={parts.body} position={[-TM.frameWidth / 2 + 0.035, deckMidY - 0.02, TM.deckLen / 2]} />
        <mesh geometry={parts.deck} material={parts.dark} position={[0, TM.deckTop - 0.035, TM.beltStart + TM.beltLen / 2]} receiveShadow />
        <mesh geometry={parts.beltGeo} material={parts.belt} position={[0, TM.deckTop, TM.beltStart + TM.beltLen / 2]} receiveShadow />
        <mesh geometry={parts.roller} material={parts.metal} position={[0, TM.deckTop - 0.05, TM.beltStart]} />
        <Solid geometry={parts.hood} material={parts.body} position={[0, TM.deckTop + 0.02, TM.deckLen - 0.17]} />
        {/* uprights lean back toward the user, console on top */}
        <group position={[0, TM.deckTop + 0.08, TM.deckLen - 0.14]} rotation={[-0.2, 0, 0]}>
          <Solid geometry={parts.upright} material={parts.body} position={[TM.railX, 0.58, 0]} />
          <Solid geometry={parts.upright} material={parts.body} position={[-TM.railX, 0.58, 0]} />
          {noConsole ? null : (
            <group position={[0, 1.18, -0.02]} rotation={[0.75, 0, 0]}>
              <Solid geometry={parts.consoleBody} material={parts.body} />
              <mesh geometry={parts.consoleScreen} material={parts.display} position={[0, 0.0, -0.037]} rotation={[0, Math.PI, 0]} />
            </group>
          )}
        </group>
        {/* side handrails (the walker does not hold them) */}
        {[TM.railX, -TM.railX].map((x) => (
          <group key={x} position={[x, TM.deckTop + TM.railHeight - 0.08, TM.deckLen - 0.42]}>
            <mesh geometry={parts.rail} material={parts.metal} castShadow />
            <lineSegments geometry={new THREE.EdgesGeometry(parts.rail, 40)} material={edgeSoft} />
          </group>
        ))}
      </group>
    </group>
  );
};
