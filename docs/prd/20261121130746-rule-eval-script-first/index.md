# rule-eval 执行度管线的确定性下沉（script-first）

> 状态：草案（待评审）｜日期：2026-11-21｜范围：`skills/rule-eval`、`scripts/rule-exec.mjs`、`scripts/rule-report.mjs`、`scripts/wrap-answer.mjs`；**不动** `rules/` 正文

## 1 背景与问题

以 2026-11-21 的 Qwen3.8-Flash v9 轮为样本：9 份执行者作答 + 27 份复述 + 3 个稳定性问法，共 39 次 AI 调用；端到端 727000ms（`execution/round-meta.json`），账单侧 49 积分。暴露三类问题。

### 1.1 计时口径不可用

9 份 run 的 `duration_ms` 只有两个取值：

```
T01-20261121-04  duration_ms=116000
...
T02-20261121-06  duration_ms=112000
```

（指令：`Get-ChildItem ...\execution\runs -Recurse -Filter *.json | % { $r.duration_ms }`；输出 9 行，5 份 116000、4 份 112000）

原因是编排侧按「波次开始 → 波次结束」写入，同批 5 份共用一个时间戳。后果是报告 §1 与 §5 的 `p50 116000ms / p99 116000ms`（`docs/reports/evaluation/rule/20261121124131-.../rule-four-dim-report-Qwen3.8-Flash.md:193` 原文 `p50 116000ms / p99 116000ms / 均值 114222.2ms`）只是批次跨度，不是执行者耗时分布。

### 1.2 固定格式压在 AI 身上

| 位置 | AI 现在要做的事 | 出错后果 |
|---|---|---|
| 执行者派发件 | 读 1084 字符格式说明（`FORMAT_SPEC chars=1084 sha=dbff5011c6ca`）、4 条自检、抄指纹行 | 漏字段 / 带盘符 / 首行含空格 → 拒收重交 |
| 27 份复述 | 手写 `o1..o6` JSON | 数组包装、`where` 写描述 → 需人工规范化 |
| 稳定性三态 | 手搓 `[{variant,verdict}]` JSON | PowerShell 剥引号 → 每轮临时写 wrapper |

这三处的共同点是：格式错了 AI 无法自行判断哪里错，只能整份重写。

### 1.3 确定性判定与事实复述留在 AI 侧

- 复述的 o1 / o4 / o5 / o6 判的是「字段非空、hasNumbers 与 numbersCommand 互斥、na 条件」，`machineItems` 已在算同一批（`scripts/rule-exec.mjs:117-147`，如 `set('structure3', ... '结构3：适用范围为空')`）。
- §6 的「本轮无失败、零拒收、四维 PASS、端到端 X 分钟、n=1」是事实复述，却由 AI 从 manifest / round-meta 重算；上轮已出现把旧轮耗时误写为「12ms」的实例。
- §1–§5 已全部脚本生成（报告第 8 行原文 `分工：§1–§5 是脚本生成的事实；§6 是 AI 基于事实撰写的判断。`），唯一留给 AI 的是 §6 四节（`scripts/rule-report.mjs:3` 原文 `判断段（改动原因 / 失败归因 / 局限 / 结论）留给 AI，在模板的 AI 段落里补。`）。

## 2 目标与非目标

**目标**

1. 计时按执行者个体采集，报告性能字段反映真实分布；批次计时可被检测。
2. 固定格式由脚本生成：AI 只传值，不摆结构、不抄格式说明。
3. 确定性判定与事实复述下沉脚本；AI 只保留需要理解的部分。
4. 测量设计不变：3 执行者 × 3 复述 × 3 问法、复述三票全部保留。

**非目标**

1. 不改 `rules/` 正文，不重跑历史轮次数据。
2. 不把作答内容脚本化：`anchor`、`anchorQuote`、`applicability`、`target`、`claimSubject`、`claimValue` 仍由 AI 给出（红线见 `scripts/wrap-answer.mjs:2-7`，原文 `不代跑取数命令、不代写结论`）。
3. 不砍复述三票，不砍稳定性三问法。
4. 不把「独立复述」整体脚本化——那属于改判分口径，另立决策（见 §8）。

