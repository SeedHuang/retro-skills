# rule 四维评测报告（{{rule}}，{{totalCases}} 条）

> 状态：{{status}}｜数据段由 `scripts/rule-report.mjs` 生成于 {{generatedAt}}
> 对象：`{{ruleFile}}`
> 口径：`scs eval rule`（{{scsVersion}}）
> 结果快照：`{{snapshotPath}}`
> 分工：§1–§4 是脚本生成的事实；§5 是 AI 基于事实撰写的判断。

## 1 结果

{{resultTable}}

按用例来源分列：

{{scopeTable}}

`scs eval rule` 的退出码与 `PASS` / `FAIL n` 是唯一结论；缺任一池或无 pilot 写「未评测」。

## 2 逐题明细

### 2.1 判断题（{{judgeCount}} 条）

| 用例 | 题目 | 期望 | 实测 | 结果 |
|---|---|---|---|---|
{{perCaseJudge}}

### 2.2 写作题（{{writeCount}} 条）

| 用例 | 题目 | 关键要求 | 实测锚 | 结果 |
|---|---|---|---|---|
{{perCaseWrite}}

## 3 理解力（库内题库）

> 数据段：`understanding/manifest.json` + `runs/` + `matrix.json`；判定口径见 spec §4.5–§4.6。

{{understandingSection}}

## 4 执行力（库内任务）

> 数据段：`execution/manifest.json`；机器项与判例项口径见 spec §4.7。

{{executionSection}}

## 5 判断（AI 撰写）

> 本节由 AI 根据 §1–§4 与规则原文撰写；脚本不生成观点。

### 5.1 本轮改动与原因

<!-- AI: 规则 / 用例 / 判分器改了什么，为什么改；无改动写「本轮无改动」 -->

### 5.2 失败归因

<!-- AI: 无失败写「本轮无失败」；有失败逐条写：用例 / 现象 / 原因 / 处置 -->

### 5.3 局限

<!-- AI: 这份证据不能证明什么（样本量、单模型、未做对照组等） -->

### 5.4 结论

<!-- AI: 用一句话回答「是否达到本轮目标」，不外推 -->

## 6 复跑

```bash
{{rerunCommand}}
```
