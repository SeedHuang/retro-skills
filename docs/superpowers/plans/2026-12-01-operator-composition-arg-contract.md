# 算子组合能力与参数契约通用性：实施计划

> **For agentic workers:** 按任务顺序执行，每步用 `- [ ]` 跟踪。**本文件只是 plan，本轮不执行任何步骤、不 commit。** 执行阶段才按各任务末尾的 Commit 步骤提交。
> **批间纪律**：一个批次一个提交；C2 是唯一会改产物字节的批次，必须单独提交并重签基线。

**Goal:** 把「组合」从字符串拼接改为算子树：四个组合算子可嵌套、可聚合，参数契约同构，同一棵树同时产出文本与真值，并用三道覆盖门（L1/L2/L3）把「算子够不够用」变成可测量的数字。

**Architecture:** 先在参数语言里加入 `opNode` / `opNodeList` 两个可嵌套类型，再补组合算子与 `walk` 双通道（两者互为前提，同批完成），再统一引用与展示词，最后删掉位置白名单与第二套执行路径。L1/L2 门在 C0 后即可测，L3 门在 C3 后即可测、清零在 C4。

**Tech Stack:** Node 24（直跑 `.ts` / `.mjs`）、`node:test`、TypeScript、PowerShell 5、现有 docgen CLI 与 `scripts/check-all.mjs`。

**Spec:** `docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md`
**Testcase:** `docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design-testcase.md`
**PRD:** `docs/prd/20261201101500-operator-composition-arg-contract/index.md`
**审计意见（本轮已逐条处置）：** `docs/reports/review/2026-12-01-operator-composition-arg-contract/delivery-audit.md`

## Global Constraints

- 每批一个提交，不跨批。C2 的产物变更不得与其它批混在同一提交。
- 先写负例、确认红，再实现。判据的唯一证据是「实现前红、实现后绿」。
- 每一处「确认失败」的 Expected 必须写成可观察形态：退出码 + 首条 finding / 首行错误含 `<CODE>` 或 `ERR_MODULE_NOT_FOUND`。**不允许**只写「未被识别」「不存在」这类理由句（审计 P0-02 / P2-05）。
- 除 C2 外，19 份产物（18 份 `output/agents/*.md` + 1 份 `output/rules/*.md`）逐字节不变。**证据取 `npm run agents:baseline:check` 与 `npm run rules:baseline:check` 的首行**——`output/` 被 `.gitignore:33` 忽略，`git status` 对它恒为空，不能作证据（审计 P2-06）。
- `output/registry/index.json` 因新增算子**必然变化**，每批都要 `npm run index:check` 绿，不算进产物哈希。
- 新增错误码必须先登记 `src/docgen/builders/cli/exitCodes.ts` 的 exit 1 组，否则 `exitCodeFor` 抛错、`cli.ts` 兜底成 exit 2。
- 基线变更说明的唯一载体是 `docs/devworkflows/<任务目录>/gate-record.md`（`check-baseline-note.mjs:68-78` 只读它）；commit message 不作判据（审计 P0-06）。
- 扫描 0 个对象 = 红，不得静默通过。
- 命令在仓库根执行；PowerShell 5 不用 `&&`，多命令用 `;`，不用 `2>/dev/null`。
- 退出码：业务失败 1，系统错误 2。不得把 1 写成 2。
- 允许本地工作分支，**不建远程分支、不 push**（审计 P2-03）。

## 测试 helper 约定（各测试文件顶部共用）

审计 P1-14：plan 里的 `ctx()` / `deep()` / `demoA` / `judgeTree` / `casesFor` / `runGate` 必须有定义，否则测试不可执行。统一定义如下，按用例需要 import。

```ts
const fullCtx = {  knownOp: (id: string) => !!OPERATORS[id],
  opSchema: (id: string) => OPERATORS[id]?.args,
  record: new Set(['x', 'exceedAction', 'deliverableText']),
  seat: new Set(), trigger: new Set(), duty: new Set(), shared: new Map(),
  vocabSet: new Set<string>(), vocab: (table: string, key: string) => key,
  paths: new Set(), paramMode: 'strict',
} as any

const ctx = () => ({ ...fullCtx })

const deep = (n: number): any => n === 1
  ? { op: 'countGte', args: { of: 'record.x', value: 1 } }
  : { op: 'allOf', args: { of: [deep(n - 1)] } }

const demoA = { op: 'allOf', args: { of: [
  { op: 'countGte', args: { of: 'record.exceedAction', value: 1 } },
  { op: 'not', args: { of: { op: 'lineExists', args: { of: 'record.deliverableText' } } } },
] } }

const judgeTree = (tree: any, input: Record<string, unknown>) =>
  visit(tree, { ...fullCtx, input }, '$').verdict

const casesFor = (id: string) => loadCases().filter((c: any) => c.id === id)

/** 写 tmp 夹具 → 跑门 → 返回 { code, out }；夹具根必须同时含 doc-node.json（审计 P2-07） */
const runGate = (opts: { attribution: unknown; products: Record<string, string> }, mode = '--check') => {
  const root = mkdtempSync(join(tmpdir(), 'expr-'))
  mkdirSync(join(root, 'data/docgen/schema'), { recursive: true })
  copyFileSync('data/docgen/schema/doc-node.json', join(root, 'data/docgen/schema/doc-node.json'))
  for (const [f, text] of Object.entries(opts.products)) {
    mkdirSync(join(root, 'output/agents'), { recursive: true })
    writeFileSync(join(root, 'output/agents', f), text)
  }
  if (opts.attribution !== null) {
    mkdirSync(join(root, 'output/registry'), { recursive: true })
    writeFileSync(join(root, 'output/registry/attribution.json'), JSON.stringify(opts.attribution))
  }
  const r = spawnSync(process.execPath, ['scripts/common/checks/check-expressiveness.mjs', mode, '--root', root], { encoding: 'utf8' })
  return { code: r.status, out: `${r.stdout}${r.stderr}` }
}
```

> `vocabSet` 与 `vocab` 不得同名复用：前者是 `Set`，供 `checkArgs` 的 `term` 分支用 `has()` 校验；后者是函数，供 `WalkCtx` 取中文译文（审计 P1-14）。两者在同一 `RefCtx` 里共存，字段名必须不同。

## File Structure

