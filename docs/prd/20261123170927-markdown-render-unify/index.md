# Markdown 生成层统一（函数化 View）PRD

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `specTestCaseGate.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 状态：草案（待评审）｜日期：2026-11-23｜范围：`tools/docgen/render/`、`tools/docgen/builders/agents/ledger.mjs`、`tools/observation-check/checks.mjs`、`scripts/rule-report.mjs`、`scripts/rule-cross.mjs`、`scripts/rule-report-index.mjs`、`scripts/rule-questions.mjs`；**不动** 解析/校验侧与静态文档

## 1 背景与问题

仓里已经有一层共享块渲染器 [render/index.mjs](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs)，提供 `h1/h2/h3/para/notes/bullets/ordered/blank/raw` 与 `renderBlocks`，被 rule/agent 投影复用，并有“5 份 rule 投影逐字节相等”的测试（[render.test.mjs:28-32](file:///d:/Seed/retro-skills/tools/docgen/render/render.test.mjs#L28-L32)）。

但报告类产物仍在手工拼 Markdown：

- `scripts/rule-report.mjs` 有 8 组表格与大量标题/列表，分隔行写成字面量 `'|---|---|'`（如 [rule-report.mjs:266](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L266)）。
- `rule-cross` / `rule-report-index` 的表格已接 `renderTable`，但标题、引用、列表仍是模板字符串（[rule-cross.mjs:161-193](file:///d:/Seed/retro-skills/scripts/rule-cross.mjs#L161-L193)）。
- `rule-questions` 的矩阵与未决词表仍手写表头与分隔行（[rule-questions.mjs:95-96](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L95-L96)、[rule-questions.mjs:108-109](file:///d:/Seed/retro-skills/scripts/rule-questions.mjs#L108-L109)）。
- 观察产物由 `renderObservation` 手拼两张表（[checks.mjs:158-176](file:///d:/Seed/retro-skills/tools/observation-check/checks.mjs#L158-L176)），并与存储的 `.md` 做逐字比对。
- 议会模板由 `renderTemplate` 手拼（[ledger.mjs:46-66](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/ledger.mjs#L46-L66)），产物是三份 `assets/*.md`。

后果不是“不好看”，而是同类毛刺：多余/缺失列、竖线未转义、分隔行风格漂移、标题与正文拼接口径不一。已发生过的实例：`delivery-audit.md` 表头 5 列而某行 8 列；执行者要素文件多写一行 `conclusion:` 被白名单拒收。

## 2 目标与非目标

**目标**

1. 全仓 Markdown **生成侧**只有一个序列化入口；所有块级/行内构造走函数，不再手写 `#`、`|`、`-` 前缀。
2. 复用并扩展现有 `tools/docgen/render/index.mjs`，保持既有 5 份 rule 投影与 3 份 ledger 资产逐字节不变。
3. 给出机器可核的修复清单（见 §5）与防漏扫描器（见 §6），防止漏改。
4. 明确“什么不是 Markdown 生成”，防止把校验器、测试夹具、普通字符串误改。

**非目标**

1. 不改解析/校验侧：`splitRow` / `fenceMask` / `check-*` / `review-ledger` 的 parse/verify/query/fill 保持原样。
2. 不改静态文档、测试夹具、assets 中人工维护的模板文本。
3. 不引入第三方 Markdown 序列化库。现有 `renderBlocks` 已覆盖本仓所需的块模型；扩展它比引入 mdast 栈更小，且不产生第二套转义真相。
4. 不改报告的数据口径、字段含义与文件名。

## 3 统一 View 层的形状

在 [render/index.mjs](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs) 上增量扩展，不另起模块：

| 层 | 组件 | 说明 |
|---|---|---|
| 块 | `h1/h2/h3`、`para`、`notes`、`bullets`、`ordered`、`blank`、`raw` | 已存在，行为不变 |
| 块（新增） | `table({ headers, rows, align })`、`code(lang, value)`、`hr()` | `table` 复用 `escapeCell` 做单元格转义，列数不一致直接抛错 |
| 行内（新增） | `text`、`bold`、`italic`、`inlineCode`、`link` | 序列化时按上下文转义；`raw` 仅作迁移垫片 |
| 文档 | `renderDocument(blocks)` 或 `md()` 链式 | 统一空行与末尾换行 |

调用示例：

```js
md()
  .h1(`rule 跨模型对照（${rule}）`)
  .quote([`生成：${at}`, `模型：${models.join('、')}`])
  .h2('1 模型登记与一致率')
  .table({ headers: ['模型', '状态', '已答'], rows: perModel })
  .toString()
```

### 3.1 通用切行 / 拼行（不重复写）

现象：把表格渲染结果拼进文档数组时，调用点反复写 ``renderTable(...).trimEnd().split('\n')``：

- `scripts/rule-cross.mjs:168`、`172`、`176`
- `scripts/rule-report-index.mjs:61`
- `scripts/md-table.test.mjs:20`、`34`（测试侧同样重复）

要求：

1. View 层提供 `toLines(text)`：统一“去尾部空行 + 兼容 CRLF”的切行口径；空串返回空数组。
2. 表格组件提供 `renderTableLines(headers, rows, opts)`：直接返回行数组，文档数组拼接不再经过“字符串 → 再切行”。
3. 生成侧与测试侧都改用这两个入口；`trimEnd().split('\n')` 不再出现在调用点。
4. 该能力并入 M1 的渲染器扩展，不单独新增脚本。

验收：非测试生成代码中 `trimEnd().split('` 0 命中；测试侧改用 `renderTableLines` 后，原表格往返断言保持不变。

## 4 判定口径：什么算“要改的 Markdown 生成”

| 类别 | 判据 | 处置 |
|---|---|---|
| A 生成侧 | 代码把数据/事实写进 `.md`，并自行产生 `#`、`|`、`-`、`>`、代码围栏等结构 | 迁到 View 组件 |
| B 解析/校验侧 | 读取已有 Markdown，做表格/围栏/字段校验或改写 | 不改；继续复用 `splitRow` / `fenceMask` |
| C 非 Markdown | JSON 字符串里的 `|`、正则、测试夹具、静态文档、人工模板正文 | 不改 |
| D 已结构化 | 已调用 `renderBlocks` 的投影代码 | 不改调用面，只享受扩展 |

误判样例（必须避免）：

- `tools/execution-matrix/markdown-rows.mjs` 的 `splitRow` 里有 `'|'` 分支，但它是切分器，不是生成器。
- `check-plan.test.mjs` / `check-agent.test.mjs` 里的 `'|---|'` 是夹具文本。
- `rule-report.mjs` 里用于判定的正则或前缀匹配不是 Markdown 标签。

## 5 修复清单（防漏用）

> 行号以本 PRD 撰写时的工作区为准；实施时以“文件 + 函数/常量名”为准，行号仅作定位。

| ID | 位置 | 现有构造 | 动作 | 优先级 |
|---|---|---|---|---|
| M1 | `tools/docgen/render/index.mjs:1-34` | 仅块级；无 table/inline/code | 扩展 `table/code/hr/text/bold/italic/inlineCode/link` 与 `renderDocument`；`renderBlocks` 行为不变 | P0 |
| M2 | `scripts/rule-report.mjs:157-170`、`265-270`、`284-286`、`299-311`、`314-337`、`768-804`、`820-844` | 8 组表格 + 标题/列表手拼 | 表头/数据行改数组入组件；标题/列表改块组件；`{ raw }` 单元格承接已有行内代码 | P0 |
| M3 | `scripts/rule-cross.mjs:160-195` | 标题、引用、列表、表格混拼 | 整篇改 `md()`；表格已用 `renderTable`，改为组件调用 | P0 |
| M4 | `scripts/rule-report-index.mjs:47-71` | 标题、引用、链接列表、表格 | 整篇改 `md()`；链接用 `link()` 组件 | P0 |
| M5 | `scripts/rule-questions.mjs:89-112` | 两处表头 + 分隔行 + 逐行拼接 | 表头/行改数组入 `table`；标题/说明改块组件 | P1 |
| M6 | `tools/observation-check/checks.mjs:158-186` | 两张表 + 覆盖度/结论手拼 | 迁到组件；**输出必须与现有 `.md` 逐字节一致** | P1 |
| M7 | `tools/docgen/builders/agents/ledger.mjs:46-66` | `renderTemplate` 手拼 h1/h2/para/notes/bullets/table | 迁到 `renderBlocks` + `table`；3 份 assets 逐字节不变 | P1 |
| M8 | `tools/review-ledger/scripts/run-pilot.mjs:101-150` | 试点基线/后/观测三份 md | 可迁；若只作诊断脚本，登记为 P2 豁免 | P2 |
| M9 | `bak_skill/rule-inspector/scripts/gen-rule-checklist.mjs:97-135`、`243` | 检查清单多张表 + 标题手拼 | 已归档技能；默认不改，若取回运行则纳入 P1 | 归档 |
| M10 | `bak_skill/managing-lessons-store/scripts/lessons.mjs:756`、`840-842` | 有效性台账表头 + 行拼接 | 已归档技能；默认不改 | 归档 |
| M11 | `bak_skill/review-loop/scripts/review-init.mjs:52`、`199` | 会话文件/忽略块文本 | 已归档技能；默认不改 | 归档 |

> 归档项的判据：`README.md:15` 与 `docs/architecture-history.md:104` 写明复盘套件已整体归档到 `bak_skill/`（“需要时取回”）。它们仍被 `**/*.test.mjs` 跑到，但不进入日常生成路径；取回时再迁。

### 5.1 二次扫描与覆盖证明

第一版清单漏了 `bak_skill/` 与临时工作区，二次扫描后补齐。扫描口径：

- 范围：仓内全部 `*.mjs`，排除 `node_modules/`、`docs/`、`.git/`、`*.test.mjs`。
- 检索式：`writeFileSync(` 且路径含 `.md`（含变量命名的 `mdPath` / `outPath` / `target`），再人工核对每个命中是否为生成侧。
- 结果分类：A 生成侧 = M1–M11；B 解析/校验 = 见下表豁免；C 非 Markdown = 测试夹具/静态文档/正则字符串。
- 明确排除：`.superpowers/`（未跟踪的会话草稿，`git ls-files .superpowers` 为空）、`bak_skill/` 三处归档生成器、`scripts/rule-report.mjs:877`（写 JSON 快照，不是 Markdown）。

### 5.2 外部仓 `scs`

`scs` 不是本仓代码：全局入口 `D:\devtools\nvm4w\nodejs\scs.ps1` 指向 `node_modules/skill-common-script`，后者是软链到 `D:\Seed\skill-common-script`。

`scs` 内部确实有 Markdown 相关逻辑：

- `src/commands/check-criteria-engine.ts`：按引擎 `interpreters` 渲染 `<id>.md` 投影；
- `src/commands/check-landings.ts` 等：读取账本 Markdown 做校验。

这部分属于另一个仓库的生成/校验链，不能直接 import 本仓的 View 层。处置：本 PRD 不纳入；若要统一，另在 `skill-common-script` 立独立 PRD，复用同一套“块/表/行内”接口约定。

不纳入（登记为豁免，写进扫描器 allowlist）：

| 位置 | 原因 |
|---|---|
| `tools/execution-matrix/markdown-rows.mjs` | 切分/转义/围栏单源，校验侧依赖 |
| `scripts/check-*.mjs`、`tools/review-ledger` 的 parse/verify/query/fill | 解析与校验 |
| `scripts/doc-rename.mjs`、`doc-migrate-stamps.mjs` | 改写既有文档，不生成新结构 |
| `docs/**`、`skills/**/assets/**`、`*.test.mjs` | 静态文档与夹具 |
| `bak_skill/**` | 已归档复盘套件；取回运行时再纳入 |
| `.superpowers/**` | 未跟踪的会话草稿，不属于仓内生成链 |
| `tools/docgen/builders/agents/components/specTestCaseGate.mjs` 的 `renderBlocks` | 不同域的模板数据渲染，待单独评估 |
| `D:\Seed\skill-common-script` | 外部仓（`scs` 实现），另立 PRD |

## 6 防漏与防误改的机器检查

新增 `scripts/check-markdown-generation.mjs`（接入 `npm run check`）：

1. **黑名单模式**：在 A 类文件里检索 `'|---'`、`'| ---'`、`` `# ${ ``、`` `| ${ ``、`'- '` 等拼接特征；命中即失败，并输出文件:行。
2. **allowlist**：只登记 §5 的“不纳入”路径与明确理由；新增豁免必须写理由。
3. **只扫 `.mjs` 生成代码**：跳过 `*.test.mjs`、`docs/`、`skills/`、`tools/**/test/**`、`fixtures/`。
4. **不扫解析器内部**：`markdown-rows.mjs`、`check-*` 默认豁免。

验收时同时跑：

```bash
node scripts/check-markdown-generation.mjs
npm run check
```

## 7 验收判据

| 编号 | 判据 |
|---|---|
| AC1 | A 类文件不再出现手写表头/分隔行/标题前缀；扫描器 0 命中 |
| AC2 | 5 份 rule 投影逐字节不变（复用现有 `render.test.mjs`） |
| AC3 | 3 份 ledger assets 逐字节不变 |
| AC4 | `renderObservation` 输出与现有 `.md` 逐字节一致（`RenderMismatch` 不新增） |
| AC5 | `rule-report` / `rule-cross` / `rule-report-index` / `rule-questions` 生成物结构正确：每张表列数一致（新增断言） |
| AC6 | `npm run check` 全绿（含新增扫描器） |
| AC7 | 不新增运行时依赖；`package.json` 依赖不变 |
| AC8 | 生成侧与测试侧不再手写 `trimEnd().split('\n')`；统一走 `toLines` / `renderTableLines` |

## 8 风险与约束

| 风险 | 处置 |
|---|---|
| 手写拼接里混有行内 Markdown（反引号、链接、加粗），直接 `escapeCell` 会把语法转义掉 | 组件支持 `{ raw }` 单元格与行内节点；迁移时逐处判定，不整表一刀切 |
| 报告分隔行风格从 `\|---\|` 变为 `\| --- \|` | 视为允许的结构变化；测试只断言列数与内容，不断言分隔行字面量 |
| 改动被归档观察件引用的文件会移动行号 | 禁止手改 `docs/superpowers/reviews/**/observation-*.md/json`；必要时走 observation writer 重新归档，或避免在该文件高位插入行 |
| 扫描器误报 | 只扫 A 类路径；豁免必须带理由；先以 warn 模式跑一轮再转 fail |

## 9 实施顺序

1. M1 扩展渲染器 + 单元测试（块/行内/表格转义/列数守卫/代码围栏）。
2. M3、M4 两个报告整篇迁移（结构简单，先验证 API）。
3. M2 `rule-report` 八组表格迁移（逐表提交，带结构断言）。
4. M5、M6、M7 三个逐字节敏感面迁移（先锁 golden，再改实现）。
5. 新增扫描器并接入 `npm run check`；跑全量验收。

## 10 开放问题

- M8 的试点脚本是否保留为 P2 豁免？[TBD]
- `{ raw }` 单元格是否允许长期存在，还是迁移完成后清零？建议：长期保留，但仅限“行内语法由组件拼好”的场景。[Assumption, TBD]
- `bak_skill/**` 是否有计划取回？取回时 M9–M11 是否一并迁移？[TBD]
- `scs`（`D:\Seed\skill-common-script`）是否要同步采用同一套块/表接口？若采用，需要跨仓 PRD 与发布节奏。[TBD]
