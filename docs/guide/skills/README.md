# 技能清单：各自的作用与使用时机

> 这是 README「技能与规则」的展开指南，README 只保留速查表以控制篇幅。**下文路径相对仓库根 `d:\Seed\retro-skills`**（除非另注）。
> 已退役的技能连同其依赖清单一起归档在 `bak_skill/`，不在 `skills/` 注册。

## 技能结构图：套系、依赖与共同底座

> 本图解释本仓 `skills/` 的套系归属与调用关系；技能清单与数量以 `skilldependencies/manifest.json` 为准。
> 本图只作说明，不是判据来源；关系以各 `SKILL.md` 正文为准。

### 全景

```mermaid
flowchart TB
    subgraph FLOW["流程主干套系：按阶段推进"]
        DW["dev-workflow<br/>五段主干 + 两议会插点"]
        PA["parliament<br/>多方评审"]
        PS["prd-to-specs<br/>PRD → spec 拆分"]
        SG["spec-testcase-gate<br/>spec 与 testcase 绑定"]
    end

    subgraph BASE["载体写作底座：被共同调用"]
        CC["carrier-conventions<br/>文件怎么写对"]
        AQ["assertion-quality<br/>断言站不站得住"]
        PL["plain-language<br/>给人怎么讲"]
        DP["docs-placement<br/>放哪个目录"]
    end

    subgraph QA["规则与质检"]
        RM["rule-modeling<br/>需求文档 → 模型 → rules/*.md"]
        MC["modeling-conventions<br/>建模共用六条"]
        SI["skill-inspector<br/>体检技能"]
        RE["rule-eval<br/>能力评测"]
    end

    DR["dry-refactor-newadd<br/>单次提交 DRY 清理"]

    DW -->|两处议会插点| PA
    PS -->|spec + testcase 定稿送审| PA
    PS -.->|testcase 命名与五条判据| SG
    PA -.->|spec 送审判据| SG
    PS -.->|共用建模六条| MC
    RM -.->|共用建模六条| MC
    DW -.->|判据写成可观察形态| CC
    DW -.->|拆 PRD 不归本技能| PS
    DP -.->|正文写作规范| CC
    DP -.->|给用户看的解释| PL
    CC -.->|断言真伪| AQ
    CC -.->|对外表达| PL

    SI -.->|判据实现| G1[("scripts/check.mjs（①–⑦）<br/>+ carrier-conventions 目录语义")]

    style DW fill:#bbdefb,color:#0d47a1
    style PA fill:#bbdefb,color:#0d47a1
    style PS fill:#bbdefb,color:#0d47a1
    style CC fill:#fff3e0,color:#e65100
    style AQ fill:#fff3e0,color:#e65100
    style PL fill:#fff3e0,color:#e65100
    style DP fill:#fff3e0,color:#e65100
    style SI fill:#f3e5f5,color:#7b1fa2
    style RE fill:#f3e5f5,color:#7b1fa2
    style RM fill:#c8e6c9,color:#1a5e20
    style MC fill:#c8e6c9,color:#1a5e20
    style SG fill:#bbdefb,color:#0d47a1
    style DR fill:#eceff1,color:#263238
```

实线 = 硬依赖或流程调用；虚线 = 规范引用或划界指向。

### 套系分组

| 套系 | 成员 | 共同点 | 入口 / 主流程 |
|---|---|---|---|
| 流程主干 | `dev-workflow`、`parliament`、`prd-to-specs`、`spec-testcase-gate`、`writing-prd` | 管「现在该做哪一步、这一步过没过」；议会只在指定插点出现 | `dev-workflow` 的五段主干；`writing-prd` 起草 PRD，`prd-to-specs` 在其后拆分；`spec-testcase-gate` 管 spec 送审前的配对 |
| 规则 | `rule-modeling`、`rule-eval`、`modeling-conventions` | 规则需求文档 → 模型 → 正文；再对规则/agent 做能力评测 | `modeling-conventions` 给共用建模自查，`rule-modeling` 写，`rule-eval` 评 |
| 载体写作底座 | `carrier-conventions`、`assertion-quality`、`plain-language`、`docs-placement` | 管文件/文字的「写对、说真、讲人话、放对位置」 | 无统一入口，按任务被其他技能引用 |
| 质检 | `skill-inspector` | 体检技能形态，不自动触发 | 独立触发 |
| 独立工具 | `dry-refactor-newadd` | 只审最近一次提交新增的重复代码，不进入上述套系 | 用户显式触发 |

