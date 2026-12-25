#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { registerAppResource, registerAppTool, RESOURCE_MIME_TYPE } from "@modelcontextprotocol/ext-apps/server";
import { McpServer, ResourceTemplate, type CallToolResult, type ServerContext } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { totalDuration, type RenderState } from "../../lib/timeline";
import { makeCanvas } from "./canvas";
import { compose, input, type Input } from "./diff";
import { createPainter, encodeGif, encodeMp4 } from "./encode";
import { expandHome } from "./home";
import { SETUP } from "./setup";
import playerHtml from "virtual:player";

const PLAYER = "ui://keydiffs/player.html";
/** Only files made here can be read back, so a URI can't reach the rest of the disk. */
const renders = new Map<string, { path: string; mimeType: string }>();

/** One render at a time: drawing uses the whole thread, so two at once only costs memory. */
let last: Promise<unknown> = Promise.resolve();
function queued<T>(signal: AbortSignal, job: () => Promise<T>): Promise<T> {
  const next = last.then(() => (signal.throwIfAborted(), job()));
  last = next.catch(() => {});
  return next;
}

type Composed = Awaited<ReturnType<typeof compose>>;

/** Four moments in one small picture, so the model can see what it made. */
async function contactSheet({ scene }: Composed) {
  const wide = scene.frame.w >= scene.frame.h;
  const moments: RenderState[] = [{ p: 0, del: 1, add: 0 }, { p: 0.42, del: 1, add: 0 }, { p: 0.72, del: 0, add: 1 }, { p: 1, del: 0, add: 1 }];
  const { paint, canvas: frame, width, height } = createPainter(scene, "gif", "medium");
  const [w, h] = [Math.round(width * (wide ? 0.75 : 0.6)), Math.round(height * (wide ? 0.75 : 0.6))];
  const cols = wide ? 2 : 4;
  const { canvas, ctx } = makeCanvas(w * cols, h * (4 / cols));
  ctx.imageSmoothingQuality = "high";
  moments.forEach((state, i) => {
    paint(state);
    ctx.drawImage(frame as unknown as CanvasImageSource, (i % cols) * w, Math.floor(i / cols) * h, w, h);
  });
  return { type: "image" as const, data: (await canvas.toBuffer("jpeg", { quality: 0.85 })).toString("base64"), mimeType: "image/jpeg" };
}

const describe = ({ language, changes, crop, warnings }: Composed) =>
  [
    `${language}, ${changes.removed} ${changes.removed === 1 ? "line" : "lines"} removed and ${changes.added} added.`,
    crop && `Showing ${crop}.`,
    ...warnings.map((w) => `Warning: ${w}`),
  ].filter(Boolean).join("\n");

const fileSize = (bytes: number) => (bytes < 1e6 ? `${Math.max(1, Math.round(bytes / 1e3))} KB` : `${(bytes / 1e6).toFixed(1)} MB`);

/** Never replaces a file: `cart.mp4` becomes `cart-2.mp4`. */
async function save(path: string, bytes: Uint8Array) {
  await mkdir(dirname(path), { recursive: true });
  const ext = extname(path);
  for (let n = 1; ; n++) {
    const candidate = n === 1 ? path : `${path.slice(0, -ext.length)}-${n}${ext}`;
    try {
      await writeFile(candidate, bytes, { flag: "wx" });
      return candidate;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    }
  }
}

