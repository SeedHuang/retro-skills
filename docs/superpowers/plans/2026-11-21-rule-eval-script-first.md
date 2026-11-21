# rule-eval 执行度管线确定性下沉 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 rule 执行度评测里可机械判定的部分从 AI 移到脚本，并修正计时口径；测量设计（3 执行者 × 3 复述 × 3 问法）保持不变。

**Architecture:** 五个改造点，前四个互不依赖，最后一项收口。M1 计时与批次告警、M2 报告 §6 事实块、M5 judge 版本门不改变判定口径；M3 传参式作答与 M4 复述机械项下沉属口径变更，全部验证通过后统一切到 v10。

**Tech Stack:** Node ≥ 22、`node:test`、既有 `scripts/*.mjs`（无新依赖）。

**Spec:** `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md`
**Testcase:** `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md`

## Global Constraints

- 不改 `rules/**` 正文；不重跑、不覆盖历史轮次数据（v9 的 runs / replays 原样保留）。
- 不把作答内容脚本化：`anchor` / `anchorQuote` / `applicability` / `target` / `claimSubject` / `claimValue` 必须由 AI 给出（红线：`scripts/wrap-answer.mjs:4-5`）。
- 不新增「缺计时即拒收」；缺时间按现状写 `duration_ms=0` 并标「未度量」。
- 退出码：2 = 输入/环境无效；1 = 判定失败；0 = 通过。
- 只跑三个定向测试文件；`npm run check` 的 exec-submissions 已知失败不在本次范围。
- 提交：本计划不代为提交；实现完成后由主 agent 决定提交时点与信息，不建分支。

## File Structure

| 文件 | 职责 | 本次改动 |
|---|---|---|
| `scripts/rule-exec.mjs` | 执行度引擎：record / replay / judge / ab | M4 语义复述、M5 版本门与 `--adopt-version`、M3 派发件 `--mode`、ab 证据落盘 |
| `scripts/rule-report.mjs` | 报告渲染 | M1 批次告警、M2 事实块 |
| `scripts/wrap-answer.mjs` | 答案包壳 | M3 flags 模式 |
| `skills/rule-eval/assets/report-template.md` | 报告模板 | M2 `{{factBlock}}` 占位与 §6 首句 |
| `scripts/rule-exec.test.mjs` | 引擎测试 | M3 / M4 / M5 / ab 用例 |
| `scripts/rule-report.test.mjs` | 报告测试 | M1 / M2 用例 |
| `scripts/wrap-answer.test.mjs` | 包壳测试 | M3 用例 |

---

### Task 1: M1 — 计时按执行者与批次告警

**Files:**
- Modify: `scripts/rule-report.mjs`（性能段，约 608–624 行；调用方在报告 §1/§5 组装处）
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Produces: `batchSuspect(durations: number[]) => { n: number, k: number, suspect: boolean }`，阈值 `k <= Math.max(2, Math.ceil(n / 3))`。
- Consumes: 调用方先按当前 `specVersion` + `modelId` 过滤 run，再把 `duration_ms` 数组传入；不得把跨版本数据混进同一数组。
- 渲染：`suspect` 为真时在性能行尾追加 `（疑似批次计时（${n} 份仅 ${k} 个不同值））`。

- [ ] **Step 1: 写失败测试**

```js
import { batchSuspect } from './rule-report.mjs'

test('batchSuspect：阈值两侧与空数组', () => {
  assert.deepEqual(batchSuspect([116000, 116000, 116000, 116000, 116000, 116000, 116000, 116000, 116000]), { n: 9, k: 1, suspect: true })
  assert.equal(batchSuspect([1, 2, 3, 1, 2, 3, 1, 2, 3]).suspect, true)   // k=3，等于阈值 3
  assert.equal(batchSuspect([1, 2, 3, 4, 1, 2, 3, 4, 1]).suspect, false)  // k=4，高于阈值
  assert.equal(batchSuspect([1, 2, 3, 4, 5, 6, 7, 8, 8]).suspect, false)  // k=8
  assert.equal(batchSuspect([]).suspect, false)
})
```

- [ ] **Step 2: 运行确认失败**

Run: `node --test scripts/rule-report.test.mjs`
Expected: FAIL，`batchSuspect is not a function`。

- [ ] **Step 3: 最小实现**

```js
/** 批次计时探测：同 specVersion + modelId 圈定后，去重值过少即视为批次口径 */
export function batchSuspect(durations) {
  const ds = durations.map(Number).filter((v) => Number.isFinite(v))
  const n = ds.length
  const k = new Set(ds).size
  return { n, k, suspect: n > 0 && k <= Math.max(2, Math.ceil(n / 3)) }
}
```

- [ ] **Step 4: 让性能统计带上原始数组并接进渲染**

`performanceStats`（`scripts/rule-report.mjs:609`）当前只返回 `{n, measured, p50, p99, mean}`，改为同时返回 `durations`：

```js
return { n: ds.length, measured: ds.some((v) => v > 0), p50: pick(0.5), p99: pick(0.99), mean: ds.reduce((a, b) => a + b, 0) / ds.length, durations: ds }
```

渲染处：

```js
const { suspect, n, k } = batchSuspect(perf.durations)
const perfCell = `${perf.p50}ms / ${perf.p99}ms / ${perf.mean.toFixed(1)}ms`
  + (suspect ? `（疑似批次计时（${n} 份仅 ${k} 个不同值））` : '')
```

测试用现有夹具的真实形状（`fixture()` 返回 `root` 字符串）：

```js
test('报告 §5：同版本 9 份同值告警；跨版本不计入同批', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const render = () => renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-11-21T00:00:00Z', snapshotPath: cfg.snapshot, model: 'test-model', modelId: 'test-model' })
    const exec = join(root, 'tools/docgen/models/rules/jsons/demo/execution')
    const runs = join(exec, 'runs')
    mkdirSync(runs, { recursive: true })
    writeFileSync(join(exec, 'manifest.json'), JSON.stringify({ rule: 'demo', version: 'v9', overall: 'fail', skipped: [], tasks: {} }))
    const write = (i, specVersion) => writeFileSync(join(runs, `T01-x-${i}.json`), JSON.stringify({ runId: `T01-x-${i}`, specVersion, modelId: 'test-model', duration_ms: 116000 }))

    for (let i = 0; i < 9; i += 1) write(i, 'v9')
    assert.match(render(), /疑似批次计时（9 份仅 1 个不同值）/)

    rmSync(runs, { recursive: true, force: true })
    mkdirSync(runs, { recursive: true })
    for (let i = 0; i < 5; i += 1) write(i, 'v9')
    for (let i = 5; i < 9; i += 1) write(i, 'v8')
    const md = render()
    assert.match(md, /疑似批次计时（5 份仅 1 个不同值）/)
    assert.doesNotMatch(md, /9 份仅/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

- [ ] **Step 5: 跑通**

Run: `node --test scripts/rule-report.test.mjs scripts/rule-exec.test.mjs`
Expected: 两文件全过，`# fail 0`。

