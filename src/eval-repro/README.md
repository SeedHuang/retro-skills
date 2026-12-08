# eval-repro（历史评测快照）

> **状态**：冻结（2026-12-08）。本目录是两个四维评测的历史复现包，不随仓内席位 / 技能变动维护。

## 装什么

| 目录 | 内容 |
|---|---|
| `agent-model-four-dim/` | agent 席四维评测（理解度 / 执行度 / token 成本 / 执行性能）的答案键、盲评映射、聚合结果与 `reproduce.ts` |
| `rule-four-dim/` | rule 四维评测的同套底稿 |

## 口径

- 底稿里的席位名与技能名是**评测当时**的对象名（含已退役的 `detective-observer`、`respondent-*`、`parliament`、`dev-workflow` 等）。这是历史事实，不得就地改写成现名——改了就等于伪造评测结论。
- `npm run reproduce:agent-model-four-dim` 仍可运行，但**结果允许红**，不构成门禁；`npm run check` 不读取本目录。
- 需要拿它当基线重跑评测时，先决定是「以归档快照复现旧结论」还是「按当前席位重新评测」；后者应新建评测包，不要改本目录。
