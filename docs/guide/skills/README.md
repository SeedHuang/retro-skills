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
        PS["designing-testcase-first<br/>testcase → spec → plan"]
        SG["spec-testcase-gate<br/>spec 与 testcase 绑定"]
    end

    subgraph BASE["载体写作底座：被共同调用"]
        CC["carrier-conventions<br/>文件怎么写对"]
        AQ["assertion-quality<br/>断言站不站得住"]
        PL["plain-language<br/>给人怎么讲"]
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
    PS -.->|testcase 命名与六条判据| SG
    PA -.->|spec 送审判据| SG
    RM -.->|共用建模六条| MC
    DW -.->|判据写成可观察形态| CC
    DW -.->|拆 PRD 不归本技能| PS
    CC -.->|断言真伪| AQ
    CC -.->|对外表达| PL

    SI -.->|判据实现| G1[("scripts/check.mjs（①–⑦）<br/>+ carrier-conventions 目录语义")]

    style DW fill:#bbdefb,color:#0d47a1
    style PA fill:#bbdefb,color:#0d47a1
    style PS fill:#bbdefb,color:#0d47a1
    style CC fill:#fff3e0,color:#e65100
    style AQ fill:#fff3e0,color:#e65100
    style PL fill:#fff3e0,color:#e65100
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
| 流程主干 | `dev-workflow`、`parliament`、`designing-testcase-first`、`spec-testcase-gate`、`writing-prd` | 管「现在该做哪一步、这一步过没过」；议会只在指定插点出现 | `dev-workflow` 的五段主干；`writing-prd` 起草 PRD，`designing-testcase-first` 在其后做三档前置设计；`spec-testcase-gate` 管 spec 送审前的配对 |
| 规则 | `rule-modeling`、`rule-eval`、`modeling-conventions` | 规则需求文档 → 模型 → 正文；再对规则/agent 做能力评测 | `modeling-conventions` 给共用建模自查，`rule-modeling` 写，`rule-eval` 评 |
| 载体写作底座 | `carrier-conventions`、`assertion-quality`、`plain-language` | 管文件/文字的「写对、说真、讲人话」 | 无统一入口，按任务被其他技能引用 |
| 质检 | `skill-inspector`、`reviewing-check-usage` | 体检技能形态 / 审 check 使用点，不自动触发 | 独立触发 |
| 独立工具 | `dry-refactor-newadd` | 只审最近一次提交新增的重复代码，不进入上述套系 | 用户显式触发 |
| 研究 | `writing-research` | 调研 / 对比 / 查证，结论先行、证据可核、推断与未落地结论有标记 | 独立触发 |

### 依赖关系（源 → 目标）

| 源 | 目标 | 关系 | 证据 |
|---|---|---|---|
| `dev-workflow` | `parliament` | 流程调用：①、② 两处议会插点 | `skills/dev-workflow/SKILL.md:29-32` |
| `parliament` | `dev-workflow` | 收敛/升级规则互指 | `skills/parliament/SKILL.md:9`、`:20` |
| `designing-testcase-first` | `parliament` | spec + testcase 定稿后送审 | `skills/designing-testcase-first/SKILL.md:28` |
| `dev-workflow` | `designing-testcase-first` | 划界：拆 PRD 归 designing-testcase-first | `skills/dev-workflow/SKILL.md:3` |
| `dev-workflow` | `carrier-conventions` | 引用：判据写成可观察形态 | `skills/dev-workflow/SKILL.md:77` |
| `carrier-conventions` | `assertion-quality`、`plain-language` | 边界互斥表 | `skills/carrier-conventions/SKILL.md:8`、`:14-16` |
| `assertion-quality` | `carrier-conventions`、`plain-language` | 划界：格式/表达不归本技能 | `skills/assertion-quality/SKILL.md:3` |
| `plain-language` | `carrier-conventions`、`assertion-quality` | 划界：文件写法/断言真伪不归本技能 | `skills/plain-language/SKILL.md:3` |
| `skill-inspector` | 本技能 `scripts/check.mjs`（①–⑦）、`carrier-conventions` | 判据实现与目录语义 | `skills/skill-inspector/SKILL.md:14`、`:20` |
| `designing-testcase-first` | `spec-testcase-gate` | 引用：testcase 命名与六条判据 | `skills/designing-testcase-first/SKILL.md:29` |
| `parliament` | `spec-testcase-gate` | 引用：spec 送审判据 1–6 | `skills/parliament/references/submission-matrix.md:12` |
| `rule-modeling` | `modeling-conventions` | 引用：共用建模六条 | `skills/rule-modeling/SKILL.md:26` |
| `agent-modeling` | `modeling-conventions` | 引用：共用建模六条 | `skills/agent-modeling/SKILL.md:54` |
| `rule-modeling` | `tools/docgen/models/rules/` | 调用模型渲染与校验，不复制实现 | `skills/rule-modeling/SKILL.md:29` |
| `writing-prd` | `designing-testcase-first` | 划界：拆分归 designing-testcase-first | `skills/writing-prd/SKILL.md:58` |

