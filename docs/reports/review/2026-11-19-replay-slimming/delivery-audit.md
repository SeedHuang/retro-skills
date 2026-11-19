# 交付审计表：复述瘦身（spec → testcase → plan 承接关系）

> **审计声明**
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区（2026-11-19）；核对 `docs/superpowers/specs/2026-11-19-replay-slimming-design.md`、其 `-testcase.md`、`docs/superpowers/plans/2026-11-19-replay-slimming.md`，以及被引用的 `scripts/rule-exec.mjs`、`scripts/rule-report.mjs`、`scripts/check-all.mjs`、`package.json`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/{index.json,execution/manifest.json,execution/replays/}`。
> - 回答目标：审计 plan 是否每步可追到 spec 的验收判据或失败面、testcase 是否覆盖 plan 的完成判据、spec §12 的 R1-a/R1-b/R2 是否作为「开工前裁决」处理而非静默假设、验证命令是否可执行且判据可一次判死、回滚与四类风险是否覆盖、本轮是否越界写入业务代码或 commit。
> - 审计人：reviewer-audit（本实例独立填写，无代填；越界处置动作 0 次，仅写本文件）。
> - 工具限制：本会话未提供命令执行工具（无 shell / RunCommand），`scs check landings --ledger`、`scs ledger gate`、`scs ledger numbers`、`git --no-optional-locks status --porcelain`、`npm run ...` 均未运行；落点核对改用 Read / Grep / Glob 只读抽查，共抽查 27 处（见 A3、B11）。git 提交与工作区洁净性无法用命令复核，列为执行前确认项（见 P2-9）。
> - 数字取数命令（Grep / Glob 工具，输出首行为计数）：`^\| TC-\d+` → 30；`^### TC-\d+` → 30；`^## `（plan）→ 12 行（第 0–10 节 + 6b）；`^\| S\d+`（spec）→ 12；`^\| N\d+`（spec）→ 11；`^\| R1-a|^\| R1-b|^\| R2`（spec）→ 3、`^\| R1-a|^\| R1-b|^\| R2`（testcase §7.3）→ 3；`Glob .../replays/T0*-20261118-1[012]-R*.json` → 27 个文件；`Grep '"runId"' manifest.json` → 10 行（1 行 version + 9 个 runId）。
> - 查无记录：对 `scripts/` 以检索式 `checklist|replays-dir|no-write-runs|manifest-out|dump-input|replay-input|replay-slim` 检索，结果 No matches found（0 条）。说明 plan 拟新增的能力本轮均未实现，符合「只出文档」。
> - 未授权不查：未适用（用户要求只读审计，未要求不查）。

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A0 | 审计口径与工具可用性 | 审计范围、时点、可用工具与替代取证方式须明示 | 过程 | hit | 已在「审计声明」写明范围、目标、工具限制与替代取证；命令类核对改用只读锚点抽查 | 适用 | 本文件「审计声明」段 |
| A1 | 终态对账 | spec / testcase / plan 三份在盘，且 §12 未决节可定位 | 过程 | hit | 三份文件均可读；spec §12 位于 `spec:150-158`，plan §0 前置裁决位于 `plan:7-13`，testcase 未闭合节位于 `testcase:578-586` | 适用 | spec:1-3、spec:150-158；testcase:1-9；plan:1-5、plan:7-13 |
| A2 | P0 / P1 清零 | P0 = 0 且 P1 = 0 | 过程 | hit | **P0 = 0，P1 = 0，已清零**；上一轮 5 条 P1 全部关闭（P1-1/P1-5 的 A 分支缺口已在 plan:13 与 testcase:428-430 补齐） | 适用 | 本文件「结论」段 |
| A3 | 落点抽查 ≥ 3 | 抽查锚点行存在且内容匹配 | 过程 | hit | 抽查 27 处全部命中，含 spec 验收判据、§10/§11/§12 处置行、testcase 用例锚、plan 各步（含新增 §6b）、rule-exec 校验器与 judge 写回行、manifest runId/score、replays 样本 schema | 适用 | spec:44-51、64-69、73-78、119-129、132-158；testcase:37-54、112-118、145-154、420-430；plan:7-13、15-23、25-31、40-46、55-67、69-74、76-81、83-97；rule-exec.mjs:19-22、441、450-474、549-552、599；manifest.json:3、12-16、213-217、418-422、634-638；replays/T01-20261118-10-R1.json:1-31；check-all.mjs:662；package.json:5-6；rule-report.mjs:2-3 |
| A4 | P2 三态齐 | 每条 P2 有明确处置结论（本轮修 / 下轮修 / 接受风险） | 过程 | hit | P2-1…P2-12 每条均给出「本轮修 / 下轮修 / 接受风险」之一，无悬空项 | 适用 | 本文件「P2 处置」表 |
| A5 | 数字一致 | 求和 = 用例数；S/N/计划节/复述文件计数与正文一致 | 过程 | hit | testcase 30 行 = 30 节（一致）；spec S1–S12 = 12、N1–N11 = 11（一致）；spec §12 与 testcase §7.3 均为 3 项 R（一致）；plan 12 个编号节（0–10 + 6b，与正文一致）；27 个复述文件 = 9 run × 3（一致） | 适用 | spec:150-158；testcase:487、578-586；plan:7-97 |
| A6 | 升级项终裁 | 是否存在需升级给用户 / 议长终裁的跨席分歧 | 过程 | hit | 三项未决已显式交用户裁决（`spec:150-158`），plan §0 把三项列为开工门（`plan:7-13`）；testcase 侧已改成参数化（`testcase:9`、`testcase:578-586`），无隐藏终裁项 | 适用 | spec:150-158；plan:7-13；testcase:9、578-586 |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec §6 六条验收判据 → plan 步骤映射 | 每条验收判据至少 1 个 plan 步骤 | 交付物 | hit | §6-1 → Step 6；§6-2 → 新增 Step 6b（judge 三任务比对）；§6-3 → Step 1/7；§6-4 → Step 5；§6-5 → Step 1/4；§6-6 → Step 9；六条均有承接 | 适用 | spec:73-78；plan:55-67 |
| B2 | spec §5 六个失败面 → plan 步骤映射 | 每个失败面至少 1 个防护或验证步骤 | 交付物 | hit | §5-1 → Step 1（缺 na 条件 exit 1）；§5-2 → Step 6（A/B 逐 item 兜底）；§5-3 → Step 1/7（≤300）；§5-4 → Step 4（重生成 + 缓存失效）；§5-5 → Step 3（selfCheck fail-closed）；§5-6 → Step 4（版本/内容变化失效） | 适用 | spec:64-69；plan:15-46 |
| B3 | spec §4 四状态与两条退出分支 → plan 步骤映射 | 四状态各有对应步骤 | 交付物 | hit | 生成成功 → Step 1/3；缓存 → Step 4；等价验证 → Step 6；回退 → Step 4；缓存失效 → Step 4 | 适用 | spec:57-60；plan:40-46、55-60 |
| B4 | spec §12 三项未决 → plan 是否作为开工前裁决 | 未裁定不得开工，且不得在 plan 中预选 | 交付物 | hit | plan §0 把 R1-a/R1-b/R2 列为三个未勾选复选框，写明「未裁定不得进入 Step 1」，Step 4/8 明确「按 §0 裁决实现」；未在 plan 中把推荐项写成既定事实 | 适用 | spec:150-158；plan:7-13、42、78 |
| B5 | spec §12 三项未决 → testcase 是否保留裁决分支 | testcase 不得把任一选项写成既定，且两支预期均须可达 | 交付物 | hit | 文首参数化与 TC-12/15/16/28/29 已做 A/B；TC-30 改为提取 `declaredCacheRoot`，A 分支断言不以 `tmp/` 开头、B 分支断言以 `tmp/` 开头，两支均可达；§7.3 为 3 项并声明未裁决不收窄 | 适用 | testcase:9、230-238、262-268、272-278、400-407、411-418、422-430、578-586 |
| B6 | testcase 是否覆盖 plan 的完成判据 | plan 每个完成判据至少 1 个用例可判 | 交付物 | miss | 主体判据已覆盖（Step 1/2/4/5/6/6b/7 → TC-03/26/24/04/01/02/03）；仍缺 4 处：Step 0「三项在 spec §12 标记裁定」、Step 3「full 输入 dump 含整条规则」、Step 8「报告出现 `复述瘦身` 行且结论与 A/B 一致」、Step 9「`npm run doc:name` 输出 `命名检查通过（docs）`」 | 适用 | plan:13、38、81、86；testcase:72-104；见 P2-6 |
| B7 | 验证命令可执行、判据可一次判死 | 核心判据有可执行命令或脚本，且无「转人工」逃生口 | 交付物 | miss | Step 1/2/9 有命令；**Step 6 的 162/162 等价判据只有数据条件，TC-01 仅说「写一次性比对脚本」未给脚本内容或命令**；TC-15 允许「两者都无法观察时判为不可测并转人工」，TC-05/TC-11/TC-18 依赖人工复核或「查因有记录」 | 适用 | plan:22-23、31、55-60、81；testcase:115、163、224、268、296；见 P2-1、P2-2 |
| B8 | 回滚与四类风险覆盖 | 判定不一致 / 清单漂移 / token 未达标 / 改坏基线 均有对策 | 交付物 | hit | plan §10 四行逐一对上：不一致→保留 full、不合并；漂移→重生成 + sha 失效；token 未达标→停止、只留 full；改坏基线→`--replays-dir` 隔离 + 基线只读；回滚点写明删 `replays-slim/` 与缓存。缺口仅回滚清单不全（P2-5） | 适用 | plan:88-97 |
| B9 | 本轮越界（文档内容） | 交付物不得含业务代码实现 | 交付物 | hit | 三份均为设计 / 用例 / 计划文本；plan 只描述拟改 `scripts/rule-exec.mjs`，未附实现代码；testcase 的命令片段是验证命令，不是实现。检索 `scripts/` 对计划新增能力 0 命中，说明尚未落实现 | 适用 | 查无记录见「审计声明」；plan:15-46 |
| B10 | 本轮 commit 复核 | 本轮不得 commit | 交付物 | na | 本会话无 git 命令载体，无法复核 `git log` / `git status`；不臆断为 hit，列入执行前确认项 | 不适用：无命令执行工具，判据无载体 | 见 P2-9 |
| B11 | 锚点真实抽查 | 抽查 ≥3 处 `file:line` 锚真实且内容匹配 | 交付物 | hit | 抽查 27 处全部命中：spec §3/§4/§5/§6/§10/§11/§12 行文；testcase 的 manifest、replays 样本、rule-exec、check-all、rule-report 锚；plan 各步（含 6b）；`doc-name.mjs:267` 确有 `命名检查通过（...）` 输出行 | 适用 | 同 A3 行所列 27 处 |
| B12 | 交付物正文依据充分 | 依据锚计数 ≥ 2 且来自 ≥ 2 个不同文件 | 交付物 | hit | testcase §1 列 A1–A15 共 15 条锚，跨 spec、rule-exec、manifest、replays、check-all、research 报告、2026-11-16 测试设计 7 个文件；spec §7 列 6 条锚跨 5 个文件；plan 关联 spec/testcase 两文件 | 适用 | testcase:37-54；spec:82-87；plan:3 |
| B13 | 术语中文解释 | 中文解释非空 | 交付物 | hit | testcase §0 共 20 条术语，解释列全部非空；spec / plan 为设计 / 计划文本，无术语表义务 | 适用（testcase）；na（spec/plan：非术语表载体） | testcase:10-34 |
| B14 | 正文无问题时显式写「全过、无问题」 | 评审结论型正文问题项为空时该行必须存在 | 交付物 | na | testcase §5.1 已声明正文问题项非空，故不写；spec / plan 非评审结论型文本 | 不适用：问题项非空 / 非评审结论型 | testcase:498 |
| B15 | 附录无问题时显式写「全过、无问题」 | 附录问题项为空时该行必须存在 | 交付物 | hit | testcase §6 附录写「附录问题项：全过、无问题」；spec / plan 无评审型附录 | 适用（testcase）；na（spec/plan：无附录） | testcase:541 |
| B16 | 证据栏缺项、代号填签名 | 证据栏不为空；所记名称 = 本实例名 | 交付物 | hit | 本表各行证据列非空；交付物未见签名栏，未代填他人；本审计由 reviewer-audit 本实例填写 | 适用 | 本表各 evidence 列；testcase:4；spec:3；plan:1 |

