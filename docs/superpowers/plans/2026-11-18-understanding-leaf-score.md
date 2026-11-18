# 理解度计分（过叶 / 适用叶）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让理解度从「逐题 pass 计数」升级为 spec §1 定义的「过叶数 / 适用叶数 × 100%」，并落盘到 `understanding/manifest.json`、展示在四维报告。

**Architecture:** 新增一个纯函数 `scoreUnderstanding(manifest, questions, leaves)`（单源在 `rule-run.mjs`），由 `judgeQuestion` 在写 manifest 时调用并落 `manifest.understandingScore`；`rule-report.mjs` 消费该字段（老 manifest 就地派生）。不改任何判定语义、不改 `questions.json` / `leaves.json` 结构。

**Tech Stack:** Node.js ≥22 ESM、`node --test`、现有 `rule-run.mjs` / `rule-report.mjs` / `check-all.mjs`。

**Spec:** `docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md` §1（理解度定义）；`skills/rule-eval/SKILL.md` 判定口径。

## Global Constraints

- 理解度 = 过叶数 / 适用叶数 × 100%；分母 = `leaves.json` 的判据叶子（当前 17 个）；叶过 ⇔ 覆盖该叶的**每道适用题**都 `pass`。
- 3 份作答必须来自独立上下文；同一上下文跑 3 次不算 3/3。
- 机制件是前置门，不进分数：签核有效、零追问门、attempts 预算内；`out-of-spec` / `skipped` / 机制阻塞题不参与叶子判定。
- 报告数据段只由脚本生成，AI 不手抄数字。
- 不追溯、不改判据：老 manifest 无 `understandingScore` 时报告就地派生，不改写历史文件。
- 不改四维名称（`理解力 → 理解度` 的改名不在本计划范围）。

## 计分口径（本方案默认值，实施前须用户确认）

| 题状态（manifest.questions[id].status） | 对该叶的贡献 |
|---|---|
| `pass` | 该题通过 |
| `failed` / `key-disputed` | 该题不通过 → 叶不过 |
| `out-of-spec` / `blocked-gate` / `blocked-model` / `未校准` / `stale`，或题在 `manifest.skipped` 中 | 该题不适用（机制侧/无规格） |
| 缺该题条目（从未判定） | 该题未判定 |

叶子状态合成（按序）：
1. 任一适用题不通过 → 叶 `fail`
2. 否则任一所覆盖题未判定 → 叶 `unknown`
3. 否则任一适用题通过 → 叶 `pass`
4. 否则（全部不适用）→ 叶 `na`

汇总：`applicable = passed + failed`；`rate = applicable ? passed / applicable : null`；`na` 与 `unknown` 单列计数，不稀释分母（未知证据不当作通过）。整份 0 个适用叶 → `rate = null`（报告写「未判定」）。

## File Structure

| 文件 | 责任 | 动作 |
|---|---|---|
| `scripts/rule-run.mjs` | 理解力录入/判定；新增纯函数 `scoreUnderstanding` 与 `UNDERSTANDING_LEAF_STATES`、`MECHANISM_QUESTION_STATES` | Modify |
| `scripts/rule-run.test.mjs` | 叶子计分单测 + judge 落盘断言 | Modify |
| `scripts/rule-report.mjs` | §1 理解度行、§3 叶子得分表；老 manifest 就地派生 | Modify |
| `scripts/rule-report.test.mjs` | 报告渲染断言 | Modify |
| `docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md` | §7 待办标已落地 | Modify |
| `skills/rule-eval/SKILL.md` | 四维表「理解力」通过条件补 100% 口径 | Modify |

---

### Task 1: `scoreUnderstanding` 纯函数

**Files:**
- Modify: `scripts/rule-run.mjs`（在 `computeStatus` 之后、`buildNodes` 之前插入）
- Test: `scripts/rule-run.test.mjs`

**Interfaces:**
- Consumes: `manifest`（含 `questions` / `skipped`）、`questions`（`questions.json` 文档）、`leaves`（`leaves.json` 文档）。
- Produces:
  ```js
  scoreUnderstanding(manifest, questions, leaves) => {
    leaves: { [leafId]: { state: 'pass'|'fail'|'na'|'unknown', questionIds: string[], failingIds: string[], pendingIds: string[] } },
    passed: number, failed: number, na: number, unknown: number,
    applicable: number,          // passed + failed
    rate: number|null            // applicable === 0 ? null : passed/applicable（4 位小数）
  }
  ```

