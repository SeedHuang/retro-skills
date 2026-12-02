# 给 AI 看的文字：逻辑必须可判 PRD

> 状态：草稿（待评审）｜日期：2026-12-02
> 上游：`docs/prd/20261201101500-operator-composition-arg-contract/index.md`（L1/L2/L3 覆盖门）、`docs/prd/20261130211230-doc-node-engine-operator-orthogonality/index.md`（节点树）
> 触发事件：Task 8 `boundary` 段迁移中新增 `boundaryText`，把三条禁令当纯文本输出。

## 0 一句话

给 AI 看的内容只有两种承载物：**逻辑**（约束 / 条件 / 过程 / 判定）和**名词**（名字 / 路径 / 术语 / 标识）。逻辑必须由算子承载并可判，纯文字只允许承载名词。

**范围不是「几个特殊算子」**：要扫描**全部算子与全部产物**，把每一句「文字在替逻辑打工」的地方挖出来，还原它要表达的逻辑，用现有算子重写；现有算子表达不了才申请新增，并写清逻辑是什么、为何现在没有。**验收口径是语义不变，不是文字不变。**

## 1 问题清单

### P-1 把禁令当纯文本输出（触发事件）

`boundaryText` 的产出是一整句：

```
你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。
```

证据：`output/agents/reviewer-qa.md:75`；算子定义 `src/docgen/models/shared/operators.ts:569`。

前半句是名词（角色），后面三条全是禁令。给它的算子零参数、无 `judge`，等于承认「三条禁令就是一串字」。

### P-2 同一约束已有两份可判版本，边界段是第三份

| 约束 | 可判的那一份 | 边界段那份 |
|---|---|---|
| 不得创建 / 修改 / 删除文件 | `output/agents/reviewer-qa.md:71`「写文件：不得写任何文件」；背后有写权限判定 + `src/docgen/models/agents/test/boundary-copy-consistency.test.ts:27` | `:75`，无判定 |
| 不裁决他人分歧 | `output/agents/reviewer-qa.md:12` | 同上 |
| 不中断评审 | `output/agents/reviewer-qa.md:12` | 同上 |

### P-3 整段外挂：一批 text 算子把整段逻辑一次吐出

23 个 text 算子里 17 个输出的是逻辑，「整段外挂」这一族最典型：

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

- text 算子无需声明承载物，新增零参数「取句器」不触发任何检查。
- `render` 里可以写死中文字面量，没有门拦。
- 产物里同一句出现在两个段，没有门报。
- 死资产可复制同一句话而不被发现：`skills/parliament/assets/agent-template.md:31` 是这句话的第四份，零引用、内容已过期。

### P-6 只修清单会治标（本 PRD 要防的坑）

如果方案写成「把这 17 个算子改掉」，下一个批次又会新增第 18 个。所以方案必须是**扫描方法 + 判定流程 + 检索能力 + 申请规则**，清单只是扫描产物。

## 2 目标与非目标

### 2.1 目标

| # | 目标 | 可观察形态 |
|---|---|---|
| G-1 | 全量扫描，不靠人挑 | 扫描覆盖 **全部算子**（当前 65 条）与 **全部产物句**（当前 19 份 / 1367 句），每项都有承载物结论 |
| G-2 | 逻辑类必须由算子承载并可判 | `carries: 'logic'` 的算子与非 text 算子的判据一一对应；无判据即红 |
| G-3 | 用现有算子重写，语义不变 | 每句有「原句 → 新句 → 承载算子 → 逻辑」映射；映射表覆盖 100% 被改句 |
| G-4 | 表达不了才申请新增，且写清理由 | 新增申请必须含：要表达的逻辑、为什么现有算子不行、影响哪些产物 |
| G-5 | 算子按功能分组，可按组检索 | 每条算子有 `group`；可按组列出与检索，不必遍历全表 |
| G-6 | 判定流程带「内容性质」维度 | 判定表第一列固定为内容性质；gate-record 缺列即不合格 |

### 2.2 非目标

- 不改 L1 / L2 / L3 的定义与门（本 PRD 只加维度，不替换）。
- 不做语义理解：门只判「有没有判据 / 映射是否完整」，不判「判据写得对不对」。
- 不追求「所有文案都由 judge 产出」：名词性内容仍走 text。
- **不要求产物文字不变**：允许改字，只要求语义不变，按批次重签基线。

## 2.5 完备性：怎么证明「逻辑都有判据、改写语义不变」

三层，缺一层不算：

| 层 | 判什么 | 怎么测 | 现状 |
|---|---|---|---|
| S1 扫描覆盖 | 每个算子、每句产物都有承载物结论 | 算子扫描表 + 产物逐句扫描表，两者行数 = 全量 | **0%**（无扫描机制） |
| S2 判据在位 | 逻辑类都指向判据 | `carries === 'logic'` 的 `judgedBy` 非空且 id 存在 | **0/17** |
| S3 语义等价 | 被改写的句子语义不变 | 逐句映射表（原句 / 新句 / 逻辑 / 承载算子）+ 审计签字 | **0/被改句** |

