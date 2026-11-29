# 过期逻辑清理 —— 测试设计（testcase）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**`、`src/execution-matrix/` 整链（除 `check-agent`）、`src/observation-check/render.ts`、`src/observation-check/data.ts`、`check-case-assert.ts`、`check-quotes.ts`、`assert-pure-move.ts`、`scaffold-seat.ts`、`scripts/common/tools/search.mjs`、`policy/definitions/constraints.ts`、`specTestCaseGate.ts`、`templates/rule.md.tpl`、`docs/testRefFiles/spec-testcase-gate.md`、`models/agents/types/index.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **编写者**：`senior-sdet`（测试设计席）｜**独立性声明**：本席未参与该 spec 的撰写，也未参与任何被删对象的实现；本文件只写判据与命令，不改 spec、不改实现。
> **上游 spec**：`docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md`（下称 spec）
> **上游 PRD**：`docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md`（下称 PRD）
> **适用范围**：仓库 `d:\Seed\retro-skills`，分支 `feat/rule-agent-shared-infra` 上「过期逻辑清理」这一需求（spec §2.1 的批 A–F）。
> **回答目标**：删完之后，怎么用可照抄的命令判死「该删的删净了」「不该删的还在」「连带项都跟上了」「门禁与生成物零漂移」。
> **不适用**：CLI 参数 / 退出码 / 输出文案的语义变更；`scripts/` 转 TS；`docs/**` 历史记录内容；`output/**` 的生成逻辑本身。
> **用例总数**：63 条（上限 80，载体为 `### DLC-TC-NN` 标题，两位编号）。
> **版本**：第 3 版（2026-11-29 第 3 轮：按审计打回项 R-1/R-2/R-3/R-4/R-6/R-10 改 AC-7 ① 正则、批 F 的 10 文件 23 处、TC-01 工作树集合、V-11/V-12 改判「已消除」、覆盖索引补齐）。

---

## 0 约定

### 0.1 命令约定（全文统一）

1. **cwd**：所有步骤的第一步都是 `cd d:\Seed\retro-skills`（PowerShell 5）。
2. **不支持的语法**：不用 `&&`；多命令用 `;` 串联；取退出码用 `$LASTEXITCODE`。
3. **文本检索工具**：**全文统一用 PowerShell 5 内置的 `Select-String`**，不用 `rg`。理由：`rg` 是否装在目标机不可知，`Select-String` 随 PowerShell 5 必带；spec §6 里写 `rg -n` 的每条命令，语义 1:1 等价于本文件的 `Select-String`。
4. **两条检索函数**（同一会话内先执行一次，后续步骤默认可用）：

```powershell
cd d:\Seed\retro-skills
function Search-Code   { param([string]$Pattern) Select-String -Path (Get-ChildItem -Recurse -File src,scripts -Include *.ts,*.mjs).FullName -Pattern $Pattern }
function Search-Skills { param([string]$Pattern) Select-String -Path (Get-ChildItem -Recurse -File skills -Include *.md).FullName -Pattern $Pattern }
```

调用形态：`(Search-Code '不存在的符号').Count` → `0`。

5. **退出码断言形态**：`命令; "exit=$LASTEXITCODE"`，预期行即 `exit=0`。

### 0.2 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 活对象 | 运行时真有人读、或生成流程真会写的文件 / 数据 / 命令 |
| 孤儿 | 原引用者已被删除、自己还留着的文件（没人读也不报错） |
| 连带项 | 删一个对象时必须同批改掉的引用、登记、基线数字；漏改会让门禁判红 |
| 死豁免 | 豁免清单里那条被豁免的文件已经不存在，条目仍在 |
| 测试发现面 | `src/**` 下测试文件的个数；`npm run check` 要求它不得低于 `data/ts-baseline.json` 的 `testFiles` |
| testFiles | `data/ts-baseline.json:4` 的字段名，测试发现面基线的唯一来源 |
| 基线漂移 | 生成物字节或计数与 `data/ts-baseline.json` 记录值不一致 |
| 批 | 一次删完并单独提交的一组改动，是回退的最小单位（spec §0） |
| 分段数字 | 每批完成后应达到的 `# tests` / 测试文件数，用于定位是哪批漏了连带（spec §0） |
| 判据锚 | 结论所依据的「文件:行号」或「命令 + 输出」；本文件每条结论都带锚 |
| 红 / 绿 | 门禁退出码非 0 / 为 0；不指人读观感 |

### 0.3 数字与依据锚（本文件引用到的所有数字）

| 数字 | 含义 | 依据锚（文件:行 + 原文子串） | 复算命令（本席无跑命令权限，未由本席执行） |
|---|---|---|---|
| 80 | 删除前 `src/**` 测试文件数 | `data/ts-baseline.json:4`，原文 `"testFiles": 80,` | `(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count` |
| 1564 | 删除前测试条数（实测） | spec `:37`，原文「测试条数实测 = 1564」；同一行注明 `data/ts-baseline.json:3` 的 `"tests": 1584,` 是 11-28 旧采样 | `node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts" 2>&1 \| Select-String -Pattern '^# tests '` |
| 8 | 本次要删的 `src/**` 测试文件数 | spec `:118`，原文「删除 `src/**` 测试文件 **8** 个（`testFiles` 80 → 72）」 | TC-05 的 9 条路径里 8 条在 `src/` 下（第 5 条 `scripts/common/tools/search.mjs` 不在） |
| 72 | 删除后 `src/**` 测试文件数 | spec `:118` 同上；算式 80 − 8 | `(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count` |
| 65 | 删除的测试条数合计 | spec `:118`，原文「合计：删除测试 **65** 条」；`43 + 17 + 5` | TC-38 的 `# tests` 差值 |
| 1499 | 删除后测试条数 | spec `:62`，原文「`# tests` 1564 → 1499（−65）」 | 同 1564 的命令 |
| 75 / 73 / 72 | 分段测试文件数（批 A / C / D 后） | spec `:111-115` 表格「段后测试文件」列 | TC-12 / TC-28 / TC-36 |
| 1521 / 1504 / 1499 | 分段 `# tests`（批 A / C / D 后） | spec `:111-115` 表格「段后 `# tests`」列 | TC-62 / TC-63 / TC-38 |
| 19 | docgen gate 的 baseline 席数 | `scripts/check-all.mjs:277`，原文 `const baselineN = BASELINE_RULES.length + agentPaths().length` | `npm run agents:gate` |
| 5 → 3 | `check-markdown-generation.mjs` 文件级豁免条数 | `scripts/common/checks/check-markdown-generation.mjs:25-29`（5 条无 `rule` 键的条目） | TC-33 的解析脚本 |
| 10 | 删 `constraints.ts` 后 `POLICY_REGISTERED` 条数 | `scripts/common/checks/check-observable.test.mjs:533-535`（11 条，减 1） | TC-40 |

