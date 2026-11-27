# rule 四维评测报告（{{rule}}，{{totalCases}} 条用例）

> 状态：{{status}}｜数据段由 `scripts/rule-eval/eval/rule-report.mjs` 生成于 {{generatedAt}}
> 对象：{{ruleFile}}
> 主模型：{{model}}
> 口径：`scs eval rule`（{{scsVersion}}）；四维 = 理解度 / 执行度 / token 成本 / 执行性能
> 结果快照：{{snapshotPath}}
> 分工：§1–§5 是脚本生成的事实；§6 是 AI 基于事实撰写的判断。

## 1 四维结果

{{fourDimTable}}

> 调度模式：{{schedulingMode}}

{{performanceAttribution}}

### 1.3 证据软点

{{evidenceSoftPoints}}

### 1.1 前置门：语义可核

{{semanticSection}}

### 1.2 前置门：事实为真（义务 7）

{{factSection}}

<a id="sec2"></a>

## 2 附：用例评分明细（`scs eval rule`）

> 这一节是用例评分，不是四维本身：R1 用例理解度、R2 形式执行、R3 锚可解析。四维结论以 §1 为准。

{{caseScoringTable}}

按用例来源分列：

{{scopeTable}}

`scs eval rule` 的退出码与 `PASS` / `FAIL n` 是唯一结论；缺任一池或无 pilot 写「未评测」。

### 2.1 判断题（{{judgeCount}} 条）

| 用例 | 题目 | 期望 | 实测 | 结果 |
|---|---|---|---|---|
{{perCaseJudge}}

### 2.2 写作题（{{writeCount}} 条）

| 用例 | 题目 | 关键要求 | 实测锚 | 结果 |
|---|---|---|---|---|
{{perCaseWrite}}

<a id="sec3"></a>

## 3 理解度（库内题库）

> 数据段：`understanding/manifest.json` + `runs/` + `matrix.json`；判定口径见 PRD §3。

{{understandingSection}}

<a id="sec4"></a>

## 4 执行度（库内任务）

> 数据段：`execution/manifest.json`；机器项与自证/复述口径见 PRD §4.4–4.5。

{{executionSection}}

<a id="sec5"></a>

## 5 token 成本与执行性能

{{metricsSection}}

### 5.1 实测耗时（wall-clock）

| 段 | 时长 | 来源 |
|---|---|---|
{{perfRows}}

> measure=wall-clock；任一段缺失写「未完成」，顶部状态不得 PASS。

> token 用 `scs eval rule --file` 的估算与上界，对照 `eval/limits.json`；性能取 `execution/runs/*.json` 的 `duration_ms`，整轮取 `run.json`（legacy 回退 `execution/round-meta.json`）。整轮或任一分段缺实测时长 → 状态 `INCOMPLETE`，不得 PASS。

## 6 判断（AI 撰写）

> 本节前段事实由脚本生成，后段判断由 AI 撰写；AI 段不得复算上方数字。

{{factBlock}}

### 6.1 本轮改动与原因

<!-- AI: 规则 / 用例 / 判分器改了什么，为什么改；无改动写「本轮无改动」 -->

### 6.2 失败归因

<!-- AI: 无失败写「本轮无失败」；有失败逐条写：用例 / 现象 / 原因 / 处置 -->

### 6.3 局限

<!-- AI: 这份证据不能证明什么（样本量、单模型、未做对照组等） -->

### 6.4 结论

<!-- AI: 用一句话回答「是否达到本轮目标」，不外推 -->

## 7 复跑

```bash
{{rerunCommand}}
```
