# 2026-11-17 rule-eval GLM 全量重考复盘：耗时与失效明细

> 范围：retro-skills 仓库当前工作树；对象 = `evidence-before-conclusion` 四维评测的全量重考（主模型切换为 glm-5.3-flash）。
> 时间口径：本地时间（UTC+8）。锚点 = 文件 mtime 与 run 文件 `executedAt` 字段（实读，出处随行给出）；阶段划分基于锚点之间的调用链，**非逐秒实测计时，标注为估算**。
> 结论先行：总耗时 ≈ **1 小时 37 分**（18:06–19:43）；其中纯返工 ≈ 35 分，全部可归因于三类可修复缺陷（校验器未前移 / 机具编码 bug / 路径守卫后置）。

## 1 时间线

| 本地时间 | 事件 | 出处 |
|---|---|---|
| 18:06 | 用户指令：删旧证据、全量重考（模型=当前 GLM flash） | 会话记录 |
| 18:06–18:25（估） | 删除旧 runs/评测文件夹；3 个零上下文考官作答 16 题 | tmp 答案文件（已清理） |
| 18:25:20 | 首份理解力 run 落盘 | `understanding/runs/20261117-v3/glm-5.3-flash/C01-20261117-01.json` mtime |
| 18:25–18:35（估） | 48 份录入 + 16 题判定（一次通过；C16 除外） | understanding/manifest mtime |
| 18:36–18:42（估） | 9 执行者并行作答 + 录入（3 轮返工，见 §2） | 首份 exec run `T01-20261117-01.json` executedAt=18:42:59 |
| 18:51–18:53 | T03 / T02 录入完成 | 各 run `executedAt`（10:51/10:53Z） |
| 18:54–19:05（估） | 27 份复述（合并为 3 代理）+ T01 判定 → factMatch 假红 → 排查 → 定位机具 GBK 编码 bug → 修复 `scripts/lib/fact-check.mjs:26-35` | 会话记录 |
| 19:05–19:28（估） | T01 重判 pass；用户签署 C16 键 `{I}`；题面修订（19:28:47）并重渲染 question.md | `understanding/questions.json` mtime |
| 19:34:30–19:34:54 | C16 v4 单题重考 3 份录入 + 判定 pass；理解力 16/16 | `C16-20261117-04.json` executedAt |
| 19:35:38 | 四维报告生成（`20261117193538` 文件夹） | 文件夹名 |
| 19:36–19:41 | `npm run check` 红：39 处机器绝对路径 → 30 处 runs/replays 规范化 + 三任务重判刷新 manifest | `execution/manifest.json` mtime=19:41:30 |
| 19:42–19:43 | `npm run check` 全绿；§6.2 披露补录 | 报告 mtime=19:42:36 |

## 2 失效事件明细

| # | 事件 | 现象 | 根因 | 处置 | 耗时（估） | 定性 |
|---|---|---|---|---|---|---|
| 1 | exec 录入 8/9 拒 | selfCheck 项的 `where` 字段未按「义务项名」格式填 | 执行者未先读校验器，prompt 转述格式有偏差 | 修复 6 份文本后录入（披露于报告 §6.2） | ~8 分 | **可避免浪费**（校验器前移即免） |
| 2 | T02 三份 o6 自评错 | 义务 6 标 satisfied，但 `userAskedNotToLook=false`，违自证校验 | 执行者凭语义直觉填，未按机器判定定义 | 按 `rule-exec.mjs:242` 定义修正为 na | ~5 分 | **可避免浪费**（同上） |
| 3 | T01 两份锚形态不合 | 锚缺「命令：…；输出首行：…」固定结构 | 同 1 | 删未入账草稿 + 2 执行者重做 + 6 份复述重做 | ~10 分 | **可避免浪费**（同上） |
| 4 | T01 factMatch 假红 | 数字一致仍 fail：PowerShell 中文输出按 GBK 解码乱码 | **机具真 bug**：`fact-check.mjs` 未强制 UTF-8 | 修机具（复跑强制 UTF-8）+ 重判 | ~15 分 | **真发现**（含回归缺口：Windows 中文无测试用例） |
| 5 | 路径守卫拦截 39 处 | 证据含 `d:\Seed\retro-skills`，`machine-paths` 红 | 执行者/复述者写盘符绝对路径；守卫只在 `npm run check` 才跑 | 30 处文本规范化 + 三任务重判刷新 manifest | ~6 分 | **守卫按设计工作**；但时机后置（录入即查可免） |
| 6 | C16 3 份作答 2/3 一致 | ctx-2 多选 B：范围声明被读成元描述 | 题面措辞歧义（键 note 本就「待逐题确认」） | 用户签键 + 修题 + 升 v4 单题重考 → 3/3 | ~8 分（含用户决策等待不计） | **真发现**（题库歧义被重考暴露，即重考的价值） |
| 7 | 小误操作 ×3 | 对已判任务重跑 judge（exit 2 无损）；4 个 agent 并发超限启动失败重发；1 次 judge 代理被用户打断后续跑 | 调度纪律 | 均无数据损伤 | ~3 分 | **操作损耗** |

