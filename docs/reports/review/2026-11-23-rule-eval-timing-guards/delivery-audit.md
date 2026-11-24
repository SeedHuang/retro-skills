# 交付审计（复审 v10）：rule-eval 计时与守卫（spec → testcase → plan）

> 审计席：reviewer-audit｜复审日期：2026-11-23｜审计类型：第十轮修复复核（只读核对，不改设计、不改代码）
> 审计对象：
> - spec：`docs/superpowers/specs/2026-11-23-rule-eval-timing-guards-design.md`
> - testcase：`docs/superpowers/specs/2026-11-23-rule-eval-timing-guards-design-testcase.md`
> - plan：`docs/superpowers/plans/2026-11-23-rule-eval-timing-guards.md`
> 回答目标：第九轮仍开的 P1-19 是否关闭；是否引入新 P0/P1；本次交接能否放行实现。
> 本版为原地更新的第十轮复审版，覆盖前九轮结论。

## 0 方法与限制

| # | 项 | 内容 | 证据 |
|---|---|---|---|
| 1 | 读取方式 | 三份文档重读；用 Read/Grep 核对 `perfComplete`、`runMeta.durationMs`、普通 CLI 循环与 `--out` 语义 | spec 1-266、testcase 1-900、plan 1-1112 已读 |
| 2 | 未执行的核对 | 本环境无 shell/命令工具，未运行 `scs check landings`、`git status`、`node --test` | — |
| 3 | 替代手段 | 落点、helper、输入来源、模板占位改用 Read/Grep | 见 §6.A3、§2、§3 |
| 4 | 账本状态 | 未发现本轮议会账本目录（无 progress/round-check/gate-record） | Glob `.session/**/*` 无 `2026-11-23-rule-eval-timing-guards` |
| 5 | 写入范围 | 本文件为唯一写入物；未改 spec/testcase/plan/代码 | 本次仅一次 Write |

## 1 复审摘要（新计数）

| 级别 | 累计条数 | 仍开 | 已修 |
|---|---|---|---|
| P0 | 9 | **0（清零）** | 9（P0-1..P0-9） |
| P1 | 19 | **0（清零）** | 19（P1-1..P1-19） |
| P2 | 30 | 建议处理 16、转验收债 5、接受 2、已处理 7 | — |

结论：**P0/P1 均已清零，放行实现；P2 按 §4 逐条处理。**

## 2 P0 逐条复核（9 条，全部关闭）

| 编号 | 问题 | 状态 | 复核证据 |
|---|---|---|---|
| P0-1 | abandon 未写 `run.json` | 已修 | plan:718-720 同时写 `run.json.abandoned` 与指针。 |
| P0-2 | 目录戳用 UTC | 已修 | plan:630-631 用本地 `stamp`。 |
| P0-3 | `--init` TDZ / 顶层 return | 已修 | `reportDirFor` 在分派前（plan:630-631 < 639-641）；`opt` + `process.exit(0)`；catch 设 `process.exitCode`（plan:644）。 |
| P0-4 | §5 四段无渲染 | 已修 | 模板入 Files（plan:518）；Step 3b 加 `{{perfRows}}`（plan:770）；`segmentSpans`/`renderPerfRows`/replaceAll 有代码（plan:704-707、730-756）。 |
| P0-5 | finish 未比对正文 hash | 已修 | plan:675-676。 |
| P0-6 | 未完成轮再 init 未 exit 2 | 已修 | plan:651-654。 |
| P0-7 | `--all` 未删 timing | 已修 | plan:138-140。 |
| P0-8 | Task 8 与 TC-ST-01 冲突 | 已修 | spec:43；Task 8 只回归（plan:824-867）。 |
| P0-9 | exec-prompt 守卫与空夹具冲突 | 已修 | testcase §A.8（testcase:201-215）已挂 18 条用例。 |

## 3 P1 逐条复核（19 条，全部关闭）

