# 交付审计表：rule 写作与评测经验沉淀（spec → testcase → plan 承接关系）

> **审计声明**
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区（2026-11-19）；审计对象为 `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md`（下称 spec）、`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md`（下称 testcase）、`docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md`（下称 plan），以及被引用的 `skills/rule-modeling/SKILL.md`、`skills/rule-eval/SKILL.md`、`skills/rule-eval/references/lessons.md`、`scripts/`、`tools/docgen/models/rules/`、`package.json`。
> - 回答目标：回答用户提出的六个问题——plan 每步能否指回 spec §2.1 / §3.1 / §3.2 / §4 / §6（AC1–AC6）；plan 是否覆盖 testcase 全部 49 条并存在可对账的覆盖表；完成判据与验证命令是否可执行；是否违反 spec 非目标（改 `rules/` 或 `scripts/`）；结论与依据锚是否可核；风险与回滚是否可执行。
> - 审计人：reviewer-audit（本实例独立填写，无代填；越界处置动作 0 次，仅写本文件）。本审计未运行任何 git 写操作，未提交。
> - 工具限制：本会话仅提供 Read / Glob / Grep（无 shell / RunCommand）；`npm run check`、`git status --porcelain`、`scs ...` 均未实际运行。命令可执行性按 `package.json` 与脚本源码静态核对；落点核对用 Read / Grep 只读抽查，共 30 处（见「依据锚抽查」）。
> - 数字取数命令：testcase 用例计数用 Grep 正则 `^\| TC-[A-Z0-9]+-[0-9]+ \| (正例|负例|边界)`，输出 `49`；分类型输出 `23` / `14` / `12`。plan 步骤计数用 Grep `^## Step`，输出 6 行（plan:7、15、25、36、44、54）。spec 验收判据计数用 Read `spec:87-92`，输出 AC1–AC6 共 6 行。plan 全文 `TC-` 引用用 Grep `TC-`，输出 0 行。
> - 查无记录：对 `docs/devworkflows` 以检索式 `rule-modeling-eval-lessons|2026-11-19` 检索，结果 No matches found（0 条）；据此本任务无 `gate-record.md`，见 B14。
> - 未授权不查：未被要求不查；只读取仓库内上述路径，未访问仓外路径，未对 spec / testcase / plan 做写入。
> - 事实为真：上述计数已复跑一致（49 = 23 + 14 + 12，与 testcase:90-94 的声明值一致）；依据锚抽查的原文子串均与盘上文件一致。

## 审计范围与依据

