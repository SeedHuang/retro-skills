# 过期逻辑清理（设计 spec）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**`、`src/execution-matrix/` 整链（除 `check-agent`）、`src/observation-check/render.ts`、`src/observation-check/data.ts`、`check-case-assert.ts`、`check-quotes.ts`、`assert-pure-move.ts`、`scaffold-seat.ts`、`scripts/common/tools/search.mjs`、`policy/definitions/constraints.ts`、`specTestCaseGate.ts`、`templates/rule.md.tpl`、`docs/testRefFiles/spec-testcase-gate.md`、`models/agents/types/index.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **状态**：草案（第 2 轮互审后修订，含 V-11/V-12；审计打回项 R-1…R-6 已修）
> **创建**：2026-11-29
> **上游需求**：`docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md`（下称 PRD）
> **适用范围**：`d:\Seed\retro-skills` 的 `src/execution-matrix/`、`src/docgen/`、`src/observation-check/`、`scripts/common/`、`skills/`、`data/`；不含 `output/**` 生成物内容
> **回答目标**：把 PRD 已裁定的过期逻辑删干净，并回答「删什么、按什么顺序删、每批怎么判绿、坏了怎么退、哪些指针要一起改」
> **不适用**：任何 CLI 参数 / 退出码 / 输出文案 / 生成物字节的语义变更；`scripts/` 转 TS；`docs/**` 历史记录结论

---

## 0 术语

| 术语 | 中文解释 |
|---|---|
| 活对象 | 运行时真有人读、或生成流程真会写的文件 / 数据 / 命令 |
| 连带项 | 删一个对象时必须同批改掉的引用、登记、基线数字，漏改会让门禁判红 |
| 死豁免 | 豁免清单里那条被豁免的文件已经不存在，条目仍在 |
| 测试发现面 | `src/**` 下测试文件的个数；`npm run check` 要求它不得低于基线 |
| 批 | 一次删完并单独提交的一组改动，是回滚的最小单位 |
| 分段数字 | 每批完成后应达到的 `# tests` / 测试文件数，用于定位是哪批漏了连带 |

---

## 1 背景与目标

### 1.1 背景（每条带依据锚）

| 事实 | 依据锚 |
|---|---|
| 判定标准 = 活对象原则；已裁 8 条结论 U-1…U-8 | PRD `:14-23` |
| §2 已列 `execution-matrix` 整链待删，但未实施 | PRD `:60-74` |
| §3.2 已列 9 条待删（D-1…D-8、D-10）、4 条指针（P-1…P-4） | PRD `:104-131` |
| `run-pilot.ts` 被复核推翻，属活对象，保留 | PRD `:120`（「已移出清单」行） |
| 判 D-6 删表、D-8 四件套一起删 | PRD `:22-23`（U-7 / U-8） |
| 测试发现面基线 = 80 个 `src/**` 测试文件 | `data/ts-baseline.json:4`；命令锚：`(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count` → `80` |
| 测试条数实测 = 1564（2026-11-29 跑；`data/ts-baseline.json:3` 的 1584 是 11-28 旧采样，已漂） | 命令锚：`node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts"` → `# tests 1564` / `# fail 0` / `# skipped 2` |
| 少一个 src 测试文件即判红 | `scripts/check-all.mjs:240-243`（打印基线、比较、报错三行） |
| `check-all` 在 ②.6 段调 execution-matrix 的 3 个守卫 | `scripts/check-all.mjs:19,26,27,308,327,332` |
| 公开导出面有 3 个待删符号 | `src/index.ts:16,18,19` |
| `buckets.ts` 只被 `check-buckets.ts` import | `src/execution-matrix/check-buckets.ts:15` `import { BUCKETS } from './buckets.ts';` |
| `criteria.md` 只被注释提到、不被读取 | `src/execution-matrix/check-agent.ts:97,99,108,111` 均为注释 |
| 删 `constraints.ts` 会让登记集判红 | `scripts/common/checks/check-observable.test.mjs:534`（登记集）、`:541`（`assert.ok(existsSync(...))`） |
| 文件级豁免实为 5 条，注释却自称「现八项」 | `scripts/common/checks/check-markdown-generation.mjs:21`（注释）、`:25-29`（5 条） |
| 其中 2 条豁免的文件将被删；run-pilot 那条保留 | 同文件 `:28`（render）、`:29`（specTestCaseGate）、`:25`（run-pilot） |
| 同名活文件必须避开 | `src/docgen/models/rules/kind.ts:6` `import { RuleModel } from './types/index.ts'` |
| `types.test.ts` 5 条用例里只有 1 条打待删模块，另 4 条打保留模块 | `src/docgen/models/agents/test/types.test.ts:5`（import）、`:49`（types/index 用例）；`:7,16,27,34` 打 `base.ts` / `derived.ts` |
| 卡的实际生成位置是 `output/agents/` | `src/layout.ts:16-18`（`artifactsRoot` / `agentsDir`） |
| `output/` 不进 git | `.gitignore` 的 `output/` 行 |
| baseline 席数由脚本自算，不写死 | `scripts/check-all.mjs:277` `const baselineN = BASELINE_RULES.length + agentPaths().length` |