- [x] **Step 1: Write the failing test**

在 `scripts/rule-run.test.mjs` 追加：

```js
test('理解度计分：叶过 ⇔ 覆盖该叶的每道适用题都 pass；na/unknown 不稀释分母', () => {
  const leaves = { leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }, { leafId: 'L-C' }, { leafId: 'L-D' }] }
  const questions = {
    cases: [
      { id: 'Q1', covers: ['L-A'] },
      { id: 'Q2', covers: ['L-B'] },
      { id: 'Q3', covers: ['L-B'] },
      { id: 'Q4', covers: ['L-C'] },
      { id: 'Q5', covers: ['L-D'] },
      { id: 'Q6', covers: ['L-A'] },
    ],
  }
  const manifest = {
    skipped: ['Q6'],
    questions: {
      Q1: { status: 'pass' },
      Q2: { status: 'pass' },
      Q3: { status: 'failed' },
      Q4: { status: 'out-of-spec' },
      Q5: { status: 'blocked-gate' },
    },
  }
  const s = scoreUnderstanding(manifest, questions, leaves)
  assert.equal(s.leaves['L-A'].state, 'pass', 'Q6 被 skipped，不影响叶 A')
  assert.equal(s.leaves['L-B'].state, 'fail', '一叶两题，任一 failed 即不过')
  assert.deepEqual(s.leaves['L-B'].failingIds, ['Q3'])
  assert.equal(s.leaves['L-C'].state, 'na', 'out-of-spec 题不参与')
  assert.equal(s.leaves['L-D'].state, 'na', '机制阻塞题不参与 → 叶无适用题')
  assert.deepEqual([s.passed, s.failed, s.na, s.unknown, s.applicable], [1, 1, 2, 0, 2])
  assert.equal(s.rate, 0.5)
})

test('理解度计分：缺题条目 = 叶未判定；全无适用叶 → rate null', () => {
  const leaves = { leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] }
  const questions = { cases: [{ id: 'Q1', covers: ['L-A'] }, { id: 'Q2', covers: ['L-B'] }] }
  const partial = scoreUnderstanding({ questions: { Q1: { status: 'pass' } } }, questions, leaves)
  assert.equal(partial.leaves['L-A'].state, 'pass')
  assert.equal(partial.leaves['L-B'].state, 'unknown')
  assert.deepEqual([partial.passed, partial.failed, partial.na, partial.unknown, partial.applicable], [1, 0, 0, 1, 1])
  assert.equal(partial.rate, 1, 'unknown 叶不进分母，但单独计数')

  const none = scoreUnderstanding({ skipped: ['Q1', 'Q2'], questions: {} }, questions, leaves)
  assert.equal(none.rate, null)
  assert.equal(none.na, 2)
})
```

- [x] **Step 2: Run test to verify it fails**

Run: `node --test scripts/rule-run.test.mjs`
Expected: FAIL，`scoreUnderstanding is not defined`（或 import 报错）。

- [x] **Step 3: Write minimal implementation**

`scripts/rule-run.test.mjs` 顶部 import 追加 `scoreUnderstanding`。`scripts/rule-run.mjs` 增加：

```js
/** 理解度叶子状态（spec §1）：过 / 不过 / 不适用 / 未判定 */
export const UNDERSTANDING_LEAF_STATES = ['pass', 'fail', 'na', 'unknown']
/** 机制侧/无规格状态：题不参与叶子判定（前置门不进分数） */
export const MECHANISM_QUESTION_STATES = new Set(['blocked-gate', 'blocked-model', '未校准', 'stale', 'out-of-spec'])
/** 考生侧失败状态：题所在叶判不过 */
const FAILED_QUESTION_STATES = new Set(['failed', 'key-disputed'])

/**
 * 理解度 = 过叶数 / 适用叶数（spec §1）。
 * 叶过 ⇔ 覆盖该叶的每道适用题都 pass；一叶多题需全过。
 * na（out-of-spec / skipped / 机制阻塞）与 unknown（从未判定）不稀释分母，但单独计数。
 */
export function scoreUnderstanding(manifest, questions, leaves) {
  const statusOf = (id) => manifest?.questions?.[id]?.status
  const skipped = new Set(manifest?.skipped ?? [])
  const coversByLeaf = new Map((leaves?.leaves ?? []).map((l) => [l.leafId, []]))
  for (const c of questions?.cases ?? []) {
    for (const leafId of c.covers ?? []) {
      if (!coversByLeaf.has(leafId)) coversByLeaf.set(leafId, [])
      coversByLeaf.get(leafId).push(c.id)
    }
  }
  const result = {}
  const totals = { passed: 0, failed: 0, na: 0, unknown: 0 }
  for (const [leafId, questionIds] of coversByLeaf) {
    const failingIds = []
    const pendingIds = []
    let hasPass = false
    for (const id of questionIds) {
      if (skipped.has(id)) continue
      const st = statusOf(id)
      if (st === 'pass') hasPass = true
      else if (FAILED_QUESTION_STATES.has(st)) failingIds.push(id)
      else if (MECHANISM_QUESTION_STATES.has(st)) continue
      else pendingIds.push(id)
    }
    const state = failingIds.length ? 'fail' : pendingIds.length ? 'unknown' : hasPass ? 'pass' : 'na'
    result[leafId] = { state, questionIds, failingIds, pendingIds }
    totals[state] += 1
  }
  const applicable = totals.passed + totals.failed
  const rate = applicable === 0 ? null : Math.round((totals.passed / applicable) * 10000) / 10000
  return { leaves: result, ...totals, applicable, rate }
}
```