| 编号 | 问题 | 状态 | 复核证据 |
|---|---|---|---|
| P1-1 | eval-run/run.json 读取未闭合 | 已修 | record 读指针（plan:334-357）；目录优先 `ptr.reportDir`（plan:725）。 |
| P1-2 | AC12 只覆盖整轮缺 | 已修 | plan:744、592-599。 |
| P1-3 | Task 10 helper/退出码 | 已修 | plan:945-958。 |
| P1-4 | writeMarker 签名冲突 | 已修 | Task 2 与 Task 7 均三参（plan:87、142、664）。 |
| P1-5 | testcase design 行号错位 | 已修 | Grep `design:[0-9]` 0 命中。 |
| P1-6 | Task 12 悬空 §10.3 | 已修 | plan:1037-1047。 |
| P1-7 | dry-run 缺 `--yes` | 已修 | plan:133。 |
| P1-8 | format-spec 变化未落 deviations | 已修 | plan:1010、986-993。 |
| P1-9 | AC17 无回归测试 | 已修 | plan:309-314。 |
| P1-10 | init 缺幂等返回 | 已修 | plan:654；测试 plan:560-571。 |
| P1-11 | finish 未生成报告/输入来源错 | 已修 | plan:688-709，与现有 CLI 一致（`scripts/rule-report.mjs:47`、`:58`、`:93`、`:592`）。 |
| P1-12 | 缺指针 exit 1 | 已修 | plan:671、714 先 `existsSync`。 |
| P1-13 | AC2/AC3 锚错指 | 已修 | testcase:723-724。 |
| P1-14 | 退出码/deviations 覆盖不全 | 已修 | plan:222-226、356、359-365、1013。 |
| P1-15 | rule-questions 分支 helper 未定义 | 已修 | plan:486-487 改为 `console.error + process.exit(2)`，与 `scripts/rule-questions.mjs:308-314` 一致。 |
| P1-16 | Task 5/6 与 Task 11 deviations 重复 | 已修 | Task 11 只保留 exec 五类（plan:1006-1010），replay/understanding 由 Task 5/6 接入（plan:1013）。 |
| P1-17 | perfComplete 接线 | 已修 | plan:773-786 给出 `renderReport`/`overallStatus` 代码；`generateReports` 计算并传（plan:703-706）。 |
| P1-18 | 普通 CLI 生成路径未接 perfRows/perfComplete | 已修 | plan:789-806 普通 CLI 循环复用 `generateReports`，并用 `overallStatus(..., { modelId, perfComplete })`；旧循环要求删除。 |
| P1-19 | perfComplete 未纳入整轮 durationMs | 已修 | `generateReports` 先读 `runMeta`，`perfComplete = runMeta.durationMs > 0 && Object.values(spans).every(Boolean)`（plan:702-707）；普通 CLI 同样以 `runMeta.durationMs > 0` 计算（plan:795-798）；`renderPerfRows(runMeta, spans)` 使用同一 `runMeta`（plan:707）。TC-RP-02/03 的「整轮缺 → INCOMPLETE」可落地。 |

## 4 P2 复核（30 条，逐条处置）