S3 的机器部分只保证「覆盖与对应完整」：每条被改句必须有一条映射记录，新产物里每句必须能回指映射。**语义是否真的等价，由审计签字，机器不假装能判。**

## 3 设计

### 3.1 二分定义与判定顺序

给一段文字定性，按顺序问三句，任一「是」即为逻辑：

1. 它输出的句子**改变行为**吗？（禁令、允许、必须）
2. 它输出的句子**带条件**吗？（出现即违反、全部成立才合规、可复原/不可复原）
3. 它输出的句子**描述过程**吗？（由 A 调度做 B、按 A 的 B 做 C 写回 D）

三问都否 → 名词（名字、路径、术语、清单项、标题）。边界情形归逻辑（从严）。

### 3.2 全量扫描方法（S1 的落地）

扫描分两侧，都是脚本产出、可复算：

**算子侧** `node scripts/common/tools/operator-audit.mjs`：

对 `OPERATORS` 每条输出一行：`id / kind / group / carries / carriesWhat / judgedBy / 证据（render 首行）`。
判定规则：`kind === 'text'` → 按 3.1 三问定性；非 text → 天然为逻辑，须给 `judgedBy`（就是它自己的 judge）。

**产物侧** `node scripts/common/tools/sentence-audit.mjs`：

对 19 份产物逐句（沿用 `splitSentences`）输出一行：`file:line / sentence / 承载算子的 origin / carries / 结论`。
- 能指到 `carries: 'logic'` 的 text 算子 → 记「文字替逻辑打工」，进重写清单；
- 能指到非 text 算子或名词类 → 记「合规」；
- 指不到任何算子（段函数硬拼）→ 记「无承载」，优先级最高。

两份产出落 `output/registry/operator-audit.json` 与 `sentence-audit.json`，作为后续批次的输入，不靠人工记忆。

### 3.3 重写流程（挖语义 → 按组检索 → 重写或申请）

对清单里每一句，按顺序做四步，结论写进映射表：

1. **挖语义**：这句话要约束 / 表达的是什么？用一句话写出来（例：「本席不得写文件」）。
2. **按组检索**：按 3.5 的分组，只在相关组里找算子（例：「写权限」→ `permission` 组），不遍历全表。
3. **能表达就重写**：用现有算子组合出这句话（可用 `allOf` / `not` 等组合算子）；允许改字。
4. **表达不了才申请新增**：按 3.4 的模板提交，写清逻辑、为何缺、影响面；获批后才写实现。

### 3.4 新增算子申请模板（缺一不批）

| 字段 | 要写什么 |
|---|---|
| 逻辑 | 这个算子承载的逻辑一句话（例：「本席在给定路径上没有写权限」） |
| 现有为何不行 | 参数覆盖、组合覆盖两步各自为何不成立（沿用既有三步判定，并附检索过的组名与算子 id） |
| 判据 | `judgedBy` 具体判什么、用什么输入（行为事实 / 模型字段） |
| 影响面 | 哪些段、哪几份产物会用到；预计改多少句 |
| 分组 | 归入哪个功能组，组内是否已有近邻 |

### 3.5 算子按功能分组（检索效率）

现在只能遍历 `OPERATORS` 全表，65 条时要一条条看。改为每条算子带 `group`，并提供按组检索：

```powershell
node scripts/common/tools/operator-audit.mjs --group judge
node scripts/common/tools/operator-audit.mjs --group permission
node scripts/common/tools/operator-audit.mjs --search 写权限
```

建议分组（先按现有 65 条归位，再随新增扩展）：

| 组 | 管什么 | 现有成员示例 |
|---|---|---|
| `value` | 取值（字段、词表、引用） | `fieldValue`、`term` 相关、`toolsList` |
| `judge` | 判真假（计数、包含、空值、相等） | `countGte`、`containsAny`、`notContains`、`lineExists`、`eq` |
| `compose` | 组合（且 / 或 / 只能其一 / 否定） | `allOf`、`anyOf`、`oneOf`、`not` |
| `permission` | 写权限 / 命令白名单 / 越权 | 权限段与越权段用的判定 |
| `process` | 过程与调度（由谁做、按什么做、写回哪） | `dispatch`、`dispatchReview` |
| `observe` | 观测点与判据项（hit / miss / na） | 清单与观测相关算子 |
| `render` | 纯呈现（标题、列表项、格式） | `outputsItems` 等名词类 |

分组是**检索维度**，不是权限边界：一条算子只能属于一个组（避免两组各一份）。分组字段进入 `index.json`，可按组列出。

