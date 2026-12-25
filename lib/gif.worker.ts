import { GIFEncoder, quantize, type Palette } from "gifenc";

export type GifRequest =
  | { type: "start"; width: number; height: number; samples: ArrayBuffer; keep: Palette }
  | { type: "frame"; pixels: ArrayBuffer; delay: number }
  | { type: "finish" };

export type GifResponse = { type: "ack" } | { type: "done"; bytes: Uint8Array<ArrayBuffer> };

/** One palette slot is spent on "same as the last frame", which GIFs love. */
const UNCHANGED = 255;

/** 8x8 Bayer matrix. Fixed per pixel, so still areas never shimmer. */
const BAYER = Int8Array.from({ length: 64 }, (_, i) => {
  let x = i & 7;
  let y = i >> 3;
  let v = 0;
  for (let bit = 0; bit < 3; bit++) {
    v = (v << 2) | (((x ^ y) & 1) << 1) | (y & 1);
    x >>= 1;
    y >>= 1;
  }
  return Math.round((v / 63 - 0.5) * 12);
});

let width = 0;
let height = 0;
let palette: Palette = [];
let nearest = new Int16Array(0);
let misses = new Uint8Array(0);
let shown = new Uint8Array(0);
let pending: { index: Uint8Array; delay: number } | null = null;
let written = 0;
let gif = GIFEncoder();

const post = (message: GifResponse, transfer: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(message, transfer);

self.onmessage = ({ data }: MessageEvent<GifRequest>) => {
  if (data.type === "start") {
    ({ width, height } = data);
    // `keep` holds flat colours that must come out exact, such as the window.
    const room = UNCHANGED - data.keep.length;
    palette = quantize(new Uint8ClampedArray(data.samples), room, { format: "rgb565" });
    while (palette.length < room) palette.push([0, 0, 0]);
    palette.push(...data.keep, [0, 0, 0]);
    nearest = new Int16Array(1 << 18).fill(-1);
    misses = new Uint8Array(1 << 18);
    shown = new Uint8Array(width * height);
    pending = null;
    written = 0;
    gif = GIFEncoder({ initialCapacity: 1 << 20 });
  } else if (data.type === "frame") {
    addFrame(new Uint8ClampedArray(data.pixels), data.delay);
  } else {
    flush();
    gif.finish();
    const bytes = gif.bytes();
    post({ type: "done", bytes }, [bytes.buffer]);
    return;
  }
  post({ type: "ack" });
};

function addFrame(rgba: Uint8ClampedArray, delay: number) {
  const index = new Uint8Array(width * height);
  const first = !pending && written === 0;
  let changed = first;
  for (let i = 0, y = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) {
      const color = pick(rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2], x, y);
      if (!first && shown[i] === color) index[i] = UNCHANGED;
      else {
        index[i] = shown[i] = color;
        changed = true;
      }
    }
  }
  // A frame identical to the last one just makes the last one longer.
  if (!changed && pending) {
    pending.delay += delay;
    return;
  }
  flush();
  pending = { index, delay };
}

function flush() {
  if (!pending) return;
  gif.writeFrame(pending.index, width, height, {
    delay: pending.delay,
    dispose: 1,
    ...(written === 0 ? { palette, repeat: 0 } : { transparent: true, transparentIndex: UNCHANGED }),
  });
  written++;
  pending = null;
}

const byte = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : v);
const bucket = (r: number, g: number, b: number) => ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);

/** Dithers only where the palette falls short, so flat areas stay clean. */
function pick(r: number, g: number, b: number, x: number, y: number) {
  const plain = lookUp(r, g, b);
  if (misses[bucket(r, g, b)] <= 4) return plain;
  const nudge = BAYER[((y & 7) << 3) | (x & 7)];
  return lookUp(byte(r + nudge), byte(g + nudge), byte(b + nudge));
}

/** Nearest palette colour, remembered per 6-bit-per-channel bucket. */
function lookUp(r: number, g: number, b: number) {
  const key = bucket(r, g, b);
  const known = nearest[key];
  if (known >= 0) return known;
  let best = 0;
  let distance = Infinity;
  for (let i = 0; i < UNCHANGED; i++) {
    const c = palette[i];
    const dr = c[0] - r;
    const dg = c[1] - g;
    const db = c[2] - b;
    const d = dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11;
    if (d < distance) {
      distance = d;
      best = i;
    }
  }
  nearest[key] = best;
  misses[key] = Math.min(255, distance);
  return best;
}