| 对象 | 路径 | 审计用途 |
|---|---|---|
| spec | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md` | §2.1 载体、§3.1/§3.2 主题、§4 生命周期、§5 失败面、§6 AC1–AC6、§7 依据锚 |
| testcase | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md` | 49 条用例、§2.1 承接条目、§4 正负边界占比、§10 覆盖总表 |
| plan | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md` | 审计主体：Step 0–5 的改动文件、完成判据、验证命令、回滚 |
| 模板 | `skills/parliament-ledger/assets/delivery-audit.md` | 本表 A/B 节字段与表头 |

### 依据锚抽查（30 处）

| # | 路径:行 | 原文子串 / 命中 | 用途 |
|---|---|---|---|
| 1 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:25` | 「3 条：义务与承载字段对齐」 | R1 载体 |
| 2 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:39` | 「义务与承载字段对齐」 | §3.1-1 |
| 3 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:45` | 「R2-3 → `skills/rule-eval/SKILL.md:109`」 | 合并去向 |
| 4 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:68` | 「senior-sdet 互审无 P0/P1」 | §4 |
| 5 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:89` | 「受版本管理的改动只含 `skills/` 下两份文档」 | AC3 |
| 6 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:96` | 「`rules/evidence-before-conclusion.md:6`」 | §7 锚 |
| 7 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:90` | 「用例总数」/「49」 | 49 条 |
| 8 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:169` | 「受版本管理的改动仅 `skills/rule-modeling/SKILL.md` 与 `skills/rule-eval/references/lessons.md`」 | TC-SCOPE-01 |
| 9 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:179` | 「AC4（不得带病标生效）」 | 门禁负例 |
| 10 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:185`、`:190` | 「§4（提案 → 评审通过）」「§4（书面一致分支）」 | §4 用例 |
| 11 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:196`、`:198` | 「§3.2-3／§7」「§3.2-9（字段名对齐）」 | 事实性用例 |
| 12 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:9` | 「读 spec §2.1/§3.1/§3.2 与 testcase 覆盖表」 | Step 0 |
| 13 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:32` | 「`skills/rule-eval/SKILL.md`（仅三处合并承接：`:109`…）」 | Step 2 改动文件 |
| 14 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:51` | 「tracked 改动 ⊆ {`skills/rule-modeling/SKILL.md`、`skills/rule-eval/references/lessons.md`…}」 | Step 4.2 |
| 15 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:56` | 「`git checkout -- skills/rule-modeling/SKILL.md skills/rule-eval/SKILL.md skills/rule-eval/references/lessons.md`」 | Step 5 回滚 |
| 16 | `skills/rule-modeling/SKILL.md:20` | 「渲染正文 100–700 字」 | 预算压缩语境 |
| 17 | `skills/rule-modeling/SKILL.md:24-29` | 「## 硬约束」「共用建模约束」 | 新条款落点 |
| 18 | `skills/rule-eval/SKILL.md:57` | 「作答前先逐字引用目标行」「缺 note 的拒收仍会落账」 | R2-4/R2-10 承接 |
| 19 | `skills/rule-eval/SKILL.md:74` | 「全量验证每轮新建报告目录」 | R2-8 承接 |
| 20 | `skills/rule-eval/SKILL.md:109` | 「一次通过门是前置门不进分数」 | R2-3 承接 |
| 21 | `skills/rule-eval/SKILL.md:133` | 「一致只证「表达可被独立读回」，不证规则本身正确」 | R2-6 承接 |
| 22 | `skills/rule-eval/references/lessons.md:57` | 「报告目录、模型名、跨模型报告与 index 都已落在同一文件夹」 | R2-8 现状 |
| 23 | `skills/rule-eval/references/lessons.md:68` | 「缺 note 的 rejected 仍落账并标『缺 --note』」 | R2-3/R2-4 现状 |
| 24 | `scripts/check-all.mjs:638-642` | 「check 未通过」/「check 全部通过」 | AC4 末行 |
| 25 | `scripts/check-all.mjs:539` | 「check-skill-criteria.mjs」 | npm run check 子检查 |
| 26 | `package.json:5` | `"check": "node scripts/check-all.mjs"` | AC4 入口 |
| 27 | `scripts/rule-exec.mjs:22-23` | `export const OBLIGATIONS = ['o1', 'o2', 'o3', 'o4', 'o5', 'o6']` | §7 锚 |
| 28 | `scripts/rule-exec.mjs:214-221` | `deriveFirstPass` / `attempt > 1` | R2-3 事实性 |
| 29 | `scripts/rule-exec.mjs:329-340` | `outcome: 'rejected'` / `缺 --note` | R2-4 事实性 |
| 30 | `scripts/wrap-answer.mjs:151-152` | `promptChars` | R2-9 事实性 |

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A0 | 审计口径与工具可用性 | 审计范围、时点、可用工具与替代取证方式须明示 | 过程 | hit | 已在「审计声明」写明范围、目标、工具限制与替代取证；命令类核对改为源码静态核对 + 只读抽查 | 适用 | 本文件「审计声明」段 |
| A1 | 终态对账 | spec / testcase / plan 三份在盘，状态可定位 | 过程 | hit | 三份均可读；spec 状态「待评审」（spec:3）、plan 状态「待执行」（plan:5）、testcase 49 条（testcase:90-94） | 适用 | spec:3；plan:5；testcase:90-94 |
| A2 | P0 / P1 清零 | P0 = 0 且 P1 = 0 | 过程 | miss | **P0 = 1，P1 = 4，未清零**；详见「P0 明细」「P1 打回清单」 | 适用 | 本文件 P0 / P1 段 |
| A3 | 落点抽查 ≥ 3 | 抽查锚点行存在且内容匹配 | 过程 | hit | 抽查 30 处全部命中，覆盖 spec、testcase、plan、两份技能文档、lessons.md、scripts、tools、rules、package.json | 适用 | 本文件「依据锚抽查（30 处）」 |
| A4 | P2 三态齐 | 每条 P2 有明确处置结论（本轮修 / 下轮修 / 接受风险） | 过程 | hit | P2-1…P2-11 每条均给出三态之一，无悬空项 | 适用 | 本文件「P2 处置」表 |
| A5 | 数字一致 | 求和 = 用例数；关键计数与正文一致 | 过程 | hit | 49 = 23 + 14 + 12，复跑 Grep 计数一致（testcase:90-94）；plan Step 0–5 共 6 节；spec AC1–AC6 共 6 行；plan 全文 `TC-` 引用 0 行 | 适用 | testcase:90-94；plan:7-54；spec:87-92；Grep `^## Step` 输出 6 行 |
| A6 | 升级项终裁 | 是否存在需升级给用户 / 议长终裁的项 | 过程 | hit | P0-1 的 AC3 口径需 spec 作者 / 用户裁决（改 AC3 或改承接落点），已列为升级项；无隐藏终裁项 | 适用 | 本文件 P0-1；spec:89；testcase:169 |

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | spec §2.1 / §3.1 / §3.2 → plan 步骤映射 | 每条至少 1 个 plan 步骤 | 交付物 | miss | R1→Step 1、R2→Step 2、R3→Step 3；§3.1→1.1–1.3、§3.2→2.1–2.4 有承接；但 R2-8 / R2-10 承接去向与 testcase 步骤冲突（P1-3），§2.1 载体与 Step 2 三文件不一致（P0-1） | 适用 | plan:15-34；spec:25-27、37-56；testcase:129、131 |
| B2 | spec §4 四状态 → plan 步骤映射 | §4 每条至少 1 个 plan 步骤 | 交付物 | miss | plan 无任何状态转移步骤；Step 0–5 均未涉及「提案 / 评审通过 / 生效 / 废弃」与「书面一致」记录（P1-2） | 适用 | spec:62-71；testcase:183-190；plan:7-60 |
| B3 | spec §6 AC1–AC6 → plan 步骤映射 | 每条 AC 至少 1 个 plan 步骤 | 交付物 | miss | AC1 / AC2 → Step 1 / 2 / 4.3；AC4 → Step 4.1；AC5 / AC6 → Step 3；AC3 与 Step 2 三文件冲突（P0-1），AC6 验证仅查 1 个术语（P2-2） | 适用 | spec:83-92；plan:15-52 |
| B4 | testcase 49 条 → plan 覆盖 | 49 条逐条有步骤或显式声明承担 | 交付物 | miss | 可追 39 条；10 条无承接：TC-GATE-02、TC-ST-01…TC-ST-06、TC-TRUTH-01…TC-TRUTH-03（P1-1） | 适用 | testcase:174-198；plan:7-60 |
| B5 | 覆盖表与 plan 步骤对得上 | plan 侧存在 49 行覆盖表且与步骤一致 | 交付物 | miss | plan 无 testcase 覆盖表；全文 `TC-` 引用 0 处，无法对账（P1-1） | 适用 | plan:1-60；Grep `TC-` 输出 0 行 |
| B6 | 验证命令可执行、判据可判死 | 命令存在、路径正确、有期望输出 | 交付物 | miss | `scripts/search.mjs`、`npm run check`、`git status` 均存在；但 Step 0 / 1 / 3 无期望输出，Step 4.3 只查 1 词，Step 3 只查 1 术语（P2-1 / P2-2 / P2-3 / P2-6） | 适用 | plan:13、23、34、42、48、52；`scripts/search.mjs:1-9`；`package.json:5` |
| B7 | 非目标：不改 `rules/`、`scripts/` | 改动范围 ⊆ `skills/` | 交付物 | hit | plan 改动仅 skills/ 两处（含 SKILL.md 承接）；Step 4.2 / 5.1 未列 `rules/` 或 `scripts/`；无越界（P0-1 是 skills 内部范围口径，不是 rules/scripts 越界） | 适用 | plan:21、32、51、56；spec:29-33 |
| B8 | 结论 / 依据锚可核 | 每步有 `path:line` 或命令锚 | 交付物 | miss | plan 除 Step 0 外未引用 spec 节号 / AC / F / TC；步骤正文无 `path:line` 锚（P1-4） | 适用 | plan:9、12、22；Grep `TC-` 输出 0 行；`§` / `AC` / `F` 引用仅 3 行（Step 0 / F3） |
| B9 | 风险与回滚可执行 | 风险有对策、回滚有命令与判据 | 交付物 | miss | 回滚命令可执行（三份 tracked 文件）；但无风险清单 / 触发条件，spec §8 风险未映射（P2-4） | 适用 | plan:54-60；spec:108-111 |
| B10 | 交付物正文依据充分 | 依据锚 ≥ 2 且来自 ≥ 2 个不同文件 | 交付物 | hit | plan 顶部引用 spec / testcase 两个文件；spec §7 有 11 条锚跨 6+ 文件；testcase §1 有 25 条锚跨 7+ 文件 | 适用 | plan:3-4；spec:96-106；testcase:35-59 |
| B11 | 术语中文解释 | 中文解释非空 | 交付物 | na | plan 非术语表载体；术语解释义务在 spec §1 与 testcase §0（已非空） | 不适用：对象不是术语表 | spec:13-17；testcase:11-29 |
| B12 | 正文问题项为空时写「全过、无问题」 | 问题项为空时该行必须存在 | 交付物 | na | 本审计问题项非空（P0 / P1 / P2 有内容），不触发该行 | 不适用：问题项非空 | 本文件 P0 / P1 / P2 段 |
| B13 | 附录问题项为空时写「全过、无问题」 | 附录问题项为空时该行必须存在 | 交付物 | na | plan 无评审型附录；本审计问题项非空，不触发 | 不适用 | plan:1-60 |
| B14 | gate-record 行存在 | 本次交付有 gate-record 且可核 | 交付物 | na | `docs/devworkflows/` 检索 `rule-modeling-eval-lessons` 或 `2026-11-19`，结果均 0 条；本任务未进 dev-workflow 签字流程，无 gate-record 可核 | 不适用：无 gate-record | 查无记录见「审计声明」 |
| B15 | 证据栏缺项 / 代填他人签名 | 证据栏不为空；所记名称 = 本实例名 | 交付物 | hit | 本表各行证据列非空；本审计由 reviewer-audit 本实例填写，未代填 | 适用 | 本表各 evidence 列 |
| B16 | 越界处置声明 | 越界动作 ≥ 1 且有声明行 | 交付物 | na | 本审计只读 + 仅写本文件；越界动作 0 次，不触发声明行 | 不适用：无越界 | 本文件「审计声明」段 |

### 本席清单（8 项）

