# testRefFiles：测试专用静态参照件

> **用途**：这里放「只被测试读取」的原文快照与黄金基线。它们不是产品资产，不参与任何运行时逻辑，也不被 AI 席加载。
> **判据**：一个文件只有满足下面两条才放进本目录 —— ① 消费方是 `*.test.ts` / `*.test.mjs`；② 测试需要它的**逐字原文**（切片比对 / 逐字节相等 / 原文段抽取），改写成内联字符串会破坏判据的可核性。

## 清单

| 文件 | 消费者 | 为什么必须是文件（不能内联） |
|---|---|---|
| `dev-workflow-mainline.md` | `src/docgen/builders/agents/test/dev-workflow-rule.test.ts`、`dev-workflow-files.test.ts` | 「档案完整性」用例要按 `## 承接对照表` 切片取原文段，逐字比对 R1–R7 与五段结构 |
| `spec-testcase-gate.md` | `src/docgen/builders/agents/test/migrate.test.ts` | 生成器 `buildData() + 模板` 的输出必须与它**逐字节相等**（黄金基线） |
| `observable-criteria.md` | `scripts/common/checks/check-observable.test.mjs` | 用例要取「原文段」抽行做可观察判据的正负例，需保持退役时的原貌 |

## 纪律

- 本目录的文件**只增不改**：它们记录的是退役时的原文，改了会让对应测试失去「锁住历史」的意义。需要新基线时新建文件并在上表登记。
- 来源与退役背景写在各文件第 1 行的状态头（`状态：已归档｜日期｜归档原因｜承接位置`）。
- 不要把生产用的判据正文、门禁载体放进这里；那些属于 `src/execution-matrix/carriers/`。
