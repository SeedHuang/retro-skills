# 给 AI 看的文字：逻辑必须可判 PRD

> 状态：草稿（待评审）｜日期：2026-12-02
> 上游：`docs/prd/20261201101500-operator-composition-arg-contract/index.md`（L1/L2/L3 覆盖门）、`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`（节点树）
> 触发事件：Task 8 `boundary` 段迁移中新增 `boundaryText`，把三条禁令当纯文本输出。

## 0 一句话

给 AI 看的内容只有两种承载物：**逻辑**（约束 / 条件 / 过程 / 判定）和**名词**（名字 / 路径 / 术语 / 标识）。逻辑必须落成可判断据，纯文字只允许承载名词。现状是 23 个 text 算子里 17 个在输出逻辑，且同一条约束在多处重复、只有一处可判。

## 1 问题清单

### P-1 把禁令当纯文本输出（本批引入）

`boundaryText` 的产出是一整句：

```
你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。
```

证据：`output/agents/reviewer-qa.md:75`；算子定义 `src/docgen/models/shared/operators.ts:569`。

这句里「只读评审角色」是名词，后面三条全是禁令，属逻辑。给它的算子零参数、无 `judge`，等于承认「三条禁令就是一串字」。

### P-2 同一约束已经有两处，且都可判

| 约束 | 可判的那一份 | 边界段那份 |
|---|---|---|
| 不得创建 / 修改 / 删除文件 | `output/agents/reviewer-qa.md:71`「写文件：不得写任何文件」；背后有写权限判定 + `src/docgen/models/agents/test/boundary-copy-consistency.test.ts:27` 的文案↔判定一致性测试 | `:75`，无判定 |
| 不裁决他人分歧 | `output/agents/reviewer-qa.md:12`「不裁决他人分歧」 | 同上 |
| 不中断评审 | `output/agents/reviewer-qa.md:12`「不中断评审」 | 同上 |

边界段是第三份，且是唯一没有判定的那份。

### P-3 整段外挂：一批 text 算子把整段逻辑一次吐出

23 个 text 算子中，17 个输出的是逻辑，其中「整段外挂」这一族最典型：

| 算子 | 吐出的内容 | 证据 |
|---|---|---|
| `neverItems` | 禁止项，每条「…；出现即违反」 | `output/agents/reviewer-qa.md:27-30` |
| `checklistTable` | 表头含「判定取值：hit / miss / na；miss 须写 reason」 | `output/agents/reviewer-qa.md:38` |
| `outputFormatBody` | 「校验：卡号存在 / 观察记录摘句行号」 | `output/agents/reviewer-qa.md:63` |
| `escalationAftermath` | 「可复原（tracked）→ 复原命令由你给出、用户执行」等条件分支 | `output/agents/detective-observer.md:99-102` |
| `ruleObligationsBlock` | 「义务（全部成立才合规；缺一件 = 不合格）」 | `output/rules/evidence-before-conclusion.md:5` |
| `ruleTriggerLine` | 「触发：说事实或数字时」 | `output/rules/evidence-before-conclusion.md:3` |

### P-4 判定流程缺一个维度

Task 8 的判定表只有三列：参数覆盖 / 组合覆盖 / 原语缺失。三列都在问「这段字怎么产出」，**没有一列问「这段字承载的是逻辑还是名词」**。所以 `boundaryText` 在表上「三步全过」，却被判为不该存在。

### P-5 没有机械门

- text 算子无需声明承载物，新增一个零参数「取句器」不会触发任何检查。
- `render` 里可以写死中文字面量，没有门拦。
- 产物里同一句出现在两个段，没有门报。
- 死资产可以复制同一句话而不被发现：`skills/parliament/assets/agent-template.md:31` 是这句话的第四份，零引用、内容已过期（tools 写死三个、缺权限/禁止/越权段）。

## 2 目标与非目标

### 2.1 目标

