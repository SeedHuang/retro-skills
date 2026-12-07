---
name: writing-research
description: Use when 要调研 / 对比 / 查证一个课题并产出研究结论，或用户说「调研」「研究一下」「对比方案」「查一下这个课题」「做个技术选型」时。Do not use for 写 PRD（走 writing-prd）、写 spec / plan（superpowers 的 brainstorming / writing-plans）、session 交接（superpowers 的 writing-session-handoff）。
---

# writing-research：调研 / 对比 / 查证

## 依赖

无外部依赖：纯文档技能，只靠本目录的模板与判据执行，不调用脚本、不调用仓库命令。跨技能协作只写技能名，不引用对方内部路径。

## 它做什么

把一个课题（调研 / 对比 / 查证 / 技术选型）产出成一份研究稿：结论先行，每条事实带可复核出处，推断标「推断」，未落地的可执行结论标「未落地」。研究稿不写落地方案与决策（归 PRD / spec）。本文件只留指针，骨架与判据都在下列文件里：

预演（成立条件无数据）走 probing-with-mvp，不在此复制方法。

- 研究稿骨架（头部八栏 + §1–§5 + 附录 A 证据账）→ `assets/research-template.md`
- 每节装什么、合格判据、常见漏项 → `references/section-guide.md`

## 边界

| 场景 | 归谁 |
|---|---|
| 调研 / 对比 / 查证一个课题 | 本技能 |
| 写 PRD | `writing-prd` |
| 写 spec / plan | superpowers 的 `brainstorming` / `writing-plans` |
| 落地方案 / 选型推荐 / 待裁决策 | PRD（`writing-prd`）或 spec / plan |
| session 交接 | superpowers 的 `writing-session-handoff` |
| 文档落点与命名 | 仓内文档放置约定（`doc-placement.json`） |

## 验证

- 头部八栏逐栏非空；数字栏与查无记录栏要么给命令 / 范围 + 方式 + 结果，要么写「不适用（…）」；
- §1 在 §2 之前；推断句带「推断」；未落地结论带「未落地」；
- §3 与附录 A 的每条事实都有出处，正文引用都能在证据账里找到；
- §4 不出现落地方案或推荐；§5 不出现待裁决策（二者归 PRD / spec）。
