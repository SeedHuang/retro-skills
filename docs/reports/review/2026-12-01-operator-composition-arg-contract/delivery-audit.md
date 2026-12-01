# 交付审计：算子组合与参数契约通用性（plan 对 spec / testcase 的承接）

> 审计席：`reviewer-audit`（本席，只署本实例名）
> 日期：2026-12-01
> 审计对象（只读，未改动）：
> - plan（主对象）：`docs/superpowers/plans/2026-12-01-operator-composition-arg-contract.md`（下文 `plan:行号`）
> - spec：`docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md`（下文 `spec:行号`）
> - testcase：`docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design-testcase.md`（下文 `testcase:行号`）
> - 上游 PRD（仅用于判「承接是否失真」）：`docs/prd/20261201101500-operator-composition-arg-contract/index.md`（下文 `PRD:行号`）
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，2026-12-01 时点；只核对文档承接与可执行性，不评价技术方案优劣、不做实现裁决。
> 回答目标：这份 plan 能否作为 Task 0～Task 7 的执行依据——spec 的 G / S-xx / B-x / §6.2 边界、testcase 的 44 条 TC，是否都有可执行落点；每个 Task 的 Expected 是否可观察；顺序、回滚、纪律是否自洽。
> 判定口径：P0 = 阻断（承接缺失 / 判据不可观察或不可达 / 顺序倒挂 / 范围夹带）；P1 = 应修（措辞歧义 / 缺依据锚 / 回滚不可行）；P2 = 建议（三态：建议 / 影响 / 状态）。
> 越界声明：本席只写本文件；未改 plan / spec / testcase / PRD / 源码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0，故不产生「越界而未声明」。
> 命令声明：本会话未获得命令通道；**未执行任何命令**。下文所有实证为 `path:line` + 该行原文片段；命令仅为交执行者的复算口径。
> 问题项：正文（§4–§6）非空——P0 8 条 + P1 12 条 + P2 8 条，故按判据 4/5 不写「全过、无问题」。
> 结构修订（Rev.2 格式）：应 `npm run check` 的表格列数报错，已把单元格内的裸 `|` 与全角 `｜` 全部改为「／」「或」或改写为文字描述，**问题编号、等级、结论、依据一律未改**；修订明细见 §10.0。
> 结论指向：**Rev.1 见 §8；Rev.2 见 §10；Rev.3 见 §11；Rev.4 见 §12；Rev.5 见 §13；Rev.6 收尾确认见 §14，结论以 §14 为准。**

## 0 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 承接 | plan 里某个 Task 的文件 / 步骤 / 命令 / Expected，能对上 spec 的某条判据或 testcase 的某个 TC 编号 |
| 落点 | 某条判据在 plan 中被实现或被执行的具体位置（Task + Step + 文件 + 行） |
| 夹带 | plan 里出现、但 spec / PRD 无依据的步骤或改动范围 |
| 判据可观察 | 该步的 Expected 能用退出码、首行格式、计数键或前缀机械判定；不靠人读一遍 |
| 判据不可达 | Expected 写得可观察，但在该时点的前置条件下必然不成立（红不会变绿） |
| 实现前红 | 用例在实现落地之前必须失败；失败本身是「这条判据有判别力」的证据 |
| 判据失能 | 门扫到 0 个对象却报 ok；spec 要求此时必须失败 |
| 空桩 | 测试体内只有注释或空语句块（`() => {}` / `{ /* … */ }`），命令一定通过 |
| 时点 | spec §7.4 规定的「首次可测 / 清零」批次（L1/L2 在 C0，L3 首测 C3、清零 C4） |
| 载体 | 某条判据读取的物理文件；例如基线变更说明的载体是 `gate-record.md`，不是 commit message |
| 倒挂 | 后置条件所依赖的能力被排在更晚的任务里，导致前置任务的 Expected 在当期不可达 |
| 三态（P2） | 每条建议必须写：建议做什么 / 不做的影晌 / 当前状态（未做 / 已记录 / 已放弃） |
| 假绿 | 判据恒为通过，但并非因为被测事实成立（例如归属被写成常量、计数键不存在却报 0） |

## 1 核对项、核对内容、结果、证据

| # | 核对项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 交付物正文：依据多源 | 依据锚计数 ≥ 2 且来自 ≥ 2 个不同文件 | hit（reason：锚来自 plan、spec、testcase、PRD、`exitCodes.ts`、`check-doc-nodes.mjs`、`check-baseline-note.mjs`、`check-all.mjs`、`.gitignore`、`walk.ts`、`args.ts`、`verify/operators.ts`、`sections.ts`、`operators.ts`、`package.json` 共 15 个来源） | 本文件 §2 A3、§4–§6 各「依据」列、§9、§10 |
| 2 | 交付物证据：结论行各带依据锚 | 每条 P0/P1/P2 结论行都有 `文件:行号` + 原文片段 | hit（reason：§4 8 条、§5 12 条、§6 8 条、§10 新增 9 条，每条「依据」列非空且带原文子串） | 本文件 §4、§5、§6、§10 |
| 3 | 交付物正文：术语有中文解释 | 中文解释非空 | hit（reason：§0 共 14 条，解释列全部非空） | 本文件 §0 |
| 4 | 交付物正文：无问题时写「全过、无问题」 | 问题项为空时该行必须存在 | na（reason：正文问题项非空——P0 8 + P1 12，该行不适用） | 本文件 §4、§5 |
| 5 | 交付物附录：无问题时写「全过、无问题」 | 问题项为空时该行必须存在 | na（reason：附录（§6 P2）问题项非空，8 条，该行不适用） | 本文件 §6 |
| 6 | A 节 过程闭环 | A1 终态对账、A2 P0/P1 清零、A3 落点抽查 ≥3、A4 P2 三态齐、A5 数字一致、A6 升级项终裁 | miss（reason：A2 未清零；A5 有两处数字不一致；A6 有 2 项须他人裁） | 本文件 §2 |
| 7 | B 节 逐交付物核对 | 交付物 = plan / spec / testcase / 纪律 逐类一行 | miss（reason：spec 判据 S-02/S-03/S-06 与 L3 时点、testcase 12 条 TC 无落点或落点不可达） | 本文件 §3 |
| 8 | 席卡 1：卡片合规 | 字段覆盖必填、建议解法非空、原文引句非空 | hit（reason：§4–§6 每条含「定位 / 问题 / 依据 / 建议处置」四列，处置列非空） | §4、§5、§6 |
| 9 | 席卡 2：级别匹配 | 冲突证据计数 ≥ 2、触发序列非空 | hit（reason：每条 P0 给 ≥2 处冲突证据（plan 侧 + spec/testcase 侧）；触发序列 = 读四件 → 抽锚核行号 → 映射 S/B/TC → 定级） | §4 各条「依据」；本文件首部 |
| 10 | 席卡 3：答辩合规 | 答辩判定非空、修法落点非空 | hit（reason：§7「不采纳意见」给 3 条判定及理由；§8「打回清单」逐条给「改哪一侧 + 落点 + 复算命令」） | §7、§8 |
| 11 | 席卡 4：计数一致 | 求和 = 卡片数 | hit（reason：Rev.1 为 P0 8 + P1 12 + P2 8 = 28 张卡片，§4 实列 8 行、§5 实列 12 行、§6 实列 8 行；Rev.2 另立 §10，见其自身计数） | §4（8）、§5（12）、§6（8）、§10 |
| 12 | 席卡 5：轮际对账 | 承诺全部在本轮清单 | miss（reason：plan 自承诺「新增错误码必须先登记」（Rev.1 plan:22）在 Rev.1 内即被违反，见 P0-01；Rev.2 已兑现，见 §10） | plan:22（Rev.1）、plan:24（Rev.2）、Rev.2 plan:66-73 |
| 13 | 席卡 6：落点真实 | 抽查锚点行存在 | hit（reason：抽查 9 处全部命中原文，见 §2 A3） | §2 A3 |
| 14 | 席卡 7：证据复算 | 记录输出首行 = 实际输出首行 | na（reason：本席未执行命令，无「记录输出首行」可复算；实证一律改为 `path:line` + 原文片段） | 本文件首部命令声明 |
| 15 | 席卡 8：转录核对 | gate-record 摘句行号 | na（reason：本轮未进入执行轮，`docs/devworkflows/` 下无本任务的 `gate-record.md`；Rev.1 因此判 P0-06，Rev.2 已补该文件落点，见 §10） | plan:417（Rev.1）；plan:507（Rev.2）；`scripts/common/checks/check-baseline-note.mjs:68-78` |
| 16 | 禁止 1：越界后不留声明 | 越界处置动作计数 ≥ 1 且正文无声明行即违反 | hit（reason：越界处置动作计数 = 0，正文首部有越界声明；未出现该禁止情形） | 本文件首部越界声明 |
| 17 | 禁止 2：证据栏缺项 | 证据栏空即违反 | hit（reason：全文各表证据列非空） | 本文件各表 |
| 18 | 禁止 3：代填他人签名 | 所记名称须为本实例名 | hit（reason：全文只署 `reviewer-audit`；spec / testcase / plan 作者一律转述，不代签） | 本文件首部；testcase:3 |
| 19 | 校验：卡片必填字段全在 | 必填字段（核对项/核对内容/结果/证据/A 节/B 节/结论/打回清单）全覆盖 | hit（reason：§1 → 前四字段；§2 → A 节 A1–A6；§3 → B 节四列；§8 → 结论 + 打回清单；§10 → 复审结论） | §1、§2、§3、§8、§10 |
| 20 | 校验：gate-record 行存在 | plan 内定义台账落点与骨架 | miss（Rev.1：plan 全文检索 `gate-record` / `devworkflows` 均 0 命中，见 P0-06）；Rev.2 已补：plan:469、plan:507、plan:25 | plan:417（Rev.1）、plan:421（Rev.1）；plan:469、plan:507、plan:25（Rev.2） |

## 2 A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A1 | 终态对账：plan 自己的四条承诺是否兑现 | 抽查 4 条，锚点与原文一致 | 终态 | miss | 承诺①「新增错误码必须先登记，否则被兜成 exit 2」（Rev.1 plan:22）——Task 0 只登记 9 个码，漏 `UNATTRIBUTED_SENTENCE`，与承诺冲突（P0-01，Rev.2 已清）；承诺②「每批一个提交，不跨批」（Rev.1 plan:18）——各 Task 带独立 Commit，成立；承诺③「不 push、不建远程分支」（Rev.1 plan:26）——成立（但 testcase TC-42 写「C2 分支上跑」，见 P2-03）；承诺④「数据迁移另立 plan」（Rev.1 plan:531-536）——成立 | 适用 | plan:22、plan:18、plan:26、plan:531-536（均 Rev.1） |
| A2 | P0/P1 清零 | P0 = 0 且 P1 = 0 | 终态 | miss | Rev.1：P0 8 条（§4）、P1 12 条（§5）未清；Rev.2：P0 4 条、P1 6 条未清（§10） | 适用 | §4、§5、§10 |
| A3 | 落点抽查 ≥3 | 抽查 ≥3 个仓内锚点，行存在且原文可读 | 终态 | hit | 抽查 9 处：`exitCodes.ts:32`（`'UNKNOWN_LAYOUT', 'BAD_ARG', 'DUAL_SOURCE', 'UNKNOWN_VERSION', 'OP_DUPLICATE'],`）、`check-all.mjs:760`（`runCheck('baseline-note', ...)`）、`:770`（`runCheck('doc-nodes', ...)`）、`check-doc-nodes.mjs:79`（`const KEYS = ['PROSE_VALUE', ...]`）、`verify/operators.ts:7`（`export const COVERED_PATHS: readonly CoveredPath[] = [`）、`:22`（`const SCANNED_RES: readonly RegExp[] = [`）、`args.ts:3-4`（类型枚举含 `'enum'` / `'ref'` / `'args'` / `'op'` / `'fields'` / `'raw'` / `'term'` / `'term[]'` / `'path'`）、`walk.ts:10`（`opRender?: Record<string, (args: Record<string, unknown>, children: string[]) => string>`）、`sections.ts:348`（`const renderObs = (o: Observable): string => (AGENT_OPS[o.op] ? AGENT_OPS[o.op](o, ctx) : '')`）；另抽查 2 处负锚：`data/docs` 不存在、`output/` 被 `.gitignore:33` 忽略 | 适用 | 同左列各行 |
| A4 | P2 三态齐 | 每条 P2 写「建议 / 影响 / 状态」 | 终态 | hit | §6 每条均含三态列 | 适用 | §6 |
| A5 | 数字一致 | plan 内数字与 spec / testcase 逐一核对 | 终态 | miss | 一致项：13 类参数（Rev.1 plan:33、:140 ↔ spec:131-147）、深度 32（Rev.1 plan:147 ↔ spec:471）、19 份产物 = 18+1（Rev.1 plan:20 ↔ spec:364）、`exitCodes.ts:32`、`check-all.mjs:760/770`、`verify/operators.ts:7/:22`、`args.ts:3-4`、`sections.ts:348`、`walk.ts:10`；**不一致项**：①新码 9 个（Rev.1 plan:56、:66-69）vs 10 个（spec:230-243、testcase:40）；②L1「六类特征」（Rev.1 plan:243）vs spec §7.1 表 7 行（spec:279-288，含「段落 / `para`」）；③验收 V-5「有数」（Rev.1 plan:583）vs S-11～S-14 全为「= 0」（spec:360-363）。Rev.2 已修①②③，见 §10 | 适用 | Rev.1 plan:56、:66-69、:243、:583；spec:230-243、spec:279-288、spec:360-363；testcase:40 |
| A6 | 升级项终裁 | 需他人裁定的事项逐条列出 | 终态 | hit | 升 2 项：①spec §6.1 的「9 个新码」（spec:246）与码表 10 行自相矛盾，testcase 已把它记为未决 Q-15，须 spec 作者定稿——本席不裁（Rev.2 已由 spec 作者改为「上表全部新增码」，见 §10.2）；②`output/` 被 `.gitignore` 忽略，而 spec §5.3 / PRD §7 要求「C2 单独提交并重签基线」，产物是否入库、回滚靠什么，属交付流程决策——Rev.2 已按「产物不入库、回滚 = revert 基线提交 + 重跑 generate」定稿，见 §10.2 | 适用 | spec:246；testcase:240；`.gitignore:33`；Rev.1 plan:426、:568；Rev.2 plan:22、:537、:704 |

## 3 B 节 按完成判据逐交付物核对

| 项 | 交付物 | 完成判据核对 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec：S-xx / B-x / §6.2 承接 | 每条 S-xx、B-x、§6.2 边界都在 plan 有落点 | 交付物 | miss | Rev.1：有落点 S-01/S-04/S-05/S-07/S-08/S-09/S-10/S-11/S-12/S-15/S-16/S-17/S-19/S-20/S-21、B-1～B-4、B-6～B-11；缺或半缺 S-02（P1-06）、S-03（P1-07）、S-06（P1-05）、S-13/S-14（P0-05）、B-5/S-18（P0-04）。Rev.2：S-03/S-06/S-13 时点已补，S-02 仍一半为空桩、S-06 断言恒红、S-13 的 origin 被写成常量（见 §10） | 适用 | Rev.1 spec:350-366、spec:252-262、spec:372-375；Rev.2 plan:153-159、:378-395、:653-655 |
| B2 | plan：每个 Task 是否有 spec 依据（防夹带） | 逐 Task 反查依据 | 交付物 | hit | Task 0→§6.1 登记要求（spec:246）；Task 1→§4.3/§4.4/§6.2（spec:112-156）+ §9 计数键（spec:392）；Task 2→§5.1/H-1/H-12（spec:197-204、spec:461、spec:472）；Task 3→§7.1/§7.2（spec:275-300）；Task 4→§4.5/§4.6/§9 夹具（spec:158-193、spec:390）；Task 5→§3.2/§3.5/§5.3（spec:399-405、spec:219）；Task 6→§5.2/§2.1（spec:206-211、spec:58）；Task 7→§7.3（spec:302-332）；Task 8→§1.3 非目标（spec:46）。未见无依据的新增范围 | 适用 | Rev.2 plan:58、:122、:209、:275、:338、:463、:541、:610、:666 |
| B3 | testcase：44 条 TC 的变绿路径 | 每条 TC 都能在 plan 找到使其变绿的步骤 | 交付物 | miss | 44 条已核（按「行首为 TC-两位数字」的检索式命中 51 行，其中 §5 台账 7 行以 TC-xx 起头，故 51−7 = 44）；Rev.1 落点缺失或不可达 12 条：TC-05、TC-13、TC-14 半、TC-16/TC-29、TC-17、TC-23 半、TC-24/TC-25、TC-36/TC-40、TC-42；另 TC-26（P2-06）、TC-43（P2-08）证据链偏弱。Rev.2：TC-05/17/36/40/42/43 已补，TC-13 半、TC-16/TC-29 的新 Expected 不可达（P0-09）、TC-24/TC-25 受 origin 常量影响（P0-10），见 §10 | 适用 | testcase:95-164、testcase:170-182；Rev.0 plan 各 Task Step 1/Step 5；Rev.2 plan:161-166、:289-291、:392-395、:519-527 |
| B4 | plan：判据可观察 | 每步 Expected 用命令输出 / 退出码 / 计数 | 交付物 | miss | Rev.1：多数 Expected 含命令与首行，但 5 个 Task 的「确认失败」给的是不可观察理由句（Rev.1 plan:136、:189、:239、:294、:351），且 6 个 Task 的测试体为空桩（P0-02）。Rev.2：Expected 形态已统一（plan:21、:98、:172、:238、:306、:419、:495、:571、:637），但仍有 13 处空桩与 2 处不可达 Expected（P0-02 / P0-05 / P0-09） | 适用 | Rev.1 plan:79、:136、:189、:239、:258、:294、:350、:368、:396、:452、:469、:502、:520；Rev.2 plan:21、:232、:300、:376、:390、:401-404、:489、:565、:629-631、:655 |
| B5 | plan：顺序与依赖 | 依赖图正确、无「先做后置」 | 交付物 | miss | Rev.1 倒挂 3 处：Task 4 依赖 Task 5 的 `visit`（P0-07）、Task 8 的 L3 清零依赖被移出的 C4（P0-05）、Task 6 重签产物时 `sections.ts` 仍走旧引擎（Task 7 才改适配器）。Rev.2：P0-07 已由合并 Task 4 消除；P0-05 仍存；另新增「Task 5 改 args 键名 → Task 6 才换适配器」的窗口问题（P1-16） | 适用 | Rev.1 plan:552-562、:298、:436、:520；Rev.2 plan:338、:696、:653-655、:582-585 |
| B6 | plan：风险与回滚 | 回滚方式能否真回滚本批 | 交付物 | miss | Rev.1：C2 回滚写「`git revert` 该单个提交，产物与基线一起回退」（Rev.1 plan:568），但提交清单为 `git add … output data/docs`（Rev.1 plan:426）：`output/` 被忽略、`data/docs` 不存在、18 份 `_baseline.json` 未入清单 → 三者都回不去（P1-03）。Rev.2：已改为两条 `git add` + 「revert 基线提交 + 重跑 generate」的口径（plan:531-537、plan:704），本项清零（见 §10） | 适用 | Rev.1 plan:426、:566-573；`.gitignore:33`；Rev.2 plan:531-537、:704 |
| B7 | plan：纪律 | 是否声明「不 push、不建分支、不混批」；是否把数据迁移误当本期范围 | 交付物 | hit | 「不 push、不建远程分支」在 Rev.1 plan:26，Rev.2 改为「允许本地工作分支，不建远程分支、不 push」（plan:29）；「每批一个提交，不跨批」「C2 必须单独提交」在 Rev.1 plan:18、:561，Rev.2 plan:19、:697；Task 9（Rev.2 的 Task 8）明确标注「C4，**不在本 plan 执行范围**」并只给入口/出口判据（plan:666-683），与 PRD 非目标 3（`PRD:196`）一致 | 适用 | Rev.1 plan:18、:26、:531-548、:561；Rev.2 plan:19、:29、:666-683、:697；PRD:196 |

