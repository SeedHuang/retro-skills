# core-rollout 的 demo 参照（设计思路 + 原型清单）

> 性质：参考件，不是实现，也不是验收依据；验收以 [index.md](index.md) §5 为准。
> 读者：后续 spec / testcase 作者。
> 时点：2026-12-08。`tmp/` 下的 demo 是当日原型，落后与错误属正常；使用前先读 §5「复用规则」与 §6「已知落后/错误」。
> 可运行副本：仓库 `tmp/`（未入库；路径只在本机有效，不写成可长期解析的链接）。

## 1 怎么用这份参照

| 你在写 | 先读 | 拿什么 | 不要拿什么 |
|---|---|---|---|
| spec | §2 设计思路、§3 demo 清单 | 每个检查器要证明的命题、输入/输出形态、失败码 | 不要把 demo 的 stdout 当验收判据；不要把 demo 的字段名直接当最终 schema |
| testcase | §2、§4 映射、§5 复用规则 | 负例种子、可以复跑的期望输出、已知缺口 | 不要照抄旧文案、旧席数；不要把「demo 通过」写成「需求满足」 |

红线：demo 绿 ≠ 需求满足。`tmp/mvp/render18.mjs` 现在能 15/15 字节一致，是因为它对比的真卡仍含旧「议会评审」文案；这类绿只能证明渲染路径一致，不能证明内容正确。

## 2 设计思路（每条都给一个可判命题）

### 2.1 单源：触发句只在数据里存一份

- **命题**：`description` 与职责「触发：」只能来自同一份数据；`duty.trigger.from` 只许白名单值；`triggers[].text` 不存在。
- **反例**：两处各拼一次 → `TRIGGER_RENDER_DRIFT`；trigger 上多存一份文案 → `SECOND_TRIGGER_TEXT`；`from` 指向白名单外 → `TRIGGER_SOURCE_NOT_WHITELISTED`。
- **demo**：`tmp/trigger-single-source-demo/demo.mjs`（内存 fixture，六种场景）、`tmp/mvp/render18.mjs`（15 席字节比对）。
- **spec / testcase 落点**：V-4；testcase 要覆盖「两处同字」「改数据尾巴」「多存 text」「from 越界」四类。

### 2.2 内容即 id：自由文本不可测

- **命题**：能力与约束的每个语义单元都能解析到词表 id；标点、连接符、模板字面量只归算子；模型只传内容与语义枚举（如 `join: list|anyOf`）。
- **反例**：`scope: "取证"` + `verb: "取证通读"` → 卡面「取证取证通读」；尾巴整句写进数据；把 `、` / `或` 写进模型。
- **demo**：`tmp/core-pair-experiment/run.mjs`（文本 vs 引用 id 两种形态 × 两个结构位置）、`tmp/slot-contract-demo/contracts.json`（`scope` / `trigger` 两张契约卡）。
- **spec / testcase 落点**：V-2、V-3、V-13；testcase 要覆盖 `CONTENT_NOT_ID`、`FORM_IMPL_IN_DATA`、`join` 枚举切换。

### 2.3 槽白名单：模型槽与算子参数两层校验

- **命题**：模型里的槽名只能来自白名单；算子的 `args` 只能来自该算子的参数表；`duty.action.scope`、`seat.triggers[].scope`、`seat.triggers[].text` 为禁用槽。
- **反例**：新造槽 `range`、新造算子 `magicBrief`、给 `sdetBrief` 多传 `tail`。
- **demo**：`tmp/slot-whitelist-demo/run.mjs` + `whitelist.json`（目标态白名单已把 `scope` 列为 forbidden）。
- **spec / testcase 落点**：V-3；testcase 至少要有三类负例，且要断言 checker 能抓到。

### 2.4 契约卡：每槽的语义、域、空值、正反例

- **命题**：每个槽有一张契约卡，至少含 `semantics` / `domain` / `required` / `empty` / `source` / `failCodes` / `examples`；正例必须绿，反例必须红。
- **反例**：只有「字段名 + 类型」没有语义；正反例由写契约的同一 AI 生成；反例不红。
- **demo**：`tmp/slot-contract-demo/run.mjs` + `contracts.json`（当前只有 `scope` / `trigger` 两张）。
- **spec / testcase 落点**：V-1、V-2；B0 的 9 张卡（agent 4 + rule 5）是补齐目标，不是 demo 现状。

### 2.5 归属四码：内容、结构、显示三分

