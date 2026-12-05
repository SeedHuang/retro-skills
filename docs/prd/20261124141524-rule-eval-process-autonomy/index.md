# PRD：rule-eval 评测流程自治化（零跨轮参考 + 模型核对门 + 并行纪律 + 打点纪律）

> 状态：待评审｜创建：2026-11-24｜修订：评审补充（2026-11-24，会话级编排把全量评测压到 <10 min / ≤50 积分；补预算/时长门、sessionId 机检、计时键模型/轮次维度；**并发上限 4 已由用户拍板**）
> 触发：用户复盘 2026-11-24 评测轮（GLM-5.3-Flash，报告目录 `20261124125847-evidence-before-conclusion-four-dim`），指出流程缺陷并要求固化最佳流程

## 1 背景：本轮暴露的六个问题

| # | 问题 | 证据 |
|---|---|---|
| P-A | **模型切换未检出**：用户切到 GLM-5.3-Flash 开新 session，编排方按状态探针 next 机械重生成 DeepSeek 旧报告并当作本轮结论，未做「当前模型 vs 数据模型」对账 | 对话记录；[rule-eval-status.mjs](file:///d:/Seed/retro-skills/scripts/rule-eval-status.mjs) 无当前模型核对输出 |
| P-B | **跨轮参考**：编排中读上一轮 manifest 的 stability 块当输入 schema 样例；轮间应零依赖 | schema 单一来源是判分器代码 [rule-exec.mjs judgeTask](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs)（`[{variant, verdict}]`）；技能文档未给形态（文档缺口） |
| P-C | **实际耗时长且编排低效**：GLM 轮 54.1 min 是真实消耗；同样工作量 DeepSeek 轮 7.5 min。差距来自编排方式（见 §2 对比），另有次生口径问题：批量预打点使排队等待被记到单个 run 头上（GLM 9 份 run duration 627–867s，executedAt 聚在 05:24:44 / 05:28:44 两批、批内相差 <1s，见 `execution/runs/GLM-5.3-Flash/*.json`） | 两轮 run.json + runs/*.json；GLM 报告 §5.1 复述段 107.8 min > 整轮 54.1 min（打点重叠自证） |
| P-D | **已收尾轮无机器重开路径**：`initRun` 对 finishedAt 轮幂等返回（[rule-report.mjs#L924-L928](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L924-L928)），换模型补测只能手工改指针 | `execution/deviations.json` 已记 `manual-reopen` |
| P-E | **时间/积分无预算门**：PRD 预期 20–30 min，未设积分上限；历史 39 次调用轮实测 12.1 min / 49 积分（[script-first PRD:7](file:///d:/Seed/retro-skills/docs/prd/20261121130746-rule-eval-script-first/index.md#L7)），说明 20–30 min 不是下限 | 历史报告与账单侧记录；本仓无预算字段 |
| P-F | **计时键缺模型/轮次维度**：`T01-E1.json` 的 `previous=04:03:03Z`（DeepSeek 轮）被 `startedAt=05:14:16Z`（GLM 轮）覆盖，`batch-1.json` 的 `previous=03:59:01Z` 被 `04:59:11Z` 覆盖 | 见本轮 `execution/timing`、`understanding/timing`；报告生成于 12:43，GLM 轮目录创建于 12:52，之后不可复现 |

## 2 两轮流程对比（固化最佳流程的依据）

| 环节 | DeepSeek 轮（7.5 min，快） | GLM 轮（54.1 min，慢） | 最佳流程（固化） |
|---|---|---|---|
| 并发 | 平台并发上限同样存在；执行 run 分 3 波记录（executedAt 04:03:43 / 04:04:40 / 04:04:58），波内并行 | 第一批超发 9 个、4 个被平台拒（`limit: 5`）返工；此后按 5 并发分批 | **自设上限 4 并行**（平台硬顶 5，留 1 余量；连续被拒降 3），禁止超发 |
| 打点与落账 | 每份 run duration 40–66s，打点紧贴派发、落账紧贴返回 | 9 份 exec-prompt 一次性预打点 → 分批落账，duration 变成排队等待 | 逐槽流水线：打点 → 派发 → 返回即落账 → 补位 |
| 复述 | 27 份复述段仅 80s——物理上不可能 27 次独立调用，实为少量调用合并多份复述 | 27 个独立子代理，分 6 批 | **9 个复述会话（3×3 拉丁方）**：每会话复述 3 条不同 run；同 run 的 R1/R2/R3 仍来自 3 个不同会话；不复用执行者上下文 |
| 返工 | 仅 1 次拒收 | 格式拒收剥离、3 个复述方 where 重派、`--finish` 缺参重试、attribution JSON 编码三次失败 | 派发文本前置格式红线（禁额外 key、where 只写字段名），减少轮内返工 |
| 真实预期 | — | — | **4 并发：7.5–11 min（中位约 9）；降 3 并发：8.5–13 min**；积分目标 ≤50（历史 39 次调用 = 49 积分）。7.5 min 仍不作目标（其复述/理解段为批量编排，口径不同） |

## 3 目标

- G1：流程自洽——每步只依赖「单一来源清单」（§4），轮间零依赖。
- G2：模型切换在开工前被机器门拦住。
- G3：并行受控——并发 ≤4（连续被拒降 3）、零超发，作为硬纪律写入流程。
- G4：时长可信——打点紧贴单个 agent 派发、落账紧贴返回；分段时长不得「段 > 轮」。
- G5：已收尾轮重开有机器合法路径。
- G6：整轮 <10 min——4 并发（平台硬顶 5，留 1 余量），降 3 时报告必须标 10–13 min，不得谎报。
- G7：整轮积分 ≤50——开轮登记预算，收尾前超限拒绝 `--finish`。
- G8：独立性可审计——同题/同 run 的三份判断必须有三个互异的 `sessionId`，缺字段 = 未证明。

非目标：不改判分口径与五项执行度定义；不新增跨模型审计机制。

## 4 评测流程总图

```mermaid
flowchart TD
    A["触发: 用户点名 rule-eval rule-id"] --> B["G0 模型核对门: 当前模型 M vs 探针 models"]
    B -->|"M 无完整数据"| C["定性: 新模型轮"]
    B -->|"M 完整且轮已收尾"| Z1{"询问用户: 是否重跑该模型完整四维?"}
    Z1 -->|"拒绝"| Z1a["重生成 M 的报告 → 结束"]
    Z1 -->|"同意"| Z1b{"正文 hash 或生成器指纹变?"}
    Z1b -->|"变"| Z1c["--if-rule-changed 清理（预演→确认）→ rules:apply 重建题面 → 重签答案键"]
    Z1b -->|"没变"| Z1d["可选: rule-clean --model M 清旧账（防旧 attempt 污染一次通过门）"]
    Z1c --> D
    Z1d --> D
    B -->|"M 完整且轮未收尾"| Z2["只补 M 缺失项"]
    B -->|"authored / locked / unknown"| Z3["按探针 next, 不自行猜"]
    C --> D{"G1 开工门"}
    D -->|"无指针 / 已放弃"| E["--init --model M"]
    D -->|"已收尾 + 补测"| E2["--reopen 修后可用; 修前手工重开 + 偏差账"]
    D -->|"有未完成轮"| E3["继续本轮, 不重复 init"]
    E --> SG1
    E2 --> SG1
    E3 --> SG1
    subgraph SG1 ["理解度阶段"]
      F["G2 题库门: check 自检 + 答案键签署（signer 非 author + 效度四项 + grounding 可解析）"] --> F0{"键签齐?"}
      F0 -->|"否"| F0a["先签键, 不得 author 自签; 无签署 = 未评测"]
      F0a --> F1
      F0 -->|"是"| F1["prompt 渲染题面 + 打批次点"]
      F1 --> F2["3 会话 × 16 题 → 48 份随到随 record；sessionId 落盘"]
      F2 --> F3{"judge 16 题（零追问 gate pass 才可写 pass）"}
      F3 -->|"有 fail"| F4["定点重录: prompt 重打点 → 同题 ≤3 份, 超判 failed"]
      F4 --> F3
    end
    F3 -->|"全 pass"| G{"tasks 校验 ok?"}
    G -->|"否"| G0a["修 tasks.json → 重校"]
    G0a --> G
    G -->|"ok"| H["执行度 4 并发流水线: 逐 task-executor 打点 → 派发 → 返回即 record"]
    H --> I{"record 结果"}
    I -->|"要素层拒 / 缺指纹（不计 attempt）"| I1["按拒因修 elements → 重交; 编排偏差落账"]
    I -->|"缺/非法开始时间（exit 2）"| I3["回 exec-prompt 重打点重派; 禁 --duration-ms 硬填"]
    I3 --> H
    I -->|"precheck 拒（计 attempt）"| I2["修正重交; attempt≥3 或重交 → 一次通过门不过"]
    I -->|"accepted"| J["复述 9 会话（3×3 拉丁方），每会话 3 条不同 run: slim 打点 → 派发 → 返回即落账"]
    J --> J1{"checklist 生成成功?"}
    J1 -->|"失败"| J2["回退 full 输入 → replay-slim.json 记 fallback → 报告观察项"]
    J1 -->|"成功"| J3{"复述一致性"}
    J2 --> J3
    J3 -->|"与脚本判定不一致"| K1["重打点 → 重派该复述方（上限待裁决 Q8; 偏差账留痕）"]
    K1 --> J3
    J3 -->|"3/3 落账"| L["稳定性: 逐 variant 打点 → 派发 → 返回即机检 wrap-answer"]
    L --> M{"verdict 3 变体互异且全 pass?"}
    M -->|"有 fail 或 3 变体重复"| M1["judge 必带 attribution; 消融验证 rerunVerdict"]
    M -->|"全 pass"| M2["judge 不带 attribution"]
    M1 --> N{"G3 收尾门: 理解度 + 执行度判定齐?"}
    M2 --> N
    N -->|"不齐"| F3
    N -->|"齐"| O{"--finish --model M"}
    O -->|"正文/指纹已变"| O1["--abandon → --init 重签答案键重跑"]
    O -->|"报告生成失败"| O2["本轮保持未收尾 → 修复后重试 finish"]
    O -->|"成功"| P["报告 §1-§5 脚本生成（缺任一段时长 → INCOMPLETE, 不得 PASS）; AI 只补 §6"]
    P --> P1["其他完整模型报告补生成（generateReports 同目录）"]
    P --> P2["预算/时长门: 积分 ≤50 且整轮 <10 min（4 并发）；超限 → BUDGET_EXCEEDED / SLOW，不得 PASS"]
    P2 --> Q{"整体判定: 理解度 100% ＋ 执行度 100% ＋ 一次通过门 ＋ 语义可核 ＋ 事实为真 ＋ token 阈值内 ＋ 时长完整 ＋ 预算内"}
    Q --> R[("PASS / FAIL / INCOMPLETE 以脚本退出码与报告顶部状态为准")]
```

### 4.1 状态转移表（按仓库决策 D10 以表为准，上图为其配套视图）

| 当前态 | 事件 | 动作 | 次态 |
|---|---|---|---|
| 无指针 | G0 判定 = 新模型轮 | `--init --model M` | 开工 |
| 已收尾 | G0 判定 = 新模型轮 / 补测 | `--reopen`（R1 修后）；修前手工重开 + 偏差账 | 开工 |
| 已收尾，M 数据完整 | 用户拒绝重跑 | 重生成 M 的报告，结束 | 已收尾 |
| 已收尾，M 数据完整 | 用户同意重跑 + 正文 hash / 生成器指纹变（R5） | `--if-rule-changed` 预演确认清理 → `rules:apply` 重建投影/矩阵/题面/基线 → 重签答案键 → 开新轮 | 开工 |
| 已收尾，M 数据完整 | 用户同意重跑 + hash 没变 | （可选）`rule-clean --model M` 清该模型旧账 → 开新轮 | 开工 |
| 活动轮 | 题库未签齐（E_KEY_SIGN 未清零 / 效度四项缺 / grounding 缺） | 先签键（signer 非 author＋效度四项＋锚可解析）；**无签署 = 未评测**，不得开跑 | 活动轮 |
| 活动轮 | 理解度 48 record + 16 judge 全 pass | 进执行度 | 活动轮 |
| 活动轮 | 理解度有 fail | prompt 重打点 → 定点重录（同题 ≤3 份，超判 failed） | 活动轮 |
| 活动轮 | record 缺/非法开始时间（exit 2） | 回对应派发命令（exec-prompt / replay-input / stability-prompt）重打点重派；**禁 --duration-ms 硬填**；偏差落账 | 活动轮 |
| 活动轮 | record 缺 format-spec-sha / 指纹不匹配 | 重新 exec-prompt 原样复制指纹行；记编排偏差，**不计 attempt** | 活动轮 |
| 活动轮 | record 要素层拒（缺必填 / 互斥 / claim 不在锚或引文 / 盘符） | 修 elements 重交；**不计 attempt 不落账** | 活动轮 |
| 活动轮 | record precheck 拒（机器项 / 事实为真 / 缺 note） | 修正重交；**落账计 attempt** | 活动轮 |
| 活动轮 | slim checklist 生成失败 | 复述输入回退 full；replay-slim.json 记 fallback（进报告观察项） | 活动轮 |
| 活动轮 | 复述与脚本判定不一致（exit 1） | 该 (run, replayer) 重打点重派（重派上限待裁决 Q8，偏差账留痕） | 活动轮 |
| 活动轮 | 稳定性 verdict 含 fail，或 3 变体原样重复 | judge 必带 attribution（消融验证 rerunVerdict）；原样重复判「只测确定性」fail | 活动轮 |
| 活动轮 | judge 时 manifest 版本 ≠ tasks 版本 | judge 拒绝写判定；显式 `--adopt-version` 才对齐并留痕 | 活动轮 |
| 活动轮 | 9 record + 27 复述 + 9 稳定性 + 3 judge 齐 | `--finish --model M` | 已收尾 |
| 活动轮 | --finish 时报告生成失败 | 本轮保持未收尾（finishedAt 不落），修复后重试 finish | 活动轮 |
| 活动轮 | 规则正文 hash 变 | `--abandon` → `--init` → 重签答案键重跑 | 开工 |
| 活动轮 | 同题 / 同 run 的 `sessionId` 重复 | 拒收该份并记偏差；不得计入独立样本 | 活动轮 |
| 活动轮 | 积分累计 ≥50 | 拒绝 `--finish`；报告 `BUDGET_EXCEEDED`；先砍非样本开销（重复判定 / 冗余输入），不得砍样本 | 活动轮 |
| 活动轮 | 计时键缺 `modelId`/`roundId` 或跨轮冲突 | 按 R8 隔离/迁移；未解决 → 报告 INCOMPLETE | 活动轮 |
| 报告 | 任一分段缺实测时长 | 顶部状态 INCOMPLETE，**不得 PASS** | 已收尾 |
| 已收尾 | 仅需重看结论 | `rule-report --rule <id>` 重生成（R1 修后指向原目录） | 已收尾 |

## 5 并行纪律（G3：硬约束，本轮新增）

1. **并发上限 = 4**：同一时刻在飞的 agent 不得超过 4（平台硬顶实测 5，留 1 个余量；2026-11-24 用户已拍板）。连续 2 次被平台拒 → 自动降为 3，并在报告标「3 并发，预期 10–13 min」。3 是降级底线，不是默认目标；<10 min 依赖 4 并发。
2. **禁止超发**：一次申请的 agent 数 ≤ 当前空闲槽位。本轮第一批申请 9 个、4 个被拒即是反例。
3. **4 槽流水线（DAG 调度）**：理解度、执行度、稳定性三者互不依赖，可同时占槽；复述依赖单个 run `accepted`，完成即入队，与其余执行并行。槽位空闲立即补位，不攒批、不批量预打点。
4. **会话级独立性**：约束的是「同一对象的三份判断来自三个会话」，不是「每个作答项一个会话」。同题 3 份、同 run 3 份复述必须来自 3 个不同会话；一个会话可连续答 16 题、可复述 3 条不同 run、可处理 3 个任务的同一变体。禁止同一会话产出同一对象的两份判断。
5. **sessionId 落盘**：发号器 spawn 时生成，写入 run / replay JSON；报告机检同对象三份互异；缺字段 = 独立性未证明。
6. **计时键带维度**：`modelId` / `roundId` 进计时键，禁止不同轮互相覆盖。

### 5.1 会话规模（评审补充）

| 角色 | 会话数 | 每会话内容 | 独立性约束 |
|---|---|---|---|
| 理解度 | 3 | 16 题 | 同题 3 份必须来自 3 个会话 |
| 执行度 | 9 | 1 个 task-executor | 同任务 3 执行者必须 3 个会话；不跨任务复用 |
| 复述 | 9 | 3 条不同 run（3×3 拉丁方） | 同 run 的 3 份必须 3 个会话；每会话最多 3 条不同 run |
| 稳定性 | 3 | 3 个任务的同一变体 | 同任务 3 变体必须 3 个会话 |

合计 **24 次调用**，覆盖 93 个作答项（48 + 9 + 27 + 9）；对照历史 39 次调用轮 12.1 min / 49 积分。

### 5.2 时间与积分预算（评审补充）

- 调度：理解度 / 执行度 / 稳定性并行；复述按 run 完成即入队；4 槽信号量持续满载。
- 时间估算：4 并发 **7.5–11 min（中位约 9）**；降 3 并发 **8.5–13 min**。锚点：执行 run p50 = 48194ms（[本轮报告:17](file:///d:/Seed/retro-skills/docs/reports/evaluation/rule/20261124115853-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md#L17)）；其余项按保守单条时长估算，落地后以 `run.json.durationMs` 实测替换。
- Token 估算：约 36k 输入 + 12k 输出。削减手段：规则只读一次/会话、格式说明只发一次/会话、复述只用 slim 清单、输出只要要素行、报告不重跑判分。
- 预算门：`--budget 50`（默认）；累计 ≥45 告警，≥50 拒绝 `--finish`，报告标 `BUDGET_EXCEEDED`。仓内无实时账单时按 `tokenEstimate` ÷ 历史费率（≈1.26 积分/调用）估算，并标「估算」。

### 5.3 不降质的证明点（评审补充）

1. 同 run 三份复述跨会话、跨波次；每会话最多 3 条不同 run，交叉污染小于「一会话 9 条」。
2. 执行者严格 9 会话，不跨任务复用。
3. 稳定性按变体分会话，同任务三变体不同会话。
4. 机检（`wrap-answer` / `judgeTask` / 一次通过门）不变；提速只改调度，不改判据。

### 5.4 4 并发调度策略（用户已拍板，评审补充）

**5.4.1 作业清单与依赖**

| 作业 | 数量 | 预计单会话时长 | 依赖 | 说明 |
|---|---|---|---|---|
| U 理解度 | 3 | 2.5–3.5 min | 无（G2 题库门通过即可） | 每会话 16 题 |
| E 执行度 | 9 | 50–90 s（p50 48 s） | 无 | 每会话 1 个 task-executor，不跨任务复用 |
| T 稳定性 | 3 | 60–90 s | 无 | 每会话处理 3 个任务的同一变体 |
| P 复述 | 9 | 30–45 s | 该会话分配的 3 条 run 均 `accepted` | 3×3 拉丁方；同 run 三份来自 3 个会话 |

调度器只有一个，所有 spawn 必须经它发号；脚本判定与报告不占槽位。

**5.4.2 算法（4 槽信号量 + 依赖就绪 + LPT）**

1. 就绪队列初始为 U1–U3、E1–E9、T1–T3；P1–P9 初始不在队列。
2. 取队首派发，**同一时刻在飞 ≤4**；每派发一个就 `inFlight += 1`，并生成 `sessionId` 写入该会话的 run/replay。
3. 任一会话返回：先落账（record / replay / judge），再 `inFlight -= 1`，立即从就绪队列补位；**不攒批、不按波次等齐**。
4. 就绪队列排序规则：**预计时长从长到短（LPT）**；同长时优先级 `U > E > T > P`。这样长作业先占槽，短作业填尾，减少收尾空转。
5. 每有 run `accepted`，检查所有 P 作业的依赖；依赖齐的 P 立即入队，参与同一排序。
6. 全部作业落账且判定齐 → `--finish`；任一槽位空闲而队列非空，视为调度缺陷，记偏差。

**5.4.3 示例时间线（估算，durations 取上表中位）**

| 时间段 | 槽 1 | 槽 2 | 槽 3 | 槽 4 |
|---|---|---|---|---|
| 0–3 min | U1 | U2 | U3 | T1（0–1.2）→ E1（1.2–2.2）→ E2（2.2–3.2） |
| 3–5 | E3（3–4）→ E7（4–5） | E4 → E8 | E5 → E9 | E2 至 3.2 → E6（3.2–4.2）→ T2（4.2–5.4） |
| 5–6.8 | P1（5–5.6）→ P4（5.6–6.2）→ P7（6.2–6.8） | P2 → P5 → P8 | P3 → P6 → P9 | T2 至 5.4 → T3（5.4–6.6） |

估算整轮 6.8–7.5 min，加脚本判定/报告 1–1.5 min，落在 8–9 min；留 1–2 min 给返工与平台抖动。若平台限流降为 3 槽，同一清单的最短完工时间上界按 `总槽位分钟 ÷ 3` 估算（约 9.2 min + 脚本，即 10–13 min），报告必须如实标注。

**5.4.4 失败、超时与降级**

- **平台拒绝**：该会话不占槽；按 2 s → 4 s → 8 s 退避重试；连续 2 次被拒 → 全局降为 3 槽并重排剩余队列，偏差账记 `concurrency-downgraded`。
- **单会话超时**：U 4 min / E 2 min / P 1.5 min / T 2 min；超时即终止并重派一次（计入预算），仍失败则该对象记 `timeout`，不得用其他会话的结果补齐。
- **重试上限**：同一对象最多重派 1 次；超过按失败处理并进报告，不得「重试到通过」。
- **预算联动**：每次重派前检查已用积分；预计超 50 则停止重派，按当前结果收尾并标 `BUDGET_EXCEEDED`。

**5.4.5 打点与分段口径（修正）**

- 会话获得槽位时写 `startedAt`，返回落账时写 `endedAt`；**分段时长 = 该角色所有会话区间的并集**，不是「首个打点 → 收尾」。
- 各段允许重叠（U/E/T 并行）；报告同时给出「整轮墙钟」与「各角色槽位分钟」，不得把槽位分钟相加冒充整轮。
- 计时键带 `modelId` / `roundId`（R8）；同一规则连续两轮不会互相覆盖。

## 6 单一来源清单（G1：零跨轮参考）

| 步骤 | 允许的来源 | 禁止 |
|---|---|---|
| G0 模型核对 | 系统提示当前模型名；探针输出 | 读旧轮报告 / manifest 内容 |
| 开工 | `rule-report.mjs` init/finish/reopen 语义（代码） | — |
| 理解度 | `questions.json` 题面字段；`prompt` 渲染件 | answer/grounding/rationale 不给答题者 |
| 执行度 | `tasks.json`；`exec-prompt` 渲染件；规则正文 | 历史轮 submissions/runs |
| 复述 | `replay-input` 渲染件 | 执行者自证 |
| 稳定性 | `stability-prompt` 渲染件；schema 只看 `judgeTask` 代码 | 其他轮 manifest 当样例 |
| 判定 | 本轮 runs / replays / submissions / manifest | 其他轮任何产物 |
| 独立性 | 同对象三份的 `sessionId` | 同一会话产出同对象两份判断 |
| 预算 | `--budget` 登记值 + 账单/用量 | 事后估算冒充账单 |
| 报告 | 本轮 manifest + 脚本数据段 | 手抄数字 |

唯一合法跨轮读：G0 探针的模型清单（仅判断「当前模型是否已有数据」）。

## 7 门与判据汇总

- **G0 模型核对门**：开工前比对当前模型名与探针 models；不完整 → 新模型轮走 `--init`，禁止重生成旧模型报告当结论。
- **G0.5 询问义务**：当前模型数据完整且轮已收尾时，**必须询问用户是否重跑该模型完整四维评估**；用户拒绝才允许重生成报告结束，未询问不得自行结束（编排方不得以「有数据」为由跳过提问）。
- **重跑前清理决策**（同意重跑时按此分流，见 [rules-apply.mjs](file:///d:/Seed/retro-skills/scripts/rules-apply.mjs) / [rule-clean.mjs](file:///d:/Seed/retro-skills/scripts/rule-clean.mjs)）：

| 重跑原因 | rules:apply | rule-clean | 理由 |
|---|---|---|---|
| 规则正文变了（hash 变） | **必须** | **必须** `--if-rule-changed`（预演 → `--yes`） | 正文变 → 投影/矩阵/题面/基线全要重建，旧答案键作废，旧产物全清 |
| **生成逻辑变了**（builders / 矩阵计算 / 题面渲染 / baseline 口径任一改动；R5 指纹不一致） | **必须** | **必须**（指纹机制落地前用 `--all` 或 `--model M` + `--reports`） | 正文没变但产物是旧逻辑渲染的 → 必须重建 + 重签答案键；现行 `--if-rule-changed` 只盯正文 hash，**发现不了这类变更**（R5 补指纹） |
| 只改了题面/矩阵口径（正文没变） | **必须** | **建议** `--model M` | 题面变 → 旧 runs 对新题面无效，答案键重签；清该模型旧数据防混账 |
| 什么都没变，纯重测 | 不需要 | **建议** `--model M`（可选） | apply 幂等重建无意义；clean --model 只清该模型旧账——judge 取当前 specVersion 最新 3 份 run，但旧提交账（attempts）会拖累一次通过门，在意就清 |
- **G1 开工门**：`--init` 是唯一开轮入口；已收尾补测走 reopen（R1）；偏差一律落 `deviations.json`。
- **G2 题库门**：作答前必须过「题库自检（`rule-questions check`）＋答案键签署」——signer 非 author、效度四项（sourceQuote / counterexampleFlip / allowedRebuttal / humanSample）齐、grounding 锚可解析；**无签署 = 未评测**，不得开跑。
- **版本门**：judge 时 manifest 版本与 tasks 版本不一致 → 拒绝写判定；改判分口径须显式 `--adopt-version` 对齐并留痕（previousVersions 记录旧版本）。
- **打点纪律**：逐槽「打点 → 派发 → 返回即落账」；重复打点视为编排偏差；缺/非法开始时间一律回派发命令重打点，禁止 `--duration-ms` 硬填。
- **复述输入纪律**：默认 `--mode slim`（义务清单）；checklist 生成失败回退 full 并在 replay-slim.json 记 fallback（版本 + 时间），报告观察项标注。
- **G3 收尾门**：`--finish` 必带 `--model`；finish 先成功生成报告再落 finishedAt——报告失败本轮保持未收尾，修复后重试；同目录补其他模型报告走 `generateReports`，不手工建目录；任一分段缺实测时长 → 报告 INCOMPLETE，不得 PASS。
- **预算/时长门**：`--budget 50`（默认）；累计 ≥45 告警，≥50 拒绝 `--finish`；4 并发下整轮 ≥10 min 报告标 `SLOW`，不得静默 PASS。
- **独立性机检**：同题 / 同 run 三份的 `sessionId` 必须互异；缺字段 = 独立性未证明，不计合规样本。
- **计时键门**：计时键必须含 `modelId` / `roundId`；缺维度或跨轮冲突 → 报告 INCOMPLETE（R8）。

## 8 机器待修项

| # | 修什么 | 验收 |
|---|---|---|
| R1 | [rule-report.mjs](file:///d:/Seed/retro-skills/scripts/rule-report.mjs) `initRun` 支持 `--reopen`：新建报告目录 + 重置指针 + 新 startedAt，旧轮保留 | reopen 后 record 可写；旧目录不动；偏差账记 `reopen` |
| R2 | [rule-eval-status.mjs](file:///d:/Seed/retro-skills/scripts/rule-eval-status.mjs) 加 `--current-model`：输出「当前模型数据是否完整」判定行 | G0 有机器输出可依 |
| R3 | 技能文档（rule-eval）补：stability schema `[{variant, verdict}]` 指向代码单一来源；并行纪律（≤4、禁超发、流水线）；打点纪律 | 技能自查（carrier-conventions）通过 |
| R4 | `exec-prompt` / `replay-input` / `stability-prompt` 对同 key 重复打点告警 | 重复打点可见 |
| R5 | **生成器指纹**：`rule-hash.json` 除规则正文 sha 外，增加对生成链路源码的指纹（builders/cli.mjs + rule-questions 渲染 + rule-baseline 口径，取 sha256）；`--init` 写入、`--finish` 复核、`--if-rule-changed` 同时比对两个指纹；指纹不一致 → 按「生成逻辑变了」行处置 | 正文没变但生成逻辑变时，机器门能响；不再依赖人记 |
| R6 | **sessionId 落盘与机检**：`record` / `replay` 接受 `--session-id` 并写入 run/replay；报告校验同题 / 同 run 三份互异 | 缺字段或重复时报告标「独立性未证明」 |
| R7 | **预算门**：`rule-report --finish` 接受 `--budget`（默认 50）与用量累计；≥45 告警，≥50 拒绝收尾 | 超限报告 `BUDGET_EXCEEDED`，退出码非 0 |
| R8 | **计时键加维度**：`understanding/timing`、`execution/timing` 的键名或目录带 `modelId` / `roundId`；提供旧键迁移 | 两轮连续跑，后一轮不覆盖前一轮；报告可复现 |

## 9 验收标准

1. 按 §4 流程重跑全量评测：并发峰值 ≤4（降级时 ≤3）、零超发、全程无跨轮读。
2. 换模型场景：G0 输出判定行，自动走新模型轮。
3. 同模型重测场景：G0.5 必出询问，未询问不得结束；同意重跑时按 §7 清理决策表分流。
4. 新轮报告 §5.1 任一分段时长 ≤ 整轮时长。
5. `--reopen` 能合法重开已收尾轮并留偏差账。
6. §4.1 分支表中的每个事件（拒收 / 不一致 / verdict fail / hash 变）都有对应的机器可观测落账。
7. 只改生成链路源码（规则正文不变）后：`--init` / `--finish` / `--if-rule-changed` 能检出生成器指纹不一致（R5），机器门能响。
8. 整轮 `run.json.durationMs` <10 min（4 并发）；降 3 时报告标 10–13 min，不得证明为 <10。
9. 积分 ≤50（账单侧实测；仓内估算只作预警）。
10. 每 run / 每题三份判断的 `sessionId` 互异；计时键含 `modelId`/`roundId`，重生成报告数字可复现。
11. 调度可复现：同一作业清单连跑两次，峰值均 ≤4、会话数均为 24、无超发、无槽位空转（队列非空时 `inFlight` 必为 4）。

## 10 遗留观察（不阻塞）

- DeepSeek 轮 7.5 min 的分段同样重叠（7.4+3.4+1.3+0.7 ≈ 12.8 > 7.5），且复述段 80s/27 份为合并调用痕迹——其时长同样不能当纯作答基线；两轮时长在 R3/R4 落地前一律不可比。
- 会话级编排（评审补充）：24 次调用覆盖 93 个作答项；4 并发目标 7.5–11 min、积分 ≤50。该方案把「独立性」定义为会话级（同对象三份来自三个会话），不等同于「每项一个代理」；评审时需确认此口径。
