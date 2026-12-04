import {CoachId} from './story';

export type Lang = 'en' | 'ary';

export type Strings = {
  label: Record<CoachId, string>;
  gotThis: string;
  monday: string;
  best: string;
  more: string;
  later: string;
  tomorrow: string;
  bruk: string;
  krak: string;
  question: string;
  plan: string;
  title: string;
  comment: string;
};

export const STRINGS: Record<Lang, Strings> = {
  en: {
    label: {tomorrow: 'TOMORROW', motivation: 'MOTIVATION', ego: 'EGO', discipline: 'DISCIPLINE', obsession: 'OBSESSION'},
    gotThis: 'You got this!!',
    monday: 'Monday…',
    best: "I'm the best!",
    more: 'MORE! MORE!',
    later: 'Later…',
    tomorrow: 'Tomorrow!',
    bruk: 'BRUK!',
    krak: 'KRAK!',
    question: 'WHICH ONE\nARE YOU?',
    plan: 'Discipline needs a plan —\nlink in bio',
    title: '5 TYPES OF\nGYM PEOPLE',
    comment: 'COMMENT:',
  },
  ary: {
    label: {tomorrow: 'غدا نبدا', motivation: 'الحماس', ego: 'الإيگو', discipline: 'الانضباط', obsession: 'الهوس'},
    gotThis: 'نتا قدها!!',
    monday: 'نبدا الاثنين…',
    best: 'أنا الأحسن!',
    more: 'زيد! زيد!',
    later: 'من بعد…',
    tomorrow: 'غدا!',
    bruk: 'BRUK!',
    krak: 'KRAK!',
    question: 'واش نتا\nشكون فيهم؟',
    plan: 'الانضباط خاصو خطة —\nالرابط فالبيو',
    title: '5 أنواع ديال\nالناس فالجيم',
    comment: 'كتب:',
  },
};
