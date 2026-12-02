打回（P0 1 条 / P1 11 条 / P2 8 条）

# 交付审计：基础算子体系 plan

> 审计对象：`docs/superpowers/plans/2026-12-02-primitive-operator-system.md`（下文 `plan:行号`）
> 承接对象：spec `docs/superpowers/specs/2026-12-02-primitive-operator-system-design.md`（`spec:行号`）、testcase `docs/superpowers/specs/2026-12-02-primitive-operator-system-design-testcase.md`（`testcase:行号`）、PRD `docs/prd/20261202093627-logic-vs-noun/index.md`（`PRD:行号`）
> 适用范围：仓库 `d:\Seed\retro-skills`，工作区分支当前检出版本（2026-12-02）；只核 plan 的 8 个 Task（Task 0～7）与其验证命令。
> 回答目标：plan 是否可照序执行、是否真实承接 spec 的 A-n / F-n、每条验收命令是否可机械判、依赖与回滚是否成立、是否出现两套口径。
> 审计方式（只读）：只用 Read / Glob / Grep 读被审对象与仓内实现；**未执行任何 npm / node / git 命令**（本席命令白名单只含 `scs` 与 `git` 只读项）。凡「应复算」的项在下文标明「交执行者复算」。
> 写作作用域：只写本文件；未改 plan / spec / testcase / PRD，未改任何代码与数据。

## 表一　逐 Task 承接

| Task | spec 依据（行号 + 原文子串） | testcase 覆盖（TC 号） | 结论 |
|---|---|---|---|
| Task 0 回滚 `boundaryText` | `spec:37`「回滚 `boundaryText`」；`spec:260`「9 席产物变短、需重签」 | 无（testcase §3 覆盖账 38 条中无对应 TC） | 承接方向成立，**执行动作不自洽（P0-1）**，且无 TC 覆盖（P2-6） |
| Task 1 算子元数据与算子扫描 | `spec:32`「扩展算子元数据（`group` / `primitive` / `carries` / `judgedBy` / `jobSplit` 等）」；`spec:231`「首行 `operators <scanned>/<total>`」 | TC-001、TC-004、TC-006、TC-007、TC-022、TC-036、TC-038 | 承接成立；缺 `--root`（P1-3）、`42 条`口径错（P1-6） |
| Task 2 归属下沉与产物扫描 | `spec:33`「归属表下沉到算子级（`walk.parts` 带 origin，按字符区间回切句子）」；`spec:232`「首行 `sentences <scanned>/<total> files <n>/<m>`」 | TC-002、TC-005、TC-015、TC-016、TC-017、TC-029、TC-030、TC-035 | 承接成立；缺 `--root`（P1-3）、回归计数口径错（P1-7） |
| Task 3 四张自检表 | `spec:57`「表名（`--table`）」；`spec:233`「各输出一行计数，四行都得在」 | TC-003、TC-031 | 成立（F-1 只覆盖自检侧，见 P2-8） |
| Task 4 十二条门与反向夹具 | `spec:35`「十二条门的判据、分母与夹具」；`spec:197`「每条门必须有一个**反向夹具**」 | TC-006～TC-014、TC-022、TC-024、TC-033、TC-034、TC-037、TC-038 | **部分成立**：门 10 在 Task 4 无法转绿（P1-2） |
| Task 5 语义映射与 base 重建 | `spec:34`「语义映射表结构与取数」；`spec:53`「`data/docgen/registry/semantic-map.json`（入库）」 | TC-018、TC-019、TC-020、TC-026 | **部分成立**：入口两套（P1-4）、重建缺 rule 侧（P1-9） |
| Task 6 台账必填项与拒签路径 | `spec:36`「`gate-record` 新增必填项与拒签路径」 | TC-021、TC-028 | **部分成立**：打红历史台账（P1-1）、字段与落点无依据（P1-10） |
| Task 7 收口 | `spec:236`「`npm run check` 末行 `check 全部通过`；`npm run typecheck` 无输出」 | TC-025、TC-027、TC-030 | **部分成立**：受 P1-1 阻断，验收式错位（P2-1） |

**A-n / F-n 覆盖核对（spec §9 / §8 每条至少一个 Task）**

- A-1→Task 1；A-2→Task 2；A-3→Task 3；A-4→Task 4；A-5→Task 2 + Task 4 + Task 7；A-6→Task 5；A-7→Task 7；A-8→Task 6。八条全覆盖。
- F-1→Task 3（仅自检表侧）；F-2→Task 2（未写「报缺哪份」）；F-3→Task 4；F-4→Task 2 + Task 4；F-5→Task 5；F-6→Task 5；F-7→Task 6；F-8→Task 1 + Task 4；**F-9→无 Task（P1-8）**。

**命令存在性核对（spec:230-237 / plan:170-178 的每条命令）**

- 已存在，可跑：`npm run check`（`package.json:6`）、`npm run typecheck`（`package.json:8`）、`npm run index:check`（`package.json:17`）、`npm run agents:baseline:update`（`package.json:34`）、`npm run attribution:write`（`package.json:15`）、`npm run coverage:matrix`（`package.json:16`）、`npm run gate:record`（`package.json:24`）、`node src/docgen/builders/cli.ts generate --kind agent --force`（`src/docgen/builders/cli.ts:502`「'--force': BOOL」）、`scripts/common/checks/check-expressiveness.mjs`、`scripts/common/tools/coverage-matrix.mjs`、`scripts/common/tools/attribution.mjs`、`scripts/dev-workflow/checks/check-gate-record.mjs`。
- 待建（plan 以 `Add:` 标明，testcase 以「待新建」标明）：`scripts/common/tools/operator-audit.mjs`、`sentence-audit.mjs`、`system-selfcheck.mjs`、`semantic-map.mjs`、`scripts/common/checks/check-operator-system.mjs`。
  - 查无记录：范围 `scripts/common/tools`，方式 Glob `scripts/common/tools/*.mjs`，结果 0 命中上述四个文件（`operator-audit.mjs` / `sentence-audit.mjs` / `system-selfcheck.mjs` / `semantic-map.mjs` 均不在返回列表中）。
  - 查无记录：范围 `scripts/common/checks`，方式 Glob `scripts/common/checks/*.mjs`，结果 0 命中 `check-operator-system.mjs`。
