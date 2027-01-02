import {LEG_EXTENSION_FRAMES, LegExtensionReel} from './reels/leg-extension/LegExtensionReel';
import {SquatDepth, SQUAT_DEPTH_FRAMES} from './reels/squat-depth/SquatDepth';
import {SQUAT_FILM_FRAMES, SquatFilm} from './reels/squat-depth/SquatFilm';
import {RestPauseB, REST_PAUSE_B_FRAMES} from './reels/rest-pause/RestPauseB';
import {HeavyLight, HEAVY_LIGHT_FRAMES} from './reels/heavy-light/HeavyLight';
import {RestPause, REST_PAUSE_FRAMES} from './reels/rest-pause/RestPause';
import React from 'react';
import {Composition, Folder} from 'remotion';
import {ensureFonts} from './brand/fonts';
import {format} from './brand/theme';
import {AnatomyLab} from './dev/AnatomyLab';
import {CoachLab} from './dev/CoachLab';
import {Reel1230, REEL_1230_SECONDS} from './reels/twelve-three-thirty/Reel1230';
import {ReelTriceps, REEL_TRICEPS_SECONDS} from './reels/triceps-overhead/ReelTriceps';
import {TricepsSwap, TRICEPS_SWAP_SECONDS} from './reels/triceps-swap/TricepsSwap';
import {MACRO_SECONDS, MacroTest} from './reels/macro-test/MacroTest';
import {SORENESS_SECONDS, Soreness} from './reels/soreness/Soreness';
import {CALVES_SECONDS, Calves} from './reels/calves/Calves';
import {DROPSET_SECONDS, DropSet} from './reels/dropset/DropSet';
import {DocumentaryVideo} from './videos/DocumentaryVideo';
import {fatLossEpisode} from './videos/fat-loss/episode';
import {episodeDuration, episodeSchema} from './videos/schema';
import {ChestStills, ChestTest} from './reels/chest/Chest';
import {FreeBenchStills, FreeBenchTest} from './reels/chest/FreeBenchTest';
import {CHEST_SECONDS, ChestReel} from './reels/chest/ChestReel';
import {CurlsReel, CURLS_FRAMES} from './reels/curls/CurlsReel';
import {FlatReel} from './reels/curls/flat/FlatReel';
import {SCIENCE_FRAMES, ScienceReel} from './reels/curls/science/ScienceReel';
import {CurlsStills, CurlsWork} from './reels/curls/CurlsStills';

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
    <Folder name="Reels">
      <Composition id="GCF-03-1230vsRunning" component={Reel1230} durationInFrames={REEL_1230_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-03-1230vsRunning-Darija" component={Reel1230} defaultProps={{lang: 'ary' as const}} durationInFrames={REEL_1230_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-04-OverheadVsPushdown" component={ReelTriceps} durationInFrames={Math.round(REEL_TRICEPS_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="triceps-swap" component={TricepsSwap} durationInFrames={Math.round(TRICEPS_SWAP_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="chest-stills" component={ChestStills} durationInFrames={1} fps={30} width={1080} height={1920} />
      <Composition id="curls" component={CurlsReel} defaultProps={{clean: false}} durationInFrames={CURLS_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="curls-clean" component={CurlsReel} defaultProps={{clean: true}} durationInFrames={CURLS_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="curls-science" component={ScienceReel} defaultProps={{clean: false}} durationInFrames={SCIENCE_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="curls-science-clean" component={ScienceReel} defaultProps={{clean: true}} durationInFrames={SCIENCE_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="curls-flat" component={FlatReel} defaultProps={{clean: false}} durationInFrames={SCIENCE_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="curls-flat-clean" component={FlatReel} defaultProps={{clean: true}} durationInFrames={SCIENCE_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="rest-pause" component={RestPause} defaultProps={{clean: false}} durationInFrames={REST_PAUSE_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="rest-pause-clean" component={RestPause} defaultProps={{clean: true}} durationInFrames={REST_PAUSE_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="heavy-light-clean" component={HeavyLight} durationInFrames={HEAVY_LIGHT_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="rest-pause-b-clean" component={RestPauseB} durationInFrames={REST_PAUSE_B_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="squat-depth-first" component={SquatDepth} durationInFrames={SQUAT_DEPTH_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="squat-depth-en" component={SquatFilm} durationInFrames={SQUAT_FILM_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="leg-extension-machine" component={LegExtensionReel} durationInFrames={LEG_EXTENSION_FRAMES} fps={30} width={1080} height={1920} />
      <Composition id="squat-depth-clean" component={SquatFilm} durationInFrames={SQUAT_FILM_FRAMES} fps={30} width={1080} height={1920} defaultProps={{words: false}} />
      <Composition id="curls-stills" component={CurlsStills} durationInFrames={2} fps={30} width={1080} height={1920} />
      <Composition id="curls-work" component={CurlsWork} durationInFrames={5} fps={30} width={1080} height={1920} />
      <Composition id="chest-test" component={ChestTest} durationInFrames={180} fps={30} width={1080} height={1920} />
      <Composition id="chest" component={ChestReel} defaultProps={{clean: false}} durationInFrames={Math.round(CHEST_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="free-bench-stills" component={FreeBenchStills} durationInFrames={2} fps={30} width={1080} height={1920} />
      <Composition id="free-bench" component={FreeBenchTest} durationInFrames={336} fps={30} width={1080} height={1920} />
      <Composition id="chest-clean" component={ChestReel} defaultProps={{clean: true}} durationInFrames={Math.round(CHEST_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="calves" component={Calves} defaultProps={{samples: 1}} durationInFrames={Math.round(CALVES_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="calves-shutter" component={Calves} defaultProps={{samples: 9}} durationInFrames={Math.round(CALVES_SECONDS * format.fps) * 9} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="calves-clean" component={Calves} defaultProps={{clean: true, samples: 1}} durationInFrames={Math.round(CALVES_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="calves-clean-shutter" component={Calves} defaultProps={{clean: true, samples: 9}} durationInFrames={Math.round(CALVES_SECONDS * format.fps) * 9} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="dropset" component={DropSet} defaultProps={{samples: 1}} durationInFrames={Math.round(DROPSET_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="dropset-shutter" component={DropSet} defaultProps={{samples: 9}} durationInFrames={Math.round(DROPSET_SECONDS * format.fps) * 9} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="soreness" component={Soreness} defaultProps={{samples: 1}} durationInFrames={Math.round(SORENESS_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="soreness-shutter" component={Soreness} defaultProps={{samples: 9}} durationInFrames={Math.round(SORENESS_SECONDS * format.fps) * 9} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="macro-test" component={MacroTest} defaultProps={{samples: 1}} durationInFrames={Math.round(MACRO_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} />
      {/* 9 shutter samples per frame, averaged afterwards into real motion blur */}
      <Composition id="macro-test-shutter" component={MacroTest} defaultProps={{samples: 9}} durationInFrames={Math.round(MACRO_SECONDS * format.fps) * 9} fps={format.fps} width={format.width} height={format.height} />
    </Folder>
    <Folder name="Dev">
      <Composition id="CoachLab" component={CoachLab} durationInFrames={90} fps={30} width={format.width} height={format.height} defaultProps={{view: 'split' as 'split' | 'walk' | 'run' | 'side', xray: 0}} />
      <Composition id="AnatomyLab" component={AnatomyLab} durationInFrames={120} fps={30} width={format.width} height={format.height} defaultProps={{mode: 'muscles' as const}} />
    </Folder>
  </>
);