> 原 `docs-placement` 技能已退役：文档放置判据现由 `scs doc`（命令组）与仓根 `doc-placement.json`（布局配置）承载，不再作为技能出现。

### 被共同调用的底座

| 底座 | 被谁引用 | 具体用法 | 证据 |
|---|---|---|---|
| `carrier-conventions` | `dev-workflow`、`assertion-quality`、`plain-language` | 判据可观察形态、技能目录骨架、文件写法边界 | `skills/dev-workflow/SKILL.md:77`、`skills/assertion-quality/SKILL.md:3` |
| `modeling-conventions` | `rule-modeling`、`agent-modeling` | 建模共用六条（模型唯一源 / 语义落字段 / 不改引擎 / 同域一份模型 / 判例一正一反 / 改完跑三件） | `skills/rule-modeling/SKILL.md:26`、`skills/agent-modeling/SKILL.md:54` |
| `spec-testcase-gate` | `designing-testcase-first`、`parliament` | testcase 命名 / 六条判据 / 送审配对 | `skills/designing-testcase-first/SKILL.md:29`、`skills/parliament/references/submission-matrix.md:12` |
| `assertion-quality` | `carrier-conventions`、`plain-language` | 断言真伪与可复核性 | `skills/carrier-conventions/SKILL.md:14` |
| `plain-language` | `carrier-conventions` | 给用户看的解释怎么讲 | `skills/carrier-conventions/SKILL.md:16` |
| `dev-workflow` | `parliament` | 评审轮/升级口径、after 回扫 | `skills/parliament/SKILL.md:9` |

### 非技能依赖（读图时别误当技能）

| 依赖 | 类型 | 用途 | 位置 |
|---|---|---|---|
| `agents/*.md` 角色卡 | 生成物 | 议会角色、`senior-sdet` 写 testcase、`evidence-reader` 取证 | 由 `tools/docgen` 生成；见 `skills/parliament/SKILL.md:15`、`skills/designing-testcase-first/SKILL.md:26` |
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

### 2. `designing-testcase-first` — 先写 testcase 的三档前置设计

- **什么时候用**：已有一个定稿 PRD，要落成「testcase → spec → plan」的前置设计；用户说「按测试左移做设计」「先写 testcase 再写 spec」「走三档设计流程」。
- **做什么**：先按三档（全量 N=3 / 标准 N=2 / 轻量 N=1）定级，把档位与 N 写进 testcase 与 spec 头部；testcase 由 `senior-sdet` 独立编写，spec 追加 R → testcase 承接表与技术方案；每档按放行判据核对，P0 退回重做、P1/P2 原地补丁（同一文件，不建 `-v2`）。
- **不做什么**：只写 PRD（走 `writing-prd`）；只写 spec / plan（走 superpowers 的 `brainstorming` / `writing-plans`）；议会评审（走 `parliament`）；代码实现。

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
- **不做什么**：不做单点代码修改与缺陷定位（走 `systematic-debugging` 等专用技能）；不做议会内部流程（走 `parliament`）；不拆 PRD（走 `designing-testcase-first`）。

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

### 9. `parliament-ledger` — 议会账本与产物模板

- **什么时候用**：议会评审要填问题卡、轮间核对单、交付审计表时；角色卡说「产出格式走 `parliament-ledger`」时。
- **做什么**：提供议会三张表的模板（问题卡含观察记录节；轮间核对单；交付审计表），并写明每张表的填写口径与缺项判据。
- **不做什么**：评审流程本身（走 `parliament`）；模板正文手改（三份都是生成物，改生成器数据后重新生成）。

### 10. `agent-modeling` — 需求文档 → 模型 → 卡面

- **什么时候用**：新增 agent，或修改现有 agent（职责 / 权限 / 产物 / 检查项）；输入是需求文档（新席）或现有卡面（存量席）。
- **做什么**：七阶流程（归位 → 拆解 → 定义 → 判据化 → 重写 → 验证 → 收口）；缺口四元组、四型断点、四态终止；单模型校验 + 单卡渲染；新增与修改都改模型后重新生成，正式卡面由 docgen 生成，不手写。
- **不做什么**：评审席卡质量（走 `parliament`）；起草规则（走 `rule-modeling`）；改渲染器实现（直接改 `tools/docgen/models/agents/`）。

### 11. `rule-modeling` — rule 需求文档 → 模型 → 正文

- **什么时候用**：新增规则或修改规则正文，且用户给的是需求文档（PRD / 问题单 / 口述记录），不是现成 rule 文件时。
- **做什么**：需求 → 判定树（`when` + `assert[]` 义务）→ 模型 JSON + testcase 正反例 → 预算自查（正文 100–500 字、单定义 ≤100 字）→ 生成 `rules/<id>.md` → 过 gate。
- **不做什么**：能力评测（走 `rule-eval`）；文档形态体检（走 `scs check rules`）；改 agent 卡（走 `agent-modeling`）；手写 `rules/*.md`。

