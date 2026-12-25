import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { expandHome } from "./home";

const run = promisify(execFile);

/** Desktop apps on a Mac don't see Homebrew's folder, so it's tried by name. */
const PLACES = process.env.FFMPEG_PATH
  ? [expandHome(process.env.FFMPEG_PATH)]
  : ["ffmpeg", "/opt/homebrew/bin/ffmpeg", "/usr/local/bin/ffmpeg"];

/** Best first. Fedora's own ffmpeg only has the second. */
const ENCODERS: Record<string, (pixels: number) => string[]> = {
  libx264: () => ["-crf", "14", "-preset", "medium"],
  libopenh264: (pixels) => ["-b:v", `${Math.round(pixels * 6)}`],
};

const MISSING =
  'MP4 needs ffmpeg, which isn\'t installed. Install it ("brew install ffmpeg", "sudo apt install ffmpeg" or ' +
  '"winget install ffmpeg"), set FFMPEG_PATH if it\'s somewhere unusual, or use format "gif", which doesn\'t need it.';

/** Looked up each time until found, so installing it doesn't need a restart. */
let found: { path: string; encoder: string } | null = null;

export async function findFfmpeg() {
  if (found) return found;
  let exists = false;
  for (const path of PLACES) {
    const list = await run(path, ["-hide_banner", "-encoders"]).catch(() => null);
    if (!list) continue;
    exists = true;
    const encoder = Object.keys(ENCODERS).find((name) => new RegExp(`\\s${name}\\s`).test(list.stdout));
    if (encoder) return (found = { path, encoder });
  }
  throw new Error(exists ? 'This ffmpeg can\'t encode H.264. Install a build with libx264, or use format "gif".' : MISSING);
}

type Options = { width: number; height: number; fps: number; signal: AbortSignal };

/** Pipes BT.709 I420 frames through ffmpeg and returns the finished MP4. */
export async function toMp4({ width, height, fps, signal }: Options, frames: AsyncIterable<Uint8Array>) {
  const { path, encoder } = await findFfmpeg();
  // An MP4 that starts fast has to be rewritten at the end, so it can't be piped out.
  const dir = await mkdtemp(join(tmpdir(), "keydiffs-"));
  const file = join(dir, "out.mp4");
  const ffmpeg = spawn(
    path,
    [
      "-v", "error", "-y",
      "-f", "rawvideo", "-pix_fmt", "yuv420p", "-video_size", `${width}x${height}`, "-framerate", `${fps}`, "-i", "pipe:0",
      // Labels the colours without converting them.
      "-vf", "setparams=range=tv:color_primaries=bt709:color_trc=bt709:colorspace=bt709",
      "-c:v", encoder, ...ENCODERS[encoder](width * height), "-g", `${fps * 2}`,
      "-pix_fmt", "yuv420p", "-movflags", "+faststart", file,
    ],
    { stdio: ["pipe", "ignore", "pipe"] },
  );
  let problem = "";
  ffmpeg.stderr.on("data", (chunk) => (problem += chunk));
  const closed = new Promise<number | null>((resolve) => {
    ffmpeg.on("error", (error) => ((problem ||= error.message), resolve(null)));
    ffmpeg.on("close", resolve);
  });
  ffmpeg.stdin.on("error", () => {}); // If ffmpeg quits early, its exit says why.

  try {
    for await (const frame of frames) {
      if (ffmpeg.exitCode !== null || ffmpeg.stdin.destroyed) break;
      if (!ffmpeg.stdin.write(frame)) await Promise.race([once(ffmpeg.stdin, "drain").catch(() => {}), closed]);
    }
    ffmpeg.stdin.end();
    const code = await closed;
    signal.throwIfAborted();
    if (code !== 0) throw new Error(`ffmpeg stopped: ${problem.trim() || `exit code ${code}`}`);
    return await readFile(file);
  } finally {
    ffmpeg.kill("SIGKILL");
    await closed;
    await rm(dir, { recursive: true, force: true });
  }
}
