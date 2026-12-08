# 可判层落地：让 agent / rule 产物满足三原则并把能力沉淀进 skill（PRD）

> **状态**：已定稿
> **创建**：2026-12-06 20:55:31（目录改名：2026-12-08 17:15:01，原 20261206205531）
> **定稿**：2026-12-08（用户确认，designing-testcase-first 代签）
> **来源**：本 session 用户原话「让产物满足三原则（语义清晰 / 意图可测 / 只存一份），并且 skill 能保证后续产物满足」；上游：`docs/research/20261206122747-json-schema-modeling-and-operators/index.md`（§1 结论、§6 验证、§6.1 债）、同目录 [core-rollout-design.md](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md)、[skill-refactor-design.md](../../research/20261206122747-json-schema-modeling-and-operators/skill-refactor-design.md)
> **适用范围**：仓库 `d:\Seed\retro-skills`；`data/docgen/models/agents/`、`data/docgen/models/rules/`、`src/docgen/` 的渲染与校验、`output/agents|rules/` 产物、`skills/{modeling-conventions,agent-modeling,rule-modeling}`
> **回答目标**：本期如何让 agent / rule 产物同时满足三原则，并把判据、流程与约束沉淀进 skill，使下一张席只靠 skill 就能达标？
> **不适用**：skill 正文的全面重构（本期只改三份：`modeling-conventions`、`agent-modeling`、`rule-modeling`，见 §2）；渲染引擎架构重写；LLM 自动改写文案；具体代码实现步骤

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | 本期范围：agent 单跑，还是 agent + rule 同批 | **已裁 2026-12-07（用户）**：agent 与 rule 同批改造；框架句三处重复并入 B4（V-20）；「`scope` 对象化」无对象，撤销（rule 侧本就是对象、agent 侧已删槽） | §2 目标 1、§4 B4 |
| Q-2 | 改字节：内容债 4 + 3 席 `doGap` 空格归一 + 1 席重复 `scope`（B3c），是否接受 | **已裁 2026-12-07（用户）**：接受，三批分开（B3 / B3b / B3c）+ 重签基线；**2026-12-08 追加** B0b（删 `speaker`）与 B3d（Q-7b 去后缀） | §4 B0b、B3、B3b、B3c、B3d |
| Q-3 | 四个检查器的落点与运行频率 | **已裁 2026-12-07（用户）**：落 `scripts/common/checks/`，先 `--report` 后阻断；按 §3.5 第 7 条分级跑（T0–T3），不挂保存 / 提交热路径；check 命令档位沿用 L1–L4（见 `20261207222832-npm-check-tier-governance`）；开阻断门槛按第 8 条（≥3 次真实改动且误报 0） | §3.1、§3.5 |
| Q-4 | 共用判据落在哪 | **已裁 2026-12-07（用户）**：扩 `modeling-conventions`，不新建第四技能；判据与判例落 `references/`，研究稿不整份搬入（原 Q-10 并入）；现有六条中 4 条要改（②③④⑥）、2 条留（①⑤），另新增 4 条（归属三问 / 六栏契约 / 词表登记 / 四失败码 + `display`） | §3.1、§3.4 |
| Q-5 | 本期目标定义 | **已裁 2026-12-06（用户）**：结果（三原则）+ 产出（证据可查）+ 能力（skill 可复制） | §2 |
| Q-6 | 判据来源 | **已裁 2026-12-06（用户）**：以研究稿 §1 的 19 条定稿结论为准，PRD 不另立一套 | §1.4、§3 |
| Q-7 | skill 是否新建一套 | **已裁 2026-12-07（用户）**：不新建；新增判据并入 `modeling-conventions` 与两份建模技能 | Q-4 同批 |
| Q-8 | `scope` 槽的处置 | **已裁 2026-12-06（研究稿结论，可行性已验证）**：删槽；当前 15 条动作 scope（2 空）、B0b 后 14 条（1 空）、触发侧 0；11 条迁 `seat.dimension`、1 条重复留 B3c、1 条归位（`reviewer-audit`）；空 `scope`：B0b 删 `speaker` 的 1 条，B2 删 `senior-sdet` 的 1 条（Q-11） | §1.3、§4 B2、§7 Q-8 |
| Q-9 | MVP 第四轮的字段形状（模型只传内容 + 语义枚举，模板 / 字形归算子）是否作为 B0 契约的形状依据 | **已裁 2026-12-07（用户）**：采纳，作为 B0 契约的形状依据；跨席扩验 14/14（B0b 后） | §1.5、§3.3 |
| Q-10 | skill 是否内置判据、研究稿是否搬进 skill | **已并入 Q-4 2026-12-07（用户）**：判据放 `modeling-conventions/references`，研究稿不搬 | §3.4 |
| Q-11 | `scope` 余项（2 处空 action + 历史 2 处 trigger）怎么处置 | **已裁 2026-12-07（用户）**：2 处空 `scope` 直删（`speaker` 随 B0b，`senior-sdet` 随 B2，零 diff）；`trigger.scope` 当前已 0（历史 2 处已不在），无需再迁 | §4 B2、V-12b |
| Q-12 | `speaker` 席处置 | **已裁 2026-12-08（用户）**：退役 `speaker` 席（B0b）；保留 `shared.schedules.speaker` 标签，11 张 reviewer 卡不变；`speaker-round` 一并删除 | §4 B0b、V-22 |
| Q-13 | Q-7 词表半边 | **已裁 2026-12-08（用户）**：Q-7a 表键 `perspectives` → `dimensions` 进 B2（零 diff）；Q-7b 值去「视角」后缀进 B3d（改字节） | §4 B2/B3d、V-21 |

一句话结论：本期先把「可判层」建起来——契约与词表先行、四个检查器落盘、五条内容债清零；再以 agent 试点、rule 复跑、换人复跑证明可复制；最后把判据、清单与失败码回写三份 skill。第四轮 MVP 用单席预演并扩到 18 席（历史快照；当前 15 席，B0b 后 14 席），**支持**「模型不传结构也能逐字复现」这一判断（§1.5，未计入验收）。

## 1 事实基线