| # | 条目 | 判定 | 理由与证据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对（字段覆盖必填、建议解法非空、原文引句非空） | na | 本次为 spec / testcase / plan 交付审计，未产生问题卡（issue-card）产物，无卡片可核对 |
| 2 | 审计席卡：级别匹配核对（冲突证据 ≥ 2、触发序列非空） | na | 同上，无问题卡 |
| 3 | 审计席卡：答辩合规核对（答辩判定非空、修法落点非空） | na | 同上，无问题卡 |
| 4 | 审计席卡：计数一致核对（求和 = 卡片数） | hit | 本次问题卡数 0，求和 0 = 0；交付物计数 49 = 23 + 14 + 12（testcase:90-94） |
| 5 | 审计席卡：轮际对账核对（承诺全部在本轮清单） | hit | spec §2.1 R1 / R2 / R3 与 §3.1 / §3.2 的 13 条主题，均能在 plan Step 1–3 找到落点（plan:15-42）；§4 缺口单列 P1-2 |
| 6 | 审计席卡：落点真实核对（锚点行存在） | hit | 抽查 30 处全部命中（同 A3） |
| 7 | 审计席卡：证据复算核对（记录输出首行 = 实际输出首行） | hit | 静态复算一致：testcase 49 / 23 / 14 / 12；plan `^## Step` 6 行；spec AC 6 行；plan `TC-` 0 行 |
| 8 | 审计席卡：转录核对（gate-record 摘句行号） | na | 本次无 `gate-record.md`，无签字摘句可转录 |

## 结论

- 通过：**否**。
- 有条件通过（候选项 + 触发信号列明）：**否**。P0-1 是验收口径自相矛盾，不是可带条件的观察项。
- 不通过（打回清单）：**P0-1、P1-1、P1-2、P1-3、P1-4**。P0 / P1 未清零前不得进入执行。

### P0 明细（1 条，阻塞）

| # | 位置 | 问题 | 处置建议 |
|---|---|---|---|
| P0-1 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:32`、`:51`；`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:89`；`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:169` | Step 2 明确改第三份 tracked 文件 `skills/rule-eval/SKILL.md`（plan:32：「`skills/rule-eval/SKILL.md`（仅三处合并承接：`:109`…）」），但 Step 4.2 把 tracked 改动集合写成两份文档（plan:51：「tracked 改动 ⊆ {`skills/rule-modeling/SKILL.md`、`skills/rule-eval/references/lessons.md`…}」）；spec AC3 与 testcase TC-SCOPE-01 也写「只含 `skills/` 下两份文档」（spec:89、testcase:169）。执行 Step 2.2–2.4 后，验收门口径不可判定：按字面集合判失败，按「含承接改动同属 skills/」判通过，两种读法冲突。 | 由 spec 作者二选一并回写，plan 同步：A）把 AC3 与 TC-SCOPE-01 扩为三份 tracked 文件（`skills/rule-modeling/SKILL.md`、`skills/rule-eval/SKILL.md`、`skills/rule-eval/references/lessons.md`），并同步 plan:51 与 Step 5.1；B）把 R2-3 / R2-4 / R2-6 全部落在 `lessons.md`，`SKILL.md` 不改（需同时改 spec:45 与 TC-R2-03 / 04 / 06 的读法）。本席只记录，不自行改 spec / testcase / plan。 |

### P1 打回清单（4 条）

| # | 位置 | 问题 | 处置建议 |
|---|---|---|---|
| P1-1 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:1-60`；`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:179`、`:185-190`、`:196-198` | plan 没有 testcase 覆盖表；49 条用例中可追 39 条，**10 条无步骤承接**：TC-GATE-02（testcase:179）、TC-ST-01…TC-ST-06（testcase:185-190）、TC-TRUTH-01…TC-TRUTH-03（testcase:196-198）。plan 全文 `TC-` 引用 0 处（Grep 输出 0 行）。 | 在 plan 增加「附录 A：testcase 覆盖表」，49 行逐条映射 Step；对 TC-ST / TC-TRUTH / TC-GATE-02 补步骤，或逐条写「由人工 / 流程门承担」并说明承担方式。 |
| P1-2 | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:62-71`；`docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:54-60` | spec §4 定义「提案 → 评审通过 → 生效 → 废弃」四状态及「书面一致」分支，testcase 有 TC-ST-01…TC-ST-06 六条；plan 的 Step 0–5 没有任何状态转移、状态行更新或书面一致记录步骤。 | 补 Step 6「状态与转移」：状态行更新条件、书面一致记录格式（问题编号 + 双方 + 条件）、废弃时删除或标注「被取代」；或明确声明 §4 不在本计划范围，并同步修改 AC1 的覆盖口径。 |
| P1-3 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:33`；`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:129`、`:131`；`skills/rule-eval/references/lessons.md:57` | R2-8 / R2-10 承接去向冲突：plan:33 写「R2-8 承接 `:74`、R2-10 承接 `:57` 不另起同义条」；但 TC-R2-08 的步骤是 `rg -n "报告目录" skills/rule-eval/references/lessons.md`（testcase:129），TC-R2-10 的步骤是 `rg -n "目标行" skills/rule-eval/references/lessons.md`（testcase:131）。当前 `lessons.md` 只有 line 57 的清单式「报告目录」，没有「目标行」条目（Grep `目标行` 于 `skills/rule-eval` 仅命中 `SKILL.md:57`）。按 plan 执行，TC-R2-08 / TC-R2-10 无法按预期读到 `lessons.md` 条目。 | 统一为一种落法并回写两侧：A）在 `lessons.md` 落 R2-8 / R2-10 条目，`SKILL.md` 只留指针；B）改 TC-R2-08 / TC-R2-10 的步骤只读 `SKILL.md:74` / `:57`。同时消除 plan:27「新增/合并 R2-8」与 plan:33「不另起同义条」的措辞冲突（另见 P2-9）。 |
| P1-4 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:9`、`:13`、`:23`、`:34`、`:42`、`:52` | 步骤与验收判据缺可核锚：plan 除 Step 0 的「读 spec §2.1/§3.1/§3.2」外，没有把各步指回具体 `spec:行`、`AC<n>` 或 `TC-<id>`；Step 0 / 1 / 3 的验证命令也没有期望输出或阈值。 | 每步增加「spec:行 / AC<n> / TC-<id>」映射；每条验证命令写明期望输出（如「输出首行 `hits=N files=M`，N ≥ 1」或「末行逐字 `check 全部通过`」）。 |

### P2 处置（11 条，不要求清零）

| # | 位置 | 问题 | 处置 |
|---|---|---|---|
| P2-1 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:48`、`:52` | Step 4.3 完成判据是「13 条主题各命中 ≥1 次」（plan:48），但验证命令只查 `影响面` 一个词（plan:52）。 | **本轮修**：对 13 个主题关键词逐条跑 `search.mjs`，或写成 13 行检查表并记录每行命中数。 |
| P2-2 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:38-42` | Step 3 验证只查 `一次通过门`，未覆盖 R3 的四个术语（义务承载字段 / 影响面枚举 / 一次通过门 / 自述原因）。 | **本轮修**：补四条检索，或逐术语记录「首现行是否含括号释义 / 「指」定义」。 |
| P2-3 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:13` | Step 0 验证命令 `node scripts/search.mjs '承接' --include '*.md'` 无期望输出 / 阈值，无法判通过。 | **本轮修**：写明期望（如「testcase §2.1 的 13 行可读，命中包含 `承接条目`」）。 |
| P2-4 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:54-60`；`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:108-111` | Step 5 只有回滚命令，没有风险清单 / 触发条件；spec §8 的三条风险（条款膨胀 / 语义重复 / 误伤既有条款）未映射到 plan 的处置步骤。 | **下轮修**：补「风险 → 触发信号 → 处置」表，至少覆盖 check 失败、术语重复、单条超 2 行、越界改动四类。 |
| P2-5 | `docs/superpowers/plans/current.json:1-15`；`scripts/check-current-plans.mjs:195-202`；`docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:1-60` | plan 未登记到 `current.json`，且 plan 无 `**Testcase:**` 行与「附录 A」节，`check-current-plans` 的 map 子项会判 n/a，49 用例映射无法机械核。 | **下轮修**：登记 current.json，并按 P1-1 增加「附录 A」覆盖表后，map 子项即可自动核。 |
| P2-6 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:51-52` | Step 4.2 用整仓 `git status --porcelain`，会把 spec / testcase / plan 的 `??` 与其他无关改动一并列出；判据虽写「不计」，命令没有路径过滤，易误判。 | **本轮修**：改为 `git status --porcelain -- skills/rule-modeling skills/rule-eval` 或 `git diff --name-only -- skills/rule-modeling skills/rule-eval`。 |
| P2-7 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:5`；`docs/superpowers/plans/current.json:2` | plan 状态行是「状态：待执行」，不在 current.json 的三种状态词表「进行中 / 已完成 / 受阻」内。 | **接受风险**：本计划不登记 current.json 时无影响；若登记，改为「进行中」。 |
| P2-8 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:22` | Step 1 完成判据「正文增量后 `rule-modeling/SKILL.md` 仍满足自身文档规范」不可观察，未给检查命令与阈值。 | **本轮修**：改为可观察命令，如 `npm run check`（含 `check-skill-criteria`，`scripts/check-all.mjs:539`）或 `scs check skills`，并写期望首行 / 末行。 |
| P2-9 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:27`、`:33` | Step 2.1 把 R2-8 列入「新增 / 合并」，Step 2 完成判据又写「R2-8 承接 `:74`…不另起同义条」，同一文件内对 R2-8 是「新增」还是「只承接」表述冲突。 | **本轮修**：统一措辞；若选「只承接」，Step 2.1 不应列 R2-8 为新增。 |
| P2-10 | `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:23`；`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:110` | Step 1 验证用「义务承载字段」，TC-R1-01 的检索用「承载字段」；若写入时只出现「承载字段」而未出现「义务承载字段」，plan 验证会误判为 0 命中。 | **本轮修**：plan 验证改用与 testcase 同款关键词「承载字段」，或同时检索两个词。 |
| P2-11 | `scripts/check-all.mjs:539-642`；`package.json:5`、`:11` | `npm run check` 未调用 `check-plan` / `check-current-plans`，所以 AC4 通过不能证明 49 用例映射成立。 | **下轮修**：Step 4 增加 `npm run check:plans`，期望首行 `current-plans: ... => ok`；或明确由交付审计人工承担 49 用例映射核对。 |

### 可否进入执行

- **打回（不可进入执行）**：P0 = 1、P1 = 4，未满足「P0 / P1 清零」。
- **执行前必须完成**：P0-1 的 AC3 口径裁决与回写；P1-1 的 49 行覆盖表；P1-2 的 §4 步骤；P1-3 的 R2-8 / R2-10 承接统一；P1-4 的步骤锚与命令期望输出。
- **P2 不阻塞**：P2-1…P2-11 可按「本轮修 / 下轮修 / 接受风险」处置；其中 P2-1、P2-2、P2-3、P2-6、P2-8、P2-9、P2-10 建议与 P1 一并修，以免验证门继续失真。
- **本审计动作**：只读核对 + 仅写本文件；未运行 git 写操作，未提交。

## 复审（第 2 轮）

> **复审声明**
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区（2026-11-19），复审对象与上轮相同（spec / testcase / plan 三份，路径见「审计范围与依据」）。
> - 回答目标：复审上轮 P0-1、P1-1、P1-2、P1-3、P1-4 的处置结果，判定每条新状态，并给出剩余 P0 / P1 / P2 条数。
> - 审计人：reviewer-audit（本实例独立填写，无代填；越界处置动作 0 次，仅写本文件）。
> - 工具限制：本会话可用 Read / Glob / Grep（无 shell）；`npm run check`、`git status`、`scs ...` 未实际运行，命令类判据按盘上文本静态核对。
> - 数字取数命令与输出首行：testcase 用例计数 `Grep ^\| TC-[A-Z0-9]+-[0-9]+ \| (正例|负例|边界)` → 首行 `49`；分类型 → `23` / `14` / `12`。plan 覆盖表 `Grep ^\| (TC-[A-Z0-9]+-[0-9]+) \|` → 首行 `232:| TC-R1-01 | 正例 | §3.1-1／R1／AC1／AC2 | Step 1.1 |`，共 49 行。plan 4.3 主题表 `Grep ^\| R[12]-[0-9]+ \|` → `13`。plan 步骤 `Grep ^## Step` → 首行 `9:## Step 0 前置（只读）`，共 7 行。
> - 查无记录：plan 内检索 `风险|check:plans|check-plan`，结果 No matches found（0 条）；plan 内检索 `Testcase|current.json`，结果 No matches found（0 条）。
> - 未授权不查：未被要求不查；只读仓库内上述路径，未改 spec / testcase / plan。
> - 事实为真：49 = 23 + 14 + 12 复跑一致；plan 覆盖表 49 行与 testcase 49 条编号逐一比对一致；下列锚点原文已与盘上文件比对。