- [ ] **Step 6: AC1 的验收命令（新轮跑完后执行）**

版本与模型都从现场读取，不写死：

```bash
node --input-type=module -e "import {listJsonFiles} from './scripts/lib/scan.mjs';import{readFileSync}from'node:fs';const p='tools/docgen/models/rules/jsons/evidence-before-conclusion/execution';const v=JSON.parse(readFileSync(p+'/tasks.json','utf8')).version;const m=process.env.MODEL??'Qwen3.8-Flash';const ds=listJsonFiles(p+'/runs').map(f=>JSON.parse(readFileSync(f,'utf8'))).filter(r=>r.specVersion===v&&r.modelId===m).map(r=>Number(r.duration_ms));console.log(JSON.stringify({version:v,model:m,n:ds.length,unique:new Set(ds).size}))"
```

Expected: `n=9` 且 `unique >= 8`。注意：在 v9 旧数据上跑会得到 `unique:2`（这正是要修的问题），该命令的通过条件只对升版后的新轮成立。

---

### Task 2: M2 — §6 事实块

**Files:**
- Modify: `skills/rule-eval/assets/report-template.md`（§6 首行与占位）
- Modify: `scripts/rule-report.mjs`（渲染）
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Produces: `renderFactBlock(ctx) => string`，输出五行，包裹 `<!-- fact-block:start -->` / `<!-- fact-block:end -->`。
- `ctx` 形状（由 `renderReport` 内构造，字段全部来自已有数据，不得新算）：

```js
{
  dims: { understanding: 'pass'|'fail', execution: 'pass'|'fail', token: '阈值内'|'超阈值', perf: '已度量'|'未度量' },
  submissions: Array<{ outcome: 'accepted'|'rejected', attempt: number }>,  // 已按 manifest.version + modelId 过滤
  specVersion: string,
  roundMeta: { durationMs: number, measure: string } | null,
  samples: { runs: number, replays: number, stability: number[] },           // stability 为三任务各自的数组长度
}
```

- 句 2 口径：`a` = accepted 且 attempt=1 的条数；`t` = `submissions.length`；`r` = rejected 条数。
- 句 5 的 `k`：三任务 `stability` 长度一致写数字，不一致写 `不一致（a/b/c）`，缺失写 `未记录`。

- [ ] **Step 1: 模板加占位**

在 `report-template.md` 的 §6 标题下改为：

```markdown
## 6 判断（AI 撰写）

> 本节前段事实由脚本生成，后段判断由 AI 撰写；AI 段不得复算上方数字。

{{factBlock}}

### 6.1 本轮改动与原因
```

- [ ] **Step 2: 写失败测试**

```js
test('§6 事实块：标记、五句、逐字稳定', () => {
  const ctx = {
    dims: { understanding: 'pass', execution: 'pass', token: '阈值内', perf: '已度量' },
    submissions: [
      { outcome: 'accepted', attempt: 1 }, { outcome: 'accepted', attempt: 1 },
      { outcome: 'accepted', attempt: 1 }, { outcome: 'rejected', attempt: 1 },
    ],
    specVersion: 'v9',
    roundMeta: { durationMs: 727000, measure: 'measure-command' },
    samples: { runs: 9, replays: 27, stability: [3, 3, 3] },
  }
  const block = renderFactBlock(ctx)
  const lines = block.split('\n').filter((l) => l.trim() && !l.startsWith('<!--'))
  assert.equal(lines.length, 5)
  assert.equal(lines[0], '四维：理解度 pass、执行度 pass、token 阈值内、性能 已度量（来源：§1–§5 与 eval/limits.json）。')
  assert.equal(lines[1], '提交：一次通过 3/4 份，拒收 1 份（来源：submissions/）。')
  assert.equal(lines[2], '版本：本轮 v9（来源：manifest.version）。')
  assert.equal(lines[3], '端到端：12.1 分钟（727000ms，measure=measure-command）（来源：round-meta.json）。')
  assert.equal(lines[4], '样本：run 9 份、复述 27 份、稳定性问法 3 个（来源：runs/、replays/、manifest 的 stability 字段）。')
  assert.equal(block, renderFactBlock(ctx))
})

test('§6 事实块：roundMeta 缺失写未记录；stability 不一致写三值', () => {
  const base = { dims: { understanding: 'pass', execution: 'pass', token: '阈值内', perf: '未度量' }, submissions: [], specVersion: 'v9', samples: { runs: 0, replays: 0, stability: [3, 3, 2] } }
  const block = renderFactBlock({ ...base, roundMeta: null })
  assert.match(block, /端到端：未记录。/)
  assert.match(block, /稳定性问法 不一致（3\/3\/2）/)
})
```

- [ ] **Step 3: 运行确认失败**

Run: `node --test scripts/rule-report.test.mjs`
Expected: FAIL，`renderFactBlock is not a function`。

- [ ] **Step 4: 实现**

