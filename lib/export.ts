import { hexToRgb } from "./color";
import type { GifRequest, GifResponse } from "./gif.worker";
import { getBackdrop, renderScene } from "./render";
import type { Scene } from "./scene";
import { AFTER, BEFORE, stateAt, totalDuration, type RenderState, type Timing } from "./timeline";

export type Format = "mp4" | "gif";
export type SizeId = "small" | "medium" | "large";

/** Multipliers on the frame size. MP4 has HD and 4K, GIF has three widths. */
export const SIZES = {
  mp4: { medium: { name: "HD", scale: 1 }, large: { name: "4K", scale: 2 } },
  gif: {
    small: { name: "Small", scale: 1 / 3 },
    medium: { name: "Medium", scale: 1 / 2 },
    large: { name: "Large", scale: 2 / 3 },
  },
} as const;

export const FPS = { mp4: 60, gif: 100 / 3 } as const;

export function sizeFor(scene: Pick<Scene, "frame">, format: Format, size: SizeId) {
  const options: Partial<Record<SizeId, { name: string; scale: number }>> = SIZES[format];
  const scale = (options[size] ?? options.medium!).scale;
  // H.264 needs even dimensions.
  const even = (n: number) => Math.round((n * scale) / 2) * 2;
  return { width: even(scene.frame.w), height: even(scene.frame.h), scale };
}

type Job = {
  scene: Scene;
  timing: Timing;
  size: SizeId;
  onProgress: (fraction: number) => void;
  signal: AbortSignal;
};

export type Result = { blob: Blob; ext: "mp4" | "webm" | "gif"; width: number; height: number };

export const exportFile = (format: Format, job: Job): Promise<Result> =>
  format === "mp4" ? exportVideo(job) : exportGif(job);

/**
 * Hands the thread back so the page stays responsive. A message, unlike a
 * timer or an animation frame, isn't slowed down when the tab is hidden.
 */
function breathe() {
  return new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      resolve();
    };
    port2.postMessage(null);
  });
}

function createPainter({ scene, size }: Job, format: Format) {
  const { width, height, scale } = sizeFor(scene, format, size);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: format === "gif", alpha: false })!;
  const backdrop = getBackdrop(scene.theme, scene.backdrop, width, height, format === "mp4");
  const paint = (state: RenderState) => renderScene(ctx, scene, state, scale, backdrop);
  return { canvas, ctx, width, height, paint };
}

async function exportVideo(job: Job): Promise<Result> {
  const { timing, onProgress, signal } = job;
  if (typeof VideoEncoder === "undefined") {
    throw new Error("This browser can't encode video. Try GIF, or open the app in Chrome, Edge or Safari.");
  }
  const {
    BufferTarget,
    CanvasSource,
    getFirstEncodableVideoCodec,
    Mp4OutputFormat,
    Output,
    Quality,
    WebMOutputFormat,
  } = await import("mediabunny");

  const { canvas, width, height, paint } = createPainter(job, "mp4");
  const quality = new Quality("very-high");
  // H.264 plays everywhere. A few Linux builds can only encode VP9.
  const codec = await getFirstEncodableVideoCodec(["avc", "vp9"], { width, height, quality });
  if (!codec) {
    throw new Error("This browser can't encode video at this size. Try HD, or export a GIF.");
  }
  const mp4 = codec === "avc";
  const target = new BufferTarget();
  const output = new Output({
    format: mp4 ? new Mp4OutputFormat({ fastStart: "in-memory" }) : new WebMOutputFormat(),
    target,
  });
  const source = new CanvasSource(canvas, { codec, quality, keyFrameInterval: 2 });
  output.addVideoTrack(source, { frameRate: FPS.mp4 });

  try {
    await output.start();
    const frames = Math.round(totalDuration(timing) * FPS.mp4);
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      paint(stateAt(i / FPS.mp4, timing));
      await source.add(i / FPS.mp4, 1 / FPS.mp4);
      onProgress((i + 1) / frames);
      if (i % 4 === 0) await breathe();
    }
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }

  const type = mp4 ? "video/mp4" : "video/webm";
  return { blob: new Blob([target.buffer!], { type }), ext: mp4 ? "mp4" : "webm", width, height };
}

async function exportGif(job: Job): Promise<Result> {
  const { timing, onProgress, signal } = job;
  const { ctx, width, height, paint } = createPainter(job, "gif");
  const grab = () => ctx.getImageData(0, 0, width, height).data.buffer as ArrayBuffer;

  const worker = new Worker(new URL("./gif.worker.ts", import.meta.url), { type: "module" });
  const ask = (message: GifRequest, transfer: Transferable[] = []) =>
    new Promise<GifResponse>((resolve, reject) => {
      worker.onmessage = (event: MessageEvent<GifResponse>) => resolve(event.data);
      worker.onerror = (event) => reject(new Error(event.message || "The GIF encoder stopped."));
      worker.postMessage(message, transfer);
    });

  try {
    // One palette for the whole clip, picked from its most different moments.
    // A palette per frame would make the background flicker.
    const moments: RenderState[] = [BEFORE, { p: 0.02, del: 1, add: 0 }, { p: 0.9, del: 0, add: 1 }, AFTER];
    const shots = moments.map((state) => {
      paint(state);
      return new Uint8Array(grab());
    });
    const samples = new Uint8Array(shots.reduce((n, s) => n + s.length, 0));
    let at = 0;
    for (const shot of shots) {
      samples.set(shot, at);
      at += shot.length;
    }
    const keep = [[...hexToRgb(job.scene.bg)]];
    await ask({ type: "start", width, height, samples: samples.buffer, keep }, [samples.buffer]);

    const frames = Math.round(totalDuration(timing) * FPS.gif);
    for (let i = 0; i < frames; i++) {
      signal.throwIfAborted();
      paint(stateAt(i / FPS.gif, timing));
      const pixels = grab();
      await ask({ type: "frame", pixels, delay: 1000 / FPS.gif }, [pixels]);
      onProgress((i + 1) / frames);
    }
    const done = await ask({ type: "finish" });
    if (done.type !== "done") throw new Error("The GIF encoder stopped early.");
    return { blob: new Blob([done.bytes], { type: "image/gif" }), ext: "gif", width, height };
  } finally {
    worker.terminate();
  }
}

export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
