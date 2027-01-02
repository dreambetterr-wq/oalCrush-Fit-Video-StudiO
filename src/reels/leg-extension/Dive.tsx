import React, {useEffect, useMemo, useState} from 'react';
import {ThreeCanvas} from '@remotion/three';
import {useThree} from '@react-three/fiber';
import {continueRender, delayRender, staticFile} from 'remotion';
import * as THREE from 'three';
import {lerp} from '../../mannequin2d/solid';
import art from './art.json';
import {endsAt} from './Machine';

/**
 * The same rectus femoris as a solid: the camera leaves the side view, turns
 * round the muscle, goes through its surface and travels between the fibres.
 * Shape, colours and light are those of scripts/build-leg-extension-art.py;
 * units are the units of the machine, with y up.
 */
const rad = Math.PI / 180;
const FOV = 30;
const TAN = Math.tan((FOV / 2) * rad);
export const DIVE = {from: 23.95, in: 25.6, out: 26.85};
const START = 1.95; // px per unit when the camera starts to turn
export const MID = 0.47;
const soft = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };

/** shape of the muscle at a knee angle, y up */
export const shapeAt = (i: number, flex: number) => {
  const {o, e} = endsAt(i, flex);
  const bent = flex / 110;
  const c = {x: (o.x + e.x) / 2, y: (o.y + e.y) / 2 - 5};
  const len = Math.hypot(e.x - o.x, e.y - o.y);
  return {
    o: [o.x, -o.y], c: [c.x, -c.y], e: [e.x, -e.y],
    belly: [0.02 + 0.045 * (1 - bent), 0.93 - 0.1 * (1 - bent), (19 - 4.6 * bent) * (165 / len) ** 0.35, 0.845 - 0.07 * (1 - bent)],
  };
};
const onLine = (s: ReturnType<typeof shapeAt>, u: number) => [0, 1].map((m) => (1 - u) ** 2 * s.o[m] + 2 * u * (1 - u) * s.c[m] + u * u * s.e[m]);

/** distance to the middle of the muscle (negative: past it), turn, tilt and roll of the camera */
export const diveAt = (t: number) => {
  const D0 = 1920 / START / (2 * TAN);
  const T = DIVE.in - DIVE.from;
  const k = Math.min(1, Math.max(0, (t - DIVE.from) / T));
  // in even steps of zoom, with a soft start
  const ease = k ** 2.2;
  const D1 = 24;
  const after = Math.max(0, t - DIVE.in);
  const d = after > 0 ? D1 - 18 * (1 - Math.exp(-6 * after)) - 23 * after : Math.exp(lerp(Math.log(D0), Math.log(D1), ease));
  const q = soft((t - DIVE.from) / (DIVE.in - DIVE.from - 0.25));
  return {d, turn: 57 * q + 33 * soft((t - DIVE.in + 0.12) / 0.6), tilt: 24 * Math.sin(Math.PI * q), roll: 26 * soft((t - DIVE.in + 0.5) / 2.2), scale: 1920 / (Math.max(d, 1) * 2 * TAN)};
};