- 不存在的：`grep` 形态命令（P2-5）。

## 表二　问题清单

| 级别 | 问题 | 证据（文件:行 + 原文子串） | 建议修法 |
|---|---|---|---|
| P0-1 | Task 0 的删除面与目标不自洽：只删 `sections.boundary` 与「boundary 树分支」后，`boundary()` 处理器仍走默认回落，输出 `## 边界` + `DEFAULT_BOUNDARY`（即 PRD P-1 那句三条禁令），产物不会「少一段」；且现有测试断言该段正文恒为 `DEFAULT_BOUNDARY`，Task 0 未列入 Files | `src/docgen/models/agents/render/sections.ts:666`「return ['## 边界', body, '']」；`src/docgen/builders/agents/components/patternRegistry.ts:24`「export const DEFAULT_BOUNDARY = '你是只读评审角色：不得创建、修改、删除任何文件；不裁决他人分歧；无中断评审的权力。';」；`src/docgen/models/agents/test/boundary-source.test.ts:89`「assert.equal(bodyText(headingSection(cardSections(m.seat.id), '边界')), DEFAULT_BOUNDARY, m.seat.id)」；`plan:34-38` Files 只列 `operators.ts` / `sections.ts` / 9 份 jsons / `_shared.json` / `operators-*.test.ts` | Files 补齐三处：删 `sections.ts:654-667` 整个 `boundary()` 处理器与其注册位、删/改 `patternRegistry.ts:24` `DEFAULT_BOUNDARY` 与同文件 `boundaryBySeat` 回落、改 `boundary-source.test.ts:50-96` 三条与「边界」节相关的断言；Step 3 的比对口径改为「9 份产物哈希变化且不再含该句」 |
| P1-1 | Task 6 给 `check-gate-record` 加必填项会同时打红全部历史台账：仓内现有 13 份 `gate-record.md` 覆盖所有任务目录，`check-all` 要求首行 `bad 0`；plan 只 Modify 1 份，Task 7 Step 3「`npm run check` 末行 `check 全部通过`」不可达 | `scripts/check-all.mjs:640`「[gate-record] 退出 0 但首行不是「tasks N rows R bad 0」：${gateFirst}」；`scripts/dev-workflow/checks/check-gate-record.mjs:322`「console.log(`tasks ${d.tasks} rows ${d.rows} bad ${bad}`)」；`plan:125`「- Modify: `docs/devworkflows/20261202082906-task8-section-migration/gate-record.md`」；Glob `docs/devworkflows/**/gate-record.md` 返回 13 份（含 `20261105144045-devworkflow-signoff-dir` 等） | 二选一并写进 plan：①把新必填项限定为「新增任务目录」并对历史账设 grandfather 条件（需在 Task 6 明确判据）；②批量补齐 13 份台账字段作为 Task 6 独立子批（一批一提交） |
| P1-2 | 门 10 的依赖倒挂：Task 4（Consumes: Task 3）要求「十二条门各写反向夹具」并「逐门转绿」，但门 10 的数据源 `semantic-map.json` 与工具都在 Task 5（Consumes: Task 4）；Task 5 Step 4 才写「门 10 绿」，与 Task 4 Step 3 冲突；缺文件时门 10 按 spec 必红，Task 4 出口不成立 | `plan:98`「十二条门各写一个反向夹具，测试名形如 `门名：<场景> → 红`；首轮应 12 红」；`plan:100`「修到位后逐门转绿」；`plan:106`「Consumes: Task 4」；`plan:116`「三类行各一，`beforeRef` 可解析；门 10 绿」；`spec:192`「`beforeRef` 缺失或解析失败即红」 | 把门 10 的「转绿」出口移到 Task 5；Task 4 只要求「12 条反向夹具齐 + 门 1～9/11/12 转绿」，并在 Task 4 Step 3 注明门 10 暂挂红 |
| P1-3 | 负例夹具所需的 `--root` 参数在 plan 与 spec 都未定义：testcase 的负例一律用 `--root tmp/...`，按 plan 的接口（只有 `--group` / `--primitive` / `--search` / `--check`）实现后，这些用例无法执行 | `plan:57`「`--group` / `--primitive` / `--search` 查询」；`spec:230-231` 命令均无 `--root`；`testcase:143`「`node scripts/common/tools/operator-audit.mjs --root tmp/neg-empty`」；`testcase:150`「`node scripts/common/tools/sentence-audit.mjs --root tmp/neg-missing`」；`scripts/common/checks/check-expressiveness.mjs:137-138`「const ri = argv.indexOf('--root')」 | 在 Task 1 / 2 / 3 / 5 的 Step 里显式加 `--root <dir>`（默认仓根），并在 spec §3 / §4.2 / §4.3 的取数口径补一句；参照 `check-expressiveness.mjs:137` 的既有形态 |
| P1-4 | `semantic-map` 有两套入口：plan 建独立工具并以其 `--check` 验收，testcase 却用 `system-selfcheck --table semantic-map`；spec 明说 semantic-map 不属自检四表 → 同一判据两条命令、两种输出格式 | `plan:110`「- Add: `scripts/common/tools/semantic-map.mjs`」；`plan:177`「`node scripts/common/tools/semantic-map.mjs --check` 末行 `rows <n>/<n>`」；`spec:64`「`semantic-map.json` 不属自检四表」；`testcase:249`「`node scripts/common/tools/system-selfcheck.mjs --table semantic-map --root tmp/neg-sha`」；`testcase:311`「spec:232 的四表清单**不含** `semantic-map`」 | 定一处：建议保留独立 `semantic-map.mjs`（因它要跑 worktree 重建），把 testcase TC-018 / 019 / 026 的命令改成 `semantic-map.mjs --check`，并在 spec §3.1 增一行「取数入口」；同时 plan V-6 的输出格式写进 spec §9 A-6 |
| P1-5 | `textReason` 两套口径：spec §2.2「新增枚举值、不替换原定义」（三值保留 + 新增）与 §4.1 / §4.1 迁移行「收敛为两值、仅 `formatting-only` 迁移」并存；plan 只承接后者，`no-input` / `no-truth-source` 两值如何处置未写 | `spec:41`「新增枚举值 `'logic-carrier'`，属判据扩展，不替换原定义」；`spec:88`「textReason?: 'noun-only' \| 'logic-carrier'」；`spec:104`「旧值 `'formatting-only'`」一条迁移；`plan:56`「旧值 `'formatting-only'` 按 spec 迁移映射改写」；`src/docgen/models/shared/operators.ts:21`「export type TextReason = 'no-input' \| 'no-truth-source' \| 'formatting-only'」 | 二选一并同步三件：①spec:88 改为四值并写清 `no-input` / `no-truth-source` 的迁移或保留；②或删两值并在 §2.2 明写「本次同时删两值」，plan Task 1 Step 2 补同句 |
| P1-6 | plan「42 条判定算子补 `primitive`」与 spec 的 compose 规则冲突：4 个组合算子 `kind` 也是 `'judge'`，被计入 42；照字面补 `primitive` 会击穿「compose 的 primitive 必须为空」 | `plan:56`「42 条判定算子补 `primitive`」；`src/docgen/models/shared/operators.ts:719`「id, kind: 'judge', domain: 'array', context: 'flow', form: id, args, family: 'both',」（`composeOp` 返回体）；`src/docgen/models/shared/operators.ts:731-738` 四个 `composeOp(...)` 登记；`spec:101`「`primitive` 必须为空」 | plan 改为「42 条 judge 中，`group==='judge'` 的 38 条补 `primitive`；4 条 compose 显式置空并纳入门 12 反向夹具」；或在 Task 1 Step 2 写「先赋 `group` 再按组补 `primitive`」 |
| P1-7 | 回归基线计数口径错：plan / spec 写「`check-expressiveness` 四计数」，实网输出是五个计数（多 `ATTRIBUTION_MISSING`），testcase 也按五个写 → 少核一个键 | `plan:74`「`check-expressiveness` 四计数」；`spec:176`「L3 四计数」；`scripts/common/checks/check-expressiveness.mjs:130-131`「UNMAPPED_STRUCTURE=… OPERATOR_UNJUDGED=… UNATTRIBUTED_SENTENCE=… STALE_ATTRIBUTION=… ATTRIBUTION_MISSING=…」；`testcase:338`「`ok` 行五个计数与改前**逐键相等**」 | plan Task 2 Step 4 与 spec:176 统一改「五计数」并列出五个键名；Task 7 Step 4 的冻结证据同步 |
| P1-8 | F-9 无任何 Task 承接：spec 要求 `logic-by-text > 200` 时按段拆子批、不得降判据，plan 全文无「200」「拆子批」；testcase TC-023 因此没有可执行的 Task 归属 | `spec:224`「规模超预期（`logic-by-text` > 200）」；`testcase:283-288` TC-023 全条；`plan:132-143` Task 7 只写接入与全量，无阈值处置 | Task 2 或 Task 7 补一条：`--check` 输出超 200 时 exit 1 并提示按段拆子批，同时写明「不设句子级豁免」（对齐 `spec:224`） |
| P1-9 | Task 5 的 base 重建只跑一次 `generate --force`，spec 要求 agent 与 rule 两种 kind 各跑一次；base 侧缺 rule 产物会让映射分母少 1 份，`move` / `delete` 计数失真 | `plan:114`「在 worktree 内 `generate --force`」；`spec:168`「`node src/docgen/builders/cli.ts generate --kind agent --force` 与 `--kind rule --force`」；`output/rules/evidence-before-conclusion.md` 为现有唯一 rule 产物（Glob `output/rules/*.md` 返回 1 份） | Step 2 改写为两条命令（`--kind agent --force`、`--kind rule --force`），并补 `git worktree remove` 收尾；失败判「未完成」保留 |
| P1-10 | gate-record 一节的落点与字段都无依据：plan 只说「贴进 gate-record」但 `<任务目录>` 未实例化（执行者会写进上一任务台账）；Task 6 的必填项清单 spec 未定义，其中「内容性质列」在 PRD 里指「判定表首两列」，不是台账列；新增列还会打破工具硬编码的 6 列表头 | `plan:22`「唯一载体是 `docs/devworkflows/<任务目录>/gate-record.md`」；`plan:42`「逐行差异贴进 gate-record」；`plan:142`「全部贴进 gate-record」；`plan:128`「必填项 = 内容性质列、映射批次号、`base..tip`（子批各一行）、申报人、语义签字人、两署名不等」；`spec:36` 仅「新增必填项与拒签路径」；`PRD:88`「判定表首两列固定为「内容性质」「原语类型」」；`scripts/dev-workflow/checks/check-gate-record.mjs:74`「cells[0] === '段' && cells[3] === '申报人'」 | ①plan 顶部写明本任务台账路径（如 `docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`）并把 Task 0/4/7 的证据落点指向它；②先在 spec 补一张「gate-record 必填字段表」（列名 + 列序 + 判据），Task 6 再照表实现；③若确要加列，同步 `check-gate-record.mjs:74` 的 `isHeader` 与 13 份历史账 |
| P1-11 | 风险表两行的「回滚」栏不是回滚，无法执行：门 7 词表行填的是缓解措施，Task 0 未重签行填的是补救动作 | `plan:165`「门 7 词表误伤模板句 \| 首轮误报成片 \| 词表按完整词匹配；误报登记 `waivers.json`」；`plan:166`「Task 0 产物变化未重签 \| `baseline-note` 门红 \| 先写台账说明再跑 check」；对照 `plan:162`「`git revert` Task 2 单提交」为该列的可执行形态 | 两行改填可执行回退：门 7 → 「从 `check-all` 摘除门 7 并 revert Task 4 对应提交」；Task 0 未重签 → 「revert Task 0 单提交并重跑 `npm run agents:baseline:update`」；缓解措施移到「触发信号」或另设「缓解」列 |
| P2-1 | V-7 的期望输出位置写错：`bad` 在首行，末行是 `gate-record ok（…）`；按「末行 `bad 0`」判会恒找不到 | `plan:178`「`node scripts/dev-workflow/checks/check-gate-record.mjs` 末行 `bad 0`」；`scripts/dev-workflow/checks/check-gate-record.mjs:322`「tasks ${d.tasks} rows ${d.rows} bad ${bad}」；`:325`「gate-record ok（tasks ${d.tasks}；R1/R2/R3/R6/R9 + 上限全过）」；`testcase:63`「首行格式」 | 改为「首行 `tasks <n> rows <n> bad 0`」，与 `check-all.mjs:640` 同口径 |
| P2-2 | 编号三套：spec 用 A-1～A-8、plan 用 V-1～V-8（无映射表）、spec 正文又出现不存在的「V-9」 | `spec:220`「由门 11 / V-9 判红」；`spec:230-237` A-1～A-8；`plan:170-178` V-1～V-8（plan 全文无 V-9） | plan 验收表首列直接写 spec 的 `A-n`；spec:220 的 `V-9` 改为 `A-5` |
| P2-3 | 风险「base 重建失败」行的回滚栏填的是状态判定，不是回滚 | `plan:164`「base 重建失败 \| `git worktree` 或 generate 报错 \| 该批判「未完成」，不按空集通过」；`spec:168`「重建失败…该批判「未完成」」 | 该列改名为「处置（回滚 / 判未完成）」，并写明「无回滚，删 worktree 后退回上一批」 |
| P2-4 | Task 1 Step 4 的 `--primitive compare` 期望「9 条」无取数依据：现网 `primitive` 字段不存在，无法预先复算该数字 | `plan:58`「`--primitive compare` 返回 9 条」；查无记录：范围 `src/docgen/models/shared/operators.ts`，方式 Grep 模式 `primitive`，结果 0 命中 | 改为「`--primitive compare` 返回数 = 元数据中 primitive=compare 的登记数（不写死）」，与 `testcase:124`「不得硬编码」一致 |
| P2-5 | 命令形态与声明环境不符：plan 自述 PowerShell 5，却用 POSIX `grep`；且 `tmp/hashes/` 未建目录即重定向 | `plan:23`「命令在仓库根执行；PowerShell 5 不用 `&&`」；`plan:41`「`grep boundaryText src scripts data` 必须 0 命中」；`plan:72`「`grep -n "\.parts" src scripts`」；`plan:40` 直接 `> tmp/hashes/task0r-before.txt` | 改用 `Select-String -Path src,scripts,data -Pattern boundaryText`；Step 1 前置 `New-Item -ItemType Directory -Force tmp/hashes` |
| P2-6 | Task 0 没有任何 testcase 用例覆盖，其验收只靠 plan 内的哈希比对 | `plan:42`「`Compare-Object` 非空（9 份少一段）」；testcase §3 覆盖账（`testcase:74-111`）无 Task 0 / 回滚条目 | testcase 补一条 TC-039（断言 9 份产物不再含 `你是只读评审角色` 且哈希变化），或 plan 明注「Task 0 由 Step 3 自证，不设 TC」 |
| P2-7 | spec §7 的批次状态（X0～X5）与 plan 的 Task 0～7 无映射，状态出口无法核 | `spec:203-210` 状态表（`X0 产出两份扫描 + 四张自检` … `X5 映射齐、审计签字`）；`PRD:187-192` X0～X5 批次；plan 全文无 `X0`～`X5` | plan 每个 Task 标题后加「对应 spec §7 状态 / PRD §6 批次」一列 |
| P2-8 | F-1 / F-2 承接不全：扫描器侧未写「枚举 0 条即 exit 1」，也未写「报缺哪份文件」 | `plan:57`「`total !== scanned` 即 exit 1」（无 0 条判据）；`plan:73`「`files` 与磁盘对账」（无 exit 1 / 报文件名）；`spec:216`「扫描枚举到 0 条 \| exit 1，报「判据失能」」；`spec:217`「报缺哪份」 | Task 1 / Task 2 的 Step 3 各补一句「扫 0 即 exit 1」「份数不等时报出缺失文件名并 exit 1」 |

