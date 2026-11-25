# rule-eval 性能与成本治理 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 spec 里剩余的 5 个差额（D-01～D-05）落地，并按 testcase 新建 63 条用例锁定行为：窗口段聚合判据、`peak=0` 的 SLOW 口径、`--rule` 与 `--rules` 互斥、全局校验边界、SKILL 文档对齐。

**Architecture:** 先改单 rule 校验的窗口判据（Task 1），再补全局校验的互斥守卫与边界（Task 2），随后修 `peak=0` 的 SLOW 回落（Task 3），再对齐 SKILL 四处文档（Task 4），最后补预算/槽位/超时/整批回归用例并跑全量（Task 5）。每步先建用例，再最小实现。

**Tech Stack:** Node.js ESM、`node:test`、`node:assert/strict`、仓库既有 `npm run check` 与 `check-all.mjs`。

**Spec:** `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design.md`

**Testcase:** `docs/superpowers/specs/2026-11-25-rule-eval-performance-and-cost-design-testcase.md`

## Global Constraints

- 全仓现有测试里没有以 `TC-` 命名的用例（`scripts/rule-exec.test.mjs` 仅 3 条 `TC-M4-*` 注释式命名）；本 plan 的 **63 条全部为新建**，逐条落点见附录 A 与 testcase §13。
- `node --test --test-name-pattern` 过滤不到用例时仍 exit 0；**禁止在用例尚未创建时把「Expected: FAIL」当红测证据**。每个 Task 的 Step 1 必须先建用例，Step 2 才跑。
- 不改判分语义：一次通过门、执行度五项、理解度叶子口径、SLOW 阈值数值（600000 / 780000）一律不动；本 plan 只改「peak 何时算有效」。
- 不改历史报告结论；legacy 平铺报告目录只识别不迁移。
- 既有 4 条 `verify-scheduling` 用例与 1 条 `--queued` 用例（`scripts/rule-exec.test.mjs` 的 2526 / 2611 / 2621 / 2641 / 2661）断言不得修改。
- reject 不单独判定（spec §6.1 第 3 条）：只按「段内最大 `inFlight === 4`」判空转；不得引入逐条 reject 检查（会打红既有 2661 用例）。
- 降级轮不自动豁免 `IDLE_SPIN`（spec R-07）：本 plan 不引入读 `concurrency-downgraded` 的代码路径。
- 命令一律写成选项在文件之前：`node --test --test-name-pattern "<pattern>" <file>`。
- 每任务完成即跑该组用例；跨任务合入前跑 `npm run check`。
- 本 plan 的 `git commit` 步骤归**执行轮**，由用户授权后执行；本设计轮不 commit、不 push、不建分支。

---

### Task 1: D-01 窗口段聚合判据

**Files:**
- Modify: `scripts/rule-exec.mjs:2076-2087`（`runVerifyScheduling` 的 acquire 判据段）
- Modify: `scripts/rule-exec.test.mjs`（在既有 `verify-scheduling` 用例之后追加 13 条）

**Interfaces:**
- **Consumes:** 无
- **Produces:** `runVerifyScheduling` 对 `acquire` / `reject` 的 `IDLE_SPIN` 判据从「逐条」改为「窗口段内最大 `inFlight === SLOT_LIMIT`」；文本行仍含 `IDLE_SPIN`，release 侧 `未立即补位` 行不变。

- [ ] **Step 1: 新建 13 条用例（TC-WIN-01～TC-WIN-13）**

落点 `scripts/rule-exec.test.mjs`，夹具用既有 `slotCliRoot()`；手写账本时事件 `at` 用固定 ISO（如 `Date.UTC(2026,10,25,0,0,n)`）。逐条按 testcase §13 的 TC-WIN 组实现，关键判定：

