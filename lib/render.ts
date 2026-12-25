import { hexToRgb, mix } from "./color";
import type { Token } from "./morph";
import { cover, windowHeight, type Backdrop, type Mark, type Scene } from "./scene";
import { getTheme, type ThemeId } from "./themes";
import {
  EASINGS,
  growPhase,
  inPhase,
  lerp,
  movePhase,
  outPhase,
  PHASES,
  type RenderState,
} from "./timeline";

type Ctx = CanvasRenderingContext2D;

const WORDY = /^[A-Za-z0-9_$]+$/;

/**
 * Draws one frame. The preview and both exporters call this same function,
 * which is what makes the export match the preview exactly.
 */
export function renderScene(
  ctx: Ctx,
  scene: Scene,
  { p, del, add }: RenderState,
  scale: number,
  backdrop: CanvasImageSource,
) {
  const { frame, win, rows, size, cell, row, fg } = scene;
  const theme = getTheme(scene.theme);
  const dark = theme.mode === "dark";
  const { ease } = EASINGS[scene.easing];

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.drawImage(backdrop, 0, 0);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);

  const grow = growPhase(p, ease);
  const h = lerp(windowHeight(scene, rows.before), windowHeight(scene, rows.after), grow);
  const y = (frame.h - h) / 2;

  drawWindow(ctx, scene, y, h, scale, dark);

  const left = win.x + win.padX + scene.gutter;
  const top = y + win.title + win.padTop;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(win.x, y, win.w, h, win.radius);
  ctx.clip();

  const fading = outPhase(p);
  const lastAfter = Math.max(rows.after - 1, 1);

  if (scene.diffColors) {
    if (del * fading > 0) {
      drawMarks(ctx, scene, scene.removedMarks, left, top, theme.del, () => del * fading, dark);
    }
    if (add > 0) {
      const order = (m: Mark) => m.line / lastAfter;
      drawMarks(ctx, scene, scene.addedMarks, left, top, theme.add, (m) => add * inPhase(p, order(m)), dark);
    }
  }

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";

  if (scene.lineNumbers) drawLineNumbers(ctx, scene, left, top, p);

  let font = "";
  const setFont = ({ italic, bold }: Pick<Token, "italic" | "bold">) => {
    const next = `${italic ? "italic " : ""}${bold ? "600 " : ""}${size}px ${scene.codeFont}`;
    if (next !== font) ctx.font = font = next;
  };
  const write = (text: string, x: number, lineY: number) => {
    // Symbols go one at a time so coding fonts can't fuse them into
    // ligatures, which the text field on top of the canvas doesn't use.
    if (text.length === 1 || WORDY.test(text) || text.charCodeAt(0) > 127) {
      ctx.fillText(text, x, lineY);
    } else {
      for (let i = 0; i < text.length; i++) ctx.fillText(text[i], x + i * cell, lineY);
    }
  };

  if (fading > 0) {
    ctx.globalAlpha = fading;
    for (const u of scene.morph.removed) {
      setFont(u);
      ctx.fillStyle = u.color;
      write(u.text, left + u.col * cell, top + u.line * row + scene.baseline);
    }
  }

  ctx.globalAlpha = 1;
  for (const m of scene.morph.moves) {
    const t = movePhase(p, m.to.line / lastAfter, ease);
    setFont(m);
    ctx.fillStyle =
      m.from.color === m.to.color ? m.to.color : mix(m.from.color, m.to.color, Math.min(1, Math.max(0, t)));
    write(
      m.text,
      left + lerp(m.from.col, m.to.col, t) * cell,
      top + lerp(m.from.line, m.to.line, t) * row + scene.baseline,
    );
  }

  if (p > PHASES.in[0]) {
    for (const u of scene.morph.added) {
      const t = inPhase(p, u.line / lastAfter);
      if (t <= 0) continue;
      ctx.globalAlpha = t;
      setFont(u);
      ctx.fillStyle = u.color;
      write(u.text, left + u.col * cell, top + u.line * row + scene.baseline + (1 - t) * size * 0.45);
    }
  }

  ctx.restore();
  ctx.globalAlpha = 1;

  if (scene.titleBar) drawTitleBar(ctx, scene, y, fg);
}

