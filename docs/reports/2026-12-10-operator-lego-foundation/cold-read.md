# 冷读抽检（B2，观测项不进断门）

> 谁看：独立 agent（不带仓库上下文，只读 `output/agents/reviewer-audit.md`）；看什么：只读卡面答 8 问；判分：8 问逐条 0/1。
> 判据：`(Select-String -Path docs/reports/2026-12-10-operator-lego-foundation/cold-read.md -Pattern '^Q[1-8]').Count` → `8`

Q1 这张卡服务于哪类触发？（1）
Q2 它的动作对象是什么，列举读法是 AND 还是 OR？（1）
Q3 它的产出落点是什么？（1）
Q4 它一定会做什么？（1）
Q5 它明确禁止做什么？（1）
Q6 权限档位与可写范围？（1）
Q7 越界怎么处置？（1）
Q8 冲突时谁优先？（1）

得分：8/8
