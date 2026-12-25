/** Where the animation is. Everything the renderer draws derives from this. */
export type RenderState = {
  /** Morph progress, linear, 0 (Before) to 1 (After). */
  p: number;
  /** Strength of the red and green diff tints. */
  del: number;
  add: number;
};

export type Timing = {
  /** Seconds each side is held still so people can read it. */
  hold: number;
  /** Seconds the morph takes. */
  morph: number;
  /** Play back to Before at the end so the loop has no jump. */
  loopBack: boolean;
};

export const clamp = (x: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (lo: number, hi: number, x: number) => {
  const t = clamp((x - lo) / (hi - lo));
  return t * t * (3 - 2 * t);
};

/** The same curve CSS calls `cubic-bezier()`. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, s: number) =>
    3 * a * s * (1 - s) ** 2 + 3 * b * s * s * (1 - s) + s ** 3;
  return (t: number) => {
    if (t <= 0 || t >= 1) return clamp(t);
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < t) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

/** A damped spring that overshoots by about 5% and settles exactly on 1. */
const spring = (t: number) => {
  if (t <= 0 || t >= 1) return clamp(t);
  const swing = Math.cos(7.5 * t) + (7 / 7.5) * Math.sin(7.5 * t);
  return 1 - Math.exp(-7 * t) * swing * (1 - t ** 6);
};

export const EASINGS = {
  smooth: { name: "Smooth", ease: bezier(0.65, 0, 0.3, 1) },
  snappy: { name: "Snappy", ease: bezier(0.85, 0, 0.08, 1) },
  springy: { name: "Springy", ease: spring },
} as const;

export type EasingId = keyof typeof EASINGS;

export const isEasingId = (id: unknown): id is EasingId =>
  typeof id === "string" && Object.hasOwn(EASINGS, id);

export const totalDuration = ({ hold, morph, loopBack }: Timing) =>
  hold * 2 + morph * (loopBack ? 2 : 1);

export const BEFORE: RenderState = { p: 0, del: 0, add: 0 };
export const AFTER: RenderState = { p: 1, del: 0, add: 0 };

export function stateAt(t: number, { hold, morph, loopBack }: Timing): RenderState {
  if (t < hold) {
    const lead = Math.min(0.7, hold * 0.6);
    return { p: 0, del: smoothstep(hold - lead, hold - lead * 0.35, t), add: 0 };
  }
  if (t < hold + morph) return { p: (t - hold) / morph, del: 1, add: 1 };

  const rest = t - hold - morph;
  if (rest < hold || !loopBack) {
    return { p: 1, del: 0, add: 1 - smoothstep(hold * 0.4, Math.min(hold, hold * 0.4 + 0.5), rest) };
  }
  return { p: clamp(1 - (rest - hold) / morph), del: 0, add: 0 };
}

/** State while the user drags the playhead by hand. */
export const scrubState = (p: number): RenderState => ({
  p,
  del: smoothstep(0, 0.05, p),
  add: 1 - smoothstep(0.96, 1, p),
});

/** The moments within the morph when each kind of change happens. */
export const PHASES = {
  out: [0, 0.3],
  move: [0.1, 0.8],
  in: [0.58, 0.84],
  /** Later lines start a touch later, so the motion ripples downwards. */
  stagger: 0.12,
} as const;

/** Position of a moving line. `order` is 0 for the first line, 1 for the last. */
export function movePhase(p: number, order: number, ease: (t: number) => number) {
  const [start, end] = PHASES.move;
  const from = start + order * PHASES.stagger;
  return ease(clamp((p - from) / (end - start)));
}

/** The window resizes with the last line, so it never cuts that line off. */
export const growPhase = (p: number, ease: (t: number) => number) => movePhase(p, 1, ease);

export const outPhase = (p: number) => 1 - smoothstep(PHASES.out[0], PHASES.out[1], p);

export function inPhase(p: number, order: number) {
  const [start, end] = PHASES.in;
  const from = start + order * PHASES.stagger;
  const t = clamp((p - from) / (end - start));
  return 1 - (1 - t) ** 3;
}
