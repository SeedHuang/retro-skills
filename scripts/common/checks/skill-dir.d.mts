// skill-dir.d.mts —— 同目录 `skill-dir.mjs` 的类型声明（脚本仍按 .mjs 运行、判据单源不变）。
// 只为 `src/` 侧 TS 测试提供 `listSkillDirs` 的形状：本文件不含任何运行时代码，node 不会加载 .d.mts。
export declare function listSkillDirs(parent: string): string[]