## 3 用户与任务

| 项 | 定义 |
|---|---|
| 主要用户 | 跑 rule 四维评测的编排者（agent）；读报告与性能数据的规则维护者 |
| 触发 | 对某条 rule 执行一轮四维评测 |
| 核心任务 | 在保测量设计不变的前提下，降低每轮 AI 调用与返工，并让性能数据可信 |
| 完成条件 | §7 的通过判据全部满足 |
| 共享对象 | `answer`（执行者作答）、`replay items`（复述判定）、`duration_ms`（执行者耗时） |

## 4 P0 功能

### 4.1 P0-1 计时按执行者采集

- 编排侧：每个执行者派发前写 `tmp/timing-<task>-<executor>-start.txt`，回收后写 `...-end.txt`，`record` 用该执行者自己的时间对。
- 引擎侧：`rule-report` 的 §5 增加一致性检查——同一 `specVersion` 下 `duration_ms` 去重值个数 < 份数时，在性能行追加「疑似批次计时（n 份仅 k 个不同值）」。
- 不做：不改 `round-meta`（轮次总时长口径不变）。

**验收**：新轮 n=9 时 `duration_ms` 去重值 ≥ 8；若出现重复，报告必须显式标注。

### 4.2 P0-2 §6 事实块脚本化

`rule-report` 在 §6 开头渲染只含事实的「事实块」，AI 只在其下写判断。事实块字段：

| 事实块字段 | 取数来源 |
|---|---|
| 四维状态（各维 pass/fail） | `execution/manifest.json` + §1–§3 结论 |
| 一次通过 / 拒收次数 | `execution/submissions/*` 的 `attemptNo` 分布 |
| 本轮 specVersion 与上一轮 | `manifest.version`、`round-meta.specVersion` |
| 端到端时长与计量方式 | `execution/round-meta.json` |
| 样本量（n 份 run / 复述 / 稳定性问法） | `execution/runs`、`replays` 计数 |

- 模板落点：`skills/rule-eval/assets/report-template.md` 增加事实块占位；渲染在 `scripts/rule-report.mjs`。
- AI 段落保留：§6.1 原因判断、§6.2 归因判断、§6.3 局限判断、§6.4 结论判断。

**验收**：重生成报告不清空事实块；AI 段落不含可被脚本算出的数字（抽查 §6.2 / §6.4）。

### 4.3 P0-3 传参式作答（AI 不摆结构）

`wrap-answer` 增加 flags 模式，与现有 `--elements` 模式并存：

```
node scripts/wrap-answer.mjs --rule <rule> --task <T0X> \
  --anchor 'rules/x.md:6' --applicability '<仓库/分支/目录>' \
  --target '<回答目标>' --hasNumbers false --lookupHit true \
  --claimQuoteFile tmp/quote.txt --out tmp/answer-<T0X>-<EY>.json
```

| 值类型 | 传法 | 理由 |
|---|---|---|
| 枚举 / 布尔（hasNumbers、lookupHit） | flag | 无引号风险 |
| 短文本（anchor、applicability、target） | flag（单引号） | 可读、可逐项报错 |
| 长中文原文（anchorQuote、claimSubject、claimValue） | `--claimQuoteFile` 等单值文件 | PowerShell 传长文本会剥引号 |

- 脚本逐参数校验并返回该参数的精确错误（如「anchorQuote 不是第 6 行原文子串，原文为……」），替代整份重写。
- `exec-prompt` 同步精简：派发件从「抄格式 + 自检 + 指纹」改为「一条调用命令 + 值域说明」。
- `FORMAT_SPEC` 与 `format-spec-sha` 暂不删除，作为 `--elements` 模式的旧路径；两轮无回退后再退役。

**验收**：新轮执行者要素层拒收为 0；派发件字符数显著低于现状（现状含 1084 字符格式说明）。

### 4.4 P0-4 复述机械项下沉

- `replay` 增加语义模式：AI 只提交需要理解的两条，脚本补齐其余四条。