const SHAPE = `
  uniform vec2 uO; uniform vec2 uC; uniform vec2 uE; uniform vec4 uBelly;
  vec2 mid(float u){ return (1.-u)*(1.-u)*uO + 2.*u*(1.-u)*uC + u*u*uE; }
  vec2 dir(float u){ return normalize((1.-u)*(uC-uO) + u*(uE-uC)); }
  float bellAt(float u){ float s = clamp((u-uBelly.x)/(uBelly.y-uBelly.x),0.,1.); return pow(max(sin(3.14159265*pow(s,.94)),0.),1.12); }
  float halfAt(float u){ return (2.6 + 1.6*u + (uBelly.z-2.)*bellAt(u))*sqrt(clamp(min(u,1.-u)/.022,0.,1.)); }
`;
const COLOR = `
  vec3 hex(float r,float g,float b){ return vec3(r,g,b)/255.; }
  vec3 flesh(float k){
    vec3 a=hex(36.,4.,10.), b=hex(90.,11.,18.), c=hex(168.,24.,29.), d=hex(219.,58.,51.), e=hex(244.,105.,90.), f=hex(255.,165.,146.);
    if(k<.22) return mix(a,b,k/.22); if(k<.45) return mix(b,c,(k-.22)/.23); if(k<.66) return mix(c,d,(k-.45)/.21); if(k<.84) return mix(d,e,(k-.66)/.18); return mix(e,f,min((k-.84)/.16,1.));
  }
  vec3 sinew(float k){ vec3 a=hex(75.,58.,48.), b=hex(187.,166.,140.), c=hex(235.,221.,196.), d=hex(255.,248.,232.); if(k<.5) return mix(a,b,k/.5); if(k<.8) return mix(b,c,(k-.5)/.3); return mix(c,d,min((k-.8)/.2,1.)); }
  const vec3 L = vec3(-.305,.672,.672);
`;
const skinVert = `
  ${SHAPE}
  attribute vec2 ua; varying vec2 vUa; varying vec3 vN; varying vec3 vA; varying vec3 vT; varying vec3 vP; varying float vH; varying float vBell;
  void main(){
    float u = ua.x, a = ua.y; vec2 T = dir(u); vec3 N = vec3(-T.y,T.x,0.);
    float h = halfAt(u), dh = (halfAt(min(u+.004,1.))-halfAt(max(u-.004,0.)))/(.008*length(uE-uO));
    vec3 R = sin(a)*N + cos(a)*vec3(0.,0.,1.);
    vec3 p = vec3(mid(u),0.) + h*R;
    vUa = ua; vH = h; vBell = bellAt(u);
    vN = mat3(viewMatrix)*normalize(R - dh*vec3(T,0.)); vA = mat3(viewMatrix)*(cos(a)*N - sin(a)*vec3(0.,0.,1.)); vT = mat3(viewMatrix)*vec3(T,0.);
    vec4 q = viewMatrix*vec4(p,1.); vP = q.xyz; gl_Position = projectionMatrix*q;
  }`;
const skinFrag = `
  ${COLOR}
  uniform sampler2D uSkin; uniform float uLen; uniform float uEdge; uniform float uOn;
  varying vec2 vUa; varying vec3 vN; varying vec3 vA; varying vec3 vT; varying vec3 vP; varying float vH; varying float vBell;
  void main(){
    vec2 st = vec2(vUa.x, vUa.y/6.2831853+.5);
    vec3 s = texture2D(uSkin, st).rgb;
    float belly = smoothstep(0.,.45,vBell), amp = 3.4*(.35+.65*belly)*clamp(vH/15.,.25,1.1);
    float e = 1./1536.;
    float dv = (texture2D(uSkin, st+vec2(0.,e)).r - texture2D(uSkin, st-vec2(0.,e)).r)*amp/(2.*e*6.2831853*vH);
    float du = (texture2D(uSkin, st+vec2(1./2048.,0.)).r - texture2D(uSkin, st-vec2(1./2048.,0.)).r)*amp/(2./2048.*uLen);
    vec3 n0 = normalize(vN), n = normalize(n0 - dv*normalize(vA) - du*normalize(vT));
    float wide = clamp(dot(n0,L),0.,1.), dif = clamp(dot(n,L),0.,1.);
    float tone = .40*dif + .60*pow(wide,1.25);
    float groove = s.g*(.35+.65*belly), j = (s.b-.5)/4., r = 1.-abs(n0.z);
    vec3 col = flesh(tone)*(1.-.62*groove);
    float ten = max(1.-smoothstep(.055,.16,vUa.x+j+.03), smoothstep(uEdge-.075,uEdge+.06,vUa.x+j-.03));
    col = mix(col, sinew(.25+.75*tone), ten*.93);
    vec3 H = normalize(L+normalize(-vP)); 
    col += pow(clamp(dot(n,H),0.,1.),46.)*vec3(1.,.90,.84)*.46*(1.-.5*ten);
    col *= 1.-.5*smoothstep(.72,1.,r);
    float a = smoothstep(0.,.03,vUa.x)*(1.-smoothstep(.965,1.,vUa.x));
    a *= smoothstep(6.,18.,length(vP))*uOn;
    gl_FragColor = vec4(col*a, a);
  }`;
