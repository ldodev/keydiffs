import type { LangId } from "./languages";

type Rule = readonly [RegExp, number];

/**
 * Small, dependency-free language guesser. Each rule is something you would
 * almost only write in that language; the weight says how sure it makes us.
 */
const RULES: Partial<Record<LangId, readonly Rule[]>> = {
  tsx: [
    [/^\s*(export\s+)?(interface|type|enum|declare)\s+\w+/m, 5],
    [/[(,]\s*\w+\??:\s*(string|number|boolean|any|unknown|void|[A-Z]\w*)\b/, 4],
    [/\b(const|let|var)\s+\w+:\s*[\w<[{]/, 4],
    [/\)\s*:\s*(Promise<|string|number|boolean|void)\b/, 4],
    [/\bas\s+(const|unknown|any|[A-Z]\w+)\b/, 3],
    [/\buse(State|Ref|Memo|Reducer)<\w/, 4],
  ],
  jsx: [
    [/\b(const|let)\s+[\w{[][^=\n]*=/, 3],
    [/=>\s*[{(\w]/, 2],
    [/\bfunction\s*\w*\s*\(/, 2],
    [/\b(import\s.+\sfrom\s+['"]|require\(|module\.exports|export\s+(default|const|function))/, 4],
    [/\bconsole\.\w+\(/, 3],
    [/\b(async\s+function|await\s+\w+|\.then\()/, 2],
    [/return\s*\(?\s*<[A-Za-z>]/, 3],
    [/===|!==/, 2],
  ],
  python: [
    [/^\s*(async\s+)?def\s+\w+\(.*\).*:\s*$/m, 6],
    [/^\s*(from\s+[\w.]+\s+)?import\s+[\w., ]+$/m, 2],
    [/^\s*(if|elif|else|for|while|with|try|except|class)\b[^{;]*:\s*$/m, 4],
    [/\b(self|None|True|False|elif|lambda)\b/, 2],
    [/\bprint\(|\bin range\(/, 2],
    [/\bfor\s+\w+\s+in\s+.+[\])]$/m, 2],
  ],
  go: [
    [/^package\s+\w+\s*$/m, 7],
    [/^func\s+(\(\w+\s+\*?\w+\)\s*)?\w+\(/m, 6],
    [/:=/, 3],
    [/\bif\s+err\s*!=\s*nil\b/, 6],
    [/\b(fmt|http|errors)\.[A-Z]\w+\(/, 3],
  ],
  rust: [
    [/\bfn\s+\w+(<[^>]*>)?\s*\(/, 5],
    [/\blet\s+mut\b/, 6],
    [/\b(impl|pub\s+(fn|struct|enum)|use\s+\w+::)/, 4],
    [/\b\w+!\s*[([]/, 3],
    [/->\s*(Result|Option|Self|&|i\d+|u\d+|String)/, 4],
    [/\.(unwrap|iter|collect|into_iter)\(\)/, 2],
  ],
  swift: [
    [/\bfunc\s+\w+\([^)]*\)(\s*(async|throws))*\s*(->\s*\w+)?\s*\{/, 4],
    [/\b(guard|if)\s+let\s+\w+/, 5],
    [/\bvar\s+\w+\s*:\s*some\s+View\b/, 8],
    [/@(State|Published|Observable|MainActor|Environment)\b/, 6],
    [/\bimport\s+(SwiftUI|UIKit|Foundation)\b/, 8],
  ],
  kotlin: [
    [/\bfun\s+(\w+\.)?\w+\(/, 6],
    [/\bval\s+\w+(\s*:\s*\w+)?\s*=/, 4],
    [/\b(data\s+class|companion\s+object|suspend\s+fun)\b/, 6],
    [/\?:|\blistOf\(/, 2],
  ],
  java: [
    [/\b(public|private|protected)\s+(static\s+)?(final\s+)?[\w<>[\]]+\s+\w+\s*(\(|=|;)/, 5],
    [/\bSystem\.out\.print/, 7],
    [/\bimport\s+java\w*\./, 8],
    [/\bnew\s+(ArrayList|HashMap)<|\.stream\(\)/, 4],
  ],
  csharp: [
    [/^\s*using\s+[A-Z][\w.]*;/m, 7],
    [/\bnamespace\s+[A-Z][\w.]*/, 5],
    [/\bConsole\.Write/, 7],
    [/\{\s*get;\s*(private\s+)?(set;|init;)?\s*\}/, 7],
    [/\bpublic\s+(async\s+)?(Task|IActionResult|string)\b/, 4],
  ],
  cpp: [
    [/^\s*#include\s*<(iostream|vector|string|memory|map|algorithm)>/m, 8],
    [/\bstd::/, 6],
    [/\b(cout|cin)\s*(<<|>>)/, 5],
    [/\btemplate\s*</, 5],
  ],
  c: [
    [/^\s*#include\s*[<"]\w+\.h[>"]/m, 6],
    [/\bprintf\(/, 3],
    [/\b(int|char|void|float|double)\s+\*?\w+\s*(\(|\[|=|;)/, 3],
    [/\b(malloc|sizeof|free)\s*\(/, 3],
  ],
  ruby: [
    [/^\s*def\s+[\w?!.]+(\(.*\))?\s*$/m, 5],
    [/^\s*end\s*$/m, 3],
    [/\bdo\s*\|\w+/, 5],
    [/\b(puts|attr_accessor|require_relative|unless)\b/, 3],
    [/\.(each|map|select)\s*(\{|do)\s*\|/, 4],
  ],
  php: [
    [/<\?php/, 12],
    [/\$\w+\s*(=|->|\[)/, 5],
    [/\bfunction\s+\w*\(\s*(\w+\s+)?\$/, 5],
  ],
  elixir: [
    [/\bdefmodule\s+[\w.]+\s+do\b/, 9],
    [/^\s*defp?\s+\w+.*\bdo\b/m, 6],
    [/\|>/, 4],
  ],
  zig: [
    [/@import\("std"\)/, 9],
    [/\bpub\s+fn\s+\w+\(.*\)\s*!?\w+\s*\{/, 5],
    [/\bcomptime\b|\btry\s+std\./, 4],
  ],
  html: [
    [/^\s*<!doctype html/i, 12],
    [/<(html|head|body|div|section|nav|main|ul|form|button|p|a|h[1-6])(\s[^>]*)?>/, 3],
    [/\sclass="/, 2],
    [/<\/\w+>\s*$/, 2],
  ],
  css: [
    [/^[ \t]*[.#:@a-z*][^\n{};()=]*\{[ \t]*$/m, 2],
    [/^\s*(display|color|margin|padding|width|height|background|position|font-size|grid-template-columns|gap|inset|transform)\s*:\s*[^;{]+;/m, 6],
    [/@(media|keyframes|layer|container|supports)\b/, 5],
  ],
  scss: [
    [/^\s*\$[\w-]+\s*:\s*[^;]+;/m, 9],
    [/@(mixin|include|extend)\b/, 9],
  ],
  vue: [
    [/<template>/, 8],
    [/<script\s+setup/, 9],
    [/\s(v-if|v-for|v-model|@click)=/, 6],
  ],
  svelte: [
    [/\{#(if|each|await)\b/, 10],
    [/\$(state|derived|effect|props)\(/, 8],
    [/\son:\w+=\{|\bbind:\w+=/, 6],
  ],
  astro: [[/^---\n[\s\S]*?\n---\n[\s\S]*</, 9]],
  sql: [
    [/^\s*(select|insert\s+into|update|delete\s+from|create\s+(table|index|view)|alter\s+table|with\s+\w+\s+as)\b/im, 7],
    [/\b(from|where|join|group\s+by|order\s+by)\b/i, 2],
  ],
  graphql: [
    [/^\s*(query|mutation|subscription|fragment)\s+\w*.*\{/m, 7],
    [/^\s*(type|input)\s+\w+\s*\{[\s\S]*:\s*\[?(ID|String|Int|Boolean)!?/m, 9],
  ],
  yaml: [
    [/^[\w-]+:\s*$/m, 3],
    [/^\s*-\s+[\w-]+:\s/m, 4],
    [/^[\w-]+:\s+[^\s{;]+$/m, 2],
    [/^(name|on|services|version|apiVersion|jobs):/m, 4],
  ],
  toml: [
    [/^\[\[?[\w.-]+\]\]?\s*$/m, 7],
    [/^[\w-]+\s*=\s*("[^"]*"|\[|\d|true|false)/m, 2],
  ],
  bash: [
    [/^#!.*\b(ba|z)?sh\b/, 12],
    [/^\s*(sudo|npm|npx|pnpm|yarn|bun|git|curl|cd|echo|export|docker|brew|apt)\s+\S/m, 5],
    [/\bfi\b|\bdone\b|\besac\b/, 3],
    [/\$\{?\w+\}?/, 1],
  ],
  docker: [
    [/^FROM\s+\S+/m, 8],
    [/^(RUN|COPY|WORKDIR|ENTRYPOINT|CMD|EXPOSE)\s/m, 5],
  ],
  terraform: [[/^(resource|variable|provider|module|data|output)\s+"[\w-]+"(\s+"[\w-]+")?\s*\{/m, 10]],
  prisma: [
    [/^model\s+\w+\s*\{/m, 7],
    [/\s@(id|default|unique|relation)\b/, 5],
  ],
  markdown: [
    [/^#{1,6}\s+\S/m, 3],
    [/^```/m, 4],
    [/\[[^\]]+\]\([^)]+\)/, 3],
  ],
};

export function detectLanguage(code: string): LangId {
  const src = code.trim();
  if (!src) return "tsx";

  if (/^[[{]/.test(src)) {
    try {
      JSON.parse(src);
      return "json";
    } catch {
      // Not JSON, carry on.
    }
  }

  const scores = new Map<LangId, number>();
  for (const [lang, rules] of Object.entries(RULES) as [LangId, readonly Rule[]][]) {
    let score = 0;
    for (const [pattern, weight] of rules) if (pattern.test(src)) score += weight;
    if (score > 0) scores.set(lang, score);
  }

  // TypeScript is JavaScript plus types, so it inherits every JS signal,
  // but only once something actually looks like a type.
  const js = scores.get("jsx") ?? 0;
  const ts = scores.get("tsx") ?? 0;
  if (ts > 0) scores.set("tsx", ts + js);

  let best: LangId = "text";
  let top = 1;
  for (const [lang, score] of scores) {
    if (score > top) {
      best = lang;
      top = score;
    }
  }
  return best;
}
