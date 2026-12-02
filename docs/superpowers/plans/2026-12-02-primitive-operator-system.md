# 基础算子体系：实施计划

> **For agentic workers:** 按任务顺序执行，每步用 `- [ ]` 跟踪。本文件只是 plan，不执行、不 commit。
> **批间纪律**：一批一提交；Task 0 会改产物（回滚 `boundaryText`），必须单独提交并重签基线。
> **台账落点**：`docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`（本任务专用；不写进上一任务的台账）。

**Goal:** 把 PRD 的体系要求落成可执行的度量、门与数据结构：两侧扫描可自证、一句可有多个承载者、十二条门可红可绿、语义映射三类齐备、终审有责任人与拒签出口。

**Architecture:** 先动元数据与归属（Task 1～2），再立自检与门（Task 3～4），再建语义映射与取数（Task 5），最后收口（Task 6～7）。每层的出口都是命令 + 可观察计数。

**Tech Stack:** Node 24（直跑 `.ts` / `.mjs`）、`node:test`、TypeScript、PowerShell 5、docgen CLI、`scripts/check-all.mjs`。

**Spec:** `docs/superpowers/specs/2026-12-02-primitive-operator-system-design.md`
**Testcase:** `docs/superpowers/specs/2026-12-02-primitive-operator-system-design-testcase.md`（39 条）
**PRD:** `docs/prd/20261202093627-logic-vs-noun/index.md`

## Global Constraints

- 一批一提交；Task 0 的产物变化不得与其它批混提交。
- 先红后绿：每条门先造反向夹具确认红，再实现转绿。
- 证据只认命令 + 输出首行（或末行，按本节写明），或 `path:line` + 该行原文子串。
- `output/` 被 `.gitignore:33` 忽略：产物是否变化用哈希比对，`git status` 不作证据。
- 基线变更说明的唯一载体是上面的台账路径；新增必填项只对新增任务目录生效（历史 13 份台账不追溯）。
- 命令在仓库根执行；PowerShell 5 不用 `&&`，检索用 `Select-String`，多命令用 `;`。
- 退出码：业务失败 1，系统错误 2；扫描 0 项 = 红。
- 不建远程分支、不 push。

---

## Task 0: 回滚 `boundaryText`（对应 PRD X4 前置）

Consumes: 无

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`（删 `boundaryText` 与 `PilotCtx.boundaryText`）
- Modify: `src/docgen/models/agents/render/sections.ts`（删 `boundary()` 整个处理器与注册位，不只是树分支）
- Modify: `src/docgen/builders/agents/components/patternRegistry.ts`（删 `DEFAULT_BOUNDARY` 与 `boundaryBySeat` 的回落引用）
- Modify: `src/docgen/models/agents/test/boundary-source.test.ts`（删/改与「边界」段相关的三条断言）
- Modify: `src/docgen/models/agents/test/c5-matrix.test.ts`（`SECTIONS.boundary` 断言随处理器一起删）
- Modify: `src/execution-matrix/check-agent.ts`（只读形态判定改为只认「权限」，不再要求「边界」，否则 A6 必红；保留「无禁止事项 / 越界处置」互斥，删掉会让 A6 反例变绿）
- Modify: `data/docgen/models/agents/jsons/reviewer-{backend,frontend,interaction,ops,product,qa,reader,security,ui}/index.json`（删 `sections.boundary`）
- Modify: `data/docgen/models/agents/jsons/_shared.json`（删 `sectionTitles.边界`）
- Modify: `src/docgen/models/shared/test/operators-{registry,orthogonality,demo}.test.ts`（65 → 64）

- [ ] **Step 0 建台账**：按 `skills/dev-workflow/references/gate-record-template.md` 建 `docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`（目录不存在时一并创建）。
- [ ] **Step 1 先取证**：`New-Item -ItemType Directory -Force tmp/hashes`；`Get-ChildItem output/agents,output/rules -Filter *.md | Get-FileHash > tmp/hashes/task0r-before.txt`。
- [ ] **Step 2 删代码与数据**：按 Files 逐项删；`Select-String -Path src,scripts,data -Pattern 'boundaryText|DEFAULT_BOUNDARY'` 必须 0 命中（`patternRegistry` 内若仍有其它引用先改名或删除）。
- [ ] **Step 3 生成并比对**：`node src/docgen/builders/cli.ts generate --kind agent --force`；取哈希到 `-after.txt`；`Compare-Object` 非空，且 9 份产物**不再含**「你是只读评审角色」；差异逐行贴进台账。
- [ ] **Step 4 重签与门**：`npm run agents:baseline:update`；`npm run check` 末行 `check 全部通过`。
- [ ] **Step 5 Commit**：`revert(boundary): remove boundaryText and boundary sections`。

## Task 1: 算子元数据与算子扫描（对应 X0）

Consumes: Task 0

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`（`group` / `primitive` / `entry` / `carries` / `carriesWhat` / `nounSource` / `judgedBy` / `textReason` / `sayBy` / `jobSplit`）
- Add: `scripts/common/tools/operator-audit.mjs`
- Add: `scripts/common/tools/operator-audit.test.mjs`

