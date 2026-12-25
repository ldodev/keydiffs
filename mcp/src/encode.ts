import { setImmediate as breathe } from "node:timers/promises";
import { hexToRgb } from "../../lib/color";
import { FPS, PALETTE_MOMENTS, sizeFor, type Format, type SizeId } from "../../lib/export";
import { createGif } from "../../lib/gif";
import { getBackdrop, renderScene } from "../../lib/render";
import type { Scene } from "../../lib/scene";
import { stateAt, totalDuration, type RenderState, type Timing } from "../../lib/timeline";
import { makeCanvas } from "./canvas";
import { findFfmpeg, toMp4 } from "./ffmpeg";

type Job = {
  scene: Scene;
  timing: Timing;
  size: SizeId;
  signal: AbortSignal;
  onProgress: (done: number, total: number) => void;
};

/** Draws frames, skipping the work when nothing has moved since the last one. */
export function createPainter(scene: Scene, format: Format, size: SizeId) {
  const { width, height, scale } = sizeFor(scene, format, size);
  const { canvas, ctx } = makeCanvas(width, height);
  const backdrop = getBackdrop(scene, width, height, format === "mp4");
  let shown = "";
  let pixels = new Uint8Array();
  return {
    width,
    height,
    canvas,
    paint(state: RenderState) {
      const key = `${state.p}/${state.del}/${state.add}`;
      const fresh = key !== shown;
      if (fresh) {
        renderScene(ctx, scene, state, scale, backdrop);
        pixels = new Uint8Array(canvas.toBufferSync("raw", { colorType: "rgba" }));
        shown = key;
      }
      return { pixels, fresh };
    },
  };
}

export async function encodeMp4({ scene, timing, size, signal, onProgress }: Job) {
  await findFfmpeg(); // Says so before any drawing if it's missing.
  const { width, height, paint } = createPainter(scene, "mp4", size);
  const total = Math.round(totalDuration(timing) * FPS.mp4);
  async function* frames() {
    let yuv = new Uint8Array();
    for (let i = 0; i < total; i++) {
      signal.throwIfAborted();
      const { pixels, fresh } = paint(stateAt(i / FPS.mp4, timing));
      if (fresh) yuv = toI420(pixels, width, height);
      yield yuv;
      onProgress(i + 1, total);
      if (i % 4 === 0) await breathe(); // Lets a cancellation in.
    }
  }
  const bytes = await toMp4({ width, height, fps: FPS.mp4, signal }, frames());
  return { bytes, width, height, mimeType: "video/mp4" };
}

export async function encodeGif({ scene, timing, size, signal, onProgress }: Job) {
  const { width, height, paint } = createPainter(scene, "gif", size);
  const shots = PALETTE_MOMENTS.map((state) => paint(state).pixels);
  const samples = new Uint8Array(shots.reduce((n, shot) => n + shot.length, 0));
  shots.forEach((shot, i) => samples.set(shot, i * shot.length));
  const gif = createGif({ width, height, samples: samples.buffer, keep: [[...hexToRgb(scene.bg)]] });

  const total = Math.round(totalDuration(timing) * FPS.gif);
  for (let i = 0; i < total; i++) {
    signal.throwIfAborted();
    const { pixels } = paint(stateAt(i / FPS.gif, timing));
    gif.addFrame(new Uint8ClampedArray(pixels.buffer), 1000 / FPS.gif);
    onProgress(i + 1, total);
    if (i % 4 === 0) await breathe();
  }
  return { bytes: gif.finish(), width, height, mimeType: "image/gif" };
}

/** RGBA to BT.709 limited-range I420, which is what players assume for HD video. */
function toI420(rgba: Uint8Array, w: number, h: number) {
  const n = w * h;
  const out = new Uint8Array((n * 3) / 2);
  for (let i = 0, p = 0; i < n; i++, p += 4) {
    out[i] = (11966 * rgba[p] + 40254 * rgba[p + 1] + 4064 * rgba[p + 2] + 1081344) >> 16;
  }
  let u = n;
  let v = n + n / 4;
  for (let y = 0; y < h; y += 2) {
    let a = y * w * 4;
    let b = a + w * 4;
    for (let x = 0; x < w; x += 2, a += 8, b += 8) {
      const r = rgba[a] + rgba[a + 4] + rgba[b] + rgba[b + 4];
      const g = rgba[a + 1] + rgba[a + 5] + rgba[b + 1] + rgba[b + 5];
      const l = rgba[a + 2] + rgba[a + 6] + rgba[b + 2] + rgba[b + 6];
      out[u++] = (-6596 * r - 22189 * g + 28784 * l + 33685504) >> 18;
      out[v++] = (28784 * r - 26145 * g - 2639 * l + 33685504) >> 18;
    }
  }
  return out;
}