| # | 问题 | 本轮状态 | 处置结论 |
|---|---|---|---|
| P2-1 | AC1 只正则 | 已处理（plan:37-40） | 关闭 |
| P2-2 | AC4 ±2 秒 | 已处理（plan:303-310） | 关闭 |
| P2-3 | AC3 attempt 未断言 | 仍开：plan:292-297 | 建议补 |
| P2-4 | `previous` 超限（B8） | 未定：plan:233 | 转验收债 |
| P2-5 | `--force` 与标记匹配（B4） | 未定：plan:132；早退 `scripts/rule-clean.mjs:155-158` | 转验收债 |
| P2-6 | 「用 --all」在 `--if-rule-changed` 下不可执行 | 仍开：plan:133 | 建议删除该措辞 |
| P2-7 | Task 13 真数据并提交报告 | 仍开：plan:1069-1094 | 建议删除提交或改 tmp |
| P2-8 | Task 13 Step 2 名不副实 | 已处理（plan:1074-1077） | 关闭 |
| P2-9 | 两脚本无 `--root`（B13） | 未定：testcase:160-174 | 转验收债 |
| P2-10 | Task 9 用 `--stability-file` | 仍开：plan:886 | 建议改约定入参 |
| P2-11 | finish 打印 deviations | 仍开：plan:1013 | 接受（无害附加） |
| P2-12 | Task 11 调用点只有描述 | 已处理（plan:1006-1010） | 关闭 |
| P2-13 | Task 9 渲染只有注释 | 已处理（plan:898-900 段） | 关闭 |
| P2-14 | AC17 测试 `devBefore` 未定义 | 已处理（plan:309-314） | 关闭 |
| P2-15 | `clearForRuleChange({root,rule}, ruleDir)` 缺 `yes` 语义 | 仍开：plan:659 | 建议统一 |
| P2-16 | testcase §8.1 标题/表头 | 仍开：testcase:718、720 | 建议修正 |
| P2-17 | rule-run record 未校验活动轮 | 仍开：plan:492-497 | 转验收债 |
| P2-18 | marker 坏时 init 落 exit 1 | 仍开：plan:659 | 转验收债 |
| P2-19 | Task 12 Step 2 自查无活动轮 | 仍开：plan:1049-1052；按 Task 4 守卫会 exit 2 | 建议先 `--init` |
| P2-20 | Task 13 Step 3 与三轮判定守卫冲突 | 仍开：plan:1078-1081 只有 1 个执行任务，finish 要求 evaluated-pass/fail（plan:677-678） | 建议改完整证据或 `--abandon` |
| P2-21 | Task 11 四类偏差测试未预置活动轮 | 仍开：plan:986-993 | 建议前置 mkactive |
| P2-22 | `segmentSpans` 接口与实现签名 | 已处理（plan:527、730 均为 `({root, rule, now})`） | 关闭 |
| P2-23 | Task 3 提交遗漏 deviations、测试未导入 | 仍开：plan:273 只 `git add` timing；plan:186 只 import timing 却用 appendDeviation（plan:202） | 建议补文件与 import |
| P2-24 | Task 11 与 Task 3 的 deviations 提交归属 | 仍开：plan:1024 仍 `git add scripts/lib/deviations.mjs` | 建议明确由 Task 3 提交 |
| P2-25 | Task 7 提交遗漏 `report-template.md` | 仍开：Task 7 修改模板（plan:518、770），Step 5 只 `git add` 两个脚本（plan:818） | 建议补 `git add skills/rule-eval/assets/report-template.md` |
| P2-26 | Task 11 旧句子与去重声明矛盾 | 仍开：plan:1019 说「Task 4/5/6 的分支由本任务补」，plan:1013 又说「本任务不重复」 | 建议删除 plan:1019 旧句 |
| P2-27 | 旧的错误 replaceAll 片段仍保留 | 仍开：plan:762-763 对 `readJson(...)` 对象调 `replaceAll`，与 Step 3b 重复且错误 | 建议删除旧片段 |
| P2-28 | `process.exit(0)` 在 CLI/测试中的风险 | 仍开：plan:639-641 直接 `process.exit(0)`；若测试 in-process 调用会终止测试并可能截断 stdout | 建议改 `process.exitCode = 0` + 返回，或确认测试均 spawn |
| P2-29 | Step 3b 片段用 `fact` 而现有 renderReport 用 `factResult` | 接受：`overallStatus` 有 `factInput ?? factGate(...)` 回退（`scripts/rule-report.mjs:537`） | 接受 |
| P2-30 | 普通 CLI 改 `generateReports` 后 `--out` 精确文件路径语义可能丢失 | 仍开：plan:794 `generateReports({ outDir: dir, model })`，内部 `reportPathFor(outDir, model)`（plan:700）；现有 CLI 对单模型 `--out` 直接写文件（`scripts/rule-report.mjs:913-916`） | 建议保留 `--out` 精确保留分支，或给 `generateReports` 增加 `outFile` 参数 |

