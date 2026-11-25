# 交付审计表

> 声明：本审计表必由审计专员本人实例完成；主持人代填即违规；证据栏空 = 不通过，不是待补。
> 本表由 reviewer-audit 本人实例撰写；审计对象 = spec / testcase / plan 三件：
> `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md`、
> `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md`、
> `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md`。
> 审计范围 = plan 及其对 spec / testcase 的承接关系（Task ↔ FR-01～FR-05 / AC-01～AC-12、附录 A ↔ testcase 75 条、落点行号、三处一致）。
> 本轮只写本文件；未改 spec / testcase / plan / 业务代码，未 commit / push / 建分支。

## 术语（中文解释）

| 术语 | 中文解释 |
|---|---|
| 依据锚 | 结论所依赖的「文件:行 + 该行原文子串」，供复核者逐字比对。 |
| 落点 | plan 标注要改的具体文件与行号。 |
| 三处一致 | testcase、spec、plan 对同一命令名 / 固定串 / 字段名 / 目录形态 / 退出码的表述一致。 |
| 查无记录 | 给定范围 + 检索方式 + 结果（可为 0 条），用于证明「未找到」。 |
| P0 / P1 / P2 | P0 阻断交付；P1 必须修后才能进入实现；P2 记录即可。 |
| 轮际承诺 | 前序互审轮提出、本轮承诺处理的事项（G-01～G-11、T-1～T-6）。 |

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A1 | 终态对账 | 前两轮承诺数 = 关闭数，且承诺落在本轮交付物 | 对账 | hit | 承诺 11（G-01～G-11）+ 6（T-1～T-6）= 17；关闭 17。G 项在 testcase §8 有逐条状态；T 项仅文件头与 T-1 点名，逐条留档不足见 P2-7 | 适用（存在两轮互审） | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:5` `本文件同步第 2 轮：G-01～G-11 全部关闭、T-1～T-6 全部修复`；`:398` `问题项：**本轮 0 条未决**（G-01～G-11 全部关闭）→ **全过、无问题**`；`:212` `（T-1 已修：判据改为排除 *.test.mjs 后计数）` |
| A2 | P0/P1 清零 | P0 = 0 且 P1 = 0 | 计数 | miss | P0 = 0，但 P1 = 6（见问题表 P1-1～P1-6），未清零 | 适用（终局审计） | 本文件问题表 `P1-1` 依据锚 `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:569` `readDirReplays(dir)` 改为返回 `{ [key]: { replay, attempt } }`；`P1-5` 依据锚 `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:138` `throw new Error('任务原文为空，拒绝产出任务书')` |
| A3 | 落点抽查 ≥3 | 抽查 ≥3 个 plan 标注行号，现状文件该行存在且语义相符 | 抽查 | hit | 抽查 12 处均命中，覆盖 Task 1～Task 7；原文子串见证据列 | 适用 | `scripts/rule-exec.mjs:1202` `function runExecPrompt(flags) {`；`:1252` `function runStabilityPrompt(flags) {`；`:1716` `function runReplayInput(flags) {`；`:1284` `function runRecord(flags) {`；`:1480` `function runReplay(flags) {`；`:1588` `function runReplayBatch(flags) {`；`:2263` `if (!['tasks', 'record', 'exec-prompt',`；`scripts/rule-questions.mjs:204` `export function renderPromptMd(`；`scripts/rule-run.mjs:892` `function runRecordBatch(flags) {`；`:982` `function runRecord(flags) {`；`scripts/rule-report.mjs:412` `const evidenceSoftPoints = [`；`skills/rule-eval/SKILL.md:290` `- 执行度：<id>/execution/{tasks,manifest}.json` |
| A4 | P2 三态齐 | 每条 P2 均含「现象（文件:行 + 原文）/ 影响 / 修法」三态 | 核对 | hit | P2-1～P2-8 八条均三态齐，见问题表四列 | 适用 | 本文件问题表 `P2-2` 依据锚 `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:857` `- Task 1 → Task 2、Task 3、Task 4、Task 6`；`P2-4` 依据锚 `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:338` `stderr 匹配 /format-spec-sha/` |
| A5 | 数字一致 | 交付物声明的计数可复跑一致 | 复算 | hit | testcase 声明 75（14+19+12+15+15），plan 附录 A 亦 75；本席 Grep 分族复算：HAND 14=14、CHK 19=19、ANS 12=12、ATT 15=15、STAB 15=15（plan 附录 A ↔ testcase，逐族相等）；类型 正 31 / 负 28 / 边 16 与声明一致；spec §9 同写 75 | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:89` `分布：TC-HAND 14 / TC-CHK 19 / TC-ANS 12 / TC-ATT 15 / TC-STAB 15，合计 **75**；正例 31、负例 28、边界 16`；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:775` `本表覆盖全部 75 条`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:297` `共 75 条（正 31 / 负 28 / 边界 16）` |
| A6 | 升级项终裁 | 有升级项则逐条终裁；无则记 na | 裁决 | na | 三件交付物无「升级项 / 升级裁决」表项，本轮无用户或议长升级请求 | 仅当存在升级项时适用；本轮不适用 | 查无记录：范围三件交付物，方式 Grep `升级项\|升级裁决`，结果 0 条 |
| A7 | 用户指定命令实跑 | 5 条命令实跑并贴首行 | 命令 | na | 本席无命令执行工具；按用户指示「未实跑命令如实记 na」，下列命令未执行，仅以 Read/Grep/Glob 静态替代 | 用户要求实跑；本席环境不提供执行能力 | 未执行：`node scripts/check-plan.mjs deps --plan <plan>`、`… map …`、`… size …`、`node scripts/doc-name.mjs --check docs`、`(Select-String -Path scripts/*.mjs -Pattern '禁读' -AllMatches).Count`；静态替代见 A3、A5 与 B4 |
| A8 | 转录 / gate-record | gate-record 摘句行号逐字一致；gate-record 行存在 | 比对 | na | 本轮非 dev-workflow 签字轮：`docs/devworkflows/` 下 5 份 gate-record 均属其它任务，本轮 2026-11-25 交付无 gate-record | 仅当本轮有 gate-record 时适用；本轮不适用 | 查无记录：范围 `docs/devworkflows/**/gate-record.md`，方式 Glob，结果 5 条且无 `2026-11-25-rule-eval-handoff-contract`；本轮目录 `docs/reports/review/2026-11-25-rule-eval-handoff-contract/` 仅本文件 |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec 交付物 | 术语有中文解释；依据锚 ≥ 2 且跨 ≥ 2 文件；AC 可观察；§9 自查已回填 | 核对 | hit | 术语 6 条带中文；E-01～E-18 跨 `rule-exec` / `rule-questions` / `rule-report` / `wrap-answer` / `SKILL.md` 等 ≥2 文件；AC-01～AC-12 均给判定方式；§9 五行均为「已核」 | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:10` `**交接件（handoff）**：编排方交给子代理的那一组文件`；`:56` `[rule-exec.mjs:1211]` `const lines = [`；`:241` `AC-01` `四个入口带 --handoff 后各产出 task.md 与对应骨架`；`:295` `已核：文件存在且命名符合（testcase 头 :1-5）`（签名偏差见 P2-1） |
| B2 | testcase 交付物 | FR-01～FR-05 均有用例；AC-01～AC-12 全覆盖；用例有可机检判据；负例 + 边界 ≥ 正例 | 核对 | miss | AC 覆盖账 12 行全「无缺口」；75 条、正 31 / 负 28 / 边 16（44 ≥ 31）；但 TC-CHK-04、TC-ATT-05、TC-HAND-11 与 spec/plan 冲突（P1-3 / P1-4 / P1-6），判据不可直接转绿 | 适用 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:205` `验收 AC-01（spec:241 四入口产出 + 前 5 行）`；`:335` `hasNumbers 写成 "true"`；`:367` `[0].replay.attempt===2`；`:328` `（四份各自断言）` |
| B3 | plan 交付物 | 每 Task 有 Files / Interfaces / 可运行验证命令 / 完成判据 / 风险与回滚；Task 与 FR / AC 承接无缺口 | 核对 | miss | 7 个 Task 五要素齐、FR-01～FR-05 均有对应 Task；但 Task 5 未列 `runAb` 消费点（P1-1）、`_hint` 行式误判（P1-2）、失败分支退出码（P1-5）、understanding 任务句（P1-6） | 适用 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:501` `- Modify: scripts/rule-exec.mjs:536-558（readRunReplays）…:991-1022（judgeTask 行判定与 replayAttempts）`（未含 `:1767-1804`）；`:130` `return ['_hint', 'formatSpecSha', ...ELEMENT_KEYS]`；`:314` `task: 回答 ${cases.length} 道理解题` |
| B4 | 三件交叉一致 | 命令名 / 固定串 / 字段名 / 目录形态 / 退出码三处一致 | 比对 | miss | 10 个固定串三处字面一致（见下）；但退出码（P1-5、P2-3）与 `readRunReplays` 返回形状（P1-4）不一致 | 适用 | 一致项：`--handoff`（spec:79 / plan:239 / testcase:318）、`--check`（spec:130 / plan:345 / testcase:339）、`stability-verdict`（spec:209 / plan:602 / testcase:381）、`stabilityCompareFields`（spec:215 / plan:603 / testcase:378）、`stabilityComparatorVersion`（spec:215 / plan:603 / testcase:378）、`replayAttempts`（spec:181 / plan:510 / testcase:182）、`attempt-<N>.json`（spec:171 / plan:507 / testcase:26）、`BAN_READ_LINE`（spec:85 / plan:126 / testcase:329）、`ab 配对缺失：`（spec:179 / plan:569 / testcase:179）、`缺 <field>（可在 defaults 或命令行旗标提供）`（spec:163 / plan:482 / testcase:354）；不一致项见问题表 P1-4、P1-5、P2-3 |
| B5 | 范围纪律 | 只产出三份文档；不写业务代码；不 commit / push | 核对 | hit | 工作区无 `scripts/lib/handoff.mjs`、`scripts/lib/stability.mjs`、`scripts/lib/handoff.test.mjs`；三件文档存在；plan 明写 commit 归执行轮；本席只写本审计文件 | 适用 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:22` `本 plan 的 git commit 步骤归**执行轮**，由用户授权后执行；本设计轮不 commit、不 push、不建分支。`；查无记录：范围 `scripts/lib/`，方式 Glob `scripts/lib/handoff.mjs` / `scripts/lib/stability.mjs` / `scripts/lib/handoff.test.mjs`，结果 0 条 |

## 问题表

> 等级：P0 阻断交付 / P1 必须修 / P2 记录即可。每条给「文件:行 + 原文子串」证据与修法。

| ID | 等级 | 现象（文件:行 + 原文） | 影响 | 修法 |
|---|---|---|---|---|
| P1-1 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:569` `readDirReplays(dir)` 改为返回 `{ [key]: { replay, attempt } }`；同 Task Files `:501` 只列 `:794-800 / :808-840`，未列 `:1767-1804`；现状 `scripts/rule-exec.mjs:1779` `for (const r of Object.values(readDirReplays(base))) {`、`:1780` `const found = findRunById(execDir, r.runId)` | `Object.values` 得到 `{ replay, attempt }`，`r.runId` 为 `undefined`；`scripts/rule-exec.mjs:1784` `if (versions.size !== 1) throw fail(2, …)` 恒触发，`ab` 一律 exit 2；TC-ATT-09 / TC-ATT-10、AC-11 必红 | Task 5 Files 增列 `scripts/rule-exec.mjs:1767-1804`（`runAb`），Step 4 明写版本探测改读 `r.replay.runId`；或 `readDirReplays` 保持 `{ [key]: replay }`，attempt 另存映射 |
| P1-2 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:130` `return ['_hint', 'formatSpecSha', ...ELEMENT_KEYS]`；`:183` `const missing = [...want].filter((k) => !(k in (data ?? {})))`；`:381` 行式分支 `{ ...parseElements(...).elements, formatSpecSha: … }` 不补 `_hint`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:146` `_hint 只在 JSON 形态出现，行式形态不要求、也不得报未知键`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:337` `TC-CHK-06 … exit 0` | 合法行式 elements 因缺 `_hint` 被判 `缺键：_hint` → exit 2；TC-CHK-06 正例必红，违反 spec FR-02 规则 5 | `missing` 计算排除 `_hint`（与 `nulls` 同口径），或在行式分支显式豁免 `_hint`；同步修正 TC-CHK-07 的错误串（见 P2-4） |
| P1-3 | P1 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:145` `值类型（exec 值为字符串或布尔；`；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:198` `if (typeof data[k] !== 'string' && typeof data[k] !== 'boolean')`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:335` `hasNumbers 写成 "true"` 预期 `exit=2` | `"true"` 是字符串，按 spec / plan 的「字符串或布尔」放行 → exit 0；TC-CHK-04 必红，spec 与 testcase 对类型判定直接冲突 | spec FR-02 规则 4 改为逐字段类型（`hasNumbers` / `lookupHit` 必须布尔，其余字符串）；plan `checkSkeleton` 按 `ELEMENT_KEYS` 分类型校验；testcase 判据保留 |
| P1-4 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:509` `[{ file, replay, attempt, outcome }]（每 replayer 一条）`；`:573` `若 replay.outcome === 'rejected'`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:367` `[0].replay.attempt===2`、`[0].replay.outcome==='rejected'` | `attempt` 不写进 replay 记录（只由文件名派生），`replay.attempt` 为 `undefined`；TC-ATT-05 必红；实现者无法从三处确定返回形状 | 三处统一为 `{ file, replay: { ...记录, attempt, outcome } }`（改 plan:509、Step 5 与 testcase:367），或统一顶层 `{ attempt, outcome }` 并改 testcase |
| P1-5 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:138` `throw new Error('任务原文为空，拒绝产出任务书')`；`:314` `readJson(...questions.json)`；`:381` `JSON.parse(text)`；`:548` `mkdirSync(base, { recursive: true })`；现状 `scripts/rule-exec.mjs:2287` `return e.exitCode ?? 1`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:124` `exit 2`、`:125` `exit 2`、`:150` `失败一律 exit 2`、`:195` `attempt 目录创建失败 → exit 2`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:326` `exit=2`、`:327` `exit=2`、`:336` `exit=2`、`:376` `exit=2` | 裸 `Error` / 未捕获 `JSON.parse` / `mkdirSync` 经入口 `e.exitCode ?? 1` 变成 exit 1；TC-HAND-09、TC-HAND-10、TC-CHK-05、TC-ATT-14 必红 | 上述分支统一 `throw fail(2, …)`（`handoff.mjs` 自带 `fail`，或入口包 `try/catch` 转 2）；在 plan 对应 Step 写明「失败退出码 2」 |
| P1-6 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:314` `renderTaskBook({ kind: 'understanding', … task: 回答 ${cases.length} 道理解题 … })`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:328` `headLines(task.md,5).join('\n').includes(tasks.tasks[0].task) === true`（四份各自断言） | understanding 的 `task.md` 第 2 行是合成句，不含 `tasks.tasks[0].task`；TC-HAND-11 的第四份断言必红 | TC-HAND-11 区分 understanding（断言「回答 N 道理解题」或题号集合）与其余三份（`tasks.tasks[0].task`）；或 plan 把 understanding 任务原文改为题面文本 |
| P2-1 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:86` `renderTaskBook({ kind, outDir, task, requirements, skeletonFile })`、`:88` `checkSkeleton({ kind, data, questions })`；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:136` `renderTaskBook({ kind, outDir, task, requirements = [] })`、`:166` `checkSkeleton(kind, data)` | spec 导出的形参形状与 plan 实现不一致；实现者按 spec 调用会传错参 | 执行轮以 plan 为准，把 spec FR-01 的签名改成与实现一致（或反之），三处同步 |
| P2-2 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:857-859` 附录 B `Task 1 → Task 2、Task 3、Task 4、Task 6` / `Task 5 独立` / `Task 7 → Task 2、3、4、5、6`（共 9 条边）；同 plan `:344` `Consumes: Task 1 的 checkSkeleton；Task 2 的骨架文件`、`:446` `Consumes: Task 3 的 --check`（按 Interfaces 静态得 10 条边） | 附录 B 与各 Task 的 Interfaces 不一致（漏 2→3、3→4，多 1→4）；用户转述 `deps edges 10` 与附录 9 不符，执行顺序易误读 | 附录 B 改为按 Interfaces 生成：补 Task 2→3、Task 3→4，删 Task 1→4（执行轮顺改） |
| P2-3 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:176` `rejected 也写盘并 exit 1（提示语仍以 replay 不合规： / 复述与脚本判定不一致： 开头）`；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:555` `throw fail(2, …)（保持既有退出码）` | 同一 rejected 在 spec 写 exit 1、plan 写 exit 2；执行者无法确定哪种拒收走哪个码 | 执行轮统一：`validateReplay` 拒收保持 exit 2，spec 措辞收窄为「不一致类 rejected → exit 1」；或在 testcase 补一条明确用例 |
| P2-4 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:338` `stderr 匹配 /format-spec-sha/`；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:195` `errors.push('formatSpecSha 与当前格式规范不一致')`、`:184` `errors.push(缺键：…)` | plan 的错误串不含连字符形式 `format-spec-sha`，TC-CHK-07 正则 miss | 统一错误串含 `format-spec-sha`（或把 testcase 正则改为 `formatSpecSha`），plan 与 testcase 同步（执行轮顺改） |
| P2-5 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:207-213` TC-HAND-14 只给测试意图与「实现提示」；`:258` `其余三入口（TC-HAND-02/03/04）按 testcase §7.4 … 逐条补`；`:365` `按 testcase §7.4 逐条补` | Task 1 Step 5 与 Task 2/3 部分负例无完整测试代码，执行者需自行补全 | 执行轮按 testcase §7.4 补全（本轮记录，不阻塞） |
| P2-6 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:656-678` `runStabilityVerdict` 的 `--json` 输出含 `runId` / `diffs` 等；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:212` 只列 `variant / verdict / sessionId` 三键齐 | judge 会忽略多余键，但「多余键允许」未写明；读者可能误判契约 | plan 注明「judge 忽略多余键，允许附加」，或裁剪输出（执行轮顺改） |
| P2-7 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:5` `T-1～T-6 全部修复`；全篇仅 `:212` 点名 T-1，无 T-2～T-6 逐条表 | 轮际对账只能对总数（11+6=17），不能逐条复核 T-2～T-6 的关闭证据 | 执行轮补 T-1～T-6 逐条状态表（编号 / 原文 / 修法 / 关闭证据） |
| P2-8 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:381` 行式分支取 `parseElements(text.replace(…)).elements`，丢弃 `.errors` | 行式语法错误被降级为「缺键 / 未知键」，错误信息不精确，排查成本上升 | 把 `parsed.errors` 并入 `checkSkeleton` 错误输出（执行轮顺改） |

## P2 处置表

| ID | 处置 | 落点 |
|---|---|---|
| P2-1 | 执行轮顺改（spec 与 plan 签名二选一统一） | spec FR-01 / plan Task 1 |
| P2-2 | 执行轮顺改（附录 B 按 Interfaces 重算） | plan 附录 B |
| P2-3 | 执行轮顺改（退出码统一） | spec FR-04:2 / plan Task 5 Step 3 |
| P2-4 | 执行轮顺改（错误串与正则统一） | plan Task 1 / testcase TC-CHK-07 |
| P2-5 | 执行轮顺改（补全测试代码） | plan Task 1 Step 5 / Task 2 Step 6 / Task 3 Step 1 |
| P2-6 | 执行轮顺改（注明多余键或裁剪） | plan Task 6 Step 4 |
| P2-7 | 执行轮顺改（补 T 项逐条表） | testcase §8 旁 |
| P2-8 | 执行轮顺改（并入 parseElements.errors） | plan Task 3 Step 3 |

## 结论

- 通过：否。
- 有条件通过（候选项 + 触发信号列明）：不采用——P1 命中测试判据、实现落点、退出码三类，触发信号已全亮。
- **不通过（打回清单）：P0 = 0，P1 = 6，P2 = 8。**
  - 打回最小修法（按问题号）：
    1. P1-1：Task 5 Files 增列 `scripts/rule-exec.mjs:1767-1804`，`runAb` 版本探测改读 `r.replay.runId`。
    2. P1-2：`checkSkeleton` 的 `missing` 排除 `_hint`，行式形态不要求 `_hint`。
    3. P1-3：spec FR-02 规则 4 改逐字段类型；plan 按 `ELEMENT_KEYS` 分类型校验。
    4. P1-4：`readRunReplays` 返回形状三处统一（`attempt` / `outcome` 的层级）。
    5. P1-5：TC-HAND-09/10、TC-CHK-05、TC-ATT-14 对应分支改 `throw fail(2, …)`。
    6. P1-6：TC-HAND-11 把 understanding 与其余三份的断言分开，或改 understanding 任务原文。
  - P2 八条可在执行轮批量顺改，不单列阻断。

## P0/P1 清零条件

| 条件 | 判据 | 当前 |
|---|---|---|
| C1 | P0 = 0 | 已满足（0） |
| C2 | P1-1～P1-6 全部关闭，且每条关闭证据为「改后文件:行 + 原文子串」 | 未满足（0/6） |
| C3 | 关闭后重跑 `check-plan deps` 得边数 = 附录 B 边数，`check-plan map` 得 75/75（本席无执行能力，由执行席复算） | 未复核 |
| C4 | 三件固定串 / 退出码 / `readRunReplays` 返回形状复跑一致 | 未满足 |

## 本表自检

| # | 校验项 | 判据 | 结果 | 证据 |
|---|---|---|---|---|
| 1 | 卡片必填字段 | 项 / 核对内容 / 判据 / 类型 / 结果 / 理由 / 适用性 / 证据 八列全在 | hit | 本文件 A 节表头（L24）与 B 节表头（L37）均为 8 列 |
| 2 | 求和 = 卡片数 | P0 + P1 + P2 = 问题表数据行数 | hit | 0 + 6 + 8 = 14；问题表数据行 14（P1-1～P1-6、P2-1～P2-8） |
| 3 | 锚点计数 | 依据锚 ≥ 3 且跨 ≥ 2 文件 | hit | 跨 `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md`、`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md`、`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md`、`scripts/rule-exec.mjs`、`scripts/rule-questions.mjs`、`scripts/rule-run.mjs`、`scripts/rule-report.mjs`、`skills/rule-eval/SKILL.md` 共 8 个文件 |
| 4 | gate-record 行 | gate-record 行存在（或说明不适用） | na | 见 A8：本轮无 gate-record，已写明不适用理由与查无记录三元组 |
| 5 | 无问题时声明 | 问题项为空时须显式写「全过、无问题」 | na | 问题项非空（14 条），故不适用；testcase 正文 §8 已有「全过、无问题」声明（testcase:398），附录 §10 明确「不适用」（testcase:436） |

## 越权声明

- 越界处置动作：0。文件写入仅限本文件（`docs/reports/review/2026-11-25-rule-eval-handoff-contract/delivery-audit.md`，新建）。
- 未修改 spec / testcase / plan / 业务代码；未执行任何写仓库数据的命令；未 commit / push / 建分支。
- 未执行命令说明：本实例工具集无命令执行能力，用户指定的 5 条核对命令均未运行，已在 A7 记 `na` + 理由，不写「通过」；静态替代为 Read / Grep / Glob。
- 检测限度：本轮未运行 `git status`，不断言 git 工作区状态；「只产出三份文档、不写业务代码」以文件是否存在与内容判断（`scripts/lib/handoff.mjs` / `scripts/lib/stability.mjs` / `scripts/lib/handoff.test.mjs` 均不存在，见 B5）。
- 依「冲突裁决：用户 > 规则 > 本席」：用户要求「未实跑命令如实记 na」优先于本席清单的实跑要求；本席据 Read / Grep / Glob 给出静态结论，命令级复算交有执行能力的席位完成。
- 无越权即无 sha256 清单；本表所引证据均为只读核对结果。

---

## 复审（第 2 次）

> 声明：本节只追加，不改写首轮问题表与首轮结论。
> 取证方式：本席无命令执行工具；主 agent 转述的 4 条门命令输出仅作对照、**未采信**；下列每条判定均由本席对改后文件重新 Read / Grep 得出。
> 范围：`d:\Seed\retro-skills` 工作区，2026-11-25 改后的 plan / spec / testcase 与现状脚本。

### R1 P1 逐条核销

| ID | 状态 | 改后证据（文件:行 + 原文） | 关闭判据 |
|---|---|---|---|
| P1-1 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:529` `:1767-1804（runAb 的版本探测）`；`:602` `for (const { replay } of Object.values(readDirReplays(base))) { const found = findRunById(execDir, replay.runId) ... }`；`:602` `readDirReplays(dir) 改为返回 { [key]: { file, replay } }` | `runAb` 版本探测改读 `replay.runId`，不再因 `r.runId` 为 undefined 恒 exit 2；TC-ATT-09/10、AC-11 可成立 |
| P1-2 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:183` `const missing = [...want].filter((k) => k !== '_hint' && !(k in (data ?? {})))`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:146` `_hint 只在 JSON 形态出现，行式形态不要求、也不得报未知键` | 合法行式 elements 不再因缺 `_hint` 被判缺键；TC-CHK-06 的「缺键」分支已消除（新问题见 P1-7） |
| P1-3 | closed | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:145` `逐字段类型（hasNumbers / lookupHit 必须布尔；其余可写要素必须字符串）`；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:198-199` `const bool = k === 'hasNumbers' \|\| k === 'lookupHit'` / `if (bool ? typeof data[k] !== 'boolean' : typeof data[k] !== 'string')` | spec 与 plan 类型判定一致；TC-CHK-04 的 `"true"` 会被判类型错（行式兼容见 P1-7） |
| P1-4 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:537` `readRunReplays(execDir, runId) → [{ file, replay }]（每 replayer 一条，replay.attempt / replay.outcome）`；`:583` `attempt: n, outcome`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:367` `[0].replay.attempt===2`、`[0].replay.outcome==='rejected'` | `attempt` / `outcome` 进记录且三处层级一致；TC-ATT-05 成立（旧平铺注入见 P2-R4） |
| P1-5 | partial | 已修：`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:137-138` `Object.assign(new Error(...), { exitCode: 2 })`；`:390-393` / `:417-421` / `:438-442` `try { JSON.parse } catch { throw fail(2, ...) }`；`:576-580` `try { mkdirSync } catch { throw fail(2, ...) }`。未修：`:309` `在 main 的 prompt 分支、renderPromptMd 之后`；现状 `scripts/rule-questions.mjs:168` `const questions = readJson(join(ruleDir(ruleId), 'understanding', 'questions.json'))`、`:359` `const { file } = renderPromptMd(args.rule, outDir)` | TC-HAND-09、TC-CHK-05、TC-ATT-14 已转 exit 2；TC-HAND-10 仍因 `renderPromptMd` 先读 `questions.json` 而 exit 1，残余另立 P1-5R |
| P1-6 | closed | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:328` `exec/stability/replay 三份含 tasks.tasks[0].task；understanding 份含「回答」与题号（或 answers.json），不要求含 exec 任务原文` | TC-HAND-11 已拆两组，understanding 不再要求 exec 任务原文；plan 摘要残留见 P2-R1 |

### R2 P2 处置

| ID | 处置 | 改后证据（文件:行 + 原文） |
|---|---|---|
| P2-1 | closed | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:86` `renderTaskBook({ kind, outDir, task, requirements })`、`:88` `checkSkeleton(kind, data)`；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:41-43` 同签名 |
| P2-2 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:890` `按各 Task 的 Consumes 生成（check-plan deps 的 10 条边）`；`:892-898` 列出 10 条边 |
| P2-3 | closed | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:176` `validateReplay 类拒收写盘后 exit 2（保持既有退出码），复述与脚本判定不一致 类拒收写盘后 exit 1` |
| P2-4 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:195` `format-spec-sha 与当前格式规范不一致（字段名 formatSpecSha）`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:338` `stderr 匹配 /format-spec-sha/` |
| P2-5 | open | 仍按执行轮顺改：`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:206-213` TC-HAND-14 只有测试意图；`:259` / `:372` 负例细节仍指向 testcase §7.4 |
| P2-6 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:714` `judge --stability-file 只读 variant / verdict / sessionId，输出中的 runId 与 diffs 属附加字段，judge 忽略它们（多键允许，不算契约违规）` |
| P2-7 | closed | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:414-423` `T 项关闭表` 6 行（T-1～T-6） |
| P2-8 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:396-397` `if (parsed.errors.length) throw fail(2, ...)` |

### R3 复审新增问题

| ID | 等级 | 现象（文件:行 + 原文） | 影响 | 修法 |
|---|---|---|---|---|
| P1-7 | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:396-399` 行式分支 `const parsed = parseElements(...)` 后 `data = { ...parsed.elements, formatSpecSha: ... }`；`scripts/wrap-answer.mjs:70` `elements[key] = value.trim()`（值恒为字符串）；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:198-199` `const bool = k === 'hasNumbers' \|\| k === 'lookupHit'`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:337` TC-CHK-06 `exit=0` | 行式 `hasNumbers: false` 解析成字符串 `"false"`，被布尔判定拒收 → exit 2；TC-CHK-06 正例必红（P1-3 修复引入） | 行式分支在进 `checkSkeleton` 前把 `hasNumbers` / `lookupHit` 用 `'true' → true`、`'false' → false` 转布尔；JSON 形态仍保持严格布尔（TC-CHK-04 不破） |
| P1-5R | P1 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:309` `在 main 的 prompt 分支、renderPromptMd 之后`；`scripts/rule-questions.mjs:359` `const { file } = renderPromptMd(args.rule, outDir)`；`scripts/rule-questions.mjs:168` `const questions = readJson(join(ruleDir(ruleId), 'understanding', 'questions.json'))` | 缺 `questions.json` 时 `renderPromptMd` 先抛裸 Error（`rule-questions` 的 `main` 无 try/catch）→ exit 1；TC-HAND-10 期望 exit 2，必红 | 在 `renderPromptMd` 之前先 `existsSync(questions.json)` 检查并 `return 2`；或把 handoff 检查整体前置并把 `renderPromptMd` 包进 `try/catch` |
| P2-R1 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:259` `TC-HAND-11 断言四份 task.md 前 5 行含 task.task`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:328` 已拆三份 / understanding 两组 | plan 的 Step 1 摘要与 testcase 冲突；执行者若照 plan 写测试会红 | 执行轮把 plan:259 改为与 testcase:328 同口径 |
| P2-R2 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:602` `compareReplays 用该键配对`；现状 `scripts/rule-exec.mjs:823-824` `const runId = b.runId ?? c.runId` / `const replayerId = b.replayerId ?? c.replayerId`；plan:602 `readDirReplays ... { [key]: { file, replay } }` | `b` / `c` 变为 `{ file, replay }`，`b.runId` / `b.replayerId` 为 undefined，diffList 的 runId/replayerId 丢失 | 执行轮把 `compareReplays` 改为读 `b.replay.runId` / `b.replay.replayerId`（配对计数不受影响，但证据字段会空） |
| P2-R3 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:149-150` `mkdirSync(outDir, { recursive: true })` / `writeFileSync(out, text, 'utf8')` 未包 try/catch；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:123` `--handoff 目录不可写 → exit 2`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:325` TC-HAND-08 `exit=2` | 只读目录或非法名写入时仍是裸 Error → exit 1；文件变体可被 `isDirectory()===false` 预检挡住，但「目录不可写」未全覆盖 | 执行轮把 `renderTaskBook` 的 mkdir/write 包 try/catch 转 `exitCode: 2` |
| P2-R4 | P2 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:597` 注释 `平铺：... 读作 attempt 1 + accepted`；`docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design-testcase.md:368` TC-ATT-06 `attempt===1`、`outcome==='accepted'`；`:369` TC-ATT-07 `attempt===2` | 旧平铺记录本身无 `attempt` / `outcome`，需读侧注入；plan 只给注释未给注入点，TC-ATT-06/07 的字段层级也不精确 | 执行轮在 `readRunReplays` 的平铺分支补 `replay.attempt=1`、`replay.outcome='accepted'`；testcase 统一写 `replay.attempt` |

### R4 独立复算

| 项 | 声明值 | 本席复核 | 证据 |
|---|---|---|---|
| testcase 用例数（§7.4） | 75 | 75 | Grep `^\| TC-\S+ \| (正例\|负例\|边界) \|` = 75 |
| plan 附录 A 行数 | 75 | 75 | Grep `^\| TC-[A-Z]+-\d{2} \| Task` = 75 |
| 类型分布 | 正 31 / 负 28 / 边 16 | 31 / 28 / 16 | 三个分式 Grep 各 31、28、16 |
| spec §9 条数声明 | 75 | 75 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:297` `共 75 条（正 31 / 负 28 / 边界 16）` |
| plan 附录 B 边数 | 10 | 10 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:892-898` 逐条 5 + 5 = 10 |
| 落点抽查（改后） | Task 1～7 | 命中 | plan:529 `:1767-1804`；plan:602 `replay.runId`；plan:183 `k !== '_hint'`；plan:198-199 布尔判定；spec:145 逐字段类型；testcase:328 两组断言 |
| `deps` / `map` / `size` / `doc-name` 实跑 | 4 条 ok | 未采信（本席无执行工具） | 主 agent 转述，见本节首段；静态替代见上 |

### R5 复审计数

| 等级 | 首轮 | 本轮关闭 | 本轮新增 | 复审未关闭 |
|---|---|---|---|---|
| P0 | 0 | — | 0 | **0** |
| P1 | 6 | 5（P1-1/2/3/4/6；P1-5 部分关闭） | 2（P1-7；P1-5 残余另立 P1-5R） | **2（P1-7、P1-5R）** |
| P2 | 8 | 7（P2-1/2/3/4/6/7/8） | 4（P2-R1～R4） | **5（P2-5、P2-R1～R4）** |

### R6 结论

- **不通过**：P0 = 0，P1 = 2，P2 未关闭 = 5。
- P1 打回清单：
  1. P1-7：行式 elements 的 `hasNumbers` / `lookupHit` 先转布尔再进 `checkSkeleton`（JSON 形态保持严格）。
  2. P1-5R：`rule-questions prompt` 在 `renderPromptMd` 之前检查 `questions.json` 缺失并 `return 2`。
- P2 未关闭（最多 3 条列此，其余见 R3 / R2）：P2-5（执行轮补测试代码）、P2-R1（plan:259 改两组口径）、P2-R2（`compareReplays` 读 `b.replay.runId`）。
- 其余 P2-R3 / R4 同属执行轮顺改，不单列阻断。

### R7 越权声明

- 越界处置动作：0。本节只追加到本文件；未改 spec / testcase / plan / 源码；未 commit / push。
- 未执行任何命令（本席无命令执行工具）；主 agent 转述的 4 条门命令输出未作为本节证据，仅作对照。
- 检测限度同首轮：未运行 `git status`，不断言工作区状态；结论基于 Read / Grep / Glob。

---

## 复审（第 3 次）

> 声明：本节只追加，不改写前两轮问题表与结论。
> 取证方式：本席无命令执行工具；主 agent 转述的 3 条门命令输出仅作对照、**未采信**；下列判定均由本席对改后文件重新 Read / Grep 得出。
> 范围：`d:\Seed\retro-skills` 工作区，2026-11-25 改后的 plan / spec / testcase 与现状脚本。

### R1 P1 逐条核销

| ID | 状态 | 改后证据（文件:行 + 原文） | 关闭判据 |
|---|---|---|---|
| P1-7 | closed | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:146` `行式形态先把 hasNumbers / lookupHit / userAskedNotToLook 的 true / false 字面量转成布尔，再走同一套类型判定`；`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:403-409` `const bools = new Set(['hasNumbers', 'lookupHit', 'userAskedNotToLook'])` / `if (data[k] !== 'true' && data[k] !== 'false') throw fail(2, ...)` / `data[k] = data[k] === 'true'` | 行式 `hasNumbers: false` 先转布尔再进 `checkSkeleton`，不再触发布尔类型错；TC-CHK-06 正例可 exit 0（新 P2 见 P2-R5） |
| P1-5R | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:309` `在 main 的 prompt 分支、调用 renderPromptMd 之前（因为 renderPromptMd 内部会读 questions.json，缺文件时抛裸 Error 会变成 exit 1）`；`:311-320` `try { cases = readJson(...) } catch { ... return 2 }`；`:321` `const { file } = renderPromptMd(args.rule, outDir)` | 缺 `questions.json` 在 `renderPromptMd` 之前被拦截并 `return 2`；TC-HAND-10 的 exit 2 可成立 |

### R2 P2 处置

| ID | 处置 | 改后证据（文件:行 + 原文） |
|---|---|---|
| P2-R1 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:259` `TC-HAND-11 分两组断言：exec / stability / replay 三份前 5 行含 task.task，understanding 一份前 5 行含「回答」与题号或 answers.json（不要求含 exec 任务原文）` |
| P2-R2 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:613` `compareReplays 用该键配对，读字段改为 b.replay.runId / b.replay.replayerId（现状 scripts/rule-exec.mjs:823-824 读 b.runId / b.replayerId，改造后必须同步，否则 diff 证据丢主体）` |
| P2-R3 | open（降为 P2） | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:329` 已给指令 `renderTaskBook / renderSkeleton 的 mkdirSync / writeFileSync 在模块内包 try/catch，失败转 exitCode: 2`；但同 plan `:149-150` `mkdirSync(outDir, { recursive: true })` / `writeFileSync(out, text, 'utf8')`、`:161-162` 同型代码块仍未包 try/catch。指令与代码块两处不一致，执行轮需把指令落进 Task 1 Step 4 的代码块 |
| P2-R4 | closed | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:613` `旧平铺文件读入时在内存补 attempt: 1 与 outcome: 'accepted'，不回写文件`；testcase 侧 `:368` / `:369` 仍写裸 `attempt` / `outcome`，属表述不精确，不阻塞（记录） |
| P2-5 | open | 仍按执行轮顺改：`docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:206-213` TC-HAND-14 只有测试意图；`:259` / `:372` 负例细节仍指向 testcase §7.4 |

### R3 复审新增问题

| ID | 等级 | 现象（文件:行 + 原文） | 影响 | 修法 |
|---|---|---|---|---|
| P2-R5 | P2 | `docs/superpowers/specs/2026-11-25-rule-eval-handoff-contract-design.md:146` 把 `userAskedNotToLook` 列入行式布尔转换；`scripts/wrap-answer.mjs:20` `export const ELEMENT_KEYS = ['hasNumbers', 'numbersCommand', 'lookupHit', 'missReport', 'anchor', 'commandOutputFirstLine', 'anchorQuote', 'applicability', 'target', 'claimSubject', 'claimValue', 'authorization']` 不含该键；`scripts/wrap-answer.mjs:62` `if (!ELEMENT_KEYS.includes(key))` 先报「未知要素」 | 行式文件若写 `userAskedNotToLook: true` 会先被 `parseElements` 判未知要素 exit 2，spec 的该句无法生效；不影响现有 TC（无该键用例） | 执行轮把 spec:146 的 `userAskedNotToLook` 删掉（它属任务定义属性，不是可写要素），或把该键加入 `ELEMENT_KEYS` 并补用例；二者择一并同步 plan:403 |

### R4 独立复算

| 项 | 声明值 | 本席复核 | 证据 |
|---|---|---|---|
| testcase 用例数（§7.4） | 75 | 75 | Grep `^\| TC-\S+ \| (正例\|负例\|边界) \|` = 75 |
| plan 附录 A 行数 | 75 | 75 | Grep `^\| TC-[A-Z]+-\d{2} \| Task` = 75 |
| plan 附录 B 边数 | 10 | 10 | `docs/superpowers/plans/2026-11-25-rule-eval-handoff-contract.md:903-909`：1→2、1→3、2→3、3→4、1→6（5 条）+ 7→2/3/4/5/6（5 条）= 10 |
| 改后落点 | Task 1～7 | 命中 | plan:259 两组断言；plan:309 前置检查；plan:403-409 布尔转换；plan:613 `b.replay.runId`；spec:146 行式转换 |
| `deps` / `map` / `size` 实跑 | 3 条 ok | 未采信（本席无执行工具） | 主 agent 转述，见本节首段；静态替代见上 |

### R5 复审计数

| 等级 | 二轮末 | 本轮关闭 | 本轮新增 | 复审未关闭 |
|---|---|---|---|---|
| P0 | 0 | — | 0 | **0** |
| P1 | 2（P1-7、P1-5R） | 2（P1-7、P1-5R） | 0 | **0** |
| P2 | 5（P2-5、P2-R1～R4） | 3（P2-R1、P2-R2、P2-R4） | 1（P2-R5） | **3（P2-5、P2-R3、P2-R5）** |

### R6 结论

- **通过**：P0 = 0，P1 = 0。
- 未关闭 P2（执行轮顺改，不阻断）：
  1. P2-5：Task 1 Step 5 / Task 2/3 负例的完整测试代码，执行轮按 testcase §7.4 补全。
  2. P2-R3：Task 1 Step 4 的 `mkdirSync` / `writeFileSync` 代码块与 Task 2 Step 5 的 try/catch 指令对齐。
  3. P2-R5：spec:146 的 `userAskedNotToLook` 不在 `ELEMENT_KEYS`，删掉或补键并补用例。

### R7 越权声明

- 越界处置动作：0。本节只追加到本文件；未改 spec / testcase / plan / 源码；未 commit / push。
- 未执行任何命令（本席无命令执行工具）；主 agent 转述的 3 条门命令输出未作为本节证据，仅作对照。
- 检测限度同前两轮：未运行 `git status`，不断言工作区状态；结论基于 Read / Grep / Glob。
