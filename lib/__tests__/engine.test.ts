import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanCode } from "../clean";
import { parseHex } from "../color";
import { detectLanguage } from "../detect";
import { languageFromFilename } from "../languages";
import { countChanges, morph, toUnits, type Morph } from "../morph";
import { SAMPLES } from "../samples";
import { cover } from "../scene";
import { EASINGS, stateAt, totalDuration } from "../timeline";

const plain = { color: "#fff", italic: false, bold: false };
const units = (code: string) =>
  toUnits(code.split("\n").map((text) => [{ ...plain, text }]), (s) => s.length);
const run = (before: string, after: string) => morph(units(before), units(after));

/** Rebuilds a side from the pieces, to prove none were lost or doubled. */
function rebuild(result: Morph, side: "from" | "to") {
  const rest = side === "from" ? result.removed : result.added;
  const pieces = [
    ...result.moves.map((m) => ({ text: m.text, line: m[side].line, col: m[side].col })),
    ...rest,
  ].sort((a, b) => a.line - b.line || a.col - b.col);
  const lines: string[] = [];
  for (const { text, line, col } of pieces) {
    while (lines.length <= line) lines.push("");
    assert.ok(lines[line].length <= col, `"${text}" overlaps at ${line}:${col}`);
    lines[line] = lines[line].padEnd(col) + text;
  }
  return lines.join("\n");
}

test("every sample splits into pieces that rebuild both sides exactly", () => {
  for (const { id, before, after } of SAMPLES) {
    const result = run(before, after);
    assert.equal(rebuild(result, "from"), before, id);
    assert.equal(rebuild(result, "to"), after, id);
  }
});

test("random edits also rebuild both sides exactly", () => {
  let seed = 42;
  const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
  const words = ["const", "user", "users", "getUser", "=", "=>", "(", ")", "item.price", "  ", "x", "'a b'"];
  const line = () => Array.from({ length: random(7) }, () => words[random(words.length)]).join(" ").trimEnd();
  for (let i = 0; i < 400; i++) {
    const before = Array.from({ length: 1 + random(8) }, line);
    const after = before.flatMap((l) => (random(3) ? [l] : random(2) ? [] : [line(), l]));
    const [a, b] = [before.join("\n").trimEnd(), after.join("\n").trimEnd()];
    const result = run(a, b);
    assert.equal(rebuild(result, "from"), a);
    assert.equal(rebuild(result, "to"), b);
  }
});

test("identical code only moves, and moves nowhere", () => {
  const code = SAMPLES[0].before;
  const { moves, removed, added } = run(code, code);
  assert.equal(removed.length + added.length, 0);
  assert.ok(moves.every((m) => m.from.line === m.to.line && m.from.col === m.to.col));
});

test("a line that swaps places travels as a whole", () => {
  const { removed, added } = run("alpha(one)\nbeta(two)", "beta(two)\nalpha(one)");
  assert.equal(removed.length + added.length, 0);
});

test("a rename keeps the letters both names share", () => {
  const { moves, removed, added } = run("const getUser = 1", "const getUsers = 1");
  assert.ok(moves.some((m) => m.text === "getUser"));
  assert.equal(removed.length, 0);
  assert.deepEqual(added.map((u) => u.text), ["s"]);
});

test("empty sides are fine", () => {
  assert.equal(run("", "a + b").added.length, 3);
  assert.equal(run("a + b", "").removed.length, 3);
  assert.equal(run("", "").moves.length, 0);
});

test("counts changed lines like a diff does", () => {
  assert.deepEqual(countChanges("a\nb\nc", "a\nc\nd\ne"), { removed: 1, added: 2 });
});

test("recognises the language of every sample from its code alone", () => {
  for (const { before, after, lang } of SAMPLES) {
    // JS and TS samples are allowed to land on either, they colour the same.
    const same = (id: string) => (id === "jsx" ? "tsx" : id);
    assert.equal(same(detectLanguage(before)), lang);
    assert.equal(same(detectLanguage(after)), lang);
  }
});

test("recognises other common languages", () => {
  const cases = {
    go: 'package main\n\nfunc main() {\n\tfmt.Println("hi")\n}',
    json: '{ "name": "keydiffs" }',
    sql: "SELECT id FROM users WHERE active = true",
    bash: "npm install shiki\ncd app",
    yaml: "name: CI\non:\n  push:\n    branches: [main]",
    html: '<div class="card">\n  <p>Hi</p>\n</div>',
    ruby: "def greet(name)\n  puts name\nend",
    swift: "struct Home: View {\n  var body: some View {\n    Text(name)\n  }\n}",
    docker: "FROM node:24\nWORKDIR /app\nCOPY . .",
    csharp: 'using System;\n\nConsole.WriteLine("hi");',
    java: 'public static void main(String[] args) {\n  System.out.println("hi");\n}',
    text: "just a sentence about nothing",
  };
  for (const [lang, code] of Object.entries(cases)) assert.equal(detectLanguage(code), lang);
});

test("stays fast on long and awkward input", () => {
  const nasty = [
    "a-b ".repeat(4000),
    " ".repeat(20000) + "x",
    "\n".repeat(20000),
    "(".repeat(20000),
    SAMPLES.map((s) => s.before).join("\n").repeat(20),
  ];
  for (const code of nasty) {
    const start = performance.now();
    detectLanguage(code);
    const took = performance.now() - start;
    assert.ok(took < 250, `took ${Math.round(took)}ms on ${JSON.stringify(code.slice(0, 12))}`);
  }
});

test("reads the language from a filename", () => {
  assert.equal(languageFromFilename("src/app/page.tsx"), "tsx");
  assert.equal(languageFromFilename("Dockerfile"), "docker");
  assert.equal(languageFromFilename("untitled"), null);
  assert.equal(languageFromFilename(""), null);
});

test("cleans pasted code", () => {
  assert.equal(cleanCode("\r\n\t\tif (x) {\r\n\t\t\ty()\r\n\t\t}\r\n\n"), "if (x) {\n  y()\n}");
  assert.equal(cleanCode("   \n  "), "");
});

test("easings start at 0, end at 1, and never jump", () => {
  for (const { ease } of Object.values(EASINGS)) {
    assert.equal(ease(0), 0);
    assert.equal(ease(1), 1);
    for (let i = 1; i <= 200; i++) assert.ok(Math.abs(ease(i / 200) - ease((i - 1) / 200)) < 0.08);
  }
});

test("a looped clip ends where it began", () => {
  const timing = { hold: 1, morph: 1.2, loopBack: true };
  assert.equal(stateAt(0, timing).p, 0);
  assert.ok(stateAt(totalDuration(timing) - 1e-6, timing).p < 1e-4);
});

test("hex codes are tidied, and half-typed ones are refused", () => {
  assert.equal(parseHex(" #FF8A4C "), "#ff8a4c");
  assert.equal(parseHex("0af"), "#00aaff");
  for (const bad of ["", "#ff8a", "#ggg", "red", null, 123456]) assert.equal(parseHex(bad), null);
});

test("a backdrop image fills the frame, centred, without stretching", () => {
  assert.deepEqual(cover(4000, 1000, 1000, 1000), { x: 1500, y: 0, w: 1000, h: 1000 });
  assert.deepEqual(cover(100, 400, 200, 200), { x: 0, y: 150, w: 100, h: 100 });
});