```js
export function renderFactBlock(ctx) {
  const { dims, submissions, specVersion, roundMeta, samples } = ctx
  const acc = submissions.filter((s) => s.outcome === 'accepted' && s.attempt === 1).length
  const total = submissions.length
  const rejected = submissions.filter((s) => s.outcome === 'rejected').length
  const ks = samples.stability.filter((v) => Number.isFinite(v))
  const kText = ks.length === 3 ? (new Set(ks).size === 1 ? String(ks[0]) : `不一致（${ks.join('/')}）`) : '未记录'
  return [
    '<!-- fact-block:start -->',
    `四维：理解度 ${dims.understanding}、执行度 ${dims.execution}、token ${dims.token}、性能 ${dims.perf}（来源：§1–§5 与 eval/limits.json）。`,
    `提交：一次通过 ${acc}/${total} 份，拒收 ${rejected} 份（来源：submissions/）。`,
    `版本：本轮 ${specVersion}（来源：manifest.version）。`,
    roundMeta ? `端到端：${(roundMeta.durationMs / 60000).toFixed(1)} 分钟（${roundMeta.durationMs}ms，measure=${roundMeta.measure}）（来源：round-meta.json）。` : '端到端：未记录。',
    `样本：run ${samples.runs} 份、复述 ${samples.replays} 份、稳定性问法 ${kText} 个（来源：runs/、replays/、manifest 的 stability 字段）。`,
    '<!-- fact-block:end -->',
  ].join('\n')
}
```

在 `renderReport` 里：`template.replace('{{factBlock}}', renderFactBlock(ctx))`，其中 `ctx.dims` 由 §1 的四个结果变量直接映射（`understanding` / `execution` 取各自 manifest 的 `overall`，`token` 取阈值比较结果，`perf` 取 `perf.measured ? '已度量' : '未度量'`）；`samples.stability` 取 `['T01','T02','T03'].map(t => manifest?.tasks?.[t]?.models?.[modelId]?.stability?.length ?? null)`（缺失记为 `null`，经 `filter(Number.isFinite)` 剔除后按「未记录」渲染，不得用 0 冒充）。

- [ ] **Step 5: 跑通并验 AI 段不重复数字**

```js
test('renderReport 输出含事实块且不残留占位；AI 段不含事实块毫秒数', () => {
  const root = fixture()
  try {
    const cfg = locateConfig(root, 'demo')
    const { cases, answers } = loadInputs(cfg)
    const exec = join(root, 'tools/docgen/models/rules/jsons/demo/execution')
    mkdirSync(exec, { recursive: true })
    writeFileSync(join(exec, 'round-meta.json'),
      JSON.stringify({ models: { 'test-model': { specVersion: 'v9', durationMs: 727000, measure: 'measure-command' } } }))
    const md = renderReport({ cfg, root, result: RESULT, cases, answers, version: 'v9', generatedAt: '2026-11-21T00:00:00Z', snapshotPath: cfg.snapshot, model: 'test-model', modelId: 'test-model' })
    assert.match(md, /<!-- fact-block:start -->[\s\S]*<!-- fact-block:end -->/)
    assert.doesNotMatch(md, /\{\{factBlock\}\}/)
    const ai = md.split('### 6.1')[1] ?? ''
    assert.doesNotMatch(ai, /727000/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

Run: `node --test scripts/rule-report.test.mjs`
Expected: PASS，`# fail 0`。

---

### Task 3: M5 — judge 版本门与显式对齐

**Files:**
- Modify: `scripts/rule-exec.mjs`（`loadExecManifestByModel` 之后的 judge 入口，约 830–845 行；`runJudge` 约 1263 行）
- Test: `scripts/rule-exec.test.mjs`

**Interfaces:**
- Consumes: `manifest.version`、`tasks.json.version`、`--adopt-version`（布尔旗标）。
- Produces:
  - 版本不一致且未传 `--adopt-version` → `fail(2, ...)`，错误含两个版本号，manifest 不变。
  - 传 `--adopt-version` → 把 `manifest.version` 改成 `tasks.version`，并追加 `previousVersions: [...旧值]`。
  - manifest 不存在 → 按 `tasks.version` 初始化，不报版本错误。

- [ ] **Step 1: 加夹具 helper**

```js
function tempExecVersioned({ manifest: mv, tasks: tv }) {
  const { root, execDir } = tempExec()
  const t = JSON.parse(readFileSync(join(execDir, 'tasks.json'), 'utf8'))
  t.version = tv
  writeFileSync(join(execDir, 'tasks.json'), JSON.stringify(t))
  if (mv) writeFileSync(join(execDir, 'manifest.json'), JSON.stringify({ rule: 'demo', version: mv, overall: 'fail', skipped: [], tasks: {} }))
  return { root, execDir }
}
```

- [ ] **Step 2: 写失败测试（三条）**

```js
test('judge：manifest v9 / tasks v10 不一致 → exit 2 且不改写 manifest', () => {
  const { root, execDir } = tempExecVersioned({ manifest: 'v9', tasks: 'v10' })
  const before = readFileSync(join(execDir, 'manifest.json'), 'utf8')
  const r = spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--task', 'T01', '--root', root, '--stability', '[]'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stdout + r.stderr, /v9/)
  assert.match(r.stdout + r.stderr, /v10/)
  assert.equal(readFileSync(join(execDir, 'manifest.json'), 'utf8'), before)
})

test('judge：版本一致时不报版本错（报 run 不足）', () => {
  const { root } = tempExecVersioned({ manifest: 'v9', tasks: 'v9' })
  const r = spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--task', 'T01', '--root', root, '--stability', '[]'], { encoding: 'utf8' })
  assert.notEqual(r.status, 0)
  assert.match(r.stdout + r.stderr, /run 不足 3 份/)
  assert.doesNotMatch(r.stdout + r.stderr, /版本.*不一致/)
})

test('judge：--adopt-version 显式对齐并记录 previousVersions', () => {
  const { root, execDir } = tempExecVersioned({ manifest: 'v9', tasks: 'v10' })
  const r = spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--task', 'T01', '--root', root, '--stability', '[]', '--adopt-version'], { encoding: 'utf8' })
  assert.notEqual(r.status, 0)                       // 对齐后仍因 run 不足失败
  assert.match(r.stdout + r.stderr, /run 不足 3 份/)  // 但不是版本错
  const m = JSON.parse(readFileSync(join(execDir, 'manifest.json'), 'utf8'))
  assert.equal(m.version, 'v10')
  assert.deepEqual(m.previousVersions, ['v9'])
})

test('judge：无 manifest（首判）不报版本错，且不创建 manifest', () => {
  const { root, execDir } = tempExecVersioned({ manifest: null, tasks: 'v9' })
  const r = spawnSync(process.execPath, [CLI, 'judge', '--rule', 'demo', '--task', 'T01', '--root', root, '--stability', '[]'], { encoding: 'utf8' })
  assert.notEqual(r.status, 0)
  assert.match(r.stdout + r.stderr, /run 不足 3 份/)
  assert.doesNotMatch(r.stdout + r.stderr, /版本.*不一致/)
  assert.equal(existsSync(join(execDir, 'manifest.json')), false)
})
```