- [ ] **Step 1 先红**：`operator-audit.test.mjs` 断言 `primitive-entry-missing ≥ 1`（`gt` 无入口）→ 失败。
- [ ] **Step 2 扩元数据**：65 条先赋 `group`；**38 条 `group==='judge'` 补 `primitive`**，4 条 `group==='compose'` 的 `primitive` 显式置空；text 补 `carries` 系列；`textReason` 按 spec 四值口径填（旧值 `'formatting-only'` 迁移）。
- [ ] **Step 3 实现扫描器**：枚举 `OPERATORS`（禁止白名单）；支持 `--root <dir>`（默认仓根）、`--group`、`--primitive`、`--search`；输出 `{total, scanned, rows[]}`；`scanned === 0` 或 `total !== scanned` 即 exit 1 并报「判据失能」。
- [ ] **Step 4 绿测**：首行 `operators 65/65`；`--primitive compare` 的条数 = 元数据中 `primitive=compare` 的登记数（不写死）；`--search 写权限` 返回 ≥1 条。
- [ ] **Step 5 Commit**：`feat(operators): add metadata and operator audit scanner`。

## Task 2: 归属下沉与产物扫描（对应 X0）

Consumes: Task 1

**Files:**
- Modify: `src/docgen/models/shared/walk.ts`（`parts` 改 `[{text, origin}]` 并累计偏移）
- Modify: `scripts/common/tools/attribution.mjs`（按 span 回切句子，写 `carriers`）
- Add: `scripts/common/tools/sentence-audit.mjs`
- Add: `scripts/common/tools/sentence-audit.test.mjs`

