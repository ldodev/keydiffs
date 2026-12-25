import { execFile } from "node:child_process";
import { readFile, realpath } from "node:fs/promises";
import { basename, join, relative } from "node:path";
import { promisify } from "node:util";
import { z } from "zod";
import { cleanCode } from "../../lib/clean";
import { detectLanguage } from "../../lib/detect";
import { loadHighlighter, themeColors, tokenize } from "../../lib/highlight";
import { FONT_NAMES, type FontId } from "../../lib/font-names";
import { getLanguage, languageFromFilename, LANGUAGES, type LangId } from "../../lib/languages";
import { countChanges } from "../../lib/morph";
import { DEFAULTS, LIMITS } from "../../lib/project";
import { buildScene, FRAMES, type Backdrop, type FrameId } from "../../lib/scene";
import { THEMES, type ThemeId } from "../../lib/themes";
import { EASINGS, type EasingId, type Timing } from "../../lib/timeline";
import { UI_FONT } from "./canvas";
import { expandHome } from "./home";

/** The same starting point and limits as the app. */
const { look } = DEFAULTS;

const ids = <T extends string>(list: readonly T[]) => z.enum(list as unknown as [T, ...T[]]);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use #rrggbb");
const lines = z.string().regex(/^\d+-\d+$/, 'Use "start-end", such as "12-40"');

export const input = {
  before: z.string().optional().describe("The old code. Use with `after`, or leave both out and use `git`."),
  after: z.string().optional().describe("The new code."),
  git: z
    .object({
      file: z.string().describe("Path to one file, relative to `repo`."),
      from: z.string().default("HEAD").describe("The old commit, branch or tag."),
      to: z.string().optional().describe("The new commit, branch or tag. Leave out for the file on disk."),
      repo: z.string().optional().describe("Absolute path to the repository. Defaults to the working directory."),
      from_lines: lines.optional().describe("Only these lines of the old file."),
      to_lines: lines.optional().describe("Only these lines of the new file."),
    })
    .optional()
    .describe("Read both sides from git, so the code never has to be retyped. Without line ranges it crops to the change."),
  filename: z.string().max(80).optional().describe("Shown in the title bar. Also picks the language."),
  language: ids(LANGUAGES.map((l) => l.id)).optional().describe("Only needed if detection gets it wrong."),
  theme: ids(THEMES.map((t) => t.id)).default(look.theme).describe(
    `Colours for everything. Light: ${THEMES.filter((t) => t.mode === "light").map((t) => t.id).join(", ")}. The rest are dark.`,
  ),
  frame: ids(Object.keys(FRAMES) as FrameId[]).default(look.frame).describe(
    Object.entries(FRAMES).map(([id, f]) => `${id} is ${f.ratio}`).join(", "),
  ),
  backdrop: z.enum(["pleats", "glow", "plain", "color", "gradient"]).default("pleats").describe(
    "What's behind the window. The first three come from the theme. `color` uses `color`, `gradient` uses `gradient_from` and `gradient_to`.",
  ),
  color: hex.default(look.color),
  gradient_from: hex.default(look.gradientFrom),
  gradient_to: hex.default(look.gradientTo),
  font: ids(Object.keys(FONT_NAMES) as FontId[]).default(look.font),
  easing: ids(Object.keys(EASINGS) as EasingId[]).default(look.easing),
  hold: z.number().min(LIMITS.hold[0]).max(LIMITS.hold[1]).default(look.hold).describe("Seconds each side is held still."),
  morph: z.number().min(LIMITS.morph[0]).max(LIMITS.morph[1]).default(look.morph).describe("Seconds the change takes."),
  loop_back: z.boolean().default(look.loopBack).describe("Play back to the start, so a loop has no jump."),
  title_bar: z.boolean().default(look.titleBar),
  line_numbers: z.boolean().default(look.lineNumbers),
  diff_colors: z.boolean().default(look.diffColors).describe("Red and green tints on what changed."),
};

export type Input = z.infer<z.ZodObject<typeof input>>;

/** Past this a frame is unreadable, and matching the lines gets slow. */
const MAX_LINES = 120;
/** The same limit the app warns at: smaller than this is hard to read on a phone. */
const TINY = 0.0185;