| # | 目标 | 可观察形态 |
|---|---|---|
| G-1 | 每个 text 算子声明承载物 | `carries: 'noun' \| 'logic'` 23/23 在场；缺失即门红 |
| G-2 | 逻辑类必须指向判据 | `carries: 'logic'` 的算子必须有非空 `judgedBy`（判据 id 或既有结构锚） |
| G-3 | 产物不重复陈述同一约束 | 同句（或高相似句）出现在 ≥2 段即报 `DUPLICATE_SENTENCE` |
| G-4 | 判定流程带「内容性质」维度 | 判定表第一列必须是内容性质；gate-record 缺该列即不合格 |
| G-5 | 存量有清单与去向 | 23 个逐个标注：承载物 / 是否可判 / 去向（改判据 / 拆分 / 保留） |

### 2.2 非目标

- 不改 L1 / L2 / L3 的定义与门（本 PRD 只加维度，不替换）。
- 不做语义理解：门只判「有没有判据」，不判「判据写得对不对」。
- 不追求「所有文案都由 judge 产出」：名词性内容仍走 text。
- 不在本 PRD 改产物文案；删重复属单独批次，需重签基线。

## 2.5 完备性：怎么证明「逻辑都有判据」

三层，缺一层不算：

| 层 | 判什么 | 怎么测 | 现状 |
|---|---|---|---|
| B1 分类完备 | 每个 text 算子有承载物声明 | 扫 `OPERATORS` 的 `carries` 字段 | **0/23** |
| B2 判据在位 | 逻辑类都指向判据 | `carries === 'logic'` 的 `judgedBy` 非空 | **0/17** |
| B3 无重复 | 产物不重复陈述同一约束 | 产物分段后做同句/高相似比对 | **3 处**（`reviewer-qa.md:12/71/75` 三选二重复） |

B3 的测量口径：同文件内按「句」比对；完全相同句直接红；相似度不设模型，只用「去除标点空白后相等或包含」两条，避免引入模糊匹配。

## 3 设计

### 3.1 二分定义与判定顺序

给一个 text 算子定性，按顺序问三句，任一「是」即为逻辑：

1. 它输出的句子**改变行为**吗？（禁令、允许、必须）
2. 它输出的句子**带条件**吗？（出现即违反、全部成立才合规、可复原/不可复原）
3. 它输出的句子**描述过程**吗？（由 A 调度做 B、按 A 的 B 做 C 写回 D）

三问都否 → 名词（名字、路径、术语、清单项、标题）。边界情形归逻辑（从严）。

### 3.2 算子侧字段

```ts
interface TextOperator {
  kind: 'text'
  carries: 'noun' | 'logic'
  /** 承载什么：名词写「工具名 / 产物名 / 术语定义」；逻辑写「禁止写文件 / 校验清单」 */
  carriesWhat: string
  /** 逻辑类必填：判据 id 或既有可判结构锚（如 'write-policy:pathGroups'） */
  judgedBy?: string[]
  textReason?: string   // 与 L2 口径合并，不再各写一份
}
```

`carries: 'noun'` 的算子还要给出**名词来源**（词表 id / 模型字段路径），否则「名词」只是免检借口。

### 3.3 四条门

| 门 | 判据 | 抓什么 |
|---|---|---|
| `TEXT_NO_LITERAL` | text 算子的 `render` 源码内不得出现中文字面量（只能取上下文或引用常量） | 把散文写进算子 |
| `TEXT_CARRIES_REQUIRED` | 每个 text 算子必须有 `carries` + `carriesWhat` | 零声明新增算子 |
| `LOGIC_HAS_JUDGE` | `carries === 'logic'` 必须有非空 `judgedBy`，且判据 id 在算子表 / 既有结构锚表里存在 | 「声明成逻辑但没有判据」 |
| `DUPLICATE_SENTENCE` | 产物按段切句后，同句出现在 ≥2 段 → 报（附两处 `file:line`） | 同一条约束写三遍 |

前三条是静态检查（读算子表），第四条读产物，接在 `check-expressiveness` 同一批。

### 3.4 存量三档

| 档 | 判据 | 处置 |
|---|---|---|
| A 直接补判据 | 内容是单条禁令 / 单条条件，已有可判结构（如写权限、命令白名单） | 改为引用既有判据，产物文案可不变 |
| B 拆成布局 + 算子 | 整段含多条逻辑（`neverItems` / `outputFormatBody` / `escalationSteps`） | 拆成逐条节点，每条挂判据；产物允许变 |
| C 保留为名词 | 内容是名字 / 路径 / 术语 / 标题 | 补 `carries: 'noun'` 与来源 |

### 3.5 模板与流程

