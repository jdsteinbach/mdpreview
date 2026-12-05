import { describe, expect, test } from "vitest";
import { DEFAULT_PORT, parseCliArgs } from "../src/cli/args.js";

describe("parseCliArgs", () => {
  test("uses defaults when no arguments are passed", () => {
    expect(parseCliArgs([])).toEqual({
      target: ".",
      port: DEFAULT_PORT,
      open: true,
      theme: "system",
      stylesheet: null,
      help: false,
    });
  });

  test("parses target and all supported flags", () => {
    expect(
      parseCliArgs([
        "./docs",
        "-p",
        "3000",
        "--no-open",
        "--theme",
        "dark",
        "--stylesheet",
        "./custom.css",
        "-h",
      ]),
    ).toEqual({
      target: "./docs",
      port: 3000,
      open: false,
      theme: "dark",
      stylesheet: "./custom.css",
      help: true,
    });
  });

  test("rejects invalid port values", () => {
    expect(() => parseCliArgs(["--port", "99999"])).toThrow(/Invalid port/);
    expect(() => parseCliArgs(["--port", "abc"])).toThrow(/Invalid port/);
  });

  test("rejects invalid theme values", () => {
    expect(() => parseCliArgs(["--theme", "sepia"])).toThrow(/Invalid theme/);
  });

  test("rejects multiple positional arguments", () => {
    expect(() => parseCliArgs(["a", "b"])).toThrow(/at most one target/);
  });
});
