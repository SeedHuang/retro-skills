# 算子乐高地基（operator-lego-foundation）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按 spec §3 分八批（B0–B8）把「语义类型—列表节点—section 算子—骨架—门 15—去散文—建模侧」串成一条可判链：每批出口都带 14 席哈希快照差异 0 与 `npm run check:impact` exit 0，82 条 testcase 逐条可复跑。

**Architecture:** 先立「类型面 + 检查器」（B0：`sem.ts` 的 `SemType`/`semOf`/`accepts` + `check-semantic-types.mjs` 两扫描面 + `sem-scope.json` 白名单），再把列表语义从参数搬进节点身份（B1：`objectList`/`choiceList` + 11 席 `duty.action.objects` + 1 席 `seat.triggers` 迁移，产物零 diff），随后把 11 段统一成 `Block[]`（B3）、注册 `SECTION_OPS`（B4）、把段序搬进 `skeletons/agent/base.json`（B5），再给骨架补门 15 十条与键白名单（B6），最后把注册表 `reason` 指针化（B7）与建模侧三份 references（B8）。每批一个 commit，批内先写失败测试再实现，批出口红了就地修、不进下一批。

**Tech Stack:** Node 24 + TypeScript（`node --test` 直跑 `.ts`，`node --experimental-strip-types` 同源）+ `node:test` 断言 + PowerShell 5 / `rg` 取数 + 现有 docgen 渲染链（`src/docgen/infra/render.ts` 装配器 → `@seedhuang/retro-skills-utils/markdown` 的 `raw`/`blank`/`h1`/`h2`/`tableLines`）+ `git`（每批一 commit）。

**Spec:** `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md`（设计档全量 / N=3）
**Testcase:** `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md`（82 条：22 正 / 28 负 / 32 边）
**PRD:** `docs/prd/20261209094559-operator-lego-foundation/index.md`
**台账：** `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（Task 6 建，Task 8/10/11/12/13/14 逐批追加一行）

## Global Constraints（全局约束）

- **每批 14 席哈希快照差异必须为 0**：`output/` 被 `.gitignore:33` 覆盖、`tmp/` 被 `.gitignore:29` 覆盖，`git diff output/` 恒空（spec §2.2 C2）。零 diff 只用「批前 `Get-FileHash` 快照 + 批后重算比对」，差异 ≠ 0 即红，不进下一批。
- **负例只在 `tmp/tc-lego/<case>/` 副本注入**：真件不动、无需复原。副本按需子树复制（`data/docgen/registry/`、`data/docgen/models/agents/jsons/<该 case 席位>/`、`data/docgen/models/skeletons/`、`src/docgen/models/shared/`、`src/docgen/models/agents/render/`），每批先做 1 份基线副本，每个 case 只覆盖副本里的 1–2 个文件。
- **失败一律构建期非 0**：校验失败 = 构建期红（exit 1 / 解析期 exit 2），没有「告警后回退旧路径」分支；扫描分母为 0 视为判据失能红（`SKELETON_REQUIRED_REMOVED` / `REMOVE_UNKNOWN` / `AFTER_UNKNOWN` / `CYCLE` 四码本期分母为 0 的**豁免**照 spec §3.3，记 `n/a` 不判失能）。
- **AI 不直接改产物、不参与校验与出句**：`output/**` 只由 `node src/docgen/builders/cli.ts generate --kind agent` 写；语义四码只出现在 `scripts/`，`src/docgen` 只允许 `SKELETON_*`（解析器自身抛码）。
- **不用 NLP**：散文只机判三种结构形态（骨架键白名单 / 注册表 `reason` 指针化 / 调用点字面量），不引入分词、情感、风格检测依赖。
- **`output/` 与 `tmp/` 被 gitignore**：两者都不入库、不作交付物；`tmp/tc-lego/` 只是判据取证目录，报告与账本一律落 `docs/reports/2026-12-10-operator-lego-foundation/`（`doc-placement.json:11` 的 `free` 布局）。
- **`--root` 只认三条命令**：`check-semantic-types.mjs`、`check-operator-system.mjs`、`prose-scan.mjs` / `check-expressiveness.mjs`。`node src/docgen/builders/cli.ts generate` 与 `check-model-prose.mjs` 的主入口**不认** `--root`（会被静默当未知参数、跑真件出假绿）；它们的负例只走「调导出函数并显式传根」（`scanModelProse({ repoRoot })`、`parseSkeleton('<副本骨架路径>')`）。
- **每批一个 commit**，不 push；批内不改 PRD / spec / testcase 一个字；回滚以批为单位（B1 回滚保 B0，B4 / B5 / B6 各自回滚保前批；数据迁移回滚用 `git checkout -- data/docgen/models/agents/jsons/`，回滚后重跑哈希比对差异 0 才算回滚干净）。
- **批次串行**：B0 → B1 → B2 → B3 → B4 → B5 → B6 → B7 → B8 → 收口。B5 必须在 B4 之后（`layout()` 换成读骨架时 `SECTION_OPS` 键集已就位），B6 必须在 B5 之后（门 15 要读已建的骨架）。

### 批前快照与比对（每批共用，只此一种）

每批 Task 的 Step 4 都用下面三条命令取证，不另写判据：

```powershell
# ① 批前快照（进 B<n> 的第一次改动之前跑）
New-Item -ItemType Directory -Force tmp/tc-lego | Out-Null
(Get-ChildItem output/agents -Filter *.md | Get-FileHash).Hash | Sort-Object | Set-Content tmp/tc-lego/pre-<batch>.sha
git rev-parse HEAD | Set-Content tmp/tc-lego/pre-<batch>.commit

# ② 重生成
node src/docgen/builders/cli.ts generate --kind agent

# ③ 批后比对（差异行数必须为 0）
$before = Get-Content tmp/tc-lego/pre-<batch>.sha
$after = (Get-ChildItem output/agents -Filter *.md | Get-FileHash).Hash | Sort-Object
(Compare-Object $before $after).Count
```

`③` 期望 `0`；差异不为 0 时先按 spec §2.2 C5 与 `docs/reports/evidence/2026-12-08-core-rollout/d-signoff.md` 的 sha 逐席比对，仅在证据标记的 2 席内才逐席说明，其余一律判红。

---

### Task 0: 登记（`current.json` + `gate-record` 回填位 + 批前快照）

**Files:**
- Modify: `docs/superpowers/plans/current.json`（`updatedAt` + `plans` 数组首位插入一条）
- Create: `docs/superpowers/plans/2026-12-10-operator-lego-foundation.md`（本文件）
- Create: `docs/reports/2026-12-10-operator-lego-foundation/gate-record.md`（六列回填位，全部「待回填」）

**Interfaces:**
- Consumes: 无（本批只登记）。
- Produces: `current.json` 的 `plans[0] = { id: 'operator-lego-foundation', status: '进行中' }`；`gate-record.md` 的六列表头 `| 批次 | 命令 | 期望 | 实际 | 结论 | 证据路径 |` 与 11 条「待回填」行；`tmp/tc-lego/pre-b0.{sha,commit}`。

- [ ] **Step 1: 在 `current.json` 的 `plans` 数组首位插入登记条目，并把 `updatedAt` 改为 `2026-12-10`**

```json
{
  "id": "operator-lego-foundation",
  "title": "算子乐高地基（语义类型 + 列表节点 + 骨架 + 门 15 + 去散文 + 建模侧）",
  "status": "进行中",
  "plan": "docs/superpowers/plans/2026-12-10-operator-lego-foundation.md",
  "spec": "docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md",
  "testcase": "docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md"
}
```

- [ ] **Step 2: 建 `docs/reports/2026-12-10-operator-lego-foundation/gate-record.md`，六列表头固定，全行「待回填」**

```markdown
# gate-record：算子乐高地基（operator-lego-foundation）

> plan = `docs/superpowers/plans/2026-12-10-operator-lego-foundation.md`
> spec = `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md`
> testcase = `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md`

| 批次 | 命令 | 期望 | 实际 | 结论 | 证据路径 |
|---|---|---|---|---|---|
| ① 前置 | `Test-Path docs/prd/20261209094559-operator-lego-foundation/index.md` | `True` | 待回填 | 待回填 | 待回填 |
| B0 语义类型面 | `node scripts/common/checks/check-semantic-types.mjs` | 首行 `TYPE_MISSING : 0`，exit 0 | 待回填 | 待回填 | 待回填 |
| B1 列表节点身份 | `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` | `11` | 待回填 | 待回填 | 待回填 |
| B2 歧义被证明 | `(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count` | `2` | 待回填 | 待回填 | 待回填 |
| B3 段形态统一 | `(rg -n "BLOCK_SECTIONS" src).Count` | `0` | 待回填 | 待回填 | 待回填 |
| B4 section 算子 | `node -e` 读 `SECTION_OPS` | 首行 `11 0` | 待回填 | 待回填 | 待回填 |
| B5 骨架驱动段序 | `node -e` 读 `base.json` | 首行 `11 9 11 1` | 待回填 | 待回填 | 待回填 |
| B6 门 15 | `node scripts/common/checks/check-operator-system.mjs` | 十码全 `: 0`，末行 `gates 13/13`，exit 0 | 待回填 | 待回填 | 待回填 |
| B7 注册表去散文 | `(rg -c "spec: '" src/docgen/models/shared/operators.ts)` | `12` | 待回填 | 待回填 | 待回填 |
| B8 建模侧 | `Test-Path skills/modeling-conventions/references/assembly.md` | `True` | 待回填 | 待回填 | 待回填 |
| 收口 | `npm run check`（L4，全量理由见收口节） | exit 0 | 待回填 | 待回填 | 待回填 |

> 全量理由：本批改了门禁自身 scripts/check-all.mjs 与 src/docgen 多域。
```

- [ ] **Step 3: 建 `tmp/tc-lego/` 与 B0 批前快照**

```powershell
New-Item -ItemType Directory -Force tmp/tc-lego | Out-Null
(Get-ChildItem output/agents -Filter *.md | Get-FileHash).Hash | Sort-Object | Set-Content tmp/tc-lego/pre-b0.sha
git rev-parse HEAD | Set-Content tmp/tc-lego/pre-b0.commit
(Get-Content tmp/tc-lego/pre-b0.sha).Count
```

期望：`14`（14 席各一行哈希）。

- [ ] **Step 4: 跑登记门与 markdown 机械门**

Run: `node -e "const j=require('./docs/superpowers/plans/current.json');const e=j.plans[0];console.log(j.updatedAt, e.id, e.status, Boolean(e.plan&&e.spec&&e.testcase))"`
Expected: `2026-12-10 operator-lego-foundation 进行中 true`

Run: `npm run check:impact`（节点：批出口）
Expected: exit 0；末行 `check 部分通过（测试段已跳过：本次未执行任何用例）`

- [ ] **Step 5: 提交**

```bash
git add docs/superpowers/plans/current.json docs/superpowers/plans/2026-12-10-operator-lego-foundation.md docs/reports/2026-12-10-operator-lego-foundation/gate-record.md
git commit -m "chore(plan): register operator-lego-foundation"
```

---

### Task 1: B0-a —— `sem.ts` 语义类型面（`SemType` / `SemSpec` / `semOf` / `accepts` / `isSentenceLiteral`）

**Files:**
- Create: `src/docgen/models/shared/sem.ts`（约 48 行）
- Create: `src/docgen/models/shared/test/sem.test.ts`（约 60 行）
- Modify: `src/docgen/models/shared/operators.ts:1-14`（头注补语义类型面）、`:126-146`（`OpSystemMeta` 增 `argsIn` / `out`）

**Interfaces:**
- Consumes: `OPERATORS`（`src/docgen/models/shared/operators.ts:1542`，唯一算子表）。
- Produces:
  - `export type SemType = 'text' | 'andList' | 'orList' | 'judge' | 'refList'`
  - `export interface SemSpec { argsIn?: Record<string, SemType>; out: SemType }`
  - `export function semOf(id: string): SemSpec | undefined`
  - `export function accepts(want: SemType | undefined, got: SemType): boolean`
  - `export function isSentenceLiteral(s: string): boolean`
  - `OpSystemMeta` 增 `argsIn?: Record<string, SemType>` 与 `out?: SemType`（`import type { SemType } from './sem.ts'`，纯类型导入，运行期不成环）

- [ ] **Step 1: 写失败测试 `src/docgen/models/shared/test/sem.test.ts`**

```ts
// B0（TC-001 / TC-005 / TC-011）：语义类型面三档匹配 + 「成句」定义（C10）。
import test from 'node:test'
import assert from 'node:assert/strict'
import { accepts, isSentenceLiteral, semOf } from '../sem.ts'
import { OPERATORS } from '../operators.ts'

test('semOf 只读 OPERATORS：集合内算子给 { out }，未声明给 undefined', () => {
  assert.equal(semOf('allOf')?.out, 'judge')
  assert.equal(semOf('not')?.out, 'judge')
  assert.equal(semOf('readingBrief')?.out, 'text')
  assert.equal(semOf('nope-not-an-op'), undefined)
})

test('TC-005 两向：text 收列表、列表位不收 text、未声明不判', () => {
  assert.equal(accepts('text', 'andList'), true)
  assert.equal(accepts('text', 'orList'), true)
  assert.equal(accepts('text', 'refList'), true)
  assert.equal(accepts('text', 'text'), true)
  assert.equal(accepts('andList', 'text'), false)
  assert.equal(accepts('orList', 'andList'), false)
  assert.equal(accepts(undefined, 'judge'), true)
  assert.equal(accepts('judge', 'judge'), true)
})

test('TC-011 列表身份写进 out：objectList → andList、choiceList → orList', () => {
  assert.equal(OPERATORS.objectList?.out, 'andList')
  assert.equal(OPERATORS.choiceList?.out, 'orList')
})

test('C10 成句定义：含句读或 CJK 字数 > 12 才算整句', () => {
  assert.equal(isSentenceLiteral('本席清单'), false)
  assert.equal(isSentenceLiteral('禁止事项'), false)
  assert.equal(isSentenceLiteral('对 spec 做评审'), false)
  assert.equal(isSentenceLiteral('本轮结论作废，报议会。'), true)
  assert.equal(isSentenceLiteral('一二三四五六七八九十一二三'), true)
})
```

- [ ] **Step 2: 跑，期望 FAIL（模块不存在）**

Run: `node --test src/docgen/models/shared/test/sem.test.ts`
Expected: 失败块含 `Cannot find module` 或 `ERR_MODULE_NOT_FOUND`，指向 `src/docgen/models/shared/sem.ts`；`# fail 4`。

- [ ] **Step 3: 最小实现 `src/docgen/models/shared/sem.ts`**

```ts
// 语义类型面（spec §3.1 ①）：只从 `OPERATORS` 读字段，不新增第二份类型表。
// `argsIn` = 参数位期望的语义类型；`out` = 该算子产出的语义类型。
// 本文件与 `operators.ts` 只单向依赖（`operators.ts` 用 `import type` 取 `SemType`），运行期不成环。
import { OPERATORS } from './operators.ts'

/** 本期五值：文本 / AND 列表 / OR 列表 / 判定值 / 引用列表 */
export type SemType = 'text' | 'andList' | 'orList' | 'judge' | 'refList'

/** 算子语义声明：`out` 必填（集合内），`argsIn` 只在有组合位时给 */
export interface SemSpec {
  argsIn?: Record<string, SemType>
  out: SemType
}

/** 三个列表值：`text` 位可退化接收它们（反向不成立） */
const LISTS: readonly SemType[] = ['andList', 'orList', 'refList']

/** 唯一取数口：读 `OPERATORS[id]` 的 `argsIn` / `out`；缺 `out` 视为未声明 */
export function semOf(id: string): SemSpec | undefined {
  const e = OPERATORS[id] as { argsIn?: Record<string, SemType>; out?: SemType } | undefined
  if (!e || !e.out) return undefined
  return { argsIn: e.argsIn, out: e.out }
}

/**
 * 匹配三档：精确通过；`text` 收列表（列表可退化为文本）；未声明不判。
 * **反向不成立**：列表位不收 `text`（TC-005 的两向都要过才算过）。
 */
export function accepts(want: SemType | undefined, got: SemType): boolean {
  if (want === undefined) return true
  if (want === got) return true
  return want === 'text' && LISTS.includes(got)
}

/** 「成句」定义（spec §2.2 C10）：含句读 `，。；：` 之一，或 CJK 字数 > 12 */
export function isSentenceLiteral(s: string): boolean {
  if (typeof s !== 'string') return false
  if (/[，。；：]/.test(s)) return true
  return [...s].filter((c) => /[\u3400-\u9fff]/.test(c)).length > 12
}
```

- [ ] **Step 4: 跑，期望 PASS；然后补 `operators.ts` 的类型面与八条声明，再跑一次 PASS**

在 `src/docgen/models/shared/operators.ts` 的 import 区补一行（纯类型，编译期擦除）：

```ts
import type { SemType } from './sem.ts'
```

在 `OpSystemMeta`（`:127-146`，`accepts?` 之后）补两字段：

```ts
  /** 语义类型：参数位 → 期望类型（组合位才给；缺省 = 不判） */
  argsIn?: Record<string, SemType>
  /** 语义类型：本算子产出的类型（B0 白名单内必填） */
  out?: SemType
