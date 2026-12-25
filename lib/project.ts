import { parseHex } from "./color";
import { isFontId, type FontId } from "./font-names";
import { isLangId, type LangId } from "./languages";
import type { Side } from "./player";
import { SAMPLES } from "./samples";
import { isBackdropId, isFrameId, type BackdropId, type FrameId } from "./scene";
import { DEFAULT_THEME, getTheme, isThemeId, type ThemeId } from "./themes";
import { isEasingId, type EasingId } from "./timeline";

/** The user's words. */
export type Project = {
  before: string;
  after: string;
  filename: string;
  lang: LangId | "auto";
  /** Still showing an untouched example, so a paste should replace it all. */
  untouched: boolean;
  /** The side that's still a copy, waiting for its own paste. */
  awaiting: Side | null;
};

/** How it looks and moves. */
export type Look = {
  theme: ThemeId;
  frame: FrameId;
  backdrop: BackdropId;
  /** The user's own colours, kept while another backdrop is showing. */
  color: string;
  gradientFrom: string;
  gradientTo: string;
  font: FontId;
  easing: EasingId;
  hold: number;
  morph: number;
  loopBack: boolean;
  titleBar: boolean;
  lineNumbers: boolean;
  diffColors: boolean;
};

export type Saved = { project: Project; look: Look };

export const LIMITS = { hold: [0.4, 4], morph: [0.4, 3] } as const;

export const fromSample = ({ before, after, filename, lang }: (typeof SAMPLES)[number]): Project => ({
  before,
  after,
  filename,
  lang: lang === "tsx" ? "auto" : lang,
  untouched: true,
  awaiting: null,
});

export const DEFAULTS: Saved = {
  project: fromSample(SAMPLES[0]),
  look: {
    theme: DEFAULT_THEME,
    frame: "wide",
    backdrop: "pleats",
    color: "#5b5bd6",
    gradientFrom: "#ff8a4c",
    gradientTo: "#7a3cff",
    font: "jetbrains",
    easing: "smooth",
    hold: 1.2,
    morph: 1.2,
    loopBack: false,
    titleBar: true,
    lineNumbers: false,
    diffColors: true,
  },
};

const KEY = "keydiffs:1";
/** Read by an inline script before first paint. See `app/layout.tsx`. */
export const TINT_KEY = "keydiffs:tint";

export function save(saved: Saved) {
  try {
    const { mode, hue, accent } = getTheme(saved.look.theme);
    localStorage.setItem(KEY, JSON.stringify(saved));
    localStorage.setItem(TINT_KEY, JSON.stringify([mode, hue, accent]));
  } catch {
    // Private windows and full disks: the app works fine without saving.
  }
}

/** Anything could be in storage, so each field is checked on its own. */
export function restore(): Saved {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!raw || typeof raw !== "object") return DEFAULTS;
    const p = raw.project ?? {};
    const l = raw.look ?? {};
    const d = DEFAULTS;
    const text = (value: unknown, fallback: string) => (typeof value === "string" ? value : fallback);
    const flag = (value: unknown, fallback: boolean) => (typeof value === "boolean" ? value : fallback);
    const within = (value: unknown, [lo, hi]: readonly [number, number], fallback: number) =>
      typeof value === "number" && value >= lo && value <= hi ? value : fallback;
    return {
      project: {
        before: text(p.before, d.project.before),
        after: text(p.after, d.project.after),
        filename: text(p.filename, d.project.filename),
        lang: isLangId(p.lang) ? p.lang : "auto",
        untouched: flag(p.untouched, false),
        awaiting: p.awaiting === "before" || p.awaiting === "after" ? p.awaiting : null,
      },
      look: {
        theme: isThemeId(l.theme) ? l.theme : d.look.theme,
        frame: isFrameId(l.frame) ? l.frame : d.look.frame,
        backdrop: isBackdropId(l.backdrop) ? l.backdrop : d.look.backdrop,
        color: parseHex(l.color) ?? d.look.color,
        gradientFrom: parseHex(l.gradientFrom) ?? d.look.gradientFrom,
        gradientTo: parseHex(l.gradientTo) ?? d.look.gradientTo,
        font: isFontId(l.font) ? l.font : d.look.font,
        easing: isEasingId(l.easing) ? l.easing : d.look.easing,
        hold: within(l.hold, LIMITS.hold, d.look.hold),
        morph: within(l.morph, LIMITS.morph, d.look.morph),
        loopBack: flag(l.loopBack, d.look.loopBack),
        titleBar: flag(l.titleBar, d.look.titleBar),
        lineNumbers: flag(l.lineNumbers, d.look.lineNumbers),
        diffColors: flag(l.diffColors, d.look.diffColors),
      },
    };
  } catch {
    return DEFAULTS;
  }
}