### 3.6 四条门

| 门 | 判据 | 抓什么 |
|---|---|---|
| `TEXT_NO_LITERAL` | text 算子的 `render` 源码内不得出现中文字面量（只能取上下文或引用常量） | 把散文写进算子 |
| `TEXT_CARRIES_REQUIRED` | 每个 text 算子必须有 `carries` + `carriesWhat` + `group` | 零声明新增算子 |
| `LOGIC_HAS_JUDGE` | `carries === 'logic'` 必须有非空 `judgedBy`，且 id 存在 | 声明成逻辑却没有判据 |
| `SEMANTIC_MAP_COMPLETE` | 被改写的句子必须有映射记录；新产物每句必须能回指 | 改了字却没有语义账 |

### 3.7 语义等价怎么核（S3）

`data/docgen/registry/semantic-map.json`，每批重写提交时追加：

```json
{ "file": "output/agents/reviewer-qa.md", "before": "你是只读评审角色：…", "after": "本席只读；不得写文件；不裁决他人分歧；无中断权。",
  "logic": ["不得写文件", "不裁决他人分歧", "无中断评审"], "carriers": ["permission:write", "duty:forbid"], "batch": "S2-1" }
```

机器判据：映射行数 = 被改句数；`after` 在现产物中可定位；`before` 在上一版产物（`git show HEAD~` 或批次基线）中可定位。
审计判据：逐条确认 `logic` 与 `after` 一致、`carriers` 真的承载该逻辑。

### 3.8 模板与流程

1. **判定表加列**：迁移类任务的第一列固定为「内容性质（逻辑 / 名词）」。
2. **gate-record 校验**：`check-gate-record` 增一条：迁移类任务必须有内容性质列与语义映射批次号。
3. **议会必问项**：「这段文字承载的是逻辑还是名词？逻辑有没有对应判据？改字后语义凭什么说没变？」
4. **agent-modeling / rule-modeling**：新增算子 Step 1 先答 3.1 三问，并按 3.4 模板提交。

## 4 逐问题解法对照

| 问题 | 解法 | 落点 |
|---|---|---|
| P-1 禁令当纯文本 | 进重写清单，按 3.3 挖语义后用现有算子重写 | §5 |
| P-2 同约束三份 | 语义映射合并为一份承载（指向可判结构），删其余表述 | §3.7 |
| P-3 整段外挂 17 个 | 扫描后按段拆成逐条节点，每条挂判据 | §3.2 / §6 |
| P-4 流程缺维度 | 判定表加列 + gate-record 校验 + 议会必问 | §3.8 |
| P-5 无门 | 四条门 | §3.6 |
| P-6 只修清单治标 | 扫描方法 + 分组检索 + 申请模板（清单只是产物） | §3.2 / §3.4 / §3.5 |

## 5 Demo：`boundary` 段按「语义不变」重写

原文（`output/agents/reviewer-qa.md:75`）：

```
你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。
```

**语义**（3.3 第 1 步）：本席是只读评审角色；不得写文件；不裁决他人分歧；无中断评审权。

**按组检索**（第 2 步）：`permission` 组已有「写文件」判定；`duty` 已有「不裁决 / 不中断」约束；`value` 组可取角色名。

**重写**（第 3 步，允许改字）：

```
本席档位：只读。禁令见「权限」段与「职责」段；三条禁令均有对应判据。
```

或直接删段（三条禁令已在上文有承载）。两种都满足「语义不变」；具体选哪种由 §10 Q1 定。

**映射记录**（第 4 步）：写入 `semantic-map.json`，`before` 取旧产物该行，`after` 取新产物该行，`logic` 列三条，`carriers` 指 `permission:write` 与 `duty:forbid`。

> 注意：这里产物文字**会变**，这是本 PRD 与旧口径（逐字节不变）的关键差别。变的是字，不变的是三条约束的含义与它们的可判性。

## 6 扫描输出怎么读（不写固定名单）

**为什么不写名单**：名单一旦写进 PRD，后续 agent 就会把它当范围——扫完这几十个就收工，下一批再冒新的。所以本节只定「扫描输出长什么样、结论怎么分、怎么自检没漏」；具体有哪些算子，由脚本每次重算。

### 6.1 输出字段

| 文件 | 一行是什么 | 字段 |
|---|---|---|
| `output/registry/operator-audit.json` | 一条算子 | `id` / `kind` / `group` / `carries` / `carriesWhat` / `judgedBy` / `evidence`（`render` 首行） |
| `output/registry/sentence-audit.json` | 一句产物 | `file` / `line` / `sentence` / `origin`（承载算子或段） / `carries` / `verdict` |

`verdict` 三值：`unattributed`（无承载）/ `logic-by-text`（文字替逻辑打工）/ `ok`（名词类）。

### 6.2 结论怎么分（决定批次优先级）

