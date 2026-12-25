import { morph, toUnits, type Morph, type Token } from "./morph";
import type { Picture } from "./picture";
import type { EasingId } from "./timeline";
import type { ThemeId } from "./themes";

export const FRAMES = {
  wide: { name: "Landscape", ratio: "16:9", w: 1920, h: 1080 },
  square: { name: "Square", ratio: "1:1", w: 1080, h: 1080 },
  portrait: { name: "Portrait", ratio: "4:5", w: 1080, h: 1350 },
  story: { name: "Story", ratio: "9:16", w: 1080, h: 1920 },
} as const;

export type FrameId = keyof typeof FRAMES;

export const isFrameId = (id: unknown): id is FrameId =>
  typeof id === "string" && Object.hasOwn(FRAMES, id);

/** The first three come from the theme, the rest from the user. */
export const BACKDROPS = {
  pleats: "Pleats",
  glow: "Glow",
  plain: "Plain",
  color: "Colour",
  gradient: "Gradient",
  image: "Image",
} as const;
export type BackdropId = keyof typeof BACKDROPS;
export const isBackdropId = (id: unknown): id is BackdropId =>
  typeof id === "string" && Object.hasOwn(BACKDROPS, id);

export type Backdrop =
  | { style: "pleats" | "glow" | "plain" }
  | { style: "color"; color: string }
  | { style: "gradient"; from: string; to: string }
  | { style: "image"; picture: Picture };

/** The centred part of a `w` by `h` picture that fills a `toW` by `toH` box. */
export function cover(w: number, h: number, toW: number, toH: number) {
  const zoom = Math.max(toW / w, toH / h);
  const crop = { w: toW / zoom, h: toH / zoom };
  return { x: (w - crop.w) / 2, y: (h - crop.h) / 2, ...crop };
}

/** A diff highlight: a block of whole lines, or the words that changed on one. */
export type Mark = { line: number; lines: number; from: number; to: number; whole: boolean };

/** One line's journey, for the timeline: `null` means it isn't there. */
export type Thread = { from: number | null; to: number | null; color: string };

export type Scene = {
  frame: { w: number; h: number };
  theme: ThemeId;
  backdrop: Backdrop;
  easing: EasingId;
  fg: string;
  bg: string;
  filename: string;
  titleBar: boolean;
  lineNumbers: boolean;
  diffColors: boolean;
  codeFont: string;
  uiFont: string;
  /** All in frame pixels. */
  size: number;
  cell: number;
  row: number;
  baseline: number;
  gutter: number;
  win: { x: number; w: number; radius: number; title: number; padX: number; padTop: number; padBottom: number };
  rows: { before: number; after: number };
  morph: Morph;
  removedMarks: Mark[];
  addedMarks: Mark[];
  threads: Thread[];
};

export type SceneInput = {
  before: Token[][];
  after: Token[][];
  frame: FrameId;
  theme: ThemeId;
  backdrop: Backdrop;
  easing: EasingId;
  fg: string;
  bg: string;
  filename: string;
  titleBar: boolean;
  lineNumbers: boolean;
  diffColors: boolean;
  codeFont: string;
  uiFont: string;
};

type Metrics = { cell: number; ascent: number; descent: number };

const PROBE = 100;
const metricsCache = new Map<string, Metrics>();
let probe: CanvasRenderingContext2D | null = null;

function getProbe(font: string) {
  probe ??= document.createElement("canvas").getContext("2d")!;
  probe.font = `${PROBE}px ${font}`;
  return probe;
}

/** Font metrics in ems. Call `forgetMetrics` once a web font finishes loading. */
function measureFont(font: string): Metrics {
  const cached = metricsCache.get(font);
  if (cached) return cached;
  const ctx = getProbe(font);
  const m = ctx.measureText("0".repeat(20));
  const metrics = {
    cell: m.width / 20 / PROBE,
    ascent: m.fontBoundingBoxAscent / PROBE,
    descent: m.fontBoundingBoxDescent / PROBE,
  };
  metricsCache.set(font, metrics);
  return metrics;
}

export const forgetMetrics = () => metricsCache.clear();

const LINE_HEIGHT = 1.62;
/** Everything around the code scales with the code, so it's set in ems. */
const PAD_X = 1.7;
const PAD_TOP = 0.55;
const PAD_BOTTOM = 1.5;
const TITLE = 2.5;
const MIN_COLS = 34;
const MIN_ROWS = 3;