### 依赖关系（源 → 目标）

| 源 | 目标 | 关系 | 证据 |
|---|---|---|---|
| `dev-workflow` | `parliament` | 流程调用：①、② 两处议会插点 | `skills/dev-workflow/SKILL.md:29-32` |
| `parliament` | `dev-workflow` | 收敛/升级规则互指 | `skills/parliament/SKILL.md:9`、`:20` |
| `prd-to-specs` | `parliament` | spec 定稿后送审 | `skills/prd-to-specs/SKILL.md:57` |
| `dev-workflow` | `prd-to-specs` | 划界：拆 PRD 归 prd-to-specs | `skills/dev-workflow/SKILL.md:3` |
| `dev-workflow` | `carrier-conventions` | 引用：判据写成可观察形态 | `skills/dev-workflow/SKILL.md:77` |
| `docs-placement` | `carrier-conventions` | 引用：技能资产目录的骨架判据 | `skills/docs-placement/SKILL.md:76` |
| `docs-placement` | `plain-language`、`carrier-conventions` | 划界：正文写法不归本技能 | `skills/docs-placement/SKILL.md:3` |
| `docs-placement` | `dev-workflow` | 引用：after 回扫判据 | `skills/docs-placement/SKILL.md:72` |
| `carrier-conventions` | `assertion-quality`、`plain-language` | 边界互斥表 | `skills/carrier-conventions/SKILL.md:8`、`:14-16` |
| `assertion-quality` | `carrier-conventions`、`plain-language` | 划界：格式/表达不归本技能 | `skills/assertion-quality/SKILL.md:3` |
| `plain-language` | `carrier-conventions`、`assertion-quality` | 划界：文件写法/断言真伪不归本技能 | `skills/plain-language/SKILL.md:3` |
| `skill-inspector` | 本技能 `scripts/check.mjs`（①–⑦）、`carrier-conventions` | 判据实现与目录语义 | `skills/skill-inspector/SKILL.md:14`、`:20` |
| `prd-to-specs` | `spec-testcase-gate` | 引用：testcase 命名与五条判据 | `skills/prd-to-specs/SKILL.md:53` |
| `parliament` | `spec-testcase-gate` | 引用：spec 送审判据 1–5 | `skills/parliament/references/submission-matrix.md:12` |
| `rule-modeling` | `modeling-conventions` | 引用：共用建模六条 | `skills/rule-modeling/SKILL.md:26` |
| `agent-modeling` | `modeling-conventions` | 引用：共用建模六条 | `skills/agent-modeling/SKILL.md:54` |
| `rule-modeling` | `tools/docgen/models/rules/` | 调用模型渲染与校验，不复制实现 | `skills/rule-modeling/SKILL.md:29` |
| `writing-prd` | `docs-placement` | 划界：目录与命名归 docs-placement | `skills/writing-prd/SKILL.md:54` |
| `writing-prd` | `prd-to-specs` | 划界：拆分归 prd-to-specs | `skills/writing-prd/SKILL.md:55` |

### 被共同调用的底座

| 底座 | 被谁引用 | 具体用法 | 证据 |
|---|---|---|---|
| `carrier-conventions` | `dev-workflow`、`docs-placement`、`assertion-quality`、`plain-language` | 判据可观察形态、技能目录骨架、文件写法边界 | `skills/dev-workflow/SKILL.md:77`、`skills/docs-placement/SKILL.md:76` |
| `modeling-conventions` | `rule-modeling`、`agent-modeling` | 建模共用六条（模型唯一源 / 语义落字段 / 不改引擎 / 同域一份模型 / 判例一正一反 / 改完跑三件） | `skills/rule-modeling/SKILL.md:26`、`skills/agent-modeling/SKILL.md:54` |
| `spec-testcase-gate` | `prd-to-specs`、`parliament` | testcase 命名 / 五条判据 / 送审配对 | `skills/prd-to-specs/SKILL.md:53`、`skills/parliament/references/submission-matrix.md:12` |
| `assertion-quality` | `carrier-conventions`、`plain-language` | 断言真伪与可复核性 | `skills/carrier-conventions/SKILL.md:14` |
| `plain-language` | `carrier-conventions`、`docs-placement` | 给用户看的解释怎么讲 | `skills/carrier-conventions/SKILL.md:16`、`skills/docs-placement/SKILL.md:3` |
| `dev-workflow` | `parliament`、`docs-placement` | 评审轮/升级口径、after 回扫 | `skills/parliament/SKILL.md:9`、`skills/docs-placement/SKILL.md:72` |