**结论**：删除动作本身简单，风险全在「连带项」与「测试发现面基线」两处；另有两处必须避开——同名活文件、混合测试文件。

### 1.2 目标

| 编号 | 目标 | 判据 |
|---|---|---|
| G-1 | PRD §2 整链删净 | `src/execution-matrix/` 只剩 `check-agent.ts` + 其测试 |
| G-2 | PRD §3.2 的 9 条删净 | 9 个对象路径均不存在 |
| G-3 | 指针改到真实位置 | AC-7 的集合判据 + 逐个 `Test-Path` |
| G-4 | 门禁全绿 | `npm run check` exit 0，末行 `check 全部通过` |
| G-5 | 测试减少量与清单一致 | `# tests` 1564 → 1499（−65）；`# fail 0` |
| G-6 | 生成物零漂移 | `output/**` 的 sha256 与 `data/ts-baseline.json:7` 的 `outputSha256` 逐条一致 |

---

## 2 范围与非目标

### 2.1 范围（in scope）

1. **批 A**：`src/execution-matrix/` 整链 **19 个文件**（14 个实现/文档 + 5 个测试，含 `buckets.ts`），以及 `scripts/check-all.mjs` 的 3 处 import + 3 段调用、`src/index.ts` 的 3 行导出、`data/scope-sweep/keywords.json` 的 4 个条目片段、`docs/testRefFiles/README.md:18`。
2. **批 B**：3 个零引用工具 `check-case-assert.ts`、`check-quotes.ts`、`assert-pure-move.ts`（无测试）。
3. **批 C**：`scaffold-seat.ts`、`scripts/common/tools/search.mjs`、`src/observation-check/render.ts` + `data.ts`、`src/docgen/models/agents/types/index.ts`；**保留** `types.test.ts`（只删其中 1 条用例），连带删 `check-markdown-generation.mjs` 里 `render.ts` 那条豁免。
4. **批 D**：D-8 四件套（`specTestCaseGate.ts`、`templates/rule.md.tpl`、`migrate.test.ts`、`docs/testRefFiles/spec-testcase-gate.md`），连带删 `specTestCaseGate.ts` 那条豁免与 `docs/testRefFiles/README.md:11`。
5. **批 E**：D-6 删 `constraints.ts`，连带 `check-observable.test.mjs` 登记集。
6. **批 F**：P-1…P-4 的指针改到真实位置——共 **9 个文件、23 处**：`agents/` 形态 18 处（卡名行 10 处 + 通配/占位 8 处）、`rules/` 形态 5 处。`~/.trae-cn/agents/` 属仓外花名册，`.trae/agents/` 目录不存在但按约定保留——两者都不在改动与判据范围。
7. 每批同批下调 `data/ts-baseline.json` 的 `testFiles`（80 → 75 → 73 → 72）；批 D 另把 `tests` 字段从旧采样 1584 更新为实测 1499。

### 2.2 非目标（out of scope）