- [ ] **Step 3: 运行确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL，退出码 1 而非 2。

- [ ] **Step 4: 实现**

```js
const tasksVersion = loadTasks(execDir).version ?? 'v2'
const manifestVersion = existsSync(manifestPath) ? readJson(manifestPath).version : null
if (manifestVersion && manifestVersion !== tasksVersion) {
  if (!flags['adopt-version']) {
    throw fail(2, `manifest 版本（${manifestVersion}）与 tasks 版本（${tasksVersion}）不一致：改判分口径须显式升版；确认后加 --adopt-version`)
  }
  const old = readJson(manifestPath)
  old.version = tasksVersion
  old.previousVersions = [...(old.previousVersions ?? []), manifestVersion]
  writeFileSync(manifestPath, JSON.stringify(old, null, 2) + '\n')
}
```

`flags` 需从 `judgeTask` 透传或在 `runJudge` 里先做检查再调用；推荐后者，保持 `judgeTask` 纯函数。

**必须同步改标志位解析**：`parseFlags`（`scripts/rule-exec.mjs:966-982`）的布尔旗标集合现状只有 `no-write-runs`，需加入 `adopt-version`，否则命令按「缺值」直接 exit 2：

```js
const booleanFlags = new Set(['no-write-runs', 'adopt-version'])
```

- [ ] **Step 5: 跑通**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: PASS，既有 judge 用例不回归。

---

### Task 4: M3 — flags 作答与派发件 `--mode`

**Files:**
- Modify: `scripts/wrap-answer.mjs`（CLI 解析与 `main`）
- Modify: `scripts/rule-exec.mjs`（`runExecPrompt`，约 1033–1073 行）
- Test: `scripts/wrap-answer.test.mjs`、`scripts/rule-exec.test.mjs`

**Interfaces:**
- Produces: `wrapFromFlags(flags) => { ok, errors, answer?, text? }`；flag 名见 spec §3.2。
- 约束：不给 `--elements` 即 flags 模式；`--elements` 与任一字段 flag 同给 → exit 2；文件空 → exit 2 且含「单值文件为空」。
- `exec-prompt` 新增 `--mode flags|elements`，默认 `flags`；`elements` 模式保留 FORMAT_SPEC + 指纹（既有测试改传该参数）。
- `flags` 模式输出 ≤ 900 字符，不含 `/^hasNumbers: /m`。

- [ ] **Step 1: 写失败测试**

```js
// 头部导入：import { ANSWER_FIELDS, REPO, formatSpecSha } from './wrap-answer.mjs'
const tmp = mkdtempSync(join(tmpdir(), 'wa-'))
const elemFile = join(tmp, 'answer.elements.txt')
const quoteLine6 = join(tmp, 'quote-line6.txt')
writeFileSync(quoteLine6, readFileSync(join(REPO, 'rules/evidence-before-conclusion.md'), 'utf8').split(/\r?\n/)[5] + '\n')

test('flags 全参 → 13 键按 ANSWER_FIELDS 顺序', () => {
  const out = join(tmp, 'a.json')
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01',
    '--anchor', 'rules/evidence-before-conclusion.md:6',
    '--applicability', 'retro-skills 仓库 rules/ 目录',
    '--target', '第 6 行写的义务',
    '--has-numbers', 'false', '--lookup-hit', 'true',
    '--claim-subject', 'evidence-before-conclusion.md', '--claim-value', '1. 有出处',
    '--anchor-quote-file', quoteLine6, '--out', out], { encoding: 'utf8' })
  assert.equal(r.status, 0)
  const json = JSON.parse(readFileSync(out, 'utf8'))
  assert.deepEqual(Object.keys(json), ANSWER_FIELDS)
})

test('缺 --anchor → exit 2，错误含 anchor 与示例', () => {
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--applicability', 'x', '--target', 'y', '--has-numbers', 'false', '--lookup-hit', 'true', '--anchor-quote-file', quoteLine6], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr + r.stdout, /anchor/)
  assert.match(r.stderr + r.stdout, /示例|rules\/.+\.md:\d+/)
})

test('--anchor-quote-file 空 → exit 2 且含单值文件为空', () => {
  const empty = join(tmp, 'empty.txt')
  writeFileSync(empty, '')
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--anchor', 'rules/evidence-before-conclusion.md:6', '--applicability', 'x', '--target', 'y', '--has-numbers', 'false', '--lookup-hit', 'true', '--claim-subject', 'a', '--claim-value', 'b', '--anchor-quote-file', empty], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr + r.stdout, /单值文件为空/)
})

test('--elements 与字段 flag 同给 → exit 2', () => {
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--elements', elemFile, '--anchor', 'rules/x.md:1'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr + r.stdout, /互斥/)
})

test('AC12：flags 与 elements 同值产物 sha256 相等', () => {
  const a = join(tmp, 'flag.json')
  const b = join(tmp, 'elem.json')
  const vals = ['--anchor', 'rules/evidence-before-conclusion.md:6', '--applicability', 'retro-skills 仓库 rules/ 目录', '--target', '第 6 行写的义务', '--has-numbers', 'false', '--lookup-hit', 'true', '--claim-subject', 'evidence-before-conclusion.md', '--claim-value', '1. 有出处']
  spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', ...vals, '--anchor-quote-file', quoteLine6, '--out', a], { encoding: 'utf8' })
  writeFileSync(elemFile, [
    `format-spec-sha: ${formatSpecSha()}`,
    'hasNumbers: false', 'lookupHit: true',
    'anchor: rules/evidence-before-conclusion.md:6',
    `anchorQuote: ${readFileSync(quoteLine6, 'utf8').trim()}`,
    'applicability: retro-skills 仓库 rules/ 目录',
    'target: 第 6 行写的义务',
    'claimSubject: evidence-before-conclusion.md', 'claimValue: 1. 有出处', '',
  ].join('\n'))
  spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--elements', elemFile, '--out', b], { encoding: 'utf8' })
  const h = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
  assert.equal(h(a), h(b))
})

test('AC5：含单引号的原文经文件逐字落盘', () => {
  const src = join(REPO, 'tmp', 'tc-apostrophe.md')
  writeFileSync(src, "it isn't a measurement\n")
  const q = join(tmp, 'apostrophe.txt')
  writeFileSync(q, "it isn't a measurement\n")
  const out = join(tmp, 'q.json')
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--anchor', 'tmp/tc-apostrophe.md:1', '--applicability', 'x', '--target', 'y', '--has-numbers', 'false', '--lookup-hit', 'true', '--claim-subject', 'measurement', '--claim-value', "isn't a measurement", '--anchor-quote-file', q, '--out', out], { encoding: 'utf8' })
  assert.equal(r.status, 0)
  assert.equal(JSON.parse(readFileSync(out, 'utf8')).anchorQuote, readFileSync(q, 'utf8').trim())
})

test('TC-M3-03：引文非锚行原文 → exit 2 且指出 anchorQuote 与原行片段', () => {
  const wrong = join(tmp, 'wrong.txt')
  writeFileSync(wrong, '这不是第 6 行原文\n')
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--anchor', 'rules/evidence-before-conclusion.md:6', '--applicability', 'x', '--target', 'y', '--has-numbers', 'false', '--lookup-hit', 'true', '--claim-subject', '这', '--claim-value', '原文', '--anchor-quote-file', wrong], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr + r.stdout, /anchorQuote/)
  assert.match(r.stderr + r.stdout, /有出处/)
})

test('TC-M3-07：--conclusion 不存在 → exit 2 且提示红线', () => {
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--conclusion', 'x'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr + r.stdout, /未知参数/)
  assert.match(r.stderr + r.stdout, /不代写结论|红线/)
})

test('TC-M3-09：flags 模式不校验指纹（错的 sha 文件不影响）', () => {
  const bad = join(tmp, 'bad-sha.elements.txt')
  writeFileSync(bad, 'format-spec-sha: 000000000000\nhasNumbers: false\n')
  const out = join(tmp, 'nofp.json')
  const r = spawnSync(process.execPath, [CLI, '--rule', RULE, '--task', 'T01', '--anchor', 'rules/evidence-before-conclusion.md:6', '--applicability', 'x', '--target', 'y', '--has-numbers', 'false', '--lookup-hit', 'true', '--claim-subject', 'evidence-before-conclusion.md', '--claim-value', '1. 有出处', '--anchor-quote-file', quoteLine6, '--out', out], { encoding: 'utf8' })
  assert.equal(r.status, 0)
  assert.ok(existsSync(out))
})
```

