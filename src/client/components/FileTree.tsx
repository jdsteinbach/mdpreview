import { Button, Tree, useTree } from '@mantine/core'
import type { TreeNodeData } from '@mantine/core'
import { useMemo } from 'react'
import type { TreeNode } from '../../shared/types.js'
import styles from './FileTree.module.css'

interface FileTreeProps {
  nodes: TreeNode[]
  activeFile: string | null
  onSelectFile: (filePath: string) => void
}

function toTreeData(nodes: TreeNode[]): TreeNodeData[] {
  return nodes.map((node) => ({
    value: node.path,
    label: node.name,
    ...(node.type === 'directory'
      ? { children: toTreeData(node.children), hasChildren: true }
      : {}),
  }))
}

function getExpandedState(nodes: TreeNode[]): Record<string, boolean> {
  return Object.fromEntries(
    nodes.flatMap((node) =>
      node.type === 'directory'
        ? [[node.path, true], ...Object.entries(getExpandedState(node.children))]
        : [],
    ),
  )
}

export function FileTree({
  nodes,
  activeFile,
  onSelectFile,
}: FileTreeProps) {
  if (nodes.length === 0) {
    return <p className={styles.empty}>No markdown files found.</p>
  }

  return (
    <FileTreeContent
      nodes={nodes}
      activeFile={activeFile}
      onSelectFile={onSelectFile}
    />
  )
}

function FileTreeContent({
  nodes,
  activeFile,
  onSelectFile,
}: FileTreeProps) {
  const data = useMemo(() => toTreeData(nodes), [nodes])
  const tree = useTree({
    initialExpandedState: getExpandedState(nodes),
  })

  return (
    <Tree
      data={data}
      tree={tree}
      levelOffset={14}
      classNames={{
        root: styles.tree,
        node: styles.item,
        subtree: styles.subtree,
      }}
      renderNode={({ node, expanded, hasChildren, elementProps }) => {
        const isActive = activeFile === node.value
        const isDirectory = hasChildren

        return (
          <Button
            {...elementProps}
            type="button"
            variant="subtle"
            size="compact-sm"
            className={`${elementProps.className} ${styles.nodeButton} ${
              isDirectory ? styles.directory : ''
            } ${isActive ? styles.active : ''}`}
            leftSection={
              <span
                className={isDirectory ? styles.chevron : styles.fileDot}
                data-expanded={isDirectory ? expanded : undefined}
                aria-hidden="true"
              >
                {isDirectory ? '▸' : '•'}
              </span>
            }
            classNames={{ label: styles.label }}
            aria-current={isActive ? 'page' : undefined}
            title={node.value}
            onClick={(event) => {
              elementProps.onClick(event)
              if (!isDirectory) onSelectFile(node.value)
            }}
          >
            {node.label}
          </Button>
        )
      }}
    />
  )
}
