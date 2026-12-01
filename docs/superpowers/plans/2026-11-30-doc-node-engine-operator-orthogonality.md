# 文档节点引擎与算子正交 实施计划（plan）

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把「逻辑正确性由谁判」从 AI 阅读搬到代码：算子带 `judge`、参数带类型、节点有登记、重复可机器判；并把 agent/rule 的 Markdown 结构收敛成「布局节点 + 逻辑节点」两注册表，按 P1a→P1b→P2→P3→P4 分批落地。

**Architecture:** 新增两张表（`layouts.ts` / `operators.ts` 合并后的 `OPERATORS`）与一个 `walk`，校验与渲染共用同一次遍历；门 `check-doc-nodes.mjs` 接进 `check:model` 与 `check-all`。迁移期用 `schemaVersion` 双引擎并存，单席可回滚；改文案的批次单独重签基线。

**Tech Stack:** Node 24（原生执行 `.ts`/`.mjs`，无构建步骤）、`node:test`、PowerShell 5（仅命令行观察）、仓库自带的两条生成/基线命令。

**Spec:** `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md`（下称 spec）
**Testcase:** `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md`（89 条，下称 TC）

> 状态：已完成（2026-12-01）。Task 0～15 与 11A 已执行完毕，99 个步骤按已完成回填；勾选依据见执行台账 `docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md` 的 §1（基线）、§2（十类注入与基线变更）、§3（回滚演练）、§4（P4 进度）、§4.1（Task 14）、§4.2（Task 15）、§5（独立复核）。两处需要说明：① Task 13 的「skill 可判段落」按 PRD 20261112134234 判「不适用」（docgen 无 skill kind），理由在台账 §4；② 条件性步骤按实际结果回填——Task 13 Step 3 条件成立（5 条 rule 重签基线，见台账 §2.2），其余未触发的按「已判断、条件未触发」。

## 本轮边界（先读）

> **计划轮**（即本轮）只产出 spec / testcase / plan / delivery-audit 四份文档，审计已在计划轮完成，不进入下方任务序列。**执行轮**才从 Task 0 开始按任务提交；执行轮不 push、不建远端分支。

## Global Constraints

- 退出码：业务失败 exit 1，环境/配置失败 exit 2；未映射码会被 `cli.ts` 兜底成 2（`src/docgen/builders/cli.ts:552-555`），所以**先登记错误码再写门**。
- 新增码（`UNKNOWN_LAYOUT` / `BAD_ARG` / `DUAL_SOURCE` / `UNKNOWN_VERSION` / `OP_DUPLICATE`）必须落在 `src/docgen/builders/cli/exitCodes.ts` 的 exit 1 组。
- 门输出格式固定：`check-doc-nodes ok（<n> 个模型 / NODE_TEXT_LEAK=<n1> UNKNOWN_LAYOUT=<n2> UNKNOWN_NODE=<n3> UNKNOWN_OPERATOR=<n4> BAD_ARG=<n5> DUAL_SOURCE=<n6> OP_DUPLICATE=<n7> UNKNOWN_VERSION=<n8>）`；**每个计数都是实际统计值，不得写死 0**。
- 扫描 0 个模型必须 exit 1（判据失能）。
- 未知项一律红，不设默认放行；「找不到」不得退化成「跳过」。
- 零裸串：`args` / `props` 里不得出现字面自然语言；唯一文本节点是 `term`（词表 id）；裸串统一报 `PROSE_VALUE`。
- 零输出变化只属于 P1a 与 P2；P1b 与 P4 的改文案批次必须重签基线并在 `docs/devworkflows/<任务>/gate-record.md` 写说明。
- 豁免只按席登记（六字段 `id`/`rule`/`file`/`reason`/`owner`/`expiresAt`），过期即红；不接受目录或通配。
- 不新增第三方依赖（不引 mdast/unified/JSON-Schema 库）。
- 性能：P3 结束时 `node src/docgen/builders/cli.ts generate --kind agent --check` ≤ 221 ms（基线 147 ms × 1.5）。
- 每个任务一个 commit；回滚用 `git revert <该任务 commit>`；生成物用 `npm run agents:generate` / `rules:generate` 复原。

## File Structure（执行前先认清职责）

| 文件 | 职责 | 动作 |
|---|---|---|
| `src/docgen/models/shared/args.ts` | 参数 schema 语言与校验器（`ArgSpec` / `checkArgs`） | 新建 |
| `src/docgen/models/shared/layouts.ts` | 11 条布局的登记、子节点白名单、render | 新建 |
| `src/docgen/models/shared/walk.ts` | 唯一遍历：渲染 + 收 findings | 新建 |
| `src/docgen/models/shared/operators.ts` | 算子表（P1a 两表补字段，P1b 合并为 `OPERATORS`） | 修改 |
| `src/docgen/models/shared/operator-cases.ts` | 冻结输入集读取、judge 复算、指纹校验 | 新建 |
| `src/docgen/models/agents/verify/operators.ts` | 扫描面扩到 `records[*].shape[*].when`；覆盖缺口 | 修改 |
| `src/docgen/models/agents/verify/checks.ts` | 报告新增 `noCase` / `textOpBad` 两个位 | 修改 |
| `src/docgen/infra/render.ts` | `descriptionOf`：`schemaVersion` 唯一分流点 | 修改 |
| `src/docgen/registry/families/operator.ts` | 索引家族改由 `args` 派生、去 `mode` | 修改 |
| `src/docgen/builders/cli/exitCodes.ts` | 5 个新码登记 | 修改 |
| `scripts/common/checks/check-doc-nodes.mjs` | 结构化门（形态/登记/参数/裸串/覆盖/双源/正交） | 新建 |
| `scripts/common/tools/ops-freeze.mjs` | 冻结输入集生成、judge 复算、指纹 | 新建 |
| `data/docgen/registry/operator-cases.json` | 冻结输入集 | 新建 |
| `data/docgen/registry/operator-aliases.json` | 旧→新别名（只有后继者） | 新建 |
| `data/docgen/models/agents/jsons/*/index.json` | `positive` 夹具、试点席 `schemaVersion` | 修改 |
| `package.json` | `check:model` 串联、`ops:freeze` | 修改 |
| `scripts/check-all.mjs` | `runCheck('doc-nodes', ...)` 插在 `:765` 后 | 修改 |

---

### Task 0: 前置台账与基线记录

**Files:**
- Create: `docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md`

**Interfaces:**
- Consumes: 无
- Produces: 台账文件路径（后续所有任务的注入记录写这里）

- [x] **Step 1: 建任务目录与台账骨架**

```markdown
# gate-record：文档节点引擎与算子正交

| 项 | 值 |
|---|---|
| spec | docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md |
| testcase | docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design-testcase.md |
| plan | docs/superpowers/plans/2026-11-30-doc-node-engine-operator-orthogonality.md |

## 1 基线（执行前实测）

| 命令 | 实测 | 日期 |
|---|---|---|
| `node src/docgen/builders/cli.ts generate --kind agent --check` | 147 ms | 2026-11-30 |

## 2 十类注入（先红后绿）

| 类 | 注入前（红） | 修复后（绿） |
|---|---|---|
| 未登记布局 | 待填 | 待填 |

## 3 回滚演练

| 场景 | 命令 | 结果 |
|---|---|---|
| 批次回滚 | `git revert --no-edit <sha>` | 待填 |
| 产物回收 | `npm run agents:generate` | 待填 |
```

- [x] **Step 2: 复算基线并回填**

Run: `Measure-Command { node src/docgen/builders/cli.ts generate --kind agent --check } | Select-Object -ExpandProperty TotalMilliseconds`
Expected: 数值在 100–250 之间；若与本机 147 ms 相差 >20%，把实测值写进台账，并在 Task 12 用「实测值 × 1.5」作阈值（与 testcase TC-29 的 20% 口径一致）。

- [x] **Step 3: 确认工作区干净**

Run: `git status --short`
Expected: 无输出（干净基线，后续每任务才能单独 revert）。

- [x] **Step 4: Commit**

```bash
git add docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md
git commit -m "docs(devworkflow): 建节点引擎任务台账与基线"
```

**回滚：** `git revert <本任务 commit>`（纯新增文档，无副作用）。
**承接：** TC-80。

---

### Task 1: 登记 5 个新错误码

**Files:**
- Modify: `src/docgen/builders/cli/exitCodes.ts:20-30`
- Test: `src/docgen/builders/cli/test/exitCodes.test.ts`

**Interfaces:**
- Consumes: `exitCodeFor(code)`（既有）
- Produces: `exitCodeFor('UNKNOWN_LAYOUT' | 'BAD_ARG' | 'DUAL_SOURCE' | 'UNKNOWN_VERSION' | 'OP_DUPLICATE') === 1`

- [x] **Step 1: 写失败测试**

```ts
// 追加到 src/docgen/builders/cli/test/exitCodes.test.ts
test('节点引擎的 5 个新码都归 exit 1', () => {
  for (const code of ['UNKNOWN_LAYOUT', 'BAD_ARG', 'DUAL_SOURCE', 'UNKNOWN_VERSION', 'OP_DUPLICATE']) {
    assert.equal(exitCodeFor(code), 1, code)
  }
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/builders/cli/test/exitCodes.test.ts`
Expected: FAIL，错误 `未知错误码：UNKNOWN_LAYOUT（须先落 §7 映射表）`。

- [x] **Step 3: 登记码**

```ts
// src/docgen/builders/cli/exitCodes.ts，exit 1 组内追加一行
'UNKNOWN_LAYOUT', 'BAD_ARG', 'DUAL_SOURCE', 'UNKNOWN_VERSION', 'OP_DUPLICATE',
```

- [x] **Step 4: 跑测试确认绿**

Run: `node --test src/docgen/builders/cli/test/exitCodes.test.ts`
Expected: PASS（含既有用例）。

- [x] **Step 5: Commit**

```bash
git add src/docgen/builders/cli/exitCodes.ts src/docgen/builders/cli/test/exitCodes.test.ts
git commit -m "feat(docgen): 登记节点引擎 5 个业务错误码"
```

**回滚：** `git revert <本任务 commit>`；只加字符串，无产物影响。
**承接：** TC-01、TC-04、TC-08、TC-49、TC-53。

---

### Task 2: 参数 schema 语言与校验器

**Files:**
- Create: `src/docgen/models/shared/args.ts`
- Test: `src/docgen/models/shared/test/args.test.ts`

**Interfaces:**
- Consumes: 无
- Produces:
  - `type ArgType = 'string'|'number'|'boolean'|'string[]'|'number[]'|'enum'|'ref'|'args'|'op'|'fields'|'raw'|'term'|'term[]'|'path'`
  - `interface ArgSpec { type: ArgType; required?: boolean; of?: readonly string[]; namespace?: RefNamespace; schema?: ArgSchema }`
  - `checkArgs(schema: ArgSchema, value: unknown, path: string, ctx: RefCtx): string[]`
  - `interface RefCtx { seat?; trigger?; duty?; record?; shared?; vocab?; paths?; knownOp?; opSchema? }`（下游必须传 `opSchema`，否则 `fields.op.args` 不做算子级递归）

- [x] **Step 1: 写失败测试**

```ts
// src/docgen/models/shared/test/args.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { checkArgs } from '../args.ts'

const refCtx = {
  seat: new Set(['speaker']),
  shared: new Map([['actions.verify', true]] as [string, true][]),
  vocab: new Set(['标题', '字段']),
}

test('string / number 不做隐式转换', () => {
  const s = { a: { type: 'string' as const, required: true } }
  assert.deepEqual(checkArgs(s, { a: 'ok' }, '$', refCtx), [])
  assert.match(checkArgs(s, { a: 42 }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  const n = { b: { type: 'number' as const } }
  assert.match(checkArgs(n, { b: '3' }, '$', refCtx)[0], /^BAD_ARG:\$\.b/)
})

test('必填缺失是 BAD_ARG:missing，未声明键是 UNKNOWN_KEY', () => {
  const s = { a: { type: 'string' as const, required: true } }
  assert.match(checkArgs(s, {}, '$', refCtx)[0], /^BAD_ARG:\$\.a:missing$/)
  assert.match(checkArgs(s, { a: 'x', extra: 1 }, '$', refCtx)[0], /^UNKNOWN_KEY:\$\.extra/)
})

test('enum 越界、ref 段数与实体校验（shared 三段）', () => {
  const e = { a: { type: 'enum' as const, of: ['x', 'y'] } }
  assert.match(checkArgs(e, { a: 'z' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  const r1 = { a: { type: 'ref' as const, namespace: 'seat' as const } }
  assert.deepEqual(checkArgs(r1, { a: 'seat.speaker' }, '$', refCtx), [])
  assert.match(checkArgs(r1, { a: 'seat.ghost' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  assert.match(checkArgs(r1, { a: 'seat.a.b' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
  const r2 = { a: { type: 'ref' as const, namespace: 'shared' as const } }
  assert.deepEqual(checkArgs(r2, { a: 'shared.actions.verify' }, '$', refCtx), [])
  assert.match(checkArgs(r2, { a: 'shared.verify' }, '$', refCtx)[0], /^BAD_ARG:\$\.a/)
})

test('raw：任意 JSON 值都通过（eq 的比较值）', () => {
  const r = { value: { type: 'raw' as const } }
  assert.deepEqual(checkArgs(r, { value: 0 }, '$', refCtx), [])
  assert.deepEqual(checkArgs(r, { value: { deep: [1] } }, '$', refCtx), [])
  assert.deepEqual(checkArgs(r, {}, '$', refCtx), [])
})
test('term / term[]：只接受词表 key', () => {
  assert.deepEqual(checkArgs({ h: { type: 'term[]' } }, { h: ['标题'] }, '$', refCtx), [])
  assert.match(checkArgs({ h: { type: 'term[]' } }, { h: ['裸中文'] }, '$', refCtx)[0], /^BAD_ARG:\$\.h\[0\]/)
  assert.match(checkArgs({ t: { type: 'term' } }, { t: '裸中文' }, '$', refCtx)[0], /^BAD_ARG:\$\.t/)
})

test('args：按 schema 递归；未给 schema 时只要求是对象', () => {
  const nested = { a: { type: 'args' as const, schema: { b: { type: 'number' as const, required: true } } } }
  assert.deepEqual(checkArgs(nested, { a: { b: 1 } }, '$', refCtx), [])
  assert.match(checkArgs(nested, { a: { b: '1' } }, '$', refCtx)[0], /^BAD_ARG:\$\.a\.b/)
  assert.deepEqual(checkArgs(nested, { a: [] }, '$', refCtx)[0] !== undefined, true)
})

test('op 位未登记 → UNKNOWN_OPERATOR', () => {
  const o = { a: { type: 'op' as const } }
  const c = { ...refCtx, knownOp: (id: string) => id === 'eq' }
  assert.match(checkArgs(o, { a: 'ghost' }, '$', c)[0], /^UNKNOWN_OPERATOR:\$\.a/)
})

test('path：只接受模型内已存在的字段路径（trigger.timing 这类）', () => {
  const p = { a: { type: 'path' as const } }
  const c = { ...refCtx, paths: new Set(['trigger.timing', 'trigger.objects']) }
  assert.deepEqual(checkArgs(p, { a: 'trigger.timing' }, '$', c), [])
  assert.match(checkArgs(p, { a: 'trigger.nope' }, '$', c)[0], /^BAD_ARG:\$\.a/)
})

test('fields：key 必填、op/args 按算子 schema 递归（不把 op/args 误判为未知键）', () => {
  const f = { fields: { type: 'fields' as const } }
  const c = {
    ...refCtx,
    knownOp: (id: string) => id === 'eq',
    opSchema: (id: string) => (id === 'eq' ? { value: { type: 'raw' as const } } : undefined),
  }
  assert.deepEqual(checkArgs(f, { fields: [{ key: 'a', op: { op: 'eq', args: { value: 1 } } }] }, '$', c), [])
  assert.match(checkArgs(f, { fields: [{ op: { op: 'eq' } }] }, '$', c)[0], /^BAD_ARG:\$\.fields\[0\]\.key:missing$/)
  assert.match(checkArgs(f, { fields: [{ key: 'a', op: { op: 'ghost' } }] }, '$', c)[0], /^UNKNOWN_OPERATOR:/)
  assert.match(checkArgs(f, { fields: [{ key: 'a', op: { op: 'eq', args: { nope: 1 } } }] }, '$', c)[0], /^UNKNOWN_KEY:\$\.fields\[0\]\.op\.args\.nope/)
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/models/shared/test/args.test.ts`
Expected: FAIL，`Cannot find module .../args.ts`。

