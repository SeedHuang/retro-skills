// 生成物布局单源（spec `2026-11-27-retro-skills-layering-design.md` §4.6）。
// docgen 只写 `<repo>/output/{agents,rules}`；这些文件不进 git（Q-1 = ignored），
// 由 `npm run agents:generate` / `npm run rules:generate` 重新产出，`scripts/check-all.mjs` 有生成前置门。
//
// 纪律：本文件只给路径；不读盘、不建目录。读取方（检查脚本 / 测试）从这里取路径，不再各写一份字面。
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** 仓库根 = 本文件所在目录的上一级（不依赖 scripts/，避免 src→scripts 反向依赖） */
export const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const ARTIFACTS_DIR_NAME = 'output';

/** `<root>/output` */
export const artifactsRoot = (root = REPO) => join(root, ARTIFACTS_DIR_NAME);

/** `<root>/output/agents` */
export const agentsDir = (root = REPO) => join(artifactsRoot(root), 'agents');

/** `<root>/output/rules` */
export const rulesDir = (root = REPO) => join(artifactsRoot(root), 'rules');

/** 仓内相对路径：`output/agents/<seat>.md` */
export const agentCardPath = (seat: string) => `${ARTIFACTS_DIR_NAME}/agents/${seat}.md`;

/** 仓内相对路径：`output/rules/<id>.md` */
export const ruleDocPath = (id: string) => `${ARTIFACTS_DIR_NAME}/rules/${id}.md`;
