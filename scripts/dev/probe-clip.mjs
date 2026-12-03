import fs from 'node:fs'; import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const [clipName='jog'] = process.argv.slice(2);
const buf = fs.readFileSync('public/coach/coach3.glb');
const gltf = await new GLTFLoader().parseAsync(buf.buffer.slice(buf.byteOffset, buf.byteOffset+buf.byteLength), '');
const root = gltf.scene; root.updateMatrixWorld(true);
const bones = {}; root.traverse(o=>{ if(o.isBone) bones[o.name.replace('mixamorig','')]=o; });
const wp = (n)=> new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld);
const f = (v)=>`(${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)})`;
console.log('rest: hips',f(wp('Hips')),'Lupleg',f(wp('LeftUpLeg')),'Lleg',f(wp('LeftLeg')),'Lfoot',f(wp('LeftFoot')),'Ltoe',f(wp('LeftToeBase')),'LtoeEnd',f(wp(bones.LeftToe_End?'LeftToe_End':'LeftToeBase')));
console.log('Larm',f(wp('LeftArm')),'Lfore',f(wp('LeftForeArm')),'Lhand',f(wp('LeftHand')),'Lshoulder',f(wp('LeftShoulder')),'neck',f(wp('Neck')),'head',f(wp('Head')));
let parents=[];let p=bones.Hips; while(p){parents.push(`${p.name}:s${p.scale.x.toFixed(3)} q${p.quaternion.toArray().map(x=>x.toFixed(2))}`);p=p.parent;} console.log(parents.join(' <- '));
console.log(Object.keys(bones).join(','));
const json = JSON.parse(fs.readFileSync(`public/coach/anims/${clipName}.anim.json`));
const clip = THREE.AnimationClip.parse(json);
const hp = clip.tracks.find(t=>t.name==='mixamorigHips.position');
console.log('hips rest local pos', f(bones.Hips.position), 'track first', hp && hp.values.slice(0,3));
const R = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), Math.PI/2*(+process.argv[3]||1));
const hq = clip.tracks.find(t=>t.name==='mixamorigHips.quaternion'); const q=new THREE.Quaternion();
for (let i=0;i<hq.values.length;i+=4){ q.fromArray(hq.values,i); q.premultiply(R); q.toArray(hq.values,i); }
clip.tracks = clip.tracks.filter(t=>!t.name.endsWith('.position') && !t.name.endsWith('.scale'));
const mixer = new THREE.AnimationMixer(root); mixer.clipAction(clip).play();
for (let t=0;t<=clip.duration;t+=clip.duration/26){ mixer.setTime(t); root.updateMatrixWorld(true);
  console.log(t.toFixed(2),'L',f(wp('LeftFoot')),'R',f(wp('RightFoot')),'Lknee',f(wp('LeftLeg')),'hand',f(wp('LeftHand'))); }
