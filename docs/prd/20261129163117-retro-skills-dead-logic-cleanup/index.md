# retro-skills 过期逻辑清理（PRD）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**`、`src/execution-matrix/` 整链（除 `check-agent`）、`src/observation-check/render.ts`、`check-case-assert.ts`、`check-quotes.ts`、`assert-pure-move.ts`、`scaffold-seat.ts`、`scripts/common/tools/search.mjs`、`policy/definitions/constraints.ts`、`specTestCaseGate.ts`、`templates/rule.md.tpl`、`docs/testRefFiles/spec-testcase-gate.md`、`models/agents/types/index.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **状态**：草案（待评审）
> **创建**：2026-11-29 16:31:17
> **来源**：本轮对话（用户与主 agent，2026-11-29）。起因是清理 `docs/bak/rules` 与 `bak_skill` 时发现：归档的 6 个文件里，3 个是测试快照（合理），另 3 个是没人读的孤儿，却被 `npm run check` 里的自我对账代码养着。用户据此提出：**先固化这条结论，再全仓排查同类「过期且没人用」的逻辑**。
> **适用范围**：`d:\Seed\retro-skills` 的 `src/`、`scripts/`、`skills/`、`data/` 中「检查/守卫/CLI」类代码与其被检对象。
> **回答目标**：把「什么算过期逻辑」的判定标准、已确认的处置清单、以及后续排查与确认机制固定下来；回答「哪些代码可以删、依据是什么、谁来复核」。
> **不适用**：`scripts/` 转 TS（已由 TS PRD 定案）；`output/` 生成物内容；行为语义与退出码的变更。

---

## 0 已裁结论

| 编号 | 决定 | 备注 |
|---|---|---|
| U-1 | 判定标准 = **活对象原则**：一条检查必须对着「运行时真有人读」或「生成流程真会写」的对象；否则视为过期逻辑 | 用户原话：检查一个不是某生效 skill 一部分的文件，「检查了一个寂寞」 |
| U-2 | 归档的 3 个测试快照收进 `docs/testRefFiles/`，视为 testcase 的一部分，保留 | 已于 `41c7975b` 落地，附 README 说明清单与纪律。**2026-11-29 改口径**：只保留「仍被活测试读取」的快照；读者是退役代码的快照不保留 |
| U-3 | `execution-matrix` 中「执行力度/归桶/模式表/评级/共享项台账」整条链判定为过期逻辑，**待删** | 见 §2 |
| U-4 | `check-agent.ts` 保留：它检查的是 `output/agents/*.md`（AI 席真正在用的角色卡），属活产物 | 保留其 36 条测试 |
| U-5 | 删除前必须有 **SDET + 审计** 两方确认「没找错」；结论落本 PRD 附录 | 用户要求 |
| U-6 | 本 PRD 只记录与判定，不直接改行为；实施另出计划 | — |
| U-7 | D-8 四件套（退役规则生成器 `specTestCaseGate.ts`、`templates/rule.md.tpl`、`migrate.test.ts`、快照 `docs/testRefFiles/spec-testcase-gate.md`）**一起删** | 用户 2026-11-29 裁定；同时按 U-2 新口径改注 |
| U-8 | D-6 职责约束登记表 `constraints.ts` **删表**，不改为真单源 | 用户 2026-11-29 裁定；须同批改 `check-observable.test.mjs:534/541` 的登记集 |

---

## 1 事实基线（已取证）

### 1.1 归档 6 个文件的真实状态

| 文件 | 真实读者 | 判定 |
|---|---|---|
| `docs/testRefFiles/dev-workflow-mainline.md` | `dev-workflow-rule.test.ts`、`dev-workflow-files.test.ts` | 测试快照，保留 |
| `docs/testRefFiles/spec-testcase-gate.md` | `migrate.test.ts`（逐字节黄金基线） | 测试快照，保留 |
| `docs/testRefFiles/observable-criteria.md` | `check-observable.test.mjs` | 测试快照，保留 |
| `src/execution-matrix/carriers/rule-inspector-criteria.md` | 仅 `check-buckets.ts` / `check-pattern-table.ts` / `shared-items.ts` 的自我对账 | 孤儿，待删 |
| `src/execution-matrix/carriers/skill-authoring-convention.md` | 同上 | 孤儿，待删 |
| `src/execution-matrix/carriers/no-git-write.md` | 仅 `pattern-table.md:9` 的 `文件:行号` 锚点 | 孤儿，待删 |

