# 18 席代码硬拼段迁移（Task 8）：实施计划

> **For agentic workers:** 按任务顺序执行，每步用 `- [ ]` 跟踪。**本文件只是 plan，立 plan 时不执行任何步骤、不 commit。** 执行阶段才按各任务末尾的 Commit 步骤提交。
> **批间纪律**：一段一个提交；某段若必须改文案，该段单独成批并重签基线，不与其它段混提交。

**Goal:** 把 18 席里仍由代码硬拼的 6 个段（`duty` / `must` / `conflict` / `permissions` / `ban` / `boundary`）逐个迁到节点树，使每段的句子由布局或算子产出，而不是段函数里的模板字符串。

**Architecture:** 每段先按 spec §2.5.4 三步判定「现有算子能否表达」，能则只写数据，不能才补算子（补算子必须先过 `OP_DUPLICATE` 与夹具冻结集）；每段产物逐字节不变，变更只发生在「模型文件哈希」层面，按既有基线口径重签。

**Tech Stack:** Node 24（直跑 `.ts` / `.mjs`）、`node:test`、TypeScript、PowerShell 5、docgen CLI、`scripts/check-all.mjs`。

**Spec:** `docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md`（§2.5.4 缺口判定、§7 覆盖门）
**Testcase:** `docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design-testcase.md`
**PRD:** `docs/prd/20261201101500-operator-composition-arg-contract/index.md`（§2.5.1 三层、§2.5.4 三步）
**上游 plan（Task 0～7 已完成，Task 8 只给入口/出口）：** `docs/superpowers/plans/2026-12-01-operator-composition-arg-contract.md`

## 现状基线（本 plan 的入口实测）

| 项 | 实测 | 命令 / 锚点 |
|---|---|---|
| 覆盖矩阵 | 18 席 × 12 段；legacy 108 格 | `node scripts/common/tools/coverage-matrix.mjs` 末行 `coverage-matrix ok（18 席 / 5 条 rule；legacy 段 108 格；加粗行 90…）` |
| 四计数 | 全 0（段级归属口径） | `node scripts/common/checks/check-expressiveness.mjs --report` 末行 `expressiveness ok（report）UNMAPPED_STRUCTURE=0 OPERATOR_UNJUDGED=0 UNATTRIBUTED_SENTENCE=0 STALE_ATTRIBUTION=0 ATTRIBUTION_MISSING=0` |
| 段数口径差异 | 上游 plan 写「18 席 × 10 段」，实际 12 段 | `src/docgen/models/agents/render/index.ts:7` 的 `TYPE_SECTIONS` 列 12 段 |
| 登记表规模 | `OPERATORS` 64 条 / `LAYOUTS` 16 条 | `npm run check` 的 `check-doc-nodes ok` 行与 `src/docgen/models/shared/layouts.ts:20` |

### legacy 段现状（矩阵实测，句数为 18 席合计）

| 段 | 句数 | 加粗行 | 现状来源（代码硬拼处） |
|---|---|---|---|
| `duty` | 72 | 0 | `src/docgen/models/agents/render/sections.ts:487-505`（触发 / 动作 / 约束 三段模板） |
| `must` | 168 | 0 | `sections.ts:507-525`（时机 + globalRules + 判定写回 + 编号项） |
| `conflict` | 72 | 0 | `sections.ts:538-547`（优先级 + 逐裁决句） |
| `permissions` | 102 | 18 | `sections.ts:585-603`（写文件 / 职责 / 跑命令 + `renderAuthority`） |
| `ban` | 117 | 45 | `sections.ts:605-608`（`renderBan` 全段正文） |
| `boundary` | 18 | 0 | `sections.ts:627-635`（literal / default 两分支） |

## Global Constraints

