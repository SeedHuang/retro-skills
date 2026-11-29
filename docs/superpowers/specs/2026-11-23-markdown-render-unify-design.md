# Markdown 生成层统一（函数化 View）（spec）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `specTestCaseGate.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 状态：定稿（第 1 轮互审 + 交付审计后修订，见 §12）｜日期：2026-11-23｜需求来源：[Markdown 生成层统一 PRD](file:///d:/Seed/retro-skills/docs/prd/20261123170927-markdown-render-unify/index.md)｜范围：扩展 `tools/docgen/render/index.mjs`；迁移 `scripts/rule-report.mjs`、`scripts/rule-cross.mjs`、`scripts/rule-report-index.mjs`、`scripts/rule-questions.mjs`、`tools/observation-check/checks.mjs`、`tools/docgen/builders/agents/ledger.mjs`；新增 `scripts/check-markdown-generation.mjs`；**不动** 解析/校验侧、静态文档、测试夹具、已归档 `bak_skill/` 与外部仓 `scs`
>
> 修订记录：首版（依据 PRD §1–§10 与本轮二次扫描）；第 1 轮互审后补 §12 D1–D7；第 1 轮交付审计后补 §12.2 与 §12.3 D8–D11。

## 0 术语

| 术语 | 中文解释 |
|---|---|
| 生成侧（A 类） | 代码把数据写进 `.md`，并自行产生 `#`、`|`、`-`、`>`、代码围栏等 Markdown 结构 |
| 解析/校验侧（B 类） | 读取已有 Markdown，做表格切分、围栏掩码、字段校验或改写 |
| 非 Markdown（C 类） | JSON 字符串里的竖线、正则、测试夹具、静态文档、人工维护模板正文 |
| 已结构化（D 类） | 已调用 `renderBlocks` 的投影代码，只享受扩展、不改调用面 |
| View 层 | `tools/docgen/render/index.mjs` 提供的块/行内/表格/文档序列化函数集合 |
| 紧凑分隔行 | `|---|`（无空格），现有 8 处 `rule-report` 表格、`ledger`、`observation` 均用此形态 |
| 宽松分隔行 | `| --- |`（有空格），`scripts/lib/md-table.mjs` 当前输出此形态 |
| 逐字节敏感面 | 产物被测试或归档按全文逐字节锁定的位置：5 份 rule 投影、3 份 ledger assets、`renderObservation` 输出 |
| 黑名单模式 | 扫描器里“命中即失败”的拼接特征正则 |
| allowlist | 扫描器的显式豁免清单，每项必须带理由 |

## 1 背景与目标

### 1.1 现状（可核）