function drawWindow(ctx: Ctx, scene: Scene, y: number, h: number, scale: number, dark: boolean) {
  const { win, frame } = scene;
  const unit = Math.min(frame.w, frame.h) / 1080;
  const shape = () => {
    ctx.beginPath();
    ctx.roundRect(win.x, y, win.w, h, win.radius);
  };

  // Canvas shadows ignore the transform, so they're scaled by hand.
  ctx.fillStyle = scene.bg;
  const strength = dark ? 0.5 : 0.22;
  for (const [offset, blur, alpha] of [
    [36, 90, strength],
    [6, 18, strength * 0.6],
  ]) {
    ctx.shadowColor = `rgba(${dark ? "0,0,0" : "40,30,50"},${alpha})`;
    ctx.shadowBlur = blur * unit * scale;
    ctx.shadowOffsetY = offset * unit * scale;
    shape();
    ctx.fill();
  }
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // A hairline that catches the light along the top edge.
  const rim = ctx.createLinearGradient(0, y, 0, y + h);
  const [r, g, b] = dark ? [255, 255, 255] : [0, 0, 0];
  rim.addColorStop(0, `rgba(${r},${g},${b},${dark ? 0.22 : 0.07})`);
  rim.addColorStop(1, `rgba(${r},${g},${b},${dark ? 0.07 : 0.1})`);
  const line = 1.5 * unit;
  ctx.beginPath();
  ctx.roundRect(win.x + line / 2, y + line / 2, win.w - line, h - line, win.radius - line / 2);
  ctx.strokeStyle = rim;
  ctx.lineWidth = line;
  ctx.stroke();
}