### 本席清单（8 项）

| # | 条目 | 判定 | 理由与证据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对（字段覆盖必填、建议解法非空、原文引句非空） | na | 本次为 spec/testcase/plan 交付审计，未产生问题卡（issue-card）产物，无卡片可核对 | 
| 2 | 审计席卡：级别匹配核对（冲突证据 ≥2、触发序列非空） | na | 同上，无问题卡 |
| 3 | 审计席卡：答辩合规核对（答辩判定非空、修法落点非空） | na | 同上，无问题卡 |
| 4 | 审计席卡：计数一致核对（求和 = 卡片数） | hit | 本次问题卡数 0，求和 0 = 0，成立 |
| 5 | 审计席卡：轮际对账核对（承诺全部在本轮清单） | hit | spec §10 S1–S12、§11 N1–N11 均在本轮文本；spec §12 与 testcase §7.3 均为 3 项（R1-a/R1-b/R2），且对应用例已参数化（`spec:150-158`、`testcase:578-586`） |
| 6 | 审计席卡：落点真实核对（锚点行存在） | hit | 抽查 27 处全部命中（同 A3） |
| 7 | 审计席卡：证据复算核对（记录输出首行 = 实际输出首行） | hit | 静态复算一致：TC 行 30 / 节 30；S 12 / N 11；plan 编号节 12（0–10 + 6b）；R 行 3；复述文件 27；manifest runId 9 + version 1 行。命令类输出因无 shell 未重放（见 B10） |
| 8 | 审计席卡：转录核对（gate-record 摘句行号） | na | 本次无 `gate-record.md`，无签字摘句可转录 |