### 12. `rule-eval` — rule 与 agent 的能力评测

- **什么时候用**：要给 rule 跑四维能力评测、给 agent 做行为回放，或复算「理解力 / 执行 / 语义可核 / 成本」时。
- **做什么**：生成用例与答案 → 派子代理回放 → 调 `scs eval rule` / `scs eval agent` 判分 → 按失败项分类出报告；阈值与用例由调用方提供。
- **不做什么**：文档形态体检（走 `skill-inspector`）；新建规则（走 `rule-modeling`）；判分逻辑不在本技能内自实现（走 `scs`）。

### 13. `modeling-conventions` — 建模共用约束

- **什么时候用**：建立或修改 rule / agent / skill 的模型（需求文档 → 模型 JSON → 渲染产物），需要按共用六条自查时。
- **做什么**：给出六条（模型唯一源 / 语义落字段 / 不改引擎 / 同域一份模型 / 判例一正一反 / 改完跑三件）与「写前三问」；读 `references/modeling.md` 后必须产出「句子 → 字段」对照与三条命令输出。
- **不做什么**：具体拆解流程（走 `agent-modeling` / `rule-modeling`）；正文写法（走 `carrier-conventions`）；能力评测（走 `rule-eval`）。

### 14. `spec-testcase-gate` — spec 与 testcase 绑定

- **什么时候用**：写或修改 spec、把 spec 送议会、或让 spec 进入 plan 之前。
- **做什么**：六条判据（文件存在 / 编写者独立 / 用例合格 / spec 外链 / 一起送审 / 覆盖闭合机械门）+ 正反例、降级口径、例外与冲突裁决；读完须产出「六条判据已核清单」。
- **不做什么**：写 spec 内容（走 `designing-testcase-first`）；议会评审流程（走 `parliament`）；质量与交付审计（走 `dev-workflow`）。

### 15. `writing-prd` — 按固定格式起草 PRD

- **什么时候用**：需要新建一份 PRD（需求文档），或用户说「写 PRD」「起草 PRD」「生成固定格式 PRD」「把这个需求落成 PRD」。
- **做什么**：按固定骨架建 `docs/prd/<YYYYMMDDHHmmss>-<英文短名>/index.md`；先填头部六栏与 §0 待裁表，再逐节填 §1 事实基线 至 §7 已裁结论与遗留，每节写完向用户确认；最后跑 `npm run doc:name` 与 `npm run check` 自检。
- **不做什么**：不拆 spec（走 `designing-testcase-first`）、不判文档目录（走 `scs doc`）、不做议会评审（走 `parliament`）、不建段①签字账（走 `dev-workflow`）、不代签「已定稿」。

### 16. `writing-research` — 调研 / 对比 / 查证

- **什么时候用**：要调研 / 对比 / 查证一个课题并产出研究结论；用户说「调研」「研究一下」「对比方案」「查一下这个课题」「做个技术选型」。
- **做什么**：按模板产出研究稿——头部八栏（数字取数命令 / 查无记录两栏可写「不适用（…）」）+ §1 结论先行 + §2 问题与背景 + §3 证据与对比 + §4 方案与取舍 + §5 未决与假设 + 附录 A 证据账；每条事实带 `path:line` 或命令 + 输出首行，推断标「推断」，未落地结论标「未落地」。
- **不做什么**：写 PRD（走 `writing-prd`）；写 spec / plan（走 superpowers 的 `brainstorming` / `writing-plans`）；session 交接（走 superpowers 的 `writing-session-handoff`）。

### 17. `probing-with-mvp` — 预演能力

- **什么时候用**：结论要定稿 / 合并 / 首次被引用 / 对外交付，且其中有「无」项（成立条件没有数）时。
- **做什么**：一秒自检（承诺点 / 有「无」项且为假会翻转 / 影响为空）+ 四步（拆条件 → 填清单 → 过两闸 → 留痕或出报告），配六列条件清单、三路来源、五查、四问、四态外置与报告八块；场景维度见 `references/scenarios.md`。
- **不做什么**：普通编码、改错字、补链接、聊天讨论（承诺点之外不扫描）；不写 PRD / spec / plan，不做议会评审。

### 18. `reviewing-check-usage` — 审 check 使用点

- **什么时候用**：本次新增或改动了 `npm run check` 类使用点，要在提交 / 送审 / 交付前核一遍命令是否存在、档位是否落在映射区间、节点与出处是否齐、凭证能否复算。
- **做什么**：按 C1–C9 九条判据审使用点（必要性 / 档位合理 / 删降档 / 节点 / 可执行 / 可判 / 取证 / 去重 / 禁令 / 凭证可复算），取证与复算走凭证，输出「审核 P0 / P1 / P2 + 核对不一致 + 放行与否」汇总行。
- **不做什么**：替用户跑检查、写 check 命令本身、判规则与技能形态（那是别的技能的事）。
