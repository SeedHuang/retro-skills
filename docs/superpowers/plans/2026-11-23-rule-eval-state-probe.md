# rule-eval 状态探针与多 rule 编排 Implementation Plan

> 状态：执行中（实现与测试完成，提交与复审待用户确认）
>
> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 新增只读状态探针与多 rule 会话/锁，让 `rule-eval` 能自动判断“全量 / 定点 / 只出报告”，并分开记录每条 rule 的计时与数据。

**Architecture:** 核心判定放 `scripts/lib/rule-eval-state.mjs`，CLI 只做参数与输出；锁与会话账本放 `scripts/lib/rule-eval-session.mjs` 与其 CLI。现有 `rule-run` / `rule-exec` / `rule-clean` / `rule-report` 不改证据格式。

**Tech Stack:** Node ≥22、`node:fs`、`node:crypto`、`node:test`；无新增依赖。

**Spec:** [2026-11-23-rule-eval-state-probe-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md)

**Testcase:** [2026-11-23-rule-eval-state-probe-design-testcase.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md)

## Global Constraints

- 状态探针只读：不得创建/删除/改写任何文件（锁与会话由 session CLI 写）。
- 破坏性测试只落 `tmp/tc-*`；所有新 CLI 必须支持 `--root`。
- 不改现有证据格式与判定口径；`rule-run` / `rule-exec` / `rule-clean` / `rule-report` 不重构。
- 锁粒度 rule 级；同 rule 不论 model 都只允许一把锁。
- 状态全集 14 个：`locked-live`、`authored-missing`、`authored-invalid`、`locked-stale`、`marker-malformed`、`rule-changed`、`legacy-no-marker`、`fresh`、`ready`、`stale-version`、`partial`、`evaluated-pass`、`evaluated-fail`、`unknown`。
- 报告状态 4 个：`missing` / `stale` / `current` / `n/a`。
- 每个 Task 结束必须测试绿；提交信息用 `feat(rule-eval):` / `test(rule-eval):` 前缀。**各 Task 的 `git commit` 步骤默认不执行，只有用户明确说“提交”时才执行。**

---

## 文件结构

| 文件 | 职责 |
|---|---|
| Create `scripts/lib/rule-eval-state.mjs` | 配置/标记/证据/报告读取与状态判定（纯函数 + 只读 IO） |
| Create `scripts/rule-eval-status.mjs` | 状态 CLI：参数、`--rule/--rules`、`--json`、`--root`、`next` 渲染 |
| Create `scripts/lib/rule-eval-session.mjs` | rule 锁、会话账本、`lockId`、僵死检测、原子写 |
| Create `scripts/rule-eval-session.mjs` | `begin/end/list` CLI |
| Modify `skills/rule-eval/SKILL.md` | 第 0 步绑定 `$STATUS`；多 rule 段绑定 `$SESSION` |
| Create `docs/reports/review/2026-11-23-rule-eval-state-probe/code-review.md` | EPERM / 同 rule 同时出报告的代码审查记录 |

---

## Task 1: 核心状态库

**Files:**
- Create: `scripts/lib/rule-eval-state.mjs`
- Test: `scripts/lib/rule-eval-state.test.mjs`

**Interfaces:**
- `loadRuleState(root, rule, { reportStaleness = 'mtime' })` → `RuleState`（结构见 spec §2.1）。
- `classifyRule(state)` → `{ state, next }`（14 态 + `next[0]` 模板）。
- 不写盘；仅 `fs.readFileSync` / `readdirSync` / `statSync`。

- [x] **Step 1: 写失败测试（fresh / rule-changed / legacy / ready）**

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { classifyRule, completenessKind, loadRuleState } from './rule-eval-state.mjs'

const SRC = join(process.cwd(), 'tools', 'docgen', 'models', 'rules', 'jsons', 'evidence-before-conclusion')

/** 复制真实配置（只读源），避免手搓 questions/matrix 触发 checkQuestions 必填/覆盖错误 */
function makeRule({ marker, evidence = false, model = 'M1' } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rule-state-'))
  const rule = 'demo'
  const R = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule)
  const copy = (rel) => {
    const to = join(R, rel)
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(join(SRC, rel), to)
  }
  for (const rel of ['understanding/questions.json', 'understanding/leaves.json', 'understanding/matrix.json', 'execution/tasks.json', 'eval/cases.json', 'eval/answers.json']) copy(rel)
  mkdirSync(join(root, 'rules'), { recursive: true })
  copyFileSync(join(process.cwd(), 'rules', 'evidence-before-conclusion.md'), join(root, 'rules', `${rule}.md`))
  if (marker === 'match') {
    const sha = createHash('sha256').update(readFileSync(join(root, 'rules', `${rule}.md`))).digest('hex')
    writeFileSync(join(R, 'rule-hash.json'), JSON.stringify({ rule, rulesPath: `rules/${rule}.md`, sha256: sha, evaluatedAt: '2026-11-23T00:00:00Z' }))
  } else if (marker === 'mismatch') {
    writeFileSync(join(R, 'rule-hash.json'), JSON.stringify({ rule, rulesPath: `rules/${rule}.md`, sha256: 'a'.repeat(64), evaluatedAt: '2026-11-23T00:00:00Z' }))
  }
  if (evidence) {
    const p = join(R, 'understanding', 'runs', model, 'C01-20261123-01.json')
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, JSON.stringify({ runId: 'C01-20261123-01', questionId: 'C01', modelId: model, specVersion: 'v2' }))
  }
  return { root, rule, R }
}

