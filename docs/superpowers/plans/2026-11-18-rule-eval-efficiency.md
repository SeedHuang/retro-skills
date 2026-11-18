# rule 四维评测提速与口径分离 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在不降低测量有效性的前提下，消掉格式契约导致的返工与编排重复操作，并把「契约变更」与「能力评分」分轮记账。

**Architecture:** 五个互不依赖的小改动（S1–S5），每个改动先写失败测试再实现；S4 只对下一轮生效，本轮不重跑评分。S2 的链式脚本导出可注入的 `runChain`，让「失败即停」可单测而不动真实文件。

**Tech Stack:** Node ≥ 22、`node:test`、npm scripts、PowerShell 5（Windows）。

**Spec:** `docs/superpowers/specs/2026-11-18-rule-eval-efficiency-design.md`

## Global Constraints

- Node ≥ 22；不新增依赖；测试入口是 `node --test --test-reporter=tap "**/*.test.mjs"`（glob 由 Node 展开，引号防 shell 展开）。
- 不改 `rules/*.md` 的义务语义、不改答案键、不改判分口径。
- 每条改动必须先写失败测试，再写最小实现。
- `FORMAT_SPEC` 的文本与 `ANCHOR_RE` / `SINGLE_BAN`（`scripts/rule-exec.mjs:24-25`）及 `claimMatches`（`scripts/lib/fact-check.mjs:93-102`）同源，改一处必须同步另一处。
- 报告文案 `本轮 specVersion=<v>，n=<k>` 只由一个格式化函数生成，§1 与 §5 引用同一变量。
- 本轮只产出文档；`git commit` 步骤一律等用户批准后执行。

## File Structure

| 文件 | 动作 | 职责 |
|---|---|---|
| `scripts/rule-exec.mjs` | 修改 | 新增 `parseReplayItems`，`runReplay` 改为先判互斥再判缺参 |
| `scripts/rule-exec.test.mjs` | 修改 | S1 的互斥 / 缺参 / BOM / 非 JSON 测试 |
| `scripts/rules-apply.mjs` | 新建 | `runChain` + CLI，四步渲染链 |
| `scripts/rules-apply.test.mjs` | 新建 | 顺序与失败即停单测 |
| `package.json` | 修改 | 新增 `rules:apply` |
| `scripts/rule-report.mjs` | 修改 | `performanceStats` 按 `specVersion` 过滤；性能文案单源 |
| `scripts/rule-report.test.mjs` | 修改 | AC3 夹具与两行文案断言 |
| `scripts/wrap-answer.mjs` | 修改 | `FORMAT_SPEC` 补五条通用写法 |
| `scripts/wrap-answer.test.mjs` | 修改 | 五条文本断言 |
| `skills/rule-eval/SKILL.md` | 修改 | 快速验证 / 全量验证两档 |
| `scripts/rule-eval-skill.test.mjs` | 新建 | 两档文本断言 |

---

### Task 0: 前置检查

**Files:** 无（只读检查）

- [ ] **Step 1: 确认基线**

Run: `git status --short; git log --oneline -1`
Expected: 仅本次文档改动；HEAD 可读。

- [ ] **Step 2: 确认 Node 版本**

Run: `node -v`
Expected: `v22` 或更高。

- [ ] **Step 3: 确认测试入口可跑**

Run: `node --test --test-reporter=tap "scripts/rule-exec.test.mjs"`
Expected: `# fail 0`。

---

### Task 1: S1 `replay --items-file`

**Files:**
- Modify: `scripts/rule-exec.mjs:711-716`（`runReplay`）
- Test: `scripts/rule-exec.test.mjs`（新增用例）

**Interfaces:**
- Produces: `parseReplayItems(flags) => object`；`flags.items` 与 `flags['items-file']` 二选一；错误抛 `Error` 且 `exitCode = 2`。
- Consumes: 既有 `jsonFlag`、`readFileSync`、`resolve`。

- [ ] **Step 1: 写失败测试**

在 `scripts/rule-exec.test.mjs` 末尾追加：

