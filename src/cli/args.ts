import { parseArgs } from "node:util";
import type { ThemeMode } from "../shared/types.js";

export interface CliOptions {
  target: string;
  port: number;
  open: boolean;
  theme: ThemeMode;
  stylesheet: string | null;
  help: boolean;
}

export const DEFAULT_PORT = 4173;

export const HELP_TEXT = `Usage: mdpreview [target] [options]

Preview local markdown files in your browser with live reload.

Arguments:
  target                  Directory or markdown file to preview (default: .)

Options:
  -p, --port <number>     Preferred port (default: ${DEFAULT_PORT}; auto-increments if busy)
  --no-open               Do not automatically open the browser
  --theme <light|dark>    Force color theme (defaults to OS color mode)
  --stylesheet <path>     Path to a custom CSS file
  -h, --help              Show this help message
`;

/**
 * Parse CLI flags and positional target path.
 */
export function parseCliArgs(argv: string[]): CliOptions {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      port: { type: "string", short: "p" },
      "no-open": { type: "boolean", default: false },
      theme: { type: "string" },
      stylesheet: { type: "string" },
      help: { type: "boolean", short: "h", default: false },
    },
  });

  let port = DEFAULT_PORT;
  if (values.port !== undefined) {
    const parsed = Number(values.port);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 65535) {
      throw new Error(
        `Invalid port "${values.port}". Expected an integer between 1 and 65535.`,
      );
    }
    port = parsed;
  }

  let theme: ThemeMode = "system";
  if (values.theme !== undefined) {
    if (values.theme !== "light" && values.theme !== "dark") {
      throw new Error(
        `Invalid theme "${values.theme}". Expected "light" or "dark".`,
      );
    }
    theme = values.theme;
  }

  if (positionals.length > 1) {
    throw new Error(
      `Expected at most one target path, received ${positionals.length}.`,
    );
  }

  return {
    target: positionals[0] ?? ".",
    port,
    open: !values["no-open"],
    theme,
    stylesheet: values.stylesheet ?? null,
    help: Boolean(values.help),
  };
}