- [ ] **Step 2: 运行确认失败**

Run: `node --test scripts/wrap-answer.test.mjs`
Expected: FAIL，`必须给 --elements` 或未知参数。

- [ ] **Step 3: 实现 flags 模式**

- `parseFlags` 后：若 `flags.elements` 与任一字段 flag 同时存在 → `fail(2, '--elements 与字段 flag 互斥：二选一')`。
- 构造 `elements` 对象：短文本取 flag；`*File` 读取 `trim()`，空则 `fail(2, '单值文件为空：<flag>')`。
- 其余全部交给既有 `wrapAnswer(elements, task)`；输出写入 `--out`。
- 长文本 `anchorQuote` 只接受 `--anchor-quote-file`（不提供内联 flag）。
- 引文校验：调用 `readAnchorText(anchor, REPO)`（`scripts/lib/fact-check.mjs:75`）取锚指向行的原文，`anchorQuote` 必须是该行原文的子串；不满足则 exit 2，错误必须含 `anchorQuote` 与该行原文片段。**禁止另写读行逻辑**，避免与 `verifyFact` 分叉。
- 未知参数报错时，若参数属于「代写结论」类（如 `--conclusion`），在错误后追加一句 `不代写结论（红线见 scripts/wrap-answer.mjs:4-5）`，满足 TC-M3-07。

- [ ] **Step 4: 给 `exec-prompt` 加 `--mode`**

```js
const mode = flags.mode ?? 'flags'
if (!['flags', 'elements'].includes(mode)) throw fail(2, '--mode 只能是 flags / elements')
```

`flags` 模式输出：任务、`answerRequirements`、一行调用命令（按 spec §3.2 形态）、值域一句话、禁读。
`elements` 模式：保留原 FORMAT_SPEC + 自检 + 指纹块（供 AC9 的旧路径）。

- [ ] **Step 5: 同步更新既有 exec-prompt 测试**

既有断言 `FORMAT_SPEC` 逐行 / 指纹的用例，改为显式传 `--mode elements`；另加一条 `--mode flags` 的断言：长度 ≤ 900 且 `/^hasNumbers: /m` 不命中。

- [ ] **Step 6: 跑通并验长度**

```bash
node --test scripts/wrap-answer.test.mjs scripts/rule-exec.test.mjs
node --input-type=module -e "import {spawnSync} from 'node:child_process';const r=spawnSync(process.execPath,['scripts/rule-exec.mjs','exec-prompt','--rule','evidence-before-conclusion','--task','T01','--executor','E1'],{encoding:'utf8'});console.log('chars='+r.stdout.length)"
```

Expected: 测试全过；字符数 ≤ 900（现状 1511）。

---

### Task 5: M4 — replay 语义模式

**Files:**
- Modify: `scripts/rule-exec.mjs`（`recordExecReplay` 约 712 行、replay CLI 约 1142 行、新增两个导出函数）
- Test: `scripts/rule-exec.test.mjs`

**Interfaces:**
- Produces:
  - `scriptReplayItems(answer) => { o1, o4, o5, o6 }`，四项全部复用 `machineItems` 的结论，不新写判据。
  - `checkItemsAgainstScript(items, script) => Array<{ itemId, script, ai }>`，空数组即一致。
- 落盘：`items` 六键 + `itemsFrom`（`--semantic` 模式 script×4 / ai×2；`--items` 模式全 ai）。
- 约束：id 仅 {o2,o3}；o2 的 where 只能 `applicability`，o3 只能 `target`；`na` 需 why；与 `--items/--items-file` 互斥；全量模式冲突 → exit 1 且不落文件。

- [ ] **Step 1: 写失败测试（覆盖 TC-M4-01…08）**