### 逐条复核（上轮 P0 / P1）

| # | 上轮项 | 本轮核对内容 | 新状态 | 证据 |
|---|---|---|---|---|
| R2-1 | P0-1 | AC3 是否列三份 tracked 文档，plan Step 4.2 是否同口径 | miss（仍开，部分关闭） | spec:89「受版本管理的改动只含 `skills/` 下三份文档：`rule-modeling/SKILL.md`、`rule-eval/SKILL.md`、`rule-eval/references/lessons.md`」；plan:162「tracked 改动只含三份文档（AC3 新口径）」、plan:174 期望恰三行（含 `skills/rule-eval/SKILL.md`）；**但** testcase:169 TC-SCOPE-01 仍写「仅 `skills/rule-modeling/SKILL.md` 与 `skills/rule-eval/references/lessons.md`」、判据「⊆ 两文档」，testcase:171 TC-SCOPE-03 判据「tracked 集合仍只有两文档」；plan:266 又把 TC-SCOPE-01 映射到 Step 4.2（期望三行），执行时 TC-SCOPE-01 必判失败 |
| R2-2 | P1-1 | plan 是否有 49 条 TC 覆盖表，且与 testcase 编号一一对应 | hit（关闭） | plan:226「## 覆盖总表（testcase 49 条 TC 逐条映射）」、plan:232-280 共 49 行；testcase §3 共 49 条；编号集合逐一比对一致：R1×7、R2×15、FMT×5、AC5×3、TERM×4、SCOPE×4、GATE×2、ST×6、TRUTH×3 |
| R2-3 | P1-2 | plan 是否有承接 spec §4 生命周期（提案→评审通过→生效→废弃）的步骤 | hit（关闭） | plan:127「## Step 3.5 状态与转移（spec §4 生命周期）」；3.5.1 提案→评审通过（plan:129）、3.5.2 评审通过→生效（plan:130）、3.5.3 废弃（plan:131）；完成判据 plan:145-149，命令与期望 plan:151-157；覆盖 TC-ST-01…06、TC-GATE-02（plan:272-277） |
| R2-4 | P1-3 | R2-8 / R2-10 落点与 testcase 期望是否一致 | hit（关闭，残留转 P2-12） | plan:12「R2-8、R2-10 按 testcase 步骤落 `skills/rule-eval/references/lessons.md`（`testcase:129`、`testcase:131`）」；plan:81/82 完成判据同口径；plan:246/248 覆盖表同口径；testcase:129 步骤 `rg -n "报告目录" …/lessons.md`、testcase:131 步骤 `rg -n "目标行" …/lessons.md`。残留仅存于 testcase §2.1 承接列（见 P2-12），不影响执行 |
| R2-5 | P1-4 | 每步是否有「改动文件 / 承接锚（spec:行 + AC/TC）/ 完成判据 / 验证命令 + 期望输出」 | hit（关闭） | Step 0：14-31；Step 1：39-61；Step 2：70-101；Step 3：108-125；Step 3.5：133-157；Step 4：165-187；Step 5：211-224。七步四要素齐备，承接锚均含 `spec:行` 与 `TC-` 编号，命令均附期望输出 |

