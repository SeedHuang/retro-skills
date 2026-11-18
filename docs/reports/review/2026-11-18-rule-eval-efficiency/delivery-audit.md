# 交付审计表：rule 四维评测提速与口径分离（spec → testcase → 互审 → plan）

> **审计声明**
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区快照（2026-11-18，第四次复审轮），核对 `docs/superpowers/specs/2026-11-18-rule-eval-efficiency-design.md`、其 `-testcase.md`、`docs/superpowers/plans/2026-11-18-rule-eval-efficiency.md`，以及被引用的 `scripts/`、`package.json`、`skills/rule-eval/` 锚点行。
> - 回答目标：确认最后一条 P1 是否修复、P0/P1 是否清零，并按实列出剩余 P2 与结论档位。
> - 审计人：reviewer-audit（本实例独立填写，无代填；越界处置动作 0 次，仅写本文件）。
> - 工具限制：本会话未提供命令执行工具（无 Bash / RunCommand），因此 `scs check landings --ledger`、`scs ledger gate`、`scs ledger numbers`、`git --no-optional-locks ...`、`npm run ...` 均未运行；落点核对改用 Read / Grep 只读抽查，共抽查 18 处（见 B6）。基线提交 `f545773` 是否存在、其 `promptCharsFor` 是否接受 `root`，本会话无法用 git 复核，列为执行前确认项，不计入通过证据。
> - 数字取数命令（Grep 工具，输出首行为计数）：`^\| TC-\d+` → 28；`^### TC-\d+` → 28；`^\| AC\d+` → 8；`^\| F\d+` → 7；`^### Task \d` → 8。
> - 查无记录：对 plan 全文（`docs/superpowers/plans/2026-11-18-rule-eval-efficiency.md`）以检索式 `TBD|TODO|类似 Task|待补|占位` 检索，结果 No matches found（0 条）。
> - 未授权不查：未适用（用户要求逐项复审，无禁止检索项）。

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A0 | 审计口径与工具可用性 | 审计范围、时点、可用工具与替代取证方式须明示 | 过程 | na | 本会话无命令执行工具，命令类核对（`scs check landings --ledger`、`scs ledger gate/numbers`、git、npm）无载体；已改用 Read / Grep 只读抽查并逐行标注；`f545773` 相关断言无法用 git 复核 | 不适用：本会话工具集不含命令执行，判据由命令侧改为只读锚点抽查 | 本文件「审计声明」段；B6 行 |
| A1 | 终态对账 | spec / testcase / plan 三份在盘，且互审收口节可定位 | 过程 | hit | 三份文件均可读；testcase 存在 `## 8 互审收口` 及 8.1（我方 3 条 / 对方 2 条）、8.2、8.3 | 适用 | spec:1-3；testcase:1-6；testcase:446-488；plan:1-11 |
| A2 | P0 / P1 清零 | P0 = 0 且 P1 = 0 | 过程 | hit | **P0/P1 已清零**：P0 = 0，P1 = 0；P2 剩余 2 条（P2-1 已修，见结论） | 适用 | 本文件「结论」段 |
| A3 | 落点抽查 ≥ 3 | 抽查锚点行存在且内容匹配 | 过程 | hit | 抽查 18 处全部命中：新增的 `renderReport` 参数、`readTaskRuns` 过滤、测试 import 行、Task 7 哈希命令均逐一核对 | 适用 | rule-exec.mjs:24-25、154-159、617-639、711-717；rule-report.mjs:175、208-210、300、474-485；wrap-answer.mjs:20-34、143-149；wrap-answer.test.mjs:4-9、127-165；package.json:21-26；baseline.mjs:16-19；check-all.mjs:91；cli.mjs:401-410；manifest.json:3；report-template.md:76-78；SKILL.md:41-58 |
| A4 | P2 三态齐 | 每条 P2 有明确处置结论（本轮修 / 下轮修 / 接受风险） | 过程 | hit | P2-1 已修（testcase 8.3 不再引用 plan 行号）；P2-2 / P2-3 已给处置，无悬空项 | 适用 | 本文件「结论 → P2 处置」表 |
| A5 | 数字一致 | 求和 = 用例数；AC / F / 任务计数与正文一致 | 过程 | hit | 覆盖总表 28 行 = 用例详情 28 节；AC 表 8 行；F 表 7 行；Task 0–7 共 8 个 | 适用 | 取数：`^\| TC-\d+`→28、`^### TC-\d+`→28、`^\| AC\d+`→8、`^\| F\d+`→7、`^### Task \d`→8；testcase:71-102、104-381；spec:116-135；plan:40-727 |
| A6 | 升级项终裁 | 是否存在需升级给用户 / 议长终裁的跨席分歧 | 过程 | hit | 互审剩余分歧为 0（testcase:452）；剩余均为 P2 文档 / 执行期项，无需升级终裁 | 适用 | testcase:446-452 |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec AC → plan 任务映射 | AC1–AC8 每条在 plan 有对应任务 | 交付物 | hit | 映射表齐全；AC1 happy path、AC2 两次运行、AC4 `f545773` 增量、AC8 双哈希均已落到任务 | 适用 | plan:706-715；plan:117-137；plan:295-309；plan:487-514；plan:691-710 |
| B2 | 每任务可观察完成判据与验证命令 | 每个 AC 任务须有可执行命令 + 可观察期望 | 交付物 | hit | Task 4 的 import 合并已修正：Step 1 不再追加 import（plan:453），Step 5 合并行保留 `spawnSync`（plan:494），无重复绑定 | 适用 | plan:453；plan:491-496；wrap-answer.test.mjs:8、127-165 |
| B3 | testcase 28 条 ↔ AC / F 一一对应且可判定 | 每条 AC / F 至少 1 用例；预期可判定 | 交付物 | hit | AC1–AC8、F1–F7 全覆盖；28 条均给预期与判据；TC-22 / TC-27 的人工签署段另有越界词计数 / sha256 兜底 | 适用 | testcase:71-102；testcase:383-395；testcase:311-320；testcase:361-370 |
| B4 | plan 占位符 / 只描述不写代码 | 无 TBD / TODO /「类似 Task N」；关键步骤有代码或命令 | 交付物 | miss | TBD / TODO / 类似 Task 检索 0 条，命令级占位已清除；但 `## 实测（demo）` 回填模板仍含 `<YYYY-MM-DD>`、`k=<值>`（执行期产物，归 P2-2，不阻塞） | 适用 | plan:682-688；查无记录见「审计声明」 |
| B5 | 互审收敛 | 收口节写清轮数、双方让步点、剩余分歧 | 交付物 | hit | 轮数 2、剩余分歧 0；8.1 已分列「我方（SDET）让步 3 条」与「对方（主 agent）让步 2 条」 | 适用 | testcase:446-469 |
| B6 | 命令与路径真实可跑 | 抽查 ≥ 3 处 file:line 锚真实且内容匹配 | 交付物 | hit | 抽查 18 处全部命中；`node --test ... "**/*.test.mjs"` 与 package.json / check-all 入口一致 | 适用 | 见 A3 行所列 18 处 |
| B7 | 交付物正文依据充分 | 依据锚计数 ≥ 2，且来自 ≥ 2 个不同文件 | 交付物 | hit | spec §7 有 8 个锚跨 5 个文件；testcase §0 有 24 个锚跨 11 个文件；plan Global Constraints 引 3 个文件 | 适用 | spec:137-146；testcase:9-31；plan:18-19 |
| B8 | 交付物证据 | 结论行各带依据锚 | 交付物 | hit | testcase 每条用例「判据」行带锚；spec AC 行带验证方式；plan 每个 Task 带 Run / Expected | 适用 | testcase:115、126、136、144、152、160、168、176、187、198、209、220、228、236、246、256、267、275、288、299、309、320、331、339、347、359、370、381；spec:128-135；plan:46-57、73-137 |
| B9 | 术语中文解释 | 中文解释非空 | 交付物 | hit | testcase 术语表 24 项解释列全部非空；spec / plan 为设计 / 计划文本，无术语表义务 | 适用（testcase）；na（spec / plan） | testcase:33-60 |
| B10 | 正文无问题时显式写「全过、无问题」 | 评审结论型正文问题项为空时该行必须存在 | 交付物 | hit | testcase §6 写了「全过、无问题」；spec / plan 非评审结论型文本，不适用 | 适用（testcase）；na（spec / plan） | testcase:405-409 |
| B11 | 附录无问题时显式写「全过、无问题」 | 附录问题项为空时该行必须存在 | 交付物 | hit | testcase §5 不测项为有意排除、非问题项，§6 已写该行；spec / plan 无评审型附录 | 适用（testcase）；na（spec / plan） | testcase:397-409 |
| B12 | 越界处置声明 | 越界处置动作有记录与声明 | 交付物 | hit | testcase §7.3 记「0 次」并声明写入落点与未修改对象；spec / plan 无越界声明义务 | 适用（testcase）；na（spec / plan） | testcase:438-444 |
| B13 | 证据栏缺项 | 证据栏不得为空 | 交付物 | hit | 本表各行证据列非空；交付物自身的判据 / 预期栏亦无空项 | 适用 | 本表各 evidence 列；testcase:104-381；spec:124-135 |
| B14 | 不代填他人签名 | 所记名称 = 该实例名 | 交付物 | hit | 本审计由 reviewer-audit 本实例填写；交付物作者 / 编写者署名与独立性声明一致，未见代填 | 适用 | testcase:4；spec:3；plan:1 |

