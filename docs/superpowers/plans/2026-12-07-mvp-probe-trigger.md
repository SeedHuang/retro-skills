# 预演技能（probing-with-mvp）落地 + testcase 覆盖机制：实施计划

> **For agentic workers:** 按 T0 → T10 顺序执行；T6–T9 与 T1–T5 可并行但不得先于 T5 合并。每批一个 commit，不 push。**本任务不设议会 #2**：spec + testcase 已由两席（`senior-sdet` / `reviewer-audit`）7 轮评审收敛到 P0/P1=0，② 段出口以此为据；`gate-record` ② 行按此记，不新开评审会。
> **Goal:** ①落地 `probing-with-mvp` 技能并通过 S0/S1/S2 三批放行；②把「testcase 全覆盖」做成可核机制（设计门 / plan 门 / 交付门）。
> **Architecture:** 技能 = 纯文档 + 三处登记；覆盖机制 = S 条款表（TC→条款→落点）+ plan 附录 A（TC→Task→验收命令）+ 交付门逐条记录，执行结果统一落 `tc-exec.md`。
> **Tech Stack:** Markdown 技能资产；Node 脚本门（扩现有三个 checker，不新建脚本）；`scs` 文档命令。
> **Spec:** `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md`（全量 / N=3，第 5 版）
> **Testcase:** `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md`（74 条：正 15 / 负 43 / 边 16）
> **PRD:** `docs/prd/20261207132048-mvp-probe-trigger/index.md`
> **台账：** `docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`（T0 建）

**Testcase:** `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md`

## 全局约束

- 每批一个 commit；T0 登记笔先于 `$base`（只动 `current.json` + 建 `gate-record.md`），后续 diff 判据以 `$base = git rev-parse HEAD` 为基。
- `src/` 与 `scripts/` **只许 T6 / T9 白名单三文件**（`check-plan.mjs`、`check-gate-record.mjs`、`dev-workflow-files.test.ts`）**+ 变更陪改件**（改 checker 判定契约时，其自带测试夹具可同批改，但只许动夹具结构 / 表头字面，不得改断言期望——spec G-5 / P0-13），其余不动；`output/rules`、`data/docgen/models/rules`、`data/docgen/models` 一律 0 行 diff（与 spec G-5 同集）。
- 验证分级（映射源 = `docs/research/20261207190500-npm-check-usage-audit/index.md` §4.2，不另写）：改 `skills/**` `docs/**` 走 L3（`check:impact`）；改 `src/**` `scripts/**` 批内走 L2（`check:quick`）、交付前 L4；改 `data/**` `output/**` `package.json` `tsconfig*` 直接 L4；**每批出口跑一次 L4；提交前仅当该批动过 `src/` `scripts/` `data/` 时再跑 L4**，末行须 `check 全部通过`。
- `tmp/mvp/` 冻结不动（11 个文件）；新预演产物只进 `tmp/probe/<task-id>/`；夹具落 `tmp/tc-fixture/<TC 号>/`。
- S1 三批（T2/T3/T4）；G-7 ② 只比 `s0-sample.md` 与 `SKILL.md` 两笔的先后——**T2 的提交必须早于 T4 的提交**。
- 角色：执行者（主 agent）/ 采集方（senior-sdet）/ 核算人（reviewer-actuary）/ 判定人（reviewer-reader）/ 复核人（reviewer-audit）/ 三席（qa、product、interaction）。打标人 = senior-sdet，与采集方同席；S0 与 S1 不同批、不同时点，不构成自证（本行显式声明，勿再视为违规）。
- N=3 = 同一复核人独立运行三次、三次输出逐字一致；人工判据为三份逐行结论表；与「预演取数重跑两次」不是一回事（spec C-12）。
- 回滚以批为粒度 `git revert`；回滚 T2 时目录、依赖件、manifest 条目、指南节同批撤。
- 门 1 的规则单源 = `skills/designing-testcase-first/SKILL.md`；spec §2.1 的写法约束属本任务落地收紧，T6 回写前不得外推。

## T0 登记（先于一切实现）

**Files:** `docs/superpowers/plans/current.json`、`docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`（新）

