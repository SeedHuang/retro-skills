// scan.d.mts —— 同目录 `scan.mjs` 的类型声明（脚本仍按 .mjs 运行、判据单源不变）。
// 只为 `src/` 侧 TS 提供 `walkFiles` 的形状：本文件不含任何运行时代码，node 不会加载 .d.mts。
export interface WalkFilesOptions {
  include?: RegExp
  includePath?: boolean
  skipDirs?: Set<string>
  skipDirPrefixes?: string[]
  skipNames?: Set<string> | string[]
  followSymlinks?: boolean
  relativePaths?: boolean
  maxDepth?: number
}

export declare function walkFiles(root: string, options?: WalkFilesOptions): string[]