### 0.4 覆盖索引（按判据编号反查用例）

- **AC-1（门禁全绿）**：TC-54（终局）、TC-03（基线侧）、TC-16（批 A 后分段绿）。
- **AC-2（减少量 65）**：TC-02（基线侧 1564）、TC-38（终局 1499）、TC-62 / TC-63（分段 `# tests`）。
- **AC-3（72 且与基线同值）**：TC-02（基线侧 80）、TC-12（75）、TC-28（73）、TC-36（72）、TC-55（终局双侧）、TC-61（反向：文件未少删）。
- **AC-4（被删符号零残留）**：TC-08、TC-11。
- **AC-5（9 个对象不存在）**：TC-05（删除前均在，防假绿）、TC-06（目录只剩一对，G-1）、TC-17、TC-20、TC-25、TC-27、TC-31、TC-39。
- **AC-6（无孤儿、无死豁免）**：TC-07、TC-25、TC-26、TC-32、TC-33。
- **AC-7（指针改到真实位置）**：TC-44（集合）、TC-45…TC-52（逐条）、TC-53（汇总 7 条）。
- **AC-8（生成物零漂移）**：TC-04（基线侧）、TC-22、TC-30、TC-50（P-3 反向：规则模型本体仍在）、TC-56。
- **AC-9（文档命名合规）**：TC-37、TC-57。
- **F-1（导出面断裂）**：TC-09、TC-29。
- **F-2（门禁脚本断裂）**：TC-10、TC-11。
- **F-3（测试发现面缩水）**：TC-12、TC-19、TC-28、TC-36、TC-43。
- **F-4（登记集判红）**：TC-40、TC-41、TC-42。
- **F-5（死指针残留）**：TC-13、TC-14、TC-58。
- **F-6（孤儿残留）**：TC-07、TC-25、TC-26。
- **F-7（误删同名活文件）**：TC-21、TC-22、TC-23、TC-24。
- **F-8（快照失主 / 目录死指针）**：TC-34、TC-35、TC-58。
- **F-9（死豁免）**：TC-32、TC-33。
- **F-10（指针改错）**：TC-45、TC-47、TC-49、TC-51、TC-52、TC-53。
- **F-11（混删测试文件）**：TC-61（`types.test.ts` 保留 + 4 条仍在）。
- **G-1 / G-2 / G-3 / G-4 / G-5 / G-6**：TC-06（G-1）、TC-17/TC-20/TC-31/TC-39（G-2）、TC-53（G-3）、TC-01/TC-54（G-4）、TC-38（G-5）、TC-56（G-6）。

---

## 1 前置基线（删除动作之前跑，只跑一次）

### DLC-TC-01 删除前工作树状态（R-6：与 plan Task 0 Step 1 对齐）
- **覆盖**：G-4 前置（AC-1 的「本来就绿」前提）
- **前置**：已 `cd d:\Seed\retro-skills`；本 testcase 与 plan 均已落盘
- **步骤**：`git status --porcelain`
- **预期**：stdout 行集合 ⊆ 四行 {`?? docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md`, `?? docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design-testcase.md`, `?? docs/superpowers/plans/2026-11-29-dead-logic-cleanup.md`, `M docs/superpowers/plans/current.json`}；`$LASTEXITCODE` = 0
- **判据**：输出中出现上述四行以外的任何一行即红（前三行必在；`current.json` 的 `M` 行在 plan 里标为「或含」，有或无都不判红，但只要出现就必须是 `M docs/superpowers/plans/current.json` 这一种写法）。

### DLC-TC-02 删除前的两条基线（文件数 80 / 条数 1564）
- **覆盖**：AC-3（基线侧）、AC-2（基线侧）
- **前置**：§0.1 已执行；无删除动作；`data/ts-baseline.json` 尚未改动
- **步骤**：`(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count; node -e "console.log(JSON.parse(require('fs').readFileSync('data/ts-baseline.json','utf8')).testFiles)"; node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts" 2>&1 | Select-String -Pattern '^# (tests|fail) '`
- **预期**：`80`、`80`、`# tests 1564`、`# fail 0`
- **判据**：文件数两项任一不为 `80`，或 `# tests` 不为 `1564`，即红（后续 `72` / `1499` 的期望要按「实测基线」同批换算；`data/ts-baseline.json:3` 的 `"tests": 1584,` 是 11-28 旧采样，不作判据）。

### DLC-TC-03 删除前门禁为绿
- **覆盖**：AC-1（基线侧）
- **前置**：`node_modules` 已安装；`output/` 已生成（缺则先 `npm run agents:generate; npm run rules:generate`）
- **步骤**：`npm run check; "exit=$LASTEXITCODE"`
- **预期**：末行 `exit=0`；正文含 `check 全部通过`
- **判据**：`exit=$LASTEXITCODE` 不是 `exit=0` 即红（后续任何红都不能归因于本次删除）。

### DLC-TC-04 删除前生成物基线可读
- **覆盖**：AC-8（基线侧）、G-6
- **前置**：`output/agents/` 与 `output/rules/` 已生成
- **步骤**：`npm run agents:gate; "exit=$LASTEXITCODE"`
- **预期**：stdout 含 `baseline 19/19`；末行 `exit=0`
- **判据**：stdout 不含 `baseline 19/19` 或退出码非 0 即红。

### DLC-TC-05 9 个待删对象删除前确实都在（防「假绿」）
- **覆盖**：AC-5（反向前提，G-2）
- **前置**：尚未开始批 A
- **步骤**：

```powershell
'src/docgen/builders/agents/check-case-assert.ts','src/docgen/builders/agents/check-quotes.ts','src/docgen/models/agents/scripts/assert-pure-move.ts','src/docgen/models/agents/scripts/scaffold-seat.ts','scripts/common/tools/search.mjs','src/docgen/builders/agents/policy/definitions/constraints.ts','src/observation-check/render.ts','src/docgen/builders/agents/components/specTestCaseGate.ts','src/docgen/models/agents/types/index.ts' | ForEach-Object { "$_ => $(Test-Path $_)" }
```

