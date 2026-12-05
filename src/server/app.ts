import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import type {
  ConfigResponse,
  FileResponse,
  ThemeMode,
  TreeResponse,
} from "../shared/types.js";
import { getAssetMimeType, isMarkdownFile, resolveSafePath } from "./paths.js";
import { resolveInitialFile, scanMarkdownTree } from "./scanner.js";
import { watchActiveFile } from "./watcher.js";

export interface CreateAppOptions {
  rootDir: string;
  explicitFile?: string | null;
  theme?: ThemeMode;
  stylesheetPath?: string | null;
  clientDistDir?: string | null;
}

export interface PreviewAppHandle {
  app: Hono;
  closeWatchers: () => void;
}

/**
 * Create the Hono application serving API endpoints, SSE file watching,
 * local markdown assets, optional custom CSS, and the prebuilt React client.
 */
export function createPreviewApp(options: CreateAppOptions): PreviewAppHandle {
  const {
    rootDir,
    explicitFile = null,
    theme = "system",
    stylesheetPath = null,
    clientDistDir = null,
  } = options;

  const app = new Hono();
  const rootName = path.basename(path.resolve(rootDir)) || rootDir;
  const activeWatchers = new Set<() => void>();

  app.get("/api/config", async (c) => {
    const scan = await scanMarkdownTree(rootDir);
    const initialFile = resolveInitialFile(scan, explicitFile);
    const body: ConfigResponse = {
      rootName,
      initialFile,
      fileCount: scan.totalFiles,
      theme,
      hasCustomStylesheet: Boolean(stylesheetPath),
    };
    return c.json(body);
  });

  app.get("/api/tree", async (c) => {
    const scan = await scanMarkdownTree(rootDir);
    const body: TreeResponse = {
      rootName,
      totalFiles: scan.totalFiles,
      tree: scan.tree,
    };
    return c.json(body);
  });

  app.get("/api/file", async (c) => {
    const requestedPath = c.req.query("path") ?? "";
    const absPath = resolveSafePath(rootDir, requestedPath);
    if (!absPath || !isMarkdownFile(absPath)) {
      return c.json({ error: "Invalid or forbidden markdown path" }, 403);
    }

    try {
      const stat = await fsp.stat(absPath);
      if (!stat.isFile()) {
        return c.json({ error: "File not found" }, 404);
      }
      const content = await fsp.readFile(absPath, "utf8");
      const body: FileResponse = {
        path: requestedPath.replace(/^\/+/, ""),
        content,
        mtimeMs: stat.mtimeMs,
      };
      return c.json(body);
    } catch {
      return c.json({ error: "File not found" }, 404);
    }
  });

  app.get("/api/events", async (c) => {
    const requestedPath = c.req.query("file") ?? "";
    const absPath = resolveSafePath(rootDir, requestedPath);
    if (!absPath || !isMarkdownFile(absPath)) {
      return c.json({ error: "Invalid or forbidden markdown path" }, 403);
    }

    return streamSSE(c, async (stream) => {
      let finished = false;
      let stopWatching = () => {};
      let resolveDone: (() => void) | undefined;

      const cleanup = () => {
        if (finished) return;
        finished = true;
        stopWatching();
        activeWatchers.delete(cleanup);
        resolveDone?.();
      };

      activeWatchers.add(cleanup);
      stream.onAbort(cleanup);

      await stream.writeSSE({
        event: "connected",
        data: JSON.stringify({ path: requestedPath }),
      });

      stopWatching = watchActiveFile(absPath, (eventType) => {
        if (finished) return;
        void stream
          .writeSSE({
            event: eventType,
            data: JSON.stringify({ path: requestedPath, ts: Date.now() }),
          })
          .catch(cleanup);
      });

      await new Promise<void>((resolve) => {
        resolveDone = resolve;
      });
    });
  });

  app.get("/raw/*", async (c) => {
    const rawWildcard = c.req.path.slice("/raw/".length);
    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(rawWildcard);
    } catch {
      return c.text("Bad path encoding", 400);
    }

    const absPath = resolveSafePath(rootDir, decodedPath);
    if (!absPath) {
      return c.text("Forbidden", 403);
    }

    try {
      const stat = await fsp.stat(absPath);
      if (!stat.isFile()) {
        return c.text("Not found", 404);
      }
      const data = await fsp.readFile(absPath);
      return c.body(data, 200, {
        "Content-Type": getAssetMimeType(absPath),
        "Cache-Control": "no-cache",
      });
    } catch {
      return c.text("Not found", 404);
    }
  });

  app.get("/custom.css", async (c) => {
    if (!stylesheetPath) {
      return c.text("Not configured", 404);
    }

    try {
      const css = await fsp.readFile(stylesheetPath, "utf8");
      return c.body(css, 200, {
        "Content-Type": "text/css; charset=utf-8",
        "Cache-Control": "no-store",
      });
    } catch {
      return c.text("Stylesheet not found", 404);
    }
  });

  if (clientDistDir && fs.existsSync(clientDistDir)) {
    app.use("/*", serveStatic({ root: clientDistDir }));
    app.get(
      "/*",
      serveStatic({ path: path.join(clientDistDir, "index.html") }),
    );
  }

  return {
    app,
    closeWatchers: () => {
      for (const cleanup of [...activeWatchers]) {
        cleanup();
      }
    },
  };
}
