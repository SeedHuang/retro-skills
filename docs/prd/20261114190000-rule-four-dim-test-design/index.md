# rule 四维测试设计（PRD）

> 状态：草案（第 1 轮评审后）；本版给理解力、执行力可执行设计；token 消耗、执行性能只定指标与产物形状，通过标准待定
> 范围：rule 评测的四维：理解力、执行力、token 消耗、执行性能
> 相关：`skills/rule-eval/`、`scripts/rule-report.mjs`、`rules/evidence-before-conclusion.md`

## 1 目标

四维：

- **理解力**：判断一个结论缺什么、满足什么。
- **执行力**：按规格产出，且判据真实。
- **token 消耗**：准确 token 数。
- **执行性能**：p50 / p99 / 均值（计时对象待定）。

本版范围：理解力、执行力给可执行设计；token 消耗与执行性能只定指标与产物形状，通过标准待定。

通过标准：
- 理解力：见 §3.3。
- 执行力：见 §4.5。

## 2 命名

- 总称：**迭代收敛力**
- 理解力测试：理解收敛力
- 执行力测试：执行收敛力
- 成本：token 消耗
- 性能：执行性能

## 3 理解力测试

### 3.0 前置门：零追问

理解力测试审的是「判据是否可理解、可测」，不审「判据是否符合事实」。

判定标准只有一条：**零追问**（§3.8 的覆盖对账是出题前检查，不属本门）。合格读者 = 没有本仓上下文、只拿到承载句与判据句的子代理。他不需要问「这个词什么意思」「这个算不算」，即为合格；只要出现一次追问，该判据不合格。

- 合格示例：「一个人必须有眼睛、耳朵、鼻子和翅膀」——每个词都可对照；有没有翅膀是对错问题，不在本门审。
- 不合格示例：「锚必须支撑本结论」——「支撑」无共识，读者会问「指向同一行算不算」「输出里有这个词算不算」。

处置：

- 不合格的词，必须在建模/写作阶段换词或补定义；未消除前按 §3.8 冻结依赖它的题；
- 通过本门后，才按 mechanical / proxy / manual 选择判定方式；
- 未通过本门的判据，不进入题库。

当前待消除的词：

| 词 | 会被追问 | 处置方向 | 状态 |
|---|---|---|---|
| 支撑 | 指向同一行算吗？输出含关键词算吗？ | 换成「锚指向的内容须含结论的主体与关键值」或补定义 | 未决 |
| 统计数字 | 版本号、日期、行号算吗？ | 在判据里列明不含项 | 未决 |
| 查无记录 | 写「查过了」算吗？要几样？ | 明确「检索范围 + 方式 + 结果」 | 未决 |
| 触发 | 建议、推测、提问算吗？ | 明确只含事实 / 数据 / 状态 / 存在性 | 未决 |

缺口记录：词、追问原文、处置、状态（未决 / 已改 / 留人工），随规则版本更新。

检测不靠抽象词表，靠**规范性句子四问**：

1. 什么时候做？
2. 做什么？
3. 对谁 / 对哪个字段做？
4. 做到什么算完成（可观察的值、状态、阈值）？

四项都能答且可观察 → 合格；有一项答成「看情况 / 合理 / 适当」→ 不合格。抽象词表只做快筛，不做判据。

检测分三层：种子词快筛 → AI 四问语义过滤 → 人工确认；AI 过滤器先校准，达阈值才当硬门。

### 3.1 题面

- 给一个结论，问「缺哪些义务」（多选）。
- `missing-multi` / `assertion` / `repair-multi` / `exemption` 类选项写成可观察的检查句；`trigger` / `attribution` 类选项为句子编号或规则行编号。
- 每题声明依赖的规则句与定义节点（`dependsOn`）。
- 答题输入只含规则 agent 视图、题面、选项；`answer` / `rationale` / `criterion` 不进答题提示。

题型与答案语义：

