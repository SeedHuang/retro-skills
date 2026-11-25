# rule-eval 评测轮 SLOW 分析与命名问题核实

> 状态：研究记录，不当规范引用。主题一（SLOW）与主题二～七（六个命名/工程问题）**每个问题按自己的四维（现在的情况 / 造成的原因 / 分析结论 / 修改建议）编写**。修改建议均未落地，落地时按条目迁 rules / skills / specs 并回填本文件。
> 对象轮次：roundId `20261125101411-evidence-before-conclusion-four-dim`（strict 轮，specVersion=v14，预算上限 50 未登记用量）
> 报告：`docs/reports/evaluation/rule/20261125101411-evidence-before-conclusion-four-dim/rule-four-dim-report-Qwen3.8-Flash.md`
> 数据出处均为本仓（retro-skills，feat/rule-agent-shared-infra 分支，2026-11-25 时点）。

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

## 决策汇总

| 主题 | 建议 | 状态 |
|---|---|---|
| 一 SLOW | S1–S5 | 待落地（S5 须拍板） |
| 二 manifest | 无 | 已一致（不改） |
| 三 BOM | 剥 BOM + 零 BOM 门 | 方案一致，待确认执行 |
| 四 runId 日期 | 去日期 + max+1 全局计数 + 252 文件迁移 | 技术结论一致，待拍板 |
| 五 v14-- 前缀 | 去前缀 + 版本切换清理门 + 工作区干净门 | 待拍板（与四同批） |
| 六 报告目录 | 三层目录 `<id>/<version>/<round>` | 待拍板 |
| 七 版本级 index | 新增聚合 index 挂 finish | 待拍板（依附六） |

四、五、六、七是同一个决策（分区信息放哪：文件名 / git 历史 / 目录层级）的四个切面，宜一并立项。

## 适用范围与查无记录

- 适用范围：retro-skills 仓、feat/rule-agent-shared-infra 分支、`.session` 与 `docs/`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/`、`scripts/rule-exec.mjs`；时点 2026-11-25。
- 回答目标：本轮 SLOW 的现状、成因、结论与修改建议是什么；六个命名/工程问题（manifest 生成方、BOM、runId 日期、版本前缀、报告目录分区、版本级 index）各自的四维核实。
- 查无记录：范围 `docs/research/`；方式 Grep `SLOW|评测轮时长|10 min`；结果 2 个非本目录文件命中——`20261124142000-rule-eval-open-questions/prd-review-time-and-credit.md`（对 PRD <10 min 目标的理论评审，非实测轮分析）与其 `index.md`。专门针对「实测轮 SLOW 归因」的课题此前无记录，本目录为第一份。
- 数字取数命令：§1、§3–§7 各表现状数值均随附复跑命令或原文引用；未含统计数字的判断句（如「同根因」）以报告 §6.2 与时间线事件为据。
- 主题四清单的检索方式（2026-11-25 复跑有效）：范围 `scripts/`、`scripts/lib/`、`tools/docgen/`、`docs/superpowers/specs/`、`skills/rule-eval/`；检索式 Grep `runId`（436 处/14 文件）、`-\d{8}|\d\{8\}|today\(\)`、`当日序号|yyyymmdd|runId = `；`tools/docgen/*.mjs` 对 `runId|-\d{8}-` 0 命中；「spec §4.4」散文定义 0 命中（格式由示例隐含，锚已定位，见 §4.1）。