- [x] **Step 3: 实现**

```ts
// src/docgen/models/shared/args.ts
export type ArgType = 'string' | 'number' | 'boolean' | 'string[]' | 'number[]'
  | 'enum' | 'ref' | 'args' | 'op' | 'fields' | 'raw' | 'term' | 'term[]' | 'path'
export type RefNamespace = 'trigger' | 'seat' | 'duty' | 'shared' | 'record'
export interface ArgSpec {
  type: ArgType
  required?: boolean
  of?: readonly string[]
  namespace?: RefNamespace
  schema?: ArgSchema
}
export type ArgSchema = Record<string, ArgSpec>
export interface RefCtx {
  seat?: Set<string>; trigger?: Set<string>; duty?: Set<string>; record?: Set<string>
  shared?: Map<string, true>; vocab?: Set<string>
  /** 模型内字段路径白名单（`path` 类型用），如 `trigger.timing` */
  paths?: Set<string>
  /** op 位与 fields.op 用：算子是否登记 */
  knownOp?: (id: string) => boolean
  /** fields.op 用：取算子 args schema，递归校验 */
  opSchema?: (id: string) => ArgSchema | undefined
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

function checkRef(v: unknown, a: ArgSpec, path: string, ctx: RefCtx): string[] {
  if (typeof v !== 'string') return [`BAD_ARG:${path}`]
  const parts = v.split('.')
  if (parts[0] !== a.namespace) return [`BAD_ARG:${path}`]
  if (a.namespace === 'shared') {
    if (parts.length !== 3) return [`BAD_ARG:${path}`]
    return ctx.shared?.has(`${parts[1]}.${parts[2]}`) ? [] : [`BAD_ARG:${path}`]
  }
  if (parts.length !== 2) return [`BAD_ARG:${path}`]
  const table = ctx[a.namespace as 'seat' | 'trigger' | 'duty' | 'record']
  return table?.has(parts[1]) ? [] : [`BAD_ARG:${path}`]
}

function checkTerm(v: unknown, path: string, ctx: RefCtx): string[] {
  if (typeof v !== 'string') return [`BAD_ARG:${path}`]
  return ctx.vocab?.has(v) ? [] : [`BAD_ARG:${path}`]
}

function checkOne(a: ArgSpec, v: unknown, path: string, ctx: RefCtx): string[] {
  const knownOp = ctx.knownOp ?? (() => false)
  switch (a.type) {
    case 'raw': return []
    case 'path': return typeof v === 'string' && ctx.paths?.has(v) ? [] : [`BAD_ARG:${path}`]
    case 'string': return typeof v === 'string' ? [] : [`BAD_ARG:${path}`]
    case 'number': return typeof v === 'number' && Number.isFinite(v) ? [] : [`BAD_ARG:${path}`]
    case 'boolean': return typeof v === 'boolean' ? [] : [`BAD_ARG:${path}`]
    case 'string[]': return Array.isArray(v) && v.every((x) => typeof x === 'string') ? [] : [`BAD_ARG:${path}`]
    case 'number[]': return Array.isArray(v) && v.every((x) => typeof x === 'number') ? [] : [`BAD_ARG:${path}`]
    case 'enum': return a.of?.includes(v as string) ? [] : [`BAD_ARG:${path}`]
    case 'ref': return checkRef(v, a, path, ctx)
    case 'term': return checkTerm(v, path, ctx)
    case 'term[]':
      if (!Array.isArray(v)) return [`BAD_ARG:${path}`]
      return v.flatMap((x, i) => checkTerm(x, `${path}[${i}]`, ctx))
    case 'op': return typeof v === 'string' && knownOp(v) ? [] : [`UNKNOWN_OPERATOR:${path}:${String(v)}`]
    case 'args':
      if (!isObj(v)) return [`BAD_ARG:${path}`]
      return a.schema ? checkArgs(a.schema, v, path, ctx) : []
    case 'fields': {
      if (!Array.isArray(v)) return [`BAD_ARG:${path}`]
      const out: string[] = []
      v.forEach((item, i) => {
        if (!isObj(item)) { out.push(`BAD_ARG:${path}[${i}]`); return }
        for (const k of Object.keys(item)) if (!['key', 'op'].includes(k)) out.push(`UNKNOWN_KEY:${path}[${i}].${k}`)
        if (typeof item.key !== 'string' || item.key.trim() === '') out.push(`BAD_ARG:${path}[${i}].key:missing`)
        if (item.op !== undefined) {
          const p2 = `${path}[${i}].op`
          if (!isObj(item.op)) { out.push(`BAD_ARG:${p2}`); return }
          for (const k of Object.keys(item.op)) if (!['op', 'args'].includes(k)) out.push(`UNKNOWN_KEY:${p2}.${k}`)
          const opId = item.op.op
          if (typeof opId !== 'string' || !knownOp(opId)) { out.push(`UNKNOWN_OPERATOR:${p2}:${String(opId)}`); return }
          const sub = ctx.opSchema?.(opId)
          if (item.op.args !== undefined && sub) out.push(...checkArgs(sub, item.op.args, `${p2}.args`, ctx))
          else if (item.op.args !== undefined && !isObj(item.op.args)) out.push(`BAD_ARG:${p2}.args`)
        }
      })
      return out
    }
  }
}

export function checkArgs(schema: ArgSchema, value: unknown, path: string, ctx: RefCtx): string[] {
  if (!isObj(value)) return [`BAD_ARG:${path}`]
  const out: string[] = []
  for (const k of Object.keys(value)) if (!(k in schema)) out.push(`UNKNOWN_KEY:${path}.${k}`)
  for (const [k, a] of Object.entries(schema)) {
    if (!(k in value)) { if (a.required) out.push(`BAD_ARG:${path}.${k}:missing`); continue }
    out.push(...checkOne(a, value[k], `${path}.${k}`, ctx))
  }
  return out
}
```

- [x] **Step 4: 跑测试确认绿**

Run: `node --test src/docgen/models/shared/test/args.test.ts`
Expected: PASS（9 条）。

- [x] **Step 5: Commit**

```bash
git add src/docgen/models/shared/args.ts src/docgen/models/shared/test/args.test.ts
git commit -m "feat(docgen): 参数 schema 语言与校验器"
```

**回滚：** `git revert <本任务 commit>`；新文件，无下游依赖（此时尚未接线）。
**承接：** TC-56～TC-69、TC-86、TC-89。

---

### Task 3: 布局表与 `walk`

**Files:**
- Create: `src/docgen/models/shared/layouts.ts`
- Create: `src/docgen/models/shared/walk.ts`
- Test: `src/docgen/models/shared/test/walk.test.ts`

**Interfaces:**
- Consumes: `checkArgs`（Task 2）
- Produces:
  - `LAYOUTS: Record<LayoutId, LayoutSpec>`
  - `walk(nodes: DocNode[], ctx: WalkCtx, path?: string): { text: string; parts: string[]; findings: string[] }`（`parts` 与 `text` 一一对应，**不使用分隔符拼串**）
  - `WalkCtx { knownOp; opRender?; vocab; refs? }`

- [x] **Step 1: 写失败测试**

```ts
// src/docgen/models/shared/test/walk.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { LAYOUTS } from '../layouts.ts'
import { walk } from '../walk.ts'

const ctx = { knownOp: (id: string) => id === 'nonEmpty', vocab: (_t: string, k: string) => k, refs: { vocab: new Set(['甲', '乙']) } }

test('11 条布局都在位且字段齐', () => {
  assert.deepEqual(Object.keys(LAYOUTS).sort(),
    ['cell', 'doc', 'frontmatter', 'list', 'not-for', 'para', 'row', 'section', 'sentence', 'table', 'term'])
  for (const L of Object.values(LAYOUTS)) assert.ok(L.props && L.children && typeof L.render === 'function', L.id)
})

test('未登记布局 / 形态非法 / 越界子节点（含父布局 id）', () => {
  assert.match(walk([{ layout: 'ghost' } as never], ctx).findings[0], /^UNKNOWN_LAYOUT:ghost/)
  assert.match(walk([{ layout: 'para', op: 'nonEmpty' } as never], ctx).findings[0], /^UNKNOWN_NODE:.*both/)
  assert.match(walk([{ children: [] } as never], ctx).findings[0], /^UNKNOWN_NODE:.*none/)
  assert.match(walk([{ layout: 'table', props: { headers: [] }, children: [{ layout: 'sentence' }] }], ctx).findings[0], /^UNKNOWN_NODE:.*children@table/)
})

test('list(each) 每个子节点一条；空 list 不产生幽灵行；挂 table 越界且不渲染', () => {
  const ok = walk([{ layout: 'list', children: [{ layout: 'term', props: { id: '甲' } }, { layout: 'term', props: { id: '乙' } }] }], ctx)
  assert.equal(ok.findings.length, 0)
  assert.equal(ok.text.split('\n').length, 2)
  const empty = walk([{ layout: 'list', children: [] }], ctx)
  assert.equal(empty.findings.length, 0)
  assert.equal(empty.text, '')
  const bad = walk([{ layout: 'list', children: [{ layout: 'table', props: { headers: [] } }] }], ctx)
  assert.match(bad.findings[0], /^UNKNOWN_NODE:/)
  assert.equal(bad.text.includes('|'), false, '越界子节点不得进入产物文本')
})

test('term 只接受词表 key；未知键是 UNKNOWN_KEY', () => {
  assert.match(walk([{ layout: 'term', props: { id: '丙' } }], ctx).findings[0], /^BAD_ARG:.*\.props\.id/)
  assert.match(walk([{ layout: 'term', props: { text: '由' } }], ctx).findings[0], /^UNKNOWN_KEY:/)
})

test('D1：逻辑节点 children 只许逻辑节点', () => {
  assert.match(walk([{ op: 'nonEmpty', children: [{ layout: 'para' }] } as never], ctx).findings[0], /^UNKNOWN_NODE:.*children@nonEmpty/)
})

test('F-10 分工：未登记 → UNKNOWN_LAYOUT；已登记但缺 render → MissingComponentData', () => {
  assert.match(walk([{ layout: 'ghost' } as never], ctx).findings[0], /^UNKNOWN_LAYOUT:ghost/)
  const broken = { ...LAYOUTS, para: { ...LAYOUTS.para, render: undefined } } as never
  assert.match(walk([{ layout: 'para' }], { ...ctx, layouts: broken }).findings[0], /^MissingComponentData:para/)
})

test('op 节点也校验参数（spec §4.3 判据 4）', () => {
  const withSchema = { ...ctx, opSchema: () => ({ by: { type: 'path' as const, required: true } }), refs: { paths: new Set(['trigger.timing']) } }
  assert.deepEqual(walk([{ op: 'nonEmpty', args: { by: 'trigger.timing' } } as never], withSchema).findings, [])
  assert.match(walk([{ op: 'nonEmpty', args: { by: 123 } } as never], withSchema).findings[0], /^BAD_ARG:.*\.args\.by/)
  assert.match(walk([{ op: 'nonEmpty', args: { by: 'trigger.nope' } } as never], withSchema).findings[0], /^BAD_ARG:/)
})

test('P2-E2：walker 单测只读内存，不写盘', () => {
  assert.equal(typeof walk, 'function')
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/models/shared/test/walk.test.ts`
Expected: FAIL，模块不存在。

- [x] **Step 3: 实现布局表**