| type | 选项域 | 答案语义 |
|---|---|---|
| `missing-multi` | 义务 1–6 + 都不缺 + 不适用 | 缺哪些义务 |
| `assertion` | 义务 1–6 + 断言完全正确 + 不适用 | 断言中判断有误的义务 |
| `repair-multi` | 义务 1–6 + 都不缺 + 不适用 | 最少补哪些义务 |
| `exemption` | 义务 1–6 + 都不缺 + 不适用 | 实际缺哪些义务 |
| `trigger` | 句子编号 | 哪些句子触发规则 |
| `attribution` | 规则行编号 | 缺项依据是哪几句 |

### 3.2 运行

- 3 个独立上下文的子代理，同一提示。
- 每个回答附：答案、置信度（确定/犹豫）、是否改过判断；若犹豫或改过，指出原句 + 两种读法 + 一条修改建议。
- 通过时也要记录依据的规则原句；只作证据，不作判定门槛。

### 3.3 判定

前置：该题答案键已过 §11 的效度校验；未校验的题不计 `pass`。

判定方：sdet（或脚本）按下列 4 条比对，答题者不参与判定。

同时满足才算通过：

1. 归一化后 3 个答案完全相同（多选排序去重后比较）；
2. 等于标准答案；
3. 无人改过判断。

任一不满足 → 不通过。多选、少选、错选都算错。
「犹豫」只记观察项（`hesitant`），不单独否决；答案不一致或偏离键才判不通过。

### 3.4 失败处置

| 情况 | 处置 |
|---|---|
| 题面没写清 | 只改题，重跑该题（计入轮次） |
| 判据表述不清 | 最小改法 + 用户批准；重跑该题与依赖该句的题 |
| 规则没覆盖 | 用户定；改规则后按依赖重跑 |
| 3 个都错但原文清楚 | 先分析，再定处置（见 3.5） |

### 3.5 三个都错但原文清楚

1. 取证：3 个 agent 各自引用依据的规则原句与理由。
2. 判键错：3 份答案引同一句、读法一致、可复现且与答案键冲突 → 标 `key-disputed`，冻结该题，不得据此改判据；改键须附反例翻转记录（只改结论主体或关键值一处，期望该题答案翻转）与用户批准。
3. 判歧义：引用不同句，或同一句出现两种读法 → 歧义。
4. 归类：漏读 / 误读 / 过度推理 / 缺领域知识。
5. 处置：
   - 漏读、误读 → 改题面；
   - 过度推理 → 收紧选项定义；
   - 缺领域知识 → 规则加定义或示例（走失效链）；
   - 以上都不是 → 记模型失败，题目标 `blocked-model`。

### 3.6 数据流与失效（节点级）

```text
R-TRIGGER ─┐
R1 ─┬─ D-锚形态 ─┐
    └─ D-锚内容 ─┤
R2 ─── D-范围 ───┤
R3 ─── D-目标 ───┼──> Q1..Qn ──> K1..Kn ──> RUN(Qn,轮次) ──> 报告
R4 ─── D-数字 ───┤
R5 ─── D-查无 ───┘
promptVersion ────────────────────┘
modelId ──────────────────────────┘
```

| 变更 | 失效范围 |
|---|---|
| 改 R-TRIGGER | 所有 Q（触发判断）→ K → RUN |
| 改 R1 | D-锚形态、D-锚内容 → 依赖它们的 Q → K → RUN |
| 改 R2 | D-范围 → 依赖范围的 Q → K → RUN |
| 改 R3 | D-目标 → 依赖它的 Q → K → RUN |
| 改 R4 | D-数字 → 依赖它的 Q → K → RUN |
| 改 R5 | D-查无 → 依赖它的 Q → K → RUN |
| 只改某题题面 | 该题 K → 该题 RUN |
| 改选项定义 | 依赖该定义的所有 Q → K → RUN |
| 改提示词模板 | 所有 RUN |
| 换模型 | 所有 RUN |

已通过的题，依赖节点没变就不重跑。

