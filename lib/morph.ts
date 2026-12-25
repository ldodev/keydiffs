/**
 * Works out which piece of the Before code becomes which piece of the After
 * code. Everything here is pure: no DOM, no canvas, no theme.
 */
export type Token = { text: string; color: string; italic: boolean; bold: boolean };

/** A run of text at a fixed place. `col` and `width` are in character cells. */
export type Unit = Token & { line: number; col: number; width: number };

export type Place = { line: number; col: number; color: string };

export type Move = {
  text: string;
  width: number;
  italic: boolean;
  bold: boolean;
  from: Place;
  to: Place;
};

export type Morph = {
  moves: Move[];
  removed: Unit[];
  added: Unit[];
  /** Lines with no counterpart on the other side, as opposed to edited ones. */
  removedLines: number[];
  addedLines: number[];
};

export type MeasureCells = (text: string) => number;

const ASCII = /^[\x20-\x7e]*$/;
const WORD = /^[A-Za-z0-9_$]+$/;
const PIECES =
  /[A-Za-z0-9_$]+|\s+|[^\x00-\x7f]+|===|!==|=>|==|!=|<=|>=|&&|\|\||\?\?|\?\.|\.\.\.|\/>|<\/|\+\+|--|\+=|-=|::|->|:=|[\x21-\x7e]/g;

/** Splits highlighter tokens into words and symbols, and places each one. */
export function toUnits(lines: Token[][], measure: MeasureCells): Unit[] {
  const units: Unit[] = [];
  lines.forEach((tokens, line) => {
    let col = 0;
    for (const token of tokens) {
      for (const [text] of token.text.matchAll(PIECES)) {
        const width = ASCII.test(text) ? text.length : measure(text);
        if (text.trim()) units.push({ ...token, text, line, col, width });
        col += width;
      }
    }
  });
  return units;
}

/** Words common enough that seeing one fly across the screen means nothing. */
const NOISE = new Set(
  "const let var function return if else for while in of new await async import export default from def self this class public private static void int string number boolean true false null nil None end do then fn func use mut let pub try catch".split(" "),
);

/** How much a piece of text tells us. Names say a lot, brackets say little. */
const weigh = (text: string) => {
  if (!WORD.test(text)) return 0.5;
  return NOISE.has(text) ? 2 : Math.min(2 + text.length, 10);
};

type Line = {
  index: number;
  units: number[];
  key: string;
  weight: number;
  bag: Map<string, number>;
};

function toLines(units: Unit[]): Line[] {
  const lines = new Map<number, Line>();
  units.forEach((unit, i) => {
    let line = lines.get(unit.line);
    if (!line) {
      line = { index: unit.line, units: [], key: "", weight: 0, bag: new Map() };
      lines.set(unit.line, line);
    }
    line.units.push(i);
    line.key += `${unit.text} `;
    line.weight += weigh(unit.text);
    line.bag.set(unit.text, (line.bag.get(unit.text) ?? 0) + 1);
  });
  return [...lines.values()];
}

function similarity(a: Line, b: Line): number {
  if (a.key === b.key) return 1;
  let shared = 0;
  const gone: string[] = [];
  for (const [text, count] of a.bag) {
    const other = b.bag.get(text);
    if (other) shared += Math.min(count, other) * weigh(text);
    else if (WORD.test(text)) gone.push(text);
  }
  // `getUser` and `getUsers` are different words, but not strangers.
  for (const text of gone) {
    let best = 0;
    for (const other of b.bag.keys()) {
      if (a.bag.has(other) || !isRename(text, other)) continue;
      const [head, tail] = sharedEnds(text, other);
      best = Math.max(best, (head + tail) / Math.max(text.length, other.length));
    }
    shared += best * weigh(text);
  }
  return (2 * shared) / (a.weight + b.weight);
}

/**
 * Best in-order pairing of two sequences, where `score` says how good a pair
 * is and 0 means "never pair these".
 */
