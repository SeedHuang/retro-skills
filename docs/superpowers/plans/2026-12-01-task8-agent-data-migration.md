# 18 席代码硬拼段迁移（Task 8）：实施计划

> **状态：已被取代（2026-12-04）。** 由 `docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md` 承接（Task 0 接线成果作为基线引用；Task 1 的 `boundary` 段因「删段」裁定取消，不再实施）。本文保留为历史记录，不再更新。

> **For agentic workers:** 按任务顺序执行，每步用 `- [ ]` 跟踪。**本文件只是 plan，立 plan 时不执行任何步骤、不 commit。** 执行阶段才按各任务末尾的 Commit 步骤提交。
> **批间纪律**：Task 0 是唯一的前置代码批；Task 1～6 一段一个提交；某段若必须改文案，该段单独成批并重签基线，不与其它段混提交。

**Goal:** 把 18 席里仍由代码硬拼的 6 个段（`duty` / `must` / `conflict` / `permissions` / `ban` / `boundary`）逐个迁到节点树，使每段的句子由布局或算子产出，而不是段函数里的模板字符串。

**Architecture:** 先做一次「接线批」（Task 0）：给六段加「有树就走树」分流，并给覆盖矩阵加 `consumed` / `rendered` 两列，使「写了树但没人读」可被机器发现；再按段规模递增逐段写数据，每段用「产物哈希前后比对」证明字节不变。

**Tech Stack:** Node 24（直跑 `.ts` / `.mjs`）、`node:test`、TypeScript、PowerShell 5、docgen CLI、`scripts/check-all.mjs`。

**Spec:** `docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md`（§2.5.4 缺口判定、§7 覆盖门）
**Testcase:** `docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design-testcase.md`
**PRD:** `docs/prd/20261201101500-operator-composition-arg-contract/index.md`（§2.5.1 三层、§2.5.2 归属四选一、§2.5.4 三步）
**上游 plan（Task 0～7 已完成，Task 8 只给入口/出口）：** `docs/superpowers/plans/2026-12-01-operator-composition-arg-contract.md`

## 术语（本 plan 内固定含义）

| 词 | 含义 | 判据出处 |
|---|---|---|
| 格 | 一个「席 × 段」的矩阵单元格；不渲染的段也占一格 | `scripts/common/tools/coverage-matrix.mjs:54-57` |
| `legacy` / `tree` | 该格内容来源是段函数硬拼（`legacy`）还是节点树（`tree`），只看 `sections.<段>` 是否存在 | `coverage-matrix.mjs:38` |
| `rendered` | 该格正文非空（`trim().length > 0`）；空段格不参与 legacy 分母 | Task 0 新增 |
| `consumed` | 该格有树时，段函数是否真的读它：**删掉树再渲染一次，产物必须变化**（相同即 `no`）。不用 `段产物 === sectionOf(tree)`——树内子节点靠段函数传入的 `extra` 出内容，该等值对已接线的段也恒为假（实测 `never`：段产物 138 字符 / `sectionOf` 5 字符） | Task 0 新增 |
| 段级归属 | 归属表 origin 只到 `sections.<段名>`，不落到算子；因此 L3 四计数是恒真值，**不构成算子级完备证据** | `scripts/common/tools/attribution.mjs:3` |
| 必须改文案批次 | Step 1 三步判定全部不成立、且必须改产物文字才能迁移时，单独成批并重签基线；判据 = 该批 `git diff` 的产物行差异已在 gate-record 逐行写明 | 本 plan Global Constraints |

## 现状基线（本 plan 的入口实测）

| 项 | 实测 | 命令 / 锚点 |
|---|---|---|
| 覆盖矩阵 | 18 席 × 12 段；legacy 108 格 | `node scripts/common/tools/coverage-matrix.mjs` 末行 `coverage-matrix ok（18 席 / 5 条 rule；legacy 段 108 格；加粗行 90…）` |
| 四计数 | 全 0（**段级归属口径，恒真**） | `node scripts/common/checks/check-expressiveness.mjs --report` 末行 `expressiveness ok（report）UNMAPPED_STRUCTURE=0 …` |
| 产物份数 | **19 份**（18 份 agent + 1 份 rule） | `(Get-ChildItem output/agents -Filter *.md).Count` = 18；`(Get-ChildItem output/rules -Filter *.md).Count` = 1 |
| policy 席 | **9 席**（`boundary` / `ban` 只对这类席出段） | `(Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"kind": "policy"' \| Measure-Object).Count` = 9 |
| 段数口径差异 | 上游 plan 写「18 席 × 10 段」，实际 12 段 | `src/docgen/models/agents/render/index.ts:7` 的 `TYPE_SECTIONS` 列 12 段 |
| 登记表规模 | `OPERATORS` 64 条 / `LAYOUTS` 16 条 | `npm run check` 的 `check-doc-nodes ok` 行与 `src/docgen/models/shared/layouts.ts:20` |

