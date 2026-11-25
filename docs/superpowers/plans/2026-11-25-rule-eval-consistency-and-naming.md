# rule-eval 一致性与命名治理 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让 rule-eval 的文件名只承担最小业务 ID、正文与工具默认值一致、证据软点在报告里固定可查。

**Architecture:** 先抽公共的 runId 解析/序号分配与迁移入口（Task 1–2），再改 submissions 命名与版本前置（Task 3），随后隔离 replay-slim（Task 4）、修正 stale 判据（Task 5）、三层化报告目录（Task 6），最后补 BOM 门（Task 7）与正文/报告软点（Task 8）。每步先写失败测试，再最小实现，最后跑该文件测试与 `npm run check`。

**Tech Stack:** Node.js ESM、`node:test`、`node:assert/strict`、仓库既有 `scs`/`npm run check` 钩子。

**Spec:** `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design.md`

**Testcase:** `docs/superpowers/specs/2026-11-25-rule-eval-consistency-and-naming-design-testcase.md`

## Global Constraints

- 不改判分语义：一次通过门、执行度五项、理解度叶子口径、SLOW 门一律不动。
- 不改历史报告结论；历史平铺报告目录只识别、不迁移、不改名。
- 迁移脚本必须幂等、可 `--dry-run`、先全量校验后提交、失败整体回滚。
- `rule-run.test.mjs:573` 的「不得出现日期目录」断言与 runId 无关，**不得删改**。
- 正文改动只改措辞与固定串，不得顺手改判定规则。
- 每任务完成即跑对应测试文件；跨任务合入前跑 `npm run check`。
- 本 plan 的 `git commit` 步骤归**执行轮**，由用户授权后执行；本设计轮不 commit、不 push、不建分支。

---

### Task 1: runId 序号工具（去日期）

**Files:**
- Create: `scripts/lib/run-id.mjs`
- Modify: `scripts/rule-run.mjs:57-107`（`readRuns` 过滤 + record 生成段）
- Modify: `scripts/rule-exec.mjs:183-189`、`:354-413`（`readTaskRuns` 过滤 + recordExecRun 生成段）
- Modify: `scripts/lib/deviations.mjs`（复用 `appendDeviation`，不新增导出）
- Test: `scripts/rule-run.test.mjs`（新增/改造 `record` 用例）、`scripts/rule-exec.test.mjs`（新增 record 用例）

**Interfaces:**
- **Consumes:** 无
- **Produces:** `parseRunId(runId) -> { id, seq } | null`；`nextRunSeq(id, runIds) -> number`；`formatRunId(id, seq) -> string`

- [ ] **Step 1: 写失败测试（理解度与执行度各一条）**

```js
// scripts/rule-run.test.mjs
test('runId 去日期：连续两次 record 落 C01-01 / C01-02', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const a = recordRun('demo', 'C01', run({ modelId: 'M1', sessionId: 'S1' }), { understanding })
    const b = recordRun('demo', 'C01', run({ modelId: 'M1', sessionId: 'S2' }), { understanding })
    assert.equal(a.run.runId, 'C01-01')
    assert.equal(b.run.runId, 'C01-02')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-run.test.mjs`
Expected: FAIL（实际 `C01-20261125-01`）

- [ ] **Step 3: 新建 `scripts/lib/run-id.mjs`**

```js
const LEGACY = /^(.+)-(\d{8})-(\d+)$/
const CURRENT = /^([A-Za-z0-9_]+)-(\d+)$/

export function parseRunId(runId) {
  const s = String(runId ?? '')
  const legacy = LEGACY.exec(s)
  if (legacy && /^[A-Za-z0-9_]+$/.test(legacy[1])) return { id: legacy[1], seq: Number(legacy[3]) }
  const cur = CURRENT.exec(s)
  if (cur) return { id: cur[1], seq: Number(cur[2]) }
  return null
}

export const formatRunId = (id, seq) => `${id}-${String(seq).padStart(2, '0')}`

export function nextRunSeq(id, runIds) {
  let max = 0
  for (const rid of runIds) {
    const p = parseRunId(rid)
    if (p && p.id === id) max = Math.max(max, p.seq)
  }
  return max + 1
}
```

- [ ] **Step 4: 改 `rule-run.mjs` 的 record 生成段**

先把 `readRuns` 的过滤改成「只收有 `runId` 且 `parseRunId` 可解析的条目」，comparator 用 `String(a.run.runId ?? '')` 防哨兵文件抛错；再替换生成段：

