import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import {
  classifyLinkHref,
  resolveImageSrc,
} from "../src/client/utils/paths.js";
import { resolveSafePath } from "../src/server/paths.js";

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    tempDirs
      .splice(0)
      .map((dir) => fs.rm(dir, { recursive: true, force: true })),
  );
});

describe("resolveSafePath", () => {
  test("allows paths inside root and blocks traversal or symlink escapes", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "mdpreview-root-"));
    const outside = await fs.mkdtemp(path.join(os.tmpdir(), "mdpreview-out-"));
    tempDirs.push(root, outside);

    await fs.mkdir(path.join(root, "docs"), { recursive: true });
    await fs.writeFile(path.join(root, "docs/guide.md"), "# hi");
    await fs.writeFile(path.join(outside, "secret.md"), "# secret");
    await fs.symlink(
      path.join(outside, "secret.md"),
      path.join(root, "leak.md"),
    );

    expect(resolveSafePath(root, "docs/guide.md")).toBe(
      await fs.realpath(path.join(root, "docs/guide.md")),
    );
    expect(resolveSafePath(root, "../secret.md")).toBeNull();
    expect(resolveSafePath(root, "docs/../../secret.md")).toBeNull();
    expect(resolveSafePath(root, "leak.md")).toBeNull();
    expect(resolveSafePath(root, "bad\0path.md")).toBeNull();
  });
});

describe("client link & image path helpers", () => {
  test("classifies markdown links, assets, hashes, and external URLs", () => {
    expect(classifyLinkHref("docs/guide.md", "./setup.md#install")).toEqual({
      kind: "markdown",
      path: "docs/setup.md",
      hash: "#install",
    });
    expect(classifyLinkHref("docs/guide.md", "../README.md")).toEqual({
      kind: "markdown",
      path: "README.md",
      hash: "",
    });
    expect(classifyLinkHref("docs/guide.md", "./diagram.png")).toEqual({
      kind: "asset",
      url: "/raw/docs/diagram.png",
    });
    expect(classifyLinkHref("docs/guide.md", "#heading")).toEqual({
      kind: "hash",
      hash: "#heading",
    });
    expect(classifyLinkHref("docs/guide.md", "https://example.com")).toEqual({
      kind: "external",
      href: "https://example.com",
    });
  });

  test("resolves relative image sources to /raw/*", () => {
    expect(resolveImageSrc("docs/guide.md", "./images/pic.png")).toBe(
      "/raw/docs/images/pic.png",
    );
    expect(resolveImageSrc("docs/guide.md", "https://example.com/a.png")).toBe(
      "https://example.com/a.png",
    );
  });
});
