import { describe, expect, test } from "vitest";
import {
  formatEffectiveThemeLabel,
  resolveEffectiveTheme,
  toggleThemeMode,
} from "../src/client/utils/theme.js";

describe("theme helpers", () => {
  test("resolves effective theme from system and overrides", () => {
    expect(resolveEffectiveTheme("system", true)).toBe("dark");
    expect(resolveEffectiveTheme("system", false)).toBe("light");
    expect(resolveEffectiveTheme("light", true)).toBe("light");
    expect(resolveEffectiveTheme("dark", false)).toBe("dark");
  });

  test("flips between system and opposite of OS color scheme", () => {
    expect(toggleThemeMode("system", true)).toBe("light");
    expect(toggleThemeMode("light", true)).toBe("system");

    expect(toggleThemeMode("system", false)).toBe("dark");
    expect(toggleThemeMode("dark", false)).toBe("system");

    // Explicit CLI override matching OS still flips cleanly on click
    expect(toggleThemeMode("dark", true)).toBe("light");
    expect(toggleThemeMode("light", false)).toBe("dark");
  });

  test("formats only Light or Dark labels", () => {
    expect(formatEffectiveThemeLabel("system", false)).toBe("Light");
    expect(formatEffectiveThemeLabel("system", true)).toBe("Dark");
    expect(formatEffectiveThemeLabel("light", true)).toBe("Light");
    expect(formatEffectiveThemeLabel("dark", false)).toBe("Dark");
  });
});