- [ ] Step 1 核对 `current.json`：`mvp-probe-trigger` 条目已在，检查字段齐（`id` / `title` / `status=进行中` / `plan` / `prd` / `spec` / `testcase`），**不重复追加**。
- [ ] Step 2 建 `gate-record.md`（六列模板），填 ① 行：`PRD 已定稿`，申报人 = 产品经理、签字人 = 用户，结论非空。
- [ ] Step 3 提交 `chore(plan): register mvp-probe-trigger`；记 `$base = git rev-parse HEAD`；记 `S1 起点 sha = $base`（T2 开工前再用 `git rev-parse HEAD` 更新一次并写进 gate-record，G-5 用它）。

**Run:** `node scripts/dev-workflow/checks/check-current-plans.mjs` → `fail 0`；`node scripts/dev-workflow/checks/check-gate-record.mjs` → 不报 R3（①②在位）。
**Expected:** `current.json` 无重复条目；gate-record ① 行有结论。

## T1 S0 —— 样本表（判据 V-11）

**对应 TC：** TC-072、TC-073、TC-074（本批执行）；TC-069～TC-071 仅造金标（执行归 T4）　**验收命令：** V-11 四项
**Files:** `docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md`（新）

- [ ] Step 1 造 20 条正例 + 10 条反例（反例按「改错字 / 补链接 / 聊天讨论 / 找回出处」四桶各 ≥1），每条标 `类型（金标）` + 来源。
- [ ] Step 2 打标人 = `senior-sdet`；`系统判定` 列留空。
- [ ] Step 3 执行本批认领的 TC（TC-072/073/074），结论逐行写进 `docs/reports/evidence/20261207132048-mvp-probe-trigger/tc-exec.md`。
- [ ] Step 4 复核人按 V-11 核三次；提交 `docs(s0): add trigger replay sample`。

**Run:** `rg -c '^\| [0-9]+ \|.*\| 正例 \|' docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md` → `20`；同式 `反例` → `10`；`rg -c '^\| [0-9]+ \|.*\| (正例|反例) \| [^|]*命中' docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md` → `0`（系统判定全空）；去重键取**原句列**：`(rg '^\| [0-9]+ \|.*\| 正例 \|' docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md | ForEach-Object { ($_ -split '\|')[2].Trim() } | Sort-Object -Unique).Count` → `20`。
**Expected:** V-11 四项全过；`Test-Path tmp/probe/20261207132048-mvp-probe-trigger` → `False`。

## T2 S1-a —— 技能目录与三处登记（判据 V-3、V-4a/b/c、V-8、V-6 乙、G-1～G-4）

**对应 TC：** TC-001～TC-009、TC-027～TC-034、TC-041～TC-049　**验收命令：** V-3 / V-4a / V-4b / V-4c / V-8 / V-6 乙 / G-1～G-4
**Files:** `skills/probing-with-mvp/SKILL.md`（新）、`skills/probing-with-mvp/references/scenarios.md`（新）、`skilldependencies/probing-with-mvp.json`（新）、`skilldependencies/manifest.json`、`docs/guide/skills/README.md`

- [ ] Step 0 记 `S1 起点 sha = git rev-parse HEAD` 写进 gate-record（G-5 用）。
- [ ] Step 1 写 `SKILL.md`（结构按 spec §3.6）；首屏四块在第一个 `## ` 前；`description` ≤120 字、`Use when` 开头、`Do not use for` 收尾。
- [ ] Step 2 写 `references/scenarios.md` 五列场景表。
- [ ] Step 3 三处登记：依赖件（多行格式）+ `manifest.json` + 指南 `### 17.` 节。
- [ ] Step 4 执行认领 TC（TC-001～TC-009、TC-027～TC-034、TC-041～TC-049），夹具落 `tmp/tc-fixture/<TC>/`，结论逐行写 `tc-exec.md`。
- [ ] Step 5 复核人按 V-3/V-4a/b/c/V-8/V-6乙/G-1～G-4 各核三次；提交 `feat(skill): add probing-with-mvp`。