## 未列入问题清单的核对结论（成立项）

- 过程标准三项均成立：一批一提交（`plan:4`「一批一提交；Task 0 会改产物（回滚 `boundaryText`），必须单独提交并重签基线」、`plan:18`「一批一提交；Task 0 的产物变化不得与其它批混提交」）；基线说明载体已指明（`plan:22`「基线变更说明的唯一载体是 `docs/devworkflows/<任务目录>/gate-record.md`」）；Task 0 单列为一节（`plan:29`「## Task 0: 回滚 `boundaryText`（PRD Q1）」）。
- 依赖顺序四条理由均写明（`plan:153-156`，含「Task 2 必须早于 Task 4：门 6 / 门 11 的分母依赖算子级归属」）。Task 5 / Task 6 的先后与「`base..tip` 与映射批次号同源」自洽。
- 口径一致项：门 11 分子（`plan:99`「门 11 分子含 `unattributed`」 ↔ `spec:192`「`unattributed + logic-by-text = 0`」）；产物份数（`plan:142`「files 19/19」 ↔ `output/agents/*.md` 18 份 + `output/rules/*.md` 1 份）；算子总数（`plan:172`「operators 65/65」 ↔ `src/docgen/models/shared/test/operators-demo.test.ts:16`「assert.equal(Object.keys(OPERATORS).length, 65)」，另 `operators-orthogonality.test.ts:16`、`operators-registry.test.ts:13` 同值）；Task 0 的 9 席清单与磁盘一致（`plan:36` 9 个目录 ↔ Grep `^    "boundary": \{` 在 `data/docgen/models/agents/jsons/**/index.json` 恰 9 命中）。
- 待执行者复算项：`npm run check` 末行是否 `check 全部通过`（`scripts/check-all.mjs:786`「console.log('check 全部通过')」）；`--primitive compare` 的实际条数；13 份台账在新增字段后的 `bad` 计数。

