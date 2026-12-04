# `perspective` → `dimension` 改名（P4 批）：实施计划

> **For agentic workers:** 按任务顺序执行，每步用 `- [ ]` 跟踪；每批一个 commit，不跨批；不 push、不建远程分支。
> **Goal:** 把「视角」从 11 席的触发器字段提升为席字段 `seat.dimension`，卡面句从「AI 工程视角评审」变「模型行为与提示质量评审」，并补 `DIMENSION_TAUTOLOGY` 机判。
> **Spec:** `docs/superpowers/specs/2026-12-04-dimension-rename-design.md`
> **Testcase:** `docs/superpowers/specs/2026-12-04-dimension-rename-design-testcase.md`
> **需求源：** 上游 PRD §6.10 `docs/prd/20261203162000-agent-trigger-capability-model.md:396-438`（第 7 条已于 2026-12-03 签字，`:490`）

## 全局约束

- 每批一个 commit，批间不混；本批类型是**文案 + 字段重命名批**（上游 `:437`），不得按零 diff 批验收。
- 策略：**先并存后删除**——先加 `dimensions` 词表（与 `perspectives` 并存）证明零 diff，再切数据与算子，最后删旧键，保证任何中间态都可跑门。
- 验证命令固定四件：`npm run typecheck`、`npm run agents:generate`（末行 `baseline 19/19`）、19 份产物哈希比对、`npm run check`（末行 `check 全部通过`）。
- 哈希比对（PowerShell 5）：`Get-ChildItem output/agents,output/rules -Filter *.md | Get-FileHash -Algorithm SHA256 | ConvertTo-Json -Compress > tmp/hashes/dim-<批>.json`，与上一批做 `node tmp/compare-hashes.mjs <新> <旧>`（该脚本已在 `tmp/`，判据 `same/changed` 计数与清单）。
- 基线重签：`npm run agents:baseline:update -- --seat <席>`（必带 `--`）；**逐席**执行，禁止 `--all`（`src/docgen/models/agents/scripts/update-baseline.ts:3` 只认 `--seat`/`--all`，本批要能逐席对照）。
- 不改问题卡字段：`reviewer-audit/index.json` 的 `"id": "dimension"` 与 `"dimension",` 一行不动（TC-044 排除项）。
- 台账目录（本任务）：`docs/devworkflows/<本任务时间戳>-dimension-rename/gate-record.md`（开工时建；每批记「本批目标 / 上批实际」）。

## Task 1 共享层加 `dimensions` 词表（零 diff 批）

- [ ] **Step 1** `_shared.json` 加 `dimensions` 块（11 项，值取上游 `:414-426`：`cost-benefit: 成本与收益`、`security: 安全风险`、`ai-engineering: 模型行为与提示质量`、`product: 需求覆盖与用户价值`、`interaction: 交互路径与反馈`、`ui: 视觉一致性`、`frontend: 渲染性能与可维护性`、`backend: 接口契约与数据一致性`、`reader: 可读性与信息密度`、`qa: 可测性与覆盖`、`ops: 部署与可运维性`），保留原 `perspectives` 不动。
- [ ] **Step 2** 验证零 diff：`npm run agents:generate` 后 19 份哈希与批前比对 → `changed=0`（词表未被引用，不应有任何产物变化）。
- [ ] **Step 3** 提交：`feat(shared): add dimensions vocabulary alongside perspectives`

## Task 2 11 席数据迁移（改文案批）

- [ ] **Step 1** 逐席改 `index.json`：删 `seat.triggers[].perspective`；在 `seat` 下加 `"dimension": "<code>"`（code 沿用原 `perspective` 值，如 `ai-engineering`）；`seat.description` 的 `dispatchReview.args` 由 `perspective: "trigger.perspective"` 改 `dimension: "seat.dimension"`；`duty.action.scope` 由「X 视角」换成维度词（动作句由 `operators.ts:1084` 直接拼 `scope`，漏改则「视角」剩 11 处）。
- [ ] **Step 2** 逐席记 before/after 三句（description / 触发 / 动作），入台账；预期文本从「AI 工程视角评审」变「模型行为与提示质量评审」。
- [ ] **Step 3** 哈希比对：`changed=11`（11 席变、7 席与 rule 1 份不变）；若 `changed=0` 说明数据没生效，停批排查。
- [ ] **Step 4** 提交：`refactor(models): move perspective to seat dimension`