> 与 §3.2 D-8 的张力：`docs/testRefFiles/spec-testcase-gate.md` 的唯一读者是 `migrate.test.ts`，而 `migrate.test.ts` 测的是已退役的生成器。**已裁（U-7）**：四件一起删，本行「测试快照，保留」随 U-2 新口径失效。

### 1.2 被判为过期的链（证据）

| 对象 | 证据 | 结论 |
|---|---|---|
| 执行力度 ①–⑨ / X1–X3 的评分 | 属外部 CLI `scs check rules` 的扩展组；本仓无任何代码实现评分 | 本仓这份是**镜像** |
| 现役 rule 评测是否用它 | `skills/rule-eval/references/legacy-scoring.md:12,16-21`：执行力度列为「扩展组」，且「不能当主判据，也不能当及格门槛」 | 现役评测不用 |
| `pattern-table.md` / `rate.ts` | `rate.ts` 无业务 import（仅自身测试）；`package.json` 无 `rate` 命令 | 评级空转 |
| `check-buckets.ts`（rule/skill 面）+ `shared-changes/` | 唯一读者是自身测试与 `check-all` ②.6 段；产出仅影响 check 红绿 | 自我对账 |
| `criteria.md`（A/B/C 15 项） | `check-agent.ts` 只在注释里引用，不读文件；`skills/` 0 处引用；A3–A7 逻辑已硬编码在代码里 | 无人读的说明书 |
| AI 判的那半（A1/A2/B1–B4/C 组） | 落位 `data/quality/.inspector-annotations.json`，但无任何活技能指示谁判谁写；只有测试写 | 无人执行 |

### 1.3 判据出处

- `docs/testRefFiles/*` 与 `src/execution-matrix/*` 的迁移见提交 `41c7975b`、`650b4f92`。
- 「执行力度属外部评分扩展组」见 `skills/rule-eval/references/legacy-scoring.md:5-21`。

---

## 2 处置清单

### 2.1 待删（U-3）

| 对象 | 连带 |
|---|---|
| `src/execution-matrix/carriers/`（3 文件） | — |
| `src/execution-matrix/pattern-table.md` | 模式表守卫、`rate.ts` 与其测试 |
| `src/execution-matrix/rate.ts` + `rate.test.ts` | 4 条测试 |
| `src/execution-matrix/check-pattern-table.ts` + `.test.ts` | 10 条测试 |
| `src/execution-matrix/check-buckets.ts` + `.test.ts` | 16 条测试 |
| `src/execution-matrix/shared-changes/`（守卫 + `changes.md` + 测试） | 4 条测试 |
| `src/execution-matrix/shared-items.ts` | — |
| `src/execution-matrix/criteria.md` | 机器判据仍在 `check-agent.ts` |
| `scripts/check-all.mjs` ②.6 段调用、`src/index.ts` 两个导出、`data/scope-sweep/keywords.json` 中指向 `carriers/` 的 scope | 漏改会让 check 红 |

预计影响：`# tests` 1564 → 约 1530。

### 2.2 保留（U-4）

`src/execution-matrix/check-agent.ts` + `check-agent.test.ts`（36 条）：检查对象是 `output/agents/*.md`，属活产物。

---

## 3 待排查：其他过期逻辑

### 3.1 排查方法（按活对象原则）

对每个「检查/守卫/CLI/常量表」问三句，任一为否即怀疑过期：

1. 被检对象是运行时被读或被生成流程写的吗？
2. 除自身测试外，还有活代码/活技能引用它吗？
3. 它的产出（finding / 退出码）会改变别的行为，还是只改变 check 红绿？

线索优先级：无人调用的 CLI → 只被自身测试 import 的模块 → 只服务镜像的守卫 → 注释里写着「过渡态 / 阶段 X 收口 / 临时」但一直没收口的机制。

### 3.2 排查结论（已过 SDET + 审计双复核）