const fibreVert = `
  ${SHAPE}
  attribute vec2 ua; attribute vec4 cell; varying vec3 vN; varying vec3 vP; varying vec2 vUa; varying float vSeed; varying float vX;
  void main(){
    float u = ua.x, a = ua.y; vec2 T = dir(u); vec3 N = vec3(-T.y,T.x,0.), Z = vec3(0.,0.,1.);
    float h = halfAt(u); vec3 R = sin(a)*N + cos(a)*Z;
    vec2 off = cell.xy + .012*vec2(sin(u*17.+cell.w*40.), cos(u*13.+cell.w*70.));
    vec3 p = vec3(mid(u),0.) + h*(off.y*N + off.x*Z) + h*cell.z*R;
    vN = mat3(viewMatrix)*R; vUa = ua; vSeed = cell.w; vX = u*165.;
    vec4 q = viewMatrix*vec4(p,1.); vP = q.xyz; gl_Position = projectionMatrix*q;
  }`;
const fibreFrag = `
  ${COLOR}
  uniform float uTime; uniform float uOn; uniform float uFog; varying vec3 vN; varying vec3 vP; varying vec2 vUa; varying float vSeed; varying float vX;
  float hash(float n){ return fract(sin(n)*43758.5453); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); float n=i.x+i.y*57.; return mix(mix(hash(n),hash(n+1.),f.x),mix(hash(n+57.),hash(n+58.),f.x),f.y); }
  void main(){
    float d = length(vP); vec3 V = normalize(-vP), n = normalize(vN);
    // fine threads along the fibre and the cross bands of the sarcomeres
    float a = vUa.y/6.2831853;
    float thread = sin(a*6.2831853*11.+vSeed*30.+1.2*vnoise(vec2(vX*.5,vSeed*90.)));
    float band = smoothstep(-.3,.9,sin(vX*6.2831853/1.15 + .5*sin(a*25.) ));
    float near = 1.-smoothstep(14.,48.,d);
    float dif = clamp(dot(n,normalize(vec3(-.25,.72,.55))),0.,1.);
    float tone = .16 + .72*dif + .07*thread*near + .10*(vnoise(vec2(vX*1.7,a*18.+vSeed*50.))-.5);
    vec3 col = flesh(clamp(tone,0.,1.))*(1.-.26*band*near);
    vec3 H = normalize(normalize(vec3(-.25,.72,.55))+V);
    col += pow(clamp(dot(n,H),0.,1.),38.)*vec3(1.,.86,.80)*.60*(1.-.3*band);
    col += pow(1.-clamp(dot(n,V),0.,1.),3.)*hex(255.,70.,60.)*.30;
    // the signal that runs along the fibres
    float w = fract(vX/120. - uTime*.62 + vSeed*3.7);
    float pulse = exp(-pow((w-.5)/.045,2.));
    col += pulse*(vec3(1.,.46,.30)*.75 + vec3(1.,.9,.75)*pow(clamp(dot(n,V),0.,1.),4.)*.55);
    col = mix(hex(20.,3.,7.), col, exp(-pow(d/uFog,1.6)));
    float al = uOn*smoothstep(.8,3.2,d);
    gl_FragColor = vec4(col*al, al);
  }`;

const boneVert = `varying vec3 vN; varying vec3 vP; varying vec3 vW; void main(){ vW = (modelMatrix*vec4(position,1.)).xyz; vN = normalize(normalMatrix*normal); vec4 q = viewMatrix*vec4(vW,1.); vP = q.xyz; gl_Position = projectionMatrix*q; }`;
const boneFrag = `
  ${COLOR}
  uniform float uOn; uniform float uFrom; varying vec3 vN; varying vec3 vP; varying vec3 vW;
  float hash(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
  float vn(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
  vec3 ivory(float k){ vec3 a=hex(46.,33.,24.), b=hex(122.,98.,72.), c=hex(198.,174.,136.), d=hex(238.,223.,192.), e=hex(255.,249.,234.); if(k<.3) return mix(a,b,k/.3); if(k<.55) return mix(b,c,(k-.3)/.25); if(k<.78) return mix(c,d,(k-.55)/.23); return mix(d,e,min((k-.78)/.22,1.)); }
  void main(){
    vec3 p = vW*vec3(.16,.28,.28); float e=.25;
    vec3 g = vec3(vn(p+vec3(e,0,0))-vn(p-vec3(e,0,0)), vn(p+vec3(0,e,0))-vn(p-vec3(0,e,0)), vn(p+vec3(0,0,e))-vn(p-vec3(0,0,e)));
    vec3 n = normalize(normalize(vN) - .28*mat3(viewMatrix)*g);
    float dif = clamp(dot(n,L),0.,1.);
    vec3 col = ivory(dif*1.02)*(.95+.08*vn(vW*vec3(.5,2.,2.)));
    col += pow(clamp(dot(n,normalize(L+normalize(-vP))),0.,1.),24.)*.18;
    col *= 1.-.45*smoothstep(.62,1.,1.-abs(normalize(vN).z));
    float a = uOn*smoothstep(uFrom-10.,uFrom+10.,vW.x);
    gl_FragColor = vec4(col*a,a);
  }`;
