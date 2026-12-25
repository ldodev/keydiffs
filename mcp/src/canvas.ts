/** All the engine needs from a browser is `document.createElement("canvas")` and its fonts. */
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { Canvas, FontLibrary } from "skia-canvas";

const require = createRequire(import.meta.url);

Object.assign(globalThis, {
  document: {
    createElement(tag: string) {
      if (tag !== "canvas") throw new Error(`No <${tag}> in Node`);
      const canvas = new Canvas(300, 150);
      canvas.gpu = false; // The same pixels on every machine, and no driver needed.
      return canvas;
    },
  },
});

const four = ["400-normal", "600-normal", "400-italic", "600-italic"];
const FACES: Record<string, readonly [string, readonly string[]]> = {
  "JetBrains Mono": ["jetbrains-mono", four],
  "Geist Mono": ["geist-mono", ["400-normal", "600-normal"]],
  "IBM Plex Mono": ["ibm-plex-mono", four],
  "Fira Code": ["fira-code", ["400-normal", "600-normal"]],
  "Instrument Sans": ["instrument-sans", ["500-normal"]],
};
for (const [family, [pkg, styles]] of Object.entries(FACES)) {
  const dir = join(dirname(require.resolve(`@fontsource/${pkg}/package.json`)), "files");
  FontLibrary.use(family, styles.map((style) => join(dir, `${pkg}-latin-${style}.woff2`)));
}

export const UI_FONT = "Instrument Sans";

export function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas") as unknown as Canvas;
  canvas.width = width;
  canvas.height = height;
  return { canvas, ctx: canvas.getContext("2d") as unknown as CanvasRenderingContext2D };
}