排查手法（可复算）：先建全仓 import 图，统计每个非测试模块的「非测试引用者」数量；引用数为 0 的，再逐个查 `package.json` scripts、`scripts/check-all.mjs` 的 spawn 调用、`skills/**/*.md` 的正文指针。

**方法盲点（复核发现，已补进判据）**：import 图看不到 `spawnSync(process.execPath, [join(HERE, 'x.ts')])` 拼出来的路径，也看不出注释/豁免条自述的真假。D-9 就栽在这一条：它零 import，却被测试与 npm script 用 spawn 调着。故每条必须三查——import 图 + 全仓 spawn/命令串 + 注释所指对象是否还存在。

**共性连带**：删 `src/**` 下的测试文件会让 `scripts/check-all.mjs:238-241` 的「测试发现面不得缩水」判红（基线在 `data/ts-baseline.json:4`，`testFiles` = 80）。凡删 src 测试文件的批次，必须同批下调该基线，否则 check 红。

> 状态：复核已完成（附录 A/B）。D-9 被推翻，已移出清单；D-8 与 §0 的 U-2 冲突，改标「待裁」。

#### A 类：零活引用（代码层）

| 编号 | 对象 | 证据（引用者 = 谁在用） | 判定 | 处置 | 影响 |
|---|---|---|---|---|---|
| D-1 | `src/docgen/builders/agents/check-case-assert.ts` | 全仓非测试引用者 0；自身注释 `check-case-assert.ts:10`「不进 `npm run check`」；`package.json`、`check-all.mjs`、`skills/` 均 0 处 | 一次性验收器（计划→用例空心校验），验收对象已结项 | 待删 | 无测试，不改 `# tests` |
| D-2 | `src/docgen/builders/agents/check-quotes.ts` | 非测试引用者 0；注释唯一指认的消费者 `sb-contract-layer.test.mjs`（`check-quotes.ts:4`）全仓不存在 | 同上，且注释所指的守卫已消失 | 待删；连带处理失主记录 `docs/after/20261103214829-check-quotes-not-in-gate-open-decisions.md` | 无测试，不改 `# tests` |
| D-3 | `src/docgen/models/agents/scripts/assert-pure-move.ts` | 非测试引用者 0；`:2` 自述「纯搬迁校验」，比对的是 `restructure-base` 这个历史 ref 的旧 blob | 一次性迁移校验器，迁移已收口 | 待删 | 无测试，不改 `# tests` |
| D-4 | `src/docgen/models/agents/scripts/scaffold-seat.ts` | 唯一引用者 `src/docgen/models/agents/scripts/test/scaffold-seat.test.ts:10`；`skills/agent-modeling` 0 处提到 | 只被自身测试调用的 CLI | 待删（连带其测试；同批下调 `ts-baseline.json` 的 testFiles） | `# tests` −5（实测） |
| D-5 | `scripts/common/tools/search.mjs` | 唯一引用者 `scripts/common/tools/search.test.mjs:11`；`check-legacy-paths.test.mjs:41` 只把它当夹具字符串 | 无人调用的工具 CLI | 待删（连带其测试；它在 `scripts/` 下，不计入 testFiles 基线） | `# tests` −7（实测） |
| D-6 | `src/docgen/builders/agents/policy/definitions/constraints.ts` | 非测试 import 0；`:1-2` 自称「唯一存放『约束：』整句文本的地方」；实际卡面那句由 `src/docgen/models/agents/render/sections.ts:461` 的权限派生句生成（`约束：只${allow}，${forbids}。`），席模型 json 也没有 `constraints` 键 | 登记表被绕过：本表改与不改都不影响任何生成物 | 待**删表**（U-8 已裁，不改为真单源）。**连带必改** `scripts/common/checks/check-observable.test.mjs:534`、`:541`（`POLICY_REGISTERED` 含它，且断言「登记文件不得被删除」） | 无测试，不改 `# tests`；但漏改上面那两条会让 check 红 |
| D-7 | `src/observation-check/render.ts` | 唯一引用者 `src/observation-check/render.test.ts:5`；`check-markdown-generation.mjs:28` 豁免条自述「S2 遗留席位 README 渲染副本；删除/迁移属 S2 修订（M13）」 | 只被自身测试养着的遗留渲染副本 | 待删（连带 `render.test.ts`、同目录 `data.ts`、`:28` 那条豁免） | `# tests` −4（实测） |
| D-8 | `src/docgen/builders/agents/components/specTestCaseGate.ts` + `src/docgen/builders/agents/templates/rule.md.tpl` + 唯一测试 `src/docgen/builders/agents/test/migrate.test.ts` + 快照 `docs/testRefFiles/spec-testcase-gate.md` | 非测试引用者 0（只出现在 `check-markdown-generation.mjs:29` 豁免条）；`migrate.test.ts:14` 自述「生成规则已退役」，测试做的就是「渲染结果 === 已归档快照」 | 退役生成器，只被自己的等价测试闭环养着 | **待删四件套**（U-7 已裁：生成器 + 模板 + 测试 + 快照一起删；U-2 口径同步改为「只留被活测试读取的快照」）。连带 `check-markdown-generation.mjs:29` 豁免与 `docs/testRefFiles/README.md:11` | `# tests` −5（实测），另连带 `docs/testRefFiles/README.md:11` |
| D-10 | `src/docgen/models/agents/types/index.ts` | 唯一引用者 `src/docgen/models/agents/test/types.test.ts:5`；同能力实际在 `verify-models.ts` 的 `verify`（`verify/` 目录下 `MODELS`/`detectAll`/`validateModel` 0 命中）；`derived.ts` 的真实消费方 `src/docgen/models/agents/render/index.ts:2` 与 `verify/checks.ts:7` 都直接 import | 并行的类型判定入口，无活消费 | 待删（连带其测试；**勿误删**同名活文件 `src/docgen/models/rules/types/index.ts`，它被 `models/rules/kind.ts:6` 使用） | `# tests` −5（实测） |