## Task 3 算子与校验同批切换（门回绿）

- [ ] **Step 1** `operators.ts` 的 `dispatchReview`：`args.perspective` → `args.dimension`（path，必填）、`judgedBy` → `['trigger:objects', 'seat:dimension']`、模板去掉「视角」后缀拼接（改 `做<dimensions[...]>评审`）。
- [ ] **Step 2** `checks.ts`：元素式触发声明键集合去掉 `perspective`（`:482`）；`triggerBad` 改读 `sh.dimensions[seat.dimension]`（`:484`）；新增 `DIMENSION_TAUTOLOGY` 与 `DIMENSION_SCOPE_DRIFT`（后者：`duty.action.scope` 与 `dimensions[seat.dimension]` 逐字不等即红，规则见 spec §11.3）。
- [ ] **Step 3** 类型面同批改：`sections.ts:92/225`、`checks.ts:52/150`、`types/base.ts:30`；另改词表登记清单 `scripts/common/checks/check-doc-nodes.mjs:15` 的 `TABLES`（`'perspectives'` → `'dimensions'`，漏改则新词表不参与节点检查）。
- [ ] **Step 4** 回归四件：`npm run typecheck`（无输出）、`npm run agents:generate`（`baseline` 会报 11 席差异，属预期）、`npm run check`、`npm run attribution:write` 后 `attribution ok`。
- [ ] **Step 5** 提交：`refactor(render): dispatch by seat dimension`

## Task 4 删旧键与旧词表（归零）

- [ ] **Step 1** 删 `_shared.json` 的 `perspectives` 块；确认无人引用：`rg -n "perspectives" src data` 只剩 type 里已改的部分。
- [ ] **Step 2** 判据复查：`"perspective"` 在 18 份 `index.json` 命中 0；`"dimension":` 键形态命中 11 个文件；`output/agents/` 中「视角」命中 0。
- [ ] **Step 3** 提交：`refactor(shared): drop perspectives vocabulary`

## Task 5 基线与哈希重签 + 全量门

- [ ] **Step 1** 逐席重签：对 11 席跑 `npm run agents:baseline:update -- --seat <席>`（`update-baseline.ts:32` 里 `--seat` 优先于脚本自带的 `--all`）；复验 `npm run agents:baseline:check` → `18 席一致`。
- [ ] **Step 2** 反例自检：临时把某席 `dimension` 改成 `AI 工程`，`DIMENSION_TAUTOLOGY` 必须红；复原后绿（红/绿各一次）。
- [ ] **Step 3** 全量门：`npm run check` 末行 `check 全部通过`；`prose-scan --report` 七码仍全 0；`coverage-matrix` 无新增 legacy 段。
- [ ] **Step 4** 提交：`chore(baseline): re-sign 11 seats after dimension rename`

## Task 6 回滚演练

- [ ] **Step 1** 在独立 clone 上 `git revert` Task 2～4 的 commit 序列（或本批 squash 后的 commit），重生成 + `index:write` 后 `npm run check` 仍通过。
- [ ] **Step 2** 记录到台账：revert 后七码读数回到批前值（预期 `"perspective"` 22 处、`视角` 33 处），并注明演练副本已删。

## 风险与回滚

| 风险 | 处置 |
|---|---|
| 半改名（数据改了算子没改） | Task 2 与 Task 3 之间门必红；不许跳过 Task 3 直接提交 Task 2 的产物 |
| 维度词被上游再改 | 只随上游 `:414-426` 更新词表一处，产物随之变；不改代码 |
| 基线重签漏席 | Task 5 Step 1 逐席执行 + `--check --all` 复验 |
| 问题卡字段被误改 | Task 2 只动 11 席 `seat` 段；`reviewer-audit` 的 issue-card 字段零改动，用 `git diff --stat` 核对 |

## 不做

`capabilities[]` 替换 `duty.action`（上游第 1/2 条未签）；`seat.dimensions: string[]`（上游写「预留」）；rule 卡与 skill 正文；问题卡字段改名。
