import { Fira_Code, Geist_Mono, IBM_Plex_Mono, Instrument_Sans, JetBrains_Mono } from "next/font/google";
import { FONT_NAMES, type FontId } from "./font-names";

export const ui = Instrument_Sans({ subsets: ["latin"], variable: "--font-ui" });

const jetbrains = JetBrains_Mono({ subsets: ["latin"], style: ["normal", "italic"] });
const geist = Geist_Mono({ subsets: ["latin"], preload: false });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "600"], style: ["normal", "italic"], preload: false });
const fira = Fira_Code({ subsets: ["latin"], preload: false });

export const UI_FONT = ui.style.fontFamily;

export const CODE_FONTS = {
  jetbrains: { name: FONT_NAMES.jetbrains, family: jetbrains.style.fontFamily },
  geist: { name: FONT_NAMES.geist, family: geist.style.fontFamily },
  plex: { name: FONT_NAMES.plex, family: plex.style.fontFamily },
  fira: { name: FONT_NAMES.fira, family: fira.style.fontFamily },
} as const satisfies Record<FontId, { name: string; family: string }>;

/** Canvas text silently falls back if a font isn't in memory yet. */
export async function loadFonts(id: FontId) {
  const { family } = CODE_FONTS[id];
  await Promise.all(
    [`400 16px ${family}`, `600 16px ${family}`, `italic 400 16px ${family}`, `500 16px ${UI_FONT}`].map(
      (font) => document.fonts.load(font),
    ),
  );
}