- [ ] **Step 1 先红**：夹具造一句由两个算子拼成的产物行，断言 `carriers.length === 2` → 失败。
- [ ] **Step 2 改 walk**：`parts` 带 origin 与偏移；`Select-String -Path src,scripts -Pattern '\.parts'` 逐一改签名，遗漏即编译失败。
- [ ] **Step 3 实现扫描器**：枚举 `output/agents/*.md` + `output/rules/*.md`；支持 `--root`；`files` 与磁盘对账，不等时报出缺失文件名并 exit 1；扫 0 句 exit 1；按 spec §4.3 判 `verdict`；`--check` 末行 `unattributed=N logic-by-text=M`。
- [ ] **Step 4 阈值处置**：`--check` 时若 `logic-by-text > 200`，exit 1 并提示「按段拆子批，不得降判据」（对应 spec F-9）。
- [ ] **Step 5 回归**：`check-expressiveness` 的**五个**计数（`UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `ATTRIBUTION_MISSING`）与 `coverage-matrix` 的 `consumed` 不得变红或变绿。
- [ ] **Step 6 Commit**：`feat(attribution): sink origin to operator level`。

## Task 3: 四张自检表（对应 X0）

Consumes: Task 2

**Files:**
- Add: `scripts/common/tools/system-selfcheck.mjs`
- Add: `scripts/common/tools/system-selfcheck.test.mjs`

- [ ] **Step 1 先红**：`--table type-coverage` 在空目录跑 → exit 1（判据失能）。
- [ ] **Step 2 实现四表**：`type-coverage` / `shape` / `orthogonal` / `sayable`，各输出一行计数；支持 `--root`；落 `output/registry/system-selfcheck.json`。
- [ ] **Step 3 绿测**：四行都在；`--table shape` 在区间 / 时序 / 范围三类为空时报红（或按 `data/docgen/registry/waivers.json` 登记放行）。
- [ ] **Step 4 Commit**：`feat(selfcheck): add four system self-check tables`。

## Task 4: 十二条门与反向夹具（对应 X1）

Consumes: Task 3

**Files:**
- Add: `scripts/common/checks/check-operator-system.mjs`
- Add: `scripts/common/checks/check-operator-system.test.mjs`

- [ ] **Step 1 先红**：十二条门各写一个反向夹具，测试名 `门名：<场景> → 红`；首轮 12 红。
- [ ] **Step 2 实现**：按 spec §6 的判据与分母；门 6 以门 12 先绿为前提；门 11 分子含 `unattributed`；支持 `--root`。
- [ ] **Step 3 转绿（门 10 除外）**：门 1～9、11、12 转绿并把红→绿证据贴台账；**门 10 在 Task 4 阶段保持红**（数据源在 Task 5）。
- [ ] **Step 4 全量**：`npm run check` 末行 `check 全部通过`（门 10 尚未接入 `check-all`，不阻断）。
- [ ] **Step 5 Commit**：`feat(gate): add twelve operator-system gates`。

## Task 5: 语义映射与 base 重建（对应 X2 前）

Consumes: Task 4

**Files:**
- Add: `data/docgen/registry/semantic-map.json`
- Add: `scripts/common/tools/semantic-map.mjs`
- Add: `scripts/common/tools/semantic-map.test.mjs`

- [ ] **Step 1 先红**：`beforeRef` 指向不存在的 sha → 门 10 红。
- [ ] **Step 2 实现重建**：`git worktree add ../.tmp-base-<sha> <base>`；junction `node_modules`；worktree 内跑 **两条** 命令 `generate --kind agent --force` 与 `generate --kind rule --force`；结束 `git worktree remove`；任一失败判「未完成」。
- [ ] **Step 3 实现三类行判据**：`rewrite` / `delete` / `move`；`(file, sentence)` 多重集差 = 被改句数（`move` 计两句）；`beforeRef` 缺失或解析失败即红。
- [ ] **Step 4 门 10 转绿**：构造三类行各一，`semantic-map.mjs --check` 末行 `rows <n>/<n>`；门 10 绿。
- [ ] **Step 5 Commit**：`feat(semantic-map): add mapping store and base rebuild`。

## Task 6: 台账必填项与拒签路径（对应 X5）

Consumes: Task 5

**Files:**
- Modify: `scripts/dev-workflow/checks/check-gate-record.mjs`
- Add（首建后只追加）: `docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`

- [ ] **Step 1 先红**：造一份新增任务目录的台账，缺 `base..tip` 或两署名相同 → 报红。
- [ ] **Step 2 实现**：按 spec §6.2 的五个必备项校验；**只对新增任务目录生效**：目录时间戳 `< 20261202093627` 的历史 13 份一律不追溯，`>=` 该值的新目录全量校验；不改六列表头。
- [ ] **Step 3 拒签路径**：拒签或缺席 → 第二审计；仍无人签 → 判「未终审」，不得判交付。
- [ ] **Step 4 Commit**：`feat(gate-record): require batch range and distinct signers`。

## Task 7: 收口（对应 X5）

Consumes: Task 6

**Files:**
- Modify: `scripts/check-all.mjs`（接入新扫描与新门）

- [ ] **Step 1 接入**：`check-all` 增加 `operator-audit`、`sentence-audit --check`、`system-selfcheck`（四表）、`check-operator-system`、`semantic-map --check`。
- [ ] **Step 2 红绿各一次**：临时注入一条无承载句，确认 `check` 变红；复原后转绿。
- [ ] **Step 3 全量**：`npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出；`npm run index:check` 绿。
- [ ] **Step 4 冻结证据**：`operators 65/65`、`sentences <n>/<n> files 19/19`、四表四行、十二门 0 红、五计数逐键相等，全部贴台账。
- [ ] **Step 5 Commit**：`feat(check): wire operator system gates into check-all`。