- `TC-WIN-01`：空账本连续 4 次 `slot-acquire --queued 20` → `verify-scheduling` exit 0、无 `IDLE_SPIN`、`peak=4`。
- `TC-WIN-02`：手写 `[acq A1 q20, acq A2 q20, release A1, release A2]` → exit 1、`IDLE_SPIN` 恰 1 条。
- `TC-WIN-03`：手写 `[acq A1 q20, release A1]` → exit 1、`IDLE_SPIN` 恰 1 条。
- `TC-WIN-04`：手写 `[acq A1..A4 q20, reject A5 q1, release ×4]` → exit 0。
- `TC-WIN-05`：`[acq A1..A3 q20, stale-release A1, release A2, release A3]` → exit 1、`IDLE_SPIN` 恰 1 条（段内最大 3）。
- `TC-WIN-06`：4 次不带 `--queued` 的 acquire → exit 0、无 `IDLE_SPIN`。
- `TC-WIN-07`：`[acq ×4, release A1 q1, release A2]` → exit 1、含 `未立即补位`。
- `TC-WIN-08`：`release q1 → stale-release → acquire` 补位链 → exit 0。
- `TC-WIN-09`：`[acq ×4 q20, release A1 q20, acq A5 q20, release ×4]` → exit 0。
- `TC-WIN-10`：既有「4 占槽 + 第 5 个 reject + 补位」清单，两次重跑均 exit 0、`peak=4`、`sessions=5`。
- `TC-WIN-11`：`[acq A1/A2 q20, reject A3 q1, release]` → exit 1、`IDLE_SPIN` 恰 1 条（段内最大 2）。
- `TC-WIN-12`：`[acq A1..A3 q20, release ×3]`（模拟降级轮）→ exit 1、`IDLE_SPIN` 恰 1 条（R-07：不豁免）。
- `TC-WIN-13`：`[acq A1/A2 q20, reject A3 q1, acq A3/A4 q20, release ×4]` → exit 0、无 `IDLE_SPIN`（reject 不单独判，段内最大 4）。

- [ ] **Step 2: 跑测试确认红/绿符合预期**

Run: `node --test --test-name-pattern "TC-WIN-01" scripts/rule-exec.test.mjs`

Expected: FAIL（现码逐条判 → 3 条 `IDLE_SPIN`）。

Run: `node --test --test-name-pattern "TC-WIN-1" scripts/rule-exec.test.mjs`

Expected: `TC-WIN-13` FAIL（逐条判会把 reject@2 记一条），其余按 testcase 预期。

- [ ] **Step 3: 改判据为窗口段聚合**

替换 `scripts/rule-exec.mjs` 中 queued 判定段（约 2076–2087 行）：

```js
// 窗口段 = 中间无 release/stale-release 的连续 acquire/reject；
// 段内出现 queued>0 时，段内最大 inFlight 必须=4；reject 不单独判定
let segIdx = -1
let segHasQueued = false
let segMax = 0
const flushSegment = () => {
  if (segHasQueued && segMax !== SLOT_LIMIT) {
    violations.push(`IDLE_SPIN window queued>0 但段内最大 inFlight=${segMax} @${segIdx}`)
  }
  segIdx = -1
  segHasQueued = false
  segMax = 0
}
```

遍历时：`acquire` / `reject` 若 `segIdx < 0` 记 `segIdx = i`；`inFlight` 更新后 `segMax = Math.max(segMax, inFlight)`；该事件 `queued>0` 则 `segHasQueued = true`。遇 `release` / `stale-release` 先 `flushSegment()`，再执行原 release 侧「未立即补位」判定；遍历结束后再 `flushSegment()`。

- [ ] **Step 4: 跑本组全部用例**

Run: `node --test --test-name-pattern "TC-WIN-" scripts/rule-exec.test.mjs`

Expected: 13 条全绿；既有 2526 / 2611 / 2621 / 2641 / 2661 不受影响。

- [ ] **Step 5: 回滚**

先 `git diff scripts/rule-exec.mjs scripts/rule-exec.test.mjs` 确认只含本 Task 改动；确认后 `git checkout -- <上述两个文件>`（有无关未提交改动时先 `git stash push -- <文件>` 再恢复）。

---

### Task 2: D-05 参数互斥 + D-03 全局校验边界

**Files:**
- Modify: `scripts/rule-exec.mjs:2105-2107`（`runVerifyGlobalScheduling` 入口）
- Modify: `scripts/rule-exec.test.mjs`（新建 14 条 + 两个 helper）

