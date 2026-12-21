import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Easing, getInputProps, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {AnatomicalHeart} from './science/AnatomicalHeart';
import {BRAND} from './brand';
import {GcfCoach} from './cast/GcfCoach';
import {Captions, Chip, Clock, CutDip, Cta, RuleCard, Gauge, HookTitle, Hud, IconRow, LineChart, Meter, Pointer, SplitTag, StatBars, StudyCard, TeamTag, Vignette, Word, clampI, inOut} from './mograph';
import {beatAt, cameraAt, SIDES, smooth, walkerState, xrayAt} from './motion';
import {BELT_Y} from './sets/Lab';
import {project, Stage} from './Stage';
import type {EpisodeSpec, Overlay, Side} from './types';

/**
 * The GoalCrush Fit master renderer: any EpisodeSpec + its voice manifest → the video. Nothing episode-specific
 * lives here. Cue words (results bars, rule icons) are resolved to the moment they are spoken.
 */
export type VoManifest = {lines: {id: number; file: string; text: string; duration: number; words: {text: string; start: number; end: number}[]}[]};

export const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9%]/g, '');

export const buildWords = (e: EpisodeSpec, vo: VoManifest): Word[] =>
  vo.lines.flatMap((l, i) => {
    const line = e.vo[i];
    const keys = new Set(line.keys.map(norm));
    return l.words.map((w) => ({text: w.text, start: line.at + w.start, end: line.at + w.end, key: keys.has(norm(w.text)), line: i}));
  });

/**
 * Music ducking from the word timings, one gain per frame: down by `db` while the voice speaks (from 0.12 s before
 * a word to 0.15 s after it; pauses shorter than 0.5 s stay ducked), attack 0.12 s, release 0.6 s (eased).
 */
export const duckCurve = (words: Word[], seconds: number, fps: number, db: number) => {
  const n = Math.ceil(seconds * fps) + 1;
  const on = new Float32Array(n);
  const iv: [number, number][] = [];
  for (const w of words) {
    const a = w.start - 0.12;
    const b = w.end + 0.15;
    const last = iv[iv.length - 1];
    if (last && a - last[1] < 0.5) last[1] = Math.max(last[1], b);
    else iv.push([a, b]);
  }
  for (const [a, b] of iv) for (let f = Math.max(0, Math.floor(a * fps)); f <= Math.min(n - 1, Math.ceil(b * fps)); f++) on[f] = 1;
  const out = new Array<number>(n);
  let d = on[0];
  const up = 1 - Math.exp(-1 / (0.12 * fps / 3));
  const down = 1 - Math.exp(-1 / (0.6 * fps / 3));
  for (let f = 0; f < n; f++) {
    d += (on[f] - d) * (on[f] > d ? up : down);
    out[f] = Math.pow(10, (db * d) / 20);
  }
  return out;
};

/** time a cue word is spoken (first match after `from − 0.5`), else a stagger from `from` */
export const cueTime = (words: Word[], cue: string, from: number, i: number) => words.find((w) => w.start >= from - 0.5 && norm(w.text) === norm(cue))?.start ?? from + 0.6 + i * 0.9;