test('fresh：无标记无证据', () => {
  const { root, rule } = makeRule()
  try {
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'fresh')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('rule-changed：标记不匹配', () => {
  const { root, rule } = makeRule({ marker: 'mismatch' })
  try {
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'rule-changed')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('legacy-no-marker：无标记但有证据', () => {
  const { root, rule } = makeRule({ evidence: true })
  try {
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'legacy-no-marker')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('ready：标记匹配且无证据', () => {
  const { root, rule } = makeRule({ marker: 'match' })
  try {
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'ready')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [x] **Step 2: 跑测试确认失败**

Run: `node --test scripts/lib/rule-eval-state.test.mjs`
Expected: FAIL（模块不存在）。

- [x] **Step 3: 实现最小状态库**

`scripts/lib/rule-eval-state.mjs` 至少包含：

```js
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { checkQuestions } from '../../tools/docgen/models/rules/verify/question-check.mjs'

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
const isFile = (p) => existsSync(p) && statSync(p).isFile()
const isDir = (p) => existsSync(p) && statSync(p).isDirectory()
const listDirs = (p) => (isDir(p) ? readdirSync(p, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [])
const readJsonIf = (p) => (isFile(p) ? readJson(p) : null)
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')

export const DATA_ROOT = (root, rule) => join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule)
export const RULE_FILE = (root, rule) => join(root, 'rules', `${rule}.md`)

export function loadRuleState(root, rule, { reportStaleness = 'mtime' } = {}) {
  const base = DATA_ROOT(root, rule)
  const ruleFile = RULE_FILE(root, rule)
  const markerFile = join(base, 'rule-hash.json')
  const m = readMarkerSafe(markerFile)
  const ruleSha = isFile(ruleFile) ? sha256(readFileSync(ruleFile)) : null
  const authored = authoredState(root, rule)
  const evidence = evidenceState(base)
  const report = reportState(root, rule, evidence, reportStaleness)
  const lock = readLock(root, rule)
  return {
    root, rule, authored, ruleSha, evidence, report, lock,
    marker: {
      present: m.present,
      sha256: m.marker?.sha256 ?? null,
      matches: Boolean(m.marker && ruleSha && m.marker.sha256 === ruleSha),
      malformed: m.malformed,
      path: markerFile,
    },
  }
}

/** 坏 JSON 不抛，返回 malformed */
function readMarkerSafe(p) {
  if (!isFile(p)) return { present: false, marker: null, malformed: false }
  try {
    const j = JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
    if (!j || typeof j !== 'object' || Array.isArray(j)) return { present: true, marker: null, malformed: true }
    return { present: true, marker: j, malformed: false }
  } catch {
    return { present: true, marker: null, malformed: true }
  }
}

function authoredState(root, rule) {
  const paths = [
    `rules/${rule}.md`,
    `tools/docgen/models/rules/jsons/${rule}/understanding/questions.json`,
    `tools/docgen/models/rules/jsons/${rule}/understanding/leaves.json`,
    `tools/docgen/models/rules/jsons/${rule}/understanding/matrix.json`,
    `tools/docgen/models/rules/jsons/${rule}/execution/tasks.json`,
    `tools/docgen/models/rules/jsons/${rule}/eval/cases.json`,
    `tools/docgen/models/rules/jsons/${rule}/eval/answers.json`,
  ]
  const missing = paths.filter((p) => !isFile(join(root, p)))
  if (missing.length) return { ok: false, missing, invalid: false }
  try {
    const base = DATA_ROOT(root, rule)
    const q = readJson(join(base, 'understanding/questions.json'))
    const mat = readJson(join(base, 'understanding/matrix.json'))
    const check = checkQuestions(q, mat)
    return { ok: check.ok, missing: [], invalid: !check.ok, findings: check.errors ?? [] }
  } catch {
    return { ok: false, missing: [], invalid: true }
  }
}

const MODEL_DIRS = (base) => [
  join(base, 'understanding', 'runs'),
  join(base, 'execution', 'runs'),
  join(base, 'execution', 'submissions'),
  join(base, 'execution', 'replays'),
]

function modelNames(base) {
  const names = new Set()
  for (const dir of MODEL_DIRS(base)) {
    for (const n of listDirs(dir)) if (n !== 'superseded') names.add(n)
  }
  for (const f of ['understanding/manifest.json', 'execution/manifest.json']) {
    const j = readJsonIf(join(base, ...f.split('/')))
    for (const t of Object.values(j?.questions ?? j?.tasks ?? {})) {
      for (const m of Object.keys(t?.models ?? {})) names.add(m)
    }
  }
  const rm = readJsonIf(join(base, 'execution', 'round-meta.json'))
  for (const m of Object.keys(rm?.models ?? {})) names.add(m)
  return [...names].sort()
}

const evidenceFiles = (base) => MODEL_DIRS(base).flatMap((d) => (isDir(d) ? readdirSync(d, { recursive: true }).map((n) => join(d, String(n))).filter(isFile) : []))

function findRunAny(base, runId) {
  for (const dir of [join(base, 'understanding', 'runs'), join(base, 'execution', 'runs')]) {
    if (!isDir(dir)) continue
    for (const n of readdirSync(dir, { recursive: true })) {
      if (String(n).endsWith(`${runId}.json`)) return join(dir, String(n))
    }
  }
  return null
}

export function completenessKind({ uEntries, eEntries, questionCount, skippedCount, taskCount, uVersion, eVersion, runLookup }) {
  const findings = []
  const check = (entry, isExec) => {
    if (!entry.status) findings.push('status 空')
    if (entry.status && entry.status !== 'out-of-spec') {
      if (!Array.isArray(entry.runIds) || entry.runIds.length !== 3) findings.push('runIds 不足 3')
      if (isExec) {
        if (!Array.isArray(entry.runs) || !entry.runs.every((r) => Array.isArray(r.replays) && r.replays.length === 3)) findings.push('复述不足 3')
        if (!(Array.isArray(entry.stability?.verdicts) && entry.stability.verdicts.length === 3)) findings.push('verdict 不足 3')
        if (entry.firstPass === undefined || entry.submissionCount === undefined) findings.push('派生字段缺')
      }
    }
  }
  uEntries.forEach((e) => check(e, false))
  eEntries.forEach((e) => check(e, true))
  const runSpecs = []
  const missingRefs = []
  for (const entry of [...uEntries, ...eEntries]) {
    for (const rid of entry.runIds ?? []) {
      const v = runLookup(rid)
      if (v === false) missingRefs.push(rid)
      else {
        runSpecs.push(v)
        if (v === null) findings.push('specVersion 缺')
      }
    }
  }
  const expected = [uVersion, eVersion].filter(Boolean)
  const stale = runSpecs.length > 0 && runSpecs.every((v) => v !== null && !expected.includes(v))
  const mixed = runSpecs.some((v) => v !== null && expected.includes(v)) && runSpecs.some((v) => v === null || !expected.includes(v))
  const complete = uEntries.length === questionCount - skippedCount && eEntries.length === taskCount && findings.length === 0 && !stale && !mixed && Boolean(uEntries.length || eEntries.length)
  const allPass = [...uEntries, ...eEntries].every((x) => x.status === 'pass' || x.status === 'out-of-spec')
  return { kind: missingRefs.length ? 'unknown' : stale ? 'stale' : complete ? 'complete' : (uEntries.length || eEntries.length) ? 'partial' : 'none', complete, allPass, findings }
}

function evidenceState(base) {
  const files = evidenceFiles(base)
  const mtimeMax = files.reduce((max, p) => Math.max(max, statSync(p).mtimeMs), 0)
  const models = modelNames(base).map((model) => {
    const u = readJsonIf(join(base, 'understanding', 'manifest.json'))
    const e = readJsonIf(join(base, 'execution', 'manifest.json'))
    const q = readJsonIf(join(base, 'understanding', 'questions.json'))
    const t = readJsonIf(join(base, 'execution', 'tasks.json'))
    const uEntries = (q?.cases ?? []).map((c) => u?.questions?.[c.id]?.models?.[model]).filter(Boolean)
    const eEntries = (t?.tasks ?? []).map((x) => e?.tasks?.[x.id]?.models?.[model]).filter(Boolean)
    const r = completenessKind({
      uEntries, eEntries,
      questionCount: q?.cases?.length ?? 0,
      skippedCount: u?.skipped?.length ?? 0,
      taskCount: t?.tasks?.length ?? 0,
      uVersion: u?.version, eVersion: e?.version,
      runLookup: (rid) => { const f = findRunAny(base, rid); if (!f) return false; return readJson(f).specVersion ?? null },
    })
    return {
      model, kind: r.kind,
      understanding: uEntries.length ? (r.complete ? 'complete' : 'partial') : 'none',
      execution: eEntries.length ? (r.complete ? 'complete' : 'partial') : 'none',
      verdict: r.complete ? (r.allPass ? 'pass' : 'fail') : 'unknown',
      findings: r.findings,
      evidence: { understandingRuns: uEntries.reduce((n, x) => n + (x.runIds?.length ?? 0), 0), executionRuns: eEntries.reduce((n, x) => n + (x.runIds?.length ?? 0), 0) },
    }
  })
  return { any: files.length > 0 || isFile(join(base, 'understanding', 'manifest.json')) || isFile(join(base, 'execution', 'manifest.json')), models, mtimeMax }
}

function reportState(root, rule, evidence, mode) {
  const dirRoot = join(root, 'docs', 'reports', 'evaluation', 'rule')
  if (!evidence.any) return { state: 'n/a', path: null, basis: mode }
  const dirs = isDir(dirRoot) ? readdirSync(dirRoot).filter((n) => n.endsWith(`-${rule}-four-dim`)) : []
  if (!dirs.length) return { state: 'missing', path: null, basis: mode }
  const latest = dirs.sort().at(-1)
  const p = join(dirRoot, latest)
  const files = isDir(p) ? readdirSync(p, { recursive: true }).map((n) => join(p, String(n))).filter(isFile) : []
  if (!files.length) return { state: 'stale', path: p, basis: mode }
  if (mode === 'existence') return { state: 'current', path: p, basis: 'existence' }
  const reportMtime = Math.max(...files.map((f) => statSync(f).mtimeMs))
  return { state: reportMtime >= evidence.mtimeMax ? 'current' : 'stale', path: p, basis: 'mtime' }
}

function readLock(root, rule) {
  const p = join(root, 'tmp', 'rule-eval-locks', `${rule}.lock`)
  if (!isFile(p)) return { state: 'free', lockId: null, pid: null }
  try {
    const j = readJson(p)
    const alive = pidAlive(j.pid)
    const expired = Date.now() - Date.parse(j.startedAt) > 120 * 60 * 1000
    return { state: alive && !expired ? 'live' : 'stale', lockId: j.lockId ?? null, pid: j.pid ?? null }
  } catch {
    return { state: 'stale', lockId: null, pid: null, malformed: true }
  }
}

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try { process.kill(pid, 0); return true } catch (e) { return e.code === 'EPERM' }
}

export function classifyRule(s) {
  const rule = s.rule
  const clean = [`node scripts/rule-clean.mjs --rule ${rule} --if-rule-changed`]
  if (s.lock.state === 'live') return { state: 'locked-live', next: [`# 锁：${s.lock.lockId}；等待或清理`] }
  if (!s.authored.ok && s.authored.missing?.length) return { state: 'authored-missing', next: [`# 先补配置：${s.authored.missing.join('、')}`] }
  if (!s.authored.ok) return { state: 'authored-invalid', next: ['# 先补配置：checkQuestions 未过'] }
  if (s.lock.state === 'stale') return { state: 'locked-stale', next: [`# 锁：${s.lock.lockId ?? '未知'}；等待或清理`] }
  if (s.marker.malformed) return { state: 'marker-malformed', next: [`# 修/删 rule-hash.json：${s.marker.path}`] }
  if (s.marker.present && !s.marker.matches) return { state: 'rule-changed', next: clean }
  if (!s.marker.present) return { state: s.evidence.any ? 'legacy-no-marker' : 'fresh', next: clean }
  if (!s.evidence.any) return { state: 'ready', next: [`node scripts/rule-questions.mjs leaves --rule ${rule}`] }
  const kinds = s.evidence.models.map((m) => m.kind)
  if (kinds.includes('unknown')) return { state: 'unknown', next: ['# 人工排查：manifest 引用缺失 run'] }
  if (kinds.length && kinds.every((k) => k === 'none')) return { state: 'partial', next: [`node scripts/rule-run.mjs status --rule ${rule}`] }
  if (kinds.length && kinds.every((k) => k === 'stale')) return { state: 'stale-version', next: [`node scripts/rule-run.mjs status --rule ${rule}`] }
  const verdicts = s.evidence.models.map((m) => m.verdict)
  if (verdicts.includes('fail')) return { state: 'evaluated-fail', next: [`node scripts/rule-run.mjs status --rule ${rule}`] }
  if (!verdicts.length || verdicts.some((v) => v !== 'pass')) return { state: 'partial', next: [`node scripts/rule-run.mjs status --rule ${rule}`] }
  return { state: 'evaluated-pass', next: [`node scripts/rule-report.mjs --rule ${rule}`] }
}
```

> 以上为最小实现；Step 5 的测试覆盖 `stale-version`、`unknown` 与完整性边界。

- [x] **Step 4: 跑测试确认通过**

Run: `node --test scripts/lib/rule-eval-state.test.mjs`
Expected: 4 条 PASS。

- [x] **Step 5: 补完整性/聚合测试**

加：`partial`（2 run）、`stale-version`（全部旧版本）、`evaluated-pass`、`evaluated-fail`、`unknown`（manifest 引用缺失 run）、`authored-missing`、`authored-invalid`、`marker-malformed`、`models=[]`。判据按 spec AC1–AC10、AC26。

同时补这两段实现（否则 `stale-version`/`unknown` 无分支）：

```js
function findRunAny(base, runId) {
  for (const dir of [join(base, 'understanding', 'runs'), join(base, 'execution', 'runs')]) {
    if (!isDir(dir)) continue
    for (const n of readdirSync(dir, { recursive: true })) {
      if (String(n).endsWith(`${runId}.json`)) return join(dir, String(n))
    }
  }
  return null
}

// evidenceState 的 model 循环内：
const runSpecs = []
const missingRefs = []
for (const entry of [...uEntries, ...eEntries]) {
  for (const rid of entry.runIds ?? []) {
    const f = findRunAny(base, rid)
    if (!f) missingRefs.push(rid)
    else runSpecs.push(readJson(f).specVersion)
  }
}
const expected = [u?.version, e?.version].filter(Boolean)
const stale = runSpecs.length > 0 && runSpecs.every((v) => !expected.includes(v))
const evidenceKind = missingRefs.length ? 'unknown' : stale ? 'stale' : complete ? 'complete' : 'partial'

// classifyRule 聚合处：
const kinds = s.evidence.models.map((m) => m.understanding === 'unknown' || m.execution === 'unknown' ? 'unknown' : m.understanding === 'stale' || m.execution === 'stale' ? 'stale' : m.verdict)
if (kinds.includes('unknown')) return { state: 'unknown', next: ['# 人工排查：manifest 引用缺失 run'] }
if (kinds.every((k) => k === 'stale' || k === 'none')) return { state: 'stale-version', next: [`node scripts/rule-run.mjs status --rule ${rule}`] }
```

| 完整性边界 | 夹具 | 期望 |
|---|---|---|
| `out-of-spec` 0 run | manifest entry status=out-of-spec | `complete` |
| `status` 空 | entry 删 status | `partial` |
| 复述/verdict 不足 | run 的 replays 只有 2 份 | `partial` |
| `firstPass`/`submissionCount` 缺 | 删字段 | `partial` |
| 混合旧/新 specVersion | 一份 v13、一份 v14 | `partial`（全旧才 `stale-version`） |

```js
test('completenessKind 边界', () => {
  const okU = { status: 'pass', runIds: ['a', 'b', 'c'] }
  const okE = { status: 'pass', runIds: ['a', 'b', 'c'], runs: [{ replays: ['1', '2', '3'] }], stability: { verdicts: ['1', '2', '3'] }, firstPass: true, submissionCount: 1 }
  const base = { questionCount: 1, skippedCount: 0, taskCount: 1, uVersion: 'v2', eVersion: 'v9', runLookup: () => 'v2' }
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE] }).kind, 'complete')
  assert.equal(completenessKind({ ...base, uEntries: [{ ...okU, status: 'out-of-spec', runIds: [] }], eEntries: [okE] }).kind, 'complete')
  assert.equal(completenessKind({ ...base, uEntries: [{ ...okU, status: undefined }], eEntries: [okE] }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [{ ...okE, runs: [{ replays: ['1', '2'] }] }] }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [{ ...okE, firstPass: undefined }] }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE], runLookup: () => 'v8' }).kind, 'stale')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE], runLookup: () => false }).kind, 'unknown')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE], uVersion: 'v9', eVersion: 'v9', runLookup: (rid) => (rid === 'a' ? 'v9' : 'v13') }).kind, 'partial')
  assert.equal(completenessKind({ ...base, uEntries: [okU], eEntries: [okE], runLookup: () => null }).kind, 'partial')
})
```

- [ ] **Step 6: 提交**

```bash
git add scripts/lib/rule-eval-state.mjs scripts/lib/rule-eval-state.test.mjs
# git commit -m "feat(rule-eval): 新增状态判定库"
```

---

## Task 2: 状态 CLI

**Files:**
- Create: `scripts/rule-eval-status.mjs`
- Test: `scripts/rule-eval-status.test.mjs`

**Interfaces:**
- `main(argv)` 返回退出码；`--rule`/`--rules` 互斥；`--json`；`--root`；`--report-staleness`。
- 人类输出七字段；JSON 结构见 spec §2.1。

- [x] **Step 1: 写失败测试（文法 / exit 2 / JSON）**

```js
test('--rule 与 --rules 同给 → exit 2', () => {
  const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--rules', 'demo'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
})
test('--rules 空项 → exit 2；重复去重', () => {
  assert.equal(spawnSync(process.execPath, [CLI, '--rules', 'demo,,x'], { encoding: 'utf8' }).status, 2)
  const ok = spawnSync(process.execPath, [CLI, '--rules', 'demo,demo', '--root', root], { encoding: 'utf8' })
  assert.equal((JSON.parse(ok.stdout).rules ?? []).length, 1)
})
test('未知 rule → unknown rule: <id>', () => {
  const r = spawnSync(process.execPath, [CLI, '--rule', 'no-such', '--root', root], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stdout + r.stderr, /unknown rule: no-such/)
})
```

- [x] **Step 1b: 补 CLI 契约测试**

```js
test('人类输出七字段；--json 纯 JSON + 枚举 + basis', () => {
  const h = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--root', root], { encoding: 'utf8' })
  for (const k of ['rule', 'state', 'models', 'marker', 'report', 'lock', 'next']) assert.match(h.stdout, new RegExp(k))
  const j = JSON.parse(spawnSync(process.execPath, [CLI, '--rule', 'demo', '--root', root, '--json'], { encoding: 'utf8' }).stdout)
  assert.ok(['none','partial','complete','stale'].includes(j.rules[0].models[0]?.understanding ?? 'none'))
  assert.ok(['pass','fail','unknown'].includes(j.rules[0].models[0]?.verdict ?? 'unknown'))
  assert.ok(['free','live','stale'].includes(j.rules[0].lock.state))
  assert.ok(['missing','stale','current','n/a'].includes(j.rules[0].report.state))
  assert.ok(['mtime','existence'].includes(j.rules[0].report.basis ?? 'mtime'))
})
test('next[0] 逐状态模板（14 态）', () => {
  const base = { rule: 'demo', authored: { ok: true, missing: [] }, marker: { present: true, matches: true, malformed: false }, evidence: { any: true, models: [] }, lock: { state: 'free' } }
  const S = (over) => ({ ...base, ...over })
  const cases = [
    ['locked-live', S({ lock: { state: 'live' } }), /^# 锁/],
    ['authored-missing', S({ authored: { ok: false, missing: ['rules/demo.md'] } }), /^# 先补配置/],
    ['authored-invalid', S({ authored: { ok: false, missing: [], invalid: true } }), /^# 先补配置/],
    ['locked-stale', S({ lock: { state: 'stale' } }), /^# 锁/],
    ['marker-malformed', S({ marker: { present: true, malformed: true, matches: false } }), /^# 修\/删 rule-hash/],
    ['rule-changed', S({ marker: { present: true, malformed: false, matches: false } }), /^node scripts\/rule-clean/],
    ['legacy-no-marker', S({ marker: { present: false, malformed: false, matches: false }, evidence: { any: true, models: [] } }), /^node scripts\/rule-clean/],
    ['fresh', S({ marker: { present: false, malformed: false, matches: false }, evidence: { any: false, models: [] } }), /^node scripts\/rule-clean/],
    ['ready', S({ evidence: { any: false, models: [] } }), /^node scripts\/rule-questions/],
    ['stale-version', S({ evidence: { any: true, models: [{ kind: 'stale', verdict: 'unknown' }] } }), /^node scripts\/rule-run/],
    ['partial', S({ evidence: { any: true, models: [{ kind: 'partial', verdict: 'unknown' }] } }), /^node scripts\/rule-run/],
    ['partial-none', S({ evidence: { any: true, models: [{ kind: 'none', verdict: 'unknown' }] } }), /^node scripts\/rule-run/],
    ['evaluated-fail', S({ evidence: { any: true, models: [{ kind: 'complete', verdict: 'fail' }] } }), /^node scripts\/rule-run/],
    ['evaluated-pass', S({ evidence: { any: true, models: [{ kind: 'complete', verdict: 'pass' }] } }), /^node scripts\/rule-report/],
    ['unknown', S({ evidence: { any: true, models: [{ kind: 'unknown', verdict: 'unknown' }] } }), /^# 人工排查/],
  ]
  for (const [name, st, re] of cases) assert.match(classifyRule(st).next[0], re, name)
})
```

- [x] **Step 1c: 报告四态与多 rule 隔离**

测试文件顶部需 `import { classifyRule, loadRuleState } from './lib/rule-eval-state.mjs'`、`import { acquireRuleLock } from './lib/rule-eval-session.mjs'`、`import { checklistCacheKey } from './rule-exec.mjs'`；并加两个夹具函数（顶部补 `import { utimesSync } from 'node:fs'`）：

```js
function seedEvidence(root, rule, model) {
  const R = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule)
  const p = join(R, 'understanding', 'runs', model, 'C01-20261123-01.json')
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify({ runId: 'C01-20261123-01', questionId: 'C01', modelId: model, specVersion: 'v2' }))
}
function seedReport(root, rule, model, mtimeMs) {
  const dir = join(root, 'docs', 'reports', 'evaluation', 'rule', `20261123120000-${rule}-four-dim`)
  mkdirSync(dir, { recursive: true })
  const p = join(dir, `rule-four-dim-report-${model}.md`)
  writeFileSync(p, '# report\n')
  utimesSync(p, new Date(mtimeMs), new Date(mtimeMs))
}
```

```js
test('report 四态：n/a / missing / stale / current / 空目录', () => {
  assert.equal(loadRuleState(root, 'demo').report.state, 'n/a')
  seedEvidence(root, 'demo', 'M1')
  assert.equal(loadRuleState(root, 'demo').report.state, 'missing')
  seedReport(root, 'demo', 'M1', Date.now() - 60000)
  assert.equal(loadRuleState(root, 'demo').report.state, 'stale')
  seedReport(root, 'demo', 'M1', Date.now() + 60000)
  assert.equal(loadRuleState(root, 'demo').report.state, 'current')
  assert.equal(loadRuleState(root, 'demo', { reportStaleness: 'existence' }).report.state, 'current')
  const dir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20261123120000-demo-four-dim')
  rmSync(join(dir, 'rule-four-dim-report-M1.md'), { force: true })
  assert.equal(loadRuleState(root, 'demo').report.state, 'stale')
})
test('--rules 两条 rule 隔离：证据/报告/锁互不串（AC19/AC20）', () => {
  for (const r of ['a', 'b']) {
    mkdirSync(join(root, 'rules'), { recursive: true })
    writeFileSync(join(root, 'rules', `${r}.md`), `# ${r}\n`)
  }
  seedEvidence(root, 'a', 'M1')
  seedEvidence(root, 'b', 'M2')
  seedReport(root, 'a', 'M1', Date.now() + 60000)
  seedReport(root, 'b', 'M2', Date.now() + 60000)
  acquireRuleLock({ root, rule: 'a', model: 'M1', session: 's1' })
  const j = JSON.parse(spawnSync(process.execPath, [CLI, '--rules', 'a,b', '--root', root, '--json'], { encoding: 'utf8' }).stdout)
  const a = j.rules.find((r) => r.rule === 'a')
  const b = j.rules.find((r) => r.rule === 'b')
  assert.equal(a.models[0].model, 'M1')
  assert.equal(b.models[0].model, 'M2')
  assert.ok(existsSync(join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'a', 'understanding', 'runs', 'M1', 'C01-20261123-01.json')))
  assert.ok(existsSync(join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'b', 'understanding', 'runs', 'M2', 'C01-20261123-01.json')))
  assert.match(a.report.path, /-a-four-dim/)
  assert.match(b.report.path, /-b-four-dim/)
  assert.equal(a.lock.state, 'live')
  assert.equal(b.lock.state, 'free')
  // AC20：checklist 缓存键随规则正文；索引命名单源在 rule-exec.mjs:601，不重复实现
  const keyA = checklistCacheKey('a', { root })
  const keyB = checklistCacheKey('b', { root })
  assert.notEqual(keyA, keyB)
})
```

- [x] **Step 3: 实现 CLI**

参数解析、`--root`、`--rule/--rules`、`--json`、`--report-staleness`；错误统一 `fail(2, ...)`；人类输出七字段；`next[0]` 按 spec §8.1 模板。

- [x] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-eval-status.test.mjs`
Expected: 全 PASS。

- [x] **Step 5: 只读性测试**

对 `tmp/tc-status` 跑 status 前后树指纹；断言不变，且不产生锁/会话文件。

- [ ] **Step 6: 提交**

```bash
git add scripts/rule-eval-status.mjs scripts/rule-eval-status.test.mjs
# git commit -m "feat(rule-eval): 新增状态探针 CLI"
```

---

## Task 3: 锁与会话库

**Files:**
- Create: `scripts/lib/rule-eval-session.mjs`
- Test: `scripts/lib/rule-eval-session.test.mjs`

**Interfaces:**
- `lockPath(root, rule)` → `tmp/rule-eval-locks/<rule>.lock`
- `acquireRuleLock({ root, rule, model, session })` → `{ lockId }` 或抛 `exitCode=2`
- `releaseRuleLock({ root, rule, lockId })` → 删除锁或抛 `exitCode=2`
- `beginSession/endSession/listSessions` 读写 `docs/reports/evaluation/rule/<session>-batch/session.json`

- [x] **Step 1: 写失败测试（lockId / stale / 并发）**

```js
test('同 rule 二次 acquire → exit 2；不同 rule 同时成功', () => {
  const root = mkdtempSync(join(tmpdir(), 'rule-session-'))
  try {
    const a = acquireRuleLock({ root, rule: 'a', model: 'M1', session: 's1' })
    assert.match(a.lockId, /^s1:a:M1$/)
    assert.throws(() => acquireRuleLock({ root, rule: 'a', model: 'M2', session: 's2' }), (e) => e.exitCode === 2)
    assert.doesNotThrow(() => acquireRuleLock({ root, rule: 'b', model: 'M1', session: 's1' }))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('死 pid 锁 → 替换并告警', () => {
  const root = mkdtempSync(join(tmpdir(), 'rule-session-'))
  try {
    mkdirSync(join(root, 'tmp', 'rule-eval-locks'), { recursive: true })
    writeFileSync(join(root, 'tmp', 'rule-eval-locks', 'a.lock'), JSON.stringify({ lockId: 'old:a:M1', pid: 0, startedAt: '2026-01-01T00:00:00Z', model: 'M1', session: 'old' }))
    const got = acquireRuleLock({ root, rule: 'a', model: 'M1', session: 'new' })
    assert.equal(got.lockId, 'new:a:M1')
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [x] **Step 1b: 补会话失败面测试**

| 用例 | 断言 |
|---|---|
| `end` 无 `begin` | 退出码 2；账本不变 |
| `end --lock-id` 不匹配 | 退出码 2；锁不删 |
| 坏账本 `begin/end` | 退出码 2；不覆盖坏文件 |
| 同会话重复 `begin` | 退出码 2；锁只有一把 |
| 两条 rule 并发 `end` | 会话锁串行；两条记录都留；无 `.session.lock` 残留 |
| 会话锁死 pid/超 TTL | 警告后替换；`end` 成功 |

测试顶部需 `import { acquireRuleLock, releaseRuleLock, beginSession, endSession } from './lib/rule-eval-session.mjs'`，并从 `node:fs` 引入 `readFileSync` / `existsSync`。

```js
test('end 无 begin → exit 2；lockId 不匹配 → exit 2', () => {
  assert.throws(() => releaseRuleLock({ root, rule: 'a', lockId: 'nope:a:M1' }), (e) => e.exitCode === 2)
  assert.throws(() => endSession({ root, session: 's1', rule: 'a', model: 'M1', status: 'pass' }), (e) => e.exitCode === 2)
})
test('同会话重复 begin → exit 2；坏账本 begin/end → exit 2', () => {
  beginSession({ root, session: 's1', rule: 'a', model: 'M1' })
  assert.throws(() => beginSession({ root, session: 's1', rule: 'a', model: 'M1' }), (e) => e.exitCode === 2)
  releaseRuleLock({ root, rule: 'a', lockId: 's1:a:M1' })
  const p = join(root, 'docs/reports/evaluation/rule/s1-batch/session.json')
  writeFileSync(p, '{bad json')
  assert.throws(() => endSession({ root, session: 's1', rule: 'a', model: 'M1', status: 'pass' }), (e) => e.exitCode === 2)
})
test('会话锁死 pid/超 TTL → 警告后替换', () => {
  mkdirSync(join(root, 'tmp', 'rule-eval-locks'), { recursive: true })
  writeFileSync(join(root, 'tmp', 'rule-eval-locks', 's1.session.lock'), JSON.stringify({ pid: 0, startedAt: '2026-01-01T00:00:00Z' }))
  assert.doesNotThrow(() => beginSession({ root, session: 's1', rule: 'a', model: 'M1' }))
})
test('坏账本 begin → exit 2，不覆盖', () => {
  const p = join(root, 'docs/reports/evaluation/rule/s1-batch/session.json')
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, '{bad json')
  assert.throws(() => beginSession({ root, session: 's1', rule: 'a', model: 'M1' }), (e) => e.exitCode === 2)
  assert.equal(readFileSync(p, 'utf8'), '{bad json')
})
test('两条 rule 并发 end：会话锁串行，两条都留', async () => {
  const { execFile } = await import('node:child_process')
  const { promisify } = await import('node:util')
  const run = promisify(execFile)
  beginSession({ root, session: 's1', rule: 'a', model: 'M1' })
  beginSession({ root, session: 's1', rule: 'b', model: 'M2' })
  await Promise.all([
    run(process.execPath, [CLI, 'end', '--rule', 'a', '--model', 'M1', '--session', 's1', '--status', 'pass', '--root', root]),
    run(process.execPath, [CLI, 'end', '--rule', 'b', '--model', 'M2', '--session', 's1', '--status', 'pass', '--root', root]),
  ])
  const j = readJson(join(root, 'docs/reports/evaluation/rule/s1-batch/session.json'))
  assert.equal(j.rules.length, 2)
  assert.ok(j.rules.every((r) => r.finishedAt))
  assert.equal(existsSync(join(root, 'tmp', 'rule-eval-locks', 's1.session.lock')), false)
})
```

- [x] **Step 2: 跑测试确认失败**

Run: `node --test scripts/lib/rule-eval-session.test.mjs`
Expected: FAIL（模块不存在）。

- [x] **Step 3: 实现锁 + 账本**

锁文件 schema、TTL、`process.kill(pid,0)`（`EPERM` 视为活）、`lockId` 归属；会话账本原子写 + `<session>.session.lock` 串行；`begin` 返回 `lockId`；`end` 匹配 `lockId`。

- [x] **Step 4: 跑测试确认通过**

Run: `node --test scripts/lib/rule-eval-session.test.mjs`
Expected: 全 PASS。

- [ ] **Step 5: 提交**

```bash
git add scripts/lib/rule-eval-session.mjs scripts/lib/rule-eval-session.test.mjs
# git commit -m "feat(rule-eval): 新增 rule 锁与会话账本库"
```

---

## Task 4: 会话 CLI

**Files:**
- Create: `scripts/rule-eval-session.mjs`
- Test: `scripts/rule-eval-session.test.mjs`

- [x] **Step 1: 写失败测试（begin/end/list / 非法 status / 坏账本）**

```js
test('begin 末行 lockId；end 写 finishedAt/status/report', () => {
  const b = spawnSync(process.execPath, [CLI, 'begin', '--rule', 'a', '--model', 'M1', '--session', 's1', '--root', root], { encoding: 'utf8' })
  assert.equal(b.status, 0, b.stderr)
  assert.match(b.stdout.trim().split(/\r?\n/).at(-1), /^lockId: s1:a:M1$/)
  const e = spawnSync(process.execPath, [CLI, 'end', '--rule', 'a', '--model', 'M1', '--session', 's1', '--status', 'pass', '--report', 'docs/x', '--root', root], { encoding: 'utf8' })
  assert.equal(e.status, 0, e.stderr)
  const j = JSON.parse(readFileSync(join(root, 'docs/reports/evaluation/rule/s1-batch/session.json'), 'utf8'))
  assert.equal(j.rules[0].status, 'pass')
  assert.ok(j.rules[0].finishedAt)
})
test('非法 --status → exit 2，账本/锁不变', () => {
  const b = spawnSync(process.execPath, [CLI, 'begin', '--rule', 'a', '--model', 'M1', '--session', 's1', '--root', root], { encoding: 'utf8' })
  assert.equal(b.status, 0)
  const before = readFileSync(join(root, 'docs/reports/evaluation/rule/s1-batch/session.json'), 'utf8')
  const e = spawnSync(process.execPath, [CLI, 'end', '--rule', 'a', '--model', 'M1', '--session', 's1', '--status', 'oops', '--root', root], { encoding: 'utf8' })
  assert.equal(e.status, 2)
  assert.equal(readFileSync(join(root, 'docs/reports/evaluation/rule/s1-batch/session.json'), 'utf8'), before)
})
test('坏账本 list → session-invalid + exit 2', () => {
  mkdirSync(join(root, 'docs/reports/evaluation/rule/s1-batch'), { recursive: true })
  writeFileSync(join(root, 'docs/reports/evaluation/rule/s1-batch/session.json'), '{bad json')
  const r = spawnSync(process.execPath, [CLI, 'list', '--session', 's1', '--root', root], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stdout + r.stderr, /session-invalid/)
})
test('begin/end 不改 round-meta', () => {
  const p = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'a', 'execution', 'round-meta.json')
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify({ rule: 'a', models: { M1: { specVersion: 'v9', durationMs: 1234, measure: 'measure-command' } } }))
  const before = readFileSync(p, 'utf8')
  spawnSync(process.execPath, [CLI, 'begin', '--rule', 'a', '--model', 'M1', '--session', 's1', '--root', root], { encoding: 'utf8' })
  spawnSync(process.execPath, [CLI, 'end', '--rule', 'a', '--model', 'M1', '--session', 's1', '--status', 'pass', '--root', root], { encoding: 'utf8' })
  assert.equal(readFileSync(p, 'utf8'), before)
})
```

- [x] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-eval-session.test.mjs`
Expected: FAIL。