### legacy 段现状（矩阵实测，句数为 18 席合计）

| 段 | 句数 | 加粗行 | 出段席数 | 现状来源（代码硬拼处） |
|---|---|---|---|---|
| `duty` | 72 | 0 | 18 | `src/docgen/models/agents/render/sections.ts:487-505` |
| `must` | 168 | 0 | 18 | `sections.ts:507-525` |
| `conflict` | 72 | 0 | 18 | `sections.ts:538-547` |
| `permissions` | 102 | 18 | 18 | `sections.ts:585-603`（`renderAuthority` 带 `**`） |
| `ban` | 117 | 45 | 9（policy 席） | `sections.ts:605-608`（`renderBan`） |
| `boundary` | 18 | 0 | 9（非 policy 席） | `sections.ts:627-635` |

> `ban` 与 `boundary` 按 `boundary.kind === 'policy'` 互斥分流（`sections.ts:606` / `:629`），各有 9 席不出该段。这 18 个空格**不要求写树**；判据按 `rendered` 口径，见 Task 1 / Task 5。

## Global Constraints

- 每批一个提交，不跨批；必须改文案的批单独提交并重签基线。
- 每段必须先写「§2.5.4 三步判定表」（Task 模板 Step 1），三列都填证据；第 3 步成立才允许新增算子，且必须写「为什么前两步不成立」。
- 新增算子必须同时补：`data/docgen/registry/operator-cases.json` 至少 3 个案例、`npm run ops:freeze`、`npm run index:write`、`OP_DUPLICATE=0`。
- **「产物逐字节不变」的唯一证据是哈希前后比对**：生成前把 19 份产物 `Get-FileHash` 存到 `tmp/hashes/<段>-before.txt`，生成后再取一份并 `Compare-Object`，输出为空才算通过。`output/` 被 `.gitignore` 忽略，`git status` 不能作证据。
- `npm run agents:baseline:check` **只作旁证**：`src/docgen/models/agents/kind.ts:79` 的 `fields` 只含 `must/never/predicates/records`，检不出 `duty/conflict/permissions/ban/boundary/sections` 的漂移；不得用它单独证明产物未变。
- 基线变更说明的唯一载体是 `docs/devworkflows/<任务目录>/gate-record.md`；`baseline-note` 门要求**先写说明再跑 `npm run check`**，说明里逐席写整词 id。
- 命令在仓库根执行；PowerShell 5 不用 `&&`，多命令用 `;`，不用 `2>/dev/null`。
- 退出码：业务失败 1，系统错误 2；扫描 0 个对象 = 红。
- 允许本地工作分支；**不建远程分支、不 push**。
- **Task 1～6 不切 `--check` 阻断**；切阻断只在 Task 7 Step 1 做，且必须可回滚。

## Task 模板（每段都按此六步，下文各任务只写差异）

1. **Step 1 判定表**：逐句列出该段产物语句 → 语义原语 → 参数覆盖 → 组合覆盖 → 结论（复用 / 新增 / 改文案）四列填满。
2. **Step 2 写数据**：只写 `data/docgen/models/agents/jsons/*/index.json` 的 `sections.<段名>`；补算子才改 `src/docgen/models/shared/operators.ts` 与 `data/docgen/registry/operator-cases.json`。
3. **Step 3 先取证再生成**：`Get-ChildItem output/agents,output/rules -Filter *.md | Get-FileHash -Algorithm SHA256 > tmp/hashes/<段>-before.txt` → `npm run agents:generate` → 再取一份 → `Compare-Object` 必须为空。
4. **Step 4 记账再跑门**：在 `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md` 写入本段范围、改动席 id（逐席整词）、基线变更理由 → `npm run agents:baseline:update`（仅本段改动席）→ `npm run check` 末行 `check 全部通过`。
5. **Step 5 覆盖复测**：`node scripts/common/tools/coverage-matrix.mjs`，该段 `rendered` 格 `legacy` = 0 且 `tree` 格 `consumed = yes`。
6. **Step 6 Commit**：`git add data/docgen/models/agents/jsons src/docgen/models/agents/render/sections.ts src/docgen/models/shared data/docgen/registry docs/devworkflows` → `<type>(<scope>): migrate <段> section to node tree`。

