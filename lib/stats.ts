import { cacheLife } from "next/cache";

/** Null when the count couldn't be read, so the page can leave it out. */
export type Stats = { stars: number | null; downloads: number | null };

export async function getStats(): Promise<Stats> {
  const [stars, downloads] = await Promise.all([
    count("https://api.github.com/repos/ldodev/keydiffs", "stargazers_count"),
    count("https://api.npmjs.org/downloads/point/last-week/keydiffs", "downloads"),
  ]);
  return { stars, downloads };
}

/** Read while the page is built, then again in the background every hour. */
async function count(url: string, field: string): Promise<number | null> {
  "use cache";
  const value = await read(url, field);
  // A failed read is tried again soon, rather than missing for an hour.
  if (value === null) cacheLife("minutes");
  else cacheLife("hours");
  return value;
}

async function read(url: string, field: string): Promise<number | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return null;
    const value: unknown = (await response.json())[field];
    return typeof value === "number" ? value : null;
  } catch {
    return null;
  }
}