```js
const existing = runs.map((r) => r.run.runId)
let seq = nextRunSeq(questionId, existing)
let runId = formatRunId(questionId, seq)
// 先把现状 :139 的 `const roundDir = join(runsDir(understanding), safeName(run.modelId))` 上移到此处
// 占位文件不参与 max，但会占位：新 run 跳到下一个空位，绝不覆盖
while (existsSync(join(roundDir, `${runId}.json`))) {
  seq += 1
  runId = formatRunId(questionId, seq)
}
// 对 id 非法 / 不可解析的现存文件名记偏差（spec FR-01 规则 3）
for (const p of listJsonFiles(roundDir)) {
  const rid = basename(p, '.json')
  if (!parseRunId(rid)) appendDeviation(understanding, { kind: 'run-id-unparseable', file: rid, at: new Date().toISOString() })
}
```

删除该函数内不再使用的 `today()` 局部变量（若他处仍用则保留导入）。

- [ ] **Step 5: 改 `rule-exec.mjs` 的 recordExecRun 生成段（同口径）**

把 `:411-413` 改成同一口径（占位跳位 + 非法 id 偏差写 `execution/deviations.json` 的 items）：

```js
let seq = nextRunSeq(taskId, runs.map((r) => r.run.runId))
let runId = formatRunId(taskId, seq)
while (existsSync(join(roundDir, `${runId}.json`))) {
  seq += 1
  runId = formatRunId(taskId, seq)
}
```

- [ ] **Step 6: 补边界测试并跑通**

覆盖：`TC-RUN-02`（部分删除不回填）、`TC-RUN-03`（全删回 01）、`TC-RUN-04`（非 run 占位跳到 04）、`TC-RUN-05`（99→100）、`TC-RUN-06`（执行度同口径）、`TC-RUN-13`（legacy 混排 → 02）、`TC-RUN-14`（非法 id 写 deviations）。

Run: `node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs`
Expected: PASS

- [ ] **Step 7: 提交**

```bash
git add scripts/lib/run-id.mjs scripts/rule-run.mjs scripts/rule-exec.mjs scripts/rule-run.test.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): runId 去日期并改全局 max+1 序号"
```

**完成判据：** `TC-RUN-01`～`TC-RUN-06`、`TC-RUN-13`、`TC-RUN-14` 全绿；`rule-run.test.mjs:573` 仍在。
**风险与回滚：** 序号解析误读 legacy → 回滚本任务提交；不触碰迁移。

### Task 2: runId 迁移入口 `migrate-run-ids`

**Files:**
- Modify: `scripts/rule-run.mjs`（新增导出 `migrateRunIds` 与 CLI 分派）
- Modify: `scripts/rule-run.mjs:993`（子命令白名单数组 `['record','judge','status','migrate']` 与其错误文案）
- Test: `scripts/rule-run.test.mjs`（迁移夹具 `tempMigrate` 扩展）

**Interfaces:**
- **Consumes:** Task 1 的 `parseRunId` / `formatRunId`
- **Produces:** `migrateRunIds(ruleId, { root, yes, dryRun }) -> { renamed, noop }`

- [ ] **Step 1: 写失败测试**