**Interfaces:**
- **Consumes:** 无
- **Produces:** `--rules` 与 `--rule` 同给 → exit 2，stderr 含「互斥」；`--rules` 少于 2 条、缺账本、坏 JSON、`at` 非法仍 exit 2。

- [ ] **Step 1: 新建 helper 与 14 条用例（TC-GLB-01～TC-GLB-14）**

在 `scripts/rule-exec.test.mjs` 顶部新增（形状按 testcase §12）：

- `twoRuleRoot()`：临时根下为 `a`、`b` 各建 `tools/docgen/models/rules/jsons/<r>/execution/scheduling.json`，形状 `{limit:4,active:[],peak:0,events:[]}`。
- `writeSched(root, rule, {peak, events})`：覆盖写单 rule 账本。

逐条按 testcase §13 的 TC-GLB 组实现。断言路径一律平台无关：`String(stderr).replace(/\\/g,'/').endsWith('/b/execution/scheduling.json')`。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test --test-name-pattern "TC-GLB-14" scripts/rule-exec.test.mjs`

Expected: FAIL（现码 `--rules` 优先，exit 0 或 1）。

- [ ] **Step 3: 加互斥守卫**

在 `runVerifyGlobalScheduling` 的 `const rules = ...` 之前加：

```js
if (flags.rule !== undefined) throw fail(2, '--rules 与 --rule 互斥：单 rule 用 --rule，多 rule 用 --rules')
```

- [ ] **Step 4: 跑本组全部用例**

Run: `node --test --test-name-pattern "TC-GLB-" scripts/rule-exec.test.mjs`

Expected: 14 条全绿（含既有 2526 的 `--rules` 用例）。

- [ ] **Step 5: 回滚**

同 Task 1 的 `git diff` 预检 + `git checkout -- scripts/rule-exec.mjs scripts/rule-exec.test.mjs`。

---

### Task 3: D-04 `peak=0` 的 SLOW 口径

**Files:**
- Modify: `scripts/rule-report.mjs:1552`（`roundGates` 的 peak 回落）
- Modify: `scripts/rule-report.test.mjs`（新建 8 条 TC-RPT）

**Interfaces:**
- **Consumes:** Task 1（无代码依赖，顺序执行以便基线一致）
- **Produces:** `roundGates().peak` 仍返回 0（报告文案用），但 SLOW 判定的有效 peak 只认正整数：`0` 与缺失都按 4。

- [ ] **Step 1: 新建 8 条用例（TC-RPT-01～TC-RPT-08）**

沿 `seedTimedRound({peak, roundMs})` + `renderSeeded(root, reportRel)`；需要非 4 的 peak 时重写账本。**重写账本时事件 `at` 必须落在轮窗口内，或直接写 `{limit:4,active:[],peak:N,events:[]}`**（否则 `roundPeakOf` 对窗口外事件返回 0，覆盖 `peak` 字段导致误红）。

其中 `TC-RPT-05` 为**新建**（不是改造）：`peak:0`、`events:[]`、`roundMs=600000` → 报告含「未度量（本轮无占槽事件）」且状态行含 `INCOMPLETE（SLOW）`。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test --test-name-pattern "TC-RPT-05" scripts/rule-report.test.mjs`

Expected: FAIL（现码 `p=0` → 780000 阈值，600000 不判 SLOW）。

- [ ] **Step 3: 改回落口径**

```js
const p = Number.isInteger(peak) && peak > 0 ? peak : 4
```

- [ ] **Step 4: 跑报告测试**

Run: `node --test scripts/rule-report.test.mjs`

Expected: 全绿；`TC-RPT-01`～`08` 与既有预算用例不变。

- [ ] **Step 5: 回滚**

同 Task 1 的 `git diff` 预检 + `git checkout -- scripts/rule-report.mjs scripts/rule-report.test.mjs`。

---

### Task 4: D-02 SKILL 四处对齐

**Files:**
- Modify: `skills/rule-eval/SKILL.md:80`（SLOW 门 / 预算旧口径）、`:109`（全局 4 槽）、`:136`（超时线旧值）、`:137`（命令表 verify-scheduling 行）、`:84-98`（失败补步表）、`:104-109`（4 槽上限与降级线节）
- Modify: `scripts/rule-exec.test.mjs`（新建 5 条 TC-DOC，用 `readFileSync` 断言表格行）