export function buildScene(input: SceneInput): Scene {
  const { w, h } = FRAMES[input.frame];
  const font = measureFont(input.codeFont);
  const ctx = getProbe(input.codeFont);
  const cells = (text: string) => ctx.measureText(text).width / PROBE / font.cell;

  const before = toUnits(input.before, cells);
  const after = toUnits(input.after, cells);
  const rows = {
    before: Math.max(input.before.length, 1),
    after: Math.max(input.after.length, 1),
  };

  const widest = [...before, ...after].reduce((max, u) => Math.max(max, u.col + u.width), MIN_COLS);
  const tallest = Math.max(rows.before, rows.after, MIN_ROWS);
  const gutterCells = input.lineNumbers ? String(tallest).length + 2 : 0;

  const padTop = input.titleBar ? PAD_TOP : PAD_BOTTOM;
  const title = input.titleBar ? TITLE : 0;
  const wide = (widest + gutterCells) * font.cell + PAD_X * 2;
  const tall = tallest * LINE_HEIGHT + title + padTop + PAD_BOTTOM;

  const margin = Math.min(w, h) * 0.085;
  const size = Math.min(
    Math.min(w, h) * 0.036,
    (w - margin * 2) / wide,
    (h - margin * 2) / tall,
  );

  const row = size * LINE_HEIGHT;
  const winW = wide * size;
  const change = morph(before, after);

  return {
    frame: { w, h },
    theme: input.theme,
    backdrop: input.backdrop,
    easing: input.easing,
    fg: input.fg,
    bg: input.bg,
    filename: input.filename,
    titleBar: input.titleBar,
    lineNumbers: input.lineNumbers,
    diffColors: input.diffColors,
    codeFont: input.codeFont,
    uiFont: input.uiFont,
    size,
    cell: font.cell * size,
    row,
    // The same arithmetic CSS uses, so the textarea lines up with the canvas.
    baseline: (row - (font.ascent + font.descent) * size) / 2 + font.ascent * size,
    gutter: gutterCells * font.cell * size,
    win: {
      x: (w - winW) / 2,
      w: winW,
      radius: Math.min(size * 0.75, 24),
      title: title * size,
      padX: PAD_X * size,
      padTop: padTop * size,
      padBottom: PAD_BOTTOM * size,
    },
    rows,
    morph: change,
    removedMarks: toMarks(change.removed, change.removedLines),
    addedMarks: toMarks(change.added, change.addedLines),
    threads: toThreads(change),
  };
}

export const windowHeight = (scene: Scene, rows: number) =>
  scene.win.title + scene.win.padTop + scene.win.padBottom + rows * scene.row;

/** Top-left of the first character, in frame pixels, for a resting side. */
export function codeOrigin(scene: Scene, rows: number) {
  return {
    x: scene.win.x + scene.win.padX + scene.gutter,
    y: (scene.frame.h - windowHeight(scene, rows)) / 2 + scene.win.title + scene.win.padTop,
  };
}

function toMarks(units: Morph["removed"], wholeLines: number[]): Mark[] {
  const whole = new Set(wholeLines);
  const blocks: Mark[] = [];
  for (const line of wholeLines) {
    const above = blocks.at(-1);
    if (above && above.line + above.lines === line) above.lines++;
    else blocks.push({ line, lines: 1, from: 0, to: 0, whole: true });
  }

  const words: Mark[] = [];
  const sorted = units
    .filter((unit) => !whole.has(unit.line))
    .sort((a, b) => a.line - b.line || a.col - b.col);
  for (const unit of sorted) {
    const last = words.at(-1);
    const to = unit.col + unit.width;
    // Neighbouring words with a single space between read as one change.
    if (last?.line === unit.line && unit.col - last.to <= 1.01) last.to = to;
    else words.push({ line: unit.line, lines: 1, from: unit.col, to, whole: false });
  }
  return [...blocks, ...words];
}

function toThreads({ moves, removed, added }: Morph): Thread[] {
  type Tally = Thread & { weight: number };
  const threads = new Map<string, Tally>();
  const tally = (from: number | null, to: number | null, color: string, weight: number) => {
    const key = `${from}>${to}`;
    const found = threads.get(key);
    if (!found) threads.set(key, { from, to, color, weight });
    else if (weight > found.weight) Object.assign(found, { color, weight });
  };
  for (const m of moves) tally(m.from.line, m.to.line, m.to.color, m.width);
  for (const u of removed) tally(u.line, null, u.color, u.width);
  for (const u of added) tally(null, u.line, u.color, u.width);
  return [...threads.values()].map(({ from, to, color }) => ({ from, to, color }));
}
