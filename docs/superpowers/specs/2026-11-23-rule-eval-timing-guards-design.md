# rule-eval 计时与守卫设计（elements 唯一 / clean 无标记不删 / 开始时间打点）

> 状态：已定稿（待实现）｜日期：2026-11-23｜需求来源：本文档同轮对话与 [PRD 20261123202000](../prd/20261123202000-rule-eval-elements-only-and-clean-guard.md)｜范围：`scripts/rule-exec.mjs`、`scripts/rule-clean.mjs`、`scripts/rule-run.mjs`、`scripts/rule-questions.mjs`、`scripts/rule-report.mjs`、`scripts/rule-cross.mjs`、`scripts/lib/rule-eval-state.mjs`、`skills/rule-eval/SKILL.md` 与相关测试

## 1 背景与目标

### 1.1 背景

一次 rule 四维评测出现两次返工，且没有留下任何分维度、单题耗时。

| 事件 | 事实 | 依据锚 |
|---|---|---|
| 返工一 | 派发件缺格式指纹，3 份要素被拒收 | `scripts/rule-exec.mjs:1044-1045`（`const mode = flags.mode ?? 'flags'`） |
| 返工二 | 报告生成后跑 clean，整轮证据被清空 | `scripts/rule-clean.mjs:161`（`const shouldClean = marker ? true : hasModelDirs(dataRoot)`） |
| 计时缺失 | 每份 run 的 `duration_ms` 为 0，整轮时长为事后估算 | `scripts/rule-run.mjs:121`（`duration_ms: opts.durationMs ?? 0`） |

共同点：脚本把「正确做法」留给了人记。

### 1.2 目标

- G1：派发只有 elements 一种形态，格式指纹不可能被绕过。
- G2：`clean --if-rule-changed` 在无标记时只登记、不清证据；清空只走显式动作。
- G3：整轮、分段、单项三类耗时全部来自实测，缺失即拒收，不再静默写 0。
- G4：规则标记在开工时写入，收尾不存在「补标记」动作。
- G5：拒收与编排偏差有独立落点，不污染模型账。

## 2 范围与非目标

### 2.1 范围

| 命令 | 变化 |
|---|---|
| `rule-exec exec-prompt` | 默认且只允许 elements；写单项开始时间 |
| `rule-exec replay-input` | 写复述开始时间 |
| `rule-exec record` / `replay` | 缺开始时间拒收（exit 2）；按开始时间算时长 |
| `rule-exec stability-prompt`（新增） | 渲染换问法派发件并写开始时间 |
| `rule-exec judge` | 读取稳定性变体时长；保留原有判定口径 |
| `rule-clean` | `--if-rule-changed` 无标记不删；新增 `--force` |
| `rule-questions prompt` | 写理解度批次开始时间；要求本轮已开工 |
| `rule-run record` | 记录 `startedAt`；读取批次开始时间算 `duration_ms` |
| `rule-report` | 新增 `--init` / `--finish`；目录以开始时间为戳；§5 输出实测时长 |
| `rule-cross packet` / `ingest` | 写/读跨模型开始时间 |
| `rule-eval-state` | `next` 保持现状；由 clean 守卫保证「按 next 跑也不会误删」 |

### 2.2 非目标

- 不改评分口径、报告结构、产物目录布局。
- 不做理解度单题级打点（一次渲染 16 题，默认批次级）。
- 不改模型答题与语义判定本身。
- 不清理 `tmp/` 下既有散文件，不引入 `tmp/<轮次>/` 命名空间。
- 不改多模型判定单位（仍为 `(specVersion, modelId)`）。

## 3 术语

- **编排偏差**：由编排方（AI）而非模型造成的错误，例如派发件漏指纹、时间未打点。
- **开始时间戳**：派发命令执行瞬间写入的 ISO 时间，按「键」存储。
- **整轮**：从 `rule-report --init` 到 `rule-report --finish`。
- **分段**：理解度 / 执行度 / 复述 / 稳定性四段的起止区间。
- **单项**：单题批次、单任务单执行者、单 run 单复述者、单任务单变体。
- **安全默认**：不满足前置条件时拒绝执行，而不是写一个占位值。

## 4 输入与输出

### 4.1 命令契约

