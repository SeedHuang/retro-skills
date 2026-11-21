# 交付审计表：rule-eval 执行度管线确定性下沉（plan 终局）

> 声明：本审计表由审计专员 `reviewer-audit` 本人实例完成；主持人代填即违规；证据栏空 = 不通过，不是待补。
> 时点：2026-11-21（读取时点）｜对象：`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md`（下称 plan）。
> 回答目标：plan 是否可交付；spec 的 M1–M5 / AC1–AC12 是否都有承接与可执行验证；P0 / P1 / P2 各多少条；最终通过还是打回。
> 适用范围：`d:\Seed\retro-skills` 仓库，2026-11-21 读取时点的 plan / spec / testcase 与 `scripts/` 现状；不覆盖后续改动。
> 范围：只审 plan 及其对 spec / testcase 的承接；不重审 spec 与 testcase 的内部内容，不改任何文件。
> 计数取数：对本文问题清单表格按 `^\| P0-` / `^\| P1-` / `^\| P2-` 逐档计数；一审 4 / 12 / 6，二审 1 / 9 / 6，三审 0 / 5 / 3，四审 0 / 4 / 3，五审 0 / 1 / 3，六审 0 / 0 / 3（见文末各复审节）。
> 方法：Read / Grep / Glob 静态核对；本次未执行 `node --test`、`git status`、`scs` 等命令，涉及运行的判定均标为「静态判定」。
> 限度：未复跑测试、未比对工作区 git 状态；因此「测试会红/会绿」均以源码与片段为准，不冒充运行结果。
> 版本说明：A / B / C 三节保留第 1 次审计记录；第 2 至 6 次复核结论见文末「## 复审（第 2 次）」至「## 复审（第 6 次）」与问题清单的处置结论栏。

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A0 | gate-record 转录核对 | 本任务 gate-record 行存在且摘句行号一致 | 转录 | na | 本任务无 `docs/devworkflows/**/gate-record.md`；审计对象是非 gate 的 plan 评审，无签字原文可转录 | 不适用：无 devworkflows 任务目录 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:1`（审计对象）；查无记录：范围 `docs/devworkflows/`，方式 Glob `**/gate-record.md`，结果 0 条匹配 `rule-eval-script-first` |
| A1 | 终态对账（三件同题、版本一致） | plan 的 Spec / Testcase 路径存在且指向同一次需求 | 对账 | hit | plan 头部与 spec、testcase 互指同一文件；三件标题同主题，testcase 声明被测 spec 为同一路径 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:11-12`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:1`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:3` |
| A2 | P0 / P1 清零 | P0 = 0 且 P1 = 0 | 计数 | hit | 六审后 P0 = 0、P1 = 0、P2 = 3；P0/P1 已清零 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:494`；`scripts/lib/fact-check.mjs:75`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:758` |
| A3 | 落点抽查 ≥ 3 | plan 标注的修改行号在现状代码中真实存在 | 抽查 | hit | 抽查 5 处：性能段、judge 入口、exec-prompt、replay、ab，均命中 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:41` → `scripts/rule-report.mjs:609`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:171` → `scripts/rule-exec.mjs:830`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:218` → `scripts/rule-exec.mjs:1033`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:261` → `scripts/rule-exec.mjs:1142`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:320` → `scripts/rule-exec.mjs:1254` |
| A4 | P2 三态齐 | P0 / P1 / P2 三档均有条目，且各条带依据与修法 | 完整性 | hit | 三档齐；一审 4 / 12 / 6，二审 1 / 9 / 6，三审 0 / 5 / 3，四审 0 / 4 / 3，五审 0 / 1 / 3，六审 0 / 0 / 3 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:494`；`scripts/lib/fact-check.mjs:75`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:758` |
| A5 | 数字一致 | plan 内数字、阈值、期望互不矛盾，且与 spec / testcase 一致 | 复算 | miss | Task 1 的 k=8 断言与 `performanceStats` 已修；Task 6 仍写「两个测试」而实际三个，数字仍不一致 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:81`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:758`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:1` |
| A6 | 升级项终裁 | 升版门有可机械判定的前置条件，且不越过数据保护约束 | 终裁 | hit | `--adopt-version` 已进 `booleanFlags`，升版门命令可执行；spec §10 明确只做一次 A/B，未越数据保护约束 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:345-349`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:742-749`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:288-293` |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | plan 覆盖 M1–M5 | 每个 M 项都有任务、文件、接口、验证入口 | 覆盖 | miss | M1 只做报告告警，未给 AC1 的按执行者计时验收；M2 事实块片段与 spec 句式不等价；M3 / M4 测试多为占位；M5 测试引用未定义 helper | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:37-96`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:99-165`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:214-255`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:258-314`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:44-48` |
| B2 | plan 覆盖 AC1–AC12 | 每条 AC 有承接种、验证命令或明确用例 | 覆盖 | miss | AC11 有命令；AC1 / AC5 / AC9 / AC10 无 plan 级验证入口；AC4 / AC6 / AC7 / AC8 / AC12 只有占位或不可直接运行的测试；AC2 / AC3 的测试与 spec 不一致 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:370-379`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:227-238` |
| B3 | 顺序与依赖 | M1+M2+M5 先于 M3/M4；M4 与 M3 出口齐后才升 v10；无前置倒置 | 顺序 | hit | 实际顺序为 Task1 M1 → Task2 M2 → Task3 M5 → Task4 M3 → Task5 M4 → Task6 A/B + 升版，符合 spec §4.3 / §4.4 的先后关系；用户所述「spec §9 顺序」在 spec 中不存在，另记 P2-1 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:37-368`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:194-203`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:278-285` |
| B4 | 判据可执行性 | 每步验证命令可直接跑；期望输出可机械比对；无 TBD / 类似上文 / 适当处理 | 可执行 | miss | Task 1 测试自相矛盾；Task 4 / Task 5 / Task 6 多处 `/* 略 */`、空测试体、空实现步骤；Task 6 的 A/B 命令依赖不存在的夹具 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:54`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:229-231`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:272-275`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:341-349` |
| B5 | 回滚与数据保护 | 覆盖「不动 v9 数据」「不改 rules/」「不新增缺计时拒收」，且回滚可执行 | 回滚 | miss | Global Constraints 三条硬约束均在；但 Task 6 Step 5 手工改旧 manifest 版本，风险表未列 `execution/ab-*.json` 与 manifest 的回滚，回滚链不完整 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:16-18`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:353-360`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:381-390`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:52-56` |
| B6 | testcase 对齐 | 验证矩阵引用 testcase 关键用例编号；testcase 有、plan 无的判据要显式补 | 对齐 | miss | 验证矩阵没有 TC 编号，只写 AC1 / AC8 / AC11 / AC12；testcase 的 TC-M1-08 / TC-M2-06 / TC-M3-03 / TC-M3-05 / TC-M3-07 / TC-M3-09 / TC-M3-10 / TC-M4-06 / TC-M5-02 / TC-M5-03 / TC-AC10-01 等在 plan 中无承接种 | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:370-379`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:663-679`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:751-755` |
| B7 | 交付物存在且可读 | plan / spec / testcase 三件均存在，正文可读 | 存在性 | hit | 三件均存在且可读；plan 390 行、spec 285 行、testcase 765 行（读取时点） | 适用 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:1`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:1`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:1` |

## C 节 AC 承接矩阵（回答「哪些 AC 没有验证命令」）

| AC | spec 行 | plan 承接 | 验证命令 / 用例 | 判定 | 证据 |
|---|---|---|---|---|---|
| AC1 计时去重 ≥ 8 | `spec:227` | Task 1 只做报告告警；计时字段沿用现有 record | 无命令；验证矩阵写「见 spec §6 AC1」 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:375`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:227` |
| AC2 批次告警两侧 | `spec:228` | Task 1 Step 1 / Step 4 | `node --test scripts/rule-report.test.mjs`，但 n=9、k=8 断言写反 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:54`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:228` |
| AC3 事实块五句 + 重生成 | `spec:229` | Task 2 | `node --test scripts/rule-report.test.mjs`，但句 1 数据源错、句 2 缺定义、模板无注入点 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:136-150`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:141-147` |
| AC4 flags 正 / 负 | `spec:230` | Task 4 Step 1 | 测试体为 `/* 略 */`，无机械断言 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:229-231`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:230` |
| AC5 单引号经文件逐字落盘 | `spec:231` | 无专门任务 | 无命令；testcase TC-M3-05 未进 plan | miss | `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:323-338`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:224-245` |
| AC6 semantic 六键 + itemsFrom | `spec:232` | Task 5 Step 1 | 测试体为注释占位；只覆盖主例 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:272-275`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:232` |
| AC7 版本不一致 exit 2 | `spec:233` | Task 3 Step 1 | `node --test scripts/rule-exec.test.mjs`，但 helper `tempExecVersioned` / `rootOf` 未定义 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:181-189`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:233` |
| AC8 A/B 差异 0 + 证据落盘 | `spec:234` | Task 6 | `ab --baseline tmp/ab/base --candidate tmp/ab/cand --to v10`，但夹具不存在、from 无来源、落点未定义 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:341-349`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:154-156` |
| AC9 elements 模式仍可用 | `spec:235` | 无专门任务；Task 4 删除 exec-prompt 指纹块反而破坏入口 | 无 plan 级命令；仅 testcase TC-GATE-01/02 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:245`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:235` |
| AC10 提交计数三项 | `spec:236` | 无任务 | 无命令；testcase TC-AC10-01/02 未进 plan | miss | `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:583-600`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:370-379` |
| AC11 派发件 ≤ 900 | `spec:237` | Task 4 Step 5 | `node scripts/rule-exec.mjs exec-prompt ...`，命令存在 | hit | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:250-254`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:237` |
| AC12 flags / elements sha256 相等 | `spec:238` | Task 4 Step 1 第三条 | 测试体为注释占位；验证矩阵无命令 | miss | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:231`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:238` |

## 问题清单（P0 / P1 / P2）

> 处置结论栏留空，由主 agent 填写。依据栏均为 `文件:行号`。

### P0（阻断交付）

| 编号 | 级别 | 问题 | 依据 | 修法 | 处置结论 |
|---|---|---|---|---|---|
| P0-1 | P0 | Task 1 失败测试的期望与实现、注释自相矛盾：`[1,2,3,4,5,6,7,8,8]` 去重 k=8、n=9，阈值 `max(2,⌈9/3⌉)=3`，按实现应 `suspect:false`，断言却写 `true`，注释又写 `// k=8 > 3 → false`。该测试永远红，Task 1 无法按 TDD 前进。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:54`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:73`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:167` | 断言改为 `false`；补 n=9 时 k=3 告警、k=4 不告警两侧，与 spec §4.1 阈值一致。 | 已消除：二审断言已改为 k=3 告警、k=4 / k=8 不告警，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:55-57`。 |
| P0-2 | P0 | Task 2 事实块实现片段与 spec §3.4 不等价：句 1 使用 `dims.understanding` 等，而实际 `renderReport` 的 `d` 只有 R1/R2/R3；句 2 漏掉 spec 定死的 `a = accepted 且 attempt=1 的条数` 等定义；模板也没有给事实块注入点。照抄会输出 `undefined`，TC-M2-01 逐字断言失败，AC3 不达成。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:136-150`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:141-147`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:238-244`；`scripts/rule-report.mjs:178-179`；`scripts/rule-report.mjs:198-216` | 句 1 从 understanding manifest / execution manifest / token 阈值 / `perf.measured` 取 pass·fail；句 2 逐字照 spec 第 2 句补全定义；模板 §6 增加 `{{factBlock}}` 占位并在 `renderReport` 替换；测试改为逐字断言五句。 | 已消除：spec §3.4 第 2 句已改，plan 的渲染片段与测试逐字对齐，并补 `{{factBlock}}` 占位；见 `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:144`、`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:145-152`、`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:197-213`。 |
| P0-3 | P0 | Task 6 A/B 证据链无法落地：Step 3 只有「实现落盘」标题，没有实现；Step 4 直接使用不存在的 `tmp/ab/base` / `tmp/ab/cand`，且真实 v9 replay 没有 `specVersion`，`from` 无从取唯一值；`ab` 现有签名只有 baseline / candidate，没有 `--rule` / `--root`，`execution/ab-<from>-<to>.json` 的落点未定义。AC8 / §3.5 无法执行。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:341-349`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:152-156`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:108-126`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:751-755`；`scripts/rule-exec.mjs:1254-1260` | 明确 ab 的 rule / root / 落点参数；补 `tmp/ab` 夹具构造（复制 27 份并补 `specVersion:'v9'`，或由 ab 从对应 run 反推）；写死 from 缺失 / 不唯一行为；Step 3 给可执行实现与测试；Step 4 期望与 git status 口径同步。 | 已消除：`ab` 已补 `--rule/--root/--out`、from 由 runId 反查、默认落 `<execDir>/ab-<from>-<to>.json`；见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:507-556`、`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:155-156`。 |
| P0-4 | P0 | Task 4 Step 4 删除 exec-prompt 的指纹块，但 `record --elements` 仍强制要求要素文件首行 `format-spec-sha`（缺失 / 不匹配 exit 1），而 exec-prompt 是执行者获得该值的唯一入口；AC9 要求 elements 模式继续可用。删除后 elements 路径对新轮不可操作，属回归。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:245`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:184`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:235`；`scripts/rule-exec.mjs:1096-1102`；`scripts/rule-exec.test.mjs:666-675` | 至少保留一行 `format-spec-sha`（仍可满足 ≤900 字符），或在 flags 模式说明中给出独立获取命令；Task 4 明确同步更新既有 exec-prompt 测试。 | 已消除：新增 `exec-prompt --mode flags|elements`，elements 模式保留 FORMAT_SPEC 与指纹，既有测试改传 `--mode elements`；见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:330`、`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:396-400`。 |
| P0-5 | P0 | **新增**：Task 3 / Task 6 使用布尔旗标 `--adopt-version`，但 `scripts/rule-exec.mjs` 的 `parseFlags` 白名单只有 `no-write-runs`；按现状解析，`--adopt-version` 会被当作需要取值的参数，后接 `--stability` 或行尾时直接 `缺值` exit 2。Task 3 的 adopt 测试与 Task 6 的升版门都会失败。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:241`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:283`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:595`；`scripts/rule-exec.mjs:966-979` | 在 Task 3 明确把 `adopt-version` 加入 `booleanFlags`（或给出等价的布尔参数解析），并补一条 CLI 级解析测试；Task 6 Step 5 的命令随之一并验证。 | 第 3 次：已消除。plan 已补 `booleanFlags` 含 `adopt-version`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:345-349`。 |

