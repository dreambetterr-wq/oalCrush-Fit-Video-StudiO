/**
 * How a muscle gets built — GoalCrush Fit explainer (1080×1920, 30 fps).
 * The user's 12 illustrations in order, 8 s each (96 s). Each still is brought to life in 2D:
 *  · head movement — the head is a feathered layer that sways/nods around the neck
 *  · blinking — skin-coloured eyelids close over the eyes for ~0.2 s every few seconds (scenes with open eyes)
 *  · arm curl loop — on the dumbbell scenes the forearm + dumbbell is a feathered layer that lowers and curls
 *    around the elbow
 *  · slow push-in per scene and smooth cross-fades between scenes
 * Text: a title per scene (top) + English subtitles (bold white, black outline) synced to the voice-over words.
 * No watermark. Safe zone: text above y 1536 and left of x 950.
 */
import React from 'react';
import {AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {clamp01, EMPH, lin} from '../reel10v2/story';
import vo from './vo.json';

export const MUSCLE_SCENE = 8;
export const MUSCLE_SECONDS = 12 * MUSCLE_SCENE;
const XF = 0.4; // cross-fade (s)
const A = '#8CF24A';
const FONT = `"Poppins", sans-serif`;

type Word = {text: string; start: number; end: number};
type Line = {id: string; file: string; cap: string; start: number; duration: number; words: Word[]};
const VO = vo as Line[];

type Eye = [x: number, y: number, rx: number, ry: number];
type Rig = {
  title: string;
  skin?: string;
  eyes?: Eye[];
  /** head: feathered ellipse (cx, cy, rx, ry) rotating around the neck pivot (px, py) */
  head: {cx: number; cy: number; rx: number; ry: number; px: number; py: number; amp?: number};
  /** arm curl: feathered ellipse around forearm + dumbbell, rotating around the elbow (px, py); dir = lowering direction */
  arm?: {cx: number; cy: number; rx: number; ry: number; px: number; py: number; dir: 1 | -1; amp?: number};
};

const RIGS: Rig[] = [
  {title: 'HOW A MUSCLE GETS BUILT', skin: '#ffd3b0', eyes: [[490, 375, 12, 12], [560, 375, 12, 12]], head: {cx: 475, cy: 380, rx: 165, ry: 205, px: 480, py: 545}},
  {title: 'THE SIGNAL TO GROW', head: {cx: 680, cy: 610, rx: 150, ry: 170, px: 680, py: 770}},
  {title: '10 LB: 8 → 10 → 12 REPS', skin: '#fcbc96', eyes: [[456, 568, 15, 17], [540, 544, 16, 17]], head: {cx: 530, cy: 500, rx: 185, ry: 185, px: 560, py: 660}, arm: {cx: 265, cy: 790, rx: 175, ry: 250, px: 340, py: 1000, dir: -1}},
  {title: '45 LB? TOO MUCH, TOO FAST', head: {cx: 480, cy: 450, rx: 200, ry: 230, px: 520, py: 690}, },
  {title: 'STUCK: YOU SKIPPED STEPS', skin: '#fdbd93', eyes: [[344, 518, 22, 22], [470, 494, 23, 22]], head: {cx: 440, cy: 440, rx: 240, ry: 260, px: 470, py: 650}, },
  {title: 'THE FIX: DOUBLE PROGRESSION', skin: '#fbd0ad', eyes: [[545, 444, 14, 13]], head: {cx: 520, cy: 420, rx: 180, ry: 190, px: 540, py: 590}, arm: {cx: 830, cy: 690, rx: 200, ry: 250, px: 720, py: 880, dir: 1}},
  {title: '12 REPS? ADD 2.5 LB', skin: '#fad1b1', eyes: [[371, 329, 9, 10]], head: {cx: 310, cy: 330, rx: 130, ry: 150, px: 320, py: 470}},
  {title: 'RIR 2: STOP 2 REPS EARLY', head: {cx: 520, cy: 380, rx: 190, ry: 210, px: 560, py: 580}, arm: {cx: 225, cy: 720, rx: 185, ry: 250, px: 240, py: 940, dir: -1}},
  {title: '3–4 SETS / MUSCLE / WEEK', skin: '#fbd4b0', eyes: [[501, 584, 13, 12], [575, 580, 13, 13]], head: {cx: 540, cy: 570, rx: 160, ry: 180, px: 540, py: 730}, arm: {cx: 280, cy: 760, rx: 150, ry: 175, px: 300, py: 880, dir: -1}},
  {title: 'MUSCLE GROWS WHEN YOU SLEEP', head: {cx: 630, cy: 850, rx: 140, ry: 160, px: 640, py: 1000, amp: 1.5}},
  {title: 'PROTEIN = THE BRICKS', skin: '#fbd0ae', eyes: [[658, 668, 13, 8], [734, 681, 11, 8]], head: {cx: 640, cy: 600, rx: 190, ry: 220, px: 650, py: 790}},
  {title: 'TRAIN · SLEEP · EAT · 90 DAYS', skin: '#ffc396', eyes: [[442, 695, 21, 25], [555, 695, 21, 25]], head: {cx: 505, cy: 620, rx: 185, ry: 215, px: 520, py: 830}},
];

const img = (i: number) => staticFile(`muscle/s${String(i + 1).padStart(2, '0')}.jpg`);
const feather = (cx: number, cy: number, rx: number, ry: number) => `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px ${cy}px, #000 72%, transparent 100%)`;
/** head mask: the whole head sits in the solid part, so its outline moves as one piece (no ghost edge) */
const featherHead = (cx: number, cy: number, rx: number, ry: number) => `radial-gradient(ellipse ${rx}px ${ry}px at ${cx}px ${cy}px, #000 80%, transparent 100%)`;
const full: React.CSSProperties = {position: 'absolute', left: 0, top: 0, width: 1080, height: 1920};

/** 0…1…0 over a blink at time b (≈0.2 s) */
const blinkK = (t: number, b: number) => {
  const u = (t - b) / 0.12;
  return 0.9 * (u < 0 || u > 2 ? 0 : u < 1 ? u : 2 - u);
};

const Scene: React.FC<{i: number; t: number}> = ({i, t}) => {
  const r = RIGS[i];
  const src = img(i);
  // head: slow sway + small nod
  const ph = i * 1.7;
  const amp = r.head.amp ?? 3;
  const ha = amp * Math.sin((2 * Math.PI * t) / 3.4 + ph);
  const hy = 8 * Math.sin((2 * Math.PI * t) / 2.3 + ph);
  // blink times in this scene (scene-local seconds)
  const blinks = [1.2, 4.2, 7.2]; // every 3 s
  const closed = Math.max(...blinks.map((b) => blinkK(t, b)));
  // arm curl loop: lowers and curls back every 1.8 s
  const curl = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 1.8);
  const head = (
    <div style={{...full, transformOrigin: `${r.head.px}px ${r.head.py}px`, transform: `translateY(${hy}px) rotate(${ha}deg) scale(1.03)`, WebkitMaskImage: featherHead(r.head.cx, r.head.cy, r.head.rx * 1.25, r.head.ry * 1.2), maskImage: featherHead(r.head.cx, r.head.cy, r.head.rx * 1.25, r.head.ry * 1.2)}}>
      <Img src={src} style={full} />
      {r.eyes && closed > 0
        ? r.eyes.map(([x, y, rx, ry], k) => (
            <div key={k} style={{position: 'absolute', left: x - rx - 3, top: y - ry - 3, width: 2 * rx + 6, height: (2 * ry + 6) * closed, borderRadius: `${rx + 3}px ${rx + 3}px ${rx + 3}px ${rx + 3}px / ${ry + 3}px ${ry + 3}px ${(ry + 3) * 0.6}px ${(ry + 3) * 0.6}px`, background: r.skin, borderBottom: closed > 0.55 ? `${Math.max(2, rx / 5)}px solid #2b1a12` : undefined, boxSizing: 'border-box'}} />
          ))
        : null}
    </div>
  );
  const arm = r.arm ? (
    <div style={{...full, transformOrigin: `${r.arm.px}px ${r.arm.py}px`, transform: `rotate(${r.arm.dir * (r.arm.amp ?? 6) * curl}deg) scale(1.02)`, WebkitMaskImage: feather(r.arm.cx, r.arm.cy, r.arm.rx, r.arm.ry), maskImage: feather(r.arm.cx, r.arm.cy, r.arm.rx, r.arm.ry)}}>
      <Img src={src} style={full} />
    </div>
  ) : null;
  const zoom = 1 + 0.045 * (t / MUSCLE_SCENE);
  return (
    <div style={{...full, overflow: 'hidden'}}>
      <div style={{...full, transform: `scale(${zoom})`, transformOrigin: '50% 42%'}}>
        <Img src={src} style={full} />
        {head}
        {arm}
      </div>
    </div>
  );
};