| 命令 | 必填 | 可选 | 退出码 |
|---|---|---|---|
| `rule-report --init` | `--rule`、`--model` | `--spec-version` | 0 成功；2 状态冲突 |
| `rule-report --finish` | `--rule`、`--model` | — | 0 成功；2 缺开始或判定未完 |
| `rule-exec exec-prompt` | `--rule`、`--task`、`--executor` | `--out` | 0 成功；2 参数/前置错误 |
| `rule-exec record` | `--rule`、`--task`、`--executor`、`--model`、`--elements` | `--started-at`、`--finished-at`、`--duration-ms`、`--note` | 0 accepted；1 拒收；2 参数/前置错误 |
| `rule-exec replay-input` | `--rule`、`--run` | `--mode` | 0 成功；2 无此 run |
| `rule-exec replay` | `--rule`、`--task`、`--run`、`--replayer`、`--items-file` | — | 0 成功；1 不合规；2 参数/前置错误 |
| `rule-exec stability-prompt` | `--rule`、`--task`、`--variant` | `--variant-text-file` | 0 成功；2 参数/前置错误 |
| `rule-clean --if-rule-changed` | `--rule` | `--yes`、`--force` | 0 成功；2 参数错误 |
| `rule-questions prompt` | `--rule` | — | 0 成功；2 未开工 |
| `rule-run record` | `--rule`、`--question`、`--answer`、`--model`、`--prompt`、`--context`、`--attempt-kind` | `--duration-ms` | 0 成功；2 参数/前置错误 |
| `rule-cross packet` | `--model`、`--out` | — | 0 成功；2 参数错误 |
| `rule-cross ingest` | `--model`、`--file`、`--out` | — | 0 成功；2 缺开始时间 |
| `rule-report --abandon` | `--rule`、`--model` | — | 0 成功；2 无未完成轮 |

**时间参数优先级**：显式 `--started-at`+`--finished-at` > `--duration-ms` > 开始时间戳文件。三者都没有时，三类记录一律 exit 2（历史数据中已有的 0 不追溯）。

**退出码语义**（消除「拒收」两义）：

| 退出码 | 含义 | 落账 |
|---|---|---|
| 2 | 前置缺失或参数错误（编排偏差） | 写 `deviations.json`；不写 submissions；不计 attempt |
| 1 | 机检不过或要素不合规 | 元素层/指纹：写 `deviations.json`，不落 submissions；precheck：写 rejected submission 并计 attempt |
| 0 | 成功 | accepted（如有提交） |

适用范围：退出码语义约束全部命令。`deviations.json` 只在有派发或提交语义的命令（`record`、`replay`、`ingest`）写入；`report`、`clean`、`prompt` 等只保证退出码，不改提交账。

### 4.2 落盘 schema

**`<报告目录>/run.json`**

```json
{
  "rule": "evidence-before-conclusion",
  "model": "deepseek-v4.1-flash",
  "specVersion": "v14",
  "startedAt": "2026-11-23T12:00:00.000Z",
  "finishedAt": "2026-11-23T12:18:00.000Z",
  "durationMs": 1080000,
  "measure": "wall-clock"
}
```

- `finishedAt` / `durationMs` / `measure` 由 `--finish` 写入；`--init` 只写前四个。
- 目录名 = `stamp(startedAt)`（沿用 `scripts/rule-report.mjs:388` 的本地时间实现）+ `-<rule>-four-dim`。

**`execution/eval-run.json`（活动轮指针）**

```json
{
  "reportDir": "docs/reports/evaluation/rule/20261123203000-evidence-before-conclusion-four-dim",
  "startedAt": "2026-11-23T12:30:00.000Z",
  "specVersion": "v14",
  "finishedAt": null,
  "abandoned": false
}
```

- `--init` 写入；`--finish` 补 `finishedAt`；`--abandon` 把 `abandoned` 置 true。
- `rule-questions prompt`、`record`、`--finish`、`--abandon` 都读这个指针，不必扫描 `docs/reports/`。状态探针保持只读现有状态，不依赖指针。

**`execution/timing/<task>-<executor>.json`**

```json
{ "key": "T01-E1", "startedAt": "2026-11-23T12:00:00.000Z", "meta": { "task": "T01", "executor": "E1" } }
```

同一键再次派发时覆盖并保留 `previous` 数组（最多 5 条），便于发现重派。

**`understanding/timing/batch-<n>.json`**

```json
{ "key": "batch-1", "startedAt": "...", "meta": { "promptVersion": "p1" } }
```

**`execution/deviations.json`**

```json
{ "rule": "...", "items": [ { "at": "...", "kind": "missing-format-spec-sha", "task": "T01", "executor": "E1", "next": "node scripts/rule-exec.mjs exec-prompt --rule ... --task T01 --executor E1" } ] }
```

只记编排偏差，不进模型分数。理解度相关的偏差写同结构的 `understanding/deviations.json`。

**`rule-hash.json`**：沿用现有 schema，改由 `rule-report --init` 写入。

## 5 状态与转移

### 5.1 轮次状态（沿用现有状态机，新增动作）

