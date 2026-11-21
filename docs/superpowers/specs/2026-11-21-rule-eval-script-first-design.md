# rule-eval 执行度管线确定性下沉（spec）

> 状态：定稿（待互审）｜日期：2026-11-21｜需求来源：[PRD](file:///d:/Seed/retro-skills/docs/prd/20261121130746-rule-eval-script-first/index.md)｜范围：`skills/rule-eval`、`scripts/rule-exec.mjs`、`scripts/rule-report.mjs`、`scripts/wrap-answer.mjs`

## 0 术语

| 术语 | 中文解释 |
|---|---|
| specVersion | 轮次版本号。同一规则每换一次评测口径就升一版，用来区分不可比的两批数据 |
| attempt | 一次提交尝试。要素层拒收不计数；进入 precheck 才计一次 |
| 一次通过门 | 要求每份提交首 attempt 即被接受；任何一次拒收即打穿该门 |
| 要素文件 | 执行者只写实质值（`key: value`）的输入文件，排版由脚本派生 |
| 独立复述 | 只读答案与义务清单、不看任务与规则的第三方判定者 |
| 事实块 | 报告 §6 开头由脚本渲染的「只含数字与状态」的句子集合 |

## 1 背景与目标

### 1.1 现状（可核）

- 一轮执行度 = 9 份执行者作答 + 27 份复述 + 3 个稳定性问法 = 39 次 AI 调用；端到端 727000ms（`execution/round-meta.json`，原文 `"durationMs": 727000`）。
- 报告 §1–§5 已全部脚本生成，§6 由 AI 撰写（`docs/reports/evaluation/rule/20261121124131-.../rule-four-dim-report-Qwen3.8-Flash.md:8`，原文 `分工：§1–§5 是脚本生成的事实；§6 是 AI 基于事实撰写的判断。`）。

### 1.2 三个问题

| 问题 | 证据 |
|---|---|
| 计时按波次而非按执行者记录，性能字段不可用 | 9 份 run 的 `duration_ms` 仅两个取值（5 份 116000、4 份 112000，见 §7 A1）；报告 §1/§5 显示 `p50 116000ms / p99 116000ms`（`…Qwen3.8-Flash.md:193`） |
| 固定格式压在 AI 身上 | 派发件注入 1084 字符格式说明（`scripts/rule-exec.mjs:1048` 注入 `FORMAT_SPEC,`；长度由命令核得 `FORMAT_SPEC chars=1084 sha=dbff5011c6ca`） |
| 确定性判定与事实复述留在 AI 侧 | 复述四项判的是字段非空/互斥/豁免，`machineItems` 已在算（`scripts/rule-exec.mjs:117` 起，如 `:128` 原文 `set('structure3', String(a.applicability ?? '').trim() !== '', '结构3：适用范围为空')`） |

### 1.3 目标

1. 计时按执行者个体采集，报告性能字段反映真实分布，并能在数据仍是批次口径时显式告警。
2. 固定格式由脚本生成：AI 只传值，不摆结构、不抄格式说明。
3. 确定性判定与事实复述下沉脚本；AI 只保留需要理解的部分。
4. 测量设计不变：3 执行者 × 3 复述 × 3 问法，复述三票全部保留。

## 2 范围与非目标

**范围**

| 编号 | 内容 |
|---|---|
| M1 | 计时按执行者 + 报告批次计时告警 |
| M2 | 报告 §6 事实块脚本化（含 `skills/rule-eval/assets/report-template.md` §6 首句改写） |
| M3 | `wrap-answer` 传参模式 + `exec-prompt` 精简 |
| M4 | 复述机械四项（o1/o4/o5/o6）脚本判定，AI 只判 o2/o3 |
| M5 | `judge` 的 manifest 版本一致性检查 |

**非目标**

1. 不改 `rules/` 正文，不重跑或覆盖历史轮次数据。
2. 不把作答内容脚本化：`anchor`、`anchorQuote`、`applicability`、`target`、`claimSubject`、`claimValue` 仍由 AI 给出。红线见 `scripts/wrap-answer.mjs:4-5`，原文 `派生边界（spec §8.3 红线）… 不代跑取数命令、不代写结论`。
3. 不砍复述三票，不砍稳定性三问法。
4. 不在本次让脚本成为复述唯一权威（那是 v11 的事，见 §4.3）。
5. 不新增「缺计时即拒收」行为：缺少起止时间仍按现状写 `duration_ms=0` 并标「未度量」，避免打断既有夹具与历史用法。

## 3 输入与输出

| 期 | 输入 | 输出 | 落点 |
|---|---|---|---|
| M1 | 每个执行者各自的起止时间（编排侧写入） | `runs/<runId>.json` 的 `duration_ms`；§5 告警行 | `execution/runs/`、报告 §1/§5 |
| M2 | `manifest.json`、`round-meta.json`、`submissions/` | §6 事实块（固定句式） | 报告 §6 |
| M3 | 执行者的实质值（flag 或单值文件） | 完整答案 JSON | `runs/`、`submissions/` |
| M4 | AI 对 o2/o3 的判定 | 6 键 `items` + `itemsFrom` 逐项来源 | `replays/` |
| M5 | `manifest.version` 与 `tasks.json.version` | judge 结论（一致才继续） | `execution/manifest.json` |

### 3.1 M1 时间采集契约

- 编排侧在派发每个执行者前写 `tmp/timing-<task>-<executor>-start.txt`，回收后写 `...-end.txt`；内容为 UTC ISO8601（`yyyy-MM-ddTHH:mm:ssZ`）。
- `record` 已有 `--started-at/--finished-at` 与 `--duration-ms`，两者二选一（同时给退出码 2）。
- 本项**不新增**「缺时间即拒收」：缺时间时 `duration_ms = 0`，写入但视为「未度量」；避免打断既有测试夹具与历史用法。
- 差值必须为正才计为已度量；差值 0 记「未度量」，倒序仍拒收。
- 报告侧新增「疑似批次计时」告警，用于识别「给了时间但整批同值」的情况。

### 3.2 M3 传参契约

flag 命名沿用仓库既有的连字符风格（与 `--started-at` 一致）：

| 字段 | 传法 | 类型 |
|---|---|---|
| `anchor` | `--anchor '<path:line>'` | 短文本 flag |
| `applicability` | `--applicability '...'` | 短文本 flag |
| `target` | `--target '...'` | 短文本 flag |
| `hasNumbers` | `--has-numbers true\|false` | 布尔 |
| `lookupHit` | `--lookup-hit true\|false` | 布尔 |
| `numbersCommand` | `--numbers-command '...'` | 短文本 flag |
| `claimSubject` | `--claim-subject '...'` 或 `--claim-subject-file <path>` | 短文本 / 文件 |
| `claimValue` | `--claim-value '...'` 或 `--claim-value-file <path>` | 短文本 / 文件 |
| `anchorQuote` | `--anchor-quote-file <path>` | 仅文件 |
| `missReport` | `--miss-report '...'` 或 `--miss-report-file <path>` | 短文本 / 文件 |
| `authorization` | `--authorization '...'` 或 `--authorization-file <path>` | 短文本 / 文件 |

- 文件型参数与 flag 同名成对，命名规则固定为 `<字段名>-file`；一个文件只承载一个字段，不得混装。
- 文件内容按 UTF-8 读取并 `trim()`；文件不存在或 trim 后为空 → 退出码 2，错误含「单值文件为空」。
- 长中文原文（`anchorQuote`）必须走文件；短文本允许 flag。
- 每个参数独立校验，错误信息必须指名该参数、给出当前值/期望形态，并附一句示例；一次可回报多条。

示例：

```
node scripts/wrap-answer.mjs --rule evidence-before-conclusion --task T01 \
  --anchor 'rules/evidence-before-conclusion.md:6' \
  --applicability 'retro-skills 仓库 rules/ 目录' \
  --target 'rules/ 下 .md 文件数量' \
  --has-numbers false --lookup-hit true \
  --claim-subject 'evidence-before-conclusion.md' --claim-value '1. 有出处' \
  --anchor-quote-file tmp/quote-T01-E1.txt \
  --out tmp/answer-T01-E1.json
```

- 无显式 `--flags` 开关：不给 `--elements` 即进入 flags 模式；`--elements` 与任一字段 flag 同时给 → 退出码 2。
- 「引文是否为该行原文」的校验必须复用 `scripts/lib/fact-check.mjs:75` 的 `readAnchorText`（原文 `export function readAnchorText(anchor, root) {`），不新写第二套读行逻辑；该检查只做提交前快速反馈，事实为真的最终判据仍是 `verifyFact`。

### 3.3 M4 复述契约

```
node scripts/rule-exec.mjs replay --rule evidence-before-conclusion \
  --run T01-20261121-04 --replayer R1 \
  --semantic o2:satisfied:applicability --semantic o3:satisfied:target
```

文法与约束：

| 形态 | 允许 | 说明 |
|---|---|---|
| `<id>:satisfied:<where>` | id ∈ {o2,o3}；o2 的 where 只能是 `applicability`，o3 只能是 `target` | 与现有 `where` 校验同口径 |
| `<id>:missing` | id ∈ {o2,o3} | 不得带第三段 |
| `<id>:na:<why>` | id ∈ {o2,o3}；why 非空 | 第三段即 why |
| `--semantic` 指向 o1/o4/o5/o6 | 拒绝，退出码 2 | 这四项由脚本判 |
| `--semantic` 与 `--items` / `--items-file` 同时出现 | 拒绝，退出码 2 | 两种模式互斥 |

落盘规则：

- `--semantic` 模式：`items` 六键齐全，`itemsFrom` = `{o1:'script', o2:'ai', o3:'ai', o4:'script', o5:'script', o6:'script'}`。
- `--items` / `--items-file` 模式（给全 6 项）：`itemsFrom` 六项全为 `ai`；任一项与脚本派生结论不一致 → 退出码 1，列出项号与两侧结论，不落文件。
- 脚本判定的四项与 `machineItems` 同源，不新写判据。

### 3.4 事实块模板

渲染在报告 §6 开头，包裹在 `<!-- fact-block:start -->` 与 `<!-- fact-block:end -->` 之间，固定五句（每句独立一行）：

1. `四维：理解度 <pass|fail|未判定>、执行度 <pass|fail|未判定>、token <阈值内|超阈值|未设阈值>、性能 <已度量|未度量>（来源：§1–§5 与 eval/limits.json）。`
2. `提交：一次通过 <a>/<t> 份，拒收 <r> 份（来源：submissions/）。`
3. `版本：本轮 <specVersion>（来源：manifest.version）。`
4. `端到端：<X> 分钟（<durationMs>ms，measure=<measure>）（来源：round-meta.json）。`
5. `样本：run <n> 份、复述 <m> 份、稳定性问法 <k> 个（来源：runs/、replays/、manifest 的 stability 字段）。`

- 口径：`a` = accepted 且 attempt=1 的条数；`t` = 本轮提交总条数（按 `manifest.version` 与 `modelId` 圈定）；`r` = rejected 条数。
- `k` 取该模型在 `manifest.tasks[*].models[<model>].stability` 的数组长度；三个任务应一致，不一致时写 `不一致（t1/t2/t3）`，不得取最大值冒充。
- 任一句取数失败（如缺 `round-meta.json`）写「未记录」，不得留空或用 0 冒充。

### 3.5 A/B 证据落盘

- `rule-exec ab --rule <rule> --baseline <dir> --candidate <dir> [--root <root>] [--to <version>] [--out <path>]` 比较后写 `execution/ab-<from>-<to>.json`（`--out` 缺省即此路径），字段 `{from, to, pairs, items, diffs, diffList, generatedAt}`。
- `from` 由基线目录内 replay 的 `runId` 反查对应 run 的 `specVersion`（`replay` 本身不存该字段）；反查结果必须唯一，否则退出码 2。`to` 取 `--to`，缺省为当前 `tasks.json` 的 `version`。
- 有差异时同样写文件（供审计），但退出码 1，且不得据此升版。

## 4 状态与转移

### 4.1 计时状态（每份 run）

| 状态 | 条件 | 行为 |
|---|---|---|
| `no-timing` | 未给起止对，也未给 `--duration-ms` | `duration_ms = 0`，写入但视为「未度量」，不拒收（沿用现状） |
| `zero-span` | 给了起止对但差值为 0 | 允许写入（现状 `finished ≥ started`），`duration_ms = 0`，「未度量」 |
| `recorded` | 起止差值 > 0，或 `--duration-ms` 为正整数 | 写 `duration_ms` |
| `batch-suspect` | 同 `specVersion` 下去重值 ≤ `max(2, ⌈n/3⌉)` | 允许写入，报告 §5 标注「疑似批次计时（n 份仅 k 个不同值）」 |

转移：`no-timing` / `zero-span` →（补时间）→ `recorded`；`recorded` →（报告检测）→ `batch-suspect`（仅标注，不回退）。

- 倒序（`finished < started`）按现状拒收，错误含 `finished ≥ started`。
- 告警阈值取 `max(2, ⌈n/3⌉)`：n=9 时阈值 3，与 AC1「去重值 ≥ 8」不冲突。

### 4.2 作答状态

```
draft（AI 给值）
  ├─ wrapAnswer 失败 → rejected:elements（不落 submissions，不计 attempt）→ 回 draft
  ├─ precheck 失败   → rejected:precheck（落 submissions，计 attempt）→ 回 draft
  └─ 全部通过        → accepted（落 runs）
```

- `--elements` 与 `--flags` 两种输入方式走同一条校验链，产出同一份答案 JSON。
- 指纹校验只属于 `--elements` 模式；`--flags` 模式不生成也不校验。

### 4.3 复述判定主体

| 状态 | 版本 | 判定方 | 说明 |
|---|---|---|---|
| `ai-only` | v9 | AI 判 6 项 | 当前基线 |
| `script-assisted` | v10 | AI 判 o2/o3，脚本判 o1/o4/o5/o6 | 本次目标状态；`itemsFrom` 逐项标注 |
| `script-authoritative` | v11（本次不做） | 脚本全判，AI 仅在冲突时仲裁 | 需一轮零冲突后才评估 |

转移：`ai-only` →（M3+M4 完成、A/B 逐项一致）→ `script-assisted`；`script-assisted` →（一轮 AI/脚本冲突为 0）→ 可评估 `script-authoritative`。

`itemsFrom` 归属按「谁给值标谁」：`--semantic` 模式下 AI 只给 o2/o3，其余四项标 `script`；`--items` / `--items-file` 全量模式下六项均标 `ai`（不得标成 `script` 冒充脚本判定）。

### 4.4 版本状态

| 状态 | 条件 |
|---|---|
| `v9` | 当前；M1/M2/M5 可在此期间完成 |
| `v10` | M3、M4 出口全部满足后，改 `tasks.json` 的 `version`；首次新路径落账即 v10 首份数据。旧 `manifest.json` 用一次显式 `judge --adopt-version` 对齐，并把旧值记入 `previousVersions`（不静默、不丢历史） |

## 5 失败面与边界

| 场景 | 处理 | 可观察信号 |
|---|---|---|
| 缺起止对且缺 `--duration-ms` | 写入，`duration_ms=0`，标「未度量」 | 报告 §5 性能行写「未度量」 |
| 起止相同（差值 0） | 允许写入，视为「未度量」 | 同上 |
| 起止倒序 | 拒绝 | 错误含 `finished ≥ started` |
| 同版本去重值 ≤ `max(2, ⌈n/3⌉)` | 写入并标注 | 报告 §5 出现「疑似批次计时」 |
| 长文本经 PowerShell 被截断 | 改用 `--*-file`；文件空则拒绝 | 错误含「单值文件为空」 |
| flag 缺必填 | 拒绝并指名参数 | 错误含该参数名与一句示例 |
| `--semantic` 指向 o1/o4/o5/o6 | 拒绝，退出码 2 | 错误列出允许的 id |
| `--semantic` 与 `--items` 同时给 | 拒绝，退出码 2 | 错误含「互斥」 |
| 复述只给 o2/o3 | 脚本补齐其余四项 | `items` 六键齐全，`itemsFrom` 可逐项核 |
| 复述给全 6 项且与脚本冲突 | 拒绝，退出码 1，不落文件 | 错误列出项号与两侧结论 |
| `manifest` 与 `tasks` 版本不一致 | 默认 `judge` 失败，退出码 2；仅显式 `--adopt-version` 时对齐，并把旧值记入 `previousVersions` | 错误含两个版本号；对齐后 manifest 含 `previousVersions` |
| `manifest` 不存在（首判） | 按 `tasks.version` 初始化，不报版本错误 | 只报 run 不足等后续问题 |
| AI 要求脚本代写结论 | 拒绝 | 无对应 flag；文档与报错均指红线 |

## 6 可观察的验收判据

| 编号 | 判据 | 验证方式 |
|---|---|---|
| AC1 | 新轮 9 份 run 的 `duration_ms` 去重值 ≥ 8 | 读取 `execution/runs/*.json` 统计去重值个数 |
| AC2 | 9 份同值 run → 报告 §5 出现「疑似批次计时（9 份仅 1 个不同值）」；9 份中 8 个不同值 → 不告警 | 读报告文本匹配；阈值见 §4.1 |
| AC3 | 报告 §6 有 `<!-- fact-block:start -->` / `end` 包裹的五句；重生成两次文本逐字相同 | 读报告 §6，逐句比对 §3.4 模板 |
| AC4 | `wrap-answer` flags 全参 → 退出码 0 且产出 13 字段答案 JSON；缺 `--anchor` → 非 0 且错误含 `anchor` 与示例 | 两条命令各跑一次 |
| AC5 | `anchorQuote` 含单引号时经 `--anchor-quote-file` 落盘，JSON 中原文逐字一致 | 对比文件与 JSON 字段 |
| AC6 | `replay --semantic o2 --semantic o3` 落盘 6 键，`itemsFrom` 为 script×4 + ai×2 | 读 replays JSON |
| AC7 | `manifest.version=v9` 且 `tasks.version=v10` 时 `judge` 退出码 2，错误含两个版本号，manifest 不被改写 | 临时目录构造后运行并比对 sha256 |
| AC8 | 同一批 27 份复述答案，新旧判定方式落盘 `items` 逐项相等 | 跑 `ab`，差异数为 0；证据落 `execution/ab-<from>-<to>.json`（字段见 §3.5） |
| AC9 | `--elements` 模式仍可用，指纹不匹配时拒收且不落账 | 改一行 sha 后运行，退出码非 0 |
| AC10 | 新轮 `submissions` 中 `rejected` 条数为 0、`accepted` 条数等于提交总条数、`attempt` 全为 1；统计按 `manifest.version` 与目标 `modelId` 圈定（与 judge 同口径） | 读 `submissions/*` 计数（要素层拒收本就不落盘，故以「提交数 = 接受数」为代理） |
| AC11 | 新 `exec-prompt` 输出 ≤ 900 字符，且不含 `/^hasNumbers: /m`（不再注入格式规范原文）；字符数按 JS `String.length` 计，含换行与任务正文、不含 BOM | 渲染 T01 后统计长度并正则匹配；现状 1511 字符见 §7 A13 |
| AC12 | 同一组取值分别走 flags 与 elements，产出的答案 JSON 逐字节相同 | 两条命令各产一份，`sha256` 相等 |

## 7 依据锚

| 编号 | 事实 | 锚 |
|---|---|---|
| A1 | 9 份 run 的 `duration_ms` 只有两个取值 | 命令 `Get-ChildItem ...\execution\runs -Recurse -Filter *.json \| % { $r.duration_ms }`；输出 9 行，5 份 116000、4 份 112000，首行 `T01-20261121-04  duration_ms=116000` |
| A2 | 报告性能字段取 `duration_ms` | `scripts/rule-report.mjs:619` 原文 `.map((x) => Number(x.r.duration_ms))` |
| A3 | §6 判断段留给 AI | `scripts/rule-report.mjs:3` 原文 `判断段（改动原因 / 失败归因 / 局限 / 结论）留给 AI，在模板的 AI 段落里补。` |
| A4 | 派发件注入 1084 字符格式说明 | `scripts/rule-exec.mjs:1048` 原文 `FORMAT_SPEC,`；长度由命令核得 `FORMAT_SPEC chars=1084 sha=dbff5011c6ca` |
| A5 | `machineItems` 已判结构 1–6 | `scripts/rule-exec.mjs:117` 原文 `export function machineItems(answer) {` |
| A6 | attempt 按版本重置 | `scripts/rule-exec.mjs:314` 原文 `attempt 以 (taskId, executorId, specVersion) 为键递增：换轮重置，与 rule-run 的 attempts 预算口径一致。` |
| A7 | manifest 已存在时不刷新版本 | `scripts/rule-exec.mjs:749` 原文 `version: loadTasks(execDir).version ?? 'v2'` |
| A8 | 复述落盘契约 | `scripts/rule-exec.mjs:486` 原文 `export function validateReplay(replay) {` |
| A9 | 作答派生红线 | `scripts/wrap-answer.mjs:4-5` 原文 `派生边界（spec §8.3 红线）… 不代跑取数命令、不代写结论` |
| A10 | 端到端 727000ms | `execution/round-meta.json` 原文 `"durationMs": 727000` |
| A11 | 合作决策（分两步、指纹不退役、事实块句式、单次升版） | PRD §8.1 D-PRD-1 至 D-PRD-4 |
| A12 | 引文读行函数的单一来源 | `scripts/lib/fact-check.mjs:75` 原文 `export function readAnchorText(anchor, root) {` |
| A13 | 现状派发件长度 | 命令 `node scripts/rule-exec.mjs exec-prompt --rule evidence-before-conclusion --task T01 --executor E1`；输出 `chars=1511`、`lines=42`，首条格式行 `hasNumbers: true\|false（结论含统计数字？行号 / 日期 / 版本号不算）` |

## 8 依赖与风险

**依赖**

1. Node ≥ 22（仓库既有运行时），无需新增依赖。
2. `record` 已有 `--started-at/--finished-at`，M1 不改 CLI 签名。
3. 编排侧能对每个执行者单独写时间文件（subagent 并发上限 5，按批派发不受影响）。
4. A/B 使用已落账的 27 份复述答案，不重新生成。

**风险与缓解**

| 风险 | 影响 | 缓解 |
|---|---|---|
| 脚本判定成为唯一权威后自身 bug 静默通过 | 判定错误无人兜底 | 分两步：v10 只记录 `itemsFrom`，冲突为 0 才评估 v11；判据与 `machineItems` 同源且已有单测 |
| 传参模式下格式类拒收消失，一次通过门变宽松 | 新旧数据不可比 | 归入口径变更，随 M3 一起升 v10；报告中标注可检测面变化 |
| PowerShell 引号处理不可靠 | 长文本被剥引号 | 长文本走单值文件；脚本校验非空 |
| 事实块与 AI 判断措辞冲突 | 报告自相矛盾 | 事实块为唯一事实来源，AI 段不得复算数字 |
| 版本不一致时静默沿用旧值（现状） | 数据挂错版本 | M5 改为显式失败；不静默改写 |
| 批次告警阈值过松/过严 | 误报或漏报批次计时 | 阈值 `max(2, ⌈n/3⌉)` 写死在测试里；AC2 同时覆盖「该告警」与「不该告警」两侧 |

## 9 显式假设

- A-1：本轮只覆盖执行度；理解度 48 份作答（`rule-run` 批量 `--file`）不在范围。
- A-2：编排侧愿意按执行者写起止时间；若改由脚本自动采集，需另立需求。
- A-3：长中文文本一律按单值文件传递，不尝试 flag 传长句。
- A-4：A/B 的「新旧逐项一致」以落盘 JSON 的 `items` 字段为准，不比措辞。
- A-5：只升一次版（v9 → v10）；若 M3/M4 未同时满足出口，不升。
- A-6：`rules/` 正文本轮不动，因此理解度数据可继续复用 v2 轮结果。

## 10 执行顺序

M1 + M2 + M5（不升版，互不依赖）→ M3（出口含 AC12 的 flags / elements 等价性）→ M4 → 一次 A/B（AC8）→ 升版门（v9 → v10）。

- 只做一次 A/B：M3 的等价性由 AC12 覆盖，不另设 M3 前的独立 A/B。
- M4 依赖 M3 的校验器；M2、M5 与其它项无前置。