## 4 P0 清单（Rev.1 记 8 条：阻断）

| # | 等级 | 定位（文件 + Task/Step） | 问题 | 依据（原文片段） | 建议处置 |
|---|---|---|---|---|---|
| P0-01 | P0 | plan Task 0 Step 1 / Interfaces（Rev.1 plan:56、plan:63-69） | 新码表只登记 **9** 个，spec §6.1 新增码共 **10** 个，漏 `UNATTRIBUTED_SENTENCE`。该码在 Task 8 被产出，但未进 exit 1 组 → `exitCodeFor` 抛「未知错误码」→ `cli.ts` 兜底 exit 2，L3 门的失败出口与码表「exit 1」冲突 | Rev.1 plan:56（`Produces: 9 个码在 exitCodeFor 下返回 1`）、plan:65-69（`'DEPRECATED_ARG_TYPE', 'BAD_OP_NODE', 'NEG_UNSUPPORTED', 'JUDGE_MISSING',` / `'DEPTH_EXCEEDED', 'UNMAPPED_STRUCTURE', 'OPERATOR_UNJUDGED',` / `'ATTRIBUTION_MISSING', 'STALE_ATTRIBUTION',`）；对照 spec:235（`UNATTRIBUTED_SENTENCE` 行：含义「产物某句无归属」、出口 exit 1、状态「新增」）与 Rev.1 plan:489（`Produces: UNATTRIBUTED_SENTENCE / STALE_ATTRIBUTION / ATTRIBUTION_MISSING`）；testcase:40（`新增码共 10 个`） | 改 plan：Task 0 的 `NEW_CODES` 与 Interfaces 改为 10 个（补 `UNATTRIBUTED_SENTENCE`），并把「9 个」全部改成「10 个」或不写数字；Step 4 的断言要覆盖 10 个码逐个 `exitCodeFor(c) === 1` |
| P0-02 | P0 | plan Task 2 Step 1（Rev.1 plan:183）、Task 3 Step 1（Rev.1 plan:231-233）、Task 4 Step 1（Rev.1 plan:284-288）、Task 5 Step 1（Rev.1 plan:342-345）、Task 6 Step 1（Rev.1 plan:388-390）、Task 7 Step 1（Rev.1 plan:444-446）、Task 8 Step 1（Rev.1 plan:493-497） | 六个 Task 的「写失败测试」全部是空桩：测试体内只有注释或 `() => {}`。空桩命令必然通过，因此各 Task 的 Step 2「Expected: FAIL，确认红」不成立，Global Constraint「先写负例、确认红，再实现」的唯一证据链断掉（红不是判据，绿也不是） | Rev.1 plan:19（`先写负例、确认红，再实现。判据的唯一证据是「实现前红、实现后绿」（testcase §5 台账）`）、plan:183（`test('doc-node.json 缺 paramMode → 红；非法值 → 红', () => { /* 用 --root 指向 tmp 夹具 */ })`）、plan:231（`test('布局映射表覆盖产物六类特征', () => { /* 六类各一条 */ })`）、plan:284（`test('oneOf 空数组 = false；allOf 空 = true；anyOf 空 = false', () => {})`）、plan:342（`test('叶子返回 verdict 与 origin', () => {})`）、plan:388（`test('全算子 args 无 byLabel 键', () => {})`）、plan:444（`test('checkCriteria 内的 opNode 被递归校验', () => {})`）、plan:493（`test('归属表缺失 → ATTRIBUTION_MISSING', () => {})`） | 改 plan：每个 Step 1 给出可判定的断言体（至少一条 `assert.*` 或 `assert.match` + 期望错误码前缀），并让 Step 2 的 Expected 写成「exit 1 / 首行/首条 finding 以 `<CODE>:` 开头」；空桩一律删除，不留「待填」 |
| P0-03 | P0 | plan Task 2 / Task 7（Rev.1 plan:172、plan:456-460）；缺失落点：`check-doc-nodes.mjs` 的 `KEYS` 与计数串 | spec §9 明确要求现有 `check-doc-nodes` 新增 `BAD_OP_NODE` / `DEPTH_EXCEEDED` 两个计数键，plan 无任何 Task 修改 `KEYS` 与 `counts` 字符串。TC-16 / TC-29 的判据是「`ok` 行出现 `BAD_OP_NODE=1` / `DEPTH_EXCEEDED=1`」，当前无落点 → 两条用例恒红（计数键不存在） | spec:392（该行为「门」= 现有 `check-doc-nodes`，「内容」= 新增 `BAD_OP_NODE` / `DEPTH_EXCEEDED` 两个计数键）；`scripts/common/checks/check-doc-nodes.mjs:79`（`const KEYS = ['PROSE_VALUE', 'UNKNOWN_LAYOUT', 'UNKNOWN_NODE', 'UNKNOWN_OPERATOR', 'BAD_ARG', 'DUAL_SOURCE', 'OP_DUPLICATE', 'UNKNOWN_VERSION']`）、`:85-87`（计数串只含上述键）；testcase:117（`ok` 行出现 `BAD_OP_NODE=1` 计数键）、testcase:138（`ok` 行有 `DEPTH_EXCEEDED=1`） | 改 plan：新增一步（放 Task 1 或 Task 2）修改两处——`KEYS` 补两键 + `counts` 串补 `BAD_OP_NODE=${n('BAD_OP_NODE')} DEPTH_EXCEEDED=${n('DEPTH_EXCEEDED')}`；并补一条断言「`ok` 行含这两个键且注入后计数 = 1」 |
| P0-04 | P0 | plan Task 1 Step 3.5（Rev.1 plan:147）、Task 4 Step 3（Rev.1 plan:298） | 深度边界口径错位：plan 把 `DEPTH_EXCEEDED` 只放在 `checkOpNode`（schema 校验期），并明写「运行期不重复计」；而 testcase TC-05 的步骤是对 33 / 32 层树分别 `visit`，预期 findings 含 `DEPTH_EXCEEDED`。plan 的写法使 TC-05 永远拿不到该 finding → 32 层「为空」成立、33 层也「为空」 | Rev.1 plan:147（`5. 深度计数：checkOpNode 承 depth 参数，根 = 1，> 32 报 DEPTH_EXCEEDED`）、plan:298（`深度由 Task 1 的 checkOpNode 管，运行期不重复计`）；testcase:101（步骤「程序生成两棵树：33 层 allOf 与 32 层 allOf…分别 visit」，预期「33 层 → findings 含 DEPTH_EXCEEDED:…32 层 → findings 为空」）；spec:256（B-5 口径）、spec:374（S-18） | 改 plan（二选一，须与 testcase 对齐）：①`visit` 在进入组合节点时按同一 depth 口径判并产出 `DEPTH_EXCEEDED`（写明与 `checkOpNode` 共用常量 32、根 = 1、布局不计层）；②改 testcase TC-05 为走 `checkArgs`/门层。无论哪种，Task 1 需补「33 层红 / 32 层绿」两条可判定断言 |
| P0-05 | P0 | plan Task 8 Step 5（Rev.1 plan:520）、Task 9（Rev.1 plan:531）、风险表（Rev.1 plan:573） | L3 门在 C3 时点不可能全绿：spec §7.4 定 L3 清零时点为 **C4**，而 C4（18 席数据迁移）被本 plan 明确移出执行范围；plan 自己的风险表也写「C3 前该门不进 `npm run check`」。Task 8 Step 5 的 Expected「全过」与三者互斥 → 该 Task 的出口判据不可达 | Rev.1 plan:520（`Expected: 全过；ok 行含三组 L3 计数。`）、plan:531（`## Task 9: 18 席数据迁移（C4，**不在本 plan 执行范围**）`）、plan:573（归属门风险行：触发「门恒红或恒被跳过」，回滚列写「C3 前该门不进 npm run check，台账记「未就绪」而非「通过」」）；spec:340（L3 行：「首次可测」= `C3（visit 单路径后才有 origin）`、「清零时点」= `C4`）、spec:222（C5 行：`strict` + `single`，三道覆盖门归零） | 改 plan：Task 8 的 Expected 改成「门可产出三组计数且红点即缺口清单（`UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` ≥ 0，`ATTRIBUTION_MISSING` = 0）」，并显式写「L3 允许在 C3 红着，清零记在 Task 9 出口」；把「三道门全绿」从 Task 8 / 验收 V-5 移到 Task 9 出口 |
| P0-06 | P0 | plan Task 6 Step 5 / Step 6（Rev.1 plan:417、plan:421） | 基线变更说明的载体写错：plan 把说明写成「批次提交说明」，但 `baseline-note` 门只读 `docs/devworkflows/**/gate-record.md`。Task 6 Step 5 在同一提交前跑 `npm run check`，此时 18 份以上 `_baseline.json` 相对 HEAD 已变更而无 `gate-record.md` 说明 → 恒报 `BASELINE_NO_NOTE`，Expected「`baseline-note ok`」不可达 | Rev.1 plan:417（`Expected: check 全部通过；baseline-note ok，且相对 HEAD 的变更份数均有说明。`）、plan:421（`在批次提交说明里写：改了哪几个算子、哪几份产物、每个算子改名前后对照。**不得**把本批与其它批合并。`）；`scripts/common/checks/check-baseline-note.mjs:68-78`（`/** 汇总所有任务目录的 gate-record 正文（说明的唯一载体） */` / `const dir = join(root, 'docs/devworkflows')`）、`:145`（`在 docs/devworkflows/<任务>/gate-record.md 写明该 id`）；Rev.1 plan 全文无 `gate-record` / `devworkflows` 命中 | 改 plan：Task 6 增一步「建 `docs/devworkflows/<任务>/gate-record.md`，逐 id 写变更说明（19 份产物 + 各算子改名前后）」，Step 5 的 Expected 保留 `baseline-note ok` 但把载体改成该文件；提交说明只作补充，不作判据 |
| P0-07 | P0 | plan Task 4（Rev.1 plan:269-325）与 Task 5（Rev.1 plan:329-372）的先后 | 顺序倒挂：组合算子的 `JUDGE_MISSING` / `NEG_UNSUPPORTED` 语义要拿到子节点 `verdict`，而 `verdict` 通道（`VisitResult`）在 Task 5 才实现。testcase 的 TC-03 / TC-04 用 `visit(...)` 断言这两条，故它们在 Task 4 无从变绿；Task 4 的 Files 也不含 `walk.ts` | Rev.1 plan:298（`子节点 verdict === undefined → JUDGE_MISSING`）、plan:335-337（Task 5 `Produces: VisitResult { text: string; verdict?: boolean; origin: string }`；`visit(node, ctx, path)`）、plan:272-275（Task 4 Files：`operators.ts` / `compose.test.ts` / `fixtures.test.ts` / `operator-cases.ts`，无 `walk.ts`）；testcase:99（TC-03 `visit({ op:'not', … })`）、testcase:100（TC-04 `visit({ op:'allOf', … })`） | 改 plan（二选一）：①把 Task 5 的 `visit` 双通道前移到 Task 4 之前（Task 4 的依赖改成 Task 5→Task 4，并同步依赖图）；②保留顺序但把 Task 4 的 Step 1 明确写成「judge 层直调（手工构造 verdict 数组）」，并把 TC-03 / TC-04 的 `visit` 断言挪进 Task 5 的测试清单，Task 4 承接列去掉这两条 |
| P0-08 | P0 | plan Task 2 Step 3-4（Rev.1 plan:193-197）；缺失落点：无 `strict` 切换步骤 | 参数模式状态机只落了一半，且自相矛盾：Interfaces 说「缺省 `legacy`」，Step 4 说「缺失或非法 → `BAD_ARG:doc-node.paramMode`」——同一文件缺 `paramMode` 时到底按 legacy 还是报红，两处相反。更关键的是 spec §5.1「C2 完成后切 `strict`」、§5.3「C2 出口 = `strict` + `dual`」在 plan 里没有任何步骤把该字段改成 `strict` → C2 出口状态未落地，TC-36 / TC-40 的 strict 分支无实现时点 | Rev.1 plan:178（Produces 行写「paramMode 为 legacy 或 strict，缺省 legacy」）、plan:197（读该文件并把 paramMode 传进 RefCtx；缺失或非法 → BAD_ARG:doc-node.paramMode）、plan:193（只写形状与 paramMode 枚举，明写「不写任何算子 id」）；spec:204（转移条件：C0 后进入 legacy；C2 完成后切 strict）、spec:219（C2 行：strict + dual，旧类型清零，产物重签基线）；testcase:152（TC-36 legacy/strict 各跑一次）、testcase:161（TC-40：只改该字段、不改代码，各跑一次） | 改 plan：①Task 2 Step 3 明写文件内含 `"paramMode": "legacy"`，Step 4 的「缺失 → 红」与 Interfaces 的「缺省 legacy」二者取一（建议：缺失即红，删掉「缺省」）；②Task 6 增一步「把 `paramMode` 改为 `strict` 后跑 `npm run check`」，并把该改动纳入 C2 提交，作为 C2 出口判据 |

## 5 P1 清单（Rev.1 记 12 条：应修）