### P1（必须修）

| 编号 | 级别 | 问题 | 依据 | 修法 | 处置结论 |
|---|---|---|---|---|---|
| P1-1 | P1 | Task 1 只定义纯函数 `batchSuspect`，未定义调用方按 `specVersion` + `modelId` 圈定；TC-M1-08（跨版本不算同批）与 TC-M1-09（k=3 告警 / k=4 不告警）在 plan 测试中缺失。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:44`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:68-74`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:82-86`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:209-221`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:167` | 在 `performanceStats` 调用处按当前 `specVersion` 取 durations，并补 TC-M1-08 / TC-M1-09 两例。 | 部分消除：跨版本测试已补，但 plan 的 `batchSuspect(perf.durations)` 依赖 `performanceStats` 返回 `durations`，该函数当前只返回 p50 / p99 / mean；`renderReport({ ...fixture(), durations })` 也不是有效入参，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:84`、`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:91-96`、`scripts/rule-report.mjs:609-624`。 | 第 3 次：仍存在。`performanceStats` 实际名称仍是 `performanceStats`，plan 写 `perfOf`；且 `fixture()` 实际返回 `root` 字符串，见 `scripts/rule-report.test.mjs:40`，plan 的解构不成立。 | 第 4 次：仍存在。`perfOf` 已改名、`fixture()` 形状已修；但 Task 1 跨版本测试没有写 `manifest.json`，`performanceStats` 无版本过滤会纳入 v8，5/4 场景会得到 9 份，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:108-117`。 | 第 5 次：已消除。Task 1 测试已写 `execution/manifest.json`（version v9），版本过滤生效，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:104-118`。 |
| P1-2 | P1 | AC1 没有验证命令：验证矩阵写「见 spec §6 AC1」，不是命令；Task 1 也没有 record 9 份、统计去重值的步骤。AC1 是验收判据，不能只靠人工阅读。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:375`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:227`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:159-172` | 在验证矩阵写可执行用例或 `node --input-type=module -e ...` 统计命令，期望 `{"n":9,"unique":9}`。 | 部分消除：AC1 命令已补，但筛的是 `specVersion==='v9'` + `Qwen3.8-Flash`，跑的是旧批次数据；spec §7 A1 明确 v9 的 9 份只有两个取值，命令实际会得到 `unique:2`，不能验证新轮 AC1，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:112-115`、`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:245`。 | 第 3 次：已消除。命令已改为从 `tasks.json` 读当前版本、模型取 `MODEL`，并注明 v9 旧数据 `unique:2` 属预期。 |
| P1-3 | P1 | Task 2 句 5 未实现 `k` 不一致分支；`samples.stability` 来源与类型未定义（应是 `manifest.tasks[*].models[<model>].stability` 数组长度）；`runs` / `replays` 计数也未给取数函数。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:148`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:147-149`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:274-279`；`scripts/rule-report.mjs:176` | 明确 `samples` 由 manifest / runs / replays 计算；三任务 stability 长度不一致输出 `不一致（3/3/2）`；补 TC-M2-06。 | 部分消除：k 不一致分支已实现，但 `samples.stability` 用 `?? 0` 兜底；三任务缺失时得到 `[0,0,0]`，输出 `稳定性问法 0 个`，与 spec「取数失败写未记录」冲突，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:217`、`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:151`。 | 第 3 次：已消除。缺失改为 `null`，`filter(Number.isFinite)` 后按「未记录」渲染，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:219-233`。 |
| P1-4 | P1 | Task 2 测试片段不可直接跑：`fixtureCtx()`、`md` 未定义；Step 4「另加一例」未给测试代码；句 2 只做前缀匹配，未按 spec 逐字断言。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:115-125`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:156-159`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:234-244`；`scripts/rule-report.test.mjs:25-41`；`scripts/rule-report.test.mjs:97` | 用现有 `fixture()` / `RESULT` 构造，或新增 `fixtureCtx()` 定义；补 `roundMeta=null` 测试；句 2 改用 `assert.equal` 全串。 | 部分消除：`renderFactBlock` 单测已具体，但 `fixtureWithRoundMeta()` 未定义，且没有断言 `renderReport` 输出确实包含 `{{factBlock}}` 替换结果；见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:223`、`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:160-187`。 | 第 3 次：仍存在。`fixture()` 仍返回 `root` 字符串，plan 的解构不成立；`renderReport` 集成测试也因此不可直接运行。 | 第 4 次：仍存在。`fixture()` 形状已修，但 `round-meta.json` 直接写入 `execution/`，未 `mkdirSync(execution)`；`fixture()` 不创建该目录，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:247`。 | 第 5 次：已消除。已先 `mkdirSync(exec, { recursive: true })` 再写 `round-meta.json`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:249-252`。 |
| P1-5 | P1 | Task 3 测试引用未定义的 `tempExecVersioned` / `rootOf`，`node --test` 会 ReferenceError；且缺 TC-M5-02（版本一致不报版本）与 TC-M5-03（首判无 manifest）两例。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:181-189`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:456-480`；`scripts/rule-exec.test.mjs:99-115` | 增加版本夹具 helper（可复用 `tempExec()` 后改 tasks / manifest version），补 TC-M5-02 / TC-M5-03。 | 部分消除：helper 与「版本一致」测试已补，但缺「manifest 不存在（首判）」的 TC-M5-03 用例，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:250-287`、`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:475-480`。 | 第 3 次：已消除。已补「无 manifest（首判）」用例，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:312-319`。 |
| P1-6 | P1 | Task 4 Step 1 三个测试体是 `/* 略 */` / 空注释，Step 3 只有「要点」没有实现；AC4 / AC12 的机械判据不可执行，且缺 AC5、TC-M3-03、TC-M3-07、TC-M3-09、TC-M3-10。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:229-231`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:239-245`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:285-373` | 把三条测试写成完整断言（13 键序、退出码、sha256）；补单引号文件、`readAnchorText`、`--conclusion` 红线、flags 不校验指纹、模式互斥用例；Step 3 给出 flags 解析 / 文件读取 / 互斥的具体实现。 | 部分消除：AC4 / AC5 有部分具体断言，但「互斥」「AC12」仍是注释占位，缺 TC-M3-03（readAnchorText）、TC-M3-07（--conclusion 红线）、TC-M3-09（flags 不校验指纹），见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:365-373`、`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:309-314`。 | 第 3 次：仍存在。AC5 测试用不存在的 `docs/x.md:1`，`elemFile` 未定义；`TC-M3-07` 仍要求未被实现的红线文案，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:428-450`。 | 第 4 次：仍存在。`elemFile`/`quoteLine6` 已定义，但 `tmp` 与 `formatSpecSha` 在 `scripts/wrap-answer.test.mjs` 中未定义/未导入；AC12 与 AC5 测试仍会 ReferenceError，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:382-384`。 | 第 5 次：仍存在。`tmp` / `formatSpecSha` 已补；但 Step 3 仍未实现 `readAnchorText` 校验，TC-M3-03 的「引文非锚行原文」仍无实现落点，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:488-494`。 | 第 6 次：已消除。Step 3 已明确调用 `readAnchorText(anchor, REPO)` 并校验 `anchorQuote` 为该行子串，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:494`；函数签名见 `scripts/lib/fact-check.mjs:75`。 |
| P1-7 | P1 | Task 4 删除 FORMAT_SPEC / 指纹后，既有 `exec-prompt` 测试仍断言 FORMAT_SPEC 逐行和指纹行；plan 未指示更新该测试，Task 4 Step 5 / Step 6「两 / 三文件全过」无法成立。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:245`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:250-254`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:362-368`；`scripts/rule-exec.test.mjs:666-675` | 在 Task 4 明确改这条既有测试（改为断言任务文本 / answerRequirements / 长度 / 无 `^hasNumbers: `），或保留兼容输出。 | 已消除：plan 明确把既有测试改传 `--mode elements`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:398-400`。 |
| P1-8 | P1 | Task 5 Step 1 测试体是注释占位；只覆盖 AC6 主例与少量负例，缺 TC-M4-02 / 03 / 04 / 05 / 08 和 TC-M4-06 七类非法形态；Step 4「先跑一致性校验」没有代码。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:272-275`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:308-313`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:398-452` | 逐条补测试；明确 `--items` 全量模式冲突 exit 1 且不落文件；`itemsFrom` 六项 ai / script×4+ai×2 的精确断言。 | 部分消除：Task 5 测试仍是注释体（`// 断言...`），未给出可运行的 `assert`；见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:429-446`。 | 第 3 次：仍存在。测试已改具体，但 `const run = (...args) => spawnSync(..., ..., args)` 里的展开写法是无效 JS（`..., args`），测试无法解析，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:538`。 | 第 4 次：部分消除。`...args` 已修；但仍未覆盖 TC-M4-02/03/08 与 TC-M4-06 的 o7、o3 错 where、`missing:extra` 三项，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:550-561`。 | 第 5 次：已消除。已补 TC-M4-02/03/08，并把非法语义扩到 o7、o3 错 where、`missing:extra`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:556-601`。 |
| P1-9 | P1 | Task 5 `scriptReplayItems` 的 o5 / o6 未复用 `machineItems` 的 structure6 / authorization 判定：`lookupHit=false` 且 `missReport` 为空时仍返回 satisfied；`userAskedNotToLook=true` 且 `authorization` 为空时仍返回 satisfied。与 spec「脚本四项与 machineItems 同源」冲突，会把不合规 run 记成合规复述。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:296-301`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:137`；`scripts/rule-exec.mjs:136-141`；`scripts/wrap-answer.mjs:149-154` | o5 用 `m.items.structure6 === true` 才 satisfied；o6 用 `authorization` 非空才 satisfied，或直接复用 `wrapAnswer` 派生的 selfCheck；补对应单测。 | 已消除：`scriptReplayItems` 已改为 `m.items.structure6` 与 `authorization` 非空判定，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:457-475`。 |
| P1-10 | P1 | Task 6 Step 5 让「旧 manifest.json 手工对齐为 v10」，但 spec 只规定 M3 / M4 出口后改 `tasks.json.version`，未授权改 manifest 的历史版本；手工改会把 v9 历史数据标成 v10，违反「不覆盖历史轮次数据」，且无测试。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:353-360`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:52`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:203`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:484-514` | 明确升版只改 tasks.json；manifest 由下一轮 judge / record 按新版本初始化（或显式迁移并留审计），不得手工把 v9 manifest 改 v10；补 TC-VER-01 / 02 / 03 的落点。 | 已消除：plan 改为 `judge --adopt-version` 显式对齐并记录 `previousVersions`，spec §4.4 已授权；见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:595-600`、`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:204`。 |
| P1-11 | P1 | 验证矩阵只覆盖 AC1 / AC8 / AC11 / AC12，未引用任何 TC 编号；AC2–AC7、AC9、AC10 无 plan 级验证入口，testcase 覆盖账与 plan 验证矩阵断裂。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:370-379`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:663-679`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:569-574` | 矩阵每行加「TC 编号」列，至少为主用例 TC-M1-02 / 06 / 07、TC-M2-01、TC-M3-01 / 08 / 10、TC-M4-01 / 04、TC-M5-01、TC-GATE-01、TC-AC10-01 指定命令或测试文件。 | 已消除：验证矩阵已补 TC 编号并覆盖 AC1–AC12，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:611-626`。 |
| P1-12 | P1 | Task 6 Step 6 期望 `git status` 只显示代码与 tasks.json 变更，但 Step 4 会生成 `execution/ab-v9-v10.json`（非 gitignore），该文件必然出现在 status；期望与命令自相矛盾。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:349`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:368`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:154` | 期望改为「代码 + tasks.json + execution/ab-v9-v10.json」；或把 ab 证据落 `tmp/` 并在升版后显式归档，明确是否入库。 | 已消除：Step 6 期望已列出 `execution/ab-v9-v10.json` 与 `manifest.json`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:609`；仅「两个测试」措辞有误，另记 P2。 |
| P1-13 | P1 | **新增**：Task 4 的「缺 `--anchor`」测试命令里写了不存在的 `--claim-quote-file`，且没有给 `--claim-subject` / `--claim-value`；按现状 `parseFlags` 会先报「未知参数：--claim-quote-file」，错误串不含 `anchor` 或示例，测试无法按标题意图通过。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:351`；`scripts/wrap-answer.mjs:186-197` | 删除 `--claim-quote-file`，补 `--claim-subject` / `--claim-value`（或明确这些字段应缺），再断言缺 `--anchor` 的错误含参数名与示例。 | 第 3 次：已消除。plan 已改为 `--anchor-quote-file`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:388-393`。 |
| P1-14 | P1 | **新增**：Task 6 的 `ab` 失败测试只写了夹具注释（「3 runs + 9 baseline replays + 9 candidate replays」），没有创建 `base` / `cand` / `execDir` 的代码；`node --test` 无法直接复现该用例。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:514-525` | 补可执行的夹具 helper（可复用 `tempExec` + `recordExecRun` + `recordExecReplay`），并断言 `ab-v9-v10.json` 的 `from/to/pairs/items/diffs`。 | 第 3 次：仍存在。夹具已补，但 `tempExec()` 的 tasks 版本是 `v2`，`seedRuns` 写出的 run 也是 `v2`；测试却断言 `from:'v9'`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:639-655`。 | 第 4 次：已消除。改用 `tempExecVersioned({ manifest: null, tasks: 'v9' })`，run 版本与 `from:'v9'` 一致，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:653-655`。 | 第 5 次：已消除（无回归）。 |

### P2（记录即可）

| 编号 | 级别 | 问题 | 依据 | 修法 | 处置结论 |
|---|---|---|---|---|---|
| P2-1 | P2 | 用户审计要点称 spec §9 有「M1+M2+M5 → M3 → A/B → M4 → A/B → 升版门」顺序，但 spec §9 实为显式假设，没有该顺序；plan 的实际顺序与 spec §4.3 / §4.4 相容。本席不据此判 plan 顺序违规，只记录口径差异。 | `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:278-285`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:194-203`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:37-368` | 若确需两次 A/B，请在 spec 补写并给 plan 增中间 A/B；否则保留 plan 的合并 A/B。 | 仍存在：spec §9 仍为显式假设，未补两次 A/B 的顺序；plan 与 §4.3 / §4.4 相容，见 `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:279-285`。 | 第 3 次：已消除。spec §10 已补执行顺序并明确只做一次 A/B，见 `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:288-293`。 |
| P2-2 | P2 | Task 1 Step 4 测试片段中 `md` 未定义（只写了 `assert.match(md, ...)`），需补 `renderReport` 调用或夹具变量；不影响判据，但照抄会断。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:82-86`；`scripts/rule-report.test.mjs:97` | 写成 `const md = renderReport({...})` 再断言。 | 已消除：Task 1 改用 `mdSame` / `mdCross`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:90-99`。 |
| P2-3 | P2 | Task 2 Step 4「另加一例」只是文字，未给测试代码；建议补 `roundMeta=null` 的断言片段。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:156-159`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:150` | 补 `assert.match(md, /端到端：未记录。/)`。 | 已消除：已补 `roundMeta=null` 与 `stability=[3,3,2]` 的测试，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:182-187`。 |
| P2-4 | P2 | Task 5 Step 4「先跑一致性校验（全量模式）」未给函数名 / 返回形态；建议写明确接口，避免实现者自造判据。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:308`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:136` | 明确接口（如 `checkItemsAgainstScript(items, script)`）与错误文案（列项号与两侧结论）。 | 已消除：接口已定义为 `checkItemsAgainstScript(items, script)`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:477-482`。 |
| P2-5 | P2 | 风险表未列 `execution/ab-*.json` 的删除 / 回滚，以及 manifest 版本回退的审计留痕；Task 6 Step 5 的内联 node 写盘也无备份 / 幂等说明。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:381-390`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:356`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:156` | 在风险表补两行回滚；升版脚本先备份 `tasks.json` 并输出旧 / 新版本。 | 已消除：风险表已补 `ab-v9-v10.json` 与 `--adopt-version` 回滚，升版命令先写 `.bak`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:636-638`、`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:594`。 |
| P2-6 | P2 | plan 写「提交策略按仓库惯例执行；不规定 commit 信息，也不建分支」，交付边界不可核；建议写明是否允许在本次任务内提交、以及 gate-record 的更新责任。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:21`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:6` | 明确提交责任人 / 时点，或声明「不提交，由主 agent 处理」。 | 已消除：plan 已写「不代为提交；由主 agent 决定提交时点与信息」，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:21`。 |
| P2-7 | P2 | **新增**：Task 6 Step 6 的工作区清单写「三个脚本 + 两个测试 + 模板」，但本次改动的测试文件是 `rule-exec.test.mjs`、`rule-report.test.mjs`、`wrap-answer.test.mjs` 三个，数字不一致。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:609`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:31-33` | 把「两个测试」改为「三个测试」。 | 第 3 次：仍存在。plan 仍写「两个测试」，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:758`。 | 终局：已修。plan 已改为「三个测试文件」，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:818`。 |
| P2-8 | P2 | **新增**：Task 2 Step 5 的 `fixtureWithRoundMeta()` 未定义，测试片段无法直接运行。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:223` | 复用 `fixture()` / `renderReport` 参数构造，或补 helper 定义。 | 第 3 次：已消除。plan 已改用 `fixture()` 并写 `round-meta.json`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:238-247`；但 `fixture()` 解构问题另见 P1-4。 |
| P2-9 | P2 | **新增**：Task 4 Step 6 用 PowerShell `Measure-Object -Character` 统计长度，而 AC11 要求按 JS `String.length` 计；两种口径在换行与代理对场景可能不同。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:406`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:238` | 改用 `node -e "process.stdout.write(String(readFileSync(0,'utf8').length))"` 或等价 JS 计数命令。 | 终局：已修。plan 已改为 `node --input-type=module -e "...r.stdout.length"`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:515`。 |
| P2-10 | P2 | **新增**：`checkItemsAgainstScript` 只比较 `status` 与 `where`，不比较 `na` 的 `why`；spec 说「任一项与脚本派生结论不一致」，`why` 也是结论的一部分。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:477-482`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:136` | 对 `status==='na'` 同时比较 `why`，或在 spec 明确 why 不参与一致性。 | 终局：保留，不修。主 agent 口径：一致性只比 `status` 与 `satisfied.where`，`na.why` 为自由文本；本席登记该处置，不另裁。 |
| P2-11 | P2 | **新增**：Task 3 的 `--adopt-version` 测试只断言 manifest 的 `version` / `previousVersions`，没有断言命令退出码；无法区分「对齐后正常失败（run 不足）」与「对齐本身失败」。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:281-287` | 补 `assert.notEqual(r.status, 0)` 且输出含 `run 不足`。 | 第 3 次：已消除。测试已补 `assert.notEqual(r.status, 0)` 与 `run 不足 3 份`，见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:302-309`。 |

## 复审（第 2 次）

> 时点：2026-11-21（第 2 次读取）｜对象：修订后的 plan 与 spec §3.4 / §3.5 / §4.4 / §5。
> 方法：逐条核对上轮 P0-1…P0-4、P1-1…P1-12、P2-1…P2-6；再查新引入阻断项。仍为 Read / Grep / Glob 静态核对，未执行测试。
> 计数取数：按问题清单「处置结论」栏统计；P0 = 1、P1 = 9、P2 = 6。上轮问题已消除：P0 4 条、P1 5 条、P2 5 条。

### 上轮问题复核

| 原编号 | 复核结论 | 关键依据 |
|---|---|---|
| P0-1 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:55-57`：k=3 告警、k=4 / k=8 不告警 |
| P0-2 | 已消除 | `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:144` 与 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:145-152`：句 2 已逐字对齐；`{{factBlock}}` 已加 |
| P0-3 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:507-556`：ab 签名、from 反查、默认落盘均已给出 |
| P0-4 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:396-400`：`--mode elements` 保留 FORMAT_SPEC 与指纹 |
| P1-7 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:398-400`：既有 exec-prompt 测试改传 `--mode elements` |
| P1-9 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:457-475`：o5 用 `structure6`，o6 用 `authorization` 非空 |
| P1-10 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:595-600`：改为 `judge --adopt-version`，spec §4.4 已授权 |
| P1-11 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:611-626`：验证矩阵已补 TC 编号并覆盖 AC1–AC12 |
| P1-12 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:609`：工作区清单已含 ab 证据与 manifest |
| P2-2、P2-3、P2-4、P2-5、P2-6 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:90-99`、`:182-187`、`:477-482`、`:636-638`、`:21` |
| P1-1、P1-2、P1-3、P1-4、P1-5、P1-6、P1-8 | 部分消除 | 详见问题清单对应行的处置结论；核心缺口未闭合 |
| P2-1 | 仍存在 | `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:279-285`：§9 仍是显式假设，未补两次 A/B 顺序 |

### 本轮仍存 P0 / P1

| 编号 | 级别 | 摘要 | 依据 |
|---|---|---|---|
| P0-5 | P0 | `--adopt-version` 是布尔旗标，但 `parseFlags` 的 `booleanFlags` 只有 `no-write-runs`；命令会按「缺值」exit 2，Task 3 adopt 测试与 Task 6 升版门均不可执行。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:241`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:595`；`scripts/rule-exec.mjs:966-979` |
| P1-1 | P1 | `batchSuspect(perf.durations)` 依赖 `performanceStats` 返回 `durations`，但该函数当前只返回 p50 / p99 / mean；`renderReport({ ...fixture(), durations })` 也不是有效入参。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:84`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:91-96`；`scripts/rule-report.mjs:609-624` |
| P1-2 | P1 | AC1 命令筛 `specVersion==='v9'` + `Qwen3.8-Flash`，跑的是旧批次数据；spec §7 A1 明确 v9 的 9 份只有两个取值，命令不能验证新轮 AC1。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:112-115`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:245` |
| P1-3 | P1 | `samples.stability` 用 `?? 0` 兜底；三任务缺失时输出 `稳定性问法 0 个`，与 spec「取数失败写未记录」冲突。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:217`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:151` |
| P1-4 | P1 | `fixtureWithRoundMeta()` 未定义；且只测 `renderFactBlock` 单函数，未断言 `renderReport` 输出确实包含 `{{factBlock}}` 替换结果。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:223`；`docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:160-187` |
| P1-5 | P1 | 缺「manifest 不存在（首判）」的 TC-M5-03 用例。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:250-287`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:475-480` |
| P1-6 | P1 | `互斥` / `AC12` 仍是注释占位；缺 TC-M3-03（readAnchorText）、TC-M3-07（--conclusion 红线）、TC-M3-09（flags 不校验指纹）。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:365-373`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design-testcase.md:309-314` |
| P1-8 | P1 | Task 5 测试仍是注释体（`// 断言...`），没有可运行的 `assert`。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:429-446` |
| P1-13 | P1 | Task 4「缺 `--anchor`」测试用了不存在的 `--claim-quote-file`，会先报未知参数，错误串不含 `anchor` / 示例。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:351`；`scripts/wrap-answer.mjs:186-197` |
| P1-14 | P1 | Task 6 的 `ab` 失败测试只写夹具注释，没有创建 `base` / `cand` / `execDir` 的代码，`node --test` 无法直接复现。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:514-525` |

### 复审结论

本轮仍有 **P0 = 1、P1 = 9**，不满足交付条件，结论为 **打回**。优先修 P0-5（布尔旗标解析），再闭合 P1-1 / P1-2 / P1-3 / P1-4 / P1-5 / P1-6 / P1-8 / P1-13 / P1-14；P2 可随修。

## 结论

- 通过：否。
- 有条件通过：否。
- 不通过（打回清单）：P0-5、P1-1、P1-2、P1-3、P1-4、P1-5、P1-6、P1-8、P1-13、P1-14。

**总体结论：打回。** 第 2 次复审 P0 1 条、P1 9 条、P2 6 条。上轮 P0-1…P0-4 已消除，但 `--adopt-version` 的解析缺口会直接阻断 Task 3 与 Task 6 升版门；Task 1 的集成接口、AC1 验收命令、Task 2 的缺失兜底、Task 4 / Task 5 的占位测试仍属必须修。修完 P0 与 P1 后需再次送审。

## 复审（第 3 次）

> 时点：2026-11-21（第 3 次读取）｜对象：再次修订后的 plan 与 spec §10。
> 方法：逐条复核 P0-5、P1-1…P1-14、P2-1…P2-11；重点核对 `fixture()` 导出、`performanceStats`、`readRunReplays`、`readDirReplays`、`--adopt-version` 执行顺序与 Task 6 夹具版本。仍为 Read / Grep / Glob 静态核对，未执行测试。
> 计数取数：按本轮复核表统计；P0 = 0、P1 = 5、P2 = 3。

### 上轮问题复核

| 编号 | 第 3 次结论 | 关键依据 |
|---|---|---|
| P0-5 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:345-349`：`booleanFlags` 已加入 `adopt-version` |
| P1-1 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:81-99` 仍写 `perfOf` 与 `fixture()` 解构；实际函数名是 `performanceStats`，`fixture()` 返回 `root` 字符串，见 `scripts/rule-report.mjs:609`、`scripts/rule-report.test.mjs:40` |
| P1-2 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:123-131`：版本与模型从现场读取，并注明 v9 旧数据 `unique:2` |
| P1-3 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:219-233`：缺失记 `null`，`filter(Number.isFinite)` 后写「未记录」 |
| P1-4 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:239-247` 仍解构 `fixture()`；`scripts/rule-report.test.mjs:40` 实际 `return root` |
| P1-5 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:312-319`：已补无 manifest 首判用例 |
| P1-6 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:428-450`：AC5 用不存在的 `docs/x.md:1`、`elemFile` 未定义，TC-M3-07 要求未实现的红线文案 |
| P1-7、P1-9、P1-10、P1-11、P1-12 | 已消除（无回归） | 见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:398-400`、`:457-475`、`:595-600`、`:611-626`、`:609` |
| P1-8 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:538`：`..., args` 是无效 JS，Task 5 测试无法解析 |
| P1-13 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:388-393`：已改为 `--anchor-quote-file` |
| P1-14 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:639-655`：`tempExec()` 的 tasks 版本是 `v2`，`seedRuns` 写出的 run 也是 `v2`，测试却断言 `from:'v9'` |
| P2-1 | 已消除 | `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:288-293`：新增 §10 执行顺序，明确只做一次 A/B |
| P2-2、P2-3、P2-4、P2-5、P2-6 | 已消除（无回归） | 见 `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:90-99`、`:182-187`、`:477-482`、`:636-638`、`:21` |
| P2-7 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:758`：仍写「两个测试」，实际三个 |
| P2-8 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:238-247`：已改用 `fixture()` 并写 `round-meta.json` |
| P2-9 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:493` 仍用 `Measure-Object -Character`，与 AC11 的 JS `String.length` 口径不一致 |
| P2-10 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:601-606`：`checkItemsAgainstScript` 不比较 `na` 的 `why` |
| P2-11 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:302-309`：已补退出码与「run 不足」断言 |

### 重点核对结果

- `judge --adopt-version`：plan 已补 `booleanFlags`，并建议在 `runJudge` 先检查再调用 `judgeTask`；解析顺序不再阻断版本门，P0-5 可销。
- `readRunReplays`：实际返回 `[{ file, replay }]`（`scripts/rule-exec.mjs:443`），plan 的 `[0].replay` 形状正确；但 Task 5 测试代码有无效展开语法，见 P1-8。
- `readDirReplays`：实际在同一文件 `scripts/rule-exec.mjs:665` 定义，Task 6 的 `runAb` 可直接调用，不构成阻断。
- `fixture()`：实际返回 `root` 字符串（`scripts/rule-report.test.mjs:40`），Task 1 / Task 2 的解构写法仍不可运行，见 P1-1 / P1-4。
- Task 6 夹具版本：`tempExec()` 的 tasks 版本为 `v2`，`seedRuns` 产出的 run 也是 `v2`，与测试期望的 `v9` 不一致，见 P1-14。

### 本轮仍存 P1

| 编号 | 摘要 | 依据 |
|---|---|---|
| P1-1 | Task 1 仍写 `perfOf` 且解构 `fixture()`；实际函数是 `performanceStats`，`fixture()` 返回字符串。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:81-99`；`scripts/rule-report.mjs:609`；`scripts/rule-report.test.mjs:40` |
| P1-4 | Task 2 仍解构 `fixture()`，集成测试不可直接运行。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:239-247`；`scripts/rule-report.test.mjs:40` |
| P1-6 | Task 4 AC5 用不存在的 `docs/x.md:1`、`elemFile` 未定义；TC-M3-07 的红线文案未实现。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:428-450` |
| P1-8 | Task 5 测试的 `..., args` 是无效 JS，`node --test` 无法解析。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:538` |
| P1-14 | Task 6 ab 测试使用 `tempExec()` 的 v2 数据，却断言 `from:'v9'` / `ab-v9-v10.json`。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:639-655` |