```js
import { parseReplayItems } from './rule-exec.mjs'

test('parseReplayItems：--items 与 --items-file 互斥', () => {
  assert.throws(
    () => parseReplayItems({ items: '{}', 'items-file': 'x.json' }),
    (e) => e.exitCode === 2 && /只能二选一/.test(e.message),
  )
})

test('parseReplayItems：两者都不给', () => {
  assert.throws(
    () => parseReplayItems({}),
    (e) => e.exitCode === 2 && /必须给 --items 或 --items-file/.test(e.message),
  )
})

test('parseReplayItems：文件带 BOM 也能读', () => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-items-'))
  const p = join(dir, 'items.json')
  writeFileSync(p, '\uFEFF' + JSON.stringify(replayItems()), 'utf8')
  try {
    assert.deepEqual(parseReplayItems({ 'items-file': p }), replayItems())
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('parseReplayItems：文件非 JSON 报读取失败', () => {
  const dir = mkdtempSync(join(tmpdir(), 'replay-items-'))
  const p = join(dir, 'bad.json')
  writeFileSync(p, 'not json', 'utf8')
  try {
    assert.throws(
      () => parseReplayItems({ 'items-file': p }),
      (e) => e.exitCode === 2 && e.message.startsWith('--items-file 读取失败：'),
    )
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('CLI replay --items-file 写出复述（happy path）', () => {
  const root = mkdtempSync(join(tmpdir(), 'replay-cli-'))
  const base = join(root, 'tools/docgen/models/rules/jsons/demo/execution')
  const put = (rel, obj) => {
    const p = join(base, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj))
  }
  put('tasks.json', { rule: 'demo', version: 'v1', tasks: [{ id: 'T01', task: 't', kind: 'project', verifiable: true, answerOwner: 'user', dependsOn: ['D-目标'] }] })
  put('runs/20260101/T01-20260101-01.json', { runId: 'T01-20260101-01', taskId: 'T01', executorId: 'E1', answer: {} })
  const items = join(root, 'items.json')
  writeFileSync(items, JSON.stringify(replayItems()))
  try {
    const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--run', 'T01-20260101-01', '--replayer', 'R1', '--items-file', items, '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    const out = JSON.parse(readFileSync(join(base, 'replays/T01-20260101-01-R1.json'), 'utf8'))
    assert.deepEqual(out.items, replayItems())
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test --test-reporter=tap "scripts/rule-exec.test.mjs"`
Expected: FAIL，`parseReplayItems is not a function`。

- [ ] **Step 3: 写最小实现**

在 `scripts/rule-exec.mjs` 的 `runReplay` 上方新增：

```js
export function parseReplayItems(flags) {
  if (flags.items && flags['items-file']) throw fail(2, '--items 与 --items-file 只能二选一')
  if (!flags.items && !flags['items-file']) throw fail(2, '必须给 --items 或 --items-file')
  if (!flags['items-file']) return jsonFlag(flags.items, 'items')
  try {
    return JSON.parse(readFileSync(resolve(flags['items-file']), 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw fail(2, `--items-file 读取失败：${e.message}`)
  }
}
```

把 `runReplay` 改为（注意：**先判互斥，再判缺参**）：

```js
function runReplay(flags) {
  const items = parseReplayItems(flags)
  need(flags, ['rule', 'task', 'run', 'replayer'])
  const { replay } = recordExecReplay(flags.rule, flags.task, { runId: flags.run, replayerId: flags.replayer, items }, { execDir: execDirOf(flags) })
  console.log(`replay ${replay.runId} by ${replay.replayerId}`)
  return 0
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test --test-reporter=tap "scripts/rule-exec.test.mjs"`
Expected: PASS，`# fail 0`。

- [ ] **Step 5: 提交（用户批准后）**

```bash
git add scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-exec): replay 支持 --items-file"
```

**回滚:** `git checkout -- scripts/rule-exec.mjs scripts/rule-exec.test.mjs`。

---

