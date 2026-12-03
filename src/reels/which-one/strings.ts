import {CoachId} from './story';

export type Lang = 'en' | 'ary';

export type Strings = {
  label: Record<CoachId, string>;
  later: string;
  monday: string;
  best: string;
  crack: string;
  question: string;
};

export const STRINGS: Record<Lang, Strings> = {
  en: {
    label: {tomorrow: 'TOMORROW', motivation: 'MOTIVATION', ego: 'EGO', discipline: 'DISCIPLINE', obsession: 'OBSESSION'},
    later: 'Later…',
    monday: "I'll start again Monday",
    best: "I'm the best",
    crack: 'CRACK!',
    question: 'WHICH ONE\nARE YOU?',
  },
  ary: {
    label: {tomorrow: 'غدا نبدا', motivation: 'الحماس', ego: 'الإيگو', discipline: 'الانضباط', obsession: 'الهوس'},
    later: 'من بعد…',
    monday: 'نبدا الاثنين',
    best: 'أنا الأحسن',
    crack: 'CRACK!',
    question: 'واش نتا\nشكون فيهم؟',
  },
};