export const GcfEpisode: React.FC<{e: EpisodeSpec; vo: VoManifest; faceStyle?: EpisodeSpec['faceStyle']; draft?: boolean}> = ({e, vo, faceStyle, draft}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const words = useMemo(() => buildWords(e, vo), [e, vo]);
  const capWords = useMemo(() => words.filter((w) => {
    const n = e.vo[w.line].captionWords;
    return n === undefined || words.filter((x) => x.line === w.line).indexOf(w) < n;
  }), [e, words]);
  const duck = useMemo(() => duckCurve(words, e.seconds, fps, e.music.duckDb ?? -10), [words, e.seconds, e.music.duckDb, fps]);
  // QA stems (input prop `stem`): 'vo' | 'bed' (music + foley + sfx) | 'music' | 'foley' | 'sfx'; default all
  const stem = ((getInputProps() as {stem?: string}).stem ?? 'all') as string;
  const cues = useMemo(
    () =>
      e.overlays.map((o) => {
        if (o.kind === 'bars') return o.bars.map((b, i) => cueTime(words, b.cue, o.from, i));
        if (o.kind === 'iconRow') return o.items.map((it, i) => cueTime(words, it.cue, o.from, i));
        if (o.kind === 'study') return o.lines.map((_, i) => (o.cues?.[i] ? cueTime(words, o.cues[i], o.from, i) : NaN));
        return [];
      }),
    [e, words],
  );

  const beat = beatAt(e, t);
  const u = t - beat.from;
  const cam = cameraAt(e, beat, u);
  const xr = xrayAt(beat, u);
  const legs = beat.xray?.anatomy === 'legs';
  const W = SIDES.map((side) => ({side, ...walkerState(e, beat, side, u)}));
  // walkers stand on the treadmill belt in the lab, on the floor at desks
  const deskEp = SIDES.some((s) => e.characters[s].desk);
  const y0 = (beat.set === 'lab' || beat.set === 'riad') && !deskEp ? BELT_Y : 0;
  // photo-plate sets: a slow 2D push on the whole frame; projected anchors (HUD, tags, pointers) follow it
  const push = beat.push ? {s: beat.push.from + (beat.push.to - beat.push.from) * smooth(u / (beat.to - beat.from)), x: beat.push.x ?? 0.5, y: beat.push.y ?? 0.55} : undefined;
  const proj = (p: [number, number, number]) => {
    const q = project(cam, p);
    if (!push) return q;
    const ox = push.x * 1080;
    const oy = push.y * 1920;
    return {...q, x: ox + (q.x - ox) * push.s, y: oy + (q.y - oy) * push.s};
  };
  const close = beat.cam.dist < 2.5 && beat.cam.follow !== 'mid';
  const style = faceStyle ?? e.faceStyle ?? 'cartoon';

  // exposure dip across a change of location
  let dip = 0;
  for (let i = 1; i < e.beats.length; i++) {
    if (e.beats[i].set === e.beats[i - 1].set) continue;
    // a short, light dip: 60 % at most, on the cut, eased over 0.08 s each side (≈ 0.16 s in all)
    const d = Math.abs(t - e.beats[i].from);
    dip = Math.max(dip, 0.6 * (1 - clampI(d, 0, 0.08, Easing.inOut(Easing.quad))));
  }

  const split = beat.split;
  const scene = (sc: typeof cam, only?: Side) => (
      <Stage set={beat.set} cam={sc} dim={beat.dim ?? 0} dpr={draft ? 0.5 : 1} push={push} lanes={W.filter((w) => !only || w.side === only).map((w) => {
        const c = e.characters[w.side];
        if (c.desk) return {x: c.x, z: 0, dist: 0, desk: true, ghost: legs ? xr : 0};
        // machine-comparison episodes (a stair-climber in the cast) show real-machine geometry on both machines
        const gym = Object.values(e.characters).some((k) => k.stair);
        if (c.stair) return {x: w.x, z: w.z, dist: t / c.stair.period, stair: true, accent: c.color, yaw: w.heading, gym};
        return {x: w.x, z: w.z, dist: w.dist, slope: Math.atan(c.incline ?? 0), accent: c.color, yaw: w.heading, gym};
      })}>
        {W.map((w) =>
          w.hidden || (only && w.side !== only) ? null : (
            <GcfCoach
              key={w.side}
              gait={{g: w.g, phase: w.phase}}
              shirt={e.characters[w.side].shirt ?? undefined}
              motion={e.characters[w.side].motion}
              slope={Math.atan(e.characters[w.side].incline ?? 0)}
              spread={e.characters[w.side].fingersTogether ? 0 : undefined}
              curl={e.characters[w.side].handCurl}
              face={w.face}
              faceStyle={style}
              position={[w.x, e.characters[w.side].stair ? 0 : y0, w.z]}
              rotationY={w.heading}
              seat={w.seat ? {t, ...w.seat} : undefined}
              climb={e.characters[w.side].stair ? {t, period: e.characters[w.side].stair!.period} : undefined}
              xray={xr}
              legs={legs && xr > 0 ? (w.muscles ? {k: xr, u, mode: 'work', muscles: w.muscles, color: e.characters[w.side].color} : {k: xr, u, mode: w.sugar ?? 'off'}) : undefined}
              attach={xr > 0 && !legs ? (root, rig) => <AnatomicalHeart root={root} bones={rig.bones} k={xr} t={t} fps={fps} beatHz={e.heart.beatHz[w.side]} flow={e.heart.flow[w.side]} /> : undefined}
            />
          ),
        )}
      </Stage>
  );

  const on = (o: Overlay) => t >= o.from - 0.01 && t <= o.to + 0.01;
  const tagsK = Math.max(0, ...e.overlays.filter((o) => o.kind === 'tags').map((o) => inOut(t, o.from, o.to, 0.25)));

  return (
    <AbsoluteFill style={{background: '#050a1c'}}>
      {split ? (
        (['a', 'b'] as Side[]).map((sd, i) => (
          <div key={sd} style={{position: 'absolute', left: 0, width: 1080, top: i * 960, height: 960, overflow: 'hidden'}}>
            <div style={{position: 'absolute', left: 0, top: -480, width: 1080, height: 1920}}>{scene(cameraAt(e, {...beat, cam: split[sd]}, u), sd)}</div>
          </div>
        ))
      ) : (
        scene(cam)
      )}
      <Vignette />
      {split ? (
        <>
          <div style={{position: 'absolute', left: 0, right: 0, top: 957, height: 6, background: 'linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.85), rgba(255,255,255,0))', boxShadow: '0 0 18px rgba(255,255,255,0.4)'}} />
          {split.labels
            ? (['a', 'b'] as Side[]).map((sd, i) => <SplitTag key={sd} text={split.labels![sd]} color={e.characters[sd].color} y={i ? 1770 : 120} k={clampI(u, 0.05, 0.35, Easing.out(Easing.cubic))} />)
            : null}
        </>
      ) : null}
      {!close && !split && tagsK > 0
        ? W.filter((w) => !w.hidden).map((w) => {
            const p = proj([w.x, 2.02 + y0, w.z]);
            return p.behind || p.y < 120 ? null : <TeamTag key={w.side} c={e.characters[w.side]} x={p.x} y={p.y} k={tagsK} />;
          })
        : null}
      {e.overlays.map((o, i) => {
        if (!on(o)) return null;
        switch (o.kind) {
          case 'title':
            return <HookTitle key={i} o={o} t={t} />;
          case 'gauge':
            return <Gauge key={i} o={o} t={t} chars={e.characters} />;
          case 'lineChart':
            return <LineChart key={i} o={o} t={t} chars={e.characters} />;
          case 'meter':
            return <Meter key={i} o={o} t={t} chars={e.characters} />;
          case 'pointer': {
            const w = W.find((x) => x.side === o.side)!;
            const p = proj([w.x + o.at[0], y0 + o.at[1], w.z + o.at[2]]);
            return <Pointer key={i} at={p} text={o.text} k={clampI(t, o.from, o.from + 0.35)} color={e.characters[o.side].color} dx={o.dx} dy={o.dy} />;
          }
          case 'study':
            return <StudyCard key={i} o={o} t={t} at={cues[i].map((x, j) => (Number.isNaN(x) ? (j ? (cues[i][j - 1] || o.from) + 0.45 : o.from + 0.45) : x))} />;
          case 'clock':
            return <Clock key={i} o={o} t={t} />;
          case 'rule':
            return <RuleCard key={i} o={o} t={t} />;
          case 'bars':
            return <StatBars key={i} o={o} t={t} at={cues[i]} />;
          case 'chip':
            return <Chip key={i} o={o} t={t} />;
          case 'iconRow':
            return <IconRow key={i} o={o} t={t} at={cues[i]} />;
          case 'cta':
            return <Cta key={i} o={o} t={t} chars={e.characters} />;
          case 'hud':
            return (
              <Hud
                key={i}
                o={o}
                t={t}
                chars={e.characters}
                at={Object.fromEntries(W.map((w) => [w.side, proj([w.x, (typeof o.y === 'object' ? o.y[w.side] : o.y ?? 2.0) + y0, w.z])])) as unknown as Record<Side, {x: number; y: number}>}
              />
            );
          default:
            return null;
        }
      })}
      {/* the dip sits under the captions: the subtitle stays at full opacity through a cut */}
      <CutDip k={dip} />
      <Captions words={capWords} t={t} y={BRAND.captionY} />
      {stem === 'all' || stem === 'bed' || stem === 'music' ? <Audio src={staticFile(e.music.file)} volume={(f) => e.music.gain * duck[Math.min(duck.length - 1, f)] * Math.min(1, f / fps / 0.8, (e.seconds - f / fps) / 1.5)} /> : null}
      {e.foley && (stem === 'all' || stem === 'bed' || stem === 'foley') ? <Audio src={staticFile(e.foley.file)} volume={e.foley.gain} /> : null}
      {stem === 'all' || stem === 'bed' || stem === 'sfx'
        ? e.sfx.map((x, i) => (
            <Sequence key={`sfx${i}`} from={Math.max(0, Math.round(x.at * fps))} durationInFrames={Math.round(1.6 * fps)} layout="none">
              <Audio src={staticFile(`audio/gcf-vs/sfx-${x.k}.wav`)} volume={x.v} />
            </Sequence>
          ))
        : null}
      {stem === 'all' || stem === 'vo'
        ? vo.lines.map((l, i) => (
            <Sequence key={l.id} from={Math.round(e.vo[i].at * fps)} durationInFrames={Math.ceil((l.duration + 0.3) * fps)} layout="none">
              <Audio src={staticFile(l.file)} />
            </Sequence>
          ))
        : null}
    </AbsoluteFill>
  );
};
