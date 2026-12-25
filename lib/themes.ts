/**
 * A theme is one decision for the user, but it drives everything: syntax
 * colours, the backdrop behind the window, and the tint of the app itself.
 */
export type Blob = {
  /** Centre and radii as fractions of the frame. */
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: string;
  alpha: number;
};

export type Theme = {
  id: string;
  name: string;
  mode: "dark" | "light";
  /** OKLCH hue the app chrome is tinted with. */
  hue: number;
  accent: string;
  add: string;
  del: string;
  base: string;
  blobs: Blob[];
  /** Three syntax colours used to draw the picker thumbnail. */
  swatch: { bg: string; ink: [string, string, string] };
  load: () => Promise<{ default: unknown }>;
};

export const THEMES = [
  {
    id: "vesper",
    name: "Vesper",
    mode: "dark",
    hue: 55,
    accent: "#ffc799",
    add: "#7fe0c4",
    del: "#ff8080",
    base: "#3d150b",
    blobs: [
      { x: 0.1, y: 0.05, rx: 0.6, ry: 0.85, color: "#ff8a4c", alpha: 0.95 },
      { x: 0.68, y: -0.1, rx: 0.6, ry: 0.75, color: "#ffb27a", alpha: 0.9 },
      { x: 0.95, y: 0.9, rx: 0.6, ry: 0.8, color: "#b8371b", alpha: 0.9 },
      { x: 0.35, y: 1.05, rx: 0.6, ry: 0.6, color: "#3a0f12", alpha: 1 },
    ],
    swatch: { bg: "#101010", ink: ["#ffc799", "#a0a0a0", "#99ffe4"] },
    load: () => import("@shikijs/themes/vesper"),
  },
  {
    id: "tokyo-night",
    name: "Tokyo Night",
    mode: "dark",
    hue: 275,
    accent: "#7aa2f7",
    add: "#9ece6a",
    del: "#f7768e",
    base: "#1b1f45",
    blobs: [
      { x: 0.08, y: 0.95, rx: 0.65, ry: 0.85, color: "#f7768e", alpha: 0.85 },
      { x: 0.5, y: 1.1, rx: 0.5, ry: 0.6, color: "#ff9e64", alpha: 0.55 },
      { x: 0.9, y: 0.15, rx: 0.65, ry: 0.9, color: "#3d59a1", alpha: 1 },
      { x: 0.3, y: 0.1, rx: 0.55, ry: 0.7, color: "#7a5af0", alpha: 0.7 },
    ],
    swatch: { bg: "#1a1b26", ink: ["#bb9af7", "#7aa2f7", "#9ece6a"] },
    load: () => import("@shikijs/themes/tokyo-night"),
  },
  {
    id: "rose-pine",
    name: "Rosé Pine",
    mode: "dark",
    hue: 300,
    accent: "#ebbcba",
    add: "#9ccfd8",
    del: "#eb6f92",
    base: "#2b2440",
    blobs: [
      { x: 0.05, y: 0.1, rx: 0.55, ry: 0.8, color: "#31748f", alpha: 0.95 },
      { x: 0.85, y: 0.05, rx: 0.6, ry: 0.8, color: "#c4a7e7", alpha: 0.75 },
      { x: 0.75, y: 1, rx: 0.6, ry: 0.75, color: "#eb6f92", alpha: 0.85 },
      { x: 0.2, y: 1.05, rx: 0.5, ry: 0.6, color: "#f6c177", alpha: 0.45 },
    ],
    swatch: { bg: "#191724", ink: ["#31748f", "#ebbcba", "#f6c177"] },
    load: () => import("@shikijs/themes/rose-pine"),
  },
  {
    id: "catppuccin-mocha",
    name: "Catppuccin",
    mode: "dark",
    hue: 325,
    accent: "#f5c2e7",
    add: "#a6e3a1",
    del: "#f38ba8",
    base: "#8f6bb5",
    blobs: [
      { x: 0.1, y: 0.05, rx: 0.6, ry: 0.8, color: "#f5c2e7", alpha: 0.95 },
      { x: 0.95, y: 0.2, rx: 0.55, ry: 0.8, color: "#89b4fa", alpha: 0.95 },
      { x: 0.8, y: 1.05, rx: 0.6, ry: 0.7, color: "#cba6f7", alpha: 0.9 },
      { x: 0.1, y: 1, rx: 0.55, ry: 0.7, color: "#fab387", alpha: 0.85 },
    ],
    swatch: { bg: "#1e1e2e", ink: ["#cba6f7", "#89b4fa", "#a6e3a1"] },
    load: () => import("@shikijs/themes/catppuccin-mocha"),
  },
  {
    id: "poimandres",
    name: "Poimandres",
    mode: "dark",
    hue: 205,
    accent: "#5de4c7",
    add: "#5de4c7",
    del: "#f087bd",
    base: "#0c3340",
    blobs: [
      { x: 0.9, y: 0, rx: 0.6, ry: 0.85, color: "#5de4c7", alpha: 0.85 },
      { x: 0.1, y: 0.15, rx: 0.55, ry: 0.8, color: "#1d6d87", alpha: 0.95 },
      { x: 0.35, y: 1.1, rx: 0.65, ry: 0.65, color: "#89ddff", alpha: 0.6 },
      { x: 1, y: 1, rx: 0.5, ry: 0.6, color: "#0b2036", alpha: 1 },
    ],
    swatch: { bg: "#1b1e28", ink: ["#5de4c7", "#add7ff", "#e4f0fb"] },
    load: () => import("@shikijs/themes/poimandres"),
  },
  {
    id: "kanagawa-wave",
    name: "Kanagawa",
    mode: "dark",
    hue: 255,
    accent: "#e6c384",
    add: "#98bb6c",
    del: "#e46876",
    base: "#22344f",
    blobs: [
      { x: 0.2, y: 1.05, rx: 0.7, ry: 0.75, color: "#dcd7ba", alpha: 0.8 },
      { x: 0.85, y: 0.95, rx: 0.5, ry: 0.65, color: "#6a9589", alpha: 0.8 },
      { x: 0.75, y: 0.05, rx: 0.65, ry: 0.75, color: "#2d4f8a", alpha: 1 },
      { x: 0.05, y: 0.15, rx: 0.4, ry: 0.55, color: "#c0544a", alpha: 0.75 },
    ],
    swatch: { bg: "#1f1f28", ink: ["#957fb8", "#7e9cd8", "#98bb6c"] },
    load: () => import("@shikijs/themes/kanagawa-wave"),
  },
  {
    id: "night-owl",
    name: "Night Owl",
    mode: "dark",
    hue: 240,
    accent: "#82aaff",
    add: "#addb67",
    del: "#ff6e6e",
    base: "#0a2a52",
    blobs: [
      { x: 0.1, y: 0, rx: 0.6, ry: 0.9, color: "#1f7ae0", alpha: 0.9 },
      { x: 0.85, y: 0.1, rx: 0.55, ry: 0.75, color: "#21c7a8", alpha: 0.7 },
      { x: 0.9, y: 1.05, rx: 0.6, ry: 0.7, color: "#5a4bd1", alpha: 0.85 },
      { x: 0.25, y: 1.1, rx: 0.6, ry: 0.6, color: "#041427", alpha: 1 },
    ],
    swatch: { bg: "#011627", ink: ["#c792ea", "#82aaff", "#ecc48d"] },
    load: () => import("@shikijs/themes/night-owl"),
  },
  {
    id: "vitesse-black",
    name: "Vitesse Black",
    mode: "dark",
    hue: 150,
    accent: "#4d9375",
    add: "#4d9375",
    del: "#cb7676",
    base: "#17191a",
    blobs: [
      { x: 0.5, y: -0.25, rx: 0.75, ry: 0.85, color: "#6b7471", alpha: 0.9 },
      { x: 0, y: 1.1, rx: 0.55, ry: 0.65, color: "#2f4a40", alpha: 0.85 },
      { x: 1, y: 1.1, rx: 0.55, ry: 0.65, color: "#33363a", alpha: 0.9 },
    ],
    swatch: { bg: "#000000", ink: ["#4d9375", "#80a665", "#c98a7d"] },
    load: () => import("@shikijs/themes/vitesse-black"),
  },
  {
    id: "github-light",
    name: "GitHub Light",
    mode: "light",
    hue: 250,
    accent: "#0a69da",
    add: "#1a9a45",
    del: "#d9383f",
    base: "#c3dbfb",
    blobs: [
      { x: 0.08, y: 0.05, rx: 0.6, ry: 0.8, color: "#8dbdf8", alpha: 0.95 },
      { x: 0.9, y: 0.1, rx: 0.55, ry: 0.75, color: "#e4d8fb", alpha: 1 },
      { x: 0.8, y: 1.05, rx: 0.6, ry: 0.7, color: "#a9d6f5", alpha: 1 },
      { x: 0.2, y: 1.1, rx: 0.5, ry: 0.6, color: "#f4f8ff", alpha: 1 },
    ],
    swatch: { bg: "#ffffff", ink: ["#d73a49", "#6f42c1", "#005cc5"] },
    load: () => import("@shikijs/themes/github-light"),
  },
  {
    id: "rose-pine-dawn",
    name: "Rosé Pine Dawn",
    mode: "light",
    hue: 35,
    accent: "#c4625d",
    add: "#3e8591",
    del: "#b4637a",
    base: "#f3cdbd",
    blobs: [
      { x: 0.05, y: 0.1, rx: 0.55, ry: 0.8, color: "#f0a79a", alpha: 0.95 },
      { x: 0.8, y: 0, rx: 0.6, ry: 0.75, color: "#fbdcab", alpha: 1 },
      { x: 0.95, y: 1, rx: 0.55, ry: 0.75, color: "#d9b8dc", alpha: 0.95 },
      { x: 0.3, y: 1.1, rx: 0.55, ry: 0.6, color: "#fcefe4", alpha: 1 },
    ],
    swatch: { bg: "#faf4ed", ink: ["#286983", "#d7827e", "#ea9d34"] },
    load: () => import("@shikijs/themes/rose-pine-dawn"),
  },
  {
    id: "vitesse-light",
    name: "Vitesse Light",
    mode: "light",
    hue: 145,
    accent: "#1e754f",
    add: "#1e8a5a",
    del: "#ab5959",
    base: "#c6dcc3",
    blobs: [
      { x: 0.1, y: 0, rx: 0.6, ry: 0.85, color: "#8fc0a0", alpha: 0.95 },
      { x: 0.9, y: 0.1, rx: 0.5, ry: 0.7, color: "#f1ecc4", alpha: 1 },
      { x: 0.85, y: 1.05, rx: 0.6, ry: 0.7, color: "#9dccc4", alpha: 0.95 },
      { x: 0.2, y: 1.05, rx: 0.5, ry: 0.6, color: "#eef5e8", alpha: 1 },
    ],
    swatch: { bg: "#ffffff", ink: ["#1e754f", "#59873a", "#b56959"] },
    load: () => import("@shikijs/themes/vitesse-light"),
  },
  {
    id: "solarized-light",
    name: "Solarized Light",
    mode: "light",
    hue: 90,
    accent: "#a87400",
    add: "#718a00",
    del: "#d33a37",
    base: "#ecd9a0",
    blobs: [
      { x: 0.1, y: 0.05, rx: 0.55, ry: 0.8, color: "#f5c75f", alpha: 0.95 },
      { x: 0.9, y: 0.05, rx: 0.55, ry: 0.75, color: "#f8ecc8", alpha: 1 },
      { x: 0.9, y: 1.05, rx: 0.55, ry: 0.75, color: "#8ec7bd", alpha: 0.95 },
      { x: 0.2, y: 1.1, rx: 0.5, ry: 0.6, color: "#f0a878", alpha: 0.85 },
    ],
    swatch: { bg: "#fdf6e3", ink: ["#859900", "#268bd2", "#2aa198"] },
    load: () => import("@shikijs/themes/solarized-light"),
  },
] as const satisfies readonly Theme[];

export type ThemeId = (typeof THEMES)[number]["id"];

export const DEFAULT_THEME: ThemeId = "vesper";

const BY_ID = new Map<string, Theme>(THEMES.map((t) => [t.id, t]));

export const isThemeId = (id: unknown): id is ThemeId =>
  typeof id === "string" && BY_ID.has(id);

export const getTheme = (id: ThemeId): Theme => BY_ID.get(id)!;