### 非技能依赖（读图时别误当技能）

| 依赖 | 类型 | 用途 | 位置 |
|---|---|---|---|
| `agents/*.md` 角色卡 | 生成物 | 议会角色、`senior-sdet` 写 testcase、`evidence-reader` 取证 | 由 `tools/docgen` 生成；见 `skills/parliament/SKILL.md:15`、`skills/prd-to-specs/SKILL.md:51` |
| `scripts/*.mjs`（技能内） | 脚本 | `skill-inspector` 检查 | 各技能 `scripts/` 目录 |
| `tools/docgen/**` | 工具链 | 角色卡生成、gate、baseline | 见 `skills/parliament/SKILL.md` 与 `dev-workflow` 的验证命令 |
| 平台沟通 / 执行模式 | 仓外全局机制 | 副作用动作前的确认纪律 | 由平台会话模式控制；本仓 `rules/` 不装该类规则 |
| `systematic-debugging` | 外部技能/流程 | 缺陷定位 | 在 SKILL.md 中以「走 X」形式划界 |
| `scs` | 外部 CLI | 判分与度量内核（`eval rule` / `eval agent` / `measure text`） | `skills/rule-eval/SKILL.md` |

### 维护本图

1. 新增/删除 `skills/<名>/` 时，同步改「套系分组」与「依赖关系」两表。
2. 新增跨技能引用时只写技能名、不写对方内部路径；口径见 `skills/carrier-conventions/references/skill-structure.md`。
3. 本图是说明性内容，不承担判据；关系断链时以各 `SKILL.md` 正文为准，并回头修本图。

### 1. `parliament` — 议会（多方评审）

- **什么时候用**：用户说「开议会」「议会评审」「评审团」「三方评审」，或要评审 PRD / spec / plan / rule / skill / agents / 描述性或记录型文档，找逻辑漏洞、矛盾、盲点（套件自己的架构文档与 spec 也用它评审）。
- **做什么**：议会评审：按项目类型 × 文档类型点将组队，评审团双清单提问、答辩方作答、侦探观察、审计闸门，3 轮答辩未决升级用户。评审中发现的盲区教训回流 KB（`<KB>/skills/parliament/ledger.md`）。
- **不做什么**：代码审查、写新文档（那是别的工具的事）。

### 2. `prd-to-specs` — PRD 拆分（PRD → Specs）

- **什么时候用**：已有定稿 PRD，要拆成可独立开发、可独立验收的 spec 与路线图（用户说「拆分PRD」「生成spec拆分方案」「规划spec路线图」）。
- **做什么**：提取四件套（验收锚点 / 硬约束 / 非目标 / 待定决策）→ 六规则切分（垂直切片、依赖 DAG、变更半径不重叠、风险前置、规模上限、验收锚定）→ **JIT 门**（路线图只写骨架，字段级设计推迟到 spec 开工）→ **双份真相禁令**（PRD 已定内容只引用不抄写）。
- **不做什么**：写实现计划、写代码、代码评审；不为路线图建任何新文件（README 索引、shared 文档默认都不建）。拆出的 spec 建议走 `parliament` 评审。

### 3. `dry-refactor-newadd` — 最近一次提交的冗余代码清理

- **什么时候用**：刚提交完一批改动，想清理掉**这次提交**新引入的"复制粘贴"重复，并看到一份改前改后对比的审计报告。**前提：工作区必须干净**（未提交的改动要先由你提交——提交既是对比基准的前提，也是出问题的回退点）。
- **做什么**：按提交数选模式——≥2 个提交时用 jscpd v5（本机已装 5.3.x）的 `--baseline-from-ref HEAD~1`，只报**本次提交新增**的重复（旧债不碰）；只有 1 个提交则全量扫描（无"改动前"可比）。然后按五种策略（抽函数 / 参数化 / 抽模块或常量 / 基类 / 模板）抽取合并 → 复测 + 跑项目自身测试 → 输出三块审计报告（改了什么 / 跳过了什么及原因 / 重复行数 X→Y 及占比，数字附取数命令）。
- **不做什么**：不做死代码检测（jscpd 的 `--dead-code` 是另一条线，本技能范围不含）；不清理基准里已有的历史重复；技能自身不做 git 写操作。