## 5 AC1–AC17 十次承接矩阵

| AC | 判据要点 | 承接任务 | 结论 | 证据 |
|---|---|---|---|---|
| AC1 | 默认 elements、指纹=派生值、写开始时间 | Task 1 + Task 4 | 完整 | plan:37-40、345-350 |
| AC2 | `--mode flags` → exit 2 | Task 1 | 完整 | plan:44-47 |
| AC3 | 未派发 record → exit 2 + deviations +1 | Task 4 + Task 11 | 完整 | plan:292-297、367、1006 |
| AC4 | duration>0 且 ±2 秒 | Task 4 | 完整 | plan:303-310 |
| AC5 | 目录名=startedAt 本地；finish 为正 | Task 7 | 完整 | plan:630-631、639-641、648-666 |
| AC6 | §5 整轮+四段+wall-clock | Task 7 | 完整 | plan:704-707、730-756、770 |
| AC7 | 无标记不删+写标记 | Task 2 | 完整 | plan:94-100、132-133 |
| AC8 | `--force` 清空 | Task 2 | 完整 | plan:102-107、132 |
| AC9 | init 后 clean「rule 未变」 | Task 2 | 完整 | plan:132；`scripts/rule-clean.mjs:155-158` |
| AC10 | 未 init prompt → exit 2 + init 命令 | Task 6 | 完整 | plan:482-488、457-461 |
| AC11 | finish 正文 hash≠标记 → exit 2 | Task 7 | 完整 | plan:675-676、639-641 |
| AC12 | 缺执行度时长 → 非 PASS + §5「未完成」 | Task 7 | 完整 | `perfComplete` 含 `runMeta.durationMs > 0`（plan:702-707、795-798） |
| AC13 | 未完成再 init → exit 2；abandon 后重开 | Task 7 | 完整 | plan:651-654、718-720、560-571 |
| AC14 | cross timing；缺开始 → exit 2 | Task 10 | 完整 | plan:945-958 |
| AC15 | stability timing + judge 三变体 | Task 9 | 完整 | plan:898-900 段 |
| AC16 | `--all` 删 timing；`--if-rule-changed` 不删 | Task 2 | 完整 | plan:109-116、138-140 |
| AC17 | 锚越界 → exit 1 + rejected + attempt+1 | Task 4 | 完整 | plan:309-314 |

小结：完整 17、部分 0、缺失 0。

## 6 三项专项复核

### 6.1 退出码语义（0/1/2）

| 命令 | spec 期望 | 本轮 plan | 一致 | 证据 |
|---|---|---|---|---|
| `exec-prompt --mode flags` | 2 | `fail(2)` | 是 | plan:59-60 |
| `record` 缺开始时间 | 2 + deviations | `fail(2)` + Task 11 | 是 | plan:367、1006 |
| `record` 坏 timing | 2 + `timing/解析` + deviations | try/catch + 「timing 文件解析失败」+ invalid-time | 是 | plan:356、1013 |
| `record` 未来/≤0 | 2 + deviations | 两处 catch 各一次 invalid-time | 是 | plan:359-365、1013 |
| `replay` 缺开始 | 2 + deviations | Task 5 已写 | 是 | plan:422-425 |
| `rule-run record` 缺批次 | 2 + deviations | 已写 | 是 | plan:492-496 |
| `rule-questions prompt` 未开工 | 2 + init 命令 | `console.error` + `process.exit(2)` | 是 | plan:486-487 |
| `rule-report --init/--finish/--abandon` | 2 状态冲突/缺开始/无未完成轮 | 函数内 fail(2) + `process.exit(0)` | 是 | plan:639-644 |
| `rule-cross ingest` 缺开始 | 2 | fail(2) + catch | 是 | plan:949-958 |
| `--force` + `--all` | 2 | `fail(2)` | 是 | plan:130 |

