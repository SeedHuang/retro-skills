# 交付审计表：rule-eval 评测产物目录去轮次层 + rule hash 清空（plan 承接审计）

> **审计声明**
> - 审计席：reviewer-audit（交付审计）。本实例独立填写，未代填他人签名。
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区（2026-11-23）；审计对象为 `docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md`（下称 spec）、`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design-testcase.md`（下称 testcase）、`docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md`（下称 plan），需求来源 `docs/prd/20261123123324-rule-eval-flat-layout-rule-hash.md`（下称 PRD）。只读抽查 `scripts/`、`skills/rule-eval/SKILL.md`、`package.json`、`docs/reports/review/` 既有交付审计。
> - 回答目标：回答用户六条重点判据——① spec 的 M1–M5、AC1–AC15、每个状态转移与失败面是否都有 plan 任务承接；② plan 每个 Task 是否有明确文件与行号、可执行步骤、每步验证命令与预期、独立完成判据；③ plan 是否与 spec/testcase 在路径形态、退出码、文案、`--if-rule-changed` 状态机、submissions 文件名、迁移分类与回滚、无故障钩子约束上冲突；④ plan 是否越界；⑤ testcase 的每个 TC 是否有 plan Task 或显式验收债承接，TC-CLN-13 / TC-MIG-15 是否按 spec A7 记为代码审查项；⑥ 文档命名与落点是否符合仓库约定。并给出 P0 / P1 / P2 清单与「通过 / 有条件通过 / 不通过」结论。
> - 工具限制：本会话仅提供 Read / Glob / Grep / Write / Edit，**无 shell / RunCommand**；`npm run doc:name`、`node --test`、`npm run check`、`git status` 均未实际运行。命令类判据按 `package.json`、脚本源码与文档原文静态核对；落点核对用 Read / Grep 只读抽查。
> - 数字取数命令：本会话无 shell，计数用 Read / Grep 静态核对——testcase §6 总表声明 54 例（`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design-testcase.md:657`「## 6 总表（54 例）」），分型声明 22 / 11 / 21（同文件 `:783`「正 22 / 负 11 / 边界 21；负 + 边界 = 32 ≥ 正 22」）；spec AC1–AC15 共 15 行（`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:299-313`）；plan 共 11 个 Task 标题（`docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:43/103/197/290/392/622/807/833/881/924/980`）。
> - 查无记录：对 `docs/devworkflows` 以检索式 `rule-eval-flat-layout|2026-11-23` 检索，结果 No matches found（0 条）；据此本任务无 `gate-record.md` 可核。
> - 未授权不查：未被要求不查；只读仓库内上述路径，未访问仓外路径；未改 spec / testcase / plan；未执行 git 写操作，未提交。
> - 事实为真：下列 `path:line` 原文子串均来自本轮 Read / Grep 输出；未运行命令类判据，已在对应行标注「静态核对」。

## 一、审计范围与依据