**Run:** `scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings`；`node scripts/common/checks/check-skill-dir-single-source.mjs` → `skill-dir ok`；`npm run check` → `check 全部通过`。
**Expected:** V-3 `<n> yes tail`（n ≤120）；V-4a `0 findings`；V-4b ≤120；V-4c 两关键词行号 < 首个 `## `；V-8 `true probing-with-mvp`；G-1 `probing-with-mvp 0`；G-2 `1`；G-3 1 行；G-4 通过。

## T3 S1-b —— 自举实例（判据 V-6 甲、V-7、V-9、V-10；G-5、G-6）

**对应 TC：** TC-010～TC-026、TC-050～TC-068　**验收命令：** V-6 甲 / V-7 / V-9 / V-10 / G-5 / G-6
**Files:** `tmp/probe/20261207132048-mvp-probe-trigger/{runs.log, probe/, variant/}`、`docs/reports/20261207132048-mvp-probe-trigger/index.md`（新，八块）

- [ ] Step 1 采集方冻结 3 条场景 + 1 条否证句 + 答案键（自封存，执行者不接触）；冻结时点写块 2。
- [ ] Step 2 三席各判 3 条，结果落块 3 附表（席 / 场景 / 判定 / 与答案键是否一致）。
- [ ] Step 3 判两条条件：C1（3 席 × 3 场景 9 条判定全对，含否证句三席未翻转作反证列）+ C2（单机 / 单会话 / 3 场景 + 1 否证句的资源边界）；五查「必要」用逐条删条件行判（删 C1 翻为未定、删 C2 翻为不可外推）。删除变体不再对技能首屏文字做（spec P0-12）。
- [ ] Step 4 写八块；块 4 五查按 spec §3.2 落法；块 7 内必须有「遗留 / 待确认」子节（0 条写「本批无遗留条目」+ 检索式与 0 命中输出）。
- [ ] Step 5 执行认领 TC（TC-010～026、TC-050～068），结论写 `tc-exec.md`。
- [ ] Step 6 判定人持答案键落四态；复核人核 V-6甲/V-7/V-9/V-10 各三次；提交 `docs(report): self-hosting MVP probe instance`。

**Run:** `Test-Path docs/reports/20261207132048-mvp-probe-trigger/index.md` → `True`；`rg -n '^## ' docs/reports/20261207132048-mvp-probe-trigger/index.md` 八块齐；`rg -c '遗留 / 待确认' docs/reports/20261207132048-mvp-probe-trigger/index.md` ≥1；`(Get-ChildItem tmp/probe/20261207132048-mvp-probe-trigger/probe -File).Count` 记最小件数，`…/variant` 件数计入后合计 ≥3 → 停；辅助件 = 两处文件数 − 最小件数（C-11 / C-18）；`npm run check` → 末行 `check 全部通过`。
**Expected:** V-6甲/V-7/V-9/V-10 全过；G-5 前三目录 0 行且 src/scripts 无越界；G-6 名字集合与 C-7 清单一致。

## T4 S1-c —— 回填 S0（判据 V-1、V-2、G-7）

**对应 TC：** TC-069～TC-071（系统判定部分）　**验收命令：** V-1 / V-2 / G-7
**Files:** `docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md`

- [ ] Step 1 逐条填 `系统判定`（执行者填、复核人核）。
- [ ] Step 2 表末追加召回 / 误报统计行。
- [ ] Step 3 执行认领 TC（TC-069～071），结论写 `tc-exec.md`。
- [ ] Step 4 **单独提交** `docs(s0): fill system verdict`（必须晚于 T2 的提交）。
- [ ] Step 5 复核人核 V-1/V-2 各三次；G-7 ①② 用 `git merge-base --is-ancestor` 判先后。

**Run:** `rg -c '^\| [0-9]+ \|.*\| 正例 \| 命中 \|' docs/reports/20261207132048-mvp-probe-trigger/s0-sample.md` → `≥16`；`…\| 反例 \| 命中 \|` → `≤1`；`git merge-base --is-ancestor <T2 提交> <T4 提交>; $LASTEXITCODE` → `0`；`npm run check` → 末行 `check 全部通过`。
**Expected:** V-1 ≥16/20、V-2 ≤1/10、G-7 ①② 成立。

