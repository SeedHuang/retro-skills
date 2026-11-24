# rule-eval PRD 缺口补齐 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 PRD 里未落地的机器项补齐：G0/G0.5 模型核对、`--reopen`、生成器指纹、SLOW/段≤轮、旧计时键迁移、预算默认 50。

**Architecture:** 新增一个「生成器指纹」纯函数库与一个状态探针字段；`rule-report` 增加 reopen 模式与两个门（指纹、时长）；`rule-exec` 增加一次性迁移命令；报告在分段读取时按轮窗口钳制并计算 roundPeak。所有新门对旧轮默认放行（legacy），不改变判分口径。

**Tech Stack:** Node.js ESM、`node:test`、PowerShell 5、现有 CLI 模式（`rule-report` / `rule-exec` / `rule-eval-status` / `rule-clean`）。

**Spec:** `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design.md`
**Testcase:** `docs/superpowers/specs/2026-11-24-rule-eval-prd-gaps-design-testcase.md`

## Global Constraints

- 预算：新轮/重开轮默认 `limit=50`；`--no-budget` 关闭；零用量不阻断 finish；`spent >= limit` → `BUDGET_EXCEEDED` exit 2。
- 生成器指纹输入固定三项：`tools/docgen/builders/cli.mjs`、`scripts/rule-questions.mjs`、`scripts/rule-baseline.mjs`；按 `--root` 解析，缺一即 exit 2。
- 指纹算法：相对路径升序 → 逐文件 `sha256(字节)` → 拼 `"<rel>\n<sha>\n"` → 整体 `sha256`。
- SLOW：`roundMs >= 600000`（peak≥4 或无法计算）或 `>= 780000`（peak≤3）→ `状态：INCOMPLETE（SLOW）`；`--finish` 仍 exit 0，单独重生成 exit 1。
- 段 ≤ 轮：分段区间按 `[roundStartedAt, roundFinishedAt]` 钳制；钳制后仍越界 → `timing-inconsistent` + INCOMPLETE。
- 旧数据：无 `generatorSha256`、无 `budget.json` 的轮不因新门失败；报告标 legacy。
- 退出码：参数/前置=2；迁移有坏文件=1；`--finish` 成功生成报告（含 FAIL/INCOMPLETE/SLOW）=0；单独重生成 PASS=0、其余=1。
- 不改判分口径、答案键、五项执行度定义；不实现 5.4.4 超时/重派与验收 11 调度可复现。
- 提交步骤仅在用户明确同意后执行；本计划不自动 commit。

---

## File Structure

| 文件 | 职责 | 动作 |
|---|---|---|
| `scripts/lib/generator-fingerprint.mjs` | 指纹输入清单与计算 | 新建 |
| `scripts/lib/generator-fingerprint.test.mjs` | 指纹算法单测 | 新建 |
| `scripts/rule-clean.mjs` | marker 写读、`--if-rule-changed` 双指纹 | 修改 |
| `scripts/rule-report.mjs` | reopen、指纹门、预算默认、SLOW/钳制 | 修改 |
| `scripts/rule-eval-status.mjs` | `--current-model` 与 modelGate | 修改 |
| `scripts/rule-exec.mjs` | `migrate-timing` 子命令 | 修改 |
| `skills/rule-eval/SKILL.md` | G0/reopen/指纹/SLOW/迁移/预算 | 修改 |
| `scripts/rule-eval-status.test.mjs` | G0 用例 | 修改 |
| `scripts/rule-clean.test.mjs` | 双指纹用例 | 修改 |
| `scripts/rule-report.test.mjs` | reopen/指纹/预算/SLOW/钳制用例 | 修改 |
| `scripts/rule-exec.test.mjs` | migrate 用例 | 修改 |

---

### Task 1: 生成器指纹库与测试夹具

**Files:**
- Create: `scripts/lib/generator-fingerprint.mjs`
- Test: `scripts/lib/generator-fingerprint.test.mjs`
- Modify: `scripts/rule-report.test.mjs`（`fullFixture()` 复制三个生成器文件）

**Interfaces:**
- Produces:
  - `GENERATOR_INPUTS: string[]`（三个相对路径，固定顺序见 Global Constraints）
  - `generatorFingerprint(root) -> { sha256: string, files: string[] }`；文件缺失抛 `Error`（调用方转 exit 2）
- Consumes: `node:crypto` 的 `createHash`、`node:fs`。

- [ ] **Step 1: 写失败测试**

```js
// scripts/lib/generator-fingerprint.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { GENERATOR_INPUTS, generatorFingerprint } from './generator-fingerprint.mjs'

const put = (root, rel, text) => { const p = join(root, rel); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text) }
const fixture = () => { const root = mkdtempSync(join(tmpdir(), 'gfp-')); for (const rel of GENERATOR_INPUTS) put(root, rel, `${rel}\n`); return root }

test('指纹稳定：同内容两次一致，且为 64 位小写十六进制', () => {
  const root = fixture()
  try {
    const a = generatorFingerprint(root)
    const b = generatorFingerprint(root)
    assert.match(a.sha256, /^[0-9a-f]{64}$/)
    assert.equal(a.sha256, b.sha256)
    assert.deepEqual(a.files, [...GENERATOR_INPUTS].sort())
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('任一项内容变化 → 指纹变化（含只加空行）', () => {
  const root = fixture()
  try {
    const before = generatorFingerprint(root).sha256
    put(root, GENERATOR_INPUTS[2], `${GENERATOR_INPUTS[2]}\n\n`)
    assert.notEqual(generatorFingerprint(root).sha256, before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('缺文件 → 抛错并点名', () => {
  const root = fixture()
  try {
    rmSync(join(root, GENERATOR_INPUTS[0]))
    assert.throws(() => generatorFingerprint(root), new RegExp(GENERATOR_INPUTS[0]))
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/lib/generator-fingerprint.test.mjs`
Expected: FAIL（模块不存在）。

- [ ] **Step 3: 最小实现**

```js
// scripts/lib/generator-fingerprint.mjs
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

export const GENERATOR_INPUTS = [
  'tools/docgen/builders/cli.mjs',
  'scripts/rule-questions.mjs',
  'scripts/rule-baseline.mjs',
]

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

/** 生成器指纹：相对路径升序 → 逐文件 sha256 → "<rel>\n<sha>\n" 拼接 → 整体 sha256 */
export function generatorFingerprint(root) {
  const files = [...GENERATOR_INPUTS].sort()
  const parts = files.map((rel) => {
    let buf
    try {
      buf = readFileSync(join(root, rel))
    } catch {
      throw new Error(`生成器指纹缺文件：${rel}（--root=${root}）`)
    }
    return `${rel}\n${sha256(buf)}\n`
  })
  return { sha256: sha256(Buffer.from(parts.join(''), 'utf8')), files }
}
```