| # | 等级 | 定位（文件 + Task/Step） | 问题 | 依据（原文片段） | 建议处置 |
|---|---|---|---|---|---|
| P1-01 | P1 | plan Task 5 Files / Step 3（Rev.1 plan:333-337、plan:355） | 改 `opRender` 签名会波及算子实现，但 Task 5 的 Files 只列 `walk.ts` 与 `walk.test.ts`。Task 4 刚新增的四个组合算子 `render` 与 `sections.ts` 的适配器都要跟着改，`sections.ts` 到 Task 7 才动 → Task 5 的 Expected「全过」缺文件依据 | Rev.1 plan:333-334（`- Modify: src/docgen/models/shared/walk.ts` / `- Modify: src/docgen/models/shared/test/walk.test.ts`）、plan:355（`opRender 由 (args, children: string[]) => string 改为 (args, kids: VisitResult[]) => string`） | 改 plan：Task 5 的 Files 增 `operators.ts`（四个组合算子的 `render` 改收 `VisitResult[]`）与 `sections.ts`（`opRender` 适配层），或把签名迁移拆成独立一步并写明「本步允许 `sections.ts` 保留旧签名，由 Task 7 收口」 |
| P1-02 | P1 | plan Task 6 Files / Step 1-2（Rev.1 plan:386-391、plan:396） | Task 6 的 Files 不含任何测试文件，Step 1 的三条断言（`byLabel` / `计数` / `vocab.quantifier`）属 `operators.ts` 与 `_shared.json` 的性质，Step 2 却去跑 `args.test.ts` → 落点与命令错位，红/绿不可解释 | Rev.1 plan:386-388（`- Modify: src/docgen/models/shared/operators.ts` / `- Modify: data/docgen/models/agents/jsons/_shared.json（补 quantifier）`）、plan:396（`Run: node --test src/docgen/models/shared/test/args.test.ts`） | 改 plan：Task 6 增 `src/docgen/models/shared/test/operators-ref.test.ts`（或复用 `operators-registry.test.ts`）承接这三条断言，Step 2 的 Run 改为该文件；`args.test.ts` 只保留参数类型相关 |
| P1-03 | P1 | plan Task 6 Step 7（Rev.1 plan:426）、风险表（Rev.1 plan:568） | C2 无法单独回滚：①提交命令含 `2>/dev/null`（PowerShell 5 不适用，见 Rev.1 plan:24 自己写的约束）；②`data/docs` 在仓库中不存在；③`output/` 被 `.gitignore` 忽略，`git add output` 会被拒；④18 份 `_baseline.json` 与 rule 侧基线不在 `git add` 清单内。因此「`git revert` 该提交 → 产物与基线一起回退」不成立（产物未入库、基线未入库） | Rev.1 plan:426（`git add src/docgen/models/shared/operators.ts data/docgen/models/agents/jsons/_shared.json output data/docs 2>/dev/null; git commit -m "refactor(ops): unify refs and move display words to vocab (output re-signed)"`）、plan:568（风险行「C2 改产物后基线错签」，回滚写「git revert 该单个提交，产物与基线一起回退」）、plan:24（`PowerShell 5 不用 &&，多命令用 ;`）；`.gitignore:33`（`output/`）；基线实际位置 `data/docgen/models/agents/jsons/<id>/_baseline.json`（18 份） | 改 plan：Step 7 拆成两条 `git add`（一条代码与数据：`operators.ts` + `_shared.json` + `data/docgen/models/agents/jsons/*/_baseline.json` + `data/docgen/models/rules/jsons/*/_baseline.json`；一条产物按仓库既有交付方式处理，不用 `output` 直加），删掉 `2>/dev/null` 与不存在的 `data/docs`；风险表的回滚口径改成「revert 该提交可回退代码与基线；产物由 `npm run agents:generate` / `rules:generate` 重建」 |
| P1-04 | P1 | plan Task 7 Files / Step 2 / Step 6（Rev.1 plan:436、plan:451、plan:474） | 测试落点三处不一致：Files 写 Modify `c5-matrix.test.ts`，Step 2 跑 `operators.test.ts`，Step 6 又 `git add src/docgen/models/agents/test`（整目录）。执行者不知道新断言该写哪个文件，红/绿无从复算 | Rev.1 plan:436（`- Modify: src/docgen/models/agents/test/c5-matrix.test.ts`）、plan:451（`Run: node --test src/docgen/models/agents/test/operators.test.ts`）、plan:474（`git add … src/docgen/models/agents/test`） | 改 plan：统一为一个文件（建议 `src/docgen/models/agents/test/operators.test.ts`，已存在），Files、Step 2 的 Run、Step 6 的 `git add` 三处写同一路径 |
| P1-05 | P1 | plan 全篇（无步骤）；spec:355 S-06、testcase:118 TC-17 | S-06「任意两算子互换位置，形状类失败 = 0」是 G-3 参数同构的主判据，plan 无任何 Task 步骤承接：Task 1 的三条测试与 Task 4 的五条测试都不涉及两两配对 | spec:355（S-06 行：验收为「两两组合测试：`BAD_OP_NODE` 与形状类 `BAD_ARG` 合计 = 0」）；testcase:118（`对 judge 子集两两配对（含自配）…逐对 checkArgs`）；Rev.1 plan:121-130（Task 1 Step 1 三条测试）、plan:284-288（Task 4 Step 1 五条测试），均无配对测试 | 改 plan：Task 1 增一条测试「`kind === 'judge'` 子集两两放入 `allOf.args.of[0]/[1]`，`BAD_OP_NODE` + 形状类 `BAD_ARG` 合计 = 0」，并在 Step 4 的 Expected 写明该断言；分母口径照 testcase TC-17 写死（只取 `kind === 'judge'`） |
| P1-06 | P1 | plan Task 4 Step 1（Rev.1 plan:283-289） | S-02 / R2 / R3 只有实现句（Rev.1 plan:298「`render` 只出连接词」「`not` 调 `of.renderNeg`」），无断言落点：TC-13 的两条机械判据（中文词与 `vocab` 中文值交集 = 0；`not` 体内 `不` 命中 = 0）在 plan 里没有对应测试 | Rev.1 plan:283-289（五条 `test(...)`，无 R2/R3）；spec:351（S-02 行：取四个算子实现里的中文词、用 `vocab` 中文值做黑名单、`not` 内无字面 `不`）；spec:172-173（R2「子文本以「且」相连」、R3「`not` 源码里不存在字面量 `不`」）；testcase:114（TC-13 两断言） | 改 plan：Task 4 Step 1 补两条测试——①取四算子实现里的中文词与 `vocab` 中文值做整值交集断言 = 0；②`not.render` 源码 `toString()` 内 `不` 命中 = 0 |
| P1-07 | P1 | plan Task 4 Step 1（Rev.1 plan:288） | S-03 / G-4 要求 Demo A「一真一假各一条」，plan 只写了 `false` 侧（「有声明行时不算违反」），缺 `expect true` 一条 → 「组合可判」的两侧只证了一半 | Rev.1 plan:288（`test('Demo A：有声明行时不算违反', () => {})`）；spec:352（S-03 行：Demo A 两条断言 `expect true` / `expect false` 各一）；testcase:115（`两条分别返回 true / false，各一条`） | 改 plan：Step 1 拆成两条（`Demo A 无声明行 → true`、`有声明行 → false`），并在 Step 6 的 Expected 写「四算子 + 两条 Demo A 断言全绿」 |
| P1-08 | P1 | plan Task 3 Step 3（Rev.1 plan:245）、风险表（Rev.1 plan:572） | L2 码名口径未定稿：spec §7.2 / H-15 要求「①把 `BAD_ARG:*textReason*` 映射进 `OPERATOR_UNJUDGED`，或 ②统一改名」二选一并写明「未定之前该门不得按 = 0 判绿」；plan 只写「本门必须独立判定，不依赖该分支」，既非①也非②，也没有「两者同步」的断言步骤（风险表提到「测试断言两者同步」，Task 里没有） | Rev.1 plan:245（`**注意**：现状 textReason 的校验可能在参数侧报 BAD_ARG，本门必须独立判定，不依赖该分支（spec §7.2 的 Q-07 口径）。`）、plan:572（风险行「L2 码名不一致导致假绿」，回滚列写「门里做映射，映射表进代码注释；测试断言两者同步」）；spec:300（`二者择一在 C0 定：①门把 BAD_ARG:*textReason* 映射进 OPERATOR_UNJUDGED；②统一改名。**未定之前该门不得按「= 0」判绿**`）、spec:475（H-15）；testcase:124（TC-23） | 改 plan：Task 3 Step 3 写死选择（建议①映射，并给出映射表位置），Step 5 增一条断言「同批数据下 `OPERATOR_UNJUDGED` 计数 = `BAD_ARG:*.textReason` 计数」，把风险表那句落成步骤 |
| P1-09 | P1 | plan Task 7 Step 3 / Step 4（Rev.1 plan:456、plan:460） | 两处承接自相矛盾：①「把整个模型交给 `checkArgs` 的递归入口」——`checkArgs` 收的是 schema（`args.ts` 的 `ArgSchema`），不是模型，执行者按字面会写出类型错的调用；②`visit({ op: o.op, args: o }, ctx)` 把含 `op` 的整个对象当 `args`，与本 plan 自己在 Task 1 定义的「节点顶层只允 `op` / `args` 两键」+「`args` 按 `ctx.opSchema(op)` 递归」组合后，`op` 会作为 args 内多余键被判红，与 Step 5「产物哈希一致、`npm run check` 全过」冲突 | Rev.1 plan:456（`assertKnownOps 改为：把整个模型交给 checkArgs 的递归入口，凡 schema 声明为 opNode / opNodeList 的位置自动被扫。`）、plan:460（`renderObs（sections.ts:348）内部改为 visit({ op: o.op, args: o }, ctx).text，删除对 AGENT_OPS[o.op] 的直接调用。`）、plan:145（`节点顶层只允 op / args 两键（否则 BAD_OP_NODE）；args 按 ctx.opSchema(op) 递归`）、plan:469（`Expected: 全过；产物哈希**与本批前一致**`） | 改 plan：Step 3 改为「按模型的 schema 入口调用 `checkArgs(modelSchema, model, '$', ctx)`」并写出新签名；Step 4 改为「`visit({ op: o.op, args: 去掉 op 后的其余键 }, ctx)`」，并在 Step 5 增一条断言「`visit` 对现行数据 findings 为空」 |
| P1-10 | P1 | plan Task 3 Step 3（Rev.1 plan:243） | L1 映射表把 `**`（加粗）列为要映射到布局 id 的特征，而 spec §7.1 恰恰把「加粗整行」当作**表外特征**的示例（应报 `UNMAPPED_STRUCTURE`）。按 plan 写，`**` 被映射 → 该缺口永远不报，S-11 被弱化为恒绿 | Rev.1 plan:243（`L1：扫产物，按 # / - / 表格竖线 / > / ** / frontmatter 六类特征映射布局 id；表外特征报 UNMAPPED_STRUCTURE:<file>:<col>。`）；spec:289（`若产物出现表外特征（如加粗整行），报 UNMAPPED_STRUCTURE:<file>:<col>`）、spec:279-288（映射表 7 行，无加粗行） | 改 plan：把 `**` 从「映射表特征」移到「表外特征探测」——命中 `**` 就报 `UNMAPPED_STRUCTURE`，并在 Step 1 的测试里加一条「产物含加粗整行 → 报 `UNMAPPED_STRUCTURE`」 |
| P1-11 | P1 | plan 验收表 V-5（Rev.1 plan:583） | 验收判据弱化：V-5 只要求「三道覆盖门有数」，而 spec S-11～S-14 全部是「= 0」。执行者按 V-5 收口，可以带着非零缺口交付，与 spec 判据冲突；且与 Task 8 的「全过」（P0-05）互相打架 | Rev.1 plan:583（V-5 判据列写「三道覆盖门有数」，命令列为 `npm run check` 的 `expressiveness ok` 行）；spec:360-363（S-11 行 `UNMAPPED_STRUCTURE` = 0 … S-14 行 `STALE_ATTRIBUTION` = 0） | 改 plan：V-5 拆两行——「C5 前：三组计数可读且 `ATTRIBUTION_MISSING` = 0」「C5 后（Task 9 出口）：`UNMAPPED_STRUCTURE` / `OPERATOR_UNJUDGED` / `UNATTRIBUTED_SENTENCE` / `STALE_ATTRIBUTION` 全为 0」 |
| P1-12 | P1 | plan Task 8 Files / Step 3（Rev.1 plan:483、plan:507-508） | 归属表产出的命令二义：Files 写「`attribution.mjs`（或给 CLI 加 `--explain`）」，Step 3 只写脚本路径，而 testcase TC-24 的步骤写 `npm run agents:generate -- --explain`。同一 Task 两种实现并存且未定 → S-13 / S-14 的观察命令不确定（spec Q-6 已指出命令与判据只应绑一处） | Rev.1 plan:483（`- Create: scripts/common/tools/attribution.mjs（或给 CLI 加 --explain）`）、plan:508（`attribution.mjs：按 file 聚合 { sentence, origin }…`）；testcase:125（`命令按 spec:307 为 npm run agents:generate -- --explain`）；spec:310（`若最终决定不加 CLI 开关，则改为独立脚本 node scripts/common/tools/attribution.mjs，产物路径不变`） | 改 plan：Task 8 定稿为单一入口（建议脚本，`node scripts/common/tools/attribution.mjs`），删掉「或」；并在 Step 5 的 Expected 里写「产出 `output/registry/attribution.json` 且 `git status --short output/agents output/rules` 无新增改动」 |

## 6 P2 清单（Rev.1 记 8 条：建议，三态齐）

> 三态写法：建议 / 影响 / 状态。

| # | 一句话 | 依据（原文片段） | 建议 / 影响 / 状态 |
|---|---|---|---|
| P2-01 | 码表测试落在与本码表无关的 `args.test.ts` | Rev.1 plan:60（`在 src/docgen/models/shared/test/args.test.ts 末尾加：`）、plan:63（`import { exitCodeFor } from '../../../builders/cli/exitCodes.ts'`） | 建议：新建 `test/exitCodes.test.ts` 或复用既有码表测试；影响：`args.test.ts` 同时承担参数类型与退出码两件事，Task 1 会反复改同一文件、回滚边界变粗；状态：未做（Rev.2 已采纳，见 §10） |
| P2-02 | 依赖图 ASCII 分支歧义 | Rev.1 plan:554-557（`Task 0 ──> Task 1 ──> Task 2 ──> Task 3` / `└──────> Task 4 ──> …`）、plan:560（`Task 3 可提前并行于 Task 4`） | 建议：改成两行显式依赖（`0→1→2→3`、`2→4→5→6→7→8→9`）；影响：`└─` 起点落在 Task 3 还是 Task 2 读不出来，执行者可能把 Task 3 当 Task 4 的前置；状态：未做（Rev.2 已采纳，见 §10） |
| P2-03 | 「C2 分支」与「不建分支」纪律冲突 | Rev.1 plan:26（`不 push、不建远程分支。`）、testcase:163（`①C2 分支上跑 npm run agents:baseline:check`） | 建议：plan 明确「允许本地工作分支，不建远程分支」或改 testcase 为「C2 提交后」；影响：纪律口径二义，执行者可能为跑 TC-42 而建分支；状态：未做（Rev.2 已采纳，见 §10） |
| P2-04 | Task 2 的测试文件未进 File Structure，且已存在却按新建处理 | Rev.1 plan:183（`在 scripts/common/checks/check-doc-nodes.test.mjs 加：`）、plan:211（`git add … scripts/common/checks/check-doc-nodes.test.mjs`）、plan:28-45（File Structure 无该文件） | 建议：File Structure 与 Task 2 Files 都写 `Modify: scripts/common/checks/check-doc-nodes.test.mjs`；影响：文件已存在，按「新建」写会让执行者覆盖既有用例；状态：未做（Rev.2 已采纳，见 §10） |
| P2-05 | 多步「确认失败」的理由句不可观察 | Rev.1 plan:136（`Expected: FAIL，opNode 未被识别。`）、plan:189（`Expected: FAIL，doc-node.json 不存在。`）、plan:239（`Expected: FAIL，模块不存在。`）、plan:294（`Expected: FAIL，四算子未登记。`）、plan:351（`Expected: FAIL，返回值无 verdict / origin。`） | 建议：统一为「exit 1 + 首条 finding / 首行错误含 `<CODE>` 或 `ERR_MODULE_NOT_FOUND`」；影响：退出码可观察（FAIL 成立），括号里的理由不可复算，与「判据唯一证据是红绿」不完全对齐；状态：未做（Rev.2 已采纳，见 §10） |
| P2-06 | 19 份产物的「字节不变」缺取数命令；`output/` 被忽略使 `git status` 证据恒真 | Rev.1 plan:318（`Expected: 全过；产物 19/19 哈希不变（本批无数据使用新算子）。`）、plan:469（`产物哈希**与本批前一致**`）、`.gitignore:33`（`output/`）、testcase:127（`git status --short output/agents output/rules` 为空） | 建议：plan 每批显式给 `npm run agents:baseline:check` / `npm run rules:baseline:check` 与其首行，并注明 `git status` 对 `output/` 不可用作证据；影响：TC-26 的第三条证据恒真，产物被改动也可能看不出来；状态：未做（Rev.2 已采纳，见 §10；但 Task 7 Step 3 仍用该证据，见 P2-10） |
| P2-07 | `tmp/neg-*` 夹具根未说明需带 `doc-node.json` | Rev.1 plan:197（`缺失或非法 → BAD_ARG:doc-node.paramMode`）、testcase:143（`统一前置：注入物落 tmp/neg-*…经 --root 消费`）、testcase:147（TC-31 断言 `stderr 含 BAD_OP_NODE:`） | 建议：Task 2 Step 4 写明「`--root` 夹具根须同时含 `data/docgen/schema/doc-node.json`，否则先报 `BAD_ARG:doc-node.paramMode`」，并把该要求写进 testcase §4.4 统一前置；影响：TC-31/TC-32/TC-33 的首条 finding 可能是 `BAD_ARG` 而非期望码，判据「码不符 → 红」会误红；状态：未做（Rev.2 已采纳，见 §10） |
| P2-08 | TC-43 的「`entries[]` 四算子各 1 条」未落进 Task | testcase:128（`②allOf / anyOf / oneOf / not 各命中 1 条，且每条含 kind / form / context`）、Rev.1 plan:316（`npm run index:check`） | 建议：Task 4 Step 6 增一条断言（读 `output/registry/index.json` 的 `families.operator.entries[]`，四 id 各 1 条）；影响：只跑 `index:check` 不能证明四算子进了条目集合（可能只校验格式）；状态：未做（Rev.2 已采纳，见 §10） |

## 7 不采纳意见（3 条：本席认为不该按本席意见改的）

| # | 候选问题 | 本席处置 | 理由 |
|---|---|---|---|
| 1 | 「Task 9 数据迁移属于范围夹带」 | **不采纳**（不列为 P0） | Task 9 明确标「C4，**不在本 plan 执行范围**」，只给入口条件与出口判据（Rev.1 plan:531-548），与 spec §1.3「不迁移 18 席数据」、PRD 非目标 3（`PRD:196`）一致。这是「固定接口而非执行范围」，按纪律项判为 hit（§3 B7）；Rev.2 该结构性安排保持（plan:666-683） |
| 2 | 「Task 8 的 L3 不接受豁免，与 spec §11.2『未迁移段登记豁免』冲突」 | **不采纳**（不列为 P0/P1，降为记录） | 冲突在 spec 内部（§11.2 风险缓解 vs §8.3 不接受项 3），plan 选择跟随 §8.3「不接受豁免」更严，且不与 G-6 冲突。本席不裁 spec 内部分歧（职责禁止项：不裁决他人分歧）；只把「清零时点」的后果记为 P0-05 |
| 3 | 「Task 3 把 L3 留空，等于门没写完就接入」 | **不采纳**（不列为问题） | spec §7.4 定 L3 首测 C3，Rev.1 plan Task 3 Step 4 写「L3 部分留空（Task 8 补）」并在 Task 8 补全，时点一致；空格本身不构成承接缺失，承接问题在 Task 8 的 Expected（已记 P0-05）。Rev.2 同一安排（plan:318） |

## 8 审计结论（Rev.1，历史记录；以 §10 为准）

- **P0：8 条**（P0-01 新码漏登 / P0-02 测试空桩 / P0-03 两计数键无落点 / P0-04 深度口径错位 / P0-05 L3 全绿不可达 / P0-06 变更说明载体错 / P0-07 Task 4↔5 倒挂 / P0-08 paramMode 未闭环）
- **P1：12 条**（P1-01～P1-12）
- **P2：8 条**（P2-01～P2-08，均三态齐）
- **判定：打回，不可进入执行。** 判据：P0 ≠ 0（8 条）且 P1 ≠ 0（12 条）。其中 P0-01 / P0-03 / P0-05 / P0-06 / P0-08 五条在同一批次内就会让 `npm run check` 无法转绿（码未登记兜成 exit 2、计数键不存在、L3 清零依赖被移出的 C4、基线说明载体错、C2 出口状态未落地），因此不是「边做边修」可接受的量级。
- 计数一致：P0 8 + P1 12 + P2 8 = 28 张卡片；§4 实列 8 行、§5 实列 12 行、§6 实列 8 行。

### 打回清单（逐条给「改哪一侧 + 落点 + 复算命令」）

| # | 打回项 | 改哪一侧 | 落点 | 复算命令（交执行者运行） |
|---|---|---|---|---|
| 1 | P0-01 漏 `UNATTRIBUTED_SENTENCE` | plan | Rev.1 plan:56、:63-69、:88-91 | `node --test src/docgen/models/shared/test/args.test.ts`（或新的 exitCodes 测试）→ 10 个码逐个 `exitCodeFor(c) === 1` |
| 2 | P0-02 测试空桩 | plan | Rev.1 plan:183、:231-233、:284-288、:342-345、:388-390、:444-446、:493-497 | 各 Task Step 2 逐一实跑：实现前须 exit 1 且首条 finding/首行含期望码 |
| 3 | P0-03 两计数键无落点 | plan | 新增一步改 `scripts/common/checks/check-doc-nodes.mjs:79` 与 `:85-87` | `node scripts/common/checks/check-doc-nodes.mjs --root tmp/neg-badnode` → `ok` 行含 `BAD_OP_NODE=1`；同法验 `DEPTH_EXCEEDED=1` |
| 4 | P0-04 深度口径错位 | plan（或 testcase） | Rev.1 plan:147、:298；testcase:101 | 33 层 / 32 层两棵树各跑一次，33 层 findings 含 `DEPTH_EXCEEDED:`、32 层为空 |
| 5 | P0-05 L3 全绿不可达 | plan | Rev.1 plan:520、:573、:583 | `npm run check` → `expressiveness ok` 行三组计数可读；`ATTRIBUTION_MISSING=0` |
| 6 | P0-06 变更说明载体错 | plan | Rev.1 plan:417、:421（新增 gate-record 步骤） | Task 6 后 `npm run check` → `baseline-note ok（N 份 baseline / 相对 HEAD 变更 M 份且均有说明）` |
| 7 | P0-07 Task 4↔5 倒挂 | plan | Rev.1 plan:269-325、:329-372、:552-562 | 按改后顺序跑 `node --test src/docgen/models/shared/test/compose.test.ts` 与 `…/walk.test.ts`，两条用例（TC-03/TC-04）各在其承接 Task 变绿 |
| 8 | P0-08 paramMode 未闭环 | plan | Rev.1 plan:178、:193-197（新增 strict 切换步） | 改前 legacy：`DEPRECATED_ARG_TYPE` exit 1；改后 strict：`BAD_ARG` exit 1 且无 `DEPRECATED_ARG_TYPE` |
| 9 | P1-01 Task 5 Files 缺 `operators.ts` | plan | Rev.1 plan:333-337、:355 | `node --test src/docgen/models/shared/test/walk.test.ts` + `compose.test.ts` 同时绿 |
| 10 | P1-02 Task 6 落点错 | plan | Rev.1 plan:386-391、:396 | 新测试文件 exit 0；`byLabel` / `计数` 检索各 0 命中 |
| 11 | P1-03 C2 回滚不可行 | plan | Rev.1 plan:426、:568 | `git --no-optional-locks status --porcelain` 在 C2 提交后为空；`git revert <C2 sha>` 后代码与 `_baseline.json` 回到 C2 前 |
| 12 | P1-04 Task 7 落点不一致 | plan | Rev.1 plan:436、:451、:474 | 三处写同一测试文件；`node --test <该文件>` exit 0 |
| 13 | P1-05 S-06 无落点 | plan | Rev.1 plan:121-130（新增两两组合测试） | `BAD_OP_NODE` + 形状类 `BAD_ARG` 合计 = 0 |
| 14 | P1-06 S-02/R2/R3 无断言 | plan | Rev.1 plan:283-289（新增两条） | 中文词与 `vocab` 中文值交集 = 0；`not.render.toString()` 中 `不` 命中 = 0 |
| 15 | P1-07 S-03 缺一侧 | plan | Rev.1 plan:288 | Demo A 两条断言一真一假 |
| 16 | P1-08 L2 码名口径 | plan | Rev.1 plan:245、:572 | `OPERATOR_UNJUDGED` 计数 = `BAD_ARG:*.textReason` 计数 |
| 17 | P1-09 Task 7 Step 3/4 自相矛盾 | plan | Rev.1 plan:456、:460 | 现行数据 `visit` findings 为空；`npm run check` 全过 |
| 18 | P1-10 L1 把 `**` 当已映射 | plan | Rev.1 plan:243 | 注入加粗整行 → `UNMAPPED_STRUCTURE:<file>:<col>` |
| 19 | P1-11 V-5 弱化 | plan | Rev.1 plan:583 | 按 C5 分两行判据，`npm run check` 的 `expressiveness ok` 行逐键 = 0（C5 后） |
| 20 | P1-12 归属表命令二义 | plan | Rev.1 plan:483、:508 | 单一命令产出 `output/registry/attribution.json`；`output/agents` `output/rules` 无改动 |