### A 节 过程闭环（第 2 轮）

| 项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|
| A1 终态对账 | 三份在盘、状态可定位 | hit | spec:3「状态：待评审」；plan:5「状态：待执行」；testcase:90-94 49 条 |
| A2 P0 / P1 清零 | P0 = 0 且 P1 = 0 | miss | P0 = 1（P0-1 残留）、P1 = 0；见 R2-1 |
| A3 落点抽查 ≥ 3 | 锚点行存在且内容匹配 | hit | 抽查 12 处：spec:89；plan:12、:81、:82、:162、:174、:266、:272-277；testcase:79、:81、:129、:131、:169、:171；lessons.md:57、:68；SKILL.md:74、:109、:133 |
| A4 P2 三态齐 | 每条 P2 有明确处置 | hit | 见「P2 复核对账」12 行 |
| A5 数字一致 | 求和 = 用例数；覆盖表行数 = 49 | hit | 49 = 23 + 14 + 12（Grep 输出 23/14/12）；plan 覆盖表 49 行；4.3 主题表 13 行（Grep 输出 13） |
| A6 升级项终裁 | 是否需用户 / 议长裁决 | hit | P0-1 残留需 spec 作者裁决 TC-SCOPE-01/03 是否改三份；已列打回清单，无隐藏终裁项 |

### B 节 按完成判据逐交付物核对（第 2 轮）

| 交付物 | 完成判据核对 | 结果 | 证据 |
|---|---|---|---|
| spec | AC3 列三份 tracked 文档 | hit | spec:89 |
| testcase | TC-SCOPE-01 / 03 与 AC3 同口径 | miss | testcase:169 判据「⊆ 两文档」；testcase:171「tracked 集合仍只有两文档」 |
| plan 覆盖表 | 49 行且与 testcase 一一对应 | hit | plan:226-280；Grep 49 / 49 |
| plan §4 生命周期 | 有状态转移步骤 | hit | plan:127-157 |
| plan 四要素 | 每步齐备 | hit | 见 R2-5 |
| plan 风险清单 | 有「风险 → 触发 → 处置」 | miss | plan 内 `风险` 0 命中（Grep No matches found）；P2-4 未修 |
| plan 登记 | current.json + `**Testcase:**` 行 + 附录 A 节 | miss | current.json:4-14 仅 1 份已完成计划，无本计划；plan 无 `**Testcase:**`、无「附录 A」（Grep 0 命中）；判据见 check-current-plans.mjs:195-202 |
| plan 门禁 | 接入 `check:plans` | miss | plan 内 `check:plans|check-plan` 0 命中（Grep No matches found）；P2-11 未修 |

### P2 复核对账

| # | 上轮问题 | 本轮状态 | 证据 |
|---|---|---|---|
| P2-1 | Step 4.3 只查 1 词 | 关闭 | plan:189-205 13 条主题覆盖表（Grep 输出 13 行） |
| P2-2 | Step 3 只查 1 术语 | 关闭 | plan:122 一次检索四个术语 |
| P2-3 | Step 0 无期望输出 | 关闭 | plan:31「期望：第一条输出 `49`…」 |
| P2-4 | 无风险清单 | 仍开（下轮修） | plan 内 `风险` 0 命中 |
| P2-5 | 未登记 current.json / 无 Testcase 行 | 仍开（下轮修） | current.json:4-14；plan `Testcase|current.json` 0 命中；check-current-plans.mjs:195-202 |
| P2-6 | Step 4.2 未路径过滤 | 关闭 | plan:182 `git diff --name-only -- skills/rule-modeling skills/rule-eval` |
| P2-7 | 状态词「待执行」不在词表 | 接受风险 | plan:5；未登记 current.json 时无影响 |
| P2-8 | Step 1 判据不可观察 | 关闭 | plan:59-61 `npm run check` + 末行期望 |
| P2-9 | R2-8「新增」与「只承接」措辞冲突 | 关闭 | plan:12、:81、:82 统一为落 lessons.md 且 SKILL.md:74 不重复 |
| P2-10 | Step 1 验证词与 TC 不一致 | 关闭 | plan:55 改用「承载字段」 |
| P2-11 | `npm run check` 不含 plan 检查 | 仍开（下轮修） | plan 内 `check:plans|check-plan` 0 命中 |
| P2-12 | testcase §2.1 承接列残留 R2-8/R2-10 旧落点 | 仍开（本轮复核新增） | testcase:79 承接条目 `skills/rule-eval/SKILL.md:74`、现状态「不新增」；testcase:81 承接 `skills/rule-eval/SKILL.md:57`、现状态「按 F2 合并」；与 testcase:129/131 步骤及 plan:81/82 冲突 |
| P2-13 | Step 4.2 验证命令在已暂存/已提交时为空 | 仍开（本轮复核新增） | plan:174 期望三行，但 plan:182 用 `git diff --name-only`（仅工作区 vs 索引）；testcase:169 前置「实施完成且已提交」，此时输出为空，建议改 `git diff --name-only HEAD -- …` 或 `git status --porcelain -- …` |

### 本席清单（8 项）

| # | 条目 | 判定 | 理由与证据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对 | na | 本轮无问题卡产物，无卡片可核 |
| 2 | 审计席卡：级别匹配核对 | na | 同上 |
| 3 | 审计席卡：答辩合规核对 | na | 同上 |
| 4 | 审计席卡：计数一致核对 | hit | 问题卡数 0，求和 0 = 0；覆盖表 49 = 用例 49 = 23 + 14 + 12 |
| 5 | 审计席卡：轮际对账核对 | hit | 上轮 5 条承诺（P0-1、P1-1…P1-4）逐条在 R2-1…R2-5 对账，无漏项 |
| 6 | 审计席卡：落点真实核对 | hit | 抽查 12 处锚点全部存在且原文匹配（A3） |
| 7 | 审计席卡：证据复算核对 | hit | Grep 复跑：testcase 49 / 23 / 14 / 12，plan 覆盖表 49、主题表 13、Step 7 行，均与记录一致 |
| 8 | 审计席卡：转录核对 | na | 本次无 `gate-record.md`，无签字摘句可转录 |

### 结论（第 2 轮）

- 通过：**否**。
- 条数：**P0 = 1、P1 = 0、P2 = 6 未关闭**（P2-4、P2-5、P2-11、P2-12、P2-13 待办，P2-7 接受风险）。
- 判定：**仍打回（不可进入执行）**。P1 已全部清零；唯一阻塞项是 P0-1 在 testcase 侧的残留（TC-SCOPE-01 / 03 未随 AC3 改为三份 tracked 文档）。完成该回写后即可进入执行；P2 不阻塞。

### 打回清单（第 2 轮）

| # | 位置 | 问题 | 处置建议 |
|---|---|---|---|
| P0-1（残留） | `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md:169`、`:171`；`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design.md:89`；`docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md:174`、`:266` | TC-SCOPE-01 预期「仅 `skills/rule-modeling/SKILL.md` 与 `skills/rule-eval/references/lessons.md`」、判据「⊆ 两文档」，TC-SCOPE-03 判据「tracked 集合仍只有两文档」，与 AC3（spec:89 三份）及 plan:174（恰三行）冲突；plan:266 将 TC-SCOPE-01 映射到 Step 4.2，执行必判失败。 | 把 TC-SCOPE-01 预期 / 判据与 TC-SCOPE-03 判据改为三份 tracked 文档（补 `skills/rule-eval/SKILL.md`），与 AC3 同口径。本席只记录，不自行改 spec / testcase / plan。 |