> 2026-12-06 复核；历史版本见 git。席数口径：当前 15 席（`(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → 15）；B0b 退役 `speaker` 后 14 席；§1.5 的 18 席是 2026-12-06 历史快照，不回改，只标注。

### 1.1 触发与词表

| 项 | 值 | 取数方式 |
|---|---|---|
| 共享词表条目 | 7 条（B0b 后 6 条），其中 2 条是整句（B0b 删 `speaker-round` 后 1 条） | `data/docgen/models/agents/jsons/_shared.json:1748` 原文 `"testcase-design": "当需要为 PRD、spec 设计并编写测试用例（testcase.md），或为 rule 出理解度题，或专门找出被忽视的边界与失败场景"`；`:1749` 同形 |
| 席引用与登记差 | 当前 15 席、11 个未登记（B0b 后 14 席、仍 11 个未登记） | `node tmp/mvp/scan18.mjs` → `席 15｜合规 0｜有码 15`、`TRIGGER_ID_UNREGISTERED=11` |
| 触发句出口 | `description` 与职责「触发：」取同一字符串 | 命令 `node -e`（读当前 15 张卡）→ 期望 `同字 15 不同 0`（历史 18 席时为 `同字 18 不同 0`） |

### 1.2 能力与产物

| 项 | 值 | 取数方式 |
|---|---|---|
| 三字段现状 | 当前 15 席（B0b 后 14）`capabilities` / `manner` / `degree` 均为 0 | `(Select-String -Path data/docgen/models/agents/jsons/*/index.json -Pattern '"capabilities"' \| Measure-Object).Count` → 0；`'"manner"'` / `'"degree"'` 同 |
| 卡面可解释率 | 触发 77%、动作 64%、约束 71% | 命令 `node tmp/real-card-demo/run18.mjs` → 输出 `平均：触发 77%｜动作 64%｜约束 71%`（脚本临时，未入库） |
| rule 卡 | 模型 5 份、产物 1 份 | 模型：`data/docgen/models/rules/jsons/*/index.json` 5 份；产物：`(Get-ChildItem output/rules -Filter *.md -File).Count` → 输出 `1` |

### 1.3 槽与内容债

| 项 | 值 | 取数方式 |
|---|---|---|
| `scope` 分布 | 动作侧 15 条（2 条空）+ 触发侧 0；B0b 后动作侧 14 条（1 条空） | `Get-ChildItem data/docgen/models/agents/jsons/*/index.json` 检索 `"scope": "` → 15；`"scope": ""` → 2；`triggers.scope` → 0 |
| 内容债 | 5 条：`，逐条`、`写回 `、账本落点说明、取证触发整句、SDET 边界句 | 研究稿 §6.1 表 |
| 门实现 | 15 个门码 0 实现 | 研究稿 E-7 命令 → 输出首行 `TRIGGER_SHARED_SINGLE_USE : 0 个文件` |

### 1.4 背景与根因

**一句话**：卡面文字有一半由代码补出，但代码里没有判据，所以既不可测、也会漂。

- 触发侧与执行侧混写：同一句在两个区域、两套产出路径（`descriptionOf` 与 `sdtBrief`）。
- 词表承载长句：`triggerPhrases` 允许整句，且有 11 个 id 未登记，外键未闭合。
- 只有标签没有结构：能力仍是单条 `duty.action`，`manner` / `degree` 无字段。
- 展示层未标记：`seatPrefix`、`category`、`landingLabel` 是自由文本，既没标 `display`，也没门禁止它们被判定读取。

**为什么现在做**：研究稿已用六项验证把「三条互不蕴含、引用化后才能同时成立」钉住；再不动手，15 席（B0b 后 14）每改一次都把旧错误复制到新字段。

### 1.5 MVP 预演（2026-12-06，第四轮；单席 + 18 席扩验，均未计入验收；18 为历史快照，当前 15 席，B0b 后 14 席）

| 项 | 值 | 取数方式 |
|---|---|---|
| 结构与模型解耦 | 模型只含 `path` / `join` / `tailKind` / `refs` / `routeTo`；模板、字形映射与尾巴句式只在算子 | `tmp/mvp/target.json:8` 原文 `"path": "seat.triggers",`；`tmp/mvp/operator.json:14` 原文 `"template": "；不用于：{items}（那走 {route}）",` |
| 逐字复现 | 13 项检查全过；渲染结果与真卡 `description`、`触发：` 两行逐字相同 | 命令 `node tmp/mvp/run.mjs` → 首行 `| 检查 | 结果 |`，末行 `MVP 第四轮判定：全部通过` |
| 换人可复制 | 未读卡面的 subagent 只凭契约 + 算子产出模型，其渲染与真卡字节相等 | 命令 `node tmp/mvp/verify-copy.mjs` → 末行 `复制验证：通过`；产物 `tmp/mvp/copy-result.json` |
| 盲读可复现 | 只读契约 / 模型 / 算子三个文件的 subagent 写出两行，与真卡逐字一致 | 对比 `output/agents/senior-sdet.md:3` 与 `:10` 原文 |
| 覆盖边界 | 历史快照 18 张卡中仅 1 张带「不用于…（那走 X）」尾巴，故尾巴族只覆盖 1 席；当前 `^触发：` 为 15 张（B0b 后 14） | 命令 `(Select-String -Path output/agents/*.md -Pattern '^触发：.*不用于：').Count` → 输出 `1`；同法 `^触发：` 当前为 `15`（历史 18） |
| 跨席静态扩验 | 历史输出：结构 / 形态类码 7 席、`TRIGGER_ID_UNREGISTERED=14`；当前复跑：`席 15｜合规 0｜有码 15`、`TRIGGER_ID_UNREGISTERED=11` | `node tmp/mvp/scan18.mjs`（历史输出见左；当前以复跑为准） |
| 跨席逐字复现 | 历史快照 18 席全部与真卡字节一致；当前复跑 15 席（B0b 后 14） | `node tmp/mvp/render18.mjs` → 当前 `覆盖 15 席｜字节一致 15｜不一致 0`（历史 18） |

扩验纠正了一个判断：连接符号不是布局，是语义。研究稿结论 14 把「连接（`、` / `或`）」列进形态四类，`、` 表并列、`或` 表择一，用「统一字形」抹平会把语义改掉。正确切法是：模型传 `join` 枚举（`anyOf` / `list`），字形由算子映射；`evidence-reader` 改用 `join: "list"` 后与真卡逐字一致（`node tmp/mvp/test-reading.mjs` → 末行 `判定：同一算子按语义枚举切换字形，成立`）。把 `、` / `或` 直接写进模型仍判 `FORM_IMPL_IN_DATA`。

预演中抓出两处「只存一份」违规，均已修：

1. **契约复制了算子字面量，且两边不一致**（契约 `last: "或"`、算子 `last: "、或"`）：盲读者照契约做会少一个顿号。契约已改为只声明 `owner` + `required`，不复制字面量；查无记录：范围 `tmp/mvp/contract.json`，检索式 `不用于：|\{items\}|、或`，结果 0 命中。
2. **算子内部同一连接符写了两处**（短语连接与列表连接）：已收敛为 `separators` 单块 + 引用，`Select-String` 计数 `、或` 为 1 处；`run.mjs` 新增「算子内单源」检查项。

### 1.6 上游一致性核对

与三份上游逐条比对：**两处以 PRD 为准、一处以上游为准、一处合并口径、一处两套并存、一处按期裁剪、一处不冲突**（逐行标在「处理」列）。

| 上游 | 上游说法 | 本 PRD | 处理 |
|---|---|---|---|
| [core-rollout-design.md:3-4](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) | 「skill 本期不动工」「skill 只定义接口，不实现」 | B5 回写三份 skill、§3.4 判据内置 | **以 PRD 为准**：本期含 skill 回写；design 头部待同步（已记 §7） |
| [core-rollout-design.md:19](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) | 六个失败码：`SLOT_UNREGISTERED` / `CONTENT_IN_CODE` / `RENDER_DRIFT` / `VALUE_NOT_IN_VOCAB` / `CONTRACT_MISSING` / `SOURCE_NOT_WHITELISTED` | §3.3 另有四个归属码 | **两套并存**：新四码管归属，旧六码管槽 / 契约 / 单源；B1 建别名表（§7#5） |
| [core-rollout-design.md:100](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) | AI 留痕**五类**（归位 / 拆原子与修饰 / 词裁决 / 契约与取舍 / 冷读） | §3.5 写「AI 只出现四处」 | **上游为准**：补「词裁决」，五类各留一条记录 |
| [core-rollout-design.md:144](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) | 回修计数键 =（失败码, 席），全链上限 = 门数 × 2 | §3.5 只写「每门 2 轮」 | **合并口径**：每门 2 轮，全链上限 = 门数 × 2，超限 `escalated` |
| [core-rollout-design.md:374-377](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) | 复制验证五级：A 试点 / B `respondent-dev` / C 新建席 / D rule / E skill | §5 只有 V-8（试点）、V-9（换人）、V-15（rule） | **A、B、D 本期验收**；B 的席位按 §5.3 判据重新点名（原 `respondent-dev` 已退役）；**C、E 本期不验收**（明写不覆盖），差异记 §7 |
| [研究稿 index.md:322](../../research/20261206122747-json-schema-modeling-and-operators/index.md) | 「`manner` / `keywords` 暂不建：无现役实例」 | §4 B2 要迁债 1 到 `manner` | **以 PRD 为准**：债 1 提供 15 席现役场景（B0b 后 14），故只建 `manner.kind = criteria` 一态，不建 `keywords`；理由写进 B2 |
| [研究稿 index.md:7](../../research/20261206122747-json-schema-modeling-and-operators/index.md) | 研究适用范围含 `writing-prd`、不含 `rule-modeling` | 本期要改三份，含 `rule-modeling` | **不冲突**：那是「研究过」的范围，不是「本期要改」的范围 |

## 2 目标与非目标

**目标**

1. **结果**：agent 14 席（B0b 后；当前 15 席）的「三原则验收表」全绿（判据见 §5；其中 `FORM_IMPL_IN_DATA`、`CONTENT_IN_CODE` 依赖 Q-2 的 B3b / B3，`CONTENT_NOT_ID` 依赖 Q-11 的空 `scope` 处置，已在 B2 内定）；rule 5 张卡与 agent 同批改造并过同一套门（含框架句单源，见 B4 / V-20）；内容债 5 条清零（债 4 依赖 Q-2 的 B3）。
2. **产出**：八类证据齐备并可打开——契约卡、词表与入账记录、四个检查器与 fixtures、agent 迁移 diff、rule 复跑报告、端到端报告、台账与指标基线、三份 skill 改动与运行手册。
3. **能力**：换一个独立执行者（subagent），只给 skill 与脚本、不给本次记录，能独立完成一席改造并过四门（G1–G4b）。

**非目标**

- skill 正文的全面重构；假设：本期先沉淀判据、清单与失败码，正文改写留下一期。
- **skill 建模不做**：不把 skill 接入模型 JSON、渲染与检查器（适配矩阵里仍「预留」）；本期只做正文与 references 回写（B5）。
- 渲染引擎架构重写；假设：现有 `args` / `VALUE_CHECKS` 足够承载契约。
- 产物文案重写；假设：零 diff 优先，只有 B0b（删 `speaker` 席）、B3（内容债 4）、B3b（`doGap` 归一）、B3c（重复 `scope` 删除）、B3d（Q-7b 去「视角」后缀）五批改产物。
- `keywords` 自动派生、LLM 自动改写；假设：本期全静态。

## 3 技术方案

### 3.1 方案 A：契约 + 词表 + 四检查器 + 四门闭环（推荐）

- **做法**：按研究稿 §1 的判据，先给每个槽写六栏契约、把内容登记成词表 id；再从 `tmp/` 原型提升四个检查器（槽名与算子参数白名单 / 契约校验 / 单源三查 / 归属四码）并补齐 rule 侧；把「翻译 → 开发 → 验证」三阶段四门接进流程，脚本先 `--report` 后阻断。
- **改动面**：`modeling-conventions`（判据 + 失败码 + 契约格式）、`agent-modeling` / `rule-modeling`（出口三验 + 两条测试 + 五问）、四个检查器（slots / contracts / single-source / attribution）、`contracts/` 数据、14 席迁移（B0b 后）+ rule 5 份模型复跑、`src/docgen/models/shared/` 的读取点与模板字面量（`scope → seat.dimension`，债 1/2/3/5 一并迁出，句序不变）。
- **取舍**：前置成本高，但一次建成后每席只需填契约，AI 调用随词表沉淀下降。

### 3.2 方案 B：只加门，不加契约

- **做法**：不改字段，直接对现役 `verb` / `scope` / `objects` 扫自由文本与重复。
- **改动面**：只有三个脚本，无数据迁移。
- **取舍**：便宜，但门没有断言对象——「什么算合法」只能靠脚本内的启发式，白名单是样本内拟合，且无法回答「这个槽该装什么」。

**推荐 A**。理由：三原则里的「意图可测」要求有正反例与失败码；B 只能判形态，判不了语义，等于把研究稿 V5 已经证伪的做法再走一遍。

**流程与门的定义不在本 PRD 复制，见 [core-rollout-design.md](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) 的指定小节**：

| 要看什么 | 读哪一节 |
|---|---|
| 三阶段四门流程图、门的触发级别 | §2 闭环流程总图、触发级别表 |
| 失败码回边、回修轮次上限、防假绿 | §2 防退化与活锁、§4.1 |
| G3 跨席同义重复的检测算法 | §4.1 G3 门 |
| 台账 / ai-log / 指标七项的取数口径 | §2 台账与日志落点、指标口径 |

本 PRD 只保留会约束实现与验收的六条，见 §3.5。

**字段形状的边界**：本 PRD 的字段形状以本节为准；源 PRD（`docs/prd/20261205205804-agent-trigger-capability-model/index.md`）只作候选与两条已裁的来源——`triggerPhrases` 统一登记、`perspective → seat.dimension`。它的目标、批次与门码不作为本期的执行依据，避免两套码、两批改动。

### 3.3 归属三问（所有新增 / 修改字段必过）

每个字段在落槽前必须回答并留痕：

1. 它是**内容**（这一席做什么、禁什么）、**结构**（怎么连、怎么断、什么模板），还是**显示**（只给人看的标签）？
2. 外部入参**需要知道**它吗？需要 → 数据只能传「选哪个变体」的枚举；不需要 → 归算子。
3. 它是否**已在别处存在**？在 → 引用，不传副本。

**顺序**：先归属，再落槽。答不出三问的字段不许加。

| 码 | 判据 | 本次实例 |
|---|---|---|
| `STRUCT_FIELD_IN_DATA` | 数据里出现 `template` / `separators` / `connectors` / `prefix` 这类结构字段名 | MVP 第三轮把 `separators` 放进模型 → 不合规 |
| `FORM_IMPL_IN_DATA` | 字段值含标点、模板字面（`；`、`、`、`或`、`{`）或布局枚举（`space` / `none`） | 同上：让数据决定标点，盲读才会少一个顿号；`doGap` 空格枚举同属此类 |
| `CONTENT_NOT_ID` | 内容字段不是 id / 枚举 / 数字 / 引用 | `scope` 写「成本与收益视角」 |
| `DISPLAY_UNMARKED` | 展示文本未标 `display` | `category` / `seatPrefix` / `landingLabel` |

四个码由检查器 `--carrier agent|rule` 参数化，agent 与 rule 共用同一套判据。

**第四轮实证的推论**：同一形态字面量在契约与算子各写一遍，必然漂（本轮已出现「或」与「、或」不一致）。因此契约只写 `owner` 与 `required`，字面量只存算子一处；`STRUCT_FIELD_IN_DATA` 与 `FORM_IMPL_IN_DATA` 均已由脚本以注入负例验证可抓（见 §1.5）。另：连接符号有语义（`、` 并列 / `或` 择一），模型必须传 `join` 这类语义枚举，不能只删字形；「统一字形」等于改语义。

### 3.4 skill 与研究稿的关系：判据内置，证据外置

**结论**：不把研究稿整份搬进 skill；把「可判形态」搬进 skill，研究稿只留推导与证据，两边以结论编号互链。

| 层 | 载体 | 装什么 | 复制到仓外 |
|---|---|---|---|
| 规则 | `skills/<名>/SKILL.md` | 何时做什么、何时读哪份 reference | 保留 |
| 判据 | `skills/modeling-conventions/references/conclusions.md` | 19 条结论的可判形态 + 失败码 + 结论编号 | 保留（唯一规范源） |
| 判例 | `skills/modeling-conventions/references/examples.md` | good / bad 判例（研究稿 §2.1） | 保留 |
| 证据 | `docs/research/<时间戳>-<名>/index.md` | 论证、六项验证、现状数字、命令输出 | 不复制，按编号回链 |

理由三条：

1. **体量**：研究稿 46755 B，整个 `modeling-conventions` 11404 B（2539 + 6761 + 2104，`Get-ChildItem ... | Select Length`）。整份搬入后 skill 八成是过程记录。
2. **时效**：研究稿含「15 席现状（B0b 后 14）」「`_shared.json:1748`」「15 门 0 实现」这类随仓库变化的事实；判据要稳定，事实会过期，混写会让 skill 依赖过期事实。
3. **载体约定**：`doc-placement.json:4` 给 `docs/research` 定的是「时间戳 + 目录」的过程档案形态，不是规范载体；Superpowers 搬进技能的是 best practices（规范），不是研究过程。

**单源规则**：`conclusions.md` 是执行形态，研究稿 §1 是内容基线；两者不一致视为缺陷，须同步修正并标修订日期，不允许长期并存。`skill-refactor-design.md` 属施工图，同样并入 skill，不留在研究稿里当规范。

### 3.5 流程与门的硬约束（会改实现或验收的八条）

定义与推导见 §3.1 的指针表；这里只留会约束实现与验收的部分：

1. **门名与顺序**：三阶段、四门（G1 语义清晰 / G2 意图可测 / G3 只存一份 / G4a 扫描 + G4b 冷读）同名同序，§5 的验收项按门挂账。
2. **回边按码走**：失败码 → 阶段映射固定，不按阶段名称猜谁该修。
3. **回修有上限**：每门 2 轮，全链上限 = 门数 × 2（计数键 =（失败码, 席）），超限置 `escalated` 并阻断，防活锁。
4. **防假绿**：T1 增量扫输出必带 `scan_scope` 与 `seats_scanned`；跨席查须覆盖「变更席 + 其同类」两个集合，否则 G4a 不得判绿。
5. **AI 出现五处**（归位、拆原子与修饰、词裁决、契约语义与取舍、冷读），每处留 `ai-log.jsonl`；无留痕的 AI 结论不算数。
6. **反例必须判红**：正反例取自外部样例池，不由写契约的同一 AI 生成；只跑通不算过。
7. **检查分级跑，不挂热路径**：T0 保存 → 只跑变更文件的三器（`slots` / `contracts` / `attribution`，目标 <100ms）；T1 提交前 → 变更席三扫含 single-source 单席（<500ms）；T2 合并前 → 全量（<3s）；T3 发布 → 全量 + 门禁 + 负例对照（<10s）。check 命令档位沿用 L1–L4（见 `20261207222832-npm-check-tier-governance`），不要与本表的 T0–T3 混用。负例对照仅在改检查器时跑；跨载体比对与跨席同义近似按月 / 离线跑。以上为**目标值**，首轮实测后回填。禁止把 `npm run check` 挂到保存或提交热路径。
8. **开阻断看数据不看日历**：新器先 `--report` 只报不拦；**覆盖 ≥3 次真实改动且误报 = 0** 才开阻断。误报 > 0 先改判据或形式词表，改完重新计数。

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 契约卡 + 词表补词 + 入账流程（不动产物） | 契约卡 9 份齐（按槽：agent 4 + rule 5）、六栏无缺、新增词均有入账记录；`TRIGGER_ID_UNREGISTERED = 0`（11 个未登记 id 全部入册） | `git revert` 本批 |
| B0b | 模型清理：退役 `speaker` 席（Q-12）；删 `speaker/index.json` / `_baseline.json` / `output/agents/speaker.md`，删 `triggerPhrases.speaker-round`；同步改席名字典与策略：`src/docgen/models/agents/source.ts:15-18`（`SEAT_ORDER` 去 `'speaker'`）、`verify-models.ts:20`、`builders/agents/policy/definitions/seats.ts:37`、`builders/agents/policy/seat-policy.ts:8`、`builders/baseline.json:17`、`src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json:71,143`；改 5 个写死该席的测试文件（`source.test.ts`、`boundary-interpreter.test.ts`、`c5-matrix.test.ts`、`verify-negatives.test.ts`、`check-trigger-kind.test.ts`）及对应 fixtures；保留 `shared.schedules.speaker` 标签，11 张 reviewer 卡不变 | 席数 15→14；`speaker` 三件不存在；`shared.schedules.speaker` 仍在；11 张 reviewer 卡零 diff；`rg -n "'speaker'" src/` 不再命中席名定义（仅允许 `shared.schedules.speaker`、`schedule: 'speaker'` 与通用 `seat.speaker` 示例）；`npm run check` exit 0 | `git revert` 本批 |
| B1 | 四个检查器（从 `tmp/` 原型提升 + 补齐）+ 一正一反 fixtures + 负例对照；`check-skill-refs.mjs` 从 `tmp/mvp` 复制入库（不移动，C-7 冻结） | fixtures 正常数据全绿、注入四类违规各自报码；仓库真实数据以 `--report` 出存量；**开阻断门槛 = 覆盖 ≥3 次真实改动且误报 0**（不是按日历等两周） | `git revert` 本批 |
| B2 | 零 diff 迁移：落点表、`manner.kind=criteria`、`notFor`、`joiner`/`lastJoiner` → `join` 枚举、Q-7a `shared.perspectives` → `shared.dimensions`（键名改、值不动）、`triggers[].perspective` **改名**为 `seat.dimension`（同值，不并存）、`scope` 删槽（B0b 后动作侧 14 条、其中 1 条空；触发侧 0；按当前数据重列 Q-8：11 迁 `seat.dimension`、1 条重复留 B3c、1 条归位（`reviewer-audit`）、1 条空 `scope` 直删）、三处展示字段标 `display`；`operators.ts` 的读取点与债 1/2/3/5 的模板字面量一并迁出，句序不变（行号以开工时实测为准） | 重生成后产物零 diff；迁移清单逐项非空（V-12b）；`npm run check` exit 0 | `git revert` 本批 |
| B3 | 改字节批（**条件批次，依赖 Q-2**）：内容债 4 | 受控 diff 经 `light-review-panel` 账本签署 + 基线重签；债 4 字段级判据 V-17 过 | `git revert` + 恢复基线 |
| B3b | 改字节批（**条件批次，依赖 Q-2**）：3 席 `doGap` 空格归一（布局归算子后少一个空格） | 受控 diff 经 `light-review-panel` 账本签署 + 基线重签；`doGap` 清零判据 V-18 过 | `git revert` + 恢复基线 |
| B3c | 改字节批（**条件批次，依赖 Q-2**）：删 1 条与 `verb` 重复的 `scope`（`evidence-reader`：卡面「取证取证通读」→「取证通读」） | 受控 diff 经 `light-review-panel` 账本签署 + 基线重签；该席 `scope` 字段 0、卡面重复词 0 | `git revert` + 恢复基线 |
| B3d | 改字节批（Q-13 Q-7b）：`shared.dimensions` 值去「视角」后缀（`成本与收益视角` → `成本与收益` 等），11 张 reviewer 卡随之改；单独批，不混 B2 | 受控 diff 经 `light-review-panel` 账本签署 + 基线重签；`shared.dimensions` 值无「视角」；差异 ⊆ 11 张 reviewer 卡，每席仅后缀删除；V-21 过 | `git revert` + 恢复基线 |
| B4 | rule 同批改造：先生成其余 4 张卡；框架句收成一处（`body.ts:31`/`:55` 义务句、`:37`/`:58` 定义句，各留 1 处）；再跑同一套脚本与检查器 | 5 张卡产物齐、过门；框架句各 ≤ 1 处（V-20） | `git revert` 本批 |
| B5 | 三份 skill 回写 + 运行手册：新增 `modeling-conventions/references/conclusions.md` / `examples.md`，修当前 3 条断链；`check-skill-refs` 入库 | `scs check skills` 通过；`node scripts/common/checks/check-skill-refs.mjs` 断链 0；换人复跑一席过四门 | `git revert` 本批 |

顺序理由：先有尺子（B0–B1；B0b 先删死席，避免 B2 迁移一个马上要删的席），再量东西（B2–B3d），再证明尺子跨载体可用（B4），最后把尺子交给别人（B5）。

## 5 功能与验收（可机判）

### 5.1 功能映射

门名、触发级别与失败码回边以 [core-rollout-design.md §2](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) 为准；本 PRD 只列功能与判据的对应。

| # | 功能 | 验收项 | 批次 |
|---|---|---|---|
| 1 | 槽契约（六栏 + 正反例） | B0 用 B0 出口判据；V-1、V-2 自 B1 起生效 | B0 |
| 2 | 词表与入账（AI 只提议、人工批准） | V-14 | B0 |
| 3 | 四个检查器（slots / contracts / single-source / attribution；从 `tmp/` 原型提升 + 补齐） | V-7（建器，B1 起）；V-3 自 B1 首跑、V-4 现役已绿、V-5 自 B3（依赖 Q-2）、V-6 自 B2 | B1 |
| 4 | 归属四码检查（含 `scope` 删槽、`display` 标记） | V-13a、V-13b | B1（建器）/ B2（`CONTENT_NOT_ID`、`DISPLAY_UNMARKED`）/ B3b（布局）/ B3c（重复 `scope`）/ B4（rule 侧） |
| 5 | 字段形状与零 diff 迁移 | V-12a、V-12b | B2 |
| 6 | 改字节批（内容债 4 / `doGap` / 重复 `scope` / Q-7b 去后缀） | V-12c、V-17、V-18、V-19、V-21 | B3、B3b、B3c、B3d |
| 7 | rule 同批改造（含框架句单源） | V-15、V-20 | B4 |
| 8 | 三份 skill 回写（含 `conclusions.md` / `examples.md`） | V-9、V-11 | B5 |
| 9 | skill 引用可解析（`conclusions.md` / `examples.md` 两个文件被 SKILL.md 引用） | V-16 | B5 |
| 10 | 台账 / ai-log / 指标七项 / 端到端报告 | V-8、V-10 | 全程 |
| 11 | 模型清理（`speaker` 退役） | V-22 | B0b |

三处原缺口已由 V-14 / V-15 / V-16 补上，功能与判据一一对应。

### 5.2 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | 契约覆盖 100%（自 B1 起生效） | `check-contracts --carrier agent --report` → 缺栏 0 |
| V-2 | 反例必须判红（自 B1 起生效） | `check-contracts --run` → exit 0 且 `CONTRACT_EXAMPLE_FAIL = 0` |
| V-3 | 槽名与算子参数无违规 | `check-slots --carrier agent` → exit 0 且 `SLOT_UNREGISTERED = 0` |
| V-4 | 两处同源 14/14（B0b 后） | `check-single-source --carrier agent` → exit 0 且 `RENDER_DRIFT = 0` |
| V-5 | 内容不在代码 | `check-single-source --carrier agent` → exit 0 且 `CONTENT_IN_CODE = 0` |
| V-6 | 跨席无同义副本 | `check-single-source --carrier agent` → exit 0 且 `SAME_TEXT_ACROSS_SEATS = 0` |
| V-7 | 负例对照四红 | 注入四类：自由文本 id（slots）/ 反例不红（contracts）/ 两处不一致（single-source）/ 结构字段进数据（attribution）→ 四器各自报对应码 |
| V-8 | 端到端一张真卡 | 字节比对一致 + 扫描零违规 + 冷读八问 8/8（答题实例 id ≠ 判卷实例 id）；MVP 已在 `senior-sdet` 单席预演（§1.5），不计入验收 |
| V-9 | 换人复跑 | 独立 subagent 只给 skill 与脚本，完成 §5.3 点名席的改造 → 四门（G1–G4b）全过；MVP 的复制 subagent（§1.5）只证明单槽可复制，不替代本项 |
| V-10 | 指标可复算 | 按 [core-rollout-design.md §2 指标口径](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) 的七项命令取数 → 七项均有值 |
| V-11 | skill 自检 | `scs check skills` → 通过；每个失败码在 skill 里能查到含义与修法（B1 建别名表后生效） |
| V-12a | B2 零 diff | B2 批 `git diff output/` 为空 |
| V-12b | 迁移清单逐项落实 | 对 B2 各项跑 `node -e` 统计并比对期望：`manner.kind=criteria` 14 席（B0b 后）、`notFor.items` ≥ 1 席、`join` 3 席、`seat.dimension` 11 席且这 11 席卡面视角词仍在、`display` 标记（`seatPrefix` 14 / `category` 14 / `landingLabel` 10）逐项相等、`seat.dimension` 11 席且取值 ∈ `shared.dimensions`（Q-7a 后；自由文本 0）、落点表字段按[研究稿 §6.1](../../research/20261206122747-json-schema-modeling-and-operators/index.md)的**债 1/2/3/5 四行**逐席核（债 4 归 B3，不在本批）；「方式/判据归位 1 条（`reviewer-audit`）」须在 B2 清单里列名（席 / 现值 / 落点字段）；`scope` 字段 = 1 席（`evidence-reader`，B3c 清零）；清单缺项即红（防「什么都没迁也零 diff」） |
| V-12c | B3 / B3b / B3c / B3d 可控 | 四批 diff 在 `.session/reviews/<YYYY-MM-DD>-panel-<slug>/` 的 `light-review-panel` 账本有签署行，且基线已重签；缺签署行即红 |
| V-13a | 归属违规为 0（agent） | `check-attribution --carrier agent` → `STRUCT_FIELD_IN_DATA` / `FORM_IMPL_IN_DATA` / `CONTENT_NOT_ID` / `DISPLAY_UNMARKED` 四码均为 0 |
| V-13b | 归属违规为 0（rule） | `check-attribution --carrier rule` → 同上四码均为 0；自 B4 起生效 |
| V-14 | 词表入账不可绕过 | 每个新增词在 `vocab-approvals.jsonl` 有入账记录；`TRIGGER_ID_UNREGISTERED = 0`（11 个未登记 id 全部入册）；未入账的提议不得让 G1 变绿（G1 只能出 `pass_with_log` 并附新词清单）→ 缺失 0 |
| V-15 | rule 复跑同一套门 | `check-slots --carrier rule`、`check-contracts --carrier rule`、`check-single-source --carrier rule` 三条均 exit 0；rule 侧同源判据按四段（触发 / 义务 / 定义 / 落点）与模型渲染入口逐字节相等，差异 0（rule 无 `description` 两处，不适用 `RENDER_DRIFT`）；5 张产物齐 |
| V-16 | skill 引用可解析 | `modeling-conventions/references/` 下 `conclusions.md`、`examples.md` 两个文件存在，且该 SKILL.md 含指向二者的可解析相对链接；`node scripts/common/checks/check-skill-refs.mjs`（从 `tmp/mvp` 复制入库，不移动）→ 断链 0；required 仅这两个文件，`agent-modeling` / `rule-modeling` 的 `examples.md` 为 warning |
| V-17 | 债 4 落地 | `check-single-source --carrier agent` 对该席 `CONTENT_IN_CODE = 0`；对应内容已登记为词表 id（`--report` 列出新增 id ≥ 1） |
| V-18 | `doGap` 清零 | `Grep '"doGap"' data/docgen/models/agents/jsons` → 0 命中；对照「B3 完成后的基线 sha」跑 `git diff --word-diff <sha> -- output/agents` → 差异席 ⊆ 3 席 `doGap`，每席 1 处空格 |
| V-19 | 重复 `scope` 删除 | `Grep '"scope"' data/docgen/models/agents/jsons/evidence-reader/index.json` → 0 命中；该席卡面不含「取证取证」；对照 B3b 完成后的基线 sha，差异仅此 1 席 1 处 |
| V-20 | rule 框架句单源 | `Grep '义务（全部成立才合规；缺一件 = 不合格）' src/docgen/models/rules/render/` → ≤ 1 处（现 2 处：`body.ts:31`、`:55`；「定义（读判据前先看）」同为 2 处 `:37`、`:58`）；`git diff output/rules` 为空 |
| V-21 | Q-7b 去后缀 | `shared.dimensions` 的值不含「视角」；对照「B3c 完成后的基线 sha」跑 `git diff --word-diff <sha> -- output/agents` → 差异 ⊆ 11 张 reviewer 卡，每席仅后缀删除；基线已重签 |
| V-22 | `speaker` 退役 | `Test-Path data/docgen/models/agents/jsons/speaker/index.json` → `False`；`Test-Path output/agents/speaker.md` → `False`；`Grep '"speaker-round"' data/docgen/models/agents/jsons/_shared.json` → 0 命中；`Grep 'shared.schedules.speaker' data/docgen/models/agents/jsons/reviewer-*/index.json` → 11 席仍在；`(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → 14 |

### 5.3 V-9 选席判据（2026-12-08 回填）

原 V-9 点名 `respondent-dev`；该席已在退役提交 `8b1414e1` 中删除，不能继续作为复跑对象。改为按判据点名，不再写死席名：

1. **不是 V-8 试点**：排除 `senior-sdet`（§1.5 的 MVP 预演已用它）。
2. **不是 B3c 对象**：排除 `evidence-reader`（B3c 要删它的重复 `scope`）。
3. **算子是 `dispatchReview`**：与多数 reviewer 席同族，避免拿特殊形态当代表。
4. **同时有 `triggers[].perspective` 与 `action.scope`**：复刻 `respondent-dev` 的「`scope` 双写」条件（[core-rollout-design.md:374](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md) 原文「`respondent-dev`（自带 `scope` 双写）」）。
5. **无 `doGap`**：让 V-9 不混入 B3b 的改字节；若还要覆盖 B3b，另加一席 `doGap` 席作第二复跑（如 `reviewer-ui`），不计入 V-9 主判定。

当前候选（满足 1–5）：`reviewer-backend`、`reviewer-frontend`、`reviewer-qa` 等；`reviewer-ui` 满足 1–4 但带 `doGap`，只作 B3b 附加复跑。

点名规则：B2 开工前由用户点名 1 席；点名前 V-9 不判绿，点名结果记入 §7「已定待执行」。

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 白名单样本内拟合 | 用同一批 14 席（B0b 后）反推参数表 | 留出 1–2 席不参与调参，用它们做泛化检验（V-3 的留出分） |
| 门误报 | 形式词表漏收，把句式判成内容 | 形式词由算子声明，不从脚本硬编码；误报率进指标 |
| 改字节破坏基线 | B3 批产出与旧基线不一致 | 单独批次、重签基线、保留 revert 点 |
| AI 自证 | 被检方自己写契约与正例 | 正反例取外部样例池；G1 四查 + `pass_with_log` + 第二来源确认 |
| 双源 | PRD 与 skill 各写一套判据 | 判据原文只存 `conclusions.md`；PRD 的码表与 V 项只保留「码 + 命令 + 期望输出」，不复制论证（§3.4） |

## 7 已裁结论与遗留

**已裁（2026-12-06 至 2026-12-08，用户）**

| 编号 | 结论 |
|---|---|
| Q-1 | 2026-12-07（用户）：agent 与 rule 同批改造；框架句三处重复并入 B4，「`scope` 对象化」撤销 |
| Q-2 | 2026-12-07（用户）：接受三批改字节（B3 债 4 / B3b `doGap` / B3c 重复 `scope`）+ 重签基线；2026-12-08 追加 B0b（删 `speaker`）与 B3d（Q-7b 去后缀） |
| Q-3 | 2026-12-07（用户）：检查器落 `scripts/common/checks/`，先 `--report` 后阻断；按 §3.5 第 7 条 T0–T3 分级跑，不挂热路径；check 命令档位沿用 L1–L4 |
| Q-4 | 2026-12-07（用户）：共用判据扩 `modeling-conventions`，不新建第四技能；判据与判例落 `references/`，研究稿不整份搬（原 Q-10 并入） |
| Q-5 | 2026-12-06（用户）：本期目标 = 三原则结果 + 产出证据可查 + skill 可复制 |
| Q-6 | 2026-12-06（用户）：判据以研究稿 §1 的 19 条定稿结论为准 |
| Q-7 | 2026-12-07（用户）：skill 不新建一套，新增判据并入 `modeling-conventions` 与两份建模技能 |
| Q-8 | 2026-12-06（研究稿结论）：删 `scope` 槽；当前 15 条动作 scope（2 空）、B0b 后 14 条（1 空）、触发侧 0；11 迁 `seat.dimension`、1 条重复留 B3c、1 条归位；空 `scope` 由 B0b 删 1 条、B2 删 1 条 |
| Q-9 | 2026-12-07（用户）：采纳 MVP 字段形状（模型只传内容 + 语义枚举）作为 B0 契约依据；跨席扩验 14/14（B0b 后） |
| Q-10 | 2026-12-07（用户）：并入 Q-4——判据放 `modeling-conventions/references`，研究稿不搬 |
| Q-11 | 2026-12-07（用户）：余项—2 处空 `scope` 直删（`speaker` 随 B0b，`senior-sdet` 随 B2）；`trigger.scope` 当前已 0（历史 2 处已不在），无需再迁 |
| Q-12 | 2026-12-08（用户）：退役 `speaker` 席（B0b）；保留 `shared.schedules.speaker` 标签；`speaker-round` 一并删除 |
| Q-13 | 2026-12-08（用户）：Q-7a 表键 `perspectives` → `dimensions` 进 B2（零 diff）；Q-7b 值去「视角」后缀进 B3d（改字节）；`DIMENSION_TAUTOLOGY` 仍不在本期验收 |

**已定待执行（不需再裁）**

| # | 事项 | 批次 / 判据 | 谁做 |
|---|---|---|---|
| 1 | 剩余迁移项：`joiner` / `lastJoiner` 3 席（B0b 后；原 4 席含 `speaker`）、`doGap` 3 席（改字节） | B2 / B3b / V-12b | 本 PRD 执行方 |
| 2 | 失败码别名表（新四码 ↔ 旧六码） | B1 | 本 PRD 执行方 |
| 3 | 基线脚本入库（含 `check-skill-refs`，从 `tmp/mvp` 复制，不移动） | B0 / B1 | 本 PRD 执行方 |
| 4 | 1 条「方式/判据」落点清单（`reviewer-audit`） | B2 开工前产出，V-12b 核 | 本 PRD 执行方 |
| 5 | 11 个未登记 trigger id 的账（补词 or 删引用） | B0 / V-14 | 本 PRD 执行方 |
| 6 | rule 4 张新卡生成后，现有 1 张是否漂字节 | B4 / V-15、V-20 | 本 PRD 执行方 |
| 7 | V-9 点名席：按 §5.3 五条判据，B2 开工前点名 1 席 | B2 前 / V-9 | 用户点名；执行方记录 |
| 8 | Q-7a：`shared.perspectives` → `shared.dimensions`（零 diff） | B2 / V-12b | 本 PRD 执行方 |
| 9 | B3d Q-7b：`shared.dimensions` 值去「视角」后缀 | B3d / V-21 | 本 PRD 执行方 |
| 10 | B0b：退役 `speaker` 席，保留调度标签 | B0b / V-22 | 本 PRD 执行方 |
| 11 | B5：新增 `conclusions.md` / `examples.md` + 修 3 条断链 | B5 / V-16 | 本 PRD 执行方 |

**记录（已收口，供追溯）**

| # | 事项 | 结论 |
|---|---|---|
| 1 | rule 存量债的处置 | 「`scope` 对象化」撤销；「框架句三处重复」并入 B4（V-20） |
| 2 | Q-10 并入 Q-4 | 判据与判例落 `modeling-conventions/references`，研究稿不搬 |
| 3 | V-14…V-16 | 词表入账、rule 复跑、skill 引用三条判据已写入 §5.2 |
| 4 | design 头部 | 已改为「skill 建模不实现；正文回写见 PRD §3.4 / B5」 |
| 5 | 复制验证 C / E 级 | 本期不验收，明写不覆盖 |
| 6 | B3c 的存在理由 | `evidence-reader` 的 `scope` 与 `verb` 重复，删即改字节 |
| 7 | Q-7 拆分 | Q-7a 进 B2（零 diff）；Q-7b 进 B3d（改 11 张 reviewer 卡）；`DIMENSION_TAUTOLOGY` 不在本期 |
| 8 | `speaker` 处置 | B0b 退役；保留 `shared.schedules.speaker` 标签；11 张 reviewer 卡不变 |
| 9 | `check-skill-refs` | 保留 + 从 `tmp/mvp` 复制入库 + 补 skill-root 解析；V-16 required 仅两个 `modeling-conventions` 文件 |
| 10 | B5 落点 | 新增 `conclusions.md` / `examples.md`，不并入 `model-contract.md` / `modeling.md`；修 3 条断链 |

本节无待用户裁定项；待裁项见 §0（当前 0 条）。

## 附录 A 预先设计的 demo 代码与模板（参考）

见 [demo-code.md](demo-code.md)：设计思路、tmp demo 清单、按交付项的参照映射、复用规则与已知落后项。demo 只作参考，不落实现；验收仍以 §5 为准。

参考件（非 demo 代码，设计说明）：

- [core-rollout-design.md](../../research/20261206122747-json-schema-modeling-and-operators/core-rollout-design.md)：三阶段四门、检查器、G3 检测算法、指标口径、三方评审补丁。
- [skill-refactor-design.md](../../research/20261206122747-json-schema-modeling-and-operators/skill-refactor-design.md)：skill 六块文件、七步改造流程与 skill 失败码。
- [研究稿](../../research/20261206122747-json-schema-modeling-and-operators/index.md)：三原则定义、19 条定稿结论、六项验证与证据账。
