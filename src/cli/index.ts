import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createAdaptorServer, type ServerType } from "@hono/node-server";
import openBrowser from "open";
import { createPreviewApp } from "../server/app.js";
import { isMarkdownFile } from "../server/paths.js";
import type { ThemeMode } from "../shared/types.js";
import { HELP_TEXT, parseCliArgs } from "./args.js";

export interface StartPreviewServerOptions {
  target?: string;
  port?: number;
  open?: boolean;
  theme?: ThemeMode;
  stylesheet?: string | null;
  clientDistDir?: string | null;
}

export interface RunningPreviewServer {
  url: string;
  port: number;
  rootDir: string;
  close: () => Promise<void>;
}

function resolveDefaultClientDistDir(): string | null {
  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(currentDir, "client"),
    path.resolve(currentDir, "../../dist/client"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, "index.html"))) {
      return candidate;
    }
  }
  return null;
}

function listenOnPort(
  server: ServerType,
  port: number,
  host: string,
): Promise<number> {
  return new Promise((resolve, reject) => {
    const onError = (err: NodeJS.ErrnoException) => {
      server.off("listening", onListening);
      reject(err);
    };
    const onListening = () => {
      server.off("error", onError);
      const addr = server.address();
      const boundPort = typeof addr === "object" && addr ? addr.port : port;
      resolve(boundPort);
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(port, host);
  });
}

async function listenWithFallback(
  server: ServerType,
  preferredPort: number,
  host: string,
): Promise<number> {
  const maxAttempts = 20;
  for (let offset = 0; offset < maxAttempts; offset++) {
    const candidatePort = preferredPort + offset;
    if (candidatePort > 65535) break;
    try {
      return await listenOnPort(server, candidatePort, host);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === "EADDRINUSE") {
        continue;
      }
      throw err;
    }
  }
  return listenOnPort(server, 0, host);
}

/**
 * Resolve target paths, bind the local HTTP server, and optionally open the browser.
 */
export async function startPreviewServer(
  options: StartPreviewServerOptions = {},
): Promise<RunningPreviewServer> {
  const resolvedTarget = path.resolve(options.target ?? ".");
  if (!fs.existsSync(resolvedTarget)) {
    throw new Error(`Target path does not exist: ${resolvedTarget}`);
  }

  const targetStat = fs.statSync(resolvedTarget);
  let rootDir = resolvedTarget;
  let explicitFile: string | null = null;

  if (targetStat.isFile()) {
    if (!isMarkdownFile(resolvedTarget)) {
      throw new Error(
        `Target file is not a markdown document: ${resolvedTarget}`,
      );
    }
    rootDir = path.dirname(resolvedTarget);
    explicitFile = path.basename(resolvedTarget);
  } else if (!targetStat.isDirectory()) {
    throw new Error(
      `Target path must be a directory or markdown file: ${resolvedTarget}`,
    );
  }

  let resolvedStylesheet: string | null = null;
  if (options.stylesheet) {
    resolvedStylesheet = path.resolve(options.stylesheet);
    if (
      !fs.existsSync(resolvedStylesheet) ||
      !fs.statSync(resolvedStylesheet).isFile()
    ) {
      throw new Error(`Stylesheet file not found: ${resolvedStylesheet}`);
    }
  }

  const clientDistDir =
    options.clientDistDir === undefined
      ? resolveDefaultClientDistDir()
      : options.clientDistDir;

  const { app, closeWatchers } = createPreviewApp({
    rootDir,
    explicitFile,
    theme: options.theme ?? "system",
    stylesheetPath: resolvedStylesheet,
    clientDistDir,
  });

  const server = createAdaptorServer({ fetch: app.fetch });
  const port = await listenWithFallback(
    server,
    options.port ?? 4173,
    "127.0.0.1",
  );
  const url = `http://127.0.0.1:${port}`;

  if (options.open ?? true) {
    await openBrowser(url);
  }

  return {
    url,
    port,
    rootDir,
    close: () =>
      new Promise((resolve, reject) => {
        closeWatchers();
        server.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      }),
  };
}

async function runCli(): Promise<void> {
  let options;
  try {
    options = parseCliArgs(process.argv.slice(2));
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}\n`);
    console.error(HELP_TEXT);
    process.exitCode = 1;
    return;
  }

  if (options.help) {
    console.log(HELP_TEXT);
    return;
  }

  try {
    const running = await startPreviewServer(options);
    console.log(`mdpreview serving ${running.rootDir}`);
    console.log(`Preview URL: ${running.url}`);
    console.log("Press Ctrl+C to stop.");

    const shutdown = async () => {
      await running.close();
      process.exit(0);
    };

    process.once("SIGINT", () => void shutdown());
    process.once("SIGTERM", () => void shutdown());
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Error: ${message}`);
    process.exitCode = 1;
  }
}

// Run CLI only when invoked as an entrypoint (either directly or via bin/mdpreview).
const invokedPath = process.argv[1] ? fs.realpathSync(process.argv[1]) : "";
const currentModulePath = fs.realpathSync(fileURLToPath(import.meta.url));
if (
  invokedPath === currentModulePath ||
  path.basename(invokedPath) === "mdpreview"
) {
  void runCli();
}