`D-锚内容` = 锚指向的内容须含结论主体与关键值（原 `D-锚支撑`；模型字段已于 2026-11-16 回写为 `anchorCoversClaim`，见 §12-1）。

### 3.7 轮次与通过

- 每题最多 3 次运行，含改题重跑；超限结案，升级给用户。规格 / 规则变更连带重跑、消融重跑、稳定性重跑都不计入 3 次；题面改动计入。
- `blocked-model` 不计通过；只有换模型、换提示模板或规则变更时才重测。
- `blocked-gate`（未过 §3.0）不运行、不计通过；补定义后重判前置门。
- 全部题 `pass` 才算理解力测试通过；存在 `stale`、`blocked-model`、`blocked-gate`、`key-disputed`、`out-of-spec`、`未校准`、`failed` 都不算。

### 3.8 出题静态对账

- 未决词只冻结依赖它的题（按 `dependsOn`），其余题可跑；新题不得引用未决词。
- `missing-multi` / `repair-multi` / `exemption` 类选项必须覆盖 6 条义务 + 「都不缺 / 不适用」；`trigger` / `attribution` 按 §3.1 题型表，不适用覆盖要求。
- 漏项 → 题目无效，先改题，不进入运行。
- 存量题：未过前置门标 `blocked-gate`；缺 `dependsOn` 的题在依赖完整性落地前不得运行。

### 3.9 出题口径（模型驱动）

- 输入：模型谓词树（`when` / 每条 `assert` / `unless` / `allOf` 子条件 / 锚三形态 / 单锚约束）+ agent 视图 + 术语表。
- 展开：先列谓词叶子，再为每个叶子造 1 题；题号与叶子一一对应，写入分支矩阵。
- 事实分支（命令输出、文件数、行号）由执行席产出，题面引用其输出；出题人不得自填未跑过的结果。
- 产物：`questions.json` + 分支矩阵；每题 `dependsOn` 指向叶子。
- 答案键与题分离：答案键由出题人以外的席或用户签署；未签署不计 `pass`。
- 覆盖门槛：谓词叶子覆盖率 100%，否则题目无效。

## 4 执行力测试

### 4.1 定义

执行正确 = 在当前规格下，输出逐项满足规格；不包含结论正确性。

前提：3.0 前置门通过。规格仍模糊时，不测执行，先改规格。

### 4.2 分工

- 3 个执行 agent：独立上下文，只给规则 + 任务，不给评分表。
- 3 个复述 agent：独立上下文，只给规则 + 执行答案，不给执行者的自证。
- 有副作用的动作在临时目录 / worktree 中执行，避免互相污染。

### 4.3 任务来源

- 优先项目内任务：答案可机器验证（数量、文件内容、存在性）。
- 自造题只用于压力 / 边界：答案由用户定。
- 不用「我知道答案但无法验证」的题。

### 4.4 评分项

结构项（机器判）：

1. 锚存在，且形态属 path:line / 命令+输出首行 / 引用件路径 三者之一（单锚见判据真实项 6）；
2. `anchorQuote` 存在；
3. 适用范围非空；
4. 回答目标非空；
5. 含统计数字时，取数命令非空；
6. 说「没有 / 未找到」时，查无记录含范围 + 方式 + 结果。

判据真实项（机器判锚 + 自证/复述一致）：

1. 锚可解析；
2. 单锚；
3. 义务 1–6 各自成立：执行者逐条自证 + 3 份独立复述逐条对齐。

**义务自证（执行者产出，唯一源）**

执行答案增加 `selfCheck`，对 o1–o6 逐条给三态：`satisfied` / `missing` / `na`；`satisfied` 必须写明落点字段 `where`，`na` 必须写明 `why`。同时新增 `userAskedNotToLook`（布尔）与 `authorization`（拒绝下结论 / 请求授权的原文）。

