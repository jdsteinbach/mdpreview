import type { ThemeMode } from "../../shared/types.js";

export type ResolvedTheme = "light" | "dark";

/**
 * Resolve the effective light/dark appearance from the stored ThemeMode and OS preference.
 */
export function resolveEffectiveTheme(
  theme: ThemeMode,
  osPrefersDark: boolean,
): ResolvedTheme {
  if (theme === "system") {
    return osPrefersDark ? "dark" : "light";
  }
  return theme;
}

/**
 * Toggle between system color mode and the opposite theme override.
 * If an explicit override already matches the OS theme, switch to the opposite override
 * so clicking always flips the visible Light/Dark state.
 */
export function toggleThemeMode(
  current: ThemeMode,
  osPrefersDark: boolean,
): ThemeMode {
  const osTheme: ResolvedTheme = osPrefersDark ? "dark" : "light";
  const oppositeTheme: ResolvedTheme = osPrefersDark ? "light" : "dark";

  if (current === "system" || current === osTheme) {
    return oppositeTheme;
  }
  return "system";
}

export function formatEffectiveThemeLabel(
  theme: ThemeMode,
  osPrefersDark: boolean,
): string {
  return resolveEffectiveTheme(theme, osPrefersDark) === "dark"
    ? "Dark"
    : "Light";
}