- **命题**：数据里不能出现结构字段（`template` / `separators` / `prefix` 等）；不能出现形态字面量（标点、`或`、`{`、`space`）；内容必须是 id / 枚举 / 引用；展示文本必须标 `display`。
- **反例**：`separators` 进模型、`doGap: "space"`、`scope: "成本与收益视角"`、`category` / `seatPrefix` 未标 `display`。
- **demo**：`tmp/mvp/scan18.mjs`（覆盖 `STRUCT_FIELD_IN_DATA` / `FORM_IMPL_IN_DATA` / `CONTENT_NOT_ID` / `TRIGGER_ID_UNREGISTERED`）。
- **spec / testcase 落点**：V-13a、V-13b；demo 没覆盖 `DISPLAY_UNMARKED`，testcase 必须补这一码。

### 2.6 复制验证：换人也能逐字复现

- **命题**：独立执行者只给契约与算子、不给本次记录，产出的模型渲染后与真卡逐字相同。
- **反例**：只给结论不给契约；复制产物含结构字段或形态字面量；目标席写死试点席。
- **demo**：`tmp/mvp/verify-copy.mjs` + `copy-result.json`（当前目标是 `senior-sdet`）。
- **spec / testcase 落点**：V-9；目标席按 [index.md](index.md) §5.3 的五条判据重新点名，testcase 不要写死 `senior-sdet`。

### 2.7 链接可解析：skill 引用不能断

- **命题**：三份 skill（`modeling-conventions` / `agent-modeling` / `rule-modeling`）里的 `references/...`、`assets/...` 链接必须能解析；`conclusions.md` / `examples.md` 必须存在且被 SKILL.md 引用。
- **反例**：SKILL.md 指向不存在的 `references/model-contract.md`；只写文件名不写路径；文件存在但 SKILL.md 不引用。
- **demo**：`tmp/mvp/check-skill-refs.mjs`（当前实跑报 3 条断链、4 个缺失文件）。
- **spec / testcase 落点**：V-16；testcase 要覆盖「断链」「缺文件」「文件在但未引用」三类。

## 3 demo 清单（状态与已知问题）

| demo | 对应 PRD 项 | 证明什么 | 状态 | 已知落后 / 错误 |
|---|---|---|---|---|
| `tmp/slot-whitelist-demo/run.mjs` + `whitelist.json` | `check-slots` / V-3 | 模型槽 + 算子参数两层；4 个码；3 个注入负例；当前 15 席报 `FORBIDDEN_SLOT: scope×15` | **最接近成品** | 只扫 `seat` / `duty` / `action` / `description`；无 `checklist` / `permissions` / `timing`；无 CLI / `--carrier` / `--report` / 退出码；白名单仍留退役 `respondentBrief` |
| `tmp/slot-contract-demo/run.mjs` + `contracts.json` | `check-contracts` / V-1、V-2；B0 契约 | 契约卡格式 + 正反例回放 + 全席扫描；2 张卡 PASS，15 席中 13 席至少一条红 | **半成品** | 只有 `scope` / `trigger` 两张；B0 要 9 张；无 rule 侧；无 CLI / exit；六栏字段未统一 |
| `tmp/trigger-single-source-demo/demo.mjs` | `check-single-source` / V-4 | 触发源白名单、`triggers[].text` 禁止、两处渲染漂移；六种场景可复现 | **证明片段** | 内存 fixture；只覆盖触发句；硬编码旧「议会评审」尾巴；无 CLI / exit |
| `tmp/mvp/render18.mjs` | V-4 / V-7 | 15 席渲染与真卡逐字一致 | **证明片段** | 不是生产渲染器；硬编码旧尾巴；名字仍写 18 席 |
| `tmp/mvp/scan18.mjs` | `check-attribution` / V-13a | 4 个归属码；当前 `席 15｜合规 0｜有码 15`、`TRIGGER_ID_UNREGISTERED=11` | **半成品** | 缺 `DISPLAY_UNMARKED`；只扫 agent；无 `--carrier rule`；无 `--report` / exit；负例未固化 |
| `tmp/mvp/check-skill-refs.mjs` | V-16 / B5 | 三份 skill 的链接解析；当前报 `文件 10｜断链 3` 与 4 个缺失文件 | **可用原型** | 未入 `scripts/common/checks/`；与 `mvp-probe-trigger` C-7 冻结基线冲突（只能复制、不能移走）；无 CLI / exit |
| `tmp/mvp/verify-copy.mjs` + `copy-result.json` | V-9 | 只给契约 + 算子，复制产物可逐字复现 `senior-sdet` | **证明片段** | 目标席写死；产物仍含旧「议会评审」文案；未按 §5.3 换席 |
| `tmp/mvp/target.json` + `tmp/mvp/models/evidence-reader.json` | B2 | 2 席目标形状（senior-sdet / evidence-reader） | **种子** | 只有 2 席；不是批量迁移 |
| `tmp/real-card-demo/run18.mjs` / `run18-chain.mjs` | V-4 / V-5 度量 | 15 席覆盖率、`description=触发` 15/15、内容候选清单 | **分析工具** | 不是 pass/fail；名字写 18 席；内容候选仍含旧文案 |
| `tmp/core-pair-experiment/run.mjs` | 契约判例 | 文本 vs 引用 id 的可读 / 可测 / 单源对比 | **证明片段** | 内存模型；不是检查器 |
| `tmp/slot-contract-demo/contracts.json` | B0 | 2 张契约卡（`scope` / `trigger`） | **种子** | 缺 7 张，尤其 rule 5 张 |
| `tmp/mvp/operator.json` / `render.mjs` / `contract.json` | B0 / B1 | 单席契约 + 算子 + 渲染的最小闭环 | **证明片段** | 只服务 `senior-sdet` MVP；不是通用实现 |