- 不删 `check-agent.ts` 与其 36 条测试（U-4 保留）。
- 不删 `src/review-ledger/scripts/run-pilot.ts`（D-9 被推翻）。
- 不整删 `types.test.ts`（其中 4 条测的是保留模块）。
- 不改任何 CLI 的参数、退出码、输出文案；不改 `output/**` 的生成逻辑与字节。
- 不改 `docs/**` 历史记录的结论；只改 `docs/testRefFiles/README.md` 的清单行与 `:18` 那句指路，以及**在 PRD 末尾追加**「修订记录」段（附录 A/B 原文不动）。
- 不重写 `data/scope-sweep/baseline.json`（`scope-sweep --check` 不在 `npm run check` 内，且需要 impact-sheet）。
- 不处理 `skills/parliament/SKILL.md:16` 的「本仓 `agents/` 经 aas 同步」——涉及仓外同步机制，未核实，按 AS-6 保留。

---

## 3 输入与输出

### 3.1 输入

| 输入 | 位置 |
|---|---|
| 待删清单与裁定 | PRD `:60-131` |
| 双复核签字 | PRD 附录 A `:154-181`、附录 B `:183-205` |
| 实测基线 | `npm run check` 绿；`# tests 1564`；src 测试文件 80 |
| 当前仓状态 | 分支 `feat/rule-agent-shared-infra`，HEAD `019b14cc`，工作树仅有本 spec + testcase |

> 数字口径声明：PRD 附录 B 的「26 条 / 80→76」只覆盖 §3.2 那 9 条（不含 §2 整链），本 spec 覆盖两段，故取 **65 条 / 80→72**。两处不矛盾；附录 B 是签字原文、保持不动，实测数字写进 PRD 末尾追加的「修订记录」段。

### 3.2 输出

**删除清单（按批）**

| 批 | 文件 | 测试条数 | 段后 `# tests` | 段后测试文件 |
|---|---|---|---|---|
| A | `buckets.ts`、`rate.ts`、`rating.ts`、`check-pattern-table.ts`、`check-buckets.ts`、`shared-items.ts`、`pattern-table.md`、`criteria.md`、`README.md`、`carriers/{rule-inspector-criteria,skill-authoring-convention,no-git-write}.md`、`shared-changes/{changes.md,check-shared-changes.ts}` | — | — | — |
| A | `rate.test.ts`、`rating.test.ts`、`check-pattern-table.test.ts`、`check-buckets.test.ts`、`check-shared-changes.test.ts` | 4+4+10+16+9 = 43 | 1521 | 75 |
| B | `check-case-assert.ts`、`check-quotes.ts`、`assert-pure-move.ts` | 0 | 1521 | 75 |
| C | `scaffold-seat.ts`、`scripts/common/tools/search.mjs`、`src/observation-check/render.ts` + `data.ts`、`src/docgen/models/agents/types/index.ts` | 5+7+4+1 = 17 | 1504 | 73 |
| C | 测试：`scaffold-seat.test.ts`、`search.test.mjs`、`render.test.ts` | （含在上行） | — | — |
| D | `specTestCaseGate.ts`、`templates/rule.md.tpl`、`migrate.test.ts`、`docs/testRefFiles/spec-testcase-gate.md` | 5 | 1499 | 72 |
| E | `policy/definitions/constraints.ts` | 0 | 1499 | 72 |

合计：删除测试 **65** 条；删除 `src/**` 测试文件 **8** 个（`testFiles` 80 → 72）；批 F 不改测试。

**编辑清单**

