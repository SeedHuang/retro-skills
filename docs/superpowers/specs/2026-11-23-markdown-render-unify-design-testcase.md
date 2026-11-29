# Markdown 生成层统一（函数化 View）测试用例

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `specTestCaseGate.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 被测 spec：`docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md`（下称 spec，`spec:N` 指该文件第 N 行）。
> 编写者：senior-sdet（独立上下文）。编写日期：2026-11-23。修订：第 1 轮互审（对齐 spec §12 D1–D7；TC-INL-02 转负例、TC-SCN-02/03/06 去 Assumption、TC-SCN-09 改 bak_skill 口径）；第 1 轮交付审计后同步（TC-M3-02/TC-M4-02/TC-M5-02 覆盖锚、TC-M6-01 独立 golden、TC-MDT-03 toLines、§7.2 补两行失败面）。
> **独立性声明**：spec 编写者是主 agent，本文件编写者为 senior-sdet，二者不是同一实例；本文件不继承 spec 作者的判断，未改 spec、未改 `tools/`、未改 `scripts/`、未改 `skills/`、未动真实数据。
> **写入范围声明**：本次只改本文件；未写 `progress.md`、未写 `gate-record.md`、未改任何源码、未改 `rules/`、未改 `docs/superpowers/reviews/**`。
> 输出约定：命令默认在仓库根执行；破坏性步骤只落 `tmp/tc-*` 夹具（`tmp/` 受 `[.gitignore:28](.gitignore#L28)`「`tmp/`」覆盖）。
> 本席不执行任何命令；下列命令是给实现后复跑用的判据，不是本轮已执行的事实。

## 0 存量数据保护声明（先读这里）

1. 夹具只落 `tmp/tc-*`（`tmp/tc-fix`、`tmp/tc-view`、`tmp/tc-M2`…`tmp/tc-M7`、`tmp/tc-scan`）。`tmp/` 受 [.gitignore:28](.gitignore#L28)（原文「`tmp/`」）覆盖。
2. 真数据目录 **只读不改**：
   - `tools/docgen/models/rules/jsons/**`（rule 投影与配置源）；
   - `skills/parliament-ledger/assets/**`（3 份账本产物：`delivery-audit.md`、`issue-card.md`、`round-check.md`，本次 Glob 结果）；
   - `docs/superpowers/reviews/**`（含 `observation-*.md/json` 归档观察件，本次 Glob 结果，例如 `docs/superpowers/reviews/2026-11-21-rule-eval-script-first/observation-r1.md`）。
3. 任何需要真实数据的用例，先把数据 **复制** 到 `tmp/tc-*`（复制源 sha256 前后比对），生成物一律 `--out`/`--dir` 指到 `tmp/`。
4. 禁止手改 `docs/superpowers/reviews/**/observation-*.md/json`（spec:241 R3）；需要重归档时走 observation writer，不在本测试内做。
5. 判据全部写成可机械核对的退出码、stdout/stderr 正则、文件存在性、JSON 字段值、字节相等；本席不跑命令。

## 1 当前实现基线（如实记录，断言以 spec 为准）

| 事实 | 现状 | 依据锚（原文子串） |
|---|---|---|
| 已有 8 块渲染器与 `renderBlocks` | 块函数 + 展开器 | [index.mjs:5](tools/docgen/render/index.mjs#L5)「`export const h1 = (text) => ({ kind: 'h1', text: s(text) })`」；[index.mjs:32](tools/docgen/render/index.mjs#L32)「`export function renderBlocks(blocks) {`」 |
| `renderBlocks` 不加尾换行 | 注释与测试都写明 | [index.mjs:31](tools/docgen/render/index.mjs#L31)「`/** 按行展开后以 \n 连接；不自动加尾换行 */`」；[render.test.mjs:18](tools/docgen/render/render.test.mjs#L18)「`test('renderBlocks 不自动加尾换行'`」 |
| 未知块类型抛错 | 默认分支 | [index.mjs:27](tools/docgen/render/index.mjs#L27)「`default: throw new Error(\`未知块类型 ${JSON.stringify(block?.kind)}\`)`」 |
| md-table 输出宽松分隔行、末尾单换行 | `\| --- \|` 形态 | [md-table.mjs:24](scripts/lib/md-table.mjs#L24)「`` `| ${headers.map(escapeCell).join(' | ')} |` ``」；[md-table.mjs:33](scripts/lib/md-table.mjs#L33)「`return \`${lines.join('\n')}\n\``」 |
| md-table 坏参抛 `IntakeError`，`exitCode=2` | 包装层约定 | [md-table.test.mjs:28](scripts/md-table.test.mjs#L28)「`assert.throws(() => renderTable(['a', 'b'], [['1']]), (e) => e instanceof IntakeError && e.exitCode === 2)`」；[intake.mjs:8](scripts/lib/intake.mjs#L8)「`this.exitCode = 2`」 |
| 单元格转义单源 `escapeCell` | 竖线/反斜杠/反引号/换行 | [markdown-rows.mjs:56](tools/execution-matrix/markdown-rows.mjs#L56)「`export function escapeCell(v) {`」 |
| 5 份 rule 投影逐字节锁 | 现有测试 | [render.test.mjs:28](tools/docgen/render/render.test.mjs#L28)「`test('5 份 rule 投影逐字节相等'`」 |
| 3 份 ledger assets 逐字节锁 | L-TC-12 | [ledger.test.mjs:90](tools/docgen/builders/agents/test/ledger.test.mjs#L90)「`test('L-TC-12 真实数据与磁盘逐字节一致（生成物漂移即红）'`」；[ledger.mjs:63](tools/docgen/builders/agents/ledger.mjs#L63)「`out.push(\`\|${t.columns.map(() => '---').join('\|')}\|\`)`」 |
| observation 逐字节锁 | md 与渲染结果相等 | [write.test.mjs:31](tools/observation-check/write.test.mjs#L31)「`assert.equal(readFileSync(p.mdPath, 'utf8'), renderObservation(doc()))`」；[checks.mjs:185](tools/observation-check/checks.mjs#L185)「`return lines.join('\n')`」 |
| 8 处 `rule-report` 手写分隔行 | 均是 `'|---…|'` | [rule-report.mjs:266](scripts/rule-report.mjs#L266)、[rule-report.mjs:285](scripts/rule-report.mjs#L285)、[rule-report.mjs:300](scripts/rule-report.mjs#L300)、[rule-report.mjs:317](scripts/rule-report.mjs#L317)、[rule-report.mjs:334](scripts/rule-report.mjs#L334)、[rule-report.mjs:794](scripts/rule-report.mjs#L794)、[rule-report.mjs:803](scripts/rule-report.mjs#L803)、[rule-report.mjs:843](scripts/rule-report.mjs#L843) |
| 反复 `trimEnd().split` | 3 个文件 6 处 | [rule-cross.mjs:168](scripts/rule-cross.mjs#L168)「`...renderTable([...], perModel).trimEnd().split('\n')`」、[rule-cross.mjs:172](scripts/rule-cross.mjs#L172)、[rule-cross.mjs:176](scripts/rule-cross.mjs#L176)；[rule-report-index.mjs:61](scripts/rule-report-index.mjs#L61)「`...renderTable(...).trimEnd().split('\n')`」；[md-table.test.mjs:20](scripts/md-table.test.mjs#L20)「`const lines = renderTable(headers, rows).trimEnd().split('\n')`」、[md-table.test.mjs:34](scripts/md-table.test.mjs#L34) |
| 扫描器可挂 `check-all` 的 `runCheck` | 与既有 6 段 `runCheck` 同形 | [package.json:5](package.json#L5)「`"check": "node scripts/check-all.mjs"`」；[check-all.mjs:612](scripts/check-all.mjs#L612)「`const runCheck = (label, script, okRe) => {`」 |
| 新扫描器尚不存在 | 本文件写作前全仓无该文件 | spec:186「`新增 \`scripts/check-markdown-generation.mjs\``」 |

## 2 术语表（中文解释 + spec 出处）

| 术语 | 中文解释 | 出处 |
|---|---|---|
| 生成侧（A 类） | 代码把数据写进 `.md`，并自行产生 `#`、`\|`、`-`、`>`、围栏等结构 | spec:11 |
| 解析/校验侧（B 类） | 读取已有 Markdown，做表格切分、围栏掩码、字段校验或改写 | spec:12 |
| 非 Markdown（C 类） | JSON 字符串里的竖线、正则、测试夹具、静态文档、人工维护模板正文 | spec:13 |
| 已结构化（D 类） | 已调用 `renderBlocks` 的投影代码，只享受扩展、不改调用面 | spec:14 |
| View 层 | `tools/docgen/render/index.mjs` 提供的块/行内/表格/文档序列化函数集合 | spec:15 |
| 紧凑分隔行 | `\|---\|`（无空格），现有 `rule-report` 表格、`ledger`、`observation` 用此形态 | spec:16 |
| 宽松分隔行 | `\| --- \|`（有空格），`scripts/lib/md-table.mjs` 当前输出此形态 | spec:17 |
| 逐字节敏感面 | 产物被测试或归档按全文逐字节锁定的位置：5 份 rule 投影、3 份 ledger assets、`renderObservation` 输出 | spec:18 |
| 黑名单模式 | 扫描器里“命中即失败”的拼接特征正则 | spec:19 |
| allowlist | 扫描器的显式豁免清单，每项必须带理由 | spec:20 |
| `table` | 返回字符串（末尾单换行）的表格渲染函数，复用 `escapeCell`，可带 `sep` | spec:80；spec:89 |
| `tableLines` | 返回行数组，等价 `toLines(table(...))` | spec:81 |
| `renderTableLines` | `tableLines` 的位置参数包装，供 PRD 指定调用点使用 | spec:82 |
| `toLines` | CRLF→LF、`trimEnd()`、空串→`[]` 的切行函数 | spec:86 |
| `renderDocument` | `renderBlocks(blocks)` + 保证末尾恰一个 `\n`；空输入返回 `''`（spec §12 D1） | spec:84；spec:280 |
| `md()` | 链式对象，`.h1().table().toString()`；`toString()` 等价 `renderDocument` | spec:85；spec:112 |
| `RenderError` | View 层错误类，携带 `code`，不依赖 `scripts/lib/intake.mjs` | spec:87 |
| 门禁状态 | `unmigrated`→`migrating`→`guarded`/`exempt` 的迁移状态 | spec:169-174 |
| 扫描器契约 | `--json` 输出 `{ ok, scanned, hits, exempted }`；退出码 0/1/2 | spec:184-199 |
| P2 豁免 | `M8`、`M12`、`M13` 与归档 `M9–M11`、外部仓 `scs`，登记 allowlist 并写理由 | spec:152-157；spec:198 |

## 3 SDET 席卡核对（逐项原文摘句）

| # | 条目 | 判定 | 原文摘句（均出自 spec） |
|---|---|---|---|
| 1 | 输入空间核对 | hit | spec:77「`table({ headers, rows, align, sep })`」；spec:100「`headers` 必须是非空数组；`rows` 每行列数必须等于 `headers.length`，否则抛 `RenderError('TABLE_WIDTH …')`」；spec:107「`toLines('')` → `[]`；`toLines('a\nb\n')` → `['a','b']`；`toLines('a\r\nb')` → `['a','b']`」 |
| 2 | 状态与转移核对 | hit | spec:171「`unmigrated` \| A 类文件仍命中黑名单 \| 迁移 → `migrating`」；spec:174「`exempt` \| 在 allowlist 且带理由 \| 完成（不改）」；spec:176-182 门禁顺序每步失败即停 |
| 3 | 失败面核对 | hit | spec:208「`table` 列数不一致 \| 抛 `RenderError`（`code: 'TABLE_WIDTH'`），消息含第几行、实际列数与表头列数」；spec:217「扫描器自身扫不到文件 \| `scanned === 0` 时 exit 1」 |
| 4 | 判据来源核对 | hit | spec:225「AC2 \| 5 份 rule 投影逐字节不变 \| `node --test tools/docgen/render/render.test.mjs`，`DIFF` 0 次」；spec:229「AC6 \| `npm run check` 全绿（含新扫描器段）\| ... 输出含 `markdown-generation ok`」 |
| 5 | 确定性核对 | hit | spec:101「**缺省 `compact`**：与仓内 8 处 `rule-report` 表格、`ledger`、`observation` 的现有字节一致，迁移默认零字节漂移」；spec:104「表格末尾单换行（与 `md-table.renderTable` 一致）」 |
| 6 | 回归资产核对 | hit | spec:163「5 份 rule 投影 \| ... \| 只扩展导出；`renderBlocks`/`expand` 对既有 kind 的输出不得变」；spec:164「3 份 ledger assets \| ... \| 最终字符串必须与现有 assets 逐字节相等」；spec:165「`renderObservation` \| ... \| 末尾不加换行」 |
| 7 | 判别力核对 | hit | spec:101「**缺省 `compact`**」与 spec:121「`md-table.renderTable` 改为委托 `table({ ..., sep: 'spaced' })`」互为反例（同一 `table`，两种 `sep` 产出不同字节）；spec:210「`align` 取值非法 \| 抛 `RenderError`（`code: 'TABLE_ALIGN'`）」与 spec:102 合法枚举互为反例 |
| 8 | 盲点雷达核对 | hit | spec:239「R1 \| 现有手拼里混有行内 Markdown（反引号、链接、加粗），整表 `escapeCell` 会转义掉语法 \| `{ raw }` 单元格 + 行内组件」；spec:243「R5 \| 扫描器正则过宽把注释/正则误判」；spec:217 失能守卫 |
| 9 | 覆盖账核对 | hit | 本文件 §7：AC1–AC10 逐条映射、§7.2 失败面逐行映射，无空项 |
| 10 | 出题分支覆盖核对 | hit | 本文件 §6 总表 69 例（正 33 / 负 11 / 边界 25，负 + 边界 36 ≥ 正 33），§7.3 统计非空 |

## 4 夹具准备（§A）

以下命令按 bash（Git Bash / WSL）书写；PowerShell 用户把 `printf` 换成 `Set-Content -Encoding utf8NoBOM`。本席不执行；所有落点只在 `tmp/tc-*`。

### A.0 通用工具

```bash
sha() { node -e "const c=require('crypto'),f=require('fs');process.stdout.write(c.createHash('sha256').update(f.readFileSync(process.argv[1])).digest('hex'))" "$1"; }
tree() { node -e "const f=require('fs'),p=require('path'),c=require('crypto');const w=d=>f.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?w(p.join(d,e.name)):[p.join(d,e.name)]);const rows=w(process.argv[1]).sort().map(x=>x+'\\t'+f.statSync(x).size+'\\t'+f.statSync(x).mtimeMs);process.stdout.write(c.createHash('sha256').update(rows.join('\\n')).digest('hex'))" "$1"; }
```

### A.1 View 层直调（无需夹具）

View 函数是纯函数，直接用 `node --input-type=module -e` 从 `./tools/docgen/render/index.mjs` 导入断言，不写盘。

### A.2 M2 夹具（`tmp/tc-M2`，rule-report 结构）

```bash
F=tmp/tc-M2; rm -rf "$F"; mkdir -p "$F/rules" "$F/tools/docgen/models/rules/jsons"
cp rules/evidence-before-conclusion.md "$F/rules/evidence-before-conclusion.md"
cp -r tools/docgen/models/rules/jsons/evidence-before-conclusion "$F/tools/docgen/models/rules/jsons/"
sha "$F/rules/evidence-before-conclusion.md" > "$F/rules.sha"
# 运行：node scripts/rule-report.mjs --rule evidence-before-conclusion --root tmp/tc-M2 --out tmp/tc-M2/out
```
（`--root` / `--out` 见 [rule-report.mjs:856](scripts/rule-report.mjs#L856)「`else if (a === '--root') opts.root = resolve(argv[++i])`」与 `:857`。）

### A.3 M3 夹具（`tmp/tc-M3`，rule-cross 报告）

```bash
F=tmp/tc-M3; rm -rf "$F"; mkdir -p "$F/out"
# 在 $F/out 内放 cross-model.json（按模型分节）后：
# node scripts/rule-cross.mjs report --out tmp/tc-M3/out
```
（`--out` 见 [rule-cross.mjs:117](scripts/rule-cross.mjs#L117)「`if (!o.out) throw new Error('必须给 --out <本次评测文件夹>（一份评测的所有报告要落在同一文件夹根）')`」。）

### A.4 M4 夹具（`tmp/tc-M4/out`，rule-report-index）

```bash
F=tmp/tc-M4; rm -rf "$F"; mkdir -p "$F/out"
# node scripts/rule-report-index.mjs --dir tmp/tc-M4/out
```
（`--dir` 见 [rule-report-index.mjs:11](scripts/rule-report-index.mjs#L11)。）

### A.5 M5 夹具（`tmp/tc-M5`，rule-questions 直调）

```bash
# 直调导出函数，输出目录指 tmp：
# node --input-type=module -e "import {writeMatrixArtifacts} from './scripts/rule-questions.mjs'; writeMatrixArtifacts('evidence-before-conclusion','tmp/tc-M5')"
```
（`writeMatrixArtifacts(ruleId, outDir)` 见 [rule-questions.mjs:117](scripts/rule-questions.mjs#L117)。）

### A.6 M6 / M7（无需新夹具）

直接跑既有测试与渲染函数；M6 的独立 golden 是 `tools/observation-check/golden.test.mjs`（`golden/observation-r3.expected.md`，人工确认），M7 的 golden 是磁盘 assets。

### A.7 扫描器样本（`tmp/tc-scan`）

```bash
F=tmp/tc-scan; rm -rf "$F"; mkdir -p "$F"
# 【Assumption】实现需导出可单测的纯函数 scanText(text, {file, allowlist})（见 §9-G4）；
# 否则“命中→exit 1”无法在不写被扫描路径的前提下机械验证。
```

## 5 用例正文

> 每条 `#### TC-xxx-NN（正/负/边界）标题`，五段固定：覆盖 / 前置 / 步骤 / 预期 / 判据。判据可机械核对。命令均在仓库根执行。

### 5.1 夹具与只读（TC-FIX）

#### TC-FIX-01（边界）夹具全部落 `tmp/tc-*`，真数据零改动
- **覆盖**：spec:3「范围…新增 `scripts/check-markdown-generation.mjs`」；[.gitignore:28](.gitignore#L28)「`tmp/`」；spec:18 逐字节敏感面。
- **前置**：仓库根；`git status --porcelain > tmp/tc-fix/git-before.txt`；对 `tools/docgen/models/rules/jsons`、`skills/parliament-ledger/assets`、`docs/superpowers/reviews` 各记树指纹。
- **步骤**：执行 §A.1–§A.7 全部夹具；再 `git status --porcelain > tmp/tc-fix/git-after.txt`；再算三个目录树指纹。
- **预期**：两次 `git status` 逐行相同；三个目录树指纹前后相同。
- **判据**：`diff git-before git-after` 为空 且 三个 `tree-before === tree-after`。

#### TC-FIX-02（边界）真数据三目录只读
- **覆盖**：spec:241「R3 … 禁止手改 `docs/superpowers/reviews/**/observation-*.md/json`」；spec:18。
- **前置**：三目录逐文件 sha256 基线（含 `delivery-audit.md`/`issue-card.md`/`round-check.md`）。
- **步骤**：运行所有只读/迁移用例后，重算三目录逐文件 sha256。
- **预期**：逐文件 sha 全等；无新增/删除文件。
- **判据**：每文件 `sha-before === sha-after` 且 文件清单集合相等。

### 5.2 块函数不变（TC-BLK）

#### TC-BLK-01（正）既有 8 块函数输出不变
- **覆盖**：spec:73「既有 8 个块函数与 `renderBlocks` 签名与行为**不变**」；spec:77 块（既有）行。
- **前置**：实现后。
- **步骤**：`node --test tools/docgen/render/render.test.mjs`。
- **预期**：退出 0；块级渲染串与 `render.test.mjs:15` 的字面量逐字节相等。
- **判据**：`status===0` 且 TAP 汇总 `# fail 0`。

#### TC-BLK-02（正）`renderBlocks` 仍不自动加尾换行
- **覆盖**：spec:29「`renderBlocks` 不自动加尾换行」；spec:67「不为 `md()` 增加自动空行推断」。
- **前置**：实现后。
- **步骤**：`node --input-type=module -e "import {renderBlocks,para} from './tools/docgen/render/index.mjs';process.stdout.write(JSON.stringify(renderBlocks([para('x')])))"`。
- **预期**：stdout 为 `"x"`（无 `\n`）。
- **判据**：stdout `=== '"x"'`。

#### TC-BLK-03（负）未知块类型抛错
- **覆盖**：[index.mjs:27](tools/docgen/render/index.mjs#L27)「未知块类型」；spec:73 行为不变。
- **前置**：实现后。
- **步骤**：`renderBlocks([{kind:'bogus'}])`（try/catch 取 `e.message`）。
- **预期**：抛 `Error`，消息含 `未知块类型`。
- **判据**：`/未知块类型/.test(e.message)`。

### 5.3 表格 `table`（TC-TBL）

#### TC-TBL-01（正）`table` 基本：缺省 compact + 末尾单换行
- **覆盖**：spec:80；spec:101「**缺省 `compact`**」；spec:104「表格末尾单换行」。
- **前置**：实现后。
- **步骤**：`table({headers:['模型','状态'],rows:[['M1','pass']]})`。
- **预期**：`'| 模型 | 状态 |\n|---|---|\n| M1 | pass |\n'`。
- **判据**：整串严格相等 且 `endsWith('\n')` 且 `!endsWith('\n\n')`。

#### TC-TBL-02（负）列数不一致 → `RenderError`（`TABLE_WIDTH`）
- **覆盖**：spec:100；spec:208「消息含第几行、实际列数与表头列数」。
- **前置**：实现后。
- **步骤**：`table({headers:['a','b'],rows:[['1']]})`（try/catch）。
- **预期**：抛 `RenderError`；`code==='TABLE_WIDTH'`；消息含行号 `1` 与列数 `1`、`2`。
- **判据**：`e instanceof RenderError && e.code==='TABLE_WIDTH' && /第\s*1\s*行/.test(e.message) && e.message.includes('1') && e.message.includes('2')`。

#### TC-TBL-03（负）`headers` 为空或非数组 → `TABLE_HEADERS`
- **覆盖**：spec:209；spec:100。
- **前置**：实现后。
- **步骤**：分别调用 `table({headers:[],rows:[]})` 与 `table({headers:'x',rows:[]})`。
- **预期**：两次都抛 `RenderError`，`code==='TABLE_HEADERS'`。
- **判据**：两次 `e.code==='TABLE_HEADERS'`。

#### TC-TBL-04（负）`align` 非法 → `TABLE_ALIGN`
- **覆盖**：spec:210；spec:102 合法枚举 `left|center|right|default`。
- **前置**：实现后。
- **步骤**：`table({headers:['a'],rows:[],align:['middle']})`。
- **预期**：抛 `RenderError`，`code==='TABLE_ALIGN'`。
- **判据**：`e.code==='TABLE_ALIGN'`。

#### TC-TBL-05（正）`sep='spaced'` → `| --- |`
- **覆盖**：spec:17 宽松分隔行；spec:121「委托 `table({ ..., sep: 'spaced' })`」。
- **前置**：实现后。
- **步骤**：`table({headers:['a','b'],rows:[],sep:'spaced'})`。
- **预期**：第二行 `'| --- | --- |'`。
- **判据**：`out.split('\n')[1]==='| --- | --- |'`。

#### TC-TBL-06（边界）显式 `compact` 与缺省逐字节等价
- **覆盖**：spec:16 紧凑分隔行；spec:101「缺省 `compact`」。
- **前置**：实现后。
- **步骤**：比较 `table({headers:['a','b'],rows:[['1','2']]})` 与同参加 `sep:'compact'`。
- **预期**：两串相等；第二行 `'|---|'`。
- **判据**：`a===b && a.split('\n')[1]==='|---|'`。

#### TC-TBL-07（正）`align` 映射（compact）
- **覆盖**：spec:102「`compact` 下对应 `:---` / `:---:` / `---:` / `---`」。
- **前置**：实现后。
- **步骤**：`table({headers:['a','b','c','d'],rows:[],align:['left','center','right','default']})`。
- **预期**：分隔行 `'|:---|:---:|---:|---|'`。
- **判据**：`out.split('\n')[1]==='|:---|:---:|---:|---|'`。

#### TC-TBL-08（正）`{raw}` 单元格原样输出（不转义）
- **覆盖**：spec:103「`{ raw: '...' }` 原样输出」；spec:239 R1。
- **前置**：实现后。
- **步骤**：`table({headers:['x'],rows:[[{raw:'`at`'}]]})`；再 `table({headers:['x'],rows:[[{raw:'a|b'}]]})`（try/catch）。
- **预期**：前者数据行含裸反引号 `` `at` ``，未变成 `` \`at\` ``；后者因裸 `|` 破表抛 `RenderError`。
- **判据**：`out.includes('`at`') && !out.includes('\\`at\\`')` 且 `e2.code==='TABLE_RAW_PIPE'`（spec:283 D4）。

#### TC-TBL-09（边界）对象无 `raw` 键 → `String(obj)` 转义，不丢列
- **覆盖**：spec:211「单元格为对象但无 `raw` 键 \| 按 `String(obj)` 转义，不静默丢弃」；spec:103。
- **前置**：实现后。
- **步骤**：`table({headers:['x'],rows:[[{}]]})`，用 `splitRow` 切数据行。
- **预期**：数据行 1 列；该格等于 `String({})`。
- **判据**：`splitRow(dataLine).length===1 && splitRow(dataLine)[0]===String({})`。

#### TC-TBL-10（正）单元格转义：竖线 / 反斜杠 / 反引号 / 换行
- **覆盖**：spec:80「复用 `escapeCell`」；spec:103；[markdown-rows.mjs:56](tools/execution-matrix/markdown-rows.mjs#L56)。
- **前置**：实现后。
- **步骤**：分别渲染单元格 `A|B`、`c\d`、`` `x` ``、`第一行\n第二行`。
- **预期**：`A\|B`、`c\\d`、`` \`x\` ``、`第一行<br>第二行`（与 `escapeCell` 同源）。
- **判据**：逐项 `splitRow(dataLine)[0]` 还原为原值（`splitRow` 逆运算）且换行被压成 `<br>`。

#### TC-TBL-11（边界）`rows` 为空 → 仅表头 + 分隔行
- **覆盖**：spec:100；spec:104。
- **前置**：实现后。
- **步骤**：`table({headers:['a','b'],rows:[]})`。
- **预期**：`'| a | b |\n|---|---|\n'`。
- **判据**：`out.split('\n').filter(Boolean).length===2 && out.split('\n')[1]==='|---|---|'`。

### 5.4 切行 `toLines` / `tableLines` / `renderTableLines`（TC-LIN）

#### TC-LIN-01（正）`tableLines(opts)` = `toLines(table(opts))`
- **覆盖**：spec:81；spec:109「`tableLines(opts)` = `toLines(table(opts))`」。
- **前置**：实现后。
- **步骤**：对同一 opts 比较两函数输出（`JSON.stringify`）。
- **预期**：深相等。
- **判据**：`JSON.stringify(tableLines(o))===JSON.stringify(toLines(table(o)))`。

#### TC-LIN-02（正）`renderTableLines` 位置参数包装等价
- **覆盖**：spec:82；spec:109「`renderTableLines(headers, rows, opts)` = `tableLines({ headers, rows, ...opts })`」。
- **前置**：实现后。
- **步骤**：`renderTableLines(['a','b'],[['1','2']],{sep:'compact'})` 对 `tableLines({headers:['a','b'],rows:[['1','2']],sep:'compact'})`。
- **预期**：深相等。
- **判据**：`JSON.stringify(a)===JSON.stringify(b)`。

#### TC-LIN-03（边界）`toLines('')` 与 `toLines(null)` → `[]`
- **覆盖**：spec:213「`toLines(null)` \| 返回 `[]`」；spec:108「`toLines('')` → `[]`」。
- **前置**：实现后。
- **步骤**：`toLines('')`、`toLines(null)`。
- **预期**：均为空数组。
- **判据**：两次 `Array.isArray(x) && x.length===0`。

#### TC-LIN-04（边界）`toLines('a\nb\n')` → `['a','b']`
- **覆盖**：spec:108。
- **前置**：实现后。
- **步骤**：直接调用。
- **预期**：两元素，末尾空行被裁掉。
- **判据**：`JSON.stringify(toLines('a\nb\n'))==='["a","b"]'`。

#### TC-LIN-05（边界）CRLF→LF
- **覆盖**：spec:108「`toLines('a\r\nb')` → `['a','b']`」。
- **前置**：实现后。
- **步骤**：`toLines('a\r\nb')`。
- **预期**：`['a','b']`，无 `\r`。
- **判据**：`JSON.stringify(x)==='["a","b"]'`。

#### TC-LIN-06（边界）多个尾空行裁剪
- **覆盖**：spec:86「`trimEnd()`」；spec:108。
- **前置**：实现后。
- **步骤**：`toLines('a\nb\n\n\n')`。
- **预期**：`['a','b']`。
- **判据**：`JSON.stringify(x)==='["a","b"]'`。

### 5.5 `code` / `hr`（TC-COD）

#### TC-COD-01（正）`code(lang, value)` 产出单围栏块
- **覆盖**：spec:78「产出 `` ```lang\n<value>\n``` `` 单块」。
- **前置**：实现后。
- **步骤**：`code('js','const a=1')`。
- **预期**：`'```js\nconst a=1\n```'`。
- **判据**：整串严格相等。

#### TC-COD-02（负）`value` 含围栏行 → `CODE_FENCE`，不自动改写
- **覆盖**：spec:212「`code()` 的 value 含 ```` ``` ```` 行 \| 抛 `RenderError`（`code: 'CODE_FENCE'`）；不做自动改写」。
- **前置**：实现后。
- **步骤**：`code('js','a\n```\nb')`（try/catch）。
- **预期**：抛 `RenderError`，`code==='CODE_FENCE'`；无静默返回。
- **判据**：`e.code==='CODE_FENCE'` 且 调用未返回字符串。

#### TC-COD-03（正）`hr()` → `---`
- **覆盖**：spec:79「`hr()` \| 产出 `---`」。
- **前置**：实现后。
- **步骤**：`hr()`。
- **预期**：`'---'`。
- **判据**：`hr()==='---'`。

### 5.6 行内（TC-INL）

#### TC-INL-01（正）`text/bold/italic/inlineCode/link` 输出
- **覆盖**：spec:83「`text/bold/italic/inlineCode/link` … 返回字符串；只做必要转义」；spec:281 D2（逐字形态裁定）；spec:117「`.para(\`生成：${bold(at)}\`)`」。
- **前置**：实现后。
- **步骤**：`text('x')`、`bold('b')`、`italic('i')`、`inlineCode('c')`、`inlineCode('a`b')`、`link('L','u')`。
- **预期**：`'x'`、`'**b**'`、`'*i*'`、`` '`c`' ``、`` '`` a`b ``' ``、`'[L](u)'`。
- **判据**：逐项严格相等（spec §12 D2 已冻结分隔符）。

#### TC-INL-02（负）`link` 标签含 `]` 或 URL 含 `)`/换行 → `INLINE_LINK`
- **覆盖**：spec:281 D2「label 含 `]` 或 url 含 `)`/换行 → `RenderError('INLINE_LINK')`」；spec:286 D7（抛错而非静默转义）。
- **前置**：实现后。
- **步骤**：分别调用 `link('a]b','u')`、`link('a','u)v')`、`link('a','u\nv')`（各 try/catch）。
- **预期**：三次都抛 `RenderError`，`code==='INLINE_LINK'`；无静默输出。
- **判据**：三次 `e.code==='INLINE_LINK'`。

### 5.7 文档 `renderDocument` / `md()`（TC-DOC）

#### TC-DOC-01（边界）`renderDocument` 末尾恰一个 `\n`
- **覆盖**：spec:84「`renderBlocks(blocks)` + 保证末尾恰一个 `\n`」；spec:214。
- **前置**：实现后。
- **步骤**：`renderDocument([para('x')])` 与 `renderDocument([])`。
- **预期**：`'x\n'`（非 `'x'`、非 `'x\n\n'`）；空输入 `''`（spec §12 D1 已冻结）。
- **判据**：`renderDocument([para('x')])==='x\n' && renderDocument([])===''`。

#### TC-DOC-02（边界）`md()` 未调用任何方法 → `''`
- **覆盖**：spec:214「`md()` 未调用任何方法 \| `toString()` 返回 `''`（不是 `'\n'`）」。
- **前置**：实现后。
- **步骤**：`md().toString()`。
- **预期**：空串。
- **判据**：`md().toString()===''`。

#### TC-DOC-03（正）`md()` 链 `toString()` 等价 `renderDocument`
- **覆盖**：spec:114-115「`toString()` 按 `renderDocument` 输出：块间以 `\n` 连接、末尾恰一个 `\n`」。
- **前置**：实现后。
- **步骤**：比较 `md().h1('A').para('b').toString()` 与 `renderDocument([h1('A'),para('b')])`。
- **预期**：相等。
- **判据**：`a===b`。

#### TC-DOC-04（边界）`md()` 不自动插入空行
- **覆盖**：spec:116「**不自动插入空行**：需要空行处显式 `.blank()`」；spec:252 A3。
- **前置**：实现后。
- **步骤**：`md().h1('A').para('b').toString()`。
- **预期**：`'# A\nb\n'`，不含 `\n\n`。
- **判据**：`out==='# A\nb\n' && !out.includes('\n\n')`。

#### TC-DOC-05（边界）`renderBlocks` 仍不加尾换行（与 `renderDocument` 对照）
- **覆盖**：spec:29；spec:67 非目标。
- **前置**：实现后。
- **步骤**：`renderBlocks([para('x')])`。
- **预期**：`'x'`。
- **判据**：`renderBlocks([para('x')])==='x'`。

### 5.8 `md-table` 兼容（TC-MDT）

#### TC-MDT-01（边界）`md-table.renderTable` 委托 spaced，宽松分隔行字节不变
- **覆盖**：spec:121「改为委托 `table({ ..., sep: 'spaced' })`（保持其现有宽松分隔行与测试字节）」；spec:244 R6；[md-table.mjs:24-25](scripts/lib/md-table.mjs#L24)。
- **前置**：实现后。
- **步骤**：`renderTable(['a','b'],[])`；并跑 `node --test scripts/md-table.test.mjs`。
- **预期**：分隔行为 `'| --- | --- |'`；测试退出 0。
- **判据**：`renderTable(['a','b'],[]).split('\n')[1]==='| --- | --- |'` 且 `testStatus===0`。

#### TC-MDT-02（负）`md-table` 坏参仍 `IntakeError`、`exitCode===2`
- **覆盖**：spec:218「`md-table.renderTable` 传坏参 \| 仍抛 `IntakeError`、`exitCode === 2`（包装层转换）」；spec:121。
- **前置**：实现后。
- **步骤**：`renderTable(['a','b'],[['1']])`（try/catch）。
- **预期**：抛 `IntakeError`，`exitCode===2`。
- **判据**：`e instanceof IntakeError && e.exitCode===2`。

#### TC-MDT-03（边界）测试侧改用 `tableLines`，往返断言不变
- **覆盖**：AC8 spec:231「`scripts/md-table.test.mjs` 改用 `tableLines`」；spec:110。
- **前置**：实现后。
- **步骤**：`node --test scripts/md-table.test.mjs`；并读 `scripts/md-table.test.mjs` 与 `scripts/lib/md-table.mjs`。
- **预期**：测试绿；往返断言（`splitRow` 互逆）不变；测试与实现均无 `trimEnd().split`；实现用 `toLines`。
- **判据**：`testStatus===0 && !/trimEnd\(\)\.split/.test(readFileSync('scripts/md-table.test.mjs','utf8'))` 且 `!/trimEnd\(\)\s*\.split/.test(readFileSync('scripts/lib/md-table.mjs','utf8'))` 且 `/toLines/.test(readFileSync('scripts/lib/md-table.mjs','utf8'))`。

### 5.9 迁移 M2：`rule-report`（TC-M2）

#### TC-M2-01（正）M2：8 张表列数一致（AC5）
- **覆盖**：AC5 spec:228「每张表列数一致」；spec:146 M2；spec:33 八处。
- **前置**：§A.2 的 `tmp/tc-M2`；实现后。
- **步骤**：`node scripts/rule-report.mjs --rule evidence-before-conclusion --root tmp/tc-M2 --out tmp/tc-M2/out`；对生成物每块表用 `splitRow` 复算。
- **预期**：脚本退出 0；每块表格的表头列数 = 每条数据行列数。
- **判据**：对每个表格块：`headerCells.length===rowCells.length` 对所有数据行成立；任一不等即失败。

#### TC-M2-02（正）M2：标题层级/列表结构正确，无手写分隔行
- **覆盖**：spec:146「标题/列表改块函数或 `md()`」；spec:55 G1「调用点不再手写前缀」。
- **前置**：§A.2；实现后。
- **步骤**：读生成物与 `scripts/rule-report.mjs` 源。
- **预期**：标题以 `# ` / `## ` / `### ` 开头；列表以 `- ` / `n. ` 开头；源文件不再出现 `'|---'` 字面量。
- **判据**：生成物标题/列表前缀正则命中 且 `!/'\|---\s*\|/.test(readFileSync('scripts/rule-report.mjs','utf8'))`（以扫描器为准）。

#### TC-M2-03（边界）M2：`{raw}` 保留行内代码（R1）
- **覆盖**：spec:239 R1「`{ raw }` 单元格 + 行内组件」；spec:103。
- **前置**：§A.2；生成物含 `scs eval rule --file` 单元格（token 成本行）。
- **步骤**：复算该单元格的 `splitRow`。
- **预期**：单元格含裸反引号，未整体被转义成 `` \` ``。
- **判据**：单元格文本含 `` ` `` 且不含 `` \` ``。

### 5.10 迁移 M3：`rule-cross`（TC-M3）

#### TC-M3-01（正）M3：整篇结构正确，无 `trimEnd().split`
- **覆盖**：AC5 spec:228；spec:147「整篇改 `md()`；表格改 `table`，删 `trimEnd().split`」。
- **前置**：§A.3 的 `tmp/tc-M3`；实现后。
- **步骤**：`node scripts/rule-cross.mjs report --out tmp/tc-M3/out`；对生成物复算每表列数；读源码。
- **预期**：标题/引用/列表/表格结构完整；各表列数一致；`scripts/rule-cross.mjs` 无 `trimEnd().split`。
- **判据**：各表列数一致 且 `!/trimEnd\(\)\.split/.test(readFileSync('scripts/rule-cross.mjs','utf8'))`。

#### TC-M3-02（边界）M3：无可比两模型 → `- 暂无可比的两个模型`
- **覆盖**：spec:147（M3 迁移动作）；[rule-cross.mjs:172](scripts/rule-cross.mjs#L172)「`['- 暂无可比的两个模型']`」（节选）。
- **前置**：§A.3，仅放 1 个模型。
- **步骤**：生成报告。
- **预期**：含该行；该处表格不存在也不产生错列。
- **判据**：`out.includes('- 暂无可比的两个模型')`。

### 5.11 迁移 M4：`rule-report-index`（TC-M4）

#### TC-M4-01（正）M4：标题/引用/链接列表/表格结构正确
- **覆盖**：AC5 spec:228；spec:148「整篇改 `md()`；链接用 `link()`」；spec:56。
- **前置**：§A.4 的 `tmp/tc-M4/out`；实现后。
- **步骤**：`node scripts/rule-report-index.mjs --dir tmp/tc-M4/out`；读 `index.md`。
- **预期**：链接为 `[n](path)`；表格列数一致；标题层级正确。
- **判据**：`/\[[^\]]+\]\([^)]+\)/` 命中 且 各表列数一致。

#### TC-M4-02（边界）M4：无跨模型数据 → `- 暂无跨模型数据`
- **覆盖**：spec:148（M4 迁移动作）；[rule-report-index.mjs:61](scripts/rule-report-index.mjs#L61)「`['- 暂无跨模型数据']`」（节选）。
- **前置**：§A.4，`tmp/tc-M4/out` 不放 `cross-model-report.md`。
- **步骤**：生成 `index.md`。
- **预期**：含该行。
- **判据**：`out.includes('- 暂无跨模型数据')`。

### 5.12 迁移 M5：`rule-questions`（TC-M5）

#### TC-M5-01（正）M5：两张表列数一致 + 标题
- **覆盖**：AC5 spec:228；spec:149「表头/行改 `table`」；spec:36 两处表头。
- **前置**：§A.5；实现后。
- **步骤**：`writeMatrixArtifacts('evidence-before-conclusion','tmp/tc-M5')`；读生成物。
- **预期**：叶子表 9 列、未决词表 5 列；每数据行列数一致；标题 `# … 矩阵`。
- **判据**：两表 `headerCells.length` 分别 `===9` 与 `===5`，且数据行列数与其表头相等。

#### TC-M5-02（边界）M5：未决词为空 → 仅表头 + 分隔行
- **覆盖**：spec:149（M5 迁移动作：表头/行改 `table`）。
- **前置**：§A.5，构造空 `unresolvedWords`。
- **步骤**：生成并复算第二张表。
- **预期**：第二张表只有表头与分隔行。
- **判据**：第二表数据行数 `===0` 且表头列数 `===5`。

### 5.13 迁移 M6：`renderObservation` 逐字节（TC-M6）

#### TC-M6-01（正）M6：`renderObservation` 逐字节不变（AC4）
- **覆盖**：AC4 spec:227；spec:150「**输出逐字节不变**」；spec:165；[write.test.mjs:31](tools/observation-check/write.test.mjs#L31)；[golden.test.mjs:16](tools/observation-check/golden.test.mjs#L16)「`const EXPECTED = readFileSync(join(DIR, 'observation-r3.expected.md'), 'utf8')`」。
- **前置**：**golden 来源**：既有 `golden.test.mjs`（人工确认的 `golden/observation-r3.expected.md`），以及 `write.test.mjs:31` 的自指断言。实现后。
- **步骤**：`node --test tools/observation-check/write.test.mjs tools/observation-check/golden.test.mjs`。
- **预期**：两套测试均退出 0；`RenderMismatch` 无新增；golden 按 `checkRendered` 归一化口径相等（spec §12 D9）。
- **判据**：`status===0` 且 TAP `# fail 0`。

#### TC-M6-02（正）M6：两张表列数一致
- **覆盖**：spec:150；spec:165「只把两张表的行构造换成 `tableLines({ sep:'compact' })`」。
- **前置**：实现后，用 fixture `doc()`。
- **步骤**：`renderObservation(doc())` 后 `splitRow` 复算 items 表（3 列）与 open 表（4 列）。
- **预期**：每行列数 = 表头列数。
- **判据**：items 表 `cells.length===3`，open 表 `cells.length===4`。

#### TC-M6-03（边界）M6：末尾不加换行
- **覆盖**：spec:165「末尾不加换行」；[checks.mjs:185](tools/observation-check/checks.mjs#L185)「`return lines.join('\n')`」。
- **前置**：实现后。
- **步骤**：`renderObservation(doc())` 检查末字符。
- **预期**：不以 `\n` 结尾。
- **判据**：`!out.endsWith('\n')`。

### 5.14 迁移 M7：`ledger` 逐字节（TC-M7）

#### TC-M7-01（正）M7：3 份 assets 逐字节不变（AC3）
- **覆盖**：AC3 spec:226；spec:151「3 份 assets 逐字节不变」；spec:164；[ledger.test.mjs:90](tools/docgen/builders/agents/test/ledger.test.mjs#L90)。
- **前置**：**golden 来源**：磁盘 `skills/parliament-ledger/assets/{delivery-audit,issue-card,round-check}.md` 现有字节（本次 Glob 结果）；实现后。
- **步骤**：`node --test tools/docgen/builders/agents/test/ledger.test.mjs`。
- **预期**：退出 0；L-TC-12 绿。
- **判据**：`status===0` 且 stdout 含 `L-TC-12` 且无失败。

#### TC-M7-02（边界）M7：紧凑分隔行 `|---|---|` 保留
- **覆盖**：spec:164「分隔行仍为 `|---|---|`」；[ledger.mjs:63](tools/docgen/builders/agents/ledger.mjs#L63)。
- **前置**：实现后。
- **步骤**：`renderTemplate(tpl)`（真实模板）取每张表的分隔行。
- **预期**：分隔行匹配 `|` 间无空格的 `|---|---|` 形态。
- **判据**：分隔行正则 `/^\|-{3}(\|-{3})+\|$/` 命中。

#### TC-M7-03（边界）M7：结构可重写但字节相等、尾单换行
- **覆盖**：spec:164「最终字符串必须与现有 assets 逐字节相等」；[ledger.mjs:68](tools/docgen/builders/agents/ledger.mjs#L68)「`return out.join('\n').replace(/\n+$/, '') + '\n'`」。
- **前置**：实现后。
- **步骤**：`renderAll()` 与磁盘逐份比对。
- **预期**：每份 `text===disk`；末尾恰一个 `\n`。
- **判据**：每份相等 且 `endsWith('\n') && !endsWith('\n\n')`。

### 5.15 逐字节敏感面复跑：AC2 / AC3 / AC4（TC-BYT）

#### TC-BYT-01（正）AC2：5 份 rule 投影逐字节不变
- **覆盖**：AC2 spec:225；spec:163。
- **前置**：实现后。
- **步骤**：`node --test tools/docgen/render/render.test.mjs`。
- **预期**：退出 0；stdout 无 `DIFF`。
- **判据**：`status===0` 且 `!/DIFF/.test(stdout)`。

#### TC-BYT-02（正）AC3：3 份 ledger assets 逐字节不变
- **覆盖**：AC3 spec:226；spec:164。
- **前置**：实现后。
- **步骤**：`node --test tools/docgen/builders/agents/test/ledger.test.mjs`。
- **预期**：退出 0；L-TC-12 绿。
- **判据**：`status===0` 且 stdout 含 `L-TC-12`。

#### TC-BYT-03（正）AC4：observation 逐字节 + `RenderMismatch` 不新增
- **覆盖**：AC4 spec:227；spec:165。
- **前置**：实现后。
- **步骤**：`node --test tools/observation-check/write.test.mjs`。
- **预期**：退出 0；无新增 `RenderMismatch` 失败。
- **判据**：`status===0` 且 TAP `# fail 0`。

### 5.16 扫描器（TC-SCN）

#### TC-SCN-01（正）干净仓 → exit 0 + 首行格式
- **覆盖**：AC1 spec:224；spec:200「首行固定为 `markdown-generation ok（N 个文件 / M 条豁免）`」。
- **前置**：M2–M7 已迁移、allowlist 已配；实现后。
- **步骤**：`node scripts/check-markdown-generation.mjs`。
- **预期**：退出 0；首行匹配固定格式；`exempted` 含 View 实现与扫描器自身，且理由非空。
- **判据**：`status===0 && /^markdown-generation ok（\d+ 个文件 \/ \d+ 条豁免）$/.test(firstLine)` 且 `exempted.some(e=>/tools\/docgen\/render\/index\.mjs/.test(e.file) && e.reason?.trim())` 且 `exempted.some(e=>/scripts\/check-markdown-generation\.mjs/.test(e.file) && e.reason?.trim())`（spec §12.1 自指两项）。

#### TC-SCN-02（负）黑名单命中 → exit 1 + `hits`
- **覆盖**：AC1 spec:224；spec:194-197 黑名单；spec:215「命中即失败」；spec:282 D3（导出 `scanText`）。
- **前置**：实现后；`scanText` 可从脚本导入。
- **步骤**：`scanText("const x = '|---|'", {file:'scripts/probe.mjs', allowlist:[]})`；另把同样文本写入 `tmp/tc-scan/scripts/probe.mjs` 后跑 `--root tmp/tc-scan`。
- **预期**：函数返回 `hits` 非空，含 `{file,line,rule}`；CLI 对该样本 exit 1。
- **判据**：`hits.length>0 && hits[0].file==='scripts/probe.mjs' && Number.isInteger(hits[0].line) && typeof hits[0].rule==='string'` 且 CLI `status===1`。

#### TC-SCN-03（负）allowlist 缺理由 → exit 1
- **覆盖**：spec:198「allowlist（文件 → 理由，缺理由即失败）」；spec:216「只允许'加带理由的 allowlist 项'」；spec:282 D3。
- **前置**：实现后；`scanText` 可直接注入 allowlist。
- **步骤**：`scanText("const x = '|---|'", {file:'scripts/x.mjs', allowlist:[{file:'scripts/x.mjs'}]})`。
- **预期**：判定失败（`ok===false` 或抛错），并指出该项缺 `reason`。
- **判据**：`r.ok===false && r.hits.length>0`（或等价失败信号）。

#### TC-SCN-04（正）`--json` 结构契约
- **覆盖**：spec:190「`{ ok, scanned, hits:[{file,line,rule}], exempted }`」；AC10 spec:233。
- **前置**：实现后。
- **步骤**：`node scripts/check-markdown-generation.mjs --json > tmp/tc-scan/out.json`。
- **预期**：JSON 含四键；`ok` 布尔、`scanned` 整数、`hits` 数组、`exempted` 数组。
- **判据**：`typeof j.ok==='boolean' && Number.isInteger(j.scanned) && Array.isArray(j.hits) && Array.isArray(j.exempted)`。

#### TC-SCN-05（负）未知参数 → exit 2
- **覆盖**：spec:199「2 = 入参错误（未知参数）」。
- **前置**：实现后。
- **步骤**：`node scripts/check-markdown-generation.mjs --bogus`。
- **预期**：退出 2。
- **判据**：`status===2`。

#### TC-SCN-06（边界）`scanned === 0` → exit 1（失能守卫）
- **覆盖**：spec:217「扫描器自身扫不到文件 \| `scanned === 0` 时 exit 1」；spec:282 D3（`--root`）。
- **前置**：实现后；`tmp/tc-scan/empty` 为空目录。
- **步骤**：`node scripts/check-markdown-generation.mjs --root tmp/tc-scan/empty --json`。
- **预期**：`scanned===0` 且退出 1。
- **判据**：`j.scanned===0 && status===1`。

#### TC-SCN-07（边界）`--json` stdout 纯 JSON
- **覆盖**：spec:190；spec:202「先以 `--json` … 跑一轮人工核对」。
- **前置**：实现后。
- **步骤**：`node scripts/check-markdown-generation.mjs --json > tmp/tc-scan/o.json 2> tmp/tc-scan/e.txt`；`JSON.parse` 解析。
- **预期**：解析成功；人类文本不混入 stdout。
- **判据**：`JSON.parse(readFileSync('tmp/tc-scan/o.json','utf8'))` 不抛异常。

#### TC-SCN-08（正）接入 `npm run check`：输出含 `markdown-generation ok`
- **覆盖**：AC6 spec:229；spec:200；[check-all.mjs:631-636](scripts/check-all.mjs#L631)。
- **前置**：实现后，`check-all.mjs` 已加 `runCheck('markdown-generation', 'check-markdown-generation.mjs', /^markdown-generation ok/)`。
- **步骤**：`npm run check`。
- **预期**：退出 0；stdout 含 `markdown-generation ok`。
- **判据**：`status===0 && /markdown-generation ok/.test(stdout)`。

#### TC-SCN-09（负）范围跳过：test / docs / skills / tmp 内命中不计
- **覆盖**：spec:193「跳过 `node_modules/`、`docs/`、`skills/`、`tools/**/test/**`、`fixtures/`、`.git/`、`.superpowers/`、`tmp/`、`*.test.mjs`；`bak_skill/` 不整体跳过，按文件进 allowlist」；spec:285 D6。
- **前置**：同 TC-SCN-02 的纯函数。
- **步骤**：对 `tools/x/test/a.mjs`、`docs/a.mjs`、`skills/a.mjs`、`tmp/tc-x.mjs` 各传含 `'|---'` 的样本；再对 `bak_skill/rule-inspector/scripts/gen-rule-checklist.mjs` 传同型样本但带 §12.1 allowlist。
- **预期**：前四个均不计命中；`bak_skill` 那份因 allowlist 也不计命中。
- **判据**：前四次 `hits.length===0`；第五次 `hits.length===0 && exempted.some(e=>/gen-rule-checklist/.test(e.file))`。

#### TC-SCN-10（正）AC8：`trimEnd().split` 0 命中
- **覆盖**：AC8 spec:231「扫描器黑名单该模式 0 命中」；spec:197。
- **前置**：M3/M4/M5/MDT 已迁移；实现后。
- **步骤**：`node scripts/check-markdown-generation.mjs --json`。
- **预期**：`hits` 中无 `rule` 含 `trimEnd` 的条目。
- **判据**：`j.hits.every(h=>!/trimEnd/.test(h.rule))`。

### 5.17 豁免理由：AC10（TC-EXM）

#### TC-EXM-01（正）M8 试点脚本 allowlist 理由非空
- **覆盖**：AC10 spec:233「`exempted[]` 每项含 `file` 与 `reason` 非空」；spec:152 M8。
- **前置**：实现后。
- **步骤**：读 `--json` 的 `exempted`，筛 `file` 含 `run-pilot`（`tools/review-ledger/scripts/run-pilot.mjs`）。
- **预期**：存在该项，`reason.trim()!==''`。
- **判据**：`exempted.some(e=>/run-pilot/.test(e.file) && e.reason?.trim())`。

#### TC-EXM-02（正）M12 allowlist 理由非空
- **覆盖**：AC10；spec:156「M12 … **P2 豁免** … 登记 allowlist 并写理由」。
- **前置**：实现后。
- **步骤**：筛 `file` 含 `sections.mjs`。
- **预期**：`reason` 非空且含 baseline 语义关键词。
- **判据**：`exempted.some(e=>/sections\.mjs/.test(e.file) && e.reason?.trim() && /baseline/i.test(e.reason))`。

#### TC-EXM-03（正）M13 + specTestCaseGate allowlist 理由非空
- **覆盖**：AC10；spec:157「M13 … **P2 豁免** … 删除属 S2 修订」；spec:297（specTestCaseGate 豁免）。
- **前置**：实现后。
- **步骤**：筛 `file` 含 `observation-check/render.mjs` 与 `specTestCaseGate.mjs`。
- **预期**：两项均存在，`reason` 非空。
- **判据**：`exempted.some(e=>/observation-check\/render\.mjs/.test(e.file) && e.reason?.trim())` 且 `exempted.some(e=>/specTestCaseGate\.mjs/.test(e.file) && e.reason?.trim())`。

#### TC-EXM-04（正）M9–M11 归档 allowlist 各自理由非空
- **覆盖**：AC10；spec:153 M9（`gen-rule-checklist.mjs`）、spec:154 M10（`lessons.mjs`）、spec:155 M11（`review-init.mjs`）。
- **前置**：实现后。
- **步骤**：读 `--json` 的 `exempted`，分别筛 `bak_skill/rule-inspector/scripts/gen-rule-checklist.mjs`、`bak_skill/managing-lessons-store/scripts/lessons.mjs`、`bak_skill/review-loop/scripts/review-init.mjs`。
- **预期**：M9、M10、M11 各自存在一条 allowlist 项，且每条 `reason.trim()!==''`。
- **判据**：对三份文件分别 `exempted.find(e=>e.file.includes(f))?.reason?.trim()` 均为真值（三个独立断言，缺一即失败）。

### 5.18 依赖不变：AC7（TC-DEP）

#### TC-DEP-01（边界）`package.json` 依赖段不变，scripts 可加别名
- **覆盖**：AC7 spec:230「不新增运行时依赖：`dependencies`/`devDependencies` 逐键不变」；spec:258 A9。
- **前置**：实现前 `package.json` 的 `dependencies`/`devDependencies` 基线（当前文件无这两段，见 [package.json:1](package.json#L1)）。
- **步骤**：`git diff -U0 -- package.json`；读 `dependencies`/`devDependencies`。
- **预期**：diff 中非 `scripts` 段的变更行为 0；两依赖段键值不变（当前均不存在）；`scripts` 段允许新增 `check:markdown`。
- **判据**：`JSON.stringify(depsBefore)===JSON.stringify(depsAfter)` 且 `JSON.stringify(devDepsBefore)===JSON.stringify(devDepsAfter)` 且 `git diff -U0 -- package.json` 的 `^[-+]` 行不落在 `scripts` 段以外。

### 5.19 回归（TC-REG）

#### TC-REG-01（正）`npm run check` 全绿（含新扫描器段）
- **覆盖**：AC6 spec:229；spec:182 门禁第 5 步。
- **前置**：实现后；§5.15 三项逐字节测试已绿。
- **步骤**：`npm run check`。
- **预期**：退出 0；末行 `check 全部通过`；含 `markdown-generation ok`。
- **判据**：`status===0 && /check 全部通过/.test(stdout) && /markdown-generation ok/.test(stdout)`。

## 6 总表（69 例）

| # | 编号 | 类型 | 覆盖 | 关键预期 |
|---|---|---|---|---|
| 1 | TC-FIX-01 | 边界 | spec:3/18 | 夹具落 `tmp/`，真数据树指纹不变 |
| 2 | TC-FIX-02 | 边界 | spec:241 | 三目录只读，sha 全等 |
| 3 | TC-BLK-01 | 正 | spec:73/77 | 8 块函数输出不变 |
| 4 | TC-BLK-02 | 正 | spec:29/67 | `renderBlocks` 不加尾换行 |
| 5 | TC-BLK-03 | 负 | index.mjs:27 | 未知块类型抛错 |
| 6 | TC-TBL-01 | 正 | spec:80/101/104 | compact 缺省 + 尾单换行 |
| 7 | TC-TBL-02 | 负 | spec:100/208 | `TABLE_WIDTH` 含行号/列数 |
| 8 | TC-TBL-03 | 负 | spec:209 | 空/非数组 headers → `TABLE_HEADERS` |
| 9 | TC-TBL-04 | 负 | spec:210 | 非法 align → `TABLE_ALIGN` |
| 10 | TC-TBL-05 | 正 | spec:17/121 | spaced → `\| --- \|` |
| 11 | TC-TBL-06 | 边界 | spec:16/101 | 显式 compact 与缺省逐字节等价 |
| 12 | TC-TBL-07 | 正 | spec:102 | align compact 映射 |
| 13 | TC-TBL-08 | 正 | spec:103/283 | `{raw}` 原样；裸 `\|` → `TABLE_RAW_PIPE` |
| 14 | TC-TBL-09 | 边界 | spec:211 | 无 raw 对象按 `String()` 转义不丢列 |
| 15 | TC-TBL-10 | 正 | spec:80/103 | 竖线/反斜杠/反引号/换行转义 |
| 16 | TC-TBL-11 | 边界 | spec:100/104 | 空 rows 仅表头+分隔行 |
| 17 | TC-LIN-01 | 正 | spec:81/109 | `tableLines`=`toLines(table)` |
| 18 | TC-LIN-02 | 正 | spec:82/109 | `renderTableLines` 等价 |
| 19 | TC-LIN-03 | 边界 | spec:213/108 | `''`/`null` → `[]` |
| 20 | TC-LIN-04 | 边界 | spec:108 | 尾换行裁剪 |
| 21 | TC-LIN-05 | 边界 | spec:108 | CRLF→LF |
| 22 | TC-LIN-06 | 边界 | spec:86/108 | 多尾空行裁剪 |
| 23 | TC-COD-01 | 正 | spec:78 | `code` 单围栏 |
| 24 | TC-COD-02 | 负 | spec:212 | 含围栏 → `CODE_FENCE` |
| 25 | TC-COD-03 | 正 | spec:79 | `hr` → `---` |
| 26 | TC-INL-01 | 正 | spec:83/117 | 行内函数输出 |
| 27 | TC-INL-02 | 负 | spec:281/286 | 非法 link 字符 → `INLINE_LINK` |
| 28 | TC-DOC-01 | 边界 | spec:84/214 | 末尾恰一个 `\n` |
| 29 | TC-DOC-02 | 边界 | spec:214 | 空链 → `''` |
| 30 | TC-DOC-03 | 正 | spec:114-115 | `md()` 等价 `renderDocument` |
| 31 | TC-DOC-04 | 边界 | spec:116/252 | 不自动插空行 |
| 32 | TC-DOC-05 | 边界 | spec:29/67 | `renderBlocks` 无尾换行 |
| 33 | TC-MDT-01 | 边界 | spec:121/244 | spaced 字节不变 |
| 34 | TC-MDT-02 | 负 | spec:218/121 | 坏参 `IntakeError` exit 2 |
| 35 | TC-MDT-03 | 边界 | AC8/spec:110 | 测试侧改 `tableLines`，往返不变 |
| 36 | TC-M2-01 | 正 | AC5/spec:146 | 8 表列数一致 |
| 37 | TC-M2-02 | 正 | spec:146/55 | 标题/列表结构，无手写分隔行 |
| 38 | TC-M2-03 | 边界 | spec:239/103 | `{raw}` 保留行内代码 |
| 39 | TC-M3-01 | 正 | AC5/spec:147 | 整篇结构，无 `trimEnd().split` |
| 40 | TC-M3-02 | 边界 | spec:147 / rule-cross:172 | 无可比模型分支 |
| 41 | TC-M4-01 | 正 | AC5/spec:148 | 链接/表格结构 |
| 42 | TC-M4-02 | 边界 | spec:148 / rule-report-index:61 | 无跨模型分支 |
| 43 | TC-M5-01 | 正 | AC5/spec:149 | 两表 9/5 列 |
| 44 | TC-M5-02 | 边界 | spec:149 | 空未决词仅表头 |
| 45 | TC-M6-01 | 正 | AC4/spec:150/165 | observation 逐字节 |
| 46 | TC-M6-02 | 正 | spec:150/165 | 两表 3/4 列 |
| 47 | TC-M6-03 | 边界 | spec:165 | 末尾不加换行 |
| 48 | TC-M7-01 | 正 | AC3/spec:151/164 | 3 assets 逐字节 |
| 49 | TC-M7-02 | 边界 | spec:164 | 紧凑分隔行保留 |
| 50 | TC-M7-03 | 边界 | spec:164 | 字节相等，尾单换行 |
| 51 | TC-BYT-01 | 正 | AC2/spec:225 | 5 投影 `DIFF` 0 |
| 52 | TC-BYT-02 | 正 | AC3/spec:226 | L-TC-12 绿 |
| 53 | TC-BYT-03 | 正 | AC4/spec:227 | 无新 `RenderMismatch` |
| 54 | TC-SCN-01 | 正 | AC1/spec:200 | exit 0 + 首行格式 |
| 55 | TC-SCN-02 | 负 | AC1/spec:194-197 | 命中 → exit 1 + hits |
| 56 | TC-SCN-03 | 负 | spec:198/216 | 缺理由 → exit 1 |
| 57 | TC-SCN-04 | 正 | spec:190/233 | `--json` 四键 |
| 58 | TC-SCN-05 | 负 | spec:199 | 未知参数 → exit 2 |
| 59 | TC-SCN-06 | 边界 | spec:217 | `scanned===0` → exit 1 |
| 60 | TC-SCN-07 | 边界 | spec:190 | stdout 纯 JSON |
| 61 | TC-SCN-08 | 正 | AC6/spec:229 | `npm run check` 含 `markdown-generation ok` |
| 62 | TC-SCN-09 | 负 | spec:193 | 跳过范围命中不计 |
| 63 | TC-SCN-10 | 正 | AC8/spec:231 | `trimEnd` 0 命中 |
| 64 | TC-EXM-01 | 正 | AC10/spec:152 | M8 理由非空 |
| 65 | TC-EXM-02 | 正 | AC10/spec:156 | M12 理由非空 |
| 66 | TC-EXM-03 | 正 | AC10/spec:157 | M13 理由非空 |
| 67 | TC-EXM-04 | 正 | AC10/spec:153-155 | M9–M11 理由非空 |
| 68 | TC-DEP-01 | 边界 | AC7/spec:230 | 依赖段不变 |
| 69 | TC-REG-01 | 正 | AC6/spec:229 | `npm run check` 全绿 |

> 说明：TC-REG-01（#69）与 TC-SCN-08（#61）都验 AC6，TC-REG-01 追加“末行 `check 全部通过`”。总表 69 行与用例正文一一对应。

## 7 覆盖账

### 7.1 AC1–AC10 逐条映射

| AC | 判据（spec 行） | 主用例 | 支撑/反例 |
|---|---|---|---|
| AC1 | spec:224 | TC-SCN-01、TC-SCN-02 | TC-SCN-03、TC-SCN-10 |
| AC2 | spec:225 | TC-BYT-01 | TC-BLK-01、TC-BYT-03 |
| AC3 | spec:226 | TC-BYT-02、TC-M7-01 | TC-M7-02、TC-M7-03 |
| AC4 | spec:227 | TC-BYT-03、TC-M6-01 | TC-M6-03、TC-FIX-02 |
| AC5 | spec:228 | TC-M2-01、TC-M3-01、TC-M4-01、TC-M5-01 | TC-M2-02、TC-M6-02 |
| AC6 | spec:229 | TC-REG-01、TC-SCN-08 | TC-SCN-01 |
| AC7 | spec:230 | TC-DEP-01 | — |
| AC8 | spec:231 | TC-SCN-10 | TC-MDT-03、TC-M3-01 |
| AC9 | spec:232 | TC-BLK-01/02、TC-TBL-01..11、TC-LIN-01..06、TC-COD-01..03、TC-INL-01、TC-DOC-01..05 | TC-MDT-01 |
| AC10 | spec:233 | TC-EXM-01..04 | TC-SCN-04 |

### 7.2 失败面覆盖（§7 + §12.2，13 行）

| 情况（spec 行） | 用例 |
|---|---|
| `table` 列数不一致（spec:208） | TC-TBL-02 |
| `headers` 为空 / 非数组（spec:209） | TC-TBL-03 |
| `align` 取值非法（spec:210） | TC-TBL-04 |
| 单元格为对象但无 `raw` 键（spec:211） | TC-TBL-09 |
| `code()` 的 value 含围栏行（spec:212） | TC-COD-02 |
| `toLines(null)`（spec:213） | TC-LIN-03 |
| `md()` 未调用任何方法（spec:214） | TC-DOC-02 |
| 逐字节面因组件改动漂移（spec:215） | TC-M6-01、TC-M7-01、TC-BYT-01/02/03（测试红即停，禁止改测试放宽） |
| 扫描器误报（spec:216） | TC-SCN-03、TC-EXM-01..04（只允许加带理由 allowlist） |
| 扫描器自身扫不到文件（spec:217） | TC-SCN-06 |
| `link` 非法字符（spec §12.2） | TC-INL-02 |
| `{raw}` 裸竖线破表（spec §12.2） | TC-TBL-08 |
| `md-table.renderTable` 传坏参（spec:218） | TC-MDT-02 |

### 7.3 分支统计

正 33 / 负 11 / 边界 25；负 + 边界 = 36 ≥ 正 33。

### 7.4 不可机械验证项（验收债）

> 第 1 轮互审后，原“扫描器未导出纯函数”“行内分隔符未冻结”“`renderDocument([])` 冲突”“`{raw}` 裸竖线”“M7 接法”五项已由 spec §12 D1–D6 冻结，不再列为验收债。

| 项 | 原因 | 处置 |
|---|---|---|
| allowlist 理由“恰当性” | 机器只能判非空，判不了理由是否切题 | 转代码审查 |
| 标题/列表“语义正确” | 机器只判前缀形态，判不了内容归属 | 转代码审查（TC-M2-02 只判前缀） |
| `{raw}` 长期保留策略 | 属产品决策（PRD 开放问题） | 不设机械判据 |

## 8 两处易错点专项（重点复跑）

1. **分隔行风格**：`table` 缺省是紧凑 `|---|`（TC-TBL-01/06）；`md-table.renderTable` 仍是宽松 `| --- |`（TC-MDT-01）；`md-table` 坏参仍抛 `IntakeError`、`exitCode===2`（TC-MDT-02）。三者必须同时成立，防止“统一后把 md-table 也改成紧凑”或“包装层丢了 exitCode”。
2. **尾换行/空行**：`md()` 不自动插空行（TC-DOC-04）；`renderBlocks` 仍不加尾换行（TC-BLK-02/TC-DOC-05）；`renderDocument` 末尾恰一个 `\n`（TC-DOC-01）。三者并存，防止“用 renderDocument 统一时给 renderBlocks 也塞了尾换行”。

## 9 给开发的建议（剩余提示，不改 spec）

| 编号 | 提示 | 证据 | 处置 |
|---|---|---|---|
| G1 | `renderDocument([])` 期望值有潜在冲突 | spec:84、spec:85、spec:214 | **已裁定**：spec §12 D1，空输入返回 `''` |
| G2 | 行内函数逐字分隔符未在 spec 冻结 | spec:83 | **已裁定**：spec §12 D2 |
| G3 | `RenderError` 消息文案只规定“含第几行、实际列数与表头列数”，未冻结措辞 | spec:208 | 测试用宽松正则（TC-TBL-02），只锁 `code` |
| G4 | 扫描器无 `--root`/纯函数导出 | spec:190、spec:217、spec:193 | **已裁定**：spec §12 D3 |
| G5 | `{raw}` 单元格若含裸竖线会破坏列数 | spec:103 | **已裁定**：spec §12 D4（`TABLE_RAW_PIPE`） |
| G6 | M7 的 `table` 结果如何接 `renderBlocks` | spec:151、[index.mjs:16-29](tools/docgen/render/index.mjs#L16) | **已裁定**：spec §12 D5（`tableLines` → `raw`） |
| G7 | M9–M11 归档项是否都要进 allowlist、其理由来源未定 | spec:153-155、spec:198 | **已裁定**：spec §12.1 逐条给出理由 |

## 10 交付物自检（本席五条必答，逐行）

| # | 条目 | 判定 | 证据 |
|---|---|---|---|
| 1 | 交付物正文｜依据充分、来源多源 | hit | 依据锚来自 spec（`spec:3`–`spec:300`）与 [index.mjs:27](tools/docgen/render/index.mjs#L27)、[md-table.mjs:24](scripts/lib/md-table.mjs#L24)、[intake.mjs:8](scripts/lib/intake.mjs#L8)、[render.test.mjs:28](tools/docgen/render/render.test.mjs#L28)、[ledger.test.mjs:90](tools/docgen/builders/agents/test/ledger.test.mjs#L90)、[write.test.mjs:31](tools/observation-check/write.test.mjs#L31)、[.gitignore:28](.gitignore#L28)，≥2 个不同文件 |
| 2 | 交付物证据｜结论行各带依据锚 | hit | 每条用例「覆盖」带 `spec:N`；§1 每行带 `file:line`；§6 总表 69 行均有覆盖列 |
| 3 | 交付物正文｜术语有中文解释 | hit | §2 术语表 20 行，每行「中文解释」列非空 |
| 4 | 交付物正文｜无问题时显式写「全过、无问题」 | na | §9 仍有 G3（`RenderError` 消息措辞未冻结）与 §7.4 三条验收债，问题项非空，不触发“无问题时”条件；按席卡写 na 并给理由 |
| 5 | 交付物附录｜无问题时显式写「全过、无问题」 | na | 同上：§9 有 1 条未决提示、§7.4 有 3 条验收债，故不写「全过、无问题」 |

**禁止项自查**：未越界写入（只改本文件，未写 `progress.md` / `gate-record.md`，未改 `tools/`、`scripts/`、`skills/`、真数据）；证据栏无缺项；未代填他人签名（只署 senior-sdet）。

## 11 复跑命令（实现后逐条执行）

```bash
# 夹具见 §4；以下命令在仓库根，写盘只到 tmp/

# View 层
node --test tools/docgen/render/render.test.mjs            # AC2 / TC-BYT-01
node --test tools/docgen/render/view.test.mjs              # AC9（若并入 render.test.mjs 则跑该文件）
node --test scripts/md-table.test.mjs                      # TC-MDT-01/03

# 逐字节敏感面
node --test tools/docgen/builders/agents/test/ledger.test.mjs   # AC3 / TC-M7-01
node --test tools/observation-check/write.test.mjs              # AC4 / TC-M6-01

# 迁移结构
node scripts/rule-report.mjs --rule evidence-before-conclusion --root tmp/tc-M2 --out tmp/tc-M2/out
node scripts/rule-cross.mjs report --out tmp/tc-M3/out
node scripts/rule-report-index.mjs --dir tmp/tc-M4/out
node --input-type=module -e "import {writeMatrixArtifacts} from './scripts/rule-questions.mjs'; writeMatrixArtifacts('evidence-before-conclusion','tmp/tc-M5')"

# 扫描器
node scripts/check-markdown-generation.mjs
node scripts/check-markdown-generation.mjs --json

# 依赖与回归
git diff -- package.json
npm run check
```
