# rule-eval 评测轮 SLOW 分析与命名问题核实

> 状态：研究记录，不当规范引用。主题一（SLOW）、主题二～七（六个命名/工程问题）、主题八～十（调度协议矛盾 / 正文与判据矛盾 / 性能优化）、主题十一～十二（积分消耗 / 优化对置信的影响）、主题十三（两套方案的融合与冲突审查）、主题十四（SKILL 正文待改清单）**每个问题按自己的四维（现在的情况 / 造成的原因 / 分析结论 / 修改建议）编写**。修改建议中只有「窗口化调度」以**编排行为**在 20261125124607 轮实测（M9 + M6 的打包规则）；SKILL 正文改造（主题十四 T1–T12）与其余条目均未落地，落地时按条目迁 rules / skills / specs 并回填本文件。
> 对象轮次：roundId `20261125101411-evidence-before-conclusion-four-dim`（strict 轮，specVersion=v14，预算上限 50 未登记用量）
> 报告：`docs/reports/evaluation/rule/20261125101411-evidence-before-conclusion-four-dim/rule-four-dim-report-Qwen3.8-Flash.md`
> 对象轮次二（主题八～十）：roundId `20261125114758-evidence-before-conclusion-four-dim`（同 rule、同 specVersion=v14，模型 DeepSeek-V4.1-Flash）
> 报告二：`docs/reports/evaluation/rule/20261125114758-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md`
> 对象轮次三（调度优化实测）：roundId `20261125124607-evidence-before-conclusion-four-dim`（同 rule、同 specVersion=v14，模型 DeepSeek-V4.1-Flash，整轮 8.9 分钟 PASS）
> 报告三：`docs/reports/evaluation/rule/20261125124607-evidence-before-conclusion-four-dim/rule-four-dim-report-DeepSeek-V4.1-Flash.md`
> 本轮性能评估报告（人工撰写）：`docs/research/20261125105202-rule-eval-slow-analysis/performance-report-20261125124607.md`
> 数据出处均为本仓（retro-skills，feat/rule-agent-shared-infra 分支，2026-11-25 时点）。

## 0 一页导航（2026-11-25 整理）

**一句话结论**：窗口化调度实测 **8.9 分钟、PASS**（基线 14.1 分钟），收益来自四段重叠而非单段提速；其余问题与性能无关，已拆成两份 PRD。

