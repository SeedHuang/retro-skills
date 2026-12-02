# gate-record：基础算子体系（Task 0～7）

> 实例路径：`docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`
> plan = `docs/superpowers/plans/2026-12-02-primitive-operator-system.md`（Task 0～Task 7）
> spec = `docs/superpowers/specs/2026-12-02-primitive-operator-system-design.md`
> 状态：Task 0 已完成（待签）；Task 1～7 待执行。

## 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | Task 0～7 plan 开工基线：工作树干净、`npm run check` 末行 `check 全部通过` | `git status --short` 空输出；`npm run check` | 主 agent | 用户 | 待签 |
| ② | Task 0：`boundaryText` 回滚；产物差异仅 9 席「边界」段；基线已重签 | `npm run agents:baseline:update` 首行 `update-baseline: 写入 18 席`；`tmp/hashes/task0r-before.txt` vs `task0r-after.txt` changed=9 | 主 agent | 审计 | 待签 |
| ③@Task0 | Task 0：全量门 + 五计数复位 | `npm run check` 末行 `check 全部通过`；`node scripts/common/checks/check-expressiveness.mjs` 五计数全 0 | 主 agent | 审计 | 待签 |

## 1 Task 0：回滚 `boundaryText`（对应 PRD Q1「删段」）

### 1.1 代码与数据改动

| 文件 | 改动 |
|---|---|
| `src/docgen/models/shared/operators.ts` | 删 `boundaryText` 登记项与 `PilotCtx.boundaryText`（算子 65 → 64） |
| `src/docgen/models/agents/render/sections.ts` | 删 `boundary()` 整个处理器与 `DEFAULT_BOUNDARY` import |
| `src/docgen/models/agents/render/index.ts` | 三个 `TYPE_SECTIONS` 去掉 `boundary` 段序（否则注册位悬空） |
| `src/docgen/builders/agents/components/patternRegistry.ts` | 删 `DEFAULT_BOUNDARY`（`boundaryBySeat` 派生保留） |
| `src/execution-matrix/check-agent.ts` | A6 只读形态改为只认「权限」，不再要求「边界」 |
| `data/docgen/models/agents/jsons/reviewer-{backend,frontend,interaction,ops,product,qa,reader,security,ui}/index.json` | 删 `sections.boundary`（9 席） |
| `data/docgen/models/agents/jsons/_shared.json` | 删 `vocab.sectionTitles.边界` |
| `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts` | 算子总数 65 → 64 |
| `src/docgen/models/agents/test/boundary-source.test.ts` | 删「边界正文 == DEFAULT_BOUNDARY」断言；无写席改判「卡面无边界节」 |
| `src/docgen/models/agents/test/c5-matrix.test.ts` | 删 `SECTIONS.boundary` 两条断言 |
| `src/execution-matrix/test/check-agent.test.ts` | A6 夹具改以「权限」为锚；围栏隔离反例改为围栏内伪 `## 权限` |

### 1.2 产物差异（哈希比对，`output/` 被 gitignore）

| 判据 | 实测 |
|---|---|
| 哈希文件份数 | `tmp/hashes/task0r-before.txt` 19 行 / `task0r-after.txt` 19 行 |
| 变化份数 | `changed=9`，恰为 `reviewer-{backend,frontend,interaction,ops,product,qa,reader,security,ui}.md` |
| 删段残留 | `Select-String -Path output/agents/*.md -Pattern '^## 边界$'` → 0 命中 |
| 边界句残留 | `你是只读评审角色` 在 `output/agents/*.md` → 0 命中 |
| 基线 | `npm run agents:baseline:update` → `update-baseline: 写入 18 席` |
| 索引 | `npm run index:write` → `index ok（3 个家族 / 85 条；已写入 …）` |
| 归属表 | `npm run attribution:write` → `attribution ok（23 份产物 / 1349 句；已写入 …）` |

### 1.3 基线变更说明

- 变更对象：9 席 agent 产物（`reviewer-*`）。
- 变更内容：删去 `## 边界` 段及其默认句（PRD Q1「删段」）；其余段逐字未动。
- 重签方式：`npm run agents:baseline:update`（18 席）；哈希前后对照见 §1.2。

