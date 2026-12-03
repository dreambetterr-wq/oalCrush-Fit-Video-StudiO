/**
 * Turns a Kokoro VO manifest (scripts/build-voice.py) into an absolute
 * timeline. Lines play back to back with a small gap. Extra pauses can be
 * inserted after specific lines. Scenes are cut on these times, so the
 * visuals always follow the real narration.
 */
export type VoManifest = {
  lines: {id: number; file: string; text: string; duration: number; words: {text: string; start: number; end: number; key?: string}[]}[];
};

export type TimedLine = {
  id: number;
  file: string;
  text: string;
  start: number;
  end: number;
  words: {text: string; start: number; end: number; key?: string}[];
};

export const buildVoTimeline = (vo: VoManifest, opts: {start: number; gap: number; pauseAfter?: Record<number, number>}) => {
  let t = opts.start;
  const lines: TimedLine[] = vo.lines.map((l) => {
    const start = t;
    const line = {
      id: l.id,
      file: l.file,
      text: l.text,
      start,
      end: start + l.duration,
      words: l.words.map((w) => ({text: w.text, key: w.key, start: start + w.start, end: start + w.end})),
    };
    t = line.end + opts.gap + (opts.pauseAfter?.[l.id] ?? 0);
    return line;
  });
  /**
   * Absolute start of the nth word in a line that begins with `prefix`.
   * Words may carry a `key` (the cue word they stand for in another
   * language); keyed words are matched first, so one scene timeline serves
   * every translation.
   */
  const word = (lineId: number, prefix: string, nth = 0) => {
    const l = lines[lineId - 1];
    const keyed = l.words.filter((w) => w.key?.toLowerCase() === prefix.toLowerCase());
    const hits = keyed.length ? keyed : l.words.filter((w) => w.text.toLowerCase().startsWith(prefix.toLowerCase()));
    const w = hits[nth];
    if (!w) throw new Error(`word "${prefix}" #${nth} not found in line ${lineId}`);
    return w.start;
  };
  const S = (lineId: number) => lines[lineId - 1].start;
  return {lines, word, S, speechEnd: lines[lines.length - 1].end};
};

/** Piecewise keyframes in seconds: [time, value, ease?]. */
export const kf = (t: number, keys: [number, number, ((x: number) => number)?][]) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) {
      const x = (t - t0) / Math.max(1e-6, t1 - t0);
      return v0 + (v1 - v0) * (e ? e(x) : x * x * (3 - 2 * x));
    }
  }
  return keys[keys.length - 1][1];
};

/**
 * A clock that slows smoothly to a stop at f0, holds until f1 and then
 * ramps back to real time. Used for the freeze-frame: motion eases out
 * instead of snapping.
 */
export const freezeClock = (t: number, f0: number, f1: number, r = 0.35) => {
  if (t < f0 - r) return t;
  if (t < f0) {
    const u = t - (f0 - r);
    return f0 - r + u - (u * u) / (2 * r);
  }
  if (t < f1) return f0 - r / 2;
  if (t < f1 + r) {
    const u = t - f1;
    return f0 - r / 2 + (u * u) / (2 * r);
  }
  return f0 + (t - f1 - r);
};