- 每段一个提交，不跨段；改文案的段单独成批并重签基线。
- 每段必须先写「§2.5.4 三步判定表」（见 Task 模板 Step 1），三列都填证据；第 3 步成立才允许新增算子，且必须写「为什么前两步不成立」。
- 新增算子必须同时补：`data/docgen/registry/operator-cases.json` 至少 3 个案例、`npm run ops:freeze`、`npm run index:write`、`OP_DUPLICATE=0`。
- 除「必须改文案」批次外，19 份产物（18 份 `output/agents/*.md` + 1 份 `output/rules/*.md`）逐字节不变。**证据取 `npm run agents:baseline:check` 与 `npm run rules:baseline:check` 的首行**——`output/` 被 `.gitignore` 忽略，`git status` 对它恒为空，不能作证据。
- 基线变更说明的唯一载体是 `docs/devworkflows/<任务目录>/gate-record.md`；commit message 不作判据。
- 命令在仓库根执行；PowerShell 5 不用 `&&`，多命令用 `;`，不用 `2>/dev/null`。
- 退出码：业务失败 1，系统错误 2；扫描 0 个对象 = 红。
- 允许本地工作分支；**不建远程分支、不 push**。
- 本 plan 不切 `--check` 阻断（那是 Task 7）；切阻断只在最后一段清零后做，且必须单列一步、可回滚。

## Task 模板（每段都按此五步，下文各任务只写差异）

1. **Step 1 判定表**：逐句列出该段产物语句 → 语义原语 → 参数覆盖（换 args 能否表达）→ 组合覆盖（叶子 + `allOf`/`anyOf`/`oneOf`/`not` 能否拼）→ 结论（复用 / 新增）。
2. **Step 2 写数据或补算子**：只写 `data/docgen/models/agents/jsons/*/index.json` 的 `sections.<段名>`；补算子只改 `src/docgen/models/shared/operators.ts`。
3. **Step 3 验证**：`npm run agents:generate` → `npm run agents:baseline:check` 首行 `update-baseline: 18 席一致`；`npm run check` 末行 `check 全部通过`。
4. **Step 4 覆盖复测**：`node scripts/common/tools/coverage-matrix.mjs`，该段 `legacy` 席数应为 0；`node scripts/common/checks/check-expressiveness.mjs --report` 四计数仍全 0。
5. **Step 5 Commit**：`git add data/docgen/models/agents/jsons src/docgen/models/shared docs/devworkflows` → 提交信息 `<type>(<scope>): migrate <段> section to node tree`。

---

## Task 1: `boundary` 段（18 格 / 18 句 / 0 加粗）

Consumes: 无

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`（仅 `boundary.kind != 'policy'` 的席）
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`

- [ ] **Step 1 判定表**：本段产物语句只有两类：`boundary.kind='literal'` 的整段正文、`boundary.kind='default'` 的固定正文（`sections.ts:630-634`）。逐席记录 `kind` 与句数；对每类填「参数覆盖 / 组合覆盖 / 结论」三列。
- [ ] **Step 2 写数据**：给这些席加 `sections.boundary = { layout: 'doc', children: [ { layout: 'section', props: { title: '边界' }, children: [ … ] } ] }`；正文承载方式按 Step 1 结论选：能由既有 `fieldValue` + `path` 白名单覆盖则复用，否则按 §2.5.4 第 3 步新增「模型字段直出」算子，并写明前两步为何不成立。
- [ ] **Step 3 验证**：`npm run agents:generate`；`npm run agents:baseline:check` 首行 `update-baseline: 18 席一致`；`npm run check` 末行 `check 全部通过`。
- [ ] **Step 4 覆盖复测**：矩阵 `boundary` 行 `legacy` 应为 0、`tree` 为该段席数（policy 席本就不出该段，按 18 − policy 席数计）。
- [ ] **Step 5 Commit**：见模板。

## Task 2: `duty` 段（18 格 / 72 句 / 0 加粗）