**Interfaces:**
- **Consumes:** Task 2（`--rules` 与 `--rule` 互斥的行为已定）
- **Produces:** 命令表行含 `--rules`；失败补步表含 `OVER_ISSUE_GLOBAL` 行；降级节写明不传 `--queued`；两处旧口径与代码一致。

- [ ] **Step 1: 新建 5 条用例（TC-DOC-01～TC-DOC-05）**

用 `readFileSync(join(REPO, 'skills', 'rule-eval', 'SKILL.md'), 'utf8')` 断言：命令表首列 `` `rule-exec verify-scheduling` `` 行同时含 `--rule` 与 `--rules`；失败补步表存在 `OVER_ISSUE_GLOBAL` 行且第二列含 `verify-scheduling`；「4 槽上限与降级线」节含「不传 `--queued`」；补步表所有数据行与表头列数一致。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test --test-name-pattern "TC-DOC-" scripts/rule-exec.test.mjs`

Expected: 5 条 FAIL（现 SKILL 缺这些内容 / 两处旧口径仍在）。

- [ ] **Step 3: 改 SKILL 四处**

1. 命令表 `rule-exec verify-scheduling` 行：参数补 `--rules a,b`（≥2 条、逗号分隔、去重），行为补跨账本全局峰值与 `OVER_ISSUE_GLOBAL`。
2. 失败补步表加：`| OVER_ISSUE_GLOBAL | 降低跨 rule 在飞数后重跑 verify-scheduling --rules <a,b>；已落账证据按 --finish 收尾 |`。
3. 「4 槽上限与降级线」节追加：降级轮（3 槽）**不传** `--queued`。
4. 两处旧口径改为与代码一致：`:80` 的 `spent ≥ limit` 不阻断收尾（与同文件 :159 一致）；`:136` 的超时线改为 U 5.25 / E 2.25 / P 1.125 / T 2.25 min。

- [ ] **Step 4: 跑文档测试与表格检查**

Run: `node --test --test-name-pattern "TC-DOC-" scripts/rule-exec.test.mjs`

Run: `node scripts/check-all.mjs`（确认输出 `④ markdown 检查通过（N 个文件 / M 张表）`，无「表格列数不一致」）

- [ ] **Step 5: 回滚**

同 Task 1 的 `git diff` 预检 + `git checkout -- skills/rule-eval/SKILL.md scripts/rule-exec.test.mjs`。

---

### Task 5: 预算 / 槽位 / 超时 / 整批回归（新建 23 条）

**Files:**
- Modify: `scripts/rule-report.test.mjs`（新建 TC-BUD-01/02/03/05/06/08/09）
- Modify: `scripts/rule-exec.test.mjs`（新建 TC-BUD-04/07、TC-SLOT-01～09、TC-TMO-01～03、TC-CHK-01/02）

**Interfaces:**
- **Consumes:** Task 1、Task 2、Task 3、Task 4
- **Produces:** 全部 63 条用例可单跑；全量 `npm run check` 通过。

- [ ] **Step 1: 新建 23 条用例**

逐条按 testcase §13 实现：TC-BUD-01～09（积分 entries、90% 告警、超预算收尾、派发侧拦截、零用量、收尾后拒补记、49.9/50 边界、`--no-budget`、三分行）；TC-SLOT-01～09（满槽 reject、同会话重入、重派上限、未占槽 release、坏账本、结构不合规、缺 roundId、新鲜锁、陈旧锁）；TC-TMO-01～03（exec 与 replay 超时两侧、四常量）；TC-CHK-01/02（两个测试文件全绿、`npm run check` 通过）。

执行前先处理一个命名冲突：`scripts/lib/rule-eval-state.test.mjs:282` 的用例名里含 `TC-RPT-04`；把该处改成 `S6-RPT-STALE-01`（**只改名字，不改断言**），否则 `--test-name-pattern "TC-RPT-04"` 会双命中。

- [ ] **Step 2: 跑新增组**

Run: `node --test --test-name-pattern "TC-BUD-" scripts/rule-report.test.mjs scripts/rule-exec.test.mjs`

Run: `node --test --test-name-pattern "TC-SLOT-" scripts/rule-exec.test.mjs`

Run: `node --test --test-name-pattern "TC-TMO-" scripts/rule-exec.test.mjs`

Run: `node --test --test-name-pattern "TC-CHK-" scripts/rule-exec.test.mjs`

Expected: 全部 exit 0；TC-CHK-02 在其它组全绿后才可能通过。

- [ ] **Step 3: 跑两个测试文件**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`