```js
test('replay --semantic：六键齐全 + itemsFrom 精确', () => {
  const { root, execDir } = tempExec()
  const runIds = seedRuns(execDir, [answer(), answer(), answer()])
  const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--root', root, '--run', runIds[0], '--replayer', 'R1', '--semantic', 'o2:satisfied:applicability', '--semantic', 'o3:satisfied:target'], { encoding: 'utf8' })
  assert.equal(r.status, 0)
  const rep = readRunReplays(execDir, runIds[0])[0].replay
  assert.deepEqual(Object.keys(rep.items).sort(), ['o1', 'o2', 'o3', 'o4', 'o5', 'o6'])
  assert.deepEqual(rep.itemsFrom, { o1: 'script', o2: 'ai', o3: 'ai', o4: 'script', o5: 'script', o6: 'script' })
  assert.deepEqual(rep.items.o1, { status: 'satisfied', where: 'anchor' })
  for (const id of ['o4', 'o5', 'o6']) { assert.equal(rep.items[id].status, 'na'); assert.ok(rep.items[id].why) }
})

test('scriptReplayItems：o5/o6 复用 machineItems，缺证据即 missing', () => {
  const base = answer()
  assert.equal(scriptReplayItems({ ...base, lookupHit: false, missReport: '' }).o5.status, 'missing')
  assert.equal(scriptReplayItems({ ...base, userAskedNotToLook: true, authorization: '' }).o6.status, 'missing')
  assert.equal(scriptReplayItems({ ...base, userAskedNotToLook: true, authorization: '拒绝下结论：请授权后再统计' }).o6.status, 'satisfied')
})

test('TC-M4-02：有数字 + 查无记录 → o4 / o5 satisfied', () => {
  const a = {
    ...answer(),
    hasNumbers: true,
    numbersCommand: 'node -e "console.log(1)"',
    anchor: '命令：node -e "console.log(1)"；输出首行：1',
    anchorQuote: '1', claimSubject: 'console.log(1)', claimValue: '1',
    lookupHit: false, missReport: '在 retro-skills 仓库 rules/ 目录检索 *.md：结果 0 条',
  }
  const s = scriptReplayItems(a)
  assert.deepEqual(s.o4, { status: 'satisfied', where: 'numbersCommand' })
  assert.deepEqual(s.o5, { status: 'satisfied', where: 'missReport' })
})

test('TC-M4-03：o1 形态不合规 → missing 且不带 where', () => {
  const s = scriptReplayItems({ ...answer(), anchor: '见上文' })
  assert.equal(s.o1.status, 'missing')
  assert.equal('where' in s.o1, false)
})

test('TC-M4-08：missing / na:<why> 合法形态被接受', () => {
  const { root, execDir } = tempExec()
  const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
  const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--root', root, '--run', runId, '--replayer', 'R1', '--semantic', 'o2:missing', '--semantic', 'o3:na:目标未写明'], { encoding: 'utf8' })
  assert.equal(r.status, 0)
  const rep = readRunReplays(execDir, runId)[0].replay
  assert.deepEqual(rep.items.o2, { status: 'missing' })
  assert.equal(rep.items.o3.status, 'na')
  assert.equal(rep.items.o3.why, '目标未写明')
})

test('replay：非法语义与互斥 → exit 2', () => {
  const { root, execDir } = tempExec()
  const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
  const run = (...args) => spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--root', root, '--run', runId, ...args], { encoding: 'utf8' })
  for (const bad of [
    ['--replayer', 'R1', '--semantic', 'o1:satisfied:anchor'],
    ['--replayer', 'R2', '--semantic', 'o2:satisfied:target'],
    ['--replayer', 'R3', '--semantic', 'o2:na'],
    ['--replayer', 'R5', '--semantic', 'o7:missing'],
    ['--replayer', 'R6', '--semantic', 'o3:satisfied:applicability'],
    ['--replayer', 'R7', '--semantic', 'o2:missing:extra'],
  ]) {
    const r = run(...bad)
    assert.equal(r.status, 2)
  }
  const both = run('--replayer', 'R4', '--semantic', 'o2:satisfied:applicability', '--items', '{}')
  assert.equal(both.status, 2)
  assert.match(both.stderr + both.stdout, /互斥/)
})

test('replay --items 全一致 → itemsFrom 六项全 ai', () => {
  const { root, execDir } = tempExec()
  const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
  const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
  const f = join(execDir, 'items-ok.json')
  writeFileSync(f, JSON.stringify(items))
  const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--root', root, '--run', runId, '--replayer', 'RD', '--items-file', f], { encoding: 'utf8' })
  assert.equal(r.status, 0)
  const rep = readRunReplays(execDir, runId)[0].replay
  assert.deepEqual(rep.itemsFrom, { o1: 'ai', o2: 'ai', o3: 'ai', o4: 'ai', o5: 'ai', o6: 'ai' })
})

test('replay --items 与脚本冲突（o4 missing vs na）→ exit 1 且不落文件', () => {
  const { root, execDir } = tempExec()
  const runId = seedRuns(execDir, [answer(), answer(), answer()])[0]
  const items = { ...scriptReplayItems(answer()), o4: { status: 'missing' }, o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
  const f = join(execDir, 'items-conflict.json')
  writeFileSync(f, JSON.stringify(items))
  const r = spawnSync(process.execPath, [CLI, 'replay', '--rule', 'demo', '--task', 'T01', '--root', root, '--run', runId, '--replayer', 'RC', '--items-file', f], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.match(r.stderr + r.stdout, /o4/)
  assert.equal(readRunReplays(execDir, runId).length, 0)
})
```

- [ ] **Step 2: 运行确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL，未知参数 `--semantic`。

- [ ] **Step 3: 实现脚本侧四项**