## T5 S2 —— 四节点指针（判据 V-5）

**对应 TC：** TC-035～TC-040　**验收命令：** V-5
**Files:** `skills/agent-modeling/SKILL.md`、`skills/rule-modeling/SKILL.md`、`skills/writing-prd/SKILL.md`、`skills/writing-research/SKILL.md`

- [ ] Step 1 四份各在**正文**加一行：`预演（成立条件无数据）走 probing-with-mvp，不在此复制方法。`
- [ ] Step 2 执行认领 TC（TC-035～040），结论写 `tc-exec.md`。
- [ ] Step 3 提交 `docs(skill): wire probing-with-mvp into four design nodes`。

**Run:** `rg -o --count-matches 'probing-with-mvp' <四文件>` → 各 `1`；`rg -n 'probing-with-mvp' <文件>` 行号 > `rg -n '^---$' <文件>` 第二命中；`npm run check` → `check 全部通过`。
**Expected:** V-5 过。

## T6 机制 P1 —— 门 1 回写 + plan 门落地

**Files:** `skills/designing-testcase-first/SKILL.md`、`skills/designing-testcase-first/references/tiers.md`、`skills/dev-workflow/references/stage-2b-plan-gate.md`、`skills/dev-workflow/references/gate-record-template.md`、`scripts/dev-workflow/checks/check-plan.mjs`（白名单）

- [ ] Step 1 把 spec §2.1 的五条（含逐条列举、单行 ≤3）回写进门 1，成为通用口径；小标题按字面写「判据（五条…」（T8 的 `rg` 靠这个字面命中）。本批只改技能文件，不动 spec；spec 的改动在 T8 Step 4，重审在那里。
- [ ] Step 2 `tiers.md` 的 plan 必备项加两列 `对应 TC` / `验收命令`；放行判据加「TC 全集 − plan 认领 = ∅」。
- [ ] Step 3 `stage-2b-plan-gate.md` 的 ② 行补「附录 A 第二列即验收命令」。
- [ ] Step 4 `check-plan.mjs` 的 map 加一条：附录 A **表头第二列字面等于 `验收命令`**，缺列 → 红；同批改 `gate-record-template.md` 的判据映射表（脚本与模板同源）。
- [ ] Step 5 记账 ② / ②→③ 行；提交 `feat(gate): wire TC coverage into plan gate`。

**Run:** `node scripts/dev-workflow/checks/check-plan.mjs map --plan docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md` → `missing 0 dangling 0`；`rg -c '对应 TC|验收命令' skills/designing-testcase-first/references/tiers.md` → ≥2。
**Expected:** 门 1 单源成立；plan 门能读到「验收命令」表头。

## T7 机制 P2 —— 四件产出物

**Files:** `docs/reports/evidence/20261207132048-mvp-probe-trigger/{tc-form.md, tc-freeze.txt, ledger-shape.md, manual-list.md}`（新）

- [ ] Step 1 `tc-form.md`：74 条逐条标「命令 / 人工」，人工条目写「谁看 + 看什么」。
- [ ] Step 2 `tc-freeze.txt`：第一行 `sha256`，其后 74 行 TC 编号。
- [ ] Step 3 `ledger-shape.md`：两张账的结论句式各一行。
- [ ] Step 4 `manual-list.md`：人工判据 TC 清单。
- [ ] Step 5 提交 `docs(evidence): coverage artifacts`。

**Run:** `rg -c '^TC-[0-9]{3}' docs/reports/evidence/20261207132048-mvp-probe-trigger/tc-form.md` → `74`；`(Compare-Object (Get-FileHash docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md -Algorithm SHA256).Hash (Get-Content docs/reports/evidence/20261207132048-mvp-probe-trigger/tc-freeze.txt -First 1)).Count` → `0`。
**Expected:** 四件齐；命令条目 + 人工条目 = 74。

## T8 机制 P3 —— 三门对表记录

