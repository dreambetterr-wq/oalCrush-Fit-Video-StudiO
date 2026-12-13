import {YouLook} from './reels/coach/YouLook';
import {MuscleBuilt, MUSCLE_SECONDS} from './reels/muscle/MuscleBuilt';
import {CurlTest, CURL_TEST_SECONDS} from './reels/coach/CurlTest';
import {CurlXray, CURL_XRAY_SECONDS} from './reels/coach/CurlXray';
import {Ep01, EP01_FRAMES} from './reels/coach/ep01/Ep01';
import {E03Cinema, E03C_SECONDS, E03C_SECONDS_AR} from './reels/goalcrush-math/e03c/E03Cinema';
import React from 'react';
import {Composition, Folder} from 'remotion';
import {ensureFonts} from './brand/fonts';
import {format} from './brand/theme';
import {AnatomyLab} from './dev/AnatomyLab';
import {CoachLab} from './dev/CoachLab';
import {CollisionLab} from './dev/CollisionLab';
import {FaceLab} from './dev/FaceLab';
import {FatLab} from './dev/FatLab';
import {HandLab} from './dev/HandLab';
import {PullUpLab} from './dev/PullUpLab';
import {Reel06QC} from './dev/Reel06QC';
import {Reel1230, REEL_1230_SECONDS} from './reels/twelve-three-thirty/Reel1230';
import {ReelWhichOne, WHICH_ONE_SECONDS} from './reels/which-one/ReelWhichOne';
import {Reel06, REEL06_SECONDS} from './reels/reel06/Reel06';
import {Reel07, Reel07Darija, REEL07_SECONDS} from './reels/reel07/Reel07';
import {Reel08, REEL08_SECONDS} from './reels/reel08/Reel08';
import {Reel10v2, Reel10v2Darija, REEL10V2_SECONDS} from './reels/reel10v2/Reel10v2';
import {Reel12, REEL12_SECONDS} from './reels/reel12/Reel12';
import {GoalCrushMath} from './reels/goalcrush-math/GoalCrushMath';
import {cutSeconds, MathCut} from './reels/goalcrush-math/MathCut';
import {episode as mathEpisode, secondsOf as mathSeconds} from './reels/goalcrush-math/episodes';
import {Reel10, REEL10_SECONDS} from './reels/reel10/Reel10';
import {Reel09, REEL09_SECONDS} from './reels/reel09/Reel09';
import {DocumentaryVideo} from './videos/DocumentaryVideo';
import {fatLossEpisode} from './videos/fat-loss/episode';
import {episodeDuration, episodeSchema} from './videos/schema';

ensureFonts();

/**
 * Every episode is one <Composition>. To add a topic: create
 * src/videos/<topic>/episode.ts and register it below (or render any JSON
 * episode with `npm run render -- --props=episode.json`).
 */