function drawTitleBar(ctx: Ctx, scene: Scene, y: number, fg: string) {
  const { win, size } = scene;
  const mid = y + win.title / 2 + size * 0.08;
  const r = size * 0.2;
  ctx.fillStyle = fg;
  ctx.globalAlpha = 0.2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(win.x + size * 1.15 + r + i * size * 0.66, mid, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (scene.filename) {
    ctx.globalAlpha = 0.62;
    ctx.font = titleFont(scene);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(scene.filename, win.x + win.w / 2, mid);
    ctx.textAlign = "left";
  }
  ctx.globalAlpha = 1;
}

export const titleFont = (scene: Scene) => `500 ${scene.size * 0.72}px ${scene.uiFont}`;

function drawLineNumbers(ctx: Ctx, scene: Scene, left: number, top: number, p: number) {
  const { rows, row, cell, size } = scene;
  const count = Math.max(rows.before, rows.after);
  const shared = Math.min(rows.before, rows.after);
  ctx.font = `${size}px ${scene.codeFont}`;
  ctx.fillStyle = scene.fg;
  ctx.textAlign = "right";
  for (let i = 0; i < count; i++) {
    const extra = rows.before > rows.after ? outPhase(p) : inPhase(p, i / count);
    const alpha = i < shared ? 1 : extra;
    if (alpha <= 0) continue;
    ctx.globalAlpha = 0.28 * alpha;
    ctx.fillText(String(i + 1), left - cell * 2, top + i * row + scene.baseline);
  }
  ctx.textAlign = "left";
  ctx.globalAlpha = 1;
}

function drawMarks(
  ctx: Ctx,
  scene: Scene,
  marks: Mark[],
  left: number,
  top: number,
  color: string,
  alpha: (mark: Mark) => number,
  dark: boolean,
) {
  const { row, cell, size, win } = scene;
  ctx.fillStyle = color;
  for (const mark of marks) {
    const a = alpha(mark);
    if (a <= 0) continue;
    const y = top + mark.line * row;
    if (mark.whole) {
      ctx.globalAlpha = a * (dark ? 0.15 : 0.13);
      ctx.fillRect(win.x, y, win.w, row * mark.lines);
      ctx.globalAlpha = a * 0.9;
      ctx.fillRect(win.x, y, size * 0.13, row * mark.lines);
    } else {
      ctx.globalAlpha = a * (dark ? 0.24 : 0.18);
      const pad = size * 0.14;
      ctx.beginPath();
      ctx.roundRect(
        left + mark.from * cell - pad,
        y + row * 0.1,
        (mark.to - mark.from) * cell + pad * 2,
        row * 0.8,
        size * 0.24,
      );
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/* Backdrops ------------------------------------------------------------- */

const backdrops = new Map<string, HTMLCanvasElement>();

/** Backdrops never move, so each one is painted once per size and reused. */
export function getBackdrop({ theme, backdrop }: Pick<Scene, "theme" | "backdrop">, w: number, h: number, grain = true) {
  const key = `${theme}/${describe(backdrop)}/${w}x${h}/${grain}`;
  const found = backdrops.get(key);
  if (found) return found;
  const canvas = paintBackdrop(theme, backdrop, w, h, grain);
  backdrops.set(key, canvas);
  if (backdrops.size > 6) backdrops.delete(backdrops.keys().next().value!);
  return canvas;
}

function describe(backdrop: Backdrop) {
  switch (backdrop.style) {
    case "color":
      return backdrop.color;
    case "gradient":
      return `${backdrop.from}-${backdrop.to}`;
    case "image":
      return `image-${backdrop.picture.id}`;
    default:
      return backdrop.style;
  }
}

function paintBackdrop(id: ThemeId, backdrop: Backdrop, w: number, h: number, grain: boolean) {
  const theme = getTheme(id);
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext("2d")!;

  const { style } = backdrop;

  if (style === "plain" || style === "color" || style === "image") {
    // Under an image too, since it might be see-through.
    ctx.fillStyle = style === "color" ? backdrop.color : theme.base;
    ctx.fillRect(0, 0, w, h);
    if (style === "image") {
      const { canvas: picture } = backdrop.picture;
      const crop = cover(picture.width, picture.height, w, h);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(picture, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
    }
    return canvas;
  }

  if (style === "gradient") {
    const sweep = ctx.createLinearGradient(0, 0, w, h);
    sweep.addColorStop(0, backdrop.from);
    sweep.addColorStop(1, backdrop.to);
    ctx.fillStyle = sweep;
    ctx.fillRect(0, 0, w, h);
    if (grain) drawGrain(ctx, w, h);
    return canvas;
  }

  const mesh = makeCanvas(Math.ceil(w / 2), Math.ceil(h / 2));
  const m = mesh.getContext("2d")!;
  m.fillStyle = theme.base;
  m.fillRect(0, 0, mesh.width, mesh.height);
  for (const blob of theme.blobs) {
    m.save();
    m.translate(blob.x * mesh.width, blob.y * mesh.height);
    m.scale(blob.rx * mesh.width, blob.ry * mesh.height);
    const g = m.createRadialGradient(0, 0, 0, 0, 0, 1);
    const [r, gr, b] = hexToRgb(blob.color);
    // A bell curve rather than a straight ramp, so no edge ever shows.
    for (let i = 0; i <= 10; i++) {
      const d = i / 10;
      const a = blob.alpha * (Math.exp(-4.2 * d * d) - Math.exp(-4.2) * d);
      g.addColorStop(d, `rgba(${r},${gr},${b},${Math.max(0, a)})`);
    }
    m.fillStyle = g;
    m.fillRect(-1, -1, 2, 2);
    m.restore();
  }

  ctx.imageSmoothingQuality = "high";
  if (style === "glow") ctx.drawImage(mesh, 0, 0, w, h);
  else drawPleats(ctx, mesh, w, h, theme.mode === "dark");

  if (grain) drawGrain(ctx, w, h);
  return canvas;
}

/**
 * A stage curtain: the glow seen through ribbed folds. Each fold squeezes a
 * wide slice of the picture into a narrow strip, then gets a little shading.
 */
function drawPleats(ctx: Ctx, mesh: HTMLCanvasElement, w: number, h: number, dark: boolean) {
  const count = Math.round((w / Math.min(w, h)) * 13);
  const squeeze = 7;
  for (let i = 0; i < count; i++) {
    const x0 = Math.round((i / count) * w);
    const x1 = Math.round(((i + 1) / count) * w);
    const strip = x1 - x0;
    const span = Math.min((mesh.width / count) * squeeze, mesh.width);
    const mid = ((i + 0.5) / count) * mesh.width;
    const sx = Math.min(Math.max(mid - span / 2, 0), mesh.width - span);
    ctx.drawImage(mesh, sx, 0, span, mesh.height, x0, 0, strip, h);

    const fold = ctx.createLinearGradient(x0, 0, x1, 0);
    fold.addColorStop(0, `rgba(0,0,0,${dark ? 0.26 : 0.09})`);
    fold.addColorStop(0.35, "rgba(0,0,0,0)");
    fold.addColorStop(0.7, "rgba(255,255,255,0)");
    fold.addColorStop(1, `rgba(255,255,255,${dark ? 0.1 : 0.3})`);
    ctx.fillStyle = fold;
    ctx.fillRect(x0, 0, strip, h);
  }
}

function drawGrain(ctx: Ctx, w: number, h: number) {
  ctx.fillStyle = ctx.createPattern(getGrain(), "repeat")!;
  ctx.fillRect(0, 0, w, h);
}

let grainTile: HTMLCanvasElement | null = null;

/** Fine static noise. It hides the banding video encoders add to gradients. */
function getGrain() {
  if (grainTile) return grainTile;
  const n = 256;
  grainTile = makeCanvas(n, n);
  const ctx = grainTile.getContext("2d")!;
  const image = ctx.createImageData(n, n);
  let seed = 7;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = seed / 2 ** 32;
    const tone = v < 0.5 ? 0 : 255;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = tone;
    image.data[i + 3] = Math.abs(v - 0.5) * 2 * 10;
  }
  ctx.putImageData(image, 0, 0);
  return grainTile;
}

function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