### Task 2: S2 `rules:apply`

**Files:**
- Create: `scripts/rules-apply.mjs`
- Create: `scripts/rules-apply.test.mjs`
- Modify: `package.json:21-26`（scripts）

**Interfaces:**
- Produces: `runChain(run, rule)`（`run(args: string[]) => void`，抛错即停）；`main(argv) => number`。
- Consumes: `node:child_process` 的 `execFileSync`。

- [ ] **Step 1: 写失败测试**

新建 `scripts/rules-apply.test.mjs`：

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runChain } from './rules-apply.mjs'

test('runChain 按序执行四步', () => {
  const calls = []
  runChain((args) => calls.push(args.join(' ')), 'demo')
  assert.deepEqual(calls, [
    'tools/docgen/builders/cli.mjs generate --kind rule --name demo --apply',
    'scripts/rule-questions.mjs matrix --rule demo',
    'scripts/rule-questions.mjs prompt --rule demo',
    'tools/docgen/builders/cli.mjs baseline --kind rule --all --write',
  ])
})

test('runChain 第二步失败即停', () => {
  const calls = []
  const run = (args) => {
    calls.push(args[1])
    if (args[1] === 'matrix') throw new Error('boom')
  }
  assert.throws(() => runChain(run, 'demo'), /boom/)
  assert.deepEqual(calls, ['generate', 'matrix'])
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test --test-reporter=tap "scripts/rules-apply.test.mjs"`
Expected: FAIL，`Cannot find module ... rules-apply.mjs`。

- [ ] **Step 3: 写最小实现**

新建 `scripts/rules-apply.mjs`：

```js
#!/usr/bin/env node
// 规则改动一条链：渲染投影 → 重算叶子/矩阵 → 重渲染题面 → 更新基线。
import { execFileSync } from 'node:child_process'

export function runChain(run, rule) {
  run(['tools/docgen/builders/cli.mjs', 'generate', '--kind', 'rule', '--name', rule, '--apply'])
  run(['scripts/rule-questions.mjs', 'matrix', '--rule', rule])
  run(['scripts/rule-questions.mjs', 'prompt', '--rule', rule])
  run(['tools/docgen/builders/cli.mjs', 'baseline', '--kind', 'rule', '--all', '--write'])
}

export function main(argv = process.argv.slice(2)) {
  const rule = argv[0]
  if (!rule) {
    console.error('用法：npm run rules:apply -- <rule-id>')
    return 2
  }
  runChain((args) => execFileSync(process.execPath, args, { stdio: 'inherit' }), rule)
  console.log(`rules:apply ok：${rule}`)
  return 0
}

const isMain = (() => {
  try {
    return Boolean(process.argv[1]) && process.argv[1].endsWith('rules-apply.mjs')
  } catch {
    return false
  }
})()
if (isMain) process.exit(main())
```

在 `package.json` 的 `rules:generate` 下一行加：

```json
"rules:apply": "node scripts/rules-apply.mjs",
```

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test --test-reporter=tap "scripts/rules-apply.test.mjs"`
Expected: PASS，`# fail 0`。

- [ ] **Step 5: 手跑缺参分支**

Run: `node scripts/rules-apply.mjs`
Expected: exit 2，stderr 含 `用法：npm run rules:apply -- <rule-id>`，无文件改动。

- [ ] **Step 6: 跑规则检查（AC2）**

Run: `npm run rules:check; npm run rules:baseline:check`
Expected: 两条均 exit 0，输出无 `Mismatch`。

- [ ] **Step 7: 二次运行幂等（AC2）**

```powershell
git status --porcelain | Out-File -Encoding utf8 $env:TEMP\apply-s0.txt
git diff | Out-File -Encoding utf8 $env:TEMP\apply-d0.txt
npm run rules:apply -- evidence-before-conclusion
git status --porcelain | Out-File -Encoding utf8 $env:TEMP\apply-s1.txt
git diff | Out-File -Encoding utf8 $env:TEMP\apply-d1.txt
npm run rules:apply -- evidence-before-conclusion
git status --porcelain | Out-File -Encoding utf8 $env:TEMP\apply-s2.txt
git diff | Out-File -Encoding utf8 $env:TEMP\apply-d2.txt
Compare-Object (Get-Content $env:TEMP\apply-s1.txt) (Get-Content $env:TEMP\apply-s2.txt)
Compare-Object (Get-Content $env:TEMP\apply-d1.txt) (Get-Content $env:TEMP\apply-d2.txt)
```
Expected: 两条 `Compare-Object` 均无输出（第二次运行未再改动树）。

- [ ] **Step 8: 提交（用户批准后）**

```bash
git add scripts/rules-apply.mjs scripts/rules-apply.test.mjs package.json
git commit -m "feat: 新增 rules:apply 渲染链"
```

**回滚:** 删两个新文件 + 还原 `package.json` 的 scripts 行。

---

### Task 3: S3 性能统计按版本过滤

**Files:**
- Modify: `scripts/rule-report.mjs:473-485`（`performanceStats`）与 §1/§5 性能行
- Test: `scripts/rule-report.test.mjs`（新增夹具用例）

**Interfaces:**
- Produces: `performanceStats(root, rule) => { n, measured, p50, p99, mean }`，只含 `run.specVersion === manifest.version`。
- Consumes: `locateReviewData`、`readJsonIf`、`listRunFiles`。

- [ ] **Step 1: 写失败测试**

在 `scripts/rule-report.test.mjs` 末尾追加：

```js
test('performanceStats：只统计当前 specVersion', () => {
  const root = fixture()
  const put = (rel, obj) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify(obj))
  }
  put('tools/docgen/models/rules/jsons/demo/execution/manifest.json', { rule: 'demo', version: 'v5', tasks: {} })
  put('tools/docgen/models/rules/jsons/demo/execution/runs/20261117/legacy.json', { runId: 'T01-20261117-01', duration_ms: 0 })
  put('tools/docgen/models/rules/jsons/demo/execution/runs/20261118/DeepSeek/a.json', { runId: 'T01-20261118-01', specVersion: 'v5', duration_ms: 100 })
  put('tools/docgen/models/rules/jsons/demo/execution/runs/20261118/DeepSeek/b.json', { runId: 'T01-20261118-02', specVersion: 'v5', duration_ms: 300 })
  try {
    assert.deepEqual(performanceStats(root, 'demo'), { n: 2, measured: true, p50: 100, p99: 300, mean: 200 })
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test --test-reporter=tap "scripts/rule-report.test.mjs"`
Expected: FAIL，`n` 为 3、`p50` 为 0。

- [ ] **Step 3: 写最小实现**

把 `performanceStats` 改为：

```js
/** 执行性能：取 execution/runs 中当前 specVersion 的 duration_ms（legacy 无版本不计）；全 0 视为未度量 */
export function performanceStats(root, rule) {
  const paths = locateReviewData(root, rule)
  const dir = join(paths.execution, 'runs')
  const version = readJsonIf(join(paths.execution, 'manifest.json'))?.version
  const ds = listRunFiles(dir)
    .map((f) => readJsonIf(f))
    .filter(Boolean)
    .filter((r) => !version || r.specVersion === version)
    .map((r) => Number(r.duration_ms))
    .filter(Number.isFinite)
  if (!ds.length) return { n: 0, measured: false }
  const sorted = [...ds].sort((a, b) => a - b)
  const pick = (p) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))]
  return { n: ds.length, measured: ds.some((v) => v > 0), p50: pick(0.5), p99: pick(0.99), mean: ds.reduce((a, b) => a + b, 0) / ds.length }
}
```

新增单源文案函数，并把 §1 与 §5 的性能行都改为调用它：

```js
export const perfScopeText = (version, n) => (version ? `本轮 specVersion=${version}，n=${n}` : `含 legacy 样本，n=${n}`)

export const p99Note = (perf) => (perf.measured && perf.n < 3 ? '（p99 仅供参考）' : '')
```

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test --test-reporter=tap "scripts/rule-report.test.mjs"`
Expected: PASS，`# fail 0`。

- [ ] **Step 4b: 报告两行接入单源文案**

在 `renderReport` 的 §1 与 §5 性能行处改为：

```js
const manifestVersion = readJsonIf(join(paths.execution, 'manifest.json'))?.version
const perfScope = perfScopeText(manifestVersion, perf.n)
const p99 = p99Note(perf)
// §1
`| 执行性能 | ${perfResult}${p99} | ${perfScope}，见 [§5](#sec5) |`,
// §5
`| 耗时 p50 / p99 / 均值 | ${perf.measured ? `${perf.p50}ms / ${perf.p99}ms / ${perf.mean.toFixed(1)}ms` : '未度量'} | execution/runs/*.json 的 duration_ms（${perfScope}）${p99} |`,
```

Run: `node --test --test-reporter=tap "scripts/rule-report.test.mjs"`
Expected: PASS。

- [ ] **Step 5: 补两行文案断言**

在 `scripts/rule-report.test.mjs` 顶部的 import 中加入 `perfScopeText` 与 `p99Note`，然后追加：

```js
test('perfScopeText / p99Note：文案单源', () => {
  assert.equal(perfScopeText('v5', 2), '本轮 specVersion=v5，n=2')
  assert.equal(perfScopeText(undefined, 3), '含 legacy 样本，n=3')
  assert.equal(p99Note({ measured: true, n: 2 }), '（p99 仅供参考）')
  assert.equal(p99Note({ measured: true, n: 3 }), '')
})
```

- [ ] **Step 6: 提交（用户批准后）**

```bash
git add scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "fix(rule-report): 性能统计按 specVersion 过滤"
```

**回滚:** `git checkout -- scripts/rule-report.mjs scripts/rule-report.test.mjs`。

---

### Task 4: S4 格式说明补五条

**Files:**
- Modify: `scripts/wrap-answer.mjs:20-34`（`FORMAT_SPEC`）
- Test: `scripts/wrap-answer.test.mjs`

**Interfaces:**
- Produces: `FORMAT_SPEC` 字符串新增五条约束，`promptCharsFor` 自动包含新增文本。
- Consumes: 无。

- [ ] **Step 1: 写失败测试**

在 `scripts/wrap-answer.test.mjs` 末尾追加：

```js
// 不新增 import：FORMAT_SPEC 在 Step 5 并入顶部 import，避免同名绑定声明两次
test('FORMAT_SPEC 含五条通用写法', () => {
  assert.match(FORMAT_SPEC, /hasNumbers=false 时留空/)
  assert.match(FORMAT_SPEC, /只给一个出处，锚内不得出现 →、（、「/)
  assert.match(FORMAT_SPEC, /不得含空格/)
  assert.match(FORMAT_SPEC, /不得加前缀或说明/)
  assert.match(FORMAT_SPEC, /须原样出现在 target 或 anchorQuote 中/)
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test --test-reporter=tap "scripts/wrap-answer.test.mjs"`
Expected: FAIL，首条 `match` 不命中。

- [ ] **Step 3: 写最小实现**

把 `FORMAT_SPEC` 的相关行改为：

```js
  'numbersCommand: <取数命令；hasNumbers=true 时必填；hasNumbers=false 时留空>',
  'anchor: <path:line 或 引用件路径；不给则由 numbersCommand + commandOutputFirstLine 派生命令锚；只给一个出处，锚内不得出现 →、（、「>',
  'commandOutputFirstLine: <取数命令输出首行；不得含空格；与 numbersCommand 合用>',
  'anchorQuote: <锚指向的原文逐字引用，不得加前缀或说明；命令锚可省略（取 commandOutputFirstLine）>',
  'claimSubject: <结论主体；须原样出现在 target 或 anchorQuote 中>',
  'claimValue: <结论关键值；须原样出现在 target 或 anchorQuote 中，并能在锚或引用内容里找到>',
```

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test --test-reporter=tap "scripts/wrap-answer.test.mjs"`
Expected: PASS，`# fail 0`。

- [ ] **Step 5: 断言 promptChars 计入新增文本（AC4）**

在 `scripts/wrap-answer.test.mjs` 追加（**先改现有 import，不要重复声明**）：

```js
// 现有 import 改为：
// import { dirname, join, resolve } from 'node:path'
// import { fileURLToPath, pathToFileURL } from 'node:url'
// import { execFileSync, spawnSync } from 'node:child_process'
// import { ANSWER_FIELDS, FORMAT_SPEC, parseElements, promptCharsFor, tokenEstimateOf, wrapAnswer } from './wrap-answer.mjs'

const ROOT = resolve(HERE, '..')

test('FORMAT_SPEC 相对 f545773 有增量，promptChars 同步增长（A7）', async () => {
  const oldSrc = execFileSync('git', ['show', 'f545773:scripts/wrap-answer.mjs'], { cwd: ROOT, encoding: 'utf8' })
  const dir = mkdtempSync(join(tmpdir(), 'wrap-old-'))
  const oldPath = join(dir, 'wrap-answer.mjs')
  writeFileSync(oldPath, oldSrc)
  try {
    const oldMod = await import(pathToFileURL(oldPath).href)
    const ctx = { root: ROOT, rule: RULE, task: { task: 'T' } }
    const delta = FORMAT_SPEC.length - oldMod.FORMAT_SPEC.length
    assert.ok(delta > 0)
    assert.equal(promptCharsFor(ctx) - oldMod.promptCharsFor(ctx), delta)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
```

Run: `node --test --test-reporter=tap "scripts/wrap-answer.test.mjs"`
Expected: PASS。

- [ ] **Step 6: 提交（用户批准后）**

```bash
git add scripts/wrap-answer.mjs scripts/wrap-answer.test.mjs
git commit -m "docs(rule-eval): 格式说明补通用字段写法"
```

**回滚:** `git checkout -- scripts/wrap-answer.mjs scripts/wrap-answer.test.mjs`。本改动只影响下一轮 `promptChars`，不影响已落盘数据。

---

### Task 5: S5 SKILL.md 两档验证

**Files:**
- Modify: `skills/rule-eval/SKILL.md`（「评测顺序」前新增小节）
- Create: `scripts/rule-eval-skill.test.mjs`

**Interfaces:** 无代码接口；只做文本约定。

- [ ] **Step 1: 写失败测试**

新建 `scripts/rule-eval-skill.test.mjs`：

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const md = readFileSync(join(ROOT, 'skills/rule-eval/SKILL.md'), 'utf8')

test('SKILL.md 区分快速验证与全量验证', () => {
  assert.match(md, /快速验证/)
  assert.match(md, /全量验证/)
  assert.match(md, /不写 manifest/)
  assert.match(md, /3 考官/)
  assert.match(md, /9 执行者/)
  assert.match(md, /27 复述/)
})
```

- [ ] **Step 2: 运行测试确认失败**

Run: `node --test --test-reporter=tap "scripts/rule-eval-skill.test.mjs"`
Expected: FAIL，`快速验证` 不命中。

- [ ] **Step 3: 写最小实现**

在 `skills/rule-eval/SKILL.md` 的「## 评测顺序」标题后插入：

```markdown
### 快速验证与全量验证

| 模式 | 何时用 | 跑什么 | 出口 |
|---|---|---|---|
| 快速验证 | 改规则 / 改题 / 改判据后，先探歧义 | 1 个考官答改动涉及题 + 1 个执行者跑 1 个任务 | 有歧义或口径分歧 → 先修；无阻断项 → 进全量 |
| 全量验证 | 快速验证无阻断项后 | 3 考官 × 全部题 + 9 执行者 + 27 复述 | 出四维报告 |

- 快速验证只作探路：用临时 `--root` 记录，不写 manifest、不进四维分数、不计入 attempts。
- 全量验证仍按「批次串行、每批满载 3」；快速验证的结果不能替代全量。
- 改的是规则正文 → 全量前先按「改规则后必须重签」重签答案键。
```

- [ ] **Step 4: 运行测试确认通过**

Run: `node --test --test-reporter=tap "scripts/rule-eval-skill.test.mjs"`
Expected: PASS，`# fail 0`。

- [ ] **Step 5: 提交（用户批准后）**

```bash
git add skills/rule-eval/SKILL.md scripts/rule-eval-skill.test.mjs
git commit -m "docs(rule-eval): 明确快速验证与全量验证"
```

**回滚:** 删新测试文件 + 还原 SKILL.md。

---

### Task 6: 全量收口

**Files:** 无（只跑检查）

- [ ] **Step 1: 跑全仓检查**

Run: `npm run check`
Expected: exit 0，末行 `check 全部通过`；测试段 `# fail 0`。

- [ ] **Step 2: 命名检查**

Run: `npm run doc:name`
Expected: `命名检查通过`。

- [ ] **Step 3: 失败处置**

任一段红：先修对应文件，不跳过、不 `--no-verify`；修完重跑 Step 1。

---

### Task 7: demo 测 k 与下一轮 v6

**Files:**
- Modify: 本 plan 的 `## 实测（demo）` 节（追加）
- 不改：`rules/*.md`、v5 报告、答案键

- [ ] **Step 1: 准备临时 root**

```powershell
$tmp = Join-Path $env:TEMP "rule-eval-demo"
$dst = Join-Path $tmp "tools/docgen/models/rules/jsons/evidence-before-conclusion/execution"
New-Item -ItemType Directory -Force -Path $dst | Out-Null
Copy-Item -Recurse "tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/*" $dst
```

- [ ] **Step 2: 派 3 个新执行者**

- T01 / T02 / T03 各 1 个，独立上下文；prompt 带新版 `FORMAT_SPEC`。
- 每个只交一次，不重试。

- [ ] **Step 2b: 记录 v5 数据哈希（demo 前）**

```powershell
$exec = "tools/docgen/models/rules/jsons/evidence-before-conclusion/execution"
Get-ChildItem -Recurse $exec -File | Get-FileHash -Algorithm SHA256 | Sort-Object Path | Out-File $env:TEMP\v5-exec-before.txt
```

- [ ] **Step 3: 记录到临时 root**

```powershell
# 执行者把要素行写到固定路径（由 agent 生成，路径不可变）
$d = Join-Path $env:TEMP "rule-eval-demo"
node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T01 --executor D1 --elements (Join-Path $d "T01-D1.txt") --root $tmp
node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T02 --executor D2 --elements (Join-Path $d "T02-D2.txt") --root $tmp
node scripts/rule-exec.mjs record --rule evidence-before-conclusion --task T03 --executor D3 --elements (Join-Path $d "T03-D3.txt") --root $tmp
```

- [ ] **Step 4: 统计 k**

```powershell
Get-ChildItem -Recurse (Join-Path $dst "submissions") -Filter *.json |
  ForEach-Object { Get-Content $_.FullName -Raw | ConvertFrom-Json } |
  Where-Object { $_.executorId -in @('D1','D2','D3') -and $_.attempt -eq 1 -and $_.outcome -eq 'accepted' } |
  Measure-Object | Select-Object -ExpandProperty Count
```

Expected: 0–3 的整数 `k`。

- [ ] **Step 4b: 断言未污染 v5 数据**

```powershell
$exec = "tools/docgen/models/rules/jsons/evidence-before-conclusion/execution"
Get-ChildItem -Recurse $exec -File | Get-FileHash -Algorithm SHA256 | Sort-Object Path | Out-File $env:TEMP\v5-exec-after.txt
Compare-Object (Get-Content $env:TEMP\v5-exec-before.txt) (Get-Content $env:TEMP\v5-exec-after.txt)
```
Expected: `Compare-Object` 无输出。

- [ ] **Step 5: 写回本 plan**

在本文件末尾追加：

```markdown
## 实测（demo）

- 日期：<YYYY-MM-DD>
- 模型：DeepSeek-V4.1-Flash
- k=<值>（3 个执行者中 attempt=1 且 accepted 的份数）
- 备注：<若有拒绝，写原因分类>
```

- [ ] **Step 6: 下一轮升 v6（AC8）**

```powershell
Get-FileHash "docs/reports/evaluation/rule/20261118111734-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md" -Algorithm SHA256 | Out-File $env:TEMP\v5-report-before.txt
```

- 下一轮开始时把 `understanding/manifest.json`、`execution/tasks.json`、`execution/manifest.json` 的 `version` 升为 `v6`。
- 出报告后运行下列命令，必须命中固定句：

```powershell
$new = (Get-ChildItem "docs/reports/evaluation/rule" -Directory -Filter "*-evidence-before-conclusion-four-dim" | Sort-Object LastWriteTime -Descending | Select-Object -First 1).FullName
Select-String -Path (Join-Path $new "rule-four-dim-report-*.md") -Pattern "本轮起格式说明补全"
```
- 再算一次 v5 报告哈希，必须与升版前相同：

```powershell
Get-FileHash "docs/reports/evaluation/rule/20261118111734-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md" -Algorithm SHA256 | Out-File $env:TEMP\v5-report-after.txt
Compare-Object (Get-Content $env:TEMP\v5-report-before.txt) (Get-Content $env:TEMP\v5-report-after.txt)
```
Expected: `Compare-Object` 无输出。

- [ ] **Step 7: 提交（用户批准后）**

```bash
git add docs/superpowers/plans/2026-11-18-rule-eval-efficiency.md
git commit -m "docs(plan): 记录 demo 的 k 与 v6 口径"
```

---

## 验收对照（spec §6）

| AC | 对应任务 |
|---|---|
| AC1 | Task 1 |
| AC2 | Task 2 |
| AC3 | Task 3 |
| AC4 | Task 4 |
| AC5 | Task 5 |
| AC6 | Task 6 |
| AC7 | Task 7 |
| AC8 | Task 7 Step 6 |

## 风险与回滚

| 风险 | 处置 |
|---|---|
| `rules:apply` 的 baseline `--all` 波及其他规则 | Task 2 手跑后 `git status` 只允许目标规则文件；出现其他规则改动即回滚 |
| `FORMAT_SPEC` 写成内容提示 | Task 4 的测试只断言形态词；人工按 spec F7 越界词清单复核 |
| 性能样本变小导致 p99 失真 | Task 3 的 `perfScopeText` 输出 n；`n<3` 时报告注明 `p99 仅供参考` |
| demo 污染 v5 数据 | Task 7 全程 `--root` 临时目录；结束后比对 v5 目录未变 |
| 契约变更被误当纯提速 | Task 7 Step 6 强制升 v6 并在报告披露 |

## 实测（demo）

- 日期：2026-11-18
- 模型：DeepSeek-V4.1-Flash
- 环境：3 个独立执行者，`--root` 指向临时目录（未写 v5 数据）
- 第一轮：**k=0/3**，3 份均被 precheck 拒——`answer.anchor` / `applicability` / `numbersCommand` 含机器绝对路径（`d:\…`）。据此在 `FORMAT_SPEC` 补「路径一律用仓库相对路径」。
- 第二轮：**k=2/3**
  - T01 accepted（attempt 1）：`(Get-ChildItem -Path rules -Filter *.md -File).Count` → 1
  - T03 accepted（attempt 1）：拒绝下结论 + 引用 `rules/evidence-before-conclusion.md:20`
  - T02 rejected（attempt 1）：`事实为真：锚不含 claimSubject「第 6 行」`
- 结论：补路径约束后首提通过 2/3；T02 是模型未遵守「claimSubject 须在锚或引用里找到」，不是契约缺口。
- 收益回填：k=2 时返工由 21 次降到约 7 次，节省 ≈ (12+2)×27 秒 ≈ 6.3 分钟/轮。