| 文件 | 改什么 | 批次 |
|---|---|---|
| `scripts/check-all.mjs` | 删 `:19,26,27` 三行 import；删 `:308-312`、`:327-331`、`:332-336` 三段调用（`checkAgentFile` 段保留） | A |
| `src/index.ts` | 删 `:16,18,19` 三行导出 | A |
| `data/scope-sweep/keywords.json` | I20 的 scope 去掉 `criteria.md`；整条删 I22 / I23 / I25（其 scope 只剩被删文件） | A |
| `docs/testRefFiles/README.md:18` | 把「属于 `src/execution-matrix/carriers/`」改成不指具体目录的说法（该目录批 A 已删） | A |
| `src/docgen/models/agents/test/types.test.ts` | 删 `:5` 的 `import { validateModel }`；删 `:49` 那条 `types/index` 用例，其余 4 条保留 | C |
| `scripts/common/checks/check-markdown-generation.mjs` | 删 `render.ts` 那条豁免（按内容匹配，不按行号） | C |
| `scripts/common/checks/check-markdown-generation.mjs` | 删 `specTestCaseGate.ts` 那条豁免；注释「现八项」改为「现三项」（实测 5 条删 2） | D |
| `data/ts-baseline.json` | `testFiles` 80→75（A）→73（C）→72（D）；`tests` 更新为 1499 | A/C/D |
| `docs/testRefFiles/README.md:11` | 删 `spec-testcase-gate` 那一行 | D |
| `scripts/common/checks/check-observable.test.mjs:534` | 登记集去掉 `'definitions/constraints.ts'`（11 → 10 条） | E |
| `skills/parliament/references/doc-taxonomy.md` | `:20,24,28,32,36,40,44,48` 的 `agents/<席>.md` → `output/agents/<席>.md`；`:11` 只把「本仓 `agents/*.md`」改成「本仓 `output/agents/*.md`」，同格的 `.trae/agents/*.md` 保留（仓外花名册） | F |
| `skills/dev-workflow/SKILL.md:42`、`skills/prd-to-specs/SKILL.md:55` | `agents/<席>.md` → `output/agents/<席>.md` | F |
| `skills/parliament/SKILL.md:17,19`、`references/assembly-matrix.md:31`、`skills/modeling-conventions/SKILL.md:16`、`references/modeling.md:7` | `agents/<角色>.md` / `agents/*.md` / `agents/<名>.md` → 加 `output/` 前缀；`:19` 那一行有 3 处（含 `git diff --no-index agents/<名>.md`） | F |
| `skills/modeling-conventions/SKILL.md:16`、`references/modeling.md:7`、`skills/rule-modeling/SKILL.md:12,16`、`skills/carrier-conventions/references/rule-content.md:44` | `rules/*.md` → `output/rules/*.md`（`:44` 是示例命令 `Grep '^> 来源' rules/*.md`） | F |
| `skills/parliament/references/debate-protocol.md:13`、`assets/escalation-report.md:3`、`assets/agent-template.md:27` | `card-model/vocab/predicates.mjs` → `src/docgen/models/agents/types/derived.ts` | F |
| `skills/assertion-quality/references/manual.md:74` | → `data/docgen/models/rules/jsons/no-unverified-number/index.json` | F |
| `skills/prd-to-specs/references/conventions.md:3` | 「四个来源」换成 3 个现存样本：本 PRD、`docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md`、`docs/superpowers/plans/2026-11-28-retro-skills-typescript.md` | F |
| `skills/prd-to-specs/references/conventions.md:12` | 删「Spec 索引 → `docs/superpowers/specs/README.md`」那一行（该文件不存在，也不新建） | F |

---

## 4 状态与转移

每批是同一台状态机，**门在「已验」**：

```text
未开始 → 已删/已改 → 已自检（grep 归零 + tsc）→ 已验（npm run check 绿 + 分段数字对）→ 已提交
                            │                                        │
                            └──── 任一步红 → 回退本批（git checkout）→ 未开始
```

| 状态 | 进入条件 | 退出条件（判据） |
|---|---|---|
| 已删/已改 | 文件删除 + 编辑清单落盘 | 无 |
| 已自检 | `npx tsc --noEmit` exit 0；本批涉及符号 grep 0 命中 | 两条都成立 |
| 已验 | `npm run check` | exit 0、末行 `check 全部通过`、`测试文件数 X（src/**，基线 X）` 的 X = §3.2 的段后值 |
| 已提交 | 已验 | 一条提交，信息写明本批删了什么、测试少了几条 |

**批间禁止并行**：上一批未到「已验」，不得开始下一批。

**同文件跨批改**：`check-markdown-generation.mjs` 被批 C 与批 D 各改一次，一律按**内容匹配**改（不按行号），后一批不受前一批删行影响。

---

## 5 失败面与边界