## P2 处置结论（逐条）

| # | 处置 | 说明 |
|---|---|---|
| P2-1 | 接受并记录 | 结算口径直接可用工具既有事实改一字（末行→首行），成本极低，且与 `check-all.mjs:640` 的判定同源，属必改 |
| P2-2 | 接受并记录 | 编号不改会让承接核对每次都要人工对齐；`V-9` 属幻影引用，须改 |
| P2-3 | 接受并记录 | 建议把列名改为「处置」而非新增列，避免与既有 6 列台账表冲突 |
| P2-4 | 接受并记录 | 仅接受「不得写死条数」部分；见下条拒绝项 |
| P2-4（后半：`operators 65/65`、`files 19/19` 写死） | 拒绝并说明 | plan 写的是**期望观察值**而非实现常量，`plan:172` 与 `plan:142` 都是验收时的比对串；`testcase:124` 禁止的是「实现里写死 65」，两者不冲突。不要求改写，仅建议在 V-1 后加注「观察值，须由扫描器给出分母」 |
| P2-5 | 接受并记录 | 命令形态属可执行性缺陷，`grep` 在 PowerShell 5 无原生实现；建议整批替换为 `Select-String` |
| P2-6 | 接受并记录 | 同意补一条 TC 或显式声明不设 TC；倾向后者以控制 testcase 体量（Task 0 的哈希比对已是机械判据） |
| P2-7 | 接受并记录 | 加一列即可，不动正文；建议与 P2-2 的编号列合并为「spec 锚（A-n / 状态 / 批次）」一列 |
| P2-8 | 接受并记录 | spec §8 已有明文，plan 补句属低成本防漏，不改变任何结构 |

