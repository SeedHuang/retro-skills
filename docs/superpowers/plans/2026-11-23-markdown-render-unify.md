# Markdown 生成层统一（函数化 View）Implementation Plan

> 状态：待执行（spec 与 testcase 已定稿；已按第 1 轮交付审计修订 P0/P1；未写业务代码）
>
> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 让全仓 Markdown 生成侧只经一层函数化 View 产出块/表/行内结构，消除手写 `#`、`|`、`-` 与重复切行，并用扫描器防回潮。

**Architecture:** 只扩展 `tools/docgen/render/index.mjs`；`scripts/lib/md-table.mjs` 委托该层；各生成脚本按“整篇 `md()`”或“只换表格构造”两种方式迁移；新增 `scripts/check-markdown-generation.mjs` 接入 `npm run check`。

**Tech Stack:** Node ≥22、`node:fs`、`node:test`；无新增依赖。

**Spec:** [2026-11-23-markdown-render-unify-design.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md)（裁定见 §12）

**Testcase:** [2026-11-23-markdown-render-unify-design-testcase.md](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-markdown-render-unify-design-testcase.md)

## Global Constraints

- 不新增运行时依赖；`package.json` 的 `dependencies`/`devDependencies` 不变（AC7）。
- `renderBlocks` 对既有 8 种块的输出逐字节不变；5 份 rule 投影、3 份 ledger assets、`renderObservation` 输出逐字节不变。
- `table` 缺省 `sep='compact'`（`|---|`）；`md-table.renderTable` 保持 `spaced`（`| --- |`）并继续抛 `IntakeError(exitCode 2)`。
- **表头与数据行恒为 `| x | y |`（带空格）；`sep` 只影响分隔行**（spec §12 D8）。
- `md()` 不自动插空行；`renderDocument([]) === ''`。
- 扫描器：`scanText` / `scanFiles` 可单测；`--root` 可指定；allowlist 每项必须带 `reason`。
- 破坏性验证只落 `tmp/tc-*`；不手改 `docs/superpowers/reviews/**/observation-*.md|json`。
- **各 Task 的 `git commit` 默认不执行**，只有用户明确说“提交”时才执行。

---

## 文件结构

| 文件 | 职责 |
|---|---|
| Modify `tools/docgen/render/index.mjs` | 新增 `table/tableLines/renderTableLines/toLines/code/hr/text/bold/italic/inlineCode/link/renderDocument/md/RenderError` |
| Create `tools/docgen/render/view.test.mjs` | View 层单测（块不变、表格、切行、行内、文档） |
| Modify `scripts/lib/md-table.mjs` | `renderTable` 委托 View 层，保留 `IntakeError` |
| Modify `scripts/md-table.test.mjs` | 改用 `tableLines`，去掉 `trimEnd().split` |
| Modify `scripts/rule-cross.mjs` | 整篇 `md()` |
| Modify `scripts/rule-report-index.mjs` | 整篇 `md()` + `link()` |
| Modify `scripts/rule-report.mjs` | 8 张表改 `table` |
| Modify `scripts/rule-questions.mjs` | 两张表改 `table` |
| Modify `tools/observation-check/checks.mjs` | 两张表改 `tableLines({ sep:'compact' })`，字节不变 |
| Modify `tools/docgen/builders/agents/ledger.mjs` | `renderTemplate` 改 `renderBlocks` + `raw(tableLines)`，字节不变 |
| Create `scripts/check-markdown-generation.mjs` | 黑名单扫描 + allowlist + `--json` / `--root` |
| Modify `scripts/check-all.mjs` | `runCheck('markdown-generation', ...)` |

**不迁移（边界）**：M8 `run-pilot`、M12 `sections.mjs`、M13 `observation-check/render.mjs` 进 allowlist；M9–M11（`bak_skill/**`）按文件进 allowlist；外部仓 `scs` 不在本仓扫描范围。

---

## Task 1: View 层扩展（M1）

**Files:**
- Modify: `tools/docgen/render/index.mjs`
- Test: `tools/docgen/render/view.test.mjs`

