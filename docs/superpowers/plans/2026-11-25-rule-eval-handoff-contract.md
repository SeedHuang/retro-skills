# rule-eval 交接层契约 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让四个派发入口产出「任务书 + 空骨架」、复述每次提交都有 attempt 位、稳定性比较口径开跑前预注册并可复现。

**Architecture:** 先抽两个纯函数模块（`scripts/lib/handoff.mjs` 管模板/骨架/预检，`scripts/lib/stability.mjs` 管材料字段比较），并把义务常量下沉到 `scripts/lib/obligations.mjs` 以避免循环依赖；再把四个入口接上 `--handoff`、三个入口接上 `--check`，随后改理解度批量 defaults 兜底、复述 attempt 目录与读侧、稳定性预注册与报告软点，最后同步技能正文与既有断言。

**Tech Stack:** Node.js ESM、`node:test`、`node:assert/strict`、既有 `npm run check`、`scripts/check-plan.mjs`。

**Spec:** `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md`

**Testcase:** `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md`

## Global Constraints

- 不改判分语义：一次通过门、执行度五项、理解度叶子口径、`stabilityOk` 通过条件一律不动。
- 不做答案隔离，不新增越界计数兜底；禁读行只防漂移。
- 不迁移历史复述文件、不回写历史 `run.json`；旧形态只做兼容读。
- 模板与键集合只在 `scripts/lib/handoff.mjs` 定义一份；入口不得另抄。
- `--check` 失败一律 exit 2，且不写 `submissions/` / `runs/` / `replays/`、不追加 deviations、不计 attempt。
- 本 plan 的 `git commit` 步骤归**执行轮**，由用户授权后执行；本设计轮不 commit、不 push、不建分支。
- 每任务完成即跑对应测试文件；跨任务合入前跑 `npm run check`。

---

### Task 1: 交接件模块与义务常量下沉

**Files:**
- Create: `scripts/lib/handoff.mjs`
- Create: `scripts/lib/obligations.mjs`
- Modify: `scripts/rule-exec.mjs:30-32`（三个常量改为从 `lib/obligations.mjs` 引入并原样再导出）
- Test: `scripts/lib/handoff.test.mjs`（新建）

**Interfaces:**
- Consumes: 无
- Produces:
  - `scripts/lib/obligations.mjs`：`OBLIGATIONS`、`OBLIGATION_FIELDS`、`SELF_STATUS`
  - `handoff.HANDOFF_KINDS`、`handoff.SKELETON_FILE`、`handoff.BAN_READ_LINE`
  - `handoff.skeletonKeys(kind) -> string[]`
  - `handoff.renderTaskBook({ kind, outDir, task, requirements }) -> { file, text }`
  - `handoff.renderSkeleton({ kind, outDir, questions }) -> { file, keys }`
  - `handoff.checkSkeleton(kind, data) -> string[]`

- [ ] **Step 1: 写失败测试（单源与骨架形状）**

```js
// scripts/lib/handoff.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ELEMENT_KEYS, formatSpecSha } from '../wrap-answer.mjs'
import { OBLIGATIONS } from './obligations.mjs'
import { BAN_READ_LINE, checkSkeleton, renderSkeleton, renderTaskBook, skeletonKeys } from './handoff.mjs'

const tmp = () => mkdtempSync(join(tmpdir(), 'handoff-'))

test('TC-HAND-05：三种骨架键集合等于单源常量，除例外外全 null', () => {
  const dir = tmp()
  try {
    const exec = renderSkeleton({ kind: 'exec', outDir: dir })
    const data = JSON.parse(readFileSync(exec.file, 'utf8'))
    assert.deepEqual(Object.keys(data).sort(), [...ELEMENT_KEYS, 'formatSpecSha', '_hint'].sort())
    for (const k of ELEMENT_KEYS) assert.equal(data[k], null)
    assert.equal(data.formatSpecSha, formatSpecSha())

    const replay = renderSkeleton({ kind: 'replay', outDir: dir })
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(replay.file, 'utf8'))), OBLIGATIONS)

    const und = renderSkeleton({ kind: 'understanding', outDir: dir, questions: ['C01', 'C02'] })
    assert.deepEqual(JSON.parse(readFileSync(und.file, 'utf8')).runs, [
      { question: 'C01', answer: [] },
      { question: 'C02', answer: [] },
    ])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-HAND-12：四类任务书禁读行逐字相同', () => {
  const dir = tmp()
  try {
    const lines = ['exec', 'replay', 'stability', 'understanding'].map((kind) => {
      const { file } = renderTaskBook({ kind, outDir: dir, task: '跑任务', requirements: [] })
      const all = readFileSync(file, 'utf8').split(/\r?\n/)
      return all[all.indexOf('## 禁读') + 1]
    })
    assert.equal(new Set(lines).size, 1)
    assert.equal(lines[0], BAN_READ_LINE)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/lib/handoff.test.mjs`
Expected: FAIL（`Cannot find module .../handoff.mjs`）

- [ ] **Step 3: 新建 `scripts/lib/obligations.mjs` 并改 rule-exec 引入**

```js
// scripts/lib/obligations.mjs —— 义务键与自证三态的单源（原在 rule-exec.mjs 顶部）
export const OBLIGATIONS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']
export const OBLIGATION_FIELDS = { o1: 'anchor', o2: 'applicability', o3: 'target', o4: 'numbersCommand', o5: 'missReport', o6: 'authorization' }
export const SELF_STATUS = ['satisfied', 'missing', 'na']
```

`scripts/rule-exec.mjs` 顶部把三行定义替换为：

```js
import { OBLIGATIONS, OBLIGATION_FIELDS, SELF_STATUS } from './lib/obligations.mjs'
export { OBLIGATIONS, OBLIGATION_FIELDS, SELF_STATUS }
```

- [ ] **Step 4: 新建 `scripts/lib/handoff.mjs`**