### 4. `skill-inspector` — 判据驱动的技能检察员

- **什么时候用**：用户说「体检 skills / 优化 skill / 检查技能」。
- **做什么**：按本技能 ①–⑦ 判据（实现 = `scs check skills`）给 `skills/` 里的技能评分、出报告、给处方、修复优化。
- **不做什么**：新建规则。

### 5. `dev-workflow` — 开发工作流主干（五段 + 两插点）

- **什么时候用**：任务要走「需求 → 技术设计 → 计划门 → 实现 → 质量 → 交付」这条主干，或需要判断现在该进哪一段、本段出口齐没齐；也用于需要长文取证（只交原文 + 行号）的场合。
- **做什么**：给出段表（每段的出口判据 / 谁签 / 是否有议会）、两个议会插点、三权总则与取证调度；每段开工前产出「已核清单」写进任务目录 `docs/devworkflows/<YYYYMMDDHHmmss>-<任务名>/gate-record.md`，缺清单不得进入下一段。强制约束见本技能 SKILL.md 的「义务边界」与 `references/gate-record-template.md` 的 R1–R9。
- **不做什么**：不做单点代码修改与缺陷定位（走 `systematic-debugging` 等专用技能）；不做议会内部流程（走 `parliament`）；不拆 PRD（走 `prd-to-specs`）。

### 6. `carrier-conventions` — 载体写作规范

- **什么时候用**：写 / 改 rule、skill、agent、references 的正文，或判断一段内容该进 rule、skill、references、脚本还是 git 历史；也用于把判据写成可观察形态、把「读 reference」接上产出闭环、摊技能目录骨架。
- **做什么**：四类该进 rule / 四类不该进、判别法两条、正文四层；判据可观察形态的六要素与豁免清单；reference 闭环写法；技能三档骨架与引用纪律；全局规则单一来源。
- **不做什么**：体检评分（走 `skill-inspector`）、起草新规则、断言真伪校验（走 `assertion-quality`）、给用户怎么讲（走 `plain-language`）。

### 7. `assertion-quality` — 断言质检（三轴手册）

- **什么时候用**：写下或复核会影响别人决策的断言（判断 / 结论 / 数据 / 方案），或要验别人的话站不站得住；签字、送审、对外交付前的材料自查。
- **做什么**：三轴（真实 / 合理 / 有效）定义与正交关系；材料 schema 六字段；四步证伪式审查程序；证书模式成本分层；判心 residual 四件登记与三闸门；出处锚强度分级与时序纪律。
- **不做什么**：改文件格式（走 `carrier-conventions`）、给用户怎么讲（走 `plain-language`）。

### 8. `plain-language` — 面向人的表达

- **什么时候用**：向用户输出解释、结论、方案、报告；用户说「说人话」「讲明白点」；自查一段给用户看的文字是不是只有自己看得懂。
- **做什么**：四条义务（不用行话内部编号 / 不省机理 / 落到具体例子 / 一句话一件事）+ 冲突裁决（简的是句子不是机理）+ 写完自查。
- **不做什么**：文件内部写法（走 `carrier-conventions`）、断言真伪校验（走 `assertion-quality`）。

### 9. `docs-placement` — 项目文档目录与命名

- **什么时候用**：新建 / 移动 / 命名 `docs/` 下的文档，或判断内容该进 `docs/prd`、`specs`、`plans`、`handoffs`、`after`、`research`、`devworkflows`、`.session`；也用于判断待办何时该搬走 / 删除。
- **做什么**：按生命周期状态分目录；目录表与命名规则；`.session/` 封闭清单与硬边界；待决只在 `docs/after/`；待办语义（不许 ✅ 档）；与 `dev-workflow` 的 after 回扫判据反向对齐。
- **不做什么**：写文档内容本身（走 `plain-language` / `carrier-conventions`）；rule 正文（走 `carrier-conventions`）；技能资产目录（走 `carrier-conventions`）。

### 10. `parliament-ledger` — 议会账本与产物模板