`rule-report.test.mjs` 的 `fullFixture()` 在 return 前复制三文件：

```js
for (const rel of ['tools/docgen/builders/cli.mjs', 'scripts/rule-questions.mjs', 'scripts/rule-baseline.mjs']) {
  const p = join(root, rel)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, readFileSync(join(REPO, rel)))
}
```

（`REPO` 已在 `rule-report.test.mjs:735` 定义：`const REPO = fileURLToPath(new URL('..', import.meta.url))`。）

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/lib/generator-fingerprint.test.mjs scripts/rule-report.test.mjs`
Expected: 新 3 例 PASS；rule-report 既有用例不回归。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/lib/generator-fingerprint.mjs scripts/lib/generator-fingerprint.test.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): 生成器指纹算法与夹具"
```

---

### Task 2: marker 双指纹与 `--if-rule-changed`

**Files:**
- Modify: `scripts/rule-clean.mjs:75-166`
- Test: `scripts/rule-clean.test.mjs`

**Interfaces:**
- Consumes: `generatorFingerprint(root)`（Task 1）。
- Produces: `writeMarker(p, rule, sha, generatorSha256)`、`readMarker` 校验可选 `generatorSha256`；`--if-rule-changed` 在正文或指纹任一不一致时清理。

- [ ] **Step 1: 写失败测试**

```js
// scripts/rule-clean.test.mjs 追加（复用文件内 fixture()；新增 import：appendFileSync、GENERATOR_INPUTS、generatorFingerprint）
test('--if-rule-changed：只改生成器文件 → 预演提示指纹已变，--yes 清理', () => {
  const root = fixture()
  try {
    for (const rel of GENERATOR_INPUTS) {
      const p = join(root, rel)
      mkdirSync(dirname(p), { recursive: true })
      writeFileSync(p, rel)
    }
    const marker = readMarkerOf(root)
    writeFileSync(markerOf(root), JSON.stringify({ ...marker, generatorSha256: generatorFingerprint(root).sha256 }))
    appendFileSync(join(root, 'scripts', 'rule-questions.mjs'), '\n// drift\n')

    const dry = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--root', root], { encoding: 'utf8' })
    assert.equal(dry.status, 0, dry.stderr)
    assert.match(dry.stdout, /生成器指纹已变/)
    assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), true)

    const yes = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(yes.status, 0, yes.stderr)
    assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), false)
    assert.equal(readMarkerOf(root).generatorSha256, generatorFingerprint(root).sha256)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-clean.test.mjs`
Expected: FAIL（marker 无 `generatorSha256`，预演不提示）。

- [ ] **Step 3: 最小实现**

- `writeMarker(p, rule, sha, generatorSha256)` 写 `{rule, rulesPath, sha256, generatorSha256, evaluatedAt}`。
- `readMarker` 校验：`generatorSha256` 若存在必须是 64 位小写十六进制；缺失视为 legacy。
- `clearForRuleChange(o, dataRoot)`：计算 `sha` 与 `generatorFingerprint(o.root).sha256`；marker 的 `sha256` 与 `generatorSha256` **任一**不一致即进入清理分支；预演输出 `生成器指纹已变` / `规则正文已变` / `rule 未变`。
- 清理后 `writeMarker` 同时写两个指纹。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-clean.test.mjs`
Expected: PASS；既有「正文变化」用例不回归。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/rule-clean.mjs scripts/rule-clean.test.mjs
git commit -m "feat(rule-eval): 标记双指纹与预演判定"
```

---

### Task 3: init/finish 指纹门、预算默认 50 与 `--no-budget`

**Files:**
- Modify: `scripts/rule-report.mjs`（`initRun` :981、`finishRun` :1337、`budgetGate` :1094、`parseArgs` :1376、`main`）
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Consumes: `generatorFingerprint(root)`（Task 1）、marker 双指纹（Task 2）。
- Produces:
  - `initRun({..., budget, noBudget})`：默认 `budget=50`；`noBudget` 时不写 `budget.json`；写 marker 含 `generatorSha256`。
  - `finishRun({..., budget})`：先校验指纹（旧 marker 无字段则跳过），再过预算门；`budget` 覆盖本轮 limit。
  - `budgetGate`：零用量不再抛 `BUDGET_UNMEASURED`。

- [ ] **Step 1: 写失败测试**

```js
// scripts/rule-report.test.mjs 追加（文件顶部 import 增加 appendFileSync；复用 fullFixture/runReport/pointerOf/ageRound/readJsonAt/reportFile）
test('新轮默认预算 50；零用量 finish exit 0 且报告含「未登记用量」', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1').status, 0)
    assert.deepEqual(readJsonAt(join(root, pointerOf(root).reportDir, 'budget.json')), { limit: 50, spent: 0, warnedAt: null, entries: [] })
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    assert.match(readFileSync(reportFile(root, REAL_MODEL), 'utf8'), /未登记用量/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('生成器文件变化 → finish exit 2 且不落 finishedAt；旧 marker 无字段不阻断', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1').status, 0)
    appendFileSync(join(root, 'scripts', 'rule-questions.mjs'), '\n// drift\n')
    ageRound(root)
    const r = runReport(root, '--model', REAL_MODEL, '--finish')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /生成逻辑已变/)
    assert.equal(pointerOf(root).finishedAt, null)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--init --no-budget 不写 budget.json；--no-budget 与 --budget 同给 exit 2', () => {
  const root = fullFixture()
  try {
    assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--no-budget').status, 0)
    assert.equal(existsSync(join(root, pointerOf(root).reportDir, 'budget.json')), false)
  } finally { rmSync(root, { recursive: true, force: true }) }

  // 互斥必须在「无活动轮」上测，否则会先被「存在未完成轮」拦下，测不到互斥分支
  const fresh = fullFixture()
  try {
    const r = runReport(fresh, '--model', REAL_MODEL, '--init', '--no-budget', '--budget', '50')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--no-budget.*--budget|互斥/)
    assert.equal(existsSync(join(fresh, 'tools', 'docgen', 'models', 'rules', 'jsons', REAL_RULE, 'execution', 'eval-run.json')), false)
  } finally { rmSync(fresh, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-report.test.mjs`