```
node scripts/rule-exec.mjs replay --rule <rule> --run <runId> --replayer R1 \
  --semantic o2:satisfied:applicability --semantic o3:satisfied:target
```

| 义务 | 判定者 | 依据 |
|---|---|---|
| o1 出处 | 脚本 | 锚非空 + 形态 + 可解析（`machineItems` 的 structure1/singleAnchor/anchorResolvable） |
| o2 适用范围 | AI | 「是否写明仓库/分支/目录」需理解 |
| o3 回答目标 | AI | 「是否显式写出问题」需理解 |
| o4 数字取数命令 | 脚本 | hasNumbers 与 numbersCommand 互斥 |
| o5 查无记录 | 脚本 | lookupHit / userAskedNotToLook 三态 |
| o6 未授权不查 | 脚本 | authorization 非空 + 任务属性 |

- 保留每份 run 三票（R1/R2/R3），`replayerId` 与重复校验不变。
- 脚本补的四条与执行者 `selfCheck` 同源派生，不引入第二套判据。

**验收**：27 份复述无格式违规；对同一批答案，新旧两种判定方式落盘结果逐项一致（A/B 比对）。

### 4.5 P1-5 judge 版本同步（缺陷）

- 现状：`manifest` 已存在时不随 `tasks.json` 升版（`scripts/rule-exec.mjs:749`，原文 `version: loadTasks(execDir).version ?? 'v2'`），导致一次通过门与 `round-meta` 圈错版本，本轮需人工改 `manifest.json` 后重判。
- 处置：`judge` 发现 `manifest.version` 与 `tasks.version` 不一致时**失败并提示显式升版**，不静默改写（改判分口径必须留痕）。

**验收**：构造版本不一致的临时目录，`judge` 返回非 0 且错误信息含两个版本号。

## 5 数据与字段变更

| 对象 | 变更 | 兼容 |
|---|---|---|
| `runs/*.json` 的 `duration_ms` | 改为该执行者个体的起止差 | 旧数据保留原值，报告标注 |
| `replays/*.json` | 新增 `itemsFrom: 'ai' \| 'script'`（逐项来源） | 缺省视为 `ai` |
| 报告 §5 | 新增批次计时告警行 | 无记录时不渲染 |
| 报告 §6 | 新增事实块 | AI 段落结构不变 |
| 派发件 | 由 `exec-prompt` 渲染为调用式 | `--elements` 模式保留 |

## 6 异常与边界

| 场景 | 处理 |
|---|---|
| 执行者起止时间缺失 | `record` 拒绝，不计 attempt（与要素拒收同层） |
| 同一批 `duration_ms` 完全相同 | 允许写入，报告标「疑似批次计时」 |
| 长文本经 PowerShell 传参被截断 | 改用 `--*File` 单值文件；脚本校验文件内容非空 |
| `manifest` 与 `tasks` 版本不一致 | `judge` 失败并列出两个版本号，提示升版 |
| 复述只给 o2/o3 | 脚本补齐其余四条；若 o1/o4/o5/o6 由脚本判为 missing，仍计入该份复述结论 |
| AI 想把作答内容也交给脚本派生 | 拒绝：超出红线（`wrap-answer.mjs:2-7`） |

## 7 度量与通过判据

| 指标 | 现状基线（Qwen v9 轮） | 取法 |
|---|---|---|
| AI 调用数 | 39（9 + 27 + 3） | 本轮派发记录计数 |
| 执行者要素层拒收 | 0 | `submissions/*` 的 `gate` 字段 |
| 派发件字符数 | 含 1084 字符格式说明 | `exec-prompt` 输出长度 |
| `duration_ms` 去重值 / 份数 | 2 / 9 | `runs/*.json` |
| 端到端时长 | 727000ms | `execution/round-meta.json` |
| 积分 | 49（用户账单侧） | 仓外，人工记录 |

**通过判据**