- **预期**：9 行全部 `=> True`
- **判据**：任一行 `=> False` 即红（此时 AC-5 的 `False` 不构成「删干净了」的证据）。

---

## 2 批 A：`src/execution-matrix/` 整链

### DLC-TC-06 批 A 后目录只剩 check-agent 一对（G-1）
- **覆盖**：G-1、AC-5、F-6
- **前置**：批 A 已提交（spec §3.2 表 A）
- **步骤**：`Get-ChildItem -Recurse -File src/execution-matrix | ForEach-Object { $_.FullName.Replace((Get-Location).Path + '\','') } | Sort-Object`
- **预期**：恰好两行 `src\execution-matrix\check-agent.test.ts` 与 `src\execution-matrix\check-agent.ts`
- **判据**：输出行数 ≠ 2 即红（多出的第三行就是残留孤儿；spec `:71` 已把 `buckets.ts` 列入批 A 的 19 个文件）。

### DLC-TC-07 buckets.ts 不得成为孤儿
- **覆盖**：F-6、AC-6、G-1
- **前置**：批 A 已提交；`check-buckets.ts` 已删（它是 `buckets.ts` 的唯一 import 者，依据 `src/execution-matrix/check-buckets.ts:15` 原文 `import { BUCKETS } from './buckets.ts';`）
- **步骤**：`Test-Path src/execution-matrix/buckets.ts`
- **预期**：`False`
- **判据**：输出 `True` 即红（`check-buckets.ts` 已删而数据表仍在 = 孤儿；spec `:177` 的 F-6 已把本条列为明示失败面）。

### DLC-TC-08 公开导出面删干净
- **覆盖**：AC-4、F-1
- **前置**：批 A 已提交
- **步骤**：`Select-String -Path src/index.ts -Pattern 'checkBuckets|checkPatternTable|checkSharedChanges'`
- **预期**：0 行输出（无 stdout）
- **判据**：`(Select-String -Path src/index.ts -Pattern 'checkBuckets|checkPatternTable|checkSharedChanges').Count -eq 0` 为 True。

### DLC-TC-09 批 A 后类型检查零错误
- **覆盖**：F-1
- **前置**：批 A 已提交；`node_modules/typescript` 在位
- **步骤**：`npx tsc --noEmit; "exit=$LASTEXITCODE"`
- **预期**：末行 `exit=0`；stdout 无 `error TS` 行
- **判据**：退出码非 0 或出现 `TS2307` 即红（F-1 的原文征状）。

### DLC-TC-10 check-all 的 execution-matrix 三守卫调用已移除
- **覆盖**：F-2
- **前置**：批 A 已提交
- **步骤**：`Select-String -Path scripts/check-all.mjs -Pattern 'checkBuckets|checkSharedChanges|checkPatternTable'`
- **预期**：0 行输出
- **判据**：命中数 `-eq 0` 为 True（任一命中即运行时 `Cannot find module`）。

### DLC-TC-11 被删符号全仓零残留
- **覆盖**：AC-4
- **前置**：§0.1 的 `Search-Code` 已定义；批 A 已提交
- **步骤**：`(Search-Code 'checkBuckets|checkPatternTable|checkSharedChanges').Count`
- **预期**：`0`
- **判据**：输出不是 `0` 即红；命中行须逐条说明为何不是残留。

### DLC-TC-12 批 A 后测试发现面 = 75
- **覆盖**：F-3、AC-3（分段 75）
- **前置**：批 A 已提交且 `data/ts-baseline.json` 已同批下调
- **步骤**：`(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count; node -e "console.log(JSON.parse(require('fs').readFileSync('data/ts-baseline.json','utf8')).testFiles)"; npm run check 2>&1 | Select-String -Pattern '测试文件数'`
- **预期**：`75`、`75`，且匹配行含 `测试文件数 75（src/**，基线 75）`
- **判据**：两个数字不等或与 `75` 不等即红（F-3 判的是 `实际 < 基线`，见 `scripts/check-all.mjs:241`）。

### DLC-TC-13 scope-sweep 的关键词表不再指被删文件
- **覆盖**：F-5
- **前置**：批 A 已提交
- **步骤**：`Select-String -Path data/scope-sweep/keywords.json -Pattern 'execution-matrix/(criteria\.md|carriers/|pattern-table\.md)'`
- **预期**：0 行输出
- **判据**：命中数 `-eq 0` 为 True；命中即留下「scope 文件缺失」的死指针。

### DLC-TC-14 doc:sweep 的缺失清单不新增
- **覆盖**：F-5（独立门，按 spec §9 AS-4 不计入 `npm run check`）
- **前置**：批 A 已提交
- **步骤**：`npm run doc:sweep -- --check; "exit=$LASTEXITCODE"`
- **预期**：stdout 的缺失清单中不含 `src/execution-matrix/carriers/`、`criteria.md`、`pattern-table.md`
- **判据**：缺失清单出现上述任一字符串即红；退出码若因 `data/scope-sweep/baseline.json` 未重写而非 0，须在报告里单列（AS-4 已声明不进本次验收）。

### DLC-TC-15 保留项 check-agent 未被误删（反向）
- **覆盖**：AC-5 反向（U-4 保留）、F-7
- **前置**：批 A 已提交
- **步骤**：`node --test --test-reporter=tap src/execution-matrix/check-agent.test.ts 2>&1 | Select-String -Pattern '^# (tests|fail) '`
- **预期**：`# tests 36`、`# fail 0`
- **判据**：`# tests` 不等于 `36` 或 `# fail` 不为 `0` 即红。

### DLC-TC-16 批 A 单独为绿（批粒度判据）
- **覆盖**：AC-1（分段）、spec §4「已验」
- **前置**：批 A 已提交，批 B 未开始
- **步骤**：`npm run check; "exit=$LASTEXITCODE"`
- **预期**：末行 `exit=0`；`npm run check 2>&1 | Select-String -Pattern '^check 全部通过$'` 命中 1 行
- **判据**：退出码非 0 或末行匹配数 ≠ 1 即红（未到「已验」不得开下一批）。

---

## 3 批 B：3 个零引用工具

### DLC-TC-17 三个零引用工具均已不存在
- **覆盖**：AC-5、G-2
- **前置**：批 B 已提交
- **步骤**：`'src/docgen/builders/agents/check-case-assert.ts','src/docgen/builders/agents/check-quotes.ts','src/docgen/models/agents/scripts/assert-pure-move.ts' | ForEach-Object { "$_ => $(Test-Path $_)" }`
- **预期**：3 行全部 `=> False`
- **判据**：任一行 `=> True` 即红。

