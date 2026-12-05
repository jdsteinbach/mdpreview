import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { startPreviewServer } from "../src/index.js";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("startPreviewServer", () => {
  test("starts HTTP server for a target markdown file and shuts down cleanly", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "mdpreview-e2e-"));
    tempDirs.push(dir);
    const filePath = path.join(dir, "sample.md");
    await fs.writeFile(filePath, "# Sample");

    const server = await startPreviewServer({
      target: filePath,
      port: 4399,
      open: false,
      clientDistDir: null,
    });

    try {
      const res = await fetch(`${server.url}/api/config`);
      expect(res.status).toBe(200);
      const config = await res.json();
      expect(config.initialFile).toBe("sample.md");
    } finally {
      await server.close();
    }
  });
});