---

## Task 0: 接线与度量口径（前置代码批，产物不变）

Consumes: 无

**Files:**
- Modify: `src/docgen/models/agents/render/sections.ts`（六段加树分流）
- Modify: `scripts/common/tools/coverage-matrix.mjs`（`rendered` / `consumed` 两列）
- Modify: `scripts/common/tools/coverage-matrix.mjs` 对应测试（若无则新建 `coverage-matrix.test.mjs` 并接入 `check-all`，按仓内 scripts 测试约定）

- [ ] **Step 1 先红**：在 `senior-sdet` 的模型里临时写入一个永不被读的 `sections.ban`（合法节点树），跑 `node scripts/common/tools/coverage-matrix.mjs`，**当前**实现会把它记 `tree` 且产物不变——把这两条输出贴进 gate-record，作为「假绿存在」的基线证据。复原该临时改动。
- [ ] **Step 2 接线**：照 `sections.ts:528-535`（`never`）的形态，给 `duty` / `must` / `conflict` / `permissions` / `ban` / `boundary` 各加分流。**返回值形态按 `BLOCK_SECTIONS` 分两类**（`src/docgen/models/agents/render/index.ts:13`）：
  - `duty` / `must` 属 `BLOCK_SECTIONS` → 树分支返回 `[raw(text.split('\n')), blank()]`；
  - `conflict` / `permissions` / `ban` / `boundary` 不在 → 返回 `[...text.split('\n'), '']`。
  - 树分支所需的 helpers 按段传（`extra`），不得把文案写进 `extra` 之外。
- [ ] **Step 3 度量口径**：`coverage-matrix.mjs` 的 `statsOfSection` 增 `rendered`（`trim().length > 0`）与 `consumed`：有树时做「删树对照渲染」——把 `{ ...M, sections: { ...M.sections } }` 删掉该段键，重建 helpers 后调同一段函数，**两次文本不同 = `yes`，相同 = `no`**；无树为 `'—'`。`totals` 只在 `rendered` 时累加 `legacy` / `tree`。CLI 汇总行同时打印 `unconsumed` 计数。
- [ ] **Step 4 绿测**：真实数据上 `rendered` 的已迁段 `consumed=yes`、汇总行 `unconsumed=0`（实测 108 → 90 legacy 格，差值 = `ban` / `boundary` 的 18 个空段格）；`consumedOf` 的两种对照（读树 `yes` / 忽略树 `no`）由 `coverage-matrix.test.mjs` 单测覆盖——接线后不能再用「放一棵死树看 `no`」，因为接线本身会让那棵树被消费。
- [ ] **Step 5 产物不变**：按 Task 模板 Step 3 的哈希前后比对，19 份全等；`npm run check` 末行 `check 全部通过`。
- [ ] **Step 6 Commit**：`feat(render): route six legacy sections through node trees`。

## Task 1: `boundary` 段（9 个出段席 / 18 句 / 0 加粗）

Consumes: Task 0

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`（仅 `boundary.kind != 'policy'` 的 9 席）
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`、`data/docgen/registry/operator-cases.json`

- [ ] **Step 1 判定表**：本段只有两类正文——`boundary.kind='literal'` 的整段文字、`boundary.kind='default'` 的固定文字（`sections.ts:630-634`）。逐席记录 `kind` 与句数，填四列判定。
- [ ] **Step 2 写数据**：给这 9 席加 `sections.boundary = { layout: 'doc', children: [ { layout: 'section', props: { title: '边界' }, children: [ … ] } ] }`；正文承载按 Step 1 结论选（既有 `fieldValue` + `path` 白名单能否覆盖；不能则按 §2.5.4 第 3 步新增，并写前两步为何不成立）。
- [ ] **Step 3～6**：按 Task 模板。Step 5 期望：`boundary` 行 `rendered` 的 9 格全为 `tree` + `consumed=yes`；另 9 个 policy 席为空格（`rendered=false`），**不写树**。