## 终审（第 3 轮）

> **终审声明**
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区（2026-11-19），对象为 spec / testcase / plan 三份（路径见「审计范围与依据」）与本报告。
> - 回答目标：回答「P0-1 是否已关闭」，即 spec AC3（`spec:89`）、testcase TC-SCOPE-01/03（`testcase:169`、`testcase:171`）与 plan Step 4.2（`plan:162`、`plan:174`）是否同为「三份 tracked 文档」口径；并复跑 testcase 用例数与 plan 覆盖表行数，核对 `npm run check` 末行。
> - 审计人：reviewer-audit（本实例独立填写，无代填；越界处置动作 0 次，仅写本文件）。未改 spec / testcase / plan，未执行任何 git 写操作，未提交。
> - 工具限制：本会话工具集为 Read / Glob / Grep / Write / Edit，**无 shell / RunCommand**，故 `npm run check`、`git status --porcelain`、`git diff` 均未实际执行；命令类判据按盘上源码静态核对，AC4 实跑证据缺失单列 P2-15。
> - 数字取数命令：testcase 用例数用 Grep 正则 `^\| TC-[A-Z0-9]+-[0-9]+ \| (正例|负例|边界)` 于 `docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md`，输出 `49`；分类型输出 `23` / `14` / `12`。plan 覆盖表行数用 `^\| TC-[A-Z0-9]+-[0-9]+ \| (正例|负例|边界) \|` 于 `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md`，输出 `49`。
> - 查无记录：在 `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md` 内以检索式 `风险|check:plans|check-plan|current\.json|Testcase` 检索，结果 No matches found（0 条）；范围 = 该 plan 全文，方式 = 该 Grep 检索式。
> - 未授权不查：未被要求不查；只读仓库内上述路径与 `package.json`、`scripts/check-all.mjs`，未访问仓外路径。
> - 事实为真：49 = 23 + 14 + 12 为本轮 Grep 复跑值；plan 覆盖表 49 行为本轮 Grep 复跑值；下列锚点原文子串已与盘上文件逐条比对。

### 三项复核（用户指定）

| 核对项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|
| 1. 三者「三份 tracked 文档」口径一致 | spec AC3、testcase TC-SCOPE-01/03、plan Step 4.2 是否同口径 | hit | `spec:89`「受版本管理的改动只含 `skills/` 下三份文档：`rule-modeling/SKILL.md`、`rule-eval/SKILL.md`、`rule-eval/references/lessons.md`」；`testcase:169` 预期「受版本管理的改动仅三份 tracked 文档……」、判据「tracked 改动集合 ⊆ 三份 tracked 文档」；`testcase:171` 判据「tracked 集合仍只有三份 tracked 文档」；`plan:162`「4.2 tracked 改动只含三份文档（AC3 新口径）」；`plan:174`「输出恰为三行：`skills/rule-modeling/SKILL.md`、`skills/rule-eval/SKILL.md`、`skills/rule-eval/references/lessons.md`」；`plan:266` 把 TC-SCOPE-01 映到 Step 4.2 |
| 2a. testcase 用例数复跑 | 计数 = 49 且 49 = 23 + 14 + 12 | hit | Grep `^\| TC-[A-Z0-9]+-[0-9]+ \| (正例\|负例\|边界)` → `49`；分类型 → `23` / `14` / `12`；声明值见 `testcase:90-94` |
| 2b. plan 覆盖表行数复跑 | 行数 = 49，编号与 testcase 一一对应 | hit | Grep `^\| TC-[A-Z0-9]+-[0-9]+ \| (正例\|负例\|边界) \|` → `49`；表头 `plan:226`「## 覆盖总表（testcase 49 条 TC 逐条映射）」、`plan:230` 表头行、`plan:232` 首行 `TC-R1-01` |
| 3. `npm run check` 末行 | 实跑末行为 `check 全部通过`、退出码 0 | miss | reason：本会话无 shell / RunCommand，**未实际执行**，无实跑证据；静态核对入口与文案存在——`package.json:5` `"check": "node scripts/check-all.mjs"`、`scripts/check-all.mjs:642` `console.log('check 全部通过')`。列入 P2-15，待申报人实跑回填 |

### 本席清单（8 项，第 3 轮）

| # | 条目 | 判定 | 理由与证据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对 | na | 本轮为 spec / testcase / plan 终审，未产生问题卡（issue-card），无卡片可核 |
| 2 | 审计席卡：级别匹配核对 | na | 同上，无问题卡 |
| 3 | 审计席卡：答辩合规核对 | na | 同上，无问题卡 |
| 4 | 审计席卡：计数一致核对 | hit | 问题卡数 0，求和 0 = 0；覆盖表 49 = 用例 49 = 23 + 14 + 12（Grep 复跑） |
| 5 | 审计席卡：轮际对账核对 | hit | 第 2 轮结论的 6 项待办（P0-1 残留、P2-4、P2-5、P2-11、P2-12、P2-13）逐条在本轮「P2 处置（终审）」对账，无漏项 |
| 6 | 审计席卡：落点真实核对 | hit | 抽查 6 处：`spec:89`、`testcase:169`、`testcase:171`、`plan:162`、`plan:174`、`plan:266`，原文均与盘上一致 |
| 7 | 审计席卡：证据复算核对 | hit | Grep 复跑输出 49 / 49 / 23 / 14 / 12，与记录一致 |
| 8 | 审计席卡：转录核对 | na | 本任务无 `gate-record.md`（同第 1 轮 B14 查无记录），无签字摘句可转录 |

### A 节 过程闭环（第 3 轮）

| 项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|
| A1 终态对账 | 三份在盘、状态可定位 | hit | `spec:3`「状态：待评审」；`plan:5`「状态：待执行」；`testcase:90` 用例总数 49 |
| A2 P0 / P1 清零 | P0 = 0 且 P1 = 0 | hit | P0-1 三方已同口径（见三项复核 1）；第 2 轮 P1 已清零，本轮无新增 P1 |
| A3 落点抽查 ≥ 3 | 锚点行存在且内容匹配 | hit | 抽查 6 处（见本席清单 #6），另含 `plan:212`「仅回滚上述三份 tracked 文件」、`testcase:217`「`spec:89` 明确……三份文档……不计入」、`testcase:307`「tracked 改动仅三份 tracked 文档」 |
| A4 P2 三态齐 | 每条 P2 有「本轮修 / 下轮修 / 接受风险」 | hit | 见「P2 处置（终审）」15 行，无悬空项 |
| A5 数字一致 | 49 = 23 + 14 + 12；覆盖表 49 行 | hit | 三项复核 2a / 2b 的 Grep 输出 |
| A6 升级项终裁 | 是否需用户 / 议长终裁 | hit | P0-1 已由作者按方案 A 回写完成，无待终裁 P0/P1；P2-12 / P2-13 为作者侧一行级回写，不构成升级项 |

### B 节 按完成判据逐交付物核对（第 3 轮）