```js
// 交接件单源：任务书模板 + 空骨架 + 预检（spec FR-01 / FR-02）
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ELEMENT_KEYS, formatSpecSha } from '../wrap-answer.mjs'
import { OBLIGATIONS, SELF_STATUS } from './obligations.mjs'

export const HANDOFF_KINDS = ['understanding', 'exec', 'replay', 'stability']
export const SKELETON_FILE = { understanding: 'answers.json', exec: 'elements.json', replay: 'replay-items.json', stability: 'elements.json' }
export const BAN_READ_LINE = '不得读取 tools/docgen/models/rules/jsons/ 下任何文件。'
const HINT = '只填 null 处；键名与顺序不要改'

export function skeletonKeys(kind) {
  if (kind === 'exec' || kind === 'stability') return ['_hint', 'formatSpecSha', ...ELEMENT_KEYS]
  if (kind === 'replay') return [...OBLIGATIONS]
  if (kind === 'understanding') return ['runs']
  throw new Error(`未知交接件类型：${kind}`)
}

export function renderTaskBook({ kind, outDir, task, requirements = [] }) {
  if (!HANDOFF_KINDS.includes(kind)) throw Object.assign(new Error(`未知交接件类型：${kind}`), { exitCode: 2 })
  if (typeof task !== 'string' || !task.trim()) throw Object.assign(new Error('任务原文为空，拒绝产出任务书'), { exitCode: 2 })
  const file = SKELETON_FILE[kind]
  const lines = [
    '# 任务', task.trim(),
    ...requirements.map((r) => `- ${r}`),
    '', '## 你要写', `- ${join(outDir, file)}（只填 null 处，键名与顺序不要改）`,
    '', '## 完成后', `只回一行：done ${file}`,
    '', '## 禁读', BAN_READ_LINE, '',
  ]
  const text = lines.join('\n')
  const out = join(outDir, 'task.md')
  try {
    mkdirSync(outDir, { recursive: true })
    writeFileSync(out, text, 'utf8')
  } catch (e) {
    throw Object.assign(new Error(`交接件目录不可写：${e.message}`), { exitCode: 2 })
  }
  return { file: out, text }
}

export function renderSkeleton({ kind, outDir, questions = [] }) {
  const keys = skeletonKeys(kind)
  let data
  if (kind === 'exec' || kind === 'stability') data = Object.fromEntries([['_hint', HINT], ['formatSpecSha', formatSpecSha()], ...ELEMENT_KEYS.map((k) => [k, null])])
  else if (kind === 'replay') data = Object.fromEntries(OBLIGATIONS.map((k) => [k, null]))
  else data = { runs: questions.map((q) => ({ question: String(q), answer: [] })) }
  const file = join(outDir, SKELETON_FILE[kind])
  try {
    mkdirSync(outDir, { recursive: true })
    writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  } catch (e) {
    throw Object.assign(new Error(`交接件目录不可写：${e.message}`), { exitCode: 2 })
  }
  return { file, keys }
}

export function checkSkeleton(kind, data) {
  const errors = []
  if (kind === 'understanding') {
    const extra = Object.keys(data ?? {}).filter((k) => k !== 'runs')
    if (extra.length) errors.push(`未知键：${extra.join('、')}`)
    if (!Array.isArray(data?.runs) || data.runs.length === 0) errors.push('runs 必须是非空数组')
    for (const [i, r] of (data?.runs ?? []).entries()) {
      const bad = Object.keys(r ?? {}).filter((k) => !['question', 'answer', 'confidence'].includes(k))
      if (bad.length) errors.push(`runs[${i}] 未知键：${bad.join('、')}`)
      if (typeof r?.question !== 'string' || !r.question) errors.push(`runs[${i}].question 必填`)
      if (!Array.isArray(r?.answer) || r.answer.length === 0 || r.answer.some((x) => typeof x !== 'string' || !x.trim())) errors.push(`runs[${i}].answer 必须是非空字符串数组`)
    }
    return errors
  }
  const want = new Set(skeletonKeys(kind))
  const extra = Object.keys(data ?? {}).filter((k) => !want.has(k))
  if (extra.length) errors.push(`未知键：${extra.join('、')}`)
  const missing = [...want].filter((k) => k !== '_hint' && !(k in (data ?? {})))
  if (missing.length) errors.push(`缺键：${missing.join('、')}`)
  const nulls = Object.entries(data ?? {}).filter(([k, v]) => v === null && k !== '_hint').map(([k]) => k)
  if (nulls.length) errors.push(`未填：${nulls.join('、')}`)
  if (kind === 'replay') {
    for (const id of OBLIGATIONS) {
      const it = data?.[id]
      if (it && !SELF_STATUS.includes(it.status)) errors.push(`${id}.status 只能是 ${SELF_STATUS.join(' / ')}`)
      if (it && it.status === 'satisfied' && (typeof it.where !== 'string' || !it.where.trim())) errors.push(`${id}.where 必填`)
      if (it && it.status === 'na' && (typeof it.why !== 'string' || !it.why.trim())) errors.push(`${id}.why 必填`)
    }
  } else if (kind === 'exec' || kind === 'stability') {
    if (data?.formatSpecSha !== formatSpecSha()) errors.push('format-spec-sha 与当前格式规范不一致（字段名 formatSpecSha）')
    for (const k of ELEMENT_KEYS) {
      if (data?.[k] === undefined) continue
      const bool = k === 'hasNumbers' || k === 'lookupHit'
      if (bool ? typeof data[k] !== 'boolean' : typeof data[k] !== 'string') errors.push(`${k} 类型必须是${bool ? '布尔' : '字符串'}`)
    }
  }
  return errors
}
```

- [ ] **Step 5: 补模板单源测试（TC-HAND-14）**

```js
test('TC-HAND-14：模板串在 scripts 生产文件中只出现在 handoff.mjs', () => {
  // 遍历 scripts/**/*.mjs，排除 *.test.mjs；断言四个模板串只命中 handoff.mjs
})
```

实现提示：用 `readdirSync(..., { recursive: true })` 过滤 `scripts/` 下的 `.mjs` 且不以 `.test.mjs` 结尾，逐文件 `includes` 四个串。

- [ ] **Step 6: 跑测试**

Run: `node --test scripts/lib/handoff.test.mjs scripts/rule-exec.test.mjs`
Expected: PASS（rule-exec 既有测试证明常量下沉无行为变化）

- [ ] **Step 7: 提交**