1. **判定表加列**：每段迁移的判定表第一列固定为「内容性质（逻辑 / 名词）」，缺列 = 判定表不合格。
2. **gate-record 校验**：`check-gate-record` 增一条：迁移类任务的 gate-record 必须有「内容性质」列。
3. **议会必问项**：评审 plan / 数据迁移时，固定清单加一条「这段文字承载的是逻辑还是名词？逻辑有没有对应判据？」。
4. **agent-modeling / rule-modeling**：新增算子的 Step 1 必须先答 3.1 的三问，答案写进模型说明，不写即不合格。

### 3.6 与 L2 的关系

L2 只要求 `kind: 'text'` 有 `textReason`（为什么不可判）。本 PRD 要求再答一句「它承载逻辑还是名词」：

- `textReason: 'formatting-only'` 只说明「不参与判定」，不说明「该不该判」。
- 两个字段合并口径：`carries: 'logic'` 时 `textReason` 必须为空（逻辑不许自称不可判）；`carries: 'noun'` 时 `textReason` 必须为 `'noun-only'`。

## 4 逐问题解法对照

| 问题 | 解法 | 落点 |
|---|---|---|
| P-1 禁令当纯文本 | 按 3.4 的 A/B 档处理，不允许新增「取句器」承载逻辑 | `boundaryText` 处置见 §5 |
| P-2 同约束三份 | `DUPLICATE_SENTENCE` 门 + 删重复批次 | §3.3 |
| P-3 整段外挂 17 个 | B 档拆分，按段逐个迁 | §6 清单 |
| P-4 流程缺维度 | 判定表加列 + gate-record 校验 + 议会必问 | §3.5 |
| P-5 无门 | 四条门 | §3.3 |
| P-6 死资产复制 | 删 `skills/parliament/assets/agent-template.md`；补 orphan-asset 检查 | §6 末行 |

## 5 Demo：`boundary` 段三种改法

| 方案 | 做法 | 是否符合原则 | 代价 |
|---|---|---|---|
| A 删段（推荐） | 9 席不再输出这句；三条禁令留在权限段 / 职责段（均有判定） | 符合：逻辑只留可判那份 | 产物变短、需重签基线 |
| B 改指针 | 边界段只写「只读档位；禁令见『权限』段」 | 部分符合：只承载路由，不承载禁令 | 产物变化 |
| C 补判据 | 为三条禁令建行为事实判据（写文件 / 裁决 / 中断），保留原句 | 符合，但重复仍在 | 工作量最大 |

推荐 A：它同时消掉 P-1 与 P-2。C 只在「必须保留这句话作为对外承诺」时才选。

## 6 存量清单（23 个 text 算子）

| # | 算子 | 承载物 | 可判？ | 去向 |
|---|---|---|---|---|
| 1 | `timingPhrase` | 逻辑（时机条件） | 否 | A / B 待定 |
| 2 | `dispatch` | 逻辑（过程：由 A 调度做 B） | 否 | B |
| 3 | `dispatchReview` | 逻辑（四元过程） | 否 | B |
| 4 | `fieldValue` | 视字段（名词或任意文本） | 否 | 需限定字段类型 |
| 5 | `seatDescription` | 逻辑（角色 + 过程） | 部分 | B |
| 6 | `toolsList` | 名词（工具名） | — | C |
| 7 | `checklistTable` | 逻辑（判定取值 + 判定方） | 否 | B |
| 8 | `neverItems` | 逻辑（禁令 + 出现即违反） | 否 | B |
| 9 | `outputsItems` | 名词（产物名 + 相位） | — | C |
| 10 | `outputFormatBody` | 逻辑（必填字段 + 校验） | 否 | B |
| 11 | `escalationSteps` | 逻辑（处置步骤） | 否 | B |
| 12 | `escalationAftermath` | 逻辑（可复原 / 不可复原 / 检测限度） | 否 | B |
| 13 | `boundaryText` | 逻辑（三条禁令） | 否 | **删除（A）** |
| 14 | `triggerPhrases` | 逻辑（触发条件） | 否 | A |
| 15 | `respondentBrief` | 逻辑（过程） | 部分 | B |
| 16 | `readingBrief` | 逻辑（场景条件） | 否 | A |
| 17 | `occasionBrief` | 逻辑（场景条件） | 否 | A |
| 18 | `sdetBrief` | 逻辑（场景条件 + 不用于） | 否 | A |
| 19 | `ruleTitle` | 名词（标题） | — | C |
| 20 | `ruleTriggerLine` | 逻辑（触发条件） | 否 | A |
| 21 | `ruleObligationsBlock` | 逻辑（全部成立才合规） | 否 | B |
| 22 | `ruleGlossBlock` | 名词（术语定义） | — | C |
| 23 | `ruleMetaBlock` | 名词（另见 / 落点） | — | C |

