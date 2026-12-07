# tc-exec：testcase 执行记录（mvp-probe-trigger）

> 任务：`docs/prd/20261207132048-mvp-probe-trigger/index.md`
> plan：`docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`（T1–T10）
> testcase：`docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md`（74 条）
> 行式：一条 TC 一行，首列即 `TC-编号`；判定只写 `过` / `红` / `na`（`na` 须同句带理由）。终验（T10）按本文件行数核 74。
> 夹具：`tmp/tc-fixture/<TC 号>/`（`tmp/` 被 `.gitignore:29` 忽略，不入库；证据以命令 + 输出首行留在此表）。

| TC | 类型 | 批次 | 判定 | 证据（命令 + 输出首行 / `path:line`） | 执行时点 | 备注 |
|---|---|---|---|---|---|---|
| TC-072 | 负例 | T1 | 过 | `node tmp/tc-t1-check.mjs` → `real: pos=20 neg=10 uniqPos=20 hasTable=true filled=0 taggers=[senior-sdet] reasons=30/30 sources=30/30`；夹具 `TC-072/conclusion-only: pos=0 neg=0 uniqPos=0 hasTable=false`（只交结论、无表 → 判红成立）；落点检查 `real under tmp false` / `real under specs false`；表体 `docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md` | 2026-12-07 | 30 条原文 + 打标人 + 理由齐；唯一落点 `docs/reports/`，未放 `tmp/` 或 `specs/` |
| TC-073 | 边界 | T1 | 过 | 同上命令 → `TC-073/s0-sample-dup: pos=20 neg=10 uniqPos=18 hasTable=true`（去重后 18 → 判红成立）；真表 `real: … uniqPos=20` | 2026-12-07 | 去重键取原句列并规范化空白；20 条互不重复 |
| TC-074 | 边界 | T1 | 过 | 同上命令 → `TC-074/s0-sample-author: … taggers=[主 agent]`（打标人 = 技能作者 → 判红成立）；真表 `real: … taggers=[senior-sdet]` | 2026-12-07 | 技能作者 = 主 agent（本执行方），打标人 = `senior-sdet`，两者不同 → 过；C-8 无例外 |

## 偏差

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | V-11 四项由执行者自查、未派复核人三次复核 | 交接词 2026-12-07 明示「不做评审会、不派评审子代理」，故 V-11 四项（正例 20 / 反例 10 / 去重 20 / `系统判定` 全空）按自查记录；`reviewer-audit` 的 N=3 三次复核留 T10 终验补记，见 `docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md` §2 偏差 #5 |
