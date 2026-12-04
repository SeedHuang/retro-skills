# 设计：`perspective` → `dimension` 改名（P4 批）

> 需求源：**上游 PRD §6.10 已定稿并签字**（`docs/prd/20261203162000-agent-trigger-capability-model.md:490` 原文「第 6、7 条已签字（2026-12-03）」，`:502` 原文「第 7 条把 `perspective` 改名 `dimension`」）。本批**不另写 PRD**：需求、维度词表、一正一反判例均在上游 §6.10（`:396-438`），此处只写设计与验收，避免同一结论存两处。
> 前一批：`docs/superpowers/plans/2026-12-04-agent-card-prose-elimination.md`（已收口）；本批是其遗留项 P4，登记在 `docs/after/20261204105547-agent-card-prose-elimination-open-decisions.md:8-19`。

## 0 术语

| 术语 | 中文解释 |
|---|---|
| 维度（dimension） | 评审**看什么**的分析面向（如「成本与收益」），挂在**席**上，不挂在触发器上 |
| 视角（perspective） | 「主体 × 维度」的结果（「精算 从 成本与收益 维度」）。它是句子产物，不是配置项 |
| 词表（`dimensions`） | 共享层里 id → 中文标签的映射；改名后值去掉「视角」后缀 |
| `DIMENSION_TAUTOLOGY` | 反例判据：维度归一化后等于「角色名 + 通用后缀」（如 AI 工程），等于用角色复述维度 → 红 |
| 键形态命中 | 检索 `"dimension":`（带冒号）而非裸串 `"dimension"`；裸串会撞上问题卡字段，把 12 当席数 |
| `judgedBy` | 算子的判据路径声明；改名后从 `trigger:perspective` 变 `seat:dimension` |

## 1 背景与目标

上游 §6.10 的两条理由（`:398-400` 原文）：① 视角是「主体 × 维度」的结果，拿它作字段名会把「谁在看」和「看什么」混为一谈；② 当前 11 个维度与 11 个席 1:1、无跨席复用，共享表只是角色名的第二份写法。

本批目标：把「视角」从触发器字段提升为席字段，并让卡面句子从「AI 工程视角评审」变成「模型行为与提示质量评审」（即「做<维度>评审」），同时补上「维度不能是角色复述」的机判。

## 2 范围与非目标

**范围**

| # | 改动面 | 具体 |
|---|---|---|
| 1 | 数据字段 | 11 席 `seat.triggers[].perspective` → `seat.dimension`（挂在 `seat` 上，删触发器上的键） |
| 2 | 句子引用 | `seat.description` 里 `dispatchReview.args.perspective: "trigger.perspective"` → `dimension: "seat.dimension"` |
| 3 | 词表 | `_shared.json` 的 `perspectives` → `dimensions`，11 个值去掉「视角」后缀并按上游 `:414-426` 取维度词 |
| 4 | 算子 | `dispatchReview` 的 args 形状、`judgedBy`、渲染模板（`operators.ts:722-737`） |
| 5 | 校验 | `checks.ts` 的触发声明校验（`:482` `isElement`、`:484` `triggerBad`）改按 `seat.dimension`；新增 `DIMENSION_TAUTOLOGY` |
| 6 | 类型与登记 | `sections.ts:92/225`、`checks.ts:52/150`、`types/base.ts:30` 的 `perspective` 键与 `perspectives` 词表名；`scripts/common/checks/check-doc-nodes.mjs:15` 的 `TABLES` 词表清单（`'perspectives'` → `'dimensions'`，漏改则词表登记静默失效） |
| 7 | 产物与基线 | 11 席 description / 触发 / 动作三句文本变；`_baseline.json` 重签、`output-hash.txt` 更新 |
| 8 | 动作句的来源字段 | 11 席 `duty.action.scope` 现值是「X 视角」（如 `AI 工程视角`，`reviewer-ai/index.json:46`），动作句由 `动作：对<objects>做<scope><verb>`（`operators.ts:1084`）直接拼出——不改它，第三句仍印「视角」，AC-03 / AC-04 不可能成立 |

**非目标**

