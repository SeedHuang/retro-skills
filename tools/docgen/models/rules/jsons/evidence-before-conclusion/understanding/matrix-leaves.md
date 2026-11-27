# evidence-before-conclusion 理解度测试：谓词叶子分支矩阵

- 生成：`node scripts/rule-eval/eval/rule-questions.mjs matrix --rule evidence-before-conclusion`（勿手改）
- 来源：`tools/docgen/models/rules/jsons/evidence-before-conclusion/index.json` 的谓词树
- 口径：谓词叶子逐个列全；存量迁移题允许 1 题多叶子，但须在题号列入；覆盖率 = 已覆盖叶子 / 叶子总数
- 不替代：存量 72 态矩阵仍在 `matrix.md`，本文件只做叶子覆盖对账

## 一、叶子清单

| # | 叶子 | 域 | 判据 | 路径 | 手工 | 来源 | 题号 | 覆盖 |
|---|---|---|---|---|---|---|---|---|
| 1 | L-WHEN | R-TRIGGER | eq | when | 否 | 显式 | C11 | ✓ |
| 2 | L-R1-FORM-SINGLE | D-锚形态 | notContains | assert[0].allOf[0] | 否 | 显式 | C03 | ✓ |
| 3 | L-R1-FORM-PATH | D-锚形态 | matches（path:line） | assert[0].allOf[1] | 否 | 显式 | C16 | ✓ |
| 4 | L-R1-FORM-CMD | D-锚形态 | matches（command） | assert[0].allOf[1] | 否 | 显式 | C01 | ✓ |
| 5 | L-R1-FORM-REF | D-锚形态 | matches（ref-path） | assert[0].allOf[1] | 否 | 显式 | C15 | ✓ |
| 6 | L-R1-CONTENT | D-锚内容 | eq | assert[0].allOf[2] | 否 | 显式 | C04 | ✓ |
| 7 | L-ASSERT-0-ALLOF-3 | D-锚内容 | eq | assert[0].allOf[3] | 否 | 域级 | C01、C02、C03、C04、C05、C06、C07、C08、C09、C10、C13、C15、C16 | ✓ |
| 8 | L-R2-SCOPE | D-范围 | nonEmpty | assert[1] | 否 | 显式 | C03 | ✓ |
| 9 | L-R3-TARGET | D-目标 | nonEmpty | assert[2] | 否 | 显式 | C01 | ✓ |
| 10 | L-R4-NUM | D-数字 | nonEmpty | assert[3] | 否 | 显式 | C06 | ✓ |
| 11 | L-R4-EXEMPT-NUM | D-数字 | exemption | assert[3].unless | 否 | 显式 | C10 | ✓ |
| 12 | L-R5-MISS | D-查无 | nonEmpty | assert[4] | 否 | 显式 | C12 | ✓ |
| 13 | L-R5-EXEMPT-HIT | D-查无 | exemption | assert[4].unless | 否 | 显式 | C06 | ✓ |
| 14 | L-ASSERT-5 | R6 | nonEmpty | assert[5] | 否 | 显式 | C13 | ✓ |
| 15 | L-ASSERT-5-UNLESS | R6 | exemption | assert[5].unless | 否 | 显式 | C13 | ✓ |
| 16 | L-ASSERT-6-ALLOF-0 | D-数字 | eq | assert[6].allOf[0] | 否 | 显式 | C14 | ✓ |
| 17 | L-ASSERT-6-ALLOF-1 | D-锚内容 | eq | assert[6].allOf[1] | 否 | 显式 | C15、C16 | ✓ |
| 18 | L-ASSERT-6-ALLOF-2 | D-锚内容 | eq | assert[6].allOf[2] | 否 | 域级 | C01、C02、C03、C04、C05、C06、C07、C08、C09、C10、C13、C15、C16 | ✓ |
| 19 | L-R5-EXEMPT-EXIST | D-查无 | exemption | manual | 是 | 显式 | C13 | ✓ |

## 二、覆盖缺口

- 叶子总数 19 / 已覆盖 19 / 覆盖率 100.0%
- 未覆盖叶子：无

## 三、未决词（按其影响域冻结相关题）

| 词 | 状态 | 追问原文 | 处置 | 影响域 |
|---|---|---|---|---|
| 支撑 | 已改 | 指向同一行算吗？输出含关键词算吗？ | 已改为「锚里出现结论的对象名和值」，并补「值」定义（须在锚里原样出现） | D-锚内容 |
| 统计数字 | 已改 | 版本号、日期、行号算吗？ | 已在定义段列明「版本号、日期、行号不算统计数字」 | D-数字 |
| 查无记录 | 已改 | 写「查过了」算吗？要几样？ | 已在定义段写明「检索范围 + 方式 + 结果三样；0 条也算」 | D-查无 |
| 触发 | 已改 | 建议、推测、提问算吗？ | 已改为「对现实作可判真假的陈述；建议、推测、提问不算」 | R-TRIGGER |
