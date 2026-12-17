import type {TimedWord} from '../kit';
import {risingCut, MatchCutCfg} from './matchCut';
import {TypeId} from './types';
import VO from './vo.json';

/**
 * "5 TYPES OF PEOPLE DOING PUSH-UPS": 42 s, 1080×1920, 30 fps. Single source of truth for every time.
 *   0.0  hook title over the WORM            22.0–25.0  mid CTA (freeze, no voice)
 *   0.0  1 WORM · 6.6 2 NODDER · 11.2 3 MOUNTAIN · 16.0 4 HALF REP · 25.0 5 REAL ONE (front)
 *   28.6 REAL ONE side view → push-in → match cut → anatomy card (~8 s) → end CTA
 */
export const FPS = 30;

export type Shot = {id: TypeId | 'freeze' | 'realSide'; from: number; to: number};
export const SHOTS: Shot[] = [
  {id: 'worm', from: 0, to: 9.0},
  {id: 'nodder', from: 9.0, to: 15.0},
  {id: 'mountain', from: 15.0, to: 21.6},
  {id: 'half', from: 21.6, to: 27.6},
  {id: 'real', from: 27.6, to: 29.6},
  {id: 'realSide', from: 29.6, to: 999},
];
export const shotAt = (t: number) => SHOTS.find((s) => t >= s.from && t < s.to) ?? SHOTS[SHOTS.length - 1];
export const TITLE_END = 3.0;
/** mid CTA: the Mountain's last frame, frozen, in the voice pause */
/** v3: the mid CTA is removed (never active) */
export const FREEZE = {from: -10, to: -10, at: 0, of: 'mountain' as TypeId};

/** voice lines (vo.json order) and where they start */
export const VO_AT = [0.2, 3.2, 9.2, 15.2, 21.8, 27.8, 0, 0];
/** match cut inside the realSide shot (local time): slow controlled reps (0.75×), cut on the 2nd rising rep */
export const REAL_SIDE: MatchCutCfg = {cut: risingCut(0.75, 3), open: 0.55, speed: 0.75, push: 1.5, scale: 0.62, centre: {x: 540, y: 930}, cardX: 130, cardW: 820};
const sideFrom = SHOTS.find((s) => s.id === 'realSide')!.from;
export const CUT_AT = sideFrom + REAL_SIDE.cut;
VO_AT[6] = CUT_AT + REAL_SIDE.open + 0.35;
export const CARD_CAPTION = 'Full range = chest, triceps and core work together.';
/** end card (~3 s after the anatomy card's ~7.5 s) */
export const END_AT = CUT_AT + 7.57;
export const SECONDS = Math.ceil(END_AT + 4.7);
SHOTS[SHOTS.length - 1].to = SECONDS;
/** REAL ONE side view: form checks before the push-in (composition clock) */
export const FORM = {line: SIDE_FROM_T() + 0.2, chest: SIDE_FROM_T() + 1.2, slow: SIDE_FROM_T() + 2.7, end: CUT_AT - REAL_SIDE.push + 0.15};
function SIDE_FROM_T() {
  return SHOTS.find((s) => s.id === 'realSide')!.from;
}
VO_AT[7] = END_AT + 0.15;

export type VoLine = {id: number; file: string; text: string; duration: number; words: TimedWord[]};
export const LINES: (VoLine & {at: number})[] = (VO.lines as VoLine[]).map((l, i) => ({...l, at: VO_AT[i]}));
/** all words on the composition clock */
export const WORDS: TimedWord[] = LINES.flatMap((l) => l.words.map((w) => ({text: w.text, start: l.at + w.start, end: l.at + w.end})));

/** speech bubbles: after the type's name is spoken, to the end of its shot */
export const BUBBLE: Partial<Record<TypeId, {from: number; to: number}>> = {
  worm: {from: 4.5, to: 8.9},
  nodder: {from: 10.5, to: 14.9},
  mountain: {from: 16.7, to: 21.6},
  half: {from: 23.1, to: 27.5},
};
/** HALF REP counter: 1 → 50 over the shot, fast (the reps are tiny) */
export const COUNT = {from: 22.0, to: 27.0, max: 50};
export const countAt = (t: number) => Math.max(0, Math.min(COUNT.max, Math.floor(1 + ((t - COUNT.from) / (COUNT.to - COUNT.from)) * (COUNT.max - 1))));
