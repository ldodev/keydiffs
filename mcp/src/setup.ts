import { styleText } from "node:util";

const title = (text: string) => styleText("bold", text);

const ART = `
██╗  ██╗███████╗██╗   ██╗██████╗ ██╗███████╗███████╗███████╗
██║ ██╔╝██╔════╝╚██╗ ██╔╝██╔══██╗██║██╔════╝██╔════╝██╔════╝
█████╔╝ █████╗   ╚████╔╝ ██║  ██║██║█████╗  █████╗  ███████╗
██╔═██╗ ██╔══╝    ╚██╔╝  ██║  ██║██║██╔══╝  ██╔══╝  ╚════██║
██║  ██╗███████╗   ██║   ██████╔╝██║██║     ██║     ███████║
╚═╝  ╚═╝╚══════╝   ╚═╝   ╚═════╝ ╚═╝╚═╝     ╚═╝     ╚══════╝`.trim().split("\n");
/** Where "KEY" ends and "DIFFS" starts. */
const SPLIT = 25;

/** The name in a diff's colours. Left out of a narrow window, where wrapped lines would scramble it. */
const banner =
  (process.stdout.columns ?? 80) < ART[0].length
    ? ""
    : ART.map((line) => styleText("red", line.slice(0, SPLIT)) + styleText("green", line.slice(SPLIT))).join("\n") + "\n\n";

/** What a person sees if they run this themselves. The docs have the same steps for more apps. */
export const SETUP = `
${banner}${title(`KeyDiffs ${VERSION}`)}
Your AI agent runs this for you, so there's nothing to do here. Add it once:

${title("Claude Code")}
  claude mcp add --scope user keydiffs -- npx -y keydiffs

${title("Codex")}
  codex mcp add keydiffs -- npx -y keydiffs

${title("Claude Desktop, Cursor and most others")}, in their MCP settings
  {
    "mcpServers": {
      "keydiffs": { "command": "npx", "args": ["-y", "keydiffs"] }
    }
  }

Then ask your agent: "Make a video of my change to src/cart.ts"
MP4s need ffmpeg installed. GIFs work without it.

More apps and help: https://keydiffs.com/docs/agents/install
`;