| verdict | 含义 | 优先级 |
|---|---|---|
| `unattributed` | 段函数硬拼，连算子都没有 | P0 |
| `logic-by-text` 且同语义已有判据 | 改引用即可 | P1-a |
| `logic-by-text` 且无判据 | 需拆段或申请新算子 | P1-b |
| `ok` 但 `carries` 未声明 | 名词类补声明 | P2 |

### 6.3 自检（防扫描漏项）

- `operator-audit` 行数 = `OPERATORS` 总数（当前 65）
- `sentence-audit` 句子数 = `splitSentences` 全量（当前 1367）
- 任一不等 = 扫描有漏，先修扫描，不得开始重写

### 6.4 不靠人记的死资产

`skills/parliament/assets/agent-template.md` 这类零引用复制件，由扫描报告的 `orphan-asset` 段列出，不靠人工记忆。

## 7 批次（由扫描输出驱动，不按名单排）

排序规则固定，体量由每次扫描结果决定：

| 批 | 选什么 | 出口 |
|---|---|---|
| X0 | 立扫描与分组：`operator-audit.mjs` / `sentence-audit.mjs` / `group` 字段 / 判定表加列 | 两份扫描覆盖 100%，自检三项相等 |
| X1 | 立门：四条门先全红 | 每门有红→绿各一次证据 |
| X2 | `unattributed`（P0）全量 | 该类计数归零 |
| X3 | `logic-by-text` + 已有判据（P1-a） | 改为引用，映射表对应行齐 |
| X4 | `logic-by-text` 无判据（P1-b），含新增算子申请 | 每条附 3.4 模板；该类计数归零 |
| X5 | 名词类补 `carries`（P2）+ 重签基线 + 删死资产 + 语义终审 | 映射表完整；审计签字 |

每批的提交单位仍是「一段」，但**选哪些段由扫描结果决定**，PRD 不预写。Task 8 剩余 5 段在扫描后并入 X2～X4 对应批。

## 8 验收标准

| # | 判据 | 命令 / 观察 |
|---|---|---|
| V-1 | 扫描覆盖全量 | `node scripts/common/tools/operator-audit.mjs` 首行 `operators 65/65`；`sentence-audit.mjs` 首行 `sentences 1367/1367` |
| V-2 | 逻辑类判据齐 | `LOGIC_HAS_JUDGE` = 0 |
| V-3 | 语义映射完整 | `SEMANTIC_MAP_COMPLETE` = 0；映射行数 = 被改句数 |
| V-4 | `render` 无中文字面量 | `TEXT_NO_LITERAL` = 0 |
| V-5 | 分组可检索 | `--group judge` 与 `--search 写权限` 均能返回组内结果 |
| V-6 | 全量 | `npm run check` 末行 `check 全部通过` |
| V-7 | 语义终审 | 审计按 3.7 逐条确认（签字账入 gate-record） |

## 9 风险

| 风险 | 触发信号 | 处置 |
|---|---|---|
| 判据膨胀（每句一个 judge） | `OPERATORS` 暴涨、`OP_DUPLICATE` 频报 | 以「行为事实」为单位建判据（写文件 / 跑命令 / 裁决 / 中断），不按句子建 |
| 语义等价被自证 | 映射表只有申报人签字 | 审计独立核对；机器只保证覆盖 |
| 产物文字变化引发下游断链 | 外部脚本按旧字面匹配 | 语义映射表 + 变更批次公告；不承诺字节稳定 |
| 分组变成第二套分类与既有 `domain/form/context` 冲突 | 同一条算子两处分类不一致 | 分组只作检索维度；与既有三维冲突时以三维为准并记例外 |
| 扫描脚本退化为「人工白名单」 | 脚本里出现写死的 id 列表 | 扫描必须从 `OPERATORS` 与产物枚举，禁止白名单 |

## 10 待决问题

- Q1：`boundary` 段选「重写为指针句」还是「直接删段」？两者都语义不变，前者保留标题、后者更干净。
- Q2：语义等价的终审由谁签？建议审计专员，机器只报覆盖。
- Q3：是否接受一次较大的产物文字变更批次（X3 / X4 与 Task 8 剩余 5 段合并执行）？
- Q4：`fieldValue` 是否限制为「名词字段白名单」，否则它仍是任意文本的逃逸口。
- Q5：分组名是否沿用本 PRD 的七个（`value` / `judge` / `compose` / `permission` / `process` / `observe` / `render`），还是与既有 `domain` 三维合并？

## 参考

- `docs/prd/20261201101500-operator-composition-arg-contract/index.md`（L1/L2/L3）
- `docs/superpowers/plans/2026-12-01-task8-agent-data-migration.md`（六段迁移）
- `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md`（boundaryText 引入记录）
- `skills/parliament/assets/agent-template.md`（死资产）
