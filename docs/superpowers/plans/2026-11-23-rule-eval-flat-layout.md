# rule-eval 评测产物目录去轮次层 + rule hash 清空 Implementation Plan

> 状态：待执行（审计第 1 轮打回后修订）
>
> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把四个评测产物目录从 `<轮次>/<模型>/` 改为 `<模型>/`，并用 `rules/<id>.md` 的 sha256 决定新一轮评测是否清空旧产物。

**Architecture:** 写入侧统一落 `<模型>/<文件>`；读取侧继续用 `listJsonFiles` 递归，不改读取器；守卫改为 2 级 + 文件名契约；`rule-clean` 增加 `--if-rule-changed` 状态机与 `rule-hash.json` 标记；`rule-run migrate` 增加一次性扁平迁移并重写 `statusEvidence`。

**Tech Stack:** Node ≥22、`node:fs`、`node:crypto`、`node:test`；无新增依赖。

**Spec:** [2026-11-23-rule-eval-flat-layout-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md)

**Testcase:** [2026-11-23-rule-eval-flat-layout-design-testcase.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design-testcase.md)

## Global Constraints

- 不改 `rules/` 正文、评分口径、报告目录与 §1–§6 结构。
- 破坏性命令只落 `tmp/tc-*` 夹具；**真实数据迁移只能走 Task 10**，先 dry-run 并把输出贴给用户确认。
- 在 Task 10 之前，真实数据目录 `tools/docgen/models/rules/jsons/evidence-before-conclusion/` 保持只读。
- 不提供 `RULE_CLEAN_FAIL_AFTER` / `RULE_MIGRATE_FAIL_AFTER` 一类故障注入钩子（spec §2 非目标 5、§9-A7）。
- 不引入第三方依赖；不新增 `--root` 以外的路径参数。
- 每个 Task 结束时测试必须绿；提交信息用 `feat(rule-eval):` / `test(rule-eval):` / `docs(rule-eval):` 前缀。

---

## 文件结构

| 文件 | 职责 | 本计划改动 |
|---|---|---|
| `scripts/rule-run.mjs` | 理解度 record/judge/status/migrate | 写入路径（:126-131）、migrate（:466-567） |
| `scripts/rule-exec.mjs` | 执行度 record/replay/judge | 提交账（:332-338）、run（:364-389）、复述（:720-738） |
| `scripts/check-exec-submissions.mjs` | 提交账一致性守卫 | 目录/文件名判据（:64-72） |
| `scripts/rule-clean.mjs` | 产物清理 | 单层遍历、`--if-rule-changed`、标记读写、退出码 |
| `scripts/rule-report.mjs` | 报告数据段 | 仅注释与模型反推说明，无行为改动 |
| `scripts/rule-run.test.mjs` | 理解度测试 | 写入布局、迁移用例 |
| `scripts/rule-exec.test.mjs` | 执行度测试 | TC-EXEC-07、提交账文件名与跨版本用例 |
| `scripts/rule-clean.test.mjs` | 清理测试 | 夹具改单层、hash 状态机用例 |
| `scripts/check-exec-submissions.test.mjs` | 守卫测试 | 2 级 + 跨版本同名 + 文件名用例、旧用例重写 |
| `skills/rule-eval/SKILL.md` | 评测编排说明 | 第 0 步、migrate 说明、资产节 |

---

## Task 1: 理解度 run 单层写入

**Files:**
- Modify: `scripts/rule-run.mjs:126-131`
- Test: `scripts/rule-run.test.mjs`

**Interfaces:**
- Consumes: `runsDir(understanding)`、`safeName(modelId)`。
- Produces: `recordRun` 落盘 `understanding/runs/<safeName(modelId)>/<runId>.json`；`runId` 不变。

- [ ] **Step 1: 写失败测试**

在 `scripts/rule-run.test.mjs` 末尾加：

```js
test('record：落盘为 runs/<模型>/<runId>.json，不建日期目录', () => {
  const { root, understanding } = tempUnderstanding()
  try {
    const { run: r, file } = recordRun('demo', 'C01', run({ modelId: 'DeepSeek-V4.1-Flash' }), { understanding })
    const rel = file.replace(/\\/g, '/')
    assert.match(rel, /\/understanding\/runs\/DeepSeek-V4\.1-Flash\/C01-\d{8}-\d{2}\.json$/)
    assert.equal(/\/runs\/\d{8}/.test(rel), false, '不得出现日期目录')
    assert.equal(r.modelId, 'DeepSeek-V4.1-Flash')
    assert.deepEqual(readdirSync(join(understanding, 'runs')), ['DeepSeek-V4.1-Flash'])
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-run.test.mjs`
Expected: 新用例 FAIL，实际路径含 `runs/<日期>-v2/`。

- [ ] **Step 3: 改写入路径**

`scripts/rule-run.mjs` 改为：

```js
  // 落盘为模型单层：runs/<模型>/<runId>.json
  const roundDir = join(runsDir(understanding), safeName(run.modelId))
  mkdirSync(roundDir, { recursive: true })
  const file = join(roundDir, `${run.runId}.json`)
```

- [ ] **Step 4: 跑测试确认通过**