## Task 2: `duty` 段（18 席 / 72 句 / 0 加粗）

Consumes: Task 1

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`、`data/docgen/registry/operator-cases.json`

- [ ] **Step 1 判定表**：三句分别来自 `sections.ts:500`（触发）、`:501`（动作：对…做…，逐条给出…，…写回…）、`:502`（约束）。逐句填四列；「动作」句重点复核 `dispatch` 是否仍只覆盖三元（PRD §2.5.3 N-2）。
- [ ] **Step 2 写数据**：`sections.duty` = `section`（title `职责`）+ 三行 `para`；树分支返回 `Block[]`（见 Task 0 Step 2）。
- [ ] **Step 3～6**：按 Task 模板。Step 5 期望 `duty` 行 18 格 `tree` + `consumed=yes`。

## Task 3: `conflict` 段（18 席 / 72 句 / 0 加粗）

Consumes: Task 2

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`、`data/docgen/registry/operator-cases.json`

- [ ] **Step 1 判定表**：`sections.ts:539`（优先级行）与 `:541-544`（逐裁决句）两类；`phrases` 是模型数据，判定时把 `result` 当参数而非每种 result 一个新算子。
- [ ] **Step 2 写数据**：`sections.conflict` = `section`（title `冲突裁决`）+ `bullets`；priority 行与裁决行分别由算子给。
- [ ] **Step 3～6**：按 Task 模板。Step 5 期望 `conflict` 行 18 格 `tree` + `consumed=yes`。

## Task 4: `permissions` 段（18 席 / 102 句 / 18 加粗）

Consumes: Task 3

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`、`data/docgen/registry/operator-cases.json`

- [ ] **Step 1 判定表**：三块——`renderAuthority`（policy 席档位事实，`sections.ts:592`）、写文件行（`:593-597`）、职责行（`:598`）、跑命令行（`:599-600`，含缩进子列表）。加粗只由 `bold` 布局产出（`src/docgen/models/shared/layouts.ts:70`），**不得**在 args 或模板里拼 `**`。
- [ ] **Step 2 写数据**：`sections.permissions` = `section`（title `权限`）+ `bold` 包标签 + `bullets`；跑命令子列表按既有缩进对齐。
- [ ] **Step 3～6**：按 Task 模板。Step 5 期望 `permissions` 行 18 格 `tree` + `consumed=yes`，`boldLines` 合计仍为 18。

## Task 5: `ban` 段（9 个出段席 / 117 句 / 45 加粗）

Consumes: Task 4

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`（仅 `boundary.kind == 'policy'` 的 9 席）
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`、`data/docgen/registry/operator-cases.json`

- [ ] **Step 1 判定表**：`renderBan`（`sections.ts:607`）含「禁止写 / 禁止命令 / 命令默认拒绝 / 兜底」四组与多处 `**` 标签。逐句填四列；封闭集合类语句重点判（PRD §2.5.3 N-3：有判定的 `setSubset`，无陈述算子）。
- [ ] **Step 2 写数据**：`sections.ban` = `section`（title `禁止事项`）+ `bold` 标签 + `para`/`bullets`；四组各自成块。
- [ ] **Step 3～6**：按 Task 模板。Step 5 期望 `ban` 行 `rendered` 的 9 格全为 `tree` + `consumed=yes`；另 9 席 `rendered=false`，不写树；`boldLines` 合计仍为 45。

## Task 6: `must` 段（18 席 / 168 句 / 0 加粗）

Consumes: Task 5

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify（仅当判定为缺口）: `src/docgen/models/shared/operators.ts`、`data/docgen/registry/operator-cases.json`

- [ ] **Step 1 判定表**：标题 + 时机行 + `globalRules` + 判定写回行（`sections.ts:509-514`）+ 编号项（`:516-523`，`n｜对象｜判据`）。逐句填四列；编号项判「`1｜` 前缀由布局还是数据给」。
- [ ] **Step 2 写数据**：`sections.must` = `section`（title `一定会`）+ 时机行 + `bullets`；树分支返回 `Block[]`（`must` 属 `BLOCK_SECTIONS`）。
- [ ] **Step 3～6**：按 Task 模板。Step 5 期望 `must` 行 18 格 `tree` + `consumed=yes`。

## Task 7: 收口（切 `--check` 阻断 + 冻结矩阵 + 台账）

Consumes: Task 6

**Files:**
- Modify: `scripts/check-all.mjs`（expressiveness 由 `--report` 改为 `--check`）
- Modify: `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md`

- [ ] **Step 1 切阻断**：改前先贴当前四计数全 0 的输出行作「切前基线」；`scripts/check-all.mjs` 里把 expressiveness 参数改为 `--check`。
- [ ] **Step 2 红/绿各一次**：注入一条无归属句（临时改归属表或产物），确认 `--check` exit 1 且首条 finding 是 `UNATTRIBUTED_SENTENCE`；复原后 exit 0。
- [ ] **Step 3 冻结矩阵**：`node scripts/common/tools/coverage-matrix.mjs` 输出中 `legacy(rendered)` 合计 = 0、`unconsumed` = 0；该行贴进 gate-record。
- [ ] **Step 4 全量验证**：`npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出；19 份产物哈希与阶段起始一致。
- [ ] **Step 5 Commit**：`feat(gate): block on expressiveness findings at task8 exit`。