/** femur from its painted outline: round in the third direction too */
const femur = () => {
  // the outline is smoothed a little and closed at both ends
  const mean = (i: number, m: number) => { let s = 0, w = 0; for (let k = -4; k <= 4; k++) { const q = art.femur[i + k]; if (q) { const g = Math.exp(-k * k / 7); s += q[m] * g; w += g; } } return s / w; };
  const Q = art.femur.map((q, i) => [q[0], mean(i, 1), mean(i, 2)]), last = Q[Q.length - 1];
  const P = [[Q[0][0] - 2, Q[0][1], 0.01], [Q[0][0] - 1.4, Q[0][1], Q[0][2] * 0.6], ...Q, [last[0] + 1.4, last[1], last[2] * 0.6], [last[0] + 2, last[1], 0.01]], na = 40, pos: number[] = [], idx: number[] = [];
  P.forEach(([x, y, r]) => { for (let k = 0; k <= na; k++) { const a = (k / na) * 2 * Math.PI; pos.push(x, -y + r * Math.sin(a), Math.min(r, 8 + 0.55 * r) * Math.cos(a)); } });
  for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < na; k++) { const a = i * (na + 1) + k, b = a + na + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
};

const grid = (nu: number, na: number, cells?: number[][]) => {
  const ua: number[] = [], cell: number[] = [], idx: number[] = [];
  (cells ?? [[0, 0, 0, 0]]).forEach((c) => {
    const base = ua.length / 2;
    for (let i = 0; i <= nu; i++) for (let k = 0; k <= na; k++) { ua.push(i / nu, (k / na - 0.5) * 2 * Math.PI); cell.push(...c); }
    for (let i = 0; i < nu; i++) for (let k = 0; k < na; k++) { const a = base + i * (na + 1) + k, b = a + na + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('ua', new THREE.Float32BufferAttribute(ua, 2));
  g.setAttribute('cell', new THREE.Float32BufferAttribute(cell, 4));
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((ua.length / 2) * 3), 3));
  g.setIndex(idx);
  return g;
};
/** bundles packed side by side; a lane stays free for the camera, and the way in to it */
const CELLS = (() => {
  const out: number[][] = [];
  const s = 0.185;
  for (let r = -6; r <= 6; r++) for (let q = -6; q <= 6; q++) {
    const n = Math.abs(Math.sin(r * 127.1 + q * 311.7) * 43758.5453) % 1, m = Math.abs(Math.sin(r * 269.5 + q * 183.3) * 43758.5453) % 1;
    const x = (q + (r & 1) / 2) * s + (n - 0.5) * 0.04, y = r * s * 0.866 + (m - 0.5) * 0.04;
    const d = Math.hypot(x, y);
    if (d < 0.9 && d > 0.15 && !(x > 0 && Math.abs(y) < (x > 0.3 ? 0.3 : 0.17))) out.push([x, y, 0.074 + 0.022 * n, m]);
  }
  return out;
})();

const Rig: React.FC<{t: number; flex: number; skin: THREE.Texture}> = ({t, flex, skin}) => {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const geo = useMemo(() => ({skin: grid(220, 96), fibres: grid(130, 30, CELLS), femur: femur(), patella: new THREE.SphereGeometry(1, 40, 28)}), []);
  const mat = useMemo(() => {
    const shape = {uO: {value: new THREE.Vector2()}, uC: {value: new THREE.Vector2()}, uE: {value: new THREE.Vector2()}, uBelly: {value: new THREE.Vector4()}};
    const common = {transparent: true, premultipliedAlpha: true, toneMapped: false};
    return {
      shape,
      bone: new THREE.ShaderMaterial({...common, vertexShader: boneVert, fragmentShader: boneFrag, side: THREE.DoubleSide, uniforms: {uOn: {value: 1}, uFrom: {value: 30}}}),
      skin: new THREE.ShaderMaterial({...common, vertexShader: skinVert, fragmentShader: skinFrag, side: THREE.DoubleSide, uniforms: {...shape, uSkin: {value: skin}, uLen: {value: 165}, uEdge: {value: 0.8}, uOn: {value: 1}}}),
      fibres: new THREE.ShaderMaterial({...common, vertexShader: fibreVert, fragmentShader: fibreFrag, side: THREE.DoubleSide, uniforms: {...shape, uTime: {value: 0}, uFog: {value: 46}, uOn: {value: 1}}}),
    };
  }, [skin]);
  const s = shapeAt(1, flex);
  mat.shape.uO.value.set(s.o[0], s.o[1]); mat.shape.uC.value.set(s.c[0], s.c[1]); mat.shape.uE.value.set(s.e[0], s.e[1]);
  mat.shape.uBelly.value.set(s.belly[0], s.belly[1], s.belly[2], s.belly[3]);
  mat.skin.uniforms.uEdge.value = s.belly[3];
  mat.fibres.uniforms.uTime.value = t;
  const {d, turn, tilt, roll} = diveAt(t);
  // the fibres only exist for the eye once the camera is at the surface
  mat.fibres.uniforms.uOn.value = soft((95 - d) / 30);
  mat.fibres.uniforms.uFog.value = lerp(52, 200, soft((d - 10) / 50));
  const {knee} = endsAt(1, flex);
  // behind the pelvis at first; gone when the camera is inside
  mat.bone.uniforms.uFrom.value = lerp(34, -60, soft((turn - 4) / 30));
  mat.bone.uniforms.uOn.value = soft((d - 45) / 60);
  const m = onLine(s, MID);
  const [a, b] = [turn * rad, tilt * rad];
  const f = new THREE.Vector3(Math.sin(a) * Math.cos(b), -Math.sin(b), -Math.cos(a) * Math.cos(b));
  camera.fov = FOV; camera.near = d > 200 ? 20 : 0.4; camera.far = 2600;
  camera.position.set(m[0], m[1], 0).addScaledVector(f, -d);
  camera.up.set(0, 1, 0);
  camera.lookAt(camera.position.clone().add(f));
  camera.rotateZ(roll * rad);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  return (
    <>
      <mesh geometry={geo.femur} material={mat.bone} frustumCulled={false} visible={d > 45} />
      <mesh geometry={geo.patella} material={mat.bone} frustumCulled={false} visible={d > 45} position={[knee[0], -knee[1], 0]} rotation={[0, 0, -knee[2] * rad]} scale={[13.5, 7.5, 12]} renderOrder={3} />
      <mesh geometry={geo.fibres} material={mat.fibres} frustumCulled={false} renderOrder={1} visible={d < 95} />
      <mesh geometry={geo.skin} material={mat.skin} frustumCulled={false} renderOrder={2} visible={d > 2} />
    </>
  );
};

/** centre = screen height of the middle of the muscle */
export const Dive: React.FC<{t: number; flex: number; centre: number; opacity: number}> = ({t, flex, centre, opacity}) => {
  const [skin, setSkin] = useState<THREE.Texture | null>(null);
  const [h] = useState(() => delayRender('muscle surface'));
  useEffect(() => {
    new THREE.TextureLoader().load(staticFile('textures/legext/rf-skin.webp'), (x) => {
      x.wrapT = THREE.RepeatWrapping; x.flipY = false; x.anisotropy = 8; x.generateMipmaps = true; x.minFilter = THREE.LinearMipmapLinearFilter;
      setSkin(x); continueRender(h);
    });
  }, [h]);
  return (
    <div style={{position: 'absolute', left: 0, top: centre - 960, width: 1080, height: 1920, opacity, backgroundColor: `rgba(20,3,7,${soft((40 - diveAt(t).d) / 22)})`}}>
      {skin ? <ThreeCanvas width={1080} height={1920} linear flat gl={{alpha: true, antialias: true, preserveDrawingBuffer: true}}><Rig t={t} flex={flex} skin={skin} /></ThreeCanvas> : null}
    </div>
  );
};