Expected: `# fail 0`；63 条 TC 用例全绿。

- [ ] **Step 4: 跑全量检查**

Run: `npm run check`

Expected: `# fail 0`；`④ markdown 检查通过（N 个文件 / M 张表）`（N/M 由当次输出决定）；末行 `check 全部通过`。

- [ ] **Step 5: 复核生产数据未被改动**

Run: `git status --short tools/docgen/models/rules/jsons`

Expected: 无新增改动；若出现调度账本变化，回滚该文件并说明。

- [ ] **Step 6: 回滚**

测试改动位于 `scripts/rule-exec.test.mjs`、`scripts/rule-report.test.mjs`、`scripts/lib/rule-eval-state.test.mjs`；按 Task 1 的 `git diff` 预检后逐文件 `git checkout --`。

---

## 附录 A：用例落点（63 条）

| 用例ID | 落点 | Task | 说明 |
|---|---|---|---|
| TC-WIN-01 | `scripts/rule-exec.test.mjs` | Task 1 | 空账本连续占 4 槽不判空转 |
| TC-WIN-02 | `scripts/rule-exec.test.mjs` | Task 1 | 只占 2 槽即 release 判空转 |
| TC-WIN-03 | `scripts/rule-exec.test.mjs` | Task 1 | 只占 1 槽判空转 |
| TC-WIN-04 | `scripts/rule-exec.test.mjs` | Task 1 | 满 4 后 reject 不额外判 |
| TC-WIN-05 | `scripts/rule-exec.test.mjs` | Task 1 | stale-release 断开窗口段 |
| TC-WIN-06 | `scripts/rule-exec.test.mjs` | Task 1 | 缺 queued 不误报 |
| TC-WIN-07 | `scripts/rule-exec.test.mjs` | Task 1 | release 后未补位仍判 |
| TC-WIN-08 | `scripts/rule-exec.test.mjs` | Task 1 | stale-release 穿插补位放行 |
| TC-WIN-09 | `scripts/rule-exec.test.mjs` | Task 1 | 补位后新窗口段末满 4 |
| TC-WIN-10 | `scripts/rule-exec.test.mjs` | Task 1 | 既有作业清单语义回归 |
| TC-WIN-11 | `scripts/rule-exec.test.mjs` | Task 1 | 段内最大 2 判空转 |
| TC-WIN-12 | `scripts/rule-exec.test.mjs` | Task 1 | 降级轮误传 queued 判红（R-07） |
| TC-WIN-13 | `scripts/rule-exec.test.mjs` | Task 1 | reject 在 <4 后补到 4 不判（P1-2） |
| TC-GLB-01 | `scripts/rule-exec.test.mjs` | Task 2 | `--rules` 单条 exit 2 |
| TC-GLB-02 | `scripts/rule-exec.test.mjs` | Task 2 | `a,a` 去重后 exit 2 |
| TC-GLB-03 | `scripts/rule-exec.test.mjs` | Task 2 | 缺账本 exit 2（路径断言平台无关） |
| TC-GLB-04 | `scripts/rule-exec.test.mjs` | Task 2 | 坏 JSON exit 2 |
| TC-GLB-05 | `scripts/rule-exec.test.mjs` | Task 2 | `at` 非法字符串 exit 2 |
| TC-GLB-06 | `scripts/rule-exec.test.mjs` | Task 2 | 缺 `at` exit 2 |
| TC-GLB-07 | `scripts/rule-exec.test.mjs` | Task 2 | 全局在飞 6 判红 |
| TC-GLB-08 | `scripts/rule-exec.test.mjs` | Task 2 | 分时执行 OK |
| TC-GLB-09 | `scripts/rule-exec.test.mjs` | Task 2 | 阈值 4 过 5 不过 |
| TC-GLB-10 | `scripts/rule-exec.test.mjs` | Task 2 | 同刻 release 先 |
| TC-GLB-11 | `scripts/rule-exec.test.mjs` | Task 2 | 同 sessionId 跨 rule 合法 |
| TC-GLB-12 | `scripts/rule-exec.test.mjs` | Task 2 | 未闭合判 UNCLOSED |
| TC-GLB-13 | `scripts/rule-exec.test.mjs` | Task 2 | 逗号/空格/空项解析 |
| TC-GLB-14 | `scripts/rule-exec.test.mjs` | Task 2 | `--rule` 与 `--rules` 互斥 |
| TC-DOC-01 | `scripts/rule-exec.test.mjs` | Task 4 | 命令表含 `--rules` |
| TC-DOC-02 | `scripts/rule-exec.test.mjs` | Task 4 | 失败补步表含 `OVER_ISSUE_GLOBAL` |
| TC-DOC-03 | `scripts/rule-exec.test.mjs` | Task 4 | ④ 段表格列数通过 |
| TC-DOC-04 | `scripts/rule-exec.test.mjs` | Task 4 | 补步行两列且回退可执行 |
| TC-DOC-05 | `scripts/rule-exec.test.mjs` | Task 4 | 降级节写明不传 queued |
| TC-RPT-01 | `scripts/rule-report.test.mjs` | Task 3 | peak=4 窗口化 |
| TC-RPT-02 | `scripts/rule-report.test.mjs` | Task 3 | peak=2 窗口化边界 |
| TC-RPT-03 | `scripts/rule-report.test.mjs` | Task 3 | peak=1 串行 |
| TC-RPT-04 | `scripts/rule-report.test.mjs` | Task 3 | 缺账本未度量且 SLOW 按 4 |
| TC-RPT-05 | `scripts/rule-report.test.mjs` | Task 3 | peak=0 未度量且 SLOW 按 4 |
| TC-RPT-06 | `scripts/rule-report.test.mjs` | Task 3 | 两因子性能归因 |
| TC-RPT-07 | `scripts/rule-report.test.mjs` | Task 3 | 600000ms 判 SLOW |
| TC-RPT-08 | `scripts/rule-report.test.mjs` | Task 3 | peak=3 用 780000 阈值 |
| TC-BUD-01 | `scripts/rule-report.test.mjs` | Task 5 | entries 四字段 |
| TC-BUD-02 | `scripts/rule-report.test.mjs` | Task 5 | 90% 只告警一次 |
| TC-BUD-03 | `scripts/rule-report.test.mjs` | Task 5 | 超预算收尾留 INCOMPLETE |
| TC-BUD-04 | `scripts/rule-exec.test.mjs` | Task 5 | 派发侧超预算 exit 2 |
| TC-BUD-05 | `scripts/rule-report.test.mjs` | Task 5 | 零用量不阻断 |
| TC-BUD-06 | `scripts/rule-report.test.mjs` | Task 5 | 收尾后补记 exit 2 |
| TC-BUD-07 | `scripts/rule-exec.test.mjs` | Task 5 | 49.9 放行 / 50 拦截 |
| TC-BUD-08 | `scripts/rule-report.test.mjs` | Task 5 | `--no-budget` 补记 exit 2 |
| TC-BUD-09 | `scripts/rule-report.test.mjs` | Task 5 | 积分三分行 |
| TC-SLOT-01 | `scripts/rule-exec.test.mjs` | Task 5 | 满 4 第 5 个 exit 3 |
| TC-SLOT-02 | `scripts/rule-exec.test.mjs` | Task 5 | 同会话未释放再占 exit 2 |
| TC-SLOT-03 | `scripts/rule-exec.test.mjs` | Task 5 | 第 3 次占槽 exit 2 |
| TC-SLOT-04 | `scripts/rule-exec.test.mjs` | Task 5 | 未占槽 release exit 2 |
| TC-SLOT-05 | `scripts/rule-exec.test.mjs` | Task 5 | 账本坏 JSON exit 2 |
| TC-SLOT-06 | `scripts/rule-exec.test.mjs` | Task 5 | 账本结构不合规 exit 2 |
| TC-SLOT-07 | `scripts/rule-exec.test.mjs` | Task 5 | 缺 roundId 不受影响 |
| TC-SLOT-08 | `scripts/rule-exec.test.mjs` | Task 5 | 新鲜锁重试后 exit 2 |
| TC-SLOT-09 | `scripts/rule-exec.test.mjs` | Task 5 | 陈旧锁清理后成功（Windows 待实跑） |
| TC-TMO-01 | `scripts/rule-exec.test.mjs` | Task 5 | exec 超时线两侧 |
| TC-TMO-02 | `scripts/rule-exec.test.mjs` | Task 5 | replay 超时线两侧 |
| TC-TMO-03 | `scripts/rule-exec.test.mjs` | Task 5 | 四条超时线常量 |
| TC-CHK-01 | `scripts/rule-exec.test.mjs` | Task 5 | 两个测试文件全绿 |
| TC-CHK-02 | `scripts/rule-exec.test.mjs` | Task 5 | 全量 `npm run check` |

