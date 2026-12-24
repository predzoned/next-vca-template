import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const SRC_DIR = fileURLToPath(new URL("..", import.meta.url));

export function listFilesRecursively(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = join(dir, entry.name);
    return entry.isDirectory() ? listFilesRecursively(entryPath) : [entryPath];
  });
}

export function listProductionSources(): string[] {
  return listFilesRecursively(SRC_DIR).filter(
    (filePath) => /\.tsx?$/.test(filePath) && !filePath.includes("__tests__"),
  );
}

export function readSource(filePath: string): string {
  return readFileSync(filePath, "utf8");
}

// Forward slashes on every system, so paths can be compared with written ones.
export function relativeToSrc(filePath: string): string {
  return relative(SRC_DIR, filePath).split(sep).join("/");
}