Consumes: Task 1

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`

- [ ] **Step 1 判定表**：本段三句分别来自 `sections.ts:500`（触发，等价 `seat.description`）、`:501`（动作：对…做…，逐条给出…，…写回…）、`:502`（约束）。逐句填三步判定，重点判「动作」句能否由既有 `dispatch` 覆盖——上游 PRD §2.5.3 N-2 已记它只覆盖三元（`docs/prd/20261201101500-operator-composition-arg-contract/index.md:235`），本步须复核现实现是否已扩到四元。
- [ ] **Step 2 写数据**：`sections.duty = layout: 'section'`（title `职责`）+ 三行 `para`；「动作」句按 Step 1 结论用既有算子拼或新增「多方过程」算子（新增须写前两步不成立的理由）。
- [ ] **Step 3 验证**：同模板 Step 3。
- [ ] **Step 4 覆盖复测**：矩阵 `duty` 行 `legacy` = 0。
- [ ] **Step 5 Commit**：见模板。

## Task 3: `conflict` 段（18 格 / 72 句 / 0 加粗）

Consumes: Task 2

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`

- [ ] **Step 1 判定表**：本段由 `sections.ts:539`（优先级一行）与 `:541-544`（逐裁决句：`label：direction判断与本席冲突时verb，并写明…`）组成。逐句填三步判定；`phrases` 是模型数据，判「换 args 能否覆盖」时应把 `result` 当参数而非把每种 result 当新算子。
- [ ] **Step 2 写数据**：`sections.conflict = layout: 'section'`（title `冲突裁决`）+ `bullets`；priority 行与裁决行分别由算子给。
- [ ] **Step 3 验证**：同模板 Step 3。
- [ ] **Step 4 覆盖复测**：矩阵 `conflict` 行 `legacy` = 0。
- [ ] **Step 5 Commit**：见模板。

## Task 4: `permissions` 段（18 格 / 102 句 / 18 加粗）

Consumes: Task 3

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`

- [ ] **Step 1 判定表**：本段由三块组成：`renderAuthority`（policy 席的档位事实，带 `**` 加粗，`sections.ts:592`）、写文件行（`:593-597`）、职责行（`:598`）、跑命令行（`:599-600`，含缩进子列表）。逐句填三步判定；加粗只由 `layouts.ts` 的 `bold` 布局产出，**不得**在 args 或模板里拼 `**`。
- [ ] **Step 2 写数据**：`sections.permissions = layout: 'section'`（title `权限`）+ `bold` 包住档位标签 + `bullets`；跑命令子列表按既有缩进形态对齐（`para` 内换行 + 两个空格）。
- [ ] **Step 3 验证**：同模板 Step 3；另测 `node scripts/common/checks/check-expressiveness.mjs --report` 该段加粗行仍由 `bold` 布局产出（`UNMAPPED_STRUCTURE=0`）。
- [ ] **Step 4 覆盖复测**：矩阵 `permissions` 行 `legacy` = 0、`boldLines` 合计不变（18）。
- [ ] **Step 5 Commit**：见模板。

## Task 5: `ban` 段（18 格 / 117 句 / 45 加粗）

Consumes: Task 4

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`

- [ ] **Step 1 判定表**：`renderBan`（`sections.ts:607`）是最大一块，含「禁止写 / 禁止命令 / 命令默认拒绝 / 兜底」四组与多处 `**` 标签。逐句填三步判定，特别判「封闭集合」类语句（`字段名只用 a / b`）——上游 PRD §2.5.3 N-3 已记「有判定的 `setSubset`，无陈述算子」（`docs/prd/20261201101500-operator-composition-arg-contract/index.md:236`），本步须确认是否已补。
- [ ] **Step 2 写数据**：`sections.ban = layout: 'section'`（title `禁止事项`）+ `bold` 标签 + `para`/`bullets` 组合；四组各自成块。
- [ ] **Step 3 验证**：同模板 Step 3。
- [ ] **Step 4 覆盖复测**：矩阵 `ban` 行 `legacy` = 0、`boldLines` 合计不变（45）。
- [ ] **Step 5 Commit**：见模板。

## Task 6: `must` 段（18 格 / 168 句 / 0 加粗）