async function render(args: Input & { format: "mp4" | "gif"; size: "small" | "medium" | "large"; output_path?: string }, ctx: ServerContext): Promise<CallToolResult> {
  const composed = await compose(args);
  const { scene, timing } = composed;
  const ext = `.${args.format}`;
  if (args.output_path && extname(args.output_path) !== ext) throw new Error(`output_path should end in ${ext}.`);

  const progressToken = ctx.mcpReq._meta?.progressToken;
  let told = 0;
  const onProgress = (done: number, total: number) => {
    if (progressToken === undefined || (done - told < total / 20 && done < total)) return;
    told = done;
    void ctx.mcpReq.notify({ method: "notifications/progress", params: { progressToken, progress: done, total, message: `Frame ${done} of ${total}` } });
  };
  const encode = args.format === "mp4" ? encodeMp4 : encodeGif;
  const { signal } = ctx.mcpReq;
  const file = await queued(signal, () => encode({ scene, timing, size: args.size, signal, onProgress }));

  const base = composed.filename.replace(/\.\w+$/, "").replace(/[^\w-]+/g, "-").replace(/^-+|-+$/g, "") || "keydiffs";
  const wanted = args.output_path ? resolve(expandHome(args.output_path)) : join(tmpdir(), "keydiffs", `${base}${ext}`);
  const path = await save(wanted, file.bytes);
  const uri = `keydiffs://renders/${renders.size + 1}${ext}`;
  renders.set(uri, { path, mimeType: file.mimeType });

  const facts = `${file.width}×${file.height}, ${totalDuration(timing).toFixed(1)}s, ${fileSize(file.bytes.length)}`;
  return {
    content: [
      { type: "text", text: `Saved ${path}\n${facts}. ${describe(composed)}\nThe picture shows four moments from it, in order.` },
      await contactSheet(composed),
      { type: "resource_link", uri, name: basename(path), mimeType: file.mimeType, size: file.bytes.length },
    ],
    // For the player only. Some clients hide `content` from the model when `structuredContent` is set.
    _meta: { "keydiffs/render": { uri, path } },
  };
}

function createServer() {
  const server = new McpServer({ name: "keydiffs", version: VERSION }, {
    instructions: "Turns a code change into a short video or GIF of the old code morphing into the new. Under 30 lines a side reads best.",
  });

  registerAppTool(server, "render_diff", {
    title: "Render a code change as a video",
    description:
      "Makes an MP4 or GIF of old code morphing into new code, saves it to disk and returns the path with a preview picture. " +
      "Good for pull requests, release notes and social posts. If the change is in a git repository, use `git` rather than retyping the code.",
    inputSchema: z.object({
      ...input,
      format: z.enum(["mp4", "gif"]).default("mp4").describe("MP4 is sharper but needs ffmpeg installed. GIF always works."),
      size: z.enum(["small", "medium", "large"]).default("medium").describe("MP4: medium is HD, large is 4K. GIF: a third, half or two thirds of HD."),
      output_path: z.string().optional().describe("Where to save it, ending in .mp4 or .gif. Never replaces a file. Defaults to a temporary folder."),
    }),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    _meta: { ui: { resourceUri: PLAYER } },
  }, render);

  server.registerTool("preview_diff", {
    title: "Preview a code change",
    description: "Returns four still moments of the animation without making a file. Use it to check the crop, size and theme before rendering.",
    inputSchema: z.object(input),
    annotations: { readOnlyHint: true, openWorldHint: false },
  }, async (args): Promise<CallToolResult> => {
    const composed = await compose(args);
    return { content: [{ type: "text", text: describe(composed) }, await contactSheet(composed)] };
  });

  server.registerResource("render", new ResourceTemplate("keydiffs://renders/{file}", { list: undefined }), { description: "A finished video or GIF" }, async (uri) => {
    const found = renders.get(uri.href);
    if (!found) throw new Error(`No render at ${uri.href}`);
    return { contents: [{ uri: uri.href, mimeType: found.mimeType, blob: (await readFile(found.path)).toString("base64") }] };
  });

  registerAppResource(server, "player", PLAYER, { mimeType: RESOURCE_MIME_TYPE }, async () => ({
    contents: [{ uri: PLAYER, mimeType: RESOURCE_MIME_TYPE, text: playerHtml }],
  }));

  return server;
}

// Apps talk to this through a pipe, so a terminal means a person ran it.
if (process.stdin.isTTY) {
  console.log(SETUP);
} else {
  const handle = serveStdio(createServer);
  process.on("SIGINT", () => void handle.close());
}
