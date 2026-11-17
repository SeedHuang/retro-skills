# token 折算逻辑（tokenEstimate / spec）

> 状态：定稿 v1（2026-11-17）；**已实现（2026-11-17）**——落点见 §5（`scripts/wrap-answer.mjs`、`rule-exec record`/`rule-run record`、`rule-report` §5）
> 范围：IDE 内置代理链路下，rule 评测作答侧 token 成本的采集口径与折算公式。
> 关联：[2026-11-17-execution-submission-trail-design.md](2026-11-17-execution-submission-trail-design.md) §8.2/§8.6（包壳实测与度量补账）；duration_ms 采集（startedAt/finishedAt）归该 spec §8.6，不在本文。
> 非目标：模型 API usage 采集（链路不具备，见 §1）；执行性能度量。

## 1 背景：为什么只能折算

- token 真值只存在于模型 API 的 usage 回执（`prompt_tokens` / `completion_tokens`）。
- 评测的作答发生在 IDE 内置子代理会话里，不经我们的代码调 API → **agent 与脚本都拿不到本次调用的 usage**。这不是实现缺口，是链路约束。
- 现状：9 份执行 run 与 48 份理解 run 的 `token` 字段全为 0，无基线（报告 §5 已如实标「未度量」）。
- 结论：主链路只能做**自动折算估算**；真值仅在未来 API 化链路（跨模型 packet/ingest 直连 API）可得，届时真值填 `token` 字段。

## 2 口径定义

### 2.1 折算公式

```text
tokenEstimate = ceil((promptChars + completionChars) / 4)
```

- 系数 **4**：沿用 `scs eval rule` 现行口径（报告 §5「token 估算（chars/4）」= 142，即 565 字符 / 4），不自造第二套系数。
- 系数可换：record 同时保存原始字符量，换系数只需重算，不需重新作答。

### 2.2 字段（写入 run）

| 字段 | 含义 | 采集方 |
|---|---|---|
| `promptChars` | 输入侧字符量（见 §3.1） | 包壳脚本精确统计 |
| `completionChars` | 输出侧字符量（见 §3.2） | 包壳脚本精确统计 |
| `tokenEstimate` | 折算估算值 | record 按公式计算 |
| `token` | 真值，恒空直到 API 链路可用 | API 回执（暂不填） |

### 2.3 折算对象是「agent 生成/消费的内容」，不是落盘文件

关键细节：包壳（script 派生 selfCheck、authorization、anchor 格式化、JSON 骨架）是脚本干的，**0 token**，不计入 `completionChars`。数的是 agent 实际写出的要素行/答案内容。同理 `promptChars` 数的是 agent 真正读到的输入文本，不是数据区文件全集。

## 3 统计范围

### 3.1 算入 promptChars（每个作答 agent 必读的输入）

1. 规则正文（`rules/<rule>.md`）
2. 题面/任务文本（`question.md` 或 tasks.json 的 task 字段）
3. 作答格式说明（要素模板、字段约定——发给执行者的那部分）

### 3.2 算入 completionChars（agent 实际生成）

1. 要素行（B 方案：4-11 行 `key: value`）或完整答案内容（未上包壳时）
2. 理解侧：选项答案 + confidence + readings（作答原文）

### 3.3 不算

- script 派生的一切（包壳 JSON、selfCheck 派生文本、anchor 格式化）
- record / judge 脚本自身的执行
- 工具往返与平台开销（不可测，如实不算）

## 4 误差边界与诚实声明

- **折算值不是真值**：中文约 0.6-1 token/字（高于 chars/4），代码约 0.3-0.4 token/字（低于 chars/4），中英混合时误差部分对冲，绝对值误差按 ±30% 量级对待。
- **有效用途**：同口径下的相对比较——A/B 方案对比（实测：执行侧单题输出 1259 → 575 → 273 字符，即省 54-78%）、轮际对比、批量 vs 逐条的调度开销对比。
- **无效用途**：跨模型的绝对成本核算、对外报价类结论。跨模型比较时各模型 tokenizer 不同，chars/4 只是统一近似，结论必须注明「估算」。
- 报告呈现：`tokenEstimate` 列须带「估算」标注，与真值 `token` 永不同列混写。

## 5 实现落点

1. 包壳脚本（wrap-answer 转正件）在生成答案 JSON 时统计 `promptChars` / `completionChars` 并写入要素上下文。
2. `rule-exec record` 计算 `tokenEstimate` 写入 run；理解侧 `rule-run record` 同构接入（作答原文为 completionChars，题面+规则为 promptChars）。
3. `rule-report.mjs` §5 增作答侧估算行（与规则文本估算并列，各自标注口径）。
4. 验收：跑一轮后抽查任一 run，`tokenEstimate` = ceil((p+c)/4) 且与 run 内字符量自洽；`npm run check` 全绿。

## 6 待办衔接

- 本文实现随提交留痕 spec §7 的「wrap-answer 转正」「record 真实记录 token/duration_ms」两条一起排期；实现顺序：包壳脚本 → record 字段 → 报告列。
- 下一轮重考起，`tokenEstimate` 出真基线；API 链路就绪后 `token`（真值）替换展示位，`tokenEstimate` 保留作口径对照。