**Interfaces:**
- `table({ headers, rows, align, sep }) → string`（末尾单换行；`sep` 缺省 `'compact'`）
- `tableLines(opts) → string[]`；`renderTableLines(headers, rows, opts) → string[]`；`toLines(text) → string[]`
- `code(lang, value)`、`hr()`、`text/bold/italic/inlineCode/link`、`renderDocument(blocks)`、`md()`
- `RenderError`：`code ∈ {TABLE_WIDTH, TABLE_HEADERS, TABLE_ALIGN, TABLE_RAW_PIPE, CODE_FENCE, INLINE_LINK}`
- 既有 `h1..raw`、`renderBlocks` 不改行为；`expand` 分支不变

- [ ] **Step 1: 写失败测试（表格与切行）**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { table, tableLines, renderTableLines, toLines, RenderError } from './index.mjs'
import { splitRow, escapeCell } from '../../execution-matrix/markdown-rows.mjs'
// 同一测试文件顶部还需（Step 4 用）：text, bold, italic, inlineCode, link, code, hr, renderDocument, md, h1, para

test('table 缺省 compact、末尾单换行', () => {
  assert.equal(table({ headers: ['a', 'b'], rows: [['1', '2']] }), '| a | b |\n|---|---|\n| 1 | 2 |\n')
})
test('table spaced', () => {
  assert.equal(table({ headers: ['a', 'b'], rows: [], sep: 'spaced' }).split('\n')[1], '| --- | --- |')
})
test('列数守卫', () => {
  assert.throws(() => table({ headers: ['a', 'b'], rows: [['1']] }), (e) => e instanceof RenderError && e.code === 'TABLE_WIDTH')
})
test('raw 单元格破表守卫', () => {
  assert.throws(() => table({ headers: ['x'], rows: [[{ raw: 'a|b' }]] }), (e) => e.code === 'TABLE_RAW_PIPE')
})
test('切行口径', () => {
  assert.deepEqual(toLines(''), [])
  assert.deepEqual(toLines('a\r\nb\n\n'), ['a', 'b'])
  assert.deepEqual(toLines(null), [])
  assert.deepEqual(tableLines({ headers: ['a'], rows: [] }), toLines(table({ headers: ['a'], rows: [] })))
  assert.deepEqual(renderTableLines(['a'], []), tableLines({ headers: ['a'], rows: [] }))
})
test('转义与 splitRow 互逆', () => {
  const cells = splitRow(tableLines({ headers: ['h'], rows: [['A|B']] })[2])
  assert.deepEqual(cells, ['A|B'])
})
```

- [ ] **Step 2: 跑测试确认红**

Run: `node --test tools/docgen/render/view.test.mjs`
Expected: FAIL（导出不存在）

- [ ] **Step 3: 实现表格与切行**

在 `index.mjs` 内新增：

```js
import { escapeCell, splitRow } from '../../execution-matrix/markdown-rows.mjs'
const ALIGNS = { left: ':---', center: ':---:', right: '---:', default: '---' }
export class RenderError extends Error { constructor(code, message) { super(message); this.code = code } }
const cellOf = (c) => (c && typeof c === 'object' && 'raw' in c ? String(c.raw) : escapeCell(c))
export function table({ headers, rows = [], align = [], sep = 'compact' } = {}) {
  if (!Array.isArray(headers) || headers.length === 0) throw new RenderError('TABLE_HEADERS', 'headers 必须是非空数组')
  if (!Array.isArray(align)) throw new RenderError('TABLE_ALIGN', 'align 必须是数组')
  const width = headers.length
  const sepCells = Array.from({ length: width }, (_, i) => {
    const k = align[i] ?? 'default'
    if (!(k in ALIGNS)) throw new RenderError('TABLE_ALIGN', `align[${i}] 非法：${k}`)
    return ALIGNS[k]
  })
  // 表头/数据行恒带空格；sep 只影响分隔行（spec §12 D8）
  const rowLine = (cells) => `| ${cells.join(' | ')} |`
  const sepLine = (cells) => (sep === 'compact' ? `|${cells.join('|')}|` : `| ${cells.join(' | ')} |`)
  const lines = [rowLine(headers.map(escapeCell)), sepLine(sepCells)]
  for (const [i, row] of rows.entries()) {
    if (!Array.isArray(row) || row.length !== width) throw new RenderError('TABLE_WIDTH', `第 ${i + 1} 行列数 ${row?.length} ≠ 表头 ${width}`)
    const rendered = rowLine(row.map(cellOf))
    if (splitRow(rendered).length !== width) throw new RenderError('TABLE_RAW_PIPE', `第 ${i + 1} 行含裸竖线，列数 ${splitRow(rendered).length} ≠ ${width}`)
    lines.push(rendered)
  }
  return `${lines.join('\n')}\n`
}
export function toLines(text) {
  const s = String(text ?? '').replace(/\r\n/g, '\n').trimEnd()
  return s === '' ? [] : s.split('\n')
}
export const tableLines = (opts) => toLines(table(opts))
export const renderTableLines = (headers, rows, opts = {}) => tableLines({ headers, rows, ...opts })
```

- [ ] **Step 4: 写失败测试（行内/代码/文档）**

```js
test('行内形态', () => {
  assert.equal(text('x'), 'x')
  assert.equal(bold('b'), '**b**')
  assert.equal(italic('i'), '*i*')
  assert.equal(inlineCode('c'), '`c`')
  assert.equal(inlineCode('a`b'), '`` a`b ``')
  assert.equal(link('L', 'u'), '[L](u)')
})
test('link 非法字符抛 INLINE_LINK', () => {
  for (const [l, u] of [['a]b', 'u'], ['a', 'u)v'], ['a', 'u\nv']]) {
    assert.throws(() => link(l, u), (e) => e instanceof RenderError && e.code === 'INLINE_LINK')
  }
})
test('code / hr', () => {
  assert.equal(code('js', 'const a=1'), '```js\nconst a=1\n```')
  assert.throws(() => code('js', 'a\n```\nb'), (e) => e.code === 'CODE_FENCE')
  assert.equal(hr(), '---')
})
test('renderDocument 与 md 链', () => {
  assert.equal(renderDocument([para('x')]), 'x\n')
  assert.equal(renderDocument([]), '')
  assert.equal(md().toString(), '')
  assert.equal(md().h1('A').para('b').toString(), '# A\nb\n')
  assert.equal(md().h1('A').para('b').toString(), renderDocument([h1('A'), para('b')]))
  assert.ok(!md().h1('A').para('b').toString().includes('\n\n'))
})
```

- [ ] **Step 5: 实现行内/代码/文档**

```js
const S = (v) => String(v ?? '')
export const text = (x) => S(x)
export const bold = (x) => `**${S(x)}**`
export const italic = (x) => `*${S(x)}*`
export const inlineCode = (x) => (S(x).includes('`') ? `\`\` ${S(x)} \`\`` : `\`${S(x)}\``)
export const link = (label, url) => {
  const l = S(label); const u = S(url)
  if (l.includes(']') || u.includes(')') || /[\r\n]/.test(u)) throw new RenderError('INLINE_LINK', 'link 标签含 ] 或 URL 含 ) / 换行')
  return `[${l}](${u})`
}
export const code = (lang, value) => {
  const v = S(value)
  if (/(^|\n)\s*(`{3,}|~{3,})/.test(v)) throw new RenderError('CODE_FENCE', 'code 内容含围栏行')
  return `\`\`\`${S(lang)}\n${v}\n\`\`\``
}
export const hr = () => '---'
export function renderDocument(blocks) {
  const out = renderBlocks(blocks)
  return out === '' ? '' : out.endsWith('\n') ? out : `${out}\n`
}
export function md() {
  const blocks = []
  const api = { toString: () => renderDocument(blocks) }
  for (const [name, fn] of Object.entries({ h1, h2, h3, para, notes, bullets, ordered, raw, code: (l, v) => ({ kind: 'raw', lines: code(l, v).split('\n') }), hr: () => ({ kind: 'raw', lines: [hr()] }) })) {
    api[name] = (...args) => { blocks.push(fn(...args)); return api }
  }
  api.blank = () => { blocks.push(blank()); return api }
  api.table = (opts) => { blocks.push(raw(tableLines(opts))); return api }
  return api
}
```

> `code`/`hr` 以 `raw` 块接入，避免改 `expand`；`md().code()` 与顶层 `code()` 的字符串必须一致（用同一函数）。

- [ ] **Step 6: 跑测试确认绿**

Run: `node --test tools/docgen/render/view.test.mjs tools/docgen/render/render.test.mjs`
Expected: 全绿，`# fail 0`；5 份 rule 投影无 `DIFF`

---

## Task 2: `md-table` 委托（M1 兼容面）

**Files:**
- Modify: `scripts/lib/md-table.mjs`
- Test: `scripts/md-table.test.mjs`

- [ ] **Step 1: 改测试为 `tableLines`（先红）**

把 `renderTable(headers, rows).trimEnd().split('\n')` 改为 `tableLines({ headers, rows, sep: 'spaced' })`；保留 `splitRow` 互逆断言。

Run: `node --test scripts/md-table.test.mjs`
Expected: FAIL（`tableLines` 未从 md-table 导出/未接）

- [ ] **Step 2: 实现委托**

```js
import { table, toLines, RenderError } from '../../tools/docgen/render/index.mjs'
import { IntakeError } from './intake.mjs'
export function renderTable(headers, rows, { align = [] } = {}) {
  try { return table({ headers, rows, align, sep: 'spaced' }) }
  catch (e) { if (e instanceof RenderError) throw new IntakeError(e.message); throw e }
}
export const tableLines = (opts) => toLines(renderTable(opts.headers, opts.rows, opts))
```

- [ ] **Step 3: 跑测试**

Run: `node --test scripts/md-table.test.mjs`
Expected: 全绿；坏参仍 `IntakeError(exitCode 2)`

---

## Task 3: `rule-cross` 整篇迁移（M3）

**Files:** Modify `scripts/rule-cross.mjs`

- [ ] **Step 1: 先锁现状**

Run: `node scripts/rule-cross.mjs report --out tmp/tc-M3/out`（夹具见 testcase §A.3）
Expected: exit 0；`tmp/tc-M3/out/cross-model-report.md` 存在。复制为 `tmp/tc-M3/out/before.md`。

- [ ] **Step 2: 整篇改 `md()`**

把 `const md = [...]` 改为 `md()` 链：`h1/notes/h2/bullets`；三处表格 `...tableLines({ headers, rows })` 改为 `.table({ headers, rows })`；分歧题列表用 `.bullets(...)`。

- [ ] **Step 3: 结构与字节对比**

Run: `node scripts/rule-cross.mjs report --out tmp/tc-M3/out`；再逐表用 `splitRow` 复算列数。
Expected: 退出 0；除实现允许的块间空行外内容一致；无列数不一致；源码无 `trimEnd().split`

---

## Task 4: `rule-report-index` 整篇迁移（M4）

**Files:** Modify `scripts/rule-report-index.mjs`

- [ ] **Step 1: 改 `md()` + `link()`**

`h1/notes/bullets/h2` 走链式；产物链接改 `link(n, n)`；表格改 `.table({ headers: ['模型','已答','与键一致','一致率'], rows })`；空数据分支 `.bullets(['暂无跨模型数据'])`（`bullets` 自带 `- `，传裸文本）。

- [ ] **Step 2: 验证**

Run: `node scripts/rule-report-index.mjs --dir tmp/tc-M4/out`
Expected: 退出 0；`index.md` 含 `[..](..)`；各表列数一致；源码无 `trimEnd().split`

---

## Task 5: `rule-report` 8 张表迁移（M2）

**Files:** Modify `scripts/rule-report.mjs`

- [ ] **Step 1: 逐表替换**

把 8 处分隔行与数据行拼接（[266](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L266)、[285](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L285)、[300](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L300)、[317](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L317)、[334](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L334)、[794](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L794)、[803](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L803)、[843](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L843)）改成 `...tableLines({ headers, rows })`；含行内代码的单元格用 `{ raw: '\`scs eval rule --file\`' }`。

- [ ] **Step 2: 生成与列数断言**

Run: `node scripts/rule-report.mjs --rule evidence-before-conclusion --root tmp/tc-M2 --out tmp/tc-M2/out`
Expected: 退出 0；每张表列数一致；`scripts/rule-report.mjs` 中 `'|---'` 0 处

---

## Task 6: `rule-questions` 两表迁移（M5）

**Files:** Modify `scripts/rule-questions.mjs`

- [ ] **Step 1: 改两张表**

叶子表 9 列、未决词表 5 列改 `tableLines`；标题/说明改块函数或继续 `out.push` 的纯文本（不得手写表头分隔行）。

- [ ] **Step 2: 验证**

Run: `node --input-type=module -e "import {writeMatrixArtifacts} from './scripts/rule-questions.mjs'; writeMatrixArtifacts('evidence-before-conclusion','tmp/tc-M5')"`
Expected: 退出 0；两表列数 9/5；空未决词时第二表仅表头

---

## Task 7: `renderObservation` 逐字节迁移（M6）

**Files:** Modify `tools/observation-check/checks.mjs`

- [ ] **Step 1: 先锁 golden**

Run: `node --test tools/observation-check/write.test.mjs`
Expected: 全绿（改动前基线）

- [ ] **Step 2: 只换表格行构造**

`lines` 起始改为 `[MD_BANNER, MD_TITLE, '', ...tableLines({ headers: ['编号','结论','依据/理由'], rows: itemRows, sep: 'compact' })]`；open 段先无条件 `lines.push('', MD_OPEN_SECTION, '')`（保持原位置与前导空行），`doc.open` 为空 → `lines.push(MD_NONE)`，非空 → `lines.push(...tableLines({ headers: ['对象','依据','影响','建议'], rows: openRows, sep: 'compact' }))`。**不得保留 `'|---|---…|'` 字面量**（spec §12 D11）。0 数据行时仅表头 + 分隔行，不多空行。覆盖度/结论行保持原样，末尾不加换行。

- [ ] **Step 3: 逐字节回归**

Run: `node --test tools/observation-check/write.test.mjs tools/observation-check/render-check.test.mjs`
Expected: 全绿；`RenderMismatch` 数量不新增

- [ ] **Step 4: 独立 golden（防自指）**

Run: `node --test tools/observation-check/golden.test.mjs`
Expected: exit 0（`golden/observation-r3.expected.md` 按 `checkRendered` 归一化口径相等；spec §12 D9）

---

## Task 8: `ledger.renderTemplate` 逐字节迁移（M7）

**Files:** Modify `tools/docgen/builders/agents/ledger.mjs`

- [ ] **Step 1: 先锁 golden**

Run: `node --test tools/docgen/builders/agents/test/ledger.test.mjs`
Expected: 全绿（改动前基线）

- [ ] **Step 2: 改实现**

`h1/h2/para/notes/bullets` 用 `renderBlocks` 生成；表块用 `raw(tableLines({ headers: t.columns, rows: t.rows, sep: 'compact' }))`。空行映射写死：每个块（h1/h2/para/notes/bullets/表）之后追加一个 `blank()`；`renderTemplate` 末尾仍 `replace(/\n+$/, '') + '\n'`。先按现有 `renderTemplate` 的 push 顺序逐块对照（[ledger.mjs:51-65](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/ledger.mjs#L51-L65)），确认空行位置一致。

- [ ] **Step 3: 逐字节回归**

Run: `node --test tools/docgen/builders/agents/test/ledger.test.mjs`
Expected: 全绿；L-TC-12 通过；3 份 assets 无差异

---

## Task 9: 扫描器与接线（防漏）

**Files:**
- Create: `scripts/check-markdown-generation.mjs`
- Test: `scripts/check-markdown-generation.test.mjs`
- Modify: `scripts/check-all.mjs`

- [ ] **Step 1: 写失败测试**

```js
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scanText } from './check-markdown-generation.mjs'

test('黑名单命中', () => {
  const r = scanText("const x = '|---|'", { file: 'scripts/probe.mjs', allowlist: [] })
  assert.equal(r.ok, false); assert.ok(r.hits.length > 0)
})
test('allowlist 缺理由', () => {
  const r = scanText("const x = '|---|'", { file: 'scripts/x.mjs', allowlist: [{ file: 'scripts/x.mjs' }] })
  assert.equal(r.ok, false)
})
test('allowlist 带理由放行', () => {
  const r = scanText("const x = '|---|'", { file: 'scripts/x.mjs', allowlist: [{ file: 'scripts/x.mjs', reason: '测试' }] })
  assert.equal(r.ok, true)
})
test('范围跳过', () => {
  for (const f of ['tools/x/test/a.mjs', 'docs/a.mjs', 'skills/a.mjs', 'tmp/a.mjs', 'a.test.mjs']) {
    assert.equal(scanText("'|---|'", { file: f, allowlist: [] }).hits.length, 0)
  }
})
```

- [ ] **Step 2: 实现脚本**

- `SCAN_SKIP`：`node_modules/`、`docs/`、`skills/`、`tools/**/test/**`、`fixtures/`、`.git/`、`.superpowers/`、`tmp/`、`*.test.mjs`
- `BLACKLIST`：`/\|---/`、`/\| ---/`、`/trimEnd\(\)\s*\.split\(/`、`` /`#{1,3}\s*\$\{/ ``、`` /`\|\s*\$\{/ ``、`` /`>\s*\$\{/ ``、`` /`-\s*\$\{/ ``
- `ALLOWLIST`：spec §12.1 九项（含 View 实现与扫描器自指两项）；`reason` 非空
- CLI：`--json`、`--root <dir>`；`scanned === 0` → exit 1
- 首行：`markdown-generation ok（N 个文件 / M 条豁免）`

- [ ] **Step 3: 接线**

在 `check-all.mjs` 的 `runCheck` 区追加：

```js
runCheck('markdown-generation', 'check-markdown-generation.mjs', /^markdown-generation ok/)
```

- [ ] **Step 4: 跑扫描器与测试**

Run: `node --test scripts/check-markdown-generation.test.mjs`；`node scripts/check-markdown-generation.mjs`
Expected: 测试全绿；扫描器 exit 0，首行匹配 `markdown-generation ok（N 个文件 / M 条豁免）`

---

## Task 10: 全量回归

- [ ] **Step 1: 逐字节三面**

Run: `node --test tools/docgen/render/render.test.mjs tools/docgen/builders/agents/test/ledger.test.mjs tools/observation-check/write.test.mjs`
Expected: 全绿

- [ ] **Step 2: 全仓检查**

Run: `npm run doc:name`；`npm run check`
Expected: `命名检查通过（docs）`；`markdown-generation ok`；末行 `check 全部通过`

- [ ] **Step 3: 依赖不变**

Run: `git diff -- package.json`；`npm pkg get dependencies devDependencies`
Expected: diff 只允许出现在 `scripts` 段；依赖段前后逐键相等

---

## 验收对照

| AC | 对应 Task | 复跑 |
|---|---|---|
| AC1 扫描器 0 未豁免命中 | Task 9 | `node scripts/check-markdown-generation.mjs` |
| AC2 5 份投影逐字节 | Task 1 | `node --test tools/docgen/render/render.test.mjs` |
| AC3 3 份 ledger assets | Task 8 | `node --test tools/docgen/builders/agents/test/ledger.test.mjs` |
| AC4 observation 逐字节 | Task 7 | `node --test tools/observation-check/write.test.mjs` |
| AC5 四脚本表列数一致 | Task 3–6 | 各脚本生成 + `splitRow` 复算 |
| AC6 `npm run check` 全绿 | Task 9–10 | `npm run check` |
| AC7 依赖不变 | Task 10 | `git diff -- package.json` |
| AC8 无 `trimEnd().split` | Task 1–4、9 | 扫描器 + `md-table.test.mjs` |
| AC9 View 单测 | Task 1 | `node --test tools/docgen/render/view.test.mjs` |
| AC10 豁免带理由 | Task 9 | `--json` 的 `exempted[]` |