- [x] **Step 3: 实现 CLI**

`begin/end/list` 三个子命令直接调用 Task 3 的 `beginSession` / `endSession` / `listSessions`，不另写一套账本逻辑。参数解析、`--root`、`--session`、`--lock-id`、`--status` 枚举；错误统一 `fail(2, ...)`；`list` 坏账本输出 `session-invalid`。

- [x] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-eval-session.test.mjs`
Expected: 全 PASS。

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-eval-session.mjs scripts/rule-eval-session.test.mjs
# git commit -m "feat(rule-eval): 新增会话 CLI"
```

---

## Task 5: SKILL.md 绑定

**Files:**
- Modify: `skills/rule-eval/SKILL.md`

- [x] **Step 1: 项目入口加 `$STATUS` / `$SESSION`**

在 `## 项目入口（调用前确认）` 的入口表加：

```markdown
| `$STATUS` | `rule-eval-status` | 只读状态探针；先跑它，按 `next` 执行 |
| `$SESSION` | `rule-eval-session` | 多 rule 会话账本与 rule 锁 |
```

- [x] **Step 2: 第 0 步改为“先探针”**

```markdown
0. **状态判定**：`node "$STATUS" --rule <id>`（多 rule 用 `--rules a,b`）。按输出 `state` 执行：
   - `fresh` / `ready` → 初始化/全量；
   - `rule-changed` / `legacy-no-marker` → 先 `rule-clean --if-rule-changed` 预演，再确认；
   - `partial` / `stale-version` → 只补缺失项；
   - `evaluated-pass` → 只跑 report；
   - `evaluated-fail` → 定点重跑失败项；
   - `authored-*` / `locked-*` / `unknown` → 按 `next` 处理，不自行猜。
```