- 不做 `capabilities[]` 替换 `duty.action`（上游 §11 第 1/2 条未签）。
- 不动问题卡字段：`reviewer-audit/index.json` 的 `"id": "dimension"` 与 `"dimension",` 属 issue-card 字段，本批一行不改（TC-044 排除项）。
- 不新增 `seat.dimensions: string[]`（上游写「预留」，无需求方，不加）。
- 不改 rule 卡（`output/rules/`）与 skill 正文。

## 3 输入与输出

| 面 | 内容 |
|---|---|
| 输入 | 18 份 `index.json` + `_shared.json` + `src/docgen/models/agents/**` 与 `src/docgen/models/shared/operators.ts` |
| 输出（数据） | 11 席出现 `"dimension":` 键；`"perspective"` 在 `index.json` 归零（22 处全部属本批改名面：11 处 `triggers[].perspective` + 11 处 `args.perspective`） |
| 输出（产物） | `output/agents/*.md` 中 `视角` 归零；11 席三句改「做<维度>评审」 |
| 输出（账） | `_baseline.json` 11 席重签、`output-hash.txt`、`output/registry/attribution.json` 重算 |

## 4 状态与转移

迁移顺序（每步都可单独跑门，不留半改名状态）：

1. 共享层先加 `dimensions` 词表（与 `perspectives` 并存一瞬）→ 跑 `npm run agents:generate` 应零 diff（词表未被引用）。
2. 11 席加 `seat.dimension`、改 `args` 引用 → 产物文本变、校验可能先红（`triggerBad` 仍读旧键）。
3. 算子与校验同批切换（`dispatchReview` args / `judgedBy` / `isElement`）→ 门回绿。
4. 删 `perspectives` 词表与 `triggers[].perspective` → `"perspective"` 归零。
5. 重签基线 + 哈希留档 + 全量门。

## 5 失败面与边界

| # | 失败面 | 症状 | 挡住它的判据 |
|---|---|---|---|
| 1 | 半改名：数据改了、算子仍读 `trigger.perspective` | 产物句子空或抛错 | AC-04（句面逐席抽查）+ `attribution` 归属表非空 |
| 2 | 只改数据没改校验 | `triggerBad` 仍要求 `triggers[].perspective` → 全席红 | AC-06（`verify-models` 全绿） |
| 3 | 维度写成角色复述（`ai-engineering`） | 卡面仍是「AI 工程」 | AC-05（`DIMENSION_TAUTOLOGY` 正反例） |
| 4 | 词表漏改但仍被 `ctx.label('perspectives', …)` 取 | 出句印出原始 id 或空串 | AC-04（句面必须含中文维度词） |
| 5 | 把问题卡 `"dimension"` 当席维度 | 席数误判 12，门恒绿 | AC-01 只认键形态 `"dimension":` |
| 6 | 混进零 diff 批 | 违反上游 `:437` 「属文案 + 字段重命名批」 | AC-08（哈希 diff 份数 = 11，非 0） |
| 7 | 只改词表与触发器，漏 `duty.action.scope` | 动作句仍印「AI 工程视角」，`视角` 剩 11 处 | AC-03（`视角` 归零，含动作句）/ TC-114 |

## 6 可观察的验收判据

| 编号 | 判据（可执行） | 对应用例 |
|---|---|---|
| AC-01 | `"dimension":` 键形态命中 **11** 个 `index.json` | TC-101 |
| AC-02 | `"perspective"` 在 11 席 `index.json` 命中 **0** | TC-102 |
| AC-03 | `output/agents/` 中「视角」命中 **0**（现状 33 处） | TC-103 |
| AC-04 | 11 席三句形如「做<维度>评审」，且维度词与 `_shared.json` 的 `dimensions[seat.dimension]` 逐字一致 | TC-104 |
| AC-05 | `DIMENSION_TAUTOLOGY`：正例（`cost-benefit`/`security`）不红；反例（`AI 工程`）红 | TC-105 / TC-106 |
| AC-06 | 模型校验全绿（`verify-models` 无 `TRIGGER_UNKNOWN` / 无未知键） | TC-107 |
| AC-07 | `prose-scan` 七码仍全 0；`coverage-matrix` 无新增 legacy 段 | TC-108 |
| AC-08 | 产物哈希 diff = 11 席（其余 7 份不变），且 `_baseline.json` 11 席已重签 | TC-109 |
| AC-09 | `npm run check` 末行 `check 全部通过` | TC-110 |
| AC-10 | 回滚演练：`git revert` 本批唯一 commit 后 `npm run check` 仍通过 | TC-111 |
| AC-11 | `duty.action.scope` 与 `dimensions[seat.dimension]` **逐字相等**（新增 `DIMENSION_SCOPE_DRIFT`：11 席任一不等即红） | TC-125 |

