# Task 14 验收记录（删除兼容层与最终验收）

- 执行批次：2026-11-28；分支 `feat/rule-agent-shared-infra`；基线提交 `32eee530`
- 适用范围：`d:\Seed\retro-skills` 工作树

## 1 Step 1：shim 门禁（删除前）

| 结论 | 出处 / 取数命令 |
|---|---|
| 删除前 5 个兼容层齐、无未登记 re-export | `node scripts/common/checks/check-legacy-paths.mjs --phase=shim` → `ok（scanned=298 … allowlist=[src/docgen/render/index.mjs, src/execution-matrix/markdown-rows.mjs, scripts/common/lib/json.mjs, scripts/common/lib/cli.mjs, src/docgen/builders/agents/atomicWrite.mjs] violations=0）` |

## 2 Step 2：删除兼容层

| 动作 | 明细 |
|---|---|
| 删 5 个 re-export 文件 | `src/docgen/render/index.mjs`、`src/execution-matrix/markdown-rows.mjs`、`scripts/common/lib/json.mjs`、`scripts/common/lib/cli.mjs`、`src/docgen/builders/agents/atomicWrite.mjs` |
| 改 import 规格 | 57 个文件改到包路径：`retro-skills-utils/markdown`、`…/markdown/rows`、`…/fs/json`、`…/cli/args`、`…/fs/atomic-write`（codemod 按「解析后的绝对路径 == 兼容层路径」匹配，只改规格不改其它） |
| 清单清空 | `check-legacy-paths.mjs` 的 `SHIMS = []`（清空是契约的一部分：再冒出 re-export 会被判「未登记的兼容层」） |
| 连带修正 2 处 | `check-plan.test.mjs:608` 的静态断言改为断言包路径；4 处过时注释改为指向 `retro-skills-utils/markdown/rows` |

验证：

| 结论 | 取数命令 |
|---|---|
| 全仓绿：`# tests 1582` / `# fail 0` / `check 全部通过` | `npm run check` |
| 兼容层清零：shim 文件不存在，`scripts-layout` 从 117 → **115** 个文件（差 2 = `scripts/common/lib/{json,cli}.mjs`） | `Test-Path src\docgen\render\index.mjs` → `False`；`node scripts/common/checks/check-scripts-layout.mjs` |
| `export * from 'retro-skills-utils` 字面命中 1 处，是检查器自身的判据字符串 | `Select-String -Path scripts,src\*.mjs -Pattern "export \* from 'retro-skills-utils"` → `scripts\common\checks\check-legacy-paths.mjs:71` |

## 3 Step 3：npm 版本切换（已完成，2026-11-28）

发布件：`@seedhuang/retro-skills-utils@0.1.0`（公开，registry 与 `npm pack` 均可取，74 文件 / 21.8 KB，所需子路径 `markdown`、`markdown/rows`、`fs/json`、`fs/atomic-write`、`cli/args` 的 `dist/*.js|d.ts` 都在包内）。

| 动作 | 明细 |
|---|---|
| 依赖声明 | `"retro-skills-utils": "file:../retro-skills-utils"` → `"@seedhuang/retro-skills-utils": "^0.1.0"`；`npm install` 后 `node_modules/@seedhuang/retro-skills-utils/dist/index.js` 存在，旧 `node_modules/retro-skills-utils` 已移除 |
| import 规格 | 65 个文件由 `retro-skills-utils/…` 改为 `@seedhuang/retro-skills-utils/…`（含 `check-legacy-paths` 的 re-export 识别串与 `cli-gate.test.mjs` 的副本仓路径） |

切换中暴露并修掉的 2 处问题：

1. **正则被包名的 `/` 截断**：`check-plan.test.mjs:608` 的断言 `/from 'retro-skills-utils\/…'/` 机器改名后 `/` 未转义，直接 `SyntaxError: Invalid regular expression flags`（整个测试文件失败，用例数从 1584 掉到 1524）。已改为 `\/` 转义。
2. **消费方用了库不存在的回调名**：`wrap-answer.mjs:192` 传 `parseFlags(argv, { onUnknown })`，而库的签名是 `{ booleanFlags, repeatable, onFlag }`——`onUnknown` 从未被调用，`--conclusion` 红线靠的是「未知旗标若无人回调就当普通旗标」的旧行为。切到发布版后 `TC-M3-07` 变红（报 `必须给 --elements` 而不是 `未知参数`）。已改为 `onFlag`。

