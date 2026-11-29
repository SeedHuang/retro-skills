# 交付审计表：scripts/ 按归属重组（plan 对 spec / testcase 的承接审计）

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `scripts/common/tools/search.mjs` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> 声明：本审计表由审计专员本人实例（`reviewer-audit`）完成；主持人代填即违规；证据栏空 = 不通过，不是待补。
>
> **审计对象**：`docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md`（下称 plan）及其对 spec / testcase / PRD 的承接，**不是实现结果**——本轮未写实现代码、未跑实现步骤。
> **审计范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`），`HEAD` 工作区状态，`2026-11-27` 这一时点；只核文档与文档所指的现存文件。
> **回答目标**：plan 是否把 spec 的 F-01–F-16 / AC-01–AC-20 / E-1–E-14、testcase 的 85 例（尤其负例）与自身的实施清单（98 对移动、package.json 12 条、check-all 4 import + 6 runCheck + 3 内联、tools/skills/skilldependencies/指纹）全部落成可执行任务；是否还有占位符、未定义接口、批次边界漏洞。
> **独立性声明**：本席未参与 PRD / spec / testcase / plan 的编写，未改上述任何文件，未写 `progress.md`、未写 `gate-record.md`。
> **取数说明（重要）**：本席可用工具只有 Read / Grep / Glob；本环境未提供 shell，**本席未执行任何命令、不假称跑过命令**。所有「命令」证据都以「检索式 + 命中行」或「文件 + 行号 + 原文子串」形式给出，可由复跑者原样复算。凡涉及「输出首行 / 末行 / exit」的判据，本席只核「文档里写没写、写得对不对」，不核「跑出来是多少」。
> **写入授权与优先级**：本席席卡默认落点是本轮评审账本目录（`.session/reviews/<本次>/`）。本次用户任务书显式指定落点 `docs/reports/review/2026-11-27-scripts-ownership-regroup/delivery-audit.md`，且该目录不在 `.gitignore` 覆盖面（[.gitignore:28](file:///d:/Seed/retro-skills/.gitignore#L28) 只覆盖 `tmp/`；`.session/` 见 [:12](file:///d:/Seed/retro-skills/.gitignore#L12)）。按「用户 > 规则 > 本席」采纳用户指定落点，本行即采纳依据。
> **落点合规**：[docs-placement](file:///d:/Seed/retro-skills/skills/docs-placement/SKILL.md#L21) 规定 `docs/reports/review/` 装「评审分析数据」、命名 `<YYYY-MM-DD>-<主题>/`；本路径与命名均合规。

---

## 0 术语（中文解释非空）

| 术语 | 中文解释 |
|---|---|
| 落点（landing） | 某条要求被写进 plan 的**具体任务步骤**；「只在风险表里提一句」不算落点。 |
| 假绿（false green） | 检查跑出「通过」，但其实没覆盖到该覆盖的面（例如守卫只测 4 类负例就宣称 L1–L6 已验）。 |
| 收口（close） | 某一批搬迁结束时那组必须全绿的命令；本仓口径 = `npm run check` exit 0 且末行 `check 全部通过`。 |
| 未定义接口 | plan 里被调用、但签名/语义与真实文件不符，或根本没定义的函数、导出、路径。 |
| 占位符 | 步骤里留着「待补 / 类似 Task N / 按某流程」而没有可执行内容的位置。 |
| P0 / P1 / P2 | P0 = 会让实现必错或无法执行或违反硬约束；P1 = 会漏覆盖或产生假绿；P2 = 可改进。 |
| G0.5 | rule-eval 的「同意重跑」分流流程（清 → 重渲染 → 重签答案键 → 重开轮）；破坏性动作，必须留痕。 |
| 五要素 | testcase 单条用例的覆盖 / 前置 / 步骤 / 预期 / 判据五项。 |
| 终态对账 | 以「实现完成后应有的最后一个状态」为准，反查 plan 的步骤集合是否足以到达该状态。 |

---

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A0 | 审计对象与前置件是否齐（PRD / mapping / spec / testcase / plan / gate-record） | 六件均存在且可读 = hit | 过程 | hit | 六件全部读通；testcase 单文件 > 128KB，分段读 | 适用 | [index.md](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/index.md)；[mapping.md](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md)；[spec](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md)；[testcase](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md)；[plan](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md)；[gate-record.md](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md) |
| A1 | 终态对账：spec §7 S4 的终态（目标树 + 全绿 + 守卫通过 + 审计 P0/P1=0）能否由 plan 的步骤集合到达 | 步骤集合覆盖到达终态所需的全部改动 = hit；缺任一必需改动 = miss | 过程 | miss | 终态必需的 4 项里 3 项无落点：`check-all` 的 `rule-questions-gate` import、`rule-audit-lite` 内联 spawn、① 段扩到 `scripts/` | 适用 | spec S4 见 [spec:332](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L332)「S4 完成 \| 目标树 \| 全绿 \| 通过 \| 交付审计 P0/P1 = 0」；缺项见 P0-01 / P0-02 / P0-03 |
| A2 | P0/P1 是否清零 | P0 = 0 且 P1 = 0 = hit | 过程 | miss | 本席判定 **P0 = 5、P1 = 11、P2 = 11**（明细见 C 节） | 适用 | 见 C 节 5 张 P0 卡、11 张 P1 卡、11 张 P2 卡 |
| A3 | 落点抽查 ≥3：plan 引用的锚点行是否真实存在且原文对得上 | 抽查 ≥3 条全部命中 = hit；任一条落空 = miss | 过程 | hit | 抽 6 条全部命中（见「A3 抽查明细」） | 适用 | 见下方 A3 表 |
| A4 | P2 三态是否齐（每条 P2 有 采纳 / 登记 / 驳回 之一 + 理由） | 11 条 P2 全部有三态处置 = hit | 过程 | hit | P2-01~P2-11 逐条给了三态（9 采纳 / 2 登记 / 0 驳回）；无「悬空待定」 | 适用 | C 节 P2 表最右列 |
| A5 | 数字一致：验证矩阵求和、98 对、99 文件、12 条 script、85/46/36 | 各计数复算一致 = hit；差 1 以上 = miss | 过程 | miss | 主计数全一致（98 / 99 / 12 / 85 / 46 / 36），**仅一处差 1**：层级推根文件数 testcase 记 31、本席复算 32 | 部分适用（差异不影响结论） | 见下方 A5 表 |
| A6 | 升级项终裁：本席的越界/权限冲突是否已按优先级处置并写明 | 每项写明采纳依据且不自行处置后果 = hit | 过程 | hit | 唯一升级项 = 写入落点与席卡默认落点冲突，已按「用户 > 规则 > 本席」采纳用户落点（见文首声明）；其余无升级项，未裁决任何他人分歧 | 适用 | 文首「写入授权与优先级」行 |

### A3 抽查明细（≥3，逐条给原文子串）

| # | plan 引用的锚点 | 真实原文 | 判定 |
|---|---|---|---|
| 1 | plan:376「`tools/docgen/builders/agents/policy/definitions/commands.mjs:10` 的 `node scripts/checks/skill-dir.mjs`」 | [commands.mjs:10](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/policy/definitions/commands.mjs#L10)「`verbs: ['npm run check', 'node scripts/check-all.mjs', 'node scripts/doc/doc-name.mjs --check', 'node scripts/checks/skill-dir.mjs'],`」 | hit（但同处 `scripts/doc/doc-name.mjs` 无落点 → 见 P1-04） |
| 2 | plan:432「`check-current-plans.mjs:25` 的 `scripts/checks/check-plan.mjs`」 | [check-current-plans.mjs:25](file:///d:/Seed/retro-skills/scripts/checks/check-current-plans.mjs#L25)「`const CHECK_PLAN = resolve(REPO, 'scripts/checks/check-plan.mjs')`」 | hit |
| 3 | plan:529「⑩ `check-all.mjs:583,588`」 | [check-all.mjs:588](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L588)「`const mpRun = spawnSync(process.execPath, [join(root, 'scripts', 'checks', 'check-machine-paths.mjs')], ...`」 | hit |
| 4 | plan:578「`generator-fingerprint.mjs:8-9`」 | [generator-fingerprint.mjs](file:///d:/Seed/retro-skills/scripts/lib/generator-fingerprint.mjs)（第 8 行 `'scripts/eval/rule-questions.mjs',`） | hit |
| 5 | plan:377「`skills/parliament-ledger/SKILL.md:21`」 | [SKILL.md:21](file:///d:/Seed/retro-skills/skills/parliament-ledger/SKILL.md#L21)「`node scripts/doc/md-table.mjs --json <table.json>`」 | hit |
| 6 | plan:898「Appendix A 98 对」 | plan 第 902–999 行 = 98 条 `{ "from", "to" }`，每行一条；去重目标 98 | hit（平坦计数） |

### A5 数字复算

| 数 | plan / testcase 的断言 | 本席复算 | 取数方式（检索式） | 一致 |
|---|---|---|---|---|
| `scripts/**/*.mjs` 总数 | 99（PRD §0.3-1 / spec §15 注） | 99（根 1 + checks 28 + doc 8 + eval 26 + lib 34 + tools 2） | Glob `scripts/**/*.mjs` 后按一级子目录归并 | ✔ |
| 搬迁对数 | 98（plan:898 / Appendix A） | 98（Appendix A 902–999 行 = 98 条） | Read plan:900-1001 逐行数 | ✔ |
| Appendix A 各批合计 | 7+12+2+2+10+6+26+27+6 | 98 | 同上，按目标前缀分组 | ✔ |
| `package.json` 待改 script | 12 条（PRD §0.3-6 / AC-19） | 12 条（:6,7,8,9,10,11,13,25,28,29,30,31） | Read package.json + 逐条对 plan Task 4/5/8/9 | ✔ |
| `check-all` 内联 spawn | 3 处（mapping §2.2 标 :527 / :558 / :571） | 3 处 | Grep `spawnSync` / Read check-all.mjs:520-580 | ✔ |
| testcase 用例数 | 85 | 85（§6.1 = 85 行；131 − §7 的 46 = 85） | Grep `^\| TC-\d+ \|` 得 131；§7 行数 46 | ✔ |
| 负例+边界 ≥ 正例 | 46 ≥ 36 | 25 + 21 = 46 ≥ 36 | 同上表「正/负」列分类计数 | ✔ |
| 层级推根行数 / 文件数 | testcase §1 #10：40 行 / 31 文件 | **40 行 / 32 文件** | Grep `'\.\.', '\.\.'`，`scripts/**/*.mjs`，content 模式去重 | ✖ 差 1 文件（P2-11） |

---

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | **plan 对 spec 的承接**：F-01–F-16 / AC-01–AC-20 / E-1–E-14 是否都有任务或验证步骤；目标树与批次顺序是否与 spec §4/§6/§7 一致；每批是否都有 `npm run check` 收口与回滚方式 | 每条 F/AC/E 至少一个落点 + 批次顺序一致 + 每批收口齐 = hit | 描述性文档 | miss | F-13 的「① 段扩到 scripts/」无落点（P0-03）；E-1–E-14 里 E-2/E-3/E-4/E-5/E-6 只在测试里覆盖 4 类中的 2 类（P1-08）；AC-18 回滚无步骤（P1-02）；批 3a 无 `npm run check`（P1-01）。批次顺序本身与 spec §7 一致（plan Task 3–5 = 批 1、6–8 = 批 2、9–10 = 批 3） | 适用 | spec 批次见 [spec:329-331](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L329-L331)；plan 批次见 [plan:277-801](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L277-L801) |
| B2 | **plan 对 testcase 的承接**：85 例、AC/E 覆盖、负例+边界是否被验证矩阵覆盖；守卫 L1–L6 / 空扫描 / 跨层 import / 根推导 / 指纹 / 回滚 / 历史边界是否有落点；验证命令口径是否与 testcase 一致 | 关键负例逐类有落点 + 命令口径一致 = hit | 描述性文档 | miss | 守卫负例只落 4 例（缺 E_OWNER / E_GROUP×2 / E_ROOT_FILE / E_NAME / E_DEP_SKILL_TO_SKILL / E_ROOT_DERIVE×2 / E_READ / usage / `--json`）；根推导负例无落点；回滚无步骤；指纹负例（缺文件 / 前后不等）无落点；Appendix B 只给区间不给单例落点 | 适用 | [plan:1003-1018](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1003-L1018)（Appendix B 全表）；testcase 关键负例 [testcase:1093](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L1093)（TC-013 根推导） |
| B3 | **plan 自身质量**：占位符、移动清单完整性、`package.json` 12 条 / `check-all` 4+6+3+558/571、`tools/**` / `skills/**` / `skilldependencies/**` / 测试断言 / `generator-fingerprint` / `matrix-leaves` 落点、风险与回滚可执行性 | 无占位符 + 清单完整 + 每类活引用有落点 = hit | 描述性文档 | miss | 移动清单完整（98 对、目标唯一、覆盖 98/98）✔；12 条 script 全覆盖 ✔；但 `check-all` 4 import 缺 1、3 内联缺 1（P0-01/02）；`skilldependencies` 无落点（P1-03）；`modeling-conventions` 与 `commands.mjs` 的 doc-name verb 无落点（P1-04）；`rules-apply.mjs:8` 无落点（P1-06）；G0.5 流程含占位符（P1-07）；守卫代码块是骨架（P1-08 / P2-03） | 适用 | Appendix A [plan:900-1001](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L900-L1001)；`package.json` 实况 [package.json:6-31](file:///d:/Seed/retro-skills/package.json#L6-L31) |
| B4 | **spec / testcase 绑定五条**（spec-testcase-gate）：文件存在与命名、编写者独立、五要素与负例比例、spec 外链、一起送审（开卷清单含两份） | 五条全成立 = hit | 描述性文档 | hit（第 5 条 na） | 1 文件存在且命名 = spec 去 `.md` 加 `-testcase.md` ✔；2 独立性声明在位 ✔；3 五要素齐 + 46 ≥ 36 + 覆盖总表每行指回 spec 节 ✔；4 spec §10 只写「测什么/为什么」+ 外链 ✔；5 本任务**无** `.session/reviews/<本次>/`，开卷清单尚未生成 → na | 第 5 条 na（无评审会话目录） | 见下方 B4 明细 |
| B5 | **mapping / PRD 一致性**：98 对是否覆盖 `scripts/**/*.mjs` 除 `check-all.mjs`；mapping §2 的活引用点是否都在 plan 有落点 | 逐文件无遗漏、无重复 + 引用点逐条有落点 = hit | 描述性文档 | miss | 逐文件无遗漏 ✔（98 = 99 − `check-all.mjs`）；但 mapping §2.3/§2.5/§2.6 有 3 处引用点在 plan 无落点（P0-01/02、P1-03/04/05/06） | 适用 | [mapping.md:179-287](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L179-L287)（§2 全表） |
| B6 | **按批可执行性**：批 1 / 批 2 / 批 3 各自能否按 plan 的步骤走完并收口（不靠实现者临场发挥） | 每批步骤自洽、收口可达 = hit | 描述性文档 | miss | 批 1：搬后 14 处生产脚本的 `'..','..'` 未改 → 收口必红或假绿（P0-04）；批 2：`check-all` import / 内联 spawn 断 → `npm run check` 加载失败（P0-01/02）；批 3：守卫 `listSkillDirs(root)` 签名错 + 夹具缺 `skills/` → 无法转绿（P0-05），且守卫测试只 4 例（P1-08） | 适用 | plan Task 3–10 步骤区 [plan:277-801](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L277-L801) |

### B4 明细（spec-testcase-gate 五条）

| # | 判据 | 结果 | 证据 |
|---|---|---|---|
| 1 | 文件存在 + 命名 = spec 去 `.md` 加 `-testcase.md` | ✔ | spec 名 `…-design.md`；testcase 名 `…-design-testcase.md`（同目录） |
| 2 | 编写者独立（≠ spec 作者 ≠ 施工者；文件头写编写者 + 独立性声明） | ✔ | [testcase:5-6](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L5-L6)「**编写者**：`senior-sdet`…**独立性声明**：**未参与 spec 编写、未参与实现、在独立上下文编写**」 |
| 3 | 五要素齐 + 负例/边界 ≥ 正例 + 覆盖总表指回 spec 节或 R 编号 | ✔ | [testcase:1071](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L1071)「### 6.1 用例总表（85 行，与 §5 正文一一对应）」；[testcase:1210](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L1210)「计入最终验收 **84** 例（85 − TC-028）；负 + 边界 = **46** ≥ 正 **36**」 |
| 4 | spec 外链（测试节只写「测什么/为什么」+ 「测试用例文件：<路径>」，不内联用例） | ✔ | [spec:424](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L424)「**测试用例文件**：`docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md`」 |
| 5 | 一起送审（开卷清单含两份） | na | 本任务尚无 `.session/reviews/2026-11-27-scripts-ownership-regroup/`（Glob 无命中），无法核对开卷清单；不适用而非不合格 |

---

## C 节 发现明细

### P0（5 条：会让实现必错 / 无法执行 / 违反硬约束）

| # | 级别 | 发现 | 证据（path:line + 原文子串） | 修法建议 |
|---|---|---|---|---|
| P0-01 | P0 | `check-all.mjs:14` 的 import `'./checks/rule-questions-gate.mjs'` **无任何任务落点**。Task 4 Step 3 只改 3 个 import（skill-dir / test-skip-allowlist / scan），Task 7 只改 ⑩/⑪/exec-submissions；批 2 把该文件搬到 `rule-eval/checks/` 后，`check-all.mjs` 顶层 import 立刻 404，`npm run check` 连加载都失败 → 批 2 收口不可能通过 | [check-all.mjs:14](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L14)「`import { judgeRuleQuestionsGate } from './checks/rule-questions-gate.mjs'`」；[mapping.md:205](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L205) 要求改；plan 落点缺失见 [plan:350-360](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L350-L360) 与 [plan:527-531](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L527-L531)（均无此项） | 在 Task 7 Step 3 增一条：`import … from './rule-eval/checks/rule-questions-gate.mjs'`；并在 Task 4 Step 3 的「4 个 import」表述里明确本条留到批 2（与规则文件移动同批） |
| P0-02 | P0 | `check-all.mjs:571` 的 ⑨ 段内联 spawn 仍指 `scripts/eval/rule-audit-lite.mjs`，**无落点**。Task 8 只改 ⑪（`:610`）与 `generator-fingerprint`。批 2 把 `scripts/eval` 搬走后，`spawnSync` 找不到文件 → `status=null` → `failed=true` → `npm run check` 红 | [check-all.mjs:571](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L571)「`const auditRun = spawnSync(process.execPath, [join(root, 'scripts', 'eval', 'rule-audit-lite.mjs')], { cwd: root, encoding: 'utf8' })`」；[mapping.md:211](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L211) 列了 571；plan [Task 8 Step 4](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L574-L578) 只写 ⑪ 与指纹 | Task 8 Step 4 增一条：`check-all.mjs:571` 的 `'scripts','eval','rule-audit-lite.mjs'` → `'scripts','rule-eval','eval','rule-audit-lite.mjs'` |
| P0-03 | P0 | spec 的「① 段语法检查从只遍历 `skills/` 扩为 `skills/` + `scripts/`（排除 `*.test.mjs`）」**整条无落点**：plan 全文没有该步骤，只在风险表出现一句「① 段扩到 scripts 暴露存量语法错」。这同时废掉 F-13、AC-12、假设 A-11、决策 D-2 与 testcase TC-031/TC-032/TC-047 | [spec:274](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L274)「① 语法检查 \| 从只遍历 `skills/` 扩为 `skills/` + `scripts/`，仍排除 `*.test.mjs`」；[spec:398](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L398)（AC-12）；plan 唯一提及 [plan:890](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L890)「① 段扩到 scripts 暴露存量语法错 \| Task 3 收口前先跑 `node --check` 全量」（风险表，不是步骤）；现状 [check-all.mjs:49](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L49)「`const skillsDir = join(root, 'skills')`」 | 新增 step（建议放 Task 4 Step 3 内或独立 Task 4.5）：① 段收集目录改为 `[skillsDir, scriptsDir]` 各跑一次 `walkFiles`，仍 `include: /^(?!.*\.test\.mjs$).*\.mjs$/`；`skills/` 缺失保留原失败语义，`scripts/` 缺失不新增失败；验收加语法探针两步（写 `scripts/common/lib/zz-syntax-probe.mjs` → 红；删 → 绿），对齐 testcase TC-032 |
| P0-04 | P0 | **层级推根改造的落点严重不足**。仓库现存 40 行 `'..','..'` 推根、涉及 32 个文件；plan 只点名 5 个（`paths.mjs` / `format-spec.mjs` / `search.mjs` / `handoff.test.mjs` / `check-migration-contract.test.mjs`），其余 20+ 个生产脚本搬深一层后 `REPO` 会指向 `scripts/`（例如 `check-model-prose` 会去 `scripts/tools/docgen/models` 找模型）→ 批 1 收口必红；即便个别脚本「扫到 0 个文件仍打印 ok」，那也是假绿。Task 11 Step 4 的最终 rg 只能事后抓，不构成批次内的改造步骤 | 现状示例：[check-model-prose.mjs:9](file:///d:/Seed/retro-skills/scripts/checks/check-model-prose.mjs#L9)「`export const REPO = resolve(HERE, '..', '..')`」；[check-skill-criteria.mjs:9](file:///d:/Seed/retro-skills/scripts/checks/check-skill-criteria.mjs#L9)「`const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')`」；[check-before-after.mjs:9](file:///d:/Seed/retro-skills/scripts/checks/check-before-after.mjs#L9)、[scope-sweep.mjs:14](file:///d:/Seed/retro-skills/scripts/checks/scope-sweep.mjs#L14)、[check-current-plans.mjs:24](file:///d:/Seed/retro-skills/scripts/checks/check-current-plans.mjs#L24)、[check-exec-submissions.mjs:15](file:///d:/Seed/retro-skills/scripts/checks/check-exec-submissions.mjs#L15)、[check-machine-paths.mjs:41](file:///d:/Seed/retro-skills/scripts/checks/check-machine-paths.mjs#L41)、[check-markdown-generation.mjs:9](file:///d:/Seed/retro-skills/scripts/checks/check-markdown-generation.mjs#L9)、[doc-name.mjs:26](file:///d:/Seed/retro-skills/scripts/doc/doc-name.mjs#L26)、[doc-rename.mjs:16](file:///d:/Seed/retro-skills/scripts/doc/doc-rename.mjs#L16)、[rule-audit-lite.mjs:14](file:///d:/Seed/retro-skills/scripts/eval/rule-audit-lite.mjs#L14)、[rule-run.mjs:22](file:///d:/Seed/retro-skills/scripts/eval/rule-run.mjs#L22)；plan 的落点只有 [plan:297-302](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L297-L302)（common/lib 5 个，实际均无该模式）与 [plan:483-484](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L483-L484) | 在 Task 3 / 4 / 5 / 6 / 7 / 8 / 9 各加一条「本批搬动文件的根推导改造」，并把文件清单按批写全（本席 C 节末尾给了完整清单）；每批收口前加一条 `rg` 口径（见 P1-10 修正后的检索式） |
| P0-05 | P0 | 守卫的 `OWNERS = new Set(['common', ...listSkillDirs(root)])` **与实际函数签名不符**：`listSkillDirs(parent)` 的 `parent` 是「装技能目录的父目录」，`check-all` 传的是 `skillsRoot`。传 `root` 会返回空集 → 任何 `scripts/<skill>/` 都被判 `E_OWNER` → 批 3 守卫无法转绿（AC-15 不可达）。Task 10 Step 1 的「干净仓」夹具也**没有建 `skills/`**，按 testcase 的夹具约定 `skills/` 必须真实存在 | [plan:760](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L760)「`OWNERS = new Set(['common', ...listSkillDirs(root)])`」；真实签名 [skill-dir.mjs:44](file:///d:/Seed/retro-skills/scripts/checks/skill-dir.mjs#L44)「`export function listSkillDirs(parent) {`」；真实调用 [check-all.mjs:355](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L355)「`skillDirs = listSkillDirs(skillsRoot)`」；夹具缺口 [plan:687-697](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L687-L697)（只写 `package.json` / `check-all.mjs` / `scan.mjs`）；testcase 约定 [testcase:118](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L118)「`skills/` 必须真实存在，因为 `OWNERS = common + listSkillDirs(root)`」 | ① Task 10 Step 2 改为 `listSkillDirs(join(root, 'skills'))`，并在实现里对 `skills/` 缺失给出明确失败语义（抛错或 `E_OWNER` 全判，二者选一并写进 spec 回写）；② Task 10 Step 1 每个夹具 `mk` 先建 `skills/<真实技能名>/SKILL.md`（对齐 testcase §A.1 的 `mk()`）；③ 同步回写 spec §6.2 的 `listSkillDirs(root)` 表述（同一处错误在 spec:243/258 也有） |

### P1（11 条：会漏覆盖或产生假绿）

| # | 级别 | 发现 | 证据 | 修法建议 |
|---|---|---|---|---|
| P1-01 | P1 | **批 3a（Task 9）没有 `npm run check` 收口**，直接违反 Global Constraints「每批结束必须 `npm run check` exit 0」；spec §7.2 S2→S3 与 PRD §10.2 都把 `npm run check` 列为批 3 判据 | [plan:21](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L21)「每批结束必须 `npm run check` exit 0、末行 `check 全部通过`；否则不进入下一批」；Task 9 Step 4 只有 `node --test …; npm run doc:name` [plan:641-644](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L641-L644)；spec 判据 [spec:340](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L340) | Task 9 Step 4 增 `npm run check`（批 3 还需 `agents:check` / `agents:baseline:check`，见 P2-10） |
| P1-02 | P1 | **批次 commit 粒度与回滚验证无落点且与 spec/testcase 冲突**：spec 要求「每批一个独立 commit」，plan 实际产生 6 个 commit（Task 3/4/5/6/7/8/9/10 各一）；AC-18 的「`git revert <batch-commit>` 后 `npm run check` 仍绿」在 plan 里只出现在风险表，没有步骤；testcase TC-047/TC-048 假定「`git log --oneline -3` 只有 3 个 commit」且「批 1 时守卫已存在」——而 plan 的守卫在批 3 才创建 | [spec:345](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L345)「每批一个独立 commit；回滚用 `git revert <batch-commit>`」；[testcase:673](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L673)（TC-047 预期「批 1 全在 common/**…」）、[testcase:682](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L682)「`git checkout <batch1>`…」；plan 的 8 个 commit 见各 Task 末 Step；风险表 [plan:892](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L892) | 二选一并写死：① 把批 1/2/3 各压缩成 1 个 commit（推荐，与 spec/testcase 对齐），回滚步骤写成「在当前 HEAD 上 `git revert <batch-commit>`，不得在后续批次之上 revert 早期批次」；② 或回写 spec §7.3 与 testcase TC-047/TC-048 承认「一批多 commit」 |
| P1-03 | P1 | `skilldependencies/validate.test.mjs:8` 的 import **无落点**（mapping §2.6 明确要求）。且它落在 Task 11 Step 3 的 `--glob '!**/*.test.mjs'` 排除面之外，只会在 ② 段全量测试时炸 | [mapping.md:275](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L275)「`skilldependencies/validate.test.mjs:8` \| `import ... '../scripts/checks/skill-dir.mjs'` \| `../scripts/common/checks/skill-dir.mjs`」；plan Task 4 Step 6 只列 tools 与 parliament-ledger [plan:372-377](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L372-L377)；排除面见 [plan:838](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L838) | Task 4 Step 6 增一条（import + `:39` 注释两处，对齐 mapping §2.6） |
| P1-04 | P1 | 两处活引用**无落点**：① `skills/modeling-conventions/SKILL.md:27` 与 `references/modeling.md:15` 的 `node scripts/checks/check-model-prose.mjs`；② `tools/.../commands.mjs:10` 的 `node scripts/doc/doc-name.mjs --check`（Task 4 Step 6 只改同一行的 skill-dir 半边，Task 9 完全不提 commands.mjs） | [SKILL.md:27](file:///d:/Seed/retro-skills/skills/modeling-conventions/SKILL.md#L27)「本仓跑 `node scripts/checks/check-model-prose.mjs` → `check-model-prose ok` 且 exit 0」；[commands.mjs:10](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/policy/definitions/commands.mjs#L10)「`... 'node scripts/doc/doc-name.mjs --check', 'node scripts/checks/skill-dir.mjs'`」；mapping 要求见 [mapping.md:264-266](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L264-L266)、[mapping.md:251](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L251) | Task 4 Step 6 补 modeling-conventions 两处；Task 9 增一条改 `commands.mjs:10` 的 doc-name verb（并跑 `check-command-layer`） |
| P1-05 | P1 | `check-markdown-generation.mjs` 的豁免表只改自身路径，**「rule-eval 相关路径留到批 2」是悬空承诺**——批 2 的 Task 6/7/8 都没接手；漏改会留下 `scripts/eval/rule-report.mjs` 一类的旧路径豁免行 | [plan:370](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L370)「rule-eval 相关路径留到批 2」；Task 8 Step 5 清单无此项 [plan:579-584](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L579-L584)；mapping 要求改 `:26,36-39,45,48-49` 全表 [mapping.md:228](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L228)；现状样例 [check-markdown-generation.mjs:48](file:///d:/Seed/retro-skills/scripts/checks/check-markdown-generation.mjs#L48)（豁免行 `file: 'scripts/eval/rule-report.mjs'`） | Task 8 Step 5 增一条：「`check-markdown-generation.mjs` 豁免表里所有 `scripts/eval/**` / `scripts/lib/**` 行改为新路径，并逐行复核行号级豁免」 |
| P1-06 | P1 | `scripts/eval/rules-apply.mjs:8` 的命令串 `run(['scripts/eval/rule-questions.mjs', ...])` **无落点**；且 Task 8 Step 5 的命令串清单把 5 个文件写成 `scripts/rule-eval/lib/*`（它们实际在 `rule-eval/eval/`），路径前缀错 | [mapping.md:235](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L235)「`scripts/eval/rules-apply.mjs:8` \| `run(['scripts/eval/rule-questions.mjs', ...])` \| 换成新路径」；plan [plan:583](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L583)「`scripts/rule-eval/lib/rule-eval-state.mjs`、`rule-cross.mjs`、`rule-exec.mjs`、`rule-eval-status.mjs`、`rule-questions.mjs`、`wrap-answer.mjs` 的命令串同步」 | Task 8 Step 5 补 `rules-apply.mjs:8`；把清单按真实归属拆成两行（`rule-eval/lib/rule-eval-state.mjs` 与 `rule-eval/eval/{rule-cross,rule-exec,rule-eval-status,rule-questions,wrap-answer}.mjs`） |
| P1-07 | P1 | G0.5 处置流程含**未给命令的步骤**：`# 重签答案键（按 rule-eval 流程）`。这是破坏性流程（清数据 → 重渲染 → 重签 → `--reopen`）里唯一无法复算的一步；重签没做，`--reopen` 预检必 exit 2 | [plan:592-596](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L592-L596)（`# 重签答案键（按 rule-eval 流程）`）；G0.5 原文 [SKILL.md:60](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L60)「先 `rule-clean --if-rule-changed --yes` → `rules:apply` 重渲染 → 重签答案键 → `--reopen`」；重签判据 [SKILL.md:64](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L64)「`keySignature.signer` 不能是 `author`；`validity` 四项…齐」 | 把该行写成可核动作：改哪些文件（`questions.json` 的 `keySignature`）、谁签、签完跑 `node scripts/rule-eval/eval/rule-questions.mjs check --rule evidence-before-conclusion` 必须 exit 0，再 `--reopen`；并把这条写进 gate-record ③ 行证据 |
| P1-08 | P1 | **守卫的判别力只验了 4 例**（干净仓 / legacy / common→skill / empty），spec §6.2 验收与 AC-16 要求「旧目录 / 跨 skill import / common→skill / 深层推根 / 空扫描面」五类；plan 缺 `E_OWNER`、`E_GROUP`（common 与 skill 两侧）、`E_ROOT_FILE`、`E_NAME`、`E_DEP_SKILL_TO_SKILL`、`E_ROOT_DERIVE`（两种起点）、`E_READ`、usage exit 2、`--json` 契约、`databack`/`dyn`/`realskill` 正例。实现要点也没提 `E_READ`（fail-closed）与 usage/exit 2 分支 → 守卫最容易假绿的地方恰好没测 | plan 测试只有 4 个 `test(...)`：[plan:687-733](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L687-L733)；spec 检查项表 [spec:242-247](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L242-L247)；失败面 [spec:262-264](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L262-L264)；testcase 对应用例 TC-005–TC-021，落点 Task 10 Step 1 的测试清单扩到 testcase TC-005–TC-021 的 19 例（可分组，但每个 `E_*` 至少 1 例 + 3 个正例 + usage + `--json`）；Task 10 Step 2 实现要点补齐 `E_READ` / usage / L2 / L4 四条分支 | 已由 Task 10 Step 1 测试清单覆盖（R2 修复） |
| P1-09 | P1 | **测试侧根推导无落点**：8 个 `.test.mjs` 含 `'..','..'`，plan 只处理 2 个（`check-migration-contract.test.mjs`、`handoff.test.mjs`），其余 6 个搬深一层后断言会指向错目录（例如 `rule-exec.test.mjs` 用 `join(HERE,'..','..','tools',...)` 取真实数据） | [check-plan.test.mjs:18](file:///d:/Seed/retro-skills/scripts/checks/check-plan.test.mjs#L18)、[rule-questions.test.mjs:14](file:///d:/Seed/retro-skills/scripts/eval/rule-questions.test.mjs#L14)、[rule-cross-ingest.test.mjs:12](file:///d:/Seed/retro-skills/scripts/eval/rule-cross-ingest.test.mjs#L12)、[check-observable.test.mjs:19](file:///d:/Seed/retro-skills/scripts/checks/check-observable.test.mjs#L19)、[check-skill-criteria.test.mjs:11](file:///d:/Seed/retro-skills/scripts/checks/check-skill-criteria.test.mjs#L11)、[rule-exec.test.mjs:145](file:///d:/Seed/retro-skills/scripts/eval/rule-exec.test.mjs#L145)「`copyFileSync(join(HERE, '..', '..', 'tools', ...))`」 | 在对应批次各加一条「本批搬动的 `.test.mjs` 根推导改 `repo-root`」，或明确写成「同步加一层」（mapping §2.3 末行给了这两选项，plan 未选） |
| P1-10 | P1 | **AC-17 的检索口径会把 `check-all.mjs` 误抓**：plan Task 6 Step 2 与 Task 11 Step 4 用的检索式是「`resolve(HERE, '..')` 分支」或「`resolve(dirname(fileURLToPath(import.meta.url))` 分支」，并要求「除 repo-root.mjs 外 0 命中」，但 `check-all.mjs:37` 正是 `resolve(dirname(fileURLToPath(import.meta.url)), '..')`（根层入口自身定位，合法保留）→ 期望**在任何实现下都不可达** | [plan:483](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L483)、[plan:843](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L843)（期望「除 `scripts/common/lib/repo-root.mjs` 外 0 命中」）；现状 [check-all.mjs:37](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L37)「`const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')`」 | 检索式改成「至少两个 `'..'`」或显式排除 `scripts/check-all.mjs`：`rg -n "resolve\((HERE\|dirname\(fileURLToPath\(import\.meta\.url\)\)), '\.\.', '\.\.'" scripts --glob '!**/*.test.mjs'`；并同步回写 spec AC-17 的期望（它现在同样不可达） |
| P1-11 | P1 | 指纹 / 生成物 / 历史边界的**判据无落地验证**：plan 只跑「exit 0」与「不含缺文件」，没有 TC-052（缺输入文件必须抛 `生成器指纹缺文件`）、TC-053（迁移前后指纹必须不等，防掩盖）、TC-059（生成物 diff 只许路径字符串）、TC-055/TC-079/TC-080（`deviations.json` sha 不变、`docs/**` 允许命中、`docs` 不得被改） | plan Task 8 Step 6 / Task 11 Step 2 判据见 [plan:586-598](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L586-L598)、[plan:813-834](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L813-L834)；spec 对应项 [spec:364-365](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L364-L365)；历史件样例 [deviations.json:7](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json#L7) | Task 8 增 TC-052/TC-053 两步；Task 11 增 TC-059（`git diff -U0` 只看路径字符串）+ TC-055/079/080（历史件 sha 不变、`docs/**` 命中 > 0 属正常、`git diff --name-only -- docs` 为空） |

### P2（11 条：可改进）

| # | 级别 | 发现 | 证据 | 修法建议 | 三态处置 |
|---|---|---|---|---|---|
| P2-01 | P2 | Task 4 的 `Produces` 漏 4 个测试文件（`check-skill-dir-single-source.test` / `check-model-prose.test` / `check-skill-criteria.test` / `check-markdown-generation.test`），与同任务 `Move: 12 个文件` 不一致 | [plan:333](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L333) | 按 Appendix A 的 12 对逐条列出 | 采纳（写作修复） |
| P2-02 | P2 | Task 4 Step 3 同一句里写「新增 `runCheck('scripts-layout', …)` 先**不加**」——自相矛盾，读者不知道到底加不加 | [plan:359](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L359) | 改为「本步不加；批 3 的 Task 10 Step 4 加」 | 采纳 |
| P2-03 | P2 | Task 10 Step 2 的守卫仍是骨架，注释里留着 `// ...walk、violations、L1-L6、text/json 输出、exit 0/1/2` | [plan:744-756](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L744-L756) | spec §6.2 已给全契约，可保留骨架但把 6 条判据写成伪代码要点（含每条 `E_*` 触发条件） | 登记（spec 契约可兜，但需与 P1-08 同批补） |
| P2-04 | P2 | Task 3 Step 3 是条件式指令（「若含…改为…；若本地变量叫 `ROOT`…」），且本席复算显示 common/lib 的 5 个文件**都没有**该模式 → 该 step 实际空转 | [plan:297-302](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L297-L302)；Grep `'\.\.', '\.\.'` 于 `scripts/lib` 只命中 `format-spec.mjs:9` / `paths.mjs:8`（均属私有库，批 2） | 把该 step 改成「本批无根推导需改；验证式 = Grep … 0 命中」，或直接把 P0-04 的清单挪进来 | 采纳 |
| P2-05 | P2 | 风险表 R-6 行引用「Task 3 收口前先跑 `node --check` 全量」，但 Task 3 没有这一步 | [plan:890](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L890) | 与 P0-03 的 ① 段改造合并：① 段本身就是全量 `node --check`，不必单列 | 采纳（并入 P0-03） |
| P2-06 | P2 | Appendix B 的 task↔TC 映射过粗（如 Task 11 一格横跨 TC-030–TC-048 与 TC-075–TC-085），无法证明 85 例都有落点；testcase 侧也因此留了多处「待 plan Task N」 | [plan:1003-1018](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1003-L1018)；testcase 样例 [testcase:228](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L228)「（待 plan Task N）」 | 把 Appendix B 换成 85 行逐例表（TC-ID → Task/Step）；这是 B2 复核的抓手 | 采纳 |
| P2-07 | P2 | AC-01（mapping ↔ 磁盘逐文件对账）没有专门步骤；Task 2 Step 3/4 只校验「98 条 + 目标唯一 + 旧路径存在」，不校验「磁盘上每个 `.mjs` 都被覆盖」 | [plan:261-269](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L261-L269)；spec AC-01 [spec:387](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L387) | Task 2 增一条：`Glob scripts/**/*.mjs` 结果集 − `{check-all.mjs}` 与 Appendix A 的 `from` 集双向 diff 为空 | 采纳 |
| P2-08 | P2 | AC-20（spec/testcase 绑定五条人工核）在 Task 12 只写「核对 §9 的 AC/TC 覆盖」，没有五条判据的勾选口径 | [plan:864-869](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L864-L869) | Task 12 Step 1 增「按 `spec-testcase-gate` 五条逐条勾选并留证据」 | 采纳 |
| P2-09 | P2 | 多个 Task 的提交命令用 `git add -A scripts tools skills package.json`（Task 3/4/5）与 `git add -A`（Task 11），范围过宽，与「每批只含本批文件」（testcase TC-047）张力 | [plan:317](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L317)、[plan:392](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L392)、[plan:853](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L853) | 改成逐批显式路径清单；Task 11 的 `git add -A` 改成本任务实际触碰的路径 | 采纳 |
| P2-10 | P2 | 批 3 未跑 `agents:check` / `agents:baseline:check`（PRD F-16.2 要求批 3 额外跑）；Task 10 Step 4 只跑 `npm run check` | [index.md:408](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/index.md#L408)「批 3 额外 `npm run agents:check`、`npm run agents:baseline:check` exit 0」；[plan:779-780](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L779-L780) | Task 10 Step 4 补这两条 | 采纳 |
| P2-11 | P2 | 数字对账差 1：testcase §1 #10 记「40 行 / 31 文件」，本席复算为 40 行 / 32 文件（同一检索式 `'\.\.', '\.\.'`、范围 `scripts/**/*.mjs`） | [testcase:42](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L42)「同类层级推根共 **40 行 / 31 文件**」 | testcase 复跑者按去重口径复核一次；本席结论不受影响（用的是「40 行、32 文件，清单见 P0-04」） | 登记（不影响判定，交由 testcase 复跑者订正） |

### P0-04 附：层级推根改造清单（本席复算，供 plan 落任务）

| 批次 | 文件（`scripts/…:line`） | 形态 |
|---|---|---|
| 批 1（common / dev-workflow / agent-modeling） | `checks/check-model-prose.mjs:9`、`checks/check-skill-criteria.mjs:9`、`checks/check-markdown-generation.mjs:9`、`checks/check-current-plans.mjs:24`、`checks/scope-sweep.mjs:14`、`checks/check-before-after.mjs:9`、`checks/check-machine-paths.mjs:41`、`checks/check-exec-submissions.mjs:15`、`checks/check-plan.test.mjs:18`、`checks/check-observable.test.mjs:19`、`checks/check-skill-criteria.test.mjs:11` | `resolve(HERE,'..','..')` 或 `resolve(dirname(fileURLToPath(import.meta.url)),'..','..')` |
| 批 2（rule-eval） | `eval/rule-run.mjs:22`、`eval/rule-report.mjs:34`、`eval/rule-exec.mjs:33`、`eval/rule-clean.mjs:21`、`eval/rule-cross.mjs:24`、`eval/rule-eval-session.mjs:12`、`eval/rule-eval-status.mjs:15`、`eval/rule-baseline.mjs:12`、`eval/rule-questions.mjs:18`、`eval/wrap-answer.mjs:23`、`eval/rule-audit-lite.mjs:14`、`lib/paths.mjs:8`、`lib/format-spec.mjs:9`、`lib/handoff.test.mjs:13`、`eval/rule-exec.test.mjs:145,159,231,1544,3172,3420`、`eval/rule-questions.test.mjs:14,234`、`eval/rule-cross-ingest.test.mjs:12` | 同上；测试侧多为「取真实数据目录」而非求根，可改 `repo-root` 或按层数改 |
| 批 3（docs-placement） | `doc/doc-name.mjs:26`、`doc/doc-rename.mjs:16` | 同上；spec §6.1 例外条款只说「可用 HERE」，**未豁免 `HERE/../..` 推根** |
| 已在 plan 有落点 | `lib/paths.mjs`、`lib/format-spec.mjs`、`tools/search.mjs`（→`common/tools`）、`lib/handoff.test.mjs`、`checks/check-migration-contract.test.mjs` | plan:480-481、plan:369 |

> 数据说明（不含主观描述）：`resolve(HERE,'..','..')` 的三种形态按 spec §6.2 L6 与 AC-17 都属「层级推根」，搬深一层的批次（批 1/2/3 全部）都会失效；`rule-run.mjs:32` 与 `rule-exec.mjs:56` 的 7 层回溯属「数据目录回溯」，按 spec:375 **不判违规**，本表已排除。

---

## D 节 结论

**不通过（打回）**：P0 = 5、P1 = 11、P2 = 11。

- 结论类型：**不通过（打回清单见下）**。理由：A1 终态对账 miss —— 到达 spec §7 S4 终态所必需的 4 项改动里有 3 项（`check-all` import、`check-all` 内联 spawn、① 段扩展）在 plan 里没有落点；另有 2 项 P0 会让批次收口直接失败（根推导只改 5/32 文件、守卫 `listSkillDirs(root)` 签名错）。
- 未选「有条件通过」：P0 全在批 1/2/3 的必经路径上，不是「候选 + 触发信号」形态，给不出可观测的触发条件。
- P2 三态：11 条中 9 条采纳（随打回一并修）、2 条登记（P2-03 由 spec §6.2 契约兜、P2-11 交 testcase 复跑者订正）；无驳回项。
- 本席未裁决任何他人分歧（spec 与 testcase 在「① 段归哪批」「commit 粒度」上的分歧，只登记为 P0-03 / P1-02，交议长与用户裁）。

## 打回清单（主 agent 修 plan 后复审）

| # | 必修项 | 对应发现 | 复审判据 |
|---|---|---|---|
| 1 | 补 `check-all.mjs:14` 的 import 迁移步骤 | P0-01 | Task 7 Step 3 出现 `./rule-eval/checks/rule-questions-gate.mjs` |
| 2 | 补 `check-all.mjs:571` 内联 spawn 迁移步骤 | P0-02 | Task 8 Step 4 出现 `rule-audit-lite.mjs` |
| 3 | 新增「① 段扩到 `skills/` + `scripts/`」步骤 + 语法探针验收 | P0-03 | plan 出现 ① 段改动与 TC-032 式探针步骤 |
| 4 | 按批列出并改造 32 个文件的层级推根（用 C 节 P0-04 附表） | P0-04 | 每批都有根推导改造步骤，且每批收口带 `rg` 验证 |
| 5 | 守卫 `OWNERS` 改 `listSkillDirs(join(root,'skills'))`，夹具补 `skills/<skill>/SKILL.md` | P0-05 | plan:760 与 Task 10 Step 1 `mk` 已改 |
| 6 | 批 3a 补 `npm run check`（并补 `agents:check` / `agents:baseline:check`） | P1-01、P2-10 | Task 9 Step 4 含 3 条门禁 |
| 7 | 定死 commit 粒度（推荐 1 批 1 commit）与回滚步骤 | P1-02 | plan 与 spec:345 / testcase TC-047/048 口径一致 |
| 8 | 补 `skilldependencies/validate.test.mjs` 两处 | P1-03 | Task 4 Step 6 增行 |
| 9 | 补 modeling-conventions 两处 + `commands.mjs:10` doc-name verb | P1-04 | Task 4 Step 6 / Task 9 增行 |
| 10 | 批 2 接手 `check-markdown-generation` 豁免表 rule-eval 行 | P1-05 | Task 8 Step 5 增行 |
| 11 | 补 `rules-apply.mjs:8`，并修正 Task 8 Step 5 的路径前缀 | P1-06 | Task 8 Step 5 清单按真实归属拆两行 |
| 12 | G0.5「重签答案键」写成可核动作 | P1-07 | plan:592-596 无占位符，且给出复算命令 |
| 13 | 守卫测试扩到 TC-005–TC-021 的 `E_*` 全集 + usage + `--json` | P1-08 | Task 10 Step 1 每个 `E_*` 至少 1 例 |
| 14 | 补 6 个测试文件的根推导改造步骤 | P1-09 | 对应批次新增步骤 |
| 15 | 修正 AC-17 检索式（排除 `check-all.mjs` 或改「≥2 个 `..`」） | P1-10 | plan 的 rg 期望在真实树上可达 |
| 16 | 补指纹负例 / 生成物 diff / 历史边界的验证步骤 | P1-11 | Task 8 / Task 11 增 TC-052/053/055/059/079/080 判据 |
| 17 | Appendix B 换成 85 行逐例表（TC → Task/Step） | P2-06 | 每例都有落点，可复核 B2 |
| 18 | 提交范围改显式路径；Task 2 增磁盘↔mapping 双向 diff | P2-07、P2-09 | 提交命令无 `-A` 兜底 |

> 复审口径：本席下一轮只看上表 18 项是否落地 + P0/P1 是否清零；P2 只需有处置结论。

---

# 第 2 轮复审（2026-11-27）

> **本节为追加**：上文第 1 轮记录原样保留，不覆盖、不改判。本节只记本轮结论。
>
> **复审对象**：修订后的 `docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md`（1462 行）、`docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md`（回写 AC-17 检索式与 `listSkillDirs(join(root,'skills'))` 两处）、testcase（未改）。
> **适用范围**：仓库 `retro-skills` 工作区，`2026-11-27` 时点；只核文档与其所指现存文件，不核实现结果。
> **回答目标**：第 1 轮 18 项打回清单是否逐项落地；落地后是否仍有 P0/P1；本轮能否判「通过」。
> **取数说明**：同第 1 轮 —— 本席只有 Read / Grep / Glob，**未执行任何命令**；证据一律为 `path:line` + 原文子串或检索式命中行，可由复跑者原样复算。
> **独立性声明**：本席未参与 plan / spec / testcase 的修订，本轮只读 + 只写本报告。

## R2-A 打回清单 18 项逐条结论

| # | 打回项 | 结论 | 证据（含原文子串） | 说明 |
|---|---|---|---|---|
| 1 | `check-all.mjs:14` 的 `rule-questions-gate` import 迁移（应在 Task 7 Step 3） | **落地** | [plan:621](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L621)「**顶层 import：`import { judgeRuleQuestionsGate } from './rule-eval/checks/rule-questions-gate.mjs'`（原 `./checks/...`）**」 | 与原行 [check-all.mjs:14](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L14) 一一对应 |
| 2 | `check-all.mjs:571` 的 `rule-audit-lite` 内联 spawn 迁移（应在 Task 8 Step 4） | **落地** | [plan:681](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L681)「**`check-all.mjs:571` 的 `['scripts','eval','rule-audit-lite.mjs']` → `['scripts','rule-eval','eval','rule-audit-lite.mjs']`**」 | 与 mapping §2.2 的 571 行要求一致 |
| 3 | ① 段扩到 `skills/` + `scripts/` + 语法探针（Task 4 Step 3 / Task 11） | **部分** | ① 段代码已落地 [plan:418-429](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L418-L429)「① 段：把「只遍历 `skills/`」改为遍历 `[skillsDir, join(root, 'scripts')]`」；**探针只在风险表** [plan:1097](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1097)「Task 4 Step 3 的 ① 段改造 + 语法探针」 | 全 plan 检索 `探针\|zz-syntax\|probe` 仅此 1 行命中，Task 4/11 都无探针步骤 → 计入 R2-P1-01 |
| 4 | 层级推根按批列全 32 文件（Task 4/5/6/7/8/9 的 `tmp/refactor-root.mjs` + `rg`） | **部分** | 六批齐备：[plan:455](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L455)（批 1b）、[plan:522](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L522)、[plan:575](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L575)、[plan:629](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L629)、[plan:712](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L712)、[plan:784](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L784) | 文件清单已齐，但工具与检索口径覆盖不到其中多数形态 → 计入 R2-P1-02、R2-P1-03 |
| 5 | 守卫 `OWNERS` 改 `listSkillDirs(join(root,'skills'))`，夹具补 `skills/<skill>/SKILL.md` | **落地** | [plan:933](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L933)「`OWNERS = new Set(['common', ...listSkillDirs(join(root, 'skills'))])`；`skills/` 缺失时按空集处理」；夹具 [plan:837](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L837)「const mkSkill = (root, name) => write(root, 'skills/<name>/SKILL.md')」并在两处用例调用；spec 已同源回写 [spec:258](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L258)「该函数参数是「装技能目录的父目录」，不是仓库根」 | 与真实签名 [skill-dir.mjs:44](file:///d:/Seed/retro-skills/scripts/checks/skill-dir.mjs#L44) 一致 |
| 6 | 批 3a 补 `npm run check` + `agents:check` / `agents:baseline:check` | **落地** | [plan:795-798](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L795-L798)「Run: `npm run check; npm run agents:check; npm run agents:baseline:check`」；[plan:952](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L952) 同 | 满足 Global Constraints [plan:21](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L21)「每批结束必须 `npm run check` exit 0」 |
| 7 | commit 粒度 1 批 1 commit + 回滚 Step + 与 spec §7.3 / testcase TC-047/048 一致 | **部分** | 粒度与回滚已落地：[plan:541-543](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L541-L543)（批 1 一条 commit + `tmp/batch1.sha`）、[plan:749-751](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L749-L751)、[plan:971-973](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L971-L973)、回滚 [plan:1045-1050](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1045-L1050)；TC-047 已自洽（3 个 commit） | **TC-048 仍冲突**：该例要求「批 1 提交处跑守卫 → `E_LEGACY`」，但守卫在批 3 才创建 → 计入 R2-P1-04 |
| 8 | `skilldependencies/validate.test.mjs` 两处 | **落地** | [plan:448](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L448)「`import ... '../scripts/checks/skill-dir.mjs'` → `'../scripts/common/checks/skill-dir.mjs'`；`:39` 注释同步」 | 对齐 mapping §2.6 |
| 9 | `modeling-conventions` 两处 + `commands.mjs:10` doc-name verb | **落地** | [plan:447](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L447)「`skills/modeling-conventions/SKILL.md:27` 与 `references/modeling.md:15` … → `node scripts/common/checks/check-model-prose.mjs`」；[plan:779](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L779)「`commands.mjs:10` 的 `node scripts/doc/doc-name.mjs --check` → `node scripts/docs-placement/doc/doc-name.mjs --check`」 | 与 [commands.mjs:10](file:///d:/Seed/retro-skills/tools/docgen/builders/agents/policy/definitions/commands.mjs#L10) 两个 verb 一一对应 |
| 10 | `check-markdown-generation` 豁免表 rule-eval 行 | **落地** | [plan:691](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L691)「`scripts/common/checks/check-markdown-generation.mjs` 豁免表里所有 `scripts/eval/**` / `scripts/lib/**` 行改为新路径（`:26,36-39,45,48-49`），逐行复核行号级豁免」；Task 4 Step 5 已声明「本步不改」[plan:439](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L439) | 悬空承诺消除 |
| 11 | `rules-apply.mjs:8` + Task 8 Step 5 路径前缀拆分 | **落地** | [plan:690](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L690)「`rules-apply.mjs:8` 的 `run(['scripts/eval/rule-questions.mjs', ...])` → `run(['scripts/rule-eval/eval/rule-questions.mjs', ...])`」；拆分 [plan:688-689](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L688-L689)（`lib/rule-eval-state.mjs` 与 `eval/{rule-cross,…}.mjs` 两行） | 对齐 mapping §2.3 |
| 12 | G0.5「重签答案键」写成可核动作 | **落地** | [plan:702-707](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L702-L707)「`# 重签答案键：改 questions.json 的 keySignature（signer 不能是 author；validity 四项齐）`」+「`rule-questions check` 必须 exit 0 才允许 `--reopen`」 | 与 [SKILL.md:64](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L64) 的签署判据同源 |
| 13 | 守卫测试扩到 `E_*` 全集 + usage + `--json` | **落地** | [plan:890-907](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L890-L907) 14 行测试清单：`E_OWNER` / `E_GROUP`×2 / `E_ROOT_FILE` / `E_NAME` / `E_DEP_SKILL_TO_SKILL` / `E_ROOT_DERIVE`×2 / `E_READ` / usage / `--json` / 三个正例 | 覆盖第 1 轮点名的 8 类缺失；TC-019（反斜杠）留「完整断言按 testcase」可接受 |
| 14 | 6 个测试文件根推导 | **落地** | [plan:455](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L455)（`check-observable.test` / `check-skill-criteria.test` / `check-migration-contract.test`）、[plan:522](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L522)（`check-plan.test`）、[plan:712](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L712)（`Get-ChildItem scripts/rule-eval/eval -Filter *.mjs`）、[plan:575](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L575)（`handoff.test`） | 覆盖全部 8 个含 `'..','..'` 的测试文件；工具形态问题归 R2-P1-02 |
| 15 | AC-17 检索式可达（≥2 个 `'..'`，排除 `check-all.mjs`） | **部分** | 形式已改：[plan:578](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L578) + `--glob '!scripts/check-all.mjs'`、[plan:1036](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1036)、[spec:403](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L403) | **但检索式内用 `\|` 表达 alternation，ripgrep 视为字面竖线 → 永不命中 → 判据恒真**，计入 R2-P1-03 |
| 16 | 指纹负例 / 生成物 diff / 历史边界验证 | **落地** | [plan:718-734](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L718-L734)（fp-before/after 不等、缺文件抛错、生成物只许路径差异、`docs` 无其它变更、`deviations.json` 计数 ≥1）；[plan:1012-1027](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1012-L1027) 同 | 判据与 testcase TC-052/053/055/059/079/080 对齐；`generatorFingerprint` 返回 `{ sha256, files }` 与 [generator-fingerprint.mjs:26](file:///d:/Seed/retro-skills/scripts/lib/generator-fingerprint.mjs#L26) 一致 |
| 17 | Appendix B 85 行逐例表 | **落地** | [plan:1212-1298](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1212-L1298)；计数复算 = 85 行 | 2 行落点虚挂（TC-033、TC-081）→ 计入 R2-P2-C |
| 18 | 提交范围显式路径 + Task 2 磁盘↔mapping 双向 diff | **落地** | [plan:541](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L541) / [plan:749](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L749) / [plan:971](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L971) / [plan:1059](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1059) 均为显式路径；`tmp/check-moves.mjs` [plan:288-317](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L288-L317) + Step 6 期望 `missing []` / `extra []` | 无 `git add -A` 兜底 |

**汇总**：落地 14 项（1、2、5、6、8、9、10、11、12、13、14、16、17、18）；部分 4 项（3、4、7、15）。

## R2-B 本轮仍未落地的项（只对未落地计分）

### P0（0 条）

无。第 1 轮 5 个 P0 全部落地：`rule-questions-gate` import（R2-A#1）、`rule-audit-lite` spawn（#2）、① 段改造（#3 的主体）、32 文件清单（#4）、`OWNERS` 签名（#5）。

### P1（4 条）

| # | 级别 | 仍未落地的是什么 | 证据（path:line + 原文子串） | 修法建议 |
|---|---|---|---|---|
| R2-P1-01 | P1 | **AC-12 的语法探针验收没有步骤**：① 段改造写进了 Task 4 Step 3，但「写探针 → `npm run check` 变红 → 删探针 → 复跑变绿」这条唯一能证明「① 段真的覆盖 `scripts/`」的验收，全 plan 只在风险表出现一次。Appendix B 把 TC-031/TC-032 挂到 Task 4 Step 3 / Task 11 Step 1，而这两处都没有探针动作 → ① 段可写成「只加了目录、实际没扫到」而仍全绿（假绿） | 风险表唯一提及 [plan:1097](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1097)「Task 4 Step 3 的 ① 段改造 + 语法探针；有错先修」；Task 4 Step 3 正文 [plan:418-429](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L418-L429) 无探针；Appendix B 挂点 [plan:1244-1246](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1244-L1246)；spec 判据 [spec:398](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L398)「AC-12 \| ① 段覆盖 scripts \| 在 `scripts/common/lib/zz-syntax-probe.mjs` 写入语法错 → `npm run check`」 | Task 4 Step 3 末尾追加两步：① 写 `scripts/common/lib/zz-syntax-probe.mjs`（内容 `const = ;`）→ 跑 `npm run check` 期望 exit 1 且 stderr 含 `[语法] … zz-syntax-probe.mjs`；② 删探针 → 复跑期望末行 `check 全部通过`。Appendix B 的 TC-032 改指向该步 |
| R2-P1-02 | P1 | **`tmp/refactor-root.mjs` 覆盖不到计划自己列出的多数目标形态**，三个分支分别漏：① `export const REPO/ROOT/REPO_ROOT = resolve(…)` 形态（regex 以 `^const` 起锚，`export const` 不匹配）；② 缩进在函数体内的 `const root = resolve(…)`（同上，且变量名不是 `REPO/ROOT`）；③ `join(HERE, '..', '..')` 与内联 `join(HERE,'..','..','tools',…)` 取数表达式（工具完全没有 `join` 分支）。结果是 Task 4 Step 7 / Task 9 Step 4 / Task 7 Step 4 的「Expected 0 命中」按书写跑不出来，必须靠实现者临场手改 | 工具三个分支 [plan:274-276](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L274-L276)（`t.replace(/^const REPO\s*=\s*resolve…` / `^const (ROOT 或 REPO_ROOT)…` / `^const REPO\s*=\s*join\(fileURLToPath\(import\.meta\.url\)…`）；未被覆盖的真实行：[check-model-prose.mjs:9](file:///d:/Seed/retro-skills/scripts/checks/check-model-prose.mjs#L9)「`export const REPO = resolve(HERE, '..', '..')`」、[rule-report.mjs:34](file:///d:/Seed/retro-skills/scripts/eval/rule-report.mjs#L34)「`export const REPO_ROOT = resolve(HERE, '..', '..')`」、[scope-sweep.mjs:14](file:///d:/Seed/retro-skills/scripts/checks/scope-sweep.mjs#L14)「`export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');`」、[doc-name.mjs:26](file:///d:/Seed/retro-skills/scripts/doc/doc-name.mjs#L26)、[check-machine-paths.mjs:41](file:///d:/Seed/retro-skills/scripts/checks/check-machine-paths.mjs#L41)「`  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')`」、[rule-cross-ingest.test.mjs:12](file:///d:/Seed/retro-skills/scripts/eval/rule-cross-ingest.test.mjs#L12)「`const REPO = join(HERE, '..', '..')`」 | 给工具补三条分支：① 正则改为「可选 `export`、允许行首缩进、变量名任意」，即把现在的 `^const REPO` 与 `^const (ROOT\|REPO_ROOT)` 两条锚点放宽成「`(\s*)(export\s+)?const\s+\w+\s*=\s*`」前缀；② 值的匹配从只认 `resolve(` 扩到「`resolve(` 或 `join(`」两种调用；③ 内联取数形态（`join(HERE,'..','..','tools',…)`）不靠自动改写，改为逐文件列清单人工改 `join(REPO, …)` |
| R2-P1-03 | P1 | **根推导检索式用 `\|` 表达 alternation，命中恒为空 → 判据恒真（假绿）**（`\|` 在 ripgrep 正则里是**字面竖线**、不是「或」，故该模式要求源码里出现「`HERE` 与 `dirname(...)` 之间夹一根竖线」的字面串，真实文件不存在）。同一份 plan 另一处的 alternation 用的是**未转义竖线**且被当作可用写法，两处口径自相矛盾；spec AC-17 的回写版本同样带 `\|`。后果：Task 6 Step 2 / Task 11 Step 5 的「除 `repo-root.mjs` 外 0 命中」在任何实现下都成立，AC-17 失去判别力（只有守卫 L6 兜底，但那是批 3 才接入） | 带 `\|` 的三处：[plan:578](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L578)「`resolve\((HERE\|dirname\(fileURLToPath\(import\.meta\.url\)\)\)`」、[plan:1036](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1036)、[spec:403](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L403)；同 plan 的另一处 alternation 用的是未转义的竖线：[plan:1031](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1031) 的旧路径清零检索式（五个旧目录名之间是裸竖线，不是 `\|`，可直接复算命中） | 三种可复算写法任选一：① 拆两条 `-e`（`rg -n -e "resolve\(HERE, '\.\.', '\.\.'" -e "resolve\(dirname\(fileURLToPath\(import\.meta\.url\)\), '\.\.', '\.\.'"`）；② 用裸 `\|`（同 plan:1031 的写法）；③ 用字符类绕开 alternation。三处（plan:578 / plan:1036 / spec:403）同批改，并在 Steps 里加一条「故意留一处 `'..','..'` 应能命中」的自检 |
| R2-P1-04 | P1 | **TC-048 与 plan 的批次顺序仍冲突，且 Appendix B 给的落点无法复现该用例**：TC-048 要求「`git checkout <batch1>` 后跑 `scripts/common/checks/check-scripts-layout.mjs` → exit 1 且 stderr 含 `E_LEGACY`」，但守卫文件在批 3（Task 10）才创建，批 1 提交处该路径不存在 → 只会得到 ENOENT，断言必红。Appendix B 把它挂在「Task 5 Step 10 / Task 10 Step 6」（两条都是 commit 步），不构成可复跑步骤 | testcase 判据 [testcase:682-684](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L682-L684)「`git checkout <batch1>`（**用户执行**）…`status===1 && /E_LEGACY/.test(stderr)`」；守卫创建时点 [plan:809-810](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L809-L810)；挂点 [plan:1261](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1261)「`\| TC-048 \| Task 5 Step 10、Task 10 Step 6 \|`」 | plan 侧加一步（Task 11 Step 6 之后）：「`git worktree add tmp/wt-b1 <batch1.sha>` → 用现役守卫 `--root tmp/wt-b1` 跑 → 期望 exit 1 + `E_LEGACY` → `git worktree remove`」；同时把该冲突报给 testcase 复跑者把 TC-048 的复现方式改成 worktree 版（不改判据，只改前置） |

### P2（5 条，含 2 条沿用第 1 轮）

| # | 级别 | 发现 | 证据 | 处置 |
|---|---|---|---|---|
| R2-P2-A | P2 | Task 6 Step 5 / Task 7 Step 7 写「批 2 统一在 **Task 8 Step 10** 提交」，但批 2 的提交实际在 **Step 11**（Step 10 是跑专项）；同类指针在 Task 3/4→Task 5、Task 9→Task 10 是对的，只这两处偏一位 | [plan:593](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L593)「批 2 统一在 Task 8 Step 10 提交」、[plan:647](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L647) 同；实际提交步 [plan:746](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L746)「**Step 11: 提交批 2 + 记录批次指针**」 | 采纳（改两处指针为 Step 11） |
| R2-P2-B | P2 | Task 0 Step 3 的基线期望值取自 PRD 附录 A.3 的迁移前值（`tasks 8 rows 42 bad 0`、`current-plans: 6 份…`），而本任务的 gate-record 目录与 plan 文件**已存在**，退出门禁的任务数 / 当前计划份数很可能已 +1 → 该 Step 会把「基线已变」误报成失败 | [plan:78](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L78)「`tasks 8 rows 42 bad 0`、`current-plans: 6 份（进行中 3 / 已完成 3 / 受阻 0）…`」；本任务账本已存在 [gate-record.md](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md)（状态行「① 待签」，数据行仍是 `[[段]]` 占位） | 采纳（改为「记录实际值 + 与 PRD A.3 的差异说明」，不写死 8/6） |
| R2-P2-C | P2 | Appendix B 有两行落点虚挂：TC-033（`*.test.mjs` 不被 ① 误纳）挂 `Task 11 Step 1`（仅 `npm run check`），TC-081（`.session/` 零改动）挂 `Task 11 Step 3`（只查 `docs`/生成物，无 `.session` 树指纹） | [plan:1246](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1246)「`\| TC-033 \| Task 11 Step 1 \|`」、[plan:1294](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1294)「`\| TC-081 \| Task 11 Step 3 \|`」；Task 11 Step 3 的命令清单 [plan:1016-1019](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1016-L1019) 无 `.session` | 采纳（TC-033 并入 R2-P1-01 的探针步；TC-081 改为「手工核 `.session` 树指纹」，或标 na + 理由） |
| R2-P2-D | P2 | Task 10 Step 2 的守卫实现仍是骨架，注释里留 `// ...walk、violations、L1-L6、text/json 输出、exit 0/1/2`（第 1 轮 P2-03 同项，本轮未变；spec §6.2 已给全契约，判为可接受） | [plan:917-928](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L917-L928) | 登记（spec §6.2 + Task 10 Step 1 的 14 行测试清单已兜住判别力） |
| R2-P2-E | P2 | testcase §1 #10 记「40 行 / 31 文件」，本席复算 40 行 / 32 文件（第 1 轮 P2-11 同项，testcase 本轮未改） | [testcase:42](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L42)「同类层级推根共 **40 行 / 31 文件**」 | 登记（不影响判定；交 testcase 复跑者订正） |

### R2-C 终态与计数复核

| 项 | 核对内容 | 判据 | 结果 | 理由 | 证据 |
|---|---|---|---|---|---|
| R2-A1 | 终态对账（spec §7 S4 所需改动是否都有落点） | 逐项有落点 = hit | hit | 4 项终态必需改动（`rule-questions-gate` import、`rule-audit-lite` spawn、① 段扩面、32 文件根推导）全部有位；守卫签名与夹具同源 | 见 R2-A #1–#5 |
| R2-A2 | P0/P1 是否清零 | P0 = 0 且 P1 = 0 = hit | miss | P0 = 0；**P1 = 4**（R2-P1-01~04） | R2-B |
| R2-A3 | 落点抽查 ≥3（本轮新引用） | 抽 ≥3 条全命中 = hit | hit | 抽 5 条全命中：plan:621↔check-all:14、plan:681↔check-all:571、plan:933↔skill-dir:44、plan:690↔mapping:235、plan:702↔SKILL.md:64 | 见 R2-A 各行证据列 |
| R2-A4 | P2 三态齐 | 5 条全有三态 = hit | hit | 3 采纳（A/B/C）、2 登记（D/E） | R2-B P2 表 |
| R2-A5 | 数字一致 | 复算一致 = hit | hit | Appendix B = 85 行（检索 `^\| TC-\d{3} \|` 命中 85）；Appendix A 仍 98 对；`package.json` 仍 12 条待改；testcase 85/46/36 未变 → 与第 1 轮同口径一致（31 vs 32 的差 1 仍是 R2-P2-E） | [plan:1212-1298](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1212-L1298)；[plan:1108-1207](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1108-L1207) |
| R2-A6 | 升级项终裁 | 有依据且不自行处置 = hit | hit | 无新升级项；R2-P1-04 属 plan↔testcase 分歧，本席只登记不裁决（交议长 / testcase 复跑者） | R2-P1-04 |

## R2-D 结论

**不通过（仍有 P1，继续打回）**：P0 = 0、P1 = 4、P2 = 5。

- 与第 1 轮相比：5 个 P0 全部清零，11 个 P1 中 7 个完全落地（#1、#2、#6、#8–#14、#16），4 项部分落地（#3、#4、#7、#15）。**18 项无一项被忽略**。
- 本轮 4 个 P1 的性质：都是「新机制自己的判别力不足」——① 段缺探针（改了但没证明生效）、根推导工具与检索口径覆盖不到目标形态、`\|` 使 AC-17 恒真、TC-048 的复现前置与批次顺序冲突。它们不会让某个批次「必错/无法执行」（因此不升 P0），但会让验收**假绿**或**必红**，属 P1 定义内。
- 未判「通过」的理由：R2-P1-03 会让 AC-17 失去判别力，R2-P1-01 会让 AC-12 失去判别力 —— 两条都是 spec §9 的硬验收项。
- 若主 agent 只修 R2-P1-03 与 R2-P1-01（各 1 步改动）+ R2-P1-02（工具补两条分支）+ R2-P1-04（加 1 步 worktree 复现），下一轮可直接判通过；P2 只需三态处置。

## R2-E 打回清单（本轮，4 项）

| # | 必修项 | 对应发现 | 复审判据 |
|---|---|---|---|
| 1 | Task 4 Step 3 末尾加「语法探针两步」（写 → 红 → 删 → 绿），Appendix B 的 TC-032 改挂该步、TC-033 并入 | R2-P1-01、R2-P2-C | plan 出现 `zz-syntax-probe.mjs` 探针步骤与两步判据 |
| 2 | `tmp/refactor-root.mjs` 补 `export const` / 缩进 / `join(HERE,…)` 三类分支，并把 `rg` 口径扩到 `resolve\|join` | R2-P1-02 | 工具能改写 [check-model-prose.mjs:9](file:///d:/Seed/retro-skills/scripts/checks/check-model-prose.mjs#L9)、[rule-cross-ingest.test.mjs:12](file:///d:/Seed/retro-skills/scripts/eval/rule-cross-ingest.test.mjs#L12) 两种形态 |
| 3 | 三处检索式去掉无效的 `\|`（plan:578、plan:1036、spec:403），并加一条「故意留一处应能命中」的自检 | R2-P1-03 | 复跑者在真实树上能看到非 0 命中（自检样例） |
| 4 | 加一步 `git worktree` 版 TC-048 复现（现役守卫 + 批 1 树），并把「批 2 提交指向 Step 11」一并订正 | R2-P1-04、R2-P2-A | plan 出现 worktree 步骤；plan:593/647 指向 Step 11 |

> 复审口径（下一轮）：只看上表 4 项是否落地 + P0/P1 是否清零；P2 只需有处置结论。

---

# 第 3 轮复审（2026-11-27）

> **本节为追加**：第 1、2 轮记录原样保留，不覆盖、不改判。
>
> **复审对象**：修订后的 plan（`docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md`，本轮 1289 行）与 `docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md`（AC-17 回写）。
> **适用范围**：仓库 `retro-skills` 工作区，`2026-11-27` 时点；只核第 2 轮点名的 4 个 P1 与 5 个 P2 是否真落地，**不重新扩大审计面**。
> **回答目标**：第 2 轮 4 个 P1 是否清零、5 个 P2 处置是否落地；本轮能否判「通过」。
> **取数说明**：本席只有 Read / Grep / Glob，**未执行任何命令**；证据为 `path:line` + 原文子串或检索式命中行，可由复跑者原样复算。
> **独立性声明**：本席未参与本轮修订，只读 plan / spec / testcase，只写本报告。

## R3-A 第 2 轮 4 个 P1 的复核

| # | 第 2 轮 P1 | 本轮结论 | 证据（含原文子串） | 说明 |
|---|---|---|---|---|
| R2-P1-01 | AC-12 语法探针验收 | **落地** | [plan:990-1003](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L990-L1003)「`Step 1a: ① 段覆盖面探针（AC-12 / TC-032 / TC-033）`」+ `Set-Content … zz-syntax-probe.mjs 'const ='` → `npm run check` / `Remove-Item` / `.test.mjs` 探针 → `npm run check` → 再 `npm run check`；Appendix B 改挂 [plan:1264](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1264)「`\| TC-033 \| Task 11 Step 1a \|`」 | 三步齐全：① 段红 → ② 段红（`.test.mjs` 不被 ① 误纳）→ 删后绿；与 [spec:398](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L398) 的 AC-12 判据一致 |
| R2-P1-02 | `tmp/refactor-root.mjs` 覆盖 `export const` / 缩进 / `join` | **部分（并引入 1 个新 P0）** | 正则已扩：[plan:274-275](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L274-L275)「`^(\s*)(export\s+)?const REPO\s*=\s*(?:resolve` …」与「`^(\s*)(export\s+)?const (ROOT\|REPO_ROOT\|root)\s*=\s*(?:resolve` …」→「`${indent}${exp ?? ''}const ${name} = REPO`」 | 三条形态覆盖到了；但**第一分支对 `export const REPO` 是整行删除**（无替换体），删掉了导出本身 → 见 R3-P0-01；内联 `join(HERE,'..','..','tools',…)` 仍不覆盖 → 见 R3-P1-02 |
| R2-P1-03 | 三处 `\|` 检索式 | **部分** | 已改：spec [spec:403](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L403)、批内 6 处 [plan:360](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L360)/[457](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L457)/[524](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L524)/[631](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L631)/[714](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L714)/[786](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L786) 均为 `rg -n -e "…" -e "…"`；**未改**：[plan:577](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L577)（Task 6 Step 2）与 [plan:1054](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1054)（Task 11 Step 5）仍是 `resolve\((HERE\|dirname\(…` | 见 R3-P1-01 |
| R2-P1-04 | TC-048 与批次顺序冲突 | **落地（以显式口径变更）** | [plan:816](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L816)「**TC-048 口径**：…本 plan 按 A-12 把守卫放批 3，因此 TC-048 的「S1 中间态守卫必红」改由 Task 10 Step 1 的临时根（旧目录夹具）覆盖，不要求批 1 树跑守卫」；Appendix B [plan:1279](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1279)「`\| TC-048 \| Task 10 Step 1（批 3 后临时根；批 1 不适用，见 A-12）\|`」 | 冲突已显式留痕并有等价落点；「等价」强度弱于原用例（临时根 ≠ 批 1 树），记为 R3-P2-04 登记 |

## R3-A′ 第 2 轮 5 个 P2 的处置复核

| # | 第 2 轮 P2 | 本轮结论 | 证据 |
|---|---|---|---|
| R2-P2-A | 批 2 提交指针偏一位 | **采纳并落地** | [plan:592](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L592)「批 2 统一在 Task 8 **Step 11** 提交；本任务只落盘」、[plan:646](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L646) 同 |
| R2-P2-B | Task 0 基线硬编码条数 | **采纳并落地** | [plan:73](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L73)「把 `# tests N` 原样抄到 `tmp/baseline-tests.txt`…**不硬编码具体条数**」；[plan:78](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L78)「…**不硬编码 rows / 模型数**」 |
| R2-P2-C | Appendix B 两行虚挂（TC-033 / TC-081） | **采纳并落地** | TC-033 → [plan:1264](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1264)（Step 1a）；TC-081 增命令 [plan:1036](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1036)「`git status --porcelain .session`」+ 期望 [plan:1045](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1045)「为空（TC-081：`.session` 零改动）」 |
| R2-P2-D | 守卫实现仍是骨架 | **未变 → 登记** | [plan:917-928](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L917-L928)（`// ...walk、violations、L1-L6…`）；spec §6.2 契约 + Step 1 的 14 行测试清单兜判别力 |
| R2-P2-E | testcase「40 行 / 31 文件」与复算 32 差 1 | **未变 → 登记** | [testcase:42](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L42) |

## R3-B 本轮仍未落地 / 新发现

### P0（1 条）

| # | 级别 | 发现 | 证据（path:line + 原文子串） | 修法建议 |
|---|---|---|---|---|
| R3-P0-01 | P0 | **`tmp/refactor-root.mjs` 的第一条正则对 `export const REPO = …` 是「整行删除」，删掉的不只是根推导，还有导出本身** → 凡有下游模块 `import { REPO }` 的文件会立刻报「不提供名为 REPO 的导出」，测试模块加载即失败。真实存在这一组合：`wrap-answer.mjs` 导出 `REPO`，其测试 `wrap-answer.test.mjs` 正从它 import `REPO`；Task 8 Step 7 对 `scripts/rule-eval/eval/*.mjs` 全目录跑该工具 → Task 8 Step 10 的 `npm run check` 必红。对照：第二条正则（`ROOT` 等）保留了 `export`，两条分支行为不一致 | 工具两分支 [plan:274-275](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L274-L275)（第一条 `t.replace(/^(\s*)(export\s+)?const REPO\s*=\s*(?:resolve` … `'')` 无替换体，第二条有 `${indent}${exp ?? ''}const ${name} = REPO`）；批量调用 [plan:711](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L711)「`node tmp/refactor-root.mjs (Get-ChildItem scripts/rule-eval/eval -Filter *.mjs \| ForEach-Object FullName)`」；真实导出 [wrap-answer.mjs:23](file:///d:/Seed/retro-skills/scripts/eval/wrap-answer.mjs#L23)「`export const REPO = resolve(HERE, '..', '..')`」；真实消费 [wrap-answer.test.mjs:10](file:///d:/Seed/retro-skills/scripts/eval/wrap-answer.test.mjs#L10)「`import { ANSWER_FIELDS, ELEMENT_KEYS, FORMAT_SPEC, REPO, … } from './wrap-answer.mjs'`」 | 第一条正则改为「保留导出」的两形态之一：① 命中 `export const REPO` 时替换成 `export const REPO = REPO` 不可行（自引用），应替换成 import + `export { REPO }`；② 更简单：**两条正则合流**，一律替换成「`${indent}${exp ?? ''}const ${name} = REPO`」（即与第二条同形），这样 `REPO` 仍导出、值来自 import。改完在 Task 2 Step 6 增一条「对 `wrap-answer.mjs` + `wrap-answer.test.mjs` 试跑并 `node --test`」的自检 |

### P1（2 条）

| # | 级别 | 发现 | 证据 | 修法建议 |
|---|---|---|---|---|
| R3-P1-01 | P1 | **第 2 轮 P1-03 只改了 3 处中的 1 处 + 批内 6 处，两处汇总口径仍是 `\|`**：Task 6 Step 2（批 2 收口前的全仓根推导检查）与 Task 11 Step 5（最终「根推导单源」验收）。这两处正是「把根推导收干净」的**唯一汇总闸**，`\|` 在 ripgrep 里是字面竖线 → 命中恒为空 → 「0 命中」无条件成立，判据仍失效 | 未改两处：[plan:577](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L577)「`rg -n "resolve\((HERE\|dirname\(fileURLToPath\(import\.meta\.url\)\)\),\s*'\.\.',\s*'\.\.'" scripts --glob '!**/*.test.mjs' --glob '!scripts/check-all.mjs'`」、[plan:1054](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1054)「`rg -n "resolve\((HERE\|dirname\(…\)\),\s*'\.\.',\s*'\.\.'" scripts --glob '!**/*.test.mjs'`」；已改的对照片 [plan:360](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L360)「`rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname(…), '\\.\\.', '\\.\\.'"`」 | 把 [plan:577](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L577) 与 [plan:1054](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1054) 换成与 [plan:360](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L360) 完全同形的两条 `-e`；改完用一次「故意留一处 `'..','..'`」自检确认能命中 |
| R3-P1-02 | P1 | **计划声称 `refactor-root` 会改内联 `join(HERE,'..','..','tools',…)`，工具实际做不到**（两条正则都以「`const <名字> =`」起锚，只匹配整行赋值，表达式内部的内联调用不动）；而同一 Step 的检索口径只 grep `resolve(`，也不覆盖 `join` → 这批内联路径的「改造」与「验证」两头都没有落点，只能在 Task 8 Step 10 以测试 ENOENT 的形式兜底（fail-closed，但步骤描述与实际行为不符） | 声明 [plan:715](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L715)「测试侧的 `join(HERE,'..','..','tools',...)` 等取数路径由 `refactor-root` 改 `REPO` 后，用全量测试验证」；工具正则只认整行赋值 [plan:274-275](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L274-L275)；同批检索式只认 `resolve(` [plan:714](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L714)；真实内联用例 [rule-exec.test.mjs:145](file:///d:/Seed/retro-skills/scripts/eval/rule-exec.test.mjs#L145)「`copyFileSync(join(HERE, '..', '..', 'tools', 'docgen', …))`」、[rule-questions.test.mjs:234](file:///d:/Seed/retro-skills/scripts/eval/rule-questions.test.mjs#L234) | 二选一：① 检索口径扩到 `join`（两条 `-e` 再各加 `join\(HERE, '\.\.', '\.\.'` 与 `join\(dirname\(fileURLToPath\(import\.meta\.url\)\), '\.\.', '\.\.'`），并把内联命中列成「人工改清单」；② 或在 Task 8 Step 7 增一条显式清单：「`rule-exec.test.mjs` 的 6 处与 `rule-questions.test.mjs` 的 1 处 `join(HERE,'..','..',…)` 改为 `join(REPO, …)`」 |

### P2（4 条，逐条三态）

| # | 级别 | 发现 | 证据 | 三态处置 |
|---|---|---|---|---|
| R3-P2-01 | P2 | 守卫实现仍是骨架（第 1 轮 P2-03 / 第 2 轮 P2-D 同项） | [plan:917-928](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L917-L928) | **登记**（spec §6.2 契约 + Task 10 Step 1 的 14 行测试清单已兜判别力；实现时按契约补齐即可） |
| R3-P2-02 | P2 | testcase §1 #10「40 行 / 31 文件」与本席复算 32 文件差 1（第 1 轮 P2-11 同项） | [testcase:42](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L42) | **登记**（交 testcase 复跑者订正；不影响任何判据） |
| R3-P2-03 | P2 | `refactor-root` 的 import 插入位置假设「最后一条 `import` 是单行」。仓库现存 3 个多行 import 头（`rule-exec.test.mjs:10`、`doc-migrate-stamps.mjs:24`、`timing.test.mjs:7`）；当前文件集里这 3 个都不会被触发改写，故属**潜伏**缺陷 | 插入逻辑 [plan:276-282](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L276-L282)；多行 import 头检索命中 `rule-exec.test.mjs:10`「`import {`」等 3 处 | **登记**（建议在工具注释里写「仅适用于单行 import 的文件」，或改为在最后一行 import 的语句末尾插入；当前不触发，不阻断） |
| R3-P2-04 | P2 | TC-048 的等价落点（Task 10 Step 1 临时根）**弱于**原用例（原例证明「批 1 树 + 现役守卫必红」，现例只证「临时根里的旧目录必红」）；plan 已显式留痕，属口径选择而非缺陷 | [plan:816](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L816)；落点 [plan:1279](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1279) | **驳回**（不要求补 worktree 步；若用户要求逐字还原原用例，再按 R2-P1-04 的 worktree 方案补） |

## R3-C 计数与结论

| 项 | 核对内容 | 判据 | 结果 | 理由 | 证据 |
|---|---|---|---|---|---|
| R3-A1 | 4 个 P1 是否清零 | 全部落地 = hit | miss | 落地 2（R2-P1-01、R2-P1-04）、部分 2（R2-P1-02、R2-P1-03） | R3-A 表 |
| R3-A2 | P0/P1 是否清零 | P0 = 0 且 P1 = 0 = hit | miss | **P0 = 1、P1 = 2** | R3-B 两张表 |
| R3-A3 | 落点抽查 ≥3（本轮新证据） | 抽 ≥3 条全命中 = hit | hit | 抽 5 条全命中：plan:990↔AC-12 判据、plan:274↔wrap-answer:23、plan:275↔check-machine-paths:41、plan:577↔`\|` 形态、plan:1036↔`.session` | 见各行证据列 |
| R3-A4 | P2 三态齐 | 4 条全有三态 = hit | hit | 3 登记 / 1 驳回 / 0 采纳（本轮无新采纳项） | R3-B P2 表 |
| R3-A5 | 数字一致 | 复算一致 = hit | hit | Appendix B 仍 85 行（`^\| TC-\d{3} \|` 命中 85）；98 对未变；testcase 85/46/36 未变 | [plan:1212-1298](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1212-L1298) |

**结论：不通过（仍打回）—— P0 = 1、P1 = 2、P2 = 4。**

- 不判「通过」的理由：R3-P0-01 会让按 plan 执行的批 2 收口（Task 8 Step 10 `npm run check`）必红；R3-P1-01 让「根推导单源」的两处汇总验收恒真；R3-P1-02 让内联取数路径的改造与验证都无落点。
- 与第 2 轮相比：4 个 P1 里 2 个干净清零、2 个部分；5 个 P2 里 4 个落地、1 个（骨架）与 1 个（31/32）仍登记；本轮新增 1 个 P0（第 2 轮修 P1-02 时引入的导出删除）与 2 个 P1。
- 本席未裁决 plan 与 testcase 在 TC-048 上的口径差异（R3-P2-04 判驳回并留痕），不处置任何越界后果。

## R3-D 打回清单（本轮，3 项）

| # | 必修项 | 对应发现 | 复审判据 |
|---|---|---|---|
| 1 | `tmp/refactor-root.mjs` 第一条正则改为「保留导出」（与第二条同形：`${indent}${exp}const ${name} = REPO`），并在 Task 2 Step 6 增一条 `wrap-answer.mjs` + `wrap-answer.test.mjs` 的试跑自检 | R3-P0-01 | 工具跑完后 `wrap-answer.mjs` 仍导出 `REPO`，`wrap-answer.test.mjs` 可加载 |
| 2 | 把 [plan:577](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L577) 与 [plan:1054](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1054) 换成两条 `-e` 的同形写法，并各加一次「故意留一处应能命中」自检 | R3-P1-01 | 两处检索式能命中人为埋入的 `resolve(HERE, '..', '..')` |
| 3 | 内联 `join(HERE,'..','..',…)` 要么扩检索口径（加 `join` 两条 `-e`）+ 列人工改清单，要么在 Task 8 Step 7 显式列出 7 处待改 | R3-P1-02 | plan:715 的声明与工具实际能力一致，7 处内联有落点 |

> 复审口径（下一轮）：只看上表 3 项是否落地 + P0/P1 是否清零；P2 只需有处置结论。

---

# 第 4 轮复审（2026-11-27）

> **本节为追加**：第 1–3 轮记录原样保留。
>
> **复审对象**：`docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md` 与 `docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md`（AC-17 同步）。
> **适用范围**：仓库 `retro-skills` 工作区，`2026-11-27` 时点；**只核第 3 轮的 3 项必修**，不扩大审计面。
> **回答目标**：R3-P0-01 / R3-P1-01 / R3-P1-02 是否清零；本轮能否判「通过」。
> **取数说明**：本席只有 Read / Grep / Glob，**未执行任何命令**；证据为 `path:line` + 原文子串，可由复跑者原样复算。
> **独立性声明**：本席未参与本轮修订，只读 plan / spec，只写本报告。

## R4-A 第 3 轮 3 项必修的复核

| # | 第 3 轮发现 | 本轮结论 | 证据（含原文子串） | 说明 |
|---|---|---|---|---|
| R3-P1-01 | 两处汇总检索仍用 `\|`（plan:577、plan:1054） | **落地（清零）** | [plan:589](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L589) 与 [plan:1072](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1072) 均为 4 条 `-e`（`resolve`/`join` × `HERE`/`dirname`）；spec 同步 [spec:403](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L403)「`rg -n -e "resolve\\(HERE, '…'" -e "resolve\\(dirname(…)" -e "join\\(HERE, …" -e "join\\(dirname(…)"` | 全文再无 `\|` 形态的根推导检索（复算见下 R4-C） |
| R3-P1-02 | 内联 `join(HERE,'..','..',…)` 改造与验证都无落点 | **落地（清零）** | 工具新增 4 条内联改写 [plan:283-287](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L283-L287)（`join(HERE, '..', '..',` → `join(REPO,` 等）；验证 [plan:729-730](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L729-L730)「`rg … join\\(HERE, '\\.\\.', '\\.\\.' … scripts/rule-eval/eval` / Expected: 0 命中（…若残留，手工改 `join(REPO, ...)`）」 | 有工具改写 + 有验证 + 有手工兜底；残留二参形态见 R4-P2-03 |
| R3-P0-01 | `export const REPO` 被整行删掉导致导出消失 | **未清零（换了一种破法）** | [plan:275](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L275)「`import { REPO, REPO as REPO_IMPORT } from '${rel}'`」+ [plan:278](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L278)「`'$1export const REPO = REPO_IMPORT'`」 | 见 R4-B：同一模块既 `import { REPO, … }` 又 `export const REPO` → **重复声明**，仍是语法错 |

## R4-B 仍未清零的项

### P0（1 条）

| # | 级别 | 发现 | 证据（path:line + 原文子串） | 修法建议 |
|---|---|---|---|---|
| R4-P0-01 | P0 | **修补把「删导出」换成了「重复声明」**：对 `export const REPO = …` 的文件，工具写入的 import 里带了局部名 `REPO`（`import { REPO, REPO as REPO_IMPORT }`），同时又保留 `export const REPO = REPO_IMPORT`。ES 模块里 `import { REPO }` 已在模块顶层绑定 `REPO`，再 `const REPO = …` 即「Identifier 'REPO' has already been declared」→ 该文件整体语法错。受影响的真实文件是四处 `export const REPO`（`wrap-answer.mjs:23` 等），Task 8 Step 7 全目录跑工具 → ① 段 `node --check` 直接红，新增的自检 `node --test wrap-answer.test.mjs` 也只会报 SyntaxError | 生成 import 的分支 [plan:274-276](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L274-L276)「? import { REPO, REPO as REPO_IMPORT } from rel」；替换体 [plan:278](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L278)「`'$1export const REPO = REPO_IMPORT'`」；自检步 [plan:732-733](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L732-L733)；真实目标 [wrap-answer.mjs:23](file:///d:/Seed/retro-skills/scripts/eval/wrap-answer.mjs#L23)「`export const REPO = resolve(HERE, '..', '..')`」 | 二选一（都要保证「只有一处 REPO 绑定」）：① import 只带别名 —— `import { REPO as REPO_IMPORT } from '${rel}'` + `export const REPO = REPO_IMPORT`（保留导出，无重复）；② 或 import 原名 + 追加再导出 —— `import { REPO } from '${rel}'` + 把该行替换成 `export { REPO }`。改完用 `node --check` + `node --test wrap-answer.test.mjs` 双验（现有自检步可复用） |

### P1（0 条）

无。R3-P1-01、R3-P1-02 均已清零。

### P2（4 条，逐条三态）

| # | 级别 | 发现 | 证据 | 三态处置 |
|---|---|---|---|---|
| R4-P2-01 | P2 | 守卫实现仍是骨架（第 1/2/3 轮同项） | [plan:917-928](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L917-L928) | **登记**（spec §6.2 契约 + Task 10 Step 1 的 14 行测试清单兜判别力） |
| R4-P2-02 | P2 | testcase §1 #10「40 行 / 31 文件」与本席复算 32 差 1（第 1 轮 P2-11 同项） | [testcase:42](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L42) | **登记**（交 testcase 复跑者订正，不影响判据） |
| R4-P2-03 | P2 | 新增的 4 条内联正则都要求「`'..', '..'` 之后还有逗号」（四参形态），二参内联 `join(HERE, '..', '..')` 不被改写。真实存在：[rule-exec.test.mjs:3420](file:///d:/Seed/retro-skills/scripts/eval/rule-exec.test.mjs#L3420)「`{ cwd: join(HERE, '..', '..'), encoding: 'utf8', env }`」 | 正则 [plan:284-287](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L284-L287) 均以 `'\.\.',` 结尾（要求第 4 参）；兜底 [plan:729-730](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L729-L730) 的 rg 不要求第 4 参 → 会命中并转人工 | **登记**（fail-closed 有兜底；建议内联正则尾部从 `',` 改为 `'\)?` 两种形态都吃） |
| R4-P2-04 | P2 | `refactor-root` 的 import 插入位置仍假设「最后一条 `import` 是单行」（第 3 轮 P2-03 同项）；当前文件集不触发，属潜伏 | 插入逻辑 [plan:288-294](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L288-L294) | **登记**（建议加注释限定适用范围） |

## R4-C 复算与结论

| 项 | 核对内容 | 判据 | 结果 | 理由 | 证据 |
|---|---|---|---|---|---|
| R4-A1 | 3 项必修是否清零 | 3 项全落地 = hit | miss | 落地 2（R3-P1-01、R3-P1-02）、未清零 1（R3-P0-01 换成重复声明） | R4-A 表 |
| R4-A2 | P0/P1 是否清零 | P0 = 0 且 P1 = 0 = hit | miss | **P0 = 1、P1 = 0** | R4-B |
| R4-A3 | 落点抽查 ≥3 | 抽 ≥3 条全命中 = hit | hit | 抽 4 条全命中：[plan:275](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L275)↔[wrap-answer.mjs:23](file:///d:/Seed/retro-skills/scripts/eval/wrap-answer.mjs#L23)、[plan:589](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L589)↔[spec:403](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L403)、[plan:729](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L729)↔[rule-exec.test.mjs:3420](file:///d:/Seed/retro-skills/scripts/eval/rule-exec.test.mjs#L3420)、[plan:1072](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1072) | 见各行 |
| R4-A4 | 「`\|` 形态是否清零」 | 全文检索「反斜杠+竖线」作 alternation 的根推导检索 = 0 条 | hit | Grep 检索式 `\\\|` 限定在 `resolve(` / `dirname(` 前后文，于 plan 与 spec 均 0 命中（4 处汇总口径全部改为 `-e` 列表） | [plan:589](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L589)、[plan:726](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L726)、[plan:1072](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1072)、[spec:403](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L403) |
| R4-A5 | P2 三态齐 | 4 条全有三态 = hit | hit | 4 条全「登记」，0 采纳 / 0 驳回 | R4-B P2 表 |

**结论：不通过（仍打回）—— P0 = 1、P1 = 0、P2 = 4。**

- 不判「通过」的理由：R4-P0-01 是语法级错误 —— 按 plan 执行后 `wrap-answer.mjs` 等 4 个文件既 import `REPO` 又 `export const REPO`，模块加载即报「Identifier 'REPO' has already been declared」，Task 8 Step 7 新增的自检也会当场红。
- 与第 3 轮相比：2 个 P1 干净清零（`\|` 全消、内联 join 有改写+验证+兜底），P0 由「删导出」变为「重复声明」——同一根因换了形态，仍属未清零。
- 只需改 1 处即可通过：把生成 import 的分支改成「只带别名」或「原名 + `export { REPO }`」，二者选一，`node --check` + `node --test wrap-answer.test.mjs` 双验。

## R4-D 打回清单（本轮，1 项）

| # | 必修项 | 对应发现 | 复审判据 |
|---|---|---|---|
| 1 | `tmp/refactor-root.mjs` 的 `export const REPO` 分支改为「模块内 `REPO` 只绑定一次」：`import { REPO as REPO_IMPORT }` + `export const REPO = REPO_IMPORT`，或 `import { REPO }` + 该行替换为 `export { REPO }` | R4-P0-01 | 对 `wrap-answer.mjs` 跑工具后 `node --check` 通过、`node --test wrap-answer.test.mjs` 仍绿、`grep "export const REPO"` 与 `import { REPO,` 不同时出现 |

> 复审口径（第 5 轮）：只看上表 1 项是否落地；P2 只需有处置结论。

---

# 第 5 轮复审（2026-11-27）

> **本节为追加**：第 1–4 轮记录原样保留。
>
> **复审对象**：`docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md` 的 `tmp/refactor-root.mjs`（第 2 轮 Task 2 Step 3）与 Task 8 Step 7 自检段。
> **适用范围**：仓库 `retro-skills` 工作区，`2026-11-27` 时点；**只核 R4-P0-01 一项**，不扩大审计面。
> **回答目标**：`export const REPO` 分支是否做到「模块内 `REPO` 只绑定一次」；P0/P1 是否清零、能否判「通过」。
> **取数说明**：本席只有 Read / Grep / Glob，**未执行任何命令**；下文的「语法/测试应通过」是按 ECMAScript 模块作用域规则的**静态判定**，不是运行结果；复跑判据已写成命令留在 plan 里。
> **独立性声明**：本席未参与本轮修订，只读 plan，只写本报告。

## R5-A R4-P0-01 复核

| # | 第 4 轮发现 | 本轮结论 | 证据（path:line + 原文子串） | 说明 |
|---|---|---|---|---|
| R4-P0-01 | `import { REPO, REPO as REPO_IMPORT }` + `export const REPO = REPO_IMPORT` → 同一模块 `REPO` 绑定两次（语法错） | **落地（清零）** | 生成 import 的分支 [plan:274-276](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L274-L276)「? import { REPO as REPO_IMPORT } from rel」；替换体 [plan:278](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L278)「`'$1export const REPO = REPO_IMPORT'`」；自检 [plan:732-733](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L732-L733)「`node --test scripts/rule-eval/eval/wrap-answer.test.mjs`」 | 现在 import 只带别名 `REPO_IMPORT`，`REPO` 仅由 `export const REPO = …` 声明一次 → 无重复绑定；导出仍保留，下游 `import { REPO }` 可用 |

### 静态复算（以 `wrap-answer.mjs` 为样本，逐条推演工具输出）

| 步骤 | 事实 / 推演 | 证据 |
|---|---|---|
| 1 | 输入行是 `export const REPO = resolve(HERE, '..', '..')` → `exportRepo` 判为真（[plan:273](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L273) 的探测正则含 `^(\s*)export\s+const REPO`） | [wrap-answer.mjs:23](file:///d:/Seed/retro-skills/scripts/eval/wrap-answer.mjs#L23)「`export const REPO = resolve(HERE, '..', '..')`」 |
| 2 | 该行被替换成 `export const REPO = REPO_IMPORT`（保留 `export`，且 `REPO` 只在此处声明） | [plan:278](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L278) |
| 3 | 追加的 import 只有 `REPO as REPO_IMPORT` 一个局部名 → 不产生第二个 `REPO` 绑定 | [plan:275](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L275) |
| 4 | 下游 `import { … REPO … } from './wrap-answer.mjs'` 仍能取到该导出 | [wrap-answer.test.mjs:10](file:///d:/Seed/retro-skills/scripts/eval/wrap-answer.test.mjs#L10)「`import { ANSWER_FIELDS, ELEMENT_KEYS, FORMAT_SPEC, REPO, … } from './wrap-answer.mjs'`」 |
| 5 | 非 `export` 分支未受影响：`const REPO = …` 仍整行删除 + `import { REPO }`（[plan:280](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L280)），`REPO` 同样只绑定一次 | 同左 |
| 6 | `ROOT` / `REPO_ROOT` / 缩进 `root` 分支保留原可见性（`${exp ?? ''}const ${name} = REPO`），与 `REPO` 分支不再互相干扰 | [plan:282](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L282) |

**说明**：plan 的自检只写了 `node --test wrap-answer.test.mjs`（[:732](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L732)），没有单列 `node --check`；这不构成缺口 —— ① 段（Task 4 Step 3 扩面后）本身就对 `scripts/**` 非测试文件跑 `node --check`，语法错会被 `npm run check` 直接抓红。

## R5-B 计数与结论

| 项 | 核对内容 | 判据 | 结果 | 理由 | 证据 |
|---|---|---|---|---|---|
| R5-A1 | R4-P0-01 是否清零 | 模块内 `REPO` 只绑定一次且导出保留 = hit | hit | import 只带别名、`REPO` 由 const 声明一次、导出保留 | R5-A 表 |
| R5-A2 | P0/P1 是否清零 | P0 = 0 且 P1 = 0 = hit | hit | **P0 = 0、P1 = 0** | R5-A、R5-C |
| R5-A3 | P2 三态齐 | 4 条全有三态 = hit | hit | 4 条全「登记」，0 采纳 / 0 驳回（均为不阻断项） | R5-C |
| R5-A4 | 前 4 轮已被判落地的项是否被本轮改回 | 无回退 = hit | hit | 本轮只动 `export const REPO` 分支的 import 形态；R3-P1-01 的 4 条 `-e`、R3-P1-02 的内联改写与 rg、R2 批次的 commit 粒度与回滚步均在位（抽查 [plan:589](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L589)、[plan:1072](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L1072)、[plan:283-287](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L283-L287)、[plan:729-730](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L729-L730)） | 见各行 |

### P2（4 条，全部「登记」，不阻断交付）

| # | 级别 | 发现 | 证据 | 三态处置 |
|---|---|---|---|---|
| R5-P2-01 | P2 | 守卫实现仍是骨架（第 1–4 轮同项） | [plan:917-928](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L917-L928) | **登记**（spec §6.2 契约 + Task 10 Step 1 的 14 行测试清单兜判别力） |
| R5-P2-02 | P2 | testcase §1 #10「40 行 / 31 文件」与本席复算 32 差 1（第 1 轮 P2-11 同项，testcase 未改） | [testcase:42](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L42) | **登记**（交 testcase 复跑者订正；不影响任何判据） |
| R5-P2-03 | P2 | 内联改写正则只吃「四参（`'..', '..'` 后还有逗号）」形态，二参内联 `join(HERE, '..', '..')` 不改写；有 rg + 「若残留手工改」兜底 | 正则 [plan:284-287](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L284-L287)；兜底 [plan:729-730](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L729-L730)；真实样本 [rule-exec.test.mjs:3420](file:///d:/Seed/retro-skills/scripts/eval/rule-exec.test.mjs#L3420) | **登记**（fail-closed；建议正则尾部放宽到同时吃二参形态） |
| R5-P2-04 | P2 | `refactor-root` 的 import 插入位置假设「最后一条 `import` 是单行」（第 3/4 轮同项）；当前文件集不触发，属潜伏 | 插入逻辑 [plan:288-294](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md#L288-L294) | **登记**（建议加注释限定适用范围） |

**结论：通过 —— P0 = 0、P1 = 0、P2 = 4（全部登记，不阻断）。**

- 判定依据：第 1 轮 5 个 P0、11 个 P1 与第 2–4 轮新增的 1 个 P0、2 个 P1 现已全部清零；最后一处（`export const REPO` 的重复绑定）在本轮改为「只带别名 import + 保留 const 导出」后消除。
- P2 四条均已在报告里给出证据与建议，处置均为「登记」（不采纳、不驳回），交付不再因此阻断。
- 交付后仍需按 plan 复跑的一次性动作（不属审计残留，属实现期判据）：Task 8 Step 7 的 `node --test …/wrap-answer.test.mjs`、Task 11 Step 1a 的语法探针、Task 11 Step 5 的 4 条 `-e` 检索。
- 本席未裁决任何他人分歧；本轮无越界写入（只追加本报告）。

---

## 实现阶段复核（第 6 轮，2026-11-27）

> **本节为追加**：上文第 1–5 轮（plan ↔ spec / testcase 的承接审计）原样保留，不改判、不删行。
>
> **审计对象（本轮换面）**：**实现结果**，不是文档。核 `docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md` 的 AC-01–AC-20 / E-1–E-14、testcase 的 TC 是否**落在真实代码与真实输出里**，以及 `spec-testcase-gate` 五条。
>
> **适用范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`），`HEAD` 工作区状态，`2026-11-27` 这一时点。
> **回答目标**：实现态是否满足 AC-01–AC-20 / E-1–E-14；testcase 是否有用例真实落地；五条 gate 是否全过；P0/P1 是否清零、P2 是否逐条有处置；两个已知偏差（`stamp-dir-name.mjs`、批次边界重写）是否成立。
>
> **取数说明（重要）**：本轮**用户任务书明令「不跑命令——本席无 shell」**，故按「用户 > 规则 > 本席」采纳：本席未执行任何命令、不假称跑过命令。凡命令类判据，一律分两类给证据：① **静态锚**（`path:line` + 原文子串，可由复跑者原样复算）；② **落盘输出**（`tmp/<file>.out:<行号>` + 原文行），并明写「**以 tmp/ 证据文件为准**」。
> **独立性声明**：本席未参与 spec / testcase / plan 编写、未参与本次实现、本轮只读 + 只追加本报告。
> **写入范围**：仅本文件（追加）。未改代码、未改 spec / testcase / plan / gate-record、未写 `progress.md`、未写 `round-check.md`（本轮不是议会轮次，用户任务书指定落点即本文件）。

### 6.0 术语（中文解释非空）

| 术语 | 中文解释 |
|---|---|
| 实现态 | 仓库当前工作区里真实存在的文件与真实产出，而不是 spec / plan 里的描述。 |
| 落盘输出 | 实现期实跑命令后留下的 `tmp/*.out` 文件；本轮只能读它，不能重跑。 |
| 判别力 | 同一条判据在「该红」时确实能红、「该绿」时确实能绿；恒真或恒假都算没有判别力。 |
| 判别性证据 | 两两不同的两份输出；若两份输出逐行相同（除耗时），就不能用来证明两个状态各自成立。 |
| 指纹闭环 | 生成器指纹变了之后，标记文件（`rule-hash.json`）与答案键重签同批更新并留痕（G0.5）。 |
| 回滚腿 | AC-18 里「批 1 / 批 2 / 批 3 各自回滚后仍绿」三条中的一条。 |

### 6-A spec ↔ 实现：AC-01–AC-20 逐条（每题给判定 + 一句理由 + 可复算锚）

| AC | 判据（摘要） | 结论 | 理由（一句） | 证据（path:line 原文子串 / tmp 文件:行） |
|---|---|---|---|---|
| AC-01 | 全量映射覆盖 `scripts/**/*.mjs`，无未归属 | **不过（miss）** | 实数 104 = 99 − 0 + **5 个新增**，而 mapping 只登记 4 个；`stamp-dir-name.mjs` 未入映射/计数 | [scripts/common/lib/stamp-dir-name.mjs:4](file:///d:/Seed/retro-skills/scripts/common/lib/stamp-dir-name.mjs#L4)「`export const STAMP_DIR_NAME_RE = /^\d{14}-[a-z0-9][a-z0-9-]*$/`」；[mapping.md:17](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L17)「另新增 4 个文件（`repo-root.mjs` + 测试、`check-scripts-layout.mjs` + 测试）」；`tmp/final6.out:46`「`scripts-layout ok（104 个文件）`」 |
| AC-02 | 旧目录 `checks/doc/eval/lib/tools` 清空 | **过（hit）** | 守卫 L1 在位且实跑通过；树上一级目录只剩 5 个 owner | [check-scripts-layout.mjs:83](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L83)「`if (existsSync(join(scriptsDir, name))) push('E_LEGACY', ...`」；`tmp/final6.out:46`「`scripts-layout ok（104 个文件）`」（L1 未报违规即旧目录不存在） |
| AC-03 | 目标目录齐 | **过（hit）** | 新增/搬迁目标文件均在位（`repo-root.mjs`、`common/lib/scan.mjs`、`common/doc/md-table.{mjs,test.mjs}` 等） | [repo-root.mjs:1](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.mjs#L1)「`// repo-root.mjs —— 仓库根定位单源（spec §6.1）`」；[doc-name.mjs:24](file:///d:/Seed/retro-skills/scripts/docs-placement/doc/doc-name.mjs#L24)「`import { toPosix, walkFiles } from '../../common/lib/scan.mjs'`」 |
| AC-04 | 公共库测试绿 | **过（hit）** | ② 段 `**/*.test.mjs` 全仓 glob 覆盖之，全局 `# fail 0` | [check-all.mjs:89](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L89)「`spawnSync(process.execPath, ['--test', '--test-reporter=tap', '**/*.test.mjs']`」；`tmp/final6.out:9`「`# fail 0`」 |
| AC-05 | 公共门禁测试绿 | **过（hit）** | 同上；守卫测试文件 18 例在位并被全量测试带上 | `tmp/final6.out:6`「`# tests 1561`」/ `:9`「`# fail 0`」；[check-scripts-layout.test.mjs:18](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L18)「`test('干净仓 → ok', () => {`」 |
| AC-06 | dev-workflow 门禁绿（首行 `tasks N rows R bad 0`、末行 `gate-record ok`） | **过（hit）** | 两条契约行都在落盘输出里出现过 | `tmp/g1.out:1`「`tasks 9 rows 42 bad 0`」、`tmp/g1.out:2`「`gate-record ok（tasks 9；R1/R2/R3/R6/R9 + 上限全过）`」；`tmp/final6.out:32`「`tasks 9 rows 45 bad 0`」 |
| AC-07 | agent-modeling 门禁绿 | **过（hit）** | 两条首行契约均在 | `tmp/final6.out:41`「`command-layer ok`」、`tmp/final6.out:42`「`before-after ok（0 处「先改后记」字样）`」 |
| AC-08 | rule-eval 门禁绿 | **过（hit）** | 两条首行契约均在 | `tmp/final6.out:38`「`machine-paths ok（391 个文件）`」、`tmp/final6.out:45`「`exec-submissions ok（9 run / 9 accepted；legacy 0）`」 |
| AC-09 | rule-eval 入口测试绿 | **过（hit）** | 全仓 `# fail 0` 已含 `rule-eval/{eval,lib}/*.test.mjs` | `tmp/final6.out:9`「`# fail 0`」；[check-all.mjs:89](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L89) 的 `**/*.test.mjs` |
| AC-10 | docs-placement 绿（`命名检查通过（docs）`、`# fail 0`） | **过（hit，附证据缺口）** | 输出契约串与入口路径都在位、测试绿；但 `npm run doc:name` 的实跑输出没有落 tmp（记 P2-03） | [package.json:6](file:///d:/Seed/retro-skills/package.json#L6)「`"doc:name": "node scripts/docs-placement/doc/doc-name.mjs --check docs"`」；[doc-name.mjs:259](file:///d:/Seed/retro-skills/scripts/docs-placement/doc/doc-name.mjs#L259) 原文为 `console.log(...)` 且含字面串「命名检查通过（」；`tmp/final6.out:9`「`# fail 0`」 |
| AC-11 | 入口与调度同步（末行 `check 全部通过`） | **过（hit）** | 收口输出末行即契约串 | `tmp/final6.out:47`「`check 全部通过`」 |
| AC-12 | ① 段覆盖 `scripts/`（探针两步） | **过（hit）** | ① 段扫描面含 `scripts/`；探针红→`check 未通过`，`.test.mjs` 探针不被 ① 误纳（只在 ② 红） | [check-all.mjs:60](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L60)「`const scanDirs = [skillsDir, join(root, 'scripts')]`」；`tmp/probe1.out:5`「`[语法] D:\Seed\retro-skills\scripts\common\lib\zz-syntax-probe.mjs`」+`tmp/probe1.out:62`「`check 未通过`」；`tmp/probe2.out:5`「`① 语法检查通过`」+`tmp/probe2.out:21`「`# fail 1`」 |
| AC-13 | 生成侧与基线（agents / rules / baseline） | **过（hit）** | 主门禁内三条计数齐，且两条显式命令有落盘输出 | `tmp/final6.out:14-16`「`agents 18/18`」「`rules 5/5`」「`baseline 19/19`」；`tmp/b3-agents.out:5`「`baseline 19/19`」；`tmp/b3-baseline.out:5`「`update-baseline: 18 席一致`」 |
| AC-14 | 指纹处理（不含「生成器指纹缺文件」；`rule-changed` 按 G0.5 处理并留痕） | **不过（miss）** | 标记文件仍是迁移前（`evaluatedAt` 11-26）的指纹，与 `fp-before`/`fp-after` 三个值互不相等；`rule-eval-status` 未跑、G0.5 未留痕；且该脚本不在 `npm run check` 链里 | [rule-hash.json:5-6](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/rule-hash.json#L5-L6)「`"generatorSha256": "fbddbc28…"`」「`"evaluatedAt": "2026-11-26T09:45:38.830Z"`」；`tmp/fp-before.txt:1`「`4379a4c6…deadf`」、`tmp/fp-after.txt:1`「`7afe92bd…bcda5e`」；`Grep` `rule-eval-status` 于 [check-all.mjs](file:///d:/Seed/retro-skills/scripts/check-all.mjs) 无命中（原文无此行） |
| AC-15 | 守卫正例（首行 `scripts-layout ok（N 个文件）`、exit 0） | **过（hit）** | 收口输出里即有该行；且探针在场时 N=105（证明扫描面含 `scripts/**`） | `tmp/final6.out:46`「`scripts-layout ok（104 个文件）`」；`tmp/probe1.out:61`「`scripts-layout ok（105 个文件）`」；[check-scripts-layout.mjs:185](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L185) 原文为 `console.log(...)` 且含字面串「scripts-layout ok（」 |
| AC-16 | 守卫负例（旧目录 / 跨 skill / common→skill / 深层推根 / 空面）均 exit 1 | **过（hit）** | 18 例测试逐类覆盖 `E_*` + usage + `--json`，且全量测试 `# fail 0` | [check-scripts-layout.test.mjs:32](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L32)「`test('旧目录 → E_LEGACY'`」、[:44](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L44)「`E_DEP_COMMON_TO_SKILL`」、[:129](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L129)「`E_DEP_SKILL_TO_SKILL`」、[:58](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L58)「`E_EMPTY`」；`tmp/final6.out:9` |
| AC-17 | 根定位单源（生产文件 0 命中；不误抓 `check-all.mjs:37`） | **过（hit）** | 全文检索 3 条命中**全在 `*.test.mjs`**（AC-17 已排除测试面）；生产文件 0 命中；`check-all.mjs:37` 的单层 `'..'` 未被抓 | 命中：[check-scripts-layout.test.mjs:149](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L149)、[:161](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L161)、[rule-exec.test.mjs:3421](file:///d:/Seed/retro-skills/scripts/rule-eval/eval/rule-exec.test.mjs#L3421)；未误抓：[check-all.mjs:37](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L37)「`const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')`」 |
| AC-18 | 批 1/2/3 回滚后 `npm run check` 仍绿 | **不过（miss）** | 三份输出末行都是 `check 全部通过`，但**三份除耗时逐行相同**（1543/159/42），且「批 1 回滚腿」与独立基线 `# tests 1540` 冲突 → 该腿无判别性证据 | `tmp/rr3.out:46` / `tmp/rr2.out:46` / `tmp/rr1.out:46` 均「`check 全部通过`」，三份 `:6` 均「`# tests 1543`」；`tmp/baseline-check.out:6`「`# tests 1540`」；`tmp/b1-check.out:6`「`# tests 1543`」（批 1 提交态=rr2 同值） |
| AC-19 | 旧路径活引用清零（排除 `docs/**`、`deviations.json`、`*.test.mjs`） | **过（hit）** | 四类活目录检索：`skills/` 0 命中、`scripts/` 仅 2 处测试夹具、`tools/` 仅 `deviations.json`、`package.json` 无旧路径 | 检索式 `scripts/(checks\|doc\|eval\|lib\|tools)/`：命中 [check-scripts-layout.test.mjs:37](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L37)「`write(root, 'scripts/eval/x.mjs')`」与 [check-skill-dir-single-source.test.mjs:29](file:///d:/Seed/retro-skills/scripts/common/checks/check-skill-dir-single-source.test.mjs#L29)（均 `*.test.mjs`）；`tools/` 唯一命中 [deviations.json:7](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json#L7)（AC-19 豁免项） |
| AC-20 | spec / testcase 绑定五条 | **过（hit，第 5 条不适用）** | 前四条成立，第 5 条「开卷清单」件未生成 → 不适用（详见 6-E） | 见 6-E 表 |

### 6-B spec ↔ 实现：E-1–E-14 逐条（失败面是否有可观察的落地）

| E | 失败面 | 结论 | 理由（一句） | 证据 |
|---|---|---|---|---|
| E-1 | 旧目录未清 → `E_LEGACY` | **过（hit）** | 守卫有该分支且真实树不触发 | [check-scripts-layout.mjs:83](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L83) + `tmp/final6.out:46` |
| E-2 | 一级目录不在白名单 → `E_OWNER` | **过（hit）** | 用例在位 | [check-scripts-layout.test.mjs:68](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L68)「`test('未知一级目录 → E_OWNER'`」 |
| E-3 | 功能组越界 → `E_GROUP`（两侧） | **过（hit）** | common 侧与 skill 侧各 1 例 | [:80](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L80)「`common 越界功能组`」、[:92](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L92)「`skill 越界功能组`」 |
| E-4 | common import skill → `E_DEP_COMMON_TO_SKILL` | **过（hit）** | 用例 + 实现分支同源 | [:44](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L44)；[check-scripts-layout.mjs:144](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L144)「`push('E_DEP_COMMON_TO_SKILL'`」 |
| E-5 | skill A import skill B → `E_DEP_SKILL_TO_SKILL` | **过（hit）** | 用例 + 实现分支同源 | [:129](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L129)；[check-scripts-layout.mjs:145](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L145) |
| E-6 | 除 `repo-root.mjs` 外用 `'..','..'` → `E_ROOT_DERIVE` | **过（hit）** | 两种起点各 1 例；自豁免在实现里 | [:144](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L144)、[:156](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L156)；[check-scripts-layout.mjs:148](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L148)「`if (basename(abs) === ROOT_HELPER \|\| basename(abs) === SELF) continue`」 |
| E-7 | `repo-root` 找不到 `package.json` → 抛错 | **过（hit）** | 有单元例，断言消息子串 | [repo-root.test.mjs:24](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L24)「`test('findRepoRoot：向上找不到 package.json → 抛错'`」；[repo-root.mjs:12](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.mjs#L12)「`找不到仓库根：从 … 向上未发现 package.json`」 |
| E-8 | 单源守卫自指未改 | **过（hit）** | 自指白名单已指到新路径，门禁绿 | [check-skill-dir-single-source.mjs:17](file:///d:/Seed/retro-skills/scripts/common/checks/check-skill-dir-single-source.mjs#L17)「`rel !== 'scripts/common/checks/skill-dir.mjs'`」；`tmp/final6.out:43`「`skill-dir ok`」 |
| E-9 | 生成器指纹缺文件 → 报 `生成器指纹缺文件` | **过（hit）** | 实现抛点 + 单测（缺文件即抛）都在位 | [generator-fingerprint.mjs:22](file:///d:/Seed/retro-skills/scripts/rule-eval/lib/generator-fingerprint.mjs#L22) 原文为 `throw new Error(...)`，消息体含「生成器指纹缺文件：」；[generator-fingerprint.test.mjs:31](file:///d:/Seed/retro-skills/scripts/rule-eval/lib/generator-fingerprint.test.mjs#L31)「`test('缺文件 → 抛错并点名'`」 |
| E-10 | 生成物漂移（agent / rule / baseline） | **过（hit）** | 三条生成侧门禁全绿 | `tmp/final6.out:14-16`「`agents 18/18`」「`rules 5/5`」「`baseline 19/19`」 |
| E-11 | 历史 `docs/**` 旧路径**不算失败** | **过（hit）** | 守卫只 `walk(scriptsDir)`，不扫 `docs/**` | [check-scripts-layout.mjs:74](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L74)「`walk(scriptsDir, files, readErrors)`」 |
| E-12 | 测试相对路径未更新 → `node --test` 红 | **过（hit，带残留）** | 全量 `# fail 0`，但 `rule-exec.test.mjs:3421` 的 `cwd` 已变义（记 P1-03） | `tmp/final6.out:9`「`# fail 0`」；[rule-exec.test.mjs:3421](file:///d:/Seed/retro-skills/scripts/rule-eval/eval/rule-exec.test.mjs#L3421)「`cwd: join(HERE, '..', '..')`」 |
| E-13 | `check-migration-contract.test.mjs` 保留并改 `repo-root` | **过（hit）** | 文件在、且 `ROOT = REPO` | [check-migration-contract.test.mjs:10](file:///d:/Seed/retro-skills/scripts/common/checks/check-migration-contract.test.mjs#L10)「`import { REPO } from '../lib/repo-root.mjs'`」、[:13](file:///d:/Seed/retro-skills/scripts/common/checks/check-migration-contract.test.mjs#L13)「`const ROOT = REPO`」 |
| E-14 | 空扫描面 → `E_EMPTY`、exit 1 | **过（hit）** | 实现提前返回只报 `E_EMPTY`，用例断言 exit 1 | [check-scripts-layout.mjs:76-78](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L76-L78)「`if (files.length === 0) return { files: 0, violations: [{ code: 'E_EMPTY'`」；[:58](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L58) |

### 6-C testcase ↔ 实现（TC 是否有用例真实落在实现里）

| 覆盖块 | 结论 | 理由（一句） | 证据 |
|---|---|---|---|
| TC-005–TC-021 守卫判别力 | **过（hit）** | 实现里 18 个 `test(...)`：`E_LEGACY` / `E_OWNER` / `E_GROUP`×2 / `E_ROOT_FILE` / `E_NAME` / `E_DEP_SKILL_TO_SKILL` / `E_DEP_COMMON_TO_SKILL` / `E_ROOT_DERIVE`×2 / `E_READ` / `E_EMPTY` / usage×2 / `--json` / 3 个正例 | [check-scripts-layout.test.mjs:18,32,44,58,68,80,92,105,117,129,144,156,168,180,194,211,222,235](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L18)（18 行 `test(`）；`tmp/final6.out:9` 全绿 |
| TC-022 / TC-024 / TC-025（repo-root 3 例） | **过（hit）** | 任意深度、抛错、最近祖先三条都有同名用例 | [repo-root.test.mjs:12](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L12)、[:24](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L24)、[:34](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L34) |
| TC-023（`REPO` 等于仓根）/ TC-026（空格与盘符） | **不过（miss）** | 实现里 `repo-root.test.mjs` **只 import 了 `findRepoRoot`**，没有断言 `REPO`、也没有空格/盘符用例 → 两例无落点（记 P2-02） | [repo-root.test.mjs:7](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L7)「`import { findRepoRoot } from './repo-root.mjs'`」；testcase 对应行 [testcase:430](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L430)、[testcase:460](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L460)「`repo-root.test.mjs::空格与盘符`」 |
| TC-027（AC-17 宽式检索 0 命中） | **过（hit）** | 生产文件 0 命中；宽度已收窄（排除 repo-root 自身） | 见 6-A AC-17 行；[testcase:466](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L466) 的检索式 |
| TC-031 / TC-032 / TC-033（① 段覆盖面探针） | **过（hit，以 tmp 证据为准）** | 探针一旦出现即被 ① 抓；`.test.mjs` 探针不被 ① 误纳（只在 ② 红） | `tmp/probe1.out:5` + `:62`；`tmp/probe2.out:5` + `:21`；`tmp/probe1.out:61`「`scripts-layout ok（105 个文件）`」 |
| TC-047 / TC-048（批次边界与回滚） | **不过（miss，部分）** | 三个批次指针存在（口径=1 批 1 commit），但回滚三份输出不可区分、批 1 腿与基线冲突（记 P1-01） | `tmp/batch1.sha:1`「`c4a6ea5a…36ae`」、`tmp/batch3.sha:1`「`5e8f3ef9…4efb`」；`tmp/rr1.out:6` / `tmp/rr2.out:6` 同「`# tests 1543`」 |
| TC-052（指纹缺文件抛错）/ TC-053（前后必须不等） | **过（hit）** | 缺文件有单测；迁移前后指纹两份文件值不等 | [generator-fingerprint.test.mjs:31](file:///d:/Seed/retro-skills/scripts/rule-eval/lib/generator-fingerprint.test.mjs#L31)；`tmp/fp-before.txt:1` ≠ `tmp/fp-after.txt:1` |
| TC-055 / TC-059 / TC-081（`deviations.json` sha 不变 / 生成物 diff 只许路径 / `.session` 零改动） | **不适用（na）** | 三者都是 `git` 侧判据，本席无 shell、tmp 里也没有对应 diff 落盘 → 无法判定；**以 tmp 证据为准**只能得到间接支撑（生成侧门禁全绿） | `tmp/final6.out:14-16`；[deviations.json:7](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json#L7)（仍含旧路径，符合「不改」） |
| 总数口径（testcase §6.1 的 85 例） | **过（hit）** | §6.1 表行 131 = 85 验收 + 46 非验收，与第 1 轮复算一致 | 检索 `^\| TC-\d{3} \|` 于 testcase = **131** 行；[testcase:1071](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L1071)「`### 6.1 用例总表（85 行…`」 |

### 6-D spec-testcase-gate 五条（本轮逐条勾选）

| # | 判据 | 结论 | 证据 |
|---|---|---|---|
| 1 | 文件存在 + 命名 = spec 去 `.md` 加 `-testcase.md` | **过（hit）** | spec `docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md` 与 testcase `…-design-testcase.md` 同目录并存（两文件均 Read 通） |
| 2 | 编写者独立（≠ spec 作者 ≠ 施工者 + 独立性声明） | **过（hit）** | [testcase:5-6](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L5-L6)「**编写者**：`senior-sdet`…**独立性声明**：**未参与 spec 编写、未参与实现、在独立上下文编写**」 |
| 3 | 五要素齐 + 负例/边界 ≥ 正例 + 总表指回 spec 节 | **过（hit）** | [testcase:1210](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L1210)「计入最终验收 **84** 例（85 − TC-028）；负 + 边界 = **46** ≥ 正 **36**」；表行 131 = 85 + 46 复算一致 |
| 4 | spec 外链（测试节只写「测什么/为什么」+ 用例文件路径） | **过（hit）** | [spec:424](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L424)「**测试用例文件**：`docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md`」 |
| 5 | 一起送审（开卷清单含两份） | **不适用（na）** | 本任务 `.session/reviews/2026-11-27-scripts-ownership-regroup/` 只有 `impact-sheet.md`（scope-sweep 用），**没有**议会开卷清单件；不适用 ≠ 不合格 |

### 6-E 两个已知偏差的定性（用户点名必核）

**偏差 1：新增 `scripts/common/lib/stamp-dir-name.mjs`（不在原 98 对映射内）**

| 子项 | 结论 | 证据 |
|---|---|---|
| ① 该常量只有一份实现 | **过（hit）** | 全文检索 `STAMP_DIR_NAME_RE` 共 8 行：唯一**定义**在 [stamp-dir-name.mjs:4](file:///d:/Seed/retro-skills/scripts/common/lib/stamp-dir-name.mjs#L4)「`export const STAMP_DIR_NAME_RE = /^\d{14}-[a-z0-9][a-z0-9-]*$/`」；`doc-name.mjs` 只做再导出（[:36](file:///d:/Seed/retro-skills/scripts/docs-placement/doc/doc-name.mjs#L36)「`export { STAMP_DIR_NAME_RE }`」），`check-gate-record.mjs` 只做别名（[:19](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L19)「`export const TASK_DIR_RE = STAMP_DIR_NAME_RE`」），其余命中为 docs 历史件 |
| ② 两个消费方都从 common 取 | **过（hit）** | [doc-name.mjs:26](file:///d:/Seed/retro-skills/scripts/docs-placement/doc/doc-name.mjs#L26)「`import { STAMP_DIR_NAME_RE } from '../../common/lib/stamp-dir-name.mjs'`」；[check-gate-record.mjs:13](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/check-gate-record.mjs#L13) 同串 |
| ③ 行为 / 输出契约未变 | **过（hit，附口径说明）** | 正则体与仓内既有的同形判据一致（[doc-name.mjs:30](file:///d:/Seed/retro-skills/scripts/docs-placement/doc/doc-name.mjs#L30)「`/^\d{14}-[a-z0-9][a-z0-9-]*\.md$/`」、[index.md:201](file:///d:/Seed/retro-skills/docs/prd/20261105160504-devworkflow-signoff-dir/index.md#L201)「`^\d{14}-[a-z0-9][a-z0-9-]*$`」）；两条输出契约串与实测输出对齐——`tmp/g1.out:2`「`gate-record ok（tasks 9；…）`」+ `tmp/g1.out:1`「`tasks 9 rows 42 bad 0`」；`doc:name` 侧契约串在 [doc-name.mjs:259](file:///d:/Seed/retro-skills/scripts/docs-placement/doc/doc-name.mjs#L259)，但其**实跑输出未落 tmp**（记 P2-03）；两文件各自测试随全量测试绿（`tmp/final6.out:9`「`# fail 0`」） |
| ④ 该文件是否被登记 | **不过（miss）** | mapping 只登记 4 个新增（[mapping.md:17](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L17)），无 `stamp-dir-name` 行；但 [impact-sheet.md:49](file:///d:/Seed/retro-skills/.session/reviews/2026-11-27-scripts-ownership-regroup/impact-sheet.md#L49) 的批 3 改动面**已列**该文件 → 缺陷只在 mapping 侧（记 P2-01） |

**定性**：该偏差**设计上必要且实现正确**（L5 禁「skill A import skill B」，上移 common 是唯一不破 L5 的做法）；**唯一缺口是对账文档少 1 行**，不影响运行时行为、不影响守卫（`scripts-layout ok（104 个文件）`）。

**偏差 2：批次提交边界被重写（批 1 补入 `scripts/checks|doc|eval` 的消费方 import 更新）**

| 子项 | 结论 | 证据 |
|---|---|---|
| 原始失败的留痕 | **过（hit）** | `tmp/rb2.out:20`「`# Error [ERR_MODULE_NOT_FOUND]: Cannot find module 'D:\Seed\retro-skills\scripts\lib\scan.mjs' imported from D:\Seed\retro-skills\scripts\checks\check-machine-paths.mjs`」→ 与偏差描述完全一致（批 1 树里消费方仍 import 已搬走的 `lib/scan.mjs`） |
| 重写后批 3 回滚腿 | **过（hit）** | `tmp/rr0.out:6`「`# tests 1561`」+ `:46`「`scripts-layout ok（104 个文件）`」→ 回滚批 3 后 `tmp/rr3.out:6`「`# tests 1543`」且无 `scripts-layout` 行（守卫随批 3 一起回滚，差 18 例 = 守卫测试 18 个 `test(`），末行 `:46` 仍「`check 全部通过`」 |
| 重写后批 2 回滚腿 | **过（hit，弱）** | `tmp/rr2.out:6`「`# tests 1543`」+ `:46`「`check 全部通过`」；但批 2 只搬文件、不改测试数，与 rr3 数字相同 → 数字无法区分，只能以「末行绿」为准 |
| 重写后批 1 回滚腿 | **不过（miss）** | `tmp/rr1.out:6`「`# tests 1543`」与 rr2 **逐行相同**（仅 `:13` 耗时不同），而独立基线为 `tmp/baseline-check.out:6`「`# tests 1540`」、批 1 提交态为 `tmp/b1-check.out:6`「`# tests 1543`」→ rr1 的数字等于**批 1 提交态**而非基线，说明该腿要么 revert 未生效、要么取样取在批 1 态 → 无判别性（记 P1-01） |
| 与「每批一个 commit」是否自洽 | **过（hit）** | 三个批次指针齐（[batch1.sha:1](file:///d:/Seed/retro-skills/tmp/batch1.sha#L1)、[batch2.sha:1](file:///d:/Seed/retro-skills/tmp/batch2.sha#L1)、[batch3.sha:1](file:///d:/Seed/retro-skills/tmp/batch3.sha#L1)），且批内收口有逐批输出（`b1-check.out:6`=1543 → `b2-check.out:6`=1543 → `b3a-check.out:6`=1543 → `b3-check.out:6`=1561）；基线 1540 → 批 1 的 1543 差值 3 = `repo-root.test.mjs` 的 3 个 `test(`（批 1 引入），**因此「批 1 真被 revert」应回到 1540**；rr1 仍为 1543 佐证的是**取样点错位**（取在批 1 态），不是「多一个 commit」 |

**定性**：偏差 2 的**处置本身成立**（消费方 import 已并入批 1，批 3 / 批 2 回滚绿有落盘证据；原始失败有留痕）；**但「三批各自回滚均绿」这条结论只被 2 条腿支持**，批 1 腿的输出与批 1 提交态同值、与基线冲突 → 需补一条可区分的证据（见 P1-01 的修法）。

### 6-F P0 / P1 / P2 与处置

**P0 = 0 条**（无一条会让实现必错 / 无法执行 / 违反硬约束：收口 `check 全部通过`，守卫 104 文件通过，18 例守卫测试与 3 例根定位测试全绿）。

**P1 = 3 条**

| # | 级别 | 发现 | 证据 | 修法建议 |
|---|---|---|---|---|
| P1-01 | P1 | **AC-18「批 1 回滚腿」无判别性证据**：rr1 与 rr2 除耗时逐行相同（1543/159/42），且与独立基线 1540 冲突 | `tmp/rr1.out:6`「`# tests 1543`」、`tmp/rr2.out:6` 同值；`tmp/baseline-check.out:6`「`# tests 1540`」；`tmp/b1-check.out:6`「`# tests 1543`」 | 重做批 1 回滚腿：`git worktree add tmp/wt-b0 <batch1 的父提交>` → 在 worktree 里跑 `npm run check` → 落 `tmp/rr1b.out`，期望 `# tests 1540` + 末行 `check 全部通过`；并把三腿的 `git rev-parse HEAD` 一并落盘，避免再次出现「同值三份」 |
| P1-02 | P1 | **AC-14 指纹闭环未核实**：`rule-hash.json` 仍是迁移前（`evaluatedAt` 2026-11-26）的指纹，与 fp-before / fp-after 三值互异；`rule-eval-status` 无落盘输出，G0.5 处置与留痕（gate-record / deviations）都没有；该脚本也不在 `npm run check` 链里 | [rule-hash.json:5-6](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/rule-hash.json#L5-L6)「`"generatorSha256": "fbddbc28…"`」「`"evaluatedAt": "2026-11-26T09:45:38.830Z"`」；`tmp/fp-before.txt:1`「`4379a4c6…`」、`tmp/fp-after.txt:1`「`7afe92bd…`」；[generator-fingerprint.mjs:16-24](file:///d:/Seed/retro-skills/scripts/rule-eval/lib/generator-fingerprint.mjs#L16-L24)（哈希含**相对路径串**，故搬迁必然改值） | 跑一次 `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion` 落 `tmp/rr-status.out`：若报 `rule-changed`，按 G0.5（`rule-clean --if-rule-changed --yes` → `rules:apply` → 重签答案键 → `--reopen`）处置，并在 gate-record ③ 行与 deviations 留痕；若已绿，则把该输出作为 AC-14 证据落盘 |
| P1-03 | P1 | **测试侧根定位残留一处**：`rule-exec.test.mjs` 已 import `REPO`（:45），但 `:3421` 仍用 `join(HERE, '..', '..')` 作 `cwd`；文件已搬到 `scripts/rule-eval/eval/`，该表达式现在指向 `scripts/rule-eval`（迁移前指向仓库根）→ 绿而语义漂移，spec §6.1「其它脚本 / 测试一律 import `REPO`」未落实 | [rule-exec.test.mjs:3421](file:///d:/Seed/retro-skills/scripts/rule-eval/eval/rule-exec.test.mjs#L3421)「`cwd: join(HERE, '..', '..')`」；[:45](file:///d:/Seed/retro-skills/scripts/rule-eval/eval/rule-exec.test.mjs#L45)「`import { REPO } from '../../common/lib/repo-root.mjs'`」；`tmp/final6.out:9`「`# fail 0`」（未报红，故不会被 ② 段抓住） | 改为 `cwd: REPO`；并在 AC-17 的检索式旁加一条**测试面**检索（`--glob '**/*.test.mjs'`，期望仅剩守卫夹具 2 处），避免同类残留再次逃过判据 |

**P2 = 5 条（逐条三态）**

| # | 级别 | 发现 | 证据 | 处置 |
|---|---|---|---|---|
| P2-01 | P2 | mapping / spec §15 少登记 1 个新增文件（`stamp-dir-name.mjs`），使 AC-01 无法用 mapping 复算 | [mapping.md:17](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L17)；[stamp-dir-name.mjs:4](file:///d:/Seed/retro-skills/scripts/common/lib/stamp-dir-name.mjs#L4) | **修**：mapping §1 增 1 行（`（新增）` + `scripts/common/lib/stamp-dir-name.mjs` + `14 位时间戳目录名单源`），并把 mapping:17 / spec §15 的「新增 4 个」改「新增 5 个」 |
| P2-02 | P2 | testcase 两例无落点：TC-023（`REPO` 等于仓根）、TC-026（空格与盘符） | [repo-root.test.mjs:7](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L7)（只 import `findRepoRoot`）；[testcase:430](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L430)、[:460](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md#L460) | **修**：`repo-root.test.mjs` 补 2 例（`assert.equal(REPO, findRepoRoot())`；临时目录含空格 → `path.isAbsolute` + 不含 `%20`/`file://`） |
| P2-03 | P2 | 两条 CLI 契约没有落盘证据：`npm run doc:name`、`rule-eval-status`（AC-10 / AC-14 都依赖它们） | [doc-name.mjs:259](file:///d:/Seed/retro-skills/scripts/docs-placement/doc/doc-name.mjs#L259)；`tmp/` 检索「命名检查通过」无命中 | **修**：两条命令各落一份 `tmp/*.out`（`doc-name.out` / `rr-status.out`），并在 gate-record ③ 证据格引用 |
| P2-04 | P2 | 三条 `git` 侧判据无留证：TC-059（生成物 diff 只许路径串）、TC-055（`deviations.json` sha 不变）、TC-081（`.session` 零改动）；gate-record ③ 行还写了 `git status --short` 空但无落盘 | [gate-record.md:40](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L40)「`git status --short` 空」；`tmp/` 无对应 diff / status 文件 | **登记**（不阻断：生成侧门禁 `agents 18/18 / rules 5/5 / baseline 19/19` 已间接兜住漂移；建议在签字前补 3 份 diff 落盘） |
| P2-05 | P2 | 违规输出的流序与 spec 字面不一致：spec 表写「有违规 → **stdout 首行** `scripts-layout fail（M 处）`」，实现是先把逐条 `[scripts-layout] …` 打 stderr、最后才打 fail 行；单看 stdout 首行成立，但复跑者若 `2>&1` 合并，首行会是违规行 | [check-scripts-layout.mjs:188-189](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.mjs#L188-L189) 第 188 行 `console.error(...)` 逐条打 `[scripts-layout] …`，第 189 行 `console.log(...)` 打 `scripts-layout fail（`；[spec:232](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L232) | **登记**（口径风险，非缺陷）；建议 spec §6.2 加一句「stderr 违规行可与 stdout 交错，判据只看 stdout 首行」，或实现改为先打 fail 行 |

> 说明：本轮 **P0/P1 问题项非空**（P1 = 3），故席卡「问题项为空时必须显式写『全过、无问题』」两条（正文 / 附录）**不适用**，此处显式记「不适用：问题项非空」。

### 6-G 席卡清单 8 条（本轮适用性）

| # | 条目 | 结论 | 理由 / 证据 |
|---|---|---|---|
| 1 | 审计席卡：卡片合规核对（字段齐 / 解法非空 / 引句非空） | **不适用（na）** | 本轮是实现阶段复核，未产生新的问题卡；第 1–5 轮问题卡已在各自章节核过（不重复核） |
| 2 | 审计席卡：级别匹配核对（冲突证据 ≥2、触发序列非空） | **不适用（na）** | 同上：本轮无新卡，级别只做沿用（P0/P1/P2 定义见 6.0 术语） |
| 3 | 审计席卡：答辩合规核对（判定非空 / 修法落点非空） | **不适用（na）** | 本轮无答辩环节（不是议会轮次） |
| 4 | 审计席卡：计数一致核对（求和 = 卡片数） | **过（hit）** | 本轮计数复算：spec 判据行 34 = AC 20 + E 14（检索 `^\| AC-\d{2} \|` 与 `^\| E-\d+ \|` 合计命中 34）；testcase 表行 131 = 85 + 46 |
| 5 | 审计席卡：轮际对账核对（承诺全部在本轮清单） | **过（hit）** | 第 5 轮列的三项「交付后一次性动作」本轮逐条核到：探针（`tmp/probe1.out:5` / `probe2.out:5`）、`wrap-answer` 测试（`tmp/final6.out:9` `# fail 0`）、4 条 `-e` 检索（本席复跑等价检索式，生产文件 0 命中） |
| 6 | 审计席卡：落点真实核对（`scs check landings --ledger`） | **不适用（na）** | 用户任务书明令本席无 shell、不跑命令 → 该命令不可用；改以人工锚点抽查完成（6-A / 6-B 每行均给 `path:line` + 原文子串） |
| 7 | 审计席卡：证据复算核对（记录输出首行 = 实际输出首行） | **过（hit）** | `tmp/` 各份 `# tests` 逐份对齐：`baseline-check.out:6`=1540 → `b1-check.out:6`=1543 → `b3-check.out:6`=1561 → `rr0.out:6`=1561 → `rr3.out:6`=1543；差值 3 = `repo-root.test.mjs` 的 3 个 `test(`，差值 18 = 守卫测试 18 个 `test(`，两处均可复算 |
| 8 | 审计席卡：转录核对（gate-record 摘句行号） | **过（hit）** | [gate-record.md:40](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L40) 摘句「`# tests 1561`」= `tmp/final6.out:6`、「`scripts-layout ok（104 个文件）`」= `tmp/final6.out:46`，逐字一致；同句「`git status --short` 空」无落盘（已并入 P2-04） |

### 6-H 结论

**实现阶段：有条件不通过（AC 17 过 / 3 不过；E 14 全过；P0 = 0、P1 = 3、P2 = 5）。**

- AC 判定：**20 条里 17 条过，AC-01 / AC-14 / AC-18 三条不过**（对应 P2-01 / P1-02 / P1-01）；AC-20 的第 5 条不适用（无开卷清单），故 AC-20 计为「过（4/5 条成立）」。
- E 判定：**E-1–E-14 全过**（14/14），其中 E-12 带 1 处残留（P1-03）。
- gate 五条：**1–4 全过，第 5 条不适用**（无议会开卷清单件，`.session/reviews/…/` 只有 `impact-sheet.md`）。
- 两个偏差的定性：**偏差 1 设计必要、实现正确，只差 mapping 一行**；**偏差 2 的处置成立（原始失败有留痕、批 2/批 3 回滚绿有证据），但「批 1 回滚绿」这条腿无判别性证据**。
- 不判「通过」的理由：三条不过项都落在 spec §9 的硬验收（全量映射对账、指纹 G0.5、三批回滚）上；其中 P1-01 / P1-02 是**证据/闭环缺口**，P1-03 是**残留代码**，都不是「实现算错」→ 不属于 P0。
- 本席未裁决任何他人分歧、未处置任何越界后果（本轮无越界写入）。

### 6-I 打回清单（实现阶段，4 项）

| # | 必修项 | 对应发现 | 复审判据 |
|---|---|---|---|
| 1 | 补「批 1 回滚腿」的可区分证据（worktree 到 batch1 父提交 + `npm run check`） | P1-01、AC-18 | 新落盘的 rr1b 输出出现 `# tests 1540` 且末行 `check 全部通过` |
| 2 | 跑 `rule-eval-status` 并按 G0.5 处置 + 留痕；输出落盘 | P1-02、AC-14 | `tmp/rr-status.out` 无 `生成器指纹缺文件`；gate-record ③ 行含该证据 |
| 3 | `rule-exec.test.mjs:3421` 的 `cwd` 改用 `REPO`，并加测试面检索自检 | P1-03、E-12 | 测试面检索只剩守卫夹具 2 处；`# fail 0` 不变 |
| 4 | mapping 增 `stamp-dir-name.mjs` 一行并把「新增 4 个」改「5 个」；补 TC-023 / TC-026 两例 | P2-01、P2-02、AC-01 | mapping 检索 `stamp-dir-name` 有命中；`repo-root.test.mjs` 出现 `REPO` 断言与空格用例 |

> 复审口径（若开第 7 轮）：只看上表 4 项是否落地 + P0/P1 是否清零；P2-04 / P2-05 只需保留处置结论。

---

## 实现阶段复审（第 7 轮，2026-11-27）

> **本节为追加**：第 1–6 轮原样保留，不改判、不删行。
>
> **复审对象**：第 6 轮打回清单 4 项（P1-01 / P1-02 / P1-03 / P2-01 / P2-02 / P2-03）的**落盘证据**，以及当前 HEAD 的最终收口输出。
> **适用范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`），`HEAD` 工作区状态，`2026-11-27` 时点。
> **回答目标**：第 6 轮的 P1 是否清零、P2 是否逐条有处置结论；本轮能否判「P0/P1 = 0」。
> **取数说明**：仍然**只读、不跑命令**（用户任务书约束）。证据只有两类：`path:line` + 原文子串；`tmp/<file>:<行号>` + 原文行。凡「本席不能复核」的，明写缺什么，不代为断言。
> **独立性声明**：本席未参与本轮修复，只读 + 只追加本节。

### 7.0 术语（中文解释非空）

| 术语 | 中文解释 |
|---|---|
| 关闭 | 第 6 轮点名的缺陷，本轮给出了可复算证据且判据成立；有保留条件时写「过（附条件）」。 |
| 态身份 | 某份输出到底取自哪棵树；数字相同不能代替态身份，须由 commit 指针或树清单固定。 |
| 父提交态 | 批 1 的前一个提交所在的树；本任务用它替代「回滚批 1 之后」的树。 |
| 空判 | 判据在实现上恒真（无论状态如何都通过），因此不构成证据。 |
| 数字链 | 从基线到 HEAD 的用例数逐跳变化，用来核对每一步都有解释了增量。 |

### 7-A 第 6 轮三条 P1 的关闭判定

| # | 第 6 轮发现 | 本轮判定 | 理由（一句） | 证据（path:line 原文子串 / tmp 文件:行） |
|---|---|---|---|---|
| P1-01 | AC-18「批 1 回滚腿」无判别性证据（rr1 ≡ rr2，且与基线 1540 冲突） | **过（hit，附口径条件）** | **第 6 轮的「冲突」是本席误判**：1540 是「repo-root 提交之前」的基线，而批 1 的父提交 `d067c1f0` 已含 repo-root 的 3 条测试 → S0 本应为 1543，rr1 的 1543 不再与任何基线矛盾；新证据 `s0-check.out` 在父提交态为绿，批 1 / 批 2 腿（rr2 / rr3）也绿，AC-18 三条腿齐 | `tmp/s0-check.out:6`「`# tests 1543`」+ `:46`「`check 全部通过`」；`tmp/baseline-tests.txt:1`「`# tests 1540`」；[repo-root.test.mjs:12](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L12) 起的 3 条 `test(`（S0 时的 3 条）；`tmp/rr2.out:6`「`# tests 1543`」、`tmp/rr3.out:6`「`# tests 1543`」；三个批次指针与用户给的链一致：[batch1.sha:1](file:///d:/Seed/retro-skills/tmp/batch1.sha#L1)「`c4a6ea5ae18ec02b0976845b78933b026c5036ae`」、[batch2.sha:1](file:///d:/Seed/retro-skills/tmp/batch2.sha#L1)「`9f02276dfd7836d156ecd4f8c097d0f0b44146a1`」、[batch3.sha:1](file:///d:/Seed/retro-skills/tmp/batch3.sha#L1)「`5e8f3ef9f883264bf3bf1d22ac5dfdbf1cc74efb`」 |
| P1-02 | AC-14 指纹未闭环（marker 仍旧值、G0.5 无留痕） | **不过（miss，未关闭）** | 留痕补上了（迁移前/后 sha + 原因 + 「不触发 G0.5」理由都在位），但**引用的 status 结论对指纹是空判**：`matches` 只比规则正文 sha（`rule-eval-state.mjs:47`），生成器指纹不在该 CLI 的状态机里；且 `rule-hash.json` 的 `generatorSha256` 仍是 11-26 旧值 → 下一次 `rule-report` 的指纹门会 `exit 2` | [gate-record.md:42-50](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L42-L50)（新增小节原文：「`state: evaluated-fail`、`marker: present=true … matches=true`；**未出现** `rule-changed`」）；[rule-eval-state.mjs:47](file:///d:/Seed/retro-skills/scripts/rule-eval/lib/rule-eval-state.mjs#L47)「`matches: Boolean(m.marker && ruleSha && m.marker.sha256 === ruleSha)`」；[rule-hash.json:5-6](file:///d:/Seed/retro-skills/tools/docgen/models/rules/jsons/evidence-before-conclusion/rule-hash.json#L5-L6)「`"generatorSha256": "fbddbc28…"`」「`"evaluatedAt": "2026-11-26T09:45:38.830Z"`」；[rule-report.mjs:1704](file:///d:/Seed/retro-skills/scripts/rule-eval/eval/rule-report.mjs#L1704)「`if (cur !== marker.generatorSha256) throw failReport(2, '生成逻辑已变：--abandon 后 rules:apply + 重签')`」；`tmp/fp-after.txt:1`「`7afe92bd…bcda5e`」；`tmp/` 检索 `evaluated-fail\|matches=true` 在 `*.out` 中 **0 命中**（status 输出未落盘） |
| P1-03 | `rule-exec.test.mjs` 残留 `join(HERE,'..','..')` 作 cwd | **过（hit）** | 该行已改 `cwd: REPO`，且「测试面检索只剩守卫夹具 2 处」的自检口径成立 | [rule-exec.test.mjs:3421](file:///d:/Seed/retro-skills/scripts/rule-eval/eval/rule-exec.test.mjs#L3421)「`{ cwd: REPO, encoding: 'utf8', env })`」；全 `scripts/**` 检索 `(resolve\|join)\((HERE\|dirname(fileURLToPath(import.meta.url))), '\.\.', '\.\.'` 只剩 [check-scripts-layout.test.mjs:149](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L149) 与 [:161](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L161) 两条夹具；`tmp/final8.out:9`「`# fail 0`」 |

**P1-02 仍差什么（写清，不放水）**：
1. 一条 `rule-eval-status` 的**落盘输出**（现在只有 gate-record 的转述，`tmp/` 里无此文件）；
2. 一句**能证明指纹关系**的数：例如「`marker.generatorSha256 = fbddbc28…`，当前 `generatorFingerprint().sha256 = 7afe92bd…`，二者不等 → 下次 `--init` 将 `exit 2`」——现在 gate-record 只写「未出现 `rule-changed`」，而 `rule-changed` 由 `matches`（规则正文）决定，与指纹无关，读表者会误以为指纹已核；
3. 「G0.5 推迟」的**处置依据**：spec §6.5 原文要求「按 G0.5 流程…并在 gate-record 记录」，现在只做到「记录」，未记录「为何可以不做」的裁定来源（用户裁定 / spec 变更），也未落 `deviations.json`。

### 7-B 第 6 轮 P2 的处置核对（+ 本轮新发现）

| # | 第 6 轮 P2 | 本轮结论 | 证据 |
|---|---|---|---|
| P2-01 | mapping 少 1 个新文件 | **部分关闭 → 仍开（修）** | 行已补：[mapping.md:40](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L40)「`（新增） \| scripts/common/lib/stamp-dir-name.mjs \| 14 位时间戳目录名正则单源…`」；表内「（新增）」行复算 **5** 行（检索 `^\| （新增）` 命中 5）。**但计数句未改**：[mapping.md:17](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L17)「另新增 4 个文件（`repo-root.mjs` + 测试、`check-scripts-layout.mjs` + 测试）」、[spec:537](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L537)「新增 4 个（…）」→ 与 5 行自相矛盾 |
| P2-02 | TC-023 / TC-026 无落点 | **关闭（修）** | [repo-root.test.mjs:48](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L48)「`test('REPO：仓内取到的值就是仓库根（含 package.json）'`」、[:56](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L56)「`test('REPO：绝对路径（含盘符）且不含 URL 编码 %20'`」；含空格夹具 [:63](file:///d:/Seed/retro-skills/scripts/common/lib/repo-root.test.mjs#L63)「`const root = join(base, 'with space', 'repo')`」；文件现 5 条 `test(`；`tmp/final8.out:6`「`# tests 1563`」（较 1561 恰 +2，与新增两条一致）。附注：TC-023 的判据用「`REPO` 的 `package.json` 存在 + 从 `scripts/` 下再求根仍等于 `REPO`」替代了 testcase 原文的 `git rev-parse --show-toplevel` —— 口径替换，等价性可接受 |
| P2-03 | `doc:name` / `rule-eval-status` 两条 CLI 无落盘 | **仍开（修）** | 本轮落盘的是**守卫 CLI** 四种态（`tmp/layout-ok.out`「`scripts-layout ok（104 个文件）`」、`tmp/layout-fail.out`「`scripts-layout fail（2 处）`」+ `tmp/layout-fail.err` 含 `E_LEGACY`/`E_OWNER`、`tmp/layout-usage.out`「`scripts-layout usage: 未知参数 --bogus`」+ `tmp/layout-usage.err` 空、`tmp/layout-json.out`「`"files": 104`」）；`tmp/` 检索「命名检查通过」与 `rule-eval-status` 的实跑输出**均 0 命中** |
| P2-04 | 三条 `git` 侧判据无留证（TC-055/059/081、`git status --short` 空） | **仍开（登记）** | [gate-record.md:40](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L40) 仍写「`git status --short` 空」；`tmp/` 无 `status` / `diff` 落盘（Glob `tmp/*.{txt,err,log,json,stat}` 未见对应件） |
| P2-05 | 违规输出的流序与 spec 字面不一致 | **关闭（证据已自证）** | 分离流下契约成立：`tmp/layout-fail.out:1`「`scripts-layout fail（2 处）`」是 stdout 首行，违规行在 `tmp/layout-fail.err:1`「`[scripts-layout] E_LEGACY scripts/eval: …`」与 `:8`「`[scripts-layout] E_OWNER scripts/eval: …`」；剩余仅「spec 加一句说明」的措辞建议，降为建议 |
| R7-P2-01 | （新）gate-record ③ 行摘句过期：写 `# tests 1561`，HEAD 为 1563 | **修** | [gate-record.md:40](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L40)「`# tests 1561` / `# fail 0`」vs `tmp/final8.out:6`「`# tests 1563`」 |
| R7-P2-02 | （新）`scope-sweep --check` 无落盘输出 | **登记** | `tmp/` 检索 `sweep ok` **0 命中**；间接支撑：`.session/reviews/2026-11-27-scripts-ownership-regroup/impact-sheet.md` 的 mtime 晚于 [mapping.md](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md)（Glob `**/{mapping.md,impact-sheet.md}` 排序：impact-sheet 在前），故「清单早于被扫文件」这条不成立；但命中数未超基线一项仍无落盘 |
| R7-P2-03 | （新）AC-18 的证据口径是「父提交态」而非 spec §7.3 的 `git revert <batch-commit>` | **登记** | spec 原文 [spec:345](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L345)「每批一个独立 commit；回滚用 `git revert <batch-commit>`，不用 `git reset --hard`」；本轮证据 = `tmp/s0-check.out`（父提交态），未做 revert 演练 → 建议把该口径写进 gate-record ③，或补一次 worktree revert |

### 7-C 数字链复算（各跳都有解释）

| 节点 | 用例数 | 增量 | 解释 | 证据 |
|---|---|---|---|---|
| 基线（repo-root 之前） | 1540 | — | 任务开工基线 | `tmp/baseline-tests.txt:1`「`# tests 1540`」 |
| S0（`d067c1f0`，批 1 父提交） | 1543 | +3 | repo-root 的 3 条测试 | `tmp/s0-check.out:6`「`# tests 1543`」；`tmp/baseline-check.out:6`「`# tests 1540`」 |
| S1（批 1）/ S2（批 2） | 1543 | +0 | 两批只搬文件、不改测试数 | `tmp/rr2.out:6`、`tmp/rr3.out:6` 均「`# tests 1543`」 |
| S3（批 3） | 1561 | +18 | 守卫测试 18 条 `test(` | `tmp/final6.out:6`「`# tests 1561`」；[check-scripts-layout.test.mjs:18](file:///d:/Seed/retro-skills/scripts/common/checks/check-scripts-layout.test.mjs#L18) 起共 18 条 |
| HEAD（本轮修复后） | 1563 | +2 | TC-023 / TC-026 两例 | `tmp/final8.out:6`「`# tests 1563`」 |

**复算**：1540 + 3 + 0 + 0 + 18 + 2 = **1563** ✔ 与 `tmp/final8.out:6` 一致；前四跳的「同值 1543」由此被解释为**预期**（搬迁不改测试数），第 6 轮据此判「无判别性」的推论已撤回。

### 7-D AC / E 的重判（只列与第 6 轮结论有变化的行）

| 项 | 第 6 轮 | 第 7 轮 | 理由 | 证据 |
|---|---|---|---|---|
| AC-01 | 不过 | **过（hit）** | mapping 现已覆盖 104（98 搬迁 + 5 新增 + 1 根层不变）；只剩计数句待订正（R7/P2-01） | [mapping.md:40](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L40)；`tmp/final8.out:46`「`scripts-layout ok（104 个文件）`」 |
| AC-14 | 不过 | **不过（miss）** | 见 7-A P1-02：留痕补上、指纹闭环仍未核实 | 同 P1-02 行 |
| AC-18 | 不过 | **过（hit，附口径条件）** | 见 7-A P1-01：三条腿齐、数字链闭合 | 同 P1-01 行 |
| AC-15 / AC-16 | 过 | **过（hit，证据加强）** | 守卫四态输出已落盘（ok / fail / usage / json），`stderr` 空与违规码均可复算 | `tmp/layout-ok.out:1`、`tmp/layout-fail.out:1`、`tmp/layout-fail.err:1,:8`、`tmp/layout-usage.out:1`、`tmp/layout-usage.err`（空）、`tmp/layout-json.out:3`「`"files": 104`」 |
| E-1–E-14 | 全过（E-12 带残留） | **全过（E-12 残留已清）** | `rule-exec.test.mjs:3421` 改 `cwd: REPO` 后，测试面只剩 2 条守卫夹具（本意即为负例） | 见 P1-03 行 |

### 7-E 席卡清单 8 条（本轮适用性）

| # | 条目 | 结论 | 理由 / 证据 |
|---|---|---|---|
| 1 | 卡片合规核对 | **不适用（na）** | 本轮无新问题卡（沿承 6-G） |
| 2 | 级别匹配核对 | **不适用（na）** | 同上 |
| 3 | 答辩合规核对 | **不适用（na）** | 非议会轮次 |
| 4 | 计数一致核对（求和 = 卡片数） | **过（hit）** | 本轮重判 5 条 AC（AC-01/14/15/16/18）+ E 段 14 条；数字链 1540→1543→1561→1563 求和一致（见 7-C） |
| 5 | 轮际对账核对（承诺全部在本轮清单） | **部分（miss）** | 第 6 轮 4 项必修里 3 项落地（#1 父提交态证据、#3 `cwd: REPO`、#4 mapping 行+两例），#2「跑 `rule-eval-status` 并落盘」**未落地**（输出未落盘）→ 对应 P1-02 |
| 6 | 落点真实核对（`scs check landings --ledger`） | **不适用（na）** | 用户任务书约束不跑命令；改以人工锚点抽查（7-A / 7-B 每行均给锚） |
| 7 | 证据复算核对（记录输出首行 = 实际输出首行） | **过（hit）** | `tmp/s0-check.out:6`、`rr2/rr3.out:6`、`final6.out:6`、`final8.out:6` 逐份对齐；`layout-*.out` 首行与 spec §6.2 四态契约逐一对应 |
| 8 | 转录核对（gate-record 摘句） | **部分（miss）** | 新增指纹小节的四项转录与可读文件一致（`tmp/fp-before.txt:1` / `tmp/fp-after.txt:1`）；但 ③ 行 `# tests 1561` 已过期（R7-P2-01），且「`git status --short` 空」「`matches=true`」两项无落盘可核 |

### 7-F 结论与计数

**本轮判定：P0 = 0、P1 = 1、P2 = 6（2 条关闭、6 条仍开）。**

- **P0 = 0**：最终收口 `tmp/final8.out:47`「`check 全部通过`」，`# fail 0`，守卫 104 文件通过，无语法/加载级破口。
- **P1 = 1**：仅 **P1-02（AC-14 指纹闭环）** 未关闭 —— 缺「status 落盘 + 指纹比对值 + G0.5 推迟的裁定依据」三件。
- **P2 计数（开着的 6 条）**：① 第 6 轮 P2-01——mapping:17 / spec:537 仍写「新增 4 个」；② 第 6 轮 P2-03——`doc:name` 与 `rule-eval-status` 无落盘；③ 第 6 轮 P2-04——三条 `git` 侧判据无留证；④ R7-P2-01——gate-record ③ 摘句 `# tests 1561` 过期；⑤ R7-P2-02——`scope-sweep` 无落盘；⑥ R7-P2-03——AC-18 证据口径为「父提交态」而非 `git revert`。
- **已关闭的 2 条 P2**：第 6 轮 P2-02（TC-023 / TC-026 补例，`# tests 1561→1563`）；第 6 轮 P2-05（违规流序，`layout-fail.out/err` 自证）。
- **未达「P0/P1 = 0」**：因 P1 = 1，**不能签字**；但性质已从第 6 轮的「证据体系缺口」收窄为**单点证据缺口**（一条 status 输出 + 一句指纹比对 + 一句裁定依据）。
- 第 6 轮判断的自我更正（按「用户 > 规则 > 本席」采纳）：**S0 的用例数是 1543 而非 1540**，第 6 轮把 1540 当 S0 基线是误判，据此产生的「批 1 腿矛盾」作废；P1-01 相应关闭。
- 本席未裁决任何他人分歧；本轮无越界写入（只追加本节）。

| 项 | 第 6 轮 | 第 7 轮 |
|---|---|---|
| P0 | 0 | 0 |
| P1 | 3 | **1** |
| P2 | 5 | **6**（2 条关闭、6 条仍开） |
| 结论 | 有条件不通过 | **仍有 P1，不签字** |

### 7-G 打回清单（第 7 轮，1 项必修）

| # | 必修项 | 对应发现 | 复审判据 |
|---|---|---|---|
| 1 | 补 AC-14 三件证据：① `rule-eval-status` 输出落 `tmp/rr-status.out`；② 写明「`marker.generatorSha256 = fbddbc28…` vs 当前 `7afe92bd…` 不等 → 下次 `--init` 将 `exit 2`」；③ 写清「不触发 G0.5」的裁定来源（用户裁定 / spec §6.5 变更），并在 gate-record ③ 或 deviations 落一行 | P1-02、AC-14 | `tmp/rr-status.out` 存在且首行 `rule: evidence-before-conclusion`；gate-record 出现「不等 / exit 2 / 裁定来源」三点 |

> 复审口径（若开第 8 轮）：只看上表 1 项是否落地；P2 只需保留处置结论（`...#1` 可一并顺手改 `# tests 1563`）。

---

## 实现阶段复审（第 8 轮，2026-11-27）

> **本节为追加**：第 1–7 轮原样保留，不改判、不删行。
>
> **复审对象**：第 7 轮 1 项必修（P1-02）+ 6 条 P2 的落盘证据；以及用户点名要判的 AC-18「三批可回滚」证据是否充分。
> **适用范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`），`HEAD` = `df0a24e0`（`tmp/head.sha:1`），2026-11-27 时点。
> **回答目标**：第 7 轮 P1-02 是否关闭、6 条 P2 是否逐条有处置、AC-18 证据是否成立；本轮能否判「P0/P1 = 0」。
> **取数说明**：只读、不跑命令（用户任务书约束）。证据 = `path:line` + 原文子串 / `tmp/...:<行号>` + 原文行。用户口述与本席读到的落盘不一致时，**以落盘为准**并写明。
> **独立性声明**：本席未参与本轮修复，只读 + 只追加本节。

### 8.0 术语（中文解释非空）

| 术语 | 中文解释 |
|---|---|
| 空判 | 判据在实现上恒真，任何状态都「通过」，因此不构成证据。本轮用来复核 `matches` 的证明力。 |
| 偏差留痕 | 把「为什么这次不做」写进可查文件（含触发点与后续流程），而不是只在对话里说。 |
| 态身份 | 某份输出取自哪棵树；由 commit 指针或树清单固定，不能靠用例数推断。 |
| 口径 | 判据用什么动作取证；本轮的争点是「父提交态」能否替代「`git revert` 后态」。 |

### 8-A 第 7 轮 1 项必修 + 6 条 P2 的关闭判定

| # | 第 7 轮项 | 本轮判定 | 理由（一句） | 证据（path:line 原文子串 / tmp 文件:行） |
|---|---|---|---|---|
| P1-02 | AC-14 指纹闭环（缺 status 落盘 / 指纹比对 / 裁定依据） | **过（hit）** | 三件全补齐：status 有落盘；gate-record 明写「marker 与迁移后指纹**不相等** → 下次 `--init`/`--finish` 拦」；并**自己点明** `matches` 只比正文 sha（不再把空判当证据）；G0.5 推迟给了触发点与五步流程 | `tmp/status.txt:2`「`state: evaluated-fail`」、`:3`「`marker: present=true sha256=c6a89826… matches=true`」；[gate-record.md:49](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L49)「与迁移后 `7afe92bd…` **不相等** → 下一次 `--init` / `--finish` 会按生成器变更拦截」；[:50](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L50)「该 `matches` 只比**规则正文** sha256…**不代表**生成器指纹一致」；[:53](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L53)「本次**不执行** G0.5…届时必须走 G0.5（`rule-clean --if-rule-changed` → `rules:apply` → 重签答案键 → `rule-questions check` → `rule-report --reopen`）」；裁定依据可锚：[SKILL.md:60](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L60)「`rule-hash.json` 正文 hash 或 `generatorSha256` 生成器指纹变了 → 先 `rule-clean --if-rule-changed --yes`」、[:95](file:///d:/Seed/retro-skills/skills/rule-eval/SKILL.md#L95)「`预检不过` / reopen 报『规则正文已变』『生成器指纹已变』」行的处置列「`rule-clean --if-rule-changed --yes` → `rules:apply` → 重签 → 再 `--reopen`」 |
| R7-P2-01 | gate-record ③ 摘句 `# tests 1561` 过期 | **过（hit）** | 已改为 1563，与最终门禁一致 | [gate-record.md:40](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L40)「（`# tests 1563` / `# fail 0`）」；`tmp/final9.out:6`「`# tests 1563`」 |
| R7-P2-02 | `scope-sweep` 无落盘 | **过（hit）** | 已落盘且末行即判据串 | `tmp/scope-check.out:2`「`sweep ok（命中未超基线、清单齐、scope 齐）`」 |
| R7-P2-03 | AC-18 口径为「父提交态」而非 `git revert`；态身份未落盘 | **部分（miss）** | 三个批次指针 + `git log` 已落盘，态身份大半固定；**但「批 1 父提交 = `d067c1f0`」仍未落盘**（`git log -6` 只到 `c4a6ea5a`） | `tmp/git-log.out:1-6`（`df0a24e0` → `557ca7a6` → `4238d8d6` → `5e8f3ef9` → `9f02276d` → `c4a6ea5a`，无 `d067c1f0`）；`tmp/batch1.sha:1`「`c4a6ea5ae18ec02b0976845b78933b026c5036ae`」、`tmp/head.sha:1`「`df0a24e001aec7a768658a794774207793e1c2fd`」 |
| 第 6 轮 P2-01 | mapping:17 / spec:537 仍写「新增 4 个」 | **过（hit）** | 两处均改为「新增 5 个」并点名该文件 | [mapping.md:17](file:///d:/Seed/retro-skills/docs/prd/20261127114835-scripts-ownership-regroup/mapping.md#L17)「另新增 5 个文件（`repo-root.mjs` + 测试、`check-scripts-layout.mjs` + 测试、`stamp-dir-name.mjs`）」；[spec:537](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md#L537)「新增 5 个（…、`stamp-dir-name.mjs`——该文件为实现阶段因 L5 禁 skill 间 import 而新增…）」 |
| 第 6 轮 P2-03 | `doc:name` / `rule-eval-status` 无落盘 | **过（hit）** | 两条命令各有落盘，契约串逐字对上 | `tmp/docname.out:5`「`命名检查通过（docs）`」；`tmp/status.txt:1`「`rule: evidence-before-conclusion`」 |
| 第 6 轮 P2-04 | 三条 `git` 侧判据无留证 | **过（hit）** | `git status` / `git log` / HEAD 指针均已落盘（留证本身补齐；留证**内容**与断言不符另立 R8-P2-01） | `tmp/git-status.out:1-4`、`tmp/git-log.out:1-6`、`tmp/head.sha:1` |
| R8-P2-01 | （新）gate-record ③ 写「`git status --short` 空」，落盘却是 4 行变更 | **仍开（修）** | 4 行全是本任务 docs（含本审计件），无代码改动；断言与事实不符 | [gate-record.md:40](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L40)「`git status --short` 空」vs `tmp/git-status.out:1`「` M docs/devworkflows/…/gate-record.md`」、`:2`「` M docs/prd/…/mapping.md`」、`:3`「` M docs/reports/review/…/delivery-audit.md`」、`:4`「` M docs/superpowers/specs/…-design.md`」 |

### 8-B AC-14 是否闭环（用户点名）

| 判据（spec AC-14） | 结论 | 证据 |
|---|---|---|
| 不含 `生成器指纹缺文件` | **过（hit）** | `tmp/status.txt` 全文 10 行内无该串（`:1`–`:10` 为 rule/state/marker/authored/models/report/lock/next）；三条输入文件在新路径存在 |
| `rule-changed` 按 G0.5 处理并留痕 | **过（hit，附口径）** | 未出现 `rule-changed`：`tmp/status.txt:2`「`state: evaluated-fail`」；留痕含「不相等 → 下次拦」与「不执行 G0.5 的理由 + 触发点 + 五步流程」：[gate-record.md:49](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L49)、[:53](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L53) |
| 该 CLI 的 `matches` 不能证明指纹 | **已自陈（hit）** | [gate-record.md:50](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md#L50) 自陈「**不代表**生成器指纹一致」，与 [rule-eval-state.mjs:47](file:///d:/Seed/retro-skills/scripts/rule-eval/lib/rule-eval-state.mjs#L47)「`matches: Boolean(m.marker && ruleSha && m.marker.sha256 === ruleSha)`」一致 |

**AC-14 判定：过（hit）** —— 字面判据成立，且指纹偏差不再是「未留痕」，而是**显式留痕 + 明确触发点**；第 7 轮判「不过」的三件缺口全部补上。

### 8-C AC-18 专项：这组证据够不够（用户点名要结论）

| 子问 | 结论 | 依据 |
|---|---|---|
| 三个批次「每批一个 commit」是否可核 | **过（hit）** | `tmp/git-log.out:4`「`5e8f3ef9 refactor(scripts): batch 3 - docs-placement + layout guard`」、`:5`「`9f02276d refactor(scripts): batch 2 - rule-eval + fingerprints`」、`:6`「`c4a6ea5a refactor(scripts): batch 1 - common + dev-workflow + agent-modeling`」；三个 sha 与 `tmp/batch{1,2,3}.sha` 逐一相等 |
| 批 3 / 批 2 回滚腿 | **过（hit）** | `tmp/rr3.out:46`、`tmp/rr2.out:46` 均「`check 全部通过`」；批 3 腿另有判别量：`tmp/rr3.out:6`「`# tests 1543`」vs HEAD `tmp/final9.out:6`「`# tests 1563`」（差 18 = 守卫测试） |
| 批 1 腿 | **过（hit，口径=父提交态）** | `tmp/s0-check.out:6`「`# tests 1543`」+ `:46`「`check 全部通过`」；与该批父提交的身份由 `tmp/batch1.sha:1` + `tmp/git-log.out:6` 共同定位（父提交 sha 未落盘，见 R7-P2-03） |
| 「三批各自可回滚且回滚后绿」是否成立 | **成立（hit）** | 三条腿各自有绿落盘、且批 3 腿有数字判别（1543 ≠ 1563）；三批 sha 已落盘可复算 |
| 是否必须再补一次「`git revert` 到批 1 后单独取样」 | **不必须（na）** | 批 1 是最早一批，在 HEAD 上 `git revert c4a6ea5a` 必与批 2/3 冲突，得到的不是「回滚态」；父提交态是等价树且已成绿。**唯一该补的**是 `git rev-parse c4a6ea5a^`（或 `git log --oneline -7`）落盘，用来把「`d067c1f0`」这个态身份写进盘上（R7-P2-03） |

### 8-D 席卡清单 8 条（本轮适用性）

| # | 条目 | 结论 | 理由 / 证据 |
|---|---|---|---|
| 1 | 卡片合规核对 | **不适用（na）** | 本轮无新问题卡 |
| 2 | 级别匹配核对 | **不适用（na）** | 同上 |
| 3 | 答辩合规核对 | **不适用（na）** | 非议会轮次 |
| 4 | 计数一致核对（求和 = 卡片数） | **过（hit）** | 本轮判定 8 项（1 必修 + 6 旧 P2 + 1 新 P2）= 表 8-A 8 行；经闭项 6、仍开 2 |
| 5 | 轮际对账核对（承诺全部在本轮清单） | **过（hit）** | 第 7 轮 1 项必修与 6 条 P2 全部出现在 8-A 表，无遗漏；P1-02 三件缺口逐件命中 |
| 6 | 落点真实核对（`scs check landings --ledger`） | **不适用（na）** | 用户任务书约束不跑命令；改以人工锚点抽查（8-A/8-B/8-C 每行均给锚） |
| 7 | 证据复算核对（记录输出首行 = 实际输出首行） | **过（hit）** | `tmp/final9.out:47`「`check 全部通过`」、`tmp/gate.out:2`「`gate-record ok（tasks 9；R1/R2/R3/R6/R9 + 上限全过）`」、`tmp/scope-check.out:2`「`sweep ok（…）`」三条末行与记录一致 |
| 8 | 转录核对（gate-record 摘句） | **部分（miss）** | ③ 行的 `# tests 1563` 与 `scripts-layout ok（104 个文件）` 已对上（`tmp/final9.out:6`、`:46`）；但同句「`git status --short` 空」与 `tmp/git-status.out:1-4` 不符 → R8-P2-01 |

### 8-E 结论与计数

**本轮判定：P0 = 0、P1 = 0、P2 = 2（1 修 + 1 登记）→ 达「P0/P1 = 0」。**

- **P0 = 0、P1 = 0**：第 7 轮唯一 P1（AC-14 指纹闭环）三件缺口全部补齐并自陈空判；**P0/P1 已清零**。
- **P2 = 2**：① **R8-P2-01（修）**——`gate-record.md:40` 的「`git status --short` 空」与 `tmp/git-status.out` 的 4 行变更不符，应改为「无代码/脚本改动，仅本任务 docs 记录（gate-record / mapping / spec / delivery-audit）」；② **R7-P2-03（登记）**——「批 1 父提交 = `d067c1f0`」未落盘，补一条 `git rev-parse c4a6ea5a^` 即可固定态身份（不阻断）。
- **最终结论：实现阶段交付审计 = 通过（P0/P1 = 0；P2 两条不阻断门禁）**，前提是 R8-P2-01 那一句在签字前改对（属措辞订正，不需重跑门禁）。
- 三条硬账的现态：最终门禁 `tmp/final9.out:47`「`check 全部通过`」（`# tests 1563` / `# fail 0`）；守卫 `tmp/final9.out:46`「`scripts-layout ok（104 个文件）`」；签字账自检 `tmp/gate.out:2`「`gate-record ok（tasks 9；…）`」。
- 第 7 轮判断的自我更正：第 7 轮把「AC-18 证据口径」列为 P2 并留了「需补父提交 sha」的尾巴，本轮确认该尾巴仍在（R7-P2-03），但**不构成再开一轮的理由**——它只影响第三方复算的便利性，不影响任何判据成立。
- 本席未裁决任何他人分歧；本轮无越界写入（只追加本节）。

| 项 | 第 6 轮 | 第 7 轮 | 第 8 轮 |
|---|---|---|---|
| P0 | 0 | 0 | 0 |
| P1 | 3 | 1 | **0** |
| P2 | 5 | 6 | 2 |
| 结论 | 有条件不通过 | 仍有 P1，不签字 | **通过（P0/P1 = 0）** |

### 8-F 打回清单（第 8 轮）

| # | 必修项 | 对应发现 | 复审判据 |
|---|---|---|---|
| — | 无必修项（P0/P1 = 0） | — | — |

> 建议项（不阻断）：① `gate-record.md:40` 的 `git status --short` 一句改成「无代码改动，仅 docs 记录」；② 补 `git rev-parse c4a6ea5a^` 落 `tmp/batch1-parent.sha`，把批 1 父提交的态身份写进盘上。
>
> 复审口径（若开第 9 轮）：只看上面两条建议是否落地；判据不再重开。