## 3 调用与耗时总账

- 子代理发起 ≈ 38 次，成功 34 次（4 次并发超限重发）；实际有效计算 34 次调用。
- 总耗时 1h37m：**有效产出 ≈ 62 分**（考试+录入+判定+报告），**纯返工 ≈ 35 分**（§2 事件 1/2/3/5 中的重复劳动）。
- 事件 4（机具 bug）与事件 6（C16 歧义）不是浪费：前者修了工具的假红，后者证明了「重考能暴露题库问题」——这正是这次全量重考的目的之一。
- 并发受限说明：并发上限实测为 **3**（2026-11-17 修正，见 §6.2）；27 份复述已合并为 3 个代理执行（省 ~24 次调用）。

## 4 改进项（按预期收益排序）

| 项 | 内容 | 针对事件 | 状态 |
|---|---|---|---|
| A | 校验器前移到提交侧：执行者/复述者 prompt 改为「先读 validate 校验器原文，自跑校验通过才交付」，或提供只读 `rule-exec validate --file` | 1/2/3 | 已落地（record 内嵌 precheck，spec §3） |
| B | 录入即守卫：`record` 时顺带查机器绝对路径，带盘符路径拒收 | 5 | 已落地（record precheck 拒收；判据复用 `check-machine-paths.mjs` 单源正则） |
| C | fact-check 补 Windows 中文输出回归测试 | 4 | 已落地（`scripts/lib/fact-check.test.mjs` 守住 GBK→UTF-8 假红） |
| D | ~~收卷后先派预检代理对全部校验器验一遍再录入~~ | 1/2/3 兜底 | **降级**（被 A 的 precheck 前移覆盖，且多一轮串行；按需启用，见 §6.3） |

A+B+C 已落地；同类全量重考的执行侧预计一轮过，全链时间账按 spec §8.5 修正为 ≈23-26 分（见 §6.6）。

## 5 相关产物

- 最终报告：`docs/reports/evaluation/rule/20261117193538-evidence-before-conclusion-four-dim/rule-four-dim-report-glm-5.3-flash.md`（§6.2 为同口径失败归因）
- 数据区：`tools/docgen/models/rules/jsons/evidence-before-conclusion/{understanding,execution}/`（runs 按轮次+模型分层）
- 机具修复：`scripts/lib/fact-check.mjs:26-35`（PowerShell 复跑强制 UTF-8）

## 6 提效重构方案（2026-11-17 精算师+审计师联审定稿）

> 评审输入：本复盘账本 + [提交留痕 spec](../superpowers/specs/2026-11-17-execution-submission-trail-design.md) + 机具代码（rule-run/rule-exec/rule-report/fact-check）。目标约束：验证性重考等待 ≤10 分钟，质量门零降级。

### 6.1 价值分层（联审共识）

| 层 | 内容 | 处置 |
|---|---|---|
| **质量门（不可压缩）** | 3 份独立作答一致且=键（rule-run.mjs:129-163）、机检 9 项（rule-exec.mjs:107-142）、事实复跑（fact-check.mjs:108-165）、自证+复述对齐（rule-exec.mjs:355-364）、稳定性 3 问法（rule-exec.mjs:376-387）、签核/零追问门、一次通过门（spec 定稿未落地） | 保留，一项不动 |
| **必须 agent（生成性）** | 3 考官×16 题（已合并为 3 次调用）、**9 个单任务执行者**（每任务一个独立上下文；「3 执行者各做 3 任务」方案已否决——同序做近形任务会产生对称污染，人为抬高一致性、虚增稳定性，执行度 ④⑤ 失效，依据 spec §8.4）、3 复述者（不可再并——损独立性，SKILL.md:89） | 保留；这是耗时的物理下限 |
| **应脚本化（机械搬运/判定）** | 48 份逐条 record + 16 题逐条 judge（SKILL.md:47-52）、留痕落账、firstPass/执行度/理解度派生、报告数据段、取数 | 批量 CLI：`record/judge --file` |
| **可砍/降级** | 预检代理（复盘 §4-D）：被 precheck 前移覆盖且多一轮串行 | 降级按需 |