| 交付物 | 完成判据核对 | 结果 | 证据 |
|---|---|---|---|
| spec | AC3 列三份 tracked 文档 | hit | `spec:89` |
| testcase | TC-SCOPE-01 / 03 与 AC3 同口径 | hit | `testcase:169`、`testcase:171`、`testcase:217`、`testcase:307` |
| plan Step 4.2 | 期望集合 = 三份 tracked 文档 | hit | `plan:162`、`plan:174`、`plan:266` |
| plan 覆盖表 | 49 行且与 testcase 编号对应 | hit | `plan:226-280`；Grep 49 / 49 |
| testcase 用例集 | 49 条，正负边界占比 23/14/12 | hit | `testcase:90-94`；Grep 复跑 |
| plan §4 生命周期 | 有状态转移步骤 | hit | `plan:127-157`（第 2 轮已核，本轮未变） |
| plan 风险清单 | 有「风险 → 触发信号 → 处置」 | miss | plan 内 `风险` 0 命中（查无记录，见终审声明）→ P2-4 |
| plan 登记 | `current.json` 登记 + `**Testcase:**` 行 | miss | plan 内 `current\.json|Testcase` 0 命中 → P2-5 |
| plan 门禁 | 接入 `check:plans` | miss | plan 内 `check:plans|check-plan` 0 命中；`package.json:11` 已存在该脚本但未被 plan 调用 → P2-11 |
| testcase §2.1 承接列 | 与 plan:12 落点一致 | miss | `testcase:79` 承接列写 `skills/rule-eval/SKILL.md:74`、`testcase:81` 写 `skills/rule-eval/SKILL.md:57`，与 `plan:12`「R2-8、R2-10 按 testcase 步骤落 `skills/rule-eval/references/lessons.md`（`testcase:129`、`testcase:131`）」冲突 → P2-12 |
| Step 4.2 命令形态 | 命令能覆盖「已提交」情形 | miss | `plan:174` 期望三行，但 `plan:182` 用 `git diff --name-only`（仅工作区 vs 索引）；`testcase:169` 前置为「实施完成且已提交」，此时输出为空 → P2-13 |
| AC4 实跑 | `npm run check` 末行已实跑留证 | miss | 本会话无 shell，未执行；静态核对 `package.json:5`、`scripts/check-all.mjs:638-642` → P2-15 |

### P2 处置（终审）

| # | 位置 | 问题 | 处置 | 状态 |
|---|---|---|---|---|
| P2-1 | `plan:189-205` | Step 4.3 只查 1 词 | 已于第 2 轮修 | 关闭 |
| P2-2 | `plan:122` | Step 3 只查 1 术语 | 已于第 2 轮修 | 关闭 |
| P2-3 | `plan:31` | Step 0 无期望输出 | 已于第 2 轮修 | 关闭 |
| P2-4 | `plan:207-224`；`spec:108-111` | 无风险清单，spec §8 风险未映射 | **下轮修**：执行前补「风险 → 触发信号 → 处置」表 | 未关闭 |
| P2-5 | `plan:1-7`；`docs/superpowers/plans/current.json` | 未登记 current.json、无 `**Testcase:**` 行 | **下轮修**：登记并按 P1-1 保持附录覆盖表 | 未关闭 |
| P2-6 | `plan:182` | Step 4.2 未路径过滤 | 已于第 2 轮修（已加 `-- skills/rule-modeling skills/rule-eval`） | 关闭 |
| P2-7 | `plan:5` | 状态词「待执行」不在 current.json 词表 | **接受风险**：不登记 current.json 时无影响 | 已处置 |
| P2-8 | `plan:59-61` | Step 1 判据不可观察 | 已于第 2 轮修 | 关闭 |
| P2-9 | `plan:12`、`:81`、`:82` | R2-8「新增」与「只承接」措辞冲突 | 已于第 2 轮修 | 关闭 |
| P2-10 | `plan:55` | Step 1 验证词与 TC 不一致 | 已于第 2 轮修 | 关闭 |
| P2-11 | `plan:1-224`；`package.json:11` | `npm run check` 未调用 `check:plans` | **下轮修**：Step 4 增一条 `npm run check:plans` 并写期望首行 | 未关闭 |
| P2-12 | `testcase:79`、`:81` | §2.1 承接列仍指 `skills/rule-eval/SKILL.md:74` / `:57`，与 `plan:12` 及 `testcase:129`、`:131` 步骤冲突 | **本轮修**：承接列改为 `lessons.md`（作者回写，本席不改） | 未关闭 |
| P2-13 | `plan:174`、`:182`；`testcase:169` | 已提交情形下 `git diff --name-only` 输出为空 | **本轮修**：改 `git diff --name-only HEAD -- skills/rule-modeling skills/rule-eval` 或 `git status --porcelain -- …` | 未关闭 |
| P2-14 | 本文件 `:30`、`:33`、`:39`（第 1 轮「依据锚抽查」#5 / #8 / #14） | 引用的原文子串为第 1 轮时点快照（当时写「两份文档」），现已与盘上不符 | **接受风险**：历史轮次证据不追改；本轮三项复核已按现行原文重新抽取 | 已处置 |
| P2-15 | `package.json:5`；`scripts/check-all.mjs:638-642` | AC4 无实跑证据（本会话无 shell） | **下轮修**：由申报人实跑 `npm run check` 并回填末行 | 未关闭 |

- P2 统计：已关闭 7 条（P2-1、2、3、6、8、9、10）；接受风险 2 条（P2-7、P2-14）；未关闭 6 条（P2-4、P2-5、P2-11、P2-12、P2-13、P2-15）。

### 结论（第 3 轮 / 终审）

- **P0-1：已关闭**（三方同为「三份 tracked 文档」口径）。
- 条数：**P0 = 0、P1 = 0、P2 未关闭 = 6**（另 P2-7、P2-14 接受风险）。
- 结论一句话：**P0-1 关闭，P0 / P1 清零，交付物可进入执行；P2 六条不阻塞，按上表处置，其中 P2-15（`npm run check` 实跑）须在进入执行前由申报人补证。**
- 打回清单：**空**（无 P0 / P1）。
- 本审计动作：只读核对 + 仅写本文件；未执行 git 写操作，未提交，未改 spec / testcase / plan。

## 收尾（第 4 轮）

> **复核声明**
> - 适用范围：仓库 `d:\Seed\retro-skills` 当前工作区（2026-11-20）；对象为 `docs/superpowers/plans/2026-11-19-rule-modeling-eval-lessons.md`（plan）、`docs/superpowers/specs/2026-11-19-rule-modeling-eval-lessons-design-testcase.md`（testcase）、`docs/superpowers/plans/current.json`、`tmp/check-evidence.txt` 与本报告。
> - 回答目标：逐条判定 P2-4、P2-5、P2-11、P2-12、P2-13、P2-15 六条是否已修；给出剩余 P0 / P1 / P2 条数与「可进入执行 / 仍打回」结论。
> - 审计人：reviewer-audit（本实例独立填写，无代填；越界处置动作 0 次，仅写本文件）。未改 spec / testcase / plan，未执行任何 git 写操作，未提交。
> - 工具限制：本会话工具集为 Read / Glob / Grep / Write / Edit，**无 shell / RunCommand**；6 条均按盘上原文核对，构建类证据取自 `tmp/check-evidence.txt`（生成时间见该文件 `:1`）。
> - 数字取数命令与输出首行：testcase 用例计数 Grep `^\| TC-[A-Z0-9]+-[0-9]+ \| (正例|负例|边界)` → 首行 `49`，分类型 `23` / `14` / `12`。plan 覆盖表 `^\| TC-[A-Z0-9]+-[0-9]+ \| (正例|负例|边界) \|` → 首行 `49`。plan 13 条主题表 `^\| R[12]-[0-9]+ \|` → 首行 `13`。
> - 查无记录：对 `docs/devworkflows` 以检索式 `rule-modeling-eval-lessons|2026-11-19` 检索，结果 No matches found（0 条）；据此本任务仍无 `gate-record.md`。
> - 未授权不查：未被要求不查；只读仓库内上述路径，未访问仓外路径。
> - 事实为真：下列 `path:line` 原文子串均已与盘上文件逐条比对；49 计数与 plan 覆盖表 49 行、13 条主题表 13 行为本轮 Grep 复跑值。

### 逐条复核（用户指定 6 条 P2）

