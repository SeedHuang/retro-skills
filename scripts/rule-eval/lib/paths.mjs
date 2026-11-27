// rule 评测数据目录单源：jsons 根 / rule 目录 / 四个产物目录 / 活动轮指针。
// 为什么要有这一份：`'tools','docgen','models','rules','jsons'` 字面量在 12 个生产文件里出现 21 次，
// 活动轮指针路径另有 6 处各写一遍；搬目录或改层级时只能靠全仓搜字符串。
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { REPO as REPO_IMPORT } from '../../common/lib/repo-root.mjs'

/** 仓库根：单源见 scripts/common/lib/repo-root.mjs */
export const REPO = REPO_IMPORT

export const rulesJsonsDir = (root = REPO) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons')

/** <root>/tools/docgen/models/rules/jsons/<rule> */
export const ruleDataDir = (rule, root = REPO) => join(rulesJsonsDir(root), rule)

/** 理解度产物目录：<rule>/understanding */
export const understandingDir = (rule, root = REPO) => join(ruleDataDir(rule, root), 'understanding')

/** 执行度产物目录：<rule>/execution */
export const executionDir = (rule, root = REPO) => join(ruleDataDir(rule, root), 'execution')

/** 活动轮指针：<rule>/execution/eval-run.json（roundId = 其 reportDir 的 basename） */
export const evalRunPointer = (rule, root = REPO) => join(executionDir(rule, root), 'eval-run.json')