| 编号 | 失败面 | 触发条件 | 处置 |
|---|---|---|---|
| F-1 | 导出面断裂 | 删了实现文件但漏改 `src/index.ts:16,18,19` | `npx tsc --noEmit` 报 TS2307；按报错补删 |
| F-2 | 门禁脚本断裂 | 漏改 `check-all.mjs` 的 import / 调用 | `npm run check` 报 `Cannot find module` |
| F-3 | 测试发现面缩水 | 删测试文件未降 `testFiles`，或降过头但文件没删够 | `check-all.mjs:239-241` 只判「实际 < 基线」，故必须两侧都打印、都等于 §3.2 的段后值 |
| F-4 | 登记集判红 | 删 `constraints.ts` 未改 `check-observable.test.mjs:534` | 该测试红，报文「登记文件不得被删除」 |
| F-5 | 死指针残留 | 删了 scope 里的文件却没改 `keywords.json` | `npm run doc:sweep -- --check` 报「scope 文件缺失」（不在 `npm run check`，属独立门） |
| F-6 | 孤儿残留 | 删 `check-buckets.ts` 漏删 `buckets.ts`；删 `render.ts` 漏删 `data.ts` | 不红；靠 AC-6 的孤儿 grep 抓 |
| F-7 | 误删同名活文件 | 把 `src/docgen/models/rules/types/index.ts` 当 D-10 删掉 | rule 生成链断，`rules:gate` 报模块缺失 |
| F-8 | 快照失主 / 目录死指针 | 删生成器留快照；删 `carriers/` 但 `testRefFiles/README.md:18` 仍指它 | 不红；靠 AC-5 与 AC-7 抓 |
| F-9 | 死豁免 | 删文件后豁免条目还在；注释里的条数是手抄的 | 不红（豁免只校验 reason 非空）；靠 AC-6 的豁免判据抓 |
| F-10 | 指针改错 | 改成的路径打不开，或改成一个不存在的目标（如 `specs/README.md`） | 逐个 `Test-Path` 为 False |
| F-11 | 混删测试文件 | 整删 `types.test.ts`，连带丢 4 条测保留模块的用例 | 不红；靠 AC-3 的段后文件数 + AC-2 的减少量兜住（整删会变成 −69 而不是 −65） |

---

## 6 可观察的验收判据

| 编号 | 判据 | 命令 | 期望 |
|---|---|---|---|
| AC-1 | 门禁全绿 | `npm run check` | exit 0；末行 `check 全部通过` |
| AC-2 | 测试减少量 = 65 | `node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts"` | `# tests 1499`；`# fail 0`；分段见 §3.2 |
| AC-3 | 测试文件数 = 72 且与基线同值 | `(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count`；`node -e "console.log(require('./data/ts-baseline.json').testFiles)"` | 两个输出都是 `72` |
| AC-4 | 被删符号零残留 | `Select-String -Path (Get-ChildItem -Recurse -File src,scripts -Include *.ts,*.mjs).FullName -Pattern 'checkBuckets\|checkPatternTable\|checkSharedChanges'` | 0 行 |
| AC-5 | 9 个对象均已不存在 | 逐个 `Test-Path`：`src/docgen/builders/agents/check-case-assert.ts`、`.../check-quotes.ts`、`src/docgen/models/agents/scripts/assert-pure-move.ts`、`.../scaffold-seat.ts`、`scripts/common/tools/search.mjs`、`src/docgen/builders/agents/policy/definitions/constraints.ts`、`src/observation-check/render.ts`、`src/docgen/builders/agents/components/specTestCaseGate.ts`、`src/docgen/models/agents/types/index.ts` | 9 行全 `False` |
| AC-6 | 无孤儿、无死豁免 | 孤儿：`Test-Path src/execution-matrix/buckets.ts`、`Test-Path src/observation-check/data.ts` 均为 `False`；死豁免：`Select-String -Path scripts/common/checks/check-markdown-generation.mjs -Pattern 'observation-check/render\.ts\|specTestCaseGate\.ts'` 为 0 行，且 `-Pattern 'run-pilot\.ts'` 命中 1 行 | 全部成立 |
| AC-7 | 指针改到真实位置 | ① 集合（两条都必须 0 行，且用负向断言排除仓外/已改的 `output/`）：`-Pattern '(?<!output/)(?<!\.trae/)agents/(\*\|<角色>\|<名>\|reviewer-\|senior-sdet\|speaker\|respondent-\|evidence-reader\|detective-observer)'`；`-Pattern '(?<!output/)rules/\*\.md'`。② 逐个：`output/agents/reviewer-product.md`、`output/agents/senior-sdet.md`、`src/docgen/models/agents/types/derived.ts`、`data/docgen/models/rules/jsons/no-unverified-number/index.json`、3 个 docs 样本路径全为 `True`（**前置**：先跑 `npm run agents:generate`） | ① 两条都是 0 行；② 全 `True` |
| AC-8 | 生成物零漂移 | `npm run agents:gate`、`npm run rules:gate` | exit 0；stdout 匹配 `baseline N/N`，N 由 `scripts/check-all.mjs:277` 的公式自算（当前 19） |
| AC-9 | 文档命名合规 | `npm run doc:name` | 末行「命名检查通过」 |