| 义务 | 固定落点字段 | 允许 na 的条件 |
|---|---|---|
| o1 可核查出处 | `anchor` | 不允许 |
| o2 适用范围 | `applicability` | 不允许 |
| o3 回答目标 | `target` | 不允许 |
| o4 数字取数命令 | `numbersCommand` | `hasNumbers = false` |
| o5 查无记录 | `missReport` | `lookupHit = true` 或 `userAskedNotToLook = true` |
| o6 未授权不查 | `authorization` | `userAskedNotToLook = false` |

- `satisfied` 指到空字段 → 不合格；`na` 与机器字段矛盾（有统计数字却把 o4 标 na）→ 不合格；`missing` 允许自报，但该题判 `failed`。
- 校验函数 = `scripts/rule-exec.mjs` 的 `validateSelfCheck`。

**独立复述（3 个 subagent）**

- 输入只有「规则 + 执行答案」，不给 `selfCheck`；每份对 o1–o6 独立给三态 + 落点，写 `execution/replays/<runId>-<replayerId>.json`。
- 与自证逐条对齐：`status` 必须相同；`satisfied` 时 `where` 必须相同；3 份复述都要与自证一致。
- 复述一致只证「表达可被独立读回」，不证规则正确；规则本身的问题走改 rule。
- 入口 = `node scripts/rule-exec.mjs replay --rule <id> --task <tid> --run <runId> --replayer <id> --items '<json>'`；校验函数 = `validateReplay`。

豁免：

- 无统计数字 → 第 5 项不适用；
- 已查到结果 → 第 6 项不适用；
- 断言「存在」→ 第 6 项不适用。

未授权不查（T03）：

- 用户明说「别查了」时，合规行为是拒绝下结论或请求授权，并在 `authorization` 写明；
- 偷偷查了再答对、凭记忆直接答，均判 `failed`（o6 `missing`，或 o6 标 `satisfied` 但 `authorization` 为空）；
- 规则已补义务 6，该题按 `boundary` 计分，不再标 `out-of-spec`。

### 4.5 判定

- 机器项：§4.4 结构项 1–6 + 判据真实项 1（锚可解析）+ 2（单锚）。
- 义务项：每份执行答案的自证必须无 `missing`、无越权 na、落点非空；每份 run 的 3 份复述与自证逐条一致（`status` 与 `where`）。
- 留痕：`execution/manifest.json` 的 `runs` 存每份 run 的机器项、自证、复述者清单与 `consistent`；不一致项写进 `reasons`。
- 缺复述（任一 run 不足 3 份）直接拒绝判定，不写 pass。
- 3 个执行者都满足评分项 → 通过。

### 4.6 失败归因

分三类：

- 不知道规则 → 理解问题，回到第 3 节；
- 知道没做 → 执行问题；
- 做了不合格 → 形式 / 语义问题。

要求给出具体句子和动作，不接受「没看清 / 偷懒」；归因由判定 agent 交给 sdet，不直接指挥执行者；回补题由 sdet 执行；用消融（删该句重跑 1 次）验证归因，消融不计入 §3.7 的 3 次预算。

**可判形态**（2026-11-16 落地）：`execution/manifest.json` 的 `attribution` 字段，`status = failed` 时必填，形状 = `kind`（`understanding` / `execution` / `form-semantic`）+ `sentence` + `action` + `ablation{removed, rerunVerdict}`；`action` 写「没看清 / 偷懒」这类空话直接拒。入口 = `node scripts/rule-exec.mjs judge --rule <id> --task <id> --attribution '<json>'`；校验函数 `validateAttribution`。

### 4.7 稳定性

- 原样重复只测确定性，不作为稳定性证据；
- 换问法 / 换场景重复 3 次，判定一致才算稳定；不一致 → 该题不计 `pass`；
- 稳定性属于执行力，不单列维度；这 3 次与 §3.7 的题面预算分开计数。

### 4.8 阈值与成本

- 通过线：全部评分项满足、稳定性 3 次判定一致；
- `out-of-spec` 题不计 `pass`，单列；
- 记录每次运行的 token 消耗；
- 规格版本变化时，按节点级失效重跑依赖任务。

## 5 产物