Consumes: Task 5

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`

- [ ] **Step 1 判定表**：本段 = 标题 + 时机行 + `globalRules` 若干 + 判定写回行（`sections.ts:509-514`）+ 编号项（`:516-523`，`n｜对象｜判据`）。逐句填三步判定；编号项按行渲染，注意「每行一条」与 `steps` 布局的序号语义差异（`steps` 给 `1. `，本段给 `1｜`）。
- [ ] **Step 2 写数据**：`sections.must = layout: 'section'`（title `一定会`）+ 时机行 + `bullets`（编号来自数据或布局，两者择一并写明）。
- [ ] **Step 3 验证**：同模板 Step 3。
- [ ] **Step 4 覆盖复测**：矩阵 `must` 行 `legacy` = 0。
- [ ] **Step 5 Commit**：见模板。

## Task 7: 收口（切 `--check` 阻断 + 冻结矩阵 + 台账）

Consumes: Task 6

**Files:**
- Modify: `scripts/check-all.mjs`（把 expressiveness 切到 `--check`）
- Modify: `docs/devworkflows/<本任务目录>/gate-record.md`

- [ ] **Step 1 切阻断**：`scripts/check-all.mjs` 里 expressiveness 由 `--report` 改为 `--check`；改前记录当前四计数全 0 的输出行作为「切前基线」。
- [ ] **Step 2 红/绿各一次**：注入一条无归属句（临时改一个产物或归属表），确认 `--check` exit 1 且首条 finding 是 `UNATTRIBUTED_SENTENCE`；复原后 exit 0。
- [ ] **Step 3 冻结矩阵**：矩阵 `legacy` 合计应为 0；把该行输出写进 gate-record。
- [ ] **Step 4 全量验证**：`npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出；`npm run agents:baseline:check` 与 `npm run rules:baseline:check` 各自首行一致。
- [ ] **Step 5 Commit**：`feat(gate): block on expressiveness findings at task8 exit`。

---

## 依赖顺序（显式，不用分支图形）

```
Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6 → Task 7
```

- 顺序按段规模递增（18 → 72 → 72 → 102 → 117 → 168 句）：先用最小的 `boundary` 验证迁移手法与基线口径，再放大。
- `permissions` 必须在 `ban` 之前：两段共用 `boundary.kind === 'policy'` 分流（`sections.ts:592` / `:606`），先迁小的可先暴露分流边界。
- Task 7 必须最后：切阻断前四计数必须全 0，否则 `npm run check` 会整体变红。

## 风险与回滚

| 风险 | 触发信号 | 回滚方式 |
|---|---|---|
| 迁移后产物漂移 | `npm run agents:baseline:check` 首行不是 `18 席一致` | `git revert` 该段提交（回数据 + 基线 + 台账）→ 重跑 `npm run agents:generate` |
| 加粗由模板拼出而非 `bold` 布局 | 矩阵该段 `boldLines` 与产物 `**` 行数不一致 | 改数据用 `bold` 布局；不得在 args 拼 `**` |
| 补算子造成重复 | `npm run ops:freeze` 或 `assertOrthogonal` 报 `OP_DUPLICATE` | 按 spec §2.5.4 回到第 1/2 步，改参数或组合表达 |
| 新增算子无夹具 | `npm run ops:freeze` 报案例不足 3 条 | 补 `operator-cases.json` 案例后再冻结 |
| 切阻断后发现假绿 | `--check` 全绿但矩阵仍有 legacy 格 | 不回滚门，回滚数据批：说明「段级归属 ≠ 算子级归属」 |

## 验收

| # | 判据 | 命令 |
|---|---|---|
| V-1 | 六段全部迁完 | 矩阵 `legacy` 合计 = 0 |
| V-2 | 四计数全 0 且门可阻断 | `node scripts/common/checks/check-expressiveness.mjs --check` exit 0 |
| V-3 | 产物不变 | `npm run agents:baseline:check`；`npm run rules:baseline:check` |
| V-4 | 全量绿 | `npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出 |
| V-5 | 台账齐 | `docs/devworkflows/<本任务目录>/gate-record.md` 含每段范围、判定表结论、基线变更说明 |

> `map` / `size` / `coverage` 三条子命令在本 plan 记 n/a：无附录 A（无 S# 阶段映射）、无议会轮数、无独立 testcase 文件；`deps` 可跑。