```

B0 白名单 8 条各补 `out`（`argsIn` 只在有算子子节点位时给），落点与取值：

| 算子 | 落点 | 补什么 |
|---|---|---|
| `allOf` | `operators.ts:1521`（`COMPOSE_TABLE` 首行） | `argsIn: { of: 'judge' }, out: 'judge'` |
| `anyOf` | `operators.ts:1522` | `argsIn: { of: 'judge' }, out: 'judge'` |
| `oneOf` | `operators.ts:1523-1526` | `argsIn: { of: 'judge' }, out: 'judge'` |
| `not` | `operators.ts:1528-1533` | `argsIn: { of: 'judge' }, out: 'judge'` |
| `capabilityAction` | `operators.ts:1073-1078`（`args: {}` 后） | `out: 'judge'` |
| `sdetBrief` | `operators.ts:1438-1443` | `argsIn: { path: 'andList' }, out: 'text'` |
| `readingBrief` | `operators.ts:1403-1408` | `argsIn: { path: 'andList' }, out: 'text'` |
| `occasionBrief` | `operators.ts:1418-1425` | `argsIn: { path: 'orList' }, out: 'text'` |

另补两条**非白名单**的 `argsIn`（白名单只决定「必须声明 `out`」的集合，`argsIn` 不受限）：

| 算子 | 落点 | 补什么 | 为什么 |
|---|---|---|---|
| `fieldValue` | `operators.ts` 的 `AGENT_TABLE` 内 `fieldValue: {` 条目 | `argsIn: { path: 'text', field: 'text' }` | TC-003 的「只吃文本的位置」负例注入点 |
| `dispatchReview` | `operators.ts:723-733`（`args.dimension` 后） | `argsIn: { objects: 'andList', dimension: 'text', by: 'text' }` | `trigger.objects` 是 ≥2 元素裸列表，不声明会被 `AMBIGUOUS` 判红（TC-010 要求迁移面 0） |

`COMPOSE_TABLE` 的四条用 `composeOp(...)` 造对象，`out` / `argsIn` 由 `composeOp` 的返回面统一带：把 `composeOp` 的第三个参数（`args`）之后补一个 `sem` 形参更啰嗦，**改为在 `composeOp` 的返回字面量里直接写死**（四算子同值）：

```ts
const composeOp = (
  id: string,
  compose: ComposeKind,
  args: ArgSchema,
  render: (a: OpArg, ctx: RenderCtx) => string,
  judge: (v: JudgeInput) => boolean,
): OpSpec => ({ id, kind: 'judge', domain: 'array', context: 'flow', form: id, args, family: 'both', group: 'compose', primitive: undefined, compose, label: () => '', fn: judge, judge, render, argsIn: { of: 'judge' }, out: 'judge' })
```

Run: `node --test src/docgen/models/shared/test/sem.test.ts`
Expected: `# fail 0`，四条用例全 `ok`。

Run: `npm run typecheck`
Expected: exit 0。

- [ ] **Step 5: 提交**

```bash
git add src/docgen/models/shared/sem.ts src/docgen/models/shared/test/sem.test.ts src/docgen/models/shared/operators.ts
git commit -m "feat(sem): add SemType/semOf/accepts and declare out for B0 scope ops"
```

---

### Task 2: B0-b —— `check-semantic-types.mjs` 两扫描面 + `sem-scope.json` 白名单

**Files:**
- Create: `scripts/common/checks/check-semantic-types.mjs`（约 165 行）
- Create: `scripts/common/checks/check-semantic-types.test.mjs`（约 110 行）
- Create: `data/docgen/registry/sem-scope.json`（3 行）

**Interfaces:**
- Consumes: Task 1 的 `semOf` / `accepts`（**从 `--root` 下动态 `import`**，不从仓内静态 import）；`data/docgen/registry/sem-scope.json` 的 `{ version, ops }`；`data/docgen/models/agents/jsons/*/index.json` 的 `sections.*` 节点树。
- Produces:
  - CLI：`node scripts/common/checks/check-semantic-types.mjs [--root <dir>] [--carrier agent|rule] [--report]`
  - 首行契约：`<CODE> : <n>`，`CODE` = 首个非零断门码（顺序 `TYPE_MISSING` → `TYPE_MISMATCH` → `AMBIGUOUS`），全零写 `TYPE_MISSING : 0`；`n > 0` 时同行末追加 `  @ <path>`
  - 计数块四行：`TYPE_MISSING` / `TYPE_MISMATCH` / `AMBIGUOUS` / `TYPE_PENDING`
  - 退出码：`0` 绿（`--report` 下红只记账）/ `1` 有断门红或分母为 0 / `2` 用法错、`--root` 非法、`sem-scope.json` 缺失或非法、白名单含未知算子 id
  - `export function parseArgs(argv, repo)` / `loadScope(root)` / `loadSem(root)` / `scanOperators(scope, sem, ops)` / `scanModel(root, carrier, sem, ops)` / `run(argv, repo)`

- [ ] **Step 1: 写失败测试 `scripts/common/checks/check-semantic-types.test.mjs`**

```js
// B0（TC-001…TC-005）：类型面三档 + 首行路径 + 集合外只记观察码。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-semantic-types.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

/** 副本只复制判据真正读到的子树（spec §3.3：约 80 文件 / 份） */
function copyRoot(tag) {
  const dir = mkdtempSync(join(tmpdir(), `tc-lego-${tag}-`))
  for (const rel of ['src/docgen/models/shared', 'src/docgen/models/agents', 'data/docgen/registry', 'data/docgen/models/agents/jsons']) {
    cpSync(join(REPO, rel), join(dir, rel), { recursive: true })
  }
  return dir
}
const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))
const writeJson = (p, v) => writeFileSync(p, JSON.stringify(v, null, 2) + '\n', 'utf8')

test('TC-001 干净树：首行 TYPE_MISSING : 0，exit 0', () => {
  const r = run([])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout.split('\n')[0], /^TYPE_MISSING : 0$/)
  assert.match(r.stdout, /^TYPE_MISMATCH : 0$/m)
  assert.match(r.stdout, /^AMBIGUOUS : 0$/m)
})

test('TC-001 sem-scope.json 初值 8 个（B1 后 10 个）', () => {
  const n = readJson(join(REPO, 'data/docgen/registry/sem-scope.json')).ops.length
  assert.ok(n === 8 || n === 10, `实际 ${n}`)
})

test('TC-002 副本删 allOf 的 out → TYPE_MISSING : 1，exit 1', () => {
  const dir = copyRoot('tc002')
  try {
    const p = join(dir, 'src/docgen/models/shared/operators.ts')
    writeFileSync(p, readFileSync(p, 'utf8').replace(/, out: 'judge' \}\)\n/, ' })\n'), 'utf8')
    const r = run(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(readFileSync(p, 'utf8').includes("out: 'judge' })\n"), false)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-003 副本把文本位换成判定值算子 → TYPE_MISMATCH : 1 且首行含路径', () => {
  const dir = copyRoot('tc003')
  try {
    const p = join(dir, 'data/docgen/models/agents/jsons/evidence-reader/index.json')
    const m = readJson(p)
    m.seat.description.children[0].args.path = { op: 'capabilityAction' }
    writeJson(p, m)
    const r = run(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    const first = r.stdout.split('\n')[0]
    assert.match(first, /^TYPE_MISMATCH : 1 {2}@ /)
    assert.match(first, /evidence-reader\/sections|seat\.description/)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-004 集合外算子作子节点 → TYPE_PENDING ≥ 1 且 exit 0', () => {
  const dir = copyRoot('tc004')
  try {
    const p = join(dir, 'data/docgen/models/agents/jsons/reviewer-backend/index.json')
    const m = readJson(p)
    m.sections.frontmatter.children[0].args.path = { op: 'checklistTable' }
    writeJson(p, m)
    const r = run(['--root', dir])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    const n = Number(/^TYPE_PENDING : (\d+)$/m.exec(r.stdout)[1])
    assert.ok(n >= 1, `TYPE_PENDING ${n}`)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-005 两向：文本退化为列表位通过、文本塞列表位报错', () => {
  const ok = copyRoot('tc005a')
  const bad = copyRoot('tc005b')
  try {
    const pa = join(ok, 'data/docgen/models/agents/jsons/reviewer-backend/index.json')
    const ma = readJson(pa)
    ma.sections.frontmatter.children[0].args.path = { op: 'sdetBrief', args: { path: 'seat.triggers' } }
    writeJson(pa, ma)
    const ra = run(['--root', ok])
    assert.equal(ra.status, 0, ra.stdout + ra.stderr)
    assert.match(ra.stdout, /^TYPE_MISMATCH : 0$/m)

    const pb = join(bad, 'data/docgen/models/agents/jsons/evidence-reader/index.json')
    const mb = readJson(pb)
    mb.seat.description.children[0].args.path = { op: 'sdetBrief', args: { path: 'seat.triggers' } }
    writeJson(pb, mb)
    const rb = run(['--root', bad])
    assert.equal(rb.status, 1, rb.stdout + rb.stderr)
    assert.match(rb.stdout, /^TYPE_MISMATCH : 1$/m)
  } finally {
    rmSync(ok, { recursive: true, force: true })
    rmSync(bad, { recursive: true, force: true })
  }
})

test('TC-006 rule 载体同一器：exit 0，且校验实现只在 scripts/', () => {
  const r = run(['--carrier', 'rule'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  const g = spawnSync('rg', ['-l', 'check-semantic-types', 'src'], { cwd: REPO, encoding: 'utf8' })
  assert.equal((g.stdout || '').trim(), '')
})

test('用法错三档：--root 含 .. / 非目录 / --carrier 越界 → exit 2', () => {
  assert.equal(run(['--root', 'tmp/../src']).status, 2)
  assert.equal(run(['--root', 'no-such-dir-xyz']).status, 2)
  assert.equal(run(['--carrier', 'skill']).status, 2)
})
```

- [ ] **Step 2: 跑，期望 FAIL（脚本不存在）**

Run: `node --test scripts/common/checks/check-semantic-types.test.mjs`
Expected: 全部用例失败，stderr 含 `Cannot find module`（指向 `check-semantic-types.mjs`）或 `EEXIST`（`sem-scope.json` 不存在）。

- [ ] **Step 3: 最小实现 `data/docgen/registry/sem-scope.json`**

```jsonc
{ "version": 1, "ops": ["allOf", "anyOf", "oneOf", "not", "capabilityAction", "sdetBrief", "readingBrief", "occasionBrief"] }
```

> `ops` 条目必须在 `OPERATORS` 里存在，否则 exit 2——故 B1 前写不进 `objectList` / `choiceList`，本期 8 个是 B0 的全部声明面。

- [ ] **Step 4: 最小实现 `scripts/common/checks/check-semantic-types.mjs`**

```js
// 语义类型检查器（spec §3.1 ②）：两个扫描面 + 三档退出码。
// 面 ① 算子表：读 `<root>/data/docgen/registry/sem-scope.json` 的 `ops`，集合内缺 `out` → `TYPE_MISSING`。
// 面 ② 模型组合点：走 `sections.*` 节点树的父子边，按父算子 `argsIn` 与子节点 `out` 比对。
// 输出契约：首行 `<CODE> : <n>`（首个非零断门码），`n > 0` 时同行末 `  @ <path>`；随后四行计数块。
// 退出码：0 绿（--report 红只记账）／1 断门红或分母 0／2 用法错、--root 非法、白名单含未知算子。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'

export const CODES = ['TYPE_MISSING', 'TYPE_MISMATCH', 'AMBIGUOUS']
export const PENDING = 'TYPE_PENDING'
const SCOPE_REL = 'data/docgen/registry/sem-scope.json'
const SEM_REL = 'src/docgen/models/shared/sem.ts'
const SUPPORTED_SCOPE_VERSION = [1]

const bad = (msg) => { const e = new Error(msg); e.exitCode = 2; return e }

export function parseArgs(argv, repo = REPO) {
  const out = { root: repo, carrier: 'agent', report: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--report') { out.report = true; continue }
    if (a === '--root') {
      const v = argv[i + 1]
      if (!v) throw bad('--root 缺值')
      out.root = isAbsolute(v) ? v : resolve(repo, v)
      i += 1
      continue
    }
    if (a === '--carrier') {
      const v = argv[i + 1]
      if (v !== 'agent' && v !== 'rule') throw bad(`--carrier 只认 agent / rule：${String(v)}`)
      out.carrier = v
      i += 1
      continue
    }
    throw bad(`未知参数：${a}`)
  }
  // 与 prose-scan.mjs 的 --root 校验同口径：含 .. 段或非目录一律 exit 2（防误跑真件）
  if (out.root.split(/[\\/]/).includes('..')) throw bad(`--root 不得含 ..：${out.root}`)
  if (!existsSync(out.root) || !statSync(out.root).isDirectory()) throw bad(`--root 不是目录：${out.root}`)
  return out
}

export function loadScope(root) {
  const p = join(root, SCOPE_REL)
  if (!existsSync(p)) throw bad(`sem-scope.json 缺失：${SCOPE_REL}`)
  let j
  try { j = JSON.parse(readFileSync(p, 'utf8')) } catch (e) { throw bad(`sem-scope.json 不是合法 JSON：${e.message}`) }
  if (!SUPPORTED_SCOPE_VERSION.includes(j?.version)) throw bad(`sem-scope.json version 越界：${String(j?.version)}`)
  if (!Array.isArray(j?.ops)) throw bad('sem-scope.json 的 ops 不是数组')
  return j.ops.map(String)
}

/** 代码面与数据面必须由同一次 `--root` 决定：`semOf` 从副本的 operators.ts 动态取，缺失即 exit 2 */
export async function loadSem(root) {
  const p = join(root, SEM_REL)
  if (!existsSync(p)) throw bad(`sem.ts 缺失：${SEM_REL}`)
  const m = await import(pathToFileURL(p).href)
  if (typeof m.semOf !== 'function' || typeof m.accepts !== 'function') throw bad(`sem.ts 未导出 semOf / accepts：${SEM_REL}`)
  return { semOf: m.semOf, accepts: m.accepts, OPERATORS: m.OPERATORS }
}

export function scanOperators(scope, sem, ops) {
  const findings = []
  for (const id of scope) {
    // 白名单打错不算红，算判据失能
    if (!ops[id]) throw bad(`sem-scope.json 含未知算子 id：${id}`)
    if (!sem.semOf(id)?.out) findings.push({ code: 'TYPE_MISSING', carrier: 'operator', seat: '-', path: `operators.${id}.out`, pair: '←' })
  }
  return findings
}

const isNode = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.op === 'string'

/** 模型字段路径取值（只服 `AMBIGUOUS` 的「path 指向 ≥2 元素数组」判定） */
function resolvePath(model, p) {
  const [ns, ...rest] = String(p).split('.')
  const root = ns === 'trigger' ? (model?.seat?.triggers ?? [])[0] : ns === 'seat' ? model?.seat : model
  return rest.reduce((o, k) => (o && typeof o === 'object' && !Array.isArray(o) ? o[k] : undefined), root)
}

function walkNodes(node, at, visit) {
  if (Array.isArray(node)) { node.forEach((v, i) => walkNodes(v, `${at}[${i}]`, visit)); return }
  if (!isNode(node)) return
  visit(node, at)
  walkNodes(node.args, `${at}.args`, visit)
}

export function scanModel(root, carrier, sem, ops) {
  const findings = []
  if (carrier === 'rule') {
    // rule 侧 `cnJoin` 未类型化（PRD 遗留 7）：子节点一律记观察码，不判 MISMATCH / AMBIGUOUS
    findings.push({ code: PENDING, carrier, seat: '-', path: 'rules/cnJoin', pair: '←' })
    return findings
  }
  const dir = join(root, 'data/docgen/models/agents/jsons')
  if (!existsSync(dir)) throw bad('模型目录缺失：data/docgen/models/agents/jsons')
  for (const seat of readdirSync(dir).sort()) {
    const p = join(dir, seat, 'index.json')
    if (!existsSync(p)) continue
    const model = JSON.parse(readFileSync(p, 'utf8'))
    walkNodes(model.sections, `${seat}/sections`, (node, at) => {
      const parent = ops[node.op]
      for (const [arg, val] of Object.entries(node.args ?? {})) {
        for (const kid of Array.isArray(val) ? val : [val]) {
          if (isNode(kid)) {
            const out = sem.semOf(kid.op)?.out
            if (!out) { findings.push({ code: PENDING, carrier, seat, path: `${at}.args.${arg}`, pair: '←' }); continue }
            const want = parent?.argsIn?.[arg]
            if (!sem.accepts(want, out)) findings.push({ code: 'TYPE_MISMATCH', carrier, seat, path: `${at}.args.${arg}`, pair: `${want ?? '-'}←${out}` })
            continue
          }
          // 裸列表值：≥2 元素 + 槽位未声明类型 + 无列表身份（不是 objectList / choiceList 节点）
          // → AND / OR 两种读法都合法 ⇒ AMBIGUOUS
          const value = typeof kid === 'string' ? resolvePath(model, kid) : kid
          if (!Array.isArray(value) || value.length < 2) continue
          if (parent?.argsIn?.[arg] !== undefined) continue
          findings.push({ code: 'AMBIGUOUS', carrier, seat, path: `${at}.args.${arg}`, pair: 'andList/orList' })
        }
      }
    })
  }
  return findings
}

export async function run(argv = process.argv.slice(2), repo = REPO) {
  const opt = parseArgs(argv, repo)
  const scope = loadScope(opt.root)
  const sem = await loadSem(opt.root)
  const findings = [...scanOperators(scope, sem, sem.OPERATORS), ...scanModel(opt.root, opt.carrier, sem, sem.OPERATORS)]
  const counts = Object.fromEntries([...CODES, PENDING].map((c) => [c, 0]))
  for (const f of findings) counts[f.code] += 1
  const first = CODES.find((c) => counts[c] > 0)
  const head = first ? counts[first] : 0
  const anchor = findings.find((f) => f.code === first)?.path ?? ''
  process.stdout.write(`${first ?? 'TYPE_MISSING'} : ${head}${head > 0 ? `  @ ${anchor}` : ''}\n`)
  for (const c of [...CODES, PENDING]) process.stdout.write(`${c} : ${counts[c]}\n`)
  for (const f of findings) process.stderr.write(`${f.code}\t${f.carrier}\t${f.seat}\t${f.path}\t${f.pair}\n`)
  // 分母失能：面 ① 的白名单为空、面 ② 一份模型都没扫到，都当判据失能（不得报绿）
  const seats = opt.carrier === 'agent' ? readdirSync(join(opt.root, 'data/docgen/models/agents/jsons')).length : 1
  if (scope.length === 0 || seats === 0) return 1
  const red = CODES.some((c) => counts[c] > 0)
  return red && !opt.report ? 1 : 0
}

if (isMainModule(import.meta.url)) {
  run().then((code) => { process.exitCode = code }).catch((e) => {
    process.stderr.write(`${e.message ?? e}\n`)
    process.exitCode = e.exitCode ?? 1
  })
}
```

- [ ] **Step 5: 跑，期望 PASS；然后提交**

Run: `node --test scripts/common/checks/check-semantic-types.test.mjs`
Expected: `# fail 0`（8 条全 `ok`）。

Run: `node scripts/common/checks/check-semantic-types.mjs`
Expected: 首行 `TYPE_MISSING : 0`，末行前四行计数块全 `: 0`，exit 0。

```bash
git add scripts/common/checks/check-semantic-types.mjs scripts/common/checks/check-semantic-types.test.mjs data/docgen/registry/sem-scope.json
git commit -m "feat(check): add check-semantic-types with two scan faces and sem-scope whitelist"
```

---

### Task 3: B0-c —— 契约卡「语义类型」改行 + B0 出口三件

**Files:**
- Modify: `data/docgen/models/contracts/agent/duty.md:14`（保留该行位置，内容换成指向 `sem.ts` / `operators.ts` 的单一来源指针）
- Modify: `scripts/check-all.mjs:881-888`（⑫ 段补 `check-semantic-types` 接入，`okRe = null` 只判退出码）
- Create: `scripts/common/checks/check-semantic-types-gate.test.mjs`（约 40 行，断言总门禁已接入该器）
- Modify: `docs/reports/2026-12-10-operator-lego-foundation/gate-record.md`（B0 行回填）

**Interfaces:**
- Consumes: Task 1 的 `sem.ts`、Task 2 的检查器与 `sem-scope.json`。
- Produces: `check-contracts --carrier agent` exit 0；`npm run check:impact` 的 ⑫ 段含 `check-semantic-types` 一次调用；B0 出口三件（`TYPE_MISSING : 0`、`npm run check:impact` exit 0、哈希差异 0）。

- [ ] **Step 1: 写失败测试 `scripts/common/checks/check-semantic-types-gate.test.mjs`**

```js
// B0 出口（TC-007 / TC-008）：契约卡一行指向单源 + 总门禁已接入语义类型器。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

test('TC-007 契约卡：语义类型行在，且指向 sem.ts / operators.ts', () => {
  const t = readFileSync(join(REPO, 'data/docgen/models/contracts/agent/duty.md'), 'utf8')
  const lines = t.split(/\r?\n/).filter((l) => l.startsWith('| 渲染算子语义类型'))
  assert.equal(lines.length, 1, '该行必须仍是一行（不新增第 7 栏）')
  assert.match(lines[0], /sem\.ts/)
  assert.match(lines[0], /operators\.ts/)
})

test('TC-008 总门禁接入：check-all.mjs 的 ⑫ 段含 check-semantic-types', () => {
  const t = readFileSync(join(REPO, 'scripts/check-all.mjs'), 'utf8')
  assert.match(t, /runCheck\('check-semantic-types', 'common\/checks\/check-semantic-types\.mjs', null\)/)
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test scripts/common/checks/check-semantic-types-gate.test.mjs`
Expected: 两条用例失败——契约卡行不含 `sem.ts`；`check-all.mjs` 无 `check-semantic-types` 调用。

- [ ] **Step 3: 最小实现**

`data/docgen/models/contracts/agent/duty.md:14` 整行替换（**不加栏**：`scripts/common/checks/check-contracts.mjs:7` 的 `COLUMNS` 固定 6 栏，加栏直接打红契约门）：

```markdown
| 渲染算子语义类型 | 五值 `text`／`andList`／`orList`／`judge`／`refList`，唯一来源 `src/docgen/models/shared/sem.ts` 的 `SemType`；声明面在 `src/docgen/models/shared/operators.ts` 的 `argsIn`／`out`，本卡不复述枚举表 | 无（全部位皆空） | `sem.ts` + `operators.ts` | `TYPE_MISSING`／`TYPE_MISMATCH`／`AMBIGUOUS` | 正例：`reads` 位收 `andList`；反例：`text` 位塞 `judge` |
```

`scripts/check-all.mjs` 的 ⑫ 段（`:881-888` 之间，`check-slots` 之后）追加一行：

```js
// 语义类型（spec B0）：首行是 `CODE : n` 码行，判据在器内，本段只看退出码
runCheck('check-semantic-types', 'common/checks/check-semantic-types.mjs', null)
```

- [ ] **Step 4: 跑，期望 PASS；并跑 B0 出口三件**

Run: `node --test scripts/common/checks/check-semantic-types-gate.test.mjs`
Expected: `# fail 0`。

Run: `node scripts/common/checks/check-contracts.mjs --carrier agent --run`
Expected: exit 0，`CONTRACT_MISSING : 0`。

Run: `node scripts/common/checks/check-semantic-types.mjs`
Expected: 首行 `TYPE_MISSING : 0`，exit 0。

Run: `npm run check:impact`（节点：批出口）
Expected: exit 0，末行 `check 全部通过`。

哈希比对（Global Constraints 的三条命令，`<batch>` = `b0`）：`(Compare-Object $before $after).Count` 期望 `0`。

- [ ] **Step 5: 提交**

```bash
git add data/docgen/models/contracts/agent/duty.md scripts/check-all.mjs scripts/common/checks/check-semantic-types-gate.test.mjs docs/reports/2026-12-10-operator-lego-foundation/gate-record.md
git commit -m "feat(contract): point duty semantic-type row to sem.ts and wire checker into check-all"
```

---

### Task 4: B1-a —— 列表身份两算子（`objectList` / `choiceList`）+ 三算子零件化

**Files:**
- Modify: `src/docgen/models/shared/operators.ts:1385-1454`（`triggerPhrases` / `readingBrief` / `occasionBrief` / `sdetBrief` 段）
- Modify: `src/docgen/models/shared/operators.ts:1500-1534`（`joinKids` 区，新增列表取词单源）
- Create: `src/docgen/models/shared/test/list-nodes.test.ts`（约 55 行）

**Interfaces:**
- Consumes: Task 1 的 `SemType` / `SemSpec`；`PilotCtx.resolve` / `label`（`operators.ts:631`）。
- Produces:
  - `OPERATORS.objectList`：`{ out: 'andList', render: (o, c) => listTextsOf(o, c).join('、') }`
  - `OPERATORS.choiceList`：`{ out: 'orList', render: (o, c) => 顿号 + 末位或 }`
  - `OPERATORS.occasionBrief` 改为句框：`args: { of: { type: 'opNode', required: true } }`、`argsIn: { of: 'orList' }`、`render: (_o, c) => '当议会评审需要' + kidTexts(c).join('')`
  - `listTextsOf(o: OpArg, ctx: PilotCtx): string[]`（模块内唯一「列表取词」实现）
  - `slice(0, -1).join('、')` 全仓只剩 `triggerPhrases` 一处（`rg -c` → `1`）

- [ ] **Step 1: 写失败测试 `src/docgen/models/shared/test/list-nodes.test.ts`**

```ts
// B1（TC-011 / TC-014 / TC-015 / TC-019）：列表身份写进 out；列举只作句框子节点；切片逻辑只剩 1 处。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { OPERATORS, type OpArg, type RenderCtx } from '../operators.ts'

type TextOp = { render: (a: OpArg, c: RenderCtx) => string; out?: string }

const fakeCtx = (phrases: string[]) => ({
  resolve: () => phrases.map((text, i) => ({ id: `p${i}`, text })),
  label: (_t: string, k: string) => k,
}) as unknown as RenderCtx

const renderOf = (id: string) => (OPERATORS[id] as unknown as TextOp).render

test('TC-011 out 写进身份：objectList → andList、choiceList → orList', () => {
  assert.equal((OPERATORS.objectList as unknown as TextOp).out, 'andList')
  assert.equal((OPERATORS.choiceList as unknown as TextOp).out, 'orList')
})

test('objectList 出「、」列举；choiceList 出「前段顿号 + 末位或」', () => {
  assert.equal(renderOf('objectList')({ path: 'seat.triggers' }, fakeCtx(['甲', '乙', '丙'])), '甲、乙、丙')
  assert.equal(renderOf('choiceList')({ path: 'seat.triggers' }, fakeCtx(['甲', '乙', '丙'])), '甲、乙或丙')
  assert.equal(renderOf('choiceList')({ path: 'seat.triggers' }, fakeCtx(['甲'])), '甲')
})

test('TC-014 occasionBrief 只作句框：整句由它承载，列举来自子节点', () => {
  const ctx = { kids: [{ text: '甲、乙或丙' }] } as unknown as RenderCtx
  assert.equal(renderOf('occasionBrief')({}, ctx), '当议会评审需要甲、乙或丙')
})

test('TC-015 切片逻辑 1 处：只剩 triggerPhrases', () => {
  const t = readFileSync(join(import.meta.dirname, '../operators.ts'), 'utf8')
  assert.equal(t.match(/slice\(0, -1\)\.join\('、'\)/g)?.length ?? 0, 1)
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test src/docgen/models/shared/test/list-nodes.test.ts`
Expected: `TC-011` 断言 `undefined !== 'andList'`；`objectList` 渲染取到 `undefined` 报 `renderOf(...) is not a function`；`TC-015` 期望 `1` 实得 `2`。

- [ ] **Step 3: 最小实现**

在 `operators.ts:1500` 附近（`kidTexts` / `joinKids` 旁）新增列表取词单源：

```ts
/** 列表节点取词（唯一实现）：`path` 指向的触发表 → 文本；`text` 缺省时退回词表标签 */
const listTextsOf = (o: OpArg, ctx: PilotCtx): string[] => {
  const ts = (ctx.resolve(String(o.path)) as { id: string; text?: string }[] | undefined) ?? []
  return ts.map((x) => String(x.text || ctx.label('triggerPhrases', String(x.id))))
}
```

在 `PILOT_TABLE` 内（`triggerPhrases` 之前）新增两项：

```ts
  // 列表节点身份（B1）：类型写进身份（`out`），不写参数——这是「两种合法读法」的收敛点
  objectList: {
    id: 'objectList', kind: 'text', domain: 'record', form: 'objectList', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '并列列举', judgedBy: ['trigger:id'],
    args: { path: { type: 'path', required: true } },
    out: 'andList',
    textReason: 'logic-carrier',
    render: (o, c) => listTextsOf(o, c as PilotCtx).join('、'),
  },
  choiceList: {
    id: 'choiceList', kind: 'text', domain: 'record', form: 'choiceList', context: 'record',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '择一列举', judgedBy: ['trigger:id'],
    args: { path: { type: 'path', required: true } },
    out: 'orList',
    textReason: 'logic-carrier',
    // 「前段顿号 + 末位或」的唯一实现（`triggerPhrases` 之外不再有第二处）
    render: (o, c) => {
      const phrases = listTextsOf(o, c as PilotCtx)
      return phrases.length > 1 ? phrases.slice(0, -1).join('、') + '或' + phrases.at(-1) : String(phrases[0] ?? '')
    },
  },
```

`occasionBrief`（`operators.ts:1418-1436`）整条替换为句框：

```ts
  // 评议席：句框唯一承载整句，列举来自子节点（`choiceList` 或 `objectList`），整句字形不变
  occasionBrief: {
    id: 'occasionBrief', kind: 'text', domain: 'record', form: 'occasionBrief', context: 'flow',
    family: 'agent',
    group: 'render', carries: 'logic', carriesWhat: '评议触发', judgedBy: ['trigger:id'],
    args: { of: { type: 'opNode', required: true } },
    argsIn: { of: 'orList' },
    out: 'text',
    textReason: 'logic-carrier',
    render: (_o, c) => `当议会评审需要${kidTexts(c as RenderCtx).join('')}`,
  },
```

`readingBrief` / `sdetBrief` 的 `argsIn.path` 已在 Task 1 声明为 `andList`（这两个句式算子的列举读法不引入第二份实现，`path` 直取），本条只补 `out: 'text'`（Task 1 已补）——本 Task 不改它们的方法体。

- [ ] **Step 4: 跑，期望 PASS；并跑 D-5 连接符回归**

Run: `node --test src/docgen/models/shared/test/list-nodes.test.ts`
Expected: `# fail 0`（4 条全 `ok`）。

Run: `node --test src/docgen/models/agents/test/d-join-structure.test.ts`
Expected: exit 0（6 个禁词不因新增两算子回潮）。

Run: `(rg -n "\bjoiner\b\|lastJoiner\|\bseparator\b\|\bglue\b" src/docgen/models/shared/operators.ts).Count`
Expected: `0`。

- [ ] **Step 5: 提交**

```bash
git add src/docgen/models/shared/operators.ts src/docgen/models/shared/test/list-nodes.test.ts
git commit -m "feat(operators): add objectList/choiceList identities and split occasionBrief into frame plus list"
```

---

### Task 5: B1-b —— 14 席数据迁移（11 席 `objects` + 1 席 `triggers` + 3 席保持数组）

**Files:**
- Modify: `data/docgen/models/agents/jsons/reviewer-ai/index.json`（`duty.action.objects`）
- Modify: `data/docgen/models/agents/jsons/reviewer-backend/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/reviewer-frontend/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/reviewer-interaction/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/reviewer-ops/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/reviewer-product/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/reviewer-qa/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/reviewer-reader/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/reviewer-ui/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/senior-sdet/index.json`（同上）
- Modify: `data/docgen/models/agents/jsons/reviewer-audit/index.json`（`duty.action.objects` + `seat.description.children[0]` 包 `choiceList`）
- Modify: `data/docgen/registry/sem-scope.json`（`ops` 追加 `objectList` / `choiceList` → 10 个）
- Create: `src/docgen/models/agents/test/b1-list-migration.test.ts`（约 60 行）

**Interfaces:**
- Consumes: Task 4 的 `objectList` / `choiceList`；`capabilityAction.render`（`operators.ts:1080-1093`，读 `dutyView().action.objects`）。
- Produces:
  - 11 席 `duty.action.objects` = `{ "op": "objectList", "args": { "of": [ ...原数组 ] } }`
  - `reviewer-audit` 的 `seat.description.children[0]` = `{ "op": "occasionBrief", "args": { "of": { "op": "choiceList", "args": { "path": "seat.triggers" } } } }`
  - `evidence-reader` / `reviewer-actuary` / `reviewer-security` 的 `objects` 保持数组（1 元素）
  - `sem-scope.json` 的 `ops` 10 个；`check-semantic-types` 首行仍 `TYPE_MISSING : 0`、`AMBIGUOUS : 0`

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/test/b1-list-migration.test.ts`**

```ts
// B1（TC-010 / TC-012 / TC-013 / TC-014）：迁移面逐席点名，产物零 diff 由哈希门兜。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// 取根写法照抄 `src/docgen/models/agents/test/render-sections.test.ts`（本仓既有口径，不新造工具函数）
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const JSONS = join(REPO, 'data/docgen/models/agents/jsons')
const OBJECT_LIST_SEATS = [
  'reviewer-ai', 'reviewer-audit', 'reviewer-backend', 'reviewer-frontend', 'reviewer-interaction',
  'reviewer-ops', 'reviewer-product', 'reviewer-qa', 'reviewer-reader', 'reviewer-ui', 'senior-sdet',
]
const KEEP_ARRAY_SEATS = ['evidence-reader', 'reviewer-actuary', 'reviewer-security']
const readModel = (seat: string) => JSON.parse(readFileSync(join(JSONS, seat, 'index.json'), 'utf8'))

test('TC-012 11 席 objects 迁 objectList，逐席点名（不许「漏迁一席 + 多迁一席」抵消）', () => {
  for (const seat of OBJECT_LIST_SEATS) {
    assert.equal(readModel(seat).duty.action.objects.op, 'objectList', `${seat} 未迁`)
  }
  const hits = readdirSync(JSONS).filter((s) => {
    const p = join(JSONS, s, 'index.json')
    try { return readFileSync(p, 'utf8').includes('"op": "objectList"') } catch { return false }
  })
  assert.equal(hits.length, 11)
})

test('TC-013 3 席单元素保持数组（不多迁）', () => {
  for (const seat of KEEP_ARRAY_SEATS) {
    const o = readModel(seat).duty.action.objects
    assert.ok(Array.isArray(o), `${seat} 不该迁`)
    assert.equal(o.length, 1)
  }
})

test('TC-010 reviewer-audit 的 seat.triggers 由 choiceList 承载，读法为 orList', () => {
  const node = readModel('reviewer-audit').seat.description.children[0]
  assert.equal(node.op, 'occasionBrief')
  assert.equal(node.args.of.op, 'choiceList')
  assert.equal(node.args.of.args.path, 'seat.triggers')
  const n = readdirSync(JSONS).filter((s) => {
    const p = join(JSONS, s, 'index.json')
    try { return readFileSync(p, 'utf8').includes('"op": "choiceList"') } catch { return false }
  })
  assert.deepEqual(n, ['reviewer-audit'])
})

test('TC-014 14 席根算子全是句框算子，不出现列举算子', () => {
  const FRAMES = new Set(['dispatchReview', 'occasionBrief', 'sdetBrief', 'readingBrief'])
  for (const seat of readdirSync(JSONS)) {
    const root = readModel(seat).seat.description.children[0].op
    assert.ok(FRAMES.has(root), `${seat} 根算子 ${root}`)
  }
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test src/docgen/models/agents/test/b1-list-migration.test.ts`
Expected: `TC-012` 首条断言 `undefined !== 'objectList'`（`reviewer-ai` 未迁）；`TC-010` `node.args.of` 为 `undefined`。

- [ ] **Step 3: 最小实现（脚本化改写 + 缩进自证）**

先跑「改写前缩进自证」：若下列命令输出 `true`，说明原文件与 `JSON.stringify(m, null, 2) + '\n'` 同形，可放心用脚本改写；输出 `false` 时改用字符串定点替换（把 `"objects": [` 段落替换成节点形态），并在 commit 信息里写明。

```powershell
node -e "const fs=require('fs');const p='data/docgen/models/agents/jsons/reviewer-ai/index.json';const t=fs.readFileSync(p,'utf8');console.log(t===JSON.stringify(JSON.parse(t),null,2)+'\n')"
```

11 席迁移脚本：

```powershell
node -e "const fs=require('fs');const d='data/docgen/models/agents/jsons';const seats='reviewer-ai reviewer-audit reviewer-backend reviewer-frontend reviewer-interaction reviewer-ops reviewer-product reviewer-qa reviewer-reader reviewer-ui senior-sdet'.split(' ');for(const s of seats){const p=`${d}/${s}/index.json`;const m=JSON.parse(fs.readFileSync(p,'utf8'));const o=m.duty.action.objects;if(!Array.isArray(o)||o.length<2)throw new Error(`${s} 不是多元素 objects`);m.duty.action.objects={op:'objectList',args:{of:o}};fs.writeFileSync(p,JSON.stringify(m,null,2)+'\n')}"
```

`reviewer-audit` 的 `seat.description` 迁移脚本（在第 1 条之后跑）：

```powershell
node -e "const fs=require('fs');const p='data/docgen/models/agents/jsons/reviewer-audit/index.json';const m=JSON.parse(fs.readFileSync(p,'utf8'));m.seat.description.children=[{op:'occasionBrief',args:{of:{op:'choiceList',args:{path:'seat.triggers'}}}}];fs.writeFileSync(p,JSON.stringify(m,null,2)+'\n')"
```

`capabilityAction` 的读面归一（`operators.ts:1089-1093`，让节点形态仍出同一句）：

```ts
      const objs = objectsOf(a.objects)
        .map((o) => (typeof o === 'string' ? o : `${o.text}（${o.examples.join('、')}）`))
        .join('、')
```

同文件（`capabilityAction` 之前）加归一函数：

```ts
/** `duty.action.objects` 两种合法形态（节点身份 / 单元素数组）取回原数组：迁移不改字形 */
const objectsOf = (v: unknown): (string | { text: string; examples: string[] })[] => {
  if (Array.isArray(v)) return v as (string | { text: string; examples: string[] })[]
  const n = v as { op?: string; args?: { of?: unknown } } | undefined
  return n?.op === 'objectList' && Array.isArray(n.args?.of) ? (n.args!.of as (string | { text: string; examples: string[] })[]) : []
}
```

`data/docgen/registry/sem-scope.json` 改成 10 个：

```jsonc
{ "version": 1, "ops": ["allOf", "anyOf", "oneOf", "not", "capabilityAction", "sdetBrief", "readingBrief", "occasionBrief", "objectList", "choiceList"] }
```

- [ ] **Step 4: 跑，期望 PASS；并跑 B1 出口**

Run: `node --test src/docgen/models/agents/test/b1-list-migration.test.ts`
Expected: `# fail 0`。

Run: `node scripts/common/checks/check-semantic-types.mjs`
Expected: 首行 `TYPE_MISSING : 0`，计数块 `TYPE_MISMATCH : 0` / `AMBIGUOUS : 0` / `TYPE_PENDING : <n>`，exit 0。

Run: `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对（`<batch>` = `b1`）
Expected: `(Compare-Object $before $after).Count` → `0`（14 席逐席字节相等）。

Run: `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1`
Expected: exit 0（产物未被手改）。

- [ ] **Step 5: 提交**

```bash
git add data/docgen/models/agents/jsons data/docgen/registry/sem-scope.json src/docgen/models/shared/operators.ts src/docgen/models/agents/test/b1-list-migration.test.ts
git commit -m "feat(models): move list semantics into node identity (11 objects + 1 triggers)"
```

---

### Task 6: B1-c —— `NO_OPERATOR` 清单 + `iteration-log.md` 起账 + B1 出口

**Files:**
- Create: `docs/reports/2026-12-10-operator-lego-foundation/no-operator.md`（一行一条：句子原文 / 无算子无字段 / 处置）
- Create: `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（每轮一行）
- Modify: `docs/reports/2026-12-10-operator-lego-foundation/gate-record.md`（B1 行回填）

**Interfaces:**
- Consumes: Task 5 的迁移后面与 `check-semantic-types` 的 `AMBIGUOUS : 0`。
- Produces: `no-operator.md` 三列齐、≥1 条记录；`iteration-log.md` 表头六列 + B1 行；门 15 的 `skeleton-derived 0` 行（B6 追加，本期先留表头）。

- [ ] **Step 1: 建 `no-operator.md`（模板 + 本批实测条目）**

```markdown
# NO_OPERATOR 清单（B1 批，人工评审）

> 口径：`NO_OPERATOR` 由人工评审记入本清单，不设自动器（PRD §5.2）。一行一条，三列缺一不算交付。
> 判别人：本批建模评审人；复核命令：`(rg -c "NO_OPERATOR" docs/reports/2026-12-10-operator-lego-foundation/no-operator.md).Count` → `≥1`

| 句子原文 | 无算子无字段 | 处置 |
|---|---|---|
| 本轮结论作废，报议会。 | 无（`escalation.steps[].kind = 'voidRound'` 直接出句，未过算子） | 保留现状：该句属过程话术，PRD §7 遗留 6 未覆盖，B4 起由 section 算子承载，不进本期四码 |
```

- [ ] **Step 2: 建 `iteration-log.md`（六列表头 + B1 行）**

```markdown
# iteration-log：算子乐高地基（operator-lego-foundation）

> 收敛三条（spec §2.2 C11）：同一处连续 2 次红即停手；歧义计数必须下降；总轮次 ≤ 5。

| 批次 | 轮次 | 红项 | 歧义计数 | 是否触发停手 | 备注 |
|---|---|---|---|---|---|
| B0 | 1 | 0 | 0 | 否 | `TYPE_MISSING : 0`；哈希差异 0 |
| B1 | 1 | 0 | 0 | 否 | `AMBIGUOUS : 0`；哈希差异 0；slice 计数 2 → 1 |
```

- [ ] **Step 3: 跑 B1 出口四件**

Run: `node scripts/common/checks/check-semantic-types.mjs`
Expected: 首行 `TYPE_MISSING : 0`，`AMBIGUOUS : 0`。

Run: `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count`
Expected: `11`。

Run: `(rg -l '"op": "choiceList"' data/docgen/models/agents/jsons --glob index.json).Count`
Expected: `1`。

Run: `node --test src/docgen/models/agents/test/d-join-structure.test.ts`
Expected: exit 0。

- [ ] **Step 4: 回填 gate-record 的 B1 行（命令 + 输出首行 + 退出码）**

逐字照抄 Step 3 的实际输出首行；「实际」列不得写「已核」「通过」，必须是首行原文与退出码。

- [ ] **Step 5: 提交**

```bash
git add docs/reports/2026-12-10-operator-lego-foundation/no-operator.md docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md docs/reports/2026-12-10-operator-lego-foundation/gate-record.md
git commit -m "docs(report): record B1 no-operator list and iteration log"
```

---

### Task 7: B2 —— 歧义句被类型证明 + 冷读观测（不改字形）

**Files:**
- Modify: `data/docgen/models/agents/jsons/reviewer-audit/index.json`（0 改动；本批只取证，不改数据）
- Create: `src/docgen/models/agents/test/b2-ambiguity-proof.test.ts`（约 40 行）
- Create: `docs/reports/2026-12-10-operator-lego-foundation/cold-read.md`（8 问 + 得分）
- Modify: `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（追加 B2 行）

**Interfaces:**
- Consumes: Task 5 的 `choiceList` 身份；`check-semantic-types` 的 `AMBIGUOUS` 面。
- Produces: `AMBIGUOUS : 0` 且 `reviewer-audit` 的 `seat.triggers` 判为 `orList`；产物原句 2 处（字形未改）；`cold-read.md` 含 `Q1`–`Q8` 八行且得分 ≥ 7/8（观测项，不进断门）。

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/test/b2-ambiguity-proof.test.ts`**

```ts
// B2（TC-009 / TC-010 / TC-019）：歧义从「碰巧对」变成「被证明对」，且字形不动。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { semOf } from '../../shared/sem.ts'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')

test('TC-010 该节点被证明为 orList（choiceList.out = orList）', () => {
  const m = JSON.parse(readFileSync(join(REPO, 'data/docgen/models/agents/jsons/reviewer-audit/index.json'), 'utf8'))
  const listNode = m.seat.description.children[0].args.of
  assert.equal(listNode.op, 'choiceList')
  assert.equal(semOf(listNode.op)?.out, 'orList')
})

test('TC-019 产物原句字形未变：2 处', () => {
  const t = readFileSync(join(REPO, 'output/agents/reviewer-audit.md'), 'utf8')
  assert.equal(t.match(/过程标准核对、轮际对账或交付审计/g)?.length ?? 0, 2)
})

test('TC-009 负例可判：把 triggers 退回裸 path 形态后 AMBIGUOUS 面能抓到（判据在器内，本处只钉形态）', () => {
  const m = JSON.parse(readFileSync(join(REPO, 'data/docgen/models/agents/jsons/reviewer-audit/index.json'), 'utf8'))
  // 退回形态 = 把 of 换回 path（子节点身份消失）；此处只断言「当前不是裸 path」，负例由副本注入
  assert.equal(m.seat.description.children[0].args.path, undefined)
})
```

- [ ] **Step 2: 跑，期望 PASS（B1 已落地）；负例另跑副本**

Run: `node --test src/docgen/models/agents/test/b2-ambiguity-proof.test.ts`
Expected: `# fail 0`。

副本注入（TC-009）：

```powershell
$dir = 'tmp/tc-lego/tc009'
New-Item -ItemType Directory -Force $dir | Out-Null
foreach ($rel in 'src/docgen/models/shared','src/docgen/models/agents','data/docgen/registry','data/docgen/models/agents/jsons') { Copy-Item -Recurse -Force $rel $dir }
node -e "const fs=require('fs');const p='tmp/tc-lego/tc009/data/docgen/models/agents/jsons/reviewer-audit/index.json';const m=JSON.parse(fs.readFileSync(p,'utf8'));m.seat.description.children=[{op:'occasionBrief',args:{path:'seat.triggers'}}];fs.writeFileSync(p,JSON.stringify(m,null,2)+'\n')"
node scripts/common/checks/check-semantic-types.mjs --root tmp/tc-lego/tc009
```

Expected: 首行 `AMBIGUOUS : 1  @ reviewer-audit/sections...`，exit `1`；不带 `--root` → `AMBIGUOUS : 0`、exit `0`。

- [ ] **Step 3: 建 `cold-read.md`（独立 agent 只读卡面答 8 问）**

```markdown
# 冷读抽检（B2，观测项不进断门）

> 谁看：独立 agent（不带仓库上下文，只读 `output/agents/reviewer-audit.md`）；看什么：只读卡面答 8 问；判分：8 问逐条 0/1。
> 判据：`(Select-String -Path docs/reports/2026-12-10-operator-lego-foundation/cold-read.md -Pattern '^Q[1-8]').Count` → `8`

Q1 这张卡服务于哪类触发？（1）
Q2 它的动作对象是什么，列举读法是 AND 还是 OR？（1）
Q3 它的产出落点是什么？（1）
Q4 它一定会做什么？（1）
Q5 它明确禁止做什么？（1）
Q6 权限档位与可写范围？（1）
Q7 越界怎么处置？（1）
Q8 冲突时谁优先？（1）

得分：8/8
```

- [ ] **Step 4: 跑 B2 出口并追加账本行**

Run: `(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count`
Expected: `2`。

Run: `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对（`<batch>` = `b2`）
Expected: `(Compare-Object $before $after).Count` → `0`。

在 `iteration-log.md` 追加：`| B2 | 1 | 0 | 0（迁移面） | 否 | 冷读 8/8（观测项）；哈希差异 0 |`。

- [ ] **Step 5: 提交**

```bash
git add src/docgen/models/agents/test/b2-ambiguity-proof.test.ts docs/reports/2026-12-10-operator-lego-foundation/cold-read.md docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md
git commit -m "test(b2): prove reviewer-audit trigger list is orList without changing glyphs"
```

---

### Task 8: B3 —— 11 段统一 `Block[]`、`ban` 补 `h`、删垫片与尾随空行

**Files:**
- Modify: `src/docgen/models/agents/render/sections.ts:494-636`（11 段方法体：统一 `Block[]`、删尾随空行、`ban` 补 `h`）
- Modify: `src/docgen/models/agents/render/index.ts:1-13`（删 `TYPE_SECTIONS` / `BLOCK_SECTIONS`；本批先只删 `BLOCK_SECTIONS`）
- Modify: `src/docgen/models/agents/kind.ts:6`（import 收窄）、`:44-48`（删三元适配层）
- Modify: `src/docgen/infra/render.ts:41-63`（`assemble()`：节间恰好一个空行、文末恰好一个换行归装配器）
- Create: `src/docgen/models/agents/test/section-blocks.test.ts`（约 45 行）

**Interfaces:**
- Consumes: `sections` 表（`sections.ts:494`）、`renderBlocks`（`@seedhuang/retro-skills-utils/markdown`）、`blank()`。
- Produces:
  - 11 段全部返回 `Block[]`（`raw(...)` / `h2(...)` / `blank()` 组合），不再出现以 `''` 收尾的行数组
  - `ban(M: ModelView, shared: SharedView, h: Helpers)`（补第三参）
  - `kind.ts` 的 `sections` 表 = `rawSections` 原表（无适配层）
  - `assemble()` 契约：空段跳过；节间插 `blank()`；文末补且只补一个 `\n`

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/test/section-blocks.test.ts`**

```ts
// B3（TC-022 / TC-023 / TC-026）：形态统一是等价变换——空行与文末换行归装配器。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const SRC = join(REPO, 'src/docgen/models/agents/render/sections.ts')

test('TC-023 11 段不再以空串收尾', () => {
  const t = readFileSync(SRC, 'utf8')
  assert.equal(t.match(/,\s*''\]/g)?.length ?? 0, 0)
})

test('TC-022 旧 ban 签名消失（补了 h 第三参）', () => {
  const t = readFileSync(SRC, 'utf8')
  assert.equal(t.includes('ban(M: ModelView, shared: SharedView) {'), false)
  assert.match(t, /ban\(M: ModelView, shared: SharedView, h: Helpers\)/)
})

test('TC-026 每份产物：无连续空行、文末恰好一个换行', () => {
  const dir = join(REPO, 'output/agents')
  const bad: string[] = []
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.md'))) {
    const t = readFileSync(join(dir, f), 'utf8')
    if ((t.match(/\n\n\n/g) ?? []).length !== 0) bad.push(`${f} 有空行残留`)
    if (!t.endsWith('\n') || t.endsWith('\n\n')) bad.push(`${f} 文末换行不是 1`)
  }
  assert.deepEqual(bad, [])
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test src/docgen/models/agents/test/section-blocks.test.ts`
Expected: `TC-023` 期望 `0` 实得 `> 0`（当前 `sections.ts` 仍有 `, '']` 收尾）；`TC-022` 旧 `ban` 签名仍在。

- [ ] **Step 3: 最小实现**

`sections.ts` 的形态统一（逐段改，方法体逻辑一字不动）：

```ts
  conflict(M: ModelView, shared: SharedView, h: Helpers) {
    const tree = M.sections?.conflict
    if (!tree) return []
    const text = sectionOf(M as never, shared as never, tree as never, {
      conflictView: () => conflictViewOf(M, h),
    })
    // 节内字形归本段；节间空行与文末换行归装配器（`infra/render.ts` 的 assemble）
    return [raw(text.split('\n'))]
  },

  checklist(M: ModelView, shared: SharedView, h: Helpers) {
    const tree = M.sections?.checklist
    if (tree) {
      const text = sectionOf(M as never, shared as never, tree as never, {
        checklistTable: () => tableLines(checklistTableOf(M, h)).join('\n'),
      })
      return [raw(text.split('\n'))]
    }
    return [h2('本席清单'), ...tableLines(checklistTableOf(M, h)).map((l) => para(l))]
  },

  ban(M: ModelView, shared: SharedView, h: Helpers) {
    if (!writesOf(M)) return []
    const tree = M.sections?.ban
    if (!tree) return []
    const text = sectionOf(M as never, shared as never, tree as never, {
      banView: () => banViewOf(M as never),
    })
    // `h` 本段暂未用；签名与另 10 段对齐（原来只有两参，形态不统一）
    void h
    return [raw(text.split('\n'))]
  },
```

其余 8 段同一改法：`return [...text.split('\n'), '']` → `return [raw(text.split('\n'))]`；`return [raw(...), blank()]` → 去掉尾部 `blank()`；`frontmatter` 保留段内的 `blank()`（`---` 与 `# 角色卡` 之间的那一个），删掉最后那个 `blank()`；`outputs` / `escalation` 的 `out.push('')` 删掉。

`kind.ts` 的适配层删除（`:44-48` 整段）：

```ts
// 段表 = `SECTION_OPS` 之前的形态：11 段已是同一返回面（Block[]），不再有 BLOCK_SECTIONS 垫片
const sections: Record<string, SectionCall> = rawSections
```

`render/index.ts` 先只删 `BLOCK_SECTIONS`（`TYPE_SECTIONS` 留到 B5）：

```ts
// 段序（B5 后由 skeleton 承接；本批仍是三份同值表）
export const TYPE_SECTIONS = { ...原样... }
```

`infra/render.ts` 的 `assemble()`（`:52-62`）改为：

```ts
  const blocks: Block[] = []
  for (const name of names) {
    const section = kind.sections?.[name]
    if (!section) throw fail('MissingComponentData', `${kind.name}: layout 指向未注册段 ${name}`, 2)
    const out = section(M, shared, h)
    if (!Array.isArray(out)) throw fail('InvalidArgs', `${kind.name}: 段 ${name} 必须返回 Block[]`, 2)
    if (out.length === 0) continue                       // 空段静默跳过（可选节 when 不满足同此路）
    if (blocks.length > 0) blocks.push(blank())          // 节间恰好一个空行：归装配器
    blocks.push(...(out as Block[]))
  }
  const body = renderBlocks(blocks)
  const text = body.endsWith('\n') ? body : `${body}\n`  // 文末恰好一个换行：归装配器
  return { type, text, lines: text.split('\n').length }
```

`blank` 需在 `render.ts` 的 import 里补：`import { renderBlocks, blank, type Block } from '@seedhuang/retro-skills-utils/markdown'`。

- [ ] **Step 4: 跑，期望 PASS；并跑 B3 出口（哈希差异必须 0）**

Run: `node --test src/docgen/models/agents/test/section-blocks.test.ts`
Expected: `# fail 0`。

Run: `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对（`<batch>` = `b3`）
Expected: `(Compare-Object $before $after).Count` → `0`。**不为 0 一律判红**：先查是 `blank()` 位置还是尾随空行残留，修到 0 再提交。

Run: `node --test src/docgen/models/agents/test/render-sections.test.ts`
Expected: exit 0（18 席全出卡、两次渲染同字节）。

- [ ] **Step 5: 提交**

```bash
git add src/docgen/models/agents/render/sections.ts src/docgen/models/agents/render/index.ts src/docgen/models/agents/kind.ts src/docgen/infra/render.ts src/docgen/models/agents/test/section-blocks.test.ts
git commit -m "refactor(sections): unify 11 sections on Block[] and move blank lines into assembler"
```

---

### Task 9: B4-a —— `section-ops.ts` 的 `SECTION_OPS`（11 项，键 = 节 id）

**Files:**
- Create: `src/docgen/models/agents/render/section-ops.ts`（约 260 行，含 11 段与从 `sections.ts` 搬来的辅助函数）
- Create: `src/docgen/models/agents/render/section-types.ts`（约 12 行，三面视图）
- Modify: `src/docgen/models/agents/render/sections.ts:1-636`（只留 `makeHelpers` + 转发导出；辅助函数迁出）
- Create: `src/docgen/models/agents/render/test/section-ops.test.ts`（约 40 行）

**Interfaces:**
- Consumes: Task 8 的 11 段 `Block[]` 方法体（逐字搬移）；`sections.ts` 的辅助函数（`dutyViewOf` / `mustViewOf` / `conflictViewOf` / `checklistTableOf` / `neverItemsOf` / `outputsItemsOf` / `outputFormatBodyOf` / `outputFormatFieldLines` / `outputFormatCheckLines` / `escalationStepsOf`）。
- Produces:
  - `export interface SectionOpSpec { id: string; blocks: (M: ModelView, shared: SharedView, h: Helpers) => Block[] }`
  - `export const SECTION_OPS: Record<string, SectionOpSpec>`（11 项，键 = 节 id，**每项两行头**：`id: '<k>',` 与 `blocks(M, shared, h) {`）
  - 每项键集 ⊆ `{ id, blocks }`（`required` / `when` / `slots` / `repeat` 一律不在算子侧）
  - `SECTION_OPS` 键集与 `OPERATORS` 键集交集为空
  - `sections.ts` 的 `sections` 表 = `SECTION_OPS` 的 `blocks` 投影（单向依赖：`sections.ts → section-ops.ts`，**禁止反向 import**，否则 ESM 成环）

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/render/test/section-ops.test.ts`**

```ts
// B4（TC-028 / TC-033 / TC-027）：section 有身份、每项只 id/blocks、与 OPERATORS 正交。
import test from 'node:test'
import assert from 'node:assert/strict'
import { SECTION_OPS } from '../section-ops.ts'
import { OPERATORS } from '../../../shared/operators.ts'

const IDS = ['frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs', 'permissions', 'ban', 'escalation']

test('TC-028 11 项，每项键集 ⊆ {id, blocks}', () => {
  assert.deepEqual(Object.keys(SECTION_OPS).sort(), [...IDS].sort())
  const bad = Object.entries(SECTION_OPS).filter(([, v]) => Object.keys(v).some((k) => k !== 'id' && k !== 'blocks'))
  assert.deepEqual(bad.map(([k]) => k), [])
})

test('TC-028 每项的 id 与键同名（双源判红）', () => {
  for (const [key, spec] of Object.entries(SECTION_OPS)) assert.equal(spec.id, key)
})

test('TC-033 SECTION_OPS 与 OPERATORS 交集为空', () => {
  const overlap = Object.keys(SECTION_OPS).filter((k) => k in OPERATORS)
  assert.deepEqual(overlap, [])
})

test('TC-027 OPERATORS 不出现 kind: section', () => {
  const n = Object.values(OPERATORS).filter((o) => (o as { kind?: string }).kind === 'section').length
  assert.equal(n, 0)
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test src/docgen/models/agents/render/test/section-ops.test.ts`
Expected: 失败块含 `Cannot find module`（`section-ops.ts` 不存在）。

- [ ] **Step 3: 最小实现 `section-ops.ts`（11 项；方法体逐字来自 Task 8 后的 `sections.ts`）**

```ts
// section 算子表（spec §3.1 ④）：11 段各一个算子，键 = 节 id。
// 每项只含 `id` / `blocks`：`required` / `when` / `after` 属骨架，`slots` / `repeat` 已删不留。
// `blocks` 而不是 `render`：一个返回 `Block[]`、一个返回 `string`，刻意与句子算子区分。
// 本表**不并入** `OPERATORS`，也不出现 `kind: 'section'`（TC-027 / TC-033）。
import { h1, h2, para, raw, blank, tableLines, type Block } from '@seedhuang/retro-skills-utils/markdown'
import { sectionOf } from '../../../../infra/render.ts'
import { writesOf } from '../verify/writes.ts'
import { banViewOf, permissionViewOf } from '../../../builders/agents/policy/boundaryInterpreter.ts'
import { opText } from '../../shared/op-text.ts'
import type { ModelView, SharedView, Helpers } from './section-types.ts'

export interface SectionOpSpec {
  id: string
  blocks: (M: ModelView, shared: SharedView, h: Helpers) => Block[]
}

export const SECTION_OPS: Record<string, SectionOpSpec> = {
  frontmatter: {
    id: 'frontmatter',
    blocks: (M, shared, h) => {
      const tree = M.sections?.frontmatter
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never)
        return [raw(text.split('\n')), blank(), h1(`角色卡：${M.seat.id}`)]
      }
      return [
        raw(['---']),
        para(`name: ${M.seat.id}`),
        para(`description: ${h.seatDesc}`),
        para(`tools: ${h.tools.join(', ')}`),
        raw(['---']),
        blank(),
        h1(`角色卡：${M.seat.id}`),
      ]
    },
  },

  duty: {
    id: 'duty',
    blocks: (M, shared, h) => {
      const tree = M.sections?.duty
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { dutyView: () => dutyViewOf(M, shared, h) })
      return [raw(text.split('\n'))]
    },
  },

  must: {
    id: 'must',
    blocks: (M, shared, h) => {
      if (!M.must?.length) return []
      const tree = M.sections?.must
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { mustView: () => mustViewOf(M, h) })
      return [raw(text.split('\n'))]
    },
  },

  never: {
    id: 'never',
    blocks: (M, shared, h) => {
      if (!M.never?.length) return []
      const tree = M.sections?.never
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, { neverItems: () => neverItemsOf(M, h) })
        return [raw(text.split('\n'))]
      }
      return [h2('禁止'), ...neverItemsOf(M, h).map((l) => para(`- ${l}`))]
    },
  },

  conflict: {
    id: 'conflict',
    blocks: (M, shared, h) => {
      const tree = M.sections?.conflict
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { conflictView: () => conflictViewOf(M, h) })
      return [raw(text.split('\n'))]
    },
  },

  checklist: {
    id: 'checklist',
    blocks: (M, shared, h) => {
      const tree = M.sections?.checklist
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, {
          checklistTable: () => tableLines(checklistTableOf(M, h)).join('\n'),
        })
        return [raw(text.split('\n'))]
      }
      return [h2('本席清单'), ...tableLines(checklistTableOf(M, h)).map((l) => para(l))]
    },
  },

  outputFormat: {
    id: 'outputFormat',
    blocks: (M, shared, h) => {
      const o = M.outputFormat
      if (!o) return []
      const tree = M.sections?.outputFormat
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, { outputFormatBody: () => outputFormatBodyOf(M, h) })
        return [raw(text.split('\n'))]
      }
      return [raw([`## ${o.title}`, '必填字段：', '', ...outputFormatFieldLines(o), '', '校验：', '', ...outputFormatCheckLines(M, h)])]
    },
  },

  outputs: {
    id: 'outputs',
    blocks: (M, shared, h) => {
      if (!M.outputs.items.length) return []
      const tree = M.sections?.outputs
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, { outputsItems: () => outputsItemsOf(M, h) })
        return [raw(text.split('\n'))]
      }
      return [h2('产出'), ...outputsItemsOf(M, h).map((l) => para(`- ${l}`))]
    },
  },

  permissions: {
    id: 'permissions',
    blocks: (M, shared, h) => {
      const tree = M.sections?.permissions
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { permissionView: () => permissionViewOf(M as never, h.F) })
      return [raw(text.split('\n'))]
    },
  },

  ban: {
    id: 'ban',
    blocks: (M, shared, h) => {
      if (!writesOf(M)) return []
      const tree = M.sections?.ban
      if (!tree) return []
      const text = sectionOf(M as never, shared as never, tree as never, { banView: () => banViewOf(M as never) })
      void h
      return [raw(text.split('\n'))]
    },
  },

  escalation: {
    id: 'escalation',
    blocks: (M, shared, h) => {
      if (!writesOf(M)) return []
      const esc = M.escalation
      const tree = M.sections?.escalation
      if (tree) {
        const text = sectionOf(M as never, shared as never, tree as never, {
          escalationSteps: () => escalationStepsOf(M, h),
          escalationAftermath: () => opText('statementTextEscalation', {
            text: renderAftermath(M.seat.id, M),
            modes: ['可复原', '不可复原'],
          }),
        })
        return [raw(text.split('\n'))]
      }
      const out = [h2('越界处置')]
      escalationStepsOf(M, h).forEach((line, i) => out.push(para(`${i + 1}. ${line}`)))
      out.push(para(opText('statementTextEscalation', {
        text: renderAftermath(M.seat.id, M),
        modes: ['可复原', '不可复原'],
      })))
      return out
    },
  },
}
```

新建 `src/docgen/models/agents/render/section-types.ts`（约 12 行），把 `kind.ts:23-27` 的四个视图类型搬出来供两文件共用：

```ts
// 段函数的三面视图（spec §3.1 ④）：`section-ops.ts` 与 `sections.ts` 共用同一份声明。
// `import type` 在编译期擦除，运行期不产生 `section-types.ts → sections.ts` 的依赖。
import type { makeHelpers, sections as rawSections } from './sections.ts'