const OUT = '0 0 2px #000';
const outline = (w: number) =>
  Array.from({length: 16}, (_, k) => {
    const a = (k / 16) * 2 * Math.PI;
    return `${(Math.cos(a) * w).toFixed(1)}px ${(Math.sin(a) * w).toFixed(1)}px 0 #000`;
  }).join(', ') + `, ${OUT}, 0 6px 14px rgba(0,0,0,0.5)`;
const SUB_SHADOW = outline(5);

/** spoken word → on-screen form (numbers as digits) */
const NUM: Record<string, string> = {one: '1', two: '2', three: '3', four: '4', five: '5', seven: '7', eight: '8', nine: '9', ten: '10', twelve: '12', 'forty-five': '45', 'thirty-five': '35', ninety: '90'};
const subWords = (l: Line) => {
  const out: Word[] = [];
  const w = l.words;
  for (let k = 0; k < w.length; k++) {
    const n = (x?: Word) => (x ? NUM[x.text.toLowerCase()] : undefined);
    // "two point five" → 2.5
    if (n(w[k]) && w[k + 1]?.text === 'point' && n(w[k + 2])) {
      out.push({text: `${n(w[k])}.${n(w[k + 2])}`, start: w[k].start, end: w[k + 2].end});
      k += 2;
      continue;
    }
    // "R I R" → RIR
    if (w[k].text === 'R' && w[k + 1]?.text === 'I' && w[k + 2]?.text === 'R') {
      out.push({text: 'RIR', start: w[k].start, end: w[k + 2].end});
      k += 2;
      continue;
    }
    out.push({...w[k], text: n(w[k]) ?? w[k].text});
  }
  return out;
};
/** chunks of ≤ 3 words (a pause > 0.25 s also breaks a chunk) */
const CHUNKS = VO.map((l) => {
  const ws = subWords(l);
  const chunks: {text: string; start: number; end: number}[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) chunks.push({text: cur.map((x) => x.text).join(' '), start: l.start + cur[0].start, end: l.start + cur[cur.length - 1].end});
    cur = [];
  };
  ws.forEach((w, k) => {
    if (cur.length && (cur.length >= 3 || w.start - cur[cur.length - 1].end > 0.25)) flush();
    cur.push(w);
    if (k === ws.length - 1) flush();
  });
  // each chunk stays until the next one starts (or 0.35 s after the line)
  return chunks.map((c, k) => ({...c, end: k < chunks.length - 1 ? chunks[k + 1].start : c.end + 0.35}));
}).flat();