覆盖 `TC-RUN-15`（`--dry-run` 零落盘、打印 `rename a -> b`）、`TC-RUN-07`（两次 no-op、集合一致）、`TC-RUN-08`（冲突零改名）、`TC-RUN-09`（statusEvidence 缺失整体回滚）、`TC-RUN-10`（复述改名 + 文件内 runId 同步）、`TC-RUN-11`（全新型 no-op）、`TC-RUN-12`（日期目录不动）。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-run.test.mjs`
Expected: FAIL（无 `migrate-run-ids` 子命令）

- [ ] **Step 3: 实现两阶段迁移**

```js
// 伪代码骨架（执行轮补全实现；四步顺序不可调换）
export function migrateRunIds(ruleId, { root = REPO, yes = false, dryRun = false } = {}) {
  // 1) 扫描 runs/replays/submissions 与两份 manifest，构造 rename 计划
  // 2) 校验：每个 id 的 legacy -> new 映射唯一；statusEvidence 目标存在；否则 throw
  // 3) dryRun 逐行打印 `rename <from> -> <to>` 与计数后 return
  // 4) yes 才执行：先写副本校验，再 rename，最后重写 manifest 字段
}
```

映射：不能只去日期（跨日旧序号会撞）。按 `id` 分组、按 `(日期, 旧序号, 路径)` 升序重排为全局 `1..N`，得到唯一新 `runId`；复述 `<legacyRunId>-<replayerId>.json` → `<newRunId>-<replayerId>.json` 且文件内 `runId` 改写。

- [ ] **Step 4: CLI 分派**

在 `main` 中把 `sub` 加入白名单数组与错误文案：

```js
if (!['record', 'judge', 'status', 'migrate', 'migrate-run-ids'].includes(sub)) {
  throw fail(2, `未知子命令：${sub}（record / judge / status / migrate / migrate-run-ids）`)
}
// 其余子命令分派保持原样
if (sub === 'migrate-run-ids') return runMigrateRunIds(flags)
```

`runMigrateRunIds` 解析 `--rule/--root/--dry-run/--yes`。

- [ ] **Step 5: 跑测试**

Run: `node --test scripts/rule-run.test.mjs`
Expected: PASS

- [ ] **Step 6: 提交**

```bash
git add scripts/rule-run.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): 新增 migrate-run-ids 幂等迁移"
```

**完成判据：** `TC-RUN-07`～`TC-RUN-12`、`TC-RUN-15` 全绿。
**风险与回滚：** 迁移半途失败 → 复用既有两阶段迁移（`scripts/rule-run.mjs:627` 的「计划 → 校验 → 提交」）：先在内存构造 rename 计划并全量校验，任一失败即零落盘，不靠 `git checkout` 兜底。

### Task 3: submissions 去版本前缀 + 版本前置

**Files:**
- Modify: `scripts/rule-exec.mjs:381-457`（文件名两处）
- Modify: `scripts/rule-exec.mjs`（新增 `migrateSubmissions` 与 `runMigrateSubmissions`）
- Modify: `scripts/rule-exec.mjs:2112`（子命令白名单数组与错误文案）
- Modify: `scripts/rule-clean.mjs`（**新增** `cleanByVersion(dataRoot, version)`；不是改造 `:129-155` 的 `collectModelTargets`）
- Modify: `scripts/rule-report.mjs:994-1105`（`--init` / `--reopen` 版本不一致先清）
- Test: `scripts/rule-exec.test.mjs`、`scripts/rule-report.test.mjs`

**Interfaces:**
- **Consumes:** Task 2（`linkedRunId` 已是新 runId）
- **Produces:** `migrateSubmissions(ruleId, { root, yes, dryRun })`；`assertGitClean()`；`cleanByVersion(dataRoot, version)`

- [ ] **Step 1: 写失败测试**（`TC-SUB-01`～`TC-SUB-07`）

关键断言：文件名 `^T01-E1-\d{2}\.json$` 且不含 `--`；跨版本同名迁移 exit 非 0；git 脏时 stderr 精确 `清理前置失败：git 工作区不干净，请先提交或 stash`；`--init` / `--reopen` 同规则。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`
Expected: FAIL

- [ ] **Step 3: 改落盘文件名**

```js
// rule-exec.mjs rejected 与 accepted 两处
const file = join(subDir, `${submissionId}.json`)
```

- [ ] **Step 4: 实现 `migrate-submissions` 与冲突检测**

冲突键 = `submissionId`，范围 = 同 rule × 同模型 × 全部 specVersion 目录；命中即 `throw fail(2, ...)`，零改名。同时把 `migrate-submissions` 加入 `rule-exec.mjs:2112` 的白名单数组与错误文案：

```js
if (![..., 'migrate-submissions'].includes(sub)) {
  throw fail(2, `未知子命令：${sub}（… / migrate-submissions）`)
}
if (sub === 'migrate-submissions') return runMigrateSubmissions(flags)
```

- [ ] **Step 5: 实现 git 干净门与版本清理**

```js
function assertGitClean(root) {
  const r = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' })
  if (r.status !== 0 || r.stdout.trim()) {
    throw failReport(2, '清理前置失败：git 工作区不干净，请先提交或 stash')
  }
}
```

`initRun` / `reopenRun` 在 `clearForRuleChange` 路径前调用 `assertGitClean`；`tasks.json.version` 与 `manifest.version` 不一致时调用新增的 `cleanByVersion`，先清旧版本 submissions/runs/replays。`cleanByVersion` 是本任务在 `rule-clean.mjs` 顶部新增的导出函数，与既有 `collectModelTargets` 并列，不改后者。

