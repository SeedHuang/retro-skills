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
| ③@Task1 | Task 1：算子元数据 64/64 + 扫描器自证；产物零变化 | `node scripts/common/tools/operator-audit.mjs` 首行 `operators 64/64`；`tmp/hashes/task1-after.txt` vs `task0r-after.txt` changed=0 | 主 agent | 审计 | 待签 |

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

## 2 Task 1：算子元数据与算子扫描（对应 X0）

### 2.1 元数据（`src/docgen/models/shared/operators.ts`）

| 维度 | 实测 | 命令 |
|---|---|---|
| 算子总数 | 64 | `node scripts/common/tools/operator-audit.mjs` 首行 `operators 64/64` |
| `group` 分布 | judge 38 / render 9 / value 6 / process 7 / compose 4 | 同上 JSON 的 `rows[].group` |
| `primitive` 分布 | compare 9 / exist 11 / set 8 / enum 6 / count 3 / scope 1；range / order 空 | 同上 JSON 的 `rows[].primitive` |
| text 承载物 | noun 6 / logic 16 | 同上 JSON 的 `rows[].carries` |
| `jobSplit` | `notForbiddenCommand` / `dispatchReview` / `respondentBrief` / `setSubset` / `quoteInLine` 五条 | 同上 JSON 的 `rows[].jobSplit` |

### 2.2 扫描器（`scripts/common/tools/operator-audit.mjs`）

| 判据 | 实测 |
|---|---|
| 自证 | 首行 `operators 64/64`（`scanned === total`） |
| 判据枚举 | `ok` / `primitive-entry-missing` / `primitive-multi-job` / `primitive-shape-drift` / `logic-no-judge` / `missing-meta` / `group-invalid` |
| 当前红项 | `verdicts ok=44 red=20`（16 条无取值入口 + 4 条同类形状偏差；豁免与形状收敛在 Task 4 处置） |
| 检索 | `--search 写权限` → `matched 1` |
| 单测 | `node --test scripts/common/tools/operator-audit.test.mjs` → `pass 9 / fail 0` |
| 产物零变化 | `tmp/hashes/task1-after.txt` 与 `task0r-after.txt` 逐条比对 changed=0 |