/*
 * Studio folders (IDs are what the render scripts use; folders only group them):
 *   Episodes      data-driven documentaries
 *   Reels         production reels and their language alternates (see COMPOSITIONS.md)
 *   Experimental  proofs of concept / look tests, not published
 *   Dev           QC labs, never published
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
      <Composition id="GCF-05-WhichOne" component={ReelWhichOne} defaultProps={{lang: 'en' as const, sound: true}} durationInFrames={WHICH_ONE_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-05-WhichOne-Darija" component={ReelWhichOne} defaultProps={{lang: 'ary' as const, sound: true}} durationInFrames={WHICH_ONE_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-06-LoseWeight" component={Reel06} durationInFrames={REEL06_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-07-StartsToday" component={Reel07} durationInFrames={REEL07_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-07-StartsToday-Darija" component={Reel07Darija} durationInFrames={REEL07_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-08-WhereFatGoes" component={Reel08} durationInFrames={REEL08_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-09-3Staircases" component={Reel09} durationInFrames={REEL09_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} defaultProps={{cover: false}} />
      <Composition id="GCF-10-RunFor1kg" component={Reel10} durationInFrames={Math.round(REEL10_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} defaultProps={{voice: true}} />
      <Composition id="GCF-10v2-RunFor1kg" component={Reel10v2} durationInFrames={Math.round(REEL10V2_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} defaultProps={{voice: true, music: true, cover: false}} />
      <Composition id="GCF-10v2-RunFor1kg-Darija" component={Reel10v2Darija} durationInFrames={Math.round(REEL10V2_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} defaultProps={{cover: false}} />
      <Composition id="GCF-12-CyclicSigh" component={Reel12} durationInFrames={REEL12_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} defaultProps={{cover: false, sound: true}} />
      <Folder name="GoalCrush-Math">
        {(['E02', 'E03', 'E04', 'E05', 'E06'] as const).map((ep) => (
          <Composition key={ep} id={ep === 'E03' ? 'GCF-Math-E03-v1' : `GCF-Math-${ep}`} component={GoalCrushMath} durationInFrames={Math.round(mathSeconds(mathEpisode(ep)) * format.fps)} fps={format.fps} width={format.width} height={format.height} defaultProps={{ep, sound: true}} />
        ))}
        {/* E03 on: the MathCut template (beat-cut stills + runner), config in episodes/E0X.json */}
        <Composition id="GCF-Math-E03-v2" component={MathCut} durationInFrames={Math.round(cutSeconds('E03') * format.fps)} fps={format.fps} width={format.width} height={format.height} defaultProps={{ep: 'E03'}} />
        <Composition id="GCF-Muscle-Built" component={MuscleBuilt} durationInFrames={MUSCLE_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} defaultProps={{sound: true}} />
        <Composition id="GCF-Ep01-Rest" component={Ep01} durationInFrames={EP01_FRAMES} fps={format.fps} width={format.width} height={format.height} defaultProps={{lang: 'en' as const}} />
        <Composition id="GCF-Ep01-Rest-darija" component={Ep01} durationInFrames={EP01_FRAMES} fps={format.fps} width={format.width} height={format.height} defaultProps={{lang: 'ar' as const}} />
        {/* E03 cinematic cut (35 s, voice-over driven): English main, Darija alternate */}
        <Composition id="GCF-Math-E03" component={E03Cinema} durationInFrames={Math.round(E03C_SECONDS * format.fps)} fps={format.fps} width={format.width} height={format.height} defaultProps={{sound: true, lang: 'en' as const}} />
        <Composition id="GCF-Math-E03-darija" component={E03Cinema} durationInFrames={E03C_SECONDS_AR * format.fps} fps={format.fps} width={format.width} height={format.height} defaultProps={{sound: true, lang: 'ar' as const}} />
      </Folder>
    </Folder>
    {/* Experimental: proofs of concept and look tests. Not published reels; IDs unchanged. */}
    <Folder name="Experimental">
    <Composition id="GCF-Coach-CurlTest" component={CurlTest} durationInFrames={CURL_TEST_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
    <Composition id="GCF-Coach-CurlXray" component={CurlXray} durationInFrames={CURL_XRAY_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
    <Composition id="GCF-Coach-YouLook" component={YouLook} durationInFrames={30} fps={format.fps} width={format.width} height={format.height} />
    </Folder>
    {/* Dev: QC labs (rig, hands, collisions, anatomy). Never published. */}
    <Folder name="Dev">
      <Composition id="R6QC-Wide" component={Reel06QC} durationInFrames={3} fps={30} width={1920} height={1080} defaultProps={{mode: 'cast' as 'cast' | 'stages' | 'losers' | 'pull' | 'tread' | 'hands' | 'eat'}} />
      <Composition id="R6QC-Clip" component={Reel06QC} durationInFrames={180} fps={30} width={1080} height={1080} defaultProps={{mode: 'pull' as 'cast' | 'stages' | 'losers' | 'pull' | 'tread' | 'hands' | 'eat'}} />
      <Composition id="FatLab" component={FatLab} durationInFrames={5} fps={30} width={1080} height={1920} defaultProps={{fat: 1}} />
      <Composition id="CollisionLab" component={CollisionLab} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{mode: 'pull' as const, ks: [0, 0.5, 0.8, 0.9, 1], id: 'tomorrow' as const, times: [] as number[]}} />
      <Composition id="HandLab" component={HandLab} durationInFrames={30} fps={30} width={1080} height={1920} defaultProps={{zoom: 1}} />
      <Composition id="FaceLab" component={FaceLab} durationInFrames={30} fps={30} width={format.width} height={format.height} />
      <Composition id="PullUpLab" component={PullUpLab} durationInFrames={90} fps={30} width={format.width} height={format.height} defaultProps={{rate: 0.8, lo: 0, hi: 1}} />
      <Composition id="CoachLab" component={CoachLab} durationInFrames={90} fps={30} width={format.width} height={format.height} defaultProps={{view: 'split' as 'split' | 'walk' | 'run' | 'side', xray: 0}} />
      <Composition id="AnatomyLab" component={AnatomyLab} durationInFrames={120} fps={30} width={format.width} height={format.height} defaultProps={{mode: 'muscles' as const}} />
    </Folder>
</>
);