**放行条件（全部满足才可进执行轮）**：P0 8 条清零；P1 12 条清零或书面降级为 P2 并写明理由；P2 中 P2-06（产物证据链）、P2-07（夹具根 schema）需给出「改 / 不改」的书面结论；§2 A6 的 2 项升级（spec:246 的「9 个」定稿、`output/` 入库与回滚口径）须由 spec 作者 / 用户裁定。

## 9 依据锚与复算命令汇总

| # | 结论 | 依据锚（`path:line` + 原文片段） |
|---|---|---|
| 1 | Rev.1 新码表 9 vs 10 | Rev.1 plan:56（`Produces: 9 个码在 exitCodeFor 下返回 1`）、Rev.1 plan:65-69（到 `'ATTRIBUTION_MISSING', 'STALE_ATTRIBUTION',` 为止）；spec:235（`UNATTRIBUTED_SENTENCE` 行：含义「产物某句无归属」、出口 exit 1、新增）；testcase:40（`**新增码共 10 个**`） |
| 2 | Rev.1 六个 Task 的测试体为空桩 | Rev.1 plan:183、:284、:342、:388、:444、:493（各为 `() => {}` 或含注释的空体） |
| 3 | 计数键两处、Rev.1 plan 未改 | `scripts/common/checks/check-doc-nodes.mjs:79`（`const KEYS = ['PROSE_VALUE', 'UNKNOWN_LAYOUT', …]`）、`:85-87`（计数串）；spec:392（「现有 check-doc-nodes」行，内容为新增 `BAD_OP_NODE` / `DEPTH_EXCEEDED` 两个计数键） |
| 4 | Rev.1 深度只在校验期 | Rev.1 plan:147（`checkOpNode 承 depth 参数，根 = 1，> 32 报 DEPTH_EXCEEDED`）、Rev.1 plan:298（`运行期不重复计`）；testcase:101（「分别 visit」；33 层 → findings 含 `DEPTH_EXCEEDED:`） |
| 5 | L3 清零时点 C4、Rev.1 Task 9 出范围 | spec:340（L3 行：首测 C3、清零 C4）、Rev.1 plan:531（`（C4，**不在本 plan 执行范围**）`）、Rev.1 plan:520（`Expected: 全过`）、Rev.1 plan:573（`C3 前该门不进 npm run check`） |
| 6 | baseline-note 只认 gate-record.md | `scripts/common/checks/check-baseline-note.mjs:68`（`/** 汇总所有任务目录的 gate-record 正文（说明的唯一载体） */`）、`:74`（`const p = join(root, 'docs/devworkflows', e.name, 'gate-record.md')`）、`:145`（`在 docs/devworkflows/<任务>/gate-record.md 写明该 id`）；Rev.1 plan:421（`在批次提交说明里写`） |
| 7 | `output/` 被忽略、`data/docs` 不存在 | `.gitignore:33`（`output/`）；Rev.1 plan:426（`… output data/docs 2>/dev/null; git commit …`）；Glob `data/docs/**` 无命中 |
| 8 | 基线文件实际落点 | `data/docgen/models/agents/jsons/<id>/_baseline.json`（Glob 命中 18 份）、`data/docgen/models/rules/jsons/<id>/_baseline.json`（Glob 命中 5 份）；`package.json:31`（`"agents:baseline:check": "node src/docgen/models/agents/scripts/update-baseline.ts --check --all"`）、`:38`（`"rules:baseline:check": "node src/docgen/builders/cli.ts baseline --kind rule --all --check"`） |
| 9 | 门接线行号与 testcase 一致 | `scripts/check-all.mjs:760`（`runCheck('baseline-note', 'common/checks/check-baseline-note.mjs', /^baseline-note ok/)`）、`:770`（`runCheck('doc-nodes', …)`）；testcase:62（`runCheck('doc-nodes', …)` 在 `:770`） |
| 10 | 现状锚点与 testcase 一致 | `args.ts:3-4`（14 类，含 `args` / `op` / `fields` / `raw`）、`walk.ts:10`（`opRender?: Record<string, (args, children: string[]) => string>`）、`walk.ts:39`（`function visit(node: DocNode, ctx: WalkCtx, path: string): { text: string; findings: string[] }`）、`sections.ts:348`（`AGENT_OPS[o.op](o, ctx)`）、`verify/operators.ts:7`（`COVERED_PATHS`）、`:22`（`SCANNED_RES`） |
| 11 | 测试文件现状（判定测试落点） | `src/docgen/models/agents/test/operators.test.ts` 存在；`src/docgen/models/agents/test/c5-matrix.test.ts` 存在；`scripts/common/checks/check-doc-nodes.test.mjs` 存在（故 Task 2 应写 Modify） |
| 12 | testcase 用例总数 44 | testcase:166-182（§5 台账以 `TC-xx` 起头 7 行）；§4 用例编号 TC-01～TC-44 连续，无空号 |
| 13 | Rev.1 plan 全文无 gate-record 落点 | 对 Rev.1 plan 检索 `gate-record` / `devworkflows` → 0 命中；Rev.2 已补（plan:25、:469、:507） |

## 10 复审（第 2 轮）：plan 重写后的逐条核对

> 席位：`reviewer-audit`（同一实例续审）；日期：2026-12-01。
> 审计对象：重写后的 plan（任务由 9 个变 8 个，原 Task 4 与 Task 5 合并为新 Task 4）；spec 与 testcase 本轮未变（testcase 仍 44 条，检索式 `^\| TC-\d\d \|` 命中 51 行、减 §5 台账 7 行 = 44）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，2026-12-01 第 2 轮时点。
> 回答目标：Rev.1 的 P0-01～P0-08、P1-01～P1-12 是否清零；P2-01～P2-08 是否处置；两项升级项是否落实；有无新问题。
> 判定口径：与 Rev.1 同（P0 阻断 / P1 应修 / P2 建议）。「清零」= 该条在 Rev.2 有可执行落点且 Expected 可达；「未清零」= 仍缺落点或 Expected 仍不可达，逐条写明新 plan 的哪一处。
> 命令声明：本轮仍未执行任何命令；所有实证为 `path:line` + 原文片段（Rev.2 行号一律指 `docs/superpowers/plans/2026-12-01-operator-composition-arg-contract.md`）。
> 越界声明：本节只写本文件；未改 plan / spec / testcase / 源码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。

### 10.0 格式修订明细（不改判定）

按 `npm run check` 报的 7 处列数不一致，本席把单元格内的裸 `|` 与全角 `｜` 全部替换为「／」「或」或改写为文字描述，涉及行（Rev.1 版行号）：§4 的 P0-03（原 `门 ｜ 现有 ｜ 新增` 片段）、P0-04（原 `｜33 层`）、P0-05（原引用 spec 表格行）、§5 的 P1-03（原引用 plan:568 表格行）、P1-05（原引用 spec:355 表格行）、P1-06（原引用 spec:351 表格行）、P1-07（原引用 spec:352 表格行）、P1-11（原引用 spec:360-363 表格行）、§2 A3（原 `args.ts` 类型枚举引用）、A5（原 `段落｜para`）、§9 第 1/5 行（原引用 spec 表格行）。问题编号、等级、结论、依据内容一律未改，只去掉了作为「表格分隔符」看的竖线字符。

### 10.1 P0 逐条判定（Rev.1 的 8 条）

| 原编号 | 一句话 | 判定 | Rev.2 依据锚（原文片段） | 说明 |
|---|---|---|---|---|
| P0-01 | 新码漏 `UNATTRIBUTED_SENTENCE` | **清零** | plan:66（`Produces: 下列 10 个码在 exitCodeFor 下返回 1`）、plan:69-73（`'ATTRIBUTION_MISSING', 'STALE_ATTRIBUTION', 'UNATTRIBUTED_SENTENCE',`）、plan:89-92（`test('新增码全部映射 exit 1（共 10 个）'… assert.equal(NEW_CODES.length, 10)`）、plan:35（File Structure：`10 个新增码登记进 exit 1 组`） | 10 个码与 spec §6.1 新增行逐条对齐（`spec:230-235` 六条 + `spec:240-243` 四条），并有长度断言防漂移 |
| P0-02 | 测试体空桩，「先红后绿」失效 | **未清零（13 处空桩）** | 已修部分：plan:137-166（Task 1 五条真断言）、plan:378-388（Demo A 两条 + R3 一条真断言）、plan:479-487（Task 5 两条真断言）、plan:555-563（Task 6 两条真断言）、plan:624-628（Task 7 第一条真断言）；**残留空桩**：plan:232（`test('paramMode 非法值 → 红', () => { /* 同上，写入 { paramMode: 'loose' } */ })`）、plan:300（`test('扫描 0 个产物 → exit 1', () => { /* 空目录跑 CLI */ })`）、plan:376（`test('renderNeg 返回空白串 → 视为缺失', () => { /* 注册临时算子 renderNeg: () => '  ' */ })`）、plan:390（`test('组合算子中文词与 vocab 中文值交集 = 0（S-02）', () => { /* 黑名单比对 */ })`）、plan:401-404（`walk.test.ts` 四条 `() => {}`：叶子 origin、组合 origin、text 叶子 verdict、visit 现行模型 findings）、plan:489（`test('vocab 含 quantifier 子表', () => { /* 读 _shared.json */ })`）、plan:565（`test('renderObs 适配器对现行数据 findings 为空', () => { /* 读 18 份模型 */ })`）、plan:629-631（`产物多一句` / `归属表多一条` / `扫描 0 句` 三条 `() => {}`） | 13 处空桩仍会让对应 Step 2 的「exit 1 / 首条含 X」不成立：空桩通过 → 命令 exit 0；且这些空桩恰好覆盖 P0-03 外的三条主判据（B-11 空白否定式、S-02 词表、L3 双向三句）与 origin 四规则（TC-39） |
| P0-03 | 两计数键无落点 | **清零** | plan:41（File Structure：`check-doc-nodes.mjs` 由 Task 1、Task 2 改；职责含 `KEYS 加 BAD_OP_NODE / DEPTH_EXCEEDED`）、plan:132（`Produces: … ok 行含 BAD_OP_NODE / DEPTH_EXCEEDED 两个计数键`）、plan:181-183（`KEYS` 追加两键；`counts` 串追加 `BAD_OP_NODE=${n('BAD_OP_NODE')} DEPTH_EXCEEDED=${n('DEPTH_EXCEEDED')}`）、plan:198（`Expected: 全过；check-doc-nodes ok 行含 BAD_OP_NODE=0 DEPTH_EXCEEDED=0`） | 落点与 spec:392 一致；但 Step 5 的观察形态有缺陷，另记 P0-09 |
| P0-04 | 深度口径错位 | **清零** | plan:132（`Produces: … MAX_DEPTH = 32（导出）`）、plan:178（`新增 export const MAX_DEPTH = 32 与 checkOpNode(v, path, ctx, depth)：depth > MAX_DEPTH → DEPTH_EXCEEDED:<path>（根 = 1，布局节点不计层）`）、plan:427（`进入组合节点时按 MAX_DEPTH 判深度（与 Task 1 共用常量，根 = 1，布局不计层），超限报 DEPTH_EXCEEDED`）、plan:161-166（schema 侧 33/32 层断言）、plan:392-395（`visit` 侧 33/32 层断言） | 两侧共用 `MAX_DEPTH`，TC-05 / TC-18 / TC-33 的口径一致；`deep()` helper 缺定义另记 P1-14 |
| P0-05 | L3 全绿不可达 | **未清零** | 已修部分：plan:655（`**本步允许 UNATTRIBUTED_SENTENCE > 0**——它是缺口清单，不是失败；清零记在 Task 8 出口（审计 P0-05）`）、plan:682（Task 8 出口：四项计数全为 0）、plan:720-721（V-5a / V-5b 拆分）；**残留**：plan:655 同句前半仍写 `Expected: 全过`，plan:653 仍跑 `npm run check`，而该门在 plan:318（Task 3 Step 4）已接入 `check-all`，`check-expressiveness` 对 `UNATTRIBUTED_SENTENCE` 的出口是 exit 1（spec:329 第 4 步）→ `npm run check` 必红，「全过」与「允许 > 0」互斥；plan:709 风险行也自认「Task 7 后进 check 但允许红」 | 时点表述已对，但**同一步里的命令与 Expected 仍互斥**；且 C4（Task 8）不在本 plan 执行范围，故本 plan 走到 Task 7 时 `npm run check` 必然红，需在 plan 里明确「Task 7 的出口是『门在、计数可读、红点即清单』，不是 check 全绿」 |
| P0-06 | 变更说明载体错 | **清零** | plan:25（Global Constraints：`基线变更说明的唯一载体是 docs/devworkflows/<任务目录>/gate-record.md（check-baseline-note.mjs:68-78 只读它）；commit message 不作判据`）、plan:469（File Structure：`docs/devworkflows/<任务目录>/gate-record.md`，批次 Task 5，动作 Create）、plan:505-517（Step 5：`1. 先建 … 逐 id 写变更说明 … 这是 baseline-note 的唯一载体`，再 generate / baseline:update / check，Expected `baseline-note ok（… 相对 HEAD 变更 N 份且均有说明）`） | 载体与时序都对；说明内容的粒度见 P2-13 |
| P0-07 | Task 4↔5 倒挂 | **清零** | plan:338（`## Task 4: 组合算子 + walk 双通道 + 夹具（C1，合并以消除倒挂）`）、plan:340（`组合算子的 JUDGE_MISSING / NEG_UNSUPPORTED 依赖子节点 verdict…必须同批`）、plan:342-348（Files 含 `walk.ts`、`walk.test.ts`、`compose.test.ts`）、plan:365-374（TC-03 / TC-04 的 `visit` 断言已并入 Task 4）、plan:696（`Task 4 合并了组合算子与 walk 双通道，**不得拆开**`） | 倒挂消除；但 Task 4 内 `VisitResult` 的定义与测试断言互斥，另记 P1-15 |
| P0-08 | paramMode 未闭环 | **清零** | plan:218（`Produces: paramMode **必须存在**，取值 legacy / strict；缺失或非法即 BAD_ARG:doc-node.paramMode`）、plan:220（`> 口径裁定（审计 P0-08）：删掉「缺省 legacy」的说法`）、plan:246（json 内含 `"paramMode": "legacy"`）、plan:470（Files：Modify doc-node.json，paramMode → strict）、plan:519-527（Step 6 切 strict 并验证 `DEPRECATED_ARG_TYPE` 计数 = 0） | 初值与切换都有落点；「`DEPRECATED_ARG_TYPE` 计数 = 0」无计数键，只能间接观察，另记 P2-09 |

### 10.2 P1 逐条判定（Rev.1 的 12 条）

| 原编号 | 一句话 | 判定 | Rev.2 依据锚（原文片段） | 说明 |
|---|---|---|---|---|
| P1-01 | Task 5 Files 缺算子实现 | **清零** | plan:343-344（`Modify: src/docgen/models/shared/operators.ts` / `Modify: src/docgen/models/shared/walk.ts`）、plan:429（`> 波及面：走 opRender 的试点算子（PILOT_TABLE）的 render 同步改签名。AGENT_OPS（sections.ts:348 直调）本步不动，Task 6 收口`） | `PILOT_TABLE` 在仓内存在（`operators.ts:403`），该说明可执行；但 Task 5 与 Task 6 之间的口径问题另记 P1-16 |
| P1-02 | Task 6 测试落点错位 | **清零** | plan:468（`Create: src/docgen/models/shared/test/operators-ref.test.ts`）、plan:476（`Step 1: 写失败测试（operators-ref.test.ts 新建，**不放进 args.test.ts**）`）、plan:494（`Run: node --test src/docgen/models/shared/test/operators-ref.test.ts`） | 落点与命令一致；其中 `vocab quantifier` 一条仍是空桩（见 P0-02） |
| P1-03 | C2 回滚不可行 | **清零** | plan:531-535（两条 `git add`：第一条代码 + `_shared.json` + `doc-node.json`；第二条 `data/docgen/models/agents/jsons/*/_baseline.json` + `data/docgen/models/rules/jsons/*/_baseline.json` + `docs/devworkflows`；无 `2>/dev/null`、无 `data/docs`）、plan:537（`> 产物不入库（.gitignore:33）…回滚口径是「revert 本提交（回退 _baseline.json 与说明）→ 重跑 generate」`）、plan:27（`PowerShell 5 不用 &&，多命令用 ;，不用 2>/dev/null`）、plan:704（风险表回滚列同口径） | 两条基线路径在仓内都存在（agents 18 份、rules 5 份，Glob 实测）；`git add docs/devworkflows`（整目录）可能混入其它任务台账，见 P2-12 |
| P1-04 | Task 7 三处落点不一致 | **清零** | plan:546（`Modify: src/docgen/models/agents/test/operators.test.ts（**三处引用同一路径**，审计 P1-04）`）、plan:570（`Run: node --test src/docgen/models/agents/test/operators.test.ts`）、plan:604（`git add … src/docgen/models/agents/test/operators.test.ts`） | 三处同路径 |
| P1-05 | S-06 无落点 | **未清零（断言恒红）** | 已修部分：plan:153-159（`test('judge 子集两两组合：形状类失败 = 0（S-06）'`，分母 `Object.keys(OPERATORS).filter((id) => OPERATORS[id].kind === 'judge')`）；**缺陷**：过滤条件 `out.filter((f) => f.startsWith('BAD_OP_NODE') 或 f.startsWith('BAD_ARG:$.of')).length === 0`，而每个算子用 `args: {}` 放入，缺必填参数会产出 `BAD_ARG:$.of[0].ofRef:missing`（`args.ts:93`：`if (!(k in value)) { if (a.required) out.push(`BAD_ARG:${path}.${k}:missing`)`；`operators.ts:209`：`const OF_REF: ArgSchema = { ofRef: { type: 'string', required: true } }`）→ 该 finding 以 `BAD_ARG:$.of` 开头，被计入「形状类」→ 断言恒红 | 分母口径已修，但判别式把「缺必填参数」误当「形状不符」；正确写法是只数 `BAD_OP_NODE` 与「参数位本身不是对象」这一类（如 `BAD_ARG:$.of[i]` 精确等长匹配），或给每个算子填最小合法 args |
| P1-06 | S-02 / R2 / R3 无断言 | **未清零（一半为空桩）** | 已修部分：plan:386-388（`test('not 源码内无字面量「不」（R3 / S-02）'… assert.equal(String(OPERATORS.not.render).includes('不'), false)`）；**残留**：plan:390（`test('组合算子中文词与 vocab 中文值交集 = 0（S-02）', () => { /* 黑名单比对 */ })` 为空桩） | TC-13 的两条判据只有 R3 侧可执行，词表黑名单侧仍是空桩 → 该条一半不可核 |
| P1-07 | S-03 缺 `true` 侧 | **清零** | plan:378-380（`test('Demo A：无声明行 → true'… assert.equal(judgeTree(demoA, {...}), true)`）、plan:382-384（`test('Demo A：有声明行 → false'… assert.equal(judgeTree(demoA, {...}), false)`） | 一真一假各一条；`demoA` / `judgeTree` 缺定义见 P1-14 |
| P1-08 | L2 码名口径未定稿 | **清零** | plan:314（`**码名口径定稿（审计 P1-08，取方案①）**：门内做映射——把参数侧 BAD_ARG 中 detail 含 textReason 的 finding 计入 OPERATOR_UNJUDGED。映射表写在 check-expressiveness.mjs 顶部注释，并在 Step 5 加一条断言「同批数据下两个计数相等」`）、plan:327（Expected 含该等值断言） | 二选一已写死为①；等值断言在两计数同源时偏弱，但不影响判据成立，按 P2 记录不另开条 |
| P1-09 | Task 7 Step 3/4 自相矛盾 | **清零** | plan:575（`assertKnownOps 改为按 schema 入口递归：对模型的每个算子容器调用 checkArgs(modelSchema, value, path, ctx)…（**不是**把模型当 schema 传）`）、plan:582-588（`const { op, ...args } = o`；`visit({ op, args }, ctx, 'legacy')`；`> 不加 op 进 args——否则会触发 BAD_OP_NODE（审计 P1-09）`） | 两处措辞已改；但 `'legacy'` 作为第三个实参（path）会污染 origin，另记 P0-10 |
| P1-10 | L1 把 `**` 当已映射 | **清零** | plan:310（`L1：已映射特征 = # 标题 / - 列表 / 表格竖线 / > 引用 / frontmatter --- / 段落。**`**`（加粗）属表外特征**，命中即报 UNMAPPED_STRUCTURE:<file>:<line>（审计 P1-10）`）、plan:289-291（`test('产物含加粗整行 → UNMAPPED_STRUCTURE'… assert.deepEqual(scanStructure([...]), ['UNMAPPED_STRUCTURE:x.md:1'])`） | 与 spec:289 的「表外特征示例」一致，且与 spec §7.1 表的 7 行（含段落）对齐 |
| P1-11 | V-5 弱化 | **清零** | plan:720（`V-5a | C5 前：三组计数可读，归属表在场 | … ATTRIBUTION_MISSING=0`）、plan:721（`V-5b | C5 后（Task 8 出口）：四计数全 0 | UNMAPPED_STRUCTURE=0 OPERATOR_UNJUDGED=0 UNATTRIBUTED_SENTENCE=0 STALE_ATTRIBUTION=0`） | 与 spec S-11～S-14 的「= 0」对齐，且把时点放回 C5 |
| P1-12 | 归属表命令二义 | **清零** | plan:45（File Structure：`attribution.mjs`：产出归属表（唯一入口，无「或 CLI」））、plan:613（`Create: scripts/common/tools/attribution.mjs（**唯一入口**，不再「或 CLI」）`）、plan:641（`Run: node scripts/common/tools/attribution.mjs`） | 单一命令；但 plan:642 仍用 `git status --short output/agents output/rules` 作证据，与 plan:22 自相矛盾，见 P2-10 |