另有死资产 `skills/parliament/assets/agent-template.md`（第四份复制、零引用、内容过期）→ 删除。

## 7 迁移批次

| 批 | 内容 | 出口判据 |
|---|---|---|
| X0 | 立判据：`carries` / `carriesWhat` / `judgedBy` 字段 + 4 条门 + 判定表加列 | 门可红可绿各一次；23 个算子先全部按现状声明（含 17 个 logic 无判据 → 门必须红） |
| X1 | A 档：补判据或改引用（`triggerPhrases` / 三个 Brief / `ruleTriggerLine` / `boundaryText` 删除） | 17 个 logic 全部有 `judgedBy` |
| X2 | B 档：整段拆分（`neverItems` / `checklistTable` / `outputFormatBody` / `escalationSteps` / `escalationAftermath` / `ruleObligationsBlock` / `dispatch*`） | 每段由逐条节点产出，`consumed=yes` |
| X3 | 重签基线 + 删重复 + 删死资产 | `DUPLICATE_SENTENCE=0`；产物哈希与重签后基线一致 |

X2 与 Task 8 剩余 5 段（duty / must / conflict / permissions / ban）合并执行：这些段正是 B 档的主要对象，拆开做会返工。

## 8 验收标准

| # | 判据 | 命令 / 观察 |
|---|---|---|
| V-1 | 23 个 text 算子 `carries` 全在场 | `node scripts/common/checks/check-text-carries.mjs` 首行 `carries 23/23` |
| V-2 | 17 个逻辑类 `judgedBy` 非空且 id 存在 | 同上 `logic judged 17/17` |
| V-3 | `render` 无中文字面量 | `TEXT_NO_LITERAL` = 0 |
| V-4 | 产物无重复句 | `DUPLICATE_SENTENCE` = 0 |
| V-5 | 判定表带内容性质列 | `node scripts/dev-workflow/checks/check-gate-record.mjs` 对迁移类任务报 0 |
| V-6 | 全量 | `npm run check` 末行 `check 全部通过` |

## 9 风险

| 风险 | 触发信号 | 处置 |
|---|---|---|
| 判据膨胀（每条禁令一个 judge） | `OPERATORS` 数量暴涨、`OP_DUPLICATE` 频报 | 以「行为事实」为单位建判据（写文件 / 跑命令 / 裁决 / 中断），不按句子建 |
| 拆段导致产物变化 | 哈希比对不一致 | 单独批次、逐段重签、差异逐行入 gate-record |
| 与 L2 `textReason` 语义重叠 | 两字段口径不一致 | 按 §3.6 合并：logic 不许 `textReason`；noun 必填 `'noun-only'` |
| 重复检测误报（模板句天然重复） | `DUPLICATE_SENTENCE` 噪声大 | 只比「含禁令词 / 条件词」的句子；纯名词句不比 |
| 名词类免检被滥用 | `carries: 'noun'` 数量异常增长 | 名词类必须给来源（词表 id / 字段路径），无来源即红 |

## 10 待决问题

- Q1：`boundary` 段选 A（删）/ B（指针）/ C（补判据）？推荐 A。
- Q2：重复检测用「完全同句」还是「去标点后包含」？建议先只做完全同句，压低误报。
- Q3：`fieldValue` 是否限制为「名词字段」白名单？否则它是任意文本的合法逃逸口。
- Q4：X2 与 Task 8 剩余 5 段合并，是否接受一次较大的产物变更批次？

## 参考

- `docs/prd/20261201101500-operator-composition-arg-contract/index.md`（L1/L2/L3）
- `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md`（六段迁移）
- `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md`（boundaryText 引入记录）
- `skills/parliament/assets/agent-template.md`（死资产）