- **什么时候用**：议会评审要填问题卡、轮间核对单、交付审计表时；角色卡说「产出格式走 `parliament-ledger`」时。
- **做什么**：提供议会三张表的模板（问题卡含观察记录节；轮间核对单；交付审计表），并写明每张表的填写口径与缺项判据。
- **不做什么**：评审流程本身（走 `parliament`）；模板正文手改（三份都是生成物，改生成器数据后重新生成）。

### 11. `agent-modeling` — 需求文档 → 模型 → 卡面

- **什么时候用**：新增 agent，或修改现有 agent（职责 / 权限 / 产物 / 检查项）；输入是需求文档（新席）或现有卡面（存量席）。
- **做什么**：七阶流程（归位 → 拆解 → 定义 → 判据化 → 重写 → 验证 → 收口）；缺口四元组、四型断点、四态终止；单模型校验 + 单卡渲染；新增与修改都改模型后重新生成，正式卡面由 docgen 生成，不手写。
- **不做什么**：评审席卡质量（走 `parliament`）；起草规则（走 `rule-modeling`）；改渲染器实现（直接改 `tools/docgen/models/agents/`）。

### 12. `rule-modeling` — rule 需求文档 → 模型 → 正文

- **什么时候用**：新增规则或修改规则正文，且用户给的是需求文档（PRD / 问题单 / 口述记录），不是现成 rule 文件时。
- **做什么**：需求 → 判定树（`when` + `assert[]` 义务）→ 模型 JSON + testcase 正反例 → 预算自查（正文 100–500 字、单定义 ≤100 字）→ 生成 `rules/<id>.md` → 过 gate。
- **不做什么**：能力评测（走 `rule-eval`）；文档形态体检（走 `scs check rules`）；改 agent 卡（走 `agent-modeling`）；手写 `rules/*.md`。

### 13. `rule-eval` — rule 与 agent 的能力评测

- **什么时候用**：要给 rule 跑四维能力评测、给 agent 做行为回放，或复算「理解力 / 执行 / 语义可核 / 成本」时。
- **做什么**：生成用例与答案 → 派子代理回放 → 调 `scs eval rule` / `scs eval agent` 判分 → 按失败项分类出报告；阈值与用例由调用方提供。
- **不做什么**：文档形态体检（走 `skill-inspector`）；新建规则（走 `rule-modeling`）；判分逻辑不在本技能内自实现（走 `scs`）。

### 14. `modeling-conventions` — 建模共用约束

- **什么时候用**：建立或修改 rule / agent / skill 的模型（需求文档 → 模型 JSON → 渲染产物），需要按共用六条自查时。
- **做什么**：给出六条（模型唯一源 / 语义落字段 / 不改引擎 / 同域一份模型 / 判例一正一反 / 改完跑三件）与「写前三问」；读 `references/modeling.md` 后必须产出「句子 → 字段」对照与三条命令输出。
- **不做什么**：具体拆解流程（走 `agent-modeling` / `rule-modeling`）；正文写法（走 `carrier-conventions`）；能力评测（走 `rule-eval`）。

### 15. `spec-testcase-gate` — spec 与 testcase 绑定

- **什么时候用**：写或修改 spec、把 spec 送议会、或让 spec 进入 plan 之前。
- **做什么**：五条判据（文件存在 / 编写者独立 / 用例合格 / spec 外链 / 一起送审）+ 正反例、降级口径、例外与冲突裁决；读完须产出「五条判据已核清单」。
- **不做什么**：写 spec 内容（走 `prd-to-specs`）；议会评审流程（走 `parliament`）；质量与交付审计（走 `dev-workflow`）。

### 16. `writing-prd` — 按固定格式起草 PRD

- **什么时候用**：需要新建一份 PRD（需求文档），或用户说「写 PRD」「起草 PRD」「生成固定格式 PRD」「把这个需求落成 PRD」。
- **做什么**：按固定骨架建 `docs/prd/<YYYYMMDDHHmmss>-<英文短名>/index.md`；先填头部六栏与 §0 待裁表，再逐节填 §1 事实基线 至 §7 已裁结论与遗留，每节写完向用户确认；最后跑 `npm run doc:name` 与 `npm run check` 自检。
- **不做什么**：不拆 spec（走 `prd-to-specs`）、不判文档目录（走 `docs-placement`）、不做议会评审（走 `parliament`）、不建段①签字账（走 `dev-workflow`）、不代签「已定稿」。