### 6.2 `eval-run.json` / `run.json` 读写闭合

| 文件 | 写入方 | 本轮 plan | 读取方 | 本轮 plan | 闭合 |
|---|---|---|---|---|---|
| `execution/eval-run.json` | `--init` | 是（plan:663） | `rule-questions prompt` | 是（plan:483-485） | 是 |
|  | `--finish` | 是（plan:682） | `record` | 是（plan:334-357） | 是 |
|  | `--abandon` | 是（plan:720） | `--finish` / `--abandon` | 是（plan:671、714） | 是 |
|  | — | — | 状态探针 | 按 spec 不依赖（spec:126） | 是 |
| `<报告目录>/run.json` | `--init` | 是（plan:662） | `--finish` | 是（plan:680-681） | 是 |
|  | `--finish` | 是（plan:681） | 报告生成 | generateReports 读 runMeta（plan:702-707） | 是 |
| `run.json.abandoned` | `--abandon` | 是（plan:719） | TC-RD-11 | 是 | 是 |

### 6.3 clean 无标记不删 vs TC-CL

| 用例 | 期望 | plan 行为 | 一致 | 证据 |
|---|---|---|---|---|
| TC-CL-01 | `--yes` 不删、写标记、提示 `--force` | `shouldClean=false` → 写标记 | 是 | plan:94-100、132-133 |
| TC-CL-02 | `--force` 清空 | `shouldClean=true` | 是 | plan:102-107、132 |
| TC-CL-03 | 「rule 未变」 | 现有早退 | 是 | `scripts/rule-clean.mjs:155-158` |
| TC-CL-04 | `--force`+`--all` → 2 | `fail(2)` | 是 | plan:130 |
| TC-CL-05 | 无产物只写标记 | 空 targets + writeMarker | 是 | plan:132-133 |
| TC-CL-06 | rule-changed 清理+更新标记 | marker 存在 → 清理 → 写标记 | 是 | plan:132；`scripts/rule-clean.mjs:190` |
| TC-CL-07 | 标记 rule 不符 → 2 | 现有 `assertMarker` | 是 | `scripts/rule-clean.mjs:100-104` |
| TC-CL-08 | dry-run 提示 `--force` 与 `--yes` | 提示含两者 | 是 | plan:133 |
| TC-CL-09 | `--all` 删两个 timing | targets 已加 | 是 | plan:138-140 |
| TC-CL-10 | `--if-rule-changed` 不删 timing | 不动 timing | 是 | 现有路径 |

## 7 A 节 过程闭环

| # | 项 | 结果 | 证据 / 说明 |
|---|---|---|---|
| A1 | 终态对账 | na | 无 `.session/reviews/2026-11-23-rule-eval-timing-guards/`，无 progress/round-check/gate-record 可对账 |
| A2 | P0/P1 清零 | hit | P0 0、P1 0（见 §1） |
| A3 | 落点抽查 ≥3 | hit | 6 处存在：`scripts/rule-exec.mjs:1044-1094`、`scripts/rule-clean.mjs:150-192`、`:250-261`、`scripts/rule-report.mjs:388`、`:485`、`:860-931`、`scripts/rule-cross.mjs:25-38`、`:221` |
| A4 | P2 三态齐 | hit | §4 每条均标「关闭 / 接受 / 转验收债 / 建议处理」 |
| A5 | 数字一致 | hit | testcase 58 = 18+22+17+1（testcase:707-709），§6 表 1..58；本审计 P0 9/P1 19/P2 30 与 §1-§4 表一致；plan 13 任务（plan:25-1094） |
| A6 | 升级项终裁 | na | 无升级/终裁事项记录 |

## 8 B 节 按完成判据逐交付物核对

