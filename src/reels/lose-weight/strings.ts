import {CaptionKey, CoachId, LineKey} from './story';

/** Language layer only: everything else (animation, timing, camera, counters) is shared from story.ts. */
export type Lang = 'en' | 'ary';

export type Strings = {
  label: Record<CoachId, string>;
  line: Record<LineKey, string>;
  caption: Record<CaptionKey, string>;
  title: string;
  hook: string;
  bruk: string;
  krak: string;
  end: {question: string; comment: string; names: CoachId[]; plan: string; follow: string};
};

export const STRINGS: Record<Lang, Strings> = {
  en: {
    label: {tomorrow: 'TOMORROW', bunny: 'BUNNY', monday: 'MONDAY', protein: 'PROTEIN', scale: 'SCALE'},
    line: {
      cardio: 'Cardio is everything!',
      monday: 'I start Monday…',
      later: 'Later… Tomorrow!',
      scale: 'Why +200g?!',
    },
    caption: {
      smarter: 'TRAIN SMARTER.\nRECOVER BETTER.',
      normal: '+200 g overnight = water & food.\nTotally normal.',
    },
    title: '5 TYPES OF PEOPLE\nTRYING TO LOSE WEIGHT',
    hook: 'WHICH TYPE ARE YOU?',
    bruk: 'BRUK!',
    krak: 'KRAK!',
    end: {
      question: 'WHICH TYPE\nARE YOU?',
      comment: 'Comment',
      names: ['bunny', 'monday', 'scale', 'protein', 'tomorrow'],
      plan: 'Protein plan — Link in bio',
      follow: 'FOLLOW FOR PART 3',
    },
  },
  ary: {
    label: {tomorrow: 'غدا', bunny: 'الكارديو', monday: 'الاثنين', protein: 'البروتين', scale: 'الميزان'},
    line: {
      cardio: 'الكارديو هو كلشي!',
      monday: 'غادي نبدا الاثنين…',
      later: 'من بعد… غدا!',
      scale: 'علاش زادو 200 غرام؟!',
    },
    caption: {
      smarter: 'تمرّن بذكاء.\nوريّح مزيان.',
      normal: '\u2066+200\u2069 غرام فليلة = ماء وماكلة.\nعادي بزاف.',
    },
    title: '5 أنواع ديال الناس\nاللي بغاو ينقصو الكيلوات',
    hook: 'نتا شكون فيهم؟',
    bruk: 'BRUK!',
    krak: 'KRAK!',
    end: {
      question: 'نتا شكون\nفيهم؟',
      comment: 'كتب:',
      names: ['bunny', 'monday', 'scale', 'protein', 'tomorrow'],
      plan: 'خطة البروتين — الرابط فالبيو',
      follow: 'تابعنا للجزء 3',
    },
  },
};