| 当前状态 | `--init` 行为 | 后继 |
|---|---|---|
| `fresh` | 建目录、写 `run.json`、写标记 | `ready` |
| `legacy-no-marker`（有产物无标记） | 建新目录、写 `run.json`、写标记；**不删旧产物** | `ready` |
| `rule-changed`（标记 hash 不同） | 清派生与模型产物，再建目录、写 `run.json`、写标记 | `ready` |
| `ready` / `partial` | 若存在未完成 `run.json` → exit 2，提示 `--finish` 或 `--abandon`；若上一轮已完成 → 幂等返回既有目录，不新建；若上一轮已放弃 → 建新轮 | 不变 / `ready` |

### 5.2 计时状态

```
未打点 → 已打点 → 已回收 → 已判定
```

| 转移 | 触发 | 写入 |
|---|---|---|
| 未打点 → 已打点 | 派发命令 | `timing/<key>.json` |
| 已打点 → 已回收 | `record` / `replay` / `rule-run record` | run 的 `startedAt` 与 `duration_ms` |
| 已回收 → 已判定 | `judge` / `rule-run judge` | manifest |
| 整轮 | `--init` → `--finish` | `run.json` |

### 5.3 守卫矩阵

| 命令 | 前置 | 不满足时 |
|---|---|---|
| `record` | 存在对应 `timing/<key>.json` 或显式时间参数 | exit 2，stderr 给出重新派发的完整命令；写 `deviations.json` |
| `replay` | 存在对应复述开始时间或显式参数 | 同上 |
| `rule-run record` | 本轮 `run.json` 存在且理解度批次已打点 | exit 2，提示回到 `rule-questions prompt` |
| `rule-report --finish` | `run.json` 存在；三轮判定完成 | exit 2，列出缺项 |
| `rule-clean --if-rule-changed` | 无 | 无标记时只写标记；有产物也不删 |
| `rule-report`（生成） | `finishedAt` 存在 | 否则 §5 标「未完成」，且不得输出 PASS |

## 6 失败面与边界

| 失败面 | 处理 |
|---|---|
| 派发件缺指纹 | `record` 拒收，写 `deviations.json`，不写 `submissions/`，不计 attempt |
| 锚行号越界或指向不存在 | 归 precheck：exit 1，写 rejected submission，计 attempt（与提取要素无关） |
| 开始时间缺失 | exit 2，不落任何模型账 |
| 开始时间在未来 / 差值 ≤ 0 | exit 2 |
| 同一键重复派发 | 覆盖主记录，保留 `previous`；报告在 §6 标注「重派 N 次」 |
| 轮中格式规范变化 | 派发时把 `format-spec-sha` 写入 `timing/<key>.json`；回收不一致时 exit 2，提示「重开本轮」，不零散拒收 |
| 轮中规则正文变化 | `--finish` 检测标记 hash 与当前正文不一致 → exit 2，提示重开本轮 |
| 未完成轮开局 | 再次 `--init` 时 exit 2，提示 `--finish` 或 `--abandon` |
| `--force` 与 `--all` 同用 | exit 2（语义重复） |
| 报告缺任一段时长 | 标「未完成」，不输出 PASS |

## 7 可观察的验收判据

- **AC1**：`exec-prompt` 不带 `--mode` 时，输出含 `format-spec-sha: <当前 formatSpecSha()>`，且该值与 `tools/docgen/models/rules/evals/common/format-spec.json` 的派生值一致。
- **AC2**：`exec-prompt --mode flags` 退出码 2，stderr 含「flags 派发模式已移除」。
- **AC3**：未派发直接 `record --elements` → 退出码 2，`submissions/` 无新增文件，`deviations.json` 新增 1 条。
- **AC4**：派发后立即 `record --elements` → accepted，`duration_ms` 为正数，且与「回收时刻 − startedAt」相差不超过 2 秒。
- **AC5**：`rule-report --init` 后，报告目录名与 `run.json.startedAt` 的本地时间一致；`--finish` 后 `finishedAt` 与 `durationMs` 均为正。
- **AC6**：`rule-report --finish` 后报告 §5 出现整轮与理解度 / 执行度 / 复述 / 稳定性四段时长，`measure=wall-clock`。
- **AC7**：无标记 + 有产物时 `rule-clean --if-rule-changed --yes` → 退出码 0，产物数量不变，`rule-hash.json` 存在。
- **AC8**：无标记 + 有产物时 `rule-clean --if-rule-changed --yes --force` → 产物被清空。
- **AC9**：`--init` 写标记后，收尾再跑 `rule-clean --if-rule-changed --yes` → 输出含「rule 未变」，产物不变。
- **AC10**：跳过 `--init` 直接 `rule-questions prompt` → 退出码 2，stderr 含 `rule-report --init` 完整命令。
- **AC11**：`--finish` 时若规则正文 hash 与标记不一致 → 退出码 2，提示重开本轮。
- **AC12**：报告缺执行度时长时，报告顶部状态不为 PASS，§5 该格为「未完成」。
- **AC13**：存在未完成 `run.json` 时再次 `--init` → exit 2；`--abandon` 后该 `run.json` 标 `abandoned`，证据文件不变，可重新 `--init`。
- **AC14**：`rule-cross packet` 写 `execution/timing/cross-<model>.json`；`ingest` 得到正数 `durationMs`，缺开始时间 exit 2。
- **AC15**：`stability-prompt` 写 `execution/timing/stability-<task>-<variant>.json`；`judge` 读取后 3 个变体各有时长，缺任一则 exit 2。
- **AC16**：`rule-clean --all` 删除 `execution/timing/`、`understanding/timing/` 与 `execution/eval-run.json`；`--if-rule-changed` 不删。
- **AC17**：`record --elements` 的锚行号超出文件行数 → exit 1，写 rejected submission，attempt +1。

