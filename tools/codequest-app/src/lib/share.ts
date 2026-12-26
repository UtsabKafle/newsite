import { DIRECTIONS, type Direction } from "./blocks.ts";
import { isValidGrid } from "./levels.ts";

export interface SharedLevel {
  name: string;
  description: string;
  grid: number[][];
  startFacing: Direction;
}

export function encodeShare(level: SharedLevel): string {
  const json = JSON.stringify({
    n: level.name.slice(0, 48),
    d: level.description.slice(0, 160),
    g: level.grid,
    f: level.startFacing,
  });
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeShare(code: string): SharedLevel | null {
  try {
    const padded = code.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const data = JSON.parse(new TextDecoder().decode(bytes)) as {
      n?: unknown;
      d?: unknown;
      g?: unknown;
      f?: unknown;
    };
    if (!isValidGrid(data.g)) return null;
    return {
      name: typeof data.n === "string" ? data.n.slice(0, 48) : "Shared Quest",
      description: typeof data.d === "string" ? data.d.slice(0, 160) : "",
      grid: data.g,
      startFacing: DIRECTIONS.includes(data.f as Direction) ? (data.f as Direction) : "right",
    };
  } catch {
    return null;
  }
}