## 结论

- **通过（P1 已清零）**：**P0 = 0 / P1 = 0**，P2 = 12。上一轮 5 条 P1 全部关闭：P1-1/P1-5 的 A 分支缺口已由 plan Step 0「三处措辞一致」与 TC-30 `declaredCacheRoot` 补齐。可进入实现，前置仍是 spec §12 三项用户裁决（plan §0）。

### 上轮 P1 复核（5 条，全部关闭）

| # | 原问题 | 复核结果 | 证据 |
|---|---|---|---|
| P1-1 | testcase 静默预选 R1-a/R1-b 的推荐项 B | **已关闭**：文首与 TC-12/15/16/28/29 已参数化；TC-30 改为提取 `declaredCacheRoot`，A 分支断言不以 `tmp/` 开头、B 分支断言以 `tmp/` 开头，两支均可达 | testcase:9、230-238、262-268、272-278、400-407、411-418、422-430、578-586 |
| P1-2 | plan 缺 spec §6-2 judge 不变步骤 | **已关闭**：新增 `## 6b`，要求用 `--replays-dir replays-slim --manifest-out tmp/... --no-write-runs` 跑 T01/T02/T03，比对 mismatches/consistent/thirdPartyVerifiable 与 stability | plan:62-67；spec:74；testcase:120-130 |
| P1-3 | plan 生成源漏 o1/allOf 与 o5/validateSelfCheck | **已关闭**：生成源改为 `assert[].label + allOf[].name + gloss + validateSelfCheck 的 na 条件`，并逐条列出 o1–o6 条件来源 | plan:17-20 |
| P1-4 | plan 未落 `checklistSha` 与 replay-slim 字段集 | **已关闭**：Step 4 写明 `execution/replay-slim.json = { used, checklistSha, fallback: [...] }`，正常轮 `fallback=[]` | plan:44；testcase:400-407 |
| P1-5 | 裁决后未回写 spec §10 S3，TC-30 第 4 检项长期红 | **已关闭**：plan Step 0 改为「同步修订 spec §10 S3 与 §11 N3/N11 为裁决结果（三处措辞一致）」，选 A/B 都覆盖 | spec:121、140、148；plan:13；testcase:422-430 |

