import React from 'react';
import {Composition, Folder} from 'remotion';
import {ensureFonts} from './brand/fonts';
import {format} from './brand/theme';
import {AnatomyLab} from './dev/AnatomyLab';
import {DocumentaryVideo} from './videos/DocumentaryVideo';
import {fatLossEpisode} from './videos/fat-loss/episode';
import {episodeDuration, episodeSchema} from './videos/schema';

ensureFonts();

/**
 * Every episode is one <Composition>. To add a topic: create
 * src/videos/<topic>/episode.ts and register it below (or render any JSON
 * episode with `npm run render -- --props=episode.json`).
 */
const episodes = [{id: 'GCF-01-FatLoss', episode: fatLossEpisode}];

export const Root: React.FC = () => (
  <>
    <Folder name="Episodes">
      {episodes.map(({id, episode}) => (
        <Composition
          key={id}
          id={id}
          component={DocumentaryVideo}
          schema={episodeSchema}
          defaultProps={episode}
          fps={format.fps}
          width={format.width}
          height={format.height}
          durationInFrames={episodeDuration(episode)}
          calculateMetadata={({props}) => ({durationInFrames: episodeDuration(props)})}
        />
      ))}
    </Folder>
    <Folder name="Dev">
      <Composition id="AnatomyLab" component={AnatomyLab} durationInFrames={120} fps={30} width={format.width} height={format.height} defaultProps={{mode: 'muscles' as const}} />
    </Folder>
  </>
);