**Files:** `docs/reports/evidence/20261207132048-mvp-probe-trigger/{gate1.md, gate2.md, gate3.md}`（新）、`gate-record.md`

- [ ] Step 1 门 1：74 行逐行（TC / S 行 / 落点 / 判定 / 核对人 / 日期），头部绑 `$base` 与 spec 的 git sha。
- [ ] Step 2 门 2：附录 A 74 行 vs Task 认领，差集 0 的记录。
- [ ] Step 3 门 3：**只抄 `tc-exec.md`**，不新写结论；`na` 须同句带理由且理由不得是「本次没做」。
- [ ] Step 4 门 1 回写证据：**§2.1 的五条判据段落**改为指针，**30 行 S 表原样保留**（它是门 1 的判定对象）；`rg -c '判据（五条' skills/designing-testcase-first/SKILL.md` ≥1；S 表 30 行 / TC 74 条与门 1 口径一致。
- [ ] Step 4b 本步改了 spec（判据级）→ 重跑 spec 审计（P0/P1=0）；轮次与结论按模板「增量追加新行、不改原行结论」写进 gate-record ② 段；未重审不得进 Step 5。
- [ ] Step 5 记账 + 提交 `docs(evidence): three-gate records`。

**Run:** 三份记录首行都含 `差集 0`；`rg -n '\| na \|' gate3.md` 每一行同句含「理由：」；`rg -c '^\| TC-' gate1.md` → `74`；`rg -c '^\| S-\d+ \|' docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md` → `30`；`rg -c '判据（五条' skills/designing-testcase-first/SKILL.md` → ≥1；gate-record ② 段追加了 T8 的重审结论行。
**Expected:** 三门差集全 0；门 1 回写可核。

## T9 机制 P4（可选）—— 扩现有 checker

**Files:** `scripts/dev-workflow/checks/check-gate-record.mjs`、`src/docgen/builders/agents/test/dev-workflow-files.test.ts`（均在白名单）

- [ ] Step 1 `check-gate-record.mjs` 加「人工判据记录须为逐行表（列数 + `path:line` 锚）」；**扫描面收窄**为 `current.json` 里 `status=进行中` 的 plan 对应任务目录，不扫历史账。
- [ ] Step 2 `dev-workflow-files.test.ts` 加集合断言「TC → S 行引用闭合（门 1 第 ① 条）」：`status=进行中` 的 spec 的 S 表引用 TC 集 = testcase TC 集（②③④⑤ 条不在本断言内，由 T8 逐行记录承担）；**只扫进行中的 pair**。
- [ ] Step 3 新增断言会改用例基线 → 更新 `data/test-discovery.json` 的 `cases`（与先例同做法），否则 `[测试]` 段红。
- [ ] Step 4 提交 `test(gate): assert TC coverage closure`。

**Run:** `npm run check` → `check 全部通过`；故意删一条 S 行 → 断言红（回滚该删除）。
**Expected:** 两条断言在 `npm run check` 内；不新增 CLI、不改 `package.json`。

## T10 终验 —— 签字与 delivery-audit

**Files:** `docs/reports/review/20261207132048-mvp-probe-trigger/delivery-audit.md`（新）

- [ ] Step 1 审计核：V/G 全过、三门记录、`tc-exec.md` 74 行、gate-record 六列；结论写文件头。
- [ ] Step 2 记账：④ 行（申报 = 主 agent、定性 = sdet、核对 = 审计）；⑤ 行（申报 = 主 agent、**签字人 = 用户**、结论 = 通过）。`签字人 ∩ 申报人 = ∅`。
- [ ] Step 3 提交 `docs(review): delivery audit`。

**Run:** `Test-Path docs/reports/review/20261207132048-mvp-probe-trigger/delivery-audit.md` → `True`；`rg -n '^P0=' docs/reports/review/20261207132048-mvp-probe-trigger/delivery-audit.md` 的结论行字面 = `P0=0 / P1=0`（人工判定并记 `path:line`）；`node scripts/dev-workflow/checks/check-gate-record.mjs` 不报 R2 / R3。
**Expected:** 终验四项（testcase / spec / plan 的 P0/P1=0 + delivery-audit 在位）成立。