function align(n: number, m: number, score: (i: number, j: number) => number) {
  const stride = m + 1;
  const best = new Float64Array((n + 1) * stride);
  const scores = new Float64Array(n * m);
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      const s = score(i, j);
      scores[i * m + j] = s;
      const skip = Math.max(best[(i + 1) * stride + j], best[i * stride + j + 1]);
      const take = s > 0 ? s + best[(i + 1) * stride + j + 1] : 0;
      best[i * stride + j] = Math.max(skip, take);
    }
  }
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    const s = scores[i * m + j];
    const here = best[i * stride + j];
    if (s > 0 && here === s + best[(i + 1) * stride + j + 1]) {
      pairs.push([i++, j++]);
    } else if (here === best[(i + 1) * stride + j]) i++;
    else j++;
  }
  return pairs;
}

/** Below this, two lines are treated as unrelated rather than edited. */
const SIMILAR = 0.42;

export function morph(before: Unit[], after: Unit[]): Morph {
  const toAfter = new Int32Array(before.length).fill(-1);
  const toBefore = new Int32Array(after.length).fill(-1);
  const link = (i: number, j: number) => {
    toAfter[i] = j;
    toBefore[j] = i;
  };

  // 1. Pair up whole lines, in order: identical ones and edited ones.
  const a = toLines(before);
  const b = toLines(after);
  const lineOfAfter = new Map<Line, Line>();
  const pairedB = new Set<Line>();
  const linePairs = align(a.length, b.length, (i, j) => {
    const alike = similarity(a[i], b[j]);
    if (alike < SIMILAR) return 0;
    const size = Math.min(1, (a[i].weight + b[j].weight) / 40);
    const indent = before[a[i].units[0]].col === after[b[j].units[0]].col;
    return alike * alike * (0.05 + size) + (alike === 1 ? 0.05 : 0) + (indent ? 0.02 : 0);
  });
  for (const [i, j] of linePairs) {
    lineOfAfter.set(a[i], b[j]);
    pairedB.add(b[j]);
  }

  // 2. Lines that moved past each other, which an in-order pass cannot see.
  const loose = b.filter((line) => !pairedB.has(line) && line.weight > 6);
  for (const line of a) {
    if (lineOfAfter.has(line)) continue;
    const k = loose.findIndex((other) => other.key === line.key);
    if (k < 0) continue;
    lineOfAfter.set(line, loose[k]);
    pairedB.add(loose[k]);
    loose.splice(k, 1);
  }

  // 3. Inside each pair of lines, pair up the words and symbols.
  for (const [x, y] of lineOfAfter) {
    const same = (i: number, j: number) =>
      i < x.units.length && j < y.units.length && before[x.units[i]].text === after[y.units[j]].text;
    const pairs = align(x.units.length, y.units.length, (i, j) => {
      if (!same(i, j)) return 0;
      // Company counts: the `item` in `item.price` should match another
      // `item.price`, not a lone `item` earlier on the line.
      const company = (same(i + 1, j + 1) ? 0.3 : 0) + (i && j && same(i - 1, j - 1) ? 0.3 : 0);
      return weigh(before[x.units[i]].text) * (1 + company);
    });
    for (const [i, j] of pairs) link(x.units[i], y.units[j]);
  }

  // 4. Names still left over fly to wherever they went, nearest first.
  const homes = new Map<string, number[]>();
  after.forEach((unit, j) => {
    if (toBefore[j] >= 0 || !WORD.test(unit.text) || unit.text.length < 3) return;
    const list = homes.get(unit.text);
    if (list) list.push(j);
    else homes.set(unit.text, [j]);
  });
  const flights: [number, number, number][] = [];
  before.forEach((unit, i) => {
    if (toAfter[i] >= 0) return;
    for (const j of homes.get(unit.text) ?? []) {
      const rows = Math.abs(unit.line - after[j].line);
      if (NOISE.has(unit.text) && rows > 1) continue;
      flights.push([rows * 4 + Math.abs(unit.col - after[j].col), i, j]);
    }
  });
  flights.sort((p, q) => p[0] - q[0]);

  const seeds: [number, number][] = [];
  for (const [, i, j] of flights) {
    if (toAfter[i] >= 0 || toBefore[j] >= 0) continue;
    link(i, j);
    seeds.push([i, j]);
  }

  // 5. Grow each flight outwards so `item.price` travels as one phrase.
  for (const [i, j] of seeds) {
    for (const step of [1, -1]) {
      for (let k = 1; ; k++) {
        const x = i + step * k;
        const y = j + step * k;
        if (before[x]?.line !== before[i].line || after[y]?.line !== after[j].line) break;
        if (toAfter[x] >= 0 || toBefore[y] >= 0 || before[x].text !== after[y].text) break;
        link(x, y);
      }
    }
  }

  const moves: Move[] = [];
  const removed: Unit[] = [];
  const added: Unit[] = [];
  const renamed = new Set<number>();

  const push = (text: string, width: number, x: Unit, y: Unit, dx = 0, dy = 0) =>
    moves.push({
      text,
      width,
      italic: y.italic,
      bold: y.bold,
      from: { line: x.line, col: x.col + dx, color: x.color },
      to: { line: y.line, col: y.col + dy, color: y.color },
    });

  // 6. A word swapped for a similar word keeps the letters they share.
  before.forEach((unit, i) => {
    const j = toAfter[i];
    if (j >= 0) {
      push(unit.text, unit.width, unit, after[j]);
      return;
    }
    const swap = swappedFor(i);
    if (swap < 0) {
      removed.push(unit);
      return;
    }
    const other = after[swap];
    if (!isRename(unit.text, other.text)) {
      removed.push(unit);
      return;
    }
    const [head, tail] = sharedEnds(unit.text, other.text);
    renamed.add(swap);
    if (head) push(unit.text.slice(0, head), head, unit, other);
    if (tail) {
      push(unit.text.slice(-tail), tail, unit, other, unit.text.length - tail, other.text.length - tail);
    }
    const cut = (u: Unit, into: Unit[]) => {
      const text = u.text.slice(head, u.text.length - tail);
      if (text) into.push({ ...u, text, col: u.col + head, width: text.length });
    };
    cut(unit, removed);
    cut(other, added);
  });
  after.forEach((unit, j) => {
    if (toBefore[j] < 0 && !renamed.has(j)) added.push(unit);
  });

  /** The word that took this word's place, judged by its settled neighbours. */
  function swappedFor(i: number): number {
    if (!WORD.test(before[i].text)) return -1;
    const prev = before[i - 1]?.line === before[i].line ? toAfter[i - 1] : -1;
    const next = before[i + 1]?.line === before[i].line ? toAfter[i + 1] : -1;
    for (const j of [prev >= 0 ? prev + 1 : -1, next >= 0 ? next - 1 : -1]) {
      if (j < 0 || !after[j] || toBefore[j] >= 0 || renamed.has(j)) continue;
      const anchor = after[prev >= 0 && j === prev + 1 ? prev : next];
      if (after[j].line === anchor.line && WORD.test(after[j].text)) return j;
    }
    return -1;
  }

  return {
    moves,
    removed,
    added,
    removedLines: a.filter((line) => !lineOfAfter.has(line)).map((line) => line.index),
    addedLines: b.filter((line) => !pairedB.has(line)).map((line) => line.index),
  };
}

function sharedEnds(a: string, b: string): [number, number] {
  const max = Math.min(a.length, b.length);
  let head = 0;
  while (head < max && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < max - head && a.at(-1 - tail) === b.at(-1 - tail)) tail++;
  // One stray letter in common is a coincidence, not a rename.
  return [head > 1 ? head : 0, tail > 1 ? tail : 0];
}

function isRename(a: string, b: string) {
  if (!WORD.test(a) || !WORD.test(b)) return false;
  const [head, tail] = sharedEnds(a, b);
  return head + tail >= 3 && (head + tail) * 2 >= Math.min(a.length, b.length);
}

/** The line counts people expect next to a diff: `-3 +1`. */
export function countChanges(before: string, after: string) {
  const a = before.split("\n").map((l) => l.trim()).filter(Boolean);
  const b = after.split("\n").map((l) => l.trim()).filter(Boolean);
  const same = align(a.length, b.length, (i, j) => (a[i] === b[j] ? 1 : 0)).length;
  return { removed: a.length - same, added: b.length - same };
}