---

## 依赖顺序（显式，不用分支图形）

```
Task 0 → Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6 → Task 7
```

- **Task 0 必须最先**：六段不接线时，写任何 `sections.<段>` 都是死数据（段函数不读树），矩阵只按「键存在」判 `tree`，会产生「数据写了、产物没变、门全绿」的假绿。
- Task 1～6 按段规模递增（18 → 72 → 72 → 102 → 117 → 168 句）：先用最小的 `boundary` 验证迁移手法与哈希取证流程，再放大。
- `permissions` 在 `ban` 之前：两段共用 `boundary.kind === 'policy'` 分流（`sections.ts:592` / `:606`），先迁小的可先暴露分流边界。
- Task 7 必须最后：切阻断前四计数必须全 0 且 `unconsumed = 0`。

## 风险与回滚

| 风险 | 触发信号 | 回滚方式 |
|---|---|---|
| 写了树但段函数不读（死数据） | 矩阵 `consumed=no` 或汇总行 `unconsumed > 0` | 回滚该段数据提交；Task 0 未接线前不得写任何段树 |
| 产物漂移 | 哈希前后 `Compare-Object` 非空 | `git revert` 该段提交 → 重跑 `npm run agents:generate` → 复hash |
| 加粗由模板拼出而非 `bold` 布局 | 矩阵 `boldLines` 与产物 `**` 行数不一致 | 改数据用 `bold` 布局；不得在 args 拼 `**` |
| 补算子造成重复 | `npm run ops:freeze` / `assertOrthogonal` 报 `OP_DUPLICATE` | 回 §2.5.4 第 1/2 步，改参数或组合表达 |
| 新增算子无夹具 | `npm run ops:freeze` 报案例不足 3 条 | 补 `operator-cases.json` 后再冻结 |
| 单段提交不可独立回滚 | revert 后 `npm run check` 红 | Task 0 已承载共用分流；数据批只含数据与基线，按 Task 6→1 倒序 revert |
| 基线门掩盖漂移 | `agents:baseline:check` 绿但产物变了 | 以哈希比对为准；gate-record 写明 `baseline.fields` 未覆盖的段 |

## 验收

| # | 判据 | 命令 |
|---|---|---|
| V-1 | 六段 `rendered` 格全部 `tree` 且 `consumed=yes`，`legacy(rendered) = 0` | `node scripts/common/tools/coverage-matrix.mjs`（`ban` 9 格 / `boundary` 9 格 `rendered=false` 不计入分母） |
| V-2 | 段级 L3 无缺口且门可阻断 | `node scripts/common/checks/check-expressiveness.mjs --check` exit 0；并注明「段级归属是恒真值，不证明算子级完备」 |
| V-3a | 产物不变批次：19 份产物哈希前后全等 | `Compare-Object` 于 `tmp/hashes/<段>-before.txt` / `-after.txt` |
| V-3b | 必须改文案批次：差异逐行写明并单独重签 | `git diff output/agents output/rules` 贴进 gate-record + 该批 `agents:baseline:update` |
| V-4 | 全量绿 | `npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出 |
| V-5 | 台账齐 | `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md` 含每段范围、判定表结论、基线变更说明、哈希比对输出 |

> `map` / `size` / `coverage` 三条子命令在本 plan 记 n/a：无附录 A（无 S# 阶段映射）、无议会轮数、无独立 testcase 文件；`deps` 可跑。