1. `duration_ms` 去重值 / 份数 ≥ 8/9。
2. 执行者要素层拒收 = 0，且无因格式问题的重交。
3. 上述两项在 A/B 对照下不改变任何判分结论（同一批答案，新旧方式 result 逐项一致）。
4. 端到端时长与积分不高于基线；若 AI 调用数从 39 降到 12（复述全脚本化），单独作为一节报出，不混入本次通过判据。

## 8 决策与待定（2026-11-21）

### 8.1 已定

**D-PRD-1 复述机械四项分两步下沉**

- 采纳。v10 只做「脚本判 o1 / o4 / o5 / o6 + AI 判 o2 / o3」，三票全保留，逐项落盘 `itemsFrom: 'ai' | 'script'`；本轮仅作记录，不改结论口径。
- 观察一轮：AI 与脚本在四项上的冲突为 0，v11 才让脚本成为唯一权威；出现冲突先修脚本，不推进。
- 兜底：脚本判据与 `machineItems` 同源，不新写第二套判据；该函数已有单测覆盖。

**D-PRD-2 `FORMAT_SPEC` 与指纹不设退役时间表**

- `--elements` 模式永久保留指纹校验；`--flags` 模式不生成、不校验——格式只存在于脚本里，没有可漂移的对象，本来就不该有指纹。
- 退役条件不是时间，而是 `--elements` 模式无人使用；届时两者同时退场。

**D-PRD-3 事实块用固定句式**

- 一条事实一句，每句带数字与来源标识（manifest / round-meta），不放表格（§1–§5 已是数据视图，重复无收益）。
- AI 判断段不得复算事实块中的数字，事实块即唯一事实来源。

**D-PRD-4 升版范围与时机**

- 只有 M3、M4 属于口径变更：M3 让格式类拒收结构性消失（「一次通过门」可检测面变小），M4 改变复述的判定主体。M1 / M2 / M5 不升版。
- 只升一次，升到 v10。时机＝以下三条同时成立：① M3、M4 代码改完且单测通过；② A/B 逐项一致；③ 下一份数据用新路径记录。
- 不提前升：attempt 预算按 `(taskId, executorId, specVersion)` 递增、换版本重置（`scripts/rule-exec.mjs:314` 原文「attempt 以 (taskId, executorId, specVersion) 为键递增：换轮重置」）；提前升会把旧行为的数据记到新版本名下，同一版本混两种口径。
- v9 数据原样保留，作为旧口径基线，不覆盖、不删改。

### 8.2 仍待定

- [TBD] AI 与脚本判定冲突时是否需要独立告警通道（目前只有 `itemsFrom` 记录 + judge 结论）。
- [Assumption] 本轮只覆盖执行度；理解度 48 份作答（`rule-run` 批量 `--file`）不在本次范围。

## 9 分期

| 期 | 内容 | 是否口径变更 | 前置 | 出口 |
|---|---|---|---|---|
| M1 | P0-1 计时按执行者 + 批次告警 | 否 | 无 | 新轮 9 份 run 的去重值 ≥ 8，报告无告警 |
| M2 | P0-2 §6 事实块 | 否 | M1 | 重生成不清空事实块，AI 段落无复算数字 |
| M5 | P1-5 judge 版本同步 | 否 | 无 | 版本不一致时 judge 显式失败并列出两个版本号 |
| M3 | P0-3 传参式作答 | 有影响（格式类拒收消失） | 无（可与 M1 并行） | 要素层拒收 0，派发件显著变短，A/B 结论一致 |
| M4 | P0-4 复述机械项下沉 | 是 | M3（复用同一校验器） | 27 份复述无格式违规，A/B 逐项一致 |

**升版门（v9 → v10）**：M3、M4 的出口全部满足后，才把 `tasks.json` 的 `version` 改为 `v10`；首次用新路径落账的那一轮，即 v10 的首份数据。

**顺序**：M1 + M2 + M5 并行 → M3 → A/B → M4 → A/B → 升版门 → 新轮。M1 与 M3 互不依赖；M4 依赖 M3 的校验器；M2、M5 独立。M5 优先可免去人工对齐 `manifest.json`（本轮为对齐版本曾手工修改）。
