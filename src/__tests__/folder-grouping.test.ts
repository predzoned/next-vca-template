import { describe, expect, it } from "vitest";
import {
  findFilesUsedByOneGroup,
  findOverfullFolders,
  findVagueFolderNames,
  MAX_FILES_PER_FOLDER,
  type SourceFile,
} from "./folder-grouping";
import {
  listProductionSources,
  readSource,
  relativeToSrc,
} from "./source-files";

const PROJECT_FILES: SourceFile[] = listProductionSources().map((filePath) => ({
  path: relativeToSrc(filePath),
  source: readSource(filePath),
}));

function sourceFile(path: string, ...importedModules: string[]): SourceFile {
  const source = importedModules
    .map((module) => `import type { Something } from "${module}";`)
    .join("\n");
  return { path, source };
}

function filesIn(folder: string, count: number): SourceFile[] {
  return Array.from({ length: count }, (_, index) =>
    sourceFile(`${folder}/File${index}.ts`),
  );
}

function pathsOf(problems: { path: string }[]): string[] {
  return problems.map((problem) => problem.path);
}

describe("this project's folders", () => {
  it("hold a readable number of files", () => {
    expect(findOverfullFolders(PROJECT_FILES)).toEqual([]);
  });

  it("keep a file beside subfolders only when it is shared", () => {
    expect(findFilesUsedByOneGroup(PROJECT_FILES)).toEqual([]);
  });

  it("are named after what they are about", () => {
    expect(findVagueFolderNames(PROJECT_FILES)).toEqual([]);
  });
});

describe("findOverfullFolders", () => {
  it.each([
    "features/orders/domain",
    "features/orders/domain/invoice",
    "features/orders/infra/drizzle",
    "features/orders/ui",
    "kernel/server/http",
    "app/_components",
  ])("reports %s once it passes the limit", (folder) => {
    const atLimit = filesIn(folder, MAX_FILES_PER_FOLDER);
    const overLimit = filesIn(folder, MAX_FILES_PER_FOLDER + 1);

    expect(findOverfullFolders(atLimit)).toEqual([]);
    expect(pathsOf(findOverfullFolders(overLimit))).toEqual([folder]);
  });

  it("does not count files in subfolders", () => {
    const files = [
      ...filesIn("features/orders/domain", MAX_FILES_PER_FOLDER),
      ...filesIn("features/orders/domain/invoice", MAX_FILES_PER_FOLDER),
    ];

    expect(findOverfullFolders(files)).toEqual([]);
  });

  it.each(["kernel/ui", "app/(app)/orders"])(
    "leaves %s alone, because a framework decides its layout",
    (folder) => {
      const files = filesIn(folder, MAX_FILES_PER_FOLDER + 1);

      expect(findOverfullFolders(files)).toEqual([]);
    },
  );
});

describe("findFilesUsedByOneGroup", () => {
  it("reports a file that only one subfolder uses, and names that subfolder", () => {
    const problems = findFilesUsedByOneGroup([
      sourceFile("features/orders/domain/Money.ts"),
      sourceFile("features/orders/domain/invoice/Invoice.ts", "../Money"),
      sourceFile("features/orders/domain/invoice/Total.ts", "../Money"),
      sourceFile("features/orders/domain/delivery/Delivery.ts"),
    ]);

    expect(pathsOf(problems)).toEqual(["features/orders/domain/Money.ts"]);
    expect(problems[0].fix).toContain("features/orders/domain/invoice/");
  });

  it("reports it even when another layer uses the file too", () => {
    const problems = findFilesUsedByOneGroup([
      sourceFile("features/orders/domain/Money.ts"),
      sourceFile("features/orders/domain/invoice/Invoice.ts", "../Money"),
      sourceFile(
        "features/orders/application/OrdersService.ts",
        "../domain/Money",
      ),
    ]);

    expect(pathsOf(problems)).toEqual(["features/orders/domain/Money.ts"]);
  });

  it("checks subfolders that have subfolders of their own", () => {
    const problems = findFilesUsedByOneGroup([
      sourceFile("features/orders/ui/invoice/format.ts"),
      sourceFile("features/orders/ui/invoice/print/Page.tsx", "../format"),
    ]);

    expect(pathsOf(problems)).toEqual(["features/orders/ui/invoice/format.ts"]);
  });

  it("understands the @/ import alias", () => {
    const problems = findFilesUsedByOneGroup([
      sourceFile("kernel/server/clock.ts"),
      sourceFile("kernel/server/http/limit.ts", "@/kernel/server/clock"),
    ]);

    expect(pathsOf(problems)).toEqual(["kernel/server/clock.ts"]);
  });

  it("accepts a file that two subfolders use", () => {
    const problems = findFilesUsedByOneGroup([
      sourceFile("features/orders/domain/OrderId.ts"),
      sourceFile("features/orders/domain/invoice/Invoice.ts", "../OrderId"),
      sourceFile("features/orders/domain/delivery/Delivery.ts", "../OrderId"),
    ]);

    expect(problems).toEqual([]);
  });

  it("accepts a file that a file beside it uses", () => {
    const problems = findFilesUsedByOneGroup([
      sourceFile("features/orders/domain/OrderId.ts"),
      sourceFile("features/orders/domain/Order.ts", "./OrderId"),
      sourceFile("features/orders/domain/invoice/Invoice.ts", "../OrderId"),
    ]);

    expect(problems).toEqual([]);
  });

  it("accepts a kernel file that slices use directly, because kernel/ exists to be shared", () => {
    const problems = findFilesUsedByOneGroup([
      sourceFile("kernel/server/config.ts"),
      sourceFile("kernel/server/db/client.ts", "../config"),
      sourceFile("features/orders/server.ts", "@/kernel/server/config"),
    ]);

    expect(problems).toEqual([]);
  });

  it("accepts files whose place is fixed by the slice layout", () => {
    const problems = findFilesUsedByOneGroup([
      sourceFile("features/orders/actions.ts"),
      sourceFile("features/orders/ui/queries.ts", "../actions"),
      sourceFile("features/orders/ui/invoice/InvoiceForm.tsx", "../queries"),
    ]);

    expect(problems).toEqual([]);
  });
});

describe("findVagueFolderNames", () => {
  it.each([
    "features/orders/domain/types",
    "features/orders/ui/hooks",
    "features/shared",
    "kernel/server/utils",
  ])("reports %s once, however many files it holds", (folder) => {
    expect(pathsOf(findVagueFolderNames(filesIn(folder, 2)))).toEqual([folder]);
  });

  it("accepts a folder named after a business concept", () => {
    const files = filesIn("features/orders/domain/invoice", 2);

    expect(findVagueFolderNames(files)).toEqual([]);
  });
});
