/** Drives the built server the way an agent's app does. */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";

const SERVER = fileURLToPath(new URL("../dist/server.js", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "keydiffs-test-"));
const code = { before: "let total = 1;", after: "const total = 2;\nconsole.log(total);", hold: 0.4, morph: 0.4 };
const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0;

async function connect(env = {}, mode = "auto") {
  const client = new Client({ name: "test", version: "0" }, { versionNegotiation: { mode } });
  await client.connect(new StdioClientTransport({ command: process.execPath, args: [SERVER], cwd: dir, env: { ...process.env, ...env } }));
  return client;
}

let client;
const call = (name, args, options) => client.callTool({ name, arguments: args }, options);
const text = (result) => result.content[0].text;

before(async () => {
  const git = (...args) => execFileSync("git", ["-C", dir, "-c", "user.name=t", "-c", "user.email=t@example.invalid", ...args]);
  git("init", "-q");
  writeFileSync(join(dir, "a.ts"), "let a = 1;\n");
  symlinkSync(SERVER, join(dir, "leak.ts"));
  git("add", "-A");
  git("commit", "-qm", "x");
  writeFileSync(join(dir, "a.ts"), "const a = 2;\n");
  client = await connect();
});
after(async () => {
  await client.close();
  rmSync(dir, { recursive: true, force: true });
});

test("shows how to set it up when a person runs it", () => {
  const terminal = "data:text/javascript,process.stdin.isTTY = true";
  const { stdout, status } = spawnSync(process.execPath, ["--import", terminal, SERVER], { encoding: "utf8", timeout: 10_000 });
  assert.equal(status, 0);
  assert.match(stdout, /claude mcp add .*keydiffs/);
});

test("lists its tools to current and older clients", async () => {
  const old = await connect({}, "legacy");
  for (const c of [client, old]) {
    assert.deepEqual((await c.listTools()).tools.map((t) => t.name).sort(), ["preview_diff", "render_diff"]);
  }
  await old.close();
});

test("previews a change straight from git", async () => {
  const result = await call("preview_diff", { git: { file: "a.ts" } });
  assert.ok(!result.isError, text(result));
  assert.match(text(result), /TypeScript, 1 line removed and 1 added/);
  assert.equal(result.content[1].mimeType, "image/jpeg");
});

test("won't follow a link out of the repository", async () => {
  const result = await call("preview_diff", { git: { file: "leak.ts" } });
  assert.ok(result.isError);
  assert.match(text(result), /outside the repository/);
});

test("explains bad input", async () => {
  for (const args of [{}, { before: "a" }, { before: "a", after: "a" }, { ...code, theme: "nope" }]) {
    assert.ok((await call("preview_diff", args)).isError, JSON.stringify(args));
  }
});

test("saves a GIF, serves it back, and never replaces a file", async () => {
  const args = { ...code, format: "gif", size: "small", output_path: join(dir, "out.gif") };
  const [one, two] = await Promise.all([call("render_diff", args), call("render_diff", args)]);
  assert.ok(!one.isError, text(one));
  const first = readFileSync(join(dir, "out.gif"));
  assert.equal(first.subarray(0, 6).toString(), "GIF89a");
  assert.deepEqual(readFileSync(join(dir, "out-2.gif")), first);
  const { uri } = two.content.find((c) => c.type === "resource_link");
  const { contents } = await client.readResource({ uri });
  assert.deepEqual(Buffer.from(contents[0].blob, "base64"), first);
});

test("takes ~ as the home folder", async (t) => {
  const home = mkdtempSync(join(dir, "home-"));
  const other = await connect({ HOME: home, USERPROFILE: home });
  t.after(() => other.close());
  const git = { file: "a.ts", repo: "~/.." };
  const args = { git, hold: 0.4, morph: 0.4, format: "gif", size: "small", output_path: "~/clips/out.gif" };
  const result = await other.callTool({ name: "render_diff", arguments: args });
  assert.ok(!result.isError, text(result));
  assert.ok(existsSync(join(home, "clips", "out.gif")));
  assert.equal(existsSync(join(dir, "~")), false);
});

test("finds ffmpeg through ~", { skip: !hasFfmpeg && "needs ffmpeg" }, async (t) => {
  const home = mkdtempSync(join(dir, "home-"));
  symlinkSync(execFileSync("sh", ["-c", "command -v ffmpeg"]).toString().trim(), join(home, "my-ffmpeg"));
  const other = await connect({ HOME: home, USERPROFILE: home, FFMPEG_PATH: "~/my-ffmpeg" });
  t.after(() => other.close());
  const result = await other.callTool({ name: "render_diff", arguments: { ...code, output_path: "~/out.mp4" } });
  assert.ok(!result.isError, text(result));
  assert.ok(existsSync(join(home, "out.mp4")));
});

test("saves an MP4 with the right size, length and colours", { skip: !hasFfmpeg && "needs ffmpeg" }, async () => {
  const path = join(dir, "out.mp4");
  const result = await call("render_diff", { ...code, output_path: path });
  assert.ok(!result.isError, text(result));
  const { streams } = JSON.parse(
    execFileSync("ffprobe", ["-v", "error", "-count_frames", "-show_streams", "-of", "json", path]).toString(),
  );
  const { codec_name, width, height, pix_fmt, color_range, color_space, nb_read_frames } = streams[0];
  assert.deepEqual(
    { codec_name, width, height, pix_fmt, color_range, color_space, nb_read_frames },
    { codec_name: "h264", width: 1920, height: 1080, pix_fmt: "yuv420p", color_range: "tv", color_space: "bt709", nb_read_frames: "72" },
  );
});

test("a cancelled MP4 leaves nothing behind", { skip: !hasFfmpeg && "needs ffmpeg" }, async () => {
  const own = mkdtempSync(join(dir, "tmp-"));
  const other = await connect({ TMPDIR: own });
  const stop = new AbortController();
  const path = join(dir, "cancelled.mp4");
  await assert.rejects(
    other.callTool(
      { name: "render_diff", arguments: { ...code, hold: 4, size: "large", output_path: path } },
      { signal: stop.signal, onprogress: () => stop.abort() },
    ),
  );
  // The next call waits its turn, so by then the cancelled one has cleaned up.
  const next = await other.callTool({ name: "render_diff", arguments: { ...code, format: "gif", size: "small", output_path: join(dir, "next.gif") } });
  assert.ok(!next.isError);
  assert.equal(existsSync(path), false);
  assert.deepEqual(readdirSync(own), []);
  await other.close();
});

test("without ffmpeg, MP4 says how to fix it and GIF still works", async () => {
  const bare = await connect({ FFMPEG_PATH: join(dir, "missing") });
  const mp4 = await bare.callTool({ name: "render_diff", arguments: code });
  assert.ok(mp4.isError);
  assert.match(text(mp4), /isn't installed.*format "gif"/s);
  const gif = await bare.callTool({ name: "render_diff", arguments: { ...code, format: "gif", size: "small", output_path: join(dir, "bare.gif") } });
  assert.ok(!gif.isError, text(gif));
  await bare.close();
});