| # | 上轮项 | 本轮核对内容 | 新状态 | 证据 |
|---|---|---|---|---|
| R4-1 | P2-4 | plan 是否有「风险 → 触发信号 → 处置」表，且含条款膨胀 / 术语重复 / 误伤既有条款 / 越界改动 4 行 | hit（关闭） | `plan:212`「## 风险与触发信号」；`plan:216`「条款膨胀」、`plan:217`「术语重复」、`plan:218`「误伤既有条款」、`plan:219`「越界改动」；对应 `spec:111` 三条风险 + 越界一条 |
| R4-2 | P2-5 | `current.json` 是否登记本 plan（status=进行中）；plan 是否有 `**Testcase:**` 行与「附录 A」 | hit（关闭） | `current.json:15` `"id": "rule-modeling-eval-lessons"`、`:17` `"status": "进行中"`；`plan:9`「**Testcase:** …design-testcase.md」；`plan:240`「## 附录 A 覆盖总表说明（testcase 49 条 TC 逐条映射）」；`tmp/check-evidence.txt:4`「map: missing 0 dangling 0（cases 66 / mapped 66） => ok」 |
| R4-3 | P2-11 | plan Step 4 是否有 `npm run check:plans` 与期望 `=> ok` | hit（关闭） | `plan:166`「4.4 `npm run check:plans`；期望首行含 `=> ok`」；`plan:185` 命令、`plan:192` 期望；`tmp/check-evidence.txt:2`「$ npm run check:plans（exit 0）」、`:3`「… => ok」 |
| R4-4 | P2-12 | testcase:79、:81 承接列是否已改为 `skills/rule-eval/references/lessons.md` | hit（关闭） | `testcase:79` 承接条目列「`skills/rule-eval/references/lessons.md`」；`testcase:81` 同列同值 |
| R4-5 | P2-13 | plan Step 4.2 是否同时给 `git status --porcelain -- …` 与 `git show --name-only --format= HEAD -- …` | hit（关闭） | `plan:177` 判据同时写明两命令；`plan:186`「git status --porcelain -- skills/rule-modeling skills/rule-eval」；`plan:187`「git show --name-only --format= HEAD -- skills/rule-modeling skills/rule-eval」 |
| R4-6 | P2-15 | `tmp/check-evidence.txt` 是否含 `npm run check:plans`、`npm run check` 的末行与退出码 | hit（关闭） | `tmp/check-evidence.txt:2`「$ npm run check:plans（exit 0）」、`:3` 首行；`:5`「$ npm run check（exit 0）」、`:6`「check 全部通过」、`:64`–`:65`「check 全部通过」「exit code: 0」；`:7`「git status --porcelain …（exit 0，无输出）」 |

### A 节 过程闭环（第 4 轮）

| 项 | 核对内容 | 结果 | 证据 |
|---|---|---|---|
| A1 终态对账 | 三份在盘、状态可定位 | hit | `spec:3`「状态：待评审」；`plan:5`「状态：进行中」；`testcase:90` 用例总数 49；`current.json:17` 进行中 |
| A2 P0 / P1 清零 | P0 = 0 且 P1 = 0 | hit | 第 3 轮 P0-1 已关闭、P1 已清零；本轮 6 条均为 P2，无新增 P0 / P1 |
| A3 落点抽查 ≥ 3 | 锚点行存在且内容匹配 | hit | 抽查 12 处：`plan:212`、`plan:216-219`、`plan:166`、`plan:185`、`plan:192`、`plan:9`、`plan:240`、`plan:177`、`plan:186-187`、`testcase:79`、`testcase:81`、`current.json:15-17`，原文均一致 |
| A4 P2 三态齐 | 每条 P2 有明确处置结论 | hit | 本轮 6 条全部「本轮修 → 关闭」；P2-7 已随状态改为「进行中」消解；P2-14 维持「接受风险」，无悬空项 |
| A5 数字一致 | 求和 = 用例数；覆盖表行数一致 | hit | 49 = 23 + 14 + 12（Grep 复跑）；plan 覆盖表 49 行；13 条主题表 13 行；`tmp/check-evidence.txt:4` cases 66 = 49 TC + 17 锚点（`plan:244` 说明） |
| A6 升级项终裁 | 是否需用户 / 议长终裁 | hit | 无待终裁 P0 / P1；6 条 P2 均由作者侧回写完成，不构成升级项 |

### B 节 按完成判据逐交付物核对（第 4 轮）

| 交付物 | 完成判据核对 | 结果 | 证据 |
|---|---|---|---|
| plan 风险表 | 4 行且覆盖四类风险 | hit | `plan:212`、`plan:216-219` |
| current.json 登记 | status=进行中，含 plan / spec / testcase | hit | `current.json:15-23` |
| plan 机器可读头 | `**Testcase:**` 行 + 附录 A | hit | `plan:9`、`plan:240` |
| plan 门禁 | Step 4 含 `check:plans` 与 `=> ok` 期望 | hit | `plan:166`、`plan:185`、`plan:192` |
| testcase §2.1 承接列 | 与 plan 落点同口径（lessons.md） | hit | `testcase:79`、`testcase:81`；`plan:14`、`plan:78` |
| Step 4.2 命令形态 | 未提交 / 已提交两种情形均有命令 | hit | `plan:177`、`plan:186-187` |
| AC4 实跑证据 | `npm run check` 末行 + 退出码 0 | hit | `tmp/check-evidence.txt:5-6`、`:64-65` |
| gate-record 行 | 本次交付有 gate-record 且可核 | na | 不适用：`docs/devworkflows` 检索 `rule-modeling-eval-lessons|2026-11-19` 为 0 条（查无记录，见复核声明） |

### 本席清单（8 项，第 4 轮）

| # | 条目 | 判定 | 理由与证据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对 | na | 本轮未产生问题卡（issue-card），无卡片可核 |
| 2 | 审计席卡：级别匹配核对 | na | 同上，无问题卡 |
| 3 | 审计席卡：答辩合规核对 | na | 同上，无问题卡 |
| 4 | 审计席卡：计数一致核对 | hit | 问题卡数 0，求和 0 = 0；testcase 49 = plan 覆盖表 49 = 23 + 14 + 12 |
| 5 | 审计席卡：轮际对账核对 | hit | 第 3 轮 6 项未关闭 P2 逐条在 R4-1…R4-6 对账，无漏项 |
| 6 | 审计席卡：落点真实核对 | hit | 抽查 12 处锚点全部存在且原文匹配（A3） |
| 7 | 审计席卡：证据复算核对 | hit | Grep 复跑输出 49 / 49 / 13，与记录一致 |
| 8 | 审计席卡：转录核对 | na | 本任务无 `gate-record.md`，无签字摘句可转录 |

### 结论（第 4 轮）

- 6 条 P2：**全部 hit，关闭**（P2-4、P2-5、P2-11、P2-12、P2-13、P2-15）。
- 条数：**P0 = 0、P1 = 0、P2 未关闭 = 0**；另 P2-7 已随 `plan:5` 改「进行中」消解，P2-14 维持「接受风险」（历史轮证据不追改）。
- 结论一句话：**六条 P2 已全部修复，P0 / P1 / P2 清零，可进入执行。**
- 打回清单：**空**。
- 证据时点限制：`tmp/check-evidence.txt` 生成于本次追加之前（`:1` 生成时间 2026-11-20），其中 `ok delivery-audit.md`（`:37`）对应追加前版本；本轮新增表格未再跑 `npm run check`，执行前可复跑一次。
- 落点采纳：本文件路径按用户指令（`docs/reports/review/2026-11-19-rule-modeling-eval-lessons/`），依「用户 > 规则」采纳。
- 本审计动作：只读核对 + 仅写本文件；未改 spec / testcase / plan，未提交 git。