const Subtitle: React.FC<{t: number}> = ({t}) => {
  const c = CHUNKS.find((x) => t >= x.start && t < x.end);
  if (!c) return null;
  const e = EMPH(lin(t, c.start, c.start + 0.12));
  return (
    <div style={{position: 'absolute', left: 40, width: 880, top: 1330, display: 'flex', justifyContent: 'center'}}>
      <div style={{color: '#fff', font: `900 72px/1.15 ${FONT}`, textAlign: 'center', textShadow: SUB_SHADOW, transform: `scale(${0.85 + 0.15 * e})`, maxWidth: 880, letterSpacing: 0.5}}>{c.text}</div>
    </div>
  );
};

const Title: React.FC<{text: string; t: number}> = ({text, t}) => {
  const e = EMPH(lin(t, 0.25, 0.65));
  const o = Math.min(e, 1 - clamp01((t - (MUSCLE_SCENE - 0.35)) / 0.3));
  if (o <= 0.001) return null;
  return (
    <div style={{position: 'absolute', left: 70, width: 880, top: 70, display: 'flex', justifyContent: 'center', opacity: o, transform: `translateY(${(1 - e) * -24}px)`}}>
      <div style={{padding: '12px 30px 16px', borderRadius: 22, background: 'rgba(10,11,12,0.86)', border: `4px solid ${A}`, color: '#fff', font: `900 54px/1.1 ${FONT}`, whiteSpace: 'nowrap', boxShadow: '0 8px 24px rgba(0,0,0,0.35)'}}>{text}</div>
    </div>
  );
};