> 已移出清单：`src/review-ledger/scripts/run-pilot.ts`（原 D-9）。推翻依据：`src/review-ledger/test/fixtures.test.ts:15,32` 用 spawn 调它、`src/review-ledger/scripts/measure-token-efficiency.ts:44-45` 在缺产物时调它（`package.json` 的 `measure:ledger` 两条 script 驱动）、`README.md:77` 对外给命令。属活对象，保留。

#### B 类：活技能里的过期指针（不是代码，但会让人按图索骥扑空）

| 编号 | 对象 | 证据 | 判定 | 处置 |
|---|---|---|---|---|
| P-1 | `skills/parliament/references/doc-taxonomy.md:20,24,28,32,36,40,44,48` 与 `:11` 目录说明、`skills/dev-workflow/SKILL.md:42`、`skills/prd-to-specs/SKILL.md:55` 写的 `agents/<席>.md` | 仓根无 `agents/` 目录，`.trae/agents/` 也不存在；角色卡实际生成在 `output/agents/<席>.md`（`src/layout.ts` 的 `agentsDir`） | 路径过期（分层改造后未回改） | 改为 `output/agents/<席>.md` |
| P-2 | `skills/parliament/references/debate-protocol.md:13`、`skills/parliament/assets/escalation-report.md:3`、`skills/parliament/assets/agent-template.md:27` 写的 `src/docgen/builders/agents/card-model/vocab/predicates.mjs` | 该路径不存在；`issue-without-solution` 判据实际在 `src/docgen/models/agents/types/derived.ts:25` | 路径过期 | 改指真实位置 |
| P-3 | `skills/assertion-quality/references/manual.md:74` 的 `data/docgen/models/rules/no-unverified-number.json`；`skills/prd-to-specs/references/conventions.md:12` 的 `docs/superpowers/specs/README.md` | 两处路径不存在；同 id 的规则模型实际在 `data/docgen/models/rules/jsons/no-unverified-number/index.json`（规则本体活着，只是路径少两级，**别连带删模型**）；`specs/` 下无 README 索引 | 路径过期 | 改指真实位置 |
| P-4 | `skills/prd-to-specs/references/conventions.md:3` 的「四个来源」中三处：`docs/prds/规则与标签.md`、`specs/m4c-folder-rules.md`、`plans/2026-09-14-M1-handshake.md` | 三处均不存在（`docs/prds/` 下 0 个 md）；同句的 `docs/superpowers/specs/README.md` 也不存在（见 P-3） | 引用的样本来源已全部失效 | 换现存样本，或改成不指具体文件的原则描述 |