| 事实 | 依据锚（原文子串） |
|---|---|
| 已有共享块渲染器，提供 8 种块与 `renderBlocks` | [index.mjs:5](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L5)「`export const h1 = (text) => ({ kind: 'h1', text: s(text) })`」；[index.mjs:32](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L32)「`export function renderBlocks(blocks) {`」 |
| `renderBlocks` 不自动加尾换行 | [index.mjs:31](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L31)「`/** 按行展开后以 \n 连接；不自动加尾换行 */`」；测试 [render.test.mjs:18](file:///d:/Seed/retro-skills/tools/docgen/render/render.test.mjs#L18)「`test('renderBlocks 不自动加尾换行'`」 |
| 5 份 rule 投影逐字节锁定 | [render.test.mjs:28](file:///d:/Seed/retro-skills/tools/docgen/render/render.test.mjs#L28)「`test('5 份 rule 投影逐字节相等'`」；调用方 [render.mjs:30](file:///d:/Seed/retro-skills/tools/docgen/infra/render.mjs#L30)「`const text = renderBlocks(blocks)`」 |
| 已有表格渲染器，但只覆盖表格 | [md-table.mjs:14](file:///d:/Seed/retro-skills/scripts/lib/md-table.mjs#L14)「`export function renderTable(headers, rows, { align = [] } = {}) {`」 |
| 单元格转义与切分已有单源 | [markdown-rows.mjs:15](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L15)「`export function splitRow(line) {`」；[markdown-rows.mjs:56](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L56)「`export function escapeCell(v) {`」 |
| `rule-report` 有 8 处手写分隔行 | [rule-report.mjs:266](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L266)、[rule-report.mjs:285](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L285)、[rule-report.mjs:300](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L300)、[rule-report.mjs:317](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L317)、[rule-report.mjs:334](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L334)、[rule-report.mjs:794](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L794)、[rule-report.mjs:803](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L803)、[rule-report.mjs:843](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L843)（均为 `'|---…|'`） |
| `rule-cross` 标题/引用/列表仍手拼，且反复切行 | [rule-cross.mjs:160](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L160)「`const md = [`」；[rule-cross.mjs:168](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L168)「`...renderTable([...], perModel).trimEnd().split('\n')`」；[rule-cross.mjs:195](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L195)「`].join('\n')`」 |
| `rule-report-index` 同型 | [rule-report-index.mjs:48](file:///d:/Seed/retro-skills/scripts/rule-report-index.mjs#L48)「`const md = [`」；[rule-report-index.mjs:61](file:///d:/Seed/retro-skills/scripts/rule-report-index.mjs#L61)「`...renderTable(...).trimEnd().split('\n')`」 |
| `rule-questions` 两处表头 + 分隔行 | [rule-questions.mjs:95](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L95)「`out.push('| # | 叶子 | 域 | 判据 | 路径 | 手工 | 来源 | 题号 | 覆盖 |')`」；[rule-questions.mjs:96](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L96)「`out.push('|---|---|---|---|---|---|---|---|---|')`」；[rule-questions.mjs:108](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L108)「`out.push('| 词 | 状态 | 追问原文 | 处置 | 影响域 |')`」；[rule-questions.mjs:109](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L109)「`out.push('|---|---|---|---|---|')`」 |
| 观察产物由手拼表格 + 手拼结论组成 | [checks.mjs:158](file:///d:/Seed/retro-skills/tools/observation-check/checks.mjs#L158)「`export function renderObservation(doc) {`」；[checks.mjs:159](file:///d:/Seed/retro-skills/tools/observation-check/checks.mjs#L159)「`const lines = [MD_BANNER, MD_TITLE, '', MD_ITEMS_HEADER, '|---|---|---|']`」；[checks.mjs:185](file:///d:/Seed/retro-skills/tools/observation-check/checks.mjs#L185)「`return lines.join('\n')`」 |
| 观察产物与存档 `.md` 逐字节比对 | [write.test.mjs:31](file:///d:/Seed/retro-skills/tools/observation-check/write.test.mjs#L31)「`assert.equal(readFileSync(p.mdPath, 'utf8'), renderObservation(doc()))`」；[write.test.mjs:89](file:///d:/Seed/retro-skills/tools/observation-check/write.test.mjs#L89)「`test('联动：写完手改 md → 读时校验报 RenderMismatch'`」 |
| 账本模板手拼，产物 3 份 assets 逐字节锁定 | [ledger.mjs:46](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/ledger.mjs#L46)「`export function renderTemplate(tpl) {`」；[ledger.mjs:63](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/ledger.mjs#L63)「`out.push(\`\|${t.columns.map(() => '---').join('\|')}\|\`)`」；[ledger.test.mjs:90](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/test/ledger.test.mjs#L90)「`test('L-TC-12 真实数据与磁盘逐字节一致（生成物漂移即红）'`」 |
| 账本产物落点 | [ledger.mjs:11](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/ledger.mjs#L11)「`export const OUT = path.join(ROOT, 'skills', 'parliament-ledger', 'assets')`」 |
| 试点脚本三份 md 手拼（诊断用） | [run-pilot.mjs:101](file:///d:/Seed/retro-skills/tools/review-ledger/scripts/run-pilot.mjs#L101)「`writeFileSync(join(OUT, 'baseline.md'), \`# 试点基线（T7）`」；[run-pilot.mjs:134](file:///d:/Seed/retro-skills/tools/review-ledger/scripts/run-pilot.mjs#L134)「`'\|---\|---\|'`」 |
| 扫描器可挂在 `npm run check` 的既有 `runCheck` 出口 | [package.json:5](file:///d:/Seed/retro-skills/package.json#L5)「`"check": "node scripts/check-all.mjs"`」；[check-all.mjs:612](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L612)「`const runCheck = (label, script, okRe) => {`」 |

### 1.2 二次扫描新发现（PRD 未列，本 spec 补登记）

| ID | 位置 | 现状 | 处置 |
|---|---|---|---|
| M12 | `tools/docgen/models/agents/render/sections.mjs:192`、`:204` | agent 角色卡分段渲染器手写表头/分隔行（[sections.mjs:192](file:///d:/Seed/retro-skills/tools/docgen/models/agents/render/sections.mjs#L192)「`const out = ['## 本席清单'`…（手写表头与分隔行）」） | **P2 豁免**：输出被 `npm run agents:baseline:check` 按 baseline 逐字节锁定；迁移会改分隔行字节 → 需同批更新 baseline，超出本 spec。登记 allowlist 并写理由 |
| M13 | `tools/observation-check/render.mjs:103-129` | S2 遗留席位 README 渲染副本，手写两张表（[render.mjs:116](file:///d:/Seed/retro-skills/tools/observation-check/render.mjs#L116)「`'|---|---|---|---|---|'`」） | **P2 豁免**：与 `components/renderReadme.mjs` 是历史副本，被 S2 既有测试覆盖；删除/迁移属 S2 修订，不在本单 |

> 判据：`grep -n "\|---" --include=*.mjs` 在 `scripts/`、`tools/` 下命中且属生成侧、且不在 PRD M1–M11 内的文件，仅上述两处。

### 1.3 目标

1. **G1 单一序列化入口**：生成侧块级/行内/表格结构只由 View 层函数产出，调用点不再手写前缀。
2. **G2 增量扩展**：扩展 `tools/docgen/render/index.mjs`，不新建模块、不引第三方序列化库。
3. **G3 逐字节不回退**：5 份 rule 投影、3 份 ledger assets、`renderObservation` 输出在迁移后逐字节不变。
4. **G4 切换行单源**：`toLines` / `renderTableLines` 统一“渲染结果 → 行数组”，调用点不再 `trimEnd().split('\n')`。
5. **G5 防漏可机检**：新增扫描器，黑名单 0 命中；豁免必须带理由。

### 1.4 非目标

1. 不改解析/校验侧：`splitRow`、`fenceMask`、`check-*`、`review-ledger` 的 parse/verify/query/fill。
2. 不改静态文档、测试夹具、`skills/**/assets` 中人工维护正文。
3. 不改报告数据口径、字段含义与文件名。
4. 不迁移 `bak_skill/**`、`.superpowers/**`、外部仓 `D:\Seed\skill-common-script`。
5. 不为 `md()` 增加自动空行推断；空行仍由调用点用 `blank()` 显式表达（保证迁移逐字节可对齐）。

## 2 View 层契约

### 2.1 文件与导出

唯一实现文件：`tools/docgen/render/index.mjs`。新增导出如下；既有 8 个块函数与 `renderBlocks` 签名与行为**不变**。

| 分类 | 导出 | 签名 | 说明 |
|---|---|---|---|
| 块（既有） | `h1/h2/h3/para/notes/bullets/ordered/blank/raw` | 不变 | 行为不变 |
| 块（新增） | `code` | `code(lang, value)` | 产出 `` ```lang\n<value>\n``` `` 单块；`value` 内若含围栏行直接抛错 |
| 块（新增） | `hr` | `hr()` | 产出 `---` |
| 表格 | `table` | `table({ headers, rows, align, sep })` | 返回字符串（末尾单换行），复用 `escapeCell` |
| 表格 | `tableLines` | `tableLines({ headers, rows, align, sep })` | 返回行数组，等价 `toLines(table(...))` |
| 表格（兼容名） | `renderTableLines` | `renderTableLines(headers, rows, opts)` | `tableLines` 的位置参数包装，供 PRD 指定调用点使用 |
| 行内 | `text/bold/italic/inlineCode/link` | `bold(x)`、`link(label, url)` 等 | 返回字符串；只做必要转义 |
| 文档 | `renderDocument` | `renderDocument(blocks)` | `renderBlocks(blocks)` + 保证末尾恰一个 `\n` |
| 文档 | `md` | `md()` → 链式对象 | `.h1().table().toString()`；`toString()` 等价 `renderDocument` |
| 切行 | `toLines` | `toLines(text)` | CRLF→LF、`trimEnd()`、空串→`[]` |
| 错误 | `RenderError` | `class RenderError extends Error` | 携带 `code`；不依赖 `scripts/lib/intake.mjs` |

### 2.2 `table` 语义

```js
table({
  headers: ['模型', '状态'],
  rows: [['M1', 'pass']],
  align: ['left', 'default'],   // 可选，长度可短于 headers
  sep: 'compact',              // 'compact' | 'spaced'，缺省 'compact'
})
```

1. `headers` 必须是非空数组；`rows` 每行列数必须等于 `headers.length`，否则抛 `RenderError('TABLE_WIDTH …')`。
2. `sep='compact'` → 分隔行 `|---|`；`sep='spaced'` → `| --- |`。**表头与数据行始终为 `| x | y |`（两侧带空格）；`sep` 只影响分隔行。** **缺省 `compact`**：与仓内 8 处 `rule-report` 表格、`ledger`、`observation` 的现有字节一致，迁移默认零字节漂移。
3. `align` 取值 `left|center|right|default`；`compact` 下对应 `:---` / `:---:` / `---:` / `---`。
4. 单元格：`string`/`number` 走 `escapeCell`；`{ raw: '...' }` 原样输出（仅用于“行内语法已由组件拼好”的场景）；其他类型按 `String()` 后转义。
5. 表格末尾单换行（与 `md-table.renderTable` 一致）。

### 2.3 `toLines` / `tableLines` 语义

- `toLines('')` → `[]`；`toLines('a\nb\n')` → `['a','b']`；`toLines('a\r\nb')` → `['a','b']`。
- `tableLines(opts)` = `toLines(table(opts))`；`renderTableLines(headers, rows, opts)` = `tableLines({ headers, rows, ...opts })`。
- 约定：**生成侧与测试侧**把表格拼进文档数组时只允许 `...tableLines(...)` 或 `...renderTableLines(...)`，不得再写 `renderTable(...).trimEnd().split('\n')`。

### 2.4 `md()` 链

- `.h1/.h2/.h3/.para/.notes/.bullets/.ordered/.raw/.code/.hr/.blank/.table` 每个方法推入一个块并返回 `this`。
- `toString()` 按 `renderDocument` 输出：块间以 `\n` 连接、末尾恰一个 `\n`。
- **不自动插入空行**：需要空行处显式 `.blank()`；这是逐字节迁移的前提。
- 行内函数可直接调用：`.para(\`生成：${bold(at)}\`)`。

### 2.5 与 `scripts/lib/md-table.mjs` 的关系

- `md-table.renderTable` 改为委托 `table({ ..., sep: 'spaced' })`（保持其现有宽松分隔行与测试字节），并捕获 `RenderError` 重抛 `IntakeError`，维持 `exitCode === 2` 约定（[md-table.test.mjs:28](file:///d:/Seed/retro-skills/scripts/md-table.test.mjs#L28)「`assert.throws(() => renderTable(['a', 'b'], [['1']]), (e) => e instanceof IntakeError && e.exitCode === 2)`」）。
- `IntakeError` 仍在 `scripts/` 侧；`tools/` 不得反向依赖 `scripts/`。

## 3 判定口径：什么算“要改的 Markdown 生成”

| 类别 | 判据 | 处置 |
|---|---|---|
| A 生成侧 | 把数据/事实写进 `.md`，自行产生结构前缀 | 迁 View 组件 |
| B 解析/校验侧 | 读取既有 Markdown 做切分/掩码/校验/改写 | 不改 |
| C 非 Markdown | JSON 内竖线、正则、夹具、静态文档、人工模板 | 不改 |
| D 已结构化 | 已调用 `renderBlocks` 的投影 | 不改调用面 |

误判样例（扫描器必须允许）：

- `markdown-rows.mjs` 的 `splitRow` 含 `'|'` 分支 —— 切分器；
- `*.test.mjs` 里的 `'|---|'` —— 夹具；
- `rule-report.mjs` 里用于判定的正则/前缀匹配 —— 不是标签。

## 4 修复清单

> 行号为撰写时定位；实施以“文件 + 函数/常量名”为准。

| ID | 位置 | 现有构造 | 动作 | 优先级 |
|---|---|---|---|---|
| M1 | `tools/docgen/render/index.mjs` | 仅块级 | 新增 §2.1 全部导出；`renderBlocks` 行为不变 | P0 |
| M2 | `scripts/rule-report.mjs` 8 张表 | 手写表头/分隔行 | 改 `table`/`renderTableLines`；标题/列表改块函数或 `md()` | P0 |
| M3 | `scripts/rule-cross.mjs:160-195` | 标题/引用/列表/表格混拼 | 整篇改 `md()`；表格改 `table`，删 `trimEnd().split` | P0 |
| M4 | `scripts/rule-report-index.mjs:48-71` | 标题/引用/链接列表/表格 | 整篇改 `md()`；链接用 `link()` | P0 |
| M5 | `scripts/rule-questions.mjs:95-112` | 两处表头 + 分隔行 + 逐行拼接 | 表头/行改 `table`；标题/说明改块函数 | P1 |
| M6 | `tools/observation-check/checks.mjs:158-186` | 两张表 + 覆盖度/结论手拼 | 表格改 `table({ sep:'compact' })`；**输出逐字节不变** | P1 |
| M7 | `tools/docgen/builders/agents/ledger.mjs:46-68` | `renderTemplate` 手拼 h1/h2/para/notes/bullets/table | 改 `renderBlocks` + `table({ sep:'compact' })`；3 份 assets 逐字节不变 | P1 |
| M8 | `tools/review-ledger/scripts/run-pilot.mjs:101-150` | 试点三份 md 手拼 | **P2 豁免**：诊断脚本、产物为一次性研究记录；登记 allowlist | P2 |
| M9 | `bak_skill/rule-inspector/scripts/gen-rule-checklist.mjs:97-135` | 检查清单表格 | 归档件，默认不改；取回运行时纳入 P1 | 归档 |
| M10 | `bak_skill/managing-lessons-store/scripts/lessons.mjs:756,840-842` | 台账表头/行拼接 | 归档件，默认不改 | 归档 |
| M11 | `bak_skill/review-loop/scripts/review-init.mjs:52,199` | 会话文件/忽略块文本 | 归档件，默认不改 | 归档 |
| M12 | `tools/docgen/models/agents/render/sections.mjs:192,204` | agent 卡分段表格 | **P2 豁免**：baseline 逐字节锁定；迁移需同批更新 baseline | P2 |
| M13 | `tools/observation-check/render.mjs:103-129` | S2 遗留 README 渲染副本 | **P2 豁免**：历史副本，删除属 S2 修订 | P2 |

### 4.1 逐字节敏感面的迁移方式

| 面 | 锁定断言 | 允许的改动面 |
|---|---|---|
| 5 份 rule 投影 | [render.test.mjs:28-32](file:///d:/Seed/retro-skills/tools/docgen/render/render.test.mjs#L28-L32) | 只扩展导出；`renderBlocks`/`expand` 对既有 kind 的输出不得变 |
| 3 份 ledger assets | [ledger.test.mjs:90-96](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/test/ledger.test.mjs#L90-L96) | `renderTemplate` 结构可重写，但最终字符串必须与现有 assets 逐字节相等；表格用 `sep:'compact'`，分隔行仍为 `|---|---|` |
| `renderObservation` | [write.test.mjs:31](file:///d:/Seed/retro-skills/tools/observation-check/write.test.mjs#L31) | 只把两张表的行构造换成 `tableLines({ sep:'compact' })`；`MD_BANNER`/`MD_TITLE`/覆盖度/结论行保持原样；末尾不加换行；独立 golden 用 `golden.test.mjs` 的 `observation-r3.expected.md`（§12 D9） |

## 5 迁移状态与门禁

| 状态 | 判据 | 下一状态 |
|---|---|---|
| `unmigrated` | A 类文件仍命中黑名单 | 迁移 → `migrating` |
| `migrating` | 新代码已接组件，旧字面量未清 | 跑 `npm run check` |
| `guarded` | 扫描器该文件 0 命中 + 逐字节测试绿 | 完成 |
| `exempt` | 在 allowlist 且带理由 | 完成（不改） |

门禁顺序（每步失败即停）：

1. `node --test tools/docgen/render/render.test.mjs`（AC2）
2. `node --test tools/docgen/builders/agents/test/ledger.test.mjs`（AC3）
3. `node --test tools/observation-check/write.test.mjs`（AC4）
4. `node scripts/check-markdown-generation.mjs`（AC1）
5. `npm run check`（AC6）

## 6 扫描器契约

新增 `scripts/check-markdown-generation.mjs`：

```bash
node scripts/check-markdown-generation.mjs          # 人读输出；命中 exit 1
node scripts/check-markdown-generation.mjs --json   # { ok, scanned, hits:[{file,line,rule}], exempted }
```

1. **范围**：仓库内 `*.mjs`；跳过 `node_modules/`、`docs/`、`skills/`、`tools/**/test/**`、`fixtures/`、`.git/`、`.superpowers/`、`tmp/`、`*.test.mjs`；`bak_skill/` 不整体跳过，按文件进 allowlist（与 PRD §5.2 一致，理由见 §12.1）。
2. **黑名单**（A 类文件里命中即失败）：
   - `'|---'` / `'| ---'` 字面量；
   - `` `# ${ `` / `` `## ${ `` / `` `### ${ `` / `` `| ${ `` / `` `> ${ `` / `` `- ${ `` 拼接；
   - `trimEnd().split('\n')` / `trimEnd().split('\\n')`。
3. **allowlist**（文件级 / 行级 → 理由，缺理由即失败）：文件级只登记 §12.1；§3 的误判样例只是判据说明，不自动豁免；A 类迁移文件（如 `rule-report.mjs`）不得整文件豁免，必要时按行级 `{ file, line, rule, reason }` 豁免。
4. **退出码**：0 = 无未豁免命中；1 = 有命中或 allowlist 项缺理由；2 = 入参错误（未知参数）。
5. **接线**：在 [check-all.mjs:631-636](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L631-L636) 的 `runCheck` 区追加一行 `runCheck('markdown-generation', 'check-markdown-generation.mjs', /^markdown-generation ok/)`，脚本首行固定为 `markdown-generation ok（N 个文件 / M 条豁免）`。

> 先以 `--json` 在实现分支跑一轮人工核对命中，再转 fail；不允许“先放宽正则让它变绿”。

## 7 失败面与边界

| 情况 | 期望 |
|---|---|
| `table` 列数不一致 | 抛 `RenderError`（`code: 'TABLE_WIDTH'`），消息含第几行、实际列数与表头列数 |
| `headers` 为空 / 非数组 | 抛 `RenderError`（`code: 'TABLE_HEADERS'`） |
| `align` 取值非法 | 抛 `RenderError`（`code: 'TABLE_ALIGN'`） |
| 单元格为对象但无 `raw` 键 | 按 `String(obj)` 转义，不静默丢弃 |
| `code()` 的 value 含 ```` ``` ```` 行 | 抛 `RenderError`（`code: 'CODE_FENCE'`）；不做自动改写 |
| `toLines(null)` | 返回 `[]`（与 `s(v)` 的 null 归一一致） |
| `md()` 未调用任何方法 | `toString()` 返回 `''`（不是 `'\n'`） |
| 逐字节面因组件改动漂移 | 对应测试红即停，禁止改测试放宽 |
| 扫描器误报 | 只允许“加带理由的 allowlist 项”，不允许删规则或缩范围 |
| 扫描器自身扫不到文件 | `scanned === 0` 时 exit 1（失能守卫，与 `check-all` 的零匹配判红同口径） |
| `md-table.renderTable` 传坏参 | 仍抛 `IntakeError`、`exitCode === 2`（包装层转换） |

## 8 可观察的验收判据

| 编号 | 判据 | 验证方式 |
|---|---|---|
| AC1 | A 类文件不再出现手写表头/分隔行/标题前缀；扫描器未豁免命中 0 | `node scripts/check-markdown-generation.mjs` exit 0，`hits.length === 0` |
| AC2 | 5 份 rule 投影逐字节不变 | `node --test tools/docgen/render/render.test.mjs`，`DIFF` 0 次 |
| AC3 | 3 份 ledger assets 逐字节不变 | `node --test tools/docgen/builders/agents/test/ledger.test.mjs`，L-TC-12 绿 |
| AC4 | `renderObservation` 输出与现有 `.md` 逐字节一致，`RenderMismatch` 不新增 | `node --test tools/observation-check/write.test.mjs` + `node --test tools/observation-check/golden.test.mjs` |
| AC5 | `rule-report` / `rule-cross` / `rule-report-index` / `rule-questions` 生成物每张表列数一致 | 新增断言：按 `splitRow` 复算每块表格列数 = 表头列数 |
| AC6 | `npm run check` 全绿（含新扫描器段） | `npm run check` exit 0，输出含 `markdown-generation ok` |
| AC7 | 不新增运行时依赖：`dependencies`/`devDependencies` 逐键不变 | `git diff -- package.json` 的差异只允许出现在 `scripts` 段；依赖段用 `npm pkg get` 前后比对 |
| AC8 | 生成侧与测试侧不再手写 `trimEnd().split('\n')` | 扫描器黑名单该模式 0 命中；`scripts/md-table.test.mjs` 改用 `tableLines` |
| AC9 | View 层单测覆盖：块/行内/表格转义/列数守卫/对齐/切行/文档尾换行（依据 PRD §9-1） | 新增 `tools/docgen/render/view.test.mjs`（或并入 `render.test.mjs`），断言逐条可读 |
| AC10 | allowlist 九项（含生成器本体与自指）均有理由且可被扫描器读出（依据 PRD §6-2） | `--json` 的 `exempted[]` 每项含 `file` 与 `reason` 非空 |

## 9 依赖与风险

| 编号 | 风险 | 处置 |
|---|---|---|
| R1 | 现有手拼里混有行内 Markdown（反引号、链接、加粗），整表 `escapeCell` 会转义掉语法 | `{ raw }` 单元格 + 行内组件；迁移逐处判定，不一刀切 |
| R2 | 分隔行风格漂移（`\|---\|` ↔ `\| --- \|`） | `sep` 缺省 `compact`；`md-table` 显式 `spaced`；逐字节面用 `compact` |
| R3 | 改动被归档观察件引用的文件会移动行号 | 禁止手改 `docs/superpowers/reviews/**/observation-*.md/json`；必要时走 writer 重新归档 |
| R4 | M12 迁移会改 agent baseline 字节 | 本单不迁；登记 allowlist 并写理由，baseline 更新单独立项 |
| R5 | 扫描器正则过宽把注释/正则误判 | 先 `--json` 人工核对一轮；只扫 A 类路径；豁免带理由 |
| R6 | `md-table` 委托后错误类型变化影响调用方 | 包装层捕获 `RenderError` 重抛 `IntakeError`；`md-table.test.mjs` 现有断言保持不变 |

## 10 显式假设

| 编号 | 假设 | 来源 |
|---|---|---|
| A1 | `sep` 缺省取 `compact`，是“最小字节漂移”的选择 | 8 处 `rule-report`、`ledger`、`observation` 均 `\|---\|`；只有 `md-table` 是宽松形态 |
| A2 | 先扩展现有 `render/index.mjs`，不新建 `lib/md-view` | PRD §2 非目标 3；`renderBlocks` 已被 rule 投影复用 |
| A3 | `md()` 不自动插空行 | 现有文档数组显式写 `''`；自动插空会与 `raw` 的多行内容冲突 |
| A4 | `tools/` 不 import `scripts/lib/intake.mjs` | 目录分层既有约定；View 层只抛 `RenderError` |
| A5 | 扫描器接在 `check-all.mjs` 的 `runCheck` 区，不新建 `npm` 子命令（可加别名） | 与既有 6 段 `runCheck` 同形接入 |
| A6 | M8 试点脚本登记 P2 豁免，不迁 | 产物是一次性研究记录（`docs/reports/research/2026-11-13-ledger-script-fill-pilot/`） |
| A7 | M12/M13 登记 P2 豁免，不迁 | baseline 锁定 / S2 历史副本，迁移需另立单 |
| A8 | testcase 用 `<主题>-design-testcase.md`，不用裸 `testcase.md` | `npm run doc:name` 要求日期前缀；与既有 spec 对同目录命名一致 |
| A9 | AC7 允许 `package.json` 的 `scripts` 段新增别名，但依赖段不变 | PRD AC7 只约束“新增运行时依赖” |

## 11 依据锚汇总

| 主题 | 锚 |
|---|---|
| 既有块渲染器 | [index.mjs:5](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L5)、[index.mjs:32](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L32) |
| 投影逐字节 | [render.test.mjs:28](file:///d:/Seed/retro-skills/tools/docgen/render/render.test.mjs#L28)、[render.mjs:30](file:///d:/Seed/retro-skills/tools/docgen/infra/render.mjs#L30) |
| 表格单源 | [md-table.mjs:14](file:///d:/Seed/retro-skills/scripts/lib/md-table.mjs#L14)、[markdown-rows.mjs:15](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L15)、[markdown-rows.mjs:56](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L56) |
| 8 处手写分隔行 | [rule-report.mjs:266](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L266)、[rule-report.mjs:285](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L285)、[rule-report.mjs:300](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L300)、[rule-report.mjs:317](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L317)、[rule-report.mjs:334](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L334)、[rule-report.mjs:794](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L794)、[rule-report.mjs:803](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L803)、[rule-report.mjs:843](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L843) |
| 反复切行 | [rule-cross.mjs:168](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L168)、[rule-report-index.mjs:61](file:///d:/Seed/retro-skills/scripts/rule-report-index.mjs#L61)、[md-table.test.mjs:20](file:///d:/Seed/retro-skills/scripts/md-table.test.mjs#L20) |
| 观察产物锁字节 | [checks.mjs:158](file:///d:/Seed/retro-skills/tools/observation-check/checks.mjs#L158)、[write.test.mjs:31](file:///d:/Seed/retro-skills/tools/observation-check/write.test.mjs#L31) |
| 账本锁字节 | [ledger.mjs:46](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/ledger.mjs#L46)、[ledger.test.mjs:90](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/test/ledger.test.mjs#L90) |
| 断言接线 | [package.json:5](file:///d:/Seed/retro-skills/package.json#L5)、[check-all.mjs:612](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L612) |
| 二次扫描新发现 | [sections.mjs:192](file:///d:/Seed/retro-skills/tools/docgen/models/agents/render/sections.mjs#L192)、[render.mjs:116](file:///d:/Seed/retro-skills/tools/observation-check/render.mjs#L116) |

## 12 互审裁定（第 1 轮，2026-11-23）

> 本节为对 §2–§7 的补充与澄清；与原条文冲突时以本节为准。本节追加在文末，不改动前文行号。

| 编号 | 争点 | 裁定 |
|---|---|---|
| D1 | `renderDocument([])` 与 `md().toString()` 空文档期望冲突 | 两者都返回 `''`：空块数组不产生 `'\n'`。`renderDocument` 只在有内容时保证末尾恰一个 `\n` |
| D2 | 行内函数逐字形态未冻结 | `text(x)=String(x)`；`bold(x)='**'+String(x)+'**'`；`italic(x)='*'+String(x)+'*'`；`inlineCode(x)`：不含反引号→单反引号包裹，含反引号→双反引号包裹且首尾各补一个空格；`link(label,url)='[label](url)'`，label 含 `]` 或 url 含 `)`/换行 → `RenderError('INLINE_LINK')`。行内函数不对 `|`、`*`、`_` 做二次转义 |
| D3 | 扫描器不可单测 | 导出 `scanText(text, { file, allowlist })` 与 `scanFiles({ root, allowlist })`；CLI 支持 `--root <dir>`；`allowlist` 缺省由脚本内置表加载，测试可注入。`scanned === 0` 一律 exit 1（无放行开关） |
| D4 | `{raw}` 单元格含裸 `\|` 会破坏列数 | `table` 渲染每行后按 `splitRow` 复算列数，≠ 表头列数 → `RenderError('TABLE_RAW_PIPE')`。`raw` 内容仍原样输出，守卫只负责挡住破表 |
| D5 | M7 的 `table` 结果如何接 `renderBlocks` | `tableLines(...)` → `raw(lines)` 作为块接入；不新增 `table` 块类型，`expand` 不变 |
| D6 | `bak_skill/` 与 allowlist 的口径 | 扫描范围**不整体跳过** `bak_skill/`；M9–M11 按文件进 allowlist，理由见 §12.1（与 PRD §5.2 一致） |
| D7 | `link` 遇到会使语法提前闭合的字符 | 抛错而不是自动转义：静默改写会把调用方的排版意图改掉；抛错能在生成阶段暴露 |

### 12.1 allowlist 初始表（必须逐字落进脚本，缺 `reason` 即失败）

| file | reason |
|---|---|
| `tools/review-ledger/scripts/run-pilot.mjs` | 诊断脚本；产物是一次性研究记录（M8） |
| `tools/docgen/render/index.mjs` | View 层唯一实现；分隔行与表格语法在此产生（生成器本体） |
| `scripts/check-markdown-generation.mjs` | 扫描器自身；黑名单模式以字符串形式存在（自指） |
| `tools/docgen/models/agents/render/sections.mjs` | agent 卡输出受 baseline 逐字节锁定；迁移需同批更新 baseline（M12） |
| `tools/observation-check/render.mjs` | S2 遗留席位 README 渲染副本；删除/迁移属 S2 修订（M13） |
| `tools/docgen/builders/agents/components/specTestCaseGate.mjs` | 不同域模板数据渲染，待单独评估（PRD §5.2） |
| `bak_skill/rule-inspector/scripts/gen-rule-checklist.mjs` | 已归档复盘套件；取回运行时再迁（M9） |
| `bak_skill/managing-lessons-store/scripts/lessons.mjs` | 已归档复盘套件（M10） |
| `bak_skill/review-loop/scripts/review-init.mjs` | 已归档复盘套件（M11） |

> `markdown-rows.mjs`、`check-*`、`doc-rename`、`doc-migrate` 属 B 类解析/校验侧，已在 §4/§3 判定不改；若黑名单仍命中，按“加带理由 allowlist 项”处置，理由写“解析/校验侧，非生成器”。

### 12.2 §7 补遗（与本表同效力）

| 情况 | 期望 |
|---|---|
| `link` 标签含 `]` 或 URL 含 `)`/换行 | 抛 `RenderError('INLINE_LINK')`，不静默转义 |
| `{raw}` 单元格含裸竖线导致列数变化 | 抛 `RenderError('TABLE_RAW_PIPE')` |

### 12.3 审计后补充裁定（第 1 轮交付审计）

| 编号 | 争点 | 裁定 |
|---|---|---|
| D8 | 表头/数据行与分隔行的格式 | 表头与数据行恒为 `| x | y |`；`sep` 只控制分隔行（compact `|---|`、spaced `| --- |`）。plan 的实现必须拆成 `rowLine()` 与 `sepLine()`，不得用同一个 `line()` 同时生成两者 |
| D9 | M6 的逐字节 golden 是自指 | 独立 golden 用既有 [golden.test.mjs](file:///d:/Seed/retro-skills/tools/observation-check/golden.test.mjs)（人工确认的 `golden/observation-r3.expected.md`），按 `checkRendered` 的归一化口径比较（与该测试同口径，不另立 `===`）；该断言与 `write.test.mjs:31` 的自指断言并存 |
| D10 | `md-table.tableLines` 的实现 | 必须 `toLines(renderTable(...))`，不得在 `md-table.mjs` 内再写 `trimEnd().split`；该文件不进 allowlist |
| D11 | M6 迁移后的分隔行来源 | `checks.mjs` 不得保留 `'|---'` 字面量；表头与分隔行由 `tableLines({ sep:'compact' })` 产出（与现有字节一致）；open 段先无条件 `'', MD_OPEN_SECTION, ''`，`doc.open` 为空仍走 `MD_NONE`；因此 `checks.mjs` 不进 allowlist |