- [x] **Step 3: 多 rule 段加会话**

```markdown
多条 rule 时：每条 rule 先 `node "$SESSION" begin --rule <id> --model <model>`，结束后 `end --status <pass|fail|partial|aborted>`；同 rule 已有活锁则跳过等待。
```

- [x] **Step 4: 断言**

```bash
node -e "const s=require('fs').readFileSync('skills/rule-eval/SKILL.md','utf8');const lines=s.split(/\r?\n/);const step0=lines.find(l=>/^0\.\s/.test(l))??'';const ok=step0.includes('$STATUS')&&step0.includes('--rules')&&s.includes('$SESSION')&&s.includes('locked-')&&!s.includes('| 优先级 | 状态 |')&&s.indexOf('$STATUS')<s.indexOf('--if-rule-changed');console.log(ok?'PASS':'FAIL');process.exit(ok?0:1)"
```

Expected: `PASS`。该断言同时证明：第 0 步先跑 `$STATUS`，且 SKILL 没有手抄 14 态表（只引用 `state` 与 `next`）。

- [ ] **Step 5: 提交（需用户确认）**

```bash
git add skills/rule-eval/SKILL.md
# 只有用户明确要求时才执行：
# git commit -m "docs(rule-eval): 状态探针与会话绑定进 skill"
```