> 复核纠偏：`skills/assertion-quality/references/title-criterion.md:5` 的 `rules/title-not-stronger-than-criterion.md` 是「来源：原…」沿革注，不是活指针，按 U-1 不构成过期，保留。

---

## 4 确认机制（U-5）

| 角色 | 任务 | 产出 |
|---|---|---|
| SDET | 复核每条「过期」判定是否会误删：找出被忽视的调用方、隐性依赖、边界场景 | 逐条 `确认 / 推翻 / 存疑` + 理由 |
| 审计（reviewer-audit） | 复核过程与证据：判定是否有出处、处置是否有遗漏、影响估算是否可复算 | 逐条核对表 + 放行结论 |

两方结论均落本 PRD 附录；出现「推翻」的条目从 §2 删除并记录原因。

---

## 5 风险

| 风险 | 说明 | 处置 |
|---|---|---|
| 误删活对象 | 某模块被外部工具或未入仓脚本调用 | 删除前用 SDET + 审计双确认；分批提交，单批可 revert |
| 计数下降引误解 | 删除带来 `# tests` 下降 | 在每批提交信息与本 PRD 记明下降原因与条数 |
| 判据丢失 | `criteria.md` 的 A/B/C 口径随文件删除而消失 | 机器判据已在 `check-agent.ts`；AI 判的那半若以后要用，重写为活技能的自检清单，不复活本文件 |

---

## 附录 A：SDET 复核结论

复核方式：只读检索 + 读文件，未改任何文件、未跑 `npm run check`（无写权限）。逐条结论：

| 编号 | 结论 | 关键理由 / 证据 |
|---|---|---|
| D-1 | 确认 | `package.json`、`check-all.mjs`、`skills/` 均 0；删后 ①b 的「tsc 收录数 == 磁盘数」两侧同减，不红 |
| D-2 | 确认 | 指认的 `sb-contract-layer.test.mjs` 全仓无（含 `.ts` 后缀）；连带 `docs/after/…check-quotes…md` 失主 |
| D-3 | 确认 | 默认 `--base restructure-base`，`scripts/` 下无对应用例 |
| D-4 | 确认 | 仅被自身测试 spawn；**但**删测试会让 `ts-baseline.json:4` 的 testFiles 80 → 79，`check-all.mjs:241` 判红 |
| D-5 | 确认 | 唯一引用是自身测试；`scripts/` 侧不计入 testFiles 基线，删了不触发缩水判据 |
| D-6 | 确认 | 卡面「约束：」由 `permissions` 拼，不读本表；**但** `check-observable.test.mjs:534` 把它列入 `POLICY_REGISTERED`、`:541` 断言「登记文件不得被删除」，删即红 |
| D-7 | 确认 | 仅 `render.test.ts:5` 引用；`:28` 豁免条只校验 reason 非空、不校验文件存在，故豁免条变僵尸不红 |
| D-8 | 确认（与 U-2 冲突） | 组件 + `rule.md.tpl` + `migrate.test.ts` 成闭环；删则 `docs/testRefFiles/spec-testcase-gate.md` 失主，与 §0 U-2「快照保留」冲突，需用户先改口径 |
| D-10 | 确认 | 仅 `types.test.ts:5`；`render/index.ts:2` 与 `verify/checks.ts:7` 直接取 `derived.ts`。注意别误删 `models/rules/types/index.ts`（活） |
| P-1 | 确认 | 仓内既无 `agents/` 也无 `.trae/agents/` |
| P-2 | 确认 | `card-model/` 整目录不存在，判据已迁 `derived.ts:25` |
| P-3 | 确认（需纠偏） | `no-unverified-number` 是路径少两级，模型本体活着，别连带删 |

推翻一条：

| 编号 | 结论 | 推翻依据 |
|---|---|---|
| D-9 `run-pilot.ts` | **推翻** | `fixtures.test.ts:15,32` spawn 调它；`measure-token-efficiency.ts:44-45` 缺产物时调它（`package.json` 的 `measure:ledger` 驱动）；`README.md:77` 对外给命令。删必红 |