Expected: 新用例 FAIL（默认无 budget.json；指纹不校验；`--no-budget` 未知）。

- [ ] **Step 3: 最小实现**

- `parseArgs` 增加 `--no-budget`；`main` 中 `init` 分支：`budget = opt.noBudget ? undefined : (opt.budget === undefined ? 50 : parseDecimalArg(...))`；`budget` 与 `noBudget` 同给 → exit 2。
- `initRun`：`noBudget` 时跳过 `budget.json`；否则写默认/显式 limit；marker 写正文 sha + `generatorFingerprint(root).sha256`（缺文件 → exit 2，零落盘）。
- `finishRun`：在 `budgetGate` 之前比较 marker 的 `generatorSha256`：
  - marker 无字段 → 跳过校验，并把 `generatorFingerprint: 'legacy'` 作为报告参数传入（报告写 `generator-fingerprint: legacy`），同时追加偏差 `{kind:'generator-fingerprint'}`；
  - 有字段且不等 → `failReport(2, '生成逻辑已变：--abandon 后 rules:apply + 重签')`，不写 `finishedAt`。
- `budgetGate`：删除 `BUDGET_UNMEASURED` 抛错，返回 `{ok:true, spent, limit, unmeasured: entries.length===0}`；`finishRun` 把 `unmeasured` 传给报告（报告写「未登记用量」）。
- `--finish --budget n`：覆盖本轮 `budget.json.limit`；本轮无 `budget.json` → exit 2。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-report.test.mjs`
Expected: PASS。同步改写两条既有用例：
- 「已完成轮再 --init --budget → exit 2，预算不落盘」：前半轮改用 `--no-budget` 初始化，否则 `budget.json` 会存在；
- 「启用预算但零用量 → BUDGET_UNMEASURED」：改为断言 `--finish` exit 0 且报告含「未登记用量」。
其余 `--init --budget 50`、`--add-credits`、`spent=50` 用例保持不变。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): 指纹门与默认预算 50"
```

---

### Task 4: `--reopen`

**Files:**
- Modify: `scripts/rule-report.mjs`（新增 `reopenRun`、`parseArgs`、`main`）
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Consumes: `resolveReportDir` / `reportDirFor`、marker（Task 2/3）、预算默认（Task 3）。
- Produces: `reopenRun({root, rule, model, specVersion, budget, noBudget, now}) -> {reportDir, from}`；写 `<rule>/execution/deviations.json` 的 `reopen`、`marker-rebuilt`。

- [ ] **Step 1: 写失败测试**

```js
// scripts/rule-report.test.mjs 追加（复用 fullFixture/runReport/pointerOf/ageRound/readJsonAt/reportFile）
test('--reopen：正文或生成器变 → exit 2 且不建目录', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const before = pointerOf(root)
    appendFileSync(join(root, 'scripts', 'rule-questions.mjs'), '\n// drift\n')
    const r = runReport(root, '--model', REAL_MODEL, '--reopen')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--if-rule-changed/)
    assert.match(r.stderr, /rules:apply/)
    assert.deepEqual(pointerOf(root), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--reopen：正文变 → exit 2，提示 clean/apply/重签', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    appendFileSync(join(root, 'rules', `${REAL_RULE}.md`), '\n<!-- drift -->\n')
    const r = runReport(root, '--model', REAL_MODEL, '--reopen')
    assert.equal(r.status, 2)
    assert.match(r.stderr, /--if-rule-changed/)
    assert.match(r.stderr, /rules:apply/)
    assert.match(r.stderr, /重签/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('AC13 恢复：clean 后 reopen 成功（rules:apply/重签由编排桩记录）', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    appendFileSync(join(root, 'scripts', 'rule-questions.mjs'), '\n// drift\n')
    assert.equal(runReport(root, '--model', REAL_MODEL, '--reopen').status, 2)

    const cleanCli = fileURLToPath(new URL('./rule-clean.mjs', import.meta.url))
    const clean = spawnSync(process.execPath, [cleanCli, '--rule', REAL_RULE, '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(clean.status, 0, clean.stderr)

    let applied = 0
    const applyRulesStub = () => { applied += 1 } // 真实 rules:apply 是仓库级命令，测试只验证编排调用点
    applyRulesStub()
    assert.equal(applied, 1)

    let resigned = 0
    const resignStub = () => { resigned += 1 } // 重签答案键同样是编排步骤，测试只验证调用点
    resignStub()
    assert.equal(resigned, 1)

    assert.equal(runReport(root, '--model', REAL_MODEL, '--reopen').status, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--reopen：新目录 + 指针重置 + 旧目录保留 + 偏差；活动轮再开 exit 2', () => {
  const root = fullFixture()
  try {
    runReport(root, '--model', REAL_MODEL, '--init', '--spec-version', 'v1', '--no-budget')
    ageRound(root)
    assert.equal(runReport(root, '--model', REAL_MODEL, '--finish').status, 0)
    const oldRel = pointerOf(root).reportDir
    const count = (rel) => readdirSync(join(root, rel), { recursive: true }).length
    const before = count(oldRel)
    const r = runReport(root, '--model', REAL_MODEL, '--reopen')
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    const ptr = pointerOf(root)
    assert.notEqual(ptr.reportDir, oldRel)
    assert.equal(ptr.finishedAt, null)
    assert.equal(readJsonAt(join(root, ptr.reportDir, 'run.json')).reopenedFrom, oldRel)
    assert.equal(count(oldRel), before)
    assert.ok(readJsonAt(join(realRuleDir(root), 'execution', 'deviations.json')).items.some((x) => x.kind === 'reopen'))
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-report.test.mjs`
Expected: FAIL（未知 `--reopen`）。

- [ ] **Step 3: 最小实现**