## 附录 B：风险与观察点

| 风险 | 处置 |
|---|---|
| 窗口段聚合过宽（放过只占 1–2 槽） | `TC-WIN-02/03/11` 反向锁定；release 侧补位判据不动 |
| reject 逐条判会打红既有 2661 | `TC-WIN-13` 锁定「只看段内最大」；Global Constraints 禁止逐条 reject 检查 |
| 降级轮误传 `--queued` 被判红 | spec R-07：不自动豁免，`TC-WIN-12` 锁定；由人对照偏差账解释 |
| Windows 锁目录 mtime 行为 | spec R-06；`TC-SLOT-09` 标边界，实跑确认后再定必过 |
| 重写报告账本时事件 `at` 落在轮窗口外 | Task 3 Step 1 要求窗口内 `at` 或只写 `peak` 字段 |
| 文档与代码再次漂移 | `TC-DOC-01/02/05` 直接读 SKILL 文本断言，随 `npm run check` 常跑 |
| 工作区未提交改动混入 | 执行轮开工前看 `git status`；回滚前先 `git diff` 预检；本 plan 不 commit |

## 附录 C：审计 P2 处置（13 条）

| ID | 处置 |
|---|---|
| P2-1 | 已并入 Task 4 Step 3 第 4 项（SKILL `:80` 与 `:136` 两处旧口径）。 |
| P2-2 | spec §3 D-04 已改引 [SKILL.md:80](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L80)，不再引 PRD 不存在的句子。 |
| P2-3 | PRD `:132` 的锚点（`rule-report.mjs:1484`）确实指错函数；本设计轮不改 PRD，执行轮顺改为 `:1553`（一行）。 |
| P2-4 | testcase 中「原文」列的「」引号保留：不影响判定；执行轮若逐字比对再还原为反引号。 |
| P2-5 | 已并入 Task 3 Step 1（窗口内 `at` 或只写 `peak`）。 |
| P2-6 | 已修：testcase TC-GLB-03 路径断言改为 `replace(/\\/g,'/')` 归一化。 |
| P2-7 | 已修：本 plan 全部命令改为选项前置 `node --test --test-name-pattern "<p>" <file>`。 |
| P2-8 | 已并入 Task 2 Step 1（`twoRuleRoot()` / `writeSched()` 落点与形状）。 |
| P2-9 | 已修：回滚前先 `git diff` 预检，必要时 `git stash push -- <文件>`。 |
| P2-10 | 已修：Task 4/5 的 Expected 改为「`④ markdown 检查通过（N 个文件 / M 张表）`，N/M 由当次输出决定」。 |
| P2-11 | 已并入 Task 5 Step 1：执行轮把 `scripts/lib/rule-eval-state.test.mjs:282` 的用例名改为 `S6-RPT-STALE-01`（只改名字，不改断言）。 |
| P2-12 | 已修：testcase `**判据**` 行尾空白已清零。 |
| P2-13 | 已修：spec §5.3 补「50 只是建议值，`--budget` 覆盖、`--no-budget` 关闭」并引 SKILL `:157`。 |
