# GoalCrush Fit — 3D Coach kit

The GoalCrush brand character: a white, faceless, muscular mannequin with black shorts.
Use it in every GoalCrush video. Never show a real person.

## Files
- `models/coach3.glb` — MAIN character (Mixamo rig, no hair). Use this one.
- `models/coach.glb` — older version (has hair, white shorts). Only useful because it contains a **jog** clip.
  Embedded clips: burpee, jog, jumpingjack, plank, pushup, squat, stretch_arm, stretch_neck.
- `animations/*.anim.json` — 30 mocap clips for coach3.glb (squat, pushup, lunge, plank, burpee,
  glutebridge, mountainclimber, jumpingjack, highknees, russiantwist, …).
- `example/load-coach3.html` — working loader (three.js r128): loads coach3.glb, paints the shorts black,
  plays an animation clip.

## How to use (three.js r128)
```js
const gltf = await new Promise(r => new THREE.GLTFLoader().load('models/coach3.glb', r));
const clip = THREE.AnimationClip.parse(await (await fetch('animations/squat.anim.json')).json());
const mixer = new THREE.AnimationMixer(gltf.scene);
mixer.clipAction(clip).play();
// render loop: mixer.update(dt)  — or mixer.setTime(t) for frame-exact video rendering
```
- Track names are `mixamorigHips`, `mixamorigSpine` … (no ":" in names, no renaming needed).
- Replacement materials must set `skinning: true` (r128).
- Black shorts: vertex colors on the mesh, bind-pose height range 0.385–0.585 of body height,
  |x| < 0.16 × height (see example).

## Missing for Reel #03 (12-3-30)
- There is **no walking clip** yet. For the uphill walk, download from mixamo.com:
  character "Y Bot" or upload coach3.glb, animation **"Walking"** (In Place ✔), FBX, then convert to glTF.
- For the runner, use the `jog` clip from `models/coach.glb`, or Mixamo "Running" (In Place ✔).
- Do NOT fake the walk by slowing down the jog: it looks wrong.

## Brand
- Colors: dark green #0A2417, lime #B5FF3A, white. For line-art videos: black bg, white lines, blue #3D7BFF muscles.
- Fonts: Outfit 800 (titles), Inter 600 (captions).
