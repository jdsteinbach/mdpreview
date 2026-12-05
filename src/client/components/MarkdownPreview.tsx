import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@mantine/core";
import Markdown, { type Components } from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import remarkGfm from "remark-gfm";
import type { FileResponse } from "../../shared/types.js";
import { classifyLinkHref, resolveImageSrc } from "../utils/paths.js";
import styles from "./MarkdownPreview.module.css";

interface MarkdownPreviewProps {
  filePath: string;
  onNavigate: (nextFilePath: string) => void;
}

function CodeBlockPre({
  children,
  ...props
}: React.HTMLAttributes<HTMLPreElement>) {
  const preRef = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const text = preRef.current?.textContent ?? "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable in restricted contexts.
    }
  };

  return (
    <div className={styles.preWrapper}>
      <Button
        type="button"
        variant="default"
        size="compact-xs"
        className={styles.copyButton}
        onClick={() => void handleCopy()}
        aria-label="Copy code block"
      >
        {copied ? "Copied" : "Copy"}
      </Button>
      <pre ref={preRef} {...props}>
        {children}
      </pre>
    </div>
  );
}

export function MarkdownPreview({
  filePath,
  onNavigate,
}: MarkdownPreviewProps) {
  const [content, setContent] = useState<string>("");
  const [status, setStatus] = useState<
    "loading" | "ready" | "error" | "deleted"
  >("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");

  const loadFile = useCallback(
    async (targetPath: string, background = false) => {
      if (!background) {
        setStatus("loading");
        setErrorMessage("");
      }

      try {
        const response = await fetch(
          `/api/file?path=${encodeURIComponent(targetPath)}`,
        );
        if (!response.ok) {
          const body = (await response.json().catch(() => ({}))) as {
            error?: string;
          };
          setStatus("error");
          setErrorMessage(body.error ?? `Failed to load ${targetPath}`);
          return;
        }
        const data = (await response.json()) as FileResponse;
        setContent(data.content);
        setStatus("ready");
      } catch {
        setStatus("error");
        setErrorMessage(`Network error while loading ${targetPath}`);
      }
    },
    [],
  );

  useEffect(() => {
    void loadFile(filePath, false);

    const source = new EventSource(
      `/api/events?file=${encodeURIComponent(filePath)}`,
    );
    source.addEventListener("change", () => {
      void loadFile(filePath, true);
    });
    source.addEventListener("deleted", () => {
      setStatus("deleted");
    });

    return () => {
      source.close();
    };
  }, [filePath, loadFile]);

  const components: Components = {
    a({ href, children, ...props }) {
      const classified = classifyLinkHref(filePath, href);

      if (classified.kind === "markdown") {
        return (
          <a
            {...props}
            href={`?file=${encodeURIComponent(classified.path)}${classified.hash}`}
            onClick={(event) => {
              event.preventDefault();
              onNavigate(classified.path);
            }}
          >
            {children}
          </a>
        );
      }

      if (classified.kind === "asset") {
        return (
          <a {...props} href={classified.url} target="_blank" rel="noreferrer">
            {children}
          </a>
        );
      }

      if (classified.kind === "external") {
        return (
          <a {...props} href={classified.href} target="_blank" rel="noreferrer">
            {children}
          </a>
        );
      }

      return (
        <a {...props} href={classified.hash}>
          {children}
        </a>
      );
    },
    img({ src, alt, ...props }) {
      return (
        <img
          {...props}
          src={resolveImageSrc(filePath, src)}
          alt={alt ?? ""}
          loading="lazy"
        />
      );
    },
    pre(props) {
      return <CodeBlockPre {...props} />;
    },
  };

  if (status === "loading") {
    return <p className={styles.status}>Loading {filePath}…</p>;
  }

  if (status === "deleted") {
    return (
      <div className={styles.notice} role="status">
        <strong>File removed:</strong> <code>{filePath}</code> was deleted or
        moved on disk.
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className={styles.notice} role="alert">
        <strong>Unable to preview:</strong> {errorMessage}
      </div>
    );
  }

  return (
    <article className={`${styles.article} markdown-body`}>
      <Markdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
        components={components}
      >
        {content}
      </Markdown>
    </article>
  );
}
