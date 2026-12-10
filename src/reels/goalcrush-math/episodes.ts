/**
 * "GoalCrush Math" series (E02–E06). E01 = Reel #10 v2 "How far to run to burn 1 kg of fat?".
 * Every number below comes from the brief (section 4) and is used as is: km = kcal ÷ 70
 * (70 kg reference runner, ~1 kcal per kg per km — always shown with "≈").
 */
export type FoodId = 'pizza' | 'bigmac' | 'coke' | 'croissant' | 'meal';
export type TwistKind = 'pizza' | 'meal' | 'cans' | 'croissants' | 'marathon';

export type Episode = {
  id: 'E02' | 'E03' | 'E04' | 'E05' | 'E06';
  food: FoodId;
  /** question, last line in lime: HOW FAR TO RUN / TO BURN / [FOOD]? */
  q: string;
  /** "[FOOD] ≈ [kcal] kcal" beat */
  name: string;
  serving: string;
  kcal: number;
  /** km as the brief writes it (1 decimal) */
  km: number;
  twist: TwistKind;
  tease: {line: string; emoji: string; sub: string};
  source: string;
  /** E02 fix: the user's food photos instead of emoji, a fixed kcal label, the "to burn it fully" end card */
  photo?: string;
  nextPhoto?: string;
  fixedKcal?: boolean;
  burnCard?: boolean;
  /** E06 re-cut: its own (shorter) length and beats, a question-only frame 0, the series tag from this second */
  seconds?: number;
  beats?: Beats;
  hook?: {q: string; emoji: string};
  tagAt?: number;
};
export type Beats = {kcal: number; run: number; reveal: number; twist: number; tease: number; end: number};

const RUN = 'Running: ~1 kcal per kg per km (estimate)';
export const EPISODES: Episode[] = [
  {
    id: 'E02',
    food: 'pizza',
    q: '1 SLICE OF PIZZA?',
    name: '1 slice of pizza',
    serving: '14" cheese pizza, regular crust',
    kcal: 272,
    km: 3.9,
    twist: 'pizza',
    tease: {line: 'NEXT: THE BIG MAC', emoji: '🍔', sub: 'follow for E03'},
    source: `Pizza: USDA FoodData Central · ${RUN}`,
    photo: 'goalcrush-math/pizza.png',
    nextPhoto: 'goalcrush-math/bigmac.png',
    fixedKcal: true,
    burnCard: true,
  },
  {
    id: 'E03',
    food: 'bigmac',
    q: '1 BIG MAC?',
    name: '1 Big Mac',
    serving: "McDonald's USA",
    kcal: 580,
    km: 8.3,
    twist: 'meal',
    tease: {line: 'NEXT: ONE CAN OF COKE', emoji: '🥤', sub: "you'll be surprised"},
    source: `Big Mac & meal: McDonald's USA nutrition · ${RUN}`,
  },
  {
    id: 'E04',
    food: 'coke',
    q: '1 CAN OF COKE?',
    name: '1 can of Coke',
    serving: '330 ml',
    kcal: 139,
    km: 2.0,
    twist: 'cans',
    tease: {line: 'NEXT: THE CROISSANT', emoji: '🥐', sub: 'follow'},
    source: `Coke 330 ml: Coca-Cola official · ${RUN}`,
  },
  {
    id: 'E05',
    food: 'croissant',
    q: '1 CROISSANT?',
    name: '1 butter croissant',
    serving: 'medium, 57 g',
    kcal: 231,
    km: 3.3,
    twist: 'croissants',
    tease: {line: 'FINAL EPISODE: THE BIG MAC MEAL', emoji: '🍔🍟🥤', sub: 'follow'},
    source: `Croissant: USDA FoodData Central · ${RUN}`,
  },
  {
    id: 'E06',
    food: 'meal',
    q: '1 BIG MAC MEAL?',
    name: '1 Big Mac meal',
    serving: 'medium fries + medium Coke',
    kcal: 1170,
    km: 16.7,
    twist: 'marathon',
    tease: {line: 'Which food next?', emoji: '', sub: 'Comment it 👇'},
    source: `Big Mac meal: McDonald's USA nutrition · ${RUN}`,
    // 21 s cut: question only at frame 0, 16.7 km at 12 s, end card at 17.5 s
    seconds: 21,
    beats: {kcal: 3, run: 5.5, reveal: 12, twist: 14.5, tease: 17.5, end: 21},
    hook: {q: 'THIS MEAL?', emoji: '🍔🍟🥤'},
    tagAt: 3,
  },
];
export const episode = (id: Episode['id']) => EPISODES.find((e) => e.id === id)!;

/** 29 s per episode (brief: 25–30 s) */
export const SECONDS = 29;
/** the beats (brief §3), in seconds */
export const B: Beats = {kcal: 3, run: 7, reveal: 15, twist: 21, tease: 26, end: SECONDS};
export const beatsOf = (ep: Episode): Beats => ep.beats ?? B;
export const secondsOf = (ep: Episode) => ep.seconds ?? SECONDS;