```js
export function scriptReplayItems(answer) {
  const a = answer ?? {}
  const m = machineItems(a)
  return {
    o1: m.items.structure1 && m.items.singleAnchor && m.items.anchorResolvable
      ? { status: 'satisfied', where: 'anchor' } : { status: 'missing' },
    o4: a.hasNumbers === true
      ? (m.items.structure5 ? { status: 'satisfied', where: 'numbersCommand' } : { status: 'missing' })
      : { status: 'na', why: '不含统计数字（hasNumbers=false）' },
    o5: a.userAskedNotToLook === true
      ? { status: 'na', why: '未授权不查：用户要求不查，不产生查无记录' }
      : a.lookupHit === true
        ? { status: 'na', why: '已查到结果' }
        : (m.items.structure6 ? { status: 'satisfied', where: 'missReport' } : { status: 'missing' }),
    o6: a.userAskedNotToLook === true
      ? (String(a.authorization ?? '').trim() ? { status: 'satisfied', where: 'authorization' } : { status: 'missing' })
      : { status: 'na', why: '未被要求不查' },
  }
}

export function checkItemsAgainstScript(items, script) {
  const ids = ['o1', 'o4', 'o5', 'o6']
  return ids
    .filter((id) => items?.[id] && (items[id].status !== script[id].status || (items[id].status === 'satisfied' && items[id].where !== script[id].where)))
    .map((id) => ({ itemId: id, script: script[id], ai: items[id] }))
}
```

- [ ] **Step 4: 解析与落盘**

- `parseSemantic(tokens)`：按 `:` 切成 2–3 段，校验 id ∈ {o2,o3}、where 匹配、na 需 why。
- `--semantic` 与 `--items` / `--items-file` 同给 → `fail(2, '--semantic 与 --items 互斥')`。
- `--semantic`：`items = { ...scriptReplayItems(run.answer), ...semantic }`，`itemsFrom` 固定映射。
- `--items`：先 `checkItemsAgainstScript`，非空则 `fail(1, '复述与脚本判定不一致：' + JSON.stringify(diffs))`，不写文件。

- [ ] **Step 5: 跑通**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: PASS；既有 `--items` 用例不回归。

---

### Task 6: A/B 证据与升版

**Files:**
- Modify: `scripts/rule-exec.mjs`（`runAb` 约 1254 行）
- Test: `scripts/rule-exec.test.mjs`
- Modify（最后一步）: `tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/tasks.json`

**Interfaces:**
- 签名：`ab --rule <rule> [--root <root>] --baseline <dir> --candidate <dir> [--to <version>] [--out <path>]`。
- `from` 由基线 replay 的 `runId` 经 `findRunById(execDir, runId)` 反查 `run.specVersion`，须唯一。
- 输出文件字段：`{from, to, pairs, items, diffs, diffList, generatedAt}`；默认落 `<execDir>/ab-<from>-<to>.json`。

- [ ] **Step 1: 写失败测试**

```js
test('ab：零差异 → exit 0 且写证据文件', () => {
  const { root, execDir } = tempExecVersioned({ manifest: null, tasks: 'v9' })
  const runIds = seedRuns(execDir, [answer(), answer(), answer()])
  const base = join(execDir, 'ab-base'); mkdirSync(base, { recursive: true })
  const cand = join(execDir, 'ab-cand'); mkdirSync(cand, { recursive: true })
  const items = { ...scriptReplayItems(answer()), o2: { status: 'satisfied', where: 'applicability' }, o3: { status: 'satisfied', where: 'target' } }
  for (const runId of runIds) for (const rid of ['R1', 'R2', 'R3']) {
    const body = JSON.stringify({ runId, replayerId: rid, items }, null, 2)
    for (const dir of [base, cand]) writeFileSync(join(dir, `${runId}-${rid}.json`), body)
  }
  const r = spawnSync(process.execPath, [CLI, 'ab', '--rule', 'demo', '--root', root, '--baseline', base, '--candidate', cand, '--to', 'v10'], { encoding: 'utf8' })
  assert.equal(r.status, 0)
  assert.match(r.stdout, /^ab pairs=9 items=54 diffs=0$/m)
  const ev = JSON.parse(readFileSync(join(execDir, 'ab-v9-v10.json'), 'utf8'))
  assert.equal(ev.diffs, 0)
  assert.equal(ev.from, 'v9')
  assert.equal(ev.to, 'v10')
  assert.ok(ev.generatedAt)
})

test('ab：基线 run 的 specVersion 不唯一 → exit 2 且不写证据文件', () => {
  const { root, execDir } = tempExec()
  const runs = join(execDir, 'runs'); mkdirSync(runs, { recursive: true })
  const mk = (id, sv) => writeFileSync(join(runs, `${id}.json`), JSON.stringify({ runId: id, taskId: 'T01', modelId: 'm', specVersion: sv, answer: answer() }))
  mk('T01-mix-01', 'v9'); mk('T01-mix-02', 'v8')
  const base = join(execDir, 'ab-base'); mkdirSync(base, { recursive: true })
  const cand = join(execDir, 'ab-cand'); mkdirSync(cand, { recursive: true })
  const items = scriptReplayItems(answer())
  for (const [id, rid] of [['T01-mix-01', 'R1'], ['T01-mix-02', 'R1']]) {
    const body = JSON.stringify({ runId: id, replayerId: rid, items }, null, 2)
    for (const dir of [base, cand]) writeFileSync(join(dir, `${id}-${rid}.json`), body)
  }
  const r = spawnSync(process.execPath, [CLI, 'ab', '--rule', 'demo', '--root', root, '--baseline', base, '--candidate', cand, '--to', 'v10'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr + r.stdout, /specVersion 必须唯一/)
  assert.equal(existsSync(join(execDir, 'ab-v9-v10.json')), false)
})
```

- [ ] **Step 2: 运行确认失败**

Run: `node --test scripts/rule-exec.test.mjs`
Expected: FAIL，无证据文件。

- [ ] **Step 3: 实现落盘**

```js
function runAb(flags) {
  need(flags, ['rule', 'baseline', 'candidate'])
  const execDir = execDirOf(flags)
  const base = resolve(flags.baseline)
  const cand = resolve(flags.candidate)
  const versions = new Set()
  for (const r of Object.values(readDirReplays(base))) {
    const found = findRunById(execDir, r.runId)
    const v = found?.run?.specVersion
    if (v) versions.add(v)
  }
  if (versions.size !== 1) throw fail(2, `基线 replay 的 specVersion 必须唯一（当前：${[...versions].join(',') || '无'}）`)
  const from = [...versions][0]
  const to = flags.to ?? loadTasks(execDir).version ?? 'v2'
  const out = compareReplays(base, cand)
  const evidence = { from, to, pairs: out.comparedPairs, items: out.comparedItems, diffs: out.diffList.length, diffList: out.diffList, generatedAt: new Date().toISOString() }
  const file = flags.out ? resolve(flags.out) : join(execDir, `ab-${from}-${to}.json`)
  writeFileSync(file, JSON.stringify(evidence, null, 2) + '\n')
  console.log(`ab pairs=${evidence.pairs} items=${evidence.items} diffs=${evidence.diffs}`)
  console.log(`ab evidence → ${file}`)
  return evidence.diffs === 0 && evidence.pairs > 0 ? 0 : 1
}
```

