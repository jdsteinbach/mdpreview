import { useCallback, useEffect, useState } from "react";
import { Button, createTheme, MantineProvider, Tooltip } from "@mantine/core";
import type {
  ConfigResponse,
  ThemeMode,
  TreeResponse,
} from "../shared/types.js";
import { EmptyState } from "./components/EmptyState.js";
import { MarkdownPreview } from "./components/MarkdownPreview.js";
import { SidebarDrawer } from "./components/SidebarDrawer.js";
import { formatEffectiveThemeLabel, toggleThemeMode } from "./utils/theme.js";
import styles from "./App.module.css";
import { FilesIcon } from "@phosphor-icons/react/dist/icons/Files";
import { MoonIcon } from "@phosphor-icons/react/dist/icons/Moon";
import { SunIcon } from "@phosphor-icons/react/dist/icons/Sun";

const mantineTheme = createTheme({
  fontFamily: "var(--font-sans)",
  fontFamilyMonospace: "var(--font-mono)",
});

function readFileParam(): string | null {
  const params = new URLSearchParams(window.location.search);
  const value = params.get("file");
  return value && value.trim() ? value : null;
}

function ThemeIcon({
  theme,
  osPrefersDark,
}: {
  theme: ThemeMode;
  osPrefersDark: boolean;
}): React.ReactNode {
  if (theme === "system") {
    return osPrefersDark ? <SunIcon /> : <MoonIcon />;
  }

  return theme === "dark" ? <SunIcon /> : <MoonIcon />;
}

export function App() {
  const [config, setConfig] = useState<ConfigResponse | null>(null);
  const [treeData, setTreeData] = useState<TreeResponse | null>(null);
  const [selectedFile, setSelectedFile] = useState<string | null>(() =>
    readFileParam(),
  );
  const [theme, setTheme] = useState<ThemeMode>("system");
  const [osPrefersDark, setOsPrefersDark] = useState<boolean>(
    () => window.matchMedia("(prefers-color-scheme: dark)").matches,
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const [configRes, treeRes] = await Promise.all([
          fetch("/api/config"),
          fetch("/api/tree"),
        ]);
        if (!configRes.ok || !treeRes.ok) {
          throw new Error("Failed to load workspace metadata");
        }

        const nextConfig = (await configRes.json()) as ConfigResponse;
        const nextTree = (await treeRes.json()) as TreeResponse;
        if (!active) return;

        setConfig(nextConfig);
        setTreeData(nextTree);
        setTheme(nextConfig.theme);

        const urlFile = readFileParam();
        const resolvedInitial = urlFile ?? nextConfig.initialFile;
        setSelectedFile(resolvedInitial);

        if (!urlFile && resolvedInitial) {
          const url = new URL(window.location.href);
          url.searchParams.set("file", resolvedInitial);
          window.history.replaceState({}, "", url);
        }
      } catch (err) {
        if (!active) return;
        setBootstrapError(
          err instanceof Error ? err.message : "Unable to connect to server",
        );
      }
    }

    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setSelectedFile(readFileParam() ?? config?.initialFile ?? null);
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, [config]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    setOsPrefersDark(media.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setOsPrefersDark(event.matches);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (!config?.hasCustomStylesheet) return;
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "/custom.css";
    link.dataset.mdpreviewCustomCss = "true";
    document.head.appendChild(link);
    return () => {
      link.remove();
    };
  }, [config?.hasCustomStylesheet]);

  useEffect(() => {
    if (selectedFile) {
      document.title = `${selectedFile} — mdpreview`;
    } else if (config?.rootName) {
      document.title = `${config.rootName} — mdpreview`;
    } else {
      document.title = "mdpreview";
    }
  }, [selectedFile, config?.rootName]);

  const handleSelectFile = useCallback((nextFile: string) => {
    setSelectedFile(nextFile);
    const url = new URL(window.location.href);
    url.searchParams.set("file", nextFile);
    window.history.pushState({}, "", url);
    window.scrollTo({ top: 0 });
  }, []);

  if (bootstrapError) {
    return (
      <main className={styles.centerMessage}>
        <p>{bootstrapError}</p>
      </main>
    );
  }

  if (!config || !treeData) {
    return (
      <main className={styles.centerMessage}>
        <p>Loading preview…</p>
      </main>
    );
  }

  const hasFiles = config.fileCount > 0;
  const mantineColorScheme =
    theme === "system" ? (osPrefersDark ? "dark" : "light") : theme;

  return (
    <MantineProvider
      theme={mantineTheme}
      forceColorScheme={mantineColorScheme}
    >
      <div className={styles.shell}>
        <header className={styles.header}>
          <div className={styles.headerLeft}>
            <span className={styles.brand}>mdpreview</span>
            <span className={styles.separator} aria-hidden="true">
              /
            </span>
            <span
              className={styles.currentPath}
              title={selectedFile ?? config.rootName}
            >
              {selectedFile ?? config.rootName}
            </span>
          </div>
          <div className={styles.headerActions}>
            <Tooltip
              label={`Theme: ${formatEffectiveThemeLabel(theme, osPrefersDark)}`}
              position="bottom"
            >
              <Button
                className={styles.headerButton}
                variant="default"
                size="compact-sm"
                onClick={() =>
                  setTheme((prev) => toggleThemeMode(prev, osPrefersDark))
                }
              >
                <ThemeIcon theme={theme} osPrefersDark={osPrefersDark} />
              </Button>
            </Tooltip>
            {hasFiles && (
              <Tooltip label="Browse files" position="bottom">
                <Button
                  className={`${styles.headerButton} ${styles.drawerToggle}`}
                  variant="default"
                  size="compact-sm"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open file navigation drawer"
                >
                  <FilesIcon />
                </Button>
              </Tooltip>
            )}
          </div>
        </header>

        <div className={styles.body}>
          <main className={styles.main}>
            {selectedFile ? (
              <MarkdownPreview
                filePath={selectedFile}
                onNavigate={handleSelectFile}
              />
            ) : (
              <EmptyState
                kind={hasFiles ? "choose-file" : "no-files"}
                rootName={config.rootName}
                onOpenDrawer={hasFiles ? () => setDrawerOpen(true) : undefined}
              />
            )}
          </main>

          {hasFiles && (
            <SidebarDrawer
              rootName={treeData.rootName}
              tree={treeData.tree}
              activeFile={selectedFile}
              open={drawerOpen}
              onOpenChange={setDrawerOpen}
              onSelectFile={handleSelectFile}
            />
          )}
        </div>
      </div>
    </MantineProvider>
  );
}
