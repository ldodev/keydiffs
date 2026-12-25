/** Tidies pasted code: tabs to spaces, no shared indent, no blank edges. */
export function cleanCode(raw: string): string {
  const lines = raw
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "  ")
    .split("\n")
    .map((line) => line.trimEnd());
  while (lines.length && !lines[0]) lines.shift();
  while (lines.length && !lines.at(-1)) lines.pop();
  const indent = lines
    .filter(Boolean)
    .reduce((min, line) => Math.min(min, line.search(/\S/)), Infinity);
  return lines.map((line) => line.slice(Number.isFinite(indent) ? indent : 0)).join("\n");
}