### 6.2 关键路径与 10 分钟形态

- **并发约束（实测修正）**：平台并发上限 **3**——「理解链与执行链两链并行」不成立（每链即 3 并发满载），改为**批次串行、每批满载 3**。
- **天然串行**：作答 → 录入 → 复述 → 判定 → 报告（复述依赖 runId：rule-exec.mjs:282；judge 依赖 3 复述：rule-exec.mjs:350）。
- **最短形态（批 ×3 串行）**：事前签键+渲染 → 批①考官×3 作答 → 批量 record+judge（脚本 ≤1 分）→ 批②执行者（9 个单任务执行者，3 波、每波 3 并发）→ 批量 record（precheck 内嵌，被拒当场重交）→ 批量 judge → 批③复述×3 → 批量 judge → 报告一条命令（rule-report.mjs:564-572，事实门复用缓存）。
- **诚实结论**：脚本化消除 ≈35 分返工 + ≈20 分搬运后，剩余 ≈**23-26 分**（spec §8.5 修正：主体是理解作答批 ~19 分实测，实质生成压不动；3 并发已满载）。**「≤10 分钟」在现有手段下不可达**，需减题 / 减样本或换更快模型（有质量代价，待用户拍板）；不为它牺牲质量门。

### 6.3 ROI 排序改造清单

| 序 | 改造 | 针对 | 预计节省 | 成本/风险 | 出处 |
|---|---|---|---|---|---|
| 1 | **record 内嵌 precheck**（spec §3，已落地）：机检从 judge 前移到 record，被拒落 submissions 账；录入即路径守卫已并入 record precheck | 事件 1/2/3/5 | ≈29 分 | 低——复用 machineItems/validateSelfCheck 单源，原因原文照抄校验器 | spec:73-74 |
| 2 | **批量 record/judge（--file）**（已落地：`rule-run record/judge --file`，defaults 复用、单条失败不断批） | 事件录入 48+16 逐条 | ≈10 分 | 低 | SKILL.md:47-52 |
| 3 | **exec run 补 specVersion 字段**（已落地；对账缺口：rule-exec.mjs:195-196 原只按日期分轮） | 轮际可比性前提 | 0（正确性前提，须先于 submissions） | 低 | spec:33-37 |
| 4 | fact-check Windows 中文回归测试（已落地） | 事件 4 防 15 分假红复发 | 防复发 | 低 | fact-check.mjs:26-37 |
| 5 | 预检代理 | — | 降级按需 | 多一轮串行 | §4-D |

### 6.4 提速改造的风险守卫（联审清单）

1. **第二份判定实现**：precheck/judge/守卫共用同一校验器导出；新增守卫只对账、不重判（spec:65,74）。
2. **绕过留痕直写 run**：不依赖 npm run check 事后拦截——judge 前置校验 linkedRunId 闭合（accepted↔run 双链，spec:69）。
3. **批量脚本吞错 → 幸存者偏差复现**：rejected 必落账且 reasons 非空（spec:66-67）；批量跑完核对「提交数 = 作答数」。
4. **factCache「进程短命」前提被批量化打破**（rule-exec.mjs:100-105）：缓存键加规则文件 mtime，或每任务独立进程。
5. **precheck+judge 双跑 factMatch 致命令复跑翻倍**：沿用 factCache（rule-exec.mjs:134-139）+ 保持 UTF-8 强制（fact-check.mjs:26-37）。

### 6.5 轮际对账约定

- specVersion 锚：run 字段（rule-run.mjs:94）+ 目录分层（rule-run.mjs:118）+ judge 按 version 圈定（rule-run.mjs:130,206）；执行侧已补 specVersion 与 submissionId（改造序 3 已落地），submissions 按 `<日期>-<specVersion>/<模型>` 分层并与 run 双向闭合。
- `firstPass=unknown`（机制上线前的既有数据）：报告分列展示，**不混入**放行线 100% 的分母（spec:76）。
- 对账锚点：linkedRunId ↔ submissionId 双链 + 「accepted 且 attempt=1」判据 + 改规则必重签升版本（SKILL.md:80）。