---

## Task 6: 回归、代码审查与审计准备

**Files:**
- Test: `scripts/rule-eval-status.test.mjs`、`scripts/rule-eval-session.test.mjs`、`scripts/lib/*.test.mjs`
- Create: `docs/reports/review/2026-11-23-rule-eval-state-probe/code-review.md`

- [x] **Step 1: 跑新增测试与既有五套件**

```bash
node --test scripts/lib/rule-eval-state.test.mjs scripts/rule-eval-status.test.mjs scripts/lib/rule-eval-session.test.mjs scripts/rule-eval-session.test.mjs
node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/check-exec-submissions.test.mjs scripts/rule-report.test.mjs
```

Expected: `# fail 0`。

- [x] **Step 2: 跑全仓检查**

```bash
npm run check
npm run doc:name
npm run check:plans
```

Expected: 均退出码 0。

- [x] **Step 3: 登记当前计划**

在 `docs/superpowers/plans/current.json` 的 `plans` 数组追加：

```json
{
  "id": "rule-eval-state-probe",
  "title": "rule-eval 状态探针与多 rule 编排",
  "status": "进行中",
  "plan": "docs/superpowers/plans/2026-11-23-rule-eval-state-probe.md",
  "spec": "docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md",
  "testcase": "docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design-testcase.md"
}
```

