# KeyDiffs MCP server

Lets an AI agent turn a code change into a video or GIF of the old code morphing into the new. It runs on your machine and has no backend. Your agent sees the code and a preview picture, as it would with any tool.

The [docs](https://keydiffs.com/docs/agents/overview) cover every app, option and theme.

## Adding it

Claude Code:

```bash
claude mcp add keydiffs -- npx -y keydiffs
```

Claude Desktop, Cursor and most others:

```json
{
  "mcpServers": {
    "keydiffs": { "command": "npx", "args": ["-y", "keydiffs"] }
  }
}
```

It needs Node 22 or newer. MP4 also needs [ffmpeg](https://ffmpeg.org) (`brew install ffmpeg`, `sudo apt install ffmpeg` or `winget install ffmpeg`). GIF works without it. If ffmpeg is somewhere unusual, set `FFMPEG_PATH`.

Then ask for something like *"Make a video of my change to `src/cart.ts`"*.

Running `npx keydiffs` in a terminal only shows these steps. It's your agent that starts the server.

## Tools

| Tool | What it does |
| --- | --- |
| `render_diff` | Saves an MP4 or GIF, and returns its path with a picture of four moments from it |
| `preview_diff` | Returns just the picture, to check the crop and theme first |

Both take `before` and `after`, or a file in a git repository. They share the app's themes, fonts, frames and timing. Image backdrops aren't supported yet.

## Working on it

The server draws with the app's own `lib/`, so install both:

```bash
npm install            # in the repository root
cd mcp && npm install
npm test               # builds, then drives the server as a client would
```

To publish, run `npm version patch`, then `npm publish`. It type-checks and builds first.

## Licence

[MIT](LICENSE)