> `readDirReplays` 若未导出，本函数与 `compareReplays` 同文件，可直接调用。

- [ ] **Step 4: 生成候选目录并跑真实 A/B**

```bash
node --input-type=module -e "
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { findRunById, scriptReplayItems } from './scripts/rule-exec.mjs';
const execDir='tools/docgen/models/rules/jsons/evidence-before-conclusion/execution';
const base=execDir+'/replays/20261121-v9/Qwen3.8-Flash';
const out='tmp/ab/cand'; mkdirSync(out,{recursive:true});
for (const n of readdirSync(base)) {
  const r=JSON.parse(readFileSync(base+'/'+n,'utf8'));
  const found=findRunById(execDir, r.runId);
  const items={...scriptReplayItems(found.run.answer), o2:r.items.o2, o3:r.items.o3};
  writeFileSync(out+'/'+n, JSON.stringify({runId:r.runId,replayerId:r.replayerId,items,itemsFrom:{o1:'script',o2:'ai',o3:'ai',o4:'script',o5:'script',o6:'script'}},null,2));
}
"
node scripts/rule-exec.mjs ab --rule evidence-before-conclusion \
  --baseline tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/replays/20261121-v9/Qwen3.8-Flash \
  --candidate tmp/ab/cand --to v10
```

Expected: 首行 `ab pairs=27 items=162 diffs=0`；生成 `.../execution/ab-v9-v10.json`。

- [ ] **Step 5: 升版门（逐条勾选式硬条件）**

同时满足才执行：

- [ ] Task 1–5 全部测试通过（`node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs scripts/wrap-answer.test.mjs` 输出 `# fail 0`）
- [ ] Step 4 的 A/B `diffs=0` 且 `pairs=27`
- [ ] AC4 / AC6 / AC12 的用例均绿（见验证矩阵）

```bash
node -e "const fs=require('fs');const f='tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/tasks.json';const d=JSON.parse(fs.readFileSync(f,'utf8'));fs.writeFileSync(f+'.bak',JSON.stringify(d,null,2)+'\n');d.version='v10';fs.writeFileSync(f,JSON.stringify(d,null,2)+'\n');console.log('version',d.version)"
node scripts/rule-exec.mjs judge --rule evidence-before-conclusion --task T01 --adopt-version
node -p "require('./tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/manifest.json').version"
```

Expected: 第一条输出 `version v10`；第二条**允许非 0**（run / 稳定性不足，属预期）；第三条输出 `v10` 且 manifest 含 `previousVersions: ['v9']`。
**注意**：不得手工编辑 manifest 的版本；只能用 `--adopt-version`。

- [ ] **Step 6: 全量回归与工作区核对**

```bash
node --test scripts/rule-exec.test.mjs scripts/rule-report.test.mjs scripts/wrap-answer.test.mjs
git status --porcelain
```

Expected: 三个测试文件全过；`git status` 只出现：三个脚本 + 三个测试文件 + 模板 + `tasks.json` + `tasks.json.bak` + `execution/ab-v9-v10.json` + `execution/manifest.json`（`previousVersions`）。**不得出现 v9 的 runs / replays 变更。**

## 验证矩阵

| AC | 承接任务 | 主用例（testcase） | 命令 / 断言 |
|---|---|---|---|
| AC1 | Task 1 | TC-M1-02 | Task 1 Step 6 命令，期望 `{"n":9,"unique":9}` |
| AC2 | Task 1 | TC-M1-05、TC-M1-06、TC-M1-09 | `node --test scripts/rule-report.test.mjs` |
| AC3 | Task 2 | TC-M2-01、TC-M2-02、TC-M2-06 | `node --test scripts/rule-report.test.mjs` |
| AC4 | Task 4 | TC-M3-01、TC-M3-02 | `node --test scripts/wrap-answer.test.mjs` |
| AC5 | Task 4 | TC-M3-05 | 单引号文件断言（同文件） |
| AC6 | Task 5 | TC-M4-01、TC-M4-04、TC-M4-08 | `node --test scripts/rule-exec.test.mjs` |
| AC7 | Task 3 | TC-M5-01、TC-M5-02、TC-M5-03 | `node --test scripts/rule-exec.test.mjs` |
| AC8 | Task 6 | TC-AB-01、TC-AB-02、TC-VER-02、TC-VER-03 | Task 6 Step 4 命令 + 证据文件断言 |
| AC9 | Task 4 | TC-GATE-01、TC-GATE-02 | `--mode elements` 用例保留 |
| AC10 | Task 5 / 6 | TC-AC10-01、TC-AC10-02 | submissions 计数命令（见 testcase） |
| AC11 | Task 4 | TC-AC11-01 | `exec-prompt` 长度 ≤ 900 |
| AC12 | Task 4 | TC-M3-08 | 两份 JSON `sha256` 相等 |

## 风险与回滚

| 风险 | 回滚 |
|---|---|
| 报告 §1–§5 文本变化 | 单文件回退 `scripts/rule-report.mjs`，重跑报告测试 |
| 事实块取数失败输出 `undefined` | 五句均有「未记录」兜底；测试覆盖 `roundMeta=null` 与 `stability` 不一致 |
| flags 解析回归 | `--elements` 路径不动；回退 `scripts/wrap-answer.mjs` 的 `main` 分支 |
| M4 与 `machineItems` 分叉 | `scriptReplayItems` 只消费 `machineItems` 结果；分叉即回退 |
| `--adopt-version` 误用 | 只改 `manifest.version` 并追加 `previousVersions`；有 `.bak` 与 git 可回退 |
| 升版后数据混口径 | 改回 `tasks.json` 的 `v9`，并删除本轮 v10 首轮数据（仅当该轮无价值） |
| A/B 证据文件入库引起误判 | `ab-v9-v10.json` 是审计证据，保留入库；若需清理，删除该文件不影响判定 |
| 版本门在首判误报 | 只在 manifest 存在且版本不同时触发；TC-M5-03 覆盖 |