## 附录 A TC → Task 映射（首列用例 ID，第二列验收命令，第三列实现 Task / 执行 Task）

| TC | 验收命令 | 实现 / 执行 |
|---|---|---|
| TC-001 | 人工：清单全实测放行（夹具） | T2 / T2 |
| TC-002 | 人工：有「无」且影响非空 → 出报告（夹具） | T2 / T2 |
| TC-003 | `Test-Path tmp/tc-fixture/TC-003/docs/reports/...` → `False` | T2 / T2 |
| TC-004 | 人工：缺留痕行 → 判红（夹具） | T2 / T2 |
| TC-005 | 留痕两段非空 + 隔离副本无报告 | T2 / T2 |
| TC-006 | 人工：塞无关命令的 C 行 → 判红 | T2 / T2 |
| TC-007 | 人工：承诺点外无 C1/C2 + 常驻 ≤30 字 | T2 / T2 |
| TC-008 | 人工：回答含数据或 `未取数：` | T2 / T2 |
| TC-009 | 人工：聊天引用不算承诺点 | T2 / T2 |
| TC-010 | V-9 块 3 七项 | T2 / T3 |
| TC-011 | 人工：三路来源各 ≥1 + 结论头四项 | T2 / T3 |
| TC-012 | 人工：五查行列齐 | T2 / T3 |
| TC-013 | 人工：四态 + 判据表版本号 | T2 / T3 |
| TC-014 | 人工：不可达须三选一证据 | T2 / T3 |
| TC-015 | 人工：未实现 ≠ 不可实现 | T2 / T3 |
| TC-016 | V-9（采集方 ≠ 执行者） | T2 / T3 |
| TC-017 | V-9（核算人 ≠ 执行者） | T2 / T3 |
| TC-018 | V-9（判定人 ≠ 执行者） | T2 / T3 |
| TC-019 | 人工：「经验 / 默认 / 约」→ 不可判 | T2 / T3 |
| TC-020 | 人工：变体重跑记录 / 反证已实测 | T2 / T3 |
| TC-021 | 人工：同一脚本拆多条只算一条 | T2 / T3 |
| TC-022 | 人工：未定与未实现互斥 | T2 / T3 |
| TC-023 | 人工：可达须样本量 ≥ N | T2 / T3 |
| TC-024 | 人工：撤销后旧绿灯失效 | T2 / T3 |
| TC-025 | 人工：0 命中五件齐 | T2 / T3 |
| TC-026 | 人工：含未定不得写可达 | T2 / T3 |
| TC-027 | V-8 + V-3 | T2 / T2 |
| TC-028 | G-1 + G-2 + G-3 | T2 / T2 |
| TC-029 | V-3（121 字夹具 → 判红） | T2 / T2 |
| TC-030 | V-3 第二字段 | T2 / T2 |
| TC-031 | V-8（`mvp-probe` → 判红） | T2 / T2 |
| TC-032 | V-3 字数口径 | T2 / T2 |
| TC-033 | G-1 / G-2（只建 json → 红） | T2 / T2 |
| TC-034 | V-4b + V-4c | T2 / T2 |
| TC-035 | V-5（四份各 1） | T5 / T5 |
| TC-036 | V-5（少接一个 → 红） | T5 / T5 |
| TC-037 | `rg '五查|六列|四态' <四文件>` → 0 | T5 / T5 |
| TC-038 | `rg --count-matches` → 各 1 | T5 / T5 |
| TC-039 | 行号 > frontmatter 结束行 | T5 / T5 |
| TC-040 | 人工：指错名 → 红 | T5 / T5 |
| TC-041 | V-6 乙 | T2 / T2 |
| TC-042 | 人工：写进「已裁 / 验收」→ 红 | T2 / T2 |
| TC-043 | 人工：断言句 → 红 | T2 / T2 |
| TC-044 | 人工：三件套缺项 → 红 | T2 / T2 |
| TC-045 | 人工：不以「待验：」开头 → 红 | T2 / T2 |
| TC-046 | 人工：带确定数字 → 红（C-16） | T2 / T2 |
| TC-047 | 人工：commit message 写缺口 → 红 | T2 / T2 |
| TC-048 | 人工：前缀不在行首 → 红 | T2 / T2 |
| TC-049 | 人工：「未实现」进结论区 → 红 | T2 / T2 |
| TC-050 | 人工：重跑两次逐字一致 | T2 / T3 |
| TC-051 | 人工：未写固定项 → 红 | T2 / T3 |
| TC-052 | 人工：1 推 18 → 红 | T2 / T3 |
| TC-053 | 人工：无反向样本 → 红 | T2 / T3 |
| TC-054 | 人工：否定命题替代 | T2 / T3 |
| TC-055 | 人工：边界句缺失 → 红 | T2 / T3 |
| TC-056 | 人工：停线三信号 | T2 / T3 |
| TC-057 | 人工：重跑不一致 → 不得写可达 | T2 / T3 |
| TC-058 | V-9（两层落点 + 八块） | T2 / T3 |
| TC-059 | 删 `tmp/probe/` 后仅凭结论件复核 | T2 / T3 |
| TC-060 | 人工：缺块 0 → 不出报告 | T2 / T3 |
| TC-061 | 人工：块序错 → 红 | T2 / T3 |
| TC-062 | 人工：块 3/4 双写 → 红 | T2 / T3 |
| TC-063 | `rg 'runs\.log' <块 4/5>` → 0 | T2 / T3 |
| TC-064 | `rg -c '空清单 = 1 条无' <结论件>` → 1 | T2 / T3 |
| TC-065 | `(Get-ChildItem tmp/mvp -File).Count` → `11` | T2 / T3 |
| TC-066 | 辅助件 = `probe/` + `variant/` 合计 − 最小件（C-11/C-18） | T2 / T3 |
| TC-067 | V-9 块 3（0 命中写「空输出 + 退出码」） | T2 / T3 |
| TC-068 | 人工：task-id 不写「或」 | T2 / T3 |
| TC-069 | V-1 + V-2（阈值闭区间） | T2 / T4 |
| TC-070 | V-1（15/20 → 红） | T2 / T4 |
| TC-071 | V-2（2 条误报 → 红） | T2 / T4 |
| TC-072 | V-11（样本表在位） | T1 / T1 |
| TC-073 | 正例去重后仍 20 | T1 / T1 |
| TC-074 | 人工：打标人 = 作者 → 红 | T1 / T1 |