### 第 3 次结论

**总体结论：打回。** P0 = 0、P1 = 5、P2 = 3。阻断项已从产品逻辑退到 plan 的测试夹具与实现落点，但仍会让对应测试无法运行，不能判可交付。修完 P1-1、P1-4、P1-6、P1-8、P1-14 后需再次送审。

## 复审（第 4 次）

> 时点：2026-11-21（第 4 次读取）｜对象：本轮修订后的 plan（`performanceStats`、Task 1/2 夹具、Task 4 测试变量、Task 5 展开、Task 6 版本夹具）。
> 方法：只复核 P1-1、P1-4、P1-6、P1-8、P1-14 是否消除，并检查是否引入新阻断；仍为 Read / Grep / Glob 静态核对。
> 计数取数：按本轮复核表统计；P0 = 0、P1 = 4、P2 = 3。

### 上轮 5 条复核

| 编号 | 第 4 次结论 | 依据 |
|---|---|---|
| P1-1 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:108-117`：跨版本测试没有写 `manifest.json`；`performanceStats` 无版本过滤会纳入 v8，5/4 场景实际得到 9 份，`5 份仅 1 个不同值` 断言不成立 |
| P1-4 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:247`：`round-meta.json` 直接写入 `execution/`，未 `mkdirSync`；`fixture()` 不创建该目录，测试会 ENOENT |
| P1-6 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:382-384`：`elemFile` / `quoteLine6` 已定义，但 `tmp` 与 `formatSpecSha` 在 `scripts/wrap-answer.test.mjs` 中未定义/未导入，AC12 与 AC5 测试仍会 ReferenceError |
| P1-8 | 部分消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:550-561`：`...args` 已修；但仍未覆盖 TC-M4-02/03/08 与 TC-M4-06 的 o7、o3 错 where、`missing:extra` 三项 |
| P1-14 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:653-655`：已改用 `tempExecVersioned({ manifest: null, tasks: 'v9' })`，run 版本与 `from:'v9'` 一致 |

### 本轮仍存 P1

| 编号 | 摘要 | 依据 |
|---|---|---|
| P1-1 | Task 1 跨版本测试无 `manifest.json`，`performanceStats` 不过滤版本，5/4 场景会得到 9 份。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:108-117` |
| P1-4 | Task 2 写 `execution/round-meta.json` 前未创建 `execution/`，测试 ENOENT。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:247` |
| P1-6 | Task 4 测试仍缺 `tmp` 与 `formatSpecSha`，AC12 / AC5 不可运行。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:382-384`；`scripts/wrap-answer.test.mjs:10` |
| P1-8 | Task 5 仍未覆盖 TC-M4-02/03/08 与 TC-M4-06 三项非法语义。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:550-561` |

### 第 4 次结论

**总体结论：打回。** P0 = 0、P1 = 4、P2 = 3。P1-14 已消，`--adopt-version` 解析仍保持已修状态；剩余 4 条均为测试夹具/覆盖缺口，但会让 Task 1、Task 2、Task 4、Task 5 的验证无法按 plan 执行。

## 复审（第 5 次）

> 时点：2026-11-21（第 5 次读取）｜对象：本轮修订后的 plan（Task 1 manifest、Task 2 exec 目录、Task 4 测试头、Task 5 用例）。
> 方法：只复核 P1-1、P1-4、P1-6、P1-8 是否消除，并检查是否引入新阻断；仍为 Read / Grep / Glob 静态核对。
> 计数取数：按本轮复核表统计；P0 = 0、P1 = 1、P2 = 3。

### 上轮 4 条复核

| 编号 | 第 5 次结论 | 依据 |
|---|---|---|
| P1-1 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:104-118`：已写 `execution/manifest.json`（version v9），5/4 场景按 v9 过滤 |
| P1-4 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:249-252`：先 `mkdirSync(exec, { recursive: true })` 再写 `round-meta.json` |
| P1-6 | 仍存在 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:488-494`：`tmp` / `formatSpecSha` 已补，但 Step 3 仍未实现 `readAnchorText` 校验；TC-M3-03 的「引文非锚行原文」无实现落点 |
| P1-8 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:556-601`：已补 TC-M4-02/03/08，非法语义含 o7、o3 错 where、`missing:extra` |

### 本轮仍存 P1

| 编号 | 摘要 | 依据 |
|---|---|---|
| P1-6 | Task 4 Step 3 未说明复用 `scripts/lib/fact-check.mjs` 的 `readAnchorText`；`TC-M3-03` 测试会要求引文与锚行原文比对，但 plan 没有对应实现步骤。 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:488-494`；`docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:113` |