- [ ] **Step 6: 跑测试并提交**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs scripts/rule-clean.test.mjs`
Expected: PASS

```bash
git add scripts/rule-exec.mjs scripts/rule-clean.mjs scripts/rule-report.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): submissions 去版本前缀并加版本前置"
```

**完成判据：** `TC-SUB-01`～`TC-SUB-07` 全绿。
**风险与回滚：** 跨版本同名被删 → 迁移前 `--dry-run` 出冲突清单；回滚提交，不手工改文件。

### Task 4: replay-slim 按 roundId 隔离

**Files:**
- Modify: `scripts/rule-exec.mjs:676-688`（读写结构）
- Modify: `scripts/rule-exec.mjs:1642-1690`（`runReplayInput` 传 roundId、写入顺序）
- Modify: `scripts/rule-report.mjs:668-731`（只读本轮键）
- Test: `scripts/rule-exec.test.mjs`（含既有单参调用点 `readReplaySlim(dir)` `:1460-1465`、`:1555`，需同步改为带 `roundId` 或保留兼容重载）、`scripts/rule-report.test.mjs`

**Interfaces:**
- **Consumes:** Task 3（活动轮指针与 `roundId`）
- **Produces:** `readReplaySlim(execDir, roundId)`、`writeReplaySlim(execDir, roundId, value)`

- [ ] **Step 1: 写失败测试**（`TC-SLIM-01`～`TC-SLIM-08`）

关键断言：`rounds[<roundId>]` 分键；legacy 扁平结构标 `replay-slim:legacy`；`--reopen` 新键旧键并存；dump 失败状态不回滚且记 `slim-state-before-dump`。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`
Expected: FAIL

- [ ] **Step 3: 改读写结构**

```js
export function readReplaySlim(execDir, roundId) {
  const p = replaySlimPath(execDir)
  if (!existsSync(p)) return { used: false, checklistSha: null, fallback: [] }
  const v = readJson(p)
  if (!v.rounds) return { ...legacyShape(v), legacy: true }
  return v.rounds[roundId] ?? { used: false, checklistSha: null, fallback: [] }
}
```

写入时 `{ rounds: { ...(old.rounds ?? {}), [roundId]: value } }`。

- [ ] **Step 4: 报告只读本轮键**

`replaySlimStats(root, rule, { modelId, roundId })` 从活动轮指针取 `roundId`；缺键写「本轮未登记」。

- [ ] **Step 5: 跑测试并提交**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`
Expected: PASS

```bash
git add scripts/rule-exec.mjs scripts/rule-report.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): replay-slim 状态按 roundId 隔离"
```

**完成判据：** `TC-SLIM-01`～`TC-SLIM-08` 全绿。
**风险与回滚：** 旧扁平文件被误当本轮 → 保留 legacy 分支与观察项；回滚提交即可。

### Task 5: stale 判据按本轮模型 + `infer` 字段

**Files:**
- Modify: `scripts/lib/rule-eval-state.mjs:235-257`（`reportState`）
- Modify: `scripts/lib/rule-eval-state.mjs`（`loadRuleState` 透传 `currentModel`）
- Modify: `scripts/rule-eval-status.mjs:103-127`（`toRuleOut` JSON 输出 `report.infer`）、`:141`（人类可读行追加 `infer=`，或把 TC-STALE-04 判据限定为 `--json`）
- Test: `scripts/rule-eval-status.test.mjs`

**Interfaces:**
- **Consumes:** Task 4（roundId 与报告路径）
- **Produces:** `reportState(..., { currentModel, infer })`；输出字段 `report.infer: 'model' | 'legacy'`

- [ ] **Step 1: 写失败测试**（`TC-STALE-01`～`TC-STALE-08`）

关键断言：只出本轮模型报告 → `report: current`；他模型报告不算；缺 `run.json.modelId` → `infer: "legacy"`；`basis` 仍为 `mtime`/`existence`。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-eval-status.test.mjs`
Expected: FAIL

- [ ] **Step 3: 改判据**

```js
// currentModel 在证据里完全不存在 → 直接 stale/missing，避免空集合 some() 恒 false 误判 current
if (currentModel && !evidence.models.some((m) => m.model === currentModel)) {
  return { state: 'missing', path: null, basis: mode, infer: 'model' }
}
const modelsToCheck = currentModel
  ? evidence.models.filter((m) => m.model === currentModel)
  : evidence.models.filter((m) => m.kind === 'complete')
```

