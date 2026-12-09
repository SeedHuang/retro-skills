# 产物骨架（light-review-panel）

三类产物的最小格式。每份落在 `.session/reviews/<YYYY-MM-DD>-panel-<slug>/` 下：`round-check.md` / `delivery-audit.md` / `evidence.md`。

写这些文件的共同要求：每行都要有可核锚点（命令输出首行，或 `path:line`）；只写「已核」「无问题」不算完成。问题卡与账本（`submission.md`）的格式见 `cards-and-ledger.md`。

## round-check.md（轮间核对单）

| 上轮卡 | 本轮是否闭合 | 证据 |
|---|---|---|
| <P0/P1 编号 + 位置> | 闭合 / 未闭合 | <命令输出首行 或 path:line> |

## delivery-audit.md（交付审计）

> 定位：本文件是**过程记录**（逐条证据）。签名职责在 spec / testcase / plan 正文的 `**交付签名**` 行，两者不互为替代。

| 验收项 | 命令或 path:line | 结论 |
|---|---|---|
| <验收判据> | <命令输出首行 或 path:line> | 过 / 不过 / 不适用 |

## evidence.md（pl.fact-summary）

由 `evidence-reader` 在断言取证时产出，本技能只提供格式；落点 `.session/reviews/<session>/evidence.md`。

| 原文摘句 | 文件 + 行号 | 用途 |
|---|---|---|
| <照抄原文，不改写> | <path:line> | <这条事实支撑哪个判断> |
