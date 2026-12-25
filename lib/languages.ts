type Loader = () => Promise<{ default: unknown }>;

export type Language = {
  id: string;
  name: string;
  ext: readonly string[];
  load: Loader | null;
};

export const LANGUAGES = [
  { id: "tsx", name: "TypeScript", ext: ["ts", "tsx", "mts", "cts"], load: () => import("@shikijs/langs/tsx") },
  { id: "jsx", name: "JavaScript", ext: ["js", "jsx", "mjs", "cjs"], load: () => import("@shikijs/langs/jsx") },
  { id: "python", name: "Python", ext: ["py"], load: () => import("@shikijs/langs/python") },
  { id: "go", name: "Go", ext: ["go"], load: () => import("@shikijs/langs/go") },
  { id: "rust", name: "Rust", ext: ["rs"], load: () => import("@shikijs/langs/rust") },
  { id: "swift", name: "Swift", ext: ["swift"], load: () => import("@shikijs/langs/swift") },
  { id: "kotlin", name: "Kotlin", ext: ["kt", "kts"], load: () => import("@shikijs/langs/kotlin") },
  { id: "java", name: "Java", ext: ["java"], load: () => import("@shikijs/langs/java") },
  { id: "csharp", name: "C#", ext: ["cs"], load: () => import("@shikijs/langs/csharp") },
  { id: "cpp", name: "C++", ext: ["cpp", "cc", "hpp", "h"], load: () => import("@shikijs/langs/cpp") },
  { id: "c", name: "C", ext: ["c"], load: () => import("@shikijs/langs/c") },
  { id: "ruby", name: "Ruby", ext: ["rb"], load: () => import("@shikijs/langs/ruby") },
  { id: "php", name: "PHP", ext: ["php"], load: () => import("@shikijs/langs/php") },
  { id: "elixir", name: "Elixir", ext: ["ex", "exs"], load: () => import("@shikijs/langs/elixir") },
  { id: "zig", name: "Zig", ext: ["zig"], load: () => import("@shikijs/langs/zig") },
  { id: "html", name: "HTML", ext: ["html", "htm"], load: () => import("@shikijs/langs/html") },
  { id: "css", name: "CSS", ext: ["css"], load: () => import("@shikijs/langs/css") },
  { id: "scss", name: "SCSS", ext: ["scss"], load: () => import("@shikijs/langs/scss") },
  { id: "vue", name: "Vue", ext: ["vue"], load: () => import("@shikijs/langs/vue") },
  { id: "svelte", name: "Svelte", ext: ["svelte"], load: () => import("@shikijs/langs/svelte") },
  { id: "astro", name: "Astro", ext: ["astro"], load: () => import("@shikijs/langs/astro") },
  { id: "sql", name: "SQL", ext: ["sql"], load: () => import("@shikijs/langs/sql") },
  { id: "graphql", name: "GraphQL", ext: ["graphql", "gql"], load: () => import("@shikijs/langs/graphql") },
  { id: "json", name: "JSON", ext: ["json"], load: () => import("@shikijs/langs/json") },
  { id: "yaml", name: "YAML", ext: ["yaml", "yml"], load: () => import("@shikijs/langs/yaml") },
  { id: "toml", name: "TOML", ext: ["toml"], load: () => import("@shikijs/langs/toml") },
  { id: "bash", name: "Shell", ext: ["sh", "bash", "zsh"], load: () => import("@shikijs/langs/bash") },
  { id: "docker", name: "Dockerfile", ext: ["dockerfile"], load: () => import("@shikijs/langs/docker") },
  { id: "terraform", name: "Terraform", ext: ["tf"], load: () => import("@shikijs/langs/terraform") },
  { id: "prisma", name: "Prisma", ext: ["prisma"], load: () => import("@shikijs/langs/prisma") },
  { id: "markdown", name: "Markdown", ext: ["md", "mdx"], load: () => import("@shikijs/langs/markdown") },
  { id: "text", name: "Plain text", ext: ["txt"], load: null },
] as const satisfies readonly Language[];

export type LangId = (typeof LANGUAGES)[number]["id"];

const BY_ID = new Map<string, Language>(LANGUAGES.map((l) => [l.id, l]));
const BY_EXT = new Map<string, LangId>(
  LANGUAGES.flatMap((l) => l.ext.map((e) => [e, l.id] as const)),
);

export const isLangId = (id: unknown): id is LangId =>
  typeof id === "string" && BY_ID.has(id);

export const getLanguage = (id: LangId): Language => BY_ID.get(id)!;

/** `Dockerfile` has no extension, so the bare name counts too. */
export function languageFromFilename(name: string): LangId | null {
  const last = name.trim().toLowerCase().split(/[./\\]/).pop();
  return (last && BY_EXT.get(last)) || null;
}