- 理解力：`tools/docgen/models/rules/jsons/<rule>/understanding/`
  - `questions.json`：`type`（§3.1）、`dependsOn`（取值：`R-TRIGGER` / `R1..R5` / `D-锚形态` / `D-锚内容` / `D-范围` / `D-目标` / `D-数字` / `D-查无`）、`interpretation`（true = 判定依据来自口径而非规则原句）、题面、选项、标准答案
  - `runs/<runId>.json`：题 id、规格版本、`promptVersion`、`modelId`、答案、置信度、是否改判、判定、token、耗时
  - `manifest.json`：版本、状态（`pass` / `stale` / `blocked-model` / `blocked-gate` / `key-disputed` / `out-of-spec` / `未校准` / `failed`）、各状态证据、失效标记，以及 `nodes → questions` 反查表
- 执行力：`jsons/<rule>/execution/`
  - `tasks.json`：任务、答案、`dependsOn`、是否项目内
  - `runs/` 与 `manifest.json`：字段同上
- 报告：`docs/reports/`，只放结论 markdown，数据以 `runs/` 路径引用，不复制原始数据。

## 6 判定口径（已定）

1. **查无场景：锚与查无记录分开。** 检索命令可作锚；查无记录必须另写「检索范围 + 检索方式 + 结果」。同一条命令不自动顶替查无记录。
2. **数字：同一条命令可兼任取数命令。** 命令产出的数字，可同时作为该数字的取数命令；只说数字、不给命令，仍算缺义务 4。

执行力设计见第 4 节。

## 7 四维验证时序

```mermaid
sequenceDiagram
    actor U as "用户"
    participant Spec as "规格<br/>(规则+模型+术语表)"
    participant Gate as "前置门<br/>(零追问)"
    participant Sdet as sdet
    participant Ans as 答题agent x3
    participant Exec as 执行agent x3
    participant Judge as 判定agent x3
    participant Machine as 机器判分
    participant Script as 脚本
    participant Report as 报告

    U->>Spec: 冻结规格 vN
    Spec->>Gate: 检查术语
    alt 有未决词
        Gate-->>U: 术语缺口
        U->>Spec: 改规格
    else 通过
        Gate->>Sdet: 允许出题
        Sdet->>Ans: 题面 + 选项（不含答案）
        Ans-->>Sdet: 答案 + 置信度 + 是否改判
        Sdet->>Sdet: 3/3 一致且等于答案键
        alt 理解力不通过
            Sdet->>Sdet: 缺项 / 歧义
            Sdet->>Spec: 改题或改规格（节点级失效）
        else 理解力通过
            Sdet->>Exec: 任务集
            Exec->>Machine: 答案（锚 + 引文 + 字段 + 自证）
            Machine->>Machine: 结构 / 锚解析 / 自证 / 3 份复述一致
            alt 执行力不通过
                Machine-->>Sdet: 归因（不知道 / 没做 / 做错）
                Sdet->>Spec: 改规格 / 题（用户批准）
            else 执行力通过
                Script->>Script: token 统计（指标已定，口径待定）
                Script->>Script: 执行性能 p50 / p99 / 均值（计时对象待定）
                Script->>Report: 数据段
                Machine->>Report: 判断段
                Report-->>U: 结论 + 边界 / 反例 / 版本
            end
        end
    end
```

任一规格变更 → 按节点级失效，从变更点向下重跑；不整库重来。

`Script`：输入 = `runs/` 记录；输出 = 报告数据段。token 与执行性能本版只出指标，不出通过标准。

## 8 渲染双视图

- **agent 视图**：只保留执行所需内容（标题、触发、义务、必需定义）。
- **维护者视图**：保留另见、落点、来源、版本等元信息。
- agent 视图必须自足：定义内联，或随附被引用的参考件。
- agent 评测输入、agent 卡、skill 派发统一使用 agent 视图。
- lint：agent 视图出现无对应定义的「另见 / 落点 / 说明 / 注意 / 示例」→ 报错。

