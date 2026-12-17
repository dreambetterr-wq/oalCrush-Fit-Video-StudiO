import React, {useMemo} from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {KitCoach} from '../reels/pushup-types/KitCoach';
import {NightStage, project} from './City';
import {Captions, Cta, HeartHud, Pointer, ResultsCard, StudyCard, TeamTag, TitleCard, Vignette, Word} from './Hud';
import {cameraAt, shotAt, SIDES, walkerState, xrayAt} from './motion';
import type {EpisodeScript} from './types';
import {XrayHeart} from './XrayHeart';

/**
 * A GCF VS episode, entirely driven by its script (src/gcf-vs/<ep>/script.ts) and the voice manifest the voice
 * builder writes next to it (vo.json: per-line WAV + word timings).
 */
export type VoManifest = {lines: {id: number; file: string; text: string; duration: number; words: {text: string; start: number; end: number}[]}[]};

const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9%]/g, '');

export const GcfVsEpisode: React.FC<{s: EpisodeScript; vo: VoManifest}> = ({s, vo}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const words: Word[] = useMemo(
    () =>
      vo.lines.flatMap((l, i) => {
        const line = s.vo[i];
        const keys = new Set(line.keys.map(norm));
        return l.words.map((w) => ({text: w.text, start: line.at + w.start, end: line.at + w.end, key: keys.has(norm(w.text)), line: i}));
      }),
    [s, vo],
  );
  // each results bar grows when its number is spoken ("9%"), else staggered from the card's start
  const barAt = useMemo(() => s.results.bars.map((b, i) => words.find((w) => w.start >= s.results.from - 0.5 && norm(w.text) === `${b.value}%`)?.start ?? s.results.from + 0.6 + i * 0.9), [s, words]);

  const shot = shotAt(s, t);
  const u = t - shot.from;
  const cam = cameraAt(s, shot, u);
  const xr = xrayAt(shot, u);
  const W = SIDES.map((side) => ({side, ...walkerState(s, shot, side, u)}));
  const tagK = Math.max(0, ...s.tags.map((g) => Math.min(Math.max(0, Math.min(1, (t - g.from) / 0.3)), Math.max(0, Math.min(1, (g.to - t) / 0.2)))));
  const close = shot.cam.dist < 2.5 && shot.cam.follow !== 'mid';

  return (
    <AbsoluteFill style={{background: s.palette.sky}}>
      <NightStage s={s} cam={cam} dim={shot.dim ?? 0}>
        {W.map((w) =>
          w.hidden ? null : (
            <KitCoach
              key={w.side}
              gait={{g: w.g, phase: w.phase}}
              shirt={s.characters[w.side].shirt ?? undefined}
              face={w.face}
              position={[w.x, 0, w.z]}
              xray={xr}
              attach={xr > 0 ? (root, rig) => <XrayHeart root={root} bones={rig.bones} k={xr} t={t} beatHz={s.heart.beatHz[w.side]} flow={s.heart.flow[w.side]} /> : undefined}
            />
          ),
        )}
      </NightStage>
      <Vignette />
      {/* team tags over the heads (not in the close-ups) */}
      {!close && tagK > 0
        ? W.filter((w) => !w.hidden).map((w) => {
            const p = project(s, cam, [w.x, 2.02, w.z]);
            return p.behind || p.y < 120 ? null : <TeamTag key={w.side} s={s} side={w.side} x={p.x} y={p.y} k={tagK} />;
          })
        : null}
      {/* x-ray close-up: point at the heart, name the walker */}
      {close && xr > 0
        ? W.filter((w) => !w.hidden).map((w) => {
            const p = project(s, cam, [w.x + 0.035, 1.34, w.z + 0.08]);
            const k = Math.min(1, Math.max(0, (u - 0.25) / 0.35));
            return (
              <React.Fragment key={w.side}>
                <Pointer at={p} text={`${s.characters[w.side].label} · ${s.heart.label}`} k={k} color={s.characters[w.side].color} dx={w.side === 'a' ? -190 : 190} dy={-230} />
              </React.Fragment>
            );
          })
        : null}
      <TitleCard s={s} t={t} />
      <HeartHud s={s} t={t} />
      <StudyCard s={s} t={t} />
      <ResultsCard s={s} t={t} at={barAt} />
      <Cta s={s} t={t} />
      <Captions s={s} words={words} t={t} y={t >= s.cta.from ? 1560 : 1330} />
      <Audio src={staticFile(s.music.file)} volume={(f) => s.music.gain * Math.min(1, f / fps / 0.8, (s.seconds - f / fps) / 1.5)} />
      {s.sfx.map((e, i) => (
        <Sequence key={`sfx${i}`} from={Math.max(0, Math.round(e.at * fps))} durationInFrames={Math.round(1.6 * fps)} layout="none">
          <Audio src={staticFile(`audio/gcf-vs/sfx-${e.k}.wav`)} volume={e.v} />
        </Sequence>
      ))}
      {vo.lines.map((l, i) => (
        <Sequence key={l.id} from={Math.round(s.vo[i].at * fps)} durationInFrames={Math.ceil((l.duration + 0.3) * fps)} layout="none">
          <Audio src={staticFile(l.file)} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