SDET 额外发现：`skills/prd-to-specs/references/conventions.md:3` 的「四个来源」有三处已不存在（已收为 P-4）。

---

## 附录 B：审计核对结论

复核方式：逐条打开引用行核原文、重建 import 图、检索 spawn 调用。逐条结论：

| 编号 | 出处 | 遗漏 / 纠偏 | 影响数字 | 结论 |
|---|---|---|---|---|
| D-1 | 成立 | 无 | 0 | 放行 |
| D-2 | 成立 | 无 | 0 | 放行 |
| D-3 | 成立 | 无 | 0 | 放行 |
| D-4 | 成立 | 无 | 5 | 放行 |
| D-5 | 成立 | 无 | 7 | 放行 |
| D-6 | 部分成立 | 原写「整句硬编码在 `sections.ts:461`」不准：那句是权限派生句；漏了 `check-observable.test.mjs:534/541` 的连带 | 0 | 需补证（已改写在 §3.2） |
| D-7 | 成立 | 漏了 `data.ts` 会成孤儿（只被 `render.ts` 与 `render.test.ts` 读） | 4 | 需补证（已改写在 §3.2） |
| D-8 | 成立 | 漏了 `:29` 豁免与 `testRefFiles/README.md:11`；且与 U-2 冲突 | 5 | 驳回（须先改 U-2） |
| D-9 | **不成立** | 「无 import、无 scripts 入口」不实 | 误删打断 T5-01 / T6-04 | 驳回（已移出清单） |
| D-10 | 部分成立 | 原写「`verify/` 侧另有实现」不实：并行实现在 `verify-models.ts` 的 `verify` | 5 | 需补证（已改写在 §3.2） |
| P-1 | 成立 | 原写「5 处」不实：`doc-taxonomy.md` 有 8 行 + 第 11 行，外加上面两个 SKILL.md | 非测试 | 需补证（已改写在 §3.2） |
| P-2 | 成立 | 另 2 处（`escalation-report.md:3`、`agent-template.md:27`）原清单未列 | 0 | 放行（已补进 §3.2） |
| P-3 | 部分成立 | `title-criterion.md:5` 是沿革注、非活指针，按 U-1 不算过期 | 0 | 需补证（已改写在 §3.2） |

审计跨条结论（三条，均已落进 §3.2 或下列处置纪律）：

1. **方法论**：以「注释 / 豁免条自述」当唯一证据不可靠（D-9 的反例）。排查判据统一为「import 图 + spawn/命令串 + 注释所指对象是否还在」三查。
2. **同根**：D-7 / D-8 / 原 D-9 都挂在 `check-markdown-generation.mjs` 的 ALLOWLIST（第 25/28/29 行）。删文件必须同批删豁免并改注释里的「现八项」计数，否则留死豁免。
3. **测试面基线**：D-4 / D-7 / D-8 / D-10 会各删一个 `src/**` 测试文件（共 4 个），必须同批把 `data/ts-baseline.json` 的 `testFiles` 从 80 下调为 76，否则 `check-all.mjs:238-241` 判「测试发现面缩水」。测试条数合计影响：5+7+4+5+5 = 26。

---

## 修订记录（2026-11-29 实现后实测）

- 实际删除：PRD §2 整链 + §3.2 的 9 条，合计删除测试 **65** 条（`# tests` 1564 → 1499）；`data/ts-baseline.json` 的 `testFiles` 80 → 72。
- 与附录 B 的差异说明：附录 B 的「合计 26 条 / testFiles 80 → 76」只覆盖 §3.2 范围（不含 §2 整链），且 §2.1 的「约 1530」为估算；以本条实测为准，附录 B 原表作为当时的核对记录保留不动。
- AS-6 已证伪并改判：`skills/parliament/SKILL.md:16` 的「本仓 `agents/` 经 aas 同步」改为「本仓 `output/agents/` 经 aas 同步」。推翻依据 = 仓外 `d:\Seed\agent-assets-sync\sync.config.json:32-40` 的 `linkTargets` 第 3 条：`srcDir` 为 `output/agents`、`dstDir` 为 `~/.trae-cn/agents`，即 aas 只把 `output/agents/` 链到 `~/.trae-cn/agents/`，不写仓内 `agents/`（该目录本就不存在）。