export async function compose(args: Input) {
  const source = await read(args);
  const [before, after] = [cleanCode(source.before), cleanCode(source.after)];
  if (!before && !after) throw new Error("Both sides are empty.");
  if (before === after) throw new Error("Before and after are the same, so nothing would move.");
  for (const [side, code] of Object.entries({ before, after })) {
    const count = code.split("\n").length;
    if (count > MAX_LINES) {
      throw new Error(`The ${side} side is ${count} lines. ${MAX_LINES} is the limit and under 30 reads best, so send only the part that changed.`);
    }
  }

  const filename = args.filename ?? source.filename;
  const lang: LangId = args.language ?? languageFromFilename(filename) ?? detectLanguage(before || after);
  const theme: ThemeId = args.theme;
  await loadHighlighter(lang, theme);
  const backdrop: Backdrop =
    args.backdrop === "color" ? { style: "color", color: args.color }
    : args.backdrop === "gradient" ? { style: "gradient", from: args.gradient_from, to: args.gradient_to }
    : { style: args.backdrop };
  const scene = buildScene({
    before: tokenize(before, lang, theme), after: tokenize(after, lang, theme), ...themeColors(theme),
    theme, frame: args.frame, backdrop, easing: args.easing, filename,
    titleBar: args.title_bar, lineNumbers: args.line_numbers, diffColors: args.diff_colors,
    codeFont: `"${FONT_NAMES[args.font]}"`, uiFont: `"${UI_FONT}"`,
  });
  const timing: Timing = { hold: args.hold, morph: args.morph, loopBack: args.loop_back };

  const warnings: string[] = [];
  if (scene.size / Math.min(scene.frame.w, scene.frame.h) < TINY) {
    const tall = Math.max(scene.rows.before, scene.rows.after);
    warnings.push(
      tall > 30 ? `${tall} lines will look small on a phone. Under 30 reads best.`
      : "Long lines will look small on a phone. Wrapping them helps.",
    );
  }
  return { scene, timing, filename, language: getLanguage(lang).name, changes: countChanges(before, after), crop: source.crop, warnings };
}

async function read({ before, after, git }: Input) {
  if (git) {
    if (before !== undefined || after !== undefined) throw new Error("Send either `before` and `after`, or `git`, not both.");
    return readGit(git);
  }
  if (before === undefined || after === undefined) throw new Error("Send both `before` and `after`, or `git`.");
  return { before, after, filename: "", crop: null };
}

const run = promisify(execFile);

async function readGit({ file, from, to, repo = process.cwd(), from_lines, to_lines }: NonNullable<Input["git"]>) {
  // `--end-of-options` and `--` stop a ref or a path from being read as a flag.
  const git = async (...args: string[]) => {
    try {
      return (await run("git", ["-C", expandHome(repo), ...args], { maxBuffer: 1 << 26 })).stdout;
    } catch (error) {
      throw new Error((error as { stderr?: string }).stderr?.trim() || (error as Error).message);
    }
  };
  const root = (await git("rev-parse", "--show-toplevel")).trim();
  const [path] = (await git("ls-files", "--full-name", "--", file)).split("\n");
  if (!path) throw new Error(`git doesn't track ${file} in ${root}.`);
  const show = (ref: string) => git("show", "--end-of-options", `${ref}:${path}`);
  /** A tracked symlink could point anywhere, so only read files that really are in the repository. */
  const onDisk = async () => {
    const real = await realpath(join(root, path));
    if (relative(await realpath(root), real).startsWith("..")) throw new Error(`${path} links to a file outside the repository.`);
    return readFile(real, "utf8");
  };
  const [old, now] = await Promise.all([show(from), to ? show(to) : onDisk()]);

  let ranges = { from: from_lines, to: to_lines };
  if (!from_lines && !to_lines) {
    const diff = await git("diff", "--no-ext-diff", "--no-color", "-U3", "--end-of-options", from, ...(to ? [to] : []), "--", `:(top)${path}`);
    const hunks = [...diff.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map((m) => {
      const [a, an, b, bn] = [m[1], m[2] ?? 1, m[3], m[4] ?? 1].map(Number);
      return { from: `${a}-${a + Math.max(an, 1) - 1}`, to: `${b}-${b + Math.max(bn, 1) - 1}` };
    });
    if (!hunks.length) throw new Error(`${path} is the same in ${from} and ${to ?? "the working tree"}.`);
    if (hunks.length > 1) {
      const list = hunks.map((h) => `from_lines "${h.from}", to_lines "${h.to}"`).join("\n");
      throw new Error(`${path} changed in ${hunks.length} places. A video shows one well, so pick one:\n${list}`);
    }
    ranges = hunks[0];
  }
  return {
    before: slice(old, ranges.from), after: slice(now, ranges.to), filename: basename(path),
    crop: `${path}, lines ${ranges.from ?? "all"} at ${from} and ${ranges.to ?? "all"} at ${to ?? "the working tree"}`,
  };
}

function slice(code: string, range?: string) {
  if (!range) return code;
  const [start, end] = range.split("-").map(Number);
  return code.split("\n").slice(start - 1, end).join("\n");
}
