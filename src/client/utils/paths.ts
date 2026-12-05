const EXTERNAL_SCHEME_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const MARKDOWN_EXT_RE = /\.(?:md|markdown)$/i;

/**
 * Normalize relative path segments ('.', '..') using POSIX rules.
 */
function normalizePosixSegments(rawPath: string): string | null {
  const parts = rawPath.split("/");
  const stack: string[] = [];

  for (const part of parts) {
    if (!part || part === ".") continue;
    if (part === "..") {
      if (stack.length === 0) return null;
      stack.pop();
      continue;
    }
    stack.push(part);
  }

  return stack.join("/");
}

/**
 * Resolve a relative path against the directory of currentFile.
 */
export function resolveRelativeToFile(
  currentFile: string,
  target: string,
): string | null {
  const cleanTarget = target.split("#")[0]?.split("?")[0] ?? "";
  if (!cleanTarget) return null;

  if (cleanTarget.startsWith("/")) {
    return normalizePosixSegments(cleanTarget.slice(1));
  }

  const slashIdx = currentFile.lastIndexOf("/");
  const baseDir = slashIdx >= 0 ? currentFile.slice(0, slashIdx) : "";
  const combined = baseDir ? `${baseDir}/${cleanTarget}` : cleanTarget;
  return normalizePosixSegments(combined);
}

/**
 * Classify a markdown link href as external, hash-only, internal markdown, or raw asset.
 */
export function classifyLinkHref(
  currentFile: string,
  href: string | undefined,
):
  | { kind: "external"; href: string }
  | { kind: "hash"; hash: string }
  | { kind: "markdown"; path: string; hash: string }
  | { kind: "asset"; url: string } {
  if (!href) {
    return { kind: "hash", hash: "" };
  }
  if (href.startsWith("#")) {
    return { kind: "hash", hash: href };
  }
  if (EXTERNAL_SCHEME_RE.test(href)) {
    return { kind: "external", href };
  }

  const hashIndex = href.indexOf("#");
  const hash = hashIndex >= 0 ? href.slice(hashIndex) : "";
  const resolved = resolveRelativeToFile(currentFile, href);

  if (resolved && MARKDOWN_EXT_RE.test(resolved)) {
    return { kind: "markdown", path: resolved, hash };
  }

  if (resolved) {
    return { kind: "asset", url: `/raw/${encodeURI(resolved)}` };
  }

  return { kind: "external", href };
}

/**
 * Resolve a markdown image src into either an external URL or /raw/<path>.
 */
export function resolveImageSrc(
  currentFile: string,
  src: string | undefined,
): string {
  if (!src) return "";
  if (EXTERNAL_SCHEME_RE.test(src) || src.startsWith("data:")) {
    return src;
  }
  const resolved = resolveRelativeToFile(currentFile, src);
  return resolved ? `/raw/${encodeURI(resolved)}` : src;
}
