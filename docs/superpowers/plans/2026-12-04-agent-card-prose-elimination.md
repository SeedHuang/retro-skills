# agent 卡「0 散文」收口：实施计划

> **For agentic workers:** 按任务顺序执行，每步用 `- [ ]` 跟踪；每批一个 commit，不跨批；不 push、不建远程分支。
> **Goal:** 把 18 席卡面的散文句收口为「结构字段 + 固定句式算子」，并用可机判的门拦住恒绿 / 恒红 / 漏检 / 误伤。
> **Spec:** `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-design.md`
> **Testcase:** `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md`（44 条）
> **PRD:** `docs/prd/20261203221650-agent-card-prose-elimination.md`

## 全局约束

- 每批一个 commit；改文案批单独提交并在 `gate-record` 逐句对照。
- `POLICY_PROSE` 基线 = T0 首次 `--report` 实测，写进 `gate-record`；之后每批记「本批目标 / 上批实际」。
- 零 diff 批的判据 = 19 份产物哈希全等；改文案批 = 逐句 before/after + 重签基线。
- 验证命令固定四件：`npm run typecheck`、`node scripts/common/checks/prose-scan.mjs --report`、19 份哈希比对、`npm run check`。
- 哈希比对写法（PowerShell 5）：`Get-ChildItem output/agents,output/rules -Filter *.md | Get-FileHash -Algorithm SHA256 > tmp/hashes/<批>-after.txt`，再与 `-before.txt` 做 `Compare-Object`，输出为空才算零 diff。
- 幂等与性能：连续两次 `prose-scan --report` 的输出用 `Compare-Object` 比对须为空；`npm run check` 墙钟与批前相比增幅 ≤10%（`Measure-Command` 各取 3 次取中位数）。
- `npm run agents:baseline:update -- --seat <席>`（必须带 `--`；`src/docgen/models/agents/scripts/update-baseline.ts:3` 只认 `--seat` 或 `--all`），不得跑 `--all`。
- 台账目录（本任务）：`docs/devworkflows/20261204064716-agent-card-prose-elimination/gate-record.md`（T0 建目录）。
- 上游 PRD §11 第 1/2/3 条未签前，T3 不得开工；开工前先跑签字检查（见 T3）。

## T0 扫描器与基线（前置；产物零 diff）

**Files:** `scripts/common/checks/prose-scan.mjs`（新）、`scripts/common/checks/prose-scan.test.mjs`（新）、`scripts/common/checks/check-expressiveness.mjs`（合并 `scan()`）、`docs/superpowers/plans/current.json`

- [x] Step 1 写 `scan(opts)`：七码（`POLICY_PROSE` / `TEXT_PASSTHROUGH` / `NO_CARRIER` / `DERIVABLE_FIELD` / `SECTION_PROSE` / `LEGACY_SECTION` / `DEAD_SECTION_TREE`），按 spec §11.2 的取数面与判红条件。
- [x] Step 2 写 CLI 与退出码：`--report` 无 red → 0；失能（0 产物/0 句/0 树/`TEXT_OPS` 空）→ 1；用法错 / 路径穿越 / `--facts` 缺键 → 2；`--check` 有 red → 1。
- [x] Step 3 实现 `stripComments()`（保留字符串/模板串），`SECTION_PROSE` 只扫五段、迁移前 `warn`。
- [x] Step 4 接门：在 `check-expressiveness.mjs` 的 `run()` 里合并 `scan().findings`（唯一合并点，与 spec §11.1 一致）；`check-all.mjs` 不新增调用，沿用其既有对 `check-expressiveness` 的调用；独立 CLI 仍保留供 `--report` 取基线。
- [x] Step 4b 登记计划（2026-12-04 立档时已提前完成）：已写入 `docs/superpowers/plans/current.json`（`status: 进行中`）；台账目录在 T0 开工时建 `docs/devworkflows/20261204064716-agent-card-prose-elimination/`。
- [x] Step 5 跑首次基线：`node scripts/common/checks/prose-scan.mjs --report`，把七码读数写进 `gate-record`（`POLICY_PROSE` 即为基线）。
- [x] Step 6 单测 10 条：空目录退出 1、缺键 `--facts` 退出 2、`fallback` 只认 true、嵌套 `forms` 命中、`verbs` 豁免、`TEXT_OPS` 空集失能、合法标题不红、幂等两次输出相同、**独立 CLI 与 `check-expressiveness` 合并入口的四/七码计数逐一相等**（TC-015）、`--root` 路径穿越退出 2。
- [x] Step 7 Commit：`feat(checks): add prose-scan with seven gate codes`