### 10.3 P2 处置核对（Rev.1 的 8 条）

| 原编号 | 判定 | Rev.2 依据锚（原文片段） |
|---|---|---|
| P2-01 | 已处置 | plan:36（`src/docgen/models/shared/test/exitCodes.test.ts | 码表映射测试（不与参数测试混在同一文件） | Task 0 | Create`）、plan:62（`Create: src/docgen/models/shared/test/exitCodes.test.ts`） |
| P2-02 | 已处置 | plan:687-691（`## 依赖顺序（显式，不用分支图形）` + 两行 `Task 0 → Task 1 → Task 2 → Task 3` / `Task 2 → Task 4 → Task 5 → Task 6 → Task 7 → Task 8`） |
| P2-03 | 已处置 | plan:29（`允许本地工作分支，**不建远程分支、不 push**（审计 P2-03）`） |
| P2-04 | 已处置 | plan:42（`check-doc-nodes.test.mjs | 上述两处的负例 | Task 1、Task 2 | **Modify（已存在）**`）、plan:128、plan:214 |
| P2-05 | 已处置 | plan:21（Global Constraints：`每一处「确认失败」的 Expected 必须写成可观察形态：退出码 + 首条 finding / 首行错误含 <CODE> 或 ERR_MODULE_NOT_FOUND`）、plan:98、plan:172、plan:238、plan:306、plan:419、plan:495、plan:571、plan:637 |
| P2-06 | 已处置（残余见 P2-10） | plan:22（`**证据取 npm run agents:baseline:check 与 npm run rules:baseline:check 的首行**——output/ 被 .gitignore:33 忽略，git status 对它恒为空，不能作证据`）、plan:452（`Expected: … agents 18/18 / rules 5/5`）、plan:599、plan:718 |
| P2-07 | 已处置 | plan:54（`tmp/neg-*`：负例夹具根（gitignored），须同时含 `data/docgen/schema/doc-node.json`）、plan:710（风险行：`每个 tmp/neg-* 必须同时含 data/docgen/schema/doc-node.json（审计 P2-07）`） |
| P2-08 | 已处置 | plan:437（`追加一条断言：output/registry/index.json 的 families.operator.entries[] 中四 id 各命中 1 条，且每条含 kind / form / context（审计 P2-08）`）、plan:719（V-4） |

### 10.4 两项升级项处置核对

| # | 升级项 | 判定 | 依据锚（原文片段） |
|---|---|---|---|
| 1 | spec:246 的「9 个新码」定稿 | **已处置** | spec:246（`**登记要求（Q-02）**：上表**全部新增码**必须先登记进 src/docgen/builders/cli/exitCodes.ts 的 exit 1 组（不写死数量，避免后续加码时数字漂移）`）——数字已去掉，与 Rev.2 plan 的 10 个码不再冲突 |
| 2 | `output/` 入库与回滚口径 | **已处置** | plan:22（`output/ 被 .gitignore:33 忽略，git status 对它恒为空，不能作证据`）、plan:537（`产物不入库（.gitignore:33），由 agents:generate / rules:generate 重建；因此回滚口径是「revert 本提交（回退 _baseline.json 与说明）→ 重跑 generate」`）、plan:704（风险表同口径） |

### 10.5 新发现（编号续 Rev.1：P0-09 起、P1-13 起、P2-09 起）

| # | 等级 | 定位 | 问题 | 依据（原文片段） | 建议处置 |
|---|---|---|---|---|---|
| P0-09 | P0 | plan Task 1 Step 5 / Step 6（plan:185-187、plan:198） | 观察形态与门的打印逻辑互斥：`check-doc-nodes` 只在「无 findings」时打印 `ok` 行，有 findings 时只打 stderr 并 exit 1。Step 5 要求「退出码 1 且 `ok` 行含 `BAD_OP_NODE=1`」两者不可能同时成立 → TC-16 / TC-29 的「`ok` 行有 `DEPTH_EXCEEDED=1`」在本 plan 下不可达 | plan:187（`在 check-doc-nodes.test.mjs 追加：注入 { foo: 1 } 到 --root 夹具 → 退出码 1 且 ok 行含 BAD_OP_NODE=1。`）、plan:198（`Expected: 全过；check-doc-nodes ok 行含 BAD_OP_NODE=0 DEPTH_EXCEEDED=0（计数键可见，值随数据）`）；`scripts/common/checks/check-doc-nodes.mjs:129-132`（`if (r.models.some((m) => m.findings.length)) { … console.error(`${f}（${m.name}）`) … process.exitCode = 1 } else console.log(r.text)`） | 改 plan：把两层判据拆开——①`ok` 行判「键可见」（只在全 0 时成立，Step 6 已够）；②负例判「exit 1 + stderr 含 `BAD_OP_NODE:`」；若要断言「计数 = 1」，改为对 `summarize()` 直接做单元断言（不经 CLI），或让门在失败时也打印 `check-doc-nodes 未通过（… BAD_OP_NODE=1 …）` 行并把这个格式写进 plan |
| P0-10 | P0 | plan Task 6 Step 4（plan:582-588） | 适配器把常量字符串 `'legacy'` 当作 `visit` 的 `path` 实参：`visit(node, ctx, path, depth)` 的第三参是路径，`origin` 由它决定（spec §4.6 规则 1：叶子 origin = 模型 JSON 中的路径）。传 `'legacy'` 后所有经旧引擎渲染的句子 origin 恒为 `legacy` → L3 归属表把不同来源的句子都记成同一来源，`UNATTRIBUTED_SENTENCE` 可在没有真实归属的情况下归零（假绿）。另外此处 `ctx` 是 `AgentOpCtx`（`sections.ts:347`），缺 `knownOp` / `opSchema` / `vocab` / `refs`，`visit` 在组合节点上会走空分支 | plan:584（`return visit({ op, args }, ctx, 'legacy').text`）、plan:352（`Produces: … visit(node, ctx, path, depth)`）、plan:588（`不加 op 进 args——否则会触发 BAD_OP_NODE（审计 P1-09）`）；spec:190-192（规则 1 `叶子节点的 origin = 该节点在模型 JSON 中的路径（由调用方传入 ctx.path）`；规则 3 `组合节点的 origin = 自身路径；子节点各自保留自己的 origin`）、spec:329（第 4 步 `查不到 → UNATTRIBUTED_SENTENCE:<file>:<line>:<sentence>`） | 改 plan：Step 4 改为传真实路径（如 `visit({ op, args }, walkCtx, '<段名>.<字段路径>' 或由调用方传入的路径）`），并显式构造 `WalkCtx`（`knownOp` / `opSchema` / `vocab` / `refs` 从 `sections.ts` 现有上下文映射）；Step 5 增一条断言「同一份产物里两个不同字段的 origin 不相等」，防 origin 被写成常量（对应 testcase TC-39 的判别点） |
| P1-13 | P1 | plan Task 4 Step 7（plan:439-452） | 新增四个算子后必须先把索引写回，`index:check` 是「重算并比对」，不写回则磁盘上的 `output/registry/index.json` 仍是旧条目 → Task 4 Step 7 的 `npm run index:check` 与 `npm run check` 必红，Expected「全过」不可达 | plan:447-448（`npm run index:check` / `npm run check`）、plan:452（`Expected: 全过；…`）；`scripts/common/tools/registry-index.mjs:2`（`` `--write` 原子写、稳定排序、无时间戳（两次生成必须同字节）；`--check` 重算比对 ``）、`:69`（`if (out.write === out.check) throw new Error('必须且只能给 --write / --check 之一')`）；`package.json:14-15`（`index:write` / `index:check` 两条独立脚本） | 改 plan：Task 4 Step 7 在 `index:check` 之前加 `npm run index:write`，并把 `output/registry/index.json` 纳入该批说明（它不计入 19 份产物哈希，Global Constraints 已写明）；Step 6 的索引断言改为在 `index:write` 之后读文件 |
| P1-14 | P1 | plan Task 1 Step 1 / Task 4 Step 1 / Task 4（plan:153-159、plan:366-395、plan:410-413） | 断言体依赖多处未定义的测试辅助与导入，按字面执行会以 `ReferenceError` / 未定义标识符失败，Step 2 的「首条失败含期望码」随之失真：`fullCtx`（plan:156）、`OPERATORS`（plan:154，未给 import）、`ctx()`（plan:366、:371、:393）、`deep()`（plan:393-394，只在 Task 1 的 `args.test.ts` 片段里定义）、`demoA` 与 `judgeTree()`（plan:379、:383）、`casesFor()`（plan:411） | plan:156（`const out = checkArgs({ of: { type: 'opNodeList' } }, { of: [{ op: a, args: {} }, { op: b, args: {} }] }, '$', fullCtx)`）、plan:393（`assert.match(visit(deep(33), ctx(), '$').findings.join('|'), /DEPTH_EXCEEDED/)`）、plan:411（`const missing = Object.entries(OPERATORS).filter(([, s]) => s.kind === 'judge' && !casesFor(s.id))`） | 改 plan：在每个测试文件片段顶部写明需要的 `import` 与 helper 定义（`fullCtx = { knownOp, opSchema, vocab, refs: { record: new Set([...]) } }`、`ctx()` 返回完整 `WalkCtx`、`deep(n)` 与 `demoA` 的 JSON、`judgeTree` 的调用方式、`casesFor` 由 `loadCases` 派生），或注明「helper 定义见同文件顶部，不在片段内重复」 |
| P1-15 | P1 | plan Task 4 Interfaces 与 Step 1（plan:352、plan:366-374、plan:393、plan:404） | 接口与断言互斥：Interfaces 把 `VisitResult` 定义为 `{ text, verdict?, origin }`（无 `findings`），而 Step 1 多处读 `r.findings`（`r.findings.some(...)`、`r.findings.join('|')`）。按定义执行 `r.findings` 为 `undefined` → `TypeError`，断言不可执行；若按测试需要加 `findings`，则 `VisitResult` 与 spec §4.6 的接口不一致（spec 未列该字段） | plan:352（`Produces: VisitResult { text, verdict?, origin }；visit(node, ctx, path, depth)`）、plan:367（`assert.ok(r.findings.some((f) => f.startsWith('JUDGE_MISSING')), r.findings.join('|'))`）、plan:372-373（`r.findings.some(...)` / `assert.equal(r.text, '')`）；spec:179-186（`export interface VisitResult { text: string; verdict?: boolean; origin: string }`） | 改 plan：二选一并写死——①`VisitResult` 增 `findings: string[]`，并同步在 spec §4.6 的接口里加该字段（须 spec 作者改，属升级项）；②保留 `visit` 返回 `{ text, findings }`，另出 `evaluate()` 只返回 `{ text, verdict, origin }`，测试按各自契约断言。plan 侧至少要把 Step 1 的断言对象写清 |
| P1-16 | P1 | plan Task 5 Step 3与 Task 6 Step 4 之间（plan:497-499、plan:579-588） | 顺序与依赖窗口：Task 5 按 spec §3.2 把 args 键改名（`field` / `by` / `path` / `line` → `ref`，必要时改用 `of` / `by`），但此阶段旧引擎 `sections.ts:348` 仍直调 `AGENT_OPS[o.op](o, ctx)` 并传入扁平的旧键对象；Task 6 才换成 `visit` 适配器。plan 未写明 Task 5 期间旧引擎如何读到新键名 → 产物文本可能整体走空/错位，Task 5 重签的基线本身就是坏值，Task 6 Step 5 的 `agents 18/18`（相对 Task 5 基线）可能不可达 | plan:497-499（`按 spec §3.2：field / by / path / line 退化为 ref；需要区分时用两个键名（of / by）。**逐算子列映射表**，改名不改义。`）、plan:429（`AGENT_OPS（sections.ts:348 直调）本步不动，Task 6 收口`）、plan:579-585（Task 6 才把 `renderObs` 改为 `visit({ op, args }, …)`）、plan:599（`Expected: 全过；agents 18/18（适配器只换调用路径，不改文本）。`）；`sections.ts:348`（`const renderObs = (o: Observable): string => (AGENT_OPS[o.op] ? AGENT_OPS[o.op](o, ctx) : '')`） | 改 plan：在 Task 5 Step 3 明确「本批同时在 `operators.ts` 的 render 里兼容旧扁平键（读 `o.of ?? o.field` 一类），或在 `sections.ts` 先加一层扁平→`{op,args}` 的转换」，并给一条判据「Task 5 前后 18 份产物只按映射表变化、无空标签/空引用」；否则把 Task 6 的产物比较基准改为「Task 5 提交的 HEAD」并在 plan 里写明 |
| P2-09 | P2 | plan Task 5 Step 6（plan:527） | 判据「`DEPRECATED_ARG_TYPE` 计数 = 0」没有对应的计数键（`KEYS` 只补了 `BAD_OP_NODE` / `DEPTH_EXCEEDED`），只能以「stderr 不出现该码」间接观察 | plan:527（`Expected: 全过，且数据里已无旧类型（DEPRECATED_ARG_TYPE 计数 = 0）`）、plan:183（`KEYS` 追加 `'BAD_OP_NODE'`、`'DEPTH_EXCEEDED'`） | 建议：把该判据写成「`npm run check` 的 `check-doc-nodes` 段 stderr 不出现 `DEPRECATED_ARG_TYPE:`」，或给 `KEYS` 增该键；影响：执行者按「计数 = 0」找数字会找不到，可能自造判据；状态：未做 |
| P2-10 | P2 | plan Task 7 Step 3（plan:642） | 与 Global Constraints 自相矛盾：plan:22 明写 `git status` 对 `output/` 恒为空、不能作证据，Step 3 仍用 `git status --short output/agents output/rules` 判「产物未动」 | plan:642（`Expected: 写出 output/registry/attribution.json；git status --short output/agents output/rules 无新增改动（产物未动）。`）、plan:22（`output/ 被 .gitignore:33 忽略，git status 对它恒为空，不能作证据`） | 建议：Step 3 改为「跑 `npm run agents:baseline:check` / `rules:baseline:check`，两条首行均为 `agents 18/18` / `rules 5/5`」；影响：现写法恒真，归属表生成过程若意外改写产物也看不出来；状态：未做 |
| P2-11 | P2 | plan Task 4 Interfaces 与各调用点（plan:352、plan:366、plan:584） | `visit` 形参个数不一致：Interfaces 写 `visit(node, ctx, path, depth)`（四参），调用点多为三参（`visit({...}, ctx(), '$')` / `visit({ op, args }, ctx, 'legacy')`），`depth` 缺省值未定义 | plan:352（`visit(node, ctx, path, depth)`）、plan:366（`visit({ op: 'allOf', args: … }, ctx(), '$')`）、plan:393（`visit(deep(33), ctx(), '$')`）、plan:584（`visit({ op, args }, ctx, 'legacy')`） | 建议：写死「`depth` 缺省 1」或统一为三参 + 内部维护；影响：`checkOpNode` 与 `visit` 的深度口径可能各写一套，回到 P0-04 的老问题；状态：未做 |
| P2-12 | P2 | plan Task 5 Step 7（plan:533） | `git add docs/devworkflows` 是整目录，会把其它任务的台账一起卷进 C2 提交，破坏「一批一提交、回滚粒度」 | plan:533（`git add data/docgen/models/agents/jsons/*/_baseline.json data/docgen/models/rules/jsons/*/_baseline.json docs/devworkflows`）、plan:19（`每批一个提交，不跨批`） | 建议：改为精确路径 `docs/devworkflows/<任务目录>/gate-record.md`；影响：C2 回滚会连带回退别的任务记录；状态：未做 |
| P2-13 | P2 | plan Task 5 Step 5 第 1 小步（plan:507） | 说明粒度需含「每个产物 id」：`baseline-note` 用 `mentionsId` 逐 id 整词匹配，只写算子名不会命中 18 个席 id → 仍然 `BASELINE_NO_NOTE` | plan:507（`1. 先建 docs/devworkflows/<任务目录>/gate-record.md，逐 id 写变更说明（哪几个算子、哪几份产物、改名前后对照）`）；`scripts/common/checks/check-baseline-note.mjs:22-25`（`function mentionsId(text, id) … return new RegExp(...).test(text)`）、`:40`（`const note = isChanged && mentionsId(String(notes ?? ''), f.id) ? 'mentioned' : ''`） | 建议：写明「逐 id」= 逐 `_baseline.json` 所属目录名（18 席 + 5 规则），并给一条自查（`baseline-note ok（23 份 baseline / 相对 HEAD 变更 N 份且均有说明）`）；影响：只写算子名时 23 份全部报未说明，Task 5 Step 5 的 Expected 不可达；状态：未做 |

### 10.6 复审结论