Run: `node --test scripts/rule-run.test.mjs`
Expected: 全部 PASS。

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-run.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): 理解度 run 改为模型单层落盘"
```

---

## Task 2: 执行度 run / 提交账 / 复述单层写入

**Files:**
- Modify: `scripts/rule-exec.mjs:332-338`（提交账）、`:364-389`（run）、`:720-738`（复述）
- Test: `scripts/rule-exec.test.mjs:862-881`（TC-EXEC-07）及新增用例

**Interfaces:**
- Consumes: `safeName`、`submissionsDir`、`replaysDir`、`runModelId`。
- Produces: 提交账文件名 `${specVersion}--${submissionId}.json`；run 落 `execution/runs/<模型>/`；复述落 `execution/replays/<模型>/`。

- [ ] **Step 1: 写失败测试（提交账文件名 + 单层 + 跨版本同名）**

在 `scripts/rule-exec.test.mjs` 加：

```js
test('recordExecRun：run 与提交账均落模型单层，提交账文件名带 specVersion 前缀', () => {
  const { root, execDir } = tempExec()
  try {
    const { run, submission, runFile, file } = recordExecRun('demo', 'T01', {
      executorId: 'E1', model: 'DeepSeek-V4.1-Flash', answer: answer(), specVersion: 'v9',
    }, { execDir })
    assert.match(runFile.replace(/\\/g, '/'), /\/execution\/runs\/DeepSeek-V4\.1-Flash\/T01-\d{8}-01\.json$/)
    assert.match(file.replace(/\\/g, '/'), /\/execution\/submissions\/DeepSeek-V4\.1-Flash\/v9--T01-E1-01\.json$/)
    assert.equal(run.modelId, 'DeepSeek-V4.1-Flash')
    assert.equal(submission.submissionId, 'T01-E1-01')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('recordExecRun：跨 specVersion 同名 submissionId 两份共存、不覆盖', () => {
  const { root, execDir } = tempExec()
  try {
    recordExecRun('demo', 'T01', { executorId: 'E1', model: 'M1', answer: answer(), specVersion: 'v9' }, { execDir })
    recordExecRun('demo', 'T01', { executorId: 'E1', model: 'M1', answer: answer(), specVersion: 'v10' }, { execDir })
    const dir = join(execDir, 'submissions', 'M1')
    assert.deepEqual(readdirSync(dir).sort(), ['v10--T01-E1-01.json', 'v9--T01-E1-01.json'])
    assert.equal(JSON.parse(readFileSync(join(dir, 'v9--T01-E1-01.json'), 'utf8')).specVersion, 'v9')
    assert.equal(JSON.parse(readFileSync(join(dir, 'v10--T01-E1-01.json'), 'utf8')).specVersion, 'v10')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: 新用例 FAIL；TC-EXEC-07 仍按旧两级路径断言，稍后一起改。

- [ ] **Step 3: 改三处写入**

提交账目标目录：

```js
  const subDir = join(submissionsDir(execDir), safeName(model))
  const submissionFile = (submissionId) => join(subDir, `${specVersion}--${submissionId}.json`)
```

把 rejected 与 accepted 两处 `const file = join(subDir, \`${submissionId}.json\`)` 都改为：

```js
    const file = submissionFile(submissionId)
```

run 目标目录：

```js
  // 落盘为模型单层：runs/<模型>/<runId>.json
  const roundDir = join(execDir, 'runs', safeName(model))
```

复述目标目录：

```js
    targetDir = join(replaysDir(execDir), safeName(runModelId(entry) ?? 'unknown'))
```

- [ ] **Step 4: 改 TC-EXEC-07 断言**

把 `scripts/rule-exec.test.mjs:870-875` 改为：

```js
    // 目标布局：replays/<模型>/<runId>-R1.json，不平铺、不带轮次层
    const flat = join(execDir, 'replays', `${runId}-R1.json`)
    assert.equal(existsSync(flat), false, '不得平铺在 replays/ 根层')
    const expected = join(execDir, 'replays', 'test-model', `${runId}-R1.json`)
    assert.equal(existsSync(expected), true, `应落在 ${expected}`)
    const out = JSON.parse(readFileSync(expected, 'utf8'))
```

- [ ] **Step 5: 跑测试确认通过**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: 全部 PASS。

- [ ] **Step 6: 提交**

```bash
git add scripts/rule-exec.mjs scripts/rule-exec.test.mjs
git commit -m "feat(rule-eval): 执行度产物改为模型单层，提交账文件名加版本前缀"
```

---

## Task 3: 提交账守卫改 2 级 + 文件名契约

**Files:**
- Modify: `scripts/check-exec-submissions.mjs:64-72`
- Test: `scripts/check-exec-submissions.test.mjs:43-44`、`:100-125`

**Interfaces:**
- Consumes: `safeName(modelId)`、提交字段 `specVersion` / `submissionId` / `modelId`。
- Produces: `checkExecSubmissions` 对 `<模型>/<specVersion>--<submissionId>.json` 通过；三级布局、目录名不符、文件名不符各报一条 finding。

- [ ] **Step 1: 更新夹具为单层**

`scripts/check-exec-submissions.test.mjs` 的 `seed` 改为：

```js
  for (const r of runs) write(join('runs', 'm', `${r.runId}.json`), r)
  for (const s of subs) write(join('submissions', 'm', `${s.specVersion}--${s.submissionId}.json`), s)
```

- [ ] **Step 2: 重写既有「目录与字段不一致」用例**

`scripts/check-exec-submissions.test.mjs:100-125` 的旧用例从 `submissions/20261117-v2/m/...` 取源，单层化后 `renameSync` 会 `ENOENT`。整段替换为：

```js
test('提交账目录模型与字段不一致 → 红；跨轮同 submissionId 允许', () => {
  const root = mkdtempSync(join(tmpdir(), 'exec-sub-'))
  try {
    const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(join(execDir, 'submissions', 'other'), { recursive: true })
    writeFileSync(join(execDir, 'submissions', 'other', 'v2--T01-E1-01.json'), JSON.stringify({
      submissionId: 'T01-E1-01', taskId: 'T01', executorId: 'E1', attempt: 1,
      modelId: 'm', specVersion: 'v2', outcome: 'rejected', reasons: ['x'], linkedRunId: null,
    }))
    const res = checkExecSubmissions(root)
    assert.ok(res.findings.some((f) => f.includes('目录模型 other 与 modelId m 不一致')))
    assert.ok(!res.findings.some((f) => f.includes('与 specVersion')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 3: 写失败测试（三级 + 文件名 + 同名同轮）**

```js
test('三级提交账目录 → 报「当前 3 级」', () => {
  const root = mkdtempSync(join(tmpdir(), 'exec-sub-'))
  try {
    const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(join(execDir, 'submissions', '20261117-v2', 'm'), { recursive: true })
    writeFileSync(join(execDir, 'submissions', '20261117-v2', 'm', 'T01-E1-01.json'), JSON.stringify({
      submissionId: 'T01-E1-01', taskId: 'T01', executorId: 'E1', attempt: 1,
      modelId: 'm', specVersion: 'v2', outcome: 'rejected', reasons: ['x'], linkedRunId: null,
    }))
    const res = checkExecSubmissions(root)
    assert.ok(res.findings.some((f) => f.includes('（当前 3 级）')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('文件名与字段不一致 → 报逐字文案', () => {
  const root = mkdtempSync(join(tmpdir(), 'exec-sub-'))
  try {
    const execDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo', 'execution')
    mkdirSync(join(execDir, 'submissions', 'm'), { recursive: true })
    writeFileSync(join(execDir, 'submissions', 'm', 'weird.json'), JSON.stringify({
      submissionId: 'T01-E1-01', taskId: 'T01', executorId: 'E1', attempt: 1,
      modelId: 'm', specVersion: 'v2', outcome: 'rejected', reasons: ['x'], linkedRunId: null,
    }))
    const res = checkExecSubmissions(root)
    assert.ok(res.findings.some((f) => f.includes('文件名 weird.json 与 v2--T01-E1-01.json 不一致')))
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 4: 跑测试确认失败**

Run: `node --test scripts/check-exec-submissions.test.mjs`
Expected: 新用例 FAIL（旧代码按 3 级判，文件名不校验）。

- [ ] **Step 5: 改守卫**

`scripts/check-exec-submissions.mjs:64-72` 替换为：

```js
      // 落盘层级与字段一致（spec §4.1 / §4.5）：submissions/<模型>/<specVersion>--<submissionId>.json
      const parts = relative(join(execDir, 'submissions'), file).split(/[\\/]/)
      if (parts.length !== 2) {
        findings.push(`${rel(file)}：提交账须落在 submissions/<模型>/<specVersion>--<submissionId>.json（当前 ${parts.length} 级）`)
      } else {
        const [modelDir, name] = parts
        if (modelDir !== safeName(s.modelId)) findings.push(`${rel(file)}：目录模型 ${modelDir} 与 modelId ${s.modelId} 不一致`)
        const expected = `${s.specVersion}--${s.submissionId}.json`
        if (name !== expected) findings.push(`${rel(file)}：文件名 ${name} 与 ${expected} 不一致`)
      }
```

- [ ] **Step 6: 跑测试确认通过**

Run: `node --test scripts/check-exec-submissions.test.mjs`
Expected: 全部 PASS（含重写后的旧用例）。

- [ ] **Step 7: 提交**

```bash
git add scripts/check-exec-submissions.mjs scripts/check-exec-submissions.test.mjs
git commit -m "feat(rule-eval): 提交账守卫改单层并校验文件名"
```

---

## Task 4: `rule-clean` 单层遍历 + `--model` / `--all`

**Files:**
- Modify: `scripts/rule-clean.mjs:58-211`
- Test: `scripts/rule-clean.test.mjs`

**Interfaces:**
- Consumes: 四个产物目录的直接子目录。
- Produces: `--model` 只删 `<模型>/` 并裁 manifest；`--all` 删全部模型目录、派生文件与 `rule-hash.json`，保留 authored 与 runs 根层文件。

- [ ] **Step 1: 改夹具为单层并补派生文件**

`scripts/rule-clean.test.mjs` 顶部补：

```js
import { createHash } from 'node:crypto'
```

`scripts/rule-clean.test.mjs:35-49` 改为：

```js
  for (const model of ['ModelA', 'ModelB']) {
    const s = model === 'ModelA' ? '01' : '02'
    write(`${base}/understanding/runs/${model}/C01-20261120-${s}.json`, { runId: `C01-20261120-${s}`, modelId: model })
    write(`${base}/execution/runs/${model}/T01-20261120-${s}.json`, { runId: `T01-20261120-${s}`, modelId: model })
    write(`${base}/execution/submissions/${model}/v8--T01-e1-${s}.json`, { submissionId: `T01-e1-${s}`, modelId: model, specVersion: 'v8' })
    write(`${base}/execution/replays/${model}/T01-20261120-${s}-R1.json`, { runId: `T01-20261120-${s}`, replayerId: 'R1', items: {} })
  }
  write(`${base}/understanding/runs/contexts.json`, { runId: 'C01-20261119-01' })
  write(`${base}/execution/replay-slim.json`, { used: true, checklistSha: 'abc', fallback: [] })
  write(`${base}/execution/ab-v8-v9.json`, { from: 'v8', to: 'v9', diffs: 0 })
  write(`${base}/execution/round-meta.json`, {
    rule: 'demo',
    models: {
      ModelA: { specVersion: 'v8', durationMs: 1000, measure: 'measure-command' },
      ModelB: { specVersion: 'v8', durationMs: 2000, measure: 'measure-command' },
    },
  })
  write(`${root}/tools/docgen/models/rules/evals/results/demo.json`, { rule: 'demo', overall: 'pass' })
  mkdirSync(join(root, 'rules'), { recursive: true })
  writeFileSync(join(root, 'rules', 'demo.md'), '# demo\n')
  const sha = createHash('sha256').update(readFileSync(join(root, 'rules', 'demo.md'))).digest('hex')
  write(`${base}/rule-hash.json`, { rule: 'demo', rulesPath: 'rules/demo.md', sha256: sha, evaluatedAt: '2026-11-23T00:00:00Z' })
```

夹具里的 `rules/demo.md` 用 `writeFileSync` 写纯文本，不用 `write` 的 JSON 序列化；写：

```js
  mkdirSync(join(root, 'rules'), { recursive: true })
  writeFileSync(join(root, 'rules', 'demo.md'), '# demo\n')
```

- [ ] **Step 2: 写失败测试（--model 保留另一模型；--all 删标记）**

```js
test('clean --model ModelA：只删 A 四目录、裁 A 键、保留 B 与派生文件', () => {
  const root = fixture()
  try {
    const base = join(root, 'tools/docgen/models/rules/jsons/demo')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--model', 'ModelA', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    for (const p of ['understanding/runs/ModelA', 'execution/runs/ModelA', 'execution/submissions/ModelA', 'execution/replays/ModelA']) {
      assert.equal(existsSync(join(base, p)), false, p)
    }
    for (const p of ['understanding/runs/ModelB', 'execution/runs/ModelB', 'execution/submissions/ModelB', 'execution/replays/ModelB']) {
      assert.equal(existsSync(join(base, p)), true, p)
    }
    const u = JSON.parse(readFileSync(join(base, 'understanding/manifest.json'), 'utf8'))
    assert.equal(u.questions.C01.models.ModelA, undefined)
    assert.equal(u.questions.C01.models.ModelB.status, 'pass')
    assert.equal(existsSync(join(base, 'execution/replay-slim.json')), true)
    assert.equal(existsSync(join(base, 'execution/ab-v8-v9.json')), true)
    assert.equal(existsSync(join(base, 'rule-hash.json')), true)
    const round = JSON.parse(readFileSync(join(base, 'execution/round-meta.json'), 'utf8'))
    assert.equal(round.models.ModelA, undefined)
    assert.equal(round.models.ModelB.durationMs, 2000)
    assert.equal(existsSync(join(root, 'tools/docgen/models/rules/evals/results/demo.json')), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('clean --all：删模型目录、派生文件与 rule-hash.json，保留 authored 与 runs 根层', () => {
  const root = fixture()
  try {
    const base = join(root, 'tools/docgen/models/rules/jsons/demo')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--all', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    for (const p of ['understanding/runs/ModelA', 'execution/runs/ModelB', 'execution/submissions/ModelA', 'execution/replays/ModelB']) {
      assert.equal(existsSync(join(base, p)), false, p)
    }
    assert.equal(existsSync(join(base, 'rule-hash.json')), false)
    for (const p of ['execution/replay-slim.json', 'execution/ab-v8-v9.json', 'execution/round-meta.json']) {
      assert.equal(existsSync(join(base, p)), false, p)
    }
    assert.equal(existsSync(join(root, 'tools/docgen/models/rules/evals/results/demo.json')), false)
    assert.equal(existsSync(join(base, 'understanding/runs/contexts.json')), true)
    assert.equal(existsSync(join(base, 'understanding/questions.json')), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 3: 跑测试确认失败**

Run: `node --test scripts/rule-clean.test.mjs`
Expected: 两条新用例 FAIL（旧代码不删 `rule-hash.json`，且按两级遍历）。

- [ ] **Step 4: 改遍历**

`scripts/rule-clean.mjs` 第 1、2 段改为：

```js
  // 1) 理解度 runs：<模型>/
  const uRuns = join(dataRoot, 'understanding', 'runs')
  for (const model of listDirs(uRuns)) {
    if (!modelMatch(model)) continue
    const mp = join(uRuns, model)
    for (const f of listFiles(mp)) deletedRunIds.add(f.replace(/\.json$/, ''))
    add(mp, 'dir', '理解度 runs')
  }

  // 2) 执行度 runs / submissions / replays：<模型>/（replays 跳过 superseded）
  for (const bucket of ['runs', 'submissions', 'replays']) {
    const base = join(dataRoot, 'execution', bucket)
    for (const model of listDirs(base)) {
      if (bucket === 'replays' && model === 'superseded') continue
      if (!modelMatch(model)) continue
      add(join(base, model), 'dir', `执行度 ${bucket}`)
    }
  }
```

`--all` 分支补：

```js
    add(join(dataRoot, 'rule-hash.json'), 'file', '清空标记')
```

删除 `round.json` 的遍历分支（无轮次层）。

- [ ] **Step 5: 跑测试确认通过**

Run: `node --test scripts/rule-clean.test.mjs`
Expected: 全部 PASS。

- [ ] **Step 6: 提交**

```bash
git add scripts/rule-clean.mjs scripts/rule-clean.test.mjs
git commit -m "feat(rule-eval): rule-clean 改模型单层遍历"
```

---

## Task 5: `rule-clean --if-rule-changed`

**Files:**
- Modify: `scripts/rule-clean.mjs`（退出码包装、参数、hash、标记、状态机）
- Test: `scripts/rule-clean.test.mjs`

**Interfaces:**
- Consumes: `rules/<id>.md` 字节、`<数据目录>/rule-hash.json`。
- Produces: `--if-rule-changed` 在 hash 相同/不同/标记损坏/规则缺失下的退出码与落盘行为（spec §5.5）。

- [ ] **Step 1: 先做退出码改造（P0-1）**

`scripts/rule-clean.mjs` 底部当前是 `main()` 直接调用；改为可返回退出码的形态：

```js
function fail(exitCode, message) {
  const e = new Error(message)
  e.exitCode = exitCode
  return e
}

export function main(argv = process.argv.slice(2)) {
  try {
    return run(argv)
  } catch (e) {
    console.error(`${e.exitCode === 2 ? 'InvalidInput' : 'Error'}: ${e.message}`)
    return e.exitCode ?? 1
  }
}

const isMain = (() => {
  try {
    return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()
if (isMain) process.exit(main())
```

把原 `main()` 主体搬进 `function run(argv)`；所有参数互斥、标记损坏/字段不符、规则缺失错误改用 `fail(2, ...)`。

- [ ] **Step 2: 写状态机失败测试**

在 `scripts/rule-clean.test.mjs` 加：

```js
test('--if-rule-changed：hash 相同 → 跳过，退出 0', () => {
  const root = fixture()
  try {
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /rule 未变/)
    assert.equal(existsSync(join(root, 'tools/docgen/models/rules/jsons/demo/understanding/runs/ModelA')), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--if-rule-changed：hash 不同 → 清模型目录，保留 authored，写新标记', () => {
  const root = fixture()
  try {
    const base = join(root, 'tools/docgen/models/rules/jsons/demo')
    writeFileSync(join(root, 'rules/demo.md'), '# demo\nchanged\n')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), false)
    assert.equal(existsSync(join(base, 'understanding/questions.json')), true)
    const marker = JSON.parse(readFileSync(join(base, 'rule-hash.json'), 'utf8'))
    assert.match(marker.sha256, /^[0-9a-f]{64}$/)
    assert.equal(typeof marker.evaluatedAt, 'string')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--if-rule-changed：标记损坏 → 退出 2，不删', () => {
  const root = fixture()
  try {
    const base = join(root, 'tools/docgen/models/rules/jsons/demo')
    writeFileSync(join(base, 'rule-hash.json'), '{bad json')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 2)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), true)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--if-rule-changed：dry-run 不写盘', () => {
  const root = fixture()
  try {
    const base = join(root, 'tools/docgen/models/rules/jsons/demo')
    const before = readFileSync(join(base, 'rule-hash.json'), 'utf8')
    writeFileSync(join(root, 'rules/demo.md'), '# demo\nchanged\n')
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /将清理 \d+ 项；将写标记 [0-9a-f]{64}/)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), true)
    assert.equal(readFileSync(join(base, 'rule-hash.json'), 'utf8'), before)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--if-rule-changed：S0 有模型子目录 + dry-run → 打印将清理，不删', () => {
  const root = fixture()
  try {
    const base = join(root, 'tools/docgen/models/rules/jsons/demo')
    rmSync(join(base, 'rule-hash.json'), { force: true })
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /将清理 \d+ 项；将写标记 [0-9a-f]{64}/)
    assert.equal(existsSync(join(base, 'understanding/runs/ModelA')), true)
    assert.equal(existsSync(join(base, 'rule-hash.json')), false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('--if-rule-changed：hash 相同且产物目录缺失 → 退出 0，不报错', () => {
  const root = fixture()
  try {
    const base = join(root, 'tools/docgen/models/rules/jsons/demo')
    for (const p of ['understanding/runs/ModelA', 'understanding/runs/ModelB', 'execution/runs/ModelA', 'execution/runs/ModelB', 'execution/submissions/ModelA', 'execution/submissions/ModelB', 'execution/replays/ModelA', 'execution/replays/ModelB']) {
      rmSync(join(base, p), { recursive: true, force: true })
    }
    const r = spawnSync(process.execPath, [CLI, '--rule', 'demo', '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(r.status, 0, r.stderr)
    assert.match(r.stdout, /rule 未变/)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [ ] **Step 3: 补状态机测试清单（逐条写入同一测试文件）**

| 用例 | 前置 | 关键断言 |
|---|---|---|
| S0 无标记无模型目录 + `--yes` | 删四个模型目录与标记 | `status===0`；标记存在；`contexts.json` 存在 |
| S0 无标记无模型目录 + dry-run | 同上，不加 `--yes` | `status===0`；stdout 匹配 `/将写标记 [0-9a-f]{64}/`；标记不存在 |
| S0 无标记有模型目录 + `--yes` | 只删标记 | `status===0`；四个模型目录不存在；标记存在 |
| 标记 `sha256` 非 64 位十六进制 | 改标记 | `status===2`；产物与标记不变 |
| 标记 `rule` 不符 / `rulesPath` 不符 | 两份夹具 | 各 `status===2` |
| `evaluatedAt` 缺失 | 删该字段 | `status===0`，stdout 含 `rule 未变` |
| 规则文件缺失 | 删 `rules/demo.md` | `status===2`；不写标记 |
| 与 `--all` / `--model` 同给 | 无 | 各 `status===2` |
| CRLF/LF 差异 | 规则写成 CRLF，标记为 LF hash | `status===0`；模型目录消失；标记为新 hash |
| `--all` 删标记 | fixture | `status===0`；`rule-hash.json` 不存在 |

- [ ] **Step 4: 实现参数与 hash/标记**

`parseArgs` 增加：

```js
    else if (a === '--if-rule-changed') o.ifRuleChanged = true
```

校验改为：

```js
  if (o.ifRuleChanged) {
    if (o.all || o.models.length) throw fail(2, '--if-rule-changed 不能与 --all / --model 同用')
  } else if (!o.all && !o.models.length) {
    throw fail(2, '必须给 --all 或 --model <modelId>（避免误删）')
  }
```

文件顶部补：

```js
import { createHash } from 'node:crypto'
import { renameSync } from 'node:fs'
```

加函数：

```js
const ruleFileOf = (root, rule) => join(root, 'rules', `${rule}.md`)
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex')
const markerPathOf = (dataRoot) => join(dataRoot, 'rule-hash.json')

function currentRuleSha(root, rule) {
  const p = ruleFileOf(root, rule)
  if (!isFile(p)) throw fail(2, `找不到规则正文：${rel(root, p)}`)
  return sha256(readFileSync(p))
}

function readMarker(p) {
  if (!isFile(p)) return null
  let j
  try {
    j = JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
  } catch {
    throw fail(2, `标记不可解析：${rel(REPO, p)}`)
  }
  if (!j || typeof j !== 'object' || Array.isArray(j)) throw fail(2, `标记不是对象：${rel(REPO, p)}`)
  return j
}

function assertMarker(j, rule) {
  if (j.rule !== rule) throw fail(2, `标记 rule=${j.rule} 与入参 ${rule} 不一致`)
  if (j.rulesPath !== `rules/${rule}.md`) throw fail(2, `标记 rulesPath=${j.rulesPath} 不符`)
  if (typeof j.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(j.sha256)) throw fail(2, '标记 sha256 不是 64 位小写十六进制')
}

function writeMarker(p, rule, sha) {
  const tmp = `${p}.tmp`
  writeFileSync(tmp, JSON.stringify({ rule, rulesPath: `rules/${rule}.md`, sha256: sha, evaluatedAt: new Date().toISOString() }, null, 2) + '\n')
  renameSync(tmp, p)
}
```

- [ ] **Step 5: 实现 S0 判定与状态机（P0-2）**

```js
const MODEL_BASES = (dataRoot) => [
  join(dataRoot, 'understanding', 'runs'),
  join(dataRoot, 'execution', 'runs'),
  join(dataRoot, 'execution', 'submissions'),
  join(dataRoot, 'execution', 'replays'),
]

function hasModelDirs(dataRoot) {
  for (const base of MODEL_BASES(dataRoot)) {
    for (const m of listDirs(base)) {
      if (base.endsWith('replays') && m === 'superseded') continue
      return true
    }
  }
  return false
}

function collectModelTargets(dataRoot) {
  const out = []
  for (const base of MODEL_BASES(dataRoot)) {
    for (const m of listDirs(base)) {
      if (base.endsWith('replays') && m === 'superseded') continue
      out.push({ path: join(base, m) })
    }
  }
  return out
}

function collectDerivedTargets(o, dataRoot) {
  const out = []
  const push = (p) => { if (existsSync(p)) out.push({ path: p }) }
  for (const f of ['understanding/manifest.json', 'execution/manifest.json', 'execution/replay-slim.json', 'execution/round-meta.json']) push(join(dataRoot, ...f.split('/')))
  const execHome = join(dataRoot, 'execution')
  for (const f of listFiles(execHome)) if (/^ab-.+\.json$/.test(f)) push(join(execHome, f))
  push(join(o.root, 'tools', 'docgen', 'models', 'rules', 'evals', 'results', `${o.rule}.json`))
  if (o.reports) for (const folder of listDirs(join(o.root, 'docs', 'reports', 'evaluation', 'rule'))) {
    if (folder.endsWith(`-${o.rule}-four-dim`)) push(join(o.root, 'docs', 'reports', 'evaluation', 'rule', folder))
  }
  return out
}
```

状态机：

```js
function runIfRuleChanged(o, dataRoot) {
  const sha = currentRuleSha(o.root, o.rule)
  const markerFile = markerPathOf(dataRoot)
  const marker = readMarker(markerFile)
  if (marker) assertMarker(marker, o.rule)
  if (marker && marker.sha256 === sha) {
    console.log(`rule 未变（sha=${sha}），跳过清理`)
    return
  }
  // S0（无标记）且无模型目录：只写标记，不删任何东西；
  // S1（有标记）hash 不同：即使没有模型目录，也要清派生文件（spec §5.4）。
  const shouldClean = marker ? true : hasModelDirs(dataRoot)
  const targets = shouldClean ? [...collectModelTargets(dataRoot), ...collectDerivedTargets(o, dataRoot)] : []
  if (!o.yes) {
    const head = targets.length ? `将清理 ${targets.length} 项；将写标记 ${sha}` : `将写标记 ${sha}`
    console.log(`预演（dry-run，未删除）：rule=${o.rule}｜${head}`)
    for (const t of targets) console.log(`  ${rel(REPO, t.path)}`)
    return
  }
  const removed = []
  const failed = []
  for (const t of targets) {
    try {
      rmSync(t.path, { recursive: true, force: true })
      removed.push(t.path)
    } catch (e) {
      failed.push({ path: t.path, message: e.message })
    }
  }
  if (failed.length) {
    for (const p of removed) console.error(`已删：${rel(REPO, p)}`)
    for (const f of failed) console.error(`删除失败：${rel(REPO, f.path)}（${f.message}）`)
    try {
      if (isFile(markerFile)) rmSync(markerFile, { force: true })
    } catch {
      /* 尽力删除；下次按损坏标记退出 2，人工介入 */
    }
    process.exitCode = 1
    return
  }
  writeMarker(markerFile, o.rule, sha)
  console.log(`清理完成；已写标记 ${sha}`)
}
```

`run()` 里在 `dataRoot` 校验后加：

```js
  if (o.ifRuleChanged) return runIfRuleChanged(o, dataRoot)
```

- [ ] **Step 6: 跑测试确认通过**

Run: `node --test scripts/rule-clean.test.mjs`
Expected: 全部 PASS（含 Step 3 清单新增用例）。

- [ ] **Step 7: 提交**

```bash
git add scripts/rule-clean.mjs scripts/rule-clean.test.mjs
git commit -m "feat(rule-eval): rule-clean 增加按 rule hash 清空"
```

---

## Task 6: `rule-run migrate` 扁平迁移

**Files:**
- Modify: `scripts/rule-run.mjs:466-567`
- Test: `scripts/rule-run.test.mjs`

**Interfaces:**
- Consumes: 四个产物目录的轮次层/平铺文件、两份 manifest。
- Produces: 单层目录；`statusEvidence` 去掉轮次段；幂等 no-op。

- [ ] **Step 1: 写失败测试（迁移 + statusEvidence + 幂等 + 冲突）**

```js
test('migrate：两级目录下沉为模型单层，statusEvidence 去掉轮次段，复跑 no-op', () => {
  const root = mkdtempSync(join(tmpdir(), 'rule-migrate-'))
  const base = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', 'demo')
  try {
    const u = join(base, 'understanding')
    mkdirSync(join(u, 'runs', '20261121-v2', 'M1'), { recursive: true })
    writeFileSync(join(u, 'runs', '20261121-v2', 'M1', 'C01-20261121-01.json'), JSON.stringify({ runId: 'C01-20261121-01', modelId: 'M1', specVersion: 'v2' }))
    writeFileSync(join(u, 'questions.json'), JSON.stringify({ rule: 'demo', cases: [{ id: 'C01' }] }))
    writeFileSync(join(u, 'manifest.json'), JSON.stringify({
      rule: 'demo', version: 'v2', overall: 'pass', skipped: [],
      questions: { C01: { models: { M1: { status: 'pass', runIds: ['C01-20261121-01'], statusEvidence: { pass: 'runs/20261121-v2/M1/C01-20261121-01.json' }, attempts: 1, reasons: [] } } } },
    }))
    mkdirSync(join(base, 'execution'), { recursive: true })
    writeFileSync(join(base, 'execution', 'tasks.json'), JSON.stringify({ rule: 'demo', version: 'v9', tasks: [] }))
    assert.equal(migrateRule('demo', { root, yes: false }).changed, false)
    assert.equal(migrateRule('demo', { root, yes: true }).changed, true)
    assert.equal(existsSync(join(u, 'runs', 'M1', 'C01-20261121-01.json')), true)
    assert.equal(existsSync(join(u, 'runs', '20261121-v2')), false)
    const m = JSON.parse(readFileSync(join(u, 'manifest.json'), 'utf8'))
    assert.equal(m.questions.C01.models.M1.statusEvidence.pass, 'runs/M1/C01-20261121-01.json')
    assert.equal(migrateRule('demo', { root, yes: true }).changed, false)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

再补四条（写在同一文件，夹具按本文件临时目录构造）：

| 用例 | 夹具 | 关键断言 |
|---|---|---|
| 执行度四目录下沉 | `execution/runs/20261121/M1/T01-...json`、`submissions/20261121-v9/M1/T01-E1-01.json`、`replays/20261121-v9/M1/T01-...-R1.json` | 目标分别在 `runs/M1/`、`submissions/M1/v9--T01-E1-01.json`、`replays/M1/`；轮次目录消失 |
| 提交账跨版本同名 | 两个轮次目录各一份 `T01-E1-01.json`（v9/v10） | 目标 `v9--...` 与 `v10--...` 共存 |
| 同名目标内容不同 | 预置目标内容多一个字段 | `migrateRule(..., { yes: true })` 抛错，`e.exitCode===2`；源目录 sha256 不变 |
| 同名目标内容相同 | 预置目标逐字节相同 | 成功；源删除；stdout 含 `跳过` |
| `round.json`-only 轮次目录 | `runs/20260101-v1/round.json` | 迁移后该目录不存在 |
| 未知根层 JSON | `execution/runs/unknown.json` 无 `modelId` | 抛错 `exitCode===2`；文件原位 |
| 顶层模型目录原位保留（MIG-06） | `execution/runs/20261121X/T01-...json`（只含文件） | 文件原位；不新建 `20261121X/M1/` |
| 不可分类空目录（MIG-08） | `execution/runs/nonsense/` 空目录 | 抛错 `exitCode===2`；无文件移动 |
| 日期空壳（MIG-09） | `understanding/runs/20260101-v1/` 空目录 | 迁移后该目录不存在；runId 集合不变 |
| superseded 与受保护文件（MIG-11） | `replays/superseded/old.json`、`runs/contexts.json`、`runs/fact-c06.json` | 三者原位、sha256 不变 |
| 目录名与字段不一致（MIG-12） | 轮次内 `M1/` 的文件 `modelId` 改为 `M2` | 目标进 `M2/`；stdout 含逐字 `目录名 M1 与字段 modelId M2 不一致，已按字段迁入` |
| 默认预演不写盘（MIG-14） | 两级夹具 | `migrateRule(..., { yes: false })` 后树指纹不变；stdout 含 `→` |

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/rule-run.test.mjs`
Expected: 新用例 FAIL（旧 migrate 迁向两级，且不改 statusEvidence）。

- [ ] **Step 3: 替换旧计划段（P0-5）**

先把 `scripts/rule-run.mjs:4` 的 fs 导入补上 `rmSync`：

```js
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
```

删除 `scripts/rule-run.mjs:478-496` 的「平铺复述 → replays/<日期-版本>/<模型>/」整段（含 `moves` 构造）。在 `migrateRule` 里改为：

```js
  const plan = planFlatten(understanding, execDir)
  if (plan.conflicts.length) throw fail(2, `migrate：目标冲突 ${plan.conflicts.length} 处：${plan.conflicts.join('、')}`)
  for (const w of plan.warnings) console.log(w)
  validateFlatten(plan)
  const beforeRunIds = collectRunIds(runFilesIn(understanding, execDir))
  const moves = plan.moves.filter((m) => !m.same)
  const sameMoves = plan.moves.filter((m) => m.same)
  const shells = plan.shells
```

`alreadyDone` 改为：

```js
  const alreadyDone = moves.length === 0 && sameMoves.length === 0 && shells.length === 0 && (!uBefore || upgraded(uBefore)) && (!eBefore || upgraded(eBefore))
```

提交阶段按 `moves` 复制、按 `sameMoves` 只删源、按 `shells` 删除。

- [ ] **Step 4: 替换分类与计划函数（P0-7 / P1-3）**

```js
const ROUND_RE = /^\d{8}(-v\d+)?$/
const immediateDirs = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name) : [])
const immediateFiles = (dir) => (existsSync(dir) ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name) : [])
const readJsonIfExists = (p) => (existsSync(p) ? readJson(p) : null)
const roundVersionOf = (name) => /^\d{8}-(v\d+)$/.exec(name)?.[1] ?? null

function classifyDir(dir) {
  const entries = readdirSync(dir, { withFileTypes: true })
  if (entries.some((e) => e.isDirectory())) return 'round'
  if (!entries.length) return ROUND_RE.test(basename(dir)) ? 'empty-round' : 'unknown-empty'
  const names = entries.map((e) => e.name)
  if (names.every((n) => n === 'round.json')) return 'round-meta-only'
  return 'model'
}

function submissionTargetName(fileName, json, roundVersion) {
  const version = json?.specVersion ?? roundVersion
  const sid = json?.submissionId
  if (!version || !sid) throw fail(2, `提交账缺 specVersion/submissionId，不允许从文件名回填：${fileName}`)
  return `${version}--${sid}.json`
}
```

`planFlatten`：

```js
function planFlatten(understanding, execDir) {
  const dataRoot = dirname(understanding)
  const moves = []
  const shells = []
  const warnings = []
  const conflicts = []
  const runIndex = new Map()
  for (const f of listJsonFiles(join(execDir, 'runs'))) {
    const j = readJsonIfExists(f)
    if (j?.runId) runIndex.set(j.runId, { modelId: j.modelId ?? basename(dirname(f)), specVersion: j.specVersion })
  }
  const baseSpecs = [
    { base: join(understanding, 'runs'), kind: 'runs' },
    { base: join(execDir, 'runs'), kind: 'runs' },
    { base: join(execDir, 'submissions'), kind: 'subs' },
    { base: join(execDir, 'replays'), kind: 'replays' },
  ]
  for (const { base, kind } of baseSpecs) {
    for (const name of immediateDirs(base)) {
      if (kind === 'replays' && name === 'superseded') continue
      const dir = join(base, name)
      const cls = classifyDir(dir)
      if (cls === 'unknown-empty') throw fail(2, `无法分类的空目录：${dir}`)
      if (cls === 'empty-round' || cls === 'round-meta-only') { shells.push(dir); continue }
      if (cls === 'model') continue
      const roundVersion = roundVersionOf(name)
      for (const f of immediateFiles(dir)) if (f === 'round.json') shells.push(join(dir, f))
      for (const modelName of immediateDirs(dir)) {
        const files = immediateFiles(join(dir, modelName))
        if (!files.length) { shells.push(join(dir, modelName)); continue }
        const models = new Set()
        for (const f of files) {
          const j = readJsonIfExists(join(dir, modelName, f))
          if (j?.modelId) models.add(j.modelId)
        }
        if (models.size > 1) throw fail(2, `同目录内 modelId 不一致：${join(dir, modelName)}`)
        const fieldModel = [...models][0]
        const targetModel = fieldModel ? safeName(fieldModel) : modelName
        if (fieldModel && targetModel !== modelName) {
          warnings.push(`目录名 ${modelName} 与字段 modelId ${fieldModel} 不一致，已按字段迁入`)
          warnings.push(`  → 目标：${targetModel}`)
        }
        for (const f of files) {
          const from = join(dir, modelName, f)
          const json = readJsonIfExists(from)
          const targetName = kind === 'subs' ? submissionTargetName(f, json, roundVersion) : f
          moves.push({ from, to: join(base, targetModel, targetName) })
        }
      }
      shells.push(dir)
    }
    for (const f of immediateFiles(base)) {
      const p = join(base, f)
      if (kind === 'runs' && base === join(understanding, 'runs') && (f === 'contexts.json' || /^fact-.*\.json$/.test(f))) continue
      if (kind === 'replays' && f.endsWith('.md')) continue
      const json = readJsonIfExists(p)
      if (kind === 'replays') {
        const runId = [...runIndex.keys()].sort((a, b) => b.length - a.length).find((id) => f.startsWith(`${id}-`))
        const hit = runId ? runIndex.get(runId) : null
        if (!hit) throw fail(2, `replay 反查不到 run：${f}`)
        moves.push({ from: p, to: join(base, safeName(hit.modelId ?? 'unknown'), f) })
      } else {
        if (!json?.modelId) throw fail(2, `反查不到 modelId：${p}`)
        const targetName = kind === 'subs' ? submissionTargetName(f, json, null) : f
        moves.push({ from: p, to: join(base, safeName(json.modelId), targetName) })
      }
    }
  }
  const byTarget = new Map()
  for (const mv of moves) {
    const bytes = readFileSync(mv.from)
    const before = byTarget.get(mv.to)
    if (before && !bytes.equals(readFileSync(before.from))) conflicts.push(mv.to)
    byTarget.set(mv.to, mv)
    if (existsSync(mv.to)) {
      if (bytes.equals(readFileSync(mv.to))) mv.same = true
      else conflicts.push(mv.to)
    }
  }
  return { moves, shells, warnings, conflicts }
}
```

- [ ] **Step 5: 校验与提交阶段（P0-6 / P1-2）**

加校验函数：

```js
function validateFlatten(plan) {
  const sources = new Set(plan.moves.map((m) => m.from))
  if (sources.size !== plan.moves.length) throw fail(2, '同一源文件被计划了多次')
  for (const mv of plan.moves) {
    if (!existsSync(mv.from)) throw fail(2, `迁移源不存在：${mv.from}`)
    const norm = mv.to.replace(/\\/g, '/')
    if (norm.includes('/superseded/')) throw fail(2, `目标不得落在 superseded：${mv.to}`)
    if (norm.endsWith('/contexts.json') || /\/fact-[^/]+\.json$/.test(norm)) throw fail(2, `目标不得覆盖受保护文件：${mv.to}`)
  }
}

const runFileBases = (understanding, execDir) => [join(understanding, 'runs'), join(execDir, 'runs')]
const runFilesIn = (understanding, execDir) => runFileBases(understanding, execDir).flatMap((b) => listJsonFiles(b))
const isRunJson = (j) => Boolean(j?.runId && (j.questionId || j.taskId))
const collectRunIds = (files) => files.map((p) => readJsonIfExists(p)).filter(isRunJson).map((j) => j.runId).sort()
```

> runId 一致性不在计划阶段做：计划阶段目标文件还不存在，算出来只会是自证。真正的校验放在提交阶段「复制完成后、删源之前」，见 Step 5。

提交阶段：

```js
    // 顺序（P0-8）：复制 → 校验副本 → 重写 manifest（含 statusEvidence 存在性校验）→ 删源 → 删空壳。
    // manifest 重写失败时源文件仍在，catch 删掉已创建副本即可回滚；反过来先删源就无法回滚。
    for (const mv of moves) {
      mkdirSync(dirname(mv.to), { recursive: true })
      copyFileSync(mv.from, mv.to)
      if (!readFileSync(mv.to).equals(readFileSync(mv.from))) throw fail(1, `迁移副本不一致：${mv.from}`)
      created.push(mv.to)
    }
    const moving = new Set(plan.moves.map((m) => m.from))
    // 复制后、删源前：只扫描「非源文件」——此时目标副本已存在，stays 与副本共同构成迁移后的 run 集合。
    const afterRunIds = collectRunIds(runFilesIn(understanding, execDir).filter((p) => !moving.has(p)))
    if (JSON.stringify(afterRunIds) !== JSON.stringify(beforeRunIds)) throw fail(1, `迁移后 runId 集合不一致（${beforeRunIds.length} → ${afterRunIds.length}）`)
    rewriteUnderstandingEvidence(understanding)
    for (const mv of [...moves, ...sameMoves]) unlinkSync(mv.from)
    for (const p of shells) rmSync(p, { recursive: true, force: true })
    if (sameMoves.length) console.log(`migrate：跳过 ${sameMoves.length} 份同名同内容文件`)
```

`rewriteUnderstandingEvidence`：

```js
function flattenEvidence(v) {
  return typeof v === 'string' ? v.replace(/^runs\/\d{8}(?:-v\d+)?\//, 'runs/') : v
}

function rewriteUnderstandingEvidence(understanding) {
  const p = join(understanding, 'manifest.json')
  if (!existsSync(p)) return
  const manifest = readJson(p)
  const missing = []
  for (const q of Object.values(manifest.questions ?? {})) {
    for (const entry of Object.values(q?.models ?? {})) {
      for (const [k, v] of Object.entries(entry.statusEvidence ?? {})) {
        const next = flattenEvidence(v)
        entry.statusEvidence[k] = next
        if (typeof next === 'string' && !existsSync(join(understanding, next))) missing.push(next)
      }
    }
  }
  if (missing.length) throw fail(1, `statusEvidence 指向不存在的文件：${missing.join('、')}`)
  writeJson(p, manifest)
}
```

- [ ] **Step 6: 跑测试确认通过**

Run: `node --test scripts/rule-run.test.mjs`
Expected: 全部 PASS（含 Step 1 六类迁移用例）。

- [ ] **Step 7: 提交**

```bash
git add scripts/rule-run.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): migrate 支持扁平迁移并重写 statusEvidence"
```

---

## Task 7: 读取与报告注释同步

**Files:**
- Modify: `scripts/rule-report.mjs:409-410`、`:507`、`:772`
- Modify: `scripts/rule-exec.mjs:166`、`:425`、`:640`
- Modify: `scripts/rule-run.mjs:254`、`:454`
- Test: 由 Task 9 回归覆盖。

- [ ] **Step 1: 只改注释与说明**

把「两级『轮次/模型』或旧扁平」统一改为「模型单层或旧扁平（迁移前）」；`runModelOf` 的注释改为「legacy run 从 `runs/<模型>/` 反推」。不改任何表达式。

- [ ] **Step 2: 跑相关测试确认无行为变化**

Run: `node --test scripts/rule-report.test.mjs scripts/rule-exec.test.mjs scripts/rule-run.test.mjs`
Expected: 全部 PASS。

- [ ] **Step 3: 提交**

```bash
git add scripts/rule-report.mjs scripts/rule-exec.mjs scripts/rule-run.mjs
git commit -m "docs(rule-eval): 同步模型单层布局注释"
```

---

## Task 8: SKILL.md 同步

**Files:**
- Modify: `skills/rule-eval/SKILL.md`
- Test: 按节切片的 `node -e` 断言（TC-SKL-01）

- [ ] **Step 1: 评测顺序加第 0 步**

在「## 评测顺序」第 1 条前插入：

```markdown
0. **清空判定**：`node "$CLEAN" --rule <id> --if-rule-changed` 先 dry-run；确认后加 `--yes`。规则正文 hash 未变则跳过，变了则清空四个产物目录并写 `rule-hash.json`。清空只删模型目录与派生文件，不动 `questions.json` / `tasks.json` / `runs/contexts.json` / `fact-*.json`。
```

并在「项目入口」表加 `$CLEAN` → `rule-clean`。

- [ ] **Step 2: 改 migrate 说明**

把第 4 条里的 `migrate` 说明改为：`node "$RUN" migrate --rule <id> --yes` 把存量轮次目录下沉为模型单层，并重写 `statusEvidence`；预演去掉 `--yes`。

- [ ] **Step 3: 改资产节**

「## 资产与报告落点（项目提供）」两条改为：

```markdown
- 理解度：`<id>/understanding/{leaves,matrix,questions,manifest}.json` + `runs/<模型>/<runId>.json`
- 执行度：`<id>/execution/{tasks,manifest}.json` + `runs/<模型>/`（只放 accepted）+ `submissions/<模型>/<specVersion>--<submissionId>.json`（完整提交账，rejected 也留痕；与 run 双向链）
```

- [ ] **Step 4: 按节切片验证（P1-6）**

Run:

```bash
node -e "const s=require('fs').readFileSync('skills/rule-eval/SKILL.md','utf8');const order=s.split('## 评测顺序')[1]?.split('## ')[0]??'';const assets=s.split('## 资产与报告落点（项目提供）')[1]?.split('## ')[0]??'';const ok=order.includes('--if-rule-changed')&&order.includes('rule-hash.json')&&assets.includes('<模型>/')&&assets.includes('<specVersion>--<submissionId>');console.log(ok?'PASS':'FAIL');process.exit(ok?0:1)"
```

Expected: `PASS`。

- [ ] **Step 5: 提交**

```bash
git add skills/rule-eval/SKILL.md
git commit -m "docs(rule-eval): 同步单层布局与 rule hash 清空步骤"
```

---

## Task 9: 回归套件、AC13 报告比对与计划登记

**Files:**
- Test: `scripts/rule-run.test.mjs`、`scripts/rule-exec.test.mjs`、`scripts/rule-clean.test.mjs`、`scripts/check-exec-submissions.test.mjs`、`scripts/rule-report.test.mjs`
- Modify: `docs/superpowers/plans/current.json`

- [ ] **Step 1: 全量跑五个测试文件**

Run:

```bash
node --test scripts/rule-run.test.mjs scripts/rule-exec.test.mjs scripts/rule-clean.test.mjs scripts/check-exec-submissions.test.mjs scripts/rule-report.test.mjs
```

Expected: `# fail 0`。

- [ ] **Step 2: 处理仍按两级断言的存量用例**

只改「断言新写入路径」的用例；「读取兼容两级」的夹具保留（spec §4.4 要求兼容旧布局）。逐条判断依据：用例断言的是写入结果还是读取结果。

- [ ] **Step 3: AC13 报告段迁移前后比对（P1-5）**

在 `scripts/rule-report.test.mjs` 或新的临时命令中，对同一夹具执行：

```js
import { buildUnderstandingSection, buildExecutionSection } from './rule-report.mjs'
import { migrateRule } from './rule-run.mjs'
const before = { u: buildUnderstandingSection(root, 'demo', { modelId: 'M1' }), e: buildExecutionSection(root, 'demo', { modelId: 'M1' }) }
migrateRule('demo', { root, yes: true })
const after = { u: buildUnderstandingSection(root, 'demo', { modelId: 'M1' }), e: buildExecutionSection(root, 'demo', { modelId: 'M1' }) }
const stripLastColumn = (text) => text.split(/\r?\n/).map((line) => {
  if (!line.startsWith('| ') || /^\|\s*-/.test(line)) return line
  const cells = line.split('|')
  return cells.slice(0, -2).join('|') + '|'
}).join('\n')
assert.equal(after.e, before.e)
assert.equal(stripLastColumn(after.u), stripLastColumn(before.u))
```

Expected: 两条断言为真；报告 §3 证据列允许从 `runs/<轮次>/<模型>/` 变为 `runs/<模型>/`。

- [ ] **Step 4: 跑仓库检查**

Run:

```bash
npm run check
```

Expected: 退出码 0；`exec-submissions ok（…）` 段出现。

- [ ] **Step 5: 登记当前计划**

在 `docs/superpowers/plans/current.json` 的 `plans` 数组追加：

```json
{
  "id": "rule-eval-flat-layout",
  "title": "rule 评测产物去轮次层 + rule hash 清空",
  "status": "进行中",
  "plan": "docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md",
  "prd": "docs/prd/20261123123324-rule-eval-flat-layout-rule-hash.md",
  "spec": "docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md",
  "testcase": "docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design-testcase.md"
}
```

Run: `npm run check:plans`
Expected: 退出码 0。

- [ ] **Step 6: 跑文档命名检查**

Run: `npm run doc:name`
Expected: `命名检查通过（docs）`。

- [ ] **Step 7: 提交**

```bash
git add scripts/*.test.mjs docs/superpowers/plans/current.json
git commit -m "test(rule-eval): 回归套件适配模型单层布局"
```

---

## Task 10: 存量真实数据迁移（需用户确认）

**Files:**
- Data: `tools/docgen/models/rules/jsons/evidence-before-conclusion/{understanding/runs,execution/runs,execution/submissions,execution/replays}`

- [ ] **Step 1: 预演并留证**

Run:

```bash
node scripts/rule-run.mjs migrate --rule evidence-before-conclusion
```

Expected: 输出源→目标列表、冲突数 0、空壳数；不写盘。把输出贴给用户确认。

- [ ] **Step 2: 用户确认后执行**

Run:

```bash
node scripts/rule-run.mjs migrate --rule evidence-before-conclusion --yes
```

Expected: 退出码 0；四个产物目录只剩模型子目录；`statusEvidence` 指向的文件全部存在。

- [ ] **Step 3: 验证真数据**

Run:

```bash
node scripts/check-exec-submissions.mjs
```

Expected: `exec-submissions ok（…）`。

- [ ] **Step 4: 报告段验证（不依赖 scs）**

Run:

```bash
node --input-type=module -e "import {buildUnderstandingSection,buildExecutionSection} from './scripts/rule-report.mjs'; const u=buildUnderstandingSection('.', 'evidence-before-conclusion', { modelId: 'DeepSeek-V4.1-Flash' }); const e=buildExecutionSection('.', 'evidence-before-conclusion', { modelId: 'DeepSeek-V4.1-Flash' }); console.log(JSON.stringify({ old: /(runs|submissions|replays)\/\d{8}(-v\d+)?\//.test(u+e), u: u.length, e: e.length }))"
```

Expected: `old` 为 `false`。完整 `node scripts/rule-report.mjs` 只有在 `scs` 可执行时才跑；不可执行时以本步为 AC13 的替代证据。

- [ ] **Step 5: 提交数据迁移**

```bash
git add tools/docgen/models/rules/jsons/evidence-before-conclusion
git commit -m "chore(rule-eval): 存量评测产物扁平迁移到模型单层"
```

**回滚：** 迁移前记录 `git status`；失败或用户反悔时 `git restore --staged --worktree tools/docgen/models/rules/jsons/evidence-before-conclusion`（若已提交，用 `git revert <commit>`）。

---

## Task 11: 失败分支代码审查清单（无故障钩子）

**Files:**
- Review only: `scripts/rule-clean.mjs`、`scripts/rule-run.mjs`
- Create: `docs/reports/review/2026-11-23-rule-eval-flat-layout/code-review.md`

- [ ] **Step 1: 审查清理中途失败**

确认：任一 `rmSync` 抛错 → 打印已删项与失败项 → 删除旧 `rule-hash.json` → 退出 1；不写新标记。

- [ ] **Step 2: 审查迁移中断回滚**

确认：catch 分支删除已创建副本；源文件与 manifest 保持迁移前布局；不留下半截目标文件。

- [ ] **Step 3: 审查无后门**

Run:

```bash
node scripts/search.mjs 'RULE_CLEAN_FAIL_AFTER|RULE_MIGRATE_FAIL_AFTER' --regex --include 'scripts/*.mjs'
```

Expected: `hits=0`（只扫脚本；文档里出现这两个词不算后门）。

- [ ] **Step 4: 写代码审查记录**

把三条结论写进 `docs/reports/review/2026-11-23-rule-eval-flat-layout/code-review.md`，不直接改 `delivery-audit.md`（审计表由审计席填写）。

---

## Testcase 覆盖映射

| Task | 主要覆盖用例 |
|---|---|
| Task 1 | TC-W1-01、TC-W1-02、TC-W1-06 |
| Task 2 | TC-W1-03、TC-W1-04、TC-W1-05、TC-GRD-06 |
| Task 3 | TC-GRD-01、GRD-02、GRD-03、GRD-04、GRD-05、GRD-09 |
| Task 4 | TC-CLN-16、CLN-17 |
| Task 5 | TC-CLN-01…CLN-15、CLN-18、CLN-19 |
| Task 6 | TC-MIG-01…MIG-15、TC-GRD-07 |
| Task 7 | TC-GRD-06、TC-RPT-02（回归） |
| Task 8 | TC-SKL-01 |
| Task 9 | TC-REG-01、TC-GRD-08、TC-RPT-01、TC-FIX-01 |
| Task 10 | TC-MIG-01、TC-MIG-02（真数据版）、TC-GRD-08 |
| Task 11 | TC-CLN-13、TC-MIG-15（验收债，代码审查） |

## 风险与回滚

| 风险 | 处置 |
|---|---|
| 迁移后旧报告证据链接失效 | 旧报告冻结；Task 10 重生成当前报告；git 保留旧路径 |
| 跨版本 submissions 同名 | 文件名 `specVersion--` 前缀；Task 3 守卫兜底 |
| 迁移把受保护文件搬走 | 计划阶段白名单跳过；Task 6 校验「每个源文件有目标、受保护文件不在 moves」 |
| 清理删错目录 | `--if-rule-changed` 只遍历直接子目录；`--yes` 前必须 dry-run |
| 实现误加故障钩子 | Task 11 检索 `RULE_CLEAN_FAIL_AFTER|RULE_MIGRATE_FAIL_AFTER`，命中即打回 |

## Self-Review

- **Spec coverage:** M1→Task 1/2；M2→Task 3/4；M3→Task 5；M4→Task 6/10；M5→Task 8/9；AC1–AC15 均落到 Task 或 Testcase 映射。
- **Placeholder scan:** 未使用 TBD / TODO / 「类似 Task N」；每个代码步骤给出实际片段。
- **Type consistency:** `migrateRule(ruleId, { root, yes })`、`planFlatten(understanding, execDir)`、`validateFlatten(plan, understanding, execDir)`、`flattenEvidence`、`writeMarker(p, rule, sha)` 在首次出现处定义，后续任务复用同名。
- **审计反馈:** P0-1…P0-7、P1-1…P1-9 已逐条处理；P2-1/3/4/6/7/8 已在本轮修正，P2-2/5 已落地。