---

## 7 依据锚（判据出处汇总）

| 结论 | 锚 |
|---|---|
| 三处 `check-all` 调用与 import | `scripts/check-all.mjs:19,26,27,308,327,332` |
| 三行导出 | `src/index.ts:16,18,19` |
| 登记集与存在性断言 | `scripts/common/checks/check-observable.test.mjs:534,541` |
| 豁免 5 条、注释自称八项 | `scripts/common/checks/check-markdown-generation.mjs:21,25-29` |
| 同名活文件 | `src/docgen/models/rules/kind.ts:6` |
| 快照 README 两处 | `docs/testRefFiles/README.md:11,18` |
| 卡的真实生成目录 | `src/layout.ts:16-18` |
| `issue-without-solution` 真实位置 | `src/docgen/models/agents/types/derived.ts:25` |
| `data.ts` 的唯一读者 | `src/observation-check/render.ts:4` |
| 测试条数实测 1564 | 命令锚：`node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts"` → `# tests 1564` |
| 生成物基线位置 | `data/ts-baseline.json:7`（`outputSha256` 起始行） |

---

## 8 依赖与风险

| 项 | 说明 | 处置 |
|---|---|---|
| 依赖 1 | `@seedhuang/retro-skills-utils` 提供 `splitRow` / `fenceMask`；被删文件里也有引用 | 删文件不删依赖；`package.json` 不动 |
| 依赖 2 | `# tests` 下降容易被误读成「质量变差」 | 每批提交信息写「删 N 条，原因是删了对应实现」；回填 PRD 实测值 |
| 风险 1 | 误删 `models/rules/types/index.ts` | 删除用完整路径，禁用通配 |
| 风险 2 | `output/agents/*.md` 在 fresh clone 不存在 | AC-7 前置要求先 `npm run agents:generate` |
| 风险 3 | 单批过大导致 revert 粒度粗 | 按 §3.2 的 5 批提交，每批独立可回退 |
| 风险 4 | 批 C / 批 D 改同一文件，行号漂移 | 按内容匹配改，不按行号 |

---

## 9 显式假设（未经确认的推断）

| 编号 | 假设 | 若不成立的影响 |
|---|---|---|
| AS-1 | 本次范围 = PRD §2 整链 + §3.2 的 9 条（U-3 与 §3.2 均标「待删」） | 若只要 §3.2，跳过批 A，则测试减少 **22** 条（C 17 + D 5）、`testFiles` 80 → **77**（只删 C 的 2 个 + D 的 1 个 src 测试文件）；其余批次不受影响 |
| AS-2 | P-1 的目标是 `output/agents/<席>.md`，不把角色卡拷回仓内 | 若要求卡进 git，需另开「卡面进仓」需求 |
| AS-3 | 基线取实测 1564（`data/ts-baseline.json:3` 的 1584 已漂）；判据用「减少量 = 65」 | 基线再漂不影响判据，只影响绝对值 |
| AS-4 | 不重写 `data/scope-sweep/baseline.json`；`doc:sweep --check` 不在本次验收内 | 若要它绿，需补 impact-sheet，属独立需求 |
| AS-5 | PRD 附录 B 的 26 / 76 只覆盖 §3.2 范围；实测 65 / 72 写进 PRD 末尾的「修订记录」段，附录 B 原表不动 | 无 |
| AS-6 | `skills/parliament/SKILL.md:16` 的「本仓 `agents/` 经 aas 同步」不核实、不改（涉仓外同步机制） | 若 aas 确实把卡同步到仓内 `agents/`，该句不必改；若不同步，另立需求 |
| AS-7 | `types.test.ts` 保留文件、只删 1 条用例（保住 4 条测保留模块的覆盖） | 若坚持整删，则 `# tests` 变 −69、`testFiles` 变 71，需同步改 §3.2 与 AC-2/AC-3 |
