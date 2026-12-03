import type {Episode} from '../schema';

/**
 * EPISODE 01 — "What Happens Inside Your Body When You Lose Fat?"
 * All copy, timings (frames @ 30fps, local to each scene) and figures.
 * Claims are kept conservative and sourced (see `sources`).
 */
export const fatLossEpisode: Episode = {
  title: 'What Happens Inside Your Body When You Lose Fat?',
  transitionFrames: 16,
  soundtrack: 'audio/fat-loss-score.wav',
  scenes: [
    {
      kind: 'bodyIntro',
      id: 'hook',
      chapter: 'The question',
      durationInFrames: 210,
      kicker: 'GOALCRUSH FIT · Science',
      headline: 'What happens\ninside your body\nwhen you *lose* *fat?*',
      captions: [
        {from: 70, to: 140, text: 'One kilogram of body fat stores roughly *7,700* *calories.*'},
        {from: 140, to: 208, text: 'So where does it *go* when you lose it?'},
      ],
    },
    {
      kind: 'muscleMap',
      id: 'muscles',
      chapter: 'The engine',
      durationInFrames: 250,
      headline: 'Your muscles:\nthe *engine*',
      stat: {value: 600, suffix: '+', label: 'Skeletal muscles', sub: 'about 40% of your body weight'},
      callouts: [
        {muscle: 'deltoids', title: 'Deltoids', detail: 'Shoulder', side: 'right', labelY: 820, start: 40, end: 246},
        {muscle: 'pectorals', title: 'Pectorals', detail: 'Chest', side: 'left', labelY: 760, start: 56, end: 246},
        {muscle: 'abs', title: 'Core', detail: 'Rectus abdominis', side: 'right', labelY: 1040, start: 72, end: 246},
        {muscle: 'quadriceps', title: 'Quadriceps', detail: 'Largest muscle group', side: 'left', labelY: 1250, start: 88, end: 246},
      ],
      captions: [
        {from: 20, to: 120, text: 'Over *600* skeletal muscles move your body.'},
        {from: 120, to: 248, text: 'They are your biggest *energy* *consumers* — and they run on fat.'},
      ],
    },
    {
      kind: 'fatTissue',
      id: 'fat-cells',
      chapter: 'The storage',
      durationInFrames: 270,
      kicker: 'Adipose tissue · Magnified',
      headline: 'Meet your\n*fat* *cells*',
      stat: {value: 30, prefix: '~', suffix: ' bn', label: 'Fat cells in an adult', sub: 'typical estimate — number stays stable'},
      cellStat: {value: 90, suffix: '%', prefix: '~', label: 'of each cell', sub: 'is one droplet of stored fat'},
      captions: [
        {from: 0, to: 90, text: 'Beneath the skin lies *adipose* *tissue.*'},
        {from: 110, to: 190, text: 'Billions of fat cells — *adipocytes.*'},
        {from: 190, to: 268, text: 'Each one stores energy as *triglycerides.*'},
      ],
    },
    {
      kind: 'lipolysis',
      id: 'lipolysis',
      chapter: 'The release',
      durationInFrames: 450,
      hormone: 'Adrenaline',
      steps: [
        {kicker: 'Step 1 · The signal', headline: 'Hormones *unlock*\nthe fat cell'},
        {kicker: 'Step 2 · Lipolysis', headline: 'Fat is *split*\ninto fuel'},
        {kicker: 'Step 3 · Release', headline: 'Fuel enters\nthe *bloodstream*'},
      ],
      takeaway: 'Fat cells *shrink* —\nthey don’t disappear',
      captions: [
        {from: 10, to: 150, text: 'In a calorie deficit, hormones like *adrenaline* signal your fat cells.'},
        {from: 160, to: 300, text: 'Enzymes split each triglyceride into *glycerol* + *3* *fatty* *acids.*'},
        {from: 305, to: 448, text: 'The fatty acids travel through your blood — and the cell *shrinks.*'},
      ],
    },
    {
      kind: 'mitochondria',
      id: 'mitochondria',
      chapter: 'The burn',
      durationInFrames: 420,
      headline: 'Burned in your\n*mitochondria*',
      atp: {value: 106, prefix: '~', label: 'ATP from one fatty acid', sub: 'palmitate, fully oxidised'},
      outcomeHeadline: 'Where does\nthe fat *go?*',
      exhaledPct: 84,
      waterPct: 16,
      captions: [
        {from: 10, to: 110, text: 'Inside muscle cells, *mitochondria* burn fatty acids for energy.'},
        {from: 110, to: 205, text: 'One fatty acid can yield over *100* *ATP* — your cells’ energy currency.'},
        {from: 215, to: 315, text: 'The fat itself leaves your body as *CO₂* and *water.*'},
        {from: 315, to: 418, text: 'About *84%* is breathed out. The rest leaves as *water.*'},
      ],
    },
    {
      kind: 'exercise',
      id: 'exercise',
      chapter: 'The work',
      durationInFrames: 390,
      headline: 'Movement\n*multiplies* demand',
      heartRate: [68, 146],
      kcal: 412,
      chart: {
        title: 'Fat burning vs. intensity',
        xLabel: 'Exercise intensity · % VO₂max',
        yLabel: 'Fat oxidation',
        points: [
          [20, 0.24], [30, 0.4], [40, 0.55], [50, 0.67], [60, 0.72], [70, 0.62], [80, 0.36], [90, 0.12],
        ],
        highlightX: 60,
        highlightLabel: 'Fat-max zone',
        footnote: 'Illustrative curve · after Achten & Jeukendrup, 2004',
      },
      captions: [
        {from: 10, to: 120, text: 'During exercise, working muscle can raise its energy use up to *100-fold.*'},
        {from: 125, to: 245, text: 'Steady, moderate effort keeps *fat* *burning* near its peak.'},
        {from: 250, to: 388, text: 'Training + a consistent calorie deficit = *real* *fat* *loss.*'},
      ],
    },
    {
      kind: 'brandOutro',
      id: 'outro',
      chapter: 'GOALCRUSH FIT',
      durationInFrames: 210,
      tagline: 'Crush your goals. Backed by science.',
      cta: 'Follow for science-backed training',
      captions: [],
    },
  ],
  sources: [
    'Meerman & Brown (2014) BMJ 349:g7257 — fate of metabolised fat (84% CO₂ / 16% H₂O)',
    'Spalding et al. (2008) Nature 453:783 — adipocyte number stable in adulthood',
    'Achten & Jeukendrup (2004) Nutrition 20:716 — fat oxidation vs exercise intensity',
    'Hargreaves & Spriet (2020) Nat Metab 2:817 — skeletal muscle energy metabolism in exercise',
  ],
};
