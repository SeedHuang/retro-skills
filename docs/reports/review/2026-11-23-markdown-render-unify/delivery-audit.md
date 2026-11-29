# 交付审计：Markdown 生成层统一（spec / testcase / plan 三件可执行性）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `specTestCaseGate.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **审计声明**
> - 审计席：reviewer-audit（交付审计）。本表由本实例独立填写，只署 reviewer-audit，未代填他人签名。
> - **审计轮次：第 5 轮（终轮收口）**。第 1 轮记录保留在第二至六节、第 2 轮第七节、第 3 轮第八节、第 4 轮第九节（历史）；**当前结论以第十节为准**。本轮结论：**通过（P0 = 0、P1 = 0、P2 = 0；P0/P1 清零）**。
> - 审计时间：2026-11-23（Asia/Shanghai）。
> - 审计范围：仓库 `d:\Seed\retro-skills` 当前工作区；对象为 spec、testcase、plan 三件（见第一节），需求源 `docs/prd/20261123170927-markdown-render-unify/index.md`（下称 PRD）仅作对照；只读抽查 `tools/docgen/render/index.mjs`、`scripts/lib/md-table.mjs`、`tools/execution-matrix/markdown-rows.mjs`、`tools/observation-check/checks.mjs`、`tools/observation-check/md-format.mjs`、`docs/superpowers/reviews/2026-11-21-rule-eval-script-first/observation-r1.{json,md}`、`tools/docgen/builders/agents/ledger.mjs`、`scripts/rule-report.mjs`、`scripts/rule-cross.mjs`、`scripts/rule-report-index.mjs`、`scripts/rule-questions.mjs`、`scripts/check-all.mjs`、`package.json`、`.gitignore`。
> - 审计对象版本（第 5 轮）：spec 头部「第 1 轮互审 + 交付审计后修订」（spec:3），D11 已补 open 段顺序（spec:318）；plan Task 7 Step 2 已补无条件 `lines.push('', MD_OPEN_SECTION, '')`（plan:324）；Task 7 Step 4 用 `golden.test.mjs`（plan:333-334）。工作区 `npm run check` 已全绿（**由主 agent 实跑**，含本报告表格列数检查；本席未跑）。**mtime / git 状态未取**：本会话工具集只有 Read / Glob / Grep / Write / Edit，无 shell / RunCommand，未伪造命令输出。
> - 回答目标：只核第 4 轮 P0-4——plan:324 的 open 段 push 顺序能否逐字节复现 `checks.mjs:158-186`；若闭合则收口，并重新点算用例统计、AC 数、失败面数、allowlist 条目数、plan Task 数。
> - 数字取数（无 shell，用 Read / Grep 静态核对）：testcase §6 总表仍声明 69 例（testcase:667「## 6 总表（69 例）」），分型仍为 33 / 11 / 25（testcase:780「正 33 / 负 11 / 边界 25；负 + 边界 = 36 ≥ 正 33」），正文逐条点算 69 条一致；spec AC1–AC10 共 10 行（spec:222-233）；失败面 §7 11 行（spec:208-218）+ §12.2 补遗 2 行（spec:306-309）= 13 行；spec §12.1 allowlist 9 行（spec:292-300）；plan Task 1–10 共 10 个（plan:51/216/248/268/283/298/313/341/361/417）；`rule-report.mjs` 手写分隔行 8 处（rule-report.mjs:266/285/300/317/334/794/803/843）。
> - 查无记录：对 spec 以检索式 `暂无跨模型数据|暂无可比的两个模型` 检索，结果 No matches found（0 条）；第 1 轮据此判定 testcase 覆盖锚失实；第 2、3 轮复查 §6 总表曾残留旧锚，第 4 轮已改（P2-12 已闭合）；第 4 轮新增 P0-4（M6 open 段落空行/标题位置），第 5 轮已闭合。对 `docs/devworkflows` 以检索式 `markdown-render-unify` 检索，结果 No matches found（0 条），本任务无 `gate-record.md` 可核。
> - 未授权不查：未被要求不查；只读仓内上述路径，未访问仓外路径；未改 spec / testcase / plan，未改源码，未 commit，未跑会写仓内文件的命令。
> - 事实为真：下列 `path:line` 原文子串均来自本轮 Read / Grep 输出；命令类判据（`node --test`、`npm run check`）未实跑，均标「静态核对」。

## 一、审计范围与依据

| 对象 | 路径 | 审计用途 |
|---|---|---|
| spec | `docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md` | §0 术语、§2 契约、§4 修复清单 M1–M13、§6 扫描器、§7 失败面、§8 AC1–AC10、§12 裁定与 allowlist |
| testcase | `docs/superpowers/specs/2026-11-23-markdown-render-unify-design-testcase.md` | §5 用例正文、§6 总表 69 例、§7 覆盖账、§9 提示、§10 自检 |
| plan | `docs/superpowers/plans/2026-11-23-markdown-render-unify.md` | Task 1–10、全局约束、文件结构、验收对照 |
| PRD | `docs/prd/20261123170927-markdown-render-unify/index.md` | §2 目标/非目标、§5 修复清单、§6 机器检查、§7 AC1–AC8、§9 实施顺序、§10 开放问题 |
| 模板 | `skills/parliament-ledger/assets/delivery-audit.md` | 本表 A 节 / B 节 / 结论字段 |

### 依据锚抽查（16 处，均只读命中，含 3 处反向证据）