### P0（0 条）

无。

### P1 打回清单（0 条）

无。**P0=0 / P1=0**。

### P2 处置（12 条，不要求清零）

| # | 位置 | 问题 | 处置 |
|---|---|---|---|
| P2-1 | testcase:115；plan:55-60 | 核心 A/B 比对仍无落地脚本或命令，TC-01 只说「写一次性比对脚本」，Step 6 只给判据字符串 | **下轮修**：给出脚本路径或 `node scripts/...` 命令，输出 `comparedPairs/comparedItems/diffList` 三个可判值 |
| P2-2 | testcase:163、224、268、296 | 仍有不能一次判死的判据：TC-05「人工复核」、TC-11「人工读输入」、TC-15「无法观察时转人工」、TC-18「查因有记录」 | **下轮修**：把可机器化的部分前置（mtime/hash、命中数、三元组集合），人工项降级为附注，不参与绿/红主判 |
| P2-3 | plan:81 | Step 8 完成判据「结论与 A/B 结果一致」未定义可观察口径 | **本轮修**：改为「若 `diffCount=0 && ratio<=0.5` 则报告行写 `采用`；否则写 `不采用`」 |
| P2-4 | plan:31 | Step 2 完成判据用整仓 `git status --porcelain`，会把新增 `replays-slim/`、`tmp/` 与本次文档改动一并列出，无法只看基线 | **本轮修**：限定路径，如 `git status --porcelain -- execution/runs execution/manifest.json` |
| P2-5 | plan:97 | 回滚点只写删 `replays-slim/` 与缓存，未覆盖 `execution/replay-slim.json`、报告改动、`tmp/replay-slim-manifest.json` | **下轮修**：补全回滚清单，并把 replay-slim.json 的删除/还原写明 |
| P2-6 | plan:13、38、81、86 | testcase 仍未覆盖 plan 的 4 处完成判据：Step 0 裁决标记、Step 3 full dump 含整条规则、Step 8 报告 `复述瘦身` 行、Step 9 `npm run doc:name` | **下轮修**：各补 1 条用例，或在覆盖账标注「由人工/流程门承担」 |
| P2-7 | spec:73；testcase:48 | 「27 份 v8 run / 27 份 runId 集合」可被读成 27 个 run；实为 9 run × 3 复述（testcase TC-22 已澄清） | **本轮修**：统一改为「9 个 run 的 27 份复述」 |
| P2-8 | spec:93 | 「规则的七条义务与 o1–o6 映射（`OBLIGATION_FIELDS`）」表述不准：`OBLIGATION_FIELDS` 只有 o1–o6 六项，第 7 条「事实为真」是机器项 | **本轮修**：改为「o1–o6 六项映射 + 义务 7 由机器判」 |
| P2-9 | 本文件「审计声明」 | 本会话无 shell，无法复核本轮是否 commit、工作区是否只有文档改动 | **接受风险 / 执行前确认**：由具备 git 权限的席位执行 `git --no-optional-locks status --porcelain` 与 `git log -1`，确认无业务代码与 commit |
| P2-10 | testcase:128、383 | TC-02/TC-26 引用不存在的「步骤 0」，实际应为「前置记录的 hash 清单」 | **本轮修**：改为「前置记录」或补步骤 0 |
| P2-11 | plan:13；spec:154-158 | spec §12 只有分歧/选项列，没有「裁定结果」列；plan Step 0 的「标记裁定结果」未指定记录形态 | **本轮修**：在 §12 增「裁定结果/裁定人/日期」列，或在 §12 下新增裁定记录小节并让 plan 指向它 |
| P2-12 | testcase:428-430 | TC-30 未裁决时要求提取单值 `declaredCacheRoot`，但裁决前 spec:121 与 spec:148 两处字面量不同（`execution/` 与 `tmp/`），未定义取哪一个或如何记录两值 | **本轮修**：未裁决时记录两处字面量（`declaredCacheRoots` 数组），裁决并要求三处一致后再取单值 |

### 可否进入实现

- **可以进入实现**：P0=0、P1=0 已成立。
- **前置门**：按 plan §0，必须先由用户完成 spec §12 的 R1-a/R1-b/R2 三项裁决并按裁决回写 §10 S3 与 §11 N3/N11（三处措辞一致）；未裁决不得进入 Step 1（`plan:7-13`）。
- P2 不阻塞实现；P2-1/P2-2 建议在 Step 6 开工前补齐，以免核心 A/B 判据缺可执行载体。
