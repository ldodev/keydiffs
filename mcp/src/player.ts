/** Shows a finished render inside the chat, in hosts that support MCP Apps. */
import { App } from "@modelcontextprotocol/ext-apps";

const stage = document.getElementById("stage")!;
const app = new App({ name: "KeyDiffs player", version: "0.1.0" });

const say = (text: string) => {
  const line = document.createElement("p");
  line.textContent = text;
  stage.replaceChildren(line);
};

app.ontoolresult = async (result) => {
  const render = result._meta?.["keydiffs/render"] as { uri: string } | undefined;
  if (!render) return say("The render didn't finish.");
  try {
    const { contents } = await app.readServerResource({ uri: render.uri });
    const file = contents[0];
    if (!file || !("blob" in file)) throw new Error("The file came back empty.");
    const src = `data:${file.mimeType};base64,${file.blob}`;
    if (file.mimeType === "image/gif") stage.replaceChildren(Object.assign(new Image(), { src }));
    else {
      const video = Object.assign(document.createElement("video"), { src, autoplay: true, loop: true, muted: true, playsInline: true, controls: true });
      stage.replaceChildren(video);
    }
  } catch (error) {
    say(error instanceof Error ? error.message : String(error));
  }
};

void app.connect();