---

## 复审（第 2 轮）

打回（未修 2 条：P0-1、P1-4；新发现 P1 2 条、P2 6 条）

> 复审范围：仓库 `d:\Seed\retro-skills` 当前检出版本（2026-12-02）的 plan / spec / testcase 三件更新稿。
> 复审目标：判定第 1 轮 P0-1、P1-1～P1-11 是否已修，并列出残余与新发现。
> 复审方式（只读）：Read / Glob / Grep；**未执行任何 npm / node / git 命令**；含「应复算」的项标为交执行者。
> 写作作用域：只在本文追加本节，未改 plan / spec / testcase。

### 一　逐条复核

| 编号 | 判定 | 证据（文件:行 + 原文子串） |
|---|---|---|
| P0-1 | **未修** | 三处已补：`plan:36`「删 `boundary()` 整个处理器与注册位，不只是树分支」；`plan:37`「删 `DEFAULT_BOUNDARY` 与 `boundaryBySeat` 的回落引用」；`plan:38`「`boundary-source.test.ts`（删/改与「边界」段相关的三条断言）」；`plan:45`「9 份产物**不再含**「你是只读评审角色」」。**仍漏两处**：`src/docgen/models/agents/test/c5-matrix.test.ts:125`「assert.ok(SECTIONS.boundary(Md, shared, hd).length > 0, 'default 席必须保留「边界」段')」（删处理器后该方法不存在 → 该行必抛错）；`src/execution-matrix/check-agent.ts:160`「const readOnlyForm = exactlyOne('权限') && exactlyOne('边界')」与 `:167`「if (readOnlyForm === writeForm) findings.push({ code: 'A6' })」——只读席删「边界」段后 A6 必红，经 `scripts/check-all.mjs:317`「failed = true」使 `npm run check` 不通过，`plan:46` 的「末行 `check 全部通过`」不可达。`plan:34-41` Files 未列这两份文件 |
| P1-1 | 已修 | `plan:132`「**只对新增任务目录生效**，历史 13 份按时间戳 grandfather；不改六列表头」；`spec:210`「新必填项只对**新增任务目录**生效；历史 13 份台账不追溯（grandfather），由 `check-gate-record` 按目录时间戳区分」；`plan:23`「新增必填项只对新增任务目录生效（历史 13 份台账不追溯）」。残余见新发现 N3（截止时间戳未写死） |
| P1-2 | 已修 | `plan:104`「**门 10 在 Task 4 阶段保持红**（数据源在 Task 5）」；`plan:120`「**Step 4 门 10 转绿**」；`plan:159`「门 10 的转绿在 Task 5（数据源与工具都在那里），Task 4 只要求 12 条夹具齐、其余 11 门转绿」 |
| P1-3 | 已修 | `plan:60`「支持 `--root <dir>`（默认仓根）」；`plan:76`「支持 `--root`」；`plan:90`「支持 `--root`」；`plan:189`「四个脚本（`operator-audit` / `sentence-audit` / `system-selfcheck` / `semantic-map`）都必须支持 `--root`」 |
| P1-4 | **未修** | spec 侧已收敛：`spec:64`「唯一取数入口是 `node scripts/common/tools/semantic-map.mjs --check`（末行 `rows <n>/<n>`），不设第二个入口」；`plan:120` 同口径。**testcase 未改**：`testcase:249`「`node scripts/common/tools/system-selfcheck.mjs --table semantic-map --root tmp/neg-sha`」；`testcase:256`「跑 `system-selfcheck.mjs --table semantic-map --root tmp/neg-move`」；`testcase:309`「`node scripts/common/tools/system-selfcheck.mjs --table semantic-map`」；`testcase:311`「本表名须由实现在 §3.1 或 §9 补写后再固化（残留 R-4）」——与 `spec:64` 直接冲突，两套入口仍在 |
| P1-5 | 已修 | `spec:88`「textReason?: 'no-input' \| 'no-truth-source' \| 'noun-only' \| 'logic-carrier'」；`spec:104`「枚举四值」；`plan:59`「`textReason` 按 spec 四值口径填（旧值 `'formatting-only'` 迁移）」——`spec:41`「新增枚举值…不替换原定义」与四值不再互斥。残余见新发现 N8 |
| P1-6 | 已修 | `plan:59`「**38 条 `group==='judge'` 补 `primitive`**，4 条 `group==='compose'` 的 `primitive` 显式置空」；与 `spec:101`「`primitive` 必须为空」一致。残余见新发现 N6 |
| P1-7 | 已修 | `plan:78`「`check-expressiveness` 的**五个**计数（`UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `ATTRIBUTION_MISSING`）」；`spec:177` 同五键；`plan:146`「五计数逐键相等」。残余见新发现 N1（testcase 侧仍「四计数」） |
| P1-8 | 已修 | `plan:77`「**Step 4 阈值处置**：`--check` 时若 `logic-by-text > 200`，exit 1 并提示「按段拆子批，不得降判据」（对应 spec F-9）」；`plan:76`「扫 0 句 exit 1」另补 F-1 侧 |
| P1-9 | 已修 | `plan:118`「worktree 内跑 **两条** 命令 `generate --kind agent --force` 与 `generate --kind rule --force`；结束 `git worktree remove`；任一失败判「未完成」」 |
| P1-10 | 已修 | `plan:5`「**台账落点**：`docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`（本任务专用；不写进上一任务的台账）」；`spec:200`「## 6.2 gate-record 必备项（写在正文，不改六列表头）」+ `spec:202-208` 五项判据；`plan:132`「按 spec §6.2 的五个必备项校验」。「内容性质列」已删。残余见新发现 N2、N7 |
| P1-11 | 已修 | `plan:165`「\| 风险 \| 触发信号 \| 处置（回滚 / 判未完成） \|」；`plan:169`「无回滚：删 worktree，该批判「未完成」，退回上一批」；`plan:170`「从 `check-all` 摘除门 7 并 `git revert` Task 4 对应提交」；`plan:171`「`git revert` Task 0 单提交，重跑 `npm run agents:baseline:update` 后重做」 |

小结：11 条 P1 中 10 条已修；P0-1 与 P1-4 未修，共 2 条未修。

### 二　新发现问题

| 级别 | 问题 | 证据（文件:行 + 原文子串） | 建议修法 |
|---|---|---|---|
| N1（P1） | testcase 的依据锚整体失效：A-1～A-8、门 1～12、F-1～F-9、状态表四组锚点全部指向旧版 spec 行号；覆盖账里仍写「L3 四计数」，与 TC-030 的「五个计数」自相矛盾；残留 R-1 / R-4 已被 spec 本轮改掉 | `testcase:76`「\| A-1（spec:230） \| 算子扫描自证 \| TC-001 \|」，而 `spec:230` 现为「\| F-2 \| 产物文件数 ≠ 磁盘份数 \|」，A-1 在 `spec:243`；`testcase:84`「门 1 `PRIMITIVE_ENTRY`（spec:182）」vs `spec:183` 才是门 1；`testcase:102`「F-1（spec:216）」vs `spec:229` 才是 F-1；`testcase:111`「状态与转移（spec:203-210）」vs `spec:216-223`；`testcase:101`「L3 四计数」vs `testcase:338`「五个计数与改前**逐键相等**」；`testcase:311` 仍要求「由实现在 §3.1 或 §9 补写后再固化（残留 R-4）」，而 `spec:64` 已写明唯一入口 | 用名称锚替换行号锚（`A-1` / `门 1` / `F-1`），或按当前 spec 重取行号；覆盖账「四计数」改「五计数」并删已闭环的 R-1 / R-4 |
| N2（P1） | 本任务台账的载体不存在，且 plan 无创建步骤：`plan:5` 已把落点写死，Task 0 Step 3 就要求「差异逐行贴进台账」，但 Task 6 Files 标的是 `Modify`；`check-gate-record` 对「任务目录缺 gate-record.md」是 fail-closed 判红 | `plan:45`「差异逐行贴进台账」；`plan:129`「- Modify: `docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`」；查无记录：范围 `docs/devworkflows`，方式 Glob `docs/devworkflows/2026120209*/**`，结果 0 命中（目录与文件均不存在）；`scripts/dev-workflow/checks/check-gate-record.mjs:9`「`tasks 0` 与「任务目录缺 gate-record.md」都 fail-closed 判红」 | Task 0 前加一步「用 `skills/dev-workflow/references/gate-record-template.md` 建目录与台账」，Task 6 Files 的 `Modify` 改 `Add`（或拆成 Add + 后续 Modify） |
| N3（P2） | P1-1 的 grandfather 判据缺截止值：只说「按时间戳」「历史 13 份」，没有可机械比的阈值 | `plan:132`「历史 13 份按时间戳 grandfather」；`spec:210`「由 `check-gate-record` 按目录时间戳区分」 | 写死阈值：`目录时间戳 < 20261202093627` 不追溯（其余全量校验） |
| N4（P2） | spec 仍有幻影编号 `V-9`；plan 验收表已改用 `A-1`～`A-8` | `spec:232`「由门 11 / V-9 判红（不适用「全 text」豁免）」；`plan:177-184` 验收表首列为 `A-1`～`A-8`，无 `V-9` | `spec:232` 的 `V-9` 改 `A-5` |
| N5（P2） | spec 侧仍留 POSIX `grep`，与 plan 已统一的 `Select-String` 口径不一 | `spec:268`「`grep parts` 逐一核」；`plan:24`「检索用 `Select-String`」；`plan:75`「`Select-String -Path src,scripts -Pattern '\.parts'`」 | `spec:268` 改 `Select-String -Path src,scripts -Pattern '\.parts'` |
| N6（P2） | spec 两处仍写「42 个判定算子」赋 `primitive`，与 plan 的「38 补值 + 4 置空」不是一套数 | `spec:271`「42 个判定算子逐个归位」；`spec:282`「现有 42 个判定算子可在 X0 内完成 `primitive` 赋值」；`plan:59`「38 条…4 条…置空」 | 建议改为「38 条补值、4 条 compose 置空（合计 42）」，避免执行者按 42 全补 |
| N7（P2） | spec §6.2 的「语义签字人」与既有六列表头列名不一致，易被实现成第 7 列（会打破 `isHeader`） | `spec:207`「申报人 / 语义签字人」；`scripts/dev-workflow/checks/check-gate-record.mjs:74`「cells[0] === '段' && cells[3] === '申报人'」；`testcase:271`「表头六列，首格 `段`、第 4 格 `申报人`」 | 在 §6.2 写明「语义签字人 = 既有第 5 列『签字人』，不新增列」 |
| N8（P2） | 迁移映射的指代错位：写「按上一行迁移」，上一行只有逻辑侧规则，名词侧规则在下一行 | `spec:104`「旧值 `'formatting-only'` 按上一行迁移」；`spec:103` 为 `carries==='logic'` 行；`spec:105` 为 `carries==='noun'` 行 | 改为「名词类 → `'noun-only'`，逻辑类 → `'logic-carrier'`（见本表下两行）」，去掉相对指代 |

### 三　P2 处置结论

| # | 处置 | 说明 |
|---|---|---|
| N3 | 接受并记录 | 无阈值的 grandfather 会在实现时变成「全量豁免」或「全量追溯」二选一，必须写死一个目录时间戳 |
| N4 | 接受并记录 | `V-9` 无定义，读者无法解析；改一个词即可，且 plan 已统一到 A-n |
| N5 | 接受并记录 | 与 `plan:24` 的命令口径冲突，执行者按 spec 抄会拿到 POSIX 命令；建议同批改 |
| N6 | 拒绝并说明 | 「42 = `kind==='judge'` 全量」是既有事实（`src/docgen/models/shared/operators.ts:719` 的 `composeOp` 返回 `kind: 'judge'`），而 `spec:271` / `spec:282` 讲的是工作量口径（「逐个归位」「完成赋值」），并非「42 条都必须非空」；`spec:101`（compose 置空）已把唯一硬判据钉死，plan:59 也已写清 38+4。故不改 spec 措辞，仅建议在 `spec:271` 后加半句「（含 4 条置空）」以免误读 |
| N7 | 接受并记录 | 六列是工具硬约束（`check-gate-record.mjs:74`），列名不一致会诱发结构性改动；补一句映射最省 |
| N8 | 接受并记录 | 「上一行」在表格里指向不稳定（本轮已因插行错位一次），改绝对措辞可避免二次漂移 |

### 四　复审结论依据

- 打回的唯一硬依据是未修项 P0-1：`plan:36-38` 已改的三处不足以让 `plan:46` 的「`npm run check` 末行 `check 全部通过`」成立，因为 `c5-matrix.test.ts:125` 会在删处理器后直接抛错，`check-agent.ts:160/167` 的 A6 会对 9 张只读卡判红并经 `check-all.mjs:317` 置 `failed = true`。
- P1-4 未修的依据是 `spec:64` 与 `testcase:249/256/309` 对同一判据给了两条命令，验收仍不可机械判。
- 其余已修项的证据均落在同一文件原文，未见「改了 plan 未改 spec / 改了 spec 未改 testcase」以外的反例；三件之间残余的不一致已列入 N1、N4～N8。

---

## 终审（第 3 轮）

通过（P0 未闭合 0 条 / P1 未闭合 0 条；未闭合项 6 条，全部为 P2）

> 终审范围：仓库 `d:\Seed\retro-skills` 当前检出版本（2026-12-02）的 plan / spec / testcase 第三版。
> 终审目标：判定上一轮未修项 P0-1、P1-4 与 N1、N2 是否闭合，N3～N8 是否按处置结论改到位，并给出可交付结论。
> 终审方式（只读）：Read / Glob / Grep；**未执行任何 npm / node / git 命令**；含统计的结论均标取数方式。
> 写作作用域：只在本文追加本节，未改 plan / spec / testcase。

### 一　逐条复核

| 编号 | 判定 | 证据（文件:行 + 原文子串） |
|---|---|---|
| P0-1 | 已闭合 | Files 已补两处：`plan:39`「`src/docgen/models/agents/test/c5-matrix.test.ts`（`SECTIONS.boundary` 断言随处理器一起删）」；`plan:40`「`src/execution-matrix/check-agent.ts`（只读形态判定改为只认「权限」，不再要求「边界」，否则 A6 必红）」。比对口径上一轮已改：`plan:48`「`Compare-Object` 非空，且 9 份产物**不再含**「你是只读评审角色」」。被指的两处实现点正是待改项：`src/docgen/models/agents/test/c5-matrix.test.ts:125`「assert.ok(SECTIONS.boundary(Md, shared, hd).length > 0, 'default 席必须保留「边界」段')」；`src/execution-matrix/check-agent.ts:160-162`「const readOnlyForm = exactlyOne('权限') && exactlyOne('边界')」（含 `bodyNonEmpty('边界')`，即 plan 所指待删项）。残余表述风险见 N9 |
| P1-4 | 已闭合 | testcase 已收敛到唯一入口：`testcase:30`「语义映射唯一入口 \| `node scripts/common/tools/semantic-map.mjs --check`，末行 `rows <n>/<n>`……故 `system-selfcheck.mjs --table semantic-map` 不是合法入口（spec §3.1）」；三处用例命令已改：`testcase:256`「`node scripts/common/tools/semantic-map.mjs --check --root tmp/neg-sha`」、`testcase:263`「`node scripts/common/tools/semantic-map.mjs --check --root tmp/neg-move`」、`testcase:316`「`node scripts/common/tools/semantic-map.mjs --check`」；并新增反向守门 `testcase:318`「改用 `system-selfcheck.mjs --table semantic-map` 才能过 → 红（spec §3.1「不设第二个入口」）」；与 `spec:64`「唯一取数入口是 `node scripts/common/tools/semantic-map.mjs --check`（末行 `rows <n>/<n>`），不设第二个入口」一致 |
| N1 | 已闭合 | 锚点改名称锚：`testcase:81`「\| spec §9 A-1 \| 算子扫描自证 \| TC-001 \|」、`testcase:89`「\| spec §6 门 1 `PRIMITIVE_ENTRY` \|」、`testcase:109`「\| spec §8 F-1 \| 扫 0 即失能 \|」；五计数已统一：`testcase:107`「**五个计数**（`UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` / `ATTRIBUTION_MISSING`）」；残留已删：`testcase:430`「四条均删除，不再列」；编号连续：`testcase:450`「用例编号 001～039 连续不跳号」 |
| N2 | 已闭合 | `plan:45`「**Step 0 建台账**：按 `skills/dev-workflow/references/gate-record-template.md` 建 `docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`（目录不存在时一并创建）」；`plan:132`「Add（首建后只追加）: `docs/devworkflows/20261202093627-primitive-operator-system/gate-record.md`」；模板文件存在：Glob `skills/dev-workflow/references/gate-record-template.md` 命中 1 份 |
| N3 | 已闭合 | `plan:135`「**只对新增任务目录生效**：目录时间戳 `< 20261202093627` 的历史 13 份一律不追溯，`>=` 该值的新目录全量校验」——阈值已可机械比；`spec:210` 仍为通用表述，实现以 plan 阈值为准 |
| N4 | **未闭合** | `spec:232` 未改：「由门 11 / V-9 判红（不适用「全 text」豁免）」；且该句被复制到 `testcase:420`「spec §8 F-4 同步为「由门 11 / V-9 判红」」。plan 验收表现只用 `A-1`～`A-8`（`plan:180-187`），全文无 `V-9` |
| N5 | **未闭合** | `spec:268` 未改：「全体改签名；`grep parts` 逐一核；回归 L3 与 matrix」；与 `plan:24`「检索用 `Select-String`」、`plan:78`「`Select-String -Path src,scripts -Pattern '\.parts'`」口径不一 |
| N6 | 已闭合 | 按上轮拒绝项只需补半句，已补两处：`spec:271`「42 个判定算子逐个归位（38 补值 + 4 条 compose 置空）」；`spec:282`「现有 42 个判定算子可在 X0 内完成 `primitive` 处理（38 补值 + 4 置空）」 |
| N7 | **未闭合** | `spec:207` 未改：「\| 申报人 / 语义签字人 \| 两人不同名，且都在册 \|」——仍无「语义签字人 = 既有第 5 列『签字人』」的映射句；`spec:200` 标题「（写在正文，不改六列表头）」与 `scripts/dev-workflow/checks/check-gate-record.mjs:74`「cells[0] === '段' && cells[3] === '申报人'」的硬约束之间仍缺这一句 |
| N8 | **未闭合** | `spec:104` 未改：「旧值 `'formatting-only'` 按上一行迁移」——上一行 `spec:103` 只有逻辑侧规则，名词侧规则在下一行 `spec:105` |

### 二　仍未闭合项

| 级别 | 问题 | 证据 | 建议修法 |
|---|---|---|---|
| P2（N4） | 幻影编号 `V-9` 仍在，并被 testcase 当证据复制 | `spec:232`「由门 11 / V-9 判红」；`testcase:420`「spec §8 F-4 同步为「由门 11 / V-9 判红」」；`plan:180-187` 只有 `A-1`～`A-8` | 两处同批把 `V-9` 改 `A-5` |
| P2（N5） | spec 侧检索命令仍是 POSIX `grep` | `spec:268`「`grep parts` 逐一核」；`plan:24`「检索用 `Select-String`」 | 改 `Select-String -Path src,scripts -Pattern '\.parts'` |
| P2（N7） | 「语义签字人」与六列表头列名不对应，易被实现成第 7 列 | `spec:207`「申报人 / 语义签字人」；`scripts/dev-workflow/checks/check-gate-record.mjs:74`「cells[3] === '申报人'」 | §6.2 补一句「语义签字人 = 既有第 5 列『签字人』，不新增列」 |
| P2（N8） | 迁移映射用相对指代「上一行」，指向的规则只覆盖逻辑侧 | `spec:104`「按上一行迁移」；`spec:103` 为 `carries==='logic'` 行；`spec:105` 为 `carries==='noun'` 行 | 改为「名词类 → `'noun-only'`；逻辑类 → `'logic-carrier'`」 |
| P2（N9，新） | Task 0 的 A6 改法表述过宽：只写「只认「权限」」，未写明保留「无禁止事项 / 越界处置」的互斥条件；照字面删会打绿既有反例 | `plan:40`「只读形态判定改为只认「权限」，不再要求「边界」」；`src/execution-matrix/check-agent.ts:161`「&& atHeading('禁止事项').length === 0 && atHeading('越界处置').length === 0」；`src/execution-matrix/test/check-agent.test.ts:277-279`「A6 反例：只读卡出现 ## 禁止事项 → 红」。该风险会在 Task 0 Step 4 暴露（`scripts/check-all.mjs:178`「'--test', '--test-reporter=tap'」），故不阻断 | plan:40 补半句「保留『无禁止事项 / 越界处置』互斥」 |
| P2（N10，新） | plan 的 testcase 条数过期：仍写 38 条，三版 testcase 为 39 条 | `plan:14`「（38 条）」；`plan:191`「testcase 38 条（TC-001～TC-038）」；`testcase:406`「### TC-039 gate-record 台账四项必备项缺项即红」；`testcase:450`「用例编号 001～039 连续不跳号」 | 两处改 39 条 / `TC-001～TC-039` |

### 三　P2 处置结论

| # | 处置 | 说明 |
|---|---|---|
| N4 | 接受并记录 | 不阻断实现（plan 与 testcase 的用例命令都不用 `V-9`），但两处幻影引用会让后续读者找不到判据落点；建议与 N5 同批一条提交改完 |
| N5 | 接受并记录 | spec 与 plan 命令口径不一致，执行者按 spec 抄会拿到 POSIX 命令；`plan:24` 已把口径钉在 `Select-String`，spec 跟进即可 |
| N7 | 接受并记录 | 六列表头是工具硬约束，列名不对应属「实现可能越界加列」的隐患；不改也不影响执行（plan:132 已写「不改六列表头」） |
| N8 | 接受并记录 | 相对指代已在本轮插行中错过一次（行号整体位移），改绝对措辞可避免二次漂移 |
| N9 | 接受并记录 | 属表述精度问题，且 `npm run check` 内含 `node --test`（`scripts/check-all.mjs:178`），照字面删会在 Task 0 Step 4 立即暴露，不构成交付风险 |
| N10 | 接受并记录 | 纯数字同步，一处两行；不影响承接关系（TC-039 已按门/必备项回指，未依赖 plan 的条数） |

### 四　终审结论依据

- P0 未闭合 0 条：上一轮唯一的 P0（Task 0 删除面不自洽）两处遗漏已进 Files（`plan:39`、`plan:40`），且被指实现点与 plan 描述一一对应。
- P1 未闭合 0 条：P1-4 的 testcase 侧已改为单入口（`testcase:256/263/316`），并加了「第二入口不许通过」的反向守门（`testcase:318`）。
- 6 条未闭合项全部为 P2：4 条是 spec 侧措辞/编号残留（N4、N5、N7、N8），2 条是本轮新增的表述精度与条数同步（N9、N10）；均不改变判据、分母、命令或依赖顺序，故按「P0 或 P1 非 0 即打回」的规则判**通过**，P2 建议随下一批提交一并处理。
- 复算归属声明：本节未跑任何命令；`node --test` 是否包含在 `npm run check` 内，以 `scripts/check-all.mjs:178` 的 spawn 参数为锚（原文子串 `'--test', '--test-reporter=tap'`），`npm run check` 的实际末行仍交执行者复算。