**验收：** `--report` 输出七码且退出 0；`--root <空目录>` 退出 1；`--facts` 缺键退出 2；19 份哈希与批前一致。

## T1 政策层结构化（改文案批）

**Files:** `src/docgen/builders/agents/policy/facts.ts`（新）、`policy/definitions/{writeScopes,seats,boundaryRules,commands,paths,artifacts}.ts`、`src/docgen/models/shared/operators.ts`、`data/docgen/registry/operator-cases.json`

- [x] Step 1 `facts.ts` 导出 `POLICY_FACTS` 六组（只读、不渲染）。
- [x] Step 2 `writeScopes`：`label`/`location` → 结构化 + ≤12 字标签；`hostRule` → `{ artifact, owner, mode }`。
- [x] Step 3 `seats.clause` → `SeatClause` 枚举（含 `observe` / `none`，覆盖 `detective-observer` 与 `__default__`）。
- [x] Step 4 `boundaryRules`：删 `form`/`forms`，`escalation.obligations` 保留 `actor`/`when`；`commands.purpose` → 短标签；`paths.reason`/`artifacts.note` → 短标签。
- [x] Step 5 新增出句算子：`writeOwnerRule` / `fixedProhibition` / `detectionBlindText` / `writeForbid` / `writeFallback`（args 结构化、无 `args.text`），各补 ≥3 案例并跑 `npm run ops:freeze`；`kind==='judge'` 的必须声明 `accepts`。**A2 未裁决前**（text 算子不强制 `accepts`）：TC-020/021 的 text 分支记「待裁决」，不计通过；裁决入口写进 `gate-record`。
- [x] Step 6 `renderBoundary.ts:168/183` 两句改算子参数；验收 `rg -c "本席未授任何命令|兜底：凡" src/docgen/builders/agents/components/renderBoundary.ts` = 0。
- [x] Step 7 记账 → `npm run agents:baseline:update -- --seat <改动席>` → `npm run check` → Commit：`refactor(policy): structure prose fields`

**验收（可跑）：** `node scripts/common/checks/prose-scan.mjs --report` 的 `POLICY_PROSE` 低于 T0 基线且不回升；`rg -c "本席未授任何命令|兜底：凡" src/docgen/builders/agents/components/renderBoundary.ts` = 0；`SECTION_PROSE` 仍 `warn`；基线变动份数 = 本批改动席数（`git status --short data/docgen/models/agents/jsons | rg "_baseline.json"` 计数比对）。

## T2 边界规则结构化 + `permissions` / `ban` 迁移

**Depends:** T1

- [x] Step 1 判定表：`permissions` 三块（档位事实 / 写文件行 / 跑命令行）与 `ban` 四组逐句填「结构字段 / 算子 / 结论」。
- [x] Step 2 写 `sections.permissions` 树（`bold` + `bullets`，`**` 只由布局给）与 `sections.ban` 树（policy 9 席）。
- [x] Step 3 删段函数拼句：`renderAuthority` / `renderBan` 退场；`statementTextBan` 不再落树。
- [x] Step 4 哈希比对 + 逐句对照入 `gate-record` → `npm run agents:baseline:update -- --seat <改动席>` → `npm run check` → Commit：`refactor(render): migrate permissions and ban to node trees`

**验收（可跑）：** `node scripts/common/checks/prose-scan.mjs --report` 的 `LEGACY_SECTION` 在 `permissions`/`ban` 两段为 0；`TEXT_PASSTHROUGH` 低于上批；`Get-ChildItem output/agents,output/rules -Filter *.md | Get-FileHash` 与批前 `Compare-Object` 的差异逐行记入 `gate-record`；基线变动份数 = 9 个 policy 席。

## T3 `duty` / `conflict` 迁移（前置：上游签字）

**Depends:** T2；上游 PRD §11 第 1/2/3 条签字

- [x] Step 0 签字检查（逐条，缺一停工）：`rg "§11 第 1" <gate-record>`、`rg "§11 第 2"`、`rg "§11 第 3"` 三条**全部命中**才放行；任一缺 → 本任务停工并把未决写进 `docs/after/`。同时核 `rg -c '"dimension":' data/docgen/models/agents/jsons/*/index.json` = 11 且 `perspective` = 0（TC-044）。
- [x] Step 1 判定表：`duty` 三句 → `seatDescription` / `capabilityAction` / `dutyConstraint`；`conflict` 两类 → `conflictPriority` / `conflictCase`。
- [x] Step 2 写 `sections.duty`（`section` + 3 `para`；**每个 `para` 只放算子调用**，不得写字面量整句，对齐 TC-030）与 `sections.conflict`（`section` + `bullets`）。
- [x] Step 3 删 `statementTextSequence` 在 `duty`/`conflict` 的调用；`TEXT_PASSTHROUGH` 相应下降。
- [x] Step 4 哈希 + 逐句对照 + `npm run agents:baseline:update -- --seat <改动席>` + `npm run check` + Commit：`refactor(render): migrate duty and conflict`