### 6.6 联审结论

放行语义所需的各门均有脚本落点；提速的合法空间 = 「搬运与判定脚本化 + 机检前移」，**生成性作答与用户签核不可替代**。序 1+3 已落地（本实现：precheck 前移 + specVersion + 提交账 + firstPass/tokenEstimate），序 2/4 未落地。全链时间账按 spec §8.5 修正为 **≈23-26 分**（原「12-15 分 / 15-20 分」低估，主体是理解作答批 ~19 分实测）；**「≤10 分钟」在现有手段下不可达**，需减题 / 减样本或换更快模型（有质量代价，待用户拍板）。

### 6.7 流程图对比（优化前实测路径 vs 优化后目标路径）

**优化前（1h37m 实测）**——机检全部在流水线末端，每次打回都要走完整链路回来：

```mermaid
flowchart TD
    A["删旧证据 18:06"] --> B["3 考官作答 16 题<br/>(并行) ~19分"]
    B --> C["逐条 record ×48 + judge ×16<br/>人肉搬运 ~10分"]
    C --> D["9 执行者作答 (并行)"]
    D --> E["逐条 record ×9<br/>⚠ 不跑机检"]
    E --> F["judge 机检 → 首次红"]
    F --> G["返工①: where格式/自评错/锚形态<br/>3轮 ~23分"]
    G -- 重写 --> E
    F --> H["复述 ×27 → 判定"]
    H --> I["factMatch 假红 → 排查<br/>GBK 编码 bug ~15分"]
    I --> J["修机具 + 重判 pass"]
    J --> K["C16 2/3 一致 → 签键+修题+重考 ~8分"]
    K --> L["npm run check → 39处绝对路径红 ~6分<br/>⚠ 守卫在末端"]
    L --> M["规范化 + 重判刷新"]
    M --> N["报告 19:35"]
    N --> O["check 全绿 19:43"]

    style G fill:#ffd6d6,stroke:#c00
    style I fill:#ffd6d6,stroke:#c00
    style L fill:#ffd6d6,stroke:#c00
    style C fill:#fff3cd,stroke:#a80
```

**优化后（目标关键路径 23-26 分，spec §8.5）**——三处算法级改动：①门位前移（机检进 record）②批处理（逐条→批量 CLI）③批次串行、每批满载 3（并发上限实测 3，两链并行不成立）：

```mermaid
flowchart TD
    S0["事前: 签键 + 渲染题面"] --> B1["批①: 考官×3 并行作答 16 题"]
    B1 --> B1R["批量 record+judge --file<br/>脚本 ≤1分"]
    B1R --> B2["批②: 9 个单任务执行者<br/>(3 波、每波 3 并发)"]
    B2 --> R0["record 内嵌 precheck<br/>机检当场判"]
    R0 -- "被拒: reasons 落账<br/>当场重交" --> R0
    R0 -- "全过" --> R1["批量 judge<br/>脚本"]
    R1 --> B3["批③: 复述×3 并行"]
    B3 --> R3["批量 judge"]
    R3 --> T["报告一条命令<br/>(事实门复用缓存)"]
    T --> U["npm run check 全绿<br/>(无末端返工)"]

    style R0 fill:#d6f5d6,stroke:#080
    style B1R fill:#d6f5d6,stroke:#080
    style R1 fill:#d6f5d6,stroke:#080
    style R3 fill:#d6f5d6,stroke:#080
```

**优化思路的算法本质**（对应 §6.3 序 1/2）：

1. **门位前移** = 把失效检测点从「流水线末端」移到「提交点」——返工环从跨全链收缩为提交点自环（上图优化前 `G→E` 跨链循环 → 优化后 `R0` 自环），单次返工成本从「整链重走」降为「当场改当场验」；
2. **批处理** = 48+16+9 次逐条进程调用合并为 4 次批量调用——省的是进程与调度开销，判定语义不变；
3. **批次串行 + 每批满载 3** = 平台并发上限实测为 3，理解链与执行链两链并行会各降载、总时反而更长；改为批①考官 → 批②执行者 → 批③复述串行，总时 = 各批之和，但有数据依赖的环节（复述依赖 runId、judge 依赖 3 复述）本来就必须串行。