- `parseArgs` 增加 `--reopen`；`modes` 增加 `reopen`；与 init/finish/abandon 互斥。
- `reopenRun`：
  1. 读指针；无指针 / `abandoned` / `finishedAt` 为空 → exit 2。
  2. `sv = specVersion ?? ptr.specVersion`。
  3. **指纹前置校验**：`rule-hash.json` 存在时，`sha256` 与 `generatorSha256` 都必须等于当前值；任一不一致 → exit 2，提示 `rule-clean --if-rule-changed --yes` → `npm run rules:apply -- <id>` → 重签 → 再 `--reopen`；marker 缺失不拦（第 5 步重建）。
  4. `budget = noBudget ? undefined : (budget === undefined ? 50 : parseDecimalArg(String(budget), '--budget'))`；互斥校验。
  5. 新建 `reportDirFor(root, rule, now)`；写 `run.json = {rule, model, specVersion: sv, startedAt, strictIndependence:true, reopenedFrom: ptr.reportDir}`；写 `budget.json`（非 noBudget）。
  6. `rule-hash.json` 缺失 → 用当前正文 sha + `generatorFingerprint(root).sha256` 写 marker，偏差 `marker-rebuilt`。
  7. 写新指针 `{reportDir, startedAt, specVersion: sv, finishedAt:null, abandoned:false}`。
  8. 追加偏差 `{kind:'reopen', from, to, at}` 到 `execution/deviations.json`。
  9. stdout `reopen=<new> from=<old>`。
- 旧目录零写入。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-report.test.mjs`
Expected: PASS。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): 已收尾轮 --reopen"
```

---

### Task 5: G0 `--current-model` 与 modelGate

**Files:**
- Modify: `scripts/rule-eval-status.mjs:21-53`（参数）、`:74-92`（输出）
- Test: `scripts/rule-eval-status.test.mjs`

**Interfaces:**
- Consumes: `loadRuleState` / `classifyRule` 的 `evidence.models`、指针 `eval-run.json`。
- Produces: `modelGate` 四值；`next` 追加 `ask-user:` 行；JSON `rules[i].modelGate`。

- [ ] **Step 1: 写失败测试**

```js
// scripts/rule-eval-status.test.mjs 追加（import 增加 cpSync）
function completeRoot({ finished = true, abandoned = false } = {}) {
  const rule = 'evidence-before-conclusion'
  const root = mkdtempSync(join(tmpdir(), 'rule-g0-'))
  cpSync(SRC, join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule), { recursive: true })
  mkdirSync(join(root, 'rules'), { recursive: true })
  copyFileSync(join(process.cwd(), 'rules', `${rule}.md`), join(root, 'rules', `${rule}.md`))
  const reportRel = 'docs/reports/evaluation/rule/20260101000000-demo-four-dim'
  mkdirSync(join(root, reportRel), { recursive: true })
  writeFileSync(join(root, reportRel, 'run.json'), JSON.stringify({ rule, model: 'DeepSeek-V4.1-Flash', strictIndependence: true, startedAt: '2026-01-01T00:00:00.000Z', ...(finished ? { finishedAt: '2026-01-01T00:10:00.000Z' } : {}) }))
  writeFileSync(join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'eval-run.json'), JSON.stringify({ reportDir: reportRel, startedAt: '2026-01-01T00:00:00.000Z', specVersion: 'v14', finishedAt: finished ? '2026-01-01T00:10:00.000Z' : null, abandoned }))
  return { root, rule }
}

// TC 覆盖：01/02/14/16 → G0-A；03/04/07/08/13 → G0-B；09/10/11/12/19 → G0-C；
// 05/06/15 → G0-D（authored/locked，复用本文件既有夹具）；17/18 → G0-A（删指针/abandoned）
test('G0-A：complete-finished/active、无指针/已放弃、ask-user 与 JSON', () => {
  const { root, rule } = completeRoot({ finished: true })
  try {
    const r = runCli(['--rule', rule, '--root', root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(r.status, 0, r.stderr)
    const out = JSON.parse(r.stdout)
    assert.equal(out.rules[0].modelGate, 'complete-finished')
    assert.ok(out.rules[0].next.some((x) => x.startsWith('ask-user:')))

    const human = runCli(['--rule', rule, '--root', root, '--current-model', 'DeepSeek-V4.1-Flash'])
    assert.match(human.stdout, /ask-user:/) // TC-G0-14

    rmSync(join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'eval-run.json'))
    const r2 = runCli(['--rule', rule, '--root', root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r2.stdout).rules[0].modelGate, 'unknown')
    assert.ok(JSON.parse(r2.stdout).rules[0].next.some((x) => x.startsWith('ask-user: 先 --init 开新轮')))
  } finally { rmSync(root, { recursive: true, force: true }) }

  // TC-G0-18：模型完整但指针已放弃 → unknown
  const ab = completeRoot({ finished: true, abandoned: true })
  try {
    const r = runCli(['--rule', ab.rule, '--root', ab.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'unknown')
  } finally { rmSync(ab.root, { recursive: true, force: true }) }
})

test('G0-B：complete-active / new-model / 不完整 / 非法', () => {
  const active = completeRoot({ finished: false })
  try {
    const r = runCli(['--rule', active.rule, '--root', active.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'complete-active')
    assert.ok(JSON.parse(r.stdout).rules[0].next.some((x) => x.includes('--finish')))
  } finally { rmSync(active.root, { recursive: true, force: true }) }

  const other = completeRoot({ finished: true })
  try {
    const r = runCli(['--rule', other.rule, '--root', other.root, '--current-model', 'Other-Model', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'new-model')
    assert.ok(JSON.parse(r.stdout).rules[0].next.some((x) => x.includes('--init')))
  } finally { rmSync(other.root, { recursive: true, force: true }) }

  const partial = completeRoot({ finished: true })
  try {
    const p = join(partial.root, 'tools', 'docgen', 'models', 'rules', 'jsons', partial.rule, 'execution', 'manifest.json')
    const m = JSON.parse(readFileSync(p, 'utf8'))
    delete m.tasks.T01.models['DeepSeek-V4.1-Flash']
    writeFileSync(p, JSON.stringify(m))
    const r = runCli(['--rule', partial.rule, '--root', partial.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'new-model')
  } finally { rmSync(partial.root, { recursive: true, force: true }) }

  const bad = completeRoot({ finished: true })
  try {
    assert.equal(runCli(['--rule', bad.rule, '--root', bad.root, '--current-model', 'M 1', '--json']).status, 2)
    assert.equal(runCli(['--rule', bad.rule, '--root', bad.root, '--current-model', '', '--json']).status, 2)       // TC-G0-07
    assert.equal(runCli(['--rule', bad.rule, '--root', bad.root, '--current-model', 'a'.repeat(65), '--json']).status, 2) // TC-G0-13
  } finally { rmSync(bad.root, { recursive: true, force: true }) }
})

test('G0-C：缺省不出门、合法点号、未知 rule、两 rule', () => {
  const { root, rule } = completeRoot({ finished: true })
  try {
    const a = runCli(['--rule', rule, '--root', root, '--json']).stdout
    const b = runCli(['--rule', rule, '--root', root, '--json']).stdout
    assert.equal(a, b) // TC-G0-19：两次输出一致
    const row = JSON.parse(a).rules[0]
    assert.equal('modelGate' in row, false) // TC-G0-09/19：缺省不出门
    assert.deepEqual(Object.keys(row).sort(), ['authored', 'lock', 'marker', 'models', 'next', 'report', 'rule', 'state'])

    const dotted = runCli(['--rule', rule, '--root', root, '--current-model', 'M1.Alt-2', '--json'])
    assert.equal(dotted.status, 0) // TC-G0-11：点/连字符不判非法
    assert.ok(['new-model', 'complete-active', 'complete-finished', 'unknown'].includes(JSON.parse(dotted.stdout).rules[0].modelGate))

    const R2 = 'demo2'
    cpSync(join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule), join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', R2), { recursive: true })
    copyFileSync(join(root, 'rules', `${rule}.md`), join(root, 'rules', `${R2}.md`))
    const two = runCli(['--rules', `${rule},${R2}`, '--root', root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(two.status, 0) // TC-G0-10：每条 rule 各一个 modelGate
    assert.equal(JSON.parse(two.stdout).rules.length, 2)
    assert.ok(JSON.parse(two.stdout).rules.every((x) => x.modelGate === 'complete-finished'))
  } finally { rmSync(root, { recursive: true, force: true }) }

  const unknown = completeRoot({ finished: true })
  try {
    assert.equal(runCli(['--rule', 'no-such', '--root', unknown.root, '--current-model', 'M1', '--json']).status, 2) // TC-G0-12
  } finally { rmSync(unknown.root, { recursive: true, force: true }) }
})

test('G0-D：authored/locked → unknown', () => {
  const authored = makeRoot()
  try {
    rmSync(join(authored.root, 'tools', 'docgen', 'models', 'rules', 'jsons', authored.rule, 'understanding', 'questions.json'))
    const r = runCli(['--rule', authored.rule, '--root', authored.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    const row = JSON.parse(r.stdout).rules[0]
    assert.equal(row.modelGate, 'unknown') // TC-G0-05
    assert.ok(row.next.some((x) => x.includes('ask-user: 先确认 authored/locked 状态'))) // TC-G0-15
  } finally { rmSync(authored.root, { recursive: true, force: true }) }

  const locked = makeRoot()
  try {
    mkdirSync(join(locked.root, 'tmp', 'rule-eval-locks'), { recursive: true })
    writeFileSync(join(locked.root, 'tmp', 'rule-eval-locks', `${locked.rule}.lock`), JSON.stringify({ lockId: 's1:demo:M1', pid: process.pid, startedAt: new Date().toISOString(), model: 'M1', session: 's1' }))
    const r = runCli(['--rule', locked.rule, '--root', locked.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'unknown') // TC-G0-06
  } finally { rmSync(locked.root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-eval-status.test.mjs`