### DLC-TC-18 check-quotes 的失主记录未被误删（反向）
- **覆盖**：D-2 连带（PRD `:111`「连带处理失主记录」）
- **前置**：批 B 已提交；spec §2.2 声明「不改 `docs/**` 的历史记录结论」
- **步骤**：`Test-Path docs/after/20261103214829-check-quotes-not-in-gate-open-decisions.md`
- **预期**：`True`
- **判据**：输出 `False` 即红（删除属越界，须按 spec §2.2 复原）。

### DLC-TC-19 批 B 不改测试发现面与测试条数
- **覆盖**：F-3（反向：批 B 无测试，基线不得跟着动）
- **前置**：批 B 已提交
- **步骤**：`(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count`
- **预期**：`75`（与批 A 后同值）
- **判据**：输出不是 `75` 即红。

---

## 4 批 C：4 个只被自身测试调用的对象

### DLC-TC-20 agents 侧同名类型入口已删
- **覆盖**：AC-5、D-10
- **前置**：批 C 已提交
- **步骤**：`Test-Path src/docgen/models/agents/types/index.ts`
- **预期**：`False`
- **判据**：输出 `True` 即红。

### DLC-TC-21 rules 侧同名活文件必须仍在（易错点 a）
- **覆盖**：F-7、AC-5 反向
- **前置**：批 C 已提交
- **步骤**：`Test-Path src/docgen/models/rules/types/index.ts; Select-String -Path src/docgen/models/rules/kind.ts -Pattern "from './types/index.ts'"`
- **预期**：`True`；匹配 1 行（`src/docgen/models/rules/kind.ts:6`）
- **判据**：`Test-Path` 为 `False` 或匹配数 `-eq 0` 即红（同名活文件被误删 = F-7）。

### DLC-TC-22 rule 生成链仍可跑（F-7 的运行期判据）
- **覆盖**：F-7、AC-8
- **前置**：批 C 已提交；`output/rules/` 可生成
- **步骤**：`npm run rules:gate; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`；stdout 含 `baseline 19/19`
- **判据**：退出码非 0 或 stdout 无 `baseline 19/19` 即红。

### DLC-TC-23 run-pilot.ts 必须仍在（易错点 b）
- **覆盖**：D-9 推翻结论、F-7 反向
- **前置**：批 C 已提交
- **步骤**：`Test-Path src/review-ledger/scripts/run-pilot.ts`
- **预期**：`True`
- **判据**：输出 `False` 即红（PRD `:120` 已把它移出清单）。

### DLC-TC-24 run-pilot 的 spawn 调用方仍绿
- **覆盖**：D-9 推翻结论（运行期证据）
- **前置**：批 C 已提交
- **步骤**：`node --test --test-reporter=tap src/review-ledger/test/fixtures.test.ts 2>&1 | Select-String -Pattern '^# (tests|fail) '`
- **预期**：`# fail 0`；`# tests` ≥ 1
- **判据**：`# fail` 不为 `0` 即红（`fixtures.test.ts:15,32` 用 spawn 调它）。

### DLC-TC-25 render.ts 与其数据模块一并删除
- **覆盖**：F-6、AC-5、AC-6
- **前置**：批 C 已提交
- **步骤**：`'src/observation-check/render.ts','src/observation-check/data.ts' | ForEach-Object { "$_ => $(Test-Path $_)" }`
- **预期**：两行都是 `=> False`
- **判据**：任一行 `=> True` 即红（`data.ts` 留着即 F-6 的孤儿）。

### DLC-TC-26 无新增孤儿引用
- **覆盖**：AC-6
- **前置**：§0.1 的 `Search-Code` 已定义；批 C 已提交
- **步骤**：`(Search-Code 'observation-check/data|models/agents/types/index').Count`
- **预期**：`0`
- **判据**：输出不是 `0` 即红（该模式只可能命中已删的 `models/agents/types/index`；保留的 `models/rules/types/index` 字样不含 `agents`，不会被命中）。

### DLC-TC-27 scaffold-seat 与 search 两个 CLI 已删
- **覆盖**：AC-5、G-2
- **前置**：批 C 已提交
- **步骤**：`'src/docgen/models/agents/scripts/scaffold-seat.ts','scripts/common/tools/search.mjs','src/docgen/models/agents/scripts/test/scaffold-seat.test.ts','scripts/common/tools/search.test.mjs' | ForEach-Object { "$_ => $(Test-Path $_)" }`
- **预期**：4 行全部 `=> False`
- **判据**：任一行 `=> True` 即红（本批删 3 个测试文件，其中只有 2 个在 `src/` 下、计入 `testFiles`；`src/docgen/models/agents/test/types.test.ts` **不在**删除面，见 TC-61）。

### DLC-TC-28 批 C 后测试发现面 = 73
- **覆盖**：F-3、AC-3（分段 73）
- **前置**：批 C 已提交且基线已同批下调（本批只删 `scaffold-seat.test.ts` 与 `render.test.ts`；`search.test.mjs` 在 `scripts/` 下不计入 `testFiles`；`types.test.ts` 保留）
- **步骤**：`(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count; node -e "console.log(JSON.parse(require('fs').readFileSync('data/ts-baseline.json','utf8')).testFiles)"`
- **预期**：两行都是 `73`
- **判据**：任一不等于 `73` 即红（若为 `72` 说明把 `types.test.ts` 也删了，属 F-11）。

### DLC-TC-29 批 C 后类型检查零错误
- **覆盖**：F-1
- **前置**：批 C 已提交
- **步骤**：`npx tsc --noEmit; "exit=$LASTEXITCODE"`
- **预期**：末行 `exit=0`
- **判据**：退出码非 0 即红。

### DLC-TC-30 批 C 后生成物零漂移
- **覆盖**：AC-8、G-6
- **前置**：批 C 已提交
- **步骤**：`npm run agents:gate; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`；stdout 含 `baseline 19/19`
- **判据**：退出码非 0 或未打印 `baseline 19/19` 即红。

---

## 5 批 D：D-8 四件套

### DLC-TC-31 四件套均已不存在
- **覆盖**：AC-5、G-2、D-8
- **前置**：批 D 已提交
- **步骤**：`'src/docgen/builders/agents/components/specTestCaseGate.ts','src/docgen/builders/agents/templates/rule.md.tpl','src/docgen/builders/agents/test/migrate.test.ts','docs/testRefFiles/spec-testcase-gate.md' | ForEach-Object { "$_ => $(Test-Path $_)" }`
- **预期**：4 行全部 `=> False`
- **判据**：任一行 `=> True` 即红（四件必须同批删，留一件即闭环半拉）。