| # | 路径:行 | 原文子串 | 用途 |
|---|---|---|---|
| 1 | `.../specs/2026-11-23-markdown-render-unify-design.md:101` | 「**缺省 `compact`**：与仓内 8 处 `rule-report` 表格、`ledger`、`observation` 的现有字节一致，迁移默认零字节漂移」 | 逐字节口径基准 |
| 2 | `.../specs/2026-11-23-markdown-render-unify-design.md:172` | 「\| `migrating` \| 新代码已接组件，旧字面量未清 \| 跑 `npm run check` \|」 | 证明 testcase TC-M3-02 的 `spec:172` 锚错位 |
| 3 | `.../specs/2026-11-23-markdown-render-unify-design.md:61` | 「### 1.4 非目标」 | 证明 testcase TC-M4-02 的 `spec:61` 锚错位 |
| 4 | `.../specs/2026-11-23-markdown-render-unify-design.md:107` | 「- `toLines('')` → `[]`；`toLines('a\nb\n')` → `['a','b']`；`toLines('a\r\nb')` → `['a','b']`」 | 证明 TC-M5-02 的 `spec:107-111` 锚错位 |
| 5 | `.../plans/2026-11-23-markdown-render-unify.md:70` | 「assert.equal(table({ headers: ['a', 'b'], rows: [['1', '2']] }), '\| a \| b \|\n\|---\|---\|\n\| 1 \| 2 \|\n')」 | plan 自身期望：表头/数据行带空格、分隔行紧凑 |
| 6 | `.../plans/2026-11-23-markdown-render-unify.md:118` | 「const line = (cells) => (sep === 'compact' ? `\|${cells.join('\|')}\|` : `\| ${cells.join(' \| ')} \|`)」 | plan 实现：compact 下连表头/数据行也无空格 |
| 7 | `.../plans/2026-11-23-markdown-render-unify.md:233` | 「export const tableLines = (opts) => { const t = renderTable(opts.headers, opts.rows, opts); return t.trimEnd().split('\n') }」 | md-table 自造黑名单命中 |
| 8 | `.../plans/2026-11-23-markdown-render-unify.md:384` | 「`BLACKLIST`：`/\|---/`、`/\| ---/`、`/trimEnd\(\)\s*\.split\(/`、`` /`#{1,3}\s*\$\{/ ``、`` /`\|\s*\$\{/ ``」 | 扫描器黑名单缺 `> ${` / `- ${` |
| 9 | `.../specs/2026-11-23-markdown-render-unify-design-testcase.md:191` | 「`'\| 模型 \| 状态 \|\n\|---\|---\|\n\| M1 \| pass \|\n'`」 | testcase 冻结：单元格带空格 + 紧凑分隔行 |
| 10 | `.../specs/2026-11-23-markdown-render-unify-design-testcase.md:440` | 「- **覆盖**：spec:172「`pairRows.length ? … : ['- 暂无可比的两个模型']`」」 | 覆盖锚指向 spec:172（实为迁移状态行） |
| 11 | `tools/observation-check/checks.mjs:159` / `:166` | 「`const lines = [MD_BANNER, MD_TITLE, '', MD_ITEMS_HEADER, '\|---\|---\|---\|']`」 / 「`lines.push(` 以竖线拼接 items 数据行」 | M6 现有字节：表头/数据带空格 + 分隔行紧凑 |
| 12 | `tools/docgen/builders/agents/ledger.mjs:62-64` | 「`out.push(`」三次分别生成表头/分隔行/数据行；分隔行形态为 `\|---\|---\|` | M7 现有字节：表头/数据行带空格、分隔行紧凑 |
| 13 | `tools/observation-check/write.test.mjs:31` | 「assert.equal(readFileSync(p.mdPath, 'utf8'), renderObservation(doc()))」 | M6 golden 自指证据 |
| 14 | `.gitignore:28` | 「tmp/」 | testcase 夹具落点合规 |
| 15 | `scripts/rule-report.mjs:266` | 「'\|---\|---\|---\|'」 | 8 处手写分隔行第一处 |
| 16 | `scripts/check-all.mjs:631-636` | 「runCheck('model-prose' …」「runCheck('exec-submissions' …」 | `runCheck` 区实际只有 6 个调用 |

## 二、A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A1 | 终态对账 | 三件在盘、状态可定位、无「已完成」式虚报 | 过程 | hit | spec「定稿（第 1 轮互审 + 交付审计后修订）」、testcase「第 1 轮交付审计后同步」、plan「待执行…已按第 1 轮交付审计修订 P0/P1；未写业务代码」，三者互相一致 | 适用 | spec:3；testcase:4；plan:3 |
| A2 | P0/P1 清零 | P0 = 0 且 P1 = 0 | 过程 | hit | 第 1 轮 P0 = 2、P1 = 7；第 2 轮 1/1；第 3 轮 0/1；第 4 轮 1/0；**第 5 轮 P0-4 已闭合 → P0 = 0、P1 = 0，清零** | 适用 | 本文件第十节 10.1 |
| A3 | 落点抽查 ≥ 3 | 锚点行存在且原文支持结论 | 过程 | hit | 抽查 16 处全部存在；其中 4 处用于反向证明（spec:172 / spec:61 / spec:107 与 plan:118 自相矛盾） | 适用 | 本文件「依据锚抽查（16 处）」 |
| A4 | P2 三态齐 | 每条 P2 有明确处置（本轮修 / 下轮修 / 接受） | 过程 | hit | P2-1…P2-10 全部给出处置，三态均出现：本轮修 5 条、下轮修 4 条、接受 1 条 | 适用 | 本文件 P2 表「处置」列 |
| A5 | 数字一致 | 求和 = 用例数；关键计数与正文一致 | 过程 | hit | 69 = 33 + 11 + 25（testcase:667、:780，正文逐条点算一致）；spec AC = 10 行；失败面 §7 11 + §12.2 2 = 13 行；§12.1 = 9 行；plan Task = 10；`rule-report` 分隔行 = 8；本审计 P0/P1/P2（第 5 轮）= 0/0/0 | 适用 | testcase:667；testcase:780；spec:222-233；spec:208-218；spec:306-309；spec:292-300；plan:51…417 |
| A6 | 升级项终裁 | 是否有需用户另行裁决的项 | 过程 | hit | P0-1 为 plan 与 spec/testcase 冲突，按「用户 > 规则 > 本席」以 spec+testcase 为准要求 plan 修；P0-2 为 plan 违反自身 AC8/扫描器契约，同样以 spec 为准；均无需用户另行裁决 | 适用 | spec:101；spec:197；spec:231；testcase:191；plan:70/118/233 |

## 三、B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | 需求覆盖（八维 1） | PRD 目标/非目标/AC1–AC8 逐条落地；AC9/AC10 有依据 | 交付物 | hit | 目标 1–4 → spec G1–G5；非目标 1–4 → spec §1.4 五条；AC1–AC8 与 spec §8 一一对应；AC9 依据 PRD §9-1、AC10 依据 PRD §6-2，但 spec 未标注来源（P2-1） | 适用 | PRD:23-33；PRD:162-169；PRD:182；PRD:147；spec:55-67；spec:222-233 |
| B2 | spec 自洽（八维 2） | §2 契约 / §7 失败面 / §8 AC / §12 裁定无冲突，判据可观察 | 交付物 | miss | AC7 判据自相矛盾（P1-3）；§7 缺 §12 新增错误码（P1-2）；§6.3 allowlist 口径会豁免 `rule-report.mjs`（P1-1）；§2.2 未冻结 compact 单元格间距（P2-5，直接引出 P0-1） | 适用 | spec:230；spec:283；spec:281；spec:198；spec:137；spec:99-104 |
| B3 | testcase 与 spec 绑定（八维 3） | 每条 TC 覆盖指到 spec 行；AC1–AC10 至少 1 主用例；§7.2 逐行映射；统计一致 | 交付物 | miss | AC 主用例齐、§7.2 11 行齐、统计 69=33+11+25 齐；但 3 条 TC 的覆盖锚失实（P1-5） | 适用 | testcase:745-758；testcase:760-774；testcase:778；testcase:440；testcase:456；testcase:472 |
| B4 | plan 可执行性（八维 4） | 10 Task 覆盖 M1–M11（或豁免）；每步可复跑；Task↔AC 完整；无实现时空白 | 交付物 | miss | M1–M7 有 Task、M9–M11 归档未在 plan 出现（P2-6）；验收对照 AC1–AC10 完整；但 P0-1/P0-2 使 Task 1/2 按现文不可执行，Task 7/8 逐字节映射留待实现时决定（P1-7） | 适用 | plan:48-419；plan:425-436；spec:145-157 |
| B5 | 逐字节风险（八维 5） | M6/M7/5 份 rule 投影有明确 golden 与复跑命令；compact 与 spaced 并存不互破 | 交付物 | miss | 5 份 rule 投影与 M7 有磁盘 golden + 测试；M6 golden 自指（P1-4）；compact 实现与既有混合字节冲突（P0-1），照 plan 实现 M6/M7 必坏 | 适用 | render.test.mjs:28-31；ledger.test.mjs:90-95；write.test.mjs:31；checks.mjs:159/166；ledger.mjs:62-64；plan:118 |
| B6 | 防漏机制（八维 6） | 黑名单/allowlist/`scanText`/`--root`/`scanned===0` 足以机检 AC1/AC10；allowlist 覆盖自指与 View 本体 | 交付物 | miss | 自指与 View 本体已覆盖（spec:293-294），`scanText`/`--root`/`scanned===0` 齐（spec:282、:217）；但 md-table 未豁免却会产生黑名单命中（P0-2），§6.3 会整文件豁免 `rule-report`（P1-1），plan 黑名单缺 `> ${`/`- ${`（P1-6） | 适用 | spec:193-200；spec:217；spec:282；spec:292-300；plan:233；plan:384 |
| B7 | 事实锚（八维 7） | 抽查 8–10 个关键锚，文件存在且原文支持结论 | 交付物 | miss | 抽查 16 处，12 处成立；3 处 testcase 覆盖锚失实（P1-5）、1 处 spec 过程性陈述不实（P2-3） | 适用 | 本文件「依据锚抽查（16 处）」 |
| B8 | 越界与禁止项（八维 8） | 不声称改源码/数据；命令不含机器绝对路径 | 交付物 | hit | plan 明写「未写业务代码」；testcase 明写只改本文件、夹具只落 `tmp/tc-*`；三件运行命令均为仓内相对路径；`file:///d:/...` 仅作出处链接，非命令 | 适用 | plan:3；plan:25；testcase:5-12；testcase:821-845；plan:97/249/288 |
| B9 | gate-record 行 | 有 gate-record 且可核 | 交付物 | na | 不适用：`docs/devworkflows` 检索 `markdown-render-unify` 为 0 条，本任务未进 dev-workflow 签字流程，无 gate-record 可核 | 不适用：无 gate-record | 审计声明「查无记录」 |

### 本席清单（8 项）

| # | 条目 | 判定 | 理由与证据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对 | na | 本次为 spec/testcase/plan 文档审计，未产生问题卡（issue-card），无卡片可核 |
| 2 | 审计席卡：级别匹配核对 | na | 同上，无问题卡 |
| 3 | 审计席卡：答辩合规核对 | na | 同上，无问题卡 |
| 4 | 审计席卡：计数一致核对 | hit | 问题卡 0，求和 0 = 0；testcase 69 = 33 + 11 + 25；本审计 P0/P1/P2 = 2/7/10 |
| 5 | 审计席卡：轮际对账核对 | na | 本次为单轮文档审计，无上一轮承诺清单可对账 |
| 6 | 审计席卡：落点真实核对 | hit | 抽查 16 处锚点均存在（含 3 处反向证据），见第一节 |
| 7 | 审计席卡：证据复算核对 | hit | 静态复算：AC=10、§7=11、allowlist=9、Task=10、分隔行=8、用例 69=33+11+25，均与正文一致 |
| 8 | 审计席卡：转录核对 | na | 无 `gate-record.md`，无签字摘句可转录（同 B9） |

## 四、八维审计结论

| # | 维度 | 结论 | 关键证据 |
|---|---|---|---|
| 1 | 需求覆盖 | 通过（附 P2-1） | PRD AC1–AC8 → spec:224-231 一一对应；目标/非目标 → spec:55-67；AC9/AC10 依据 PRD:182、PRD:147，spec 未标注来源 |
| 2 | spec 自洽 | 不通过（P1-1/P1-2/P1-3，P2-5） | spec:230 AC7 自相矛盾；spec:281/283 新增错误码未进 §7（spec:208-218）；spec:198 会把 spec:137 的 `rule-report.mjs` 整文件豁免；spec:99-104 未定 compact 单元格间距 |
| 3 | testcase 与 spec 绑定 | 不通过（P1-5） | 主用例齐（testcase:745-758）、§7.2 11 行齐（:760-774）、统计齐（:778）；但 testcase:440 / :456 / :472 三条覆盖锚失实 |
| 4 | plan 可执行性 | 不通过（P0-1/P0-2/P1-7，P2-6/P2-7/P2-8/P2-9） | plan:70 与 plan:118 自相矛盾；plan:233 自造黑名单命中；plan:319/339 逐字节步骤留待实现时决定；M8–M13 未在 plan 出现 |
| 5 | 逐字节风险 | 不通过（P0-1/P1-4） | 5 份投影有磁盘 golden（render.test.mjs:28-31）、M7 有磁盘 assets golden（ledger.test.mjs:90-95）；M6 无独立 golden（write.test.mjs:31）；compact 现实现与 M6/M7 混合字节冲突 |
| 6 | 防漏机制 | 部分通过（P0-2/P1-1/P1-6） | 自指与 View 本体已进 allowlist（spec:293-294），`scanText`/`--root`/`scanned===0` 齐（spec:282、:217）；但 md-table 会误红、allowlist 口径过宽、黑名单缺两类前缀 |
| 7 | 事实锚 | 不通过（P1-5，P2-3） | 16 处抽查 12 处成立；spec:172 / spec:61 / spec:107-111 三处被 testcase 错引；spec:254「12 段门禁」与实际 6 个 `runCheck` 不符 |
| 8 | 越界与禁止项 | **全过、无问题** | plan:3「未写业务代码」；testcase:5-12 只改本文件、夹具只落 `tmp/`；命令无机器绝对路径 |

## 五、问题清单（第 1 轮原始记录）

> 第 2 轮闭合状态见 **7.1**；第 3 轮见 **8.1**；第 4 轮见 **9.1**；第 5 轮见 **10.1**。下表保留第 1 轮原文，不改写历史判定。

### P0（2 条，必须打回）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 建议修法 |
|---|---|---|---|---|
| P0-1 | P0 | `docs/superpowers/plans/2026-11-23-markdown-render-unify.md:70`「assert.equal(table({ headers: ['a', 'b'], rows: [['1', '2']] }), '\| a \| b \|\n\|---\|---\|\n\| 1 \| 2 \|\n')」；同文件 `:118`「const line = (cells) => (sep === 'compact' ? `\|${cells.join('\|')}\|` : `\| ${cells.join(' \| ')} \|`)」；`docs/superpowers/specs/2026-11-23-markdown-render-unify-design-testcase.md:191`「'\| 模型 \| 状态 \|\n\|---\|---\|\n\| M1 \| pass \|\n'」；`docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md:101`「与仓内 8 处 `rule-report` 表格、`ledger`、`observation` 的现有字节一致，迁移默认零字节漂移」；`tools/observation-check/checks.mjs:159/166`、`tools/docgen/builders/agents/ledger.mjs:62-64` | plan 用一个 `line()` 同时生成表头/数据行与分隔行：`compact` 下三行都无空格。但 plan 自己的测试（:70）与 testcase（:191）都要求 **表头/数据行带空格、仅分隔行紧凑**；M6/M7 现有产物正是这种混合形态。照 plan:118 实现，Task 1 自己的断言先红，M6/M7 的逐字节锁（AC3/AC4）也必坏。 | 拆成 `rowLine()`（恒为 `\| ${cells.join(' \| ')} \|`）与 `sepLine()`（compact 为 `\|${...}\|`、spaced 为 `\| --- \|`）；补一条“compact 下表头/数据带空格、分隔行无空格”的协议断言，先锁 spec §2.2 再改实现。 |
| P0-2 | P0 | `docs/superpowers/plans/2026-11-23-markdown-render-unify.md:233`「export const tableLines = (opts) => { const t = renderTable(opts.headers, opts.rows, opts); return t.trimEnd().split('\n') }」；同文件 `:384`「`/trimEnd\(\)\s*\.split\(/`」；`docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md:197`「`trimEnd().split('\n')` / `trimEnd().split('\\n')`」、`:231` AC8、`:292-300` allowlist 九项 | plan 让 `scripts/lib/md-table.mjs` 自己再写一遍 `trimEnd().split('\n')`。该文件不在扫描跳过面（spec:193），也不在 §12.1 allowlist（:292-300），而 plan 的黑名单恰好命中它：实施后扫描器必 exit 1，`npm run check` 必红，AC1/AC6/AC8 同时不可达。 | `md-table` 的 `tableLines` 改为 `toLines(table({...sep:'spaced'}))`（复用 View 单源），不得在 md-table 内重写切行；若确需保留局部实现，必须在 allowlist 加带理由项，但会与 AC8 原意冲突，不建议。 |

### P1（7 条，应改）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 建议修法 |
|---|---|---|---|---|
| P1-1 | P1 | `docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md:198`「本节 §4 的 P2/归档/外部条目，以及 §3 误判样例所在文件」；同文件 `:137`「`rule-report.mjs` 里用于判定的正则/前缀匹配 —— 不是标签」；同文件 `:292-300` allowlist 九项无 `rule-report.mjs` | §6.3 把“§3 误判样例所在文件”纳入 allowlist，而 §3 点名 `rule-report.mjs`。照字面执行会把 M2 的待迁移文件整文件豁免，扫描器对 `rule-report` 永远 0 命中，AC1 对该文件失效；同时与 §12.1 的九项 allowlist 冲突。 | 把口径改成“按行/按规则豁免，或只在文件内对该正则片段豁免”，并明确 `rule-report.mjs` 不在 §12.1 文件级 allowlist；或在 §12.1 增列但注明“仅豁免判定用正则所在行”。 |
| P1-2 | P1 | `docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md:208-218`（§7 共 11 行）；同文件 `:281`「label 含 `]` 或 url 含 `)`/换行 → `RenderError('INLINE_LINK')`」、`:283`「≠ 表头列数 → `RenderError('TABLE_RAW_PIPE')`」；`...-testcase.md:760-774`（§7.2 只映射 11 行） | §12 D2/D4 新增 `INLINE_LINK`、`TABLE_RAW_PIPE` 两个错误码，但 §7 失败面没有这两行；testcase §7.2 声称“§7 逐行映射”，自然也不会列出它们（正文另有 TC-INL-02/TC-TBL-08）。失败面清单与裁定不同步，实现者按 §7 写异常分支会漏。 | 在 §7 增两行（`link` 非法字符、`{raw}` 裸竖线），并在 testcase §7.2 补映射；或删去“逐行映射 = 完整失败面”的表述。 |
| P1-3 | P1 | `docs/superpowers/specs/2026-11-23-markdown-render-unify-design.md:230`「`git diff -- package.json` 为空（`scripts` 段允许加 `check:markdown`，`dependencies`/`devDependencies` 必须不变）」；`...-testcase.md:652-656`；`...plan.md:419` | AC7 的判据自相矛盾：若允许 `scripts` 段新增 `check:markdown`，`git diff -- package.json` 就不可能为空。testcase 与 plan 已悄悄把判据改成“只比依赖段”，与 spec 明文不一致（AC 不可按原文观测）。 | AC7 改为两段判据：① `git diff -- package.json` 只允许 `scripts` 段变化；② `dependencies`/`devDependencies` 逐键相等；testcase 同步。 |
| P1-4 | P1 | `tools/observation-check/write.test.mjs:31`「assert.equal(readFileSync(p.mdPath, 'utf8'), renderObservation(doc()))」；`...-testcase.md:482`「golden 来源：现有 `write.test.mjs:31` 断言…以及 `docs/superpowers/reviews/**/observation-*.md` 归档件（只读）」 | M6 的“逐字节 golden”是自指：写盘与期望都来自同一个 `renderObservation`，渲染字节一变两边同时变，测试仍绿；归档 `observation-*.md` 被列为 golden，但没有任何命令拿它比对。AC4 实际无法发现 M6 的字节漂移（P0-1 正是这种漂移）。 | 增加一条独立 golden 断言：对固定 `doc()` 的输出与 `docs/superpowers/reviews/**/observation-*.md`（或其复制到 `tmp/` 的只读样本）逐字节比较；或把期望字符串内联进测试。 |
| P1-5 | P1 | `...-testcase.md:440`「覆盖：spec:172「`pairRows.length ? … : ['- 暂无可比的两个模型']`」」；同文件 `:456`「覆盖：… spec:61「`rows.length ? … : ['- 暂无跨模型数据']`」；同文件 `:472`「覆盖：spec:107-111」；spec 全文检索 `暂无跨模型数据|暂无可比的两个模型` = 0 条 | 三条 TC 的覆盖锚指错：`spec:172` 是迁移状态表 `migrating` 行，`spec:61` 是「### 1.4 非目标」，`spec:107-111` 是 `toLines` 语义；被引内容实际在 `scripts/rule-cross.mjs:172` 与 `scripts/rule-report-index.mjs:61`。覆盖账因此无法回溯到 spec。 | 改为 `rule-cross.mjs:172` / `rule-report-index.mjs:61`；若坚持“每条 TC 指 spec 行”，则需 spec 增补 M3/M4 的空数据分支契约并在 TC 覆盖列引用该行；TC-M5-02 改引 spec:149（M5）。 |
| P1-6 | P1 | `...plan.md:384`「`BLACKLIST`：`/\|---/`、`/\| ---/`、`/trimEnd\(\)\s*\.split\(/`、`` /`#{1,3}\s*\$\{/ ``、`` /`\|\s*\$\{/ ``」；`...spec.md:196`「`` `# ${ `` / `` `## ${ `` / `` `\| ${ `` / `` `> ${ `` / `` `- ${ `` 拼接」 | plan 的黑名单少了 spec 明确列出的 `> ${` 与 `- ${`；反过来 spec 少了 `### ${`（plan 用 `#{1,3}` 覆盖）。两处不一致导致 AC1 对引用行/列表前缀无法机检（手写 `> ` / `- ` 会漏网），也说明“黑名单 = spec 契约”不成立。 | 以 spec §6.2 为单一来源统一五类（含 `> ${`、`- ${`、`### ${`），plan 与扫描器逐条对齐；补 TC 对 notes/bullets 前缀的命中样本。 |
| P1-7 | P1 | `...plan.md:319`「`lines.push(...tableLines({ headers: [...], rows, sep: 'compact' }).slice(2))`（复用表头与分隔行时注意不要重复）」；同文件 `:339`「整体保持“块间空行 + 末尾单换行”的现有字节」；`tools/observation-check/checks.mjs:159-176`、`ledger.mjs:51-68` | 两个逐字节敏感面的接法留到实现时临场决定：`slice(2)` 丢哪两行、0 行数据时是否仍成立、`renderBlocks` 不插空行而既有产物每块后有 `''`（ledger:51-65 显式 push `''`）怎么补，均未写成确定步骤。按现文实现容易先破字节再靠测试红来试。 | Task 7 写明“保留原 `MD_ITEMS_HEADER` 与分隔行，只 push 数据行”，并给 0 数据行用例；Task 8 写明逐块追加 `blank()` 的映射表（h1/h2/para/notes/bullets/table 后各一空行），再跑 L-TC-12。 |

### P2（10 条，记录 / 建议）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 处置 |
|---|---|---|---|---|
| P2-1 | P2 | `...spec.md:232-233` AC9/AC10 行；`docs/prd/20261123170927-markdown-render-unify/index.md:182`「M1 扩展渲染器 + 单元测试（块/行内/表格转义/列数守卫/代码围栏）」、`:147`「新增豁免必须写理由」 | AC9/AC10 有需求依据，但 spec 未标“来源”列；读者无法从 §8 直接看出是 PRD §9-1 与 §6-2 的延伸。 | **本轮修**：在 AC9/AC10 行补“依据 PRD §9-1 / §6-2”。 |
| P2-2 | P2 | `...spec.md:233`「P2 豁免均有理由且可被扫描器读出」；`...testcase.md:642-647` TC-EXM-04 覆盖 M9–M11（归档） | AC10 文案说“P2 豁免”，实际校验还包含 M9–M11 归档项（非 P2）；口径不一致。 | **下轮修**：AC10 改为“allowlist 各项均有理由”，或单列归档项。 |
| P2-3 | P2 | `...spec.md:254`「既有 12 段门禁都在该函数接入」；`scripts/check-all.mjs:631-636` 仅 6 个 `runCheck(...)` | spec A5 的过程性事实不实：`runCheck` 区只有 6 个调用，其余门禁在别处；不影响“追加一行”的做法，但陈述需更正。 | **本轮修**：改为“新增段接在 `runCheck` 区（与既有 6 段同形）”。 |
| P2-4 | P2 | `...testcase.md:35`「反复 `trimEnd().split` \| 3 处生成/测试侧」；`scripts/rule-cross.mjs:168/172/176`、`scripts/rule-report-index.mjs:61`、`scripts/md-table.test.mjs:20/34` | 计数口径不实：实际 3 个文件 6 处，testcase 只列 3 个锚，漏 `rule-cross:172/176` 与 `md-table.test:34`。 | **本轮修**：改为“3 个文件 6 处”并补锚。 |
| P2-5 | P2 | `...spec.md:99-104`（§2.2 表格语义）；`:101`「零字节漂移」 | §2.2 只冻结分隔行，不冻结“表头/数据行恒为 `\| x \|`”；这是 P0-1 的规范根因，testcase 只能靠既有产物反推。 | **本轮修**：在 §2.2 明写“表头与数据行始终 `\| x \|`；compact 只影响分隔行”。 |
| P2-6 | P2 | `...plan.md:29-44` 文件结构表（无 M8–M13）；`...spec.md:152-157` M8/M12/M13 豁免、M9–M11 归档 | plan 的 10 个 Task 没有提及 M8–M13 的豁免/归档处置；实现者只看 plan 会漏掉“不改”的边界。 | **下轮修**：在文件结构表下补“不迁移：M8/M12/M13（allowlist）、M9–M11（归档）”。 |
| P2-7 | P2 | `...plan.md:269`「空数据分支 `.bullets(['- 暂无跨模型数据'])`（注意 `bullets` 自带 `- `，传裸文本）」 | 示例与自注矛盾：`bullets` 自带 `- `，传入带 `- ` 的字符串会产出 `- - 暂无跨模型数据`；TC-M4-02 用 `includes` 仍会绿，结构却是坏的。 | **本轮修**：示例改为 `.bullets(['暂无跨模型数据'])`。 |
| P2-8 | P2 | `...plan.md:400`「Expected: 测试全绿；扫描器 exit 0，输出 `hits 0`」；`...spec.md:200`「脚本首行固定为 `markdown-generation ok（N 个文件 / M 条豁免）`」；`...plan.md:249` 用 `tmp/tc-M3-out`，`...testcase.md:110` 用 `tmp/tc-M3/out` | 预期文案与 spec 首行格式不符；Task 3 夹具路径与 testcase §A.3 不一致，复跑会找不到输入。 | **下轮修**：统一首行断言与夹具路径。 |
| P2-9 | P2 | `...plan.md:63-92` Step 1 只 import `table/tableLines/renderTableLines/toLines/RenderError`；同文件 `:138-165` Step 4 直接用 `text/bold/italic/inlineCode/link/code/hr/renderDocument/md/h1/para` | 测试片段不完整：Step 4 的标识符没有 import，照抄会 ReferenceError；不影响设计结论，但降低“逐段可复跑”。 | **下轮修**：补 import 行或把两段合成同一测试文件头。 |
| P2-10 | P2 | `docs/prd/20261123170927-markdown-render-unify/index.md:191`「`{ raw }` 单元格是否允许长期存在…[Assumption, TBD]」；`...spec.md:239` R1 允许 `{raw}`；`...testcase.md:788`「`{raw}` 长期保留策略 \| 属产品决策（PRD 开放问题） \| 不设机械判据」 | PRD 的开放问题 spec 未明写“承接/不承接”，只在 R1 使用 `{raw}`；testcase 已把它转为产品决策。 | **接受**：与 PRD 开放问题一致，不阻塞；后续产品决策时再补 spec。 |

## 六、结论（第 1 轮，历史）

- **通过：否。**
- **有条件通过：否。** P0-1 是 plan 实现与 spec/testcase 及既有字节正面冲突；P0-2 是 plan 自造扫描器命中、直接卡死 AC1/AC6/AC8。二者都不是可带条件放行的观察项。
- **不通过（打回清单）：P0-1、P0-2；P1-1…P1-7。**
- **计数：P0 = 2、P1 = 7、P2 = 10；P0/P1 未清零。**
- **进入实现前必须完成**：
  1. P0-1：`table` 拆分“表头/数据行”与“分隔行”两套行格式，先锁 spec §2.2 再改实现；
  2. P0-2：`md-table.tableLines` 复用 View 的 `toLines`，不得再写 `trimEnd().split`；
  3. P1-1：收紧 allowlist 口径，`rule-report.mjs` 不得整文件豁免；
  4. P1-2：§7 补 `INLINE_LINK` / `TABLE_RAW_PIPE` 两行，testcase §7.2 同步；
  5. P1-3：AC7 拆成“scripts 段允许变化 + 依赖段逐键不变”；
  6. P1-4：M6 增加独立 golden（归档 observation 或内联期望）；
  7. P1-5：修正 TC-M3-02 / TC-M4-02 / TC-M5-02 的覆盖锚；
  8. P1-6：plan 黑名单补 `> ${`、`- ${`，与 spec §6.2 对齐；
  9. P1-7：Task 7 / Task 8 写死逐字节映射与空行处理。
- **P2 处置**：P2-1/3/4/5/7 本轮修；P2-2/6/8/9 下轮修；P2-10 接受（无机械判据，随产品决策）。
- **本审计动作**：只读核对 + 仅写本文件；未改 spec / testcase / plan，未改源码，未 commit，未跑会写仓内文件的命令。工具限制：本会话无 shell / RunCommand，`node --test`、`npm run check`、`git status`、`npm run doc:name` 均未实跑，相关判据为静态核对。

## 七、第 2 轮复审（2026-11-23）

> 复审对象为修订后的同一路径三件；本节为当前结论。命令类判据仍为静态核对。

### 7.1 上轮 P0 / P1 / P2 逐条闭合状态

| 编号 | 上轮定级 | 复核结论 | 证据（文件:行 + 原文子串） | 说明 / 残留 |
|---|---|---|---|---|
| P0-1 | P0 | **已闭合** | spec:101「**表头与数据行始终为 `\| x \| y \|`（两侧带空格）；`sep` 只影响分隔行。**」；spec:315「plan 的实现必须拆成 `rowLine()` 与 `sepLine()`」；plan:122「`const rowLine = (cells) =>`（表头/数据行带空格）」、plan:123「`const sepLine = (cells) =>`（分隔行按 `sep`）」；plan:74「`assert.equal(table({ headers: ['a', 'b'], rows: [['1', '2']] })`（分隔行紧凑）」 | 与 testcase:191、checks.mjs:159/166、ledger.mjs:62-64 的混合字节一致 |
| P0-2 | P0 | **已闭合** | plan:238「`export const tableLines = (opts) => toLines(renderTable(opts.headers, opts.rows, opts))`」；spec:317「必须 `toLines(renderTable(...))`，不得在 `md-table.mjs` 内再写 `trimEnd().split`」；testcase:405 对 `scripts/lib/md-table.mjs` 断言无 `trimEnd` 且有 `toLines` | 扫描器黑名单不再命中 md-table |
| P1-1 | P1 | **已闭合** | spec:198「文件级只登记 §12.1；§3 的误判样例只是判据说明，不自动豁免；A 类迁移文件（如 `rule-report.mjs`）不得整文件豁免，必要时按行级 … 豁免」；§12.1（spec:292-300）无 `rule-report.mjs` | 与「用户 > 规则 > 本席」一致 |
| P1-2 | P1 | **已闭合** | spec:304-309 新增「§12.2 §7 补遗」两行：`INLINE_LINK`、`TABLE_RAW_PIPE`；testcase:777-778 §7.2 增两行映射 | 失败面合计 §7 11 + §12.2 2 = 13 |
| P1-3 | P1 | **部分闭合** | spec:230 已改「`git diff -- package.json` 的差异只允许出现在 `scripts` 段；依赖段用 `npm pkg get` 前后比对」；plan:431-432 同步；但 testcase:655 仍引旧句「`git diff -- package.json` 为空（`scripts` 段允许加 `check:markdown`…）」，testcase:659 判据只比依赖段、未验「差异只在 scripts」 | 残留：**P1-8**（测试未覆盖新判据）+ **P2-11**（引用句陈旧） |
| P1-4 | P1 | **已闭合** | spec:165「另用归档 `observation-*.json/.md` 对做独立 golden」；spec:316 D9「`renderObservation(JSON.parse(json)) === md`」；plan:331-337 Step 4 命令；testcase:483-488 同一命令；归档件存在（`observation-r1.json:4/33/34/39` 的 items/open/coverage/closure 与 `observation-r1.md:1-15` 同形） | 独立 golden 可机检 |
| P1-5 | P1 | **部分闭合** | testcase:440/456/472 正文已改为 spec:147/148/149 + `rule-cross.mjs:172`/`rule-report-index.mjs:61`；但 testcase:713「\| 40 \| TC-M3-02 \| 边界 \| spec:172 \|」、testcase:715「spec:61」、testcase:717「spec:107-111」仍为旧锚 | 残留：**P2-12**（§6 总表未同步） |
| P1-6 | P1 | **已闭合** | spec:196 黑名单含「`### ${`」；plan:397 含「`>\s*\$\{`」「`-\s*\$\{`」 | 三类前缀覆盖齐全 |
| P1-7 | P1 | **已闭合** | plan:324「`lines` 前两行保持（`MD_ITEMS_HEADER` 与 `'\|---\|---\|---\|'`）；只追加数据行…0 数据行时不得多出空行」；plan:352「每个块（h1/h2/para/notes/bullets/表）之后追加一个 `blank()`；`renderTemplate` 末尾仍 `replace(/\n+$/, '') + '\n'`」 | 逐字节映射已写死 |
| P2-1 | P2 | **已闭合** | spec:232「（依据 PRD §9-1）」；spec:233「（依据 PRD §6-2）」 | — |
| P2-2 | P2 | **已闭合** | spec:233「allowlist 各项（P2 豁免 + 归档项）均有理由」 | 括注仍窄，见 P2-16 |
| P2-3 | P2 | **已闭合** | spec:254「与既有 6 段 `runCheck` 同形接入」 | — |
| P2-4 | P2 | **已闭合** | testcase:35「3 个文件 6 处」并补 `rule-cross.mjs:172/176`、`md-table.test.mjs:34` | — |
| P2-5 | P2 | **已闭合** | spec:101 已冻结单元格间距 | 即 P0-1 的规范根因 |
| P2-6 | P2 | **已闭合** | plan:47「**不迁移（边界）**：M8…进 allowlist；M9–M11…按文件进 allowlist」 | — |
| P2-7 | P2 | **已闭合** | plan:274「`.bullets(['暂无跨模型数据'])`（`bullets` 自带 `- `，传裸文本）」 | — |
| P2-8 | P2 | **已闭合** | plan:254/263 `tmp/tc-M3/out`；plan:413 首行「`markdown-generation ok（N 个文件 / M 条豁免）`」 | 与 testcase §A.3/§11 一致 |
| P2-9 | P2 | **已闭合** | plan:71「同一测试文件顶部还需（Step 4 用）：text, bold, italic, inlineCode, link, code, hr, renderDocument, md, h1, para」 | 以注释补 import 说明，未给 import 语句（不阻塞） |
| P2-10 | P2 | **维持接受** | PRD:191「`{ raw }` 单元格是否允许长期存在…[Assumption, TBD]」；testcase:793「不设机械判据」 | 属产品决策，无机械判据 |

### 7.2 重新点算

| 计数项 | 本轮结果 | 证据 |
|---|---|---|
| 用例总数 | 69 例 | testcase:670「## 6 总表（69 例）」；§6 表体行 674-742 共 69 行；正文 69 条 |
| 正 / 负 / 边界 | 33 / 11 / 25（和 69；负 + 边界 36 ≥ 正 33） | testcase:783；逐条点算未变 |
| AC 数 | 10（AC1–AC10） | spec:222-233 |
| 失败面 | 13 = §7 11 行 + §12.2 2 行 | spec:208-218；spec:306-309；testcase §7.2 767-779 共 13 行 |
| allowlist | 9 条 | spec:292-300；plan:398「spec §12.1 九项」 |
| plan Task | 10 个 | plan:51/216/248/268/283/298/313/341/361/417 |
| M 条目 | 13（M1–M13） | spec:145-157 |
| 本轮 P0 / P1 / P2 | 1 / 1 / 7 | 本文件 7.4、7.5 |

### 7.3 八维复核

| # | 维度 | 本轮结论 | 关键证据 |
|---|---|---|---|
| 1 | 需求覆盖 | 通过（附 P2-16） | AC1–AC8 一一对应；AC9/AC10 已补依据（spec:232-233） |
| 2 | spec 自洽 | 不通过（新 P0-3） | §4.1/plan:324 保留 `'\|---\|---\|---\|'` 分隔行字面量，与 AC1（spec:224）及黑名单（spec:195）冲突 |
| 3 | testcase 绑定 | 不通过（新 P1-8，残留 P2-12/P2-17） | 正文锚已修（testcase:440/456/472）；§6 总表仍旧（713/715/717）；AC7 新句未测（655/659） |
| 4 | plan 可执行性 | 不通过（新 P0-3） | Task 1/2/7/8 已可执行；Task 7 保留分隔行字面量但未给 checks.mjs 行级 allowlist |
| 5 | 逐字节风险 | 部分通过（新 P0-3） | P0-1/P1-4 已修；M6 字节可保，但保字节的方式（保留字面量）触发 AC1 |
| 6 | 防漏机制 | 不通过（新 P0-3） | P1-1/P1-6 已修；checks.mjs 不在 §12.1 且无行级豁免，扫描器必命中 |
| 7 | 事实锚 | 部分通过 | 正文锚已对；§6 总表与 TC-DEP-01 引用句仍陈旧（P2-11/P2-12） |
| 8 | 越界与禁止项 | **全过、无问题** | plan:3「未写业务代码」；testcase:5-12 只改本文件、夹具只落 `tmp/`；命令无机器绝对路径 |

### 7.4 新增问题（P0 / P1）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 建议修法 |
|---|---|---|---|---|
| P0-3 | P0 | plan:324「`lines` 前两行保持（`MD_ITEMS_HEADER` 与 `'\|---\|---\|---\|'`）；只追加数据行」；`tools/observation-check/checks.mjs:159`「`const lines = [MD_BANNER, MD_TITLE, '', MD_ITEMS_HEADER, '\|---\|---\|---\|']`」、`:172`「`lines.push(MD_OPEN_HEADER, '\|---\|---\|---\|---\|')`」；spec:195「`'\|---'` / `'\| ---'` 字面量」；spec:224 AC1；spec:292-300 allowlist 无 checks.mjs | M6 迁移后 `checks.mjs` 仍保留两条手写分隔行字面量；该文件不在 §12.1 文件级 allowlist，plan 也未按 §6.3 给行级豁免。按现文实施，扫描器必命中 `checks.mjs`，AC1/AC6 不可达；同时 AC1「不再出现手写分隔行」被 §4.1 的保字节方式直接违反。 | 二选一：① 在 plan/allowlist 增 checks.mjs 两条行级豁免 `{file, line, rule, reason}`（理由：M6 逐字节保留表头/分隔行）；② 改为从 `tableLines(...)` 取表头与分隔行、删除字面量，并同步 §4.1 的「保持原样」措辞。两者必须与 AC1 口径一致。 |
| P1-8 | P1 | testcase:655「覆盖：AC7 spec:230『`git diff -- package.json` 为空（`scripts` 段允许加 `check:markdown`…）』」；testcase:657-659 步骤只跑 `git diff` + 读依赖段，判据仅 `depsBefore===depsAfter` | spec:230 已改为「差异只允许出现在 `scripts` 段」，但 TC-DEP-01 未断言「diff 只落在 scripts」；若有人改 `name`/`engines` 等非 scripts 段，依赖段仍相等，测试会放过 → AC7 新判据未被覆盖。 | 在 TC-DEP-01 增加 `git diff -- package.json` 的 hunk 头断言（只允许 `"scripts"` 区段），并同步覆盖引用句（见 P2-11）。 |

### 7.5 新增问题（P2）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 处置 |
|---|---|---|---|---|
| P2-11 | P2 | testcase:655「`git diff -- package.json` 为空（`scripts` 段允许加 `check:markdown`…）」 | 引用句与 spec:230 新文本不一致（旧文已删）。 | **本轮修**：改为新 AC7 原文。 |
| P2-12 | P2 | testcase:713「\| 40 \| TC-M3-02 \| 边界 \| spec:172 \|」、testcase:715「spec:61」、testcase:717「spec:107-111」 | §6 总表三条仍指旧锚，与正文（440/456/472）矛盾；总表是覆盖账索引，读者会按旧锚回查失败。 | **本轮修**：同步为 `spec:147/148/149`（或正文同款组合锚）。 |
| P2-13 | P2 | testcase:763「### 7.2 失败面覆盖（spec §7 逐行，spec:206-218）」 | 表内已含 §12.2 两行（777-778），标题仍称「spec §7 逐行」，范围标注过期。 | **下轮修**：标题改为「§7 + §12.2 失败面，13 行」。 |
| P2-14 | P2 | spec:227「AC4 … \| `node --test tools/observation-check/write.test.mjs`」 | AC4 的验证方式仍是自指测试，未把 §12 D9 的独立 golden 写进 AC。 | **下轮修**：AC4 验证方式补「+ 归档 golden 命令（§12 D9）」。 |
| P2-15 | P2 | spec:3「状态：定稿（第 1 轮互审后修订，见 §12）」；spec:5「修订记录：首版…」 | 文末已有 §12.3「审计后补充裁定」，但状态与修订记录未记第 1 轮交付审计。 | **下轮修**：状态改「第 1 轮交付审计后修订」，修订记录补 §12.3。 |
| P2-16 | P2 | spec:233「allowlist 各项（P2 豁免 + 归档项）均有理由」 | §12.1 九项还含 View 实现、扫描器自指、specTestCaseGate，不属「P2 豁免 + 归档项」；括注与清单不一致。 | **下轮修**：改为「allowlist 九项（含生成器本体与自指）」。 |
| P2-17 | P2 | testcase:440「`pairRows.length ? renderTable(...) : ['- 暂无可比的两个模型']`」、testcase:456「`rows.length ? renderTable(...) : ['- 暂无跨模型数据']`」 | 两处「原文摘句」用省略号，不是所引行的逐字子串（源行还含 `.trimEnd().split('\n')`）。 | **下轮修**：改为逐字片段或去掉引号改「节选」。 |

### 7.6 第 2 轮结论

- **通过：否。**
- **有条件通过：否。** P0-3 是 AC1/AC6 可达性问题，需改 plan/allowlist 或 §4.1，不是可带条件放行的观察项。
- **不通过（打回清单）：P0-3、P1-8。**
- **上轮闭合情况**：P0 已闭合 2/2；P1 已闭合 5/7（P1-1、P1-2、P1-4、P1-6、P1-7），部分闭合 2/7（P1-3、P1-5），残留降级为 P1-8 / P2-11 / P2-12；P2 已闭合 9/9（P2-1…P2-9），P2-10 维持接受。
- **计数：P0 = 1、P1 = 1、P2 = 7；P0/P1 未清零。**
- **进入实现前必须完成**：
  1. P0-3：给 `tools/observation-check/checks.mjs` 两条分隔行做行级 allowlist，或改为从 `tableLines` 取表头/分隔行；同步 AC1 与 §4.1 措辞；
  2. P1-8：TC-DEP-01 增「diff 只落 scripts 段」断言；
  3. P2-11 / P2-12：同步 TC-DEP-01 引用句与 §6 总表三条旧锚。
- **本审计动作**：只读核对 + 仅写本文件；未改 spec / testcase / plan，未改源码，未 commit。命令类判据（`node --test`、`npm run check`、`git status`）未实跑，均为静态核对。

## 八、第 3 轮复审（收口）

> 本节为当前结论；第七节保留为第 2 轮历史。

### 8.1 目标项复核

| 编号 | 本轮复核项 | 状态 | 证据（文件:行 + 原文子串） | 说明 |
|---|---|---|---|---|
| P0-3 | M6 分隔行字面量与 AC1 冲突 | **已闭合** | spec:318「`checks.mjs` 不得保留 `'\|---'` 字面量；表头与分隔行由 `tableLines({ sep:'compact' })` 产出」；plan:324「`lines` 起始改为 `[MD_BANNER, MD_TITLE, '', ...tableLines({ headers: ['编号','结论','依据/理由'], rows: itemRows, sep: 'compact' })]`」「open 表在 `MD_OPEN_SECTION, ''` 后 spread `tableLines(...)`」 | 不再保留分隔行字面量，`checks.mjs` 无需进 allowlist；但 open 空分支引出 P1-9 |
| P1-8 | TC-DEP-01 未验 AC7 新判据 | **已闭合** | testcase:654「`git diff -U0 -- package.json`」；testcase:656「`git diff -U0 -- package.json` 的 `^[-+]` 行不落在 `scripts` 段以外」 | 判据已覆盖「差异只落 scripts」 |
| P2-11 | TC-DEP-01 引用句陈旧 | **已闭合** | testcase:652「AC7 spec:230「不新增运行时依赖：`dependencies`/`devDependencies` 逐键不变」」 | 已用 spec:230 新文案 |
| P2-12 | §6 总表旧锚未同步 | **未闭合** | testcase:710「\| 40 \| TC-M3-02 \| 边界 \| spec:172 \|」、testcase:712「spec:61」、testcase:714「spec:107-111」；正文 testcase:440/456/472 已改 | 总表仍指旧锚，见 8.4 |
| P1-4 | M6 独立 golden | **已闭合（附 P2-18）** | spec:165「独立 golden 用 `golden.test.mjs` 的 `observation-r3.expected.md`」；spec:316 D9；plan:333-334「`node --test tools/observation-check/golden.test.mjs`」；testcase:481-485；归档 golden 文件存在（`golden/observation-r3.expected.md`、`observation-r3.json`） | golden 存在且可跑；但 golden.test 用 `checkRendered` 归一化比较，与 D9 的 `===` 有差（P2-18） |

### 8.2 重新点算

| 计数项 | 本轮结果 | 证据 |
|---|---|---|
| 用例总数 | 69 例 | testcase:667「## 6 总表（69 例）」；正文 69 条 |
| 正 / 负 / 边界 | 33 / 11 / 25（和 69；负 + 边界 36 ≥ 正 33） | testcase:780；逐条点算未变 |
| AC 数 | 10（AC1–AC10） | spec:222-233 |
| 失败面 | 13 = §7 11 行 + §12.2 2 行 | spec:208-218；spec:306-309；testcase:760-776 共 13 行 |
| allowlist | 9 条 | spec:292-300；plan:398「spec §12.1 九项」 |
| plan Task | 10 个 | plan:51/216/248/268/283/298/313/341/361/417 |
| M 条目 | 13（M1–M13） | spec:145-157 |
| 本轮 P0 / P1 / P2 | 0 / 1 / 7 | 本文件 8.3、8.4 |

### 8.3 仍未闭合与新增问题（P1）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 建议修法 |
|---|---|---|---|---|
| P1-9 | P1 | plan:324「open 表在 `MD_OPEN_SECTION, ''` 后 spread `tableLines({ headers: ['对象','依据','影响','建议'], rows: openRows, sep: 'compact' })`」同段「0 数据行时仅表头 + 分隔行，不多空行」；`tools/observation-check/checks.mjs:169-171`「`if (!doc.open \|\| doc.open.length === 0) {`」「`lines.push(MD_NONE);`」「`} else {`」；`docs/superpowers/reviews/2026-11-21-rule-eval-script-first/observation-r1.md:10-12`「## 补充项」「无。」 | 现有 M6 对 open 为空有专门分支输出 `无。`；plan 只写「open 表 spread tableLines」与「0 数据行仅表头+分隔行」，未保留 `MD_NONE` 分支。照字面改，open 为空的产物会从「无。」变成「表头+分隔行」，M6 字节漂移；而 `write.test` 自指、`golden.test` 的 r3 夹具 open 非空（golden.test:27 要求 `open.length >= 1`），现有测试都抓不到。 | Task 7 Step 2 明写：`doc.open` 为空仍 `lines.push(MD_NONE)`，仅非空时 spread open 表；同时在 golden 增加一组 open 为空的样例（或用 `observation-r1` 的 `无。` 断言），锁住该分支。 |

### 8.4 仍未闭合与新增问题（P2）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 处置 |
|---|---|---|---|---|
| P2-12 | P2 | testcase:710「\| 40 \| TC-M3-02 \| 边界 \| spec:172 \|」、testcase:712「spec:61」、testcase:714「spec:107-111」 | §6 总表仍指旧锚，与正文 440/456/472 矛盾；本轮声明「已按新覆盖更新」与实际不符。 | **本轮修**：同步为 `spec:147/148/149`（或正文同款组合锚）。 |
| P2-13 | P2 | testcase:760「### 7.2 失败面覆盖（spec §7 逐行，spec:206-218）」 | 表内已含 §12.2 两行（774-775），标题仍称「spec §7 逐行」。 | **下轮修**：标题改为「§7 + §12.2 失败面，13 行」。 |
| P2-14 | P2 | spec:227「AC4 … \| `node --test tools/observation-check/write.test.mjs`」 | AC4 验证方式仍只列自指测试，未列 `golden.test.mjs`（§12 D9）。 | **下轮修**：AC4 验证方式补 `node --test tools/observation-check/golden.test.mjs`。 |
| P2-15 | P2 | spec:3「状态：定稿（第 1 轮互审后修订，见 §12）」；spec:5「修订记录：首版…」 | §12.3 已有 D8–D11，但状态与修订记录未记第 1 轮交付审计与 D11。 | **下轮修**：状态改「第 1 轮交付审计后修订」，修订记录补 §12.3。 |
| P2-16 | P2 | spec:233「allowlist 各项（P2 豁免 + 归档项）均有理由」 | §12.1 九项还含 View 实现、扫描器自指、specTestCaseGate，不属「P2 豁免 + 归档项」。 | **下轮修**：改为「allowlist 九项（含生成器本体与自指）」。 |
| P2-17 | P2 | testcase:440「`pairRows.length ? renderTable(...) : ['- 暂无可比的两个模型']`」、testcase:456「`rows.length ? renderTable(...) : ['- 暂无跨模型数据']`」 | 两处「原文摘句」用省略号，不是所引行的逐字子串（源行还含 `.trimEnd().split('\n')`）。 | **下轮修**：改为逐字片段或去掉引号改「节选」。 |
| P2-18 | P2 | spec:316「断言 `renderObservation(JSON.parse(json)) === expected`」；`tools/observation-check/golden.test.mjs:18-20`「`const r = checkRendered(DOC, EXPECTED)`」；`tools/observation-check/checks.mjs:215-216`「`const expected = normText(renderObservation(doc))`」「`const actual = normText(mdText)`」 | D9 写的是逐字 `===`，golden.test 实际用 `checkRendered`，先 `normText`（CRLF→LF、去行尾空白、trimEnd）再比；逐字节口径被放宽，纯空白漂移不会红。 | **下轮修**：或把 D9 改为「归一化后相等」，或在 golden.test 增一条 `renderObservation(DOC) === EXPECTED` 的严格断言。 |

### 8.5 第 3 轮结论

- **通过：否。**
- **有条件通过：否。** P1-9 是 M6 open 为空分支的逐字节回归缺口，需改 plan 后重审，不是可带条件放行的观察项。
- **不通过（打回清单）：P1-9。** P2-12…P2-18 记录，不阻塞但建议随修。
- **P0 已清零；P1 未清零（P1 = 1）。**
- **本轮闭合**：P0-3、P1-8、P2-11 已闭合；P1-4 已闭合（附 P2-18）；P2-12 未闭合。
- **计数：P0 = 0、P1 = 1、P2 = 7。**
- **进入实现前必须完成**：
  1. P1-9：Task 7 保留 `doc.open` 为空 → `MD_NONE` 分支，并补 open 空 golden；
  2. P2-12：同步 §6 总表第 40/42/44 行旧锚；
  3. P2-18：统一 D9 与 golden.test 的比较口径（逐字 `===` 或明说归一化）。
- **本审计动作**：只读核对 + 仅写本文件；未改 spec / testcase / plan，未改源码，未 commit。命令类判据（`node --test`、`npm run check`、`git status`）未实跑，均为静态核对。

## 九、第 4 轮复审（终轮）

> 本节为当前结论；第八节保留为第 3 轮历史。

### 9.1 目标项复核

| 编号 | 本轮复核项 | 状态 | 证据（文件:行 + 原文子串） | 说明 |
|---|---|---|---|---|
| P1-9 | open 为空仍走 `MD_NONE` | **部分闭合** | spec:318「`doc.open` 为空时仍走 `MD_NONE` 分支」；plan:324「`doc.open` 为空时保持 `MD_NONE` 分支（`lines.push(MD_NONE)`）」 | `MD_NONE` 已写回；但 open 段落的前导空行与 `MD_OPEN_SECTION` 位置仍有新缺口，见 P0-4 |
| P2-12 | §6 总表旧锚 | **已闭合** | testcase:710「\| 40 \| TC-M3-02 \| 边界 \| spec:147 / rule-cross:172 \|」；testcase:712「spec:148 / rule-report-index:61」；testcase:714「spec:149」 | 与正文 440/456/472 一致 |
| P2-13 | §7.2 标题范围 | **已闭合** | testcase:760「### 7.2 失败面覆盖（§7 + §12.2，13 行）」 | 表内 764-776 共 13 行 |
| P2-14 | AC4 未列 golden | **已闭合** | spec:227「`node --test tools/observation-check/write.test.mjs` + `node --test tools/observation-check/golden.test.mjs`」 | 与 D9 一致 |
| P2-15 | 状态/修订记录未更新 | **已闭合** | spec:3「状态：定稿（第 1 轮互审 + 交付审计后修订，见 §12）」；spec:5「第 1 轮交付审计后补 §12.2 与 §12.3 D8–D11」 | — |
| P2-16 | AC10 括注过窄 | **已闭合** | spec:233「allowlist 九项（含生成器本体与自指）均有理由」 | 与 §12.1 九项一致 |
| P2-17 | 引用非逐字 | **已闭合** | testcase:440「`['- 暂无可比的两个模型']`」（节选）；testcase:456「`['- 暂无跨模型数据']`」（节选） | 已标节选 |
| P2-18 | D9 与 golden 口径不一 | **已闭合** | spec:316「按 `checkRendered` 的归一化口径比较（与该测试同口径，不另立 `===`）」；plan:334「按 `checkRendered` 归一化口径相等」；testcase:484 同 | — |

### 9.2 重新点算

| 计数项 | 本轮结果 | 证据 |
|---|---|---|
| 用例总数 | 69 例 | testcase:667「## 6 总表（69 例）」；正文 69 条 |
| 正 / 负 / 边界 | 33 / 11 / 25（和 69；负 + 边界 36 ≥ 正 33） | testcase:780；逐条点算未变 |
| AC 数 | 10（AC1–AC10） | spec:222-233 |
| 失败面 | 13 = §7 11 行 + §12.2 2 行 | spec:208-218；spec:306-309；testcase:764-776 共 13 行 |
| allowlist | 9 条 | spec:292-300；plan:398「spec §12.1 九项」 |
| plan Task | 10 个 | plan:51/216/248/268/283/298/313/341/361/417 |
| M 条目 | 13（M1–M13） | spec:145-157 |
| 本轮 P0 / P1 / P2 | 1 / 0 / 0 | 本文件 9.3 |

### 9.3 新增问题（P0）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 建议修法 |
|---|---|---|---|---|
| P0-4 | P0 | plan:324「非空时 `lines.push(MD_OPEN_SECTION, '', ...tableLines({ headers: ['对象','依据','影响','建议'], rows: openRows, sep: 'compact' }))`」；`tools/observation-check/checks.mjs:168`「`lines.push('', MD_OPEN_SECTION, '');`」；`tools/observation-check/golden/observation-r3.expected.md:10-14`「（空行）」「## 补充项」「（空行）」「\| 对象 \| 依据 \| 影响 \| 建议 \|」「\|---\|---\|---\|---\|」；plan:333-334「`node --test tools/observation-check/golden.test.mjs`」Expected exit 0 | 现有布局是「先 `'', MD_OPEN_SECTION, ''` 三行，再按空/非空分支」。plan 把 `MD_OPEN_SECTION` 放进非空分支：若删除原第 168 行，open 为空时缺「## 补充项」；若保留第 168 行，非空时标题重复。且非空分支 `lines.push(MD_OPEN_SECTION, '', ...)` 缺少 items 表后的前导空行，与 golden r3 的第 10 行空行不符，Task 7 Step 4 必红。 | 写死为：保留 `lines.push('', MD_OPEN_SECTION, '')` 不变；`doc.open` 为空 → `lines.push(MD_NONE)`；非空 → `lines.push(...tableLines({ headers: ['对象','依据','影响','建议'], rows: openRows, sep: 'compact' }))`（不再重复 section 与空行）。 |

### 9.4 第 4 轮结论

- **通过：否。**
- **有条件通过：否。** P0-4 是 M6 open 段落的逐字节布局错误，Task 7 Step 4 golden 按现文不可达。
- **不通过（打回清单）：P0-4。** P2-12…P2-18 已全部闭合，无新增 P2。
- **P0 未清零（P0 = 1）；P1 已清零（P1 = 0）。**
- **本轮闭合**：P2-12、P2-13、P2-14、P2-15、P2-16、P2-17、P2-18 均已闭合；P1-9 的 `MD_NONE` 部分已闭合，open 段落布局残留为 P0-4。
- **计数：P0 = 1、P1 = 0、P2 = 0。**
- **进入实现前必须完成**：P0-4——按 9.3 修法调整 Task 7 Step 2 的 open 段落布局，再跑 `golden.test.mjs` 与 `write.test.mjs`。
- **工作区状态**：`npm run check` 已全绿（由主 agent 实跑，含本报告表格列数检查）；该绿灯针对当前文档与工作区，不覆盖尚未实现的 Task 7 字节行为。
- **本审计动作**：只读核对 + 仅写本文件；未改 spec / testcase / plan，未改源码，未 commit。命令类判据（`node --test`、`npm run check`、`git status`）未实跑，均为静态核对。

## 十、第 5 轮终轮收口（2026-11-23）

> 本节为当前结论；第九节保留为第 4 轮历史。

### 10.1 P0-4 复核

| 编号 | 复核项 | 状态 | 证据（文件:行 + 原文子串） | 说明 |
|---|---|---|---|---|
| P0-4 | open 段 push 顺序逐字节复现 | **已闭合** | plan:324「open 段先无条件 `lines.push('', MD_OPEN_SECTION, '')`（保持原位置与前导空行），`doc.open` 为空 → `lines.push(MD_NONE)`，非空 → `lines.push(...tableLines({ headers: ['对象','依据','影响','建议'], rows: openRows, sep: 'compact' }))`」；spec:318「open 段先无条件 `'', MD_OPEN_SECTION, ''`，`doc.open` 为空仍走 `MD_NONE`」；`tools/observation-check/checks.mjs:168`「`lines.push('', MD_OPEN_SECTION, '');`」、`:169-171`「`if (!doc.open \|\| doc.open.length === 0) {`」「`lines.push(MD_NONE);`」「`} else {`」、`:172`「`lines.push(MD_OPEN_HEADER, '\|---\|---\|---\|---\|');`」 | 三段顺序一致：无条件 section+空行 → 空走 `MD_NONE` → 非空走表头+分隔行+数据行；`tableLines({sep:'compact'})` 的头/分隔行与 `MD_OPEN_HEADER`/`\|---\|---\|---\|---\|` 同字节。items 起始数组亦与 checks.mjs:159 同序。可逐字节复现。 |

### 10.2 重新点算

| 计数项 | 本轮结果 | 证据 |
|---|---|---|
| 用例总数 | 69 例 | testcase:667「## 6 总表（69 例）」；正文 69 条 |
| 正 / 负 / 边界 | 33 / 11 / 25（和 69；负 + 边界 36 ≥ 正 33） | testcase:780；逐条点算未变 |
| AC 数 | 10（AC1–AC10） | spec:222-233 |
| 失败面 | 13 = §7 11 行 + §12.2 2 行 | spec:208-218；spec:306-309；testcase:764-776 共 13 行 |
| allowlist | 9 条 | spec:292-300；plan:398「spec §12.1 九项」 |
| plan Task | 10 个 | plan:51/216/248/268/283/298/313/341/361/417 |
| M 条目 | 13（M1–M13） | spec:145-157 |
| 本轮 P0 / P1 / P2 | 0 / 0 / 0 | 本文件 10.1 |

### 10.3 接受的 P2（不阻塞）

| 编号 | 级别 | 内容 | 处置 |
|---|---|---|---|
| P2-10 | P2 | PRD:191「`{ raw }` 单元格是否允许长期存在…[Assumption, TBD]」；testcase:793「不设机械判据」 | **接受**：属产品决策，与 PRD 开放问题一致，不设机械判据；P2-1…P2-9、P2-11…P2-18 均已闭合。 |

### 10.4 第 5 轮结论

- **通过：是。**
- **P0/P1 清零**（P0 = 0、P1 = 0）。
- **P2 = 0（未闭合）；接受项 P2-10 单列如上，不阻塞。**
- **闭合情况**：P0-4 已闭合；P1-9 的 `MD_NONE` 与 open 段布局均已覆盖；P2-12…P2-18 已闭合。
- **工作区状态**：`npm run check` 已全绿（由主 agent 实跑，含本报告表格列数检查；本席未跑）。
- **交付判断**：spec / testcase / plan 达到可执行标准，可进入实现；实现时按 Task 7 Step 2/4 复跑 `golden.test.mjs` 与 `write.test.mjs` 守住 M6 字节。
- **本审计动作**：只读核对 + 仅写本文件；未改 spec / testcase / plan，未改源码，未 commit。命令类判据（`node --test`、`npm run check`、`git status`）未实跑，均为静态核对。

---

审计席：reviewer-audit｜审计时间：2026-11-23（Asia/Shanghai）｜轮次：第 5 轮（终轮收口）
