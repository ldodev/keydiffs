/** Kept apart from `fonts.ts`, which only loads inside Next. The MCP server needs these too. */
export const FONT_NAMES = {
  jetbrains: "JetBrains Mono",
  geist: "Geist Mono",
  plex: "IBM Plex Mono",
  fira: "Fira Code",
} as const;

export type FontId = keyof typeof FONT_NAMES;

export const isFontId = (id: unknown): id is FontId =>
  typeof id === "string" && Object.hasOwn(FONT_NAMES, id);