- **P0 = 4 条**：P0-02（13 处测试空桩）、P0-05（Task 7 的「全过」与「允许 `UNATTRIBUTED_SENTENCE` > 0」互斥）、P0-09（新：`ok` 行与 exit 1 互斥）、P0-10（新：`'legacy'` 当 path，origin 被写成常量 → L3 可假绿）。
- **P1 = 6 条**：P1-05（S-06 断言过滤条件恒红）、P1-06（S-02 词表侧仍是空桩）、P1-13（新：Task 4 Step 7 缺 `index:write`）、P1-14（新：helper / import 未定义）、P1-15（新：`VisitResult` 无 `findings` 却断言 `r.findings`）、P1-16（新：Task 5→6 旧引擎读新键名，`agents 18/18` 可能不可达）。
- **P2 = 13 条**：Rev.1 的 8 条全部处置（P2-06 有余项转 P2-10）；新记 5 条（P2-09～P2-13）。
- **判定：仍打回，不可进入执行。** 判据：P0 = 4 > 0。其中 P0-09 与 P0-10 会让「门的证据」与「归属的真实性」双双失真，属于判据层问题；P0-02 让 13 条步骤的「实现前红」仍无法成立；P0-05 让本 plan 的终点（Task 7 之后）必然 `npm run check` 红，而清零被放在不执行的 Task 8。
- 进展认定（与 Rev.1 对账）：P0 8 条中 **6 条真清零**（01/03/04/06/07/08）、2 条未清（02/05）；P1 12 条中 **10 条清零**（01/02/03/04/07/08/09/10/11/12）、2 条未清（05/06）；P2 8 条 **8 条已处置**；两项升级项 **2/2 已处置**。新增 9 条（P0-09、P0-10、P1-13～P1-16、P2-09～P2-13）。
- 计数一致：本节判定 = 8（P0）+ 12（P1）+ 8（P2）+ 2（升级项）= 30 项；新增 9 条另计。三类新问题合计：P0 2 + P1 4 + P2 5 = 11 条。

### 10.7 放行条件（全部满足才进执行轮）

1. P0-02 清零：13 处空桩改成真断言，且每处 Step 2 的 Expected 与断言实际失败形态一致。
2. P0-05 清零：Task 7 的 Expected 改为「门在、三组计数可读、红点即清单」，并删掉同句的「全过」；或明确「L3 门在 C5 前不进 `npm run check`」。
3. P0-09 清零：`ok` 行只用于「全 0 可见」，负例只判「exit 1 + stderr 含码」，或门在失败时也打印含计数的行并写进 plan。
4. P0-10 清零：Task 6 Step 4 传真实路径与完整 `WalkCtx`，并补「不同字段 origin 不相等」断言。
5. P1-05 清零：S-06 断言判别式改为只数形状类（排除「缺必填参数」），或给每对算子填最小合法 args。
6. P1-06 清零：词表黑名单那条改成真断言。
7. P1-13～P1-16 清零（`index:write`、helper 定义、`VisitResult` 契约、Task 5→6 键名兼容/基准）。
8. P2-09～P2-13 由 plan 作者给出「改 / 不改」的书面结论（不阻断，但需留结论）。

### 10.8 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文片段） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | 新码 10 个且带长度断言 | plan:66（`Produces: 下列 10 个码在 exitCodeFor 下返回 1`）、plan:91（`assert.equal(NEW_CODES.length, 10)`） | `node --test src/docgen/models/shared/test/exitCodes.test.ts` → exit 0 |
| 2 | 13 处空桩仍在 | plan:232、:300、:376、:390、:401-404、:489、:565、:629-631（各为 `() => {}` 或含注释的空体） | 检索式 `\(\) => \{\}` 在 plan 内命中数 ≥ 13；实现前逐文件 `node --test` 应 exit 1 |
| 3 | `ok` 行只在无 findings 时打印 | `scripts/common/checks/check-doc-nodes.mjs:129`（`if (r.models.some((m) => m.findings.length)) {`）、`:132`（`} else console.log(r.text)`）；plan:187（`退出码 1 且 ok 行含 BAD_OP_NODE=1`） | `node scripts/common/checks/check-doc-nodes.mjs --root tmp/neg-badnode` → stderr 有码、stdout 无 `ok` 行 |
| 4 | `'legacy'` 被当作 path | plan:584（`return visit({ op, args }, ctx, 'legacy').text`）、plan:352（`visit(node, ctx, path, depth)`）；spec:190（`叶子节点的 origin = 该节点在模型 JSON 中的路径（由调用方传入 ctx.path）`） | Task 6 后抽查 3 条产物句：`output/registry/attribution.json` 的 `origin` 不应出现常量 `legacy` |
| 5 | `index:check` 是重算比对 | `scripts/common/tools/registry-index.mjs:2`（`` `--check` 重算比对 ``）、`:69`（`必须且只能给 --write / --check 之一`）；plan:447-448（Step 7 只跑 `index:check`） | 加四算子后先 `npm run index:write` 再 `npm run index:check` → exit 0 |
| 6 | S-06 断言把缺参算进形状类 | plan:157（`out.filter((f) => f.startsWith('BAD_OP_NODE') 或 f.startsWith('BAD_ARG:$.of')).length`）、`args.ts:93`（`if (a.required) out.push(`BAD_ARG:${path}.${k}:missing`)`）、`operators.ts:209`（`{ ofRef: { type: 'string', required: true } }`） | `node --test src/docgen/models/shared/test/args.test.ts` 该条 → 期望为红（当前设计下恒红） |
| 7 | `VisitResult` 无 `findings` 但断言读取 | plan:352（`VisitResult { text, verdict?, origin }`）、plan:367（`r.findings.some(...)`）；spec:179-186（接口仅三字段） | `node --test src/docgen/models/shared/test/compose.test.ts` → 若按 Interfaces 实现则 TypeError |
| 8 | 基线说明需命中每个 id | `check-baseline-note.mjs:22-25`（`mentionsId`）、`:40`（`mentionsId(String(notes ?? ''), f.id)`）；plan:507（`逐 id 写变更说明`） | Task 5 后 `npm run check` → `baseline-note ok（23 份 baseline / 相对 HEAD 变更 N 份且均有说明）` |
| 9 | 两处基线路径存在 | Glob `data/docgen/models/agents/jsons/*/_baseline.json` 命中 18；`data/docgen/models/rules/jsons/*/_baseline.json` 命中 5；plan:533（两条 `git add` 的第二条含这两个 glob） | `(Get-ChildItem data/docgen/models/*/jsons/*/_baseline.json).Count` → 23 |

## 11 复审（第 3 轮）：真实断言与 L3 双模式后的核对

> 席位：`reviewer-audit`（同一实例续审）；日期：2026-12-01。
> 审计对象：`docs/superpowers/plans/2026-12-01-operator-composition-arg-contract.md`（本轮版本：新增「测试 helper 约定」节；Task 3 测试改用 `runGate`；Task 4 补 `index:write`；Task 5 增 Step 4b 与 `sections.ts` 读键；Task 6 Step 4 去掉第三参数；Task 7 引入 `--report` / `--check` 双模式）；spec 本轮只改 §4.6（`VisitResult` 增 `findings`）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，2026-12-01 第 3 轮时点；testcase 未变（44 条）。
> 回答目标：Rev.2 遗留的 P0-02/05/09/10 与 P1-05/06/13/14/15/16 是否清零；Rev.2 的 P2 是否仍挂；有无新问题。
> 判定口径：同前（P0 阻断 / P1 应修 / P2 建议）。「清零」= 有可执行落点且 Expected 可达。
> 命令声明：本轮未执行任何命令；所有实证为 `path:line` + 原文片段（plan 行号指本轮 plan）。
> 越界声明：本节只写本文件；未改 plan / spec / testcase / 源码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。
> 格式修订（本轮）：按 `npm run check` 报的唯一一处（`:96`，表头 6 列、该行 5 列），把该行 `依据` 单元格里的 `∈`、花括号、`…` 与多余代码段改为纯文本陈述，编号/等级/结论/依据内容未改；全文表格列数已复查。

### 11.1 P0 逐条判定（4 条）

| 原编号 | 一句话 | 判定 | Rev.3 依据锚（原文片段） | 说明 |
|---|---|---|---|---|
| P0-02 | 13 处测试空桩 | **清零** | plan:274-288（Task 2 两条：`assert.equal(r.status, 1)` + `assert.match(r.stderr, /BAD_ARG:doc-node\.paramMode/)`）、plan:345-361（Task 3 四条，含「扫描 0 个产物」的真实 `spawnSync` 断言）、plan:419-466（compose 九条）、plan:472-497（`walk.test.ts` 四条，含 `assert.equal(leaf.origin, 'never[0].predicates[0]')`）、plan:503-506（fixtures 一条）、plan:574-588（operators-ref 三条）、plan:664-680（Task 6 三条）、plan:739-766（Task 7 四条）；检索 `\(\) => \{\}` 与「仅注释的测试体」在 plan 内 **0 命中** | 13 处均有断言体，且 Step 2 的 Expected 形态统一为「exit 1 + 首条含码 / `ERR_MODULE_NOT_FOUND`」（plan:21）；判别力残余另见 P1-17 |
| P0-05 | L3「全过」与「允许缺口」互斥 | **未清零** | 已修部分：plan:783-792（`--report` 恒 0 / `--check` 有红即 1 的两模式表，且 `ATTRIBUTION_MISSING` 两模式都红）、plan:797-800（Step 5 跑 `--report` 并期望 `check 全部通过`）、plan:865（V-5a）；**未清部分**：①`scripts/check-all.mjs` 用哪个模式没有写死——Task 3 的接线是 `runCheck('expressiveness', ...)`（plan:379，无模式参数），Task 7 的 Files 只有 `attribution.mjs` / `check-expressiveness.mjs` / `check-expressiveness.test.mjs`（plan:727-730），**不含 `scripts/check-all.mjs`**，故「Task 7 接入 check 时切 report」没有改动落点；②风险表仍写「Task 7 后进 check 但允许红，台账记「未就绪」」（plan:854），与「report 恒 0、check 全过」相反；③spec 未同步双模式：`UNATTRIBUTED_SENTENCE` 的出口仍记为 exit 1（spec:236），spec 全文无 `--report` 命中，plan 的 report 模式缺 spec 授权 | 双模式的方向解决了互斥的一半，但「谁传模式、默认哪个、check-all 传什么、spec 是否承认」四处都缺落点；照现状执行，Task 7 Step 5 的 `npm run check` 仍可能因 L3 缺口而红 |
| P0-09 | `ok` 行与 exit 1 互斥 | **未清零（原样保留）** | plan:236（`在 check-doc-nodes.test.mjs 追加：注入 { foo: 1 } 到 --root 夹具 → 退出码 1 且 ok 行含 BAD_OP_NODE=1。`）、plan:247（`Expected: 全过；check-doc-nodes ok 行含 BAD_OP_NODE=0 DEPTH_EXCEEDED=0`）；`scripts/common/checks/check-doc-nodes.mjs:129-132`（`if (r.models.some((m) => m.findings.length)) { … process.exitCode = 1 } else console.log(r.text)`） | 本轮的双模式只加在 `check-expressiveness`，`check-doc-nodes` 的负例仍要求「exit 1 且 ok 行有计数 1」，与它的打印分支互斥；TC-16 / TC-29 的「`ok` 行有 `=1`」仍不可达 |
| P0-10 | `'legacy'` 当 path，origin 成常量 | **未清零（换成了缺参）** | plan:697-703（`const renderObs = (o: Observable): string => { const { op, ...args } = o as Record<string, unknown>; return visit({ op, args }, ctx).text }`，注「`visit` 的第三参数是**节点路径**（用于 `origin`），不得传模式名或其它字符串（审计 P0-10）」）、plan:413（`visit(node, ctx, path, depth)`）；`sections.ts:347`（`const ctx: AgentOpCtx = { fieldLabel, recLabel, renderObs: (o) => renderObs(o) }`）、`walk.ts:6-14`（`WalkCtx` 需 `knownOp` / `opSchema` / `vocab` / `refs`） | 错误常量已删，但改成**不传路径**：第三参缺省 → `origin` 无值或落默认值，归属仍不可信；且传入的 `ctx` 是 `AgentOpCtx`（只有三个字段），`visit` 内首次 `ctx.knownOp(op)` 即 TypeError。Task 6 Step 5 的「`npm run check` 全过、`agents 18/18`」不可达 |

### 11.2 P1 逐条判定（6 条）

| 原编号 | 一句话 | 判定 | Rev.3 依据锚（原文片段） | 说明 |
|---|---|---|---|---|
| P1-05 | S-06 断言恒红 | **清零** | plan:200-208（`const shapeFail = (out: string[]) => out.filter((f) => f.startsWith('BAD_OP_NODE') 或 /^BAD_ARG:\$\.of(\[\d+\])?$/.test(f))`，随后 `assert.deepEqual(shapeFail(out), [], `${a}+${b}`)`）、plan:216（口径注：`args: {}` 的 required 缺失归语义侧，不计入形状侧） | 正则整串锚定，`BAD_ARG:$.of[0].args.ofRef:missing` 不再命中；分母仍只取 `kind === 'judge'`（plan:201） |
| P1-06 | S-02 词表侧空桩 | **清零** | plan:455-461（`const vocabZh = new Set(Object.values(JSON.parse(readFileSync('data/docgen/models/agents/jsons/_shared.json', 'utf8')).vocab).flatMap((t: any) => Object.values(t).map(String)))`；`comboZh` 取四算子 `render` 源码的中文段；`assert.deepEqual(comboZh.filter((w) => vocabZh.has(w)), [])`） | 两断言都在（R3 见 plan:451-453），可执行 |
| P1-13 | Task 4 缺 `index:write` | **清零** | plan:540-541（`npm run index:write` 在 `npm run index:check` 之前）、plan:530（Step 6 的条目断言） | 索引写入与校验顺序正确 |
| P1-14 | helper 未定义 | **未清零（定义与契约不符）** | 已修部分：plan:36-76（`fullCtx` / `ctx()` / `deep()` / `demoA` / `judgeTree` / `casesFor` / `runGate` 都有定义）；**缺陷**：plan:41（`vocab: new Set(), paths: new Set(), paramMode: 'strict',`）——`vocab` 被定义成 `Set`，而 `WalkCtx.vocab` 是函数（`walk.ts:11`：`vocab: (table: string, key: string) => string`）→ `visit` 内 `ctx.vocab(...)` 会抛 `TypeError: ctx.vocab is not a function`；受影响断言：plan:427-428、432-434、464-465、473-476、480-483、486-487、494-495 | helper 存在但不满足 `WalkCtx` 契约，`visit` 系断言仍不可执行；`record` / `seat` / `trigger` / `duty` 用 `Set`、`shared` 用 `Map` 也与 `RefCtx.shared` 的两段式 `has('表.key')` 口径需对齐（`args.ts:33`） |
| P1-15 | `VisitResult` 无 `findings` | **清零** | spec:183（`findings: string[]           // 该节点及其子树产生的错误码；与 text 同一次遍历产出`）、spec:179-184（接口四字段）；plan:413（Interfaces 仍写三字段，但 spec 为准，`r.findings` 断言成立） | spec 已加字段；plan:413 的 Interfaces 描述未同步（三字段），属措辞，见 P2-17 |
| P1-16 | Task 5→6 旧引擎读不到新键 | **未清零（判据不可观察）** | 已修部分：plan:561（Files 增 `sections.ts`，注「只改读键：旧键 → 新键；执行路径不动」）、plan:603-606（Step 4b 正文）；**缺陷**：plan:607-612（Step 4b 的 Run 为 `npm run agents:check` / `npm run rules:check`，Expected 写「两条均 exit 0；产物与 Step 5 重签后的形态一致（本步不单独产出新文本）」）——①Expected 引用**后续** Step 5 的形态，当期不可判；②`agents:check` / `rules:check` 是「生成结果与已存产物比对」（`package.json:27`：`"agents:check": "node src/docgen/builders/cli.ts generate --kind agent --check"`），键名改动后文本必然变化 → 应为 exit ≠ 0，「exit 0」与实际口径相反 | 结构补上了，判据却写反：应改判「Step 4b 后 `agents:check` 的差异**只**来自映射表所列键、无空标签/空引用」，或把该步并入 Step 5 一次比对 |
| P1-17 | （新）B-11 判别力不足 | **未清零** | plan:437-441（`const probe = { op: 'not', args: { of: { op: 'blankNeg', args: {} } } }; const r = visit(probe, { ...fullCtx, knownOp: () => true, opSchema: () => ({}) }, '$')`）；testcase:107（TC-11：`两个都报 findings 含 NEG_UNSUPPORTED:`，判别点「判 `=== ''` 的实现只过一半（纯空白串逃逸），必须两例都对」）；spec:262（B-11：`trim() === ''`，含空串与纯空白） | 只落「纯空白」一例，缺「空串」一例；且 `blankNeg` 未登记，`not` 取不到它的 `renderNeg` → 无论实现判 `=== ''` 还是 `trim() === ''` 都报 `NEG_UNSUPPORTED`，该断言不能证明空白串被特判 |
| P1-18 | （新）Task 3 前向引用 `--report` | **未清零** | plan:358（Task 3 的测试跑 `check-expressiveness.mjs` 时带 `'--report'`）、plan:356-361（Expected `assert.equal(r.status, 1)` 且 `扫描 0 个`）、plan:789-790（`--report` / `--check` 在 Task 7 才定义）、plan:369-379（Task 3 的 Step 3/4 未定义任何模式参数） | Task 3 阶段该标志不存在：参数解析要么报未知参数并退出 2，要么把 `--report` 当 `--root` 的值 → 该断言在 Task 3 的失败形态与 Step 2 的 Expected（`ERR_MODULE_NOT_FOUND`）不一致；若在 Task 3 提前实现模式，则 Task 7 的模式表失去「Task 7 接入 check」的含义 |

### 11.3 Rev.2 的 P2 仍未处置（4 条）

| 原编号 | 判定 | Rev.3 依据锚（原文片段） | 建议处置 |
|---|---|---|---|
| P2-09 | 未处置 | plan:636（`Expected: 全过，且数据里已无旧类型（DEPRECATED_ARG_TYPE 计数 = 0）`）；`KEYS` 只补 `BAD_OP_NODE` / `DEPTH_EXCEEDED`（plan:232） | 改判「stderr 不出现 `DEPRECATED_ARG_TYPE:`」，或给 `KEYS` 增该键 |
| P2-10 | 未处置 | plan:777（`Expected: 写出 output/registry/attribution.json；git status --short output/agents output/rules 无新增改动（产物未动）`）对 plan:22（`output/` 被 `.gitignore:33` 忽略，`git status` 对它恒为空，不能作证据） | 改判两条 `baseline:check` 首行 |
| P2-12 | 未处置 | plan:642（`git add data/docgen/models/agents/jsons/*/_baseline.json data/docgen/models/rules/jsons/*/_baseline.json docs/devworkflows`） | 改为精确路径 `docs/devworkflows/<任务目录>/gate-record.md` |
| P2-11 | 未处置（并新增 spec 侧证据） | plan:413（`visit(node, ctx, path, depth)`）对 spec:186（`export function visit(node: DocNode, ctx: VisitCtx): VisitResult`）与 spec:191（`叶子节点的 origin = …由调用方传入 ctx.path`） | 三处统一：或 spec 写 `visit(node, ctx, path, depth)`，或 plan 改 `ctx.path`；否则「路径怎么传」仍有两套说法 |
| P2-13 | 已处置 | plan:616（`逐 id 写变更说明（哪几个算子、哪几份产物、改名前后对照）`）；`check-baseline-note.mjs:22-25`（`mentionsId` 整词匹配）、`:40`（按 `f.id` 逐份匹配） | 保持；执行时确认 23 个 id 逐条出现 |

### 11.4 复审结论