## 结论

- **有条件通过**。P0 = 0，P1 = 0，P2 剩余 2 条（P2-1 已修）。**P0/P1 已清零**。

### 复审变更摘要

- 最后一条 P1 已修复：Task 4 Step 1 删除了追加的 `import { FORMAT_SPEC }`（plan:453 仅保留注释与断言）；Step 5 的合并行改为 `import { execFileSync, spawnSync } from 'node:child_process'`（plan:494），现有 `spawnSync` 用例（wrap-answer.test.mjs:127-165）不再断链。
- 上一轮其余修复保持有效：AC2 两次运行比对（plan:295-309）、AC4 `f545773` 增量（plan:499-514）、`manifestVersion` 改名（plan:402）、`T01-` run 文件名（plan:126）、AC8 双哈希（plan:704-709）。
- P2-1 已修：testcase 8.3 改为「见 plan 的 Task 7 Step 5，不引用行号以免后续漂移」（testcase:487）；`Grep 'plan:\d+'` 对 testcase 全文检索为 No matches found（0 条）。

### P0（0 条）

无。

### P1 打回清单（0 条）

无。**P0/P1 已清零**。

### P2 处置（3 条：1 已修 + 2 剩余）

| # | 位置 | 问题 | 处置 |
|---|---|---|---|
| P2-1 | testcase:487 | （已修）原引用 `plan:651` / `plan:655` 的行号漂移；8.3 已改为「见 plan 的 Task 7 Step 5，不引用行号以免后续漂移」（testcase:487），`Grep 'plan:\d+'` 对 testcase 全文检索为 No matches found（0 条） | **已修**（本轮） |
| P2-2 | plan:682-688（Task 7 Step 5） | `## 实测（demo）`、`k=<值>`、`<若有拒绝，写原因分类>` 仍只在回填模板内；TC-26 的 `^k=[0-3]$` 当前不命中 | **执行期回填**（下轮修）：demo 跑完写入真实节并替换占位；本轮模板合理 |
| P2-3 | plan:414-425；rule-report.mjs:208-210、248 | 仍只有 `perfScopeText` / `p99Note` 纯函数断言，未加 `renderReport` 两行断言 | **下轮修**：用 TC-14 fixture 调 `renderReport`，断言 §1 与 §5 两行各含 `本轮 specVersion=v5，n=2` 与 `p99 仅供参考`，且全报告不含 `p50 0ms` |

### 有条件通过的触发信号（剩余 5 条）

1. 执行前用 git 确认 `f545773` 存在且其 `promptCharsFor` 接受 `root`；若不接受，Task 4 Step 5 的增量断言会因旧模块找不到规则文件而失败（本会话无 git，未能验证）。
2. `node --test --test-reporter=tap "scripts/wrap-answer.test.mjs"` 输出 `# fail 0`，且 `spawnSync` 用例仍执行（wrap-answer.test.mjs:127-165）。
3. `node --test --test-reporter=tap "**/*.test.mjs"` 输出 `# fail 0`（plan:15、check-all.mjs:91）。
4. Task 2 第二次 `rules:apply` 后 `Compare-Object` 对 `apply-s1/s2` 与 `apply-d1/d2` 均无输出（plan:306-307）。
5. demo 跑完回填 `## 实测（demo）` 且 `^k=[0-3]$` 命中；v5 报告前后哈希经 `Compare-Object` 无输出（plan:704-709）。