验证：`npm run check` → `# tests 1584` / `# fail 0` / `check 全部通过`；定向 3 个受影响文件 `ℹ tests 98 / pass 98 / fail 0`（`check-plan.test` + `wrap-answer.test` + `cli-gate.test`）。

## 4 Step 4：最终验收

| 项 | 结果 | 取数命令 |
|---|---|---|
| `npm run check` | **绿** | 见 §2 |
| `npm test` | **红：脚本不存在**。本仓没有 `test` script，测试由 `npm run check` 内部的 `node --test '**/*.test.mjs'` 承担 | `npm test` → `npm error Missing script: "test"` |
| `scs list --json` | **绿**（exit 0，首行 `[`，分组含 check/common/eval/ledger/measure） | `scs list --json` |
| `aas sync` | **绿**：exit 0，`→ 全部一致，无需改动（各目标见上，合计已就位 34 个）。` | `aas sync` |

## 5 与计划的偏离（登记，不假装按原文执行）

| 项 | 计划原文 | 实际 | 原因 |
|---|---|---|---|
| 删除节奏 | 「每删一个跑 `npm run check`」（`plans:735`） | 5 个一次删完，跑 1 次 check | 57 个消费方同时切到包路径，任何「只删一个」的中间态都会因剩余引用而必然红，逐次 check 得不到有效信号 |
| `npm test` | 最终验收命令之一（`plans:743`） | 该脚本不存在 | 本仓测试入口是 `npm run check`（内含 `node --test`），计划写的命令与 `package.json` 不符 |
| TC-057 口径 | `rg "export \* from 'retro-skills-utils" tools scripts skills` 0 命中（spec:386） | 字面 1 命中，为检查器自身判据字符串（被 `SELF` 排除） | 自指；按 `check-legacy-paths` 的口径为 0 |

## 6 追加清扫：13 处 `'output'` 硬编码（2026-11-28 批次）

来源：S6 回滚演练暴露「rule 侧路径未走 `src/layout.mjs` 单源」。清扫后生产代码里不再有 `'output'` 字面：

| 文件 | 原写法 | 改后 |
|---|---|---|
| `rule-baseline.mjs` | `listSha(join(REPO,'output','rules'))` | `listSha(rulesDir(REPO))` |
| `rule-audit-lite.mjs` | `join(ROOT,'output','rules')`；`` `output/rules/${f}` `` | `rulesDir(ROOT)`；`ruleDocPath(f)` |
| `rule-questions.mjs` | `join(ROOT,'output','rules',…)` | `join(rulesDir(ROOT),…)` |
| `rule-run.mjs` | `join(REPO,'output','rules',…)` | `join(rulesDir(REPO),…)` |
| `wrap-answer.mjs` | `join(root,'output','rules',…)` | `join(rulesDir(root),…)` |
| `rule-exec.mjs` | `join(root,'output','rules',…)` | `join(rulesDir(root),…)` |
| `rule-report.mjs`（5 处） | `join(root,'output','rules',…)`；提示文案 `rules/${rule}.md` | `join(rulesDir(root),…)`；`ruleDocPath(rule)` |
| `rule-eval-status.mjs` | `listNames(join(root,'output','rules'))` | `listNames(rulesDir(root))` |
| `rule-eval-state.mjs`（2 处） | `join(root, ARTIFACTS_DIR_NAME,'rules',…)`；`` `output/rules/${rule}.md` `` | `join(rulesDir(root),…)`；`ruleDocPath(rule)` |

验证：

| 结论 | 取数命令 |
|---|---|
| 生产代码 0 残留（`scripts/` 下非测试文件） | `rg -n "'output'" scripts -g '*.mjs' -g '!*.test.mjs'` → 仅 `rule-clean.mjs` 的说明性注释 |
| 全仓绿：`# tests 1582` / `# fail 0` / `check 全部通过`；`rule-audit-lite ok` | `npm run check` |
| 状态探针仍能定位规则（marker 路径与正文 sha 对齐） | `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion` → `marker: present=true … matches=true` |

保留未改：`scripts/rule-eval/**/*.test.mjs` 夹具里的 `'output'` 字面——它们是断言对象，布局漂移时应当红，改掉反而失去探针作用。