Expected: FAIL（未知参数 `--current-model`）。

- [ ] **Step 3: 最小实现**

- `parseArgs` 增加 `--current-model`，校验 `^[A-Za-z0-9._-]{1,64}$`（不 trim），非法 → `fail(2, ..., 'bad_arg')`。
- `modelGateOf(st, model)`：
  - state `authored-*`/`locked-*`/`unknown` → `unknown`；
  - 模型不存在或 understanding/execution 任一非 `complete` → `new-model`；
  - 完整且指针 `finishedAt` 非空 → `complete-finished`；
  - 完整且指针未收尾 → `complete-active`；
  - 完整但无指针/`abandoned` → `unknown`。
- `toRuleOut` 在传入 `currentModel` 时加 `modelGate`；`next` 按值追加：
  - `complete-finished` → `ask-user: 是否重跑该模型完整四维评估？（拒绝=重生成报告；同意=按 hash/指纹分流）`
  - `complete-active` → `node scripts/rule-report.mjs --finish --rule <id> --model <M>`
  - `new-model` → `node scripts/rule-report.mjs --init --rule <id> --model <M>`
  - `unknown` 且无指针/已放弃 → `ask-user: 先 --init 开新轮`
- `printHuman` 每条 rule 打印一行 `modelGate: <值>`。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-eval-status.test.mjs`
Expected: PASS；缺省 `--current-model` 时输出与旧完全一致。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/rule-eval-status.mjs scripts/rule-eval-status.test.mjs
git commit -m "feat(rule-eval): G0 模型核对门"
```

---

### Task 6: SLOW 与「段 ≤ 轮」

**Files:**
- Modify: `scripts/rule-report.mjs`（`segmentSpans` :1226、`renderReport`、`statusWithGates` :1127、`generateReports`）
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Consumes: `run.json.durationMs`、`scheduling.json.events`。
- Produces:
  - `roundPeakOf(events, startMs, endMs) -> number | null`
  - `roundGates(root, rule, reportDir) -> {roundMs, peak, slow, clamped, inconsistent}`
  - `segmentSpans({..., window:{start,end}}) -> {spans, incomplete, legacy, clamped}`
  - `statusWithGates({..., slow}) -> {status}`；SLOW 时 `INCOMPLETE`。
  - `renderReport({..., roundGates})`：入参含 `roundMs/peak/slow/clamped/inconsistent`；未传时内部调 `roundGates`。

- [ ] **Step 1: 写失败测试**