| 文件 | 职责 | 批次 | 动作 |
|---|---|---|---|
| `src/docgen/builders/cli/exitCodes.ts` | 10 个新增码登记进 exit 1 组 | Task 0 | Modify |
| `src/docgen/models/shared/test/exitCodes.test.ts` | 码表映射测试（不与参数测试混在同一文件） | Task 0 | Create |
| `src/docgen/models/shared/args.ts` | 参数类型 14 → 13；`opNode` / `opNodeList` 递归；`MAX_DEPTH` 导出 | Task 1 | Modify |
| `src/docgen/models/shared/operators.ts` | 四个组合算子、`renderNeg`、args 改 `ref` | Task 4、Task 5 | Modify |
| `src/docgen/models/shared/walk.ts` | `VisitResult { text, verdict, origin }`；`opRender` 收 `VisitResult[]`；运行期深度判 | Task 4 | Modify |
| `data/docgen/schema/doc-node.json` | 节点形状 + `paramMode`（初值 `legacy`） | Task 2 | Create |
| `scripts/common/checks/check-doc-nodes.mjs` | `KEYS` 加 `BAD_OP_NODE` / `DEPTH_EXCEEDED`；读 `paramMode` | Task 1、Task 2 | Modify |
| `scripts/common/checks/check-doc-nodes.test.mjs` | 上述两处的负例 | Task 1、Task 2 | **Modify（已存在）** |
| `scripts/common/checks/check-expressiveness.mjs` | L1 / L2 / L3 三道覆盖门 | Task 3、Task 7 | Create |
| `scripts/common/checks/check-expressiveness.test.mjs` | 三道门的负例 | Task 3、Task 7 | Create |
| `scripts/common/tools/attribution.mjs` | 产出归属表（唯一入口，无「或 CLI」） | Task 7 | Create |
| `src/docgen/models/agents/render/sections.ts` | `renderObs` 改 `visit` 适配器 | Task 6 | Modify |
| `src/docgen/models/agents/verify/operators.ts` | 删 `COVERED_PATHS` / `SCANNED_RES` | Task 6 | Modify |
| `src/docgen/models/agents/test/operators.test.ts` | 递归校验与适配器断言（三处引用同一路径） | Task 6 | **Modify（已存在）** |
| `docs/devworkflows/<任务目录>/gate-record.md` | C2 基线变更说明的唯一载体 | Task 5 | Create |
| `src/docgen/models/shared/operator-cases.ts` | 组合算子夹具（`OpCase` 形状，不新增 `fixtures` 字段） | Task 4 | Modify |
| `src/docgen/models/shared/test/compose.test.ts` | 组合真值与边界 | Task 4 | Create |
| `src/docgen/models/shared/test/walk.test.ts` | `verdict` / `origin` / 深度 | Task 4 | Modify |
| `src/docgen/models/shared/test/operators-ref.test.ts` | 引用统一与展示词迁移的断言 | Task 5 | Create |
| `tmp/neg-*` | 负例夹具根（gitignored），须同时含 `data/docgen/schema/doc-node.json` | 各 Task | 临时 |

---

## Task 0: 登记新增错误码（10 个）

**Files:**
- Modify: `src/docgen/builders/cli/exitCodes.ts`
- Create: `src/docgen/models/shared/test/exitCodes.test.ts`

**Interfaces:**
- Consumes: `exitCodeFor(code)`（`exitCodes.ts:40`）
- Produces: 下列 10 个码在 `exitCodeFor` 下返回 `1`

```ts
const NEW_CODES = [
  'DEPRECATED_ARG_TYPE', 'BAD_OP_NODE', 'NEG_UNSUPPORTED', 'JUDGE_MISSING',
  'DEPTH_EXCEEDED', 'UNMAPPED_STRUCTURE', 'OPERATOR_UNJUDGED',
  'ATTRIBUTION_MISSING', 'STALE_ATTRIBUTION', 'UNATTRIBUTED_SENTENCE',
]
```

- [ ] **Step 1: 写失败测试**（`exitCodes.test.ts` 新建）

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { exitCodeFor } from '../../../builders/cli/exitCodes.ts'

const NEW_CODES = [
  'DEPRECATED_ARG_TYPE', 'BAD_OP_NODE', 'NEG_UNSUPPORTED', 'JUDGE_MISSING',
  'DEPTH_EXCEEDED', 'UNMAPPED_STRUCTURE', 'OPERATOR_UNJUDGED',
  'ATTRIBUTION_MISSING', 'STALE_ATTRIBUTION', 'UNATTRIBUTED_SENTENCE',
]