```bash
git add scripts/lib/handoff.mjs scripts/lib/obligations.mjs scripts/lib/handoff.test.mjs scripts/rule-exec.mjs
git commit -m "feat(rule-eval): 抽出交接件模块与义务常量单源"
```

**完成判据：** `TC-HAND-05`、`TC-HAND-12`、`TC-HAND-14` 全绿。
**风险与回滚：** 常量下沉若漏导出，`rule-exec` 既有测试立刻红；回滚本任务提交即可，不触碰其它文件。

### Task 2: 四入口接 `--handoff`

**Files:**
- Modify: `scripts/rule-exec.mjs:17` 附近（新增 `import { renderTaskBook, renderSkeleton } from './lib/handoff.mjs'`）、`:1202-1249`（`runExecPrompt`）、`:1252-1275`（`runStabilityPrompt`）、`:1716-1764`（`runReplayInput`）
- Modify: `scripts/rule-questions.mjs:12` 附近（新增 handoff import）、`:262-320`（参数解析新增 `--handoff`）、`:332-362`（`prompt` 分支）
- Test: `scripts/rule-exec.test.mjs`、`scripts/rule-run.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `renderTaskBook` / `renderSkeleton` / `SKELETON_FILE`
- Produces: 四入口的 `--handoff <dir>`；`<dir>/task.md` + 对应骨架（`replay-input` 另写 `input.md`）

- [ ] **Step 1: 写失败测试（四入口各一条 + 前 5 行）**

```js
test('TC-HAND-01：exec-prompt --handoff 产出 task.md 与 elements.json', () => {
  const { root, execDir } = tempExec()
  const h = join(root, 'handoff')
  try {
    seedActive(execDir, 'demo')
    const r = runCli('scripts/rule-exec.mjs', ['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--handoff', h, '--root', root])
    assert.equal(r.status, 0)
    assert.ok(existsSync(join(h, 'task.md')))
    assert.ok(existsSync(join(h, 'elements.json')))
    assert.match(r.stdout, /## 作答格式/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

其余三入口（TC-HAND-02/03/04）按 testcase §7.4 的前置/步骤逐条补；`TC-HAND-11` 分两组断言：exec / stability / replay 三份前 5 行含 `task.task`，understanding 一份前 5 行含「回答」与题号或 `answers.json`（不要求含 exec 任务原文）。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL（未知参数 `--handoff`）

- [ ] **Step 3: 接 `exec-prompt` 与 `stability-prompt`**

在 `runExecPrompt` 取到 `task` 之后、拼 `lines` 之前插入：

```js
if (flags.handoff) {
  const dir = resolve(flags.handoff)
  renderTaskBook({ kind: 'exec', outDir: dir, task: task.task, requirements: task.answerRequirements ?? [] })
  renderSkeleton({ kind: 'exec', outDir: dir })
}
```

`runStabilityPrompt` 同位置改为 `kind: 'stability'`；两者都不改原有 stdout 逻辑。

- [ ] **Step 4: 接 `replay-input`**

在 `runReplayInput` 的 `process.stdout.write(text)` 之前、状态写入之后插入：

```js
if (flags.handoff) {
  const dir = resolve(flags.handoff)
  renderTaskBook({ kind: 'replay', outDir: dir, task: `逐条复述 ${flags.run} 的 o1–o6 判定`, requirements: ['只填 replay-items.json'] })
  renderSkeleton({ kind: 'replay', outDir: dir })
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'input.md'), text, 'utf8')
}
```

- [ ] **Step 5: 接 `rule-questions prompt`**

参数解析新增（仅 `prompt` 接受）：

```js
if (argv[i] === '--handoff') {
  if (args.sub !== 'prompt') { console.error('InvalidArgs: --handoff 只用于 prompt'); process.exit(2) }
  const v = argv[i + 1]
  if (!v || v.startsWith('--')) { console.error('InvalidArgs: --handoff 缺值'); process.exit(2) }
  args.handoff = v
  i += 1
  continue
}
```

在 `main` 的 `prompt` 分支、调用 `renderPromptMd` **之前**（因为 `renderPromptMd` 内部会读 `questions.json`，缺文件时抛裸 `Error` 会变成 exit 1）：

```js
let cases = null
if (args.handoff) {
  try {
    cases = readJson(join(ruleDir(args.rule), 'understanding', 'questions.json')).cases ?? []
  } catch {
    console.error(`InvalidArgs: 缺 questions.json，无法生成 answers.json 骨架（${join(ruleDir(args.rule), 'understanding', 'questions.json')}）`)
    return 2
  }
}
const { file } = renderPromptMd(args.rule, outDir)
if (args.handoff) {
  const dir = resolve(args.handoff)
  renderTaskBook({ kind: 'understanding', outDir: dir, task: `回答 ${cases.length} 道理解题`, requirements: ['只输出 JSON 到 answers.json'] })
  renderSkeleton({ kind: 'understanding', outDir: dir, questions: cases.map((c) => c.id) })
}
```

`renderTaskBook` / `renderSkeleton` 的 `mkdirSync` / `writeFileSync` 在模块内包 `try/catch`，失败转 `exitCode: 2`（`Object.assign(new Error(...), { exitCode: 2 })`）。

- [ ] **Step 6: 补负例与边界**

按 testcase 补：TC-HAND-06（不给 `--handoff` 零新文件、stdout 不变）、07（`--out` 与 `--handoff` 并存）、08（目录不可写 exit 2）、09（`task` 为空 exit 2）、10（缺 `questions.json` exit 2）、13（`--handoff` 指到文件 exit 2）。08/13 要求先全量渲染再写：`runExecPrompt` 里先校验 `existsSync(flags.handoff) && statSync(...).isDirectory() === false` → exit 2。

- [ ] **Step 7: 跑测试并提交**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-run.test.mjs`
Expected: PASS

```bash
git add scripts/rule-exec.mjs scripts/rule-questions.mjs scripts/rule-exec.test.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): 四个派发入口产出任务书与空骨架"
```

**完成判据：** `TC-HAND-01`～`TC-HAND-04`、`TC-HAND-06`～`TC-HAND-11`、`TC-HAND-13` 全绿。
**风险与回滚：** `--handoff` 若改变 stdout 会破坏既有派发用例；测试断言 stdout sha256 与基线一致，回滚本任务提交。

### Task 3: 空骨架预检 `--check`

**Files:**
- Modify: `scripts/rule-exec.mjs:17` 附近（新增 `import { checkSkeleton } from './lib/handoff.mjs'`）、`:1109`（布尔旗标集加 `check`）、`:1284-1333`（`runRecord` 顶部）、`:1480-1505`（`runReplay` 顶部）
- Modify: `scripts/rule-run.mjs:12` 附近（新增 `import { checkSkeleton } from './lib/handoff.mjs'`）（`parseFlags` 布尔集与 `runRecord` 顶部）、`:982` 起
- Test: `scripts/rule-exec.test.mjs`、`scripts/rule-run.test.mjs`、`scripts/lib/handoff.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `checkSkeleton`；Task 2 的骨架文件
- Produces: `record --elements <f> --check`、`replay --items-file <f> --check`、`rule-run record --file <f> --check`

- [ ] **Step 1: 写失败测试（三类坏输入 + 零落账）**

```js
test('TC-CHK-02：未填骨架 --check exit 2 且零落账', () => {
  const { root, execDir } = tempExec()
  const h = join(root, 'handoff')
  try {
    seedActive(execDir, 'demo')
    runCli('scripts/rule-exec.mjs', ['exec-prompt', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--handoff', h, '--root', root])
    const before = digestTree(execDir)
    const r = runCli('scripts/rule-exec.mjs', ['record', '--rule', 'demo', '--task', 'T01', '--executor', 'e1', '--model', 'm', '--session-id', 'S1', '--elements', join(h, 'elements.json'), '--check', '--root', root])
    assert.equal(r.status, 2)
    assert.match(r.stderr, /未填/)
    assert.deepEqual(digestTree(execDir), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

`TC-CHK-03`（未知键）、`TC-CHK-04`（`hasNumbers:"true"`）、`TC-CHK-05`（截断 JSON）、`TC-CHK-06/07`（行式两态）、`TC-CHK-08/09/10`（replay 三态）、`TC-CHK-11/12`（understanding 两态）、`TC-CHK-13/14/15/19`（互斥）、`TC-CHK-16`（无活动轮仍可判）、`TC-CHK-17`（三次失败零副作用）、`TC-CHK-18`（非 check 仍 exit 1）按 testcase §7.4 逐条补。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-run.test.mjs`
Expected: FAIL（`--check` 被当成未知参数）

- [ ] **Step 3: rule-exec 加布尔旗标与 `record` 预检**

`parseFlags` 的 `booleanFlags` 加 `'check'`。`runRecord` 在 `need(flags, ...)` 之后、`assertActiveRunWithDeviation` **之前**：

```js
if (flags.check) {
  if (flags.answer || flags['answer-file']) throw fail(2, '--check 与 --answer / --answer-file 互斥')
  if (!flags.elements) throw fail(2, '--check 必须配合 --elements')
  const text = readFileSync(resolve(flags.elements), 'utf8')
  let data
  if (text.trimStart().startsWith('{')) {
    try {
      data = JSON.parse(text)
    } catch (e) {
      throw fail(2, `骨架不是合法 JSON：${e.message}`)
    }
  } else {
    const parsed = parseElements(text.replace(new RegExp(SHA_LINE_RE.source, 'gm'), ''))
    if (parsed.errors.length) throw fail(2, `骨架不合规：${parsed.errors.join('；')}`)
    const bools = new Set(['hasNumbers', 'lookupHit'])
    data = { ...parsed.elements, formatSpecSha: (text.match(SHA_LINE_RE) ?? [])[1] }
    for (const k of bools) {
      if (typeof data[k] !== 'string') continue
      if (data[k] !== 'true' && data[k] !== 'false') throw fail(2, `骨架不合规：${k} 只能是 true / false`)
      data[k] = data[k] === 'true'
    }
  }
  const errors = checkSkeleton('exec', data)
  if (errors.length) throw fail(2, `骨架不合规：${errors.join('；')}`)
  console.log(`check ok：${flags.elements}`)
  return 0
}
```

- [ ] **Step 4: `replay` 预检与互斥**

`runReplay` 开头（`if (flags.file)` 之前）：

```js
if (flags.check) {
  if (flags.file) throw fail(2, '--check 与批量 --file 互斥')
  if (flags.items || (Array.isArray(flags.semantic) && flags.semantic.length)) throw fail(2, '--check 与 --items / --semantic 互斥')
  if (!flags['items-file']) throw fail(2, '--check 必须配合 --items-file')
  let data
  try {
    data = JSON.parse(readFileSync(resolve(flags['items-file']), 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw fail(2, `骨架不是合法 JSON：${e.message}`)
  }
  const errors = checkSkeleton('replay', data)
  if (errors.length) throw fail(2, `骨架不合规：${errors.join('；')}`)
  console.log(`check ok：${flags['items-file']}`)
  return 0
}
```

- [ ] **Step 5: rule-run 加 `--check`**

`parseFlags` 布尔集加 `check`；`runRecord` 开头：

```js
if (flags.check) {
  if (!flags.file) throw fail(2, '--check 必须配合 --file')
  if (flags.question) throw fail(2, '--check 与 --question 互斥')
  let doc
  try {
    doc = JSON.parse(readFileSync(resolve(flags.file), 'utf8').replace(/^\uFEFF/, ''))
  } catch (e) {
    throw fail(2, `骨架不是合法 JSON：${e.message}`)
  }
  const errors = checkSkeleton('understanding', doc)
  if (errors.length) throw fail(2, `骨架不合规：${errors.join('；')}`)
  console.log(`check ok：${flags.file}`)
  return 0
}
```

- [ ] **Step 6: `checkSkeleton` 单测补齐**

在 `handoff.test.mjs` 覆盖 `TC-CHK-01/02/03/04/05/06/07/08/09/10/11/12` 的纯函数面（不启进程的用例），CLI 面留在两个测试文件。

- [ ] **Step 7: 跑测试并提交**

Run: `node --test scripts/lib/handoff.test.mjs scripts/rule-exec.test.mjs scripts/rule-run.test.mjs`
Expected: PASS

```bash
git add scripts/rule-exec.mjs scripts/rule-run.mjs scripts/lib/handoff.test.mjs scripts/rule-exec.test.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): 空骨架预检 --check 拒收不落账"
```

**完成判据：** `TC-CHK-01`～`TC-CHK-19` 全绿。
**风险与回滚：** `--check` 若排在开工守卫之后，TC-CHK-16 会红；把预检块固定为函数首段，回滚仅需撤销本任务提交。

### Task 4: 理解度 `answers.json` 直连批量 record

**Files:**
- Modify: `scripts/rule-run.mjs:892-932`（`runRecordBatch` 的 `pick` 与必需字段）
- Test: `scripts/rule-run.test.mjs`

**Interfaces:**
- Consumes: Task 3 的 `--check`（同一份骨架判定）
- Produces: `pick(key) = item > doc.defaults > 同名 CLI 旗标`；固定串 `缺 <field>（可在 defaults 或命令行旗标提供）`

- [ ] **Step 1: 写失败测试**

```js
test('TC-ANS-01：仅 runs 的 answers.json + CLI 旗标能落 run', () => {
  const { root, understanding } = tempUnderstanding()
  const file = join(root, 'answers.json')
  try {
    writeFileSync(file, JSON.stringify({ runs: [{ question: 'C01', answer: ['C', 'E'] }] }))
    const r = runCli('scripts/rule-run.mjs', ['record', '--rule', 'demo', '--file', file, '--model', 'm', '--session-id', 'S1', '--prompt', 'p1', '--context', 'c1', '--attempt-kind', 'normal', '--root', root])
    assert.equal(r.status, 0, r.stderr)
    assert.equal(readdirSync(join(understanding, 'runs', 'm')).filter((f) => f.endsWith('.json')).length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

`TC-ANS-02`（文件优先）、`03`（item 优先）、`04`～`07`（缺四类字段 exit 2 固定串）、`08`（单条失败 exit 1）、`09`（顺序）、`10`（结构坏）、`11`（confidence 可选）、`12`（status attempts 计数）按 testcase §7.4 补。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-run.test.mjs`
Expected: FAIL（`缺 model（可在 defaults 提供）`）

- [ ] **Step 3: 改 `pick` 与必需字段**

```js
const cliOf = (key) => flags[key === 'attemptKind' ? 'attempt-kind' : key]
const pick = (key) => item?.[key] ?? defaults[key] ?? cliOf(key)
const sessionOf = (item) => item?.sessionId ?? defaults.sessionId ?? flags['session-id']
```

把 `:899` 与 `:915` 的 sessionId 取值改为 `sessionOf(item)`；把 `:911` 的报错串改为：

```js
if (!pick(key)) throw fail(2, `缺 ${key}（可在 defaults 或命令行旗标提供）`)
```

- [ ] **Step 4: 跑测试并提交**

Run: `node --test scripts/rule-run.test.mjs`
Expected: PASS

```bash
git add scripts/rule-run.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): 理解度 answers.json 可由 CLI 补齐编排字段"
```

**完成判据：** `TC-ANS-01`～`TC-ANS-12` 全绿。
**风险与回滚：** CLI 覆盖文件显式值的顺序写反会让复现失真；测试 TC-ANS-02/03 固定优先级，回滚本任务提交。

### Task 5: 复述 attempt 位

**Files:**
- Modify: `scripts/rule-exec.mjs:536-558`（`readRunReplays`）、`:794-800`（`readDirReplays`）、`:808-840`（`compareReplays` 配对）、`:843-862`（`recordExecReplay`）、`:1480-1564`（`runReplay`）、`:1588-1712`（`runReplayBatch`）、`:1767-1804`（`runAb` 的版本探测）、`:991-1022`（`judgeTask` 行判定与 `replayAttempts`）
- Test: `scripts/rule-exec.test.mjs`

**Interfaces:**
- Consumes: 无
- Produces:
  - `replays/<模型>/<runId>/<replayerId>/attempt-<N>.json`（记录内自带 `attempt`、`outcome`）
  - `recordExecReplay(..., { outcome = 'accepted', reasons = [] })`
  - `readRunReplays(execDir, runId)` → `[{ file, replay }]`（每 replayer 一条，`replay.attempt` / `replay.outcome`）
  - manifest 字段 `tasks.<tid>.models.<m>.replayAttempts = { <runId>: <n> }`（每 run 的提交次数，含 rejected）

- [ ] **Step 1: 写失败测试**

```js
test('TC-ATT-03：accepted 后提交被拒，落 rejected attempt-2 且旧文件不动', () => {
  const { root, execDir } = tempExec()
  try {
    seedActive(execDir, 'demo')
    seedRuns(execDir, [answer()])
    const runId = readTaskRuns(execDir, 'T01')[0].run.runId
    runReplayOnce(execDir, runId, 'R1', 'S1', { o1: { status: 'satisfied', where: 'anchor' } })
    const before = sha256(readFileSync(join(execDir, 'replays', 'm', runId, 'R1', 'attempt-1.json')))
    const r = runReplayOnce(execDir, runId, 'R1', 'S2', { o1: { status: 'missing' } })
    assert.equal(r.status, 1)
    assert.match(r.stderr, /复述与脚本判定不一致/)
    const p2 = join(execDir, 'replays', 'm', runId, 'R1', 'attempt-2.json')
    const a2 = JSON.parse(readFileSync(p2, 'utf8'))
    assert.equal(a2.outcome, 'rejected')
    assert.ok(a2.reasons.length > 0)
    assert.equal(sha256(readFileSync(join(execDir, 'replays', 'm', runId, 'R1', 'attempt-1.json'))), before)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

`TC-ATT-01/02/04`（首提两态与再通过）、`05/06/07/08`（读侧与兼容）、`09/10`（ab）、`11/12`（judge）、`13`（replayAttempts）、`14/15`（失败与不迁移）按 testcase §7.4 补。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL（`复述已存在`）

- [ ] **Step 3: 改写入路径与 rejected 留痕**

`recordExecReplay`：

```js
const base = join(targetDir, runId, replayerId)
try {
  mkdirSync(base, { recursive: true })
} catch (e) {
  throw fail(2, `attempt 目录创建失败：${e.message}`)
}
const n = readdirSync(base).filter((f) => /^attempt-\d+\.json$/.test(f)).length + 1
const file = join(base, `attempt-${n}.json`)
const replay = { runId, taskId, replayerId, sessionId, roundId, items, attempt: n, outcome, ...(reasons.length ? { reasons } : {}), executedAt: new Date().toISOString(), ...(itemsFrom ? { itemsFrom } : {}), ...(durationMs === undefined ? {} : { durationMs }) }
writeJson(file, replay)
```

若 `validateReplay` 有错：`outcome = 'rejected'`、`reasons = errors`，写盘后 `throw fail(2, ...)`（保持既有退出码）。

`runReplay` 与 `runReplayBatch` 把 `checkItemsAgainstScript` 的 `diffs` 改为传入 `outcome: 'rejected', reasons: [JSON.stringify(diffs)]`，写盘后再 `throw fail(1, '复述与脚本判定不一致：…')`。

- [ ] **Step 4: 改读取与配对**

```js
export function readRunReplays(execDir, runId, dir = replaysDir(execDir)) {
  // 1) 新目录：replays/<模型>/<runId>/<replayerId>/attempt-*.json，每 replayer 取最大 N
  // 2) 若存在任何新目录命中，忽略平铺（目录级）
  // 3) 平铺：replays/**/<runId>-<replayerId>.json 读作 attempt 1 + accepted
  // 返回 [{ file, replay }]，attempt/outcome 在 replay 记录内
}
```

`readDirReplays(dir)` 改为返回 `{ [key]: { file, replay } }`，`key = `${runId}::${replayerId}``，每键取最大 `replay.attempt`；`compareReplays` 用该键配对，读字段改为 `b.replay.runId` / `b.replay.replayerId`（现状 `scripts/rule-exec.mjs:823-824` 读 `b.runId` / `b.replayerId`，改造后必须同步，否则 diff 证据丢主体），缺键 → `fail(2, `ab 配对缺失：${key}`)`。`runAb` 的版本探测同步改读记录字段：`for (const { replay } of Object.values(readDirReplays(base))) { const found = findRunById(execDir, replay.runId) ... }`（现状 `scripts/rule-exec.mjs:1780` `const found = findRunById(execDir, r.runId)`）。旧平铺文件读入时在内存补 `attempt: 1` 与 `outcome: 'accepted'`，不回写文件。

- [ ] **Step 5: judge 与计数**

`judgeTask` 行判定：`replays` 元素取最新；若 `replay.outcome === 'rejected'`，`rowReasons.push(`replay rejected：${(replay.reasons ?? []).join('；')}`)`。`entry.replayAttempts` 取该 run 的 attempt 文件数（含 rejected）。

- [ ] **Step 6: 跑测试并提交**

Run: `node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`
Expected: PASS

```bash
git add scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 复述改 attempt 位并保留被拒记录"
```

**完成判据：** `TC-ATT-01`～`TC-ATT-15` 全绿。
**风险与回滚：** 读侧若同时读新旧目录会把 3 份复述计成 4 份；`TC-ATT-07/08` 固定目录级规则，回滚本任务提交。

### Task 6: 稳定性比较器与口径预注册

**Files:**
- Create: `scripts/lib/stability.mjs`
- Create: `scripts/lib/stability.test.mjs`
- Modify: `scripts/rule-exec.mjs:2263`（白名单）、`:2265-2284`（分发新增 `stability-verdict`）
- Modify: `scripts/rule-report.mjs:411-415`（第 4 条软点）、`:1205-1209`、`:1260-1263`（两处 `run.json` 写入）
- Modify: `scripts/rule-report.test.mjs:813`（键集合断言加两字段）
- Test: `scripts/lib/stability.test.mjs`、`scripts/rule-exec.test.mjs`、`scripts/rule-report.test.mjs`

**Interfaces:**
- Consumes: Task 1 的模块化习惯（纯函数 + 单测）
- Produces:
  - `stability.MATERIAL_FIELDS`、`stability.COMPARATOR_VERSION`、`stability.compareMaterialFields(base, cand, fields)`
  - `rule-exec stability-verdict --rule --task --runs r1,r2,r3 [--json]`
  - `run.json.stabilityCompareFields` / `run.json.stabilityComparatorVersion`

- [ ] **Step 1: 写失败测试**

```js
// scripts/lib/stability.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { compareMaterialFields, MATERIAL_FIELDS } from './stability.mjs'

test('TC-STAB-04：只有命令写法不同 → 无 diff', () => {
  const a = { hasNumbers: true, numbersCommand: 'a', claimSubject: 'S', claimValue: 'V', lookupHit: false }
  const b = { ...a, numbersCommand: 'b' }
  assert.deepEqual(compareMaterialFields(a, b).diffs, [])
  assert.deepEqual(compareMaterialFields(a, b).fields, MATERIAL_FIELDS)
})

test('TC-STAB-05：材料字段不同 → 命中字段', () => {
  const a = { hasNumbers: true, claimSubject: 'S', claimValue: 'V', lookupHit: false }
  const b = { ...a, claimValue: 'W' }
  const { diffs } = compareMaterialFields(a, b)
  assert.equal(diffs.length, 1)
  assert.equal(diffs[0].field, 'claimValue')
})
```

CLI 面（TC-STAB-07～10、14、15）写进 `rule-exec.test.mjs`；预注册与软点（TC-STAB-01/02/03/11）写进 `rule-report.test.mjs`；幂等（TC-STAB-06）与换 rule（TC-STAB-12）、缺字段（TC-STAB-13）写进 `stability.test.mjs` + CLI 各一条。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/lib/stability.test.mjs`
Expected: FAIL（模块不存在）

- [ ] **Step 3: 新建 `scripts/lib/stability.mjs`**

```js
export const MATERIAL_FIELDS = ['hasNumbers', 'claimSubject', 'claimValue', 'lookupHit']
export const COMPARATOR_VERSION = 'stability-material-v1'

export function compareMaterialFields(base, cand, fields = MATERIAL_FIELDS) {
  const diffs = []
  for (const field of fields) {
    const left = base?.[field]
    const right = cand?.[field]
    if (!Object.is(left, right)) diffs.push({ field, left, right })
  }
  return { fields: [...fields], diffs }
}
```

- [ ] **Step 4: 新增 `stability-verdict` 子命令**

```js
function runStabilityVerdict(flags) {
  need(flags, ['rule', 'task', 'runs'])
  const ids = String(flags.runs).split(',').map((s) => s.trim()).filter(Boolean)
  if (ids.length !== 3 || new Set(ids).size !== 3) throw fail(2, '--runs 必须是 3 个互不相同的 runId')
  const execDir = execDirOf(flags)
  const runs = ids.map((id) => {
    const found = findRunById(execDir, id)
    if (!found) throw fail(2, `无此 run：${id}`)
    return found.run
  })
  if (new Set(runs.map((r) => r.taskId)).size !== 1 || new Set(runs.map((r) => r.specVersion)).size !== 1) throw fail(2, '三个 run 必须同 task、同 specVersion')
  if (new Set(runs.map((r) => r.executorId)).size !== 3) throw fail(2, '三个 run 的 executorId 必须互异')
  const out = runs.map((run, i) => ({
    variant: `v${i + 1}`,
    runId: run.runId,
    sessionId: run.sessionId,
    verdict: i === 0 ? 'pass' : (compareMaterialFields(runs[0].answer, run.answer).diffs.length ? 'fail' : 'pass'),
    diffs: i === 0 ? [] : compareMaterialFields(runs[0].answer, run.answer).diffs,
  }))
  const text = flags.json ? JSON.stringify(out, null, 2) : out.map((o) => `${o.variant}\t${o.verdict}\t${o.runId}`).join('\n')
  process.stdout.write(`${text}\n`)
  return out.every((o) => o.verdict === 'pass') ? 0 : 1
}
```

白名单与分发同批加 `'stability-verdict'`。`judge --stability-file` 只读 `variant` / `verdict` / `sessionId`，输出中的 `runId` 与 `diffs` 属附加字段，judge 忽略它们（多键允许，不算契约违规）。

- [ ] **Step 5: 预注册与报告软点**

`initRun` 与 `reopenRun` 的 `run.json` 写入对象各加：

```js
stabilityCompareFields: MATERIAL_FIELDS,
stabilityComparatorVersion: COMPARATOR_VERSION,
```

`rule-report.mjs:412-415` 的数组追加第 4 条（字段从 `runMeta` 读，缺字段走 legacy）：

```js
`- 证据软点：稳定性比较字段 —— ${(runMeta?.stabilityCompareFields ?? MATERIAL_FIELDS).join('/')}（口径来源：run.json，version=${runMeta?.stabilityComparatorVersion ?? 'stability-fields: legacy'}）`,
```

- [ ] **Step 6: 同批改既有断言 `rule-report.test.mjs:813`**

```js
assert.deepEqual(Object.keys(run).sort(), ['model', 'rule', 'specVersion', 'startedAt', 'strictIndependence', 'stabilityCompareFields', 'stabilityComparatorVersion'])
```

- [ ] **Step 7: 跑测试并提交**

Run: `node --test scripts/lib/stability.test.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs`
Expected: PASS

```bash
git add scripts/lib/stability.mjs scripts/lib/stability.test.mjs scripts/rule-exec.mjs scripts/rule-report.mjs scripts/rule-exec.test.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): 稳定性口径预注册并加可复现比较器"
```

**完成判据：** `TC-STAB-01`～`TC-STAB-15` 全绿。
**风险与回滚：** 报告若复制常量而非读 `run.json`，`TC-STAB-11` 的 legacy 分支会红；回滚本任务提交。

### Task 7: 技能正文与派发说明对齐

**Files:**
- Modify: `skills/rule-eval/SKILL.md:65`（理解度步骤）、`:79`（执行度步骤）、`:144`（派发命令只产出文本）、`:290`（资产落点）
- Test: 文档 Grep（由 `npm run check` 与 testcase 的文本类断言覆盖）

**Interfaces:**
- Consumes: Task 2～Task 6 的最终命令形态
- Produces: 正文固定串 `--handoff`、`--check`、`stability-verdict`、attempt 路径

- [ ] **Step 1: 改四个派发步骤**

在 `:65`（理解度）、`:79`（执行度）、`:79` 的复述段、`:79` 的稳定性段各补一句固定串：

```md
派发必须带 `--handoff <dir>`：任务书与空骨架由 `scripts/lib/handoff.mjs` 生成，编排方不手写模板；交卷前先跑 `--check`。
```

`replay-input` 与 `stability-prompt` 同样写明；稳定性段补 `stability-verdict`：

```md
先跑 `node "$EXEC" stability-verdict --rule <id> --task <tid> --runs <r1,r2,r3> --json`，把输出交给 `judge --stability-file`。
```

- [ ] **Step 2: 改资产落点**

`:290` 的执行度落点改为：

```md
执行度：`<id>/execution/{tasks,manifest}.json` + `runs/<模型>/`（只放 accepted）+ `submissions/<模型>/<submissionId>.json` + `replays/<模型>/<runId>/<replayerId>/attempt-<N>.json`（被拒也留痕；旧平铺按 attempt 1 兼容读）
```

`:144` 补一句「`--handoff` 与 `--check` 只产出/校验，不写计时、不落账」。

- [ ] **Step 3: 文案核验**

Run: `Grep '--handoff' skills/rule-eval/SKILL.md` → ≥4 命中；`Grep 'stability-verdict' skills/rule-eval/SKILL.md` → ≥1 命中；`Grep 'attempt-<N>.json' skills/rule-eval/SKILL.md` → 1 命中。
Expected: 三个计数满足。

- [ ] **Step 4: 跑全量检查**

Run: `npm run check`
Expected: PASS（④ 段无 BOM、② 段测试全绿）

- [ ] **Step 5: 提交**

```bash
git add skills/rule-eval/SKILL.md
git commit -m "docs(rule-eval): 派发步骤改为 handoff 与 --check 口径"
```

**完成判据：** 三个 Grep 计数满足；`npm run check` 通过。
**风险与回滚：** 正文若复制模板原文会形成第二真相；本任务只写「由 handoff 生成」，不贴模板，回滚本任务提交。

---

## 附录 A 功能点 / 用例落点表

> 说明：`check-plan map` 以 testcase 中出现的用例 ID 为准；本表覆盖全部 75 条。

| 用例 ID | 落点 Task | 覆盖对象 |
|---|---|---|
| TC-HAND-01 | Task 2 | exec-prompt 产出两件 |
| TC-HAND-02 | Task 2 | stability-prompt 产出两件 |
| TC-HAND-03 | Task 2 | replay-input 产出三件 |
| TC-HAND-04 | Task 2 | 理解度 prompt 产出三件 |
| TC-HAND-05 | Task 1 | 三种骨架键集合 |
| TC-HAND-06 | Task 2 | 不给 --handoff 零新文件 |
| TC-HAND-07 | Task 2 | --out 与 --handoff 并存 |
| TC-HAND-08 | Task 2 | 目录不可写 exit 2 |
| TC-HAND-09 | Task 2 | 任务原文为空 exit 2 |
| TC-HAND-10 | Task 2 | 缺 questions.json exit 2 |
| TC-HAND-11 | Task 2 | 任务段前 5 行 |
| TC-HAND-12 | Task 1 | 禁读行单源 |
| TC-HAND-13 | Task 2 | --handoff 指到文件 |
| TC-HAND-14 | Task 1 | 模板串单源 |
| TC-CHK-01 | Task 3 | elements 合规 |
| TC-CHK-02 | Task 3 | null 残留拒收 |
| TC-CHK-03 | Task 3 | 未知键拒收 |
| TC-CHK-04 | Task 3 | 类型错拒收 |
| TC-CHK-05 | Task 3 | JSON 不可解析 |
| TC-CHK-06 | Task 3 | 行式合规 |
| TC-CHK-07 | Task 3 | 行式缺指纹 |
| TC-CHK-08 | Task 3 | replay-items 合规 |
| TC-CHK-09 | Task 3 | replay status 越界 |
| TC-CHK-10 | Task 3 | replay 键集合不等 |
| TC-CHK-11 | Task 3 | understanding 合规 |
| TC-CHK-12 | Task 3 | answer 空数组拒收 |
| TC-CHK-13 | Task 3 | elements 互斥 |
| TC-CHK-14 | Task 3 | semantic 互斥 |
| TC-CHK-15 | Task 3 | question 互斥 |
| TC-CHK-16 | Task 3 | 不要求开工 |
| TC-CHK-17 | Task 3 | 三次失败零副作用 |
| TC-CHK-18 | Task 3 | 非 check 仍 exit 1 |
| TC-CHK-19 | Task 3 | 批次与 check 互斥 |
| TC-ANS-01 | Task 4 | 仅 runs 能落账 |
| TC-ANS-02 | Task 4 | 文件优先 |
| TC-ANS-03 | Task 4 | item 优先 |
| TC-ANS-04 | Task 4 | 缺 model |
| TC-ANS-05 | Task 4 | 缺 sessionId |
| TC-ANS-06 | Task 4 | 缺 prompt |
| TC-ANS-07 | Task 4 | 缺 attemptKind |
| TC-ANS-08 | Task 4 | 单条失败语义 |
| TC-ANS-09 | Task 4 | 多题顺序 |
| TC-ANS-10 | Task 4 | 结构坏 |
| TC-ANS-11 | Task 4 | confidence 可选 |
| TC-ANS-12 | Task 4 | attempts 计数 |
| TC-ATT-01 | Task 5 | 首提通过 |
| TC-ATT-02 | Task 5 | 再通过 |
| TC-ATT-03 | Task 5 | 再被拒留痕 |
| TC-ATT-04 | Task 5 | 首提被拒 |
| TC-ATT-05 | Task 5 | 读侧取最新 |
| TC-ATT-06 | Task 5 | 旧平铺兼容 |
| TC-ATT-07 | Task 5 | 新旧同 replayer |
| TC-ATT-08 | Task 5 | 目录级不双读 |
| TC-ATT-09 | Task 5 | ab 新布局 |
| TC-ATT-10 | Task 5 | ab 配对键 |
| TC-ATT-11 | Task 5 | judge 采信 rejected |
| TC-ATT-12 | Task 5 | 不再报复述已存在 |
| TC-ATT-13 | Task 5 | replayAttempts |
| TC-ATT-14 | Task 5 | 创建目录失败 |
| TC-ATT-15 | Task 5 | 不迁移历史 |
| TC-STAB-01 | Task 6 | init 预注册 |
| TC-STAB-02 | Task 6 | reopen 预注册 |
| TC-STAB-03 | Task 6 | 报告第 4 条软点 |
| TC-STAB-04 | Task 6 | 只差命令写法 |
| TC-STAB-05 | Task 6 | 只差材料字段 |
| TC-STAB-06 | Task 6 | 输出幂等 |
| TC-STAB-07 | Task 6 | runs 参数门 |
| TC-STAB-08 | Task 6 | run 不存在 |
| TC-STAB-09 | Task 6 | 绑定校验 |
| TC-STAB-10 | Task 6 | executorId 独立性 |
| TC-STAB-11 | Task 6 | legacy 轮 |
| TC-STAB-12 | Task 6 | 换 rule/task |
| TC-STAB-13 | Task 6 | 缺字段比较 |
| TC-STAB-14 | Task 6 | 输出喂 judge |
| TC-STAB-15 | Task 6 | v1 恒 pass |

## 附录 B 任务依赖

按各 Task 的 `Consumes` 生成（`check-plan deps` 的 10 条边）：

- Task 1 → Task 2（交接件模块）
- Task 1 → Task 3（`checkSkeleton`）
- Task 2 → Task 3（骨架落点）
- Task 3 → Task 4（批量预检同源）
- Task 1 → Task 6（模块化约定）
- Task 7 → Task 2、Task 3、Task 4、Task 5、Task 6（文档收口）
- Task 5 独立（不依赖其它任务）