| # | 交付物 | 完成判据核对 | 结果 | 证据 |
|---|---|---|---|---|
| B1 | spec | AC1–AC17、契约、schema、状态机、失败面、依据锚齐备 | hit | spec:66-80、96-150、156-185、204-220 |
| B2 | testcase | 58 例、AC 映射、术语中文、依据锚 | hit | 58 例 testcase:644-703；AC 映射 testcase:716-733；§A.8 testcase:201-215；残留标题 P2-16 |
| B3 | plan | 每 AC 有可执行步骤、步骤可运行、完成判据可验证、与 spec/testcase 一致 | hit | AC 17/17 完整；P0/P1 清零；P2 记录 |
| B4 | 三件套一致性 | spec ↔ testcase ↔ plan 一致 | hit | AC 矩阵 17/17；退出码/闭合/clean 三项无阻断项；P2 见 §4 |

## 9 审计席卡必答（本席清单 8 条）

| # | 核对项 | 核对内容 | 结果 | 证据 / reason |
|---|---|---|---|---|
| 1 | 卡片合规核对 | 字段覆盖、建议解法、原文引句 | na | 本次无问题卡送审 |
| 2 | 级别匹配核对 | 冲突证据计数、触发序列 | na | 无冲突证据卡与触发序列 |
| 3 | 答辩合规核对 | 答辩判定、修法落点 | na | 无答辩记录 |
| 4 | 计数一致核对 | 求和 = 卡片数 | na | 本次非卡片评审；用例计数见 §7 A5 |
| 5 | 轮际对账核对 | 承诺全部在本轮清单 | na | 无 round-check/承诺清单 |
| 6 | 落点真实核对 | 抽查锚点行存在 | hit | plan 落点 6 处均存在（见 §7 A3）；`scs check landings --ledger` 因无命令工具与无 ledger 改由 Read/Grep |
| 7 | 证据复算核对 | 记录输出首行 = 实际输出首行 | na | testcase 声明未执行命令（testcase:8），无可重放输出 |
| 8 | 转录核对 | gate-record 摘句行号 | na | 无 gate-record |

## 10 本席「一定会」五条（以 plan 为交付物）

| # | 条目 | 判定 | 证据 / reason |
|---|---|---|---|
| 1 | 依据充分、来源多源 | hit | plan:11（spec）、plan:28（rule-exec）、plan:517（rule-report）、plan:977（rule-exec/rule-run），≥2 文件 |
| 2 | 结论行各带依据锚 | miss | plan:1099-1109 的 AC 覆盖结论只指任务号，不指文件:行；属 P2 级文档习惯，不影响放行 |
| 3 | 术语有中文解释 | na | plan 未引入需中文解释的新术语；术语由 spec §3、testcase §2 承担 |
| 4 | 无问题时显式写「全过、无问题」 | na | plan:1110 明列 B4–B13、B15 验收债，问题项非空 |
| 5 | 附录无问题时显式写 | na | 无附录问题项；验收债非空 |

## 11 结论

- **P0：清零**（9/9）。
- **P1：清零**（19/19）。
- **P2：30 条**（建议处理 16、转验收债 5、接受 2、已处理 7），不阻断实现。
- **放行结论：放行实现。** AC1–AC17 全部完整承接，退出码、`eval-run.json`/`run.json` 闭合、clean 语义均无阻断项；P1-19 已用 `runMeta.durationMs > 0 && 四段齐全` 修正，TC-RP-02/03 的「整轮缺 → INCOMPLETE」可落地。实现时请按 §4 处理 P2，尤其是 P2-25（模板提交）、P2-27（删除旧 replaceAll 片段）、P2-30（`--out` 语义）。

---

**禁止项自查**：未越界写入（本文件为唯一写入物；未写 `progress.md` / `gate-record.md`；未改 `rules/`、`scripts/`、`skills/`、真数据）；证据栏无缺项；未代填他人签名（只署 reviewer-audit）。