- **P0 = 3 条**：P0-05（双模式缺落点与 spec 授权）、P0-09（`ok` 行与 exit 1 仍互斥）、P0-10（改后变成不传路径 + `ctx` 不满足 `WalkCtx`）。
- **P1 = 4 条**：P1-14（`vocab` 定义与 `WalkCtx` 契约不符）、P1-16（Step 4b 的 Expected 前向引用且 `agents:check` 口径写反）、P1-17（B-11 只一例且不可判别）、P1-18（Task 3 前向引用 `--report`）。
- **P2 = 4 条仍未处置**（P2-09 / P2-10 / P2-12 / P2-11），P2-13 已处置。
- **判定：仍打回，不可进入执行。** 判据：P0 = 3 > 0。其中 P0-10 会让 Task 6 的测试与 `npm run check` 直接抛错，P0-09 让 TC-16/TC-29 的判据仍不可达，P0-05 让 Task 7 的收口命令仍可能红。
- 进展认定：Rev.2 遗留的 10 条中 **清 5 条**（P0-02、P1-05、P1-06、P1-13、P1-15）、**未清 5 条**（P0-05、P0-09、P0-10、P1-14、P1-16）；新增 2 条（P1-17、P1-18）；P2 侧 5 条中清 1（P2-13）、仍挂 4（P2-09、P2-10、P2-11、P2-12）。
- 计数一致：本节判定 = 10（Rev.2 遗留）+ 2（新增）= 12 项，另有 P2 4 项；三张表实列 4 + 8 + 5 = 17 行。

### 11.5 放行条件（全部满足才进执行轮）

1. P0-05 清零：在 Task 7 的 Files 增 `scripts/check-all.mjs`，写死 `runCheck('expressiveness', '--report', …)`；删掉或改写风险表 plan:854 的「允许红」；由 spec 作者在 §6.1 / §7.3 补「`--report` 模式（只报计数、退出 0）」或删除该模式（二者取一，本席不裁）。
2. P0-09 清零：Task 1 Step 5 改为「exit 1 + stderr 含 `BAD_OP_NODE:`」；若要断言「计数 = 1」，改为对 `summarize()` 单测或在门失败时也打印含计数的行并写进 plan。
3. P0-10 清零：Task 6 Step 4 传真实节点路径（如 `visit({ op, args }, walkCtx, path)`），并把 `AgentOpCtx` 映射成完整 `WalkCtx`（`knownOp` / `opSchema` / `vocab` / `refs`）；补一条「两个不同字段的 origin 不相等」断言。
4. P1-14 清零：`fullCtx.vocab` 改为函数（如 `(t, k) => shared[t]?.[k] ?? k`），`shared` 的形态与 `args.ts:33` 的 `has('表.key')` 对齐。
5. P1-16 清零：Step 4b 的 Expected 改为当期可判（差异只来自映射表所列键、无空标签/空引用），或并入 Step 5 一次比对。
6. P1-17 清零：补「空串」与「纯空白」两例，且两例都用**已登记**的临时算子，使「无 `renderNeg`」与「空白 `renderNeg`」可区分。
7. P1-18 清零：Task 3 的测试不带 `--report`（按默认或用 Task 3 已定义的参数），或把模式定义前移到 Task 3 并在 Task 7 只切默认值。
8. P2-09 / P2-10 / P2-11 / P2-12 由 plan 作者给出「改 / 不改」的书面结论（不阻断）。

### 11.6 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文片段） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | plan 已无空测试体 | plan:274-288、345-361、419-466、472-497、503-506、574-588、664-680、739-766（均为含 `assert` 的测试体）；检索 `\(\) => \{\}` → 0 命中 | 检索式 `\(\) => \{\}` 在 plan 内命中 0；逐文件 `node --test` 实现前应 exit 1 |
| 2 | 双模式已写但接线缺 | plan:789-790（两模式表）、plan:379（`runCheck('expressiveness', ...)` 无模式参数）、plan:727-730（Task 7 Files 无 `check-all.mjs`）、plan:854（`Task 7 后进 check 但允许红`） | Task 7 后 `npm run check` → 期望 `check 全部通过`；若仍红即为本项未清 |
| 3 | `ok` 行只在无 findings 时打印 | `scripts/common/checks/check-doc-nodes.mjs:129-132`；plan:236（`退出码 1 且 ok 行含 BAD_OP_NODE=1`） | `node scripts/common/checks/check-doc-nodes.mjs --root tmp/neg-badnode` → stderr 有码、stdout 无 `ok` 行 |
| 4 | Task 6 适配器仍缺路径与 ctx | plan:697-703（`visit({ op, args }, ctx).text` + 注「第三参数是节点路径」）、plan:413（四参签名）、`sections.ts:347`（`AgentOpCtx` 三字段）、`walk.ts:6-14`（`WalkCtx` 含 `knownOp` / `opSchema` / `vocab` / `refs`） | `node --test src/docgen/models/agents/test/operators.test.ts` → 若按现状实现则 TypeError |
| 5 | `fullCtx.vocab` 是 Set 而非函数 | plan:41（`vocab: new Set(), paths: new Set(), paramMode: 'strict',`）、`walk.ts:11`（`vocab: (table: string, key: string) => string`） | `node --test src/docgen/models/shared/test/walk.test.ts` → 若 helper 不改则 `ctx.vocab is not a function` |
| 6 | Step 4b 的 Expected 引用后续步骤 | plan:607-612（`npm run agents:check` / `npm run rules:check`，Expected `两条均 exit 0；产物与 Step 5 重签后的形态一致（本步不单独产出新文本）`）、`package.json:27`（`"agents:check": "node src/docgen/builders/cli.ts generate --kind agent --check"`） | Step 4b 单独跑 `npm run agents:check` → 观察 exit 码与差异清单是否只含映射键 |
| 7 | B-11 只一例且不可判别 | plan:437-441（`{ op: 'blankNeg', args: {} }` + `knownOp: () => true`）、testcase:107（TC-11 两例判别点）、spec:262（B-11 `trim() === ''`，含空串与纯空白） | 两例（空串 / 纯空白）各跑一次；若只写 `=== ''` 实现，纯空白例应红 |
| 8 | Task 3 前向引用 `--report` | plan:358（Task 3 测试带 `'--report'`）、plan:789-790（模式在 Task 7 定义） | 在 Task 3 时点单独跑该测试 → 观察是否为「未知参数」而非 `ERR_MODULE_NOT_FOUND` |
| 9 | spec 已加 `findings`、未加 report 模式 | spec:183（`findings: string[]`）、spec:236（`UNATTRIBUTED_SENTENCE` 行：出口 exit 1）；对 spec 检索 `report` → 0 命中 | `Select-String -Path docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md -Pattern 'report'` → 0 命中 |

## 12 终审（第 4 轮）：逐条判定与未决清单

> 席位：`reviewer-audit`（同一实例终审）；日期：2026-12-01。
> 审计对象：本轮 plan（Task 1 Step 5 拆两条、Task 3 去 `--report`、Task 5 增 Step 5b、Task 6 构造 `WalkCtx`、Task 7 增 Step 4b 与双模式表、helper 节改 `vocab`）；spec 本轮改 §7.3（新增「两种模式」表）。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，2026-12-01 第 4 轮时点；testcase 未变（44 条）。
> 回答目标：Rev.3 遗留的 P0-05/09/10 与 P1-14/16/17/18 是否清零；是否仍有阻断项；若仍有 P0，交用户裁决的分歧点是什么。
> 判定口径：同前。本节对每一项只给「清零 / 未清零」，未清零写明 plan 的哪一处仍不满足。
> 命令声明：本轮未执行任何命令；实证为 `path:line` + 原文片段。
> 越界声明：本节只写本文件；未改 plan / spec / testcase / 源码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。
> 格式自查：本轮未收到本文件的列数报错；新增三张表按 4 列与 4 列撰写，单元格内无竖线字符。
> 上一节的时效注记：§11.6 第 9 行「spec 未加 report 模式」在 Rev.4 已不成立——spec:324-328 已补「两种模式」表，本轮按新文重判（见 §12.1）。

### 12.1 P0 逐条判定（3 条）

| 编号 | 判定 | 依据锚（原文片段） | 说明 |
|---|---|---|---|
| P0-05 | **清零** | plan:802-813（`Step 4b: 以 report 模式接入 check-all`，逐字给出 `runCheck('expressiveness', 'common/checks/check-expressiveness.mjs', /^expressiveness ok/)`，并注「不带 `--check`——`--check` 只在 Task 8 出口切换」）、plan:376（`脚本默认模式即 --report（退出码恒 0…）`）、plan:886（风险行改为「Task 7 以 --report 接入（退出码恒 0）；Task 8 出口切 --check」）、spec:324-328（`**两种模式**（避免「有缺口」与「门全过」互斥）`；`--report`（默认）恒 0，`ATTRIBUTION_MISSING` 与「扫描 0 个」除外） | 三处缺口（check-all 落点 / 风险表口径 / spec 授权）均已补；Task 7 的 `npm run check` 与「允许缺口」不再互斥 |
| P0-09 | **清零** | plan:236-239（`在 check-doc-nodes.test.mjs 追加两条（审计 P0-09：门在有 findings 时不打印 ok 行，故不能要求「exit 1 且 ok 行含 =1」）：1. 注入 { foo: 1 } … 退出码 1，stderr 含 BAD_OP_NODE:；2. 干净夹具（零注入）→ 退出码 0，stdout 的 ok 行含 BAD_OP_NODE=0 DEPTH_EXCEEDED=0`）、plan:250（Step 6 只要求 `ok` 行含 `=0`） | 两条判据各自可观察，且与门的打印分支一致 |
| P0-10 | **未清零（默认路径未定义）** | 已修部分：plan:708-715（`// sections.ts 现有 ctx 是 AgentOpCtx…不能直接传给 visit；这里构造 WalkCtx` + `knownOp` / `opSchema` / `vocab: (table, key) => M.vocab[table]?.[key] ?? key` / `refs: buildRefs(M)`）；**残留**：plan:718（`return visit({ op, args }, walkCtx).text`）与 plan:722（`visit 的第三参数是**节点路径**（用于 origin），此处省略即由 visit 按默认路径生成（审计 P0-10）`）——「默认路径」的生成规则全文未定义；spec:191 规则 1 明确 `叶子节点的 origin = 该节点在模型 JSON 中的路径（由调用方传入 ctx.path）` | `ctx` 类型问题已解决；但 origin 的来源仍未定：若默认值为常量（如 `$`），同一份产物里所有算子句的 origin 相同 → `UNATTRIBUTED_SENTENCE` 可在归属无区分度时仍为 0（假绿）；若默认值是遍历序号，则与 spec §4.6「模型字段路径」的口径不同。两种都需在 plan 或 spec 写死 |

### 12.2 P1 逐条判定（4 条）

| 编号 | 判定 | 依据锚（原文片段） | 说明 |
|---|---|---|---|
| P1-14 | **未清零（修一处坏另一处）** | plan:41（`vocab: (table: string, key: string) => key, paths: new Set(), paramMode: 'strict',`）、plan:205（`checkArgs({ of: { type: 'opNodeList' } }, …, '$', fullCtx)`）；对照 `walk.ts:11`（`vocab: (table: string, key: string) => string`）与 `args.ts:41-42`（`if (typeof v !== 'string') return [BAD_ARG:…]` / `return ctx.vocab?.has(v) ? [] : [BAD_ARG:…]`） | `fullCtx` 同时被当 `WalkCtx`（需函数）与 `RefCtx`（需 `Set`）用：改成函数后，`term` 参数校验走 `ctx.vocab?.has(v)` 会抛「`has` is not a function」；不改则 `visit` 抛「`vocab` is not a function」。两个 ctx 的 `vocab` 是不同类型，必须拆成两份 helper（或改校验口径） |
| P1-16 | **未清零（顺序仍反）** | plan:614-625（Step 5：建 gate-record → `agents:generate` / `rules:generate` / `baseline:update` → `npm run check`，Expected `baseline-note ok`）、plan:627-637（Step 5b 在 Step 5 **之后**：`本步只把 sections.ts 里读 o.field / o.by / o.path / o.line 的地方改成新键`；Expected `三条均 exit 0。agents:check / rules:check 是「重新渲染后与盘上产物比对」，产物已在 Step 5 落定，本步不得再产生新字节。`） | 先按旧读键重签基线（Step 5），再改读键（Step 5b）→ 渲染文本必然变化 → `agents:check` 与盘上产物不一致，应为 exit ≠ 0，「不得再产生新字节」不成立。正确次序是「先改读键、再一次性 generate + baseline:update」（即 Step 5b 在 Step 5 之前），或 5b 之后重新重签 |
| P1-17 | **清零（判别力已具备，覆盖差一例）** | plan:442-451（`const saved = OPERATORS.lineExists.renderNeg` / `OPERATORS.lineExists.renderNeg = () => '   '` / `try { … assert.ok(r.findings.some((f) => f.startsWith('NEG_UNSUPPORTED')), …) } finally { OPERATORS.lineExists.renderNeg = saved }`）；testcase:107（TC-11 判别点「判 `=== ''` 的实现只过一半（纯空白串逃逸）」）；spec:262（B-11 `trim() === ''`） | 改用已登记算子 + `finally` 还原，判别力够了；仍只覆盖「纯空白」一例、未断言 `text === ''`（TC-11 要求两例），按 P2-19 记录，不阻断 |
| P1-18 | **清零** | plan:359-364（Task 3 的测试改为 `spawnSync(process.execPath, ['scripts/common/checks/check-expressiveness.mjs', '--root', root], …)`，已无 `--report`）、plan:376（`脚本默认模式即 --report…；--check 在 Task 7 才加，Task 3 不得引用`） | 前向引用消除；0 产物在默认模式下仍报红，Step 5 的 `全过` 与断言一致 |

### 12.3 新发现问题

| 编号 | 等级 | 定位 | 问题 | 依据（原文片段） | 建议处置 |
|---|---|---|---|---|---|
| P0-11 | P0 | plan Task 6 Step 4（plan:708-719） | `walkCtx` 没有 `opRender`，而算子的文本仍由 `opRender` 产出：Task 4 Step 4 明确把 `opRender` 签名改为 `(args, kids: VisitResult[]) => string`（plan:530），`walk.ts:10` 的 `opRender?: Record<string, (args, children: string[]) => string>` 也是唯一渲染出口；`walkCtx` 只有 `knownOp` / `opSchema` / `vocab` / `refs` → `visit` 对所有算子节点返回空文本 → Task 6 Step 5 的「适配器只换调用路径，不改文本」「`agents 18/18`」不可达 | plan:710-715（`const walkCtx: WalkCtx = { knownOp: …, opSchema: …, vocab: …, refs: buildRefs(M), }`，无 `opRender`）、plan:718（`return visit({ op, args }, walkCtx).text`）、plan:530（`opRender 签名改为 (args, kids: VisitResult[]) => string`）、plan:733（`Expected: 全过；agents 18/18（适配器只换调用路径，不改文本）`）；`walk.ts:10`（`opRender?:`）、`walk.ts:84`（`return { text: ctx.opRender?.[op]?.(…) ?? '', findings }`） | 二选一：①`walkCtx` 补 `opRender`（把全部算子的 `render` 按新签名注册进去）；②若 Task 4 已改为 `visit` 直接调 `OPERATORS[id].render`，则删掉 `opRender` 并在 plan 与 spec §4.6 写明（见 §12.6 未决项 2） |
| P2-18 | P2 | plan Task 3 Step 4（plan:384）与 Task 7 Step 4b（plan:804-808） | 同一行 `runCheck('expressiveness', …)` 在两个 Task 各写一次：Task 3 写 `runCheck('expressiveness', ...)`（省略号），Task 7 又「逐字加一行」——若按字面两次添加，门在 `npm run check` 里跑两遍 | plan:384（`runCheck('expressiveness', ...)`）、plan:807（`runCheck('expressiveness', 'common/checks/check-expressiveness.mjs', /^expressiveness ok/)`） | 建议：Task 3 只写占位并注明「Task 7 定稿」，Task 7 改为「替换该行」；影响：双跑会让 ok 行与耗时翻倍，也可能掩盖单次运行的口径差；状态：未做 |
| P2-19 | P2 | plan Task 4 Step 1（plan:442-451） | TC-11 要求「空串 + 纯空白」两例；现只有纯空白一例，且未断言 `text === ''` | plan:444（`OPERATORS.lineExists.renderNeg = () => '   '`）、testcase:107（TC-11 两例）、spec:262（B-11） | 建议：补 `() => ''` 一例并断言 `r.text === ''`；影响：`=== ''` 类实现虽被空白例抓住，但「两例都过」的台账口径不完整；状态：未做 |

### 12.4 Rev.2 / Rev.3 遗留的 P2（仍未处置，4 条）

| 编号 | 依据锚（原文片段） | 建议 |
|---|---|---|
| P2-09 | plan:647（`Expected: 全过，且数据里已无旧类型（DEPRECATED_ARG_TYPE 计数 = 0）`）；`KEYS` 只含 `BAD_OP_NODE` / `DEPTH_EXCEEDED`（plan:232） | 改判「stderr 不出现 `DEPRECATED_ARG_TYPE:`」或给 `KEYS` 增该键 |
| P2-10 | plan:796（`git status --short output/agents output/rules 无新增改动（产物未动）`）对 plan:22（`output/` 被 `.gitignore:33` 忽略，`git status` 对它恒为空，不能作证据） | 改判两条 `baseline:check` 首行 |
| P2-11 | plan:413（`visit(node, ctx, path, depth)`）对 spec:186（`export function visit(node: DocNode, ctx: VisitCtx): VisitResult`）、spec:191（`…由调用方传入 ctx.path`） | 三处统一为一种路径传法 |
| P2-12 | plan:653（`git add data/docgen/models/agents/jsons/*/_baseline.json data/docgen/models/rules/jsons/*/_baseline.json docs/devworkflows`） | 改为精确路径 `docs/devworkflows/<任务目录>/gate-record.md` |

### 12.5 结论

- **P0 = 2 条**：P0-10（origin 默认路径未定义，L3 可假绿）、P0-11（`walkCtx` 缺 `opRender`，算子文本为空，Task 6 的 `agents 18/18` 不可达）。
- **P1 = 2 条**：P1-14（`fullCtx.vocab` 同时被当函数与 `Set` 用，两个 ctx 冲突）、P1-16（Step 5b 在重签之后，顺序反，`agents:check` 的「exit 0 / 不产生新字节」不成立）。
- **P2 = 6 条**（不阻断）：新记 P2-18、P2-19；仍在挂 P2-09、P2-10、P2-11、P2-12。
- **判定：仍打回，不可进入执行。** 判据：P0 = 2 > 0。**按用户要求，本席不再要求主 agent 继续循环**；剩余分歧见 §12.6，由用户裁决。
- 本轮进展：Rev.3 遗留 7 条中 **清 4 条**（P0-05、P0-09、P1-17、P1-18）、**未清 3 条**（P0-10、P1-14、P1-16）；新增 3 条（P0-11、P2-18、P2-19）。计数口径：判定 7 条（P0 3 + P1 4）+ 新增 3 条 = 10 项；P2 侧合计 6 条（新 2 + 挂 4）。

### 12.6 未决清单（4 项，交用户裁决）

