import { createHighlighterCore, type HighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";
import { legible } from "./color";
import { getLanguage, type LangId } from "./languages";
import type { Token } from "./morph";
import { getTheme, type ThemeId } from "./themes";

type Pack = { fg: string; bg: string };

let core: Promise<HighlighterCore> | null = null;
let ready: HighlighterCore | null = null;
const loaded = new Set<string>();

function getCore() {
  core ??= createHighlighterCore({
    themes: [],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  }).then((h) => (ready = h));
  return core;
}

/** Loads a theme and a language. After this resolves, `tokenize` is instant. */
export async function loadHighlighter(lang: LangId, theme: ThemeId) {
  const h = await getCore();
  const jobs: Promise<void>[] = [];
  if (!loaded.has(theme)) {
    jobs.push(
      getTheme(theme)
        .load()
        .then((m) => h.loadTheme(m.default as Parameters<typeof h.loadTheme>[0]))
        .then(() => void loaded.add(theme)),
    );
  }
  const { load } = getLanguage(lang);
  if (load && !loaded.has(lang)) {
    jobs.push(
      load()
        .then((m) => h.loadLanguage(m.default as Parameters<typeof h.loadLanguage>[0]))
        .then(() => void loaded.add(lang)),
    );
  }
  await Promise.all(jobs);
}

export function tokenize(code: string, lang: LangId, theme: ThemeId): Token[][] {
  if (!ready) throw new Error("Highlighter used before it was loaded");
  const { tokens } = ready.codeToTokens(code, { lang, theme });
  const { fg, bg } = themeColors(theme);
  const inks = new Map<string, string>();
  const ink = (color = fg) => {
    let found = inks.get(color);
    if (!found) inks.set(color, (found = legible(color, fg, bg)));
    return found;
  };
  return tokens.map((line) =>
    line.map((t) => ({
      text: t.content,
      color: ink(t.color),
      italic: Boolean((t.fontStyle ?? 0) & 1),
      bold: Boolean((t.fontStyle ?? 0) & 2),
    })),
  );
}

export function themeColors(theme: ThemeId): Pack {
  if (!ready) throw new Error("Highlighter used before it was loaded");
  const { fg, bg } = ready.getTheme(theme);
  return { fg, bg };
}