---

## 依赖顺序

```
Task 0 → Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6 → Task 7
```

- Task 0 最先：它改产物，与其它批混在一起就无法从哈希判断谁改了产物。
- Task 2 早于 Task 4：门 6 / 门 11 的分母依赖算子级归属。
- 门 10 的转绿在 Task 5（数据源与工具都在那里），Task 4 只要求 12 条夹具齐、其余 11 门转绿。
- Task 5 早于 Task 6：台账的 `base..tip` 与映射批次号同源。
- Task 7 最后：接入 `check-all` 会让全量门变红，必须在所有门就绪后做。

## 风险与处置

| 风险 | 触发信号 | 处置（回滚 / 判未完成） |
|---|---|---|
| `walk.parts` 改结构打断调用方 | 编译失败或渲染报错 | `git revert` Task 2 单提交，重跑 L3 回归 |
| 65 条算子补元数据出错 | `OPERATORS` 数量变化或 `OP_DUPLICATE` 报红 | `git revert` Task 1 单提交，按算子表逐条复核后重做 |
| base 重建失败 | `git worktree` 或 generate 报错 | 无回滚：删 worktree，该批判「未完成」，退回上一批 |
| 门 7 词表误伤模板句 | 首轮误报成片 | 从 `check-all` 摘除门 7 并 `git revert` Task 4 对应提交；误报登记 `waivers.json` 后重做 |
| Task 0 产物变化未重签 | `baseline-note` 门红 | `git revert` Task 0 单提交，重跑 `npm run agents:baseline:update` 后重做 |

## 验收

| # | 判据（对应 spec） | 命令 / 期望 |
|---|---|---|
| A-1 | 算子扫描自证 | `node scripts/common/tools/operator-audit.mjs` 首行 `operators 65/65` |
| A-2 | 产物扫描自证 | `node scripts/common/tools/sentence-audit.mjs` 首行两对数相等 |
| A-3 | 四表出数 | `system-selfcheck.mjs` 依次 `--table type-coverage` / `shape` / `orthogonal` / `sayable`，四行都在 |
| A-4 | 十二门可红且 0 红 | `node scripts/common/checks/check-operator-system.mjs` 末行 `gates 12/12` |
| A-5 | 产物侧归零 | `sentence-audit.mjs --check` 末行 `unattributed=0 logic-by-text=0` |
| A-6 | 映射完整 | `node scripts/common/tools/semantic-map.mjs --check` 末行 `rows <n>/<n>` |
| A-7 | 台账 | `node scripts/dev-workflow/checks/check-gate-record.mjs` **首行** `tasks <n> rows <n> bad 0` |
| A-8 | 全量 | `npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出 |

## 测试用例承接说明

- testcase 39 条（TC-001～TC-039）按 A-n / F-n / 门编号回指本 plan 的 Task；Task 0 不设 TC，由 Task 0 Step 3 的哈希比对自证（审计 P2-6 已接受此处置）。
- 负例夹具统一用 `--root tmp/neg-*`，四个脚本（`operator-audit` / `sentence-audit` / `system-selfcheck` / `semantic-map`）都必须支持 `--root`。