## 4 按交付项的参照映射

| 交付项 | 可参照的 demo | 怎么用 |
|---|---|---|
| B0 九张契约卡 | `slot-contract-demo/contracts.json`、`core-pair-experiment/run.mjs` | 借格式与判例思路；`contracts.json` 只有 2 张，其余 7 张要按 PRD 槽位补写 |
| B1 `check-slots` | `slot-whitelist-demo` | 提升为正式检查器；补扫描面、CLI、`--carrier`、`--report`、退出码、rule 侧 |
| B1 `check-contracts` | `slot-contract-demo` | 提升为正式检查器；先把契约从 2 张扩到 9 张，统一字段 |
| B1 `check-single-source` | `trigger-single-source-demo` + `mvp/render18.mjs` + `real-card-demo/run18.mjs` | 合并触发源、渲染漂移、覆盖率；补 `CONTENT_IN_CODE`、`SAME_TEXT_ACROSS_SEATS`、rule 四段 |
| B1 `check-attribution` | `mvp/scan18.mjs` | 提升为正式检查器；补 `DISPLAY_UNMARKED`、rule 侧、fixtures |
| B1 `check-skill-refs` | `mvp/check-skill-refs.mjs` | **复制**入 `scripts/common/checks/`；保留 C-7 冻结基线；修 3 条断链与 4 个缺失文件 |
| B2 零 diff 迁移 | `mvp/target.json`、`mvp/models/evidence-reader.json` | 只作 2 席形状参照；14 席（B0b 后）批量迁移脚本与清单要另写 |
| B3 / B3b / B3c | 无 | 改字节批没有现成 demo；`real-card-demo` 只能看覆盖率，不能当签署凭证 |
| B4 rule 同批 | 无 | rule 侧没有 demo；`--carrier rule` 要全新实现 |
| B5 三份 skill 回写 | `mvp/check-skill-refs.mjs` | 先修断链，再补 `conclusions.md` / `examples.md`；demo 只检查解析，不生成正文 |
| V-9 换人复跑 | `mvp/verify-copy.mjs` | 换席后复用；不要沿用 `senior-sdet` 写死的断言 |

## 5 复用规则