export const MuscleBuilt: React.FC<{sound?: boolean}> = ({sound = true}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const idx = Math.min(11, Math.floor(t / MUSCLE_SCENE));
  const layers: React.ReactNode[] = [];
  for (let i = Math.max(0, idx - 1); i <= Math.min(11, idx + 1); i++) {
    const s0 = i * MUSCLE_SCENE;
    const lt = t - s0;
    if (lt < -XF / 2 || lt > MUSCLE_SCENE + XF / 2) continue;
    // cross-fade: the incoming scene fades in over the outgoing one
    const o = i === 0 ? 1 : clamp01((lt + XF / 2) / XF);
    layers.push(
      <div key={i} style={{...full, opacity: o}}>
        <Scene i={i} t={lt + XF / 2} />
      </div>,
    );
  }
  const local = t - idx * MUSCLE_SCENE;
  const follow = idx === 11 && local > 6.3;
  return (
    <AbsoluteFill style={{background: '#000', overflow: 'hidden'}}>
      {layers}
      <Title text={RIGS[idx].title} t={local} />
      {follow ? (
        <div style={{position: 'absolute', left: 475, top: 1210, transform: `translate(-50%, -50%) scale(${0.8 + 0.2 * EMPH(lin(local, 6.3, 6.6))})`, padding: '14px 40px 18px', borderRadius: 24, background: A, color: '#0b0c0d', font: `900 64px/1 ${FONT}`, boxShadow: '0 8px 30px rgba(0,0,0,0.4)'}}>FOLLOW</div>
      ) : null}
      <Subtitle t={t} />
      {sound ? <Sound /> : null}
    </AbsoluteFill>
  );
};

const Sound: React.FC = () => {
  const {fps} = useVideoConfig();
  const musicVol = (f: number) => {
    const s = f / fps;
    let d = 9;
    for (const l of VO) d = Math.min(d, s < l.start ? l.start - s : s > l.start + l.duration ? s - l.start - l.duration : 0);
    return (0.06 + 0.1 * clamp01(d / 0.4)) * clamp01(s / 0.5) * clamp01((MUSCLE_SECONDS - s) / 1.2);
  };
  return (
    <>
      {VO.map((l) => (
        <Sequence key={l.id} from={Math.round(l.start * fps)} durationInFrames={Math.ceil((l.duration + 0.3) * fps)}>
          <Audio src={staticFile(l.file)} />
        </Sequence>
      ))}
      {Array.from({length: 11}, (_, k) => (
        <Sequence key={k} from={Math.round(((k + 1) * MUSCLE_SCENE - 0.3) * fps)} durationInFrames={Math.round(1.5 * fps)}>
          <Audio src={staticFile('audio/reel-1230/whoosh.wav')} volume={0.12} />
        </Sequence>
      ))}
      <Audio src={staticFile('audio/muscle/music.wav')} volume={musicVol} />
    </>
  );
};