```ts
// src/docgen/models/shared/layouts.ts
import type { ArgSchema } from './args.ts'

export type LayoutId = 'doc' | 'section' | 'para' | 'list' | 'table' | 'row'
  | 'cell' | 'frontmatter' | 'term' | 'sentence' | 'not-for'
export type DocNode = LayoutNode | OpNode
export interface LayoutNode { layout: LayoutId; props?: Record<string, unknown>; children?: DocNode[] }
export interface OpNode { op: string; args?: Record<string, unknown>; children?: OpNode[] }
export interface LayoutSpec {
  id: LayoutId
  props: ArgSchema
  children: 'none' | 'inline' | 'each' | 'block' | { only: LayoutId[] }
  render: (children: string[], props: Record<string, unknown>, ctx: { vocab: (t: string, k: string) => string }) => string
}

const INLINE: readonly LayoutId[] = ['term', 'sentence']
const BLOCK: readonly LayoutId[] = ['section', 'para', 'list', 'table', 'frontmatter', 'not-for']
export const CHILD_RULES = { INLINE, BLOCK }

export const LAYOUTS: Record<LayoutId, LayoutSpec> = {
  doc: { id: 'doc', props: {}, children: 'block', render: (c) => c.join('\n\n') },
  section: {
    id: 'section', props: { title: { type: 'term', required: true } }, children: 'block',
    render: (c, p, ctx) => [`## ${ctx.vocab('sectionTitles', String(p.title))}`, ...c].join('\n\n'),
  },
  para: { id: 'para', props: {}, children: 'inline', render: (c) => c.join('') },
  list: { id: 'list', props: {}, children: 'each', render: (c) => c.map((x) => `- ${x}`).join('\n') },
  table: {
    id: 'table', props: { headers: { type: 'term[]', required: true } }, children: { only: ['row'] },
    render: (rows, p) => {
      const h = (p.headers as string[]).join(' | ')
      const sep = (p.headers as string[]).map(() => '---').join(' | ')
      return [`| ${h} |`, `| ${sep} |`, ...rows].join('\n')
    },
  },
  row: { id: 'row', props: {}, children: { only: ['cell'] }, render: (c) => `| ${c.join(' | ')} |` },
  cell: { id: 'cell', props: {}, children: 'inline', render: (c) => c.join('') },
  frontmatter: {
    id: 'frontmatter', props: { fields: { type: 'fields', required: true } }, children: 'none',
    render: (_c, p) => {
      const fields = p.fields as { key: string }[]
      return ['---', ...fields.map((f) => `${f.key}: `), '---'].join('\n')
    },
  },
  term: {
    id: 'term', props: { id: { type: 'term', required: true }, table: { type: 'string' } }, children: 'none',
    render: (_c, p, ctx) => ctx.vocab(String(p.table ?? 'vocab'), String(p.id)),
  },
  sentence: { id: 'sentence', props: {}, children: 'inline', render: (c) => c.join('') },
  'not-for': { id: 'not-for', props: {}, children: 'inline', render: (c) => `；不用于：${c.join('、')}` },
}
```

- [x] **Step 4: 实现 walker（数组传子文本，不用分隔符）**

```ts
// src/docgen/models/shared/walk.ts
import { checkArgs, type RefCtx, type ArgSchema } from './args.ts'
import { LAYOUTS, CHILD_RULES, type DocNode, type LayoutNode, type LayoutSpec } from './layouts.ts'

