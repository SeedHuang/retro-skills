# 指标台账（V-10）

> 取数时点：2026-12-09；分支 `feat/core-rollout`，基准 commit `6a8f783e`（V-10 本 commit 之前）；取数人：实现方。
> 口径：每个值都是「取数命令」栏那条命令在本仓的**实跑输出**，输出抄在取值右侧；空值一律不写，`未采集` 必须附理由（TC-071）。
> 时点说明：`docs/reports/evidence/2026-12-08-core-rollout/gate-record.md` 的 14 行批次结论仍是「待回填」（Task 14 才回填），故「一次通过率」不用 gate-record 的「过」计数，改用 `Task N: complete` ledger 行口径（见下方注 3）。

| 指标 | 值 | 取数命令 |
|---|---|---|
| 席数 | 14 | `(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` → `14` |
| token | 未采集 | `node -e "const fs=require('fs');const rows=fs.readFileSync('docs/reports/evidence/2026-12-08-core-rollout/ai-log.jsonl','utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);console.log(rows.reduce((a,r)=>a+(r.tokens ?? 0),0))"` → `0` |
| 墙钟（分钟） | 730 | `node -e "const{execSync}=require('child_process');const l=execSync('git log --reverse --format=%aI 4ee317c6..HEAD',{encoding:'utf8'}).trim().split(/\r?\n/);console.log(l.length,l[0],l[l.length-1],(new Date(l[l.length-1])-new Date(l[0]))/60000)"` → `26 2026-12-08T19:41:04+08:00 2026-12-09T07:50:58+08:00 729.9` |
| 一次通过率 | 8/14 | `(Select-String -Path .superpowers/sdd/2026-12-08-core-rollout/progress.md -Pattern '^- Task \d+b?: complete').Count` → `14`，减去 `(Select-String -Path .superpowers/sdd/2026-12-08-core-rollout/progress.md -Pattern '^- Task \d+b?: complete.*fix round').Count` → `6`，得 `8/14` |
| 回修轮次 | 8 | `(Select-String -Path .superpowers/sdd/2026-12-08-core-rollout/progress.md -Pattern '^- Task \d+b?: fix round \d+/\d+').Count` → `8` |
| 全量检查次数 | 12 | `(Select-String -Path .superpowers/sdd/2026-12-08-core-rollout/task-*-report.md -Pattern 'npm run check' -List).Count` → `12` |
| 新增词数 | 15 | `(Select-String -Path data/docgen/models/vocab-approvals.jsonl -Pattern '"id"').Count` → `15` |
| 误报数 | 0 | 判据要求该值 = 0（真正误报 0 条）；旁证取数 `(Select-String -Path docs/reports/evidence/2026-12-08-core-rollout/negative.md -Pattern '误报').Count` → `2`，两处均为辨析性表述（见注 7） |

## 口径注（逐条给理由）

**注 1 · token = 未采集（求和出的 0 = 字段缺失，不代表消耗为 0）**
本 agent 无 token 计量接口：本文件时点 `ai-log.jsonl` 的行里没有任何真实 token 读数，`tokens` 一律写 `0` 仅作字段占位，故上文求和命令输出 `0`。该行记 `未采集` 而不是 `0`——`0` 会被读成「本期消耗为 0」，与事实不符。

**注 2 · 墙钟 = git log 首末 commit 差 730 分钟（实测 729.9，四舍五入到整数）**
用可复算的时间跨度，不拍数字：区间 `4ee317c6..HEAD` 共 26 个 commit，首 `2026-12-08T19:41:04+08:00`（`ff113e4a`）、末 `2026-12-09T07:50:58+08:00`（`6a8f783e`），差 `729.9` 分钟。
与 plan Step 1 第 3 条「求 `ai-log.jsonl` 的 `minutes`」口径不同，理由：`ai-log.jsonl` 是本任务才写的留痕，其 `minutes` 之和可由写者构造，不满足可复算；实测其和为 `605` 分钟（12 个批次段 + 8 个回修段，回修段落在所属批次段内，重叠 125 分钟），只作留痕，不作指标值。

**注 3 · 一次通过率 = 8/14（无 fix round 一轮过 / 已完成批次）**
ledger `.superpowers/sdd/2026-12-08-core-rollout/progress.md` 的 `- Task N: complete` 行共 14 行（Task 0 / 1 / 2 / 2b / 3 / 4 / 5 / 6 / 7 / 8 / 9 / 10 / 11 / 12），其中结论行含 `fix round` 的 6 行（Task 1 / 3 / 4 / 6 / 10 / 11），故一轮过 = 14 − 6 = 8。
不用 gate-record 的「`过`」行计数：那 14 行批次结论现在全是「待回填」，Task 14 才回填，本任务取不到「过」的事实，按它算会得出 `0/14` 的失真读数。

**注 4 · 回修轮次 = 8**
与 ledger 的 `fix round N/M` 行一一对应（Task 1 一轮、Task 3 两轮、Task 4 一轮、Task 6 一轮、Task 10 一轮、Task 11 两轮）；`ai-log.jsonl` 的 `kind=回修` 也是 8 条，两处留痕互相可核。

**注 5 · 全量检查次数 = 12**
口径：一份 task report 的出口全量门记 1 次（同份报告里 `npm run check` 提及多次不重复计，故用 `-List`），实测 12 份 report 有记录（Task 0 与 Task 12 的报告无该记录，故不是 14）。`ai-log.jsonl` 的 `kind=全量检查` 只留 1 条典型留痕（B1 首次全量），条数不等于次数——计数以 report 为准，避免「写几条 ai-log 就等于跑了几次」。
时点说明：本行 `12` 是 V-10 取数时点的值；Task 13 / Task 14 的报告在该时点之后落盘，Task 14 复跑同一命令得 `14`（新增 `task-13-report.md`、`task-14-report.md`），故复跑读数与行值不同属时点差异，不改行值。

**注 6 · 新增词数 = 15**
按 `"id"` 行计数实测 15 行；任务简报里「11 + 3 + 1 去掉一次重复 = 14」是计划期估算，以本命令实测 `15` 为准。

**注 7 · 误报数 = 0（`negative.md` 里「误报」字样 2 处全是辨析性表述）**
`negative.md` 中「误报」字面命中 2 处：`negative.md:36`「不作『误报』定性」、`negative.md:76`「误报：0」——两处都在说明某读数**不是**误报，不是「发生过 2 次误报」的自证。故按判据「误报数」取值 **0**（真正的误报为 0 条：四场负例各自只抬目标码，未连带抬其它码）。
另有 **61 处**曾计 `FORM_IMPL_IN_DATA` 的 `sections.<段名>.props.gap: "none"`，那是**经裁定 D 的口径变更**（布局节点的 `props` 子树移出布局枚举一档），不是误报；剩余 14 处是**登记残余**（要归零须改算子入参形态，见裁定 D / 裁定 T11），两者都不计入误报数。

**注 8 · D 批后残余归零（追加，不改上注）**
D 批把 `join` / `joiner` / `lastJoiner` 全部移出模型、10 处单串 `objects` 拆为数组后，`FORM_IMPL_IN_DATA` 与 `FORM_IMPL_RESIDUAL` 在 agent 侧均为 **0**（`node scripts/common/checks/check-attribution.mjs --carrier agent` 首行 `STRUCT_FIELD_IN_DATA : 0`，第五行 `FORM_IMPL_RESIDUAL : 0`）。注 7 的「剩余 14 处」是 D 批前读数，保留作历史，不再是当前值。`mode` / `style` 类业务枚举参数未在本批处理，登记为遗留。
