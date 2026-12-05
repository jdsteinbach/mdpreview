import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { resolveInitialFile, scanMarkdownTree } from "../src/server/scanner.js";

const tempDirs: string[] = [];

async function createTempDir(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mdpreview-scan-"));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("scanMarkdownTree & resolveInitialFile", () => {
  test("ignores node_modules, dot directories, and empty directories", async () => {
    const dir = await createTempDir();
    await fs.mkdir(path.join(dir, "node_modules/pkg"), { recursive: true });
    await fs.mkdir(path.join(dir, ".git"), { recursive: true });
    await fs.mkdir(path.join(dir, "empty-dir"), { recursive: true });
    await fs.mkdir(path.join(dir, "docs"), { recursive: true });

    await fs.writeFile(
      path.join(dir, "node_modules/pkg/README.md"),
      "# ignore",
    );
    await fs.writeFile(path.join(dir, ".git/info.md"), "# ignore");
    await fs.writeFile(path.join(dir, "empty-dir/notes.txt"), "not md");
    await fs.writeFile(path.join(dir, "docs/guide.md"), "# guide");

    const scan = await scanMarkdownTree(dir);
    expect(scan.totalFiles).toBe(1);
    expect(scan.files).toEqual(["docs/guide.md"]);
    expect(scan.tree).toEqual([
      {
        type: "directory",
        name: "docs",
        path: "docs",
        children: [{ type: "file", name: "guide.md", path: "docs/guide.md" }],
      },
    ]);
    expect(resolveInitialFile(scan)).toBe("docs/guide.md");
  });

  test("prioritizes explicitFile -> index.md -> README.md -> single -> null", async () => {
    const dir = await createTempDir();
    await fs.writeFile(path.join(dir, "index.md"), "# Index");
    await fs.writeFile(path.join(dir, "README.md"), "# Readme");
    await fs.writeFile(path.join(dir, "notes.md"), "# Notes");

    const withBoth = await scanMarkdownTree(dir);
    expect(resolveInitialFile(withBoth, "notes.md")).toBe("notes.md");
    expect(resolveInitialFile(withBoth)).toBe("index.md");

    await fs.rm(path.join(dir, "index.md"));
    const withReadme = await scanMarkdownTree(dir);
    expect(resolveInitialFile(withReadme)).toBe("README.md");

    await fs.rm(path.join(dir, "README.md"));
    await fs.writeFile(path.join(dir, "another.md"), "# Another");
    const withMultiple = await scanMarkdownTree(dir);
    expect(resolveInitialFile(withMultiple)).toBeNull();
  });
});