| 对象 | 路径 | 审计用途 |
|---|---|---|
| spec | `docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md` | §2 范围 M1–M5、§3 输入输出、§4 布局与读写契约、§5 rule hash 清空与状态机、§6 扁平迁移、§7 AC1–AC15、§9 A7 |
| testcase | `docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design-testcase.md` | §5 用例正文（TC-FIX / W1 / GRD / CLN / MIG / RPT / REG / SKL）、§6 总表 54 例、§7 覆盖账、§9.2 验收债 |
| plan | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md` | Task 1–11 的改动文件、步骤、验证命令、完成判据、Testcase 覆盖映射 |
| PRD | `docs/prd/20261123123324-rule-eval-flat-layout-rule-hash.md` | D1–D5 假设来源、§7 影响清单、附录检索记录 |
| 模板 | `skills/parliament-ledger/assets/delivery-audit.md` | 本表 A 节 / B 节 / 结论字段 |

### 依据锚抽查（14 处，均只读命中）

| # | 路径:行 | 原文子串 | 用途 |
|---|---|---|---|
| 1 | `docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:209` | 「只写标记，不删任何东西」 | S0 状态判据 |
| 2 | `docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:270` | 「每个源文件必有一个目标」 | 迁移校验 |
| 3 | `docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:311` | 「迁移前后生成的 §3/§4 数据行计数一致」 | AC13 |
| 4 | `docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:312` | 「按两个节标题切片后做字符串断言」 | AC14 |
| 5 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:485` | 「throw new Error('--if-rule-changed 不能与 --all / --model 同用')」 | 退出码冲突 |
| 6 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:597` | 「understanding/manifest.json」 | S0 误删派生文件 |
| 7 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:682` | 「if (entries.some((e) => e.isFile())) return 'model'」 | 迁移分类 |
| 8 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:722` | 「if (f === 'round.json') shells.push(join(dir, f))」 | 轮次目录清理 |
| 9 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:867` | 「s.includes('--if-rule-changed')」 | AC14 验证方式 |
| 10 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:998` | 「RULE_CLEAN_FAIL_AFTER」（命令另含第二个环境变量名，均以竖线连接） | 无后门检索 |
| 11 | `scripts/rule-clean.mjs:58` | 「function main() {」 | rule-clean 无顶层 catch |
| 12 | `scripts/check-exec-submissions.test.mjs:109` | 「const from = join(execDir, 'submissions', '20261117-v2', 'm'」 | 既有守卫测试源路径 |
| 13 | `scripts/rule-run.mjs:510` | 「const alreadyDone = moves.length === 0」 | 迁移 no-op 判据 |
| 14 | `package.json:6` | 「"doc:name": "node scripts/doc-name.mjs --check docs"」 | 命名检查入口 |

## 二、A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A1 | 终态对账 | spec / testcase / plan 三份在盘，状态可定位 | 过程 | hit | spec 状态「定稿（第 1 轮互审后修订）」（spec:3）；testcase 有编写日期（testcase:4）；plan 无显式状态行（plan:1-13），按「待执行」处理，状态行缺失转 P2-8 | 适用 | spec:3；testcase:4；plan:1-13 |
| A2 | P0 / P1 清零 | P0 = 0 且 P1 = 0 | 过程 | miss | **P0 = 7、P1 = 9，未清零**；详见第四节问题清单 | 适用 | 本文件 P0-1…P0-7、P1-1…P1-9 |
| A3 | 落点抽查 ≥ 3 | 抽查锚点行存在且内容匹配 | 过程 | hit | 抽查 14 处全部命中（见「依据锚抽查」），覆盖 spec、plan、rule-clean、守卫测试、rule-run、package.json | 适用 | 本文件「依据锚抽查（14 处）」 |
| A4 | P2 三态齐 | 每条 P2 有明确处置结论 | 过程 | hit | P2-1…P2-8 均给出「本轮修 / 下轮修 / 接受风险」之一，无悬空项 | 适用 | 本文件 P2 表「处置」列 |
| A5 | 数字一致 | 求和 = 用例数；关键计数与正文一致 | 过程 | hit | 54 = 22 + 11 + 21（testcase:657、testcase:783）；spec AC1–AC15 = 15 行（spec:299-313）；plan Task 1–11 = 11 个标题；本审计 P0 / P1 / P2 = 7 / 9 / 8 | 适用 | testcase:657；testcase:783；spec:299-313；plan:43…980 |
| A6 | 升级项终裁 | 是否存在需升级给用户 / 议长终裁的项 | 过程 | hit | P0-1、P0-2、P0-6、P0-7 属 spec 与 plan 冲突，按「用户 > 规则 > 本席」直接以 spec 为准，不需用户另行裁决；P0-3/4/5 为 plan 内部不可执行，交 plan 作者修 | 适用 | 本文件 P0 表；spec:180/209/270/311 |

## 三、B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec M1–M5 → plan 任务映射 | 每个范围项至少 1 个 plan Task | 交付物 | hit | M1→Task 1/2；M2→Task 3/4（Task 2 文件名）；M3→Task 5；M4→Task 6/10；M5→Task 8/9 | 适用 | spec:51-55；plan:43/103/197/290/392/622/807/833/881/924 |
| B2 | spec AC1–AC15 → plan 步骤与验证 | 每条 AC 至少 1 个可执行步骤或测试 | 交付物 | miss | AC1–AC12、AC14 有步骤；AC13 无步骤（P1-5）；AC15 仅 Task 4 的 `--all` 新测试，`--model` 与派生文件保留未显式验证（P1-4）；AC9 退出码与 plan 实现冲突（P0-1） | 适用 | spec:299-313；plan:1016-1018；plan:318-335；plan:791 |
| B3 | spec §5.5 状态转移、§5.6 / §6.4 失败面 | 每行状态转移与失败面都有 plan 步骤 / 测试 / 验收债 | 交付物 | miss | S0 四种转移无测试承接（P1-1）；退出码 2 未落地（P0-1）；迁移冲突、空壳、轮次目录、同名同内容 skip 未落地（P0-6）；round.json-only 分类错（P0-7） | 适用 | spec:209-219；spec:225-231；spec:277-286；plan:404；plan:682；plan:722；plan:759-763 |
| B4 | testcase 54 个 TC → plan Task 或显式验收债 | 每个 TC 有 Task 映射或验收债声明 | 交付物 | hit | 54 条均有映射：Task 1–11 覆盖表见 plan:1011-1023；TC-CLN-13、TC-MIG-15 在 Task 11 记为「验收债，代码审查」；但映射级覆盖不等于步骤级覆盖（见 P1-1、P1-9） | 适用 | testcase:657；plan:1011-1023；testcase:465；testcase:614；testcase:470；testcase:619 |
| B5 | plan 每个 Task 可执行性 | 文件与行号、可执行步骤、每步验证命令与预期、独立完成判据 | 交付物 | miss | Task 3 测试与实现文案不一致且旧测试会断（P0-3/4）；Task 5 退出码与 S0 行为冲突（P0-1/2）；Task 6 主流程未接线且缺冲突/空壳处理（P0-5/6/7）；Task 8 验证弱于 AC14（P1-6）；Task 11 检索不可能 hits=0（P1-7） | 适用 | plan:197-287；plan:392-619；plan:622-803；plan:833-877；plan:980-1006 |
| B6 | plan 与 spec/testcase 冲突检查 | 路径形态、退出码、文案、状态机、submissions 文件名、迁移分类与回滚、无故障钩子 | 交付物 | miss | 退出码冲突（P0-1）；S0 删派生文件（P0-2）；迁移冲突无 exit 2、轮次目录不清（P0-6）；round.json-only 分类错（P0-7）；迁移版本回退缺失（P1-3）；Task 11 检索范围自相矛盾（P1-7） | 适用 | spec:180/209/270/277-286；plan:485/519/528/597/682/689/759-763 |
| B7 | plan 是否越界 | 是否声称本轮写业务代码 / 执行实现 / 提交；破坏性真实数据迁移是否需用户确认 | 交付物 | hit | plan 的 Task 1–10 是后续实现任务，含 `git add/commit`，不是本轮审计动作；Task 10 标题明确「需用户确认」，Step 1 先 dry-run 并「把输出贴给用户确认」，未把破坏性迁移写成无需确认；但全局约束把真数据迁移指到 Task 8（P1-8） | 适用 | plan:18-22；plan:924-976 |
| B8 | 文档命名与落点 | 是否符合 `npm run doc:name` 的日期前缀 / 目录语义；审计落点是否符合既有 review 目录 | 交付物 | hit | spec / testcase / plan 均在 `docs/superpowers/{specs,plans}` 且文件名以 `2026-11-23-` 开头，符合 DATE_DIRS 判据（`scripts/doc-name.mjs:44`、`:95-99`）；本审计落点 `docs/reports/review/<日期-主题>/delivery-audit.md` 与既有 `docs/reports/review/2026-11-20-rule-eval-multi-model/delivery-audit.md` 同形；`npm run doc:name` 未实跑（无 shell），静态核对入口 `package.json:6`、输出文案 `scripts/doc-name.mjs:258` | 适用 | `scripts/doc-name.mjs:44`、`:95-99`、`:258`；`package.json:6`；`docs/reports/review/2026-11-20-rule-eval-multi-model/delivery-audit.md:1` |
| B9 | gate-record 行 | 本次交付有 gate-record 且可核 | 交付物 | na | 不适用：`docs/devworkflows` 检索 `rule-eval-flat-layout` 与 `2026-11-23` 均为 0 条（查无记录见审计声明），本任务未进 dev-workflow 签字流程，无 gate-record 可核 | 不适用：无 gate-record | 审计声明「查无记录」 |

### 本席清单（8 项）

| # | 条目 | 判定 | 理由与证据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对 | na | 本次为 spec / testcase / plan 交付审计，未产生问题卡（issue-card），无卡片可核 |
| 2 | 审计席卡：级别匹配核对 | na | 同上，无问题卡 |
| 3 | 审计席卡：答辩合规核对 | na | 同上，无问题卡 |
| 4 | 审计席卡：计数一致核对 | hit | 问题卡数 0，求和 0 = 0；testcase 54 = 22 + 11 + 21（testcase:657、testcase:783）；本审计 P0 / P1 / P2 = 7 / 9 / 8 |
| 5 | 审计席卡：轮际对账核对 | na | 本次为单轮交付审计，无上一轮承诺清单可对账 |
| 6 | 审计席卡：落点真实核对 | hit | 抽查 14 处锚点全部存在且原文匹配（见「依据锚抽查」） |
| 7 | 审计席卡：证据复算核对 | hit | 静态复算：spec AC1–AC15 = 15；plan Task 1–11 = 11；testcase 54 = 22 + 11 + 21；均与正文声明一致 |
| 8 | 审计席卡：转录核对 | na | 本次无 `gate-record.md`，无签字摘句可转录（同 B9） |

## 四、问题清单

### P0（7 条，必须打回）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 建议修法 |
|---|---|---|---|---|
| P0-1 | P0 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:485`「throw new Error('--if-rule-changed 不能与 --all / --model 同用')」；同文件 `:519`「throw new Error(`标记不可解析：${rel(REPO, p)}`)」、`:528`「throw new Error('标记 sha256 不是 64 位小写十六进制')」；`scripts/rule-clean.mjs:58`「function main() {」、`:389`「main()」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:180`「同给退出码 2」、`:307`「→ 退出 2，产物与标记均不变」 | plan 用普通 `throw new Error` 处理参数互斥、标记不可解析、字段不符、规则缺失；`rule-clean.mjs` 的 `main()` 没有顶层 catch，Node 将以 **退出码 1** 结束，而 spec §5.3 / §5.5 / AC9 明确要求 **退出码 2**。plan 自己的测试在 `plan:442` 也断言 `r.status === 2`，按 plan 实现必红。 | 在 `rule-clean.mjs` 增加 `fail(2, message)` 与顶层 `try/catch`（照 `scripts/rule-run.mjs:793-795` 的 `return e.exitCode ?? 1` 形态）；所有参数/标记/规则缺失错误改用 `fail(2, ...)`；补 `--if-rule-changed` 参数互斥的 exit 2 测试。 |
| P0-2 | P0 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:597`「for (const f of ['understanding/manifest.json', 'execution/manifest.json', 'execution/replay-slim.json', 'execution/round-meta.json']) push(join(dataRoot, ...f.split('/')))」；同文件 `:599-600` 追加 `ab-*.json` 与 `evals/results`；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:209`「只写标记，不删任何东西」 | S0（标记缺失且四个产物目录**无模型子目录**）但存在 manifest / replay-slim / round-meta / ab / evals 等派生文件时，`collectHashTargets` 仍返回非空，`--yes` 会删除这些文件；S0 dry-run 也会打印「将清理 n 项」而不是 spec 要求的「将写标记」。 | 在 `runIfRuleChanged` 中先探测四个产物目录是否存在模型子目录；S0 无模型子目录时把 `targets` 置空，只写标记；或把「模型目录」与「派生文件」分两组，S0 不取派生组。补一条「无模型子目录但保留 manifest」的测试，断言 manifest 仍在且 stdout 含「将写标记」。 |
| P0-3 | P0 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:247`「assert.ok(res.findings.some((f) => f === '文件名 weird.json 与 v2--T01-E1-01.json 不一致'))」；同文件 `:272`「findings.push(`${rel(file)}：文件名 ${name} 与 ${expected} 不一致`)」 | plan 的守卫实现给 finding 加了 `rel(file)：` 前缀，但同一 Task 的测试用 **严格相等** 断言无前缀字符串；两者不可能同时成立，Task 3 Step 5「全部 PASS」不可达。 | 测试改为 `.includes('文件名 weird.json 与 v2--T01-E1-01.json 不一致')`（与 testcase TC-GRD-05 的 `includes` 口径一致），或把实现改成无前缀（但会破坏既有守卫风格，不建议）。 |
| P0-4 | P0 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:212`「for (const r of runs) write(join('runs', 'm', `${r.runId}.json`), r)」、`:213`「for (const s of subs) write(join('submissions', 'm', `${s.specVersion}--${s.submissionId}.json`), s)」；`scripts/check-exec-submissions.test.mjs:109`「const from = join(execDir, 'submissions', '20261117-v2', 'm'」、`:112`「renameSync(from, to)」 | Task 3 把 `seed` 改成单层后，既有用例「提交账目录与字段不一致（轮次 / 模型）→ 红」仍从旧路径 `submissions/20261117-v2/m/...` 取源，`from` 已不存在，`renameSync` 将抛 `ENOENT`，Task 3 Step 5 的「全部 PASS」不可达。plan Files 虽列了 `:100-125`，但 Step 1–5 没有更新该用例。 | 重写该用例为单层不匹配夹具（如 `submissions/other/v2--T01-E1-01.json` 或 `submissions/m/weird.json`），删除「轮次目录」断言；并在 Task 3 增加一步明确「更新/删除旧三级断言用例」。 |
| P0-5 | P0 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:625`「Modify: `scripts/rule-run.mjs:466-567`」、`:669`「Step 3: 替换分类与计划函数」、`:791`「`migrateRule` 的提交阶段改为：复制 → 比对 → 删源 → 删空壳 → `rewriteUnderstandingEvidence`」；`scripts/rule-run.mjs:478`「// ── 计划阶段：平铺复述 → replays/<日期-版本>/<模型>/ ──」、`:510`「const alreadyDone = moves.length === 0」 | plan 只定义了新函数 `planFlatten` / `rewriteUnderstandingEvidence`，却没有明确删除/替换 `migrateRule` 原有「平铺复述 → 两级目录」计划段（rule-run.mjs:478-496），也没有说明把 `planFlatten` 的 `moves` / `shells` / `conflicts` 接入 `moves` 与 `alreadyDone`。按现文实现，旧逻辑仍会生成两级 replays，且 `alreadyDone` 只看旧 `moves` 与 manifest，迁移可能直接 no-op，Task 6 测试的 `--yes` 分支必失败。 | 在 Task 6 明确写出：① 删除/替换 rule-run.mjs:478-496；② `const plan = planFlatten(...)`，用 `plan.moves` / `plan.shells` / `plan.conflicts`；③ `alreadyDone` 改为 `moves.length === 0 && shells.length === 0 && manifest 已升级`；④ 提交阶段按 `moves` 复制、按 `shells` 删除。 |
| P0-6 | P0 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:759-763`「conflicts.push(mv.to)」与「return { moves, shells, warnings, conflicts }」；同文件 `:722`「if (f === 'round.json') shells.push(join(dir, f))」、`:725`「if (!files.length) { shells.push(join(dir, modelName)); continue }」、`:791`「复制 → 比对 → 删源 → 删空壳」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:270`「每个源文件必有一个目标」、`:271`「删除空壳」、`:286`「删除已创建的副本」 | `planFlatten` 只把冲突收进数组，没有任何「冲突 → 退出 2、一个文件都不动」的实现；同名目标内容相同也没有「跳过」分类或 stdout 输出；`shells` 只收 `round.json` 与空模型目录，**没有把搬空后的轮次目录本身加入待删列表**；校验阶段的「每个源文件有目标 / runId 集合一致 / 目标不落 superseded 或受保护文件」也没有代码。AC10 / AC11 与 TC-MIG-01/04/05/07 无法通过。 | 在 plan 阶段后加 `if (conflicts.length) throw fail(2, ...)`；把「目标已存在且内容相同」标记为 `skip` 并打印「跳过」；把搬空后的 `dir` 本身加入 `shells`；实现四项校验并补冲突、同名同内容、轮次目录消失、runId 集合一致测试。 |
| P0-7 | P0 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:682`「if (entries.some((e) => e.isFile())) return 'model'」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:95`「直接子目录只能是模型目录」、`:258`「轮次目录内的 `round.json`（无写入方，见 PRD 附录 A.1）：不迁入、不读取，提交阶段删除」 | 一个轮次目录若只剩 `round.json`（无模型子目录），`classifyDir` 因「有文件」直接判为 `model`，原位保留；迁移后会留下形如 `20261121` / `20261121-v2` 的目录，违反 §4.1 与 AC10「四个轮次层目录消失」。 | 在「有文件」分支之前先判断：若目录内文件全部为 `round.json`（或轮次元数据白名单），归为 `round` / `empty-round` 并在提交阶段删除；补一个 `round.json`-only 夹具测试。 |

### P1（9 条，应改）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 建议修法 |
|---|---|---|---|---|
| P1-1 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:404`「在 `scripts/rule-clean.test.mjs` 加四条：」；同文件 `:1017`「Task 5」行（TC-CLN-01…CLN-15、CLN-18、CLN-19）；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:209-219` | Task 5 只写 4 条测试，却映射 17 条 TC；S0 四种状态转移（spec:209-212）、标记字段校验（spec:216）、规则文件缺失（spec:217）、`--if-rule-changed` 与 `--all`/`--model` 互斥（spec:218）、CRLF 差异（spec:227）、`evaluatedAt` 可选（spec:162）、`--all` 删标记（spec:169）、`--model` 裁键（spec:313）均无 plan 测试。 | 按 TC-CLN 逐条补测试或在 Task 5 增加「测试清单」步骤并明确写入 `rule-clean.test.mjs`；至少补 S0 四态、exit 2、CRLF、`evaluatedAt`、`--all` 标记删除、`--model` 裁键。 |
| P1-2 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:791`「校验阶段增加「每个新 `statusEvidence` 指向的文件存在」」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:270`「每个源文件必有一个目标；迁移后 runId 集合与迁移前一致；所有目标路径不落在 `superseded/` 或受保护文件上」 | 校验只写了一句 prose，没有代码或步骤实现「每个源文件有目标 / runId 集合一致 / 目标不落受保护路径 / statusEvidence 目标存在」四项；TC-MIG-01/02/04 依赖这些校验。 | 在 Task 6 增加 `validatePlan(plan, before)` 步骤：源文件集合 = 目标集合、runId 集合相等、目标路径不以 `superseded/` 开头且不命中白名单、`statusEvidence` 新路径逐个 `existsSync`；每项给失败退出码与测试。 |
| P1-3 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:689`「if (!version \|\| !sid) throw fail(2, `提交账缺 specVersion/submissionId，不允许从文件名回填：${fileName}`)」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:112`「迁移时字段缺失才允许从轮次目录名 `<日期>-<specVersion>` 取版本，仍取不到则报错退出 2」 | plan 在 `specVersion` 字段缺失时直接报错，没有利用轮次目录名 `<日期>-<specVersion>` 回退；spec 明确允许「字段缺失才从轮次目录名取版本」。旧提交账缺字段时迁移会直接失败，与 spec 的迁移路径不一致。 | 给 `submissionTargetName` 传入轮次目录的 `specVersion` 线索：字段优先；字段缺失且轮次目录名可解析时用目录版本；两者都没有才 `fail(2)`；仍禁止从文件名回填。 |
| P1-4 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:314`「断言改为 `understanding/runs/ModelA`、`execution/runs/ModelA` 等单层路径」；同文件 `:318`「test('clean --all：删模型目录、派生文件与 rule-hash.json，保留 authored 与 runs 根层'」；`:1016`「Task 4」行（TC-CLN-16、CLN-17、TC-FIX-01）；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:313`「单层布局下」 | Task 4 只新增 `--all` 测试；`--model M1` 只删 M1、保留 M2、裁 manifest 键、保留 `replay-slim.json` / `ab-*.json` / `rule-hash.json` 未显式验证；`TC-CLN-16` 映射到 Task 4 但 fixture 没有 `replay-slim` / `ab` / `evals/results`。 | 增加 `--model M1` 双模型测试：四个 `M1/` 删除、`M2/` 保留、两份 manifest 与 `round-meta` 只裁 M1 键、`replay-slim` / `ab-*` / `rule-hash` 仍在；fixture 补齐这些派生文件；`TC-FIX-01` 移到 Task 9/10。 |
| P1-5 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1018`「Task 6」行（TC-MIG-01…MIG-15、TC-RPT-01、RPT-02、TC-GRD-07）；同文件 `:813`「Test: 无需新增；由 Task 9 回归覆盖。」；`:886-919` Task 9 步骤；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:311` AC13 | AC13 要求迁移前后 `buildUnderstandingSection` / `buildExecutionSection` 的 §3/§4 数据行计数一致（§3 忽略最后一列「证据」），但 plan 没有任何步骤生成前后两段并比对；Task 7 只说注释，Task 9 只跑测试，Testcase 映射把 TC-RPT-01 记到 Task 6 但 Task 6 步骤未包含报告生成。 | 在 Task 6 或 Task 9 增加显式步骤：迁移前保存 `buildUnderstandingSection` / `buildExecutionSection` 输出；迁移后重跑；断言 `after.e === before.e`，§3 去掉最后一列后逐字相等；对应 TC-RPT-01 / TC-RPT-02。 |
| P1-6 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:867`「const ok=s.includes('--if-rule-changed')&&s.includes('rule-hash.json')&&s.includes('<模型>/')&&s.includes('<specVersion>--<submissionId>')」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:312`「按两个节标题切片后做字符串断言」 | Task 8 的验证对整个 `SKILL.md` 做 `includes`，只要术语出现在任意位置就 PASS；AC14 要求「评测顺序」节含 `--if-rule-changed` 与 `rule-hash.json`、「资产与报告落点」节含 `<模型>/` 与 `<specVersion>--<submissionId>`，整文件断言会放过错位。 | 照 testcase TC-SKL-01（testcase:652）按 `## 评测顺序` 与 `## 资产与报告落点（项目提供）` 切片后分别断言四项；把该命令写进 Task 8 Step 4。 |
| P1-7 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:998`「node scripts/search.mjs 'RULE_CLEAN_FAIL_AFTER」；同文件 `:19`「不提供 `RULE_CLEAN_FAIL_AFTER` / `RULE_MIGRATE_FAIL_AFTER` 一类故障注入钩子」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:344` 同名字符串 | `search.mjs` 默认扫描全仓文本（含 `docs/`），plan 自身与 spec 都写了这两个字符串；命令必然命中至少 2 条，`Expected: hits=0` 不可能成立，Task 11 Step 3 无法通过。 | 把检索范围收窄到代码：在 search.mjs 命令后加 `--include 'scripts/*.mjs'`（或 `--include '*.mjs'`），再要求 `hits=0`；或在文档中明确「只查 `scripts/`」。 |
| P1-8 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:18`「真实数据迁移必须单独走 Task 8，且先 dry-run 征得用户同意」；同文件 `:22`「在 Task 8 之前保持只读」；同文件 `:924`「## Task 10: 存量真实数据迁移（需用户确认）」 | 全局约束把「真实数据迁移」指到 Task 8，但 Task 8 实际是「SKILL.md 同步」；真实迁移是 Task 10。按现文执行会出现「Task 8 之前只读」与「Task 10 才迁移」的错位，且读者可能误以为 Task 8 会写真实数据。 | 把 plan:18 与 plan:22 的「Task 8」改为「Task 10」；Task 8 仅保留 SKILL.md 文档改动。 |
| P1-9 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1014`「Task 2」行（TC-W1-03、TC-W1-04、TC-W1-05、TC-GRD-06）；同文件 `:118-135` 只新增一个 run+submission 测试；`:170-181` 只改 TC-EXEC-07；`:635-660` 只覆盖 understanding run 迁移；`:1018` 声称 Task 6 覆盖全部 MIG | 覆盖表按「声明」覆盖，但步骤只实现部分：Task 2 没有跨 specVersion 同名 submissionId 测试（TC-W1-05）；Task 6 只测 understanding run / statusEvidence，没有 execution runs / submissions / replays 的迁移、冲突、skip、空壳、未知根 JSON 测试。 | 要么按 `:1014` / `:1018` 的映射补齐测试；要么把映射收缩到实际步骤，并把未实现 TC 明确列为验收债，避免「映射已覆盖」的假象。 |

### P2（8 条，记录 / 建议）

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 处置 |
|---|---|---|---|---|
| P2-1 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1016`「Task 4」行（TC-CLN-16、CLN-17、TC-FIX-01） | TC-FIX-01 是「夹具落点与真数据零改动」（testcase:243-248），与 Task 4 的 `rule-clean` 遍历改造无关；映射会误导实现者以为 Task 4 要负责真数据零改动。 | **本轮修（建议）**：把 TC-FIX-01 移到 Task 9 / Task 10 的全局验证。 |
| P2-2 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:574-581`「删除失败：」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:219`「输出已删项与失败项」 | 清理中途失败时 plan 只输出失败项，没有输出已删项；spec §5.5 / §5.6 要求「输出已删项与失败项」。 | **本轮修（建议）**：在 `failed` 分支先遍历已成功删除的 targets 打印「已删 <path>」，再打印失败项。 |
| P2-3 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:729`「目录名 ${modelName} 与字段 modelId ${fieldModel} 不一致，已按字段迁入 ${targetModel}」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:255`「目录名 X 与字段 modelId Y 不一致，已按字段迁入」 | plan 的告警在 spec 逐字文案后追加了目标目录名；testcase 的正则因是前缀匹配仍能通过，但严格逐字比对会漂移。 | **下轮修**：统一为 spec 的逐字文案，目标目录另起一行输出。 |
| P2-4 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:726`「const sample = readJsonIfExists(join(dir, modelName, files[0]))」 | 轮次内模型目录只读 `files[0]` 的 `modelId`；若同一模型目录内多份文件字段不一致，迁移会静默按第一份处理。 | **下轮修**：读取该目录全部 JSON 的 `modelId`，不一致时告警或 `fail(2)`。 |
| P2-5 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:959`「重生成当前报告（环境允许时）」 | 「环境允许时」没有定义跳过条件；AC13 依赖报告生成，若环境不允许则 AC13 无证据。 | **下轮修**：写明可跳过的条件与替代证据（如 `buildUnderstandingSection` 纯函数比对不依赖报告目录）。 |
| P2-6 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1003-1005`「把结论写进交付审计」「在 `delivery-audit.md` 的对应条目记录」 | 未给 `delivery-audit.md` 具体路径；交付审计由审计席填写，Task 11 由实现方写同一文件可能代填/冲突。 | **下轮修**：指定独立代码审查记录路径（如 `docs/reports/review/<本次>/code-review.md`），或明确只把结论交给审计席，不直接写审计表。 |
| P2-7 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:264`「（spec §2.2 / §4.5）」 | spec 没有 §2.2（Grep `§2.2` 于 spec 返回 No matches found）；该锚指向不存在章节。 | **本轮修**：改为「spec §4.5」或「spec §4.1/§4.5」。 |
| P2-8 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1-13`「For agentic workers」（plan 头无状态行）；`package.json:11`「"check:plans"」 | plan 没有状态行，也未登记 `current.json`；与仓库既有 plan 的「状态 / current.json」做法不一致，终态对账只能按「待执行」推断。 | **下轮修**：补 `状态：待执行`，按 `docs/superpowers/plans/current.json` 约定登记，并在 Task 9 增加 `npm run check:plans`。 |

## 五、结论（第 1 轮）

- **通过：否。**
- **有条件通过：否。** P0 项是与 spec 冲突或 plan 自身不可执行，不是可带条件放行的观察项。
- **不通过（打回清单）：P0-1…P0-7；P1-1…P1-9。** P2-1…P2-8 记录，不阻塞但建议随修。
- **计数：P0 = 7、P1 = 9、P2 = 8。**
- **进入实现前必须完成**：
  1. P0-1：`rule-clean` 所有参数/标记/规则缺失错误改为退出码 2；
  2. P0-2：S0 无模型子目录时不得删除派生文件；
  3. P0-3 / P0-4：Task 3 测试与实现文案、既有守卫测试同步；
  4. P0-5 / P0-6：Task 6 迁移主流程接线、冲突 exit 2、空壳与轮次目录删除、同名同内容 skip；
  5. P0-7：`round.json`-only 轮次目录分类修正。
- **P1 建议一并修**：Task 5 / Task 6 的测试覆盖与校验、迁移版本回退、AC13 验证步骤、AC14 按节切片、Task 11 检索范围、Task 8/10 编号、Testcase 映射与步骤一致。
- **本审计动作**：只读核对 + 仅写本文件；未改 spec / testcase / plan；未执行 git 写操作，未提交。工具限制：本会话无 shell / RunCommand，命令类判据均为静态核对，`npm run doc:name` / `node --test` / `npm run check` 未实跑。

## 六、复审记录（第 2 轮）

> 复审对象：同一路径 `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md`（plan 状态已改为「待执行（审计第 1 轮打回后修订）」）。spec 与 testcase 未改，复审只读回看 spec §4.3/§4.5/§5.2–§5.6/§6.2–§6.4/§7 与 testcase TC-CLN-19、TC-MIG-06/08/09/11/12/14、TC-RPT-01。以下计数覆盖第 1 轮 A2 与「五、结论」的时点值；第 1 轮表格保留为历史。

### 6.1 第 1 轮 P0 / P1 / P2 逐条关闭状态

| 编号 | 上轮级别 | 状态 | 位置（文件:行 + 原文子串） | 理由 / 建议 |
|---|---|---|---|---|
| P0-1 | P0 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:471`「function fail(exitCode, message) {」、`:477`「export function main(argv = process.argv.slice(2)) {」、`:482`「return e.exitCode ?? 1」、`:589`「throw fail(2, '--if-rule-changed 不能与 --all / --model 同用')」、`:621`「throw fail(2, `标记不可解析：${rel(REPO, p)}`)」、`:628-630` 标记字段校验均改用 `fail(2)` | Task 5 Step 1 已加 `fail` 与顶层 try/catch，参数互斥、标记损坏/字段不符、规则缺失统一走退出码 2；与 spec §5.3 / §5.5 / AC9 对齐。残留观察：`process.exit(main())` 与 `process.exitCode = 1` 的交互建议在实现时用显式返回值，避免中途失败退出码被覆盖（P2 观察，不阻塞）。 |
| P0-2 | P0 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:650`「function hasModelDirs(dataRoot) {」、`:697`「const withArtifacts = hasModelDirs(dataRoot)」、`:698`「const targets = withArtifacts ? [...] : []」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:209`「只写标记，不删任何东西」 | S0 无模型子目录时 `targets` 置空，只写标记；dry-run 输出「将写标记」。S0 行为已修。S1 hash 不同但无模型子目录时仍会跳过派生文件清理，新增 P1-10。 |
| P0-3 | P0 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:281`「assert.ok(res.findings.some((f) => f.includes('文件名 weird.json 与 v2--T01-E1-01.json 不一致')))」；同文件 `:304-306` 实现仍给 finding 加 `rel(file)：` 前缀 | 测试已改为 `includes`，与实现前缀一致；P0-3 关闭。 |
| P0-4 | P0 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:229`「Step 2: 重写既有「目录与字段不一致」用例」、`:239`「writeFileSync(join(execDir, 'submissions', 'other', 'v2--T01-E1-01.json')...」、`:244`「assert.ok(res.findings.some((f) => f.includes('目录模型 other 与 modelId m 不一致')))」 | 旧用例已改为单层夹具，不再 `renameSync` 旧轮次路径；P0-4 关闭。 |
| P0-5 | P0 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:815`「删除 `scripts/rule-run.mjs:478-496` 的「平铺复述 → replays/<日期-版本>/<模型>/」整段」、`:818`「const plan = planFlatten(understanding, execDir)」、`:828`「const alreadyDone = moves.length === 0 && sameMoves.length === 0 && shells.length === 0」 | 旧计划段已明确删除，`planFlatten` 已接线，`alreadyDone` 已纳入 `sameMoves` 与 `shells`；P0-5 关闭。 |
| P0-6 | P0 | 已关闭（校验接线残留转 P1-2） | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:819`「if (plan.conflicts.length) throw fail(2, ...)」、`:885`「if (cls === 'empty-round' \|\| cls === 'round-meta-only') { shells.push(dir); continue }」、`:911`「shells.push(dir)」、`:977`「if (sameMoves.length) console.log(`migrate：跳过 ...`)」 | 冲突 exit 2、同名同内容 skip、轮次目录进 `shells` 均已落地。`validateFlatten` 虽已定义（`:950`），但 `migrateRule` 的集成代码（`:818-823`）没有调用它，且函数本身有缺陷，转 P1-2 未关闭。 |
| P0-7 | P0 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:847`「if (names.every((n) => n === 'round.json')) return 'round-meta-only'」、`:885`「if (cls === 'empty-round' \|\| cls === 'round-meta-only') { shells.push(dir); continue }」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:258`「轮次目录内的 `round.json` ... 提交阶段删除」 | `round.json`-only 已归 `round-meta-only` 并进入 `shells`，提交阶段删除；P0-7 关闭。 |
| P1-1 | P1 | 未关闭（部分） | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:566-568`「S0 无标记无模型目录 + `--yes`」「S0 无标记无模型目录 + dry-run」「S0 无标记有模型目录 + `--yes`」；同文件 `:564-575` 测试清单；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:211`「标记缺失但存在模型子目录，dry-run」 | 清单已覆盖大部分状态，但缺「S0 有模型子目录 + dry-run」（spec §5.5 第 3 行）与「产物目录不存在且标记 hash 相同」（spec §5.6）；清单仍是待写入测试的表格，未给具体测试代码。 |
| P1-2 | P1 | 未关闭（部分） | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:950`「function validateFlatten(plan, understanding, execDir) {」、`:954`「if (!targets.has(mv.to)) throw fail(2, `源文件无目标：${mv.from}`)」、`:960`「const beforeIds = runsBases.flatMap((b) => listJsonFiles(b).map((p) => readJsonIfExists(p)?.runId)).filter(Boolean).sort()」、`:961`「const afterIds = plan.moves.filter((m) => inRuns(m.from))...」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:270`「每个源文件必有一个目标；迁移后 runId 集合与迁移前一致；所有目标路径不落在 `superseded/` 或受保护文件上」 | `validateFlatten` 已定义但从未被调用（`plan:818-823` 只有 `planFlatten` 调用）；`if (!targets.has(mv.to))` 是拿 moves 的目标集合检查同一 moves，属循环自证；`beforeIds` 把 `understanding/runs/contexts.json` / `fact-*.json` 也计入 runId，而 `afterIds` 只取 moves，导致有受保护根文件时必误报；顶层已扁平模型目录的 run 也不在 moves 中，会误报 runId 集合不一致；受保护文件目标检查缺失。 |
| P1-3 | P1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:851`「function submissionTargetName(fileName, json, roundVersion) {」、`:852`「const version = json?.specVersion ?? roundVersion」、`:887`「const roundVersion = roundVersionOf(name)」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:112`「迁移时字段缺失才允许从轮次目录名 `<日期>-<specVersion>` 取版本」 | 迁移已支持「字段优先，字段缺失取轮次目录版本」，仍不允许从文件名回填；P1-3 关闭。 |
| P1-4 | P1 | 未关闭（部分） | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:386`「test('clean --all：删模型目录、派生文件与 rule-hash.json，保留 authored 与 runs 根层'」、`:395-397` 只断言 `rule-hash.json` 不存在、`contexts.json` / `questions.json` 存在；同文件 `:334-351` fixture 未写 `evals/results/demo.json` | `--model` 双模型测试已补，但 `--all` 未断言 `replay-slim.json`、`ab-v8-v9.json`、`round-meta.json`、`evals/results` 被删；`--model` 未断言 `round-meta` 只裁 M1 键；AC15 仍未完整验证。 |
| P1-5 | P1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1115`「Step 3: AC13 报告段迁移前后比对（P1-5）」、`:1130`「assert.equal(after.e, before.e)」、`:1131`「assert.equal(stripLastColumn(after.u), stripLastColumn(before.u))」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:311`「迁移前后生成的 §3/§4 数据行计数一致」 | Task 9 已增加迁移前后 `buildUnderstandingSection` / `buildExecutionSection` 比对，§3 去掉最后一列；P1-5 关闭。 |
| P1-6 | P1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1081`「const order=s.split('## 评测顺序')[1]?.split('## ')[0]??'';const assets=s.split('## 资产与报告落点（项目提供）')[1]?.split('## ')[0]??'';」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:312`「按两个节标题切片后做字符串断言」 | Task 8 已按两个节标题切片后分别断言四项；P1-6 关闭。 |
| P1-7 | P1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1254`「--include 'scripts/*.mjs'」 | 检索已收窄到 `scripts/*.mjs`，不再被 plan/spec 文档自身命中；P1-7 关闭。 |
| P1-8 | P1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:20`「真实数据迁移只能走 Task 10」、`:21`「在 Task 10 之前，真实数据目录 ... 保持只读」 | 全局约束已改指 Task 10；P1-8 关闭。 |
| P1-9 | P1 | 未关闭（部分） | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:793-800` 迁移测试表（6 行）、`:1274`「Task 6」行（TC-MIG-01…MIG-15、TC-GRD-07） | Task 2 已补跨版本用例；但 Task 6 测试表仍缺 TC-MIG-06（只含文件）、TC-MIG-08（无法分类空目录）、TC-MIG-09（空轮次目录）、TC-MIG-11（白名单/superseded）、TC-MIG-12（目录名与字段不一致告警）、TC-MIG-14（预演 `→` 与不写盘）的显式用例，映射仍大于步骤。 |
| P2-1 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1272`「Task 4」行（TC-CLN-16、CLN-17）、`:1277`「Task 9」行（... TC-FIX-01） | TC-FIX-01 已从 Task 4 移到 Task 9；P2-1 关闭。 |
| P2-2 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:716`「for (const p of removed) console.error(`已删：...`)」、`:717`「for (const f of failed) console.error(`删除失败：...`)」 | 中途失败已同时输出已删项与失败项；P2-2 关闭。 |
| P2-3 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:901`「warnings.push(`目录名 ${modelName} 与字段 modelId ${fieldModel} 不一致，已按字段迁入`)」、`:902`「warnings.push(`  → 目标：${targetModel}`)」 | 告警逐字文案已与 spec 对齐，目标目录另起一行；P2-3 关闭（但 warnings 仍未输出，见 P1-11）。 |
| P2-4 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:892`「const models = new Set()」、`:897`「if (models.size > 1) throw fail(2, `同目录内 modelId 不一致：${join(dir, modelName)}`)」 | 已改为读取目录内全部文件的 `modelId`，不一致即 exit 2；P2-4 关闭。 |
| P2-5 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1222`「完整 `node scripts/rule-report.mjs` 只有在 `scs` 可执行时才跑；不可执行时以本步为 AC13 的替代证据」 | 已定义 scs 不可用时的替代证据；P2-5 关闭。 |
| P2-6 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1239`「Create: `docs/reports/review/2026-11-23-rule-eval-flat-layout/code-review.md`」、`:1261`「不直接改 `delivery-audit.md`（审计表由审计席填写）」 | 已改为独立 `code-review.md`；P2-6 关闭。 |
| P2-7 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:298`「（spec §4.1 / §4.5）」 | 不再引用不存在的 §2.2；P2-7 关闭。 |
| P2-8 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:3`「状态：待执行（审计第 1 轮打回后修订）」、`:1146`「Step 5: 登记当前计划」、`:1162`「Run: `npm run check:plans`」 | 状态行已补，Task 9 登记 `current.json` 并跑 `check:plans`；P2-8 关闭。 |

### 6.2 本轮新增 / 仍开放问题

| 编号 | 级别 | 位置（文件:行 + 原文子串） | 问题 | 建议修法 |
|---|---|---|---|---|
| P0-8 | P0 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:975`「for (const mv of [...moves, ...sameMoves]) unlinkSync(mv.from)」、`:978`「rewriteUnderstandingEvidence(understanding)」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:271`「删除源文件 → 删除空壳 → 最后重写 manifest」、`:286`「删除已创建的副本，源目录与 manifest 保持迁移前布局」 | 提交阶段先删除 `moves` 与 `sameMoves` 的源文件，再执行 `rewriteUnderstandingEvidence`；该函数会因 `statusEvidence` 指向不存在文件而 `fail(1)`。此时源文件已删，现有 catch 只会删除已创建副本，无法恢复源目录，违反 §6.4「迁移中断源目录保持迁移前布局」。 | 把 `statusEvidence` 目标存在性校验提前到删除源文件之前；或先写 manifest 再删源；或先把源文件移动到临时备份、成功后删除、失败回滚。补一个「statusEvidence 缺失 → 源文件仍在」的测试。 |
| P1-10 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:697`「const withArtifacts = hasModelDirs(dataRoot)」、`:698`「const targets = withArtifacts ? [...] : []」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:215`「当前 hash != 标记 hash，`--yes`」「清理 + 覆盖标记」、`:192-193` 两份 manifest 与 `replay-slim.json` 删除 | S1 已有标记且 hash 不同，但只要没有模型子目录，`targets` 就为空，派生文件不会被清理；spec §5.4 的 `--if-rule-changed` 清理范围仍要求删除 manifest / replay-slim / ab / round-meta。 | 仅 S0（标记缺失）用 `hasModelDirs` 决定是否清理；S1 hash 不同时无论有无模型目录都收集派生目标。补「S1 hash 不同、无模型目录、有 manifest」测试。 |
| P1-11 | P1 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:901-902`「warnings.push(...)」、`:941`「return { moves, shells, warnings, conflicts }」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:255`「在 stdout 输出告警」 | `planFlatten` 收集了模型名不一致告警，但 `migrateRule` 的集成段（`:818-823`）没有打印 `plan.warnings`；TC-MIG-12 断言 stdout 含 `目录名 M1 与字段 modelId M2 不一致，已按字段迁入` 将失败。 | 在 `migrateRule` 的计划阶段（dry-run 与 `--yes` 都）遍历 `plan.warnings` 逐行 `console.log`；补 TC-MIG-12 对 stdout 的断言。 |
| P2-9 | P2 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:919`「const runId = f.replace(/-R\d+\.json$/, '')」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:262`「`execution/replays/<runId>-<replayerId>.json`」 | 根层平铺 replay 反查仍假设 `replayerId` 形如 `R<数字>`；spec 的 `<replayerId>` 未限定该形态，非 `R<数字>` 的复述者会导致 runId 解析错误或反查失败。 | 用 `runIndex` 的 runId 做前缀匹配（找最长的 `${runId}-` 前缀），或从后缀按最后一个 `-` 切分并校验；补一个 `replayerId` 非 `R1` 形态的边界夹具。 |

### 6.3 复审结论（第 2 轮）

- **P0 剩余：1 条**（P0-8 新增，未关闭）。第 1 轮 P0-1…P0-7 已全部关闭；P0-6 的校验函数虽已定义但未接线，归入 P1-2。
- **P1 剩余：6 条**（P1-1、P1-2、P1-4、P1-9 仍部分开放；P1-10、P1-11 本轮新增）。P1-3、P1-5、P1-6、P1-7、P1-8 已关闭。
- **P2 剩余：1 条**（P2-9 本轮新增）。P2-1、P2-2、P2-3、P2-4、P2-5、P2-6、P2-7、P2-8 已关闭。
- **结论：不通过（打回清单：P0-8；P1-1、P1-2、P1-4、P1-9、P1-10、P1-11）。** 不满足「P0 / P1 清零」，不得进入实现。
- **进入实现前必须完成**：P0-8 的提交顺序与回滚；P1-2 的 `validateFlatten` 接线与修正；P1-10 的 S1 无模型目录清理；P1-11 的 warnings 输出；P1-1 / P1-4 / P1-9 的测试补齐。
- **本审计动作**：只读复核 + 仅更新本文件；未改 spec / testcase / plan；未执行 git 写操作，未提交。命令类判据仍为静态核对（本会话无 shell）。

## 七、二次复审记录（第 3 轮）

> 复审对象：同一路径 `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md`（plan 已按第 2 轮剩余项再次修订）。spec / testcase 未改；复审只读回看 spec §5.4–§5.6、§6.3–§6.4 与 testcase TC-CLN-12/19、TC-MIG-05/06/08/09/11/12/14。以下计数覆盖第 6.3 节时点值。

### 7.1 上轮剩余项逐条关闭状态

| 编号 | 上轮级别 | 状态 | 位置（文件:行 + 原文子串） | 理由 |
|---|---|---|---|---|
| P0-8 | P0 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1023`「顺序（P0-8）：复制 → 校验副本 → 重写 manifest（含 statusEvidence 存在性校验）→ 删源 → 删空壳」、`:1034`「rewriteUnderstandingEvidence(understanding)」、`:1035`「for (const mv of [...moves, ...sameMoves]) unlinkSync(mv.from)」；`docs/superpowers/specs/2026-11-23-rule-eval-flat-layout-design.md:271`「删除源文件 → 删除空壳 → 最后重写 manifest」、`:286`「删除已创建的副本，源目录与 manifest 保持迁移前布局」 | 提交顺序已改为「复制 → 校验副本 → 重写 manifest → 删源 → 删空壳」；manifest / statusEvidence 失败时源文件仍在，catch 可删已创建副本。P0-8 关闭。残留观察：manifest 写成功后若 `unlinkSync` 失败，回滚仍不完整（P2 级，不阻塞本轮结论）。 |
| P1-1 | P1 | 未关闭（部分） | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:571`「test('--if-rule-changed：S0 有模型子目录 + dry-run → 打印将清理，不删'」、`:586`「test('--if-rule-changed：hash 相同且产物目录缺失 → 退出 0，不报错'」；同文件 `:350`「sha256: 'a'.repeat(64)」 | 两条测试已补，但共用的 `fixture()` 把 `rule-hash.json` 的 `sha256` 写成 `'a'.repeat(64)`，不是 `rules/demo.md` 的实际 hash。`plan:513-523` 的「hash 相同 → 跳过」与 `:586-599` 的「hash 相同且产物目录缺失」都会走「hash 不同」分支，测试不可能通过。 |
| P1-2 | P1 | 未关闭（部分） | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:869`「validateFlatten(plan)」、`:1001`「function validateFlatten(plan) {」、`:1032`「const afterRunIds = collectRunIds([...runFilesIn(understanding, execDir).filter((p) => !moving.has(p)), ...plan.moves.map((m) => m.to)])」、`:1033`「if (JSON.stringify(afterRunIds) !== JSON.stringify(beforeRunIds)) throw fail(1, ...」 | `validateFlatten` 已接线，且只做源存在、重复源、superseded、受保护目标检查，符合要求；runId 校验也已移到「复制完成后、删源之前」。但 `afterRunIds` 把 `runFilesIn(...)` 中已存在的目标文件与 `plan.moves.map(m => m.to)` 再拼一次，同一目标被计两次；`collectRunIds` 不去重，任何有 moves 的迁移都会因 runId 数量翻倍而 `fail(1)`。 |
| P1-4 | P1 | 未关闭（部分） | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:383`「const round = JSON.parse(readFileSync(join(base, 'execution/round-meta.json'), 'utf8'))」；同文件 `:339-352` fixture 只写 `contexts.json` / `replay-slim.json` / `ab-v8-v9.json` / `evals/results/demo.json` / `rule-hash.json` / `rules/demo.md`，未写 `round-meta.json` | `--model` 测试已补 `round-meta` 只裁 M1 的断言，`--all` 也补了 `replay-slim` / `ab` / `round-meta` / `evals/results` 删除断言；但 fixture 没有创建 `execution/round-meta.json`，`readFileSync` 会抛 `ENOENT`，`--model` 用例不可执行。 |
| P1-9 | P1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:843-848`「顶层模型目录原位保留（MIG-06）」「不可分类空目录（MIG-08）」「日期空壳（MIG-09）」「superseded 与受保护文件（MIG-11）」「目录名与字段不一致（MIG-12）」「默认预演不写盘（MIG-14）」；`:1333`「Task 6」行（TC-MIG-01…MIG-15、TC-GRD-07） | Task 6 测试表已补 MIG-06/08/09/11/12/14，映射与步骤基本对齐；P1-9 关闭。 |
| P1-10 | P1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:739`「const shouldClean = marker ? true : hasModelDirs(dataRoot)」 | S1 有标记且 hash 不同时不再依赖模型目录存在，仍会收集并删除派生文件；P1-10 关闭。 |
| P1-11 | P1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:868`「for (const w of plan.warnings) console.log(w)」 | `plan.warnings` 已在 `migrateRule` 计划阶段打印；P1-11 关闭。 |
| P2-9 | P2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:970`「const runId = [...runIndex.keys()].sort((a, b) => b.length - a.length).find((id) => f.startsWith(`${id}-`))」 | 根层 replay 反查已改为最长 runId 前缀匹配，不再假设 `R<数字>`；P2-9 关闭。 |

### 7.2 二次复审结论（第 3 轮）

- **P0 剩余：0 条**（P0-8 已关闭）。
- **P1 剩余：3 条**（P1-1、P1-2、P1-4 仍部分开放）。
- **P2 剩余：0 条**（P2-9 已关闭；P0-8 的 unlink 失败回滚仅为 P2 观察，不计数）。
- **结论：不通过（打回清单：P1-1、P1-2、P1-4）。** P1 未清零，不得进入实现。
- **进入实现前必须完成**：
  1. P1-1：让 `fixture()` 的 `rule-hash.json.sha256` 等于 `rules/demo.md` 实际 hash，或在这两条测试前重写标记；
  2. P1-2：`afterRunIds` 去掉重复的目标拼接（只从复制后的目标文件集合取一次），并补 MIG-05 同名同内容用例；
  3. P1-4：在 `fixture()` 中补 `execution/round-meta.json`（含 ModelA/ModelB 两键与 `durationMs`）。
- **本审计动作**：只读复核 + 仅更新本文件；未改 spec / testcase / plan；未执行 git 写操作，未提交。命令类判据仍为静态核对（本会话无 shell）。

## 八、三次复审记录（第 4 轮）

> 复审对象：同一路径 `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md`。本轮只复核 P1-1、P1-2、P1-4 三项；spec / testcase 未改。

### 8.1 三项复核

| 编号 | 状态 | 位置（文件:行 + 原文子串） | 理由 |
|---|---|---|---|
| P1-1 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:339`「import { createHash } from 'node:crypto'」、`:365`「const sha = createHash('sha256').update(readFileSync(join(root, 'rules', 'demo.md'))).digest('hex')」、`:366`「write(`${base}/rule-hash.json`, { rule: 'demo', rulesPath: 'rules/demo.md', sha256: sha, evaluatedAt: '2026-11-23T00:00:00Z' })」 | fixture 已用 `createHash('sha256')` 计算 `rules/demo.md` 的真实 hash 写入标记；测试文件顶部补了 `createHash` 导入。「hash 相同 → 跳过」与「hash 相同且产物目录缺失」不再走「hash 不同」分支。 |
| P1-2 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:1047`「const afterRunIds = collectRunIds(runFilesIn(understanding, execDir).filter((p) => !moving.has(p)))」 | `afterRunIds` 只扫描「非源文件」集合，不再追加 `plan.moves` 目标；复制后的目标副本已在 `runFilesIn` 中，不会重复计数。 |
| P1-4 | 已关闭 | `docs/superpowers/plans/2026-11-23-rule-eval-flat-layout.md:355`「write(`${base}/execution/round-meta.json`, {」、`:358-360`「ModelA: { specVersion: 'v8', durationMs: 1000, measure: 'measure-command' }」「ModelB: { specVersion: 'v8', durationMs: 2000, measure: 'measure-command' }」；同文件 `:397`「const round = JSON.parse(readFileSync(join(base, 'execution/round-meta.json'), 'utf8'))」 | fixture 已创建 `execution/round-meta.json`，含 ModelA/ModelB 两键与 `durationMs`；`--model` 测试的 `readFileSync` 不再 `ENOENT`。 |

### 8.2 三次复审结论（第 4 轮）

- **P0 剩余：0 条。**
- **P1 剩余：0 条。**
- **P2 剩余：0 条。**（P0-8 的「manifest 写成功后 unlink 失败回滚不完整」维持第 7 轮 P2 观察，不计数、不阻塞。）
- **最终结论：通过。** P0 / P1 已清零；打回清单为空。
- **备注**：本轮只读核对，未修改 spec / testcase / plan，未执行 git 写操作，未提交。命令类判据仍为静态核对（本会话无 shell）。
