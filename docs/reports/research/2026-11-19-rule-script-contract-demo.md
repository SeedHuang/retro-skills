# rule-script-contract demo 实测

> 日期：2026-11-19｜分支：`demo/rule-script-contract`（隔离 worktree）｜状态：原型验证完成

## 1 目的

验证一个替代方案：把规则里可机械判定的部分移进脚本，AI 只给语义值，脚本用 `describe` 给参数表、用 `check` 返回缺失项，形成短对话循环。目标是对照现状（rule 636 字、token 上界 725、v8 执行 `promptChars=1637`、一次通过 1/3）。

## 2 原型

- `demo/rule-script-contract/evidence.mjs`
  - `describe --task T01`：按任务返回字段表 + 构造规则。
  - `describe --term <术语>`：按需返回单条定义（从 `index.json` 的 gloss 渲染）。
  - `check T01 answer.json`：返回 `ok` / `missing` / `ambiguous` / `normalized`。
- 复用现有判据：`wrapAnswer`（要素层）与 `validateExecAnswer`（机器项 + 事实复跑）。
- 不改 `rules/`、`scripts/`、`tools/docgen/`。

## 3 第一轮（describe 只有字段表）

`describe --task T01` = 427 字符。

| 上下文 | 轮次 | 最终 | 卡点 |
|---|---|---|---|
| ctx1 | 8 | false | 手写 `anchor` 为「命令 + 换行 + 输出」，校验器判锚不可解析；`describe` 没写命令锚怎么构造 |
| ctx2 | 3 | false | 最后一轮只剩 `applicability` 含盘符路径；轮次用尽 |
| ctx3 | 1 | true | 没写 anchor，给 `numbersCommand + commandOutputFirstLine`，脚本派生成功；303 字符 |

结论：原型可用，但 `describe` 缺“怎么构造锚”，`check` 对手写锚没有给处置动作。

## 4 第二轮（describe 加构造规则，check 对手写锚给处置）

`describe --task T01` = 630 字符。

| 上下文 | 轮次 | 每轮答案字符 | 最终 | 卡点 |
|---|---|---|---|---|
| ctx1 | 2 | 416 / 377 | true | 首轮 `claimSubject` 写成「rules 目录下 .md 文件数量」，不在锚里；改为 `rules` 后通过 |
| ctx2 | 1 | 344 | true | 无 |
| ctx3 | 4 | 319 / 352 / 461 / 315 | true | `claimSubject` 含 `*`，连续 3 轮卡「事实为真」；用过 `describe --term 事实为真` |

## 5 数据对照

| 指标 | 现状 v8 | demo 第二轮 |
|---|---|---|
| 规则正文 | 636 字 / token 上界 725 | 短规则指针约 120 字 |
| 参数说明 | 规则里的 11 条定义 | `describe` 630 字符（按任务） |
| 初始可控输入 | `promptChars=1637` | 约 800（短规则 + describe + 任务） |
| 到达 ok 的轮次 | 一次通过 1/3（返工一次） | 3/3 到达 ok；首轮 ok 1/3 |
| 犹豫 | 理解度 14/16，有「犹豫」判失败 | 无「犹豫」；失败全部是确定性 `missing` |

初始可控输入约降 51%；但总 token 取决于轮次，ctx3 用了 4 轮，总字符反而更高。

## 6 发现

1. **参数表必须写“怎么构造锚”**。只列字段名不够；第一轮 ctx1 因为手写锚卡死。
2. **`claimSubject` 仍是主要返工点**。第二轮 2/3 上下文首轮都栽在它上面，第三轮改成从命令/引文里复制才过。
3. **确定性错误消除犹豫**。`missing` 是确定的，不再出现“同一答案三份里一份犹豫”。
4. **首轮 ok 仍是 1/3**。和现状的一次通过率相同；差别是返工不落提交账、不必重跑复述。
5. **按需 `--term` 有用**。ctx3 在卡住时查了「事实为真」，但前 3 轮仍没改对，说明错误信息还可以更直接。

## 7 结论

架构可行：3/3 上下文最终 `ok=true`，无犹豫，初始输入约降一半。但它不是“一次就过”的灵药——首轮 ok 仍是 1/3，主要卡在 `claimSubject` 的复制。

下一步若要正式化：

1. `describe` 必须包含锚构造与 `claimSubject` 复制示例；
2. `check` 的 `missing` 要写成处置动作（“删除 anchor，改给 numbersCommand + commandOutputFirstLine”）；
3. 评测口径从“3 份判断一致”改成“到达 ok 的轮次 + 首轮 ok 率”。

未达到“轮次 ≤2 且总 token 明显下降”的通过判据：ctx3 用了 4 轮。因此本 demo 记为“可行但未达标”，不合并 demo 代码，只带回 PRD 与本报告。