Run: `npm run check:plans`
Expected: 退出码 0。

- [x] **Step 4: 代码审查记录**

在 `code-review.md` 记录：
- `EPERM` 视为活锁的实现位置与 `try/catch`；
- 同 rule 同时出报告由 rule 锁阻止，不做并发夹具；
- 无故障注入后门。

- [ ] **Step 5: 提交（需用户确认）**

```bash
git add scripts docs/reports/review/2026-11-23-rule-eval-state-probe
# git commit -m "test(rule-eval): 状态探针与会话回归"
```

---

## Testcase 覆盖映射

| Task | TC 组 | AC |
|---|---|---|
| Task 1 | TC-ST-01…17、TC-CMP-01…07 | AC1–AC10、AC16、AC26 |
| Task 2 | TC-CLI-01…13、TC-RPT-01…07、TC-ST-01/11/18、TC-ISO-01/03/04 | AC11、AC12、AC16、AC19、AC21、AC25、AC26 |
| Task 3 | TC-SES-01…23 | AC13–AC15、AC22–AC24 |
| Task 4 | TC-SES-01/02/03/12/16/21/22/23、TC-TIME-01 | AC15、AC18、AC22–AC24 |
| Task 5 | TC-SKL-01…03 | AC17 |
| Task 6 | TC-FIX-01/03、TC-ISO-01…04、TC-REG-01 | AC12、AC17、AC19、AC20、全量回归 |

> 80 个 TC 的逐条映射以 testcase §7 为准；上表是 Task → TC 组的主映射。

## 风险与回滚

| 风险 | 处置 |
|---|---|
| 完整性判据与 judge 漂移 | 判据单源在 `rule-eval-state.mjs`；测试锁定 |
| mtime 在 git checkout 后误报 | 默认 mtime，提供 `--report-staleness existence` |
| PID 复用导致锁误判 | `lockId` 归属 + TTL；pid 只做僵死检测 |
| 会话账本并发丢写 | `<session>.session.lock` 串行 + 原子 rename |
| 探针误写盘 | 只读测试用树指纹；status 不碰锁/账本 |

## Self-Review

- **Spec coverage:** 14 态 → Task 1；CLI 文法/只读 → Task 2；锁/账本 → Task 3/4；SKILL → Task 5；回归 → Task 6。
- **Placeholder scan:** 未使用 TBD/TODO；关键函数与测试给出实际片段。
- **Type consistency:** `loadRuleState`、`classifyRule`、`acquireRuleLock`、`releaseRuleLock`、`beginSession`、`endSession`、`listSessions` 在首次出现处定义，后续复用同名。