## 收口清单

- [ ] `npm run doc:name` → 通过
- [ ] `npx scs doc tree --dir docs/prd --require-index` → 通过
- [ ] `npx scs doc tree --dir docs/superpowers/specs` → 通过
- [ ] `scs check skills --root . --manifest skilldependencies/manifest.json` → `0 findings`
- [ ] `npm run check` → 末行 `check 全部通过`
- [ ] S 表 30 行 / 74 引用；附录 A 74 行 / 认领差集 0；`tc-exec.md` 74 行
- [ ] gate-record ①–⑤ 有结论与证据锚；`delivery-audit.md` 在位

## 风险与回滚

| 风险 | 触发 | 处置 |
|---|---|---|
| T4 与 T2 提交顺序被 squash | rebase / squash | G-7 ② 判红；重做回填笔，不豁免 |
| 自举实例自证 | 同一人写 `SKILL.md` 又持答案键 | 答案键采集方封存；判定人 reader 比对；复核人 audit 另核 |
| 覆盖机制退化成一句话汇总 | 只写「差集 0」 | T7/T8 要逐行表 + `path:line` + 绑 `$base`；T8 Step 3 只抄 `tc-exec.md` |
| 门 1 双源 | T6 未完成就对外用 spec 口径 | spec §2.1「失效条件」兜住；T6 Step 1b 重审 |
| `tmp/mvp/` 被动过 | 整理 tmp | G-6 判红，不重建（tmp 被忽略，git 不可恢复） |
| 白名单外改了 src/scripts | 顺手改 | G-5 判红；以批为粒度 revert |
| 回滚 | 任一批出口判红 | `git revert`；T2 回滚须同批撤目录 + 依赖件 + manifest + 指南节 |
