import { styleText } from "node:util";

const title = (text: string) => styleText("bold", text);

/** What a person sees if they run this themselves. The docs have the same steps for more apps. */
export const SETUP = `
${title(`KeyDiffs ${VERSION}`)}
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
