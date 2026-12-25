import { Fira_Code, Geist_Mono, IBM_Plex_Mono, Instrument_Sans, JetBrains_Mono } from "next/font/google";

export const ui = Instrument_Sans({ subsets: ["latin"], variable: "--font-ui" });

const jetbrains = JetBrains_Mono({ subsets: ["latin"], style: ["normal", "italic"] });
const geist = Geist_Mono({ subsets: ["latin"], preload: false });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600"], style: ["normal", "italic"], preload: false });
const fira = Fira_Code({ subsets: ["latin"], preload: false });

export const UI_FONT = ui.style.fontFamily;

export const CODE_FONTS = {
  jetbrains: { name: "JetBrains Mono", family: jetbrains.style.fontFamily },
  geist: { name: "Geist Mono", family: geist.style.fontFamily },
  plex: { name: "IBM Plex Mono", family: plex.style.fontFamily },
  fira: { name: "Fira Code", family: fira.style.fontFamily },
} as const;

export type FontId = keyof typeof CODE_FONTS;

export const isFontId = (id: unknown): id is FontId =>
  typeof id === "string" && Object.hasOwn(CODE_FONTS, id);

/** Canvas text silently falls back if a font isn't in memory yet. */
export async function loadFonts(id: FontId) {
  const { family } = CODE_FONTS[id];
  await Promise.all(
    [`400 16px ${family}`, `600 16px ${family}`, `italic 400 16px ${family}`, `500 16px ${UI_FONT}`].map(
      (font) => document.fonts.load(font),
    ),
  );
}