**验收（可跑）：** `node scripts/common/checks/prose-scan.mjs --report` 的 `LEGACY_SECTION` 在 `duty`/`conflict` 为 0；`node -e` 遍历 `sections.duty`：`para.children` 只允许算子节点，出现字符串节点即红（TC-030 替代判据）；`capabilityAction` 的六槽来源与上游 §6.4 一致；基线变动份数 = 改动席数。

## T4 `must` 迁移

**Depends:** T3

- [x] Step 1 判定表：时机行 / `globalRules`（每条须带 `criterion`）/ 判定写回 / 编号项。
- [x] Step 2 写 `sections.must`（`section` + 时机行 + `bullets`）。
- [x] Step 3 `globalRules` 两条补 `criterion`（与 `_shared.json` 已有 12 处键对齐）；`statementTextGlobalRule` 退场。
- [x] Step 4 哈希 + 对照 + `npm run agents:baseline:update -- --seat <改动席>` + check + Commit：`refactor(render): migrate must`

**验收（可跑）：** `node scripts/common/checks/prose-scan.mjs --report` 的 `LEGACY_SECTION` 在 `must` 为 0；`node -e` 断言 `globalRules[*].criterion` 键数 = `globalRules.length`；`TEXT_PASSTHROUGH` 低于上批；基线变动份数 = 改动席数。

## T5 收口（切红 + 清理）

**Depends:** T4

- [x] Step 1 `SECTION_PROSE` 切 `red`；`POLICY_PROSE` / `TEXT_PASSTHROUGH` / `NO_CARRIER` / `DERIVABLE_FIELD` 切 `--check` 阻断（在 `check-expressiveness.mjs` 合并点生效，`check-all.mjs` 不另加调用）。
- [x] Step 2 删 `boundary.kind`：3 处 gating 改 `writesOf(M)`（`sections.ts:603/618/629`）；`writes` 提为 `verify/writes.ts` 单源（同批删 `checks.ts:510-511` 局部与 `boundary-source.test.ts:40-44` 第三份），保留 `WRITE_TIER_MISMATCH` footprint 明细；**同批改 7 处测试断言**：`boundary-source.test.ts:52/67/75/82`、`render-sections.test.ts:65`、`command-single-source.test.ts:17`、`boundary-write-policy.test.ts:21`。
- [x] Step 3 删 9 棵非 policy 席的 `sections.escalation`（`DEAD_SECTION_TREE` → 0）。
- [x] Step 4 建 `output/registry/operator-audit.json`（算子清单视图，字段最小化）。
- [x] Step 5 红/绿各一次：注入一条长句确认 `--check` 退出 1；复原后退出 0。
- [x] Step 6 Commit：`feat(gate): block on prose findings at exit`

**验收：** 七码在真实数据上全 0（`DEAD_SECTION_TREE` 若保留则 0）；`--check` exit 0；`npm run check` 末行通过。

## T6 终验与回滚演练

- [ ] Step 1 19 份哈希与阶段起点一致（无未声明 diff）。
- [ ] Step 2 回滚演练（分批性质不同，分别演）：①T0（只加扫描器，不阻断）revert 后 `npm run check` 仍通过；②T5（门 + `boundary.kind` 删除 + 死树删除同批）revert 后 `npm run check` 仍通过且产物回到批前哈希；③T1–T4 是增量数据批且门未切红，任一批 revert 后 `npm run check` 仍通过，但 `POLICY_PROSE`/`TEXT_PASSTHROUGH` 计数回升属预期，须在初始基线内。
- [ ] Step 3 未承接可判面验收：`--root` 穿越退出 2、两次 `--report` 输出逐字节相同、`check` 增量 ≤10%。
- [ ] Step 4 把七码终值与「上批实际」写进 `gate-record` 终局行。

## 风险与回滚

| 风险 | 处置 |
|---|---|
| 上游不签 → T3 停工 | T1/T2/T4 仍可做；T3 挂 `docs/after/` 记未决 |
| 改文案批产物全变 | 单独 commit + 逐句对照 + `--seat` 重签基线 |
| 门恒红/恒绿 | T0 单测 8 条先钉住；切红前必须红/绿各一次 |
| `writes` 三份并存 | T5 同批删除，`rg "const writes = seatArts" src` 只剩 1 处 |

## 不做

rule 卡与 skill 正文；`operator-audit.json` 的完整字段设计；上游 PRD 正文改写；产物语义变更。