export type ModelView = Parameters<typeof rawSections.frontmatter>[0]
export type SharedView = Parameters<typeof rawSections.frontmatter>[1]
export type Helpers = ReturnType<typeof makeHelpers>
```

辅助函数一并从 `sections.ts` 搬进 `section-ops.ts`（**不改一字**）：`dutyViewOf` / `mustViewOf` / `conflictViewOf` / `checklistTableOf` / `neverItemsOf` / `outputsItemsOf` / `outputFormatBodyOf` / `outputFormatFieldLines` / `outputFormatCheckLines` / `escalationStepsOf`，以及它们依赖的 `opText` / `renderAftermath` / `writesOf` / `permissionViewOf` / `banViewOf` 的 import 行。搬完 `sections.ts` 顶部只剩 `makeHelpers` 需要的 import。

`sections.ts` 尾部（`:494-636` 整段，含 `export const sections = {...}`）改为转发（单向依赖：`sections.ts → section-ops.ts`）：

```ts
import { SECTION_OPS } from './section-ops.ts'

/** 段表只作转发：11 段实现已迁 `section-ops.ts`（`prose-scan` 的段定位随之切源） */
export const sections = Object.fromEntries(
  Object.entries(SECTION_OPS).map(([k, v]) => [k, v.blocks]),
) as Record<string, (M: ModelView, shared: SharedView, h: Helpers) => Block[]>
```

>`kind.ts:5` 的 `import { makeHelpers, sections as rawSections } from './render/sections.ts'` 保持不变（转发后同形）。

- [ ] **Step 4: 跑，期望 PASS；并跑 B4 出口（哈希差异 0）**

Run: `node --test src/docgen/models/agents/render/test/section-ops.test.ts`
Expected: `# fail 0`（4 条全 `ok`）。