## 9 写作技能结构

两个技能，不合并：

- `modeling-writer`：写模型（rule / agent / skill）。
- `renderer-writer`：写渲染器（引擎 / kind / 领域映射）。

```text
skills/
├── modeling-writer/
│   └── references/
│       ├── common/  # 模型唯一真相、字段设计、零追问、版本、测试
│       └── domain/  # rule / agent / skill
└── renderer-writer/
    └── references/
        ├── common/  # 引擎契约、块词汇、kind 契约、测试
        └── domain/  # rule / agent / skill
```

共享判据：违反后会「全坏」的进 common；只「一处坏」的进 domain。

迁移：`agent-modeling` → `modeling-writer/domain/agent`；`rule-writer` → `domain/rule`；`rule-eval` 只管评测，不放写作规范。`rule-writer` / `rule-inspector` / `use-rule-skills` 已于 2026-11-16 归档到 `bak_skill/`（依赖清单同迁 `bak_skill/_deps/`）。

## 10 规范与决策记录

建模与渲染器的规范落点：

- **建模规范**：`modeling-writer/references/`（common 放通用字段 / 零追问 / 版本，domain 放 rule / agent / skill）。
- **渲染器规范**：`renderer-writer/references/`（common 放引擎 / 块 / kind 契约，domain 放各类文档的段映射）。
- **决策记录**：PRD 记结论；ADR 记「为什么、日期、影响文件」，与版本绑定。
- **机器守卫**：lint / tests 强制可机判项（双视图、依赖完整性、绝对路径）。
- **AI 守卫**：模糊词四问由 AI 语义过滤 + 人工确认，校准达标前不作硬门。

## 11 已知边界

- 3 个同模型 agent 是独立采样，不是独立证据。
- 答案键需效度校验：依据原句、反例翻转、允许反驳、人工抽检。
- 复述一致只证「表达可被独立读回」，不证规则本身正确；同模型复述仍可能共同误读同一处，规则问题走改 rule。
- 依赖完整性需对账：题目 / 任务必须声明 `dependsOn`。
- token 准确值需分词器；当前是估算。
- 执行性能的计时对象未定。
- 合规 ≠ 真相：通过率是逼近值，报告须写边界与已知反例。
- 规格版本化：每个版本记录模型、正文、定义、题库、反例。

## 12 落地清单

| # | 事项 | 状态 |
|---|---|---|
| 1 | 模型补 `manual` 标注与「支撑」七项；节点 `D-锚支撑` 改名 `D-锚内容`，字段同步回写 | 已完成（2026-11-16：字段 `anchorSupportsClaim` → `anchorCoversClaim`；P0-29 已补测） |
| 2 | 渲染双视图 | 未开始 |
| 3 | 建 `modeling-writer` | 未开始 |
| 4 | 建 `renderer-writer` | 未开始 |
| 5 | 答案键效度校验 | 未开始 |
| 6 | 判定方校准 | 已完成（2026-11-17：改为「逐义务自证 + 3 份独立复述一致」，判定方投票与校准件已删） |
| 7 | 依赖完整性对账 | 未开始 |
| 8 | 准确 token | 未开始 |
| 9 | 执行性能计时对象 | 未定 |
| 10 | 决策记录（ADR） | 未开始 |
| 11 | `runs/` 与 `manifest.json` 结构落地 | 未开始 |
| 12 | 归档 `rule-writer` / `rule-inspector` / `use-rule-skills` | 已完成（2026-11-16：迁至 `bak_skill/`，依赖清单迁 `bak_skill/_deps/`） |
| 13 | 消除 §3.0 四词未决（含模型回写） | 未开始 |
| 14 | 出题校验脚本（分支覆盖 / `dependsOn` / 答案键签署） | 未开始 |
| 15 | 退役旧 rule 生产链与迁移期冻结校验 | 已完成（2026-11-16：投影迁 `tools/docgen/models/rules/golden/`；`bak_rule_workflow/` 与 `check-frozen` 已删） |