### DLC-TC-32 两条死豁免已删、run-pilot 豁免保留（易错点 e）
- **覆盖**：F-9、AC-6、AC-5 反向
- **前置**：批 D 已提交
- **步骤**：`Select-String -Path scripts/common/checks/check-markdown-generation.mjs -Pattern "observation-check/render\.ts|specTestCaseGate\.ts|run-pilot\.ts"`
- **预期**：命中恰好 1 行，且该行含 `run-pilot.ts`
- **判据**：命中行数 ≠ 1，或唯一的命中行不含 `run-pilot.ts`，即红。

### DLC-TC-33 豁免条数与注释自称数量一致（易错点 e 的自洽判据）
- **覆盖**：F-9、AC-6
- **前置**：批 D 已提交
- **步骤**：

```powershell
$t = Get-Content scripts/common/checks/check-markdown-generation.mjs -Raw
$n = [regex]::Matches($t, "\{\s*file:\s*'[^']+'[^}]*\}") | Where-Object { $_.Value -notmatch 'rule:' }
"文件级豁免条数=$($n.Count)"; ($t.Split("`n") | Select-String -Pattern '现.项')
```

- **预期**：两行 —— `文件级豁免条数=3`，以及注释行含 `现三项`
- **判据**：实测条数 ≠ `3`，或注释行不匹配 `现三项`，即红（spec `:130` 已裁「注释『现八项』改为『现三项』（实测 5 条删 2）」，与本条期望同值；若注释仍写「八项」或写成「六项」，本条判红）。

### DLC-TC-34 快照清单行已删（F-8）
- **覆盖**：F-8
- **前置**：批 D 已提交
- **步骤**：`Select-String -Path docs/testRefFiles/README.md -Pattern 'spec-testcase-gate'`
- **预期**：0 行输出
- **判据**：命中数 `-eq 0` 为 True。

### DLC-TC-35 快照 README 不再指被批 A 删掉的目录（F-8 扩展）
- **覆盖**：F-8、AC-7 反向
- **前置**：批 A 与批 D 均已提交
- **步骤**：`Select-String -Path docs/testRefFiles/README.md -Pattern 'execution-matrix/carriers'`
- **预期**：0 行输出
- **判据**：命中数 `-eq 0` 为 True；命中即留下指向已删目录的死指针（该行原文见 `docs/testRefFiles/README.md:18`，spec `:127` 已把本行列入批 A 编辑清单）。

### DLC-TC-36 批 D 后测试发现面 = 72（易错点 c 的一半）
- **覆盖**：F-3、AC-3
- **前置**：批 D 已提交且基线已同批下调
- **步骤**：`(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count; node -e "console.log(JSON.parse(require('fs').readFileSync('data/ts-baseline.json','utf8')).testFiles)"`
- **预期**：两行都是 `72`
- **判据**：任一不等于 `72` 即红。

### DLC-TC-37 删 docs 文件后命名检查仍过
- **覆盖**：AC-9
- **前置**：批 D 已提交
- **步骤**：`npm run doc:name; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`；stdout 末行含 `命名检查通过`
- **判据**：退出码非 0 或未命中 `命名检查通过` 即红。

### DLC-TC-38 累计测试条数 = 1499（减少 65）
- **覆盖**：AC-2、G-5
- **前置**：批 A–D 已提交；`data/ts-baseline.json` 的 `tests` 已在批 D 更新为 `1499`
- **步骤**：`node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts" 2>&1 | Select-String -Pattern '^# (tests|fail) '; (Select-String -Path data/ts-baseline.json -Pattern '"tests": 1499').Count`
- **预期**：`# tests 1499`、`# fail 0`；末行 `1`
- **判据**：`# tests` ≠ 基线（TC-02 实测 1564）− 65，或 `# tests` ≠ `1499`，或 `# fail` ≠ 0，即红（若为 `1495` 即 −69，说明整删了 `types.test.ts`，属 F-11）。

---

## 6 批 E：删除 constraints.ts

### DLC-TC-39 职责约束登记表已删
- **覆盖**：AC-5、D-6（U-8 裁「删表」）
- **前置**：批 E 已提交
- **步骤**：`Test-Path src/docgen/builders/agents/policy/definitions/constraints.ts`
- **预期**：`False`
- **判据**：输出 `True` 即红。

### DLC-TC-40 登记集不含 constraints.ts（易错点 d）
- **覆盖**：F-4、AC-5 反向
- **前置**：批 E 已提交
- **步骤**：

```powershell
Select-String -Path scripts/common/checks/check-observable.test.mjs -Pattern 'definitions/constraints\.ts'
$t = Get-Content scripts/common/checks/check-observable.test.mjs -Raw
$a = [regex]::Match($t, 'const POLICY_REGISTERED = \[(.*?)\]', 'Singleline').Groups[1].Value
"条目=$(([regex]::Matches($a, "'[^']+'")).Count)"
```

- **预期**：第一段 0 行输出；第三段打印 `条目=10`
- **判据**：命中数不为 `0`，或打印的条目数不为 `10`，即红（漏改任一项即 `assert.ok(existsSync(...))` 判红）。

### DLC-TC-41 登记集测试仍绿（F-4 的运行期判据）
- **覆盖**：F-4
- **前置**：批 E 已提交
- **步骤**：`node --test --test-reporter=tap scripts/common/checks/check-observable.test.mjs 2>&1 | Select-String -Pattern '^# (tests|fail) '`
- **预期**：`# fail 0`；`# tests` ≥ 1
- **判据**：`# fail` 不为 `0`，或 stderr 出现 `登记文件不得被删除`，即红。

### DLC-TC-42 登记集条数由数组派生（防手改标题）
- **覆盖**：F-4、F-9（同类：手抄数字漂移）
- **前置**：批 E 已提交
- **步骤**：`(Select-String -Path scripts/common/checks/check-observable.test.mjs -Pattern 'POLICY_REGISTERED\.length').Count; (Select-String -Path scripts/common/checks/check-observable.test.mjs -Pattern '只许登记的 \d+ 个').Count`
- **预期**：第一条 ≥ `1`；第二条 `0`
- **判据**：第二条不为 `0` 即红（标题里出现手写条数 = 手抄数字，迟早与数组漂移；`scripts/common/checks/check-observable.test.mjs:536` 原文用 `${POLICY_REGISTERED.length}`）。

### DLC-TC-43 批 E 不改测试发现面
- **覆盖**：F-3（反向）
- **前置**：批 E 已提交
- **步骤**：`(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count`
- **预期**：`72`
- **判据**：输出不是 `72` 即红。

---

## 7 批 F：4 条指针（P-1…P-4）

### DLC-TC-44 活技能里的裸 `agents/<席>.md` 指针已清零（AC-7 ① 的集合判据）
- **覆盖**：AC-7 ①（两条集合判据）、P-1、F-10
- **前置**：批 F 已提交（范围 = spec `:76` 的 10 个文件、23 处：`agents/` 形态 18 处 = 具体卡名 11 + 通配/占位 7；`rules/` 形态 5 处）；`output/agents/` 已生成（先 `npm run agents:generate`）
- **步骤**：`(Search-Skills '(?<!output/)(?<!\.trae/)agents/(\*|<角色>|<名>|reviewer-|senior-sdet|speaker|respondent-|evidence-reader|detective-observer)').Count; (Search-Skills '(?<!output/)rules/\*\.md').Count; (Search-Skills 'output/agents/').Count`
- **预期**：第一条 `0`；第二条 `0`；第三条 ≥ `9`
- **判据**：第一条不为 `0`，或第二条不为 `0`，即红。两个 lookbehind 是**必须的**：`(?<!output/)` 排除已改好的 `output/agents/…` 与 `output/rules/*.md`，`(?<!\.trae/)` 排除仓外花名册 `.trae/agents/*.md`（spec `:76`、`:134` 明确保留它）—— 少任一个，改完后仍会把正确写法再判成裸指针，永远 0 不了。第一条同时覆盖具体卡名与通配/占位（含 `agents/<名>.md` 这种命令行里的形态，见 spec `:136`；`~/.trae-cn/agents/` 因后接「花名册」不匹配备选分支，也不误红）。第三条数的是**命中行数不是路径数**：下界 `9` 只用于证明改写确实落地（`doc-taxonomy.md` 的 9 行），把它当路径数判会误红。

### DLC-TC-45 dev-workflow 技能里的产品经理卡路径可打开（易错点 f）
- **覆盖**：AC-7、F-10、P-1
- **前置**：批 F 已提交；`output/agents/` 已生成
- **步骤**：`Select-String -Path skills/dev-workflow/SKILL.md -Pattern 'output/agents/reviewer-product\.md'; Test-Path output/agents/reviewer-product.md`
- **预期**：命中 1 行；`True`
- **判据**：命中数 ≠ 1 或 `Test-Path` 为 `False` 即红（F-10）。

### DLC-TC-46 prd-to-specs 技能里的 SDET 卡路径可打开（易错点 f）
- **覆盖**：AC-7、F-10、P-1
- **前置**：批 F 已提交；`output/agents/` 已生成
- **步骤**：`Select-String -Path skills/prd-to-specs/SKILL.md -Pattern 'output/agents/senior-sdet\.md'; Test-Path output/agents/senior-sdet.md`
- **预期**：命中 1 行；`True`
- **判据**：命中数 ≠ 1 或 `Test-Path` 为 `False` 即红。

### DLC-TC-47 三处谓词判据指针已换到真实位置
- **覆盖**：AC-7、F-10、P-2
- **前置**：§0.1 的 `Search-Skills` 已定义；批 F 已提交
- **步骤**：`(Search-Skills 'card-model/vocab/predicates\.mjs').Count; (Search-Skills 'models/agents/types/derived\.ts').Count`
- **预期**：第一条 `0`；第二条 `3`
- **判据**：第一条不为 `0`，或第二条不为 `3`，即红（三处：`debate-protocol.md:13`、`escalation-report.md:3`、`agent-template.md:27`）。

### DLC-TC-48 P-2 的目标文件存在且含被引判据
- **覆盖**：AC-7、F-10
- **前置**：批 F 已提交
- **步骤**：`Test-Path src/docgen/models/agents/types/derived.ts; Select-String -Path src/docgen/models/agents/types/derived.ts -Pattern 'issue-without-solution'`
- **预期**：`True`；命中 ≥ 1 行（含 `:25`）
- **判据**：`Test-Path` 为 `False` 或匹配数 `-eq 0` 即红。

### DLC-TC-49 断言质量手册的规则模型路径可打开（易错点 f）
- **覆盖**：AC-7、F-10、P-3
- **前置**：批 F 已提交
- **步骤**：`Select-String -Path skills/assertion-quality/references/manual.md -Pattern 'jsons/no-unverified-number/index\.json'; Test-Path data/docgen/models/rules/jsons/no-unverified-number/index.json`
- **预期**：命中 1 行；`True`
- **判据**：命中数 ≠ 1 或 `Test-Path` 为 `False` 即红。

### DLC-TC-50 规则模型本体未被连带删（P-3 反向）
- **覆盖**：P-3（「别连带删模型」）、AC-8
- **前置**：批 F 已提交
- **步骤**：`'data/docgen/models/rules/jsons/no-unverified-number/index.json','data/docgen/models/rules/jsons/no-unverified-number/_baseline.json','data/docgen/models/rules/jsons/no-unverified-number/testcase.json' | ForEach-Object { "$_ => $(Test-Path $_)" }; npm run rules:gate; "exit=$LASTEXITCODE"`
- **预期**：3 行全 `=> True`；`exit=0`
- **判据**：任一行 `=> False` 或退出码非 0 即红。

### DLC-TC-51 句式规范的四个来源逐个可打开
- **覆盖**：AC-7、P-4
- **前置**：批 F 已提交
- **步骤**：`'docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md','docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md','docs/superpowers/plans/2026-11-28-retro-skills-typescript.md' | ForEach-Object { "$_ => $(Test-Path $_)" }`
- **预期**：3 行全部 `=> True`
- **判据**：任一行 `=> False` 即红。

### DLC-TC-52 conventions 不再指不存在的 specs 索引（P-3/P-4 的缺口）
- **覆盖**：AC-7、F-10、P-3、P-4
- **前置**：批 F 已提交
- **步骤**：`Select-String -Path skills/prd-to-specs/references/conventions.md -Pattern 'docs/superpowers/specs/README\.md'`
- **预期**：0 行输出
- **判据**：命中数 `-eq 0` 为 True；spec `:141` 已裁「删掉那一行，不新建 `docs/superpowers/specs/README.md`」，故该路径在全仓（含 skills）0 命中才算改到位。

### DLC-TC-53 改后指针逐个可打开（AC-7 ② 汇总）
- **覆盖**：AC-7 ②、G-3、F-10
- **前置**：批 F 已提交；`output/agents/` 已生成（缺则先 `npm run agents:generate`，spec `:196` 的 AC-7 前置）
- **步骤**：`'output/agents/reviewer-product.md','output/agents/senior-sdet.md','src/docgen/models/agents/types/derived.ts','data/docgen/models/rules/jsons/no-unverified-number/index.json','docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md','docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md','docs/superpowers/plans/2026-11-28-retro-skills-typescript.md' | ForEach-Object { "$_ => $(Test-Path $_)" }`
- **预期**：7 行全部 `=> True`（与 spec `:196` AC-7 ② 的 7 条路径一一对应）
- **判据**：任一行 `=> False` 即红。

---

## 8 收尾回归（全批完成后）

### DLC-TC-54 门禁全绿（AC-1 终局）
- **覆盖**：AC-1、G-4
- **前置**：批 A–F 全部提交；`output/` 已生成
- **步骤**：`npm run check; "exit=$LASTEXITCODE"; npm run check 2>&1 | Select-String -Pattern '^check 全部通过$'`
- **预期**：`exit=0`；末行匹配 1 行
- **判据**：退出码非 0 或末行匹配数 ≠ 1 即红。

### DLC-TC-55 测试文件数 72 且与基线同值（易错点 c）
- **覆盖**：AC-3、G-5
- **前置**：全批已提交
- **步骤**：`(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count; node -e "console.log(JSON.parse(require('fs').readFileSync('data/ts-baseline.json','utf8')).testFiles)"`
- **预期**：两行都是 `72`
- **判据**：两个数字不等，或任一不等于 `72`，即红（`71` 说明多删了一个 src 测试文件，见 TC-61）。

### DLC-TC-56 生成物 sha256 与基线逐条一致（AC-8 / G-6）
- **覆盖**：AC-8、G-6
- **前置**：全批已提交；`output/` 已生成
- **步骤**：

```powershell
$b = (Get-Content data/ts-baseline.json -Raw | ConvertFrom-Json).outputSha256
$bad = @(); foreach ($p in $b.PSObject.Properties.Name) { $h = (Get-FileHash (Join-Path 'output' $p) -Algorithm SHA256).Hash.ToLower(); if ($h -ne $b.$p) { $bad += $p } }
if ($bad.Count -eq 0) { "sha256 一致 $($b.PSObject.Properties.Name.Count)/$($b.PSObject.Properties.Name.Count)" } else { "不一致：$($bad -join ',')" }
```

- **预期**：`sha256 一致 19/19`（`19` 由 `scripts/check-all.mjs:277` 的 `BASELINE_RULES.length + agentPaths().length` 算出，不是写死值；席数变了按公式换算）
- **判据**：输出不是 `sha256 一致 N/N`（N 为公式值，当前 `19`）即红。

### DLC-TC-57 文档命名合规（AC-9 终局）
- **覆盖**：AC-9
- **前置**：全批已提交
- **步骤**：`npm run doc:name; "exit=$LASTEXITCODE"`
- **预期**：`exit=0`；stdout 含 `命名检查通过`
- **判据**：退出码非 0 或未命中 `命名检查通过` 即红。

### DLC-TC-58 全仓死指针总扫（被删路径不再被活文件指向）
- **覆盖**：F-5、F-8、F-9（合并判据）
- **前置**：§0.1 的 `Search-Code`、`Search-Skills` 已定义；全批已提交
- **步骤**：`(Search-Code 'execution-matrix/(carriers|criteria\.md|pattern-table\.md|shared-changes)').Count; (Search-Skills 'execution-matrix/|specTestCaseGate|definitions/constraints\.ts').Count`
- **预期**：两条都是 `0`
- **判据**：任一不为 `0` 即红（命中只允许出现在 `docs/superpowers/specs/` 与 `docs/prd/` 的历史文本里，那两个目录不在检索面内）。

### DLC-TC-59 依赖与包脚本未被顺手改动
- **覆盖**：spec §8 依赖 1（`package.json` 不动）
- **前置**：全批已提交
- **步骤**：`git status --porcelain package.json; (Select-String -Path package.json -Pattern 'execution-matrix|search\.mjs|scaffold-seat|check-quotes|assert-pure-move').Count`
- **预期**：第一段 0 行输出；第二段 `0`
- **判据**：工作树里 `package.json` 有未提交改动，或它能检出被删对象的入口，即红。

### DLC-TC-60 提交粒度 = 批（回退单位可用）
- **覆盖**：spec §4「已提交」、风险 3
- **前置**：全批已提交
- **步骤**：`$l = git log --oneline -10; $l | Select-Object -First 5; ($l | Select-String -Pattern '删.*\d+\s*条').Count`
- **预期**：前 5 行为最近 5 条提交；末行计数 ≥ `5`
- **判据**：最近 10 条提交里同时含「删」与测试条数的提交不足 5 条，即红（否则无法按批 revert）。

---

## 9 修订后新增：混合测试文件（F-11）与分段数字

### DLC-TC-61 types.test.ts 保留、`types/index` 那条用例已删（F-11）
- **覆盖**：F-11、AS-7、AC-3（反向）
- **前置**：批 C 已提交；`src/docgen/models/agents/types/index.ts` 已删（TC-20）
- **步骤**：

```powershell
Test-Path src/docgen/models/agents/test/types.test.ts
(Select-String -Path src/docgen/models/agents/test/types.test.ts -Pattern 'validateModel|types/index').Count
node --test --test-reporter=tap src/docgen/models/agents/test/types.test.ts 2>&1 | Select-String -Pattern '^# (tests|fail) '
```

- **预期**：`True`；`0`；`# tests 4` 与 `# fail 0`
- **判据**：文件不存在，或仍有 `validateModel` / `types/index` 命中，或 `# tests` 不为 `4`，即红（`False` = 整删，属 F-11，spec `:182`；`# tests 0` = 删过头）。

### DLC-TC-62 批 A 段后 `# tests` = 1521
- **覆盖**：AC-2（分段 1521）、G-5
- **前置**：批 A 已提交；TC-12（testFiles 75）已绿
- **步骤**：`node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts" 2>&1 | Select-String -Pattern '^# (tests|fail) '`
- **预期**：`# tests 1521`、`# fail 0`
- **判据**：`# tests` ≠ `1564 − 43 = 1521`（spec `:111` 段后值）即红。

### DLC-TC-63 批 C 段后 `# tests` = 1504
- **覆盖**：AC-2（分段 1504）、G-5
- **前置**：批 C 已提交；TC-28（testFiles 73）已绿
- **步骤**：`node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts" 2>&1 | Select-String -Pattern '^# (tests|fail) '`
- **预期**：`# tests 1504`、`# fail 0`
- **判据**：`# tests` ≠ `1521 − 17 = 1504`（spec `:113` 段后值）即红；若为 `1500` 说明 `types.test.ts` 被整删（−21 而非 −17）。

---

## 给开发的建议（第 2 轮：对 **修订后** spec 的复核意见）

问题项 **非空**，但 12 条全部已收敛：第 1 轮 10 条（V-1…V-10）与第 2 轮 2 条（V-11、V-12）复核后均判「已消除」，见下表 A / 表 B；本轮**新增 0 条**。

### A 第 1 轮 10 条的复核（对照修订版 spec 243 行）

| 编号 | spec 修订后的写法（锚） | 我的复核结论 |
|---|---|---|
| 意见 V-1 | `:71` 原文「**批 A**：`src/execution-matrix/` 整链 **19 个文件**（14 个实现/文档 + 5 个测试，含 `buckets.ts`）」；`:110` 表 A 首项即 `buckets.ts` | **已消除**：19 = 14 + 5 与目录实数一致（21 个文件减 `check-agent.ts`/`.test.ts`），G-1 可满足 |
| 意见 V-2 | `:130` 原文「注释「现八项」改为「现三项」（实测 5 条删 2）」 | **已消除**：与 `check-markdown-generation.mjs:25-29` 的 5 条、删 2 后 3 条一致（TC-33 按 3 判） |
| 意见 V-3 | `:194` AC-5 已逐条列 9 个路径（以 `.../` 简写 2 条） | **已消除**：与本文件 TC-05 的 9 条完全同集 |
| 意见 V-4 | `:196` AC-7 ② 内写明「**前置**：先跑 `npm run agents:generate`」；`:227` 风险 2 同步 | **已消除**：AC-7 在 fresh clone 上不再必假红 |
| 意见 V-5 | `:141` 原文「删『Spec 索引 → `docs/superpowers/specs/README.md`』那一行（该文件不存在，也不新建）」 | **已消除**：修法不再指向不存在文件；TC-52 判 0 命中 |
| 意见 V-6 | `:129`（批 C 删 render 那条）/ `:130`（批 D 删 specTestCaseGate 那条）分行；`:164`「一律按**内容匹配**改（不按行号）」 | **已消除**：批归属与行号漂移两条风险都写了处置 |
| 意见 V-7 | `:127` 编辑清单新增「`docs/testRefFiles/README.md:18` …改成不指具体目录的说法，批次 A」；`:179` F-8 更名「快照失主 / 目录死指针」 | **已消除**：TC-35 有了 spec 级依据 |
| 意见 V-8 | `:128` 只删 `:5` 的 import 与 `:49` 用例；`:83` 非目标「不整删 `types.test.ts`」；`:182` 新增 F-11；`:243` AS-7 | **已消除**：`testFiles` 73 与 `# tests` 1504 都按「留文件、删 1 条」算，TC-61 专测 |
| 意见 V-9 | `:102` 数字口径声明（65 / 80→72）；`:216` G-6 锚在 `data/ts-baseline.json:7`；`:197` AC-8「N 由 `scripts/check-all.mjs:277` 公式自算」 | **已消除**：三处都按建议改了；TC-56 的判据已改为「N 为公式值」 |
| 意见 V-10 | `:136` 补进 4 个文件；`:196` AC-7 ① 改为集合判据；`:87` + `:242` 把 `parliament/SKILL.md:16` 写成 AS-6 不改 | **已消除（按你的口径）**：AS-6 保留那半句我不反对——AC-7 ① 现带 `(?<!\.trae/)` 负向断言，保留 `.trae/agents/*.md` 不会让判据假红 |

### B 第 2 轮新增的 2 条（R-4：复核后均判「已消除」）

| 编号 | 现在的 spec 原文（锚） | 我的复核结论 |
|---|---|---|
| 意见 V-11 | `:237` 原文「若只要 §3.2，跳过批 A，则测试减少 **22** 条（C 17 + D 5）、`testFiles` 80 → **77**（只删 C 的 2 个 + D 的 1 个 src 测试文件）；其余批次不受影响」 | **已消除**：与我主张的 −22 / 80→77 一致，算式在行内自证（`:113` C = 17、`:115` D = 5），备选分支不再与主路径数字打架 |
| 意见 V-12 | `:76` 原文「P-1…P-4 的指针改到真实位置——共 **10 个文件、23 处**：`agents/` 形态 18 处（具体卡名 11 处 + 通配/占位 7 处）、`rules/` 形态 5 处」；`:196` AC-7 ① 已含第二条判据 `(?<!output/)rules/\*\.md` | **已消除**：① 处数不再写「3 处」，改成 10 文件 / 23 处（18 + 5），且 `:136`/`:137` 的清单能逐项对上（`:134`–`:137` 四行覆盖 agents 具体名、agents 通配、rules 通配）；② `rules/*.md` 有了判据，TC-44 第二段期望直接引用它 |

### 边界提示（不构成 spec 缺陷，但执行时容易被判成「意外红了」）

- **`doc:sweep -- --check` 可能非 0**：spec `:240`（AS-4）已声明它不在本次验收内（`data/scope-sweep/baseline.json` 不重写）。TC-14 因此只判「缺失清单不新增被删路径」，不判退出码 —— 若报告里出现 exit 非 0，按 AS-4 记「已声明」而不是判红。
- **`check-all` 只判「实际 < 基线」**（`scripts/check-all.mjs:241`），所以基线若被多降、而文件没删够，单看 `npm run check` 是绿的；这正是 TC-12 / TC-28 / TC-36 / TC-55 要求「实际数与基线数两个都打印、两个都要等于目标值」的原因。
- **`output/` 被 gitignore**（`.gitignore` 的 `output/` 行，spec `:49`），`git status` 看不见生成物漂移；零漂移只能由 TC-56 的 sha256 逐条比对与 TC-30 的 gate 判，不能靠 `git diff`。
- **`# tests` 的绝对值随采样时点漂移**（AS-3，spec `:239`）：TC-38 的 `1499` 以 TC-02 的实测基线 `1564` 为准，若 TC-02 实测不是 `1564`，按「实测 − 65」换算，不许直接改期望值去凑绿。