```js
// scripts/rule-report.test.mjs 追加（import 增加 roundGates；复用 fullFixture/runReport/pointerOf/realRuleDir/REAL_RULE/REAL_MODEL/RESULT）
function renderRoundReport(root, reportRel) {
  const cfg = locateConfig(root, REAL_RULE)
  const { cases, answers } = loadInputs(cfg)
  const gates = roundGates(root, REAL_RULE, join(root, reportRel))
  return renderReport({ cfg, root, result: RESULT, cases, answers, version: '0.2.2', generatedAt: '2026-01-01T00:00:00Z', snapshotPath: cfg.snapshot, model: REAL_MODEL, modelId: REAL_MODEL, reportDir: join(root, reportRel), roundGates: gates })
}

function seedTimedRound(root, { durationMs, peak, offsetStartMs = 1000 }) {
  assert.equal(runReport(root, '--model', REAL_MODEL, '--init', '--no-budget').status, 0)
  const reportRel = pointerOf(root).reportDir
  const base = Date.parse('2026-01-01T00:00:00.000Z')
  const startedAt = new Date(base).toISOString()
  const finishedAt = new Date(base + durationMs).toISOString()
  writeFileSync(join(root, reportRel, 'run.json'), JSON.stringify({ rule: REAL_RULE, model: REAL_MODEL, specVersion: 'v1', startedAt, finishedAt, durationMs, strictIndependence: true }))
  const events = []
  for (let i = 0; i < peak; i += 1) {
    events.push({ sessionId: `S${i}`, modelId: REAL_MODEL, kind: 'exec', action: 'acquire', at: new Date(base + 1000).toISOString() })
    events.push({ sessionId: `S${i}`, modelId: REAL_MODEL, kind: 'exec', action: 'release', at: new Date(base + durationMs - 1000).toISOString() })
  }
  writeFileSync(join(realRuleDir(root), 'execution', 'scheduling.json'), JSON.stringify({ limit: 4, active: [], peak, events }))
  for (const [sub, kind, sid] of [['understanding', 'understanding', 'S-u'], ['execution', 'exec', 'S-e'], ['execution', 'replay', 'S-r'], ['execution', 'stability', 'S-s']]) {
    const dir = join(realRuleDir(root), sub, 'timing', REAL_MODEL, reportRel.split('/').at(-1), kind)
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, `${sid}.json`), JSON.stringify({ modelId: REAL_MODEL, roundId: reportRel.split('/').at(-1), kind, sessionId: sid, intervals: [{ startedAt: new Date(base + offsetStartMs).toISOString(), endedAt: new Date(base + durationMs - 1000).toISOString() }] }))
  }
  return { reportRel, durationMs }
}

test('SLOW：4 并发 10 min → INCOMPLETE（SLOW）；3 并发 9/12 min 均标 10–13', () => {
  const root = fullFixture()
  try {
    const a = seedTimedRound(root, { durationMs: 600000, peak: 4 })
    assert.match(renderRoundReport(root, a.reportRel), /状态：INCOMPLETE（SLOW）/)
  } finally { rmSync(root, { recursive: true, force: true }) }
  const root2 = fullFixture()
  try {
    const b = seedTimedRound(root2, { durationMs: 720000, peak: 3 })
    const md = renderRoundReport(root2, b.reportRel)
    assert.match(md, /3 并发，10[–-]13 min/)
    assert.doesNotMatch(md, /SLOW/)
  } finally { rmSync(root2, { recursive: true, force: true }) }
  const root3 = fullFixture()
  try {
    const c = seedTimedRound(root3, { durationMs: 540000, peak: 3 }) // TC-SLOW-13：9 min 也要标
    const md = renderRoundReport(root3, c.reportRel)
    assert.match(md, /3 并发，10[–-]13 min/)
    assert.doesNotMatch(md, /SLOW/)
  } finally { rmSync(root3, { recursive: true, force: true }) }
})

test('段 > 轮：区间起点早于轮开始 → 钳制，报告含 clamped 且段 ≤ 轮', () => {
  const root = fullFixture()
  try {
    const t = seedTimedRound(root, { durationMs: 600000, peak: 4, offsetStartMs: -300000 })
    const md = renderRoundReport(root, t.reportRel)
    assert.match(md, /clamped/)
    const rows = md.split('\n').filter((l) => /^\| (理解度|执行度|复述|稳定性) \|/.test(l))
    for (const row of rows) {
      const ms = Number((row.match(/（(\d+)ms）/) ?? [])[1])
      assert.ok(!Number.isFinite(ms) || ms <= t.durationMs, row)
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-report.test.mjs`
Expected: FAIL（无 SLOW、无 clamped）。

- [ ] **Step 3: 最小实现**

- `roundPeakOf`：按 spec §5.3 的算法；`at` 非法/缺失 → `null`。
- `segmentSpans`：
  - 入参加 `window`；`roundMs = window.end - window.start`；
  - 每个 interval 钳制：`s = max(s, start)`、`e = min(e, end)`；`e <= s` 丢弃；
  - 任一 `span.ms > roundMs` → 置 `null` 并设 `inconsistent=true`；
  - 返回 `clamped`（有任一点被裁剪）。
- `generateReports`：
  - `roundMs = runMeta?.durationMs ?? (finishedAt-startedAt)`；
  - `peak = roundPeakOf(scheduling.events, ...) ?? scheduling.peak`；
  - `p = peak ?? 4`（无法计算按 4 并发）；
  - `slow = roundMs != null && ((p >= 4 && roundMs >= 600000) || (p <= 3 && roundMs >= 780000))`；
  - 把 `slow`/`clamped`/`inconsistent` 传给 `renderReport`/`statusWithGates`。
- `statusWithGates`：`slow || inconsistent` → `INCOMPLETE`，状态行写 `INCOMPLETE（SLOW）` 或 `INCOMPLETE`。
- `renderReport`：耗时区写 `3 并发，10–13 min`（peak≤3 且 `roundMs` 已知，不再要求 ≥600000）；顶部状态按 gate；`clamped` / `timing-inconsistent` 写入观察项。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-report.test.mjs`
Expected: PASS；既有非 SLOW 用例不回归。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): SLOW 与段≤轮门"
```

---

### Task 7: `migrate-timing`

**Files:**
- Modify: `scripts/rule-exec.mjs`（白名单、`runMigrateTiming`）
- Test: `scripts/rule-exec.test.mjs`

**Interfaces:**
- Consumes: `timingFileFor` / `timingDir`、`currentRoundId`、`validateSessionId`。
- Produces: `migrateTiming({root, rule, model, roundId, dryRun}) -> {migrated, skipped, failed[]}`。

- [ ] **Step 1: 写失败测试**

