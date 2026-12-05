import { Drawer } from "@mantine/core";
import type { TreeNode } from "../../shared/types.js";
import { FileTree } from "./FileTree.js";
import styles from "./SidebarDrawer.module.css";

interface SidebarDrawerProps {
  rootName: string;
  tree: TreeNode[];
  activeFile: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectFile: (filePath: string) => void;
}

export function SidebarDrawer({
  rootName,
  tree,
  activeFile,
  open,
  onOpenChange,
  onSelectFile,
}: SidebarDrawerProps) {
  const handleMobileSelect = (filePath: string) => {
    onSelectFile(filePath);
    onOpenChange(false);
  };

  return (
    <>
      <aside className={styles.desktopSidebar} aria-label="Markdown files">
        <div className={styles.sidebarHeader}>
          <span className={styles.sidebarTitle} title={rootName}>
            {rootName}
          </span>
        </div>
        <nav className={styles.treeScroll}>
          <FileTree
            nodes={tree}
            activeFile={activeFile}
            onSelectFile={onSelectFile}
          />
        </nav>
      </aside>

      <Drawer
        opened={open}
        onClose={() => onOpenChange(false)}
        position="right"
        size="min(85vw, 300px)"
        title={rootName}
        closeButtonProps={{ "aria-label": "Close file drawer" }}
        classNames={{
          overlay: styles.backdrop,
          content: styles.popup,
          header: styles.drawerHeader,
          title: styles.drawerTitle,
          close: styles.closeButton,
          body: styles.drawerBody,
        }}
      >
        <nav className={styles.treeScroll} aria-label="Markdown files">
          <FileTree
            nodes={tree}
            activeFile={activeFile}
            onSelectFile={handleMobileSelect}
          />
        </nav>
      </Drawer>
    </>
  );
}