test('新增码全部映射 exit 1（共 10 个）', () => {
  for (const c of NEW_CODES) assert.equal(exitCodeFor(c), 1, c)
  assert.equal(NEW_CODES.length, 10)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/shared/test/exitCodes.test.ts`
Expected: exit 1；首行错误含 `未知错误码：DEPRECATED_ARG_TYPE`（`exitCodes.ts:42` 抛出）。

- [ ] **Step 3: 登记**

在 `exitCodes.ts:32` 的 `1:` 数组末尾追加上述 10 个字符串。

- [ ] **Step 4: 跑测试与总门**

Run:
```powershell
node --test src/docgen/models/shared/test/exitCodes.test.ts
npm run check
```
Expected: 测试 pass；`npm run check` 末行 `check 全部通过`。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/builders/cli/exitCodes.ts src/docgen/models/shared/test/exitCodes.test.ts
git commit -m "feat(exit): register ten composition failure codes"
```

---

## Task 1: 参数类型收敛 + 计数键（C0）

**Files:**
- Modify: `src/docgen/models/shared/args.ts`
- Modify: `src/docgen/models/shared/test/args.test.ts`
- Modify: `scripts/common/checks/check-doc-nodes.mjs`（`KEYS` 与 `counts`）
- Modify: `scripts/common/checks/check-doc-nodes.test.mjs`（已存在）

**Interfaces:**
- Consumes: 现有 `ArgType` 14 类（`args.ts:3-4`）
- Produces: `ArgType` 13 类；`checkOpNode(v, path, ctx, depth)`；`MAX_DEPTH = 32`（导出）；`ok` 行含 `BAD_OP_NODE` / `DEPTH_EXCEEDED` 两个计数键

- [ ] **Step 1: 写失败测试**（`args.test.ts` 追加；**不用空桩**）

```ts
test('opNode 位放非算子对象 → BAD_OP_NODE', () => {
  const out = checkArgs({ of: { type: 'opNode' } }, { of: { foo: 1 } }, '$', {} as any)
  assert.deepEqual(out, ['BAD_OP_NODE:$.of'])
})

test('opNodeList 递归校验子算子 args，多余键 → UNKNOWN_KEY', () => {
  const ctx = { knownOp: (id: string) => id === 'countGte', opSchema: () => ({ ofRef: { type: 'ref', namespace: 'record' }, value: { type: 'number' } }), record: new Set(['x']) } as any
  const out = checkArgs({ of: { type: 'opNodeList' } }, { of: [{ op: 'countGte', args: { ofRef: 'record.x', value: 1, extra: 2 } }] }, '$', ctx)
  assert.ok(out.some((f) => f.startsWith('UNKNOWN_KEY:$.of[0].args.extra')), out.join('|'))
})

test('legacy 模式遇到 raw → DEPRECATED_ARG_TYPE', () => {
  const out = checkArgs({ x: { type: 'raw' as any } }, { x: 1 }, '$', { paramMode: 'legacy' } as any)
  assert.ok(out.some((f) => f.startsWith('DEPRECATED_ARG_TYPE:')), out.join('|'))
})

test('judge 子集两两组合：位置形状失败 = 0（S-06）', () => {
  const ids = Object.keys(OPERATORS).filter((id) => OPERATORS[id].kind === 'judge')
  const shapeFail = (out: string[]) => out.filter((f) =>
    f.startsWith('BAD_OP_NODE') || /^BAD_ARG:\$\.of(\[\d+\])?$/.test(f))
  for (const a of ids) for (const b of ids) {
    const out = checkArgs({ of: { type: 'opNodeList' } }, { of: [{ op: a, args: {} }, { op: b, args: {} }] }, '$', fullCtx)
    assert.deepEqual(shapeFail(out), [], `${a}+${b}`)
  }
})

test('33 层 → DEPTH_EXCEEDED；32 层通过（schema 侧）', () => {
  assert.match(checkArgs({ of: { type: 'opNode' } }, { of: deep(33) }, '$', fullCtx).join('|'), /DEPTH_EXCEEDED/)
  assert.equal(checkArgs({ of: { type: 'opNode' } }, { of: deep(32) }, '$', fullCtx).filter((f) => f.startsWith('DEPTH_EXCEEDED')).length, 0)
})
```

> 口径：`args: {}` 会让 required 参数报 `BAD_ARG:$.of[0].args.<key>`，那是**语义侧**（缺参数），不计入形状侧。形状侧只判「这个位置放的是不是合法算子节点」，正则锚定到 `$.of` 或 `$.of[i]` 整串。

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/shared/test/args.test.ts`
Expected: exit 1；首条失败断言含 `BAD_OP_NODE`（现 `opNode` 类型未被识别）。

- [ ] **Step 3: 实现参数类型**

1. `ArgType` 删 `'raw' | 'op' | 'args' | 'fields'`，加 `'ref[]' | 'opNode' | 'opNodeList'`。
2. `checkOne` 增三分支：`'opNode'` → `checkOpNode`；`'opNodeList'` → 逐项 `checkOpNode`；`'ref[]'` → 逐项 `checkRef`。
3. 新增 `export const MAX_DEPTH = 32` 与 `checkOpNode(v, path, ctx, depth)`：`depth > MAX_DEPTH` → `DEPTH_EXCEEDED:<path>`（根 = 1，布局节点不计层）；`op` 非登记 → `UNKNOWN_OPERATOR`；顶层键只允 `op` / `args` → 否则 `BAD_OP_NODE`；`args` 按 `ctx.opSchema(op)` 递归。
4. 删四个旧 `case` 分支；`RefCtx` 加 `paramMode?: 'legacy' | 'strict'`。legacy 下遇旧类型报 `DEPRECATED_ARG_TYPE`，strict 下报 `BAD_ARG`。
5. **`RefCtx.vocab` 改名为 `vocabSet`**（仍是 `Set<string>`），`checkTerm` 改读 `ctx.vocabSet`。原因：`WalkCtx.vocab` 是函数 `(table, key) => string`（`walk.ts:11`），两者同名不同型，同一个 ctx 对象无法同时满足（审计 P1-14）。

- [ ] **Step 4: 改计数键**（`check-doc-nodes.mjs:79` 与 `:85-87`）

`KEYS` 追加 `'BAD_OP_NODE'`、`'DEPTH_EXCEEDED'`；`counts` 串追加 `BAD_OP_NODE=${n('BAD_OP_NODE')} DEPTH_EXCEEDED=${n('DEPTH_EXCEEDED')}`。

- [ ] **Step 5: 写门的负例**

在 `check-doc-nodes.test.mjs` 追加两条（审计 P0-09：门在有 findings 时不打印 `ok` 行，故不能要求「exit 1 且 ok 行含 `=1`」）：

1. 注入 `{ foo: 1 }` 到 `--root` 夹具 → 退出码 1，stderr 含 `BAD_OP_NODE:`；
2. 干净夹具（零注入）→ 退出码 0，stdout 的 `ok` 行含 `BAD_OP_NODE=0 DEPTH_EXCEEDED=0`（证明两个计数键存在）。

- [ ] **Step 6: 跑测试与门**

Run:
```powershell
node --test src/docgen/models/shared/test/args.test.ts
node --test scripts/common/checks/check-doc-nodes.test.mjs
npm run typecheck
npm run check
```
Expected: 全过；`check-doc-nodes ok` 行含 `BAD_OP_NODE=0 DEPTH_EXCEEDED=0`（计数键可见，值随数据）。

- [ ] **Step 7: Commit**

```bash
git add src/docgen/models/shared/args.ts src/docgen/models/shared/test/args.test.ts scripts/common/checks/check-doc-nodes.mjs scripts/common/checks/check-doc-nodes.test.mjs
git commit -m "feat(args): converge arg types, add opNode recursion and depth keys"
```

---

## Task 2: 节点结构 schema 与参数模式开关（C0）

**Files:**
- Create: `data/docgen/schema/doc-node.json`
- Modify: `scripts/common/checks/check-doc-nodes.mjs`（读 `paramMode`）
- Modify: `scripts/common/checks/check-doc-nodes.test.mjs`

**Interfaces:**
- Consumes: `RefCtx.paramMode`
- Produces: `paramMode` **必须存在**，取值 `legacy` / `strict`；缺失或非法即 `BAD_ARG:doc-node.paramMode`

> 口径裁定（审计 P0-08）：删掉「缺省 legacy」的说法。缺文件或缺字段一律红，避免「拼错字段名静默走旧模式」。

- [ ] **Step 1: 写失败测试**

```js
test('doc-node.json 缺失 → BAD_ARG:doc-node.paramMode', () => {
  const root = mkdtempSync(join(tmpdir(), 'dn-'))
  const r = spawnSync(process.execPath, ['scripts/common/checks/check-doc-nodes.mjs', '--root', root], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.match(r.stderr, /BAD_ARG:doc-node\.paramMode/)
})

test('paramMode 非法值 → 红', () => {
  const root = mkdtempSync(join(tmpdir(), 'dn-'))
  mkdirSync(join(root, 'data/docgen/schema'), { recursive: true })
  writeFileSync(join(root, 'data/docgen/schema/doc-node.json'), JSON.stringify({ paramMode: 'loose' }))
  const r = spawnSync(process.execPath, ['scripts/common/checks/check-doc-nodes.mjs', '--root', root], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.match(r.stderr, /BAD_ARG:doc-node\.paramMode/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-doc-nodes.test.mjs`
Expected: exit 1；首条失败含 `ERR_MODULE_NOT_FOUND` 或 `cannot find`（`doc-node.json` 不存在）。

- [ ] **Step 3: 建 schema（含初值）**

`data/docgen/schema/doc-node.json`：

```json
{
  "paramMode": "legacy",
  "nodeKinds": ["layout", "op"],
  "paramClasses": ["literal", "ref", "term", "opNode"],
  "note": "只描述形状，不含任何算子 id；算子清单由 output/registry/index.json 提供"
}
```

- [ ] **Step 4: 接线**

`check-doc-nodes.mjs` 读该文件；文件缺失、字段缺失或值不在枚举内 → `BAD_ARG:doc-node.paramMode`（exit 1）。合法值随 `RefCtx` 下传。

- [ ] **Step 5: 跑门**

Run:
```powershell
node --test scripts/common/checks/check-doc-nodes.test.mjs
npm run check
```
Expected: 全过；`check 全部通过`。

- [ ] **Step 6: Commit**

```bash
git add data/docgen/schema/doc-node.json scripts/common/checks/check-doc-nodes.mjs scripts/common/checks/check-doc-nodes.test.mjs
git commit -m "feat(schema): add doc-node shape schema with required paramMode"
```

---

## Task 3: L1 / L2 覆盖门（C0）

**Files:**
- Create: `scripts/common/checks/check-expressiveness.mjs`
- Create: `scripts/common/checks/check-expressiveness.test.mjs`
- Modify: `scripts/check-all.mjs`（接入 `runCheck('expressiveness', ...)`）

**Interfaces:**
- Consumes: `output/**/*.md`、`OPERATORS`
- Produces: `UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` 计数；`ok` 行

- [ ] **Step 1: 写失败测试**

```js
test('产物含加粗整行 → UNMAPPED_STRUCTURE', () => {
  assert.deepEqual(scanStructure([{ file: 'x.md', text: '**整行加粗**' }]), ['UNMAPPED_STRUCTURE:x.md:1'])
})
test('六类已映射特征不报', () => {
  const t = '# 标题\n\n- 项\n\n| a | b |\n| --- | --- |\n| 1 | 2 |\n\n> 引用\n'
  assert.deepEqual(scanStructure([{ file: 'y.md', text: t }]), [])
})
test('kind=judge 无 judge → OPERATOR_UNJUDGED', () => {
  assert.deepEqual(scanOperators({ a: { kind: 'judge' }, b: { kind: 'text', textReason: 'formatting-only' } }),
    ['OPERATOR_UNJUDGED:a'])
})
test('扫描 0 个产物 → exit 1', () => {
  const root = mkdtempSync(join(tmpdir(), 'expr-'))
  const r = spawnSync(process.execPath, ['scripts/common/checks/check-expressiveness.mjs', '--root', root], { encoding: 'utf8' })
  assert.equal(r.status, 1)
  assert.match(`${r.stdout}${r.stderr}`, /扫描 0 个/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-expressiveness.test.mjs`
Expected: exit 1；首行含 `ERR_MODULE_NOT_FOUND`（模块不存在）。

- [ ] **Step 3: 实现 L1 + L2**

L1：已映射特征 = `#` 标题 / `- ` 列表 / `|` 表格 / `> ` 引用 / frontmatter `---` / 段落。**`**`（加粗）属表外特征**，命中即报 `UNMAPPED_STRUCTURE:<file>:<line>`（审计 P1-10）。

脚本默认模式即 `--report`（退出码恒 0，仅 `ATTRIBUTION_MISSING` 与「扫描 0 个」报红）；`--check` 在 Task 7 才加，Task 3 不得引用（审计 P1-18）。

L2：`kind === 'judge'` 必须有 `judge` 函数；`kind === 'text'` 必须有非空 `textReason`。

**码名口径定稿（审计 P1-08，取方案①）**：门内做映射——把参数侧 `BAD_ARG` 中 detail 含 `textReason` 的 finding 计入 `OPERATOR_UNJUDGED`。映射表写在 `check-expressiveness.mjs` 顶部注释，并在 Step 5 加一条断言「同批数据下两个计数相等」。

- [ ] **Step 4: 接入总门**

`scripts/check-all.mjs` 在 `doc-nodes`（`:770`）旁加 `runCheck('expressiveness', ...)`；L3 部分留空，Task 7 补。

- [ ] **Step 5: 跑门**

Run:
```powershell
node --test scripts/common/checks/check-expressiveness.test.mjs
npm run check
```
Expected: 全过；`expressiveness ok` 行含 `UNMAPPED_STRUCTURE=0 OPERATOR_UNJUDGED=0`，且断言「`OPERATOR_UNJUDGED` 计数 = `BAD_ARG:*textReason*` 计数」成立。

- [ ] **Step 6: Commit**

```bash
git add scripts/common/checks/check-expressiveness.mjs scripts/common/checks/check-expressiveness.test.mjs scripts/check-all.mjs
git commit -m "feat(gate): add L1/L2 expressiveness checks"
```

---

## Task 4: 组合算子 + walk 双通道 + 夹具（C1，合并以消除倒挂）

> 审计 P0-07：组合算子的 `JUDGE_MISSING` / `NEG_UNSUPPORTED` 依赖子节点 `verdict`，而 `verdict` 由 `visit` 产出。两者互为前提，必须同批。

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`
- Modify: `src/docgen/models/shared/walk.ts`
- Modify: `src/docgen/models/shared/operator-cases.ts`
- Create: `src/docgen/models/shared/test/compose.test.ts`
- Modify: `src/docgen/models/shared/test/walk.test.ts`
- Create: `src/docgen/models/shared/test/fixtures.test.ts`

**Interfaces:**
- Consumes: `MAX_DEPTH`（Task 1）、`OpCase`
- Produces: `allOf` / `anyOf` / `oneOf` / `not`；`VisitResult { text, verdict?, origin }`；`visit(node, ctx, path, depth)`

- [ ] **Step 1: 写失败测试（可判定断言，不用空桩）**

`compose.test.ts`：

```ts
test('空数组语义：oneOf=false / allOf=true / anyOf=false', () => {
  assert.equal(OPERATORS.oneOf.judge([], { of: [] }), false)
  assert.equal(OPERATORS.allOf.judge([], { of: [] }), true)
  assert.equal(OPERATORS.anyOf.judge([], { of: [] }), false)
})

test('子节点 verdict 为 undefined → JUDGE_MISSING，不按 false', () => {
  const r = visit({ op: 'allOf', args: { of: [{ op: 'checklistTable', args: {} }] } }, ctx(), '$')
  assert.ok(r.findings.some((f) => f.startsWith('JUDGE_MISSING')), r.findings.join('|'))
})

test('not 的子算子无 renderNeg → NEG_UNSUPPORTED，不拼「不」', () => {
  const r = visit({ op: 'not', args: { of: { op: 'countGte', args: { ofRef: 'record.x', value: 1 } } } }, ctx(), '$')
  assert.ok(r.findings.some((f) => f.startsWith('NEG_UNSUPPORTED')), r.findings.join('|'))
  assert.equal(r.text, '')
})

test('renderNeg 返回空白串 → 视为缺失', () => {
  const saved = OPERATORS.lineExists.renderNeg
  OPERATORS.lineExists.renderNeg = () => '   '
  try {
    const r = visit({ op: 'not', args: { of: { op: 'lineExists', args: { of: 'record.x' } } } }, ctx(), '$')
    assert.ok(r.findings.some((f) => f.startsWith('NEG_UNSUPPORTED')), r.findings.join('|'))
  } finally {
    OPERATORS.lineExists.renderNeg = saved
  }
})

test('Demo A：无声明行 → true', () => {
  assert.equal(judgeTree(demoA, { exceedAction: [1, 2], deliverableText: { text: '' } }), true)
})

test('Demo A：有声明行 → false', () => {
  assert.equal(judgeTree(demoA, { exceedAction: [1, 2], deliverableText: { text: '已登记整改项' } }), false)
})

test('not 源码内无字面量「不」（R3 / S-02）', () => {
  assert.equal(String(OPERATORS.not.render).includes('不'), false)
})

test('组合算子中文词与 vocab 中文值交集 = 0（S-02）', () => {
  const vocabZh = new Set(Object.values(JSON.parse(readFileSync('data/docgen/models/agents/jsons/_shared.json', 'utf8')).vocab)
    .flatMap((t: any) => Object.values(t).map(String)))
  const comboZh = ['allOf', 'anyOf', 'oneOf', 'not']
    .flatMap((id) => (String(OPERATORS[id].render).match(/[\u4e00-\u9fa5]+/g) ?? []))
  assert.deepEqual(comboZh.filter((w) => vocabZh.has(w)), [])
})

test('run 期深度：33 层 → DEPTH_EXCEEDED，32 层为空', () => {
  assert.match(visit(deep(33), ctx(), '$').findings.join('|'), /DEPTH_EXCEEDED/)
  assert.equal(visit(deep(32), ctx(), '$').findings.filter((f) => f.startsWith('DEPTH_EXCEEDED')).length, 0)
})
```

`walk.test.ts`：

```ts
test('叶子 origin = 传入 path，布局 origin = layout:<id>', () => {
  const leaf = visit({ op: 'lineExists', args: { of: 'record.x' } }, ctx(), 'never[0].predicates[0]')
  assert.equal(leaf.origin, 'never[0].predicates[0]')
  const box = visit({ layout: 'para', children: [] } as any, ctx(), '$')
  assert.equal(box.origin, 'layout:para')
})

test('组合节点 origin = 自身路径，子节点保留各自 origin（父不覆盖子）', () => {
  const r = visit({ op: 'allOf', args: { of: [{ op: 'lineExists', args: { of: 'record.x' } }] } }, ctx(), 'sections.never[0]')
  assert.equal(r.origin, 'sections.never[0]')
  assert.notEqual(r.origin, 'sections.never[0].args.of[0]')
})

test('kind=text 叶子 verdict 为 undefined', () => {
  const r = visit({ op: 'checklistTable', args: {} }, ctx(), '$')
  assert.equal(r.verdict, undefined)
})

test('visit 对现行 agent 模型 findings 为空', () => {
  for (const id of readdirSync('data/docgen/models/agents/jsons')) {
    const p = join('data/docgen/models/agents/jsons', id, 'index.json')
    if (!existsSync(p)) continue
    const r = visit(JSON.parse(readFileSync(p, 'utf8')), { ...fullCtx, input: {} }, '$')
    assert.deepEqual(r.findings, [], id)
  }
})
```

`fixtures.test.ts`：

```ts
test('judge 算子夹具执行率 100%', () => {
  const missing = Object.entries(OPERATORS).filter(([, s]) => s.kind === 'judge' && !casesFor(s.id)).map(([id]) => id)
  assert.deepEqual(missing, [])
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/shared/test/compose.test.ts`
Expected: exit 1；首行含 `ERR_MODULE_NOT_FOUND` 或首条失败含 `OPERATORS.oneOf is undefined`。

- [ ] **Step 3: 实现四算子**

`judge` 只聚合（`every` / `some` / `filter(Boolean).length === 1` / `!`）；`render` 只出连接词；`not` 调 `of.renderNeg`（`trim() === ''` 视为缺失 → `NEG_UNSUPPORTED`）；子节点 `verdict === undefined` → `JUDGE_MISSING`。

- [ ] **Step 4: 改 walk 双通道 + 运行期深度 + 单一出口**

1. `visit` 返回 `VisitResult`（含 `findings`）；**删除 `ctx.opRender` 注入**，`visit` 直查 `OPERATORS[op]` 作为唯一算子出口（审计 P0-11）。
2. `origin` 路径规则写死（审计 P0-10）：`visit(node, ctx, path = '$')`；布局子节点 `${path}.children[${i}]`；算子 args 内子节点 `${path}.args.<key>[${i}]`。不传第三参时由根 `'$'` 起算，**不得**用模式名占位。
3. 进入组合节点时按 `MAX_DEPTH` 判深度（与 Task 1 共用常量，根 = 1，布局不计层），超限报 `DEPTH_EXCEEDED`（审计 P0-04）。
4. `PILOT_TABLE` 里走 `opRender` 的算子改为注册表条目，`render` 签名改为 `(args, kids: VisitResult[]) => string`。

> `AGENT_OPS`（`sections.ts:348` 直调）本步不动，Task 6 收口。

- [ ] **Step 5: 给叶子补 `renderNeg`**

只补实际会被 `not` 包裹的：`lineExists`（→「无声明行」）、`eq`（→「≠ X」）、`fieldEmpty`（→「非空」）。其余缺失即 `NEG_UNSUPPORTED`，不批量造。

- [ ] **Step 6: 夹具与索引断言**

`operator-cases.ts` 补四算子 `OpCase`（形状 `{ value, args, input?, expect }`）。追加一条断言：`output/registry/index.json` 的 `families.operator.entries[]` 中四 id 各命中 1 条，且每条含 `kind` / `form` / `context`（审计 P2-08）。

- [ ] **Step 7: 跑测试与门**

Run:
```powershell
node --test src/docgen/models/shared/test/compose.test.ts
node --test src/docgen/models/shared/test/walk.test.ts
node --test src/docgen/models/shared/test/fixtures.test.ts
npm run typecheck
npm run index:write
npm run index:check
npm run check
npm run agents:baseline:check
npm run rules:baseline:check
```
Expected: 全过；两条 baseline 检查首行分别为 `agents 18/18` / `rules 5/5`（产物未变）。

- [ ] **Step 8: Commit**

```bash
git add src/docgen/models/shared/operators.ts src/docgen/models/shared/walk.ts src/docgen/models/shared/operator-cases.ts src/docgen/models/shared/test
git commit -m "feat(ops): add composition operators with dual-channel visit"
```

---

## Task 5: 引用统一 + 展示词迁移 + 切 strict（C2，唯一改产物批次）

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`
- Modify: `src/docgen/models/agents/render/sections.ts`（**只改读键**：旧键 → 新键；执行路径不动）
- Modify: `data/docgen/models/agents/jsons/_shared.json`（补 `quantifier`）
- Create: `src/docgen/models/shared/test/operators-ref.test.ts`
- Create: `docs/devworkflows/<任务目录>/gate-record.md`
- Modify: `data/docgen/schema/doc-node.json`（`paramMode` → `strict`）

**Interfaces:**
- Consumes: `ref` / `ref[]`（Task 1）
- Produces: 全算子 args 用 `ref`；`byLabel` 与字面量 `计数` 消失；`vocab.quantifier` 存在；`paramMode = strict`

- [ ] **Step 1: 写失败测试**（`operators-ref.test.ts` 新建，**不放进 `args.test.ts`**）

```ts
test('全算子 args 无 byLabel 键', () => {
  const bad = Object.entries(OPERATORS).filter(([, s]) => 'byLabel' in (s.args ?? {}))
  assert.deepEqual(bad.map(([id]) => id), [])
})

test('全算子 render 常量不含「计数」', () => {
  const bad = Object.entries(OPERATORS).filter(([, s]) => String(s.render).includes('计数'))
  assert.deepEqual(bad.map(([id]) => id), [])
})

test('vocab 含 quantifier 子表', () => {
  const shared = JSON.parse(readFileSync('data/docgen/models/agents/jsons/_shared.json', 'utf8'))
  assert.ok(shared.vocab && 'quantifier' in shared.vocab, Object.keys(shared.vocab ?? {}).join(','))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/shared/test/operators-ref.test.ts`
Expected: exit 1；首条失败含 `distinctGte`（`byLabel` 仍在）。

- [ ] **Step 3: 逐算子改引用**

按 spec §3.2：`field` / `by` / `path` / `line` 退化为 `ref`；需要区分时用两个键名（`of` / `by`）。**逐算子列映射表**，改名不改义。

- [ ] **Step 3b: 同步旧引擎读键（审计 P1-16，必须在重签之前）**

Step 3 改了 args 键名，旧引擎 `sections.ts` 仍读 `o.field` / `o.by` / `o.path` / `o.line`，会取不到值；若拖到 Step 5 之后，Step 5 重签出来的产物就是错的。本步把这些读键改成新键（`of` / `by` 指向 `ref`），**只改读键，不改调用路径**——调用路径到 Task 6 才动。

Run:
```powershell
npm run agents:check
npm run rules:check
```
Expected: 两条均 exit 0；键名变化不改取值，因此产物**字节不变**（本步与 Step 5 的分界：本步不改文本，Step 5 才改展示词）。

- [ ] **Step 4: 迁移展示词**

删 `byLabel`，改查 `vocab`；删字面量 `计数`，改由引用对象的 `quantifier` 给出。

- [ ] **Step 5: 建 gate-record 并重签基线**

1. 先建 `docs/devworkflows/<任务目录>/gate-record.md`，逐 id 写变更说明（哪几个算子、哪几份产物、改名前后对照）。这是 `baseline-note` 的唯一载体（审计 P0-06）。
2. 再跑：

```powershell
npm run agents:generate
npm run rules:generate
npm run agents:baseline:update
npm run rules:baseline:update
npm run check
```
Expected: `check 全部通过`；`baseline-note ok（… 相对 HEAD 变更 N 份且均有说明）`。

- [ ] **Step 6: 切 strict 并验证**

改 `doc-node.json` 的 `paramMode` 为 `strict`，再跑：

```powershell
npm run check
node --test src/docgen/models/shared/test/args.test.ts
```
Expected: 全过，且数据里已无旧类型（`DEPRECATED_ARG_TYPE` 计数 = 0）。这是 C2 的出口状态（审计 P0-08）。

- [ ] **Step 7: Commit（拆两条 add，不用 `2>/dev/null`、不用不存在的 `data/docs`）**

```bash
git add src/docgen/models/shared/operators.ts src/docgen/models/shared/test/operators-ref.test.ts data/docgen/models/agents/jsons/_shared.json data/docgen/schema/doc-node.json
git add data/docgen/models/agents/jsons/*/_baseline.json data/docgen/models/rules/jsons/*/_baseline.json docs/devworkflows
git commit -m "refactor(ops): unify refs, move display words to vocab, switch paramMode to strict"
```

> 产物不入库（`.gitignore:33`），由 `agents:generate` / `rules:generate` 重建；因此回滚口径是「revert 本提交（回退 `_baseline.json` 与说明）→ 重跑 generate」（审计 P1-03）。

---

## Task 6: 遍历收敛与单执行路径（C3）

**Files:**
- Modify: `src/docgen/models/agents/verify/operators.ts`
- Modify: `src/docgen/models/agents/render/sections.ts`
- Modify: `src/docgen/models/agents/test/operators.test.ts`（**三处引用同一路径**，审计 P1-04）

**Interfaces:**
- Consumes: `visit`（Task 4）、`checkArgs` 递归（Task 1）
- Produces: 白名单删除；`renderObs` 为 `visit` 适配器

- [ ] **Step 1: 写失败测试**（追加到 `agents/test/operators.test.ts`）

```ts
test('checkCriteria 内的 opNode 被递归校验', () => {
  const m = { checkCriteria: { k: { observable: [{ op: 'allOf', args: { of: [{ op: 'ghost' }] } }] } } }
  assert.ok(assertKnownOps(m).some((f) => f.startsWith('UNKNOWN_OPERATOR')))
})

test('新增一处可放算子的位置无需改代码即被扫到', () => {
  const m = { sections: { never: [{ op: 'allOf', args: { of: [{ op: 'ghost' }] } }] } }
  assert.ok(assertKnownOps(m).some((f) => f.startsWith('UNKNOWN_OPERATOR')))
})

test('renderObs 适配器对现行数据 findings 为空', () => {
  for (const id of readdirSync('data/docgen/models/agents/jsons')) {
    const p = join('data/docgen/models/agents/jsons', id, 'index.json')
    if (!existsSync(p)) continue
    assert.deepEqual(renderAll(JSON.parse(readFileSync(p, 'utf8'))), [], id)
  }
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/agents/test/operators.test.ts`
Expected: exit 1；`sections.never` 那条断言返回空数组（新位置未被扫到）。

- [ ] **Step 3: 删白名单**

删 `COVERED_PATHS`（`verify/operators.ts:7`）、`SCANNED_RES`（`:22`）与逐位置循环（`:68-83`）。`assertKnownOps` 改为按 schema 入口递归：对模型的每个算子容器调用 `checkArgs(modelSchema, value, path, ctx)`，凡 schema 声明 `opNode` / `opNodeList` 的位置自动被扫（**不是**把模型当 schema 传）。

- [ ] **Step 4: sections 改适配器**

`sections.ts:348` 改为拆分形态（旧数据把 args 平铺在 `op` 同级）：

```ts
// sections.ts 现有 ctx 是 AgentOpCtx（fieldLabel / recLabel / renderObs），不能直接传给 visit；
// 这里构造 WalkCtx（审计 P0-10）。
const walkCtx: WalkCtx = {
  knownOp: (id) => !!OPERATORS[id],
  opSchema: (id) => OPERATORS[id]?.args,
  vocab: (table, key) => M.vocab[table]?.[key] ?? key,
  refs: buildRefs(M),
}
const renderObs = (o: Observable): string => {
  const { op, ...args } = o as Record<string, unknown>
  return visit({ op, args }, walkCtx).text
}
```

不加 `op` 进 `args`——否则会触发 `BAD_OP_NODE`（审计 P1-09）。`visit` 的第三参数是**节点路径**（用于 `origin`），此处省略即由 `visit` 按默认路径生成（审计 P0-10）。

- [ ] **Step 5: 跑测试与门**

Run:
```powershell
node --test src/docgen/models/agents/test/operators.test.ts
npm run typecheck
npm run check
npm run agents:baseline:check
```
Expected: 全过；`agents 18/18`（适配器只换调用路径，不改文本）。

- [ ] **Step 6: Commit**

```bash
git add src/docgen/models/agents/verify/operators.ts src/docgen/models/agents/render/sections.ts src/docgen/models/agents/test/operators.test.ts
git commit -m "refactor(agents): drop positional whitelist and route ops through visit"
```

---

## Task 7: 归属表与 L3 门（C3 首测；清零在 C4）

**Files:**
- Create: `scripts/common/tools/attribution.mjs`（**唯一入口**，不再「或 CLI」）
- Modify: `scripts/common/checks/check-expressiveness.mjs`
- Modify: `scripts/common/checks/check-expressiveness.test.mjs`

**Interfaces:**
- Consumes: `visit` 的 `origin`
- Produces: `output/registry/attribution.json`；`UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `ATTRIBUTION_MISSING`

- [ ] **Step 1: 写失败测试**

```js
test('归属表缺失 → ATTRIBUTION_MISSING', () => {
  const r = runGate({ attribution: null, products: { 'a.md': '一句。' } })
  assert.equal(r.code, 1)
  assert.match(r.out, /ATTRIBUTION_MISSING/)
})
test('产物多一句 → UNATTRIBUTED_SENTENCE', () => {
  const r = runGate({
    attribution: { 'a.md': [{ sentence: '一句', origin: 'x' }] },
    products: { 'a.md': '一句。多出来的一句。' },
  })
  assert.equal(r.code, 1)
  assert.match(r.out, /UNATTRIBUTED_SENTENCE:.*多出来的一句/)
})

test('归属表多一条 → STALE_ATTRIBUTION', () => {
  const r = runGate({
    attribution: { 'a.md': [{ sentence: '一句', origin: 'x' }, { sentence: '已删句', origin: 'y' }] },
    products: { 'a.md': '一句。' },
  })
  assert.equal(r.code, 1)
  assert.match(r.out, /STALE_ATTRIBUTION:.*已删句/)
})

test('扫描 0 句 → exit 1（判据失能）', () => {
  const r = runGate({ attribution: { 'a.md': [] }, products: { 'a.md': '' } })
  assert.equal(r.code, 1)
  assert.match(r.out, /扫描 0 句|ATTRIBUTION_MISSING/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-expressiveness.test.mjs`
Expected: exit 1；首条失败含 `ATTRIBUTION_MISSING`（L3 分支尚未实现）。

- [ ] **Step 3: 产出归属表**

Run: `node scripts/common/tools/attribution.mjs`
Expected: 写出 `output/registry/attribution.json`；`git status --short output/agents output/rules` 无新增改动（产物未动）。

- [ ] **Step 4: 补 L3 门**

第 0 步查文件存在（`ATTRIBUTION_MISSING`）→ 逐句查归属（`UNATTRIBUTED_SENTENCE`）→ 反向查过期（`STALE_ATTRIBUTION`）。L3 不接受豁免。

- [ ] **Step 4b: 以 report 模式接入 check-all（审计 P0-05 / P1-18）**

脚本默认模式即 `--report`（退出码恒 0，仅 `ATTRIBUTION_MISSING` 与「扫描 0 个」报红）。在 `scripts/check-all.mjs` 的 `doc-nodes`（`:770`）旁逐字加一行：

```js
runCheck('expressiveness', 'common/checks/check-expressiveness.mjs', /^expressiveness ok/)
```

不带 `--check`——`--check` 只在 Task 8 出口切换。

Run: `npm run check`
Expected: 末行 `check 全部通过`；输出含 `expressiveness ok（report）` 行。

- [ ] **Step 5: 跑门（report 模式，不阻断）**

L3 分两种模式，避免「有缺口」与「门全过」互斥（审计 P0-05 / P0-09）：

| 模式 | 何时启用 | 退出码 | 用途 |
|---|---|---|---|
| `--report` | Task 7 接入 `npm run check` | 恒 0 | 只打印计数，红点即缺口清单 |
| `--check` | Task 8 出口切换 | 有红即 1 | 清零后作为阻断门 |

`ATTRIBUTION_MISSING` 在两种模式下都报红——文件缺失不是缺口，是判据失能。

Run:
```powershell
node --test scripts/common/checks/check-expressiveness.test.mjs
node scripts/common/checks/check-expressiveness.mjs --report
npm run check
```
Expected: 三项全 exit 0；`expressiveness ok（report）` 行含 `UNMAPPED_STRUCTURE=… OPERATOR_UNJUDGED=… UNATTRIBUTED_SENTENCE=… STALE_ATTRIBUTION=… ATTRIBUTION_MISSING=0`；`npm run check` 末行 `check 全部通过`。

- [ ] **Step 6: Commit**

```bash
git add scripts/common/tools/attribution.mjs scripts/common/checks/check-expressiveness.mjs scripts/common/checks/check-expressiveness.test.mjs
git commit -m "feat(gate): add L3 attribution coverage gate"
```

---

## Task 8: 18 席数据迁移（C4，**不在本 plan 执行范围**）

**Files:**
- Modify: `data/docgen/models/agents/jsons/*/index.json`（18 份）

**说明**：数据迁移量大且会改产物，**另立 plan**。本 plan 只固定入口条件与出口判据。

入口条件（全部满足才可开写）：

- [ ] Task 0～Task 7 全部提交且 `npm run check` 绿。
- [ ] L1 / L2 计数为 0；L3 已能出数，红点即缺口清单。
- [ ] 18 席 × 10 段覆盖矩阵已由脚本生成，缺口列有数。

出口判据：

- [ ] 每席每段逐字节比对通过，或该段列入「必须改文案」批次并单独重签基线。
- [ ] L3 四项计数全为 0：`UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED`。
- [ ] 缺口算子按 spec §2.5.4 三步判定后新增，每条附「为什么前两步不成立」。

---

## 依赖顺序（显式，不用分支图形）

```
Task 0 → Task 1 → Task 2 → Task 3
Task 2 → Task 4 → Task 5 → Task 6 → Task 7 → Task 8
```

- Task 0 必须最先：其余任务的失败面都靠新码表判定。
- Task 3 可并行于 Task 4：L1 / L2 不依赖新算子。
- Task 4 合并了组合算子与 `walk` 双通道，**不得拆开**（互为前提）。
- Task 5 必须单独成批：唯一改产物的批次。
- Task 8 必须在 Task 7 之后：没有 L3 缺口清单，迁移就是按感觉改。

## 风险与回滚

| 风险 | 触发信号 | 回滚方式 |
|---|---|---|
| C2 改产物后基线错签 | `npm run check` 里 `baseline-note` 红 | `git revert` 该单个提交（回退代码 + `_baseline.json` + gate-record）→ 重跑 `agents:generate` / `rules:generate` 重建产物 |
| `opNode` 递归吃满栈 | 深树报 `RangeError` 而非 `DEPTH_EXCEEDED` | `MAX_DEPTH` 为导出常量；schema 侧与 `visit` 侧共用，不各写 |
| 删白名单后漏扫某位置 | `UNKNOWN_OPERATOR` 计数骤降 | 递归按 schema 走 + 「新增位置自动被扫」测试兜底 |
| 归属表与产物不同步 | `STALE_ATTRIBUTION` > 0 | 归属表由 `attribution.mjs` 重建，不手工维护 |
| L2 码名不一致导致假绿 | `OPERATOR_UNJUDGED` 恒 0 但 `BAD_ARG:*textReason*` 有值 | 门内映射 + Step 5 的等值断言 |
| 归属门在 C3 后仍有缺口 | 门红但不应阻断执行 | Task 7 以 `--report` 接入（退出码恒 0）；Task 8 出口切 `--check` |
| 夹具根缺 `doc-node.json` 导致首条 finding 是 `BAD_ARG` | TC-31/32/33 期望码不出现 | 每个 `tmp/neg-*` 必须同时含 `data/docgen/schema/doc-node.json`（审计 P2-07） |

## 验收

| # | 判据 | 命令 |
|---|---|---|
| V-1 | 全部测试通过 | `npm run check`（末行 `check 全部通过`） |
| V-2 | 类型收敛 | `npm run typecheck`（无输出） |
| V-3 | 产物未意外变化（Task 5 除外） | `npm run agents:baseline:check`; `npm run rules:baseline:check`（首行 `agents 18/18` / `rules 5/5`） |
| V-4 | 索引同步且四算子入条目 | `npm run index:check`；读 `families.operator.entries[]` 四 id 各 1 条 |
| V-5a | C5 前：三组计数可读，归属表在场 | `npm run check` 的 `expressiveness ok` 行；`ATTRIBUTION_MISSING=0` |
| V-5b | C5 后（Task 8 出口）：四计数全 0 | `UNMAPPED_STRUCTURE=0 OPERATOR_UNJUDGED=0 UNATTRIBUTED_SENTENCE=0 STALE_ATTRIBUTION=0` |
