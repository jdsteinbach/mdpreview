import fs from "node:fs/promises";
import path from "node:path";
import type { TreeNode } from "../shared/types.js";
import { isMarkdownFile, toPosixPath } from "./paths.js";

const IGNORED_DIRECTORY_NAMES = new Set([
  "node_modules",
  ".git",
  "dist",
  "build",
  ".next",
  ".turbo",
  "coverage",
]);

export interface ScanResult {
  tree: TreeNode[];
  files: string[];
  totalFiles: number;
}

function shouldSkipDirectory(name: string): boolean {
  return name.startsWith(".") || IGNORED_DIRECTORY_NAMES.has(name);
}

function compareNodes(a: TreeNode, b: TreeNode): number {
  if (a.type !== b.type) {
    return a.type === "directory" ? -1 : 1;
  }
  return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
}

async function scanDirectory(
  rootDir: string,
  currentDir: string,
  files: string[],
): Promise<TreeNode[]> {
  let entries;
  try {
    entries = await fs.readdir(currentDir, { withFileTypes: true });
  } catch {
    return [];
  }

  const nodes: TreeNode[] = [];

  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (shouldSkipDirectory(entry.name)) {
        continue;
      }
      const absSubDir = path.join(currentDir, entry.name);
      const children = await scanDirectory(rootDir, absSubDir, files);
      if (children.length > 0) {
        nodes.push({
          type: "directory",
          name: entry.name,
          path: toPosixPath(path.relative(rootDir, absSubDir)),
          children,
        });
      }
      continue;
    }

    if (
      (entry.isFile() || entry.isSymbolicLink()) &&
      isMarkdownFile(entry.name)
    ) {
      const absFile = path.join(currentDir, entry.name);
      const relPath = toPosixPath(path.relative(rootDir, absFile));
      files.push(relPath);
      nodes.push({
        type: "file",
        name: entry.name,
        path: relPath,
      });
    }
  }

  nodes.sort(compareNodes);
  return nodes;
}

/**
 * Recursively scan rootDir for markdown files, pruning ignored or empty directories.
 */
export async function scanMarkdownTree(rootDir: string): Promise<ScanResult> {
  const files: string[] = [];
  const tree = await scanDirectory(rootDir, rootDir, files);
  return {
    tree,
    files,
    totalFiles: files.length,
  };
}

/**
 * Resolve which file should be initially displayed:
 * explicitFile -> root index.md -> root README.md -> single file anywhere -> null.
 */
export function resolveInitialFile(
  scan: ScanResult,
  explicitFile?: string | null,
): string | null {
  if (explicitFile) {
    return explicitFile;
  }

  const rootFiles = scan.tree.filter((node) => node.type === "file");
  const indexMatch = rootFiles.find(
    (node) => node.name.toLowerCase() === "index.md",
  );
  if (indexMatch) {
    return indexMatch.path;
  }

  const readmeMatch = rootFiles.find(
    (node) => node.name.toLowerCase() === "readme.md",
  );
  if (readmeMatch) {
    return readmeMatch.path;
  }

  if (scan.totalFiles === 1) {
    return scan.files[0] ?? null;
  }

  return null;
}