| # | 分歧点 | 我的主张 | 裁决 A | 裁决 B |
|---|---|---|---|---|
| 1 | P0-10：`visit` 省略路径时「默认生成」的 origin 算什么 | origin 必须是可区分到字段的定位；建议由调用方传真实路径（贴合 spec:191 规则 1） | 改 plan：Task 6 适配器传真实路径（如由 `renderObs` 的调用点透传 `sections.<段>.<字段>`），并在 spec 与 plan 统一「路径谁给」 | 改 spec：承认「默认遍历路径」为合法 origin，写死格式（如 `$[段序号].children[序号]`），并说明它与模型字段路径的映射关系；plan 保持省略 |
| 2 | P0-11：算子文本的出口是 `opRender` 还是 `visit` 内直调 `OPERATORS[id].render` | 现状两处口径不一：Task 4 仍改 `opRender` 签名，Task 6 的 `walkCtx` 却没给它；建议单一出口 | 改 plan：`walkCtx` 补 `opRender`（全部算子按新签名注册），Task 6 的 18/18 才可能成立 | 改 plan + spec：`visit` 内直调 `OPERATORS[id].render`，删除 `opRender`（Task 4 的签名改动一并撤），spec §4.6 同步 |
| 3 | P1-14：`vocab` 在 `RefCtx`（`Set`，args.ts:42）与 `WalkCtx`（函数，walk.ts:11）是两个类型 | 拆成两份 helper：`vocabSet` 供 `checkArgs`、`vocabFn` 供 `visit`；不要把同一个对象兼作两种 ctx | 改 plan：helper 节拆两个 ctx（`fullCtx` 只作 `RefCtx`，新增 `walkCtxOf()` 供 `visit`） | 改 spec + 代码：把 `term` 校验改为调用词表函数（`ctx.vocab(table,key)`），使两个 ctx 的 `vocab` 同型；影响面含 `args.ts` 全部 `term` 分支 |
| 4 | P1-16：Step 5b（改读键）与 Step 5（重签）的次序 | 先改代码（含读键）再一次性重签；否则基线必然二次漂移 | 改 plan：把 Step 5b 移到 Step 5 之前（顺序改为 Step 3 → 4 → 5b → 5） | 改 plan：保留现序，但 Step 5b 之后追加「重新 `agents:generate` / `rules:generate` + `baseline:update` + `npm run check`」，并去掉「不得再产生新字节」 |

### 12.7 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文片段） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | Task 7 以 report 接入、默认恒 0 | plan:807（`runCheck('expressiveness', 'common/checks/check-expressiveness.mjs', /^expressiveness ok/)`）、plan:376（`脚本默认模式即 --report（退出码恒 0…）`）、spec:328（「两种模式」表首行：`--report（默认）`，触发「C3 起接入 npm run check」，退出码「恒 0（ATTRIBUTION_MISSING 与「扫描 0 个」除外）」，用途「只打计数，红点即缺口清单」） | Task 7 后 `npm run check` → 末行 `check 全部通过`、输出含 `expressiveness ok` |
| 2 | `check-doc-nodes` 负例已拆两条 | plan:236-239（`1. 注入 { foo: 1 } … 退出码 1，stderr 含 BAD_OP_NODE:；2. 干净夹具（零注入）→ 退出码 0，stdout 的 ok 行含 BAD_OP_NODE=0 DEPTH_EXCEEDED=0`） | `node --test scripts/common/checks/check-doc-nodes.test.mjs` → 两条各自成立 |
| 3 | Task 6 的 walkCtx 缺 opRender | plan:710-715（`const walkCtx: WalkCtx = { knownOp: …, opSchema: …, vocab: …, refs: buildRefs(M), }`）、plan:718（`visit({ op, args }, walkCtx).text`）、`walk.ts:84`（`return { text: ctx.opRender?.[op]?.(…) ?? '', findings }`） | Task 6 后 `npm run agents:baseline:check` → 若文本为空则首行不为 `agents 18/18` |
| 4 | origin 默认路径未定义 | plan:722（`此处省略即由 visit 按默认路径生成（审计 P0-10）`）、spec:191（`叶子节点的 origin = 该节点在模型 JSON 中的路径（由调用方传入 ctx.path）`） | Task 7 后读 `output/registry/attribution.json` → 抽查 3 句，检查 origin 是否为常量或与字段路径不一致 |
| 5 | `fullCtx.vocab` 双契约冲突 | plan:41（`vocab: (table: string, key: string) => key`）、`args.ts:42`（`return ctx.vocab?.has(v) ? [] : [BAD_ARG:…]`）、`walk.ts:11`（`vocab: (table: string, key: string) => string`） | `node --test src/docgen/models/shared/test/args.test.ts` → 含 `term` 参数的用例会抛 `has is not a function` |
| 6 | Step 5b 在重签之后 | plan:614-625（Step 5 先 generate + baseline:update + check）、plan:627-637（Step 5b 后改读键，Expected `三条均 exit 0 … 本步不得再产生新字节`） | 按 plan 次序实跑：Step 5 后 `agents 18/18` 绿；Step 5b 后 `agents:check` 观察 exit 码 |
| 7 | B-11 判别力 | plan:442-451（mock `renderNeg = () => '   '` + `finally` 还原）、testcase:107（TC-11 判别点）、spec:262（B-11） | `node --test src/docgen/models/shared/test/compose.test.ts` → 空白例须报 `NEG_UNSUPPORTED` |
| 8 | Task 3 已无前向引用 | plan:361（`spawnSync(process.execPath, ['scripts/common/checks/check-expressiveness.mjs', '--root', root], …)`）、plan:376（`--check 在 Task 7 才加，Task 3 不得引用`） | 在 Task 3 时点跑该测试 → 失败形态为 `ERR_MODULE_NOT_FOUND` |
| 9 | spec 已补两种模式 | spec:324（`**两种模式**（避免「有缺口」与「门全过」互斥）`）、spec:328（`--report（默认）`） | `Select-String -Path docs/superpowers/specs/2026-12-01-operator-composition-arg-contract-design.md -Pattern '两种模式'` → 1 命中 |

## 13 终审确认（第 5 轮）：四项裁决落点核对

> 席位：`reviewer-audit`（同一实例）；日期：2026-12-01。
> 审计对象：本轮 plan 与 spec 对 §12.6 四项裁决的落点；裁决由用户拍板，本席只核「落点是否与裁决一致、是否可执行」，不再提新的设计分歧。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，2026-12-01 第 5 轮时点；testcase 未变。
> 回答目标：P0-10（裁决 B）、P0-11（裁决 B）、P1-14（裁决 A）、P1-16（第三种：Step 4c 前置）是否各自清零。
> 判定口径：清零 = 裁决的落点三处一致且可执行；未清零 = 明写 plan 或 spec 的哪一处不满足。
> 命令声明：本轮未执行任何命令；实证为 `path:line` + 原文片段。
> 越界声明：本节只写本文件；未改 plan / spec / testcase / 源码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。

### 13.1 四项逐条判定

| 未决项 | 你选的裁决 | 判定 | 依据锚（原文片段） | 事实说明 |
|---|---|---|---|---|
| P0-10 | 裁决 B：承认默认遍历路径，写死格式 | **清零** | spec:193（`3. 路径生成规则（默认遍历路径）：根为 '$'；布局子节点为 ${path}.children[${i}]；算子 args 内的子节点为 ${path}.args.<key>[${i}]。调用方需要字段级定位时透传真实路径覆盖。`）、plan:533（`2. origin 路径规则写死（审计 P0-10）：visit(node, ctx, path = '$')；布局子节点 ${path}.children[${i}]；算子 args 内子节点 ${path}.args.<key>[${i}]。不传第三参时由根 '$' 起算，**不得**用模式名占位。`）、plan:722（`return visit({ op, args }, walkCtx).text`）、plan:726（`此处省略即由 visit 按默认路径生成（审计 P0-10）`） | 三处一致，且默认路径有格式、有「不得用模式名占位」的约束；按 B 的口径，适配器逐算子调用时根为 `'$'`，归属是该口径下的默认值；B 的规则另留「调用方透传真实路径覆盖」的出口，执行时按需选用 |
| P0-11 | 裁决 B：`visit` 直调 `OPERATORS[id].render`，删除 `opRender` | **清零** | spec:195（`5. **算子文本只有一个出口**：visit 内直接 OPERATORS[op].render(...)。**不存在 ctx.opRender 注入**，也不存在第二套算子调用路径。`）、plan:532（`1. visit 返回 VisitResult（含 findings）；**删除 ctx.opRender 注入**，visit 直查 OPERATORS[op] 作为唯一算子出口（审计 P0-11）。`）、plan:535（`4. PILOT_TABLE 里走 opRender 的算子改为注册表条目，render 签名改为 (args, kids: VisitResult[]) => string。`）、plan:714-719（`walkCtx` 无 `opRender` 字段） | 三处落点与裁决一致，`walkCtx` 不再需要 `opRender`；仅两处**摘要行**仍写旧口径——plan:88（`walk.ts`：`VisitResult { text, verdict, origin }`；`opRender` 收 `VisitResult[]`；运行期深度判）与 spec:55（同文），与 spec:195 / plan:532 的「删除 opRender」不一致，属措辞残留，不影响执行步骤，记挂账（见 §13.2） |
| P1-14 | 裁决 A：拆两个字段 | **未清零** | plan:40（`vocabSet: new Set<string>(), vocab: (table: string, key: string) => key,`）、plan:78（`> vocabSet 与 vocab 不得同名复用：前者是 Set，供 checkArgs 的 term 分支用 has() 校验；后者是函数，供 WalkCtx 取中文译文（审计 P1-14）。两者在同一 RefCtx 里共存，字段名必须不同。`）；对照 `src/docgen/models/shared/args.ts:41-42`（`if (typeof v !== 'string') return [BAD_ARG:…]` / `return ctx.vocab?.has(v) ? [] : [BAD_ARG:…]`）；plan:230（Task 1 Step 3 对 `RefCtx` 的唯一改动是 `RefCtx 加 paramMode?: 'legacy' | 'strict'`） | helper 已拆出 `vocabSet`，但**没有任何步骤让 `checkArgs` 读 `vocabSet`**：`args.ts:42` 的 `term` 分支仍写 `ctx.vocab?.has(v)`，而 helper 里 `ctx.vocab` 已是函数 → 校验 `term` 参数时抛「`has` is not a function」。plan:78 声称 `vocabSet` 供 `checkArgs` 用，但 plan 内无对应实现落点（Task 1 Step 3 只增 `paramMode`），故三处不一致 |
| P1-16 | 第三种：Step 4c 前置到重签之前 | **未清零** | plan:539（`- [ ] **Step 4c: 同步旧引擎读键（审计 P1-16）**`）、plan:541（`Step 3 改了 args 键名，旧引擎 sections.ts 仍读 o.field / o.by / o.path / o.line，会取不到值。`）、plan:548（`Expected: 两条均 exit 0；键名变化不改取值，因此产物**字节不变**（本步与 Step 5 的分界：本步不改文本，Step 5 才改展示词）。`）、plan:583（`## Task 5: 引用统一 + 展示词迁移 + 切 strict（C2，唯一改产物批次）`）、plan:621-623（Task 5 Step 3 `逐算子改引用`）、plan:629（Task 5 Step 5 `建 gate-record 并重签基线`） | `Step 4c` 实际落在 **Task 4**（第 539 行，Task 5 的标题在第 583 行），而 args 键改名在 **Task 5 Step 3**（第 621-623 行）：①在 Task 4 时点键名尚未改，`o.field` 仍可取到值，Step 4c 的前提「Step 3 改了 args 键名」在该时点不成立；②Task 5 内部仍为「Step 3 改名 → Step 4 迁展示词 → Step 5 重签」，重签前没有读键同步步骤，即 §12.6 第 4 项要解决的次序问题在 Task 5 内原样存在。落点与「Task 5 的 Step 4c 在 Step 5 之前」不一致 |

### 13.2 P2 挂账（不阻断）

| 编号 | 一句话 | 依据锚（原文片段） | 状态 |
|---|---|---|---|
| P2-09 | `DEPRECATED_ARG_TYPE` 计数 = 0 无计数键 | plan:651（`Expected: 全过，且数据里已无旧类型（DEPRECATED_ARG_TYPE 计数 = 0）`）、plan:232（`KEYS` 只补两键） | 挂账不阻断 |
| P2-10 | Task 7 Step 3 仍用 `git status` 作证据 | plan:796（`git status --short output/agents output/rules 无新增改动（产物未动）`）对 plan:22（`git status` 对它恒为空，不能作证据） | 挂账不阻断 |
| P2-11 | `visit` 参数个数 plan 与 spec 不一致 | plan:533（`visit(node, ctx, path = '$')`）对 spec:186（`export function visit(node: DocNode, ctx: VisitCtx): VisitResult`） | 挂账不阻断 |
| P2-12 | `git add docs/devworkflows` 整目录 | plan:657（`git add … docs/devworkflows`） | 挂账不阻断 |
| P2-18 | `runCheck('expressiveness', …)` 在 Task 3 与 Task 7 各写一次 | plan:384（`runCheck('expressiveness', ...)`）、plan:807（逐字一行） | 挂账不阻断 |
| P2-19 | TC-11 缺「空串」一例、未断言 `text === ''` | plan:442-451（只用 `() => '   '`）、testcase:107（TC-11 两例） | 挂账不阻断 |
| 措辞残留 | `opRender` 两处摘要行未同步删除 | plan:88（`opRender` 收 `VisitResult[]`）、spec:55（同文） | 挂账不阻断（不新增编号） |

### 13.3 结论

- **P0 = 0 条**：P0-10、P0-11 按你选定的裁决 B 均已落定（§13.1 两行「清零」）。
- **P1 = 2 条**：P1-14（helper 有 `vocabSet`，但 `args.ts:42` 的 `term` 分支仍读 `ctx.vocab?.has`，plan 无改该字段读法的步骤）、P1-16（`Step 4c` 落在 Task 4 第 539 行，而键改名在 Task 5 Step 3 第 621-623 行；Task 5 的重签前仍无读键同步）。
- **P2 = 6 条挂账 + 1 处措辞残留**（§13.2），均不阻断。
- **判定：仍打回，不可进入执行。** 判据：P1 = 2 > 0（P0 已为 0）。按你的要求，本节只报事实、不提新的设计分歧：P1-14 是「字段名声明与消费方不一致」，P1-16 是「步骤落错任务」，两者都是位置/命名层面的对齐问题，处置方式由你定。

### 13.4 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文片段） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | 默认路径规则三处一致 | spec:193（`根为 '$'；布局子节点为 ${path}.children[${i}]`）、plan:533（同名规则）、plan:722（`visit({ op, args }, walkCtx).text`） | 检索式 `默认遍历路径` 在 spec 与 plan 各命中 1 |
| 2 | 单一算子出口三处一致 | spec:195（`不存在 ctx.opRender 注入`）、plan:532（`删除 ctx.opRender 注入`）、plan:714-719（`walkCtx` 无 `opRender`） | 检索式 `opRender` 在 Task 4 Step 4 只应命中「删除」与「PILOT_TABLE 旧机制」两类语境 |
| 3 | `vocabSet` 无消费方 | plan:40（两字段并存）、plan:78（声称供 `checkArgs` 用）、`args.ts:42`（`return ctx.vocab?.has(v) ? [] : [BAD_ARG:…]`）、plan:230（`RefCtx` 只加 `paramMode`） | `node --test src/docgen/models/shared/test/args.test.ts` → 含 `term` 参数的用例抛 `has is not a function` |
| 4 | Step 4c 落错任务 | plan:539（`Step 4c: 同步旧引擎读键`）、plan:583（`## Task 5`）、plan:621-623（Task 5 Step 3 改引用）、plan:629（Task 5 Step 5 重签） | 检索式 `Step 4c` 在 plan 内命中 1，行号小于 Task 5 标题行号 |
| 5 | P2 六条仍挂 | 见 §13.2 各行锚点 | 逐条按 §13.2「依据锚」列复算 |

## 14 终审确认（第 5 轮·收尾）

> 席位：`reviewer-audit`（同一实例）；日期：2026-12-01。
> 审计对象：§13 判未清零的两条（P1-14、P1-16）的本轮修法落点。
> 适用范围：仓库 `d:\Seed\retro-skills`，主线工作区，2026-12-01 收尾确认时点；testcase 未变。
> 回答目标：P1-14（`vocab` 双契约）与 P1-16（读键同步步骤的位置）是否清零。
> 判定口径：清零 = 落点与修法一致且可执行；本轮只核这两条，不提新问题（新增意见按用户要求记 P2 挂账或不记）。
> 命令声明：本轮未执行任何命令；实证为 `path:line` + 原文片段。
> 越界声明：本节只写本文件；未改 plan / spec / testcase / 源码 / `data/`；未 commit、未 push、未建分支；越界处置动作计数 = 0。

### 14.1 两条逐条判定

| 原编号 | 判定 | 依据锚（原文片段） | 说明 |
|---|---|---|---|
| P1-14 | **清零** | plan:231（`5. **RefCtx.vocab 改名为 vocabSet**（仍是 Set<string>），checkTerm 改读 ctx.vocabSet。原因：WalkCtx.vocab 是函数 (table, key) => string（walk.ts:11），两者同名不同型，同一个 ctx 对象无法同时满足（审计 P1-14）。`）、plan:40（`vocabSet: new Set<string>(), vocab: (table: string, key: string) => key,`）、plan:78（`> vocabSet 与 vocab 不得同名复用：前者是 Set，供 checkArgs 的 term 分支用 has() 校验；后者是函数，供 WalkCtx 取中文译文`）；对照 `walk.ts:11`（`vocab: (table: string, key: string) => string`） | 改名落点在 Task 1 Step 3（实现步骤），helper 的 `vocabSet` 因此有消费方；`WalkCtx.vocab` 保持函数不动，两个 ctx 不再冲突。三处（实现步骤 / helper 字段 / 说明）互指一致 |
| P1-16 | **清零** | plan:615（`- [ ] **Step 3b: 同步旧引擎读键（审计 P1-16，必须在重签之前）**`）、plan:617（`Step 3 改了 args 键名…若拖到 Step 5 之后，Step 5 重签出来的产物就是错的。本步把这些读键改成新键（of / by 指向 ref），**只改读键，不改调用路径**`）、plan:624（`Expected: 两条均 exit 0；键名变化不改取值，因此产物**字节不变**（本步与 Step 5 的分界：本步不改文本，Step 5 才改展示词）。`）、plan:626（`- [ ] **Step 4: 迁移展示词**`）、plan:630（`- [ ] **Step 5: 建 gate-record 并重签基线**`） | Step 3b 在 Task 5 内、Step 3（改引用）之后、Step 4（迁展示词）与 Step 5（重签）之前；Task 4 的旧 `Step 4c` 已删除（全文检索 `Step 4c` 0 命中）；Expected 与「必须先于重签」的因果一致 |

### 14.2 结论

- **P0 = 0 / P1 = 0 / P2 = 6（挂账不阻断）**：P2 清单见 §13.2（P2-09、P2-10、P2-11、P2-12、P2-18、P2-19）与其中「措辞残留」一行，本轮不要求修。
- **判定：可进入执行。** 判据：P0 = 0 且 P1 = 0（§14.1 两行均为「清零」）。
- 执行期约束以 plan 的 Global Constraints 为准（每批一提交、C2 单独成批并重签基线、`output/` 不进库、`gate-record.md` 为说明唯一载体）；本席不再另加意见。
- 本轮计数：核对 2 条（P1-14、P1-16），清 2 条、未清 0 条；新增问题 0 条。

### 14.3 本节依据锚与复算命令

| # | 结论 | 依据锚（`path:line` + 原文片段） | 复算命令（交执行者） |
|---|---|---|---|
| 1 | `vocabSet` 改名有实现落点 | plan:231（`RefCtx.vocab 改名为 vocabSet`…`checkTerm 改读 ctx.vocabSet`）、plan:40（`vocabSet: new Set<string>(), vocab: (table: string, key: string) => key`） | 检索式 `vocabSet` 在 plan 内命中 3（实现步骤、helper、说明）；`node --test src/docgen/models/shared/test/args.test.ts` 含 `term` 参数用例应 exit 0 |
| 2 | 读键同步在重签之前 | plan:615（`Step 3b: 同步旧引擎读键（审计 P1-16，必须在重签之前）`）、plan:630（`Step 5: 建 gate-record 并重签基线`） | 检索式 `Step 4c` 在 plan 内 0 命中；`Step 3b` 行号小于 `Step 5` 行号 |
