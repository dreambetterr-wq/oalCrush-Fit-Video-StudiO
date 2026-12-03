import React from 'react';
import type {SceneSpec} from '../videos/schema';
import {BodyIntroScene} from './BodyIntroScene';
import {MuscleMapScene} from './MuscleMapScene';
import {FatTissueScene} from './FatTissueScene';
import {LipolysisScene} from './LipolysisScene';
import {MitochondriaScene} from './MitochondriaScene';
import {ExerciseScene} from './ExerciseScene';
import {BrandOutroScene} from './BrandOutroScene';

/**
 * Scene registry: maps a scene `kind` (from the episode JSON) to the React
 * component that renders it. Add a new kind here + in videos/schema.ts to
 * extend the system for new topics.
 */
export const renderScene = (scene: SceneSpec, sources: string[]): React.ReactNode => {
  switch (scene.kind) {
    case 'bodyIntro':
      return <BodyIntroScene scene={scene} />;
    case 'muscleMap':
      return <MuscleMapScene scene={scene} />;
    case 'fatTissue':
      return <FatTissueScene scene={scene} />;
    case 'lipolysis':
      return <LipolysisScene scene={scene} />;
    case 'mitochondria':
      return <MitochondriaScene scene={scene} />;
    case 'exercise':
      return <ExerciseScene scene={scene} />;
    case 'brandOutro':
      return <BrandOutroScene scene={scene} sources={sources} />;
  }
};
