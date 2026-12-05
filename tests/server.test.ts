import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { createPreviewApp } from "../src/server/app.js";

const tempDirs: string[] = [];

async function createWorkspace(): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mdpreview-app-"));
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

describe("Hono preview app routes", () => {
  test("serves config, tree, file content, raw assets, and custom stylesheet", async () => {
    const dir = await createWorkspace();
    await fs.mkdir(path.join(dir, "docs"), { recursive: true });
    await fs.writeFile(path.join(dir, "README.md"), "# Hello World");
    await fs.writeFile(
      path.join(dir, "docs/pic.png"),
      Buffer.from([137, 80, 78, 71]),
    );
    const cssPath = path.join(dir, "custom.css");
    await fs.writeFile(cssPath, "body { color: red; }");

    const { app, closeWatchers } = createPreviewApp({
      rootDir: dir,
      theme: "dark",
      stylesheetPath: cssPath,
    });

    try {
      const configRes = await app.request("/api/config");
      expect(configRes.status).toBe(200);
      expect(await configRes.json()).toEqual({
        rootName: path.basename(dir),
        initialFile: "README.md",
        fileCount: 1,
        theme: "dark",
        hasCustomStylesheet: true,
      });

      const treeRes = await app.request("/api/tree");
      expect(treeRes.status).toBe(200);
      const treeJson = await treeRes.json();
      expect(treeJson.totalFiles).toBe(1);

      const fileRes = await app.request("/api/file?path=README.md");
      expect(fileRes.status).toBe(200);
      const fileJson = await fileRes.json();
      expect(fileJson.content).toBe("# Hello World");

      const badRes = await app.request("/api/file?path=../etc/passwd");
      expect(badRes.status).toBe(403);

      const rawRes = await app.request("/raw/docs/pic.png");
      expect(rawRes.status).toBe(200);
      expect(rawRes.headers.get("content-type")).toBe("image/png");

      const cssRes = await app.request("/custom.css");
      expect(cssRes.status).toBe(200);
      expect(await cssRes.text()).toContain("color: red");
    } finally {
      closeWatchers();
    }
  });

  test("returns fileCount 0 and initialFile null when directory has no markdown", async () => {
    const dir = await createWorkspace();
    const { app, closeWatchers } = createPreviewApp({ rootDir: dir });

    try {
      const res = await app.request("/api/config");
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.fileCount).toBe(0);
      expect(data.initialFile).toBeNull();
    } finally {
      closeWatchers();
    }
  });
});