## 7 依据锚

| 结论 | 锚 |
|---|---|
| 字段/词表/渲染/归属/判据路径五项目标 | 上游 PRD `:406-410`（表） |
| 11 席维度词表 | 上游 PRD `:414-426`（表） |
| 一正一反判例与边界 | 上游 PRD `:430-432` |
| 属「文案 + 字段重命名批」 | 上游 PRD `:436-438` |
| 第 6、7 条已签、正文已同步 | 上游 PRD `:490`、`:502` |
| 键形态 vs 裸串、排除项 | `docs/superpowers/specs/2026-12-04-agent-card-prose-elimination-testcase.md:640` |
| 现状 22 处分布 | `data/docgen/models/agents/jsons/reviewer-ai/index.json:18`（`triggers[].perspective`）、`:30`（`args.perspective`） |
| 现状词表 11 项 | `data/docgen/models/agents/jsons/_shared.json:1750-1762` |
| 算子三面（args / judgedBy / 模板） | `src/docgen/models/shared/operators.ts:722/727/737` |
| 触发声明校验 | `src/docgen/models/agents/verify/checks.ts:482/484`；码名 `TRIGGER_UNKNOWN`（`src/docgen/models/agents/verify-models.ts:35`） |
| 动作句取 `scope` 拼句 | `src/docgen/models/shared/operators.ts:1084` |
| 11 席 `scope` 现为「X 视角」 | `data/docgen/models/agents/jsons/reviewer-ai/index.json:46` |
| 词表登记清单含 `perspectives` | `scripts/common/checks/check-doc-nodes.mjs:15` |

## 8 依赖与风险

| 项 | 说明 |
|---|---|
| 依赖 | 上游 §11 第 7 条已签（`:490`）；不依赖未签的第 1–5 条 |
| 风险 1 | 11 席文本全变 → 基线必须重签，否则 `baseline-note` 判红；按 §4 第 5 步执行 |
| 风险 2 | `judgedBy` 改名会牵动归属表锚：`attribution ok` 需重新生成后核对句数 |
| 风险 3 | 若别处仍用 `perspectives` 词表键（含 skill/rule 文档引用），改名会静默失效；§4 第 1 步用「并存期零 diff」把它暴露出来 |

## 9 显式假设（未确认，需用户或上游裁决）

1. 「维度词」取上游 `:414-426` 的字面取值（如 `模型行为与提示质量`），不自行改词；若上游后续改词，本批只随锚更新。
2. `seat.dimension` 为**可选**键：11 席有、其余 7 席无；不强制全席补齐。
3. `DIMENSION_TAUTOLOGY` 的「通用后缀」清单取 `工程`/`技术`/`文档`/`检查` 四词（上游只给 `工程` 一例，其余三条为本次假设，见 TC-106）。

## 10 需求承接表

| 上游 §6.10 行 | 要求 | 本 spec 节 | 验收 |
|---|---|---|---|
| `:406` 字段 | `triggers[].perspective` → `seat.dimension` | §2 #1、§11.1 | AC-01 / AC-02 |
| `:407` 词表 | `perspectives` → `dimensions`，去「视角」后缀 | §2 #3、§11.1 | AC-04 |
| `:408` 渲染 | `做<X>视角评审` → `做<dimension>评审` | §2 #4、§11.2 | AC-03 / AC-04 |
| `:409` 归属 | 挂席上，不挂触发器 | §2 #1、§11.1 | AC-01 |
| `:410` 判据路径 | `trigger:perspective` → `seat:dimension` | §2 #5、§11.3 | AC-06 |
| `:412-426` 词表 | 11 席维度词 | §9 第 1 条、§11.1 | AC-04 |
| `:428-432` 判例 | `DIMENSION_TAUTOLOGY` 正反例 | §5 #3、§11.3 | AC-05 |
| `:436-438` 影响 | 文案 + 字段重命名批，基线/哈希更新 | §4、§8 | AC-08 |

