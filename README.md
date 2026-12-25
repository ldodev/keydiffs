# KeyDiffs

Turn a code diff into a video. Paste your code before and after, pick a theme, and export a smooth MP4 or GIF of one morphing into the other.

![Demo](docs/demo.gif)

**[Open the app](https://keydiffs.com)** · **[Read the docs](https://keydiffs.com/docs)**

It's free and has no backend. Highlighting, animation and encoding all run in the browser, so code never leaves the page.

## Using it

1. Paste your **Before** code. The app moves you to After.
2. Paste your **After** code. It plays.
3. Press **Export**.

You can also click the code at any time and edit it in place. **Style** changes the font and the backdrop, which can be your own colour, gradient or image.

| Shortcut | What it does |
| --- | --- |
| `⌘V` | Paste into the side you're on |
| `Space` | Play or pause |
| `⌘↵` | Play or pause while typing |
| `⌘E` | Open export |
| `Esc` | Leave the code |

Use `Ctrl` instead of `⌘` on Windows and Linux.

## Using it from an agent

`mcp/` holds an MCP server that lets AI agents make the same videos and GIFs. See [the docs](https://keydiffs.com/docs/agents/overview) or [its README](mcp/README.md).

## Running it

```bash
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run build` | Production build. Every page is static |
| `npm test` | Tests for the matching engine, language detection and timing |
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |

Social cards link to `https://keydiffs.com`. If you deploy it somewhere else, set `NEXT_PUBLIC_SITE_URL` to that address when you build.

## How it works

| File | Job |
| --- | --- |
| `lib/morph.ts` | Decides which piece of Before becomes which piece of After |
| `lib/scene.ts` | Turns tokens and settings into a layout, in frame pixels |
| `lib/timeline.ts` | Easing, and what happens when |
| `lib/render.ts` | Draws one frame to a canvas |
| `lib/export.ts` | Feeds frames to the MP4 encoder ([Mediabunny](https://mediabunny.dev), WebCodecs) or the GIF worker |
| `lib/gif.ts` | Encodes GIFs, for the worker and the MCP server |
| `lib/player.ts` | The clock, kept outside React |
| `components/stage.tsx` | The preview, with real text fields laid over it |

The preview and both exporters call the same `renderScene`, so the file matches what's on screen.

To add a theme, add an entry to `lib/themes.ts`. It sets the syntax colours, the backdrop and the tint of the whole app. To add a language, add a line to `lib/languages.ts`.

## Browser support

MP4 export needs WebCodecs. If a browser can't encode H.264 it falls back to WebM, and GIF works everywhere.

## Licence

[MIT](LICENSE)
