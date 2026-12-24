import { posix } from "node:path";
import ts from "typescript";

export const MAX_FILES_PER_FOLDER = 10;

// Next decides the rest of app/ (folders are URLs) and shadcn decides kernel/ui.
const GROUPED_ROOTS = ["features/", "kernel/server/", "app/_components/"];

// actions.ts, server.ts and friends, plus ui/queries.ts: the slice layout in AGENTS.md fixes where they live.
const FIXED_PLACE = /^features\/[^/]+\/([^/]+|ui\/queries\.ts)$/;

const KERNEL_ROOT = "kernel/";

const VAGUE_FOLDER_NAMES = new Set([
  "common",
  "components",
  "constants",
  "entities",
  "enums",
  "errors",
  "helpers",
  "hooks",
  "interfaces",
  "lib",
  "misc",
  "other",
  "ports",
  "repositories",
  "shared",
  "types",
  "util",
  "utils",
  "value-objects",
]);

export type SourceFile = { path: string; source: string };

export type FolderProblem = { path: string; fix: string };

function isInGroupedRoot({ path }: SourceFile): boolean {
  return GROUPED_ROOTS.some((root) => path.startsWith(root));
}

function importedPaths({ path, source }: SourceFile): string[] {
  return ts.preProcessFile(source).importedFiles.flatMap(({ fileName }) => {
    if (fileName.startsWith("@/")) return [fileName.slice("@/".length)];
    if (fileName.startsWith("."))
      return [posix.join(posix.dirname(path), fileName)];
    return [];
  });
}

function withoutExtension(path: string): string {
  return path.replace(/\.tsx?$/, "");
}

function findImportersByPath(files: SourceFile[]): Map<string, string[]> {
  const importersByPath = new Map<string, string[]>();
  for (const file of files) {
    for (const importedPath of importedPaths(file)) {
      const importers = importersByPath.get(importedPath) ?? [];
      importersByPath.set(importedPath, [...importers, file.path]);
    }
  }
  return importersByPath;
}

function ancestorFolders(path: string): string[] {
  const folder = posix.dirname(path);
  return folder === "." ? [] : [...ancestorFolders(folder), folder];
}

function isKernelFileUsedOutside(
  path: string,
  importerPaths: string[],
): boolean {
  return (
    path.startsWith(KERNEL_ROOT) &&
    importerPaths.some((importerPath) => !importerPath.startsWith(KERNEL_ROOT))
  );
}

function findOnlyGroupUsing(
  path: string,
  importerPaths: string[],
): string | null {
  if (isKernelFileUsedOutside(path, importerPaths)) return null;
  const folder = posix.dirname(path);
  const nearbyImporters = importerPaths
    .filter((importerPath) => importerPath.startsWith(`${folder}/`))
    .map((importerPath) => importerPath.slice(folder.length + 1));
  const isUsedBesideIt = nearbyImporters.some(
    (importerPath) => !importerPath.includes("/"),
  );
  const groups = new Set(
    nearbyImporters.map((importerPath) => importerPath.split("/")[0]),
  );
  if (isUsedBesideIt || groups.size !== 1) return null;
  const [onlyGroup] = groups;
  return `${folder}/${onlyGroup}`;
}

export function findOverfullFolders(files: SourceFile[]): FolderProblem[] {
  const fileCounts = new Map<string, number>();
  for (const { path } of files.filter(isInGroupedRoot)) {
    const folder = posix.dirname(path);
    fileCounts.set(folder, (fileCounts.get(folder) ?? 0) + 1);
  }
  return [...fileCounts]
    .filter(([, fileCount]) => fileCount > MAX_FILES_PER_FOLDER)
    .map(([path, fileCount]) => ({
      path,
      fix: `Holds ${fileCount} files, the limit is ${MAX_FILES_PER_FOLDER}. Group files about the same business concept into a subfolder named after it (invoice/, not types/), and keep only files that several subfolders share here. If the concepts barely use each other, consider a separate slice. Never raise the limit or merge files to pass.`,
    }));
}

export function findFilesUsedByOneGroup(files: SourceFile[]): FolderProblem[] {
  const importersByPath = findImportersByPath(files);
  return files
    .filter((file) => isInGroupedRoot(file) && !FIXED_PLACE.test(file.path))
    .flatMap(({ path }) => {
      const importerPaths = importersByPath.get(withoutExtension(path)) ?? [];
      const onlyGroup = findOnlyGroupUsing(path, importerPaths);
      if (onlyGroup === null) return [];
      return [
        {
          path,
          fix: `Only ${onlyGroup}/ uses this file here, so it is not shared. Move it there or, if it is a concept of its own, into its own subfolder.`,
        },
      ];
    });
}

export function findVagueFolderNames(files: SourceFile[]): FolderProblem[] {
  const folders = new Set(
    files.filter(isInGroupedRoot).flatMap(({ path }) => ancestorFolders(path)),
  );
  return [...folders]
    .filter((folder) => VAGUE_FOLDER_NAMES.has(posix.basename(folder)))
    .map((path) => ({
      path,
      fix: "Says what kind of files it holds, not what they are about. Name it after the business concept (invoice/, delivery/).",
    }));
}
