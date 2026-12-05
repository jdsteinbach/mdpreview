import { Group, Tree, useTree } from "@mantine/core";
import type { RenderTreeNodePayload, TreeNodeData } from "@mantine/core";
import { useMemo } from "react";
import type { TreeNode } from "../../shared/types.js";
import { FileIcon } from "@phosphor-icons/react/dist/icons/File";
import { FolderIcon } from "@phosphor-icons/react/dist/icons/Folder";
import { FolderOpenIcon } from "@phosphor-icons/react/dist/icons/FolderOpen";

interface FileTreeProps {
  nodes: TreeNode[];
  activeFile: string | null;
  onSelectFile: (filePath: string) => void;
}

function toTreeData(nodes: TreeNode[]): TreeNodeData[] {
  return nodes.map((node) => ({
    value: node.path,
    label: node.name,
    ...(node.type === "directory"
      ? { children: toTreeData(node.children), hasChildren: true }
      : {}),
  }));
}

function getFilePaths(nodes: TreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.type === "file" ? [node.path] : getFilePaths(node.children),
  );
}

function FileTreeLeaf({
  node,
  expanded,
  hasChildren,
  elementProps,
}: RenderTreeNodePayload) {
  return (
    <Group gap={6} {...elementProps}>
      {hasChildren ? (
        expanded ? (
          <FolderOpenIcon size={14} style={{ opacity: 0.75 }} />
        ) : (
          <FolderIcon size={14} style={{ opacity: 0.75 }} />
        )
      ) : (
        <FileIcon size={14} style={{ opacity: 0.75 }} />
      )}
      <span>{node.label}</span>
    </Group>
  );
}

export function FileTree({ nodes, activeFile, onSelectFile }: FileTreeProps) {
  if (nodes.length === 0) {
    return <p>No markdown files found.</p>;
  }

  return (
    <FileTreeContent
      nodes={nodes}
      activeFile={activeFile}
      onSelectFile={onSelectFile}
    />
  );
}

function FileTreeContent({ nodes, activeFile, onSelectFile }: FileTreeProps) {
  const data = useMemo(() => toTreeData(nodes), [nodes]);
  const filePaths = useMemo(() => new Set(getFilePaths(nodes)), [nodes]);
  const tree = useTree({
    selectedState: activeFile ? [activeFile] : [],
    onSelectedStateChange: (selectedValues) => {
      const selectedFile = selectedValues[0];
      if (selectedFile && filePaths.has(selectedFile)) {
        onSelectFile(selectedFile);
      }
    },
  });

  return (
    <Tree
      data={data}
      tree={tree}
      selectOnClick
      withLines
      renderNode={(payload) => <FileTreeLeaf {...payload} />}
    />
  );
}