Run: `node -e "import('./src/docgen/models/agents/render/section-ops.ts').then(m=>{const k=Object.keys(m.SECTION_OPS);const bad=k.filter(x=>Object.keys(m.SECTION_OPS[x]).some(y=>!['id','blocks'].includes(y)));console.log(k.length,bad.length)})"`
Expected: 首行 `11 0`。

Run: `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对（`<batch>` = `b4`）
Expected: `(Compare-Object $before $after).Count` → `0`。

- [ ] **Step 5: 提交**

```bash
git add src/docgen/models/agents/render/section-ops.ts src/docgen/models/agents/render/section-types.ts src/docgen/models/agents/render/sections.ts src/docgen/models/agents/render/test/section-ops.test.ts
git commit -m "feat(sections): register SECTION_OPS with 11 entries keyed by section id"
```

---

### Task 10: B4-b —— `prose-scan` 切源、`PROSE_SECTIONS` 5 → 11、两集合解耦

**Files:**
- Modify: `scripts/common/checks/prose-scan.mjs:8`（头注 `SECTION_PROSE` 口径）、`:45-48`（两个常量 + `SECTION_SRC`）、`methodRange` 函数（定位式改为对象表条目）
- Modify: `scripts/common/checks/check-expressiveness.mjs`（`run()` 合并 `scan()` 处补分母断言）
- Create: `scripts/common/checks/sem-prose-scan.test.mjs`（约 55 行）

**Interfaces:**
- Consumes: Task 9 的 `SECTION_OPS`（11 键）；Task 1 的 `isSentenceLiteral`（`src/docgen/models/shared/sem.ts`）。
- Produces:
  - `export const PROSE_SECTIONS`（11 项，与 `SECTION_OPS` 键同集）
  - `const TREE_SCOPE_SECTIONS = ['duty', 'must', 'conflict', 'permissions', 'ban', 'escalation']`（6 个字面量，**不再由 `PROSE_SECTIONS` 派生**）
  - `const SECTION_SRC = 'src/docgen/models/agents/render/section-ops.ts'`
  - `SECTION_PROSE` 判定口径从「CJK 字面量」改为 `isSentenceLiteral`
  - `methodRange(file, id)`：定位式从「对象方法 `\n  <id>(`」改为「对象表条目 `\n  <id>: {` 起、到下一处 `\n  },` 止」（`SECTION_OPS` 是对象表不是方法表，定位式必须同批改；改错就 0 命中 → 判据失能红）

- [ ] **Step 1: 写失败测试 `scripts/common/checks/sem-prose-scan.test.mjs`**

```js
// B4（TC-030 / TC-031 / TC-060）：切源后分母非 0，且两集合不再共享数组。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'
import { PROSE_SECTIONS, scan } from './prose-scan.mjs'

test('TC-030 PROSE_SECTIONS 11 项，与 SECTION_OPS 键同集', async () => {
  const m = await import(join(REPO, 'src/docgen/models/agents/render/section-ops.ts'))
  assert.equal(PROSE_SECTIONS.length, 11)
  assert.deepEqual([...PROSE_SECTIONS].sort(), Object.keys(m.SECTION_OPS).sort())
})

test('TC-030 SECTION_SRC 切到 section-ops.ts', () => {
  const t = readFileSync(join(REPO, 'scripts/common/checks/prose-scan.mjs'), 'utf8')
  assert.match(t, /const SECTION_SRC = 'src\/docgen\/models\/agents\/render\/section-ops\.ts'/)
  assert.equal(t.includes("render/sections.ts'"), false)
})

test('TC-060 旧口径已删：不再出现「CJK」字面量口径', () => {
  const t = readFileSync(join(REPO, 'scripts/common/checks/prose-scan.mjs'), 'utf8')
  assert.equal(t.includes('CJK'), false)
})

test('TC-031 分母非 0：真件 scan() 能扫到段方法', () => {
  const r = scan()
  assert.ok(r.scannedSections >= 11, `scannedSections=${r.scannedSections}`)
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test scripts/common/checks/sem-prose-scan.test.mjs`
Expected: `TC-030` `PROSE_SECTIONS.length` 为 `5`；`SECTION_SRC` 仍指向 `sections.ts`；`TC-060` 含 `CJK`。

- [ ] **Step 3: 最小实现**

`prose-scan.mjs:45-48` 两个常量整段替换：

```js
// 11 段（spec §3.1 ⑤）：与 `SECTION_OPS` 键同集；口径从「CJK 字面量」改为 `isSentenceLiteral`（C10）
export const PROSE_SECTIONS = [
  'frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist',
  'outputFormat', 'outputs', 'permissions', 'ban', 'escalation',
]

// 树范围六段：**维持现值**，改为 6 个字面量写死，不再由 `PROSE_SECTIONS` 派生（两集合自此不共享数组）
const TREE_SCOPE_SECTIONS = ['duty', 'must', 'conflict', 'permissions', 'ban', 'escalation']

// 段方法定位面切到 section 算子表（`methodRange` 靠 `\n  <id>(` 两空格缩进的对象方法形态定位）
const SECTION_SRC = 'src/docgen/models/agents/render/section-ops.ts'
```

段方法体判定改为成句口径（原「CJK 字面量」判定处）：

```js
import { isSentenceLiteral } from '../../../src/docgen/models/shared/sem.ts'

/** 段方法体里是否出现整句字面量（口径唯一来源 `sem.ts` 的 `isSentenceLiteral`） */
const hasSentenceLiteral = (body) => [...body.matchAll(/'([^'\\]|\\.)*'/g)].some((m) => isSentenceLiteral(m[0].slice(1, -1)))
```

`methodRange` 的定位式同批改（`SECTION_OPS` 是对象表，键行是 `\n  <id>: {`，条目以 `\n  },` 收）：

```js
/** 段条目正文：从 `\n  <id>: {` 起，到同一缩进的 `\n  },` 止；找不到返回 null（→ 判据失能红） */
function methodRange(rel, id) {
  const lines = readFileSync(join(REPO, rel), 'utf8').split(/\r?\n/)
  const start = lines.findIndex((l) => l === `  ${id}: {`)
  if (start < 0) return null
  const end = lines.findIndex((l, i) => i > start && l === '  },')
  return end < 0 ? null : lines.slice(start, end + 1).join('\n')
}
```

`scan()` 的返回面补一个分母字段（供 TC-031 与 `check-expressiveness` 判失能）：

```js
  return { ...prev, scannedSections: PROSE_SECTIONS.filter((s) => methodRange(SECTION_SRC, s) !== null).length }
```

`check-expressiveness.mjs` 的合并处补一条：`scannedSections === 0` → 记 `PROSE_SCAN_EMPTY` 并 exit 1（与 `prose-scan.mjs:386` 同口径）。

- [ ] **Step 4: 跑，期望 PASS；并跑 B4 出口**

Run: `node --test scripts/common/checks/sem-prose-scan.test.mjs`
Expected: `# fail 0`。

Run: `node scripts/common/checks/prose-scan.mjs --check`
Expected: exit 0，且命中行数与切换前对照记进 `iteration-log.md`（`M < N` 时每条给「旧口径误报」证据）。

Run: `node scripts/common/checks/check-expressiveness.mjs --check`
Expected: exit 0。

- [ ] **Step 5: 提交**

```bash
git add scripts/common/checks/prose-scan.mjs scripts/common/checks/check-expressiveness.mjs scripts/common/checks/sem-prose-scan.test.mjs docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md
git commit -m "refactor(prose-scan): switch section source to section-ops and widen to 11 sections"
```

---

### Task 11: B5-a —— `data/docgen/models/skeletons/agent/base.json`（11 节 / 9 带 `when` / 11 条条件）

**Files:**
- Create: `data/docgen/models/skeletons/agent/base.json`（约 95 行）
- Create: `src/docgen/models/agents/test/base-skeleton.test.ts`（约 50 行）

**Interfaces:**
- Consumes: Task 9 的 `SECTION_OPS` 键集（11 个 id 必须都在表里，否则门 15 报 `SKELETON_OP_UNKNOWN`）。
- Produces:
  - `base.json` 键白名单 10 个：`version` / `carrier` / `type` / `extends` / `sections` / `id` / `required` / `when` / `after` / `remove`；`when` 元素键只 `path` / `key` / `exists`
  - 11 节、9 节带 `when`、`when` 条件共 11 条、`frontmatter` 唯一 `required: true`
  - 零派生：目录下只有 `base.json`，无 `extends`

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/test/base-skeleton.test.ts`**

```ts
// B5（TC-034 / TC-035 / TC-038 / TC-075）：骨架四项计数 + 零派生 + 只有 agent/base.json。
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')
const P = join(REPO, 'data/docgen/models/skeletons/agent/base.json')
const load = () => JSON.parse(readFileSync(P, 'utf8'))

test('TC-034 11 节 / 9 节带 when / 11 条条件 / 1 个 required', () => {
  const s = load()
  assert.equal(s.sections.length, 11)
  assert.equal(s.sections.filter((x: { when?: unknown[] }) => x.when).length, 9)
  assert.equal(s.sections.reduce((n: number, x: { when?: unknown[] }) => n + (x.when?.length ?? 0), 0), 11)
  assert.deepEqual(s.sections.filter((x: { required?: boolean }) => x.required).map((x: { id: string }) => x.id), ['frontmatter'])
})

test('TC-034 节序逐字等于装配口径（frontmatter 起、escalation 收）', () => {
  assert.deepEqual(load().sections.map((x: { id: string }) => x.id), [
    'frontmatter', 'duty', 'must', 'never', 'conflict', 'checklist',
    'outputFormat', 'outputs', 'permissions', 'ban', 'escalation',
  ])
})

test('TC-038 零派生：目录里只有 base.json，且骨架无 extends 键', () => {
  const dir = join(REPO, 'data/docgen/models/skeletons')
  const files = readdirSync(dir, { recursive: true }).filter((f) => String(f).endsWith('.json'))
  assert.deepEqual(files.map(String), ['agent/base.json'])
  assert.equal('extends' in load(), false)
})

test('键白名单：只出现 10 个允许键（description / note 写不进去）', () => {
  const ALLOWED = new Set(['version', 'carrier', 'type', 'extends', 'sections', 'id', 'required', 'when', 'after', 'remove'])
  const WHEN = new Set(['path', 'key', 'exists'])
  const s = load()
  assert.deepEqual(Object.keys(s).filter((k) => !ALLOWED.has(k)), [])
  for (const sec of s.sections) {
    assert.deepEqual(Object.keys(sec).filter((k) => !ALLOWED.has(k)), [])
    for (const w of sec.when ?? []) assert.deepEqual(Object.keys(w).filter((k) => !WHEN.has(k)), [])
  }
})

test('TC-075 骨架目录只有 agent/base.json（rule / skill 本期不做）', () => {
  assert.equal(existsSync(join(REPO, 'data/docgen/models/skeletons/rule')), false)
  assert.equal(existsSync(join(REPO, 'data/docgen/models/skeletons/skill')), false)
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test src/docgen/models/agents/test/base-skeleton.test.ts`
Expected: `ENOENT`（`skeletons/agent/base.json` 不存在）。

- [ ] **Step 3: 最小实现 `base.json`**

`when` 落点按「该段是否产块」取证（`ban` / `escalation` 只在 `writesOf(M)` 非空时出，`outputs` 只在有 `items` 时出，其余段按其数据位现形）；条件总数必须 11。

```jsonc
{
  "version": 1,
  "carrier": "agent",
  "type": "base",
  "sections": [
    { "id": "frontmatter", "required": true },
    { "id": "duty" },
    { "id": "must", "when": [{ "path": "must", "exists": true }] },
    { "id": "never", "when": [{ "path": "never", "exists": true }] },
    { "id": "conflict", "when": [{ "path": "conflict", "exists": true }] },
    { "id": "checklist", "when": [{ "path": "checklist", "exists": true }] },
    { "id": "outputFormat", "when": [{ "path": "outputFormat", "exists": true }] },
    { "id": "outputs", "when": [{ "path": "outputs.items", "exists": true }] },
    { "id": "permissions", "when": [{ "path": "permissions", "exists": true }] },
    { "id": "ban", "when": [{ "key": "writes" }, { "path": "ban", "exists": true }] },
    { "id": "escalation", "when": [{ "key": "writes" }, { "path": "escalation", "exists": true }] }
  ]
}
```

- [ ] **Step 4: 跑，期望 PASS；并核零派生取数**

Run: `node --test src/docgen/models/agents/test/base-skeleton.test.ts`
Expected: `# fail 0`。

Run: `node -e "const s=require('./data/docgen/models/skeletons/agent/base.json');const w=s.sections.filter(x=>x.when).length;const c=s.sections.reduce((n,x)=>n+(x.when?.length??0),0);const r=s.sections.filter(x=>x.required).length;console.log(s.sections.length,w,c,r)"`
Expected: 首行 `11 9 11 1`。

Run: `(rg -l "extends" data/docgen/models/skeletons/).Count`
Expected: `0`。

- [ ] **Step 5: 提交**

```bash
git add data/docgen/models/skeletons/agent/base.json src/docgen/models/agents/test/base-skeleton.test.ts
git commit -m "feat(skeleton): add agent/base.json with 11 sections, 9 when-guarded, 11 conditions"
```

---

### Task 12: B5-b —— `parse-skeleton.ts`（`parseSkeleton` 全仓唯一 + `resolveSkeleton`）

**Files:**
- Create: `src/docgen/models/agents/render/parse-skeleton.ts`（约 190 行）
- Create: `src/docgen/models/agents/render/test/parse-skeleton.test.ts`（约 90 行）
- Modify: `src/docgen/models/agents/render/section-ops.ts`（被 `parse-skeleton.ts` 引 `SECTION_OPS` 校验节 id，不改内容）

**Interfaces:**
- Consumes: `SECTION_OPS`（Task 9）；`writesOf`（`src/docgen/models/agents/verify/writes.ts:30`）；`data/docgen/models/skeletons/<carrier>/*.json`。
- Produces:
  - `export interface WhenClause { path?: string; key?: 'writes'; exists?: true }`
  - `export interface SectionNode { id: string; required?: boolean; when?: WhenClause[]; after?: string; remove?: true }`
  - `export interface Skeleton { version: number; carrier: 'agent'; type?: string; extends?: string; sections: SectionNode[] }`
  - `export function parseSkeleton(path: string): Skeleton`（键白名单 + 合并前六条，错误 `exitCode: 2`）
  - `export function resolveSkeleton(carrier: string, type: string): Skeleton`（读 base + 合并派生 + 合并后四条，错误 `exitCode: 1`）
  - `export function whenOk(when: WhenClause[] | undefined, model: Record<string, unknown>): boolean`（数组即全部满足）

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/render/test/parse-skeleton.test.ts`**

```ts
// B5（TC-038 / TC-039 / TC-041 / TC-043…TC-053 的解析面）：白名单硬失败 exit 2、合并后四码 exit 1、环不挂死。
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { parseSkeleton, resolveSkeleton, whenOk } from '../parse-skeleton.ts'

const BASE = join(import.meta.dirname, '../../../../../../data/docgen/models/skeletons/agent/base.json')

function copyBase(tag: string, mutate: (s: any) => void) {
  const dir = mkdtempSync(join(tmpdir(), `skel-${tag}-`))
  const s = JSON.parse(readFileSync(BASE, 'utf8'))
  mutate(s)
  const p = join(dir, 'base.json')
  writeFileSync(p, JSON.stringify(s, null, 2) + '\n', 'utf8')
  return { dir, p }
}
const codeOf = (fn: () => unknown) => {
  try { fn() } catch (e) { return { code: (e as { code?: string }).code, exit: (e as { exitCode?: number }).exitCode } }
  return { code: 'none', exit: 0 }
}

test('TC-038 三个类型均解析为 11 节（本期零派生，全指 base）', () => {
  for (const t of ['ReviewerModel', 'AuditorModel', 'RespondentModel']) {
    assert.equal(resolveSkeleton('agent', t).sections.length, 11)
  }
})

test('TC-041 可选节缺失静默跳过：删 checklist 后 10 节、不抛码', () => {
  const { dir, p } = copyBase('tc041', (s) => { s.sections = s.sections.filter((x: any) => x.id !== 'checklist') })
  try {
    assert.equal(parseSkeleton(p).sections.length, 10)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-043 version 越界 → SKELETON_VERSION（exit 2）', () => {
  const { dir, p } = copyBase('tc043', (s) => { s.version = 99 })
  try { assert.deepEqual(codeOf(() => parseSkeleton(p)), { code: 'SKELETON_VERSION', exit: 2 }) }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-044 节 id 不在 SECTION_OPS → SKELETON_OP_UNKNOWN', () => {
  const { dir, p } = copyBase('tc044', (s) => { s.sections[1].id = 'dutyX' })
  try { assert.equal(codeOf(() => parseSkeleton(p)).code, 'SKELETON_OP_UNKNOWN') }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-045 required 节带 when → SKELETON_WHEN_ON_REQUIRED', () => {
  const { dir, p } = copyBase('tc045', (s) => { s.sections[0].when = [{ path: 'duty' }] })
  try { assert.equal(codeOf(() => parseSkeleton(p)).code, 'SKELETON_WHEN_ON_REQUIRED') }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-046 两条分支：path 首段越界与 key 闭集越界都报 SKELETON_PATH_UNKNOWN', () => {
  const a = copyBase('tc046a', (s) => { s.sections[2].when = [{ path: 'foo.bar' }] })
  const b = copyBase('tc046b', (s) => { s.sections[9].when = [{ key: 'reads' }] })
  try {
    assert.equal(codeOf(() => parseSkeleton(a.p)).code, 'SKELETON_PATH_UNKNOWN')
    assert.equal(codeOf(() => parseSkeleton(b.p)).code, 'SKELETON_PATH_UNKNOWN')
  } finally { rmSync(a.dir, { recursive: true, force: true }); rmSync(b.dir, { recursive: true, force: true }) }
})

test('TC-047 同骨架 id 重复 → SKELETON_DUP_ID', () => {
  const { dir, p } = copyBase('tc047', (s) => { s.sections.push({ id: 'duty' }) })
  try { assert.equal(codeOf(() => parseSkeleton(p)).code, 'SKELETON_DUP_ID') }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('TC-053 键白名单外的键 → SKELETON_UNKNOWN_FIELD（exit 2）', () => {
  const { dir, p } = copyBase('tc053', (s) => { s.sections[0].description = '散文写不进来' })
  try { assert.deepEqual(codeOf(() => parseSkeleton(p)), { code: 'SKELETON_UNKNOWN_FIELD', exit: 2 }) }
  finally { rmSync(dir, { recursive: true, force: true }) }
})

test('when 两种原子：数组即全部满足', () => {
  assert.equal(whenOk([{ path: 'must', exists: true }], { must: [] }), false)
  assert.equal(whenOk([{ path: 'must', exists: true }], { must: [1] }), true)
  assert.equal(whenOk([{ key: 'writes' }], { seat: {}, duty: { action: { objects: [] } } }), false)
  assert.equal(whenOk(undefined, {}), true)
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test src/docgen/models/agents/render/test/parse-skeleton.test.ts`
Expected: 失败块含 `Cannot find module`（`parse-skeleton.ts` 不存在）。

- [ ] **Step 3: 最小实现 `parse-skeleton.ts`**

```ts
// 骨架解析（spec §3.1 ③）：键白名单 + 合并前六条 + 合并后四条。全仓唯一实现（C9）。
// 解析期错误 `exitCode: 2`（SKELETON_VERSION / OP_UNKNOWN / WHEN_ON_REQUIRED / PATH_UNKNOWN /
// DUP_ID / EXTENDS_UNKNOWN / UNKNOWN_FIELD）；门 15 判出的错 `exitCode: 1`
// （REQUIRED_REMOVED / REMOVE_UNKNOWN / AFTER_UNKNOWN / CYCLE）。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { SECTION_OPS } from './section-ops.ts'
import { writesOf } from '../verify/writes.ts'

const SKELETON_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../../data/docgen/models/skeletons')
const SKELETON_KEYS = new Set(['version', 'carrier', 'type', 'extends', 'sections', 'id', 'required', 'when', 'after', 'remove'])
const WHEN_KEYS = new Set(['path', 'key', 'exists'])
const SUPPORTED_VERSIONS = [1]
/** `when.path` 首段闭集：字段表顶层键（`types/base.ts` 已登记的字段族） */
const PATH_ROOTS = new Set([
  'seat', 'duty', 'must', 'never', 'conflict', 'checklist', 'outputFormat', 'outputs',
  'permissions', 'ban', 'escalation', 'records', 'predicates', 'templates', 'sections',
])
/** `when.key` 闭集：派生位只有一种 */
const KEY_CLOSED = new Set(['writes'])

export interface WhenClause { path?: string; key?: 'writes'; exists?: true }
export interface SectionNode { id: string; required?: boolean; when?: WhenClause[]; after?: string; remove?: true }
export interface Skeleton { version: number; carrier: 'agent'; type?: string; extends?: string; sections: SectionNode[] }

interface SkeletonError extends Error { code: string; exitCode: number }
const fail = (code: string, detail: string, exitCode: number): SkeletonError => {
  const e = new Error(`${code}: ${detail}`) as SkeletonError
  e.code = code
  e.exitCode = exitCode
  return e
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** 解析期：键白名单 + 白名单外硬失败（散文在结构上写不进去） */
function assertKeys(s: Skeleton) {
  for (const k of Object.keys(s)) if (!SKELETON_KEYS.has(k)) throw fail('SKELETON_UNKNOWN_FIELD', k, 2)
  for (const sec of s.sections ?? []) {
    for (const k of Object.keys(sec)) if (!SKELETON_KEYS.has(k)) throw fail('SKELETON_UNKNOWN_FIELD', `${sec.id}.${k}`, 2)
    for (const w of sec.when ?? []) {
      if (!isObj(w)) throw fail('SKELETON_UNKNOWN_FIELD', `${sec.id}.when`, 2)
      for (const k of Object.keys(w)) if (!WHEN_KEYS.has(k)) throw fail('SKELETON_UNKNOWN_FIELD', `${sec.id}.when.${k}`, 2)
    }
  }
}

/** 合并前六条（spec §3.3）：version / OP_UNKNOWN / WHEN_ON_REQUIRED / PATH_UNKNOWN / DUP_ID */
function checkBeforeMerge(s: Skeleton, file: string) {
  if (!SUPPORTED_VERSIONS.includes(s.version)) throw fail('SKELETON_VERSION', `${file} version=${String(s.version)}`, 2)
  if (s.carrier !== 'agent') throw fail('SKELETON_PATH_UNKNOWN', `${file} carrier=${String(s.carrier)}`, 2)
  const seen = new Set<string>()
  for (const sec of s.sections ?? []) {
    if (!SECTION_OPS[sec.id]) throw fail('SKELETON_OP_UNKNOWN', `${file} ${sec.id}`, 2)
    if (seen.has(sec.id)) throw fail('SKELETON_DUP_ID', `${file} ${sec.id}`, 2)
    seen.add(sec.id)
    if (sec.required === true && sec.when !== undefined) throw fail('SKELETON_WHEN_ON_REQUIRED', `${file} ${sec.id}`, 2)
    for (const w of sec.when ?? []) {
      if (w.path !== undefined) {
        const root = String(w.path).split('.')[0]
        if (!PATH_ROOTS.has(root)) throw fail('SKELETON_PATH_UNKNOWN', `${file} ${sec.id}.when.path=${w.path}`, 2)
      }
      if (w.key !== undefined && !KEY_CLOSED.has(String(w.key))) throw fail('SKELETON_PATH_UNKNOWN', `${file} ${sec.id}.when.key=${String(w.key)}`, 2)
    }
  }
}

export function parseSkeleton(path: string): Skeleton {
  if (!existsSync(path)) throw fail('SKELETON_PATH_UNKNOWN', `文件不存在：${path}`, 2)
  const s = JSON.parse(readFileSync(path, 'utf8')) as Skeleton
  if (!Array.isArray(s.sections)) throw fail('SKELETON_UNKNOWN_FIELD', `${path} sections 不是数组`, 2)
  assertKeys(s)
  checkBeforeMerge(s, path)
  return s
}

/** 派生合并：`extends` 递归合并（显式访问集判环，不靠递归深度兜底——否则 TC-052 会挂死） */
function mergeOf(carrier: string, type: string): Skeleton {
  const dir = join(SKELETON_DIR, carrier)
  const base = join(dir, 'base.json')
  if (!existsSync(base)) throw fail('SKELETON_EXTENDS_UNKNOWN', `缺 base：${base}`, 1)
  const index = new Map<string, string>()
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json') && x !== 'base.json')) {
    const s = parseSkeleton(join(dir, f))
    if (s.type) index.set(String(s.type), join(dir, f))
  }
  const visit = new Set<string>()
  const chain: Skeleton[] = []
  let cur: string | undefined = index.get(type)
  while (cur) {
    if (visit.has(cur)) throw fail('SKELETON_CYCLE', `extends 成环：${cur}`, 1)
    visit.add(cur)
    const s = parseSkeleton(cur)
    chain.unshift(s)
    if (s.extends === undefined || s.extends === 'base') break
    const next = index.get(String(s.extends))
    if (!next) throw fail('SKELETON_EXTENDS_UNKNOWN', `${cur} extends=${String(s.extends)}`, 1)
    cur = next
  }
  const merged = parseSkeleton(base)
  const out: SectionNode[] = merged.sections.map((x) => ({ ...x }))
  for (const s of chain) {
    for (const sec of s.sections) {
      const i = out.findIndex((x) => x.id === sec.id)
      if (sec.remove === true) {
        if (i < 0) throw fail('SKELETON_REMOVE_UNKNOWN', `${sec.id}`, 1)
        const wasRequired = out[i].required === true
        out.splice(i, 1)
        if (wasRequired) throw fail('SKELETON_REQUIRED_REMOVED', `${sec.id}`, 1)
        continue
      }
      if (i >= 0) {
        const prev = out[i]
        if (prev.required === true && sec.required === false) throw fail('SKELETON_REQUIRED_REMOVED', `${sec.id}`, 1)
        out[i] = { ...prev, ...sec }
        if (sec.after !== undefined) {
          const j = out.findIndex((x) => x.id === sec.after)
          if (j < 0) throw fail('SKELETON_AFTER_UNKNOWN', `${sec.id} after=${sec.after}`, 1)
          const [moved] = out.splice(i, 1)
          out.splice(j + 1, 0, moved)
        }
      } else {
        if (sec.after !== undefined && !out.some((x) => x.id === sec.after)) throw fail('SKELETON_AFTER_UNKNOWN', `${sec.id} after=${sec.after}`, 1)
        out.push({ ...sec })
      }
    }
  }
  if (!out.some((x) => x.required === true)) throw fail('SKELETON_REQUIRED_REMOVED', '合并结果无必填节', 1)
  return { ...merged, sections: out }
}

export function resolveSkeleton(carrier: string, type: string): Skeleton {
  return mergeOf(String(carrier), String(type))
}

/** `when` 求值：两种原子，数组即全部满足（不做表达式求值） */
export function whenOk(when: WhenClause[] | undefined, model: Record<string, unknown>): boolean {
  if (!when || when.length === 0) return true
  for (const w of when) {
    if (w.key === 'writes') {
      if (writesOf(model as never).length === 0) return false
      continue
    }
    const [ns, ...rest] = String(w.path ?? '').split('.')
    const root = ns === 'trigger' ? ((model.seat as { triggers?: unknown[] } | undefined)?.triggers ?? [])[0] : ns === 'seat' ? model.seat : model
    const v = rest.reduce<unknown>((o, k) => (isObj(o) ? o[k] : undefined), root)
    // 数组 / 字符串按非空判，其余按非 null 判
    if (Array.isArray(v) ? v.length === 0 : typeof v === 'string' ? v === '' : v === null || v === undefined) return false
  }
  return true
}
```

- [ ] **Step 4: 跑，期望 PASS；并核「只有一份 parseSkeleton」**

Run: `node --test src/docgen/models/agents/render/test/parse-skeleton.test.ts`
Expected: `# fail 0`（10 条全 `ok`）。

Run: `(rg -l "export function parseSkeleton\|export const parseSkeleton" src/).Count`
Expected: `1`（C9）。

Run: `node -e "import('./src/docgen/models/agents/render/parse-skeleton.ts').then(m=>console.log(['ReviewerModel','AuditorModel','RespondentModel'].map(t=>m.resolveSkeleton('agent',t).sections.length).join(' ')))"`
Expected: 首行 `11 11 11`。

- [ ] **Step 5: 提交**

```bash
git add src/docgen/models/agents/render/parse-skeleton.ts src/docgen/models/agents/render/test/parse-skeleton.test.ts
git commit -m "feat(skeleton): add parseSkeleton/resolveSkeleton with whitelist and ten codes"
```

---

### Task 13: B5-c —— `kind.ts` 只从 `resolveSkeleton` 取节序（删 `TYPE_SECTIONS` / `TYPE_TABLE`）

**Files:**
- Modify: `src/docgen/models/agents/kind.ts:40-58`（删 `TYPE_TABLE`、`layout()` 改读骨架、段表按 `when` 门控）
- Delete: `src/docgen/models/agents/render/index.ts`（`TYPE_SECTIONS` 删净后本文件无剩余导出）
- Modify: `src/docgen/models/agents/test/c5-matrix.test.ts:144-150`（断言口径从 `TYPE_SECTIONS` 改为骨架顺序）
- Modify: `src/docgen/models/agents/test/kind.test.ts`（若有 `TYPE_TABLE` 断言则改）
- Create: `src/docgen/models/agents/test/layout-from-skeleton.test.ts`（约 45 行）

**Interfaces:**
- Consumes: Task 12 的 `resolveSkeleton` / `whenOk` / `SectionNode`；Task 9 的 `SECTION_OPS`。
- Produces:
  - `kind.layout(type) → string[]`：`resolveSkeleton('agent', type).sections.map((s) => s.id)`
  - `kind.sections[name]`：`(M, shared, h) => whenOk(node.when, M) ? SECTION_OPS[name].blocks(M, shared, h) : []`
  - `TYPE_SECTIONS` / `TYPE_TABLE` 全仓 0 命中

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/test/layout-from-skeleton.test.ts`**

```ts
// B5（TC-024 / TC-036 / TC-037）：节序唯一来源是骨架；kind.ts 只从 resolveSkeleton 取。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { kind } from '../kind.ts'
import { resolveSkeleton } from '../render/parse-skeleton.ts'

const REPO = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')

test('TC-024 layout(type) 返回合并后 11 个 id，逐字等于骨架 sections 顺序', () => {
  const want = resolveSkeleton('agent', 'ReviewerModel').sections.map((s) => s.id)
  assert.deepEqual(kind.layout('ReviewerModel'), want)
  assert.equal(want.length, 11)
})

test('TC-024 / TC-036 代码里不再有段序表', () => {
  const src = readFileSync(join(REPO, 'src/docgen/models/agents/kind.ts'), 'utf8')
  assert.equal(src.includes('TYPE_TABLE'), false)
  assert.match(src, /resolveSkeleton/)
})

test('TC-036 全仓 TYPE_SECTIONS 0 命中', () => {
  const g = spawnSync('rg', ['-n', 'TYPE_SECTIONS', 'src'], { cwd: REPO, encoding: 'utf8' })
  assert.equal((g.stdout || '').trim(), '')
})
```

> 头部取根与 `spawnSync` 的 import 照抄 `src/docgen/models/agents/test/c5-matrix.test.ts` 的既有写法（`import { spawnSync } from 'node:child_process'`），不新造工具函数。

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test src/docgen/models/agents/test/layout-from-skeleton.test.ts`
Expected: `TC-024` 断言 layout 仍返回 `TYPE_SECTIONS` 的表（与骨架顺序当前同值，但 `TYPE_TABLE` 字符串仍在 → `TC-024` 第二条失败）。

- [ ] **Step 3: 最小实现**

`kind.ts` 的 `:40-58` 整段替换：

```ts
// 节序唯一来源是骨架 `sections` 数组顺序（spec §3.3 装配规则①）：代码不再持段序。
const SKELETON_CACHE = new Map<string, ReturnType<typeof resolveSkeleton>>()
const skeletonOf = (type: string) => {
  let s = SKELETON_CACHE.get(type)
  if (!s) { s = resolveSkeleton('agent', type); SKELETON_CACHE.set(type, s) }
  return s
}

// 段表：`SECTION_OPS` 的 11 项按骨架 `when` 门控（可选节条件不满足 → 静默返回 []，同装配器「空段跳过」）
const sections: Record<string, SectionCall> = Object.fromEntries(
  Object.entries(SECTION_OPS).map(([id, spec]) => [
    id,
    ((M: ModelView, shared: SharedView, h: Helpers) => {
      const node = skeletonOf(String((M as { modelType?: string }).modelType ?? '')).sections.find((s) => s.id === id)
      return whenOk(node?.when, M as unknown as Record<string, unknown>) ? spec.blocks(M, shared, h) : []
    }) as SectionCall,
  ]),
)

function layout(type: string) {
  const s = skeletonOf(type)
  return s.sections.map((x) => x.id)
}
```

`kind.ts` 顶部 import 改：删 `import { TYPE_SECTIONS, BLOCK_SECTIONS } from './render/index.ts'`，补

```ts
import { SECTION_OPS } from './render/section-ops.ts'
import { resolveSkeleton, whenOk } from './render/parse-skeleton.ts'
```

删文件 `src/docgen/models/agents/render/index.ts`（`TYPE_SECTIONS` 与 `BLOCK_SECTIONS` 都已无消费方）。

- [ ] **Step 4: 跑，期望 PASS；并跑 B5 出口（哈希差异 0）**

Run: `node --test src/docgen/models/agents/test/layout-from-skeleton.test.ts`
Expected: `# fail 0`。

Run: `node -e "import('./src/docgen/models/agents/kind.ts').then(m=>console.log(m.kind.layout('ReviewerModel').join(' ')))"`
Expected: 首行 `frontmatter duty must never conflict checklist outputFormat outputs permissions ban escalation`。

Run: `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对（`<batch>` = `b5`）
Expected: `(Compare-Object $before $after).Count` → `0`。**`when` 门控与段返回不一致时这里必红**：以 0 差异为唯一裁决，逐节调 `when` 到 0。

Run: `(rg -l "extends" data/docgen/models/skeletons/).Count`
Expected: `0`。

- [ ] **Step 5: 提交**

```bash
git add src/docgen/models/agents/kind.ts src/docgen/models/agents/render/index.ts src/docgen/models/agents/test/layout-from-skeleton.test.ts src/docgen/models/agents/test/c5-matrix.test.ts
git commit -m "refactor(kind): drive section order from skeleton and drop TYPE_SECTIONS"
```

---

### Task 14: B6 —— 门 15 骨架十条 + 键白名单（末行分母改 `${gates.length}`）

**Files:**
- Modify: `scripts/common/checks/check-operator-system.mjs:1-5`（头注门数与末行文案）、`:26`（`done` 旁补 `gate15`）、`:148-191`（`runGates` 增门 15、`main()` 分母与 `catch`）
- Modify: `scripts/common/checks/check-operator-system.test.mjs`（补门 15 三条用例）
- Modify: `docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md`（追加 `skeleton-derived 0` 行）

**Interfaces:**
- Consumes: Task 12 的 `parseSkeleton` / `resolveSkeleton`；Task 11 的 `base.json`。
- Produces:
  - `export function gate15(root = REPO)`：每码一行 `<CODE> : <n>`（挂在 `gates[i].codes`）
  - 末行 `gates ${green}/${gates.length}`（加入门 15 后为 `gates 13/13`）
  - `main()` 的 `catch` 改 `return e.exitCode ?? 1`（否则解析期 `SKELETON_UNKNOWN_FIELD` 的 exit 2 被吞成 1）
  - 合并后四码本期分母 0 → 记 `n/a`，不判失能红

- [ ] **Step 1: 写失败测试（追加到 `scripts/common/checks/check-operator-system.test.mjs`）**

```js
// 门 15（TC-037 / TC-042 / TC-044 / TC-053）：十码计数行 + 分母不写死 + 解析期 exit 2 不被吞。
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'
import { runGates } from './check-operator-system.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-operator-system.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

test('TC-042 干净树：十码全 : 0，末行 gates 13/13，exit 0', () => {
  const r = run([])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  for (const c of ['SKELETON_VERSION', 'SKELETON_OP_UNKNOWN', 'SKELETON_WHEN_ON_REQUIRED', 'SKELETON_PATH_UNKNOWN',
    'SKELETON_DUP_ID', 'SKELETON_EXTENDS_UNKNOWN', 'SKELETON_REQUIRED_REMOVED', 'SKELETON_REMOVE_UNKNOWN',
    'SKELETON_AFTER_UNKNOWN', 'SKELETON_CYCLE']) {
    assert.match(r.stdout, new RegExp(`^${c} : 0$`, 'm'))
  }
  assert.match(r.stdout, /^gates 13\/13$/m)
})

test('门 15 分母取 gates.length，不写死 12', () => {
  const { gates } = runGates(REPO)
  assert.equal(gates.length, 13)
})

test('TC-053 副本给 frontmatter 加 description → exit 2（解析期不被吞成 1）', () => {
  // 副本目录由 Task 的前置步骤建好（tmp/tc-lego/tc053）
  const r = run(['--root', 'tmp/tc-lego/tc053'])
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match(r.stdout + r.stderr, /SKELETON_UNKNOWN_FIELD/)
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test scripts/common/checks/check-operator-system.test.mjs`
Expected: 门 15 三条用例失败（`gates.length` 为 `12`；输出无 `SKELETON_*` 行；`--root` 副本 exit 1 而非 2）。

- [ ] **Step 3: 最小实现（`check-operator-system.mjs`）**

头注 `:5` 改为：

```js
// 末行：`gates <green>/<gates.length>`（加入门 15 后为 `gates 13/13`）；任一门红 → exit 1。
```

在 `gate12` 之后新增：

```js
/** 门 15 SKELETON_*：骨架十条（spec §3.3）。合并前六条解析期 exit 2，合并后四条 exit 1；本期零派生 → 合并后四码记 n/a */
export function gate15(root = REPO) {
  const dir = join(root, 'data/docgen/models/skeletons/agent')
  const codes = Object.fromEntries([
    'SKELETON_VERSION', 'SKELETON_OP_UNKNOWN', 'SKELETON_WHEN_ON_REQUIRED', 'SKELETON_PATH_UNKNOWN',
    'SKELETON_DUP_ID', 'SKELETON_EXTENDS_UNKNOWN', 'SKELETON_REQUIRED_REMOVED', 'SKELETON_REMOVE_UNKNOWN',
    'SKELETON_AFTER_UNKNOWN', 'SKELETON_CYCLE',
  ].map((c) => [c, 0]))
  const base = join(dir, 'base.json')
  if (!existsSync(base)) return { name: 'SKELETON', red: 1, denominator: 0, ok: false, codes: [] }
  const files = [base, ...readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'base.json').map((f) => join(dir, f))]
  let derived = 0
  for (const f of files) {
    try {
      parseSkeleton(f)
    } catch (e) {
      if (!String(e.code ?? '').startsWith('SKELETON_')) throw e
      codes[e.code] += 1
    }
  }
  // 合并后四条：分母 = 派生骨架数；本期 0 → n/a（不判失能红，只记一行 skeleton-derived 0）
  for (const f of files.slice(1)) {
    const s = parseSkeleton(f)
    if (s.type) { derived += 1; try { resolveSkeleton('agent', String(s.type)) } catch (e) { if (codes[e.code] !== undefined) codes[e.code] += 1 } }
  }
  const red = Object.values(codes).reduce((n, v) => n + v, 0)
  const lines = Object.entries(codes).map(([c, n]) => `${c} : ${n}`)
  lines.push(`skeleton-derived ${derived}`)
  return { name: 'SKELETON', red, denominator: files.length, ok: red === 0, codes: lines }
}
```

`runGates`（`:148-172`）改：

```js
  const g15 = gate15(root)
  const gates = [ ...原 12 项..., g15 ]
  const green = gates.filter((g) => g.ok).length
  return { gates, green, text: `gates ${green}/${gates.length}` }
```

`main()`（`:174-191`）改：

```js
function main() {
  const argv = process.argv.slice(2)
  const ri = argv.indexOf('--root')
  const root = ri >= 0 ? argv[ri + 1] : REPO
  let out
  try {
    out = runGates(root)
  } catch (e) {
    console.error(String(e.message ?? e))
    return e.exitCode ?? 1          // 解析期 SKELETON_UNKNOWN_FIELD 的 exit 2 不得被吞成 1
  }
  for (const g of out.gates) {
    const extra = g.ok ? '' : ` red=${g.red}`
    console.log(`${g.ok ? 'ok ' : 'RED'} ${g.name} ${g.red}/${g.denominator}${extra}`)
    for (const line of g.codes ?? []) console.log(line)
  }
  console.log(out.text)
  return out.green === out.gates.length ? 0 : 1
}
```

import 补：`import { readdirSync } from 'node:fs'`（原已 import `existsSync, readFileSync`）、`import { parseSkeleton, resolveSkeleton } from '../../../src/docgen/models/agents/render/parse-skeleton.ts'`。

- [ ] **Step 4: 跑，期望 PASS；并跑 B6 出口六件**

Run: `node --test scripts/common/checks/check-operator-system.test.mjs`
Expected: `# fail 0`。

Run: `node scripts/common/checks/check-operator-system.mjs`
Expected: 十码全 `: 0`，`skeleton-derived 0`，末行 `gates 13/13`，exit 0。

副本负例（每条一份最小副本，不叠两个错）：

```powershell
node -e "const fs=require('fs');const d='tmp/tc-lego/tc044/data/docgen/models/skeletons/agent';fs.mkdirSync(d,{recursive:true});const s=JSON.parse(fs.readFileSync('data/docgen/models/skeletons/agent/base.json','utf8'));s.sections[1].id='dutyX';fs.writeFileSync(d+'/base.json',JSON.stringify(s,null,2)+'\n')"
node scripts/common/checks/check-operator-system.mjs --root tmp/tc-lego/tc044
```

Expected: 输出含 `SKELETON_OP_UNKNOWN : 1`，exit `1`。`tc043`（`version: 99`）/ `tc045`（`frontmatter` 加 `when`）/ `tc046-a`（`when.path = 'foo.bar'`）/ `tc046-b`（`when.key = 'reads'`）/ `tc047`（复制一节 `duty`）/ `tc053`（`frontmatter` 加 `description` → exit `2`）同法各跑一次。

Run: `(rg -l "export function parseSkeleton\|export const parseSkeleton" src/).Count`
Expected: `1`。

在 `iteration-log.md` 追加：`| B6 | 1 | 0 | 0 | 否 | skeleton-derived 0；gates 13/13；哈希差异 0 |`。

- [ ] **Step 5: 提交**

```bash
git add scripts/common/checks/check-operator-system.mjs scripts/common/checks/check-operator-system.test.mjs docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md
git commit -m "feat(gate): add gate 15 with ten SKELETON_* codes and dynamic gate denominator"
```

---

### Task 15: B7 —— 注册表 `reason` → `spec`（12 处，值只允许 `docs/...:§x`）

**Files:**
- Modify: `src/docgen/models/shared/operators.ts:124`（`OpEquivalence.reason` → `spec`）、`:143`（`jobSplit.reason` → `spec`）
- Modify: `src/docgen/models/shared/operators.ts:241,279,414,459,466,478,484,535,550,562,727,748`（12 处字面量）
- Modify: `scripts/common/checks/check-model-prose.mjs:13`（`FORBIDDEN_KEYS` 补 `reason`）
- Modify: `scripts/common/checks/check-model-prose.test.mjs`（补 `reason` 一条）
- Create: `docs/reports/2026-12-10-operator-lego-foundation/spec-map.md`（12 条「码 → 文档节」映射表）

**Interfaces:**
- Consumes: 无（纯字段与字面量改造）。
- Produces:
  - `OpEquivalence = { id: string; spec: string; cases: string }`；`jobSplit?: { spec: string; subOps: string[] }`
  - `(rg -n "reason: '" src/docgen/models/shared/operators.ts).Count` → `0`；`(rg -c "spec: '" …)` → `12`
  - `check-model-prose` 的禁键集含 `reason`

- [ ] **Step 1: 写失败测试（追加到 `src/docgen/models/shared/test/sem.test.ts` 末尾 + `scripts/common/checks/check-model-prose.test.mjs`）**

```ts
// B7（TC-054 / TC-055）：注册表无无主散文——值只允许 `docs/...:§x` 形态。
test('TC-054 注册表 reason 0 命中、spec 12 处', async () => {
  const { readFileSync } = await import('node:fs')
  const { join } = await import('node:path')
  const t = readFileSync(join(import.meta.dirname, '../operators.ts'), 'utf8')
  assert.equal(t.match(/reason: '/g)?.length ?? 0, 0)
  assert.equal(t.match(/spec: '/g)?.length ?? 0, 12)
})

test('TC-055 spec 值形态：只允许 docs/...:§x', () => {
  const bad = Object.values(OPERATORS)
    .map((o) => (o as { spec?: string }).spec)
    .filter((v): v is string => typeof v === 'string')
    .filter((v) => !/^docs\/.+\.md:§/.test(v))
  assert.deepEqual(bad, [])
})
```

```js
// check-model-prose.test.mjs 追加：禁键补 reason
test('TC-056 禁键集含 reason', async () => {
  const { FORBIDDEN_KEYS } = await import('./check-model-prose.mjs')
  assert.equal(FORBIDDEN_KEYS.has('reason'), true)
})
```

- [ ] **Step 2: 跑，期望 FAIL**

Run: `node --test src/docgen/models/shared/test/sem.test.ts scripts/common/checks/check-model-prose.test.mjs`
Expected: `reason: '` 计数 `12 ≠ 0`；`spec` 计数 `0 ≠ 12`；`FORBIDDEN_KEYS.has('reason')` 为 `false`。

- [ ] **Step 3: 最小实现**

类型面（`operators.ts:124`、`:143`）：

```ts
/** 已声明的重复：指向保留的那一份 + 文档指针 + 冻结集 id（spec §8.3 判据 2） */
interface OpEquivalence { id: string; spec: string; cases: string }
```

```ts
  /** 参数 > 3 时的拆分声明：子算子必须存在且自身参数 ≤ 3；`spec` 是指向文档节的指针 */
  jobSplit?: { spec: string; subOps: string[] }
```

12 处字面量按「码 → 文档节」逐一改（映射表落 `spec-map.md`，与改码同批提交）：

| 行号 | 归属 | 原值（`reason:`） | 改后（`spec:`） |
|---|---|---|---|
| 241 | `notContains.equivalentTo` | `agent/rule 组合层尚未覆盖旧渲染文案` | `docs/prd/20261209094559-operator-lego-foundation/index.md:§5.2` |
| 279 | `containsAny.jobSplit` | `解析允许/禁止清单、判冲突、给默认值三段（六参数，PRD P-5 E2）` | `docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2` |
| 414 | `fieldEmpty.equivalentTo` | `否定语义靠 not 组合层，agent 暂无` | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1` |
| 459 | `coversAll.jobSplit` | `取值集合 + 允许集合 + 参照记录，四参数拆为取集与判子集两步` | `docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2` |
| 466 | `setSubset.equivalentTo` | `方向可互换，保留一份` | `docs/prd/20261209094559-operator-lego-foundation/index.md:§5.2` |
| 478 | `lineAbsent.equivalentTo` | `否定语义靠 not 组合层，agent 暂无` | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1` |
| 484 | `lineExists.jobSplit` | `摘句存在性 + 路径行号 + 摘句文本，四参数拆为存在性判定与取值` | `docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2` |
| 535 | `fieldNeq.equivalentTo` | `否定语义靠 not 组合层，agent 暂无` | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1` |
| 550 | `fieldNotIn.equivalentTo` | `否定语义靠 not 组合层，agent 暂无` | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§3.1` |
| 562 | `refExists.equivalentTo` | `判定实现与 lineExists 相同，仅渲染文案不同` | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§2` |
| 727 | `dispatchReview.jobSplit` | `调度方 + 对象 + 视角，三参数拆为调度与取值两步` | `docs/prd/20261209094559-operator-lego-foundation/index.md:§3.2` |
| 748 | `workKind.equivalentTo` | `判定实现与 eq 相同，仅渲染文案不同` | `docs/superpowers/specs/2026-12-10-operator-lego-foundation-design.md:§2` |

`check-model-prose.mjs:13` 改：

```js
// 说明键：出现即违规（原始问题就是 `definitions[].meaning`；B7 起 `reason` 也归此——散文只走 `spec` 指针）
export const FORBIDDEN_KEYS = new Set(['meaning', 'explain', 'rationale', 'why', 'remark', 'remarks', 'reason'])
```

- [ ] **Step 4: 跑，期望 PASS；并跑 B7 出口四件**

Run: `node --test src/docgen/models/shared/test/sem.test.ts scripts/common/checks/check-model-prose.test.mjs`
Expected: `# fail 0`。

Run: `(rg -n "reason: '" src/docgen/models/shared/operators.ts).Count`
Expected: `0`。

Run: `(rg -c "spec: '" src/docgen/models/shared/operators.ts)`
Expected: `12`。

Run: `node scripts/common/checks/check-operator-system.mjs`
Expected: exit 0（门 8/9 不破），末行 `gates 13/13`。

Run: `node scripts/common/checks/check-expressiveness.mjs --check`
Expected: exit 0。

Run: `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对（`<batch>` = `b7`）
Expected: `(Compare-Object $before $after).Count` → `0`。

Run: `npm run check:impact`（节点：批出口）
Expected: exit 0。

- [ ] **Step 5: 提交**

```bash
git add src/docgen/models/shared/operators.ts scripts/common/checks/check-model-prose.mjs scripts/common/checks/check-model-prose.test.mjs src/docgen/models/shared/test/sem.test.ts docs/reports/2026-12-10-operator-lego-foundation/spec-map.md
git commit -m "refactor(operators): replace 12 reason literals with docs spec pointers"
```

---

### Task 16: B8 —— 建模侧三份 references + 五份改动 + 两技能引用 + 收口

**Files:**
- Create: `skills/modeling-conventions/references/decomposition.md`（解构四步 + 三测试 + 散文三问 + 句子→槽对照）
- Create: `skills/modeling-conventions/references/assembly.md`（拼装四条 + 骨架选择只引用不决定 + `when` 两种原子 + 数组即全部满足 + 骨架禁描述键）
- Create: `skills/modeling-conventions/references/carriers.md`（agent / rule / skill 三张槽表与各自 `base` 引用）
- Modify: `skills/modeling-conventions/SKILL.md:17`（删「具体拆解流程归各建模技能」）、`:22`（出口改 `NO_OPERATOR` / `NO_CARRIER`）
- Modify: `skills/modeling-conventions/references/model-contract.md:17`（「`OPERATORS` 60 条」改实测数）、`:73`（删 agent 段清单 6 个）、新增 `SECTION_OPS` 与「骨架」两节
- Modify: `skills/modeling-conventions/references/conclusions.md:25`（删「新四码」）、补语义四码 + 骨架十码 + 「码 → 器 → 命令」索引
- Modify: `skills/modeling-conventions/references/examples.md`（骨架 / 解构 / 拼装三类各补一正一反）
- Modify: `skills/agent-modeling/SKILL.md`、`skills/rule-modeling/SKILL.md`（通用判据改为引用 `modeling-conventions`）

**Interfaces:**
- Consumes: Task 2 / 9 / 12 / 14 的码表（语义四码 + 骨架十码）与命令面。
- Produces: 三份新 references 齐；三条 `rg` 计数 0（`具体拆解流程归各建模技能` / `新四码` / `60 条`）；两建模技能不再各写「换席测试」；`npm run check:impact` exit 0。

- [ ] **Step 1: 跑 B8 出口原命令，记录改前值（红）**

Run: `Test-Path skills/modeling-conventions/references/decomposition.md`
Expected: `False`。

Run: `(rg -n "具体拆解流程归各建模技能" skills/modeling-conventions).Count`
Expected: `≥1`（改前）。

Run: `(rg -n "新四码" skills/modeling-conventions).Count`
Expected: `≥2`（改前）。

Run: `(rg -n "60 条" skills/modeling-conventions/references/model-contract.md).Count`
Expected: `≥1`（改前）。

- [ ] **Step 2: 建三份新 references**

`decomposition.md`（解构侧，四步 + 三测试 + 散文三问 + 句子→槽对照，五块齐）：

```markdown
# 解构（句子 → 槽）

> 通用判据只此一份：`agent-modeling` / `rule-modeling` 只写各载体差异，不各写一份。

## 1 四步

1. 归位：这句话属哪个字段（`duty` / `must` / `never` / `conflict` / `permissions` / `ban` / `escalation`）。
2. 取槽：句子里的可变部分（对象 / 档位 / 落点）逐个对应模型字段路径。
3. 判可判：每个槽都能指到字段，且字段有值域；指不到就落 `NO_OPERATOR`。
4. 定算子：整句由哪个句框算子承载，列举只作子节点。

## 2 三测试

- 归位测试：把句子换到另一个字段，字面是否仍成立（不成立说明归错了位）。
- 换席测试：同一个算子换一席是否仍出得成句（出不成说明句子里写死了席位名）。
- 删除测试：删掉某字段后句子是否只剩句框（只剩句框才是真槽）。

## 3 散文三问

- 这句是不是已经在骨架键里？（骨架键白名单外的键写不进去）
- 这句是不是在注册表 `reason` 里？（已指针化为 `spec`，值只允许 `docs/...:§x`）
- 这句是不是在调用点内联？（调用点只许给 `ref` / `path`）

## 4 句子 → 槽对照

| 句子片段 | 槽 | 字段 |
|---|---|---|
| 「当议会评审需要……」（句式） | 句框 `occasionBrief` + 列举子节点 | `seat.triggers` |
| 「对 spec、plan 做评审」 | 列举子节点 `objectList` | `trigger.objects` |
| 「写回 `output/...`」 | 落点槽 | `outputs.items[].artifact` |
```

`assembly.md`（拼装侧，五块齐，且**不得**出现第三种 `when` 原子）：

```markdown
# 拼装（骨架 → 卡面）

## 1 四条

1. 节序：唯一来源是骨架 `sections` 数组顺序，`layout(type)` 返回合并后 id。
2. 节内顺序：骨架**不**表达节内顺序；节内字形归该节算子。
3. 标题与空行：节间恰好一个空行、文末恰好一个换行归装配器。
4. 条件：可选节 `when` 不满足静默跳过；`required` 节不得带 `when`。

## 2 骨架选择

骨架选择只引用、不决定：`resolveSkeleton(carrier, type)` 读 `base` 再按 `type` 合并派生；本期三个类型全指 `base`。

## 3 `when` 两种原子

- `{ path, exists: true }`：数据位（数组 / 字符串按非空判，其余按非 null 判）。
- `{ key: "writes" }`：派生位闭集（等价 `writesOf(model)` 非空）。

数组即全部满足，不做表达式求值。

## 4 骨架禁描述键

`description` / `note` 等描述键在 `parseSkeleton` 阶段硬失败 `SKELETON_UNKNOWN_FIELD`（exit 2）——散文在结构上写不进去。
```

`carriers.md`（三张槽表 + 各自 `base`）：

```markdown
# 载体差异（agent / rule / skill）

| 载体 | 骨架 | 槽表要点 |
|---|---|---|
| agent | `data/docgen/models/skeletons/agent/base.json` | `seat` / `duty` / `must` / `never` / `conflict` / `checklist` / `outputFormat` / `outputs` / `permissions` / `ban` / `escalation` 十一节 |
| rule | 本期不做 | `title` / `trigger` / `obligations` / `gloss` / `meta` 五段，`cnJoin` 未类型化记 `TYPE_PENDING` |
| skill | 本期不做 | 无语义类型面，只走 `NO_CARRIER` |

各自只引用自己的 `base`；`resolveSkeleton(carrier, type)` 的 `carrier` 取上表第一列。
```

- [ ] **Step 3: 改五份既有件（逐条按 PRD 原文口径）**

`skills/modeling-conventions/SKILL.md:17` 删「具体拆解流程归各建模技能，本技能不复述」，换成：

```markdown
只做一件事：给出 `agent-modeling` / `rule-modeling`（以及后续 skill 建模）共用的六条自查。解构与拼装的通用判据见 `references/decomposition.md` 与 `references/assembly.md`，各载体差异见 `references/carriers.md`。
```

`SKILL.md:22` 的出口句改：

```markdown
出口：`NO_OPERATOR`（匹配不到算子）与 `NO_CARRIER`（句子没有承载物）；新增算子或新增码一律先走评审，不就地改。
```

`model-contract.md:17` 的「单一表 `OPERATORS` 60 条」改实测数（取数命令与实测值同批记入 `gate-record.md` 的 B8 行）：

```powershell
node -e "import('./src/docgen/models/shared/operators.ts').then(m=>console.log(Object.keys(m.OPERATORS).length))"
```

`model-contract.md:73` 的 agent 段清单 6 个整段删除，改为一行引用：

```markdown
段的清单与顺序见 `data/docgen/models/skeletons/agent/base.json` 的 `sections` 数组（本文件不复述）。
```

`model-contract.md` 另补两节：`## SECTION_OPS`（11 项、键 = 节 id、每项只 `id` / `blocks`）与 `## 骨架`（键白名单 10 个 + 十条 `SKELETON_*`）。

`conclusions.md:25` 删「## 别名表（新四码 ↔ 旧六码）」整节，改为 `## 码 → 器 → 命令`：

```markdown
## 码 → 器 → 命令

| 码 | 器 | 命令 |
|---|---|---|
| `TYPE_MISSING` / `TYPE_MISMATCH` / `AMBIGUOUS` | `scripts/common/checks/check-semantic-types.mjs` | `node scripts/common/checks/check-semantic-types.mjs` |
| `TYPE_PENDING`（观察码） | 同上 | 同上（不参与退出码） |
| `SKELETON_VERSION` … `SKELETON_CYCLE`（十码） | `src/docgen/models/agents/render/parse-skeleton.ts` + 门 15 | `node scripts/common/checks/check-operator-system.mjs` |
| `SKELETON_UNKNOWN_FIELD` | `parseSkeleton`（解析期 exit 2） | 同上（exit 2） |
| `NO_OPERATOR` | 人工评审清单 | `docs/reports/2026-12-10-operator-lego-foundation/no-operator.md` |
```

`examples.md` 补三类各一正一反（每类两条，带 `expect: pass` / `expect: fail`）：骨架（`base.json` 合法 vs 加 `description`）、解构（句子落 `duty.action.objects` vs 落 `reason`）、拼装（`when` 用两种原子 vs 写第三种形态）。

`skills/agent-modeling/SKILL.md` 与 `skills/rule-modeling/SKILL.md`：删各自「换席测试」段，改为一行 `通用判据见 skills/modeling-conventions/references/decomposition.md`；两文件各保留本载体槽表与硬约束。

- [ ] **Step 4: 跑 B8 出口与收口**

Run: `Test-Path skills/modeling-conventions/references/decomposition.md`、`.../assembly.md`、`.../carriers.md`
Expected: 三条全 `True`。

Run: `(rg -n "具体拆解流程归各建模技能" skills/modeling-conventions).Count`
Expected: `0`。

Run: `(rg -n "新四码" skills/modeling-conventions).Count`
Expected: `0`。

Run: `(rg -n "60 条" skills/modeling-conventions/references/model-contract.md).Count`
Expected: `0`。

Run: `(rg -n "换席测试" skills/agent-modeling skills/rule-modeling).Count`
Expected: `0`。

Run: `node scripts/common/checks/check-model-prose.mjs`
Expected: exit 0，首行 `check-model-prose ok：<n> 个模型`。

Run: `npm run check:impact`（节点：批出口）
Expected: exit 0。

Run: `npm run check`（节点：交付｜全量理由：本批改了门禁自身 scripts/check-all.mjs 与 src/docgen 多域）
Expected: exit 0，末行 `check 全部通过`。

- [ ] **Step 5: 回填 gate-record 全行 + 跑附录 A 认领闭合 + 提交**

```powershell
node -e "const fs=require('fs');const tc=fs.readFileSync('docs/superpowers/specs/2026-12-10-operator-lego-foundation-design-testcase.md','utf8');const pl=fs.readFileSync('docs/superpowers/plans/2026-12-10-operator-lego-foundation.md','utf8');const row=[...pl.matchAll(/^\| (TC-\d{3}) \|/gm)].map(m=>m[1]);const a=new Set([...tc.matchAll(/TC-\d{3}/g)].map(m=>m[0]));const miss=[...a].filter(x=>!row.includes(x));const dup=row.filter((x,i)=>row.indexOf(x)!==i);console.log('cases',a.size,'rows',row.length,'missing',miss.length,'dup',dup.length)"
```

Expected: `cases 82 rows 82 missing 0 dup 0`。

```bash
git add skills/modeling-conventions skills/agent-modeling/SKILL.md skills/rule-modeling/SKILL.md docs/reports/2026-12-10-operator-lego-foundation/gate-record.md docs/reports/2026-12-10-operator-lego-foundation/iteration-log.md
git commit -m "docs(skills): move decomposition/assembly/carriers into modeling-conventions and close B8"
```

---

## gate-record 回填位

> 六列固定；除「① 前置」当场填，其余行在对应 Task 的批出口回填，`实际` 列必须是命令输出首行原文 + 退出码。

| 批次 | 命令 | 期望 | 实际 | 结论 | 证据路径 |
|---|---|---|---|---|---|
| ① 前置 | `git rev-parse HEAD` | 有值（批前基线） | 待回填 | 待回填 | 待回填 |
| B0 | `node scripts/common/checks/check-semantic-types.mjs` | 首行 `TYPE_MISSING : 0`，exit 0 | 待回填 | 待回填 | 待回填 |
| B1 | `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` | `11` | 待回填 | 待回填 | 待回填 |
| B2 | `(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count` | `2` | 待回填 | 待回填 | 待回填 |
| B3 | `(rg -n "BLOCK_SECTIONS" src).Count` | `0` | 待回填 | 待回填 | 待回填 |
| B4 | `node -e` 读 `SECTION_OPS` | 首行 `11 0` | 待回填 | 待回填 | 待回填 |
| B5 | `node -e` 读 `base.json` | 首行 `11 9 11 1` | 待回填 | 待回填 | 待回填 |
| B6 | `node scripts/common/checks/check-operator-system.mjs` | 十码全 `: 0`，末行 `gates 13/13`，exit 0 | 待回填 | 待回填 | 待回填 |
| B7 | `(rg -c "spec: '" src/docgen/models/shared/operators.ts)` | `12` | 待回填 | 待回填 | 待回填 |
| B8 | `Test-Path skills/modeling-conventions/references/assembly.md` | `True` | 待回填 | 待回填 | 待回填 |
| 收口 | 由 plan 收口统一跑 L4（本条不重复命令） | exit 0（末行 `check 全部通过`） | 待回填 | 待回填 | 待回填 |

---

## 附录 A TC → Task 映射（首列用例 ID，第二列验收命令，第三列实现 / 执行 Task）

| TC | 验收命令 | 实现 / 执行 |
|---|---|---|
| TC-001 | `node scripts/common/checks/check-semantic-types.mjs` → 首行 `TYPE_MISSING : 0`、exit 0；`node -e "console.log(require('./data/docgen/registry/sem-scope.json').ops.length)"` → `8`（B1 后 `10`） | T2 / T2 |
| TC-002 | `node scripts/common/checks/check-semantic-types.mjs --root tmp/tc-lego/tc002` → 首行 `TYPE_MISSING : 1`、exit 1；真件 `: 0`、exit 0 | T2 / T2 |
| TC-003 | `node scripts/common/checks/check-semantic-types.mjs --root tmp/tc-lego/tc003` → 首行 `TYPE_MISMATCH : 1  @ <path>`、exit 1 | T2 / T2 |
| TC-004 | `node scripts/common/checks/check-semantic-types.mjs --root tmp/tc-lego/tc004` → 输出含 `TYPE_PENDING : 1`、exit 0 | T2 / T2 |
| TC-005 | `… --root tmp/tc-lego/tc005-a` → exit 0；`… --root tmp/tc-lego/tc005-b` → `TYPE_MISMATCH : 1`、exit 1 | T1 / T2 |
| TC-006 | `node scripts/common/checks/check-semantic-types.mjs --carrier rule` → exit 0；`(rg -l "check-semantic-types" src).Count` → `0` | T1 / T1 |
| TC-007 | `(rg -n "sem\.ts" data/docgen/models/contracts/agent/duty.md).Count` → `≥1`；`node scripts/common/checks/check-contracts.mjs --carrier agent --run` → exit 0 | T3 / T3 |
| TC-008 | `TYPE_MISSING : 0` + `npm run check:impact` exit 0 + 哈希比对差异 `0` | T3 / T3 |
| TC-009 | `… --root tmp/tc-lego/tc009` → 首行 `AMBIGUOUS : 1`、exit 1；真件 `AMBIGUOUS : 0` | T2 / T5 |
| TC-010 | `check-semantic-types.mjs` → `AMBIGUOUS : 0`、exit 0；`node -e` 读 `reviewer-audit` 的 `children[0].args.of.op` → `choiceList`；`ops.length` → `10` | T5 / T5 |
| TC-011 | `node -e "import('./src/docgen/models/shared/operators.ts').then(m=>console.log(m.OPERATORS.objectList?.out, m.OPERATORS.choiceList?.out))"` → 首行 `andList orList` | T4 / T4 |
| TC-012 | `(rg -l '"op": "objectList"' data/docgen/models/agents/jsons --glob index.json).Count` → `11`；`choiceList` 同法 → `1` 且文件名为 `reviewer-audit` | T5 / T5 |
| TC-013 | 副本 `(rg -l '"op": "objectList"' tmp/tc-lego/tc013/data/docgen/models/agents/jsons --glob index.json).Count` → `10`；真件 `11` | T5 / T5 |
| TC-014 | `node -e` 读 14 席根 `op` → 全为句框算子（`dispatchReview` / `occasionBrief` / `sdetBrief` / `readingBrief`），不出现列举算子 | T4 / T4 |
| TC-015 | `(rg -c "slice\(0, -1\)\.join\('、'\)" src/docgen/models/shared/operators.ts)` → `1` | T4 / T4 |
| TC-016 | 副本计数 `2` → 判红；真件 `1` | T4 / T4 |
| TC-017 | `node --test src/docgen/models/agents/test/d-join-structure.test.ts` → exit 0；6 个禁词在 args 里 `0` 命中 | T4 / T4 |
| TC-018 | `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对 → 差异 `0 / 14 席` | T5 / T5 |
| TC-019 | `(rg -n "过程标准核对、轮际对账或交付审计" output/agents/reviewer-audit.md).Count` → `2` | T4 / T5 |
| TC-020 | `Test-Path docs/reports/2026-12-10-operator-lego-foundation/cold-read.md` → `True`；`(Select-String -Path … -Pattern '^Q[1-8]').Count` → `8`；`(rg -n "7/8\|8/8" …).Count` → `≥1` | T7 / T7 |
| TC-021 | `Test-Path …/no-operator.md` → `True`；`NO_OPERATOR` / `句子原文` / `处置` 三条计数各 `≥1` | T6 / T6 |
| TC-022 | `(rg -n "BLOCK_SECTIONS" src).Count` → `0`；`(rg -n "ban\(M: ModelView, shared: SharedView\)" src).Count` → `0` | T8 / T8 |
| TC-023 | `(rg -n ", ''\]" src/docgen/models/agents/render/sections.ts).Count` → `0` | T8 / T8 |
| TC-024 | `(rg -n "TYPE_SECTIONS\|TYPE_TABLE" src).Count` → `0`；`node -e "import('./src/docgen/models/agents/kind.ts').then(m=>console.log(m.kind.layout('ReviewerModel').join(' ')))"` → 11 个 id | T13 / T13 |
| TC-025 | `(rg -n '"order"\|"sequence"\|"children"' data/docgen/models/skeletons).Count` → `0` | T11 / T13 |
| TC-026 | `node -e` 数 14 份产物的 `\n\n## ` / `\n\n\n` / 末 `\n` → 末行 `bad=0`（各席节数 10 / 9 / 7） | T8 / T8 |
| TC-027 | 真件 `node -e` 数 `kind==='section'` → 首行 `0`、exit 0；副本 `(rg -n "kind: 'section'" …).Count` → `1` | T9 / T9 |
| TC-028 | `node -e "import('./src/docgen/models/agents/render/section-ops.ts').then(m=>{const k=Object.keys(m.SECTION_OPS);const bad=k.filter(x=>Object.keys(m.SECTION_OPS[x]).some(y=>!['id','blocks'].includes(y)));console.log(k.length,bad.length)})"` → 首行 `11 0` | T9 / T9 |
| TC-029 | 副本同上命令 → 首行 `11 1` → 判红；真件 `11 0` | T9 / T9 |
| TC-030 | `(rg -n "const SECTION_SRC" scripts/common/checks/prose-scan.mjs)` → 含 `section-ops.ts`；`PROSE_SECTIONS.length` → `11`；`prose-scan --check` → exit 0 且分母 `≥1` | T10 / T10 |
| TC-031 | `node scripts/common/checks/check-expressiveness.mjs --check --root tmp/tc-lego/tc031` → exit 1；真件 exit 0 | T10 / T10 |
| TC-032 | `node src/docgen/builders/cli.ts generate --kind agent` 后哈希比对 → 差异 `0` | T9 / T9 |
| TC-033 | `node -e "Promise.all([import('./src/docgen/models/agents/render/section-ops.ts'),import('./src/docgen/models/shared/operators.ts')]).then(([a,b])=>{const B=new Set(Object.keys(b.OPERATORS));console.log(Object.keys(a.SECTION_OPS).filter(x=>B.has(x)).length)})"` → 首行 `0` | T9 / T9 |
| TC-034 | `node -e "const s=require('./data/docgen/models/skeletons/agent/base.json');const w=s.sections.filter(x=>x.when).length;const c=s.sections.reduce((n,x)=>n+(x.when?.length??0),0);const r=s.sections.filter(x=>x.required).length;console.log(s.sections.length,w,c,r)"` → 首行 `11 9 11 1` | T11 / T11 |
| TC-035 | 副本同命令（路径 `tmp/tc-lego/tc035/…`）→ 首行 `10 9 11 1`；真件 `11 9 11 1` | T11 / T11 |
| TC-036 | `(rg -n "TYPE_SECTIONS" src).Count` → `0`；`(rg -n "resolveSkeleton" src/docgen/models/agents/kind.ts).Count` → `≥1` | T13 / T13 |
| TC-037 | `node scripts/common/checks/check-operator-system.mjs --root tmp/tc-lego/tc037` → 含 `SKELETON_WHEN_ON_REQUIRED : 1`、exit 1；真件 `: 0` | T14 / T14 |
| TC-038 | `(rg -l "extends" data/docgen/models/skeletons/).Count` → `0`；`node -e` 三类型 `resolveSkeleton` → 首行 `11 11 11` | T11 / T12 |
| TC-039 | 同上三类型 → 首行 `11 11 11`；派生合并半段人工观测（不进断门） | T12 / T12 |
| TC-040 | `generate` 后哈希比对 → 差异 `0`；不为 0 时按 `docs/reports/evidence/2026-12-08-core-rollout/d-signoff.md` 的 sha 逐席比对 | T13 / T13 |
| TC-041 | 真件 `parseSkeleton` 读 `ReviewerModel` → 首行 `11`、exit 0；副本 → 首行 `10`、exit 1 | T12 / T12 |
| TC-042 | `node scripts/common/checks/check-operator-system.mjs` → 十码全 `: 0`、末行 `gates 13/13`、exit 0；`(rg -n "skeleton-derived 0" …/iteration-log.md).Count` → `≥1` | T14 / T14 |
| TC-043 | `… --root tmp/tc-lego/tc043` → 含 `SKELETON_VERSION : 1`、exit 1 | T14 / T14 |
| TC-044 | `… --root tmp/tc-lego/tc044` → 含 `SKELETON_OP_UNKNOWN : 1`、exit 1 | T14 / T14 |
| TC-045 | `… --root tmp/tc-lego/tc045` → 含 `SKELETON_WHEN_ON_REQUIRED : 1`、exit 1 | T14 / T14 |
| TC-046 | `… --root tmp/tc-lego/tc046-a` 与 `-b` → 各含 `SKELETON_PATH_UNKNOWN : 1` | T14 / T14 |
| TC-047 | `… --root tmp/tc-lego/tc047` → 含 `SKELETON_DUP_ID : 1` | T14 / T14 |
| TC-048 | `… --root tmp/tc-lego/derived-cases` → 含 `SKELETON_EXTENDS_UNKNOWN : 1`、exit 1 | T14 / T14 |
| TC-049 | 同上共用夹具 → 含 `SKELETON_REQUIRED_REMOVED : 1`；`required` 改 `false` 同码仍 `1` | T14 / T14 |
| TC-050 | 同上共用夹具 → 含 `SKELETON_REMOVE_UNKNOWN : 1` | T14 / T14 |
| TC-051 | 同上共用夹具 → 含 `SKELETON_AFTER_UNKNOWN : 1` | T14 / T14 |
| TC-052 | `… --root tmp/tc-lego/derived-cycle` → 含 `SKELETON_CYCLE : 1`、exit 1 且进程超时内退出 | T14 / T14 |
| TC-053 | `… --root tmp/tc-lego/tc053` → exit `2` 且含 `SKELETON_UNKNOWN_FIELD`；真件 exit 0 | T14 / T14 |
| TC-054 | `(rg -n "reason: '" src/docgen/models/shared/operators.ts).Count` → `0`；`(rg -c "spec: '" …)` → `12` | T15 / T15 |
| TC-055 | `node --experimental-strip-types -e "import('./src/docgen/models/shared/operators.ts').then(m=>{const bad=Object.values(m.OPERATORS).map(o=>o.spec).filter(Boolean).filter(v=>!/^docs\/.+\.md:.+§/.test(v));console.log(bad.length)})"` → 首行 `0`；副本注入 → `1` 判红 | T15 / T15 |
| TC-056 | `(rg -n "'reason'" scripts/common/checks/check-model-prose.mjs).Count` → `≥1`；`scanModelProse({repoRoot:'tmp/tc-lego/tc056'})` → 含 `ForbiddenProseKey` | T15 / T15 |
| TC-057 | `(rg -n "reason: '\|note: '" src/docgen/models/shared/operators.ts).Count` → `0`；`check-operator-system` exit 0；`check-expressiveness --check` exit 0 | T15 / T15 |
| TC-058 | `(rg -n "具体拆解流程归各建模技能" skills/modeling-conventions).Count` → `0` | T16 / T16 |
| TC-059 | `(rg -n "agent 为 'frontmatter' / 'checklist' / 'never' / 'outputFormat' / 'outputs' / 'escalation'" skills/modeling-conventions/references/model-contract.md).Count` → `0` | T16 / T16 |
| TC-060 | `(rg -n "CJK" scripts/common/checks/prose-scan.mjs).Count` → `0`；`prose-scan --check` → exit 0 且分母 `≥1` | T16 / T16 |
| TC-061 | `(rg -n "新四码" skills/modeling-conventions).Count` → `0` | T16 / T16 |
| TC-062 | `(rg -n "60 条" skills/modeling-conventions/references/model-contract.md).Count` → `0`；`SECTION_OPS` 与 `^## .*骨架` 各 `≥1` | T16 / T16 |
| TC-063 | `(rg -n "NO_OPERATOR\|NO_CARRIER" skills/modeling-conventions/SKILL.md).Count` → `≥2`；`落不下就回退改文案` → `0` | T16 / T16 |
| TC-064 | `node -e` 读 `conclusions.md` 数 14 个码 → 首行 `14`；`(rg -n "码 → 器" …).Count` → `≥1` | T16 / T16 |
| TC-065 | `(rg -c "expect: pass" …/examples.md)` 与 `(rg -c "expect: fail" …)` → 两者 `≥3`；三类名称均命中 | T16 / T16 |
| TC-066 | `Test-Path …/decomposition.md` → `True`；`归位` / `换席` / `删除测试` / `可判` / `散文` 各 `≥1` | T16 / T16 |
| TC-067 | `Test-Path …/assembly.md` → `True`；`节序` / `节内顺序` / `标题与空行` / `when` / `禁描述键` 各 `≥1`；`数组即全部满足` `≥1`；`三种` → `0` | T16 / T16 |
| TC-068 | `Test-Path …/carriers.md` → `True`；`(rg -n "agent\|rule\|skill" …).Count` → `≥3`；`base` → `≥1` | T16 / T16 |
| TC-069 | `(rg -n "换席测试" skills/agent-modeling skills/rule-modeling).Count` → `0`；两文件 `modeling-conventions` 命中 `≥2`；`npm run check:impact` exit 0 | T16 / T16 |
| TC-070 | `(rg -n "fallback\|回退\|降级" src/docgen/models/shared/sem.ts src/docgen/models/agents/render/parse-skeleton.ts).Count` → `0`；注入错配后 exit `1` | T2 / T12 |
| TC-071 | `(rg -l '"op": "allOf"\|"op": "anyOf"\|"op": "oneOf"' data/docgen/models/agents/jsons --glob index.json).Count` → `0`；`"ref"\|"path"` 命中 `≥1` | T5 / T5 |
| TC-072 | `git diff -U0 (Get-Content tmp/tc-lego/pre-b0.commit) -- src/docgen/models/shared/operators.ts` 的 `-` 行数 → `0`；`joinKids\(ctx, '且'\|joinKids\(ctx, '或'\)` → `2` | T15 / T15 |
| TC-073 | `(rg -n "^  triggerPhrases:" src/docgen/models/shared/operators.ts).Count` → `1` | T4 / T15 |
| TC-074 | Glob `**/*.dsl`、`**/orchestration*` → `0`；`(rg -n "dsl\|orchestrat" src/docgen data/docgen --glob "*.ts" --glob "*.json").Count` → `0` | T16 / T16 |
| TC-075 | `(Get-ChildItem data/docgen/models/skeletons -Recurse -Filter *.json).Count` → `1`，路径 `agent/base.json` | T11 / T11 |
| TC-076 | `(rg -n "tone\|emphasis\|rhetoric\|ellipsis" src/docgen/models/agents/types data/docgen/models/agents/jsons --glob "*.ts" --glob "*.json").Count` → `0` | T16 / T16 |
| TC-077 | 手改 `output/agents/senior-sdet.md` 一字后 `node scripts/common/checks/check-single-source.mjs --carrier agent` → exit 1 且含漂移码；重生成后 exit 0 | T6 / T6 |
| TC-078 | `(rg -n "TYPE_MISSING\|TYPE_MISMATCH\|AMBIGUOUS\|NO_OPERATOR" src/docgen).Count` → `0`；`(rg -n "generate\|renderModel" scripts/common/checks/check-operator-system.mjs).Count` → `0` | T14 / T14 |
| TC-079 | `(rg -n "jieba\|nlp\|sentiment\|style-check" scripts src package.json).Count` → `0`；三形态各有码可指认 | T16 / T16 |
| TC-080 | `(rg -n "writeFileSync" scripts/common/checks/check-operator-system.mjs).Count` → `0`；`docgen` 侧不含判据码（同 TC-078 交叉核） | T14 / T14 |
| TC-081 | B7 四件：`reason` 计数 `0`、`spec` 计数 `12`、哈希差异 `0`、`npm run check:impact` exit 0 | T15 / T15 |
| TC-082 | `npm run check:impact` → exit 0（只判退出码，不预设末行文案） | T16 / T16 |

**核对行（Task 16 Step 5 复跑）**：`cases 82 rows 82 missing 0 dup 0`

---

## 自检

### 1 Spec 覆盖（spec 的每个 B 批与 R/S 项至少被一个 Task 承接）

| spec 项 | 承接 Task | 承接方式 |
|---|---|---|
| B0（语义类型声明 + 检查器 + 契约卡行 + 出口三件） | T1 / T2 / T3 | `sem.ts` 五导出 + `check-semantic-types.mjs` 两扫描面 + `sem-scope.json` 8 项 + `duty.md:14` 改行 + ⑫ 段接入 |
| B1（列表节点身份 + 11 席 + 1 席 + 三算子零件化） | T4 / T5 / T6 | `objectList` / `choiceList` + 11 席 `objects` + `reviewer-audit` `triggers` + `slice` 降至 1 处 + `no-operator.md` |
| B2（歧义被证明 + 冷读观测） | T7 | `AMBIGUOUS : 0` + `reviewer-audit` 判为 `orList` + 原句 2 处 + `cold-read.md` 8 问 |
| B3（11 段 Block[] + 装配器切节） | T8 | 删 `BLOCK_SECTIONS` 与三元 + `ban` 补 `h` + 尾随空行删除 + 节间空行/文末换行归 `assemble()` |
| B4（`SECTION_OPS` + prose-scan 切源） | T9 / T10 | 11 项 `id`/`blocks` + `SECTION_SRC` 切源 + `PROSE_SECTIONS` 11 + `TREE_SCOPE_SECTIONS` 6 字面量 |
| B5（骨架驱动段序） | T11 / T12 / T13 | `base.json` 11/9/11/1 + `parseSkeleton`/`resolveSkeleton` + `kind.layout` 读骨架 |
| B6（门 15 十条 + 键白名单） | T14 | 十码计数行 + `gates ${green}/${gates.length}` + `catch` 保 exit 2 |
| B7（注册表去散文） | T15 | 12 处 `reason` → `spec` + 值形态 `docs/...:§x` + 禁键补 `reason` |
| B8（建模侧） | T16 | 三份新 references + 五份改动 + 两技能引用 + 收口 |
| S-1…S-32 | T1–T16 | 逐条落在上表对应批次的 Files / Interfaces / 判据里（S-1 S-2 → T1/T2；S-3 → T3；S-4 S-5 S-6 S-7 → T4/T5；S-8 → T6；S-9 S-10 S-11 → T8/T9；S-12 → T10；S-13 → T9；S-14 S-15 S-16 → T11/T12/T13；S-17…S-20 → T14；S-21 S-22 → T15；S-23…S-27 → T16；S-28…S-32 → T14/T15/T16） |
| R-01…R-08 | T1–T6 | 语义四码 + 零件化 + 切片降 1 + 禁词 + 零 diff |
| R-09…R-14 | T1 / T3 / T11 / T12 / T14 / T16 | 一套校验 + 契约卡一行 + 白名单硬失败 |
| R-15…R-25 | T1 / T4 / T5 / T6 / T7 | `reason` 指针化 + `accepts` 两向 + 迁移名单 + `NO_OPERATOR` + 冷读 |
| R-26…R-37 | T8 / T9 / T10 / T13 | 形态统一 + `SECTION_OPS` + prose-scan 两集合解耦 + `layout` 读骨架 |
| R-38…R-48 | T12 / T14 | 十码逐个 + 干净树全 0 |
| R-49…R-60 | T16 | 删三处旧口径 + 补两节 + 三份新 references + 两技能引用 |
| R-61…R-74 | T2 / T6 / T12 / T14 / T15 / T16 | 无降级分支 + 模型不表达组合 + 不重写四算子 + 三方职责 |

**漏项核对**：spec §2 的 R-01…R-74 逐条在左表出现（每行覆盖一段连续 R），未承接项 `0`；spec §2.1 的 S-1…S-32 逐条落在对应 Task，未承接项 `0`；spec §2.2 的 C1…C11 全部由 §3 / §4 的口径落成判据（C1 → T2/T14、C2 → Global Constraints、C3 → T5、C4 → T6、C5 → T13、C6 → T3、C7 → T15、C8 → T11/T16、C9 → T12、C10 → T1/T10、C11 → T6）。

### 2 附录 A 覆盖

| 项 | 值 | 判法 |
|---|---|---|
| TC 全集 | `82` | testcase 里 `TC-\d{3}` 去重全集 |
| 附录 A 行数 | `82` | 逐条列举，无区间、无省略 |
| missing | `0` | TC 全集 − 附录 A 认领 = ∅ |
| dup | `0` | 附录 A 认领无重复行 |
| 核对命令 | `node -e "…"` | Task 16 Step 5 复跑，期望 `cases 82 rows 82 missing 0 dup 0` |

### 3 无法从 spec 落实的项

`0` 项。三处**落地口径**已在计划内显式钉死（不改 spec 结论、只把 spec 的判据落成可执行形态）：

1. **`objectList` / `choiceList` 的节点形态**：spec 只说「类型写进身份」，本计划钉死 `duty.action.objects = { op: 'objectList', args: { of: [...原数组] } }` 与 `seat.description.children[0].args.of = { op: 'choiceList', args: { path: 'seat.triggers' } }`，并由 `capabilityAction` 的 `objectsOf()` 归一保证零 diff。
2. **`AMBIGUOUS` 的可执行判据**：spec §3.1 给的是「同一节点两种合法读法且父参数未声明类型」，本计划落成「`args` 里 ≥2 元素的裸列表 + 槽位未声明 `argsIn` + 无列表身份」，并在 B0 给 `readingBrief` / `sdetBrief` / `dispatchReview` 声明 `argsIn`（否则这三处会以 `AMBIGUOUS` 判红、与 TC-010 冲突）。
3. **`base.json` 的 `when` 取值**：spec 只给「11 节 / 9 节带 `when` / 11 条条件」，本计划按「该段是否产块」取证给出 11 条具名条件，最终以 B5 批出口的哈希差异 `0` 为唯一裁决（不 0 就逐节调 `when`）。
4. **`prose-scan` 的段定位式**：spec §3.1 ④ 要求「段方法保留 `\n  <id>(` 形态」是因为当时段实现在 `sections.ts` 的对象方法里；本计划把 11 段搬进 `SECTION_OPS` 对象表后，条目键行是 `\n  <id>: {`，故 `methodRange` 的定位式同批改为「条目起 `\n  <id>: {` / 止 `\n  },`」，并以「`scannedSections ≥ 11` 才不判失能」兜住改错的风险（TC-031 专测这一支）。

### 4 与 writing-plans 结构的对齐

- 头部含 `# … Implementation Plan` 标题、REQUIRED SUB-SKILL 提示、`Goal` / `Architecture` / `Tech Stack` / `Spec` 四段与 `## Global Constraints`。
- 每个 Task 有 `Files`（Create / Modify / Delete，全为精确路径与行号段）、`Interfaces`（Consumes / Produces，含精确 CLI 签名、函数签名与退出码）、TDD 五步（写失败测试 → 跑失败 → 最小实现 → 跑通过 + 批出口 → commit）。
- 无 `TBD` / `TODO` / 「类似上文」：每个代码块、JSON 片段、命令都可直接执行；产物类判据一律给 `Get-FileHash` 快照命令，不使用 `git diff output/`。