| 想解决什么 | 去读 | 本文件对应章节 |
|---|---|---|
| 性能 / token / 积分 | [性能与成本 PRD](file:///d:/Seed/retro-skills/docs/prd/20261125130630-rule-eval-performance-and-cost.md) | 主题八、十、十一、十三；主题十四的 T1–T6 / T11 / T12 |
| 命名与工程（runId、前缀、目录、index、BOM） | [一致性与命名 PRD](file:///d:/Seed/retro-skills/docs/prd/20261125130630-rule-eval-consistency-and-naming.md) | 主题二～七 |
| 正文与判据矛盾 | 两份 PRD 分工：C1/C6/C7 在性能 PRD，C2/C3/C4/C5 在命名 PRD | 主题九、主题十四 |
| 证据口径与置信边界 | 命名 PRD 的 FR-09 与 Q2 | 主题十二 |
| 历史基线与 SLOW 归因 | 本文件 | 主题一 |

> 本文件是**研究台帐**：保留四维过程、实测数据与冲突审查（含已修正的错误估算）；决策与排期以两份 PRD 为准。

## 主题一：评测轮 SLOW（四维）

### 1.1 现在的情况

| 事实 | 数值 | 出处 |
|---|---|---|
| 顶部状态 | INCOMPLETE（SLOW） | 报告状态行原文「状态：INCOMPLETE（SLOW）」；`--finish` 命令输出「status=INCOMPLETE（SLOW）」 |
| 整轮时长 | 30.0 分钟（1800710ms），超 4 并发 600000ms 档 | 报告 §5 原文「端到端总时长（轮次） \| 30.0 分钟（1800710ms）」；门限定义见 rule-eval SKILL 步骤 7「SLOW 门」 |
| 分段时长 | 理解度 4.4 / 执行度 14.8 / 复述 12.4 / 稳定性 12.6 分钟（各段并行重叠，不可相加） | 报告 §5.1 表 |
| 模型侧数据 | 全部通过：理解度 16/16、执行度 3/3、一次通过 9/9、复述 27/27、稳定性一致、事实为真 13/13 | 报告 §1、§3、§4、§1.2 |
| 调度审计 | verify-scheduling exit 1，报 20 项 IDLE_SPIN；peak=4 | 命令 `node scripts/rule-exec.mjs verify-scheduling --rule evidence-before-conclusion` 输出首行「FAIL IDLE_SPIN acquire queued=12 但 inFlight=1 @0」，末行「verify-scheduling: 20 项缺陷（events=52 sessions=24 peak=4）」 |
| 偏差账 | 28 条：session-timeout 25、manual-reopen 1、reopen 1、generator-fingerprint 1 | 命令 `node -e "...deviations.json..."` 输出「total=28 {"manual-reopen":1,"reopen":1,"session-timeout":25,"generator-fingerprint":1}」 |

一句话：模型质量结论完整可信，流程效率结论被 SLOW 门拦下。

### 1.2 造成的原因

**结构性原因：该模型单 run 时长是历史基准的 3.5 倍**

- 本轮 9 份执行 run 的 duration_ms 复跑：`durations_ms: 160692,161064,161389,168523,168534,239812,296691,296702,296713`（p50=168534ms），取数命令 `node -e` 遍历 `execution/runs/Qwen3.8-Flash/*.json`。
- 基准：DeepSeek 轮执行 run p50 = 48194ms，出处 `docs/prd/20261124141524-rule-eval-process-autonomy.md` §5.2 原文「锚点：执行 run p50 = 48194ms」。
- PRD 的「4 并发 7.5–11 min」估算建立在 48s 级 run 上；对 168s 级 run，93 个作答项 ÷ 4 槽流水线，零返工也约需 19–20 min（估算，按 §1.1 分段扣除返工时段推得）。

**编排返工：三起，同根因「编排方转录 agent 返回文本」**

| # | 事件 | 耗时代价 | 出处（`execution/scheduling.json` 事件时间线） |
|---|---|---|---|
| R1 | P1 首试 3 条复述 exit 1：items 的 satisfied 项缺 `where` | 首试波作废，重试延至 02:37 | 「02:27:12 P1 acquire replay」「02:37:16 P1 acquire replay」（第 2 次占槽）；拒因见报告 §6.2 第 1 条 |
| R2 | P2–P5 共 12 条复述 exit 2：na 项缺 `why` | 4 槽空占 7.2 分钟 | 「02:30:01 P2 acquire replay」→「02:37:16 P2 release replay」 |
| R3 | T3 稳定性答卷未落盘（`stab-v3-answers.json` 为 0 字节），重派 | 重派 2.2 分钟 + 排队等待 | 「02:41:36 T3 acquire stability」→「02:43:45 T3 release stability」；0 字节为当日实测（`Get-Item` size=0） |

反证：P6–P9 改为「agent 直接把 items 写进文件、派发文本写明 where/why 规则」后，12 条一次通过，一波仅 2.3 分钟：「02:38:27 P9 acquire replay」→「02:40:47 P9 release replay」。

**登记口径错误：IDLE_SPIN 20 项为假报**

`slot-acquire --queued` 填值时把同批已派发未返回的任务也计入队列，判据「queued>0 且 inFlight<4」被误触发；实际 4 槽持续满载（peak=4，见 §1.1 调度审计行出处）。属编排登记错误，非真实空转。

### 1.3 分析结论

1. SLOW ≈ 2/3 是模型固有速度（168s/run vs 48s 基准），1/3 是编排返工（约 10 分钟增量）；两者叠加使 30 min 远超 10 min 目标。
2. 返工三起同根：编排方手工转录 agent 输出（漏 `where`、漏 `why`、漏落盘）。P6–P9 的「agent 直写文件」模式已在本轮内验证可消除该类返工。
3. 对慢模型，现行 SLOW 门（固定 600s/780s）与 <10 min 目标永远拦红，会把「编排已优化」与「模型本来就慢」混在一个状态里，掩盖真实编排问题。
4. verify-scheduling 的 IDLE_SPIN 判据本身不误——误在编排方填错 `queued`；但技能文档未定义 `queued` 口径，属文档缺口。
5. 模型质量与编排质量在本轮数据中是可分离的：四维样本全过（§1.1 表），SLOW 只约束流程效率结论的外推。

### 1.4 修改建议

> 本节 S1–S5 已并入 §13.4 统一方案（S1→M4、S2→M8 限定、S3→M3、S4→M6、S5→M10），保留作分析底稿；执行以 M 清单为准。

| # | 建议 | 落点 | 预期收益 |
|---|---|---|---|
| S1 | 复述/稳定性派发一律要求 agent 直接写产出文件（items JSON / 答卷 JSON），编排方不转录 | rule-eval SKILL「会话级编排协议」步骤 6 派发纪律 | 消除 R1–R3 类返工（~10 min/轮） |
| S2 | 落账前预检：把本轮 `.session/rule-eval-20261125/fix-items.mjs` 的校验（status 与脚本一致、na 带 why、satisfied 带 where）固化为 replay 前置步骤 | rule-eval SKILL 失败补步表，或 `rule-exec.mjs` 加 `replay --dry-run` | exit 1/2 拒收变本地修复，不占槽 |
| S3 | `buildReplayInput` 输出要求行补 where 词汇表（o1→anchor、o2→applicability、o3→target、o4→numbersCommand、o5→missReport、o6→authorization），现文只写「satisfied 给 where（该义务的字段名）」 | `scripts/rule-exec.mjs` 渲染函数（原文见该文件「## 输出要求」段） | 消除 R1 类返工 |
| S4 | SKILL 定义 `slot-acquire --queued` 口径 =「就绪队列中尚未派发的任务数」 | rule-eval SKILL 编排协议节 | 消除 IDLE_SPIN 假报 |
| S5 | SLOW 门按该模型执行 run 实测 p50 折算（如 `max(600s, 3×p50×波数)`），或在报告状态行分列「模型速度因子 / 编排因子」 | rule-eval spec（PRD G6 口径修订），须用户拍板 | 慢模型轮给出公平判定，返工信号不被淹没 |

## 主题二：understanding manifest 由谁生成（Q1）

### 2.1 现在的情况

`understanding/manifest.json` 每次 record/judge 落账时被整体重写；写入方 [rule-run.mjs](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L430) L430 原文 `writeJson(manifestPath, manifest)`。AI 不经手该文件的任何增删改。

### 2.2 造成的原因

用户观察到 manifest 内容频繁变化（runIds 追加、statusEvidence 更新），怀疑是 AI 生成，进而担心 AI 维护推高 token 与格式毛刺。实际维护方是脚本的确定性 `JSON.stringify` 全量重写。

### 2.3 分析结论

前提不成立：manifest 不是 AI 生成的，不存在「AI 编辑账本的 token 消耗与格式毛刺」问题。仓内真实的格式毛刺另有成因（见主题三）。

### 2.4 修改建议

无——不改。

## 主题三：rule-exec.test.mjs 首行 BOM 叠罗汉（Q2）

### 3.1 现在的情况

- 工作区文件头连续 10 个 BOM（复跑命令输出 `leading-BOM-count=10`，size=137857）；git HEAD 8 个（`git show` 输出 `HEAD BOM=8`），创建提交 `3ca5c29` 起即带。
- 全仓扫描 `files-with-BOM=27`：多数 1 个（`.session` 派发件、历史 sdd 产物），本文件是唯一 8+ 的源文件。
- 影响实测：`node --check` exit=0（V8 视 U+FEFF 为空白，运行无恙）；但 Read 工具报「file exists but the contents are empty」，IDE 首行显示一串不可见字符。

### 3.2 造成的原因

PS5 `Out-File -Encoding UTF8` / `Add-Content` 每次写入或追加都带一个 BOM，多次追加叠加成 8–10 个。规范早已存在：carrier-conventions `references/powershell-encoding.md`「PowerShell 5.1 写文本文件禁用 `-Encoding UTF8`（会写 BOM）」。

### 3.3 分析结论

属实，要改。成本不是执行错误而是工具/人误读：Read 误报空文件直接干扰本次会话排障，IDE 乱码影响 review。

### 3.4 修改建议

1. 剥 `rule-exec.test.mjs` 前导 BOM（保留正文）；git 内其余带 BOM 文件（sdd 历史产物）一并剥；`.session/` 不进 git 可不管。
2. `npm run check` 加「源文件零 BOM」门防复发。
3. 状态：方案一致，待确认执行。

## 主题四：runId 文件名里的日期时间戳（Q3）

### 4.1 现在的情况

- runId 形态 `<qid|tid>-<yyyymmdd>-<NN>`，定义锚：[2026-11-16-rule-four-dim-test-design.md:218](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-16-rule-four-dim-test-design.md#L218)「### 4.4 `runs/<runId>.json`」，格式**由示例隐含**（L222 原文 `"runId": "C01-20261116-01"`，§4.5 manifest 示例 L259–260 同形态），无散文式定义——检索 `yyyymmdd|当日序号` 在 specs 0 命中的原因即此。
- 各模型目录现仅单日期（复跑输出：DeepSeek/GLM=20261124、Qwen=20261125，各 48 文件）——对现存文件，日期在同目录内没有起区分作用。
- 序号计数式（[rule-run.mjs](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L88) L88 原文 ``startsWith(`${questionId}-${date}-`)``）以「当日」为域；GLM 序号 04–06 接在 DeepSeek 01–03 后，证明同日内已跨模型全局递增。
- 判分数据链从不读文件名日期：轮归属在 JSON `roundId` 字段、时间在 `executedAt`、独立性在 `sessionId`。

### 4.2 造成的原因

spec §4.4 示例把日期编进 runId，序号计数域随之定为「当日」；「隔天重跑不撞名」靠日期承担，而序号语义（当日计数）又反过来依赖日期存在——两者互为锁扣。

### 4.3 分析结论

**两轮往复后采纳用户观点，技术结论一致。** 往复记录：第一轮我举证「删日期不改计数式则隔天重跑撞旧文件」；用户追问「和什么撞名」后修正——只删字段不改计数式才撞（seq 归零重数），**日期与计数域同改（全局 max+1）则不撞、逻辑成立**，日期是第二份真相。剩余的是纯工程成本。

顺带发现既有缺陷（与日期无关、现行已存在）：seq 用「计数+1」而非「最大序号+1」——`rule-clean --model` 删 01–03 后剩 04–06，同日再 record → seq=3+1=4 → 撞已有 `C01-20261124-04` 并覆盖。改造时应一并改 max+1。

### 4.4 修改建议

目标形态 `<qid|tid>-<NN>`，NN = 该题/任务全部历史 run 的最大序号 +1。以下为穷举扫描（Grep `runId` 全 scripts 436 处/14 文件 + 格式正则 + docs）的分类清单，未实施：

**必改——生成逻辑（2 处）**

| 位置 | 内容 |
|---|---|
| [rule-run.mjs](file:///d:/Seed/retro-skills/scripts/rule-run.mjs#L87-L88) L87–88 | `const date = today()` + seq 当日前缀计数；L67 注释「runId = <qid>-<yyyymmdd>-<当日序号>（spec §4.4）」一并改 |
| [rule-exec.mjs](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L375) L375、L411 | 同构；L355 注释同改 |

**必改——格式定义文档（3 处 + §4.4 锚）**

| 位置 | 原文 |
|---|---|
| [2026-11-23-rule-eval-state-probe-design.md:33](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md#L33) | 「runId 只含题/任务 + 日期 + 序号」+ 配套 testcase 同名文件 :26 |
| [2026-11-20-rule-eval-multi-model-design.md:74](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-20-rule-eval-multi-model-design.md#L74) | 「runId 生成规则不变（当日序号 seq 仍按全量计数）」——防两模型同日互覆的论据随日期消失，需改写为全局计数论证 |
| [2026-11-19-rule-eval-hygiene-design-testcase.md:19](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-19-rule-eval-hygiene-design-testcase.md#L19) | 「形如 `T01-20261118-10`」示例 |
| 11-16 spec §4.4/§4.5 示例（锚见 §4.1） | 与上行同批改示例形态。历史 PRD（flat-layout PRD:37「id 天然带日期……下沉后不会重名」）按 docs-placement 封存不改，其论证由全局序号接替即可成立 |

**必改——测试夹具（7 文件）**

`rule-run.test.mjs:572`（正则 `C01-\d{8}-\d{2}`）、`rule-exec.test.mjs:2088`（`T01-\d{8}-01`）、`rule-clean.test.mjs:40-42`、`rule-report.test.mjs:534/545/1130/1690-1723`、`lib/rule-eval-state.test.mjs:35/206`、`check-exec-submissions.test.mjs:33/76`。注意 `rule-run.test.mjs:573`「不得出现日期目录」断言的是 legacy `runs/<日期>/` 目录布局，与 runId 无关，**不得误删**。

**必改——存量数据迁移（252 文件 + 4 账本）**

| 对象 | 数量 | 改什么 |
|---|---|---|
| `understanding/runs/<model>/*.json` | 144 | 文件名 + JSON 内 `runId` 字段 |
| `execution/runs/<model>/*.json` | 27 | 同上 |
| `execution/replays/<model>/*.json` | 81 | 文件名前缀（`<runId>-Pn.json`）+ 内 `runId` 字段 |
| `understanding/manifest.json` | 1 | `runIds` 数组 + `statusEvidence` 相对路径（含文件名） |
| `execution/manifest.json` | 1 | `runIds` + `runs[].runId` |
| `execution/submissions/<model>/*.json` | 27 | 仅内 `linkedRunId` 字段 |

迁移校验复用 flat-layout 既有模式（G4/AC10：迁移前后 runId 集合一致、statusEvidence 目标存在、重跑 no-op）。

**不改（防错改清单）**

- 格式无关引用：`rule-exec.mjs:481/489` 与 `rule-run.mjs:555` 的 `${runId}-` 前缀匹配（两位补零 + `-` 定界无歧义）、`lib/rule-eval-state.mjs:112-116` `findRunAny`、`rule-clean.mjs` deletedRunIds、`check-exec-submissions.mjs:39-96` linkedRunId、`rule-report.mjs`（无格式解析）
- legacy 日期目录逻辑：`rule-run.mjs:466/470/596`（`ROUND_RE`、`flattenEvidence` 的 `runs/\d{8}`）处理旧目录层，勿动
- 不含 runId 的账：`timing/<model>/<roundId>/**`、`scheduling.json`、`replay-slim.json`（flat-layout spec:193 原文「不含 runId」）、`rule-hash.json`、`eval-run.json`
- 文档占位（SKILL/references 均 `<runId>` 占位符）；历史报告 `docs/reports/` 封存

工作量 = 2 生成器 + 4 定义文档 + 7 测试文件 + 252 数据文件迁移脚本 + 1 个顺带缺陷修复（max+1）。状态：技术结论一致，改不改待拍板（与主题五、六、七同决策）。

## 主题五：submissions 的 `v14--` 版本前缀（Q4）

### 5.1 现在的情况

- 提交账文件名 `v14--T01-E1-01.json`，前缀与 JSON 内第 7 行原文 `"specVersion": "v14"` 信息重复。
- submissionId 本身不含版本（[rule-exec.mjs](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L381) L381 原文 ``const submissionId = `${taskId}-${safeName(executorId)}-${String(attempt).padStart(2, '0')}` ``），且 L376 注释原文「attempt 以 (taskId, executorId, specVersion, modelId) 为键递增……换轮或换模型重置」——升 v15 后必然再次产生 `T01-E1-01`。
- `rule-clean.mjs` 无按版本清理逻辑（Grep `specVersion|version` 仅命中 superseded 目录跳过 2 处）；现行机制下升版本而正文未变时，新旧版本文件同名共存，前缀是文件名层唯一防覆盖分区。
- 前缀是旧目录层的扁平化残留：hygiene spec:59 记载旧布局 `submissions/<版本>/<模型>/`，flat-layout spec:300 定义现形态「提交账落在 `execution/submissions/<模型>/<specVersion>--<submissionId>.json`」。

### 5.2 造成的原因

attempt 按版本重置是一次通过门的判分语义（SKILL 原文「本 specVersion 内无法补救，需升 specVersion 重跑」依赖它），版本不能折进 attempt；目录扁平化时把 `<版本>/` 目录压成了文件名前缀。

### 5.3 分析结论

**初判保留被用户反驳后修正，收回三个顾虑**：

- 「仓内审计链」：取数命令 `git ls-files tools/docgen/models/rules/jsons/evidence-before-conclusion/` 输出 `tracked-files=283`（数据全量在 git 管理）；`git check-ignore` exit=1。`git log --oneline -- …/execution/submissions/` 含先例提交「8b43921 chore(docgen): 删除 evidence-before-conclusion 规则的旧运行结果文件」——项目事实上已按「删旧账 + git 留史」运作。
- 「superseded 留痕反证」：该机制系同版本内替换错误证据，与跨版本归档场景不同，第一轮引用属类比失当。
- 「未提交丢失」：降级为机制细节，清理命令前置「工作区干净」门即可消解。

修正结论：`v14--` 前缀与 runId 日期同构，统一原则 = **分区信息外移到 git 历史与 JSON 字段（`specVersion`、`roundId` 已在文件内），文件名只留最小业务 ID**。判分不受影响的依据：一次通过门与执行度判定只按当前版本圈定（rule-exec.mjs L251 原文「不按轮圈定会让历史返工污染新一轮的一次通过判定」）。

### 5.4 修改建议

去前缀与主题四同批实施，配套要件三条：① rule-clean 加版本维度 + `--init`/`--reopen` 检测 manifest.version 与 tasks.json 版本不一致时先清（复用 rule-clean.mjs:385–405 裁账重算逻辑）；② 清理前置 git 工作区干净门；③ 序号 max+1 全局计数（主题四缺陷顺带修）。状态：待拍板。

## 主题六：报告目录按时间戳分区（Q5）

### 6.1 现在的情况

- 报告目录 `<stamp(startedAt)>-<id>-four-dim`（SKILL 步骤 1 原文「它建 `<stamp(startedAt)>-<id>-four-dim/`」）。同一 v14 配置的三份报告散在三处：`20261124115853-…`（DeepSeek，PRD §5.2 锚引用）、`20261124125847-…`（GLM，PRD §1 P-A 引用）、`20261125101411-…`（Qwen 本轮）。
- 目录 = 一轮的封存单元：本轮目录实测 3 文件（run.json、budget.json、报告 md），startedAt/finishedAt/SLOW 判定全是轮级口径。
- roundId = 目录 basename，且是数据链活跃锚：`timing/<model>/<roundId>/` 实测路径存在、每份 run/submission JSON 的 `roundId` 字段（`C01-20261125-01.json` L8 原文 `"roundId": "20261125101411-evidence-before-conclusion-four-dim"`）、`lib/session.mjs` currentRoundId 均引用它。

### 6.2 造成的原因

`--init --model M` 每模型开一轮（三目录的直接成因）；`--reopen`/`--abandon` 后同模型同版本也会有第二轮；报告文件名 `rule-four-dim-report-<model>.md` 只到模型粒度，同模型两轮同目录会覆盖——所以目录必须到轮粒度，戳因此进了目录名。

### 6.3 分析结论

用户诉求（按配置 version 聚合）成立，但**与前两问性质不同：此处的戳不是冗余分区信息，是「轮」的身份本身**。按 version 分目录后戳删不掉，只是从顶层目录名挪到轮子目录名。

### 6.4 修改建议

可行形态：

```
docs/reports/evaluation/rule/<id>/<specVersion>-four-dim/<stamp>-<model>/
```

改动面（比主题四/五重）：`rule-report.mjs` 目录创建与指针；roundId 与目录名解耦后新字段形态需定（引用方见 §6.1）；存量目录迁移。状态：待拍板。

## 主题七：版本级统一报告 index（Q6）

### 7.1 现在的情况

- [rule-report-index.mjs](file:///d:/Seed/retro-skills/scripts/rule-report-index.mjs) 生成的是**轮内**产物清单（存量唯一一份 index.md 的 L8–10 全为目录内相对链接）+ 跨模型一致率表。
- 触发条件 SKILL.md:244 原文「模型数 ≥3：`node scripts/rule-report-index.mjs --dir <该文件夹>` 生成 `index.md`；不足 3 个跳过」——后三轮单模型无 index 属规则内跳过。
- 「按 version 跨轮聚合」的 index 机制现在不存在。

### 7.2 造成的原因

现行 index 为「多模型采集」设计（一轮内多模型才需要产物清单），跨轮聚合视图从未立项；单模型轮 + 每模型一轮的现状使其触发条件几乎永不满足。

### 7.3 分析结论

版本级 index 是主题六改造的**新产物，不是修改对象**；轮内 index 只引同目录相对路径，目录层级挪动无感、不用改。版本级聚合与模型数无关，顺带填掉「单模型轮永远没索引」的缺口。

### 7.4 修改建议

1. 版本级 index 落 `<id>/<version>-four-dim/index.md`，每轮一行（模型、startedAt、状态 PASS/FAIL/INCOMPLETE(SLOW)、报告链接），数据源为各轮 `run.json`，扫子目录拼出。
2. `rule-report-index.mjs` 加版本目录模式；SKILL.md:244 触发条款改写；存量唯一一份轮内 index.md（20261120194500 目录）随主题六迁移。
3. 生成时机建议挂 `--finish` 自动重生成，避免复刻「机制存在但没人跑」。
4. 状态：待拍板（依附主题六立项）。

## 主题八：调度协议与阻塞派发不匹配（本轮 SLOW 的编排根因）

### 8.1 现在的情况

| 事实 | 数值 | 出处 |
|---|---|---|
| 对象轮整轮时长（20261125114758） | 14.1 分钟（848905ms） | `docs/reports/evaluation/rule/20261125114758-evidence-before-conclusion-four-dim/run.json` 的 `durationMs` |
| 顶部状态 | INCOMPLETE（SLOW） | 同目录报告状态行「状态：INCOMPLETE（SLOW）」 |
| 四段时长 | 理解度 4.2 min（252539ms）/ 执行度 3.5（210609）/ 复述 3.7（219262）/ 稳定性 1.2（70726） | 报告二 §5.1 表 |
| 四段相加 vs 整轮 | 753136ms vs 848905ms（空档 95769ms） | 上两行相减 |
| 调度形态 | U3 → E（3 波×3）→ P（4 波）→ S3，段间串行 | `execution/scheduling.json` 事件：U 首波 03:48:22、E 首波 03:52:53、P 首波 03:56:52、T 首波 04:00:52 |
| 同模型更早一轮 | 7.5 分钟（452289ms），四段相加 12.8 分钟 > 整轮 | `docs/reports/evaluation/rule/20261124115853-…/run.json` 与同目录报告 §5.1 |
| 旧轮复述记账形态 | 27 个计时键写于 1.2 秒内、无 `endedAt` / `durationMs` | `execution/timing/T01-20261124-01-R1.json` 的 `startedAt`=2026-11-24T04:05:04.879Z → `T03-20261124-03-R3.json`=04:05:06.049Z |
| 最新一轮（20261125124607，窗口化） | **8.9 分钟（533925ms），状态 PASS** | 报告三 §5.1 与同目录 `run.json` |
| 最新一轮四段 | U 159950 / E 249031 / P 244885 / S 83072 ms，相加 736938 > 整轮 533925 | 报告三 §5.1 |

一句话：20261125114758 比同模型更早的 7.5 分钟轮慢 6.6 分钟，但四段作业量几乎相同（12.6 vs 12.8 分钟），差异全在「重叠」上；把四段放进同一窗口后，最新一轮实测 8.9 分钟、PASS，四段相加 12.3 分钟仍大于整轮，重叠得到验证。

### 8.2 造成的原因

1. **正文两处描述调度、措辞不同**：「评测顺序」是 `0.→7.` 带编号的流水线；「会话级编排协议」要求 LPT 队列、不攒批。执行者照编号跑，就退化成串行。
2. **派发原语是阻塞批**：一次工具调用发出的 N 个会话必须全部返回才能看到结果，无法「谁返回谁补位」。协议按非阻塞模型写，没有定义阻塞下的补位形态。
3. **把呈现顺序当执行顺序**：报告的段落顺序（§3 理解度 → §4 执行度）被当成了执行顺序。
4. **上一轮 7.5 分钟不是可比基准**：其 27 份复述的计时键集中在 1.2 秒内且无时长，属编排方批量补账；严格轮改为逐会话真实计时后，这部分成本才暴露。

### 8.3 分析结论

1. 协议在「目标与不变量」上清楚（≤4 槽、LPT、不攒批、P 依赖 run accepted），缺的是「阻塞派发下的窗口」定义。
2. 按本轮会话实测重算：U 3×252.4 + E 631.0 + P 691.4（含返工 139.3）+ T 211.9 = **2291.6 会话秒**；4 槽满负荷的理论下界 **573 秒（9.5 分钟）**，剔除复述返工后 **538 秒（9.0 分钟）**。该下界假设「连续补位」；阻塞批的墙钟按「各批最大成员之和」计，可行下界见 13.3 P3（约 619 秒）。
3. 此前口算的「6.5–7 分钟」不成立：那是把段跨度当会话时长再除以 4，漏了并行会话的累计量。连续补位下界 9.0–9.5 分钟；阻塞批按各批最大成员计，按上一轮会话时长约 **10.3 分钟**——但该下界随会话时长走：按 20261125124607 实测（U 段 160 秒）打包后为 **8.9 分钟且 PASS**。
4. 旧轮 7.5 分钟不可作为目标：其中至少一段（复述）不是真跑出来的；本轮 8.9 分钟是真跑结果，可作新基线，但要注明其中约 1.5 分钟来自理解度段的当日速度优势。

### 8.4 修改建议

> 本节 S6–S10 已并入 §13.4（S6→M6、S7→M2、S8→M2、S9→M7、S10→M2），保留作分析底稿。

| # | 建议 | 落点 | 预期 |
|---|---|---|---|
| S6 | 定义「调度窗口」：窗口容量 = min(4, 就绪队列长度)；窗口内按 LPT；窗口返回即组下一窗；窗口内至少覆盖 2 个不同 kind；每 acquire 带 `--queued=<组窗时队列剩余>` | rule-eval SKILL「会话级编排协议」 | 串行变重叠 |
| S7 | 「评测顺序」节加定位句：编号是门与依赖、不是时间线；报告段落顺序不代表执行顺序 | rule-eval SKILL「评测顺序」 | 消除本轮读法错误 |
| S8 | 给出唯一第一动作：列作业 → 删未就绪 → LPT 排序 → 取前 4 个一次性派发 | rule-eval SKILL | 执行者不需要自行合成并发模型 |
| S9 | 把「不攒批」「禁止超发」等否定句改成可判句（如上表 S6），反例迁到 `verify-scheduling` 机检（`UNDERFILL` / `WINDOW_SINGLE_KIND`） | SKILL + `scripts/rule-exec.mjs` | 不靠自觉 |
| S10 | 调度描述单一来源：「评测顺序」只写产物与门，调度只在「会话级编排协议」写一次 | rule-eval SKILL | 不再两处各说一半 |

---

## 主题九：技能正文与工具/判据的七处矛盾

### 9.1 现在的情况

| # | A 处（正文） | B 处（正文 / 代码） | 冲突点 | 后果 |
|---|---|---|---|---|
| C1 | 「预算门只拦 `--finish`，不拦 `record` / `replay` / `judge`」 | 命令表：`slot-acquire`「占槽前查预算（`spent ≥ limit` → exit 2 `BUDGET_EXCEEDED`）」；[rule-exec.mjs:1939](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1939) `if (Number.isFinite(budget?.limit) && (budget.spent ?? 0) >= budget.limit)` | 预算到底拦不拦派发 | 按 A 理解会在预算耗尽后继续派发，每个 acquire 撞 exit 2 |
| C2 | 步骤 6「复述方只看清单（清单生成失败时回退整条规则）」 | [rule-exec.mjs:1650](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1650) `const mode = flags.mode ?? 'full'` | 默认是清单还是整条规则 | 本轮 27 份复述全部 full，与正文描述相反 |
| C3 | 报告 §5「复述瘦身…used=true」 | [rule-report.mjs:671](file:///d:/Seed/retro-skills/scripts/rule-report.mjs#L671) 直接读 `execution/replay-slim.json`；该文件无 roundId，时间戳 2026-11-25 10:38（上一轮） | 瘦身状态不分轮 | 报告把上一轮状态记到本轮（本轮 `used=true` 为假） |
| C4 | 产物规范「一次测试一个文件夹；一文件夹多模型多份报告」 | [rule-eval-state.mjs:250-253](file:///d:/Seed/retro-skills/scripts/lib/rule-eval-state.mjs#L250-L253) 最新目录缺任一完整模型报告即 `stale` | 一轮一目录 vs stale 判据 | 按规范只出本模型报告，收尾后立刻 `report: stale` |
| C5 | 「要素层错误……不写 `submissions/`、不计 attempt」 | 「缺 note 的拒收仍会落账」 | 哪些拒收落账 | 读者以为包壳拒收也能补写 note（实际不落账、写不了） |
| C6 | 顶部状态公式五项：理解度 + 执行度 + 放行线 + 语义可核门 + token 阈值 | SLOW 段「→ 状态行 `INCOMPLETE（SLOW）`」 | 公式漏时长项 | 本轮三项全达标却 INCOMPLETE，读者找不到依据 |
| C7 | 作业清单预计时长：U 2.5–3.5 min / E 50–90 s / T 60–90 s / P 30–45 s | `slot-release` 超时线：U 4 min / E 2 min / T 2 min / P 1.5 min | 余量仅 30–45 秒 | 本轮三个 U 会话 252 秒（超 12 秒）即记 `session-timeout`，正常偏慢也进偏差账 |

### 9.2 造成的原因

- 同一机制在多处描述，新增条款时只改了一处（C1/C2/C6）。
- 报告与判据读的是全局文件，没有按轮隔离（C3/C4）。
- 否定式规则（「只拦」「不写」）没有配可判边界，留下解释空间（C5）。
- 预计时长与超时线分别维护，缺少「超时线 = 估计上限 × 系数」的约束（C7）。

### 9.3 分析结论

1. C1、C2、C6、C7 是正文自身问题，改文档即可；C3、C4 是数据与判据层缺陷，要动脚本；C5 是措辞歧义。
2. 七处都不影响本轮模型质量结论（四维样本全过），但会让下一轮执行者走岔，且 C3/C4 会让"做对了也显示 stale/used"。
3. C7 不是逻辑错，是信号被噪声稀释：阈值贴着估计值写，真正的异常会被正常的偏慢淹没。

### 9.4 修改建议

| # | 改法 | 类型 | 优先级 |
|---|---|---|---|
| C1 | 改为「预算门拦 `--finish` 与 `slot-acquire`，不拦已派发会话的 `record` / `replay` / `judge`」 | 文档 | 高 |
| C2 | 二选一：把默认改成 slim，或把正文改成「默认 full，`--mode slim` 才瘦身」 | 文档（或默认值） | 高 |
| C3 | `replay-slim.json` 按 roundId 分键；报告只读本轮 | 脚本 | 中 |
| C4 | stale 判据改为「目录内存在本轮模型的报告即 current」；不得靠复制他轮报告凑数 | 脚本 | 中 |
| C5 | 改为「只有落账的拒收需要 `--note`；包壳拒收不落账、无需 note」 | 文档 | 高 |
| C6 | 状态公式补一项「整轮时长 ≤ SLOW 阈值」 | 文档 | 高 |
| C7 | 超时线按估计上限 ×1.5 设（U 5.25 min 等），或把估计区间收窄后再对齐 | 文档 + `slot-release` 常量 | 低 |

---

## 主题十：性能优化建议（质量不变量约束下）

### 10.1 现在的情况

| 事实 | 数值 | 出处 |
|---|---|---|
| 整轮 | 14.1 分钟（848905ms） | 报告二 §5.1 |
| 各段实测 | U 252539 / E 210609 / P 219262 / S 70726 ms | 报告二 §5.1 |
| 会话秒累计 | 2291.6 s（U 757.3 + E 631.0 + P 691.4 + T 211.9） | 逐会话计时文件 `execution/timing/DeepSeek-V4.1-Flash/20261125114758-…/<kind>/<sessionId>.json` 的区间求和 |
| 复述波次 | 4 波（P1–P3、P4–P6、P7–P9、P10–P13），前三波各有 2 份被拒 | 报告二 §6.2 与 `replays/DeepSeek-V4.1-Flash/` 文件清单 |
| 空档 | 段间 95769ms | 四段相加与整轮相减 |
| 同模型新一轮（调度优化后） | **8.9 分钟（533925ms），状态 PASS** | 报告三 §5.1 |
| 该轮各段 | U 159950 / E 249031 / P 244885 / S 83072 ms（四段相加 736938 > 整轮 533925） | 报告三 §5.1 |
| 该轮复述 | 17 个会话、27 份落账、17 次判定被拒（拒因均为 o6 例外误读） | 报告三 §6.2 与本会话 `replay` 退出码记录 |

### 10.2 造成的原因

1. **段间串行**：四段各自等齐再进下一段，而不是同池补位。
2. **未打满槽**：执行段 3+3+3，第 4 槽空转（单波 51 / 108 / 51 秒）。
3. **返工落在关键路径**：复述前三波各 2 份因义务 6/4 的例外误判被拒，串行时直接加时长（P 段 4 波共 219 秒）。
4. **编排方往返**：每段之间生成派发件、逐份复读回显，形成 95.8 秒空档。

### 10.3 分析结论

**质量不变量（不得触碰）**：48 份理解作答（3 会话×16 题）、9 份执行提交（3 任务×3 执行者）、27 份复述（每 run 3 份、三个互异会话、full 输入、AI 判 o1–o6）、9 个稳定变体（3 会话×3 任务）全部保留；不用 `--semantic` 替代 AI 六项判定；不做绑定本 rule 字段的 lint。

**可优化**：只有排布与落账方式。按 10.1 的会话秒算，连续补位下界 573 秒（9.5 分钟）、剔除返工 538 秒（9.0 分钟）；但派发是阻塞批，墙钟按各批最大成员之和计，按上一轮会话时长的可行下界约 **619 秒（10.3 分钟）**（见 13.3 P3）。

**实测（20261125124607）**：按同一打包规则落地后，整轮 **533.9 秒（8.9 分钟）、状态 PASS**，四段相加 736.9 秒反而大于整轮——重叠生效。注意：该轮理解度段 160 秒（上一轮 252 秒）含**当日速度差异**，约 1.5 分钟的收益不能归因于调度。

**结论**：目标修正为「稳定 ≤10 分钟，允许按当日速度波动」。本轮 8.9 分钟已进门，但按上一轮会话时长推算的打包下界仍是 10.3 分钟，因此**不能承诺每次都 PASS**；波动时的预案仍是三条：改门（M10）、减会话秒数、非阻塞派发。

### 10.4 修改建议

> 本节 W1–W5 已并入 §13.4（W1→M11、W2→M9、W3→M8、W4→M12、W5→M10），保留作分析底稿。

| # | 建议 | 预期 | 风险 |
|---|---|---|---|
| W1 | 单池 4 槽 + LPT + 不设阶段栅栏（同 S6/S8） | 实测 14.1 → **8.9 分钟（PASS）**；按上一轮会话时长推算 10.3–12 | 无（判据不动） |
| W2 | 执行 4+4+1 打满槽 | 省 1 个波次（约 50 秒） | 无 |
| W3 | 批量落账与预检：`record --file` / `replay --file` / `judge --file`；只查被拒项；派发件一次预生成 | 省空档与返工（约 1–2 分钟） | 无 |
| W4 | 复述首波即用「三态机械口径」派发（把例外条件与字段对应关系写进复述输入） | 返工率归零（省 139 会话秒） | **C 档**：弱化独立读回；与 S3（仅字段词表，不改三态）分开，见 13.3 P2 |
| W5 | SLOW 门按模型实测 p50 折算，或状态行分列「模型速度因子 / 编排因子」 | 慢模型公平判定 | 须用户拍板（同 S5） |

补充：W1+W2+W3 已在 20261125124607 轮组合落地，实测 **8.9 分钟 PASS**；W4 属 C 档（本轮未采用），17 次复述拒收全部被池吸收、未堵关键路径。

---

## 主题十一：本轮积分消耗 109（账面 0）

### 11.1 现在的情况

| 事实 | 数值 | 出处 |
|---|---|---|
| 平台账单 | 109 积分 | 用户口述（2026-11-25 本会话）；仓内无账单字段 |
| 本轮预算账本 | `limit=50`、`spent=0`、`entries=[]` | `docs/reports/evaluation/rule/20261125114758-evidence-before-conclusion-four-dim/budget.json` |
| 报告积分行 | 「实测 0 / 估算 0 / 上限 50；未登记用量」 | 报告二 §5 |
| 本轮 AI 调用数 | 28（U3 + E9 + P13 + T3，其中 P10–P13 为返工） | `execution/timing/DeepSeek-V4.1-Flash/20261125114758-…/<kind>/` 会话计时文件计数 |
| 历史基线 | Qwen3.8 v9：39 调用 / 49 积分 / 12.1 min；DeepSeek（20261121114525）：46 积分 / 13.2 min | `docs/research/20261124142000-rule-eval-open-questions/prd-review-time-and-credit.md` §4.1 表（L56-L60） |
| 历史换算率 | 49 积分 / 39 调用 ≈ 1.26 积分/调用（估算锚点） | 同上 §4.3（L84） |
| 已登记 token 口径 | 字符 55713 / 8292；折算 16016 估算（57 份作答） | 报告二 §5 |
| 预算门位置 | `slot-acquire` 占槽前检查 `spent ≥ limit` | [rule-exec.mjs:1939](file:///d:/Seed/retro-skills/scripts/rule-exec.mjs#L1939) |
| 新一轮账本（20261125124607） | 同样 `limit=50`、`spent=0`、`entries=[]` | `docs/reports/evaluation/rule/20261125124607-…/budget.json` |

### 11.2 造成的原因

1. **未记账**：技能规定「不得把 token 估算自动换算成积分」，需手工 `--add-credits`；上一轮一次未调，`spent` 恒 0，50 上限全程未触发。20261125124607 轮同样为 0——收尾后才想起，而 `--add-credits` 只对活动轮生效，说明这是流程缺口而非偶发。
2. **增量不在评测会话**：本轮 28 次调用，按历史换算率约 35 积分；账单 109，缺口约 74 积分。
3. **缺口发生在会话之外**：编排主线程整读大文件（manifest 28KB、scheduling 500 行、两份 25KB 报告）、40+ 轮每轮重发历史；以及评审后的分析讨论（读报告、写本文档）。
4. **返工叠加**：8 份复述被判不一致 → P10–P13 四个额外会话与四份派发件。

### 11.3 分析结论

1. 109 无法精确拆分，原因是仓内没有账单字段——上一份研究已写明「积分是仓外账单值，本仓无字段可复核」（同文件 L62）；这是机制缺口，不是算不出来。
2. 按历史换算率反推：会话部分约 35 分（约 32%），会话之外约 74 分（约 68%）；后者含编排开销与评审后讨论，**不属于四维评测本身**。
3. 若按技能要求逐窗记账，109 > 50 会在 `slot-acquire` 处被 `BUDGET_EXCEEDED` 拦下，本轮跑不到收尾——「能跑完」本身就是记账缺失的结果。
4. 此前口算的「主线程占 85%」应修正为「约三分之二」；两种说法都是估算，但后者有历史换算率作锚。

### 11.4 修改建议

> 本节 G1–G6 已并入 §13.4（G1→M1、G2/G3/G5/G6→M13、G4→M3/M8），保留作分析底稿。

| # | 建议 | 预期 |
|---|---|---|
| G1 | 每窗口结束调 `--add-credits` 记账；预算门才生效 | 能拦截超支，并产生可拆分的账 |
| G2 | 不整读大文件：manifest / scheduling / 报告用 Grep 或 `node -e` 只取所需字段 | 主线程降 30–40% |
| G3 | 合并轮次、独立操作一次并行发出 | 再降 10–20% |
| G4 | 消除复述返工（方式须不削弱证据，见主题十二 V1–V3） | 少 4 个会话 |
| G5 | 大文件「读 + 摘要」外包给子代理，主线程只收结论 | 大文件场景降 50%+ |
| G6 | 评审后的追问走子代理或直给结论，不把原文全拉进主线程 | 讨论段降 50%+ |

---

## 主题十二：这些优化会不会降低测试置信

### 12.1 现在的情况

| 事实 | 说明 | 出处 |
|---|---|---|
| 8 次复述拒收 | 全部为义务 6/4 例外误读，拒因「复述与脚本判定不一致」 | 报告二 §6.2 |
| 复述记录带来源标记 | `itemsFrom` 标注六项分别来自 `ai` 还是 `script` | `execution/replays/DeepSeek-V4.1-Flash/*.json` |
| 稳定性 verdict 来源 | 三变体 pass 由编排方比对后填写，脚本只计时与记账 | `execution/manifest.json` 的 `tasks.<tid>.models.<model>.stability[]` |
| 本轮 P10–P13 派发 | 文本含「三态机械口径」说明（例外条件与字段对应） | 本轮派发件（临时目录，未入库） |
| 报告的独立性说明 | 固定写「已登记，不等于已审计」 | 报告二 §5「独立性与调度」行 |

### 12.2 造成的原因

- 把「省时间」与「省信号」两类改动混在一起推荐：池化、批量落账属前者；三态口径、语义模式替代 AI 判定属后者。
- 性能指标取单会话 `[slot-acquire, slot-release]` 区间，调度模式一变，口径随之变。

### 12.3 分析结论

| 档 | 包含 | 对置信度的影响 |
|---|---|---|
| A 不碰被测对象 | 池化 / LPT / 4+4+1、批量落账、少读大文件、合并轮次 | 无 |
| B 改耗时口径 | 池化后单会话 p50/p99 与串行不可直接比 | 影响可比性，不影响判定 |
| C 改输入或判定 | 复述三态机械口径、用语义模式替代 AI 六项、规则专属 lint | **降低**：从「独立读回」退化为「照表填」 |

1. 8 次拒收是**有效信号**：它证明该规则对独立读者确实有歧义。用口径说明把它们变成一次通过，指标会变好看，但测的东西变了。20261125124607 轮以中性口径重跑，拒收增至 17 次且拒因全部相同（o6），复现了该结论。
2. 本轮已有三处软点，不因优化而消失：稳定性 verdict 由编排方给出；三个理解度会话是同一模型的三个上下文；P10–P13 的派发口径强于前 23 份复述。
3. 因此：优化只能落在 A 档；B 档要标注口径；C 档只能作为显式的成本模式，不得混入主结论。

### 12.4 修改建议

> 本节 V1–V5 已并入 §13.4（V1→M2/M8/M9 的执行纪律、V2→M5、V3→M12、V4→M12、V5→M5），保留作分析底稿。

| # | 建议 | 落点 |
|---|---|---|
| V1 | A 档全部可做，不影响四维判定 | 编排协议 |
| V2 | B 档：报告标注调度模式；跨模式只比整轮墙钟，p50/p99 只在同模式下比 | 报告模板 |
| V3 | C 档作显式开关（`replayMode: scripted`），报告分列，不与 full 同表比较 | SKILL + `rule-exec.mjs` |
| V4 | 稳定性 verdict 改由独立会话给出、脚本校验与自证一致，消除「编排方自证」 | SKILL + `rule-exec.mjs` |
| V5 | 报告固定标注三处软点（稳定性来源 / 单模型三上下文 / 复述派发口径） | 报告模板 |

---

## 主题十三：原方案（S1–S5）与新方案（S6–G/V）的融合与冲突审查

### 13.1 现在的情况

| 事实 | 说明 | 出处 |
|---|---|---|
| 两套方案并存 | 主题一 §1.4 的 S1–S5（基于 `20261125101411` 轮）；主题八～十二的 S6–S10 / W1–W5 / G1–G6 / V1–V5（基于 `20261125114758` 轮） | 本文件 |
| 基础轮次不同 | 前者对象轮 30.0 分钟、39 调用口径；后者 14.1 分钟、28 调用 | 两轮报告 §5 |
| 成本结构不同 | 前者复述 12.4 分钟为真实执行（4 槽空占 7.2 分钟）；后者复述 3.7 分钟但含 8 次拒收返工 | 两轮报告 §5.1、§6.2 |
| 方案未对账 | 两套建议没有交叉引用，存在重复、冲突与互相抵消 | 本文件原 §1.4 与 §8.4–§12.4 |

### 13.2 造成的原因

1. 两轮之间改了调度口径（旧轮批量补账 → 严格轮逐会话计时），同一"复述"在两个轮次里成本含义不同。
2. 两套方案各自在自己那轮内自洽，但一方的"省时手段"恰好是另一方判为"降置信"的手段。
3. `verify-scheduling` 的判据、技能正文的否定句、以及编排列的直觉，三者对"什么算空闲"的定义不一致。

### 13.3 分析结论

**合并表（兼容 / 重复 / 冲突）**

| 原条目 | 对应新条目 | 关系 | 处理 |
|---|---|---|---|
| S1 agent 直写产出文件 | — | 兼容、独立 | 保留。但它只解转录类错误（旧轮 R1–R3）；本轮 8 次拒收是语义误读，S1 不覆盖 |
| S2 落账前预检 | V1、V3 | **需限定** | 只做"拒收并退回重判"；一旦自动改成与脚本一致，即落入 C 档（降置信） |
| S3 补 where 词表 | W4 | **部分重叠、性质不同** | S3 是 schema 信息（o1→anchor…），不判断三态，采纳；W4 是三态判定口径，归 C 档开关 |
| S4 定义 `--queued` 口径 | S6 窗口 | **互补但冲突于判据** | 先按 P1 改 `verify-scheduling`，否则按 S4 填值必然被误报 |
| S5 SLOW 按 p50 折算 | W5 | 重复 | 合并为 M10，先做"分列两个因子"，再决定是否改门 |
| — | S6–S10 | 新增 | 采纳 |
| — | G1–G6 | 新增 | G1（记账）最优先 |
| — | V1–V5 | 新增 | 约束以上全部 |

**悖论与漏洞（P1–P8）**

| # | 内容 | 后果 |
|---|---|---|
| P1 | `verify-scheduling` 判 `queued>0 且 inFlight<4` 即 `IDLE_SPIN`，但阻塞批的 4 次 acquire 必然依次把 inFlight 从 1 推到 4 | 每次正确组窗都会被误报；必须先改判据（按窗口聚合），否则 S4 无法落地 |
| P2 | S3（字段词表）与 W4（三态口径）常被当成同一条"复述派发改进" | 合并会把 schema 说明与判定捷径绑在一起，连带降置信 |
| P3 | 8.3 的 573 秒下界假设连续补位；阻塞批的墙钟 = 各批最大成员之和 | 按上一轮会话时长打包约 **619 秒（10.3 分钟）**（U 三会话同批 252s + 其余 20 个会话 5 批约 366s）；该下界随会话时长走——20261125124607 实测（U 160s）为 **533.9 秒（8.9 分钟）且 PASS**。结论从「必踩线」改为「取决于当日会话时长」 |
| P4 | G1 记账后 109 > 50 必然触发 `BUDGET_EXCEEDED`；现行语义是"停止派发 → 按当前结果 `--finish`" | 会产出残缺证据的报告，且状态口径未定义；须先在"预算耗尽 = abandon 还是 finish-partial"之间裁定 |
| P5 | S2 若实现为"自动对齐脚本判定" | 等同 C 档：复述从独立读回变成照表填 |
| P6 | 50 积分上限的基线来自批量补账的旧轮（49 分 / 39 调用 ≈ 1.26 分/调用） | 严格轮真实成本结构不同，50 分可能不可达；S5 的 `max(600s, 3×p50×波数)` 还会把门与速度挂钩，慢模型自动获得更高门限、编排退化被豁免；沿用旧基线会得出「永远超支」的结论 |
| P7 | V4（稳定性由独立会话判）要新增会话 | 与 G1/G4 的省积分目标相反，须显式取舍：或加 3 个会话，或改"脚本比对 + AI 只写理由" |
| P8 | 池化后单会话 p50/p99 可能因并发争用上升 | 与"性能更好"的直觉相反；报告须标注调度模式，跨模式只比整轮墙钟 |

### 13.4 修改建议（统一方案 M1–M13，取代 S1–S5 / W1–W5 / G1–G6 / V1–V5）

> 唯一执行清单。原 S/W/G/V 编号保留在各主题内作分析底稿，执行以此表为准；来源列可回查。

| 编号 | 阶段 | 条目 | 来源 | 性质 / 预期 |
|---|---|---|---|---|
| M1 | 0 | 每窗口结束 `--add-credits` 记账 | G1 | 记账；先只记录不拦截（P4/P6 未裁定前） |
| M2 | 0 | 调度正文改造：定位句 + 单一来源 + 第一动作 | S7 + S8 + S10 | 纯文档；消除「按编号串行」读法 |
| M3 | 0 | 复述派发补 `where` 词表（仅 schema，不判三态） | S3 | 渲染/文档；消转录类返工，不降置信 |
| M4 | 0 | agent 直写产出文件，编排方不转录 | S1 | 文档；只解转录类错误，不解语义误读 |
| M5 | 0 | 报告标注：调度模式 + 三处软点 + 独立性免责 | V5 + V2 标注部分 | 模板；不碰判定 |
| M6 | 1 | 定义调度窗口（容量 / LPT / 补位 / ≥2 kind）+ `--queued` 口径 | S4 + S6 | 文档；须与 M7 同批 |
| M7 | 1 | 机检改造：按窗口聚合、新增 `UNDERFILL` / `WINDOW_SINGLE_KIND`、消 `IDLE_SPIN` 误报 | S9 + P1 | 脚本；不做则 M6 必被误报 |
| M8 | 1 | 批量落账（`record/replay/judge --file`）+ 预检「只拒收不纠正」 | W3 + S2（限定） | 脚本/流程；禁止自动纠正（P5） |
| M9 | 1 | 执行段 4+4+1 打满 4 槽 | W2 | 流程；省一个波次 |
| M10 | 2 | SLOW 与预算口径：先分列「模型速度 / 编排」两因子；再定预算耗尽语义（abandon 还是 finish-partial）；重校 50 基线 | S5 + W5 + P4 + P6 | 改门/改语义；须拍板 |
| M11 | 2 | 性能目标：保留 10 分钟 SLOW 门；窗口化后实测 8.9 分钟 PASS，不再下调目标 | W1 + 13.4 结论 | 已实测；仍须注明依赖当日会话时长 |
| M12 | 3 | 成本模式开关（`replayMode: scripted`，分表）+ 稳定性判定来源（独立会话或脚本比对） | W4 + V3 + V4 + P7 | 影响置信；须显式标注并分表 |
| M13 | 0 | 编排方自律：不整读大文件、合并轮次、大文件「读 + 摘要」外包 | G2 + G3 + G5 + G6 | 行为约束；无脚本改动 |

被合并掉的条目（不再单独执行）：S5 与 W5 合并为 M10；S2 限定后并入 M8；S4 与 S6 合并为 M6；W1 降级为 M11 的目标口径说明；W4 并入 M12 并归 C 档；G2/G3/G5/G6 合并为 M13。

实测：窗口化打包（M9 + M6 的打包规则）已在 20261125124607 轮以编排行为落地，整轮 **8.9 分钟、PASS**（较上一轮 14.1 分钟 −5.2 分钟，约 −37%）；四段相加 12.3 分钟仍大于整轮，证明收益来自重叠而非单段提速。其中约 1.5 分钟来自理解度段当日更快（160 vs 252 秒），调度结构本身贡献约 3.5–4 分钟。SKILL 正文改造（M2/M6 条文）尚未写回技能。目标改为「稳定 ≤10 分钟、允许按当日速度波动」；波动时的预案仍是改门（M10）、减会话秒数、非阻塞派发三条。

---

## 主题十四：SKILL.md 需要改的地方（四维）

### 14.1 现在的情况

源文件：`skills/rule-eval/SKILL.md`（仓内源；运行时副本在 `~/.trae-cn/skills/rule-eval`，改源后须 `aas sync`）。下列行号取自当前版本。

| # | 位置 | 现文摘录 | 问题 |
|---|---|---|---|
| K1 | L45-L46 `## 评测顺序` | 其后是 `0.` → `7.` 的编号步骤 | 编号形似时间线，读者按序执行即退化为串行（20261125114758 轮即如此） |
| K2 | L101 `## 会话级编排协议` | L124「任一会话返回……**不攒批、不按波次等齐**」 | 与 K1 的编号并存且措辞不同；且「攒批」未定义，阻塞派发下无法执行 |
| K3 | L107 | 「一次申请的 agent 数 ≤ 当前空闲槽位」 | 只规定上限，未规定「窗口内应含哪些」，实测易出现 3+3+3 留空槽 |
| K4 | L133 `slot-acquire` 行 | 「**占槽前查预算**（`spent ≥ limit` → exit 2 `BUDGET_EXCEEDED`）」 | 与 L258「预算门只拦 `--finish`」直接冲突 |
| K5 | L254 顶部状态公式 | 「理解度 + 执行度 + 放行线 + 语义可核门 + token 阈值内」 | 缺「整轮时长」项，而 L80 的 SLOW 门会改状态 |
| K6 | L79 / L277 | 「派 3 个复述 agent（**只看清单** + 答案……）」「复述方只看清单」 | 工具默认是 full（`rule-exec.mjs:1650` `const mode = flags.mode ?? 'full'`），文字与默认值相反 |
| K7 | L134 `slot-release` 行 | 超时预期「U 4 min / E 2 min / P 1.5 min / T 2 min」 | 与作业清单「U 2.5–3.5 min / E 50–90 s / P 30–45 s / T 60–90 s」只差 30–45 秒，正常偏慢即入偏差账（20261125114758 三个 U 会话超 12 秒被记） |
| K8 | L79 | 详述了 `--elements`、指纹、note，但未写「agent 直写产出文件、编排方不转录」 | 旧轮 R1–R3 类转录返工无对应纪律 |
| K9 | L84+ 失败补步表 | 有 `缺开始时间`、`format-spec-sha` 等，无「复述 items 与脚本不一致」 | 复述被拒后处置无指引，只能靠编排方自行换 sessionId |

### 14.2 造成的原因

1. 条款是增量叠加的：调度先有「编号步骤」，后加「LPT 协议」，两处没有合并。
2. 否定句（不攒批、不拦）无法机判，也没有对应的正向判据。
3. 默认值写在代码里（`--mode full`），文档按设计意图写（slim），两侧未对账。
4. 预期时长与超时线由两次不同口径的估算写成，没有「超时线 = 估计上限 × 系数」的约束。

### 14.3 分析结论

1. K1–K9 共 9 处问题，对应 12 条改动：**8 条纯文档**（T1、T2、T3、T5、T6、T8、T9、T10）、**2 条须与脚本同批**（T4 的窗口判据、T7 的默认值）、**2 条须用户拍板**（T11 的超时系数、T12 的预算耗尽语义）。
2. 有实测支撑：20261125124607 轮按「窗口 + 同长归组」跑出 8.9 分钟 PASS，说明 K1–K3 的改法有效；同轮 17 次复述拒收说明 K6 的「文字与默认值相反」会误导读者以为在用瘦身件。
3. 这些改动**不改变任何判据**：只改描述、默认值与判据口径的文字，四维判定逻辑不动。

### 14.4 修改建议（SKILL 正文改动清单）

| 编号 | 改哪里 | 建议改为 | 依据 | 类型 |
|---|---|---|---|---|
| T1 | L45 标题下 | 加定位句：「下面的编号是**门与依赖**，不是时间线；除标注「前置：」的项，任意两项可同时进行；报告段落顺序不代表执行顺序。」 | K1 | 文档 |
| T2 | L101 节首 | 加「调度窗口」定义：一次派发返回的这组会话 = 一个窗口；容量 = min(4, 就绪队列长度)；窗口内按预计时长**同长归组**；窗口返回即组下一窗；不设阶段栅栏。 | K2/K3、实测 8.9 min | 文档 |
| T3 | L107 | 保留「≤ 空闲槽位」，补「窗口内至少覆盖 2 个不同 kind，除非该 kind 已全部完成；同批尽量同长，避免长短混排」。 | K3、排布效率 87.8% | 文档 |
| T4 | L124 | 「不攒批」改为可判句：「只要就绪队列非空，窗口返回后必须立即组下一窗；最后一个窗口允许不满。」并在注释里写明：**阻塞批下 `--queued>0 且 inFlight<4` 会被误报 `IDLE_SPIN`，机检须按窗口聚合**。 | K2 + 主题十三 P1 | 文档 + 脚本同批 |
| T5 | L254 | 状态公式补一项：「整轮时长 ≤ SLOW 阈值」。 | K5 | 文档 |
| T6 | L258 | 改为「预算门拦 `--finish` 与 `slot-acquire`；不拦已派发会话的 `record` / `replay` / `judge`」。 | K4、rule-exec.mjs:1939 | 文档 |
| T7 | L79 / L277 | 二选一：①把 `replay-input` 默认改为 `slim`；②把文字改为「默认 full，`--mode slim` 才用清单」。选定后同步 L258 的「复述瘦身」口径。 | K6、rule-exec.mjs:1650 | 文档或代码（拍板） |
| T8 | L79 | 补一句派发纪律：「agent 直接写要素/items 产出文件，编排方不得转录其文本」。 | K8、旧轮 R1–R3 | 文档 |
| T9 | L79 | 补一句预检纪律：「items 与脚本判定不一致时，只允许拒收并换新 `sessionId` 重派；不得由编排方自动对齐脚本」（否则复述降为照表填，见主题十二 C 档）。 | K9、主题十三 P5 | 文档 |
| T10 | L84+ 失败补步表 | 加一行：「`复述与脚本判定不一致` → 换新 `sessionId` 重派该 run；旧 session 作废、不落证据」。 | K9 | 文档 |
| T11 | L134 | 超时线改为估计上限 × 1.5（U 5.25 min / E 2.25 min / P 1.75 min / T 2.25 min），或先收窄作业清单的估计区间。 | K7 | 文档 + 常量（拍板） |
| T12 | L133 附注 | 补「预算耗尽语义」：明确 `BUDGET_EXCEEDED` 后是 `--abandon`（不留残缺证据）还是 `--finish`（留 INCOMPLETE 报告）。当前两处写法会给出相反预期。 | K4、主题十三 P4 | 文档（拍板） |

> 未落地。改源后按 carrier-conventions 执行 `aas sync`，再回填本主题的落地状态与实测。

---

## 决策汇总

| 主题 | 建议 | 状态 |
|---|---|---|
| 一 SLOW | S1–S5 → 已并入 M3/M4/M6/M8/M10 | 待落地（M10 须拍板） |
| 二 manifest | 无 | 已一致（不改） |
| 三 BOM | 剥 BOM + 零 BOM 门 | 方案一致，待确认执行 |
| 四 runId 日期 | 去日期 + max+1 全局计数 + 252 文件迁移 | 技术结论一致，待拍板 |
| 五 v14-- 前缀 | 去前缀 + 版本切换清理门 + 工作区干净门 | 待拍板（与四同批） |
| 六 报告目录 | 三层目录 `<id>/<version>/<round>` | 待拍板 |
| 七 版本级 index | 新增聚合 index 挂 finish | 待拍板（依附六） |
| 八 调度协议 | M2 / M6 / M7 | 待落地（M2 可立即做） |
| 九 正文与判据矛盾 | C1–C7（5 项改文档、2 项改脚本；不并入 M） | 待拍板（C3/C4 须动脚本） |
| 十 性能优化 | M8–M12（W1–W5 全部并入）；W1 的窗口化行为已实测 | 部分落地 |
| 十一 积分消耗 | M1（优先）/ M13 / M3 / M8 | 待落地 |
| 十二 置信边界 | M5 / M12 | 待拍板 |
| 十三 方案融合 | M1–M13；窗口化行为已在 20261125124607 实测（8.9 分钟 PASS），正文未改 | 部分落地，其余待拍板 |
| 十四 SKILL 正文 | T1–T12（8 纯文档 / 2 须与脚本同批 / 2 须拍板） | 未落地 |

四、五、六、七是同一个决策（分区信息放哪：文件名 / git 历史 / 目录层级）的四个切面，宜一并立项。

八、九、十源自 20261125114758 轮：八为前提（调度口径不清导致串行），十为收益（窗口化后 20261125124607 实测 8.9 分钟 PASS），九中的 C1/C2/C6 若不修，下一轮仍会按错误口径执行。

十一、十二互为约束：去返工只能走 M3/M8，不得走 M12 的 scripted 模式，否则省下的积分是拿置信度换的；M1（记账）是唯一既改善可观测性又不碰判定的动作，应先做。

## 适用范围与查无记录

- 适用范围：retro-skills 仓、feat/rule-agent-shared-infra 分支、`.session` 与 `docs/`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/`、`scripts/rule-exec.mjs`；时点 2026-11-25。
- 回答目标：本轮 SLOW 的现状、成因、结论与修改建议是什么；六个命名/工程问题（manifest 生成方、BOM、runId 日期、版本前缀、报告目录分区、版本级 index）各自的四维核实；调度协议为何在阻塞派发下不可执行、正文与判据有哪些矛盾、质量不变量内还有多少性能空间；109 积分主要消耗在哪、能否降低，以及这些优化是否损伤结论置信；窗口化打包实测后整轮与各段的变化。
- 主题十三的取数与估算：S1–S5 原文取自本文件 §1.4；两轮口径取自 `20261125101411` 与 `20261125114758` 两份报告 §5。P3 的 619 秒为**手工打包估算**（U1–U3 与 1 个短会话同批取 252.4s；其余 20 个会话分 5 批，各批取最大成员 107.9 / 64.0 / 72.5 / 51.1 / 70.6 → 366.1s；合计 618.5s），非脚本输出，误差取决于派发顺序。
- 主题十/十三的实测数据（20261125124607 轮）：`docs/reports/evaluation/rule/20261125124607-…/run.json` 的 `durationMs`=533925；同目录报告三 §5.1 的四段 159950 / 249031 / 244885 / 83072 ms；17 次复述拒收来自本会话各次 `replay` 的退出码记录（拒收不落 submissions/replays，仓内无痕），会话数取自 `execution/scheduling.json` 的 P1–P17 事件。
- 主题十一～十二的取数命令（2026-11-25 复跑有效）：读 `docs/reports/evaluation/rule/20261125114758-…/budget.json`（limit/spent/entries）、报告二 §5 的积分与 token 行、`execution/timing/DeepSeek-V4.1-Flash/20261125114758-…/` 的会话文件计数（28）；历史换算率与基线引自 `docs/research/20261124142000-rule-eval-open-questions/prd-review-time-and-credit.md` §4.1（L56-L60）与 §4.3（L84）。查无记录：范围 `tools/docgen/models/rules/jsons/**` 与 `docs/reports/evaluation/rule/20261125114758-…`；方式 Grep `billing|账单|credits`；结果 20 个文件命中（报告 / PRD / 研究 / SKILL / 脚本与测试），无按调用计费的数据文件，`budget.json` 仅 limit/spent/entries 且 entries 为空。
- 查无记录：范围 `docs/research/`；方式 Grep `SLOW|评测轮时长|10 min`；结果 2 个非本目录文件命中——`20261124142000-rule-eval-open-questions/prd-review-time-and-credit.md`（对 PRD <10 min 目标的理论评审，非实测轮分析）与其 `index.md`。专门针对「实测轮 SLOW 归因」的课题此前无记录，本目录为第一份。主题八～十的补充检索（两遍）：① 范围 `docs/`、`skills/rule-eval/SKILL.md`；方式 Grep `调度窗口|不攒批|预算门只拦|4 槽`；结果 docs 13 个文件 + SKILL.md 命中，最相关的是 `docs/superpowers/specs/2026-11-24-rule-eval-session-orchestration-design.md`（S4「4 槽调度账本」、S5「SKILL 编排协议：LPT + 依赖队列 + 4 槽命令」，即本次协议的来源）。② 范围同上；方式 Grep `窗口`；结果 SKILL.md 0 命中，`docs/` 27 行命中均为其他语义（豁免窗口 / 时间窗口 / 编辑器窗口 / 判定窗口）。结论：4 槽账本与 LPT 已有规范，但「阻塞派发下的调度窗口」此前无定义，主题八为第一份。
- 数字取数命令：§1、§3–§7 各表现状数值均随附复跑命令或原文引用；未含统计数字的判断句（如「同根因」）以报告 §6.2 与时间线事件为据。
- 主题八～十的取数命令（2026-11-25 复跑有效）：范围 `tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/`；方式 `node -e` 遍历 `timing/DeepSeek-V4.1-Flash/20261125114758-…/<kind>/*.json` 的 `intervals` 求和（得 2291.6 会话秒）、读报告二 §5.1 表（得四段与整轮）、`Get-ChildItem execution/timing -File | Where LastWriteTime ∈ [2026-11-24 11:58, 12:07]`（得旧轮 27 个复述键的时间窗）。
- 主题四清单的检索方式（2026-11-25 复跑有效）：范围 `scripts/`、`scripts/lib/`、`tools/docgen/`、`docs/superpowers/specs/`、`skills/rule-eval/`；检索式 Grep `runId`（436 处/14 文件）、`-\d{8}|\d\{8\}|today\(\)`、`当日序号|yyyymmdd|runId = `；`tools/docgen/*.mjs` 对 `runId|-\d{8}-` 0 命中；「spec §4.4」散文定义 0 命中（格式由示例隐含，锚已定位，见 §4.1）。
