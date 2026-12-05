export type ThemeMode = "system" | "light" | "dark";

export interface TreeFileNode {
  type: "file";
  name: string;
  path: string;
}

export interface TreeDirectoryNode {
  type: "directory";
  name: string;
  path: string;
  children: TreeNode[];
}

export type TreeNode = TreeFileNode | TreeDirectoryNode;

export interface ConfigResponse {
  rootName: string;
  initialFile: string | null;
  fileCount: number;
  theme: ThemeMode;
  hasCustomStylesheet: boolean;
}

export interface TreeResponse {
  rootName: string;
  totalFiles: number;
  tree: TreeNode[];
}

export interface FileResponse {
  path: string;
  content: string;
  mtimeMs: number;
}