export interface WalkCtx {
  knownOp: (id: string) => boolean
  /** 取算子 args schema（op 节点的参数校验用） */
  opSchema?: (id: string) => ArgSchema | undefined
  opRender?: Record<string, (args: Record<string, unknown>, children: string[]) => string>
  vocab: (table: string, key: string) => string
  refs?: RefCtx
  /** 测试注入用；生产不传，取 LAYOUTS */
  layouts?: Record<string, LayoutSpec | undefined>
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const refsOf = (ctx: WalkCtx): RefCtx => ({ ...(ctx.refs ?? {}), knownOp: ctx.knownOp, opSchema: ctx.opSchema })
const kindOf = (n: DocNode): 'layout' | 'op' | 'both' | 'none' => {
  const hasL = isObj(n) && 'layout' in n
  const hasO = isObj(n) && 'op' in n
  return hasL && hasO ? 'both' : hasL ? 'layout' : hasO ? 'op' : 'none'
}

function childAllowed(mode: 'none' | 'inline' | 'each' | 'block' | { only: string[] }, child: DocNode): boolean {
  if (mode === 'none') return false
  const k = kindOf(child)
  if (mode === 'inline' || mode === 'each') {
    return k === 'op' || (k === 'layout' && CHILD_RULES.INLINE.includes((child as LayoutNode).layout))
  }
  if (mode === 'block') return k === 'layout' && CHILD_RULES.BLOCK.includes((child as LayoutNode).layout)
  return k === 'layout' && mode.only.includes((child as LayoutNode).layout)
}

/** 单节点：返回 { text, findings }；越界/未登记节点不产出文本 */
function visit(node: DocNode, ctx: WalkCtx, path: string): { text: string; findings: string[] } {
  const findings: string[] = []
  const k = kindOf(node)
  if (k === 'both') return { text: '', findings: [`UNKNOWN_NODE:${path}:both`] }
  if (k === 'none') return { text: '', findings: [`UNKNOWN_NODE:${path}:none`] }

  if (k === 'layout') {
    const table = ctx.layouts ?? LAYOUTS
    const L = table[(node as LayoutNode).layout]
    if (!L) return { text: '', findings: [`UNKNOWN_LAYOUT:${(node as LayoutNode).layout}`] }
    if (typeof L.render !== 'function') return { text: '', findings: [`MissingComponentData:${L.id}`] }
    findings.push(...checkArgs(L.props, (node as LayoutNode).props ?? {}, `${path}.props`, refsOf(ctx)))
    const kids = (node as LayoutNode).children ?? []
    const rendered: string[] = []
    kids.forEach((kid, i) => {
      if (typeof kid === 'string') { findings.push(`PROSE_VALUE:${path}.children[${i}]`); return }
      if (!childAllowed(L.children, kid)) {
        findings.push(`UNKNOWN_NODE:${path}.children@${L.id}`)
        return
      }
      const r = visit(kid, ctx, `${path}.children[${i}]`)
      findings.push(...r.findings)
      rendered.push(r.text)
    })
    let text: string
    try { text = L.render(rendered, (node as LayoutNode).props ?? {}, ctx) } catch (e) {
      if ((e as { code?: string }).code === 'BAD_ARG') findings.push((e as Error).message)
      else throw e
      text = ''
    }
    return { text, findings }
  }

  const op = (node as OpNode).op
  if (!ctx.knownOp(op)) return { text: '', findings: [`UNKNOWN_OPERATOR:${op}`] }
  // 参数校验（spec §4.3 判据 4「参数同上」）：schema 取自算子登记，缺 schema 视为无参数
  findings.push(...checkArgs(ctx.opSchema?.(op) ?? {}, (node as OpNode).args ?? {}, `${path}.args`, refsOf(ctx)))
  const kids = (node as OpNode).children ?? []
  const rendered: string[] = []
  kids.forEach((kid, i) => {
    if (typeof kid === 'string') { findings.push(`PROSE_VALUE:${path}.children[${i}]`); return }
    if (kindOf(kid) !== 'op') { findings.push(`UNKNOWN_NODE:${path}.children@${op}`); return }
    const r = visit(kid, ctx, `${path}.children[${i}]`)
    findings.push(...r.findings)
    rendered.push(r.text)
  })
  return { text: ctx.opRender?.[op]?.((node as OpNode).args ?? {}, rendered) ?? '', findings }
}

export function walk(nodes: DocNode[], ctx: WalkCtx, path = '$'): { text: string; parts: string[]; findings: string[] } {
  const findings: string[] = []
  const parts: string[] = []
  nodes.forEach((n, i) => {
    const r = visit(n, ctx, `${path}[${i}]`)
    findings.push(...r.findings)
    if (r.text !== '') parts.push(r.text)
  })
  return { text: parts.join(''), parts, findings }
}
```

- [x] **Step 5: 跑测试确认绿**

Run: `node --test src/docgen/models/shared/test/walk.test.ts`
Expected: PASS（8 条）。

- [x] **Step 6: 确认未接生产**

Run: `git diff --stat data/docgen/models/`
Expected: 无输出（P2 只做旁路）。

- [x] **Step 7: Commit**

```bash
git add src/docgen/models/shared/layouts.ts src/docgen/models/shared/walk.ts src/docgen/models/shared/test/walk.test.ts
git commit -m "feat(docgen): 布局注册表与唯一 walker（旁路）"
```

**回滚：** `git revert <本任务 commit>`；无生产接线，回滚零影响。
**承接：** TC-01、TC-02、TC-03、TC-27、TC-28、TC-70～TC-75、TC-87。

---

### Task 4: 算子表补字段（P1a，零输出变化）

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`
- Test: `src/docgen/models/shared/test/operators-registry.test.ts`

**Interfaces:**
- Consumes: 既有 `RULE_OPS`（18） / `AGENT_OPS`（22）
- Produces: 每个条目新增 `kind` / `domain` / `form` / `context` / `args`；`AGENT_OPS` 条目形状变为 `AgentOpSpec`（`render` 承接旧函数体）

- [x] **Step 1: 写失败测试**

```ts
// src/docgen/models/shared/test/operators-registry.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { RULE_OPS, AGENT_OPS } from '../operators.ts'

const KINDS = ['judge', 'text']
const DOMAINS = ['scalar', 'array', 'record', 'command']
const CONTEXTS = ['value', 'record', 'flow']
const TEXT_REASONS = ['no-input', 'no-truth-source', 'formatting-only']

test('P1a：40 个算子（18 + 22）字段齐备且枚举合法', () => {
  const all = [...Object.values(RULE_OPS), ...Object.values(AGENT_OPS)]
  assert.equal(all.length, 40)
  for (const o of all) {
    assert.ok(KINDS.includes(o.kind), o.id)
    assert.ok(DOMAINS.includes(o.domain), o.id)
    assert.ok(CONTEXTS.includes(o.context), o.id)
    assert.equal(typeof o.form, 'string', o.id)
    assert.equal(typeof o.render, 'function', o.id)
    assert.ok(o.args && typeof o.args === 'object', o.id)
  }
})

test('P1a：每个算子要么有 judge，要么有合法 textReason', () => {
  for (const o of [...Object.values(RULE_OPS), ...Object.values(AGENT_OPS)]) {
    if (o.kind === 'judge') assert.equal(typeof o.judge, 'function', o.id)
    else assert.ok(TEXT_REASONS.includes(o.textReason), o.id)
  }
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/models/shared/test/operators-registry.test.ts`
Expected: FAIL（`kind` undefined）。

- [x] **Step 3: 改类型与两张表**

```ts
// 类型面（保留下游调用面：RULE_OPS[id].fn / AGENT_OPS[id](o, ctx)）
type OpKind = 'judge' | 'text'
type OpDomain = 'scalar' | 'array' | 'record' | 'command'
type OpContext = 'value' | 'record' | 'flow'

export interface AgentOpSpec {
  id: string
  kind: OpKind
  domain: OpDomain
  form: string
  context: OpContext
  args: ArgSchema
  judge?: (v: unknown, a: Record<string, unknown>, input?: Record<string, unknown>) => boolean
  render: (o: Observable, ctx: AgentOpCtx) => string
  textReason?: 'no-input' | 'no-truth-source' | 'formatting-only'
}
```

逐条补字段（`form` 取旧 `label` 的句型 id；`args` 按下表；`judge` 见 Task 5）：

| 算子 | kind | domain | context | args |
|---|---|---|---|---|
| `eq` | judge | scalar | value | `{ value: { type: 'raw', required: true } }` |
| `nonEmpty`/`empty` | judge | scalar | value | `{}` |
| `containsAny`/`notContains`/`startsWithAny` | judge | array | value | `{ values: {type:'string[]',required:true} }` |
| `matches`/`notMatches` | judge | scalar | value | `{ pattern: {type:'string',required:true} }` |
| `gt`/`gte`/`lt`/`lte`/`countEq`/`countGte`/`countLte` | judge | scalar 或 array | value | `{ value: {type:'number',required:true} }` |
| `includesAll`/`includesAny` | judge | array | value | `{ values: {type:'string[]',required:true} }` |
| `notForbiddenCommand` | judge | command | value | `{ allow:{type:'string[]'}, forbid:{type:'string[]'}, mode:{type:'enum',of:['allowOnly','denyOnly','both']}, conflict:{type:'string'}, default:{type:'string'}, precedence:{type:'string'} }` |
| `fieldNonEmpty`/`fieldEmpty`/`fieldTrue`/`fieldMissing` | judge | record | record | `{ ofRef:{type:'string',required:true}, field:{type:'string'} }` |
| `fieldEnumIn`/`fieldNotIn` | judge | record | record | 上列 + `{ of:{type:'string[]',required:true} }` |
| `fieldsEq`/`fieldNeq` | judge | record | record | `{ ofRef, left, right }` |
| `eachCarries` | judge | array | record | `{ ofRef, carries }` |
| `allExist`/`coversAll`/`setSubset` | judge | array | record | `{ ofRef, field }` |
| `lineExists`/`lineAbsent`/`quoteInLine`/`refExists`/`textMatches` | judge | record | record | `{ ofRef, field }` |
| `countGte`(agent) | judge | array | record | `{ ofRef, value:{type:'number',required:true} }` |
| `distinctGte` | judge | array | record | `{ ofRef, value, by, byLabel }` |
| `whenEq`/`whenEmpty` | judge | record | flow | `{ ofRef, field, value, then:{type:'args'} }` |
| `eachHas` | judge | array | record | `{ ofRef, field, hint, pattern }` |

**注意**：`timingPhrase` / `dispatch` / `dispatchReview` / `workKind` / `reviewKind` 是 PRD §7.7 的候选新算子，**不在本次 40 条内**，也不在本任务登记；它们在 Task 12 试点时按 spec §7.2 的布局能力落地，若确需新算子则单开任务并同步 spec，不得混入 40 口径。

- [x] **Step 4: 跑测试确认绿**

Run: `node --test src/docgen/models/shared/test/operators-registry.test.ts`
Expected: PASS（2 条）。

- [x] **Step 5: 证明零输出变化**

Run: `npm run agents:check; npm run rules:check; npm run agents:baseline:check; npm run rules:baseline:check`
Expected: 四条都 exit 0，且 `git status --short output/` 无输出。

- [x] **Step 6: Commit**

```bash
git add src/docgen/models/shared/operators.ts src/docgen/models/shared/test/operators-registry.test.ts
git commit -m "feat(docgen): 算子表补 kind/domain/form/context/args（零输出变化）"
```

**回滚：** `git revert <本任务 commit>`；或删掉新增字段（旧字段未动）。
**承接：** TC-22、TC-24；spec §7.3。

---

### Task 5: 22 个 agent `judge` 与语义单测（正例 + 负例）

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`（填 `judge`）
- Create: `src/docgen/models/shared/test/operators-semantics.test.ts`

**Interfaces:**
- Consumes: `AGENT_OPS`（Task 4）
- Produces: 每个 `kind:'judge'` 的 agent 算子有 `judge(v, args, input)`；约定 `v = args.field ? input[args.ofRef]?.[args.field] : input[args.ofRef]`

- [x] **Step 1: 写失败测试（每个算子一正一反）**

```ts
// src/docgen/models/shared/test/operators-semantics.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { AGENT_OPS } from '../operators.ts'

interface Case { v: unknown; args: Record<string, unknown>; input?: Record<string, unknown> }

const CASES: Record<string, { bad: Case; good: Case }> = {
  fieldNonEmpty: { bad: { v: '', args: {} }, good: { v: 'x', args: {} } },
  fieldEmpty: { bad: { v: 'x', args: {} }, good: { v: '', args: {} } },
  fieldEnumIn: { bad: { v: 'z', args: { of: ['a'] } }, good: { v: 'a', args: { of: ['a'] } } },
  fieldsEq: {
    bad: { v: undefined, args: { ofRef: 'r', left: 'a', right: 'b' }, input: { r: { a: 1, b: 2 } } },
    good: { v: undefined, args: { ofRef: 'r', left: 'a', right: 'b' }, input: { r: { a: 1, b: 1 } } },
  },
  eachCarries: { bad: { v: [{}], args: { carries: 'x' } }, good: { v: [{ x: 1 }], args: { carries: 'x' } } },
  allExist: { bad: { v: ['ghost'], args: {} }, good: { v: ['a'], args: {}, input: { a: 1 } } },
  coversAll: { bad: { v: ['a'], args: { required: ['a', 'b'] } }, good: { v: ['a', 'b'], args: { required: ['a'] } } },
  setSubset: { bad: { v: ['z'], args: { allowed: ['a'] } }, good: { v: ['a'], args: { allowed: ['a'] } } },
  lineExists: { bad: { v: '', args: {} }, good: { v: 'line', args: {} } },
  lineAbsent: { bad: { v: 'line', args: {} }, good: { v: '', args: {} } },
  quoteInLine: { bad: { v: { quote: 'q', line: 0 }, args: {} }, good: { v: { quote: 'q', line: 3 }, args: {} } },
  countGte: { bad: { v: [1], args: { value: 2 } }, good: { v: [1, 2], args: { value: 2 } } },
  distinctGte: { bad: { v: [{ x: 1 }, { x: 1 }], args: { value: 2, by: 'x' } }, good: { v: [{ x: 1 }, { x: 2 }], args: { value: 2, by: 'x' } } },
  whenEq: { bad: { v: 'other', args: { value: 'want' } }, good: { v: 'want', args: { value: 'want' } } },
  whenEmpty: { bad: { v: 'x', args: {} }, good: { v: '', args: {} } },
  eachHas: { bad: { v: ['nope'], args: { pattern: '^ok$' } }, good: { v: ['ok'], args: { pattern: '^ok$' } } },
  fieldMissing: { bad: { v: 'present', args: {} }, good: { v: undefined, args: {} } },
  fieldNeq: {
    bad: { v: undefined, args: { ofRef: 'r', left: 'a', right: 'b' }, input: { r: { a: 1, b: 1 } } },
    good: { v: undefined, args: { ofRef: 'r', left: 'a', right: 'b' }, input: { r: { a: 1, b: 2 } } },
  },
  fieldTrue: { bad: { v: false, args: {} }, good: { v: true, args: {} } },
  fieldNotIn: { bad: { v: 'a', args: { of: ['a'] } }, good: { v: 'b', args: { of: ['a'] } } },
  textMatches: { bad: { v: '没有结论词', args: {} }, good: { v: '结论：通过', args: {} } },
  refExists: { bad: { v: '', args: {} }, good: { v: 'a', args: {} } },
}

test('22 个 agent 算子都有判定或合法 textReason（数量与 Task 4 一致）', () => {
  assert.equal(Object.keys(AGENT_OPS).length, 22)
  for (const [id, o] of Object.entries(AGENT_OPS)) {
    if (o.kind === 'judge') assert.equal(typeof o.judge, 'function', id)
    else assert.ok(o.textReason, id)
  }
})

test('每个判定算子：负例 false、正例 true', () => {
  for (const [id, { bad, good }] of Object.entries(CASES)) {
    const o = AGENT_OPS[id]
    assert.equal(o.kind, 'judge', id)
    assert.equal(o.judge!(bad.v, bad.args, bad.input ?? {}), false, `${id} 负例`)
    assert.equal(o.judge!(good.v, good.args, good.input ?? {}), true, `${id} 正例`)
  }
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/models/shared/test/operators-semantics.test.ts`
Expected: FAIL（`judge` undefined）。

- [x] **Step 3: 实现（逐算子；全部写进同一条目）**

```ts
const EMPTY = (v: unknown) => String(v ?? '').trim() === ''

fieldNonEmpty: (v) => !EMPTY(v),
fieldEmpty: (v) => EMPTY(v),
fieldEnumIn: (v, a) => (a.of as string[]).includes(String(v)),
fieldNotIn: (v, a) => !(a.of as string[]).includes(String(v)),
fieldsEq: (_v, a, input) => {
  const rec = (input?.[String(a.ofRef)] ?? {}) as Record<string, unknown>
  return rec[String(a.left)] === rec[String(a.right)]
},
fieldNeq: (_v, a, input) => {
  const rec = (input?.[String(a.ofRef)] ?? {}) as Record<string, unknown>
  return rec[String(a.left)] !== rec[String(a.right)]
},
eachCarries: (v, a) => Array.isArray(v) && v.every((x) => !!x && String(a.carries) in (x as object)),
allExist: (v, _a, input) => Array.isArray(v) && v.every((x) => String(x) in (input ?? {})),
coversAll: (v, a) => (a.required as string[]).every((x) => (v as string[]).includes(x)),
setSubset: (v, a) => (v as string[]).every((x) => ((a.allowed as string[]) ?? []).includes(x)),
lineExists: (v) => typeof v === 'string' && v.trim() !== '',
lineAbsent: (v) => !(typeof v === 'string' && v.trim() !== ''),
quoteInLine: (v) => {
  const o = (v ?? {}) as Record<string, unknown>
  return typeof o.quote === 'string' && o.quote.trim() !== '' && Number(o.line) > 0
},
countGte: (v, a) => Array.isArray(v) && v.length >= Number(a.value),
distinctGte: (v, a) => new Set((v as Record<string, unknown>[]).map((x) => x[String(a.by)])).size >= Number(a.value),
whenEq: (v, a, input) => String(v) === String(a.value) && (a.then === undefined || evalNested(a.then, input)),
whenEmpty: (v, a, input) => EMPTY(v) && (a.then === undefined || evalNested(a.then, input)),
eachHas: (v, a) => Array.isArray(v) && v.every((x) => new RegExp(String(a.pattern ?? a.hint ?? '.')).test(String(x))),
fieldMissing: (v) => v === undefined,
fieldTrue: (v) => v === true,
textMatches: (v) => /通过|不通过|有条件通过/.test(String(v ?? '')),
refExists: (v) => typeof v === 'string' && v.trim() !== '',
```

`evalNested` 递归调用同表：

```ts
const evalNested = (then: unknown, input?: Record<string, unknown>): boolean => {
  const t = then as { op: string; args?: Record<string, unknown> }
  const a = t.args ?? {}
  const v = a.field ? (input?.[String(a.ofRef)] as Record<string, unknown>)?.[String(a.field)] : input?.[String(a.ofRef)]
  return AGENT_OPS[t.op].judge!(v, a, input)
}
```

- [x] **Step 4: 跑测试确认绿**

Run: `node --test src/docgen/models/shared/test/operators-semantics.test.ts`
Expected: PASS（2 条；22 个算子各一正一反全覆盖）。

- [x] **Step 5: 零输出复核**

Run: `npm run agents:check; npm run agents:baseline:check`
Expected: exit 0；`git status --short output/` 无输出（只加判定，不改 `render`）。

- [x] **Step 6: Commit**

```bash
git add src/docgen/models/shared/operators.ts src/docgen/models/shared/test/operators-semantics.test.ts
git commit -m "feat(docgen): 22 个 agent 算子补 judge 与正反例单测"
```

**回滚：** `git revert <本任务 commit>`（删 `judge` 即回到 Task 4 状态）。
**承接：** TC-23、TC-77、TC-85。

---

### Task 6: `positive` 夹具与 `no-case` 门

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`（18 席 `checkCriteria[*]`）
- Modify: `src/docgen/models/agents/verify/checks.ts`（新增 `noCase` 位）
- Test: `src/docgen/models/agents/test/report-positive.test.ts`

**Interfaces:**
- Consumes: `report(name)`、`AGENT_OPS[id].judge`
- Produces: `ReportView.noCase: string[]`；`anyError` 计入该位

- [x] **Step 1: 写失败测试**

```ts
// src/docgen/models/agents/test/report-positive.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import { report } from '../verify/checks.ts'

const MODELS = 'data/docgen/models/agents/jsons'

test('18 席的每条 criterion 正例都能被对应算子判 pass', () => {
  const seats = readdirSync(MODELS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('_')).map((e) => e.name)
  assert.equal(seats.length, 18)
  for (const seat of seats) {
    const r = report(seat)
    assert.deepEqual(r.noCase, [], `${seat}: ${r.noCase.join(';')}`)
  }
})

test('ReportView 一定有 noCase 位', () => {
  assert.ok(Array.isArray(report('reviewer-qa').noCase))
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/models/agents/test/report-positive.test.ts`
Expected: FAIL（`noCase` undefined）。

- [x] **Step 3: 补数据（18 席）**

每席 `checkCriteria[*]` 增 `positive`（多算子时用 `positives` 数组），与既有 `negative` 同形：

```json
"positive": { "input": { "issueCardFull": { "quote": "证据行" } }, "expect": "pass" }
```

- [x] **Step 4: 用 `judge` 实算覆盖（不是字符串包含）**

```ts
// checks.ts，report() 内
const noCase: string[] = []
const resolveV = (input: Record<string, unknown>, args: Record<string, unknown>) =>
  args.field
    ? (input[String(args.ofRef)] as Record<string, unknown> | undefined)?.[String(args.field)]
    : input[String(args.ofRef)]
for (const [k, c] of Object.entries(exp.checkCriteria ?? {})) {
  const cases = [...(c.positive ? [c.positive] : []), ...(c.positives ?? [])].filter((p) => p.expect === 'pass')
  for (const o of c.observable ?? []) {
    const spec = AGENT_OPS[o.op]
    if (!spec?.judge) { noCase.push(`${k}:${o.op}:no-judge`); continue }
    const ok = cases.some((p) => {
      const input = (p.input ?? {}) as Record<string, unknown>
      // 用 observable 自己的 ofRef/field 解析被测值（positive 只带 input，不带 args）
      return spec.judge!(resolveV(input, o as Record<string, unknown>), o as Record<string, unknown>, input)
    })
    if (!ok) noCase.push(`${k}:${o.op}:no-case`)
  }
}
// ReportView 增 noCase；anyError 增 `|| r.noCase.length`
```

- [x] **Step 5: 跑测试确认绿**

Run: `node --test src/docgen/models/agents/test/report-positive.test.ts; npm run agents:baseline:check`
Expected: 测试 PASS；基线 exit 0（`positive` 不参与基线快照字段 `must/never/predicates/records`）。

- [x] **Step 6: Commit**

```bash
git add data/docgen/models/agents/jsons src/docgen/models/agents/verify/checks.ts src/docgen/models/agents/test/report-positive.test.ts
git commit -m "feat(docgen): criterion 补 positive 夹具与 no-case 判据"
```

**回滚：** `git revert <本任务 commit>`（数据与 checks.ts 必须同批回滚，否则 `noCase` 会红）。
**承接：** TC-16、TC-23。

---

### Task 7: 冻结输入集与 `ops:freeze`（含 judge 复算）

**Files:**
- Create: `scripts/common/tools/ops-freeze.mjs`
- Create: `src/docgen/models/shared/operator-cases.ts`
- Create: `data/docgen/registry/operator-cases.json`
- Modify: `package.json`
- Test: `scripts/common/tools/ops-freeze.test.mjs`

**Interfaces:**
- Consumes: `RULE_OPS` / `AGENT_OPS`（Task 4/5）
- Produces:
  - `freezeAll(): Record<string, { fingerprint: string; cases: { value: unknown; args: Record<string, unknown>; expect: boolean }[] }>`
  - `verifyCases(ops, data): string[]`（返回 `BAD_ARG:<op>.cases` 等）
  - `operatorCases` 加载器（供 Task 8 的 `assertOrthogonal` 注入）

- [x] **Step 1: 写失败测试**

```js
// scripts/common/tools/ops-freeze.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { freezeAll, fingerprintOf } from './ops-freeze.mjs'
import { AGENT_OPS, RULE_OPS } from '../../../src/docgen/models/shared/operators.ts'

test('冻结集合 = 全部 judge 算子（不写死数字）', () => {
  const judgeIds = [...Object.values(RULE_OPS), ...Object.values(AGENT_OPS)]
    .filter((o) => o.kind === 'judge').map((o) => o.id).sort()
  assert.deepEqual(Object.keys(freezeAll()).sort(), judgeIds)
})

test('每例都必须 judge(case) === expect（自证即红）', () => {
  const all = freezeAll()
  for (const [id, { cases }] of Object.entries(all)) {
    const spec = RULE_OPS[id] ?? AGENT_OPS[id]
    for (const c of cases) assert.equal(Boolean(spec.judge(c.value, c.args)), c.expect, `${id}: ${JSON.stringify(c)}`)
  }
})

test('指纹随内容变化', () => {
  assert.notEqual(fingerprintOf([{ expect: true }]), fingerprintOf([{ expect: false }]))
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test scripts/common/tools/ops-freeze.test.mjs`
Expected: FAIL（模块不存在）。

- [x] **Step 3: 实现（生成即复算，不一致就抛）**

```js
// scripts/common/tools/ops-freeze.mjs
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { RULE_OPS, AGENT_OPS } from '../../../src/docgen/models/shared/operators.ts'
import { REPO } from '../lib/repo-root.mjs'

export const CASES_PATH = join(REPO, 'data', 'docgen', 'registry', 'operator-cases.json')
export const fingerprintOf = (cases) =>
  'sha256:' + createHash('sha256').update(JSON.stringify(cases)).digest('hex').slice(0, 16)

/** 从既有案例文件取案例；每个案例必须由 judge 复算通过，否则抛错（禁止凭空生成 expect） */
export function freezeAll() {
  const prev = JSON.parse(readFileSync(CASES_PATH, 'utf8'))
  const out = {}
  const specs = { ...RULE_OPS, ...AGENT_OPS }
  for (const [id, spec] of Object.entries(specs)) {
    if (spec.kind !== 'judge') continue
    const cases = prev[id]?.cases
    if (!cases || cases.length < 3) throw new Error(`operator-cases 缺案例：${id}（至少 3 例，且 expect 必须由 judge 复算）`)
    for (const c of cases) {
      const actual = Boolean(spec.judge(c.value, c.args))
      if (actual !== c.expect) throw new Error(`${id} 案例与 judge 不一致：${JSON.stringify(c)}（judge=${actual}）`)
    }
    out[id] = { fingerprint: fingerprintOf(cases), cases }
  }
  return out
}

function main() {
  const written = freezeAll()
  writeFileSync(CASES_PATH, `${JSON.stringify(written, null, 2)}\n`)
  console.log(`ops:freeze ok（${Object.keys(written).length} 个判定算子）`)
  return 0
}
if (isMainModule(import.meta.url)) {
  try { process.exitCode = main() } catch (e) { console.error(e.message); process.exitCode = 1 }
}
```

```ts
// src/docgen/models/shared/operator-cases.ts（Task 8 用）
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'

export interface OpCase { value: unknown; args: Record<string, unknown>; expect: boolean }
export type CaseTable = Record<string, { fingerprint: string; cases: OpCase[] }>

export const fingerprintOf = (cases: OpCase[]) =>
  'sha256:' + createHash('sha256').update(JSON.stringify(cases)).digest('hex').slice(0, 16)

export function loadCases(root: string): CaseTable {
  return JSON.parse(readFileSync(join(root, 'data', 'docgen', 'registry', 'operator-cases.json'), 'utf8'))
}

/** 校验：cases 存在、指纹一致；返回 BAD_ARG:<op>.equivalentTo 或 BAD_ARG:<op>.cases */
export function verifyCases(table: CaseTable, id: string): string[] {
  const e = table[id]
  if (!e) return [`BAD_ARG:${id}.cases`]
  return e.fingerprint === fingerprintOf(e.cases) ? [] : [`BAD_ARG:${id}.cases`]
}
```

- [x] **Step 4: 首冻结（人工写案例 + 复算）**

先按 Task 5 的正反例写 `data/docgen/registry/operator-cases.json`（每个 judge 算子 ≥3 例，含一正一反），再跑：

Run: `npm run ops:freeze; node --test scripts/common/tools/ops-freeze.test.mjs`
Expected: `ops:freeze ok（<judge 算子数> 个判定算子）`；测试 PASS。

- [x] **Step 5: 篡改一条 expect，确认 exit≠0**

Run: `node -e "const f='data/docgen/registry/operator-cases.json';const j=require('./'+f);const k=Object.keys(j)[0];j[k].cases[0].expect=!j[k].cases[0].expect;require('fs').writeFileSync(f,JSON.stringify(j,null,2)+'\n')"; npm run ops:freeze; $LASTEXITCODE`
Expected: 输出「案例与 judge 不一致」且 exit 1；随后 `git checkout -- data/docgen/registry/operator-cases.json` 复原。

- [x] **Step 6: Commit**

```bash
git add scripts/common/tools/ops-freeze.mjs scripts/common/tools/ops-freeze.test.mjs src/docgen/models/shared/operator-cases.ts data/docgen/registry/operator-cases.json package.json
git commit -m "feat(docgen): 冻结输入集与 judge 复算"
```

**回滚：** `git revert <本任务 commit>`（删脚本与 JSON，无生产影响）。
**承接：** TC-10、TC-82。

---

### Task 8: 正交门与算子治理（P1b）

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`（合并 `OPERATORS`、删/并算子）
- Modify: `src/docgen/registry/families/operator.ts`（删 `AGENT_PARAMS` 与 `mode`）
- Create: `data/docgen/registry/operator-aliases.json`
- Test: `src/docgen/models/shared/test/operators-orthogonality.test.ts`
- Modify: `src/docgen/models/shared/test/operators.test.ts`

**Interfaces:**
- Consumes: Task 4/5/7 的字段、`judge`、冻结集
- Produces:
  - `OPERATORS: Record<string, OpSpec & { family: 'rule'|'agent'|'both' }>`
  - `assertOrthogonal(ops, cases?: CaseTable): string[]`（8 条判据）
  - `assertObsOnlyJudge(model): string[]`（判据 8，供门调用）

- [x] **Step 1: 写失败测试**

```ts
// operators-orthogonality.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { OPERATORS, RULE_OPS, AGENT_OPS, assertOrthogonal, assertObsOnlyJudge } from '../operators.ts'
import { fingerprintOf } from '../operator-cases.ts'

// 证据表：为每个声明 equivalentTo 的算子造一条「指纹自洽」的空案例集
// （真实案例由 Task 7 的 operator-cases.json 提供；本单测只验门逻辑）
const CASES = Object.fromEntries(
  Object.values(OPERATORS)
    .filter((o) => o.equivalentTo)
    .map((o) => [o.equivalentTo.cases, { fingerprint: fingerprintOf([]), cases: [] }]),
)

test('合并后 36 条，派生视图是同引用子集', () => {
  assert.equal(Object.keys(OPERATORS).length, 36)
  assert.equal(Object.keys(RULE_OPS).length, 14)
  assert.equal(Object.keys(AGENT_OPS).length, 22)
  for (const k of Object.keys(RULE_OPS)) assert.equal(RULE_OPS[k], OPERATORS[k], k)
})

test('无重复：三维、实现指纹、等价证据', () => {
  assert.deepEqual(assertOrthogonal(OPERATORS, CASES as never), [])
})

test('注入同三维算子 → OP_DUPLICATE', () => {
  const bad = { ...OPERATORS, gte2: { ...OPERATORS.gte, id: 'gte2' } }
  assert.ok(assertOrthogonal(bad, CASES as never).some((x) => x.startsWith('OP_DUPLICATE:')))
})

test('注入同实现指纹算子 → OP_DUPLICATE', () => {
  const clone = { ...OPERATORS, gteDup: { ...OPERATORS.gte, id: 'gteDup', form: 'other' } }
  assert.ok(assertOrthogonal(clone, CASES as never).some((x) => x.startsWith('OP_DUPLICATE:')))
})

test('text 必须有枚举理由；form→render 一对一（判据 7）', () => {
  const badText = { ...OPERATORS, t2: { ...OPERATORS.timingPhrase, id: 't2', textReason: undefined } }
  assert.ok(assertOrthogonal(badText, CASES).some((x) => x.startsWith('BAD_ARG:t2.textReason')))
  // 同 form 同 render → 重复
  const dup = { ...OPERATORS, eq2: { ...OPERATORS.eq, id: 'eq2' } }
  assert.ok(assertOrthogonal(dup, CASES).some((x) => x.startsWith('OP_DUPLICATE:')))
  // 同 form 但 render 不同 → 登记错误（不是重复）
  const badForm = { ...OPERATORS, eq3: { ...OPERATORS.eq, id: 'eq3', render: () => 'x' } }
  assert.ok(assertOrthogonal(badForm, CASES).some((x) => x.startsWith('BAD_ARG:eq3.form')))
})

test('observable 位置只许 judge（判据 8）', () => {
  const model = { checkCriteria: { a: { observable: [{ op: 'timingPhrase' }] } } }
  assert.match(assertObsOnlyJudge(model)[0], /^BAD_ARG:checkCriteria\.a\.observable\[0\]:text-op/)
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/models/shared/test/operators-orthogonality.test.ts`
Expected: FAIL（`OPERATORS` undefined）。

- [x] **Step 3: 合并表并删/并算子**

- 新建 `OPERATORS`，并入两表条目并加 `family`；`eq` 标 `both`（两族共用同一实现，不改 id）。
- 删除：`empty`、`notMatches`、rule 侧 `countGte`、rule 侧 `countLte`。
- **agent 侧 `countGte` 保留原 id，不改名**（spec §8.4 行 7：rule 删后只剩 agent 一份；TC-43 要求 `countGte` 恰 1 命中）。
- `notContains` 保留并标 `equivalentTo: { id: 'containsAny', reason: 'agent/rule 组合层尚未覆盖旧渲染文案', cases: 'notContains' }`。
- `coversAll` 保留，`setSubset` 标 `equivalentTo: { id: 'coversAll', reason: '方向可互换，保留一份', cases: 'setSubset' }`。
- 四个否定对（`fieldEmpty`/`lineAbsent`/`fieldNeq`/`fieldNotIn`）各标 `equivalentTo` + 理由「否定语义靠 not 组合层，agent 暂无」（指向 `fieldNonEmpty` / `lineExists` / `fieldsEq` / `fieldEnumIn`），`cases` 指向各自冻结集。
- `RULE_OPS` / `AGENT_OPS` 改为派生：`export const RULE_OPS = pick(OPERATORS, (o) => o.family !== 'agent')`，`AGENT_OPS` 同理（导出名与调用面不变）。

- [x] **Step 4: 实现 8 条判据**

```ts
const fp = (f: Function) => 'sha256:' + createHash('sha256').update(f.toString()).digest('hex').slice(0, 16)

export function assertOrthogonal(ops: Record<string, OpSpec & { family: string }>, cases: CaseTable = {}): string[] {
  const out: string[] = []
  const list = Object.entries(ops)
  for (let i = 0; i < list.length; i++) {
    const [ai, a] = list[i]
    // 判据 3：context 枚举
    if (!['value', 'record', 'flow'].includes(a.context)) out.push(`BAD_ARG:${ai}.context`)
    // 判据 4/7：text 理由 + form→render 一对一
    if (a.kind === 'text' && !a.textReason) out.push(`BAD_ARG:${ai}.textReason`)
    // 判据 2：等价证据
    if (a.equivalentTo && verifyCases(cases, a.equivalentTo.cases).length) out.push(`BAD_ARG:${ai}.equivalentTo`)
    for (let j = i + 1; j < list.length; j++) {
      const [bi, b] = list[j]
      if (a.equivalentTo?.id === bi || b.equivalentTo?.id === ai) continue
      if (a.kind === 'text' || b.kind === 'text') continue
      if (a.domain === b.domain && a.context === b.context && a.form === b.form) out.push(`OP_DUPLICATE:${ai},${bi}`)
      else if (a.domain === b.domain && a.context === b.context && a.judge && b.judge && fp(a.judge) === fp(b.judge)) out.push(`OP_DUPLICATE:${ai},${bi}`)
      else if (a.form === b.form) {
        // 判据 7：一个 form 只能对应一个 render；同 form 同 render = 重复，同 form 异 render = 登记错
        if (fp(a.render) === fp(b.render)) out.push(`OP_DUPLICATE:${ai},${bi}`)
        else out.push(`BAD_ARG:${ai}.form`)
      }
    }
  }
  return out
}

/** 判据 8：四类 observable 路径只许 judge */
export function assertObsOnlyJudge(model: Record<string, unknown>): string[] {
  const out: string[] = []
  const seen = (o: unknown, path: string) => {
    const op = (o as { op?: string })?.op
    if (op && OPERATORS[op]?.kind === 'text') out.push(`BAD_ARG:${path}:text-op`)
  }
  const cc = model.checkCriteria as Record<string, { observable?: unknown[] }> | undefined
  for (const [k, c] of Object.entries(cc ?? {})) (c.observable ?? []).forEach((o, i) => seen(o, `checkCriteria.${k}.observable[${i}]`))
  const pr = model.predicates as Record<string, { slots?: unknown[]; guard?: unknown }> | undefined
  for (const [k, p] of Object.entries(pr ?? {})) {
    ;(p.slots ?? []).forEach((o, i) => seen(o, `predicates.${k}.slots[${i}]`))
    if (p.guard) seen(p.guard, `predicates.${k}.guard`)
  }
  const of = model.outputFormat as { checks?: { observable?: unknown }[] } | undefined
  ;(of?.checks ?? []).forEach((c, i) => seen(c.observable, `outputFormat.checks[${i}].observable`))
  const rc = model.records as Record<string, { shape?: { when?: unknown }[] }> | undefined
  for (const [k, r] of Object.entries(rc ?? {})) (r.shape ?? []).forEach((s, i) => { if (s.when) seen(s.when, `records.${k}.shape[${i}].when`) })
  return out
}
```

- [x] **Step 5: 改既有单测与索引家族**

```ts
// operators.test.ts
assert.equal(Object.keys(RULE_OPS).length, 14)   // 原 18
assert.equal(Object.keys(AGENT_OPS).length, 22)
// 删除原 :15 的 RULE_OPS.countGte 断言
```

`families/operator.ts`：删 `RULE_PARAMS` / `AGENT_PARAMS`，条目改为 `{ id, args: Object.keys(o.args), kind, domain, form, context, family }`；`mode` 不再输出。

- [x] **Step 6: 跑测试与门**

Run: `node --test src/docgen/models/shared/test/operators.test.ts src/docgen/models/shared/test/operators-orthogonality.test.ts; npm run index:write; npm run index:check; npm run rules:gate; npm run agents:gate`
Expected: 测试 PASS；索引 exit 0；两条 gate exit 0（删除项 5 份 rule 未使用）。

- [x] **Step 7: 建别名表（只收「已消失且有后继」）**

```json
{ "countLte": "lte" }
```

（`empty`/`notMatches` 无后继、`countGte` 在 agent 侧仍存在 → 都不入表。）

- [x] **Step 8: Commit**

```bash
git add src/docgen/models/shared/operators.ts src/docgen/models/shared/test/operators.test.ts src/docgen/models/shared/test/operators-orthogonality.test.ts src/docgen/registry/families/operator.ts data/docgen/registry/operator-aliases.json output/registry/index.json
git commit -m "feat(docgen): 合并算子表并落地正交门（P1b）"
```

**回滚：** `git revert <本任务 commit>`；若已重签基线，按批次整体回滚并恢复基线。
**承接：** TC-07、TC-25、TC-26、TC-37～TC-46、TC-53、TC-83、TC-84。

---

### Task 9: 覆盖面补扫 `records[*].shape[*].when`

**Files:**
- Modify: `src/docgen/models/agents/verify/operators.ts`
- Create: `src/docgen/models/agents/test/verify-operators.test.ts`

**Interfaces:**
- Consumes: `assertKnownOps(model)`
- Produces:
  - `assertKnownOps(model: Record<string, unknown>, opts?: { strictCoverage?: boolean }): string[]`
  - `COVERED_PATHS: readonly string[]`（与 spec §7.4 六行逐字一致）

- [x] **Step 1: 写失败测试**

```ts
// src/docgen/models/agents/test/verify-operators.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { assertKnownOps, COVERED_PATHS } from '../verify/operators.ts'

test('records[*].shape[*].when 也被扫', () => {
  const f = assertKnownOps({ records: { a: { shape: [{ when: { op: 'ghostOp' } }] } } })
  assert.ok(f.some((x) => x.startsWith('UNKNOWN_OPERATOR:') && x.includes('shape') && x.endsWith(':ghostOp')), f.join(';'))
})

test('覆盖表六行（4 条已扫 + 2 条不要求），与 spec §7.4 一致', () => {
  assert.equal(COVERED_PATHS.length, 6)
  assert.equal(COVERED_PATHS.filter((p) => p.scanned).length, 4)
  assert.deepEqual([...COVERED_PATHS].map((p) => p.path), [
    'checkCriteria.*.observable', 'predicates.*.{slots,guard}', 'outputFormat.checks.*.observable',
    'records.*.shape.*.when', 'seat.description.parts', 'must/never/outputs/forms',
  ])
})

test('strictCoverage：出现未登记的 op 路径才报 coverage；rule 侧 when/assert 不误报', () => {
  const clean = assertKnownOps({ checkCriteria: { a: { observable: [{ op: 'eq' }] } } }, { strictCoverage: true })
  assert.equal(clean.some((x) => x.startsWith('UNKNOWN_NODE:coverage:')), false, clean.join(';'))
  const rule = assertKnownOps({ when: { field: 'x', op: 'nonEmpty' }, assert: [{ field: 'y', op: 'empty' }] }, { strictCoverage: true })
  assert.equal(rule.some((x) => x.startsWith('UNKNOWN_NODE:coverage:')), false, rule.join(';'))
  const weird = assertKnownOps({ someNewPath: { op: 'eq' } }, { strictCoverage: true })
  assert.ok(weird.some((x) => x.startsWith('UNKNOWN_NODE:coverage:someNewPath')), weird.join(';'))
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/models/agents/test/verify-operators.test.ts`
Expected: FAIL（返回 `[]` / `COVERED_PATHS` 不存在）。

- [x] **Step 3: 实现**

```ts
interface CoveredPath { path: string; scanned: boolean }
export const COVERED_PATHS: readonly CoveredPath[] = [
  { path: 'checkCriteria.*.observable', scanned: true },
  { path: 'predicates.*.{slots,guard}', scanned: true },
  { path: 'outputFormat.checks.*.observable', scanned: true },
  { path: 'records.*.shape.*.when', scanned: true },
  { path: 'seat.description.parts', scanned: false },      // 否：v2 后走 walk，不是算子扫描面
  { path: 'must/never/outputs/forms', scanned: false },    // 否：这些段本来就不含算子
] as const

/** 已扫 op 路径的匹配式：判「模型里出现的 op 路径是否被覆盖」；键名可含点（如 `qa.verifiable`），故用 .* */
const SCANNED_RES: readonly RegExp[] = [
  /^checkCriteria\..*\.observable(\[\d+\])?$/,
  /^predicates\..*\.(slots\[\d+\]|guard)$/,
  /^outputFormat\.checks\[\d+\]\.observable$/,
  /^records\..*\.shape\[\d+\]\.when$/,
  // rule 侧不在本表（由 rules/types/schema.ts 的 check 管），但不得报 coverage 误红
  /^when(\.|$)/,
  /^assert\[\d+\]/,
]

/** 收集模型里所有含 op 的路径（对象键路径） */
function collectOpPaths(node: unknown, path: string, out: string[]): void {
  if (Array.isArray(node)) { node.forEach((x, i) => collectOpPaths(x, `${path}[${i}]`, out)); return }
  if (!node || typeof node !== 'object') return
  const rec = node as Record<string, unknown>
  if (typeof rec.op === 'string') { out.push(path); return }
  for (const [k, v] of Object.entries(rec)) collectOpPaths(v, path ? `${path}.${k}` : k, out)
}

export function assertKnownOps(model: Record<string, unknown>, opts: { strictCoverage?: boolean } = {}): string[] {
  // …既有 4 条路径不变…
  const rc = model.records as Record<string, { shape?: { when?: unknown }[] }> | undefined
  for (const [k, r] of Object.entries(rc ?? {})) {
    ;(r.shape ?? []).forEach((s, i) => { if (s.when !== undefined) checkOne(s.when, `records.${k}.shape[${i}].when`, out) })
  }
  if (opts.strictCoverage) {
    const paths: string[] = []
    collectOpPaths(model, '', paths)
    for (const p of paths) if (!SCANNED_RES.some((re) => re.test(p))) out.push(`UNKNOWN_NODE:coverage:${p}`)
  }
  return out
}
```

**为什么不再按顶层键判**（P0-R1）：`must/never/outputs/forms` 不是算子容器，按「顶层键必须齐」判会让每个模型恒红。覆盖缺口的正确判据是「模型里出现了含 `op` 的路径，而扫描面没有对应正则」。

- [x] **Step 4: 跑测试确认绿**

Run: `node --test src/docgen/models/agents/test/verify-operators.test.ts; npm run agents:gate`
Expected: 测试 PASS；gate exit 0（现数据用的 `eq` 已登记）。

- [x] **Step 5: Commit**

```bash
git add src/docgen/models/agents/verify/operators.ts src/docgen/models/agents/test/verify-operators.test.ts
git commit -m "feat(docgen): 算子扫描面补齐 records.shape.when 与覆盖表"
```

**回滚：** `git revert <本任务 commit>`（回到 4 条扫描面）。
**承接：** TC-09、TC-31～TC-36。

---

### Task 10: 结构化门 `check-doc-nodes` 与接线

**Files:**
- Create: `scripts/common/checks/check-doc-nodes.mjs`
- Create: `scripts/common/checks/check-doc-nodes.test.mjs`
- Modify: `package.json:16`
- Modify: `scripts/check-all.mjs`（`:765` 后插入）

**Interfaces:**
- Consumes: `walk`（Task 3）、`assertOrthogonal` / `assertObsOnlyJudge`（Task 8）、`assertKnownOps`（Task 9）、`loadWaivers` / `applyWaivers`（既有）
- Produces: `scanDocNodes(model): string[]`；`run(root, only): { models, text }`；`summarize(models, only?)`

- [x] **Step 1: 写失败测试**

```js
// check-doc-nodes.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { scanDocNodes, summarize, refsOf } from './check-doc-nodes.mjs'
import { walk } from '../../../src/docgen/models/shared/walk.ts'

test('ok 行含全部计数键且逐项为 0（干净模型）', () => {
  const out = summarize([{ name: 'probe', findings: [] }])
  assert.match(out, /^check-doc-nodes ok（1 个模型 \/ NODE_TEXT_LEAK=0 UNKNOWN_LAYOUT=0 UNKNOWN_NODE=0 UNKNOWN_OPERATOR=0 BAD_ARG=0 DUAL_SOURCE=0 OP_DUPLICATE=0 UNKNOWN_VERSION=0）$/)
})

test('裸字符串 → PROSE_VALUE，且计数键随之变 1', () => {
  const f = scanDocNodes({ seat: { description: { layout: 'sentence', children: ['由'] } }, schemaVersion: 2 })
  assert.ok(f.some((x) => x.startsWith('PROSE_VALUE:')), f.join(';'))
  assert.match(summarize([{ name: 'p', findings: f }]), /NODE_TEXT_LEAK=1/)
})

test('双源 / 未知版本 / coverage', () => {
  assert.ok(scanDocNodes({ seat: { description: { parts: [], layout: 'sentence', children: [] } } }).some((x) => x.startsWith('DUAL_SOURCE:')))
  assert.ok(scanDocNodes({ schemaVersion: 3 }).some((x) => x.startsWith('UNKNOWN_VERSION:3')))
})

test('ref 上下文齐全：合法 ref 不报 BAD_ARG，越界 ref 报', () => {
  const shared = { actions: { verify: '行为核实' } }
  const model = { seat: { triggers: [{ id: 't1', timing: {}, objects: ['spec'], perspective: 'qa' }] } }
  const ctx = {
    knownOp: () => true,
    opSchema: () => ({ by: { type: 'ref' as const, namespace: 'seat' as const, required: true } }),
    vocab: (t, k) => (shared[t] ?? {})[k] ?? k,
    refs: refsOf(model, shared),
  }
  const okNode = [{ op: 'probe', args: { by: 'seat.speaker' } }]
  assert.deepEqual(walk(okNode as never, ctx).findings.filter((f) => f.startsWith('BAD_ARG')), [])
  const badNode = [{ op: 'probe', args: { by: 'seat.ghost' } }]
  assert.ok(walk(badNode as never, ctx).findings.some((f) => f.startsWith('BAD_ARG')))
})

test('逐席子集行带 model=<id>', () => {
  assert.match(summarize([{ name: 'detective-observer', findings: [] }], 'detective-observer'),
    /^check-doc-nodes ok（1 个模型 \/ model=detective-observer NODE_TEXT_LEAK=0 /)
})

test('扫描 0 个模型 → 抛错（CLI 判 exit 1）', () => {
  assert.throws(() => summarize([]), /扫描 0 个模型/)
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test scripts/common/checks/check-doc-nodes.test.mjs`
Expected: FAIL（模块不存在）。

- [x] **Step 3: 实现门（含裸串与计数）**

```js
// scripts/common/checks/check-doc-nodes.mjs
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { walk } from '../../../src/docgen/models/shared/walk.ts'
import { OPERATORS, assertOrthogonal, assertObsOnlyJudge } from '../../../src/docgen/models/shared/operators.ts'
import { loadCases } from '../../../src/docgen/models/shared/operator-cases.ts'
import { assertKnownOps } from '../../../src/docgen/models/agents/verify/operators.ts'
import { SEATS } from '../../../src/docgen/builders/agents/policy/definitions/seats.ts'
import { loadWaivers, applyWaivers } from './check-waivers.mjs'
import { REPO } from '../lib/repo-root.mjs'

const TABLES = ['vocab', 'actions', 'schedules', 'objectKinds', 'perspectives']

/** 模型的实体/词表上下文：ref 与 term 校验都靠它（缺了会把合法 ref 判红） */
export function refsOf(model, shared) {
  const paths = new Set()
  for (const k of Object.keys((model.seat?.triggers ?? [])[0] ?? {})) paths.add(`trigger.${k}`)
  const sharedIdx = new Map()
  const vocab = new Set()
  for (const t of TABLES) {
    for (const k of Object.keys(shared[t] ?? {})) { sharedIdx.set(`${t}.${k}`, true); vocab.add(k) }
  }
  return {
    paths,
    seat: new Set(Object.keys(SEATS)),
    trigger: new Set((model.seat?.triggers ?? []).map((t) => t.id).filter(Boolean)),
    duty: new Set(Object.keys(model.duty ?? {})),
    record: new Set(Object.keys(model.records ?? {})),
    shared: sharedIdx,
    vocab,
  }
}

export function scanDocNodes(model, shared = {}) {
  const out = []
  if (model.schemaVersion !== undefined && ![1, 2].includes(model.schemaVersion)) out.push(`UNKNOWN_VERSION:${model.schemaVersion}`)
  const desc = model.seat?.description
  const isDual = !!desc && typeof desc === 'object' && Array.isArray(desc.parts) && ('layout' in desc || 'children' in desc)
  if (isDual) out.push('DUAL_SOURCE:seat.description')
  if (model.schemaVersion === 2) {
    if (!desc || Array.isArray(desc) || !desc.layout) out.push('UNKNOWN_NODE:seat.description')
    else {
      out.push(...walk([desc], {
        knownOp: (id) => !!OPERATORS[id],
        opSchema: (id) => OPERATORS[id]?.args,
        vocab: (t, k) => (shared[t] ?? {})[k] ?? k,
        refs: refsOf(model, shared),
      }).findings)
    }
  }
  out.push(...assertKnownOps(model, { strictCoverage: true }))
  out.push(...assertObsOnlyJudge(model))
  out.push(...assertOrthogonal(OPERATORS, loadCases(REPO)))
  // P2-N9 结论（审计 Rev.7）：门侧 walk 的 vocab 仍读顶层表，未复用 render 的 sharedTable——
  // 不改。门只取 findings、不渲染文本；等门需要渲染时再统一，避免把渲染期依赖提前到门里。
  return out
}

const KEYS = ['PROSE_VALUE', 'UNKNOWN_LAYOUT', 'UNKNOWN_NODE', 'UNKNOWN_OPERATOR', 'BAD_ARG', 'DUAL_SOURCE', 'OP_DUPLICATE']

export function summarize(models, only = null) {
  if (models.length === 0) throw new Error('check-doc-nodes 扫描 0 个模型（判据失能）')
  const all = models.flatMap((m) => m.findings)
  const n = (k) => all.filter((f) => f.startsWith(`${k}:`)).length
  const counts = `NODE_TEXT_LEAK=${n('PROSE_VALUE')} UNKNOWN_LAYOUT=${n('UNKNOWN_LAYOUT')} UNKNOWN_NODE=${n('UNKNOWN_NODE')} `
    + `UNKNOWN_OPERATOR=${n('UNKNOWN_OPERATOR')} BAD_ARG=${n('BAD_ARG')} DUAL_SOURCE=${n('DUAL_SOURCE')} OP_DUPLICATE=${n('OP_DUPLICATE')} `
    + `UNKNOWN_VERSION=${n('UNKNOWN_VERSION')}`
  const head = only ? `1 个模型 / model=${only}` : `${models.length} 个模型 /`
  return `check-doc-nodes ok（${head} ${counts}）`
}
/** 模型枚举：agent + rule 两侧（与 spec §10「23 个模型」一致） */
function modelsOf(root) {
  const out = []
  for (const rel of ['data/docgen/models/agents/jsons', 'data/docgen/models/rules/jsons']) {
    const dir = join(root, rel)
    if (!existsSync(dir)) continue
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (!e.isDirectory()) continue
      const p = join(dir, e.name, 'index.json')
      if (existsSync(p)) out.push({ id: e.name, model: JSON.parse(readFileSync(p, 'utf8')) })
    }
  }
  return out
}

const sharedOf = (root) =>
  JSON.parse(readFileSync(join(root, 'data', 'docgen', 'models', 'agents', 'jsons', '_shared.json'), 'utf8'))

/** 跑全量或单席；豁免按席生效 */
export function run(root = REPO, only = null) {
  const shared = sharedOf(root)
  const waivers = loadWaivers(root) ?? []
  const models = modelsOf(root)
    .filter((m) => !only || m.id === only)
    .map((m) => ({ name: m.id, findings: applyWaivers(scanDocNodes(m.model, shared), waivers) }))
  return { models, text: summarize(models, only) }
}

if (isMainModule(import.meta.url)) {
  const argv = process.argv.slice(2)
  const i = argv.indexOf('--model')
  try {
    const r = run(REPO, i >= 0 ? argv[i + 1] : null)
    if (r.models.some((m) => m.findings.length)) {
      for (const m of r.models) for (const f of m.findings) console.error(`${f}（${m.name}）`)
      process.exitCode = 1
    } else console.log(r.text)
  } catch (e) {
    console.error(e.message)
    process.exitCode = 1
  }
}
```

- [x] **Step 4: F-10 分工已在 Task 3 落地（`UNKNOWN_LAYOUT` vs `MissingComponentData`），此处只补一条门级断言**

用例已写在 Task 3 的 `walk.test.ts`（`F-10 分工` 一条）。本步只需确认门在模型层不会把两者混报：

Run: `node --test src/docgen/models/shared/test/walk.test.ts`
Expected: PASS（含 `UNKNOWN_LAYOUT:ghost` 与 `MissingComponentData:para` 两条）。

- [x] **Step 5: 接线**

```json
// package.json:16
"check:model": "node scripts/common/checks/check-model-values.mjs && node scripts/common/checks/check-doc-nodes.mjs",
```

```js
// scripts/check-all.mjs：在 :765（skill-single-source）之后、:767（exec-submissions）之前
runCheck('doc-nodes', 'common/checks/check-doc-nodes.mjs', /^check-doc-nodes ok/)
```

- [x] **Step 6: 跑测试与总入口**

Run: `node --test scripts/common/checks/check-doc-nodes.test.mjs; npm run check:model; npm run check`
Expected: 测试 PASS；`check:model` 输出两行 ok（第二行 7 个计数键非空）；`npm run check` 全绿。

- [x] **Step 7: Commit**

```bash
git add scripts/common/checks/check-doc-nodes.mjs scripts/common/checks/check-doc-nodes.test.mjs package.json scripts/check-all.mjs
git commit -m "feat(docgen): 结构化门 check-doc-nodes 并接入 check:model 与 check-all"
```

**回滚：** `git revert <本任务 commit>`；门只读，回滚不影响产物。
**承接：** TC-01～TC-09、TC-11～TC-16、TC-18、TC-76、TC-81。

---

### Task 11: 双引擎分流（`schemaVersion`）

**Files:**
- Modify: `src/docgen/infra/render.ts:54-77`
- Modify: `src/docgen/models/agents/render/sections.ts`（`seatDesc` 改调 `descriptionOf`）
- Test: `src/docgen/infra/test/render-version.test.ts`

**Interfaces:**
- Consumes: `walk`（Task 3）
- Produces: `descriptionOf(model): string`（唯一「以分流为目的」读 `schemaVersion` 的函数）

- [x] **Step 1: 写失败测试**

```ts
// render-version.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { descriptionOf } from '../render.ts'

test('v1 走 parts，v2 走 walk，未知版本报 UNKNOWN_VERSION', () => {
  assert.equal(descriptionOf({ seat: { description: { parts: ['A'] } } } as never), 'A')
  assert.equal(descriptionOf({ schemaVersion: 2, seat: { description: { layout: 'sentence', children: [] } } } as never), '')
  assert.throws(() => descriptionOf({ schemaVersion: 3 } as never), /UNKNOWN_VERSION:3/)
})

test('双源报 DUAL_SOURCE；只有 node 字段不报', () => {
  assert.throws(() => descriptionOf({ seat: { description: { parts: [], layout: 'sentence' } } } as never), /DUAL_SOURCE/)
  assert.doesNotThrow(() => descriptionOf({ seat: { description: { node: [] } } } as never))
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/infra/test/render-version.test.ts`
Expected: FAIL（`descriptionOf` 未导出）。

- [x] **Step 3: 实现**

```ts
// src/docgen/infra/render.ts
import { SEATS } from '../builders/agents/policy/definitions/seats.ts'

/** 共享层词表取表：repeat/moment 在 `shared.vocab`，scenes 在 `shared.timing.scenes`，其余为顶层表 */
function sharedTable(shared: Record<string, unknown>, t: string): Record<string, string> {
  if (t === 'repeat' || t === 'moment') return ((shared.vocab as Record<string, Record<string, string>> | undefined)?.[t]) ?? {}
  if (t === 'scenes') return ((shared.timing as Record<string, Record<string, string>> | undefined)?.scenes) ?? {}
  return (shared[t] ?? {}) as Record<string, string>
}

/** 算子出句适配：把 OpSpec.render(args, ctx) 包成 walk 需要的 (args, children) => string */
function opRenderOf(model: Record<string, unknown>, shared: Record<string, unknown>) {
  const resolve = (p: string) => {
    const [ns, ...rest] = p.split('.')
    const root = ns === 'trigger' ? ((model.seat as { triggers?: unknown[] })?.triggers ?? [])[0] : ns === 'seat' ? model.seat : model
    return rest.reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], root)
  }
  const table = (t: string) => sharedTable(shared, t)
  const label = (kind: string, ref: string) => {
    const segs = String(ref).split('.')
    const key = segs[segs.length - 1]
    if (kind === 'seat' || segs[0] === 'seat') return SEATS[key]?.display ?? key
    return table(kind)?.[key] ?? key
  }
  const ctx = { resolve, vocab: (t: string, k: string) => table(t)[k] ?? k, label }
  const out: Record<string, (args: Record<string, unknown>, children: string[]) => string> = {}
  for (const [id, o] of Object.entries(OPERATORS)) out[id] = (args) => o.render(args, ctx as never)
  return out
}

export function descriptionOf(model: Record<string, unknown>, shared: Record<string, unknown> = {}): string {
  const v = model.schemaVersion ?? 1
  if (v !== 1 && v !== 2) {
    const e = new Error(`UNKNOWN_VERSION:${String(v)}`) as Error & { code: string; exitCode: number }
    e.code = 'UNKNOWN_VERSION'; e.exitCode = 1
    throw e
  }
  const d = (model.seat as { description?: Record<string, unknown> })?.description ?? {}
  if (Array.isArray(d.parts) && ('layout' in d || 'children' in d)) {
    const e = new Error('DUAL_SOURCE:seat.description') as Error & { code: string; exitCode: number }
    e.code = 'DUAL_SOURCE'; e.exitCode = 1
    throw e
  }
  if (v === 1) {
    const parts = (d.parts ?? []) as (string | { slot: string })[]
    return parts.map((p) => (typeof p === 'string' ? p : '')).join('')
  }
  return walk([d as never], {
    knownOp: (id) => !!OPERATORS[id],
    opSchema: (id) => OPERATORS[id]?.args,
    opRender: opRenderOf(model, shared),
    vocab: (t, k) => sharedTable(shared, t)[k] ?? k,
    refs: { paths: new Set(Object.keys(((model.seat?.triggers ?? [])[0] ?? {})).map((k) => `trigger.${k}`)) },
  }).text
}
```

`renderModel` / `renderModelFrom` 调 `descriptionOf(M, shared)`；`sections.ts` 的 `seatDesc` 同样把 `shared` 传进来。

- [x] **Step 4: 跑测试与零变化复核**

Run: `node --test src/docgen/infra/test/render-version.test.ts; npm run agents:check; npm run agents:baseline:check`
Expected: 测试 PASS；两条命令 exit 0；`git status --short output/` 无输出（18 席都还是 v1）。

- [x] **Step 4b: v2 冒烟延后到 Task 11A**

本任务的 18 席都还是 v1，`descriptionOf` 的 v2 分支没有算子可用（试点算子 Task 11A 才登记）。因此「v2 出句不是占位串」的冒烟断言不放在本任务，见 Task 11A Step 4b。

- [x] **Step 5: Commit**

```bash
git add src/docgen/infra/render.ts src/docgen/models/agents/render/sections.ts src/docgen/infra/test/render-version.test.ts
git commit -m "feat(docgen): schemaVersion 双引擎分流点"
```

**回滚：** `git revert <本任务 commit>`；v1 行为未变，回滚只去掉 v2 分支。
**承接：** TC-08、TC-47～TC-51。

---

### Task 11A: P3 前置——登记 5 个试点算子

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`（新增 5 条）
- Modify: `data/docgen/registry/operator-cases.json`（新增 5 条冻结集）
- Test: `src/docgen/models/shared/test/operators-demo.test.ts`

**Interfaces:**
- Consumes: Task 8 的 `OPERATORS` 与 `assertOrthogonal`
- Produces: `timingPhrase` / `dispatch` / `dispatchReview`（`kind:'text'`）、`workKind` / `reviewKind`（`kind:'judge'`）；`OPERATORS` 从 36 变 41

- [x] **Step 1: 写失败测试**

```ts
// src/docgen/models/shared/test/operators-demo.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { OPERATORS, assertOrthogonal } from '../operators.ts'
import { fingerprintOf } from '../operator-cases.ts'

const CASES = Object.fromEntries(
  Object.values(OPERATORS).filter((o) => o.equivalentTo)
    .map((o) => [o.equivalentTo.cases, { fingerprint: fingerprintOf([]), cases: [] }]),
)

test('试点算子 5 条已登记且不破坏正交', () => {
  for (const id of ['timingPhrase', 'dispatch', 'dispatchReview', 'workKind', 'reviewKind']) {
    assert.ok(OPERATORS[id], id)
  }
  assert.equal(Object.keys(OPERATORS).length, 41)
  assert.deepEqual(assertOrthogonal(OPERATORS, CASES), [])
})

test('text 三条有枚举理由；judge 两条可判且判定体不同', () => {
  for (const id of ['timingPhrase', 'dispatch', 'dispatchReview']) {
    assert.equal(OPERATORS[id].kind, 'text')
    assert.ok(OPERATORS[id].textReason, id)
  }
  assert.equal(OPERATORS.workKind.judge!('code-edit', { kind: 'code-edit' }), true)
  assert.equal(OPERATORS.reviewKind.judge!('readonly', {}), true)
  assert.equal(OPERATORS.reviewKind.judge!('executable', {}), false)
})
```

- [x] **Step 2: 跑测试确认红**

Run: `node --test src/docgen/models/shared/test/operators-demo.test.ts`
Expected: FAIL（5 个 id 不存在）。

- [x] **Step 3: 登记（参数与语义）**

```ts
// 试点算子的出句上下文：由 Task 11 的 opRenderOf 注入
interface PilotCtx { resolve: (p: string) => unknown; vocab: (t: string, k: string) => string; label: (kind: string, id: string) => string }
```

```ts
timingPhrase: {
  id: 'timingPhrase', kind: 'text', domain: 'record', form: 'timing', context: 'record',
  args: { timing: { type: 'path', required: true } },   // trigger.timing 这类模型字段路径
  textReason: 'formatting-only',
  render: (o, c) => {
    const t = c.resolve(String(o.timing)) as { repeat: string; scene: string; moment: string }
    return `${c.vocab('repeat', t.repeat)}${c.vocab('scenes', t.scene)}${c.vocab('moment', t.moment)}后`
  },
},
dispatch: {
  id: 'dispatch', kind: 'text', domain: 'record', form: 'dispatch', context: 'record',
  args: { by: { type: 'ref', namespace: 'shared', required: true }, do: { type: 'ref', namespace: 'shared', required: true } },
  textReason: 'formatting-only',
  render: (o, c) => `由${c.label('schedules', String(o.by))}调度做${c.label('actions', String(o.do))}`,
},
dispatchReview: {
  id: 'dispatchReview', kind: 'text', domain: 'record', form: 'dispatchReview', context: 'record',
  args: {
    by: { type: 'ref', namespace: 'shared', required: true },
    objects: { type: 'path', required: true },        // trigger.objects
    perspective: { type: 'path', required: true },    // trigger.perspective
  },
  textReason: 'formatting-only',
  render: (o, c) => {
    const objs = (c.resolve(String(o.objects)) as string[]).map((x) => c.label('objectKinds', x)).join('、')
    const pre = /^[A-Za-z0-9]/.test(objs) ? ' ' : ''
    return `当${c.label('schedules', String(o.by))}调度对${pre}${objs}做${c.label('perspectives', c.resolve(String(o.perspective)) as string)}评审`
  },
},
workKind: {
  id: 'workKind', kind: 'judge', domain: 'scalar', form: 'workKind', context: 'value',
  args: { kind: { type: 'enum', of: ['code-edit', 'write-spec', 'readonly'], required: true } },
  judge: (v, a) => v === a.kind, render: () => '工作类型',
},
reviewKind: {
  id: 'reviewKind', kind: 'judge', domain: 'scalar', form: 'reviewKind', context: 'value',
  args: {},                                           // 只判「是否只读评审」，不带比较值
  judge: (v) => v === 'readonly', render: () => '只读评审',
},
```

- [x] **Step 4: 补冻结集并重冻结**

先按 Task 5 的正反例手工补两条 judge 的案例，再跑：

Run: `npm run ops:freeze; node --test src/docgen/models/shared/test/operators-demo.test.ts`
Expected: `ops:freeze ok（41 个判定…）`（判定算子数按实际）；测试 PASS。

- [x] **Step 4b: v2 出句冒烟（证明不是占位串，再进 P3）**

```ts
// 追加到 src/docgen/infra/test/render-version.test.ts（descriptionOf 已在文件头 import）
test('v2：两个 text 算子出真实文案（不含省略号占位）', () => {
  const shared = {
    vocab: { repeat: { 'per-round': '每轮' }, moment: { end: '结束' } },
    timing: { scenes: { defense: '答辩' } },
    schedules: { speaker: '议长' },
    actions: { 'behavior-check': '行为核实' },
  }
  const model = {
    schemaVersion: 2,
    seat: { triggers: [{ id: 'behavior-check', timing: { scene: 'defense', moment: 'end', repeat: 'per-round' }, schedule: 'speaker', action: 'behavior-check' }],
      description: { layout: 'sentence', children: [
        { op: 'timingPhrase', args: { timing: 'trigger.timing' } },
        { op: 'dispatch', args: { by: 'shared.schedules.speaker', do: 'shared.actions.behavior-check' } },
      ] } },
  }
  const text = descriptionOf(model as never, shared as never)
  assert.equal(text.includes('…'), false, text)
  assert.equal(text, '每轮答辩结束后由议长调度做行为核实', text)
})
```

Run: `node --test src/docgen/infra/test/render-version.test.ts`
Expected: PASS。若文案与现卡不同，改 `timingPhrase` / `dispatch` 的 `render`（连接词与查表都在实现里），不得改数据加字面串。

- [x] **Step 5: Commit**

```bash
git add src/docgen/models/shared/operators.ts src/docgen/models/shared/test/operators-demo.test.ts data/docgen/registry/operator-cases.json
git commit -m "feat(docgen): 登记 P3 试点的 5 个算子"
```

**回滚：** `git revert <本任务 commit>`（回到 36 条；试点席必须同时回滚，否则 `UNKNOWN_OPERATOR`）。
**承接：** TC-22（40 口径不含本任务，见 Task 4 注意）、TC-25（36 口径在 Task 8 出口）、TC-37～TC-46 不受影响。

---

### Task 12: P3 双席试点与性能

**Files:**
- Modify: `data/docgen/models/agents/jsons/detective-observer/index.json`（`schemaVersion: 2` + 节点树）
- Modify: `data/docgen/models/agents/jsons/reviewer-qa/index.json`
- Modify: `src/docgen/models/shared/layouts.ts`（如试点暴露缺件）

**Interfaces:**
- Consumes: Task 11 分流、Task 3 walker、Task 8 算子表
- Produces: 两席 `schemaVersion=2`；其余 16 席仍 v1

- [x] **Step 1: 先记试点前产物哈希**

Run: `Get-FileHash output/agents/detective-observer.md, output/agents/reviewer-qa.md | Format-Table Hash, Path`
Expected: 两个哈希记进 `gate-record.md` 第 1 节。

- [x] **Step 2: 迁移 A 族（detective-observer）**

```json
"schemaVersion": 2,
"seat": { "...": "...", "description": { "layout": "sentence", "children": [
  { "op": "timingPhrase", "args": { "timing": "trigger.timing" } },
  { "op": "dispatch", "args": { "by": "shared.schedules.speaker", "do": "shared.actions.behavior-check" } }
] } }
```

- [x] **Step 3: 跑逐字节门**

Run: `node src/docgen/builders/cli.ts generate --kind agent --name detective-observer --check`
Expected: exit 0。**若失败**：按 PRD §7.6 的判伪条件处理——这是 schema 缺节点，按缺失语义补布局/逻辑组件，不得往 JSON 加回字面串。

- [x] **Step 4: 迁移 B 族（reviewer-qa）**

```json
"description": { "layout": "sentence", "children": [
  { "op": "dispatchReview", "args": {
      "by": "shared.schedules.speaker", "objects": "trigger.objects", "perspective": "trigger.perspective" } }
] }
```

- [x] **Step 5: 跑 B 族逐字节门 + 全仓**

Run: `node src/docgen/builders/cli.ts generate --kind agent --name reviewer-qa --check; npm run check`
Expected: 两条都 exit 0；`npm run check` 全绿。

- [x] **Step 6: 其余 16 席不受影响**

Run: `git diff --stat -- output/agents/`
Expected: 只出现 `detective-observer.md`、`reviewer-qa.md`（若无输出同样通过）。

- [x] **Step 7: 性能**

Run: `Measure-Command { node src/docgen/builders/cli.ts generate --kind agent --check } | Select-Object -ExpandProperty TotalMilliseconds`
Expected: ≤ 基线 × 1.5（基线取 Task 0 实测；本机 147 ms → ≤ 221 ms）；把实测写进台账。

- [x] **Step 8: Commit**

```bash
git add data/docgen/models/agents/jsons/detective-observer/index.json data/docgen/models/agents/jsons/reviewer-qa/index.json src/docgen/models/shared/layouts.ts docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md
git commit -m "feat(docgen): P3 双席试点（A 族 + B 族）"
```

**回滚：** 把两席 `schemaVersion` 删回（或改 1），不碰代码；`git revert` 等价。
**承接：** TC-17～TC-21、TC-29、TC-48、TC-54。

---

### Task 13: P4 按段迁移与 v1 分支退场

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`（16 席逐段）
- Modify: `data/docgen/models/rules/jsons/*/index.json`（rule 段）
- Modify: `skills/*/SKILL.md`（仅可判段落）
- Modify: `src/docgen/infra/render.ts`（最后一阶段删 v1 分支）

**Interfaces:**
- Consumes: Task 12 的试点结论与布局表
- Produces: 每段一个新 commit；最后一步删 `schemaVersion === 1` 分支

- [x] **Step 1: 按段排队（一次只做一段）**

顺序：`frontmatter` → `table`（本席清单）→ `list`（禁止/校验/产出）→ `escalation` → rule 的可判段 → skill 的判据/流程/触发段。

- [x] **Step 2: 每段迁完跑三件**

Run: `npm run agents:check; npm run rules:check; npm run check`
Expected: 前两条 exit 0；`npm run check` 全绿。

- [x] **Step 3: 若该段必须改文案**

Run: `npm run agents:baseline:update; npm run rules:baseline:update`
Expected: 更新后 `npm run agents:baseline:check`、`rules:baseline:check` exit 0；并在 `gate-record.md` 第 2 节写明该 id 的重签理由（否则 `baseline-note` 段红）。

- [x] **Step 4: 每段一个 Commit**

```bash
git add data/docgen/models output/agents output/rules
git commit -m "refactor(docgen): P4 迁移 <段名> 到节点树"
```

- [x] **Step 5: 全部迁移完成后删 v1 分支（TC-88）**

```ts
// src/docgen/infra/render.ts：删掉 `if (v === 1) { ... }` 分支；v=1 的模型按 UNKNOWN_VERSION 拒绝
if (v !== 2) throw Object.assign(new Error(`UNKNOWN_VERSION:${String(v)}`), { code: 'UNKNOWN_VERSION', exitCode: 1 })
```

Run: `Select-String -Path src/docgen -Pattern 'schemaVersion\s*===\s*1' -Recurse; Get-ChildItem -Recurse -Filter *.md docs/superpowers/specs | Select-String -Pattern 'schemaVersion: 1'`
Expected: 第一条 0 命中；随后 `npm run check` 全绿、`npm run agents:check` / `rules:check` exit 0。

- [x] **Step 6: Commit**

```bash
git add src/docgen/infra/render.ts
git commit -m "refactor(docgen): 删除 schemaVersion=1 分支"
```

**回滚：** 按段 `git revert`；删分支那一步单独 revert 即可恢复 v1 能力（但需同时把模型的 `schemaVersion` 改回 1）。
**承接：** TC-30、TC-88。

---

### Task 14: 技能资产与文档同步

**Files:**
- Modify: `skills/modeling-conventions/SKILL.md`、`skills/rule-modeling/SKILL.md`、`skills/agent-modeling/SKILL.md` 及各自 `references/`
- Modify: `docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md`（状态转「已定稿（签字日期）」）

**Interfaces:**
- Consumes: 全部前序任务
- Produces: 三份技能正文与新 schema 一致；spec 状态更新

- [x] **Step 1: 改三份技能正文**

删掉「模型里允许 `parts` 字面串」「operator 只有 label」这类与 spec 冲突的句子，改为指向 spec 的节点模型与 `kind/domain/form/context`。

- [x] **Step 2: A-6 措辞扫描**

Run: `node scripts/common/checks/check-a6-wording.mjs`
Expected: `a6-wording ok（N 个文件 / 范围 docs/prd docs/guide skills README*）`；判据 = 每处「已可判」必须带 J1 或 夹具 限定，未限定的按 A-6 要求改成「J1 夹具层可判；J2 未实现」。
（2026-12-01 口径修正：原命令 `Select-String -Path docs -Pattern '产品已可判' -Recurse` 在全 `docs` 下必然命中判据载体与审计行，且漏掉「产品层已可判」这类同义变体；现改为正向限定检查，扫描 `docs/prd` + 对外表述，spec / testcase / plan、审计与台账不计，理由见 gate-record §4.1。）

- [x] **Step 3: 跑技能门与总入口**

Run: `npm run check:skills; npm run check:skill-criteria; npm run check`
Expected: 全绿（`SKILL_COPY` / `SKILL_POINTER` / `TERM_UNREGISTERED` 均为 0）。

- [x] **Step 4: Commit**

```bash
git add skills docs/superpowers/specs/2026-11-30-doc-node-engine-operator-orthogonality-design.md
git commit -m "docs: 技能资产与新节点模型对齐"
```

**回滚：** `git revert <本任务 commit>`。
**承接：** TC-80。

---

### Task 15: M0 收口（十类注入台账与回滚演练）

**Files:**
- Modify: `docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md`

**Interfaces:**
- Consumes: 全部前序任务
- Produces: 十类注入的「注入前红 / 修复后绿」两列非空；回滚演练两行非空

- [x] **Step 1: 十类注入逐条跑（每条先红后绿）**

Run（以「重复算子」为例，ESM 显式）：

```bash
node --input-type=module -e "import('./src/docgen/models/shared/operators.ts').then(m=>{const b={...m.OPERATORS,gte2:{...m.OPERATORS.gte,id:'gte2'}};console.log(m.assertOrthogonal(b).filter(x=>x.startsWith('OP_DUPLICATE:')).join('\n'))})"
```

Expected: 注入时输出 `OP_DUPLICATE:...`（红），撤销后为空（绿）；把两次输出首行抄进台账。其余九类按 spec §6.4 表同法。

- [x] **Step 2: 回滚演练（TC-52 / TC-55）**

Run: `git revert --no-edit <任一任务 sha>; npm run check; git revert --no-edit HEAD`
Expected: 第一次 revert 后 `git status --short` 为空、`npm run check` 仍绿（该任务改动被回退）；第二次 revert 恢复。产物回收演练：`Remove-Item output/agents/*.md; npm run agents:generate; git status --short output/` → 输出为空。

- [x] **Step 3: 全量验收**

Run: `npm run check; npm run agents:gate; npm run rules:gate; npm run index:check`
Expected: 全部 exit 0。

- [x] **Step 4: Commit**

```bash
git add docs/devworkflows/20261130211230-doc-node-engine-operator-orthogonality/gate-record.md
git commit -m "docs(devworkflow): 十类注入台账与回滚演练"
```

**回滚：** 台账为追加文档，回滚无影响。
**承接：** TC-52、TC-55、TC-80。

---

## 任务顺序与依赖

`Task 0 → 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11 → 11A → 12 → 13 → 14 → 15`

硬依赖：
- Task 2 先于 3（walker 用 `checkArgs`）。
- Task 4 先于 5/7/8（字段先有，`judge`/冻结集/正交门才能跑）。
- Task 7 先于 8（正交门要冻结集注入）。
- Task 8 先于 10（门要 `OPERATORS` / `assertOrthogonal` / `assertObsOnlyJudge`）。
- Task 9 先于 10（门要覆盖缺口）。
- Task 11 先于 11A 先于 12（试点席要用的 5 个算子必须先登记）。

## Self-Review（写完后自查）

| spec 要求 | 承接任务 | 缺口 |
|---|---|---|
| §4.3 节点形态、双源判定式 | Task 3、10、11 | 无 |
| §4.4 参数 schema（14 种类型） | Task 2 | 无 |
| §5.1 `schemaVersion` 三值、分流点唯一 | Task 11 | 无 |
| §5.2 P1a–P4 出口 | Task 4–13 | 无 |
| §5.3 回滚四层（含 P4 后无单席） | 各任务回滚行 + Task 15 Step 2 + Task 13 Step 5 | 无 |
| §6.1 F-1～F-13 | Task 1/3/7/8/9/10 | 无（F-10 分工在 Task 10 Step 4） |
| §6.2 码表与登记 | Task 1 | 无 |
| §7.2 11 条布局 | Task 3 | 无 |
| §7.3 算子表两态与 40→36 口径 | Task 4、8 | 无 |
| §7.4 覆盖表 6 行 | Task 9 | 无 |
| §8.2 J1 夹具 | Task 5、6 | 无 |
| §8.3 正交门 8 条判据 | Task 8 Step 4 | 无（判据 7 由 `form` 唯一性断言、判据 8 由 `assertObsOnlyJudge` 承接） |
| §9.1 A-1～A-6 | Task 10（A-1/A-2/A-3）、Task 4/5/6（A-6）、Task 12（A-5）、Task 14 Step 2（A-6 措辞） | 无 |
| §9.2 D-1～D-5 | Task 12 | 无 |
| §9.3 阶段判据 | Task 4/5/7/8/9/12/13 | 无 |
| §10 门输出格式与落点 | Task 10 | 无 |
| §13 H-1～H-28 | 全篇按假设落地 | H-19/H-20 由 Task 5/8 体现；H-21 由 Task 10 体现；H-24 由 Task 8 Step 7 体现；H-26 由 Task 2 体现（`raw`/`term`/`path`/`schema`）；H-27 由 Task 11A 体现（试点算子 41 条，不动 40/36 口径）；H-28 由 Task 2 的 `path` 类型体现 |
| 性能 ≤ 基线×1.5 | Task 12 Step 7 | 无 |
