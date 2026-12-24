import React from 'react';
import {Composition, Folder} from 'remotion';
import {ensureFonts} from './brand/fonts';
import {format} from './brand/theme';
import {AnatomyLab} from './dev/AnatomyLab';
import {CoachLab} from './dev/CoachLab';
import {KitStill} from './reels/pushup-types/KitStill';
import {PushupWipeTest} from './reels/pushup-types/PushupWipeTest';
import {PoseLab} from './reels/pushup-types/PoseLab';
import {VsWalk, VS_WALK} from './gcf-vs/vs-walk/VsWalk';
import {SlowVsBrisk, SLOW_VS_BRISK} from './gcf/episodes/slow-vs-brisk';
import {GaitTest, GaitTestFB} from './gcf/dev/GaitTest';
import {LineArtTest} from './gcf/dev/LineArtTest';
import {SittingVsWalkBreaks, SITTING_VS_WALK} from './gcf/episodes/sitting-vs-walk-breaks';
import {InclineVsStairDiagnostic, InclineVsStairmaster, InclineVsStairRiad, INCLINE_VS_STAIR, INCLINE_VS_STAIR_DIAG} from './gcf/episodes/incline-vs-stairmaster';
import {MovekitSquat, MK_SECONDS} from './gcf/experiments/movekit-squat/MovekitSquat';
import {MovekitMotionTest, MT_SECONDS} from './gcf/experiments/movekit-squat/MotionTest';
import {MovekitSquatV3, MK3_SECONDS} from './gcf/experiments/movekit-squat/MovekitSquatV2';
import {MovekitSquatV4, MovekitSquatV4b, MovekitSquatV4c, MK4_SECONDS} from './gcf/experiments/movekit-squat/MovekitSquatV4';
import {ArmTest} from './gcf/dev/ArmTest';
import {BicepsNotGrowing, BICEPS_SECONDS} from './gcf/experiments/movekit-curl/BicepsNotGrowing';
import {BicepsNotGrowingV2, BICEPS_V2_SECONDS} from './gcf/experiments/movekit-curl/BicepsNotGrowingV2';
import {BicepsNotGrowingV3, BICEPS_V3_SECONDS} from './gcf/experiments/movekit-curl/BicepsNotGrowingV3';
import {BicepsNotGrowingV4, BICEPS_V4_SECONDS} from './gcf/experiments/movekit-curl/BicepsNotGrowingV4';
import {HeavyMediumLight, HML_SECONDS} from './gcf/experiments/load-curls/HeavyMediumLight';
import {HeavyMediumLightV2, HML_V2_SECONDS} from './gcf/experiments/load-curls/HeavyMediumLightV2';
import {HeavyMediumLightV3, HML_V3_SECONDS} from './gcf/experiments/load-curls/HeavyMediumLightV3';
import {HeavyMediumLightV4, HML_V4_SECONDS} from './gcf/experiments/load-curls/HeavyMediumLightV4';
import {RestOneVsThree, REST_SECONDS} from './gcf/experiments/rest-times/RestOneVsThree';
import {RestOneVsThreeV2, REST_V2_SECONDS} from './gcf/experiments/rest-times/RestOneVsThreeV2';
import {FailureVsTwoLeft, FAILURE_SECONDS} from './gcf/experiments/failure-rir/FailureVsTwoLeft';
import {FlatInclineBoth, BENCH_SECONDS} from './gcf/experiments/bench-angles/FlatInclineBoth';
import {FlatInclineBothV2, BENCH_V2_SECONDS} from './gcf/experiments/bench-angles/FlatInclineBothV2';
import {InclineHook, HOOK_SECONDS} from './gcf/experiments/incline-hook/InclineHook';
import {Run12330, RUN_12330} from './gcf/episodes/12-3-30-vs-running';
import {FaceStyles} from './gcf/dev/FaceStyles';
import {HeartPreview} from './gcf/dev/HeartPreview';
import {PushupTypes} from './reels/pushup-types/PushupTypes';
import {SECONDS as PT_SECONDS, FPS as PT_FPS} from './reels/pushup-types/timeline';
import {Reel1230, REEL_1230_SECONDS} from './reels/twelve-three-thirty/Reel1230';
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
    <Folder name="Reels">
      <Composition id="GCF-03-1230vsRunning" component={Reel1230} durationInFrames={REEL_1230_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
      <Composition id="GCF-03-1230vsRunning-Darija" component={Reel1230} defaultProps={{lang: 'ary' as const}} durationInFrames={REEL_1230_SECONDS * format.fps} fps={format.fps} width={format.width} height={format.height} />
    </Folder>
    <Folder name="GoalCrushFit">
      <Composition id="GcfSlowVsBrisk" component={SlowVsBrisk} durationInFrames={Math.round(SLOW_VS_BRISK.seconds * SLOW_VS_BRISK.fps)} fps={SLOW_VS_BRISK.fps} width={SLOW_VS_BRISK.width} height={SLOW_VS_BRISK.height} defaultProps={{faceStyle: 'cartoon' as 'cartoon' | 'subtle' | 'none', draft: false}} />
      <Composition id="Gcf12330VsRunning" component={Run12330} durationInFrames={Math.round(RUN_12330.seconds * RUN_12330.fps)} fps={RUN_12330.fps} width={RUN_12330.width} height={RUN_12330.height} defaultProps={{faceStyle: 'cartoon' as 'cartoon' | 'subtle' | 'none', draft: false}} />
      <Composition id="GcfSittingVsWalkBreaks" component={SittingVsWalkBreaks} durationInFrames={Math.round(SITTING_VS_WALK.seconds * SITTING_VS_WALK.fps)} fps={SITTING_VS_WALK.fps} width={SITTING_VS_WALK.width} height={SITTING_VS_WALK.height} defaultProps={{faceStyle: 'cartoon' as 'cartoon' | 'subtle' | 'none', draft: false}} />
      <Composition id="GcfInclineVsStairmaster" component={InclineVsStairmaster} durationInFrames={Math.round(INCLINE_VS_STAIR.seconds * INCLINE_VS_STAIR.fps)} fps={INCLINE_VS_STAIR.fps} width={INCLINE_VS_STAIR.width} height={INCLINE_VS_STAIR.height} defaultProps={{faceStyle: 'cartoon' as 'cartoon' | 'subtle' | 'none', draft: false}} />
      <Composition id="GcfInclineVsStairDiag" component={InclineVsStairDiagnostic} durationInFrames={Math.round(INCLINE_VS_STAIR_DIAG.seconds * INCLINE_VS_STAIR_DIAG.fps)} fps={30} width={1080} height={1920} defaultProps={{faceStyle: 'cartoon' as 'cartoon' | 'subtle' | 'none', draft: false}} />
      <Composition id="ExpMovekitDeepVsHalfV4" component={MovekitSquatV4} durationInFrames={MK4_SECONDS * 30} fps={30} width={1080} height={1920} />
      <Composition id="ExpMovekitDeepVsHalfV4b" component={MovekitSquatV4b} durationInFrames={MK4_SECONDS * 30} fps={30} width={1080} height={1920} />
      <Composition id="ExpMovekitDeepVsHalfV4c" component={MovekitSquatV4c} durationInFrames={MK4_SECONDS * 30} fps={30} width={1080} height={1920} />
      <Composition id="DevArmTest" component={ArmTest} durationInFrames={6} fps={30} width={1080} height={1920} />
      <Composition id="GcfBicepsNotGrowing" component={BicepsNotGrowing} durationInFrames={BICEPS_SECONDS * 30} fps={30} width={1080} height={1920} />
      <Composition id="GcfBicepsNotGrowingV2" component={BicepsNotGrowingV2} durationInFrames={Math.round(BICEPS_V2_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfBicepsNotGrowingV3" component={BicepsNotGrowingV3} durationInFrames={Math.round(BICEPS_V3_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfBicepsNotGrowingV4" component={BicepsNotGrowingV4} durationInFrames={Math.round(BICEPS_V4_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfHeavyMediumLight" component={HeavyMediumLight} durationInFrames={Math.round(HML_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfHeavyMediumLightV2" component={HeavyMediumLightV2} durationInFrames={Math.round(HML_V2_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfHeavyMediumLightV3" component={HeavyMediumLightV3} durationInFrames={Math.round(HML_V3_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfHeavyMediumLightV4" component={HeavyMediumLightV4} durationInFrames={Math.round(HML_V4_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfRestOneVsThree" component={RestOneVsThree} durationInFrames={Math.round(REST_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfRestOneVsThreeV2" component={RestOneVsThreeV2} durationInFrames={Math.round(REST_V2_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfFailureVsTwoLeft" component={FailureVsTwoLeft} durationInFrames={Math.round(FAILURE_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfFlatInclineBoth" component={FlatInclineBoth} durationInFrames={Math.round(BENCH_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfFlatInclineBothV2" component={FlatInclineBothV2} durationInFrames={Math.round(BENCH_V2_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="GcfInclineHookV1" component={InclineHook} durationInFrames={Math.round(HOOK_SECONDS * 30)} fps={30} width={1080} height={1920} />
      <Composition id="ExpMovekitDeepVsHalfV3" component={MovekitSquatV3} durationInFrames={MK3_SECONDS * 30} fps={30} width={1080} height={1920} />
      <Composition id="ExpMovekitMotionTest" component={MovekitMotionTest} durationInFrames={MT_SECONDS * 30} fps={30} width={1080} height={1920} />
      <Composition id="ExpMovekitDeepVsHalf" component={MovekitSquat} durationInFrames={MK_SECONDS * 30} fps={30} width={1080} height={1920} />
      <Composition id="GcfInclineVsStairRiad" component={InclineVsStairRiad} durationInFrames={240} fps={30} width={1080} height={1920} defaultProps={{faceStyle: 'cartoon' as 'cartoon' | 'subtle' | 'none', draft: false}} />
      <Composition id="GcfGaitTest" component={GaitTest} durationInFrames={90} fps={30} width={1080} height={1920} defaultProps={{draft: false}} />
      <Composition id="GcfGaitTestFB" component={GaitTestFB} durationInFrames={90} fps={30} width={1080} height={1920} defaultProps={{side: 'a' as 'a' | 'b', view: 'front' as 'front' | 'back', draft: false}} />
      <Composition id="GcfLineArtTest" component={LineArtTest} durationInFrames={90} fps={30} width={1080} height={1920} defaultProps={{view: 'vs' as 'slow' | 'brisk' | 'vs'}} />
      <Composition id="GcfFaceStyles" component={FaceStyles} durationInFrames={60} fps={30} width={1080} height={1920} />
      <Composition id="GcfHeartPreview" component={HeartPreview} durationInFrames={180} fps={30} width={1080} height={1920} />
    </Folder>
    <Folder name="Tests">
      <Composition id="GcfVsWalk" component={VsWalk} durationInFrames={VS_WALK.seconds * VS_WALK.fps} fps={VS_WALK.fps} width={VS_WALK.width} height={VS_WALK.height} />
      <Composition id="PushupTypes" component={PushupTypes} durationInFrames={PT_SECONDS * PT_FPS} fps={PT_FPS} width={1080} height={1920} />
      <Composition id="PushupWipeTest" component={PushupWipeTest} durationInFrames={120} fps={30} width={1080} height={1920} />
    </Folder>
    <Folder name="Dev">
      <Composition id="PoseLab" component={PoseLab} durationInFrames={120} fps={30} width={1080} height={1920} />
      <Composition id="KitStill" component={KitStill} durationInFrames={1} fps={30} width={1080} height={1920} defaultProps={{clip: 'squat', time: 0, az: 0.6}} />
      <Composition id="CoachLab" component={CoachLab} durationInFrames={90} fps={30} width={format.width} height={format.height} defaultProps={{view: 'split' as 'split' | 'walk' | 'run' | 'side', xray: 0}} />
      <Composition id="AnatomyLab" component={AnatomyLab} durationInFrames={120} fps={30} width={format.width} height={format.height} defaultProps={{mode: 'muscles' as const}} />
    </Folder>
  </>
);
