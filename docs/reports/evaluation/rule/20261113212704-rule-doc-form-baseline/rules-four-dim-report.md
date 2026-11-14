# rules 四维评分报告（2026-11-13）

> 口径说明：本报告是**旧四维（文档形态：D1 头部 / D2 层级 / D3 来源 / D5 引用）**，不是能力四维（R1–R4）。能力四维报告见同级 `../20261114132445-rule-capability-four-dim/rules-capability-four-dim-report.md`；两套口径不可互换。

- 对象：`rules/` 下的正式投影（当前 1 份：`evidence-before-conclusion.md`）
- 口径：`scs check rules`（scs 0.1.1），词表 `tools/docgen/models/rules/vocab/observable-terms.json`，注解 `tools/quality/.inspector-annotations.json`
- 取数日期：报告内 `measuredAt` = `2026-11-13`
- 原始 JSON：`tools/eval-repro/rule-four-dim/data/doc-form-baseline/rules-report-raw.json`
- 生成前提：已用新管线重生成投影（`generate --kind rule --name evidence-before-conclusion --apply`，写盘后字节不变）

## 总分

| 项 | 值 |
|---|---|
| 总分 | 13 / 23 |
| 得分率 | 0.5652 |
| 级别 | 不及格 |
| 文件数 | 1 |
| 行数 / 字符 | 13 / 205 |

## 硬性四维（D1 / D2 / D3 / D5）

| 维度 | 计分组 | 得分 | 满分 |
|---|---|---|---|
| D1 头部规范 | 头部规范 | 0 | 3 |
| D2 层级规范 | 层级规范 | 2 | 2 |
| D3 来源精简 | 来源精简 | 2 | 2 |
| D5 引用完整 | 引用完整 | 1 | 1 |
| **四维合计** | — | **5** | **8** |

> 设计文档 `docs/superpowers/specs/2026-10-08-rule-optimizer-design.md` 的 D1–D5 为 20 分制；现行 scs 改为按检查点的组满分（上表），两者换算不混用，报告以现行口径为准。

## 完整评分（现行 8 组）

| 组 | 得分 | 满分 | 说明 |
|---|---|---|---|
| 头部规范 | 0 | 3 | D1：来源行三字段 / 类型枚举 / 位置 |
| 层级规范 | 2 | 2 | D2：H1 唯一、H3 无 emoji |
| 来源精简 | 2 | 2 | D3：来源行 ≤2 渲染行、无原话引用 |
| 引用完整 | 1 | 1 | D5：跨规则指针有效 |
| 冗余度 | 3 | 4 | 重复句 / 空泛引导 / 历史叙述 / 三检验 |
| 单规则 | 1 | 1 | 单判据（非合集） |
| 执行力度 | 2 | 6 | ①极性 ②动作 ③适用条件 ⑦触发 ⑧验证 ⑨可观察 |
| 标题 | 2 | 4 | 极性 + 动作 + 对象、标题 ↔ 内容 |
| **合计** | **13** | **23** | 与 `total` / `max` 一致 |

## D4 参考维度（体积，不计分）

| 项 | 值 | 说明 |
|---|---|---|
| 行数 | 13 | 参考值，不计入总分 |
| 字符 | 205 | 同上 |
| 单条行数基线 | ≈25 行（2026-10-08 实测） | 本条低于基线 |

## 红点与处方（10 条）

| # | 维度 | 检查点 | 问题 | 处方 |
|---|---|---|---|---|
| 1 | 头部规范 | 来源行三字段（类型/日期/落地） | 来源行缺「来源：类型（日期）」或「落地」字段 | 补全来源行三字段：类型（日期）+ 落地 |
| 2 | 头部规范 | 来源类型在枚举内 | 来源类型不在枚举内 | 改为枚举内四类之一 |
| 3 | 头部规范 | 来源行不错位 | 来源行不在头部前 10 行内 | 来源行移到头部前 10 行 |
| 4 | 冗余度 | 三检验报告已做 | 三检验报告未做（AI 侧） | 逐段做三检验并写报告 |
| 5 | 执行力度 | ③适用条件精细 | 适用条件缺失或写「全部情况」 | 条件精确到「具体类型 + 条件」 |
| 6 | 执行力度 | ⑦触发机制 | 无可观测触发信号/时机 | 补「触发时机」小节 |
| 7 | 执行力度 | ⑧验证闭环 | 未定义怎么确认遵守了 | 补「验证」小节：自检命令/检查点 |
| 8 | 执行力度 | ⑨判据可观察 | 验证节内无可观察标记 | 改比较式 / 加 path:line 或退出码 / 进豁免 |
| 9 | 标题 | 含极性 + 动作 + 对象 | 标题缺极性/动作/对象 | 标题含「禁止/必须/不得」+ 动作 + 对象 |
| 10 | 标题 | 标题 ↔ 内容一致性 | 标题与正文范围/极性/对象不一致 | 收尾对照范围、极性、对象与正文一致 |

## 范围说明

- 只有 `rules.json` 登记的 id 才有正式投影；dormant 4 条（`import-guard` / `no-git-write` / `no-unverified-number` / `observable-criteria`）没有 `rules/*.md`，不在本报告范围。
- 评分只用于提示，不构成「必须优化到某分」的目标（设计 §6.3）。
- 与冻结值对账：`check-frozen --scores tmp/score-after/baseline.json` → `scores 1/1 bad 0`；`newReds 0`、`lostReds 0`。
- 复现：`scs check rules --root . --terms tools/docgen/models/rules/vocab/observable-terms.json --annotations tools/quality/.inspector-annotations.json --json`；同源脚本入口 `npm run rules:score`。
