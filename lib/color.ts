type Rgb = readonly [number, number, number];

const cache = new Map<string, Rgb>();

/** Reads `#rgb`, `#rrggbb` and `#rrggbbaa`. Alpha is ignored. */
export function hexToRgb(hex: string): Rgb {
  const cached = cache.get(hex);
  if (cached) return cached;
  let s = hex.replace("#", "");
  if (s.length < 6) s = [...s].map((c) => c + c).join("");
  const n = parseInt(s.slice(0, 6), 16);
  const value = [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
  cache.set(hex, value);
  return value;
}

export function mix(a: string, b: string, t: number) {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  const hex = (i: number) => Math.round(x[i] + (y[i] - x[i]) * t).toString(16).padStart(2, "0");
  return `#${hex(0)}${hex(1)}${hex(2)}`;
}

function luminance(hex: string) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/**
 * Some themes set punctuation so faint it vanishes in a compressed video on a
 * phone. This nudges those colours towards the text colour until they show.
 */
export function legible(color: string, fg: string, bg: string, floor = 3) {
  for (let t = 0; t < 1; t += 0.1) {
    const candidate = t ? mix(color, fg, t) : color;
    if (contrast(candidate, bg) >= floor) return candidate;
  }
  return fg;
}

/** Tidies a typed or pasted colour to `#rrggbb`, or null if it isn't one yet. */
export function parseHex(text: unknown) {
  if (typeof text !== "string") return null;
  const hex = text.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((c) => c + c).join("")}`;
  return null;
}