只有 `modelsToCheck` 的报告缺失才 `stale`；`infer` 单独回传，不写进 `basis`。

- [ ] **Step 4: 跑测试并提交**

Run: `node --test scripts/rule-eval-status.test.mjs`
Expected: PASS

```bash
git add scripts/lib/rule-eval-state.mjs scripts/rule-eval-status.mjs scripts/rule-eval-status.test.mjs
git commit -m "fix(rule-eval): stale 只校验本轮模型报告并拆出 infer"
```

**完成判据：** `TC-STALE-01`～`TC-STALE-08` 全绿。
**风险与回滚：** 无 `--current-model` 时行为变化 → 用 `run.json.modelId` 推断；回滚提交。

### Task 6: 报告目录三层化 + 版本级 index

**Files:**
- Modify: `scripts/rule-report.mjs:539`（`reportDirFor`）
- Modify: `scripts/rule-report.mjs:550`（`defaultReportPath`）、`:991`（`resolveReportDir`）、`:1036`、`:1089`（`initRun` / `reopenRun` 调用点）
- Modify: `scripts/rule-report.mjs`（新增 `writeVersionIndex`）
- Modify: `scripts/lib/rule-eval-state.mjs`（新增 `reportRoundDirs`）
- Modify: `scripts/rule-clean.mjs:149-155`、`:308-325`（改用统一发现函数）
- Test: `scripts/rule-report.test.mjs`、`scripts/rule-eval-status.test.mjs`、`scripts/rule-clean.test.mjs`

**Interfaces:**
- **Consumes:** Task 5（报告状态与路径）
- **Produces:** `reportRoundDirs(root, rule) -> [{ path, roundId, version, layout }]`；`writeVersionIndex(root, rule, version)`

- [ ] **Step 1: 写失败测试**（`TC-DIR-01`～`TC-DIR-07`）

关键断言：路径 `rule/demo/v15/R1/rule-four-dim-report-M.md`；`index.md` 去重追加；原子写失败 exit 1 且旧 index 不变；legacy 目录识别不改名；`roundId` = stamp 且 basename 一致。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-report.test.mjs scripts/rule-eval-status.test.mjs scripts/rule-clean.test.mjs`
Expected: FAIL

- [ ] **Step 3: 改 `reportDirFor` 与 index**

```js
export const reportDirFor = (root, rule, startedAt = new Date(), version) => {
  // version 禁止缺省为 undefined：取不到就 exit 2，不写 `…/undefined/…`
  if (!version) throw failReport(2, '缺 specVersion：给 --spec-version，或在 execution/tasks.json 写 version')
  return join(root, 'docs', 'reports', 'evaluation', 'rule', rule, version, stamp(new Date(startedAt)))
}
```

`initRun` / `reopenRun` 已有 `sv` 变量，直接传入；`defaultReportPath` / `resolveReportDir` 从 `readJsonIf(join(ruleDir,'execution','tasks.json'))?.version` 取值，取不到按上面 exit 2。

`writeVersionIndex` 读旧 `index.md`、按 `roundId` 去重、写 `index.md.tmp` 后 `renameSync`。既有 `rule-report-index.mjs`（`skills/rule-eval/SKILL.md:244`，≥3 模型 folder 级模型表）与新的 version 级 index 分属两层：保留前者作 folder 级模型表，新 index 用独立小节标题「轮次索引」，plan 的 Files 不改 `rule-report-index.mjs`。

- [ ] **Step 4: 统一目录发现与 clean 匹配**

```js
import { readdirSync, statSync } from 'node:fs'
const hasReport = (p) => readdirSync(p).some((f) => /^rule-four-dim-report-.*\.md$/.test(f))