## 8 依据锚

| 结论 | 锚 |
|---|---|
| 派发默认 flags | `scripts/rule-exec.mjs:1044-1045` |
| flags 分支不注入规范与指纹 | `scripts/rule-exec.mjs:1056-1075` |
| elements 分支注入规范与指纹 | `scripts/rule-exec.mjs:1077-1094` |
| record 缺时间缺省 0 | `scripts/rule-exec.mjs:1156-1158`、`scripts/rule-run.mjs:121` |
| clean 无标记即清 | `scripts/rule-clean.mjs:161` |
| clean --all 删标记 | `scripts/rule-clean.mjs:257` |
| 报告目录收尾取名 | `scripts/rule-report.mjs:485` |
| 报告读轮次时长 | `scripts/rule-report.mjs:713` |
| 状态探针无标记 next=clean | `scripts/lib/rule-eval-state.mjs:286` |
| 格式规范来源 | `tools/docgen/models/rules/evals/common/format-spec.json:6` |
| SKILL 开工步骤 | `skills/rule-eval/SKILL.md:49` |

## 9 依赖与风险

| 风险 | 影响 | 缓解 |
|---|---|---|
| clean 语义变化被旧用法依赖 | 旧用户以为会自动清 | 保留 `--all`；`--if-rule-changed` 输出「未删除」并把 `--force` 写进提示 |
| 删除 flags 模式影响外部脚本 | 外部调用 `--mode flags` 报错 | 全仓检索只命中 SKILL 与 rule-exec 自身；`wrap-answer` CLI 保留 |
| 计时文件堆积 | 每轮增加若干小文件 | `--all` 连 `timing/` 一起删；单轮内按 key 覆盖 |
| 未完成 `run.json` 阻塞下一轮 | 中断后无法开工 | 提供 `--abandon` 归档未完成轮，不删除证据 |
| 时钟回拨 | duration 为负 | 启动时校验差值 > 0，否则 exit 2 |
| 轮中规则/规范变化 | 前后半批口径不一 | 派发时冻结 hash，回收与收尾各校验一次 |

## 10 显式假设

- A1：评测由单一编排方串行驱动；不处理多人并发写同一 rule。
- A2：报告目录名以开始时间的本地时区为准；跨时区不作兼容。
- A3：`--abandon` 只把 `run.json` 标记为 `abandoned`，不删除任何证据。
- A4：稳定性变体文本由 AI 生成，脚本只负责渲染、打点与收集。
- A5：现有 `round-meta` 保留，作为 `run.json` 缺失时的兼容读取来源。
- A6：`timing/` 目录不进入评分，不影响四维判定的分子分母。

## 11 评审结论（交接评审）

- 轮数：2（上限 3），第 2 轮达成一致后提前结束。
- 第 1 轮：SDET 产出 51 例、提 B1–B13；主 agent 处理 B1（AC1 改为指纹值比对）、B2（取消理解度 0 回退）、B3（新增退出码语义表），SDET 同步至 58 例。
- 第 2 轮：主 agent 处理 B14（退出码适用范围）、B16（契约补 packet/ingest/--abandon 三行）、B17（锚行号越界归 precheck，新增 AC17）；SDET 复核无阻塞，58 例、AC1–AC17 全覆盖。
- 双方让步：
  - SDET 接受 B4–B13、B15 不在本轮冻结口径，用例以「存在 + 为正 + 退出码 + 落账」的可观察判据兜住。
  - 主 agent 接受这些项记为验收债，本轮不扩大 spec 范围。
- 未决清单（不影响实现，实现时如冲突以 testcase 可观察判据为准，并在执行记录登记）：B4 聚合口径、B5 去重/上限、B6–B12 文案与边界口径、B13 夹具无 `--root`、B15 `--force` 是否连带删 timing。
