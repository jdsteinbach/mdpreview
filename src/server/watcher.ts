import fs from "node:fs";
import path from "node:path";

export type FileWatchEvent = "change" | "deleted";

/**
 * Watch a single target file by monitoring its parent directory so atomic saves
 * (temp file + rename used by editors like VS Code and vim) continue firing events.
 */
export function watchActiveFile(
  absFilePath: string,
  onEvent: (event: FileWatchEvent) => void,
): () => void {
  const dirPath = path.dirname(absFilePath);
  const targetName = path.basename(absFilePath);
  let timer: NodeJS.Timeout | undefined;
  let closed = false;

  const emitDebounced = () => {
    if (closed) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(async () => {
      if (closed) return;
      try {
        await fs.promises.stat(absFilePath);
        onEvent("change");
      } catch {
        onEvent("deleted");
      }
    }, 75);
  };

  let watcher: fs.FSWatcher | undefined;
  try {
    watcher = fs.watch(dirPath, (_eventType, filename) => {
      if (filename && filename.toString() !== targetName) {
        return;
      }
      emitDebounced();
    });
    watcher.on("error", () => {
      // Ignore transient watcher errors while closing or when dir disappears.
    });
  } catch {
    return () => {};
  }

  return () => {
    if (closed) return;
    closed = true;
    if (timer) clearTimeout(timer);
    watcher?.close();
  };
}