### 第 5 次结论

**总体结论：打回。** P0 = 0、P1 = 1、P2 = 3。P1-1、P1-4、P1-8、P1-14 已消除；仅剩 Task 4 的 `readAnchorText` 实现落点缺失。补齐该步后即可进入可交付复核。

## 复审（第 6 次）

> 时点：2026-11-21（第 6 次读取）｜对象：Task 4 Step 3 的 `readAnchorText` 补充。
> 方法：核对该步是否复用 `scripts/lib/fact-check.mjs` 的单一来源、是否覆盖 TC-M3-03 的失败分支，并检查是否引入新阻断。
> 计数取数：按本轮复核表统计；P0 = 0、P1 = 0、P2 = 3。

### 上轮 P1 复核

| 编号 | 第 6 次结论 | 依据 |
|---|---|---|
| P1-6 | 已消除 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:494`：明确调用 `readAnchorText(anchor, REPO)`，要求 `anchorQuote` 为该行原文子串，否则 exit 2 且错误含 `anchorQuote` 与该行片段；并禁止另写读行逻辑。函数签名见 `scripts/lib/fact-check.mjs:75`。 |

### 新阻断检查

- 未发现新 P0/P1：`readAnchorText` 的 `(anchor, root)` 签名与 plan 调用一致；TC-M3-03 的 `anchorQuote` / 原行片段断言可由该实现满足。
- 仍记录 3 条 P2：P2-7（Task 6 清单写「两个测试」）、P2-9（AC11 用 PowerShell 计数）、P2-10（`checkItemsAgainstScript` 不比较 `na` 的 `why`）；均不阻断交付。

### 第 6 次结论

**可交付。** P0 = 0、P1 = 0、P2 = 3。上轮唯一 P1 已消除，未发现新阻断；剩余 P2 为措辞/口径记录项。

## P2 处置登记（终局）

> 登记主 agent 对 3 条 P2 的处置；本席不改写第 6 次「可交付」结论。

| 编号 | 终局处置 | 依据 | 登记结论 |
|---|---|---|---|
| P2-7 | 已修 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:818`：已写「三个测试文件」 | 关闭 |
| P2-9 | 已修 | `docs/superpowers/plans/2026-11-21-rule-eval-script-first.md:515`：改用 `r.stdout.length` 的 JS 计数 | 关闭 |
| P2-10 | 保留，不修 | `docs/superpowers/specs/2026-11-21-rule-eval-script-first-design.md:136`：一致性判定的落盘规则；主 agent 口径为只比 `status` 与 `satisfied.where`，`na.why` 属自由文本 | 保留登记 |

**终局结论：仍为「可交付」。** P0 = 0、P1 = 0、P2 = 3（其中 P2-7 / P2-9 已修，P2-10 保留登记）。