1. **复制，不移动**：`tmp/mvp/` 是 `mvp-probe-trigger` spec C-7 的冻结基线（`docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md:224` 原文「以 11 个文件为冻结基线（…`check-skill-refs.mjs`…）」）。提升任何文件都复制到 `scripts/`，不要从 `tmp/mvp` 删除或移走；确需移动时同步改 C-7。
2. **不照抄旧文案**：`src/docgen/models/shared/operators.ts:1465` 仍硬编码「不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）」；`trigger-single-source-demo/demo.mjs:7`、`mvp/target.json:24`、`mvp/copy-result.json:23`、`mvp/render18.mjs:47` 都带这句。B1 fixture 要换成现行内容或引用 id。
3. **不把 demo 绿当验收**：`render18` 的 15/15 只证明渲染路径一致；`slot-whitelist-demo` 的 `scope×15` 是迁移 backlog，不是 checker bug；`check-skill-refs` 的 3 条断链是 B5 的输入，不是 suppress 掉。
4. **按当时的席数写**：demo 名字里的 18 是历史；当前 `data/docgen/models/agents/jsons` 是 15 席（`(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → 15）；B0b 退役 `speaker` 后 14 席。复跑数字以太当时席数为准。
5. **CLI 是新工作**：所有 demo 都没有 `--carrier` / `--report` / `process.exit`（检索式 `--report|--carrier|process.exit`，范围六个 demo 脚本，结果 0 命中）。spec 必须把参数、退出码、阻断/只报模式写清楚。
6. **fixture 要外置**：`slot-whitelist-demo` 的三类负例写在脚本里；B1 要抽成 fixtures，正反例分开，并由外部样例池提供反例。

## 6 已知落后 / 错误（使用前逐条核）

| 位置 | 现象 | 处理 |
|---|---|---|
| `src/docgen/models/shared/operators.ts:1465` | 硬编码「只读的议会评审」 | B3 内容债 / B5 前替换；不要搬进新算子 |
| `tmp/trigger-single-source-demo/demo.mjs:7` | `TAIL` 含旧议会句 | 换成现行触发尾巴或 `refs` 形式 |
| `tmp/mvp/target.json:24`、`copy-result.json:23` | `review-only` 仍写「只读的议会评审」 | 换词表 id 或现行文案 |
| `tmp/mvp/render18.mjs:47` | `sdetBrief` 尾巴硬编码旧议会句 | 同上；比对前先更新真卡或 fixture |
| `tmp/slot-whitelist-demo/whitelist.json:41` | 仍列退役 `respondentBrief` | 删除或标注历史；不要让新 spec 继承 |
| `tmp/mvp/scan18.mjs` | 名字写 18，当前 15 席（B0b 后 14）；缺 `DISPLAY_UNMARKED` | spec 按 14 席（B0b 后）写；补第五码 |
| `tmp/mvp/check-skill-refs.mjs` | 当前 3 条断链、4 个缺失文件 | 作为 B5 输入修；不要用 `--report` 掩盖 |
| `tmp/slot-contract-demo/contracts.json` | 只有 2 张卡 | B0 补到 9 张 |
| `tmp/real-card-demo/run18.mjs` | 覆盖率不是判据；内容候选仍含旧句 | 只作度量与定位，不写成 pass/fail |

## 7 复跑命令与期望首行（2026-12-08 实测；B0b 前 15 席，B0b 后 14 席，数字会变）

| 命令 | 期望首行 / 关键行 |
|---|---|
| `node tmp/slot-whitelist-demo/run.mjs` | `[全席扫描] 15 席，违规 15 条`；`FORBIDDEN_SLOT: scope×15` |
| `node tmp/slot-contract-demo/run.mjs` | `[契约卡回放]`；`合计：15 席，13 席至少一条红` |
| `node tmp/trigger-single-source-demo/demo.mjs` | 输出「场景 / 实现 / 两处同字 / 检查器」表头 |
| `node tmp/mvp/scan18.mjs` | `席 15｜合规 0｜有码 15`；`TRIGGER_ID_UNREGISTERED=11` |
| `node tmp/mvp/render18.mjs` | `覆盖 15 席｜字节一致 15｜不一致 0` |
| `node tmp/mvp/check-skill-refs.mjs` | `文件 10｜断链 3｜仓根相对（仓外不可用） 23`；4 行 `缺` |
| `node tmp/mvp/verify-copy.mjs` | `复制验证：通过` |
| `node tmp/real-card-demo/run18.mjs` | `平均：触发 77%｜动作 64%｜约束 71%` |

复跑结果会随模型与卡片变化；testcase 不要把这些数字写成固定金标，除非先冻结输入。

## 8 不属于本 PRD 的 tmp 件（不要误用）

| 路径 | 归属 |
|---|---|
| `tmp/probe/20261207132048-mvp-probe-trigger/`、`tmp/tc-fixture/`、`tmp/fill-verdict.mjs`、`tmp/v11-check.mjs`、`tmp/vg-probe.mjs` | `mvp-probe-trigger` |
| `tmp/migrate-plan.json`、`tmp/migrate-idem.json`、`tmp/legacy.json` | docs 迁移（file-to-dir），不是模型迁移 |
| `tmp/cases-pos.log`、`tmp/cases-neg.log`、`tmp/check-t*.txt`、`tmp/full-*.log` | 历史 `npm run check` 日志（仍是 18 席时代） |
| `tmp/readability-p2/`、`tmp/score-after/` | 其他任务的评测件 |
