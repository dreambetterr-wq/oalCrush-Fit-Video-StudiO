import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Easing, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {AnatomicalHeart} from './science/AnatomicalHeart';
import {BRAND} from './brand';
import {GcfCoach} from './cast/GcfCoach';
import {Captions, Chip, CutDip, Cta, Gauge, HookTitle, IconRow, LineChart, Pointer, StatBars, StudyCard, TeamTag, Vignette, Word, clampI, inOut} from './mograph';
import {beatAt, cameraAt, SIDES, walkerState, xrayAt} from './motion';
import {BELT_Y} from './sets/Lab';
import {project, Stage} from './Stage';
import type {EpisodeSpec, Overlay} from './types';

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

/** time a cue word is spoken (first match after `from − 0.5`), else a stagger from `from` */
export const cueTime = (words: Word[], cue: string, from: number, i: number) => words.find((w) => w.start >= from - 0.5 && norm(w.text) === norm(cue))?.start ?? from + 0.6 + i * 0.9;

export const GcfEpisode: React.FC<{e: EpisodeSpec; vo: VoManifest; faceStyle?: EpisodeSpec['faceStyle']; draft?: boolean}> = ({e, vo, faceStyle, draft}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const words = useMemo(() => buildWords(e, vo), [e, vo]);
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
  const W = SIDES.map((side) => ({side, ...walkerState(e, beat, side, u)}));
  const y0 = beat.set === 'lab' ? BELT_Y : 0;
  const close = beat.cam.dist < 2.5 && beat.cam.follow !== 'mid';
  const style = faceStyle ?? e.faceStyle ?? 'cartoon';

  // exposure dip across a change of location
  let dip = 0;
  for (let i = 1; i < e.beats.length; i++) {
    if (e.beats[i].set === e.beats[i - 1].set) continue;
    // darkest on the 2 frames around the cut, eased over 0.15 s each side (no single-frame blink)
    const d = Math.max(0, Math.abs(t - e.beats[i].from) - 1 / 30);
    dip = Math.max(dip, 1 - clampI(d, 0, 0.15, Easing.inOut(Easing.quad)));
  }

  const on = (o: Overlay) => t >= o.from - 0.01 && t <= o.to + 0.01;
  const tagsK = Math.max(0, ...e.overlays.filter((o) => o.kind === 'tags').map((o) => inOut(t, o.from, o.to, 0.25)));

  return (
    <AbsoluteFill style={{background: '#050a1c'}}>
      <Stage set={beat.set} cam={cam} dim={beat.dim ?? 0} dpr={draft ? 0.5 : 1} lanes={W.map((w) => ({x: w.x, z: w.z, dist: w.dist}))}>
        {W.map((w) =>
          w.hidden ? null : (
            <GcfCoach
              key={w.side}
              gait={{g: w.g, phase: w.phase}}
              shirt={e.characters[w.side].shirt ?? undefined}
              face={w.face}
              faceStyle={style}
              position={[w.x, y0, w.z]}
              xray={xr}
              attach={xr > 0 ? (root, rig) => <AnatomicalHeart root={root} bones={rig.bones} k={xr} t={t} fps={fps} beatHz={e.heart.beatHz[w.side]} flow={e.heart.flow[w.side]} /> : undefined}
            />
          ),
        )}
      </Stage>
      <Vignette />
      {!close && tagsK > 0
        ? W.filter((w) => !w.hidden).map((w) => {
            const p = project(cam, [w.x, 2.02 + y0, w.z]);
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
          case 'pointer': {
            const w = W.find((x) => x.side === o.side)!;
            const p = project(cam, [w.x + o.at[0], y0 + o.at[1], w.z + o.at[2]]);
            return <Pointer key={i} at={p} text={o.text} k={clampI(t, o.from, o.from + 0.35)} color={e.characters[o.side].color} dx={o.dx} dy={o.dy} />;
          }
          case 'study':
            return <StudyCard key={i} o={o} t={t} at={cues[i].map((x, j) => (Number.isNaN(x) ? (j ? (cues[i][j - 1] || o.from) + 0.45 : o.from + 0.45) : x))} />;
          case 'bars':
            return <StatBars key={i} o={o} t={t} at={cues[i]} />;
          case 'chip':
            return <Chip key={i} o={o} t={t} />;
          case 'iconRow':
            return <IconRow key={i} o={o} t={t} at={cues[i]} />;
          case 'cta':
            return <Cta key={i} o={o} t={t} chars={e.characters} />;
          default:
            return null;
        }
      })}
      <Captions words={words} t={t} y={BRAND.captionY} />
      <CutDip k={dip} />
      <Audio src={staticFile(e.music.file)} volume={(f) => e.music.gain * Math.min(1, f / fps / 0.8, (e.seconds - f / fps) / 1.5)} />
      {e.foley ? <Audio src={staticFile(e.foley.file)} volume={e.foley.gain} /> : null}
      {e.sfx.map((x, i) => (
        <Sequence key={`sfx${i}`} from={Math.max(0, Math.round(x.at * fps))} durationInFrames={Math.round(1.6 * fps)} layout="none">
          <Audio src={staticFile(`audio/gcf-vs/sfx-${x.k}.wav`)} volume={x.v} />
        </Sequence>
      ))}
      {vo.lines.map((l, i) => (
        <Sequence key={l.id} from={Math.round(e.vo[i].at * fps)} durationInFrames={Math.ceil((l.duration + 0.3) * fps)} layout="none">
          <Audio src={staticFile(l.file)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