export function reportRoundDirs(root, rule) {
  const base = join(root, 'docs', 'reports', 'evaluation', 'rule')
  const out = []
  for (const name of safeListDirs(base)) {
    const p = join(base, name)
    if (name === rule) {
      // 新布局：<rule>/<version>/<roundId>/
      for (const version of safeListDirs(p)) {
        for (const roundId of safeListDirs(join(p, version))) {
          const rp = join(p, version, roundId)
          if (hasReport(rp)) out.push({ path: rp, roundId, version, layout: 'new' })
        }
      }
    } else if (name.endsWith(`-${rule}-four-dim`) && hasReport(p)) {
      // legacy 平铺：<stamp>-<rule>-four-dim/
      out.push({ path: p, roundId: name, version: null, layout: 'legacy' })
    }
  }
  return out
}
```

`rule-clean --reports` 与 `rule-eval-status` 均改用该函数。

- [ ] **Step 5: 跑测试并提交**

Run: `node --test scripts/rule-report.test.mjs scripts/rule-eval-status.test.mjs scripts/rule-clean.test.mjs`
Expected: PASS

```bash
git add scripts/rule-report.mjs scripts/lib/rule-eval-state.mjs scripts/rule-clean.mjs scripts/*.test.mjs
git commit -m "feat(rule-eval): 报告目录三层化并自动生成版本 index"
```

**完成判据：** `TC-DIR-01`～`TC-DIR-07` 全绿。
**风险与回滚：** 历史报告被误迁移 → 只识别不改名；回滚提交。

### Task 7: 源文件零 BOM 门

**Files:**
- Modify: `scripts/check-all.mjs`（④ 段新增源文件扫描）
- Modify: `scripts/rule-exec.test.mjs:1`（清除行首 BOM）
- Create: `scripts/check-all.test.mjs`（BOM 属检查器行为，用例放这里；`scripts/check-all.mjs` 自身仍由 `npm run check` 验证）

**Interfaces:**
- **Consumes:** 无
- **Produces:** ④ 段新增 finding `文件带 UTF-8 BOM`（含非 `.md` 源文件）

- [ ] **Step 1: 先跑一次全量 BOM 扫描列存量**

Run: `node -e "const fs=require('fs');const r=require('path');const walk=(d)=>fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(r.join(d,e.name)):[r.join(d,e.name)]);for(const root of ['scripts','skills','tools'])for(const f of walk(root)){if(!/\.(mjs|js|cjs|json|md|css|html|yml|yaml)$/.test(f))continue;const b=fs.readFileSync(f).subarray(0,3);if(b[0]===0xEF&&b[1]===0xBB&&b[2]===0xBF)console.log(f)}"`
Expected: 至少列出 `scripts/rule-exec.test.mjs`

- [ ] **Step 2: 清除存量 BOM**

Run: `node -e "const fs=require('fs');const p='scripts/rule-exec.test.mjs';const b=fs.readFileSync(p);let i=0;while(b[i]===0xEF&&b[i+1]===0xBB&&b[i+2]===0xBF)i+=3;fs.writeFileSync(p,b.subarray(i))"`
Expected: 再跑 Step 1 输出为空

- [ ] **Step 3: 写失败测试**（`TC-BOM-01`～`TC-BOM-06`）

覆盖：`scripts/` 下 `.mjs` 带 BOM 判红；`skills/` 下 `.json` 判红；`tools/` 下 `.html` 判红；`docs/`、`.session/`、`tmp/` 不判红。

- [ ] **Step 4: 改 `check-all.mjs` ④ 段**

按 spec 矩阵增加 `walkFiles` 扫描与首 3 字节判定；复用现有 `openSync/readSync` 写法。

- [ ] **Step 5: 跑检查**

Run: `npm run check`
Expected: ④ 段通过，无 BOM finding

- [ ] **Step 6: 提交**

```bash
git add scripts/check-all.mjs scripts/rule-exec.test.mjs scripts/check-all.test.mjs
git commit -m "feat(check): 源文件零 BOM 门并清除存量 BOM"
```

**完成判据：** `TC-BOM-01`～`TC-BOM-06` 全绿；`npm run check` 通过。
**风险与回滚：** 门上线即红 → 先按 Step 1 清单修存量；回滚提交并恢复 BOM 文件原状。

### Task 8: 正文口径对齐 + 报告固定软点

**Files:**
- Modify: `skills/rule-eval/SKILL.md:79`、`:252`、`:277`、`:82` 起（复述与拒收口径）
- Modify: `skills/rule-eval/SKILL.md:61`、`:242`、`:286`、`:288`（旧报告目录 / `specVersion--` 路径描述，随 FR-02/FR-10 同步）
- Modify: `skills/rule-eval/references/lessons.md:66`、`:68`
- Modify: `skills/rule-eval/assets/report-template.md`（新增三条固定标签）
- Modify: `scripts/rule-report.mjs:185`（渲染软点区）
- Test: `scripts/rule-report.test.mjs`（模板含三条标签；渲染结果含标签）

**Interfaces:**
- **Consumes:** Task 6（报告渲染路径）
- **Produces:** 模板固定串 `证据软点：稳定性判定来源` / `证据软点：单模型三上下文` / `证据软点：复述派发口径`；`{{evidenceSoftPoints}}` 占位符

- [ ] **Step 1: 写失败测试**（`TC-TXT-01`～`TC-TXT-05`、`TC-NOTE-01`～`TC-NOTE-04`、`TC-DISP-01`～`TC-DISP-02`、`TC-REP-01`～`TC-REP-03`）

关键断言：`rule-exec.mjs` 仍 `flags.mode ?? 'full'`；SKILL 含「复述默认读整条规则；`--mode slim` 才用义务清单」；旧独占串 0 命中；含「落账类拒收」「不落账类拒收」；报告含三条精确标签与「已登记，不等于已审计」；模板缺标签时 `npm run check` 红。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-report.test.mjs`
Expected: FAIL

- [ ] **Step 3: 改 SKILL.md 复述段**

**只替换首句**，保留原行后续「一致只证…」与「回退路径…」两句证据强度与观察项要求。首句改为与 AC-08 完全一致的字面（不含 `replay-input ` 前缀）：

```md
复述默认读整条规则；`--mode slim` 才用义务清单；清单生成失败自动回退整条规则。复述方仍不看自证（selfCheck）。
```

同步改 `:79` 的「派出 3 个复述 agent（只看清单 + 答案）」表述；同批把 `:61`（`<stamp(startedAt)>-<id>-four-dim/`）、`:242`（`<stamp>-<rule>-four-dim/…`）、`:286`（`<specVersion>--<submissionId>.json`）、`:288`（`<YYYYMMDDHHmmss>-<rule>-four-dim/`）改为新口径或标 legacy。

- [ ] **Step 4: 改拒收措辞（SKILL.md:79 / :252 / lessons.md:66 / :68）**

统一为「落账类拒收 … 需 `--note`；不落账类拒收（包壳/要素层）不落账、不计 attempt、无需 note」。

- [ ] **Step 5: 增派发纪律与失败补步表行**

在 `SKILL.md:82` 起的失败补步表加：

```md
| `复述与脚本判定不一致` | 换新 `sessionId` 重派；仍不一致记归因，不改判分器 |
```

并把「agent 直写要素文件、编排方不得转录」「预检只拒收退回、不得自动对齐脚本判定」写进执行度段。

- [ ] **Step 6: 模板与渲染加三条软点**

`report-template.md` 加 `{{evidenceSoftPoints}}`；`rule-report.mjs` 渲染三条固定标签；`rule-report.test.mjs` 断言模板含三条标签。

- [ ] **Step 7: 跑测试并提交**

Run: `node --test scripts/rule-report.test.mjs && npm run check`
Expected: PASS

```bash
git add skills/rule-eval/SKILL.md skills/rule-eval/references/lessons.md skills/rule-eval/assets/report-template.md scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "docs(rule-eval): 对齐复述/拒收口径并固定证据软点"
```

**完成判据：** `TC-TXT-*`、`TC-NOTE-*`、`TC-DISP-*`、`TC-REP-*` 全绿；`npm run check` 通过；`Grep 'specVersion>--' skills/rule-eval/SKILL.md` 0 命中；`Grep '-four-dim/' skills/rule-eval/SKILL.md` 只剩 legacy 说明行。
**风险与回滚：** 正文改多改少 → 只改措辞不改判定；回滚提交。

---

## 附录 A 功能点 / 用例落点表

> 说明：`check-plan map` 以 testcase 中出现的用例 ID 为准；本表覆盖全部 65 条。`check-plan size` 曾把 testcase 的「验收 AC-」「建议 G-」首列误计为用例 ID（90/80），已把这两类首列加中文前缀，现为 65/80。

| 用例 ID | 落点 Task | 覆盖对象 |
|---|---|---|
| TC-RUN-01 | Task 1 | AC-01 连续两次去日期 |
| TC-RUN-02 | Task 1 | AC-02 部分删除不回填 |
| TC-RUN-03 | Task 1 | AC-02 全删回 01 |
| TC-RUN-04 | Task 1 | 非 run 占位跳号 |
| TC-RUN-05 | Task 1 | 99→100 三位 |
| TC-RUN-06 | Task 1 | 执行度同口径 |
| TC-RUN-07 | Task 2 | AC-03 幂等与集合一致 |
| TC-RUN-08 | Task 2 | AC-03 legacy 同日冲突 |
| TC-RUN-09 | Task 2 | AC-03 statusEvidence 缺失回滚 |
| TC-RUN-10 | Task 2 | 复述改名与 runId 同步 |
| TC-RUN-11 | Task 2 | 全新型 no-op |
| TC-RUN-12 | Task 2 | legacy 日期目录不动 |
| TC-RUN-13 | Task 1 | legacy + 新格式混排 |
| TC-RUN-14 | Task 1 | 非法 id 写 deviations |
| TC-RUN-15 | Task 2 | migrate-run-ids --dry-run |
| TC-SUB-01 | Task 3 | AC-04 accepted 去前缀 |
| TC-SUB-02 | Task 3 | 落账类拒收去前缀 |
| TC-SUB-03 | Task 3 | 跨版本同名冲突中止 |
| TC-SUB-04 | Task 3 | --init 版本清理 |
| TC-SUB-05 | Task 3 | git 脏固定串 |
| TC-SUB-06 | Task 3 | 换版本 attempt 重置 |
| TC-SUB-07 | Task 3 | --reopen 同规则 |
| TC-BOM-01 | Task 7 | AC-05 scripts 带 BOM 判红 |
| TC-BOM-02 | Task 7 | AC-05 删除后不复报 |
| TC-BOM-03 | Task 7 | AC-05 既有 BOM 已清 |
| TC-BOM-04 | Task 7 | skills 下 .json 判红 |
| TC-BOM-05 | Task 7 | docs/.session/tmp 不纳入 |
| TC-BOM-06 | Task 7 | tools 下 .html 判红 |
| TC-SLIM-01 | Task 4 | AC-06 跨轮不串味 |
| TC-SLIM-02 | Task 4 | legacy 扁平结构 |
| TC-SLIM-03 | Task 4 | 同轮末次为准 |
| TC-SLIM-04 | Task 4 | 回退写 used=false |
| TC-SLIM-05 | Task 4 | finish 后键固化 |
| TC-SLIM-06 | Task 4 | 缺键按未登记 |
| TC-SLIM-07 | Task 4 | --reopen 新键旧键并存 |
| TC-SLIM-08 | Task 4 | dump 失败状态不回滚 |
| TC-STALE-01 | Task 5 | AC-07 本轮模型 current |
| TC-STALE-02 | Task 5 | 他模型报告不算 |
| TC-STALE-03 | Task 5 | 空目录 stale |
| TC-STALE-04 | Task 5 | 无参推断模型 |
| TC-STALE-05 | Task 5 | infer=legacy |
| TC-STALE-06 | Task 5 | mtime vs existence |
| TC-STALE-07 | Task 5 | 不跨目录凑数 |
| TC-STALE-08 | Task 5 | 新旧布局选最新轮 |
| TC-TXT-01 | Task 8 | AC-08 代码默认 full |
| TC-TXT-02 | Task 8 | AC-08 正文固定串 |
| TC-TXT-03 | Task 8 | AC-08 旧独占串 0 命中 |
| TC-TXT-04 | Task 8 | --mode foo exit 2 |
| TC-TXT-05 | Task 8 | 不看自证保留 |
| TC-NOTE-01 | Task 8 | AC-09 二分措辞 |
| TC-NOTE-02 | Task 8 | 旧并列句不同段 |
| TC-NOTE-03 | Task 8 | note 截断 200 |
| TC-NOTE-04 | Task 8 | 包壳拒收不落账 |
| TC-DISP-01 | Task 8 | AC-12 三条纪律 |
| TC-DISP-02 | Task 8 | AC-12 无许可表述 |
| TC-REP-01 | Task 8 | AC-10 三条精确标签 |
| TC-REP-02 | Task 8 | 模板红 / 运行时 INCOMPLETE |
| TC-REP-03 | Task 8 | fallback 条数与版本 |
| TC-DIR-01 | Task 6 | AC-11 三层路径 + index |
| TC-DIR-02 | Task 6 | index 追加不覆盖 |
| TC-DIR-03 | Task 6 | legacy 不迁移可识别 |
| TC-DIR-04 | Task 6 | clean 双布局匹配 |
| TC-DIR-05 | Task 6 | index 按 roundId 排序 |
| TC-DIR-06 | Task 6 | index 写失败退 1 |
| TC-DIR-07 | Task 6 | init/reopen 双 stamp |
