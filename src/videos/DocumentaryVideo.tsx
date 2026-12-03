import {linearTiming, TransitionSeries} from '@remotion/transitions';
import React from 'react';
import {AbsoluteFill, Audio, staticFile} from 'remotion';
import {brand} from '../brand/theme';
import {FilmGrain, Hud, Vignette} from '../components/Chrome';
import {pushThrough} from '../components/transitions';
import {renderScene} from '../scenes/registry';
import {Episode, episodeDuration} from './schema';

/**
 * Generic GOALCRUSH FIT documentary renderer: turns an Episode (data) into a
 * finished vertical video — scenes, transitions, chrome, grain and score.
 */
export const DocumentaryVideo: React.FC<Episode> = (episode) => {
  const T = episode.transitionFrames;
  let cursor = 0;
  const chapters = episode.scenes.map((s, i) => {
    const from = cursor;
    cursor += s.durationInFrames - (i < episode.scenes.length - 1 ? T : 0);
    return {title: s.chapter, from, to: cursor};
  });
  const total = episodeDuration(episode);

  return (
    <AbsoluteFill style={{background: brand.colors.bg}}>
      <TransitionSeries>
        {episode.scenes.flatMap((scene, i) => {
          const items = [
            <TransitionSeries.Sequence key={scene.id} durationInFrames={scene.durationInFrames} premountFor={30}>
              {renderScene(scene, episode.sources)}
            </TransitionSeries.Sequence>,
          ];
          if (i < episode.scenes.length - 1 && T > 0) {
            items.push(<TransitionSeries.Transition key={`${scene.id}-t`} timing={linearTiming({durationInFrames: T})} presentation={pushThrough()} />);
          }
          return items;
        })}
      </TransitionSeries>
      <Vignette strength={0.55} />
      <FilmGrain opacity={0.06} />
      <Hud chapters={chapters} total={total} />
      {episode.soundtrack ? <Audio src={staticFile(episode.soundtrack)} /> : null}
    </AbsoluteFill>
  );
};
