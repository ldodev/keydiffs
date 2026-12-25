import { createGif, type GifStart } from "./gif";

export type GifRequest =
  | ({ type: "start" } & GifStart)
  | { type: "frame"; pixels: ArrayBuffer; delay: number }
  | { type: "finish" };

export type GifResponse = { type: "ack" } | { type: "done"; bytes: Uint8Array<ArrayBuffer> };

let gif: ReturnType<typeof createGif>;

const post = (message: GifResponse, transfer: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(message, transfer);

self.onmessage = ({ data }: MessageEvent<GifRequest>) => {
  if (data.type === "start") {
    gif = createGif(data);
  } else if (data.type === "frame") {
    gif.addFrame(new Uint8ClampedArray(data.pixels), data.delay);
  } else {
    const bytes = gif.finish();
    post({ type: "done", bytes }, [bytes.buffer]);
    return;
  }
  post({ type: "ack" });
};
