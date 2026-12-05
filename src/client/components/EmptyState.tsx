import { Button } from "@mantine/core";
import styles from "./EmptyState.module.css";

interface EmptyStateProps {
  kind: "choose-file" | "no-files";
  rootName: string;
  onOpenDrawer?: () => void;
}

export function EmptyState({ kind, rootName, onOpenDrawer }: EmptyStateProps) {
  if (kind === "no-files") {
    return (
      <section className={styles.container} aria-live="polite">
        <div className={styles.card}>
          <h1 className={styles.title}>No markdown files found</h1>
          <p className={styles.description}>
            No <code>.md</code> or <code>.markdown</code> files were found
            inside <code>{rootName}</code> or its subdirectories.
          </p>
          <p className={styles.hint}>
            Run <code>mdpreview</code> in a directory containing markdown files,
            or pass a specific file or folder path:
          </p>
          <pre className={styles.command}>
            <code>mdpreview ./docs</code>
          </pre>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.container} aria-live="polite">
      <div className={styles.card}>
        <h1 className={styles.title}>Choose a markdown file</h1>
        <p className={styles.description}>
          Select a document from the file tree to preview it here.
        </p>
        {onOpenDrawer && (
          <Button
            variant="default"
            size="sm"
            className={styles.drawerButton}
            onClick={onOpenDrawer}
          >
            Browse files
          </Button>
        )}
      </div>
    </section>
  );
}