- [x] **Step 4: Run test to verify it passes**

Run: `node --test scripts/rule-run.test.mjs`
Expected: PASS（原有用例 + 新增 2 条）。

- [ ] **Step 5: Commit**（本批由用户一次性提交，未分步 commit）

```bash
git add scripts/rule-run.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): 理解度叶子计分纯函数（过叶/适用叶）"
```

---

### Task 2: judge 落盘 `manifest.understandingScore`

**Files:**
- Modify: `scripts/rule-run.mjs`（`judgeQuestion` 写 manifest 段，约在 `manifest.questions[questionId] = {...}` 之后）
- Test: `scripts/rule-run.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `scoreUnderstanding`。
- Produces: `manifest.understandingScore`，结构同 Task 1 返回值；`judgeQuestion` 返回值不变（`{ status, reasons, manifest, manifestPath }`）。

- [x] **Step 1: Write the failing test**

在 `scripts/rule-run.test.mjs` 追加（复用文件里已有的 `tempUnderstanding` 与 `run` 工具）：

```js
test('judge 落盘 understandingScore：两叶两题，一过一不过 → 1/2', () => {
  const cases = [
    { id: 'C01', answer: ['C'], covers: ['L-A'], gate: { status: 'pass' } },
    { id: 'C02', answer: ['C'], covers: ['L-B'], gate: { status: 'pass' } },
  ]
  const { root, understanding } = tempUnderstanding(cases)
  try {
    writeFileSync(join(understanding, 'leaves.json'), JSON.stringify({ rule: 'demo', leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] }))
    writeFileSync(join(understanding, 'manifest.json'), JSON.stringify({ rule: 'demo', version: 'v2', questions: {}, statusCounts: {} }))
    for (const [i, ctx] of ['x', 'y', 'z'].entries()) {
      recordRun('demo', 'C01', { ...run({ contextId: `c01-${i}` }), answer: ['C'] }, { understanding })
      recordRun('demo', 'C02', { ...run({ contextId: `c02-${i}` }), answer: ['E'] }, { understanding })
    }
    judgeQuestion('demo', 'C01', { understanding })
    const out = judgeQuestion('demo', 'C02', { understanding })
    assert.equal(out.manifest.questions.C01.status, 'pass')
    assert.equal(out.manifest.questions.C02.status, 'failed')
    assert.deepEqual([out.manifest.understandingScore.passed, out.manifest.understandingScore.failed], [1, 1])
    assert.equal(out.manifest.understandingScore.rate, 0.5)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
```

- [x] **Step 2: Run test to verify it fails**

Run: `node --test scripts/rule-run.test.mjs`
Expected: FAIL，`Cannot read properties of undefined (reading 'passed')`（`understandingScore` 未写）。

- [x] **Step 3: Write minimal implementation**

`judgeQuestion` 内在 `manifest.questions[questionId] = {...}` 之后、`refreshManifest` 之前插入：

```js
  const leavesPath = join(understanding, 'leaves.json')
  manifest.understandingScore = scoreUnderstanding(
    manifest,
    questions,
    existsSync(leavesPath) ? readJson(leavesPath) : null,
  )
```

说明：`questions` 已是 `judgeQuestion` 顶部加载的文档；`leaves.json` 缺失时 `scoreUnderstanding` 返回空 `leaves` 与 `rate: null`，不崩。

- [x] **Step 4: Run test to verify it passes**

Run: `node --test scripts/rule-run.test.mjs`
Expected: PASS。

- [ ] **Step 5: Commit**（本批由用户一次性提交，未分步 commit）

```bash
git add scripts/rule-run.mjs scripts/rule-run.test.mjs
git commit -m "feat(rule-eval): judge 落盘理解度叶子得分"
```

---

### Task 3: 报告消费（§1 行 + §3 叶子表）

**Files:**
- Modify: `scripts/rule-report.mjs`（`renderReport` 的 `understandingResult`；`buildUnderstandingSection`）
- Test: `scripts/rule-report.test.mjs`

**Interfaces:**
- Consumes: `manifest.understandingScore`（Task 2）；老 manifest 无该字段时就地调用 `scoreUnderstanding(manifest, questions, leaves)`。
- Produces: §1 行文本 `x/y 叶（z%；na n 叶；未判定 m 叶）`；§3 表格 `| 叶子 | 状态 | 覆盖题 | 失败/未判定题 |`。

- [x] **Step 1: Write the failing test**

在 `scripts/rule-report.test.mjs` 的「理解力/执行力段」用例里，写入 leaves/questions 并断言（放在现有 `buildUnderstandingSection` 断言之后）：

```js
    put(`${base}/understanding/leaves.json`, { rule: 'demo', leaves: [{ leafId: 'L-A' }, { leafId: 'L-B' }] })
    put(`${base}/understanding/questions.json`, {
      cases: [
        { id: 'C01', covers: ['L-A'], grounding: ['rules/demo.md:1'], keySignature: { signer: 'u', author: 'a', validity: { sourceQuote: true, counterexampleFlip: true, allowedRebuttal: true, humanSample: true } } },
        { id: 'C02', covers: ['L-B'], grounding: ['rules/demo.md:1'], keySignature: { signer: 'u', author: 'a', validity: { sourceQuote: true, counterexampleFlip: true, allowedRebuttal: true, humanSample: true } } },
      ],
    })
    put(`${base}/understanding/manifest.json`, {
      rule: 'demo',
      overall: 'fail',
      skipped: [],
      questions: { C01: { status: 'pass', runIds, attempts: 1 }, C02: { status: 'failed', runIds, attempts: 1 } },
    })
    const scored = buildUnderstandingSection(root, 'demo')
    assert.match(scored, /\| L-A \| pass \| C01 \| — \|/)
    assert.match(scored, /\| L-B \| fail \| C02 \| C02 \|/)
    assert.match(scored, /理解度：1\/2 叶（50\.0%）/)
```

并在 `renderReport` 用例里补一条 §1 行断言（该 fixture 无 understanding manifest，仍是未判定，不断言 100% 形态）：

```js
    assert.match(md, /\| 理解力 \| 未判定（缺 understanding\/manifest\.json） \|/)
```

- [x] **Step 2: Run test to verify it fails**

Run: `node --test scripts/rule-report.test.mjs`
Expected: FAIL，`buildUnderstandingSection` 输出无叶子表。

- [x] **Step 3: Write minimal implementation**

`scripts/rule-report.mjs` 顶部 import 追加 `scoreUnderstanding`：

```js
import { scoreUnderstanding } from './rule-run.mjs'
```

`renderReport` 内替换 `understandingResult`：

```js
  const understandingScore = u
    ? (u.understandingScore ?? scoreUnderstanding(u, readJsonIf(join(paths.understanding, 'questions.json')), readJsonIf(join(paths.understanding, 'leaves.json'))))
    : null
  const understandingResult = u
    ? `${u.statusCounts?.pass ?? 0}/${Object.keys(u.questions ?? {}).length} pass${u.overall === 'pass' ? '' : `（整体 ${u.overall}）`}；理解度 ${understandingScoreText(understandingScore)}`
    : '未判定（缺 understanding/manifest.json）'
```

新增两个小工具（放在 `buildUnderstandingSection` 之前）：

```js
/** 理解度人读形态：通过叶 / 适用叶 × 100%；na 与未判定单列 */
export const understandingScoreText = (score) =>
  score && score.applicable > 0
    ? `${score.passed}/${score.applicable} 叶（${(score.rate * 100).toFixed(1)}%${score.na ? `；na ${score.na} 叶` : ''}${score.unknown ? `；未判定 ${score.unknown} 叶` : ''}）`
    : '未判定'
```

`buildUnderstandingSection` 内，在既有「题表」之后追加叶子表：

```js
  const questions = readJsonIf(join(paths.understanding, 'questions.json'))
  const leaves = readJsonIf(join(paths.understanding, 'leaves.json'))
  const score = manifest.understandingScore ?? scoreUnderstanding(manifest, questions, leaves)
  const leafRows = Object.entries(score.leaves ?? {}).map(
    ([leafId, l]) => `| ${leafId} | ${l.state} | ${l.questionIds.join('、') || '—'} | ${[...l.failingIds, ...l.pendingIds].join('、') || '—'} |`,
  )
  const leafSection = [
    '叶子得分（分母 = 适用叶；未判定 / na 单列）：',
    '',
    '| 叶子 | 状态 | 覆盖题 | 失败/未判定题 |',
    '|---|---|---|---|',
    ...(leafRows.length ? leafRows : ['| — | 未判定 | — | — |']),
    '',
    `- 理解度：${understandingScoreText(score)}`,
  ].join('\n')
```

把 `leafSection` 插进 `buildUnderstandingSection` 返回数组（在 `- 覆盖率（叶子口径）：...` 之后、`- skipped：...` 之前）。

- [x] **Step 4: Run test to verify it passes**

Run: `node --test scripts/rule-report.test.mjs`
Expected: PASS。

- [ ] **Step 5: Commit**（本批由用户一次性提交，未分步 commit）

```bash
git add scripts/rule-report.mjs scripts/rule-report.test.mjs
git commit -m "feat(rule-eval): 报告展示理解度叶子得分"
```

---

### Task 4: 文档收口与全量校验

**Files:**
- Modify: `docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md`（§7）
- Modify: `skills/rule-eval/SKILL.md`（四维表「理解力」行、判定口径）
- Test: `npm run check`

- [x] **Step 1: 更新 spec §7**

把 §7 里理解度相关条目（如尚无则新增一条）写成：

```markdown
- 理解度计分（过叶数 / 适用叶数，spec §1）→ **已落地（2026-11-18）**：`rule-run.mjs` 的 `scoreUnderstanding` 派生并落 `manifest.understandingScore`；na 与未判定单列不稀释分母；报告 §1/§3 消费。
```

- [x] **Step 2: 更新 SKILL.md**

四维表「理解力」行「通过条件」追加：`；理解度 = 过叶/适用叶 × 100%（100% 放行）`。判定口径新增一条：

```markdown
- 理解度 = 过叶数 / 适用叶数 × 100%；叶过 ⇔ 覆盖该叶的每道适用题都 pass；`out-of-spec` / `skipped` / 机制阻塞题不参与，未判定叶单列不混入分母。
```

- [x] **Step 3: 跑全量检查**

Run: `npm run check`
Expected: `check 全部通过`，`# fail 0`。

- [ ] **Step 4: Commit**（本批由用户一次性提交，未分步 commit）

```bash
git add docs/superpowers/specs/2026-11-17-execution-submission-trail-design.md skills/rule-eval/SKILL.md
git commit -m "docs(rule-eval): 理解度计分口径与落地说明"
```

---

## Self-Review

**1. Spec coverage**
- spec §1「理解度 = 过叶数 / 适用叶数」→ Task 1。
- spec §1「一叶可多题冗余，叶过需每道适用题过」→ Task 1 合成规则与测试 `L-B`。
- spec §1「机制件是前置门不进分数」→ `MECHANISM_QUESTION_STATES` 与 `na` 分支。
- spec §3.4「不追溯」类比 → 报告对老 manifest 就地派生（Task 3），不改历史文件。
- 报告数据段由脚本生成（SKILL.md 硬约束）→ Task 3。

**2. Placeholder scan**
无 TBD / 无「类似 Task N」/ 每个代码步骤均给可粘贴实现。

**3. Type consistency**
`scoreUnderstanding` 返回键（`leaves/passed/failed/na/unknown/applicable/rate`）在 Task 1、2、3 一致；`understandingScoreText` 只消费 `passed/applicable/rate/na/unknown`；报告字段名 `understandingScore` 与 judge 落盘名一致。

## 风险与回滚

- 只新增字段与展示，不改 `questions.json` / `leaves.json` / `computeStatus`；回滚 = revert 四个代码文件，历史 manifest 多的字段无害。
- `unknown` 叶不进分母是有意识的选择（未知证据不当作通过、也不当作失败）；若您要求「未判定即不过」，只改 Task 1 合成顺序的一行并补测试。