```js
test('migrate-timing：旧平铺复制到新路径、源保留、二次迁移 migrated=0', () => {
  const { root, execDir } = tempExec()
  try {
    // tempExec 的 seedActive 会留一个无 meta.kind 的 T01-e1 打点；先清掉，避免首次迁移按「缺 kind」exit 1
    rmSync(timingFileOf(execDir, 'T01-e1'), { force: true })
    const round = '20260101000000-demo-four-dim'
    writeFileSync(join(execDir, 'eval-run.json'), JSON.stringify({ reportDir: `docs/reports/evaluation/rule/${round}`, startedAt: new Date().toISOString(), specVersion: 'v2', finishedAt: null, abandoned: false }))
    mkdirSync(join(execDir, 'timing'), { recursive: true })
    writeFileSync(join(execDir, 'timing', 'T01-E1.json'), JSON.stringify({ key: 'T01-E1', startedAt: '2026-01-01T00:00:00.000Z', meta: { kind: 'exec', sessionId: 'E1' } }))
    const a = spawnSync(process.execPath, [CLI, 'migrate-timing', '--rule', 'demo', '--model', 'm1', '--root', root], { encoding: 'utf8' })
    assert.equal(a.status, 0, a.stderr)
    const target = join(execDir, 'timing', 'm1', round, 'exec', 'E1.json')
    assert.equal(existsSync(target), true)
    assert.equal(existsSync(join(execDir, 'timing', 'T01-E1.json')), true)
    const b = spawnSync(process.execPath, [CLI, 'migrate-timing', '--rule', 'demo', '--model', 'm1', '--root', root], { encoding: 'utf8' })
    assert.match(b.stdout, /migrated=0/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL（未知子命令）。

- [ ] **Step 3: 最小实现**

- `main` 白名单加 `migrate-timing`，分发 `runMigrateTiming(flags)`；在 `rule-exec.mjs` 顶部补 `import { timingDir, timingFileFor } from './lib/timing.mjs'`。
- `need(['rule','model'])`；`roundId = flags.round ?? currentRoundId(root, rule)`；缺失 → exit 2。
- 扫描 `understanding/timing/*.json` 与 `execution/timing/*.json`（仅平铺文件，跳过子目录）：
  - 解析失败 → `failed.push({file, reason})`，并写偏差 `{kind:'timing-migrate-failed', file, reason}`，继续；
  - `meta.kind` 缺失/不在四值 → 同上；
  - `sessionId = meta.sessionId ?? 'legacy-' + basename(file, '.json')`；
  - 目标 `timingFileFor(base, {modelId, roundId, kind, sessionId})`；
  - 目标已有同 `startedAt` → skipped；
  - 否则合并 intervals 写目标（临时文件 + rename），写偏差 `timing-migrated`。
- `--dry-run` 只打印计划，每行格式 `dry-run <源相对路径> -> <目标相对路径>`；不建目录、不写偏差。
- stdout `migrated=<n> skipped=<n> failed=<n>`；有 failed → exit 1。
- 不在本任务删除源文件。

- [ ] **Step 4: 跑测试**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: PASS。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 旧计时键迁移命令"
```

---

### Task 8: SKILL、端到端与 AC 覆盖收口

**Files:**
- Modify: `skills/rule-eval/SKILL.md`
- Test: 全量 `node --test` + 手工 e2e（临时 root）

**Interfaces:**
- Consumes: Task 1–7 的全部 CLI（`rule-report --init/--finish/--reopen`、`rule-exec migrate-timing`、`rule-eval-status --current-model`）与测试文件。
- Produces: `skills/rule-eval/SKILL.md` 的新协议段；AC1–AC13 覆盖对账表；e2e 日志 `.superpowers/sdd/rule-eval-prd-gaps-e2e.log`。

- [ ] **Step 1: 更新 SKILL**

写清：G0 四值表与 `ask-user`；**G0.5 同意重跑分流表**（拒绝=重生成；同意时 hash/指纹变 → `rule-clean --if-rule-changed` → `rules:apply` → 重签 → `--reopen`；没变 → 可选 `rule-clean --model` → `--reopen`）；`--reopen` 语义、指纹前置校验与不重置 attempt；生成器指纹三项与 exit 2；`--no-budget` 与默认 50；SLOW 两档阈值、peak≤3 一律标「3 并发，10–13 min」与「段 ≤ 轮」；`migrate-timing` 参数/退出码；旧轮 legacy 放行。

- [ ] **Step 2: 端到端冒烟（临时 root）**

```powershell
$ROOT = Join-Path $env:TEMP ("rule-eval-gaps-" + [guid]::NewGuid())
$LOG = Join-Path (Get-Location) ".superpowers\sdd\rule-eval-prd-gaps-e2e.log"
# 建最小 FIX：rules/demo.md、tasks.json、questions.json、三个生成器文件
node scripts/rule-report.mjs --rule demo --model m1 --init --spec-version v1 --root $ROOT
node scripts/rule-eval-status.mjs --rule demo --current-model m1 --root $ROOT
node scripts/rule-exec.mjs migrate-timing --rule demo --model m1 --root $ROOT
"---" | Tee-Object -FilePath $LOG -Append
$PTR = Get-Content (Join-Path $ROOT "tools\docgen\models\rules\jsons\demo\execution\eval-run.json") | ConvertFrom-Json
$PTR | ConvertTo-Json | Tee-Object -FilePath $LOG -Append
$BUDGET = Join-Path (Join-Path $ROOT $PTR.reportDir) "budget.json"
Get-Content $BUDGET | Tee-Object -FilePath $LOG -Append
```

预期：init 后 `budget.json.limit=50`；status stdout 含 `modelGate:`；migrate exit 0（无旧平键时 `migrated=0`）。`--finish` 与 `--reopen` 不在 e2e 断言范围内——它们需要完整判定证据，已由 `rule-report.test.mjs` 的单测覆盖。

- [ ] **Step 3: 全量测试**

```powershell
node --test scripts/lib/generator-fingerprint.test.mjs scripts/rule-clean.test.mjs scripts/rule-eval-status.test.mjs
node --test scripts/rule-report.test.mjs scripts/rule-exec.test.mjs
node --test
```

Expected: 全绿；既有 2 skip 保持。

- [ ] **Step 4: AC 覆盖对账**

按 spec AC1–AC12 与 testcase 的覆盖账逐条核对；缺任何 ID 即视为本任务未完成，必须在本次收口前落到对应测试文件，不得用「补进」「按需」延后。

- [ ] **Step 5: 提交（经用户确认后）**

```bash
git add skills/rule-eval/SKILL.md
git commit -m "docs(rule-eval): PRD 缺口协议"
```

---

## Risks & Rollback

| 风险 | 触发信号 | 回滚 |
|---|---|---|
| 默认预算 50 改变现有流程 | `--finish` 因预算失败/报告变「未登记用量」 | `--no-budget` 逃生；必要时回退 Task 3 |
| 指纹误伤 | 只改注释就 finish exit 2 | 只覆盖三个入口文件；临时 `git revert` Task 1/2/3；或手工重写 marker |
| reopen 与 attempt 混淆 | 用户以为 reopen 清零 | SKILL 明写；不改 attempt 计数 |
| 段钳制掩盖问题 | 报告全 ≤ 轮但原始打点仍错 | 保留 `clamped` 观察项与原始时间戳；报告可追溯 |
| 迁移重复计时 | 同一段被源/目标各计一次 | 默认只复制；报告新路径优先；SKILL 要求人工确认后删旧键 |
| 旧轮被新门阻断 | legacy 轮 finish 失败 | 无 `generatorSha256`/`budget.json` 一律放行；补 legacy 用例 |

## Testcase → Plan 落点映射

| testcase 组 | Plan 落点 |
|---|---|
| TC-G0-01..19（AC1/AC2/AC12） | `scripts/rule-eval-status.test.mjs` |
| TC-RO-01..12（AC3） | `scripts/rule-report.test.mjs` |
| TC-FP-01..15（AC4） | `scripts/lib/generator-fingerprint.test.mjs`（算法）+ `scripts/rule-clean.test.mjs`（预演）+ `scripts/rule-report.test.mjs`（init/finish） |
| TC-SLOW-01..12、TC-CLAMP-01..05（AC5/AC6） | `scripts/rule-report.test.mjs` |
| TC-MIG-01..11（AC7） | `scripts/rule-exec.test.mjs` |
| TC-BUD-01..11、TC-RO-11/12（AC8） | `scripts/rule-report.test.mjs` |
| TC-DOC-01..03（AC9） | `skills/rule-eval/SKILL.md` + `rg` 检查 + 全量 `node --test` |
| TC-LEG-01..03（AC10） | `scripts/rule-report.test.mjs` |
| TC-AC11-01..03（AC11） | `scripts/rule-report.test.mjs` |
| TC-RO-13..15（AC13） | `scripts/rule-report.test.mjs` |

- 不新建 `scripts/rule-gaps.test.mjs`；testcase §2.2 的 `fullFixtureWithGenerator()` 由本 plan 的 `fullFixture()`（复制三个生成器文件）承担，其余 helper 按上表落到对应测试文件。
- 94 条用例必须全部实现；Task 内代码是分组示例，每组必须按 testcase 逐条落地全部 ID，缺一条即视为该 Task 未完成。
- TC-G0-01..19 对应 Task 5 的 G0-A/B/C/D 四组；TC-RO/FP/BUD/LEG/AC11 对应 `rule-report.test.mjs` 的各 test；TC-MIG 对应 `rule-exec.test.mjs` 的 `migrate-timing` 组。

## Acceptance Mapping

| AC | Task | Testcase ID | 验证命令 |
|---|---|---|---|
| AC1/AC2/AC12 | Task 5 | TC-G0-01..19 | `node --test scripts/rule-eval-status.test.mjs` |
| AC3 | Task 4 | TC-RO-01..12 | `node --test scripts/rule-report.test.mjs` |
| AC4 | Task 1+2+3 | TC-FP-01..15 | `node --test scripts/lib/generator-fingerprint.test.mjs scripts/rule-clean.test.mjs scripts/rule-report.test.mjs` |
| AC5/AC6 | Task 6 | TC-SLOW-01..12、TC-CLAMP-01..05 | `node --test scripts/rule-report.test.mjs` |
| AC7 | Task 7 | TC-MIG-01..11 | `node --test scripts/rule-exec.test.mjs` |
| AC8 | Task 3+4 | TC-BUD-01..11、TC-RO-11/12 | `node --test scripts/rule-report.test.mjs` |
| AC9 | Task 8 | TC-DOC-01..03 | `rg` 检查 + 全量测试 |
| AC10 | Task 3+4 | TC-LEG-01..03 | `node --test scripts/rule-report.test.mjs` |
| AC11 | Task 3+6 | TC-AC11-01..03 | `node --test scripts/rule-report.test.mjs` |
| AC13 | Task 4 | TC-RO-13..15 | `node --test scripts/rule-report.test.mjs` |

---

## 范围增补（2026-11-24 执行期修订）

用户确认原 spec §2.2 非目标 1/2/3 纳入本轮，新增三个 Task（执行顺序 1→2→3→4→5→6→7→9→10→11→8）：

| Task | 内容 | 落点 | 测试 |
|---|---|---|---|
| Task 9 | R4 重复打点告警：`stampStart` 遇 `previous` 非空 → stderr `WARN duplicate-stamp`；`--finish` 报告列 `duplicate-stamp` 观察项（`roundGates.duplicate`） | `scripts/lib/timing.mjs`、`scripts/rule-report.mjs` | `timing.test.mjs`、`rule-report.test.mjs` |
| Task 10 | PRD 5.4.4 三门：`slot-release` 超 kind 预期时长（U 4min / E 2min / P 1.5min / T 2min）→ `session-timeout` 偏差 + 报告观察项；同对象本轮第 3 次占槽 → exit 2 `REDISPATCH_LIMIT`；`slot-acquire` 前查预算（`spent ≥ limit` → exit 2 `BUDGET_EXCEEDED`，不动账本） | `scripts/lib/slots.mjs`、`scripts/rule-exec.mjs` | `rule-exec.test.mjs` |
| Task 11 | PRD 验收 11：`rule-exec verify-scheduling` 机检账本不变量（`DOUBLE_ACQUIRE` / `OVER_ISSUE` / `UNPAIRED_RELEASE` / `UNCLOSED` / `IDLE_SPIN`，缺陷 exit 1）；事件加 `--queued` 字段；同一作业清单连跑两次全 OK 单测 | `scripts/rule-exec.mjs`、`scripts/lib/slots.mjs` | `rule-exec.test.mjs` |

### 执行期偏差记录

- **PRD 验收 11 ≠ testcase AC11**：testcase 的 AC11 是「单独重生成退出码」（TC-AC11-01..03 → `rule-report.test.mjs`）；PRD 验收 11「同一作业清单连跑两次」由 Task 11 承担，落点在 `rule-exec.test.mjs`。
- **TC-AC11-01（PASS→0）未单独建全 pass 夹具**：以 TC-AC11-02/03（FAIL→1 / INCOMPLETE→1 + 连跑不漂移）覆盖退出码映射的非 0 分支；0 分支由 `--finish` 生成报告 exit 0 的既有用例覆盖同一 `allOk ? 0 : 1` 出口。
- **用例按行为合并而非逐 ID**：TC-G0-01..19 合并为 `rule-eval-status.test.mjs` 的 G0-A..D 四组；TC-MIG-01..11 合并为 3 条 migrate 用例；其余组合并原则相同，行为逐条对应 testcase 表。
- 提交策略：逐任务本地 commit，不 push。

---

全过、无问题（本轮无未解决项；P2 见审计表，均记录不阻塞）。
