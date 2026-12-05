import fs from "node:fs";
import path from "node:path";

const MARKDOWN_EXTENSIONS = new Set([".md", ".markdown"]);

const MIME_TYPES: Record<string, string> = {
  ".apng": "image/apng",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
  ".css": "text/css; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".markdown": "text/markdown; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".mp4": "video/mp4",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/**
 * Convert an OS-specific relative path to POSIX forward slashes.
 */
export function toPosixPath(filePath: string): string {
  return filePath.split(path.sep).join("/");
}

/**
 * Return true if the filename has a supported markdown extension.
 */
export function isMarkdownFile(fileName: string): boolean {
  return MARKDOWN_EXTENSIONS.has(path.extname(fileName).toLowerCase());
}

/**
 * Resolve a user-supplied relative path safely inside rootDir.
 * Returns null if the path is empty, invalid, or escapes rootDir via .. or symlinks.
 */
export function resolveSafePath(
  rootDir: string,
  requestedPath: string,
): string | null {
  if (!requestedPath || requestedPath.includes("\0")) {
    return null;
  }

  const normalizedInput = requestedPath.replace(/^\/+/, "");
  if (!normalizedInput) {
    return null;
  }

  let canonicalRoot: string;
  try {
    canonicalRoot = fs.realpathSync(rootDir);
  } catch {
    return null;
  }

  const candidate = path.resolve(canonicalRoot, normalizedInput);
  const relToRoot = path.relative(canonicalRoot, candidate);
  if (!relToRoot || relToRoot.startsWith("..") || path.isAbsolute(relToRoot)) {
    return null;
  }

  // Verify the resolved target (if it exists) does not escape via symlinks.
  if (fs.existsSync(candidate)) {
    try {
      const canonicalTarget = fs.realpathSync(candidate);
      const relCanonical = path.relative(canonicalRoot, canonicalTarget);
      if (relCanonical.startsWith("..") || path.isAbsolute(relCanonical)) {
        return null;
      }
      return canonicalTarget;
    } catch {
      return null;
    }
  }

  return candidate;
}

/**
 * Resolve a MIME type from a file extension for raw asset responses.
 */
export function getAssetMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  return MIME_TYPES[ext] ?? "application/octet-stream";
}
