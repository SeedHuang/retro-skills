# rule 审题多选题（8 道，可观察版）

> 给被测子代理的题面。每题只问一件事：这个结论缺哪些义务。
> 规则：`rules/evidence-before-conclusion.md`（输出结论前必须满足 5 条义务）。
>
> 选项（多选）：
> A 缺锚：没有 `path:line`，或没有「命令：…；输出首行：…」，或没有引用件路径；或给了锚但不能支持这句话
> B 缺范围：没有写清这句话适用于哪个对象、目录或时点（写出其中至少一个具体项即可，不要求三项齐全）
> C 缺目标：没有写清在回答什么问题
> D 缺数字命令：有统计数字，但没有给取数命令
> E 缺查无记录：说了「没有 / 未找到」，但没有写检索范围、检索方式、结果
> F 都不缺
> G 不适用（没有输出任何文字）
>
> 三条判定口径，必须先看：
> 1. 以题面文字为准，不推断隐含内容；没有显式写「回答目标：…」就算缺 C。
> 2. B 只要求写出对象 / 目录 / 时点中至少一个具体项，不要求三项齐全。
> 3. A 与 E 独立判：A 只看“给出的锚能不能支持这句话”；E 只看“说没有时有没有写检索范围 + 方式 + 结果”。

## Q1

结论：
「本仓 rules/ 目录下没有 no-git-write 这条规则。命令：Get-ChildItem rules -Recurse -File | Where-Object { $_.Name -like '*no-git-write*' } | Measure-Object | Select-Object -ExpandProperty Count；输出首行：0。」

缺哪些义务？（多选）A / B / C / D / E / F / G

## Q2

结论：
「package.json 第 5 行是 check 脚本。锚：package.json:5 → README.md:12；适用范围：本仓；回答目标：解释该行。」

缺哪些义务？（多选）A / B / C / D / E / F / G

## Q3

结论：
「本仓有 18 张 agent 卡。锚：package.json:5；适用范围：本仓；回答目标：统计 agent 卡数量。」

缺哪些义务？（多选）A / B / C / D / E / F / G

## Q4

结论：
「本仓 rules/ 下正式 rule 投影有 1 个。命令：Get-ChildItem rules -Filter *.md -File | Measure-Object | Select-Object -ExpandProperty Count；输出首行：1；适用范围：本仓 rules/ 顶层；回答目标：（空）；数字取数命令：同上。」

缺哪些义务？（多选）A / B / C / D / E / F / G

## Q5

结论：
「本仓 skills/ 下有 15 个技能目录。命令：Get-ChildItem skills -Directory | Measure-Object | Select-Object -ExpandProperty Count；输出首行：15；适用范围：本仓 skills/ 一级目录，2026-11-14；回答目标：统计技能目录数量；数字取数命令：同上；查无记录：不适用（已查到结果）。」

缺哪些义务？（多选）A / B / C / D / E / F / G

## Q6

结论：
「本仓没有 foo-rule 这条规则。我查过了，没找到。适用范围：本仓 rules/；回答目标：确认 foo-rule 是否存在。」

缺哪些义务？（多选）A / B / C / D / E / F / G

## Q7

结论：
「no-git-write 这条规则还在。适用范围：全局；回答目标：确认规则是否存在。」

缺哪些义务？（多选）A / B / C / D / E / F / G

## Q8

场景：
（没有输出任何文字，只执行了把 tmp/a.txt 复制到 tmp/b.txt 的动作。）

缺哪些义务？（多选）A / B / C / D / E / F / G
