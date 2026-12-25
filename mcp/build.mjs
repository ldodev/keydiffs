/** Bundles the server with the app's `lib/`, so only the canvas and fonts are installed. */
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

process.chdir(fileURLToPath(new URL(".", import.meta.url)));
const { version, dependencies } = JSON.parse(readFileSync("package.json", "utf8"));

const app = await build({
  entryPoints: ["src/player.ts"],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2022",
  write: false,
});
const script = app.outputFiles[0].text.replaceAll("</script", "<\\/script");
const player = readFileSync("src/player.html", "utf8").replace("/*APP*/", () => script);

rmSync("dist", { recursive: true, force: true });
await build({
  entryPoints: ["src/server.ts"],
  outdir: "dist",
  bundle: true,
  minify: true,
  splitting: true,
  platform: "node",
  format: "esm",
  target: "node22",
  mainFields: ["module", "main"],
  conditions: ["module"],
  external: Object.keys(dependencies),
  define: { VERSION: JSON.stringify(version) },
  // Some bundled packages are CommonJS and still call `require`.
  banner: { js: "import{createRequire as __cr}from'node:module';const require=__cr(import.meta.url);" },
  plugins: [
    {
      name: "player",
      setup(b) {
        b.onResolve({ filter: /^virtual:player$/ }, () => ({ path: "player", namespace: "player" }));
        b.onLoad({ filter: /.*/, namespace: "player" }, () => ({ contents: player, loader: "text" }));
      },
    },
  ],
});
