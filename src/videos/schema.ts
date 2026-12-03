import {z} from 'zod';

/**
 * GOALCRUSH FIT episode schema.
 * An episode is an ordered list of typed scenes. Every string, number and
 * timing here is editable in Remotion Studio's props panel or via a JSON
 * file passed to the render script — no code changes needed for new copy.
 *
 * Scene `kind`s are the reusable building blocks; new topics combine them
 * (or register new kinds in src/scenes/registry.tsx).
 */

export const captionSchema = z.object({
  from: z.number().int().min(0),
  to: z.number().int().min(1),
  text: z.string(),
});

const base = {
  id: z.string(),
  chapter: z.string(),
  durationInFrames: z.number().int().min(30),
  captions: z.array(captionSchema),
};

const muscleCallout = z.object({
  muscle: z.string(),
  title: z.string(),
  detail: z.string().optional(),
  side: z.enum(['left', 'right']),
  labelY: z.number().optional(),
  start: z.number().int(),
  end: z.number().int(),
});

const stat = z.object({value: z.number(), decimals: z.number().int().optional(), prefix: z.string().optional(), suffix: z.string().optional(), label: z.string(), sub: z.string().optional()});

export const sceneSchema = z.discriminatedUnion('kind', [
  z.object({kind: z.literal('bodyIntro'), ...base, kicker: z.string(), headline: z.string()}),
  z.object({kind: z.literal('muscleMap'), ...base, headline: z.string(), callouts: z.array(muscleCallout), stat}),
  z.object({kind: z.literal('fatTissue'), ...base, headline: z.string(), kicker: z.string(), stat, cellStat: stat}),
  z.object({
    kind: z.literal('lipolysis'),
    ...base,
    steps: z.array(z.object({kicker: z.string(), headline: z.string()})).length(3),
    hormone: z.string(),
    takeaway: z.string(),
  }),
  z.object({
    kind: z.literal('mitochondria'),
    ...base,
    headline: z.string(),
    atp: stat,
    outcomeHeadline: z.string(),
    exhaledPct: z.number(),
    waterPct: z.number(),
  }),
  z.object({
    kind: z.literal('exercise'),
    ...base,
    headline: z.string(),
    heartRate: z.tuple([z.number(), z.number()]),
    kcal: z.number(),
    chart: z.object({
      title: z.string(),
      xLabel: z.string(),
      yLabel: z.string(),
      points: z.array(z.tuple([z.number(), z.number()])),
      highlightX: z.number(),
      highlightLabel: z.string(),
      footnote: z.string(),
    }),
  }),
  z.object({kind: z.literal('brandOutro'), ...base, tagline: z.string(), cta: z.string()}),
]);

export const episodeSchema = z.object({
  title: z.string(),
  transitionFrames: z.number().int().min(0).max(40),
  scenes: z.array(sceneSchema),
  sources: z.array(z.string()),
  soundtrack: z.string().optional(),
});

export type Episode = z.infer<typeof episodeSchema>;
export type SceneSpec = z.infer<typeof sceneSchema>;
export type SceneOf<K extends SceneSpec['kind']> = Extract<SceneSpec, {kind: K}>;

export const episodeDuration = (e: Episode) =>
  e.scenes.reduce((a, s) => a + s.durationInFrames, 0) - Math.max(0, e.scenes.length - 1) * e.transitionFrames;