## 11 技术方案设计

### 11.1 数据迁移

| 文件 | 改法 |
|---|---|
| 11 席 `index.json` | 删 `seat.triggers[].perspective`；在 `seat` 下加 `"dimension": "<code>"`；`seat.description` 的 `dispatchReview.args` 由 `perspective: "trigger.perspective"` 改 `dimension: "seat.dimension"` |
| 11 席 `index.json`（动作句） | `duty.action.scope` 由「X 视角」换成维度词，取值与 `dimensions[seat.dimension]` 同字（如 `AI 工程视角` → `模型行为与提示质量`） |
| `_shared.json` | `perspectives` 块改名 `dimensions`，11 个值换成上游 `:414-426` 的维度词（`cost-benefit: 成本与收益` 等） |
| 其余 7 席 | 不加 `dimension`；不改 |

### 11.2 算子契约

`dispatchReview`（`operators.ts:722-737`）：

- `args`：`objects`（path）、`dimension`（path，必填）替换原 `perspective`。
- `judgedBy`：`['trigger:objects', 'seat:dimension']`。
- 模板：`当<by>调度对<objects>做<dimensions[seat.dimension]>评审`（去掉原「视角」后缀拼接）。

### 11.3 校验与判据

| 判据 | 实现位置 | 规则 |
|---|---|---|
| 元素式触发声明 | `checks.ts:482` | 元素键集合由 `perspective` 换 `seat.dimension`（席级），触发器只留 `objects/scope/action/timing/schedule` |
| 触发声明可解析 | `checks.ts:484` | 改读 `sh.dimensions[seat.dimension]`；解析不到 → `TRIGGER_UNKNOWN`（码名见 `verify-models.ts:35`） |
| 词表登记清单 | `scripts/common/checks/check-doc-nodes.mjs:15` | `TABLES` 里 `'perspectives'` 换 `'dimensions'`；漏改则共享层多出的 `dimensions` 不参与节点检查（静默失效） |
| `DIMENSION_SCOPE_DRIFT` | 新增 | `duty.action.scope` 与 `sh.dimensions[seat.dimension]` 逐字不等 → 红。两者是独立取值（动作句取 `scope`，触发句取词表），只靠文本比对发现漂移 |
| `DIMENSION_TAUTOLOGY` | 新增 | 维度归一化（去空白、转小写）后，若 = `seat.display` 归一化 + 通用后缀之一 → 红；`安全`+`安全风险`、`交互`+`交互路径与反馈` 不红 |

### 11.4 回归与基线

- `npm run agents:generate` → 11 份变化、7 份不变（哈希 `changed=11`）。
- `npm run agents:baseline:update -- --seat <11 席>` 重签；`update-baseline --check --all` 复验 `18 席一致`。
- `npm run attribution:write` 重算归属；`prose-scan` 七码仍全 0。

### 11.5 回滚

本批一个 commit；回滚 = `git revert <sha>` + 重生成 + `index:write` + `npm run check`（与前一批 T6 演练同法）。

## 12 测试

测什么：字段与词表改名后的**数据面**（键形态归零 / 11 席落地）、**句面**（`视角` 归零、维度词逐字一致）、**判据面**（`DIMENSION_TAUTOLOGY` 正反例）、**回归面**（哈希 11 份、基线重签、七码全 0、全量门、回滚）。

为什么：本批是「文案 + 字段重命名批」，最容易出的是**半改名**（数据改了算子没改）和**换汤不换药**（维度仍写角色名）——两者都能让门看起来全绿。

测试用例文件：`docs/superpowers/specs/2026-12-04-dimension-rename-design-testcase.md`
