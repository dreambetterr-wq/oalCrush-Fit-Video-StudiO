/**
 * Reel #01 — "WHERE DOES FAT GO?" (GoalCrush Fit, English). 27 s, 1080×1920, 30 fps.
 * Open loop: hook (10 kg of fat vanishes off a scale) → 4 wrong guesses acted out by the mannequin, each
 * stamped with a red X → black "the answer: something you do 17,000 times a day" → reveal: you BREATHE it
 * out → how (fat + O2 → CO2 + water) → route (cells → blood → heart → lungs → mouth → air) → numbers
 * (84% CO2 / 16% water, Meerman & Brown, BMJ 2014) → twist + "Part 2" CTA → ends on the empty scale, the
 * frame the hook starts on (clean loop).
 *
 * The six requested animation skills were not available in this repo/session; each scene says which
 * in-repo replacement stands in for which skill (SCENES below, shown on the storyboard).
 */
export const SECONDS = 27;

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const lin = (t: number, a: number, b: number) => clamp01((t - a) / Math.max(1e-4, b - a));
export const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
export const backOut = (k: number, s = 1.7) => 1 + (s + 1) * Math.pow(k - 1, 3) + s * Math.pow(k - 1, 2);
/** 0→1 in [a, a+fin], 1→0 in [b-fout, b] */
export const win = (t: number, a: number, b: number, fin = 0.2, fout = 0.2) => Math.min(easeOut(lin(t, a, a + fin)), 1 - lin(t, b - fout, b));

export const LIME = '#8BD23F';
export const RED = '#FF2D2D';
export const BLUE = '#62C4FF';
export const BLACK = '#050505';
export const FONT = '"Poppins", "Inter", sans-serif';
/** text safe zone: keep text between these y values */
export const SAFE = {top: 220, bottom: 1920 - 380};

// ── timeline (seconds) ──
export const HOOK = [0, 1.5] as const;
export const DROP_LAND = 0.38; // the fat block hits the scale
export const KG_COUNT = [0.4, 0.78] as const; // 0.0 → 10.0 kg
export const VANISH = [1.02, 1.32] as const; // the block disappears in a puff
export const QUESTION = [1.5, 3.0] as const;
export type GuessId = 'sweat' | 'poop' | 'muscle' | 'heat';
export const GUESSES: {id: GuessId; at: readonly [number, number]; text: string}[] = [
  {id: 'sweat', at: [3.0, 5.2], text: 'Sweated out?'},
  {id: 'poop', at: [5.2, 7.4], text: 'Pooped out?'},
  {id: 'muscle', at: [7.4, 9.6], text: 'Turned into muscle?'},
  {id: 'heat', at: [9.6, 12.0], text: 'Burned into heat?'},
];
/** the red X stamps this long before the end of each guess */
export const X_LEAD = 0.6;
export const OPEN_LOOP = [12.0, 14.5] as const;
export const REVEAL = [14.5, 17.5] as const;
/** the exhale hands over to the 3D CO2 molecules (the camera goes into the breath cloud) */
export const MATCH_CUT = 15.9;
export const BREAKDOWN = [17.5, 19.5] as const;
export const ROUTE = [19.5, 22.0] as const;
export const NUMBERS = [22.0, 24.5] as const;
export const TWIST = [24.5, 25.7] as const;
export const CTA = [25.7, SECONDS] as const;

/** scene → the requested skill it stands in for (storyboard labels) */
export const SCENES: {at: readonly [number, number]; name: string; skill: string}[] = [
  {at: HOOK, name: 'HOOK', skill: 'Zack-d-films → 3D (Three.js)'},
  {at: QUESTION, name: 'QUESTION', skill: 'minimal-graphics → text pops'},
  ...GUESSES.map((g, i) => ({at: g.at, name: `GUESS ${i + 1}`, skill: 'Stick-figures → mannequin gag'})),
  {at: OPEN_LOOP, name: 'OPEN LOOP', skill: 'minimal-graphics → typewriter'},
  {at: REVEAL, name: 'REVEAL', skill: 'Zack-d-films → 3D exhale + CO2'},
  {at: BREAKDOWN, name: 'HOW', skill: 'Breakdown → 3D molecules'},
  {at: ROUTE, name: 'ROUTE', skill: 'map-route → SVG route on body'},
  {at: NUMBERS, name: 'NUMBERS', skill: 'graph → SVG donut + counters'},
  {at: TWIST, name: 'TWIST', skill: 'minimal-graphics → text'},
  {at: CTA, name: 'CTA / LOOP', skill: 'minimal-graphics → end card'},
];

export const TEXT = {
  hook: '10 kg of fat vanished.',
  question: 'Where did it actually go?',
  questionSub: 'Even many doctors get this wrong.',
  openLoop: ['The answer:', 'something you do', '17,000 times a day.'],
  equation: ['C₅₅H₁₀₄O₆', '+ 78 O₂', '→', '55 CO₂', '+ 52 H₂O', '+ energy'],
  route: ['working cells', 'blood', 'heart', 'lungs', 'mouth', 'air'],
  numbers: {
    co2: {kg: '8.4 kg', label: 'exhaled as CO₂', pct: 84},
    h2o: {kg: '1.6 kg', label: 'water', sub: 'urine, sweat, breath, tears', pct: 16},
    note: 'Only when your body burns it for energy.',
    source: 'Source: Meerman & Brown, BMJ 2014',
  },
  twist: ['So why can’t you', 'just breathe faster?'],
  cta: {part: 'Part 2 →', follow: 'Follow'},
} as const;

// ── Darija (Moroccan Arabic, Arabic script; Cairo font, right-to-left) ──
export type Lang = 'en' | 'dar';
export const FONT_AR = '"Cairo", "IBM Plex Sans Arabic", "Poppins", sans-serif';
export const TEXT_DAR = {
  hook: ['10 كيلو ديال الشحمة', 'تبخّرات.'],
  question: ['فين مشات', 'بالضبط؟'],
  questionSub: 'حتى بزاف ديال الطبّة كيغلطو فهادي.',
  guess: 'احتمال',
  guesses: ['خرجات فالعرق؟', 'مشات للطواليط؟', 'ولّات عضلات؟', 'ولّات غير سخانة؟'],
  openLoop: ['الجواب:', 'حاجة كدّيرها', '17,000 مرة فالنهار.'],
  reveal: ['كتخرّجها', 'بالنّفَس', 'ديالك.'],
  how: 'كيفاش؟',
  equation: ['C₅₅H₁₀₄O₆', '+ 78 O₂', '→', '55 CO₂', '+ 52 H₂O', '+ طاقة'],
  co2Out: 'CO₂ ← الرّية',
  h2oOut: 'H₂O ← برّا',
  route: ['الخلايا', 'الدّم', 'القلب', 'الرّية', 'الفم', 'الهوا'],
  routeTitle: 'الطريق لبرّا',
  simplified: 'مبسّطة',
  ring: ['10 كيلو', 'ديال الشحمة', 'CO₂'],
  numbers: {
    co2: {kg: '8.4 كيلو', label: 'كتخرج CO₂', pct: 84},
    h2o: {kg: '1.6 كيلو', label: 'ما', sub: 'بول، عرق، نفس، دموع', pct: 16},
    note: 'غير ملّي جسمك كيحرقو باش ياخد الطاقة.',
    source: 'المصدر: Meerman & Brown, BMJ 2014',
  },
  twist: ['علاش ما تتنفّسش', 'بالزّربة وصافي؟'],
  cta: {part: '← الجزء 2', follow: 'تابعنا'},
} as const;
