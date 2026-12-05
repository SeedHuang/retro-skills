# 交付审计表：docs-placement → scs doc + testcase-first（plan 对 spec / testcase 的承接审计）

> **声明**：本表由审计席本人实例（`reviewer-audit`）完成；证据栏空 = 不通过，不是待补。
>
> **审计对象**：`docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md`（下称 plan）及其对 spec / testcase / PRD 的承接，**不是实现结果**——本轮未写实现代码、未跑任何批次步骤。
>
> **审计范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`）+ 只读对照跨仓 `d:\Seed\skill-common-script`；时点 `2026-12-05` 工作区现状；对象 = plan 的 T0–T8 步骤、每批「验收（可跑）」、风险与回滚表、收口清单。
>
> **回答目标**：plan 的每一批是否可独立验收（有验收命令 + 期望输出、可用 PowerShell 5.1 直跑）；spec 的 V-1…V-15、§5 失败面 #1–#29、§11.3 各批步骤与 TC 的 B0…B8 出口判据是否都有 Task/Step 落地；依赖顺序、命令真实性、行号锚是否成立；每批是否有可行回滚；有没有 spec 提到但 plan 未派工的动作。
>
> **独立性声明**：本席未参与 PRD / spec / testcase / plan 的编写，未改上述任一文件，未写 `progress.md`、未写 `gate-record.md`。
>
> **取数说明（重要）**：本席可用工具只有 Read / Grep / Glob，本环境未提供 shell，**未执行任何命令、不假称跑过命令**。所有证据以「path:line + 原文子串」或「Glob/Grep 命中集」给出；凡涉及「exit code / 输出首行」的判据，本席只核「plan 写没写、写得对不对、能不能被判出来」，不核「跑出来是多少」。
>
> **写入授权与优先级**：本席席卡默认落点是评审账本目录；本次用户任务书显式指定落点 `docs/reports/review/2026-12-05-docs-placement-scs-flow/delivery-audit.md`，按「用户 > 规则 > 本席」采纳，本行即采纳依据。testcase 亦允许评审记录落 `docs/reports/**`（[testcase:151](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md#L151) 原文 `评审过程记录只许落 … 或 docs/reports/**`）。

---

## 0 术语（中文解释非空）

| 术语 | 中文解释 |
|---|---|
| 落点（landing） | 某条要求被写进 plan 的**具体 Step**，且该 Step 能被一条命令验证；「只在风险表提一句」不算落点。 |
| 可独立验收 | 该批结束时，不依赖后续批次即可跑出一组「命令 + 期望输出」判定本批合格。 |
| 门禁（gate） | `npm run check` 里的硬检查段；本任务的 `[doc-tree]` 段不合格即 `check 未通过`。 |
| 承接 | spec / testcase 的判据编号 → plan 的 Step 或「验收」行的映射关系。 |
| 假绿 | 命令跑出「通过」，但实际没覆盖被要求的面（例如验收只数文件存在、不判内容）。 |
| 判读窗口 | 某条判据允许被判定的时间区间；V-12 的窗口是「B1 之后、B3 之前」。 |
| hunk | `git diff` 里的一段连续改动；「逐 hunk 只含某字段」= 该文件所有改动行都只能属于这些字段。 |
| 受控例外 | 判据里显式允许的、唯一可接受的越界项（如 `current.json` 的一条 `M`）。 |
| P0 / P1 / P2 | P0 = 必错 / 无法执行 / 违反硬约束且无修法写在 plan 内；P1 = 批次出口必红或判据无落点，修法明确；P2 = 可改进，不影响本批出口。 |
| 三态（P2） | 每条 P2 给「采纳（本轮改）/ 登记（下轮改）/ 驳回（不改 + 理由）」之一。 |

---

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 结果 | 理由 | 证据 |
|---|---|---|---|---|---|
| A0 | 审计对象与前置件是否齐（plan / spec / testcase / PRD / 前三轮账） | 五件均存在且可读 = hit | hit | 全部读通；testcase 单文件 > 128KB，分段读第 1–400 行（用例表全在 153–301 行） | [plan](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md)；[spec](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md)；[testcase](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md)；[index.md](file:///d:/Seed/retro-skills/docs/prd/20261205113623-docs-placement-scs-and-testcase-first-flow/index.md)；[round-check.md](file:///d:/Seed/retro-skills/.session/reviews/2026-12-05-docs-placement-spec/round-check.md) |
| A1 | 终态对账：spec §6 的 V-1…V-15 + §11.3 的 B1–B8 步骤能否由 plan 的步骤集合到达 | 全部有落点 = hit；缺任一 = miss | **miss** | 14/15 条 V 有落点；**V-13（migrate 幂等）无 Step、无验收命令**，只在全局约束与收口清单里「记进 gate-record」 | spec 判据 [spec:180](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L180) 原文 `V-13（本节新增） \| migrate 幂等 \| scs doc migrate --dir docs/prd --apply 后重跑 dry-run → data.tasks 计数 0`；plan 只在 [plan:20](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L20) 原文 `幂等判据：migrate --apply 后重跑 dry-run 必须 0 项` 与 [plan:149](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L149) 原文 `V-12 / V-13 / V-14 / V-15 四条新增判据记进 gate-record`；无命令 |
| A2 | P0 / P1 是否清零 | P0 = 0 且 P1 = 0 = hit | **miss** | 本席判定 **P0 = 1、P1 = 5、P2 = 10**（明细见 C 节） | 见 C 节 |
| A3 | 落点抽查 ≥3：plan 引用的路径 / 行号锚是否真实存在且原文对得上 | 抽查全部命中 = hit；任一落空 = miss | **miss** | 抽 12 条：11 条命中、**1 条落空**（跨仓 `src/commands/program.ts` 与 `src/commands/registry.ts` 不存在，实际在 `src/program.ts` / `src/registry.ts`） | 见下方 A3 明细表；落空项另见 P1-03 |
| A4 | P2 三态是否齐（每条 P2 给「采纳 / 登记 / 驳回」+ 理由） | 10 条全部有三态 = hit | hit | P2-01…P2-10 逐条给三态（采纳 8 / 登记 2 / 驳回 0），无「悬空待定」 | C 节 P2 表最右列 |
| A5 | 数字一致：17 条迁移 / 1 条 skipped / 18 个根层 md / 6 个脚本 / 2 份 golden / 9 批 | 复算一致 = hit | hit | 8 项全部复算一致（见 A5 表）；P0/P1/P2 计数在文首、A2、C 节、结论四处一致 | 见下方 A5 表 |
| A6 | 升级项终裁：本席与他席/文档冲突是否按优先级处置并写明 | 每项写明采纳依据、不自行处置后果 = hit | hit | 唯一升级项 = P0-01（`current.json` 与 V-12 / TC-E-13 的 hunk 限定正面冲突，需 spec/TC 侧同批改口径）；本席只记录、不改判据、不代改 spec/TC | 见 P0-01「归口」行 |

### A3 抽查明细（12 条，逐条给原文子串）

| # | plan 引用的锚 | 真实原文 | 判定 |
|---|---|---|---|
| 1 | [plan:29](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L29)「`skipRefPaths` 支持」 | spec 对应键 [spec:355](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L355) 原文 `"skipRefPaths": [` 共 7 项 | hit |
| 2 | [plan:60](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L60)「`commands.ts:14`」 | [commands.ts:14](file:///d:/Seed/retro-skills/src/docgen/builders/agents/policy/definitions/commands.ts#L14) 原文 `verbs: ['npm run check', 'node scripts/check-all.mjs', 'node scripts/docs-placement/doc/doc-name.mjs --check', 'node scripts/common/checks/skill-dir.mjs'],` | hit |
| 3 | [plan:76](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L76)「`paths.ts:30/33`」 | [paths.ts:30](file:///d:/Seed/retro-skills/src/docgen/builders/agents/policy/definitions/paths.ts#L30) 原文 `{ id: 'docs.after', text: 'docs/after/' },`；[:33](file:///d:/Seed/retro-skills/src/docgen/builders/agents/policy/definitions/paths.ts#L33) 原文 `{ id: 'docs.retro', text: 'docs/superpowers/retro/' },` | hit |
| 4 | [plan:75](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L75)「`scope-sweep.mjs:31-32`」 | [scope-sweep.mjs:31-32](file:///d:/Seed/retro-skills/scripts/dev-workflow/checks/scope-sweep.mjs#L31-L32) 原文 `'docs/superpowers/retro/',` / `'docs/after/',` | hit |
| 5 | [plan:75](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L75)「`.dev-workflow.json:10`」+「`config.mjs:28`」 | [.dev-workflow.json:10](file:///d:/Seed/retro-skills/.dev-workflow.json#L10) 原文 `"historyPrefixes": ["docs/handoffs/", …, "docs/superpowers/retro/", "docs/after/", "docs/research/"],`；[config.mjs:28](file:///d:/Seed/retro-skills/scripts/dev-workflow/lib/config.mjs#L28) 原文 `'docs/superpowers/retro/', 'docs/after/', 'docs/research/',` | hit |
| 6 | [plan:59](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L59)「`build-cli-inventory.mjs` 三条」+「`cli-specs.mjs:168-210`」 | [build-cli-inventory.mjs:21-23](file:///d:/Seed/retro-skills/scripts/common/tools/build-cli-inventory.mjs#L21-L23) 原文 `['scripts/docs-placement/doc/doc-name.mjs', 'docs-placement', { help: true, json: true, … }],`；[cli-specs.mjs:168](file:///d:/Seed/retro-skills/scripts/common/lib/cli-specs.mjs#L168) 原文 `'doc-name': {` 至 [:210](file:///d:/Seed/retro-skills/scripts/common/lib/cli-specs.mjs#L210) 恰好覆盖三条契约 | hit |
| 7 | [plan:62](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L62)「`check-skill-criteria.test.mjs`（20+ 处）」 | Grep `docs-placement` → 该文件 **29 行**命中（含 `:28` / `:33-36` / `:48-50` / `:112-113` / `:226` / `:247` / `:257` / `:294-295` / `:308` / `:341`），plan 列的子集全在 | hit（但漏 `SRC` → 见 P1-01） |
| 8 | [plan:73](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L73)「`baseline.test.ts:12`」 | [baseline.test.ts:12](file:///d:/Seed/retro-skills/src/observation-check/test/baseline.test.ts#L12) 原文 `const EXPLORATION = join(ROOT, 'docs/after/20261026164718-agent-card-composition-exploration.md');` | hit |
| 9 | [plan:91](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L91)「`validate.test.mjs:50`」+「`dev-workflow-registry.test.ts:55`」 | [validate.test.mjs:50](file:///d:/Seed/retro-skills/skilldependencies/test/validate.test.mjs#L50) 原文 `assert.deepEqual(got, ['parliament', 'prd-to-specs'])`；[dev-workflow-registry.test.ts:55](file:///d:/Seed/retro-skills/src/docgen/builders/agents/test/dev-workflow-registry.test.ts#L55) 原文 `const exp = ['parliament', 'prd-to-specs'];` | hit |
| 10 | [plan:125](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L125)「`docgen-index.md:45` / `:12` / `:13`」 | [docgen-index.md:45](file:///d:/Seed/retro-skills/docs/prd/docgen-index.md#L45) 原文 `**rule / skill 文件生成恢复（2026-11-13 用户批准）**：P3、P4 启动范围限于`；[:12](file:///d:/Seed/retro-skills/docs/prd/docgen-index.md#L12) / [:13](file:///d:/Seed/retro-skills/docs/prd/docgen-index.md#L13) 原文 `暂停（2026-11-12 用户决定：先暂停 rule / skill 文件生成，见 D19）` | hit |
| 11 | [plan:126](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L126)「该文件第 5 行的「单一源」」 | [20261112134234-rule-skill-generation-pause.md:5](file:///d:/Seed/retro-skills/docs/prd/20261112134234-rule-skill-generation-pause.md#L5) 原文 `> 单一源：P3 / P4 状态与决策行在 \`docs/prd/docgen-index.md\` 的 §1 表与 D19；…` | hit |
| 12 | [plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L25)「Files（scs 仓）：… `src/commands/program.ts`、`src/registry.ts`」 | Glob `d:\Seed\skill-common-script\src\commands\*.ts` → **无** `program.ts` / `registry.ts`；实际 [program.ts:26](file:///d:/Seed/skill-common-script/src/program.ts#L26) 原文 `  registerCheckCommands(program);`，registry 在 `src/registry.ts` | **miss** → P1-03 |

### A5 数字复算

| 数 | plan / spec 的断言 | 本席复算 | 取数方式 | 一致 |
|---|---|---|---|---|
| `docs/prd` 根层 `.md` | 18（spec §7 #19） | 18（17 单文件 + `docgen-index.md`） | Glob `docs/prd/*.md` | ✔ |
| 待迁移 `file-to-dir` | 17（plan:38 / spec §11.3.1） | 17（18 − `docgen-index.md`；与 spec §11.3.1 的 17 行逐条同名） | Glob 比对 | ✔ |
| B1 skipped | 1（`docgen-index.md`，plan:43） | 1（该文件被 `SINGLETON_RE` 豁免：DEMO:67 原文 `^[a-z0-9-]+-index\.md$`） | Read DEMO:67 + judgeFile:169 | ✔ |
| `scripts/docs-placement` 文件数 | 6（plan:57） | 6 | Glob | ✔ |
| golden 契约待删 | 2（`doc-{name,migrate-stamps}.json`） | 2（目录内共 6 份，另 4 份属 check-plan / md-table / scope-sweep / check-gate-record） | Glob `data/golden/cli-contract/*` | ✔ |
| 批次 | 9（T0–T8） | 9（plan 标题 `## T0`…`## T8`） | Grep `^## T\d` | ✔ |
| `docs/prd` 已有 index 目录 | 17 个目录 + `rule-refactor` 仅 README（spec §7 #24） | 17 个 `*/index.md` + `20261105182104-rule-refactor/README.md` | Glob | ✔ |
| skill 判据数据源 | 删两份 model 后 0 条（spec §5 #23 空转） | `data/docgen/models/skills/` 现存 `.gitkeep` + 2 份 docs-placement model → 删后 0 条 | Glob | ✔ |

---

## B 节 按完成判据逐交付物核对（逐批 T0–T8）

| 批次 | 可独立验收 | 承接（spec / TC） | 缺口 |
|---|---|---|---|
| **T0** scs `doc` 命令组 + 本仓配置 | **部分**：四门有命令与期望（`5 passed` / 六名齐全 / `rules` 7 条 / `skipRefPaths` 7 条），但①未写 cwd=scs 仓根 ②「四门」实列 5 条命令 | spec §3 B0 行、§11.2.1/§11.2.3、§11.2.5；V-3；TC-J-01 / J-03 / J-04；PRD Q-13 | ①cwd 缺失（P1-03）②「四门」口径（P2-01）③TC-J-03 六条 META 只在 Step 文字、无验收命令 ④TC-C-05（`DEFAULT_CONFIG` 不含本仓专有路径）无 Step ⑤spec §11.7 的 `--dir` / `--template` 越界校验未派工（P2-09） |
| **T1** `docs/prd` 迁移（17 项） | **是**：4 条机判（根层计数 → 1；`tree` exit 0；`check:plans` exit 0；`git diff --name-status $base` 归档区只许 `A` + `current.json` 一条 `M`） | spec §11.3.1/§11.3.2/§11.3.3；V-1 / V-12 / V-15；TC-A-24/25/26/32/34/36/37 的实现面、TC-D-01 时点（B7 后）、TC-E-13 | ①**`current.json` 新增条目与 V-12 / TC-E-13 的「逐 hunk 只含 prd」正面冲突（P0-01）**②V-13 无落点（P1-05）③Step 3「命中清单只出现 11 个文件」无命令（P2-03） |
| **T2** 删 docs-placement 残面 + 接门 | **部分**：三处 `Test-Path` False、`npm run check` 末行、`scs check skills` 0 findings、`rg "scripts/docs-placement"` → 0 都可跑；但「`[doc-tree]` 出现一次」无判定命令 | spec §11.3.4、§11.2.4；V-2 / V-8 / V-14；TC-E-01 / E-02 / E-03 / I-06；PRD:88 | ①Step 6 夹具迁移不可执行且不完整（P1-01）②V-14 第二条（`build-cli-inventory.mjs` 0 命中）未进验收（P2-04）③`docs/guide/skills/README.md` 只写「段」，现场 22 处（P2-05）④门禁 `spawnSync('scs …')` 的 Windows 形态（P2-06） |
| **T3** 删 `docs/after` 与 `retro` | **部分**：计数 / 两条 `Test-Path` / `rg` → 0 可跑；「`baseline.test.ts` 所属测试段全绿」无具体命令 | spec §11.3.5；V-6；TC-E-04 / E-05 / E-15；§5 #24 | ①夹具目标目录 `src/observation-check/test/fixtures/` 现场不存在，`Copy-Item` 会失败（P2-02）②spec §5 #21（只读夹具）/ #22（symlink 环）无 Step 派工（P2-07） |
| **T4** 新建 `designing-testcase-first`，删 `prd-to-specs` | **部分**：五件 True / `prd-to-specs` False / `check` 通过可跑；但 `rg … → 0` **必红** | spec §11.3.6；V-4 / V-5；TC-F-01/02/03、E-06 / E-07、X-7；§5 #25 | ①缺 `skilldependencies/designing-testcase-first.json`（P1-02）②`rg 0` 与改动面不一致（P1-04）③guide 枚举不足（P2-05） |
| **T5** 新建 `writing-research` | **是**：三件 `Test-Path`、`manifest.json` 命中、`writing-handoffs` False、`scs check skills` 0 findings | spec §11.3.7；V-10；TC-G-01 / G-09 / G-10、E-14；PRD Q-8 / Q-12 | 内容型判据（TC-G-02 八栏非空 / G-03 两栏「不适用」/ G-06 节序）只有文件存在性验收（P2-10） |
| **T6** 删旧 command | **是**：`Test-Path` False + `rg "write-spec-testcase-plan"` → 0；仓外目录已写明「在仓外则只记账」 | spec §11.3.8；TC-E-12；PRD Q-9 | 无 |
| **T7** 迁 D19 / P3 / P4，删 `docgen-index.md` | **是**：`rg` 命中 / `rg docgen-index` → 0 / `docgen-index.md` False / 根层计数 → 0 / `npm run check`；路径口径已按 B1 后目录写（`…-pause/index.md`） | spec §11.3.9；V-9；TC-E-08 / E-09 / E-10 / E-11 / E-16、D-01；PRD Q-10 | 无（与 T1 路径口径一致，A3 第 11 条已核） |
| **T8** `writing-prd` demo 归档收口 | **是**：两条 `rg` 命中 + `demo-code.md` True + `scs check skills` 0 findings | spec §11.3.10；V-11；TC-H-01 / H-03 / H-05 / H-07；PRD Q-15 / Q-16 | 内容型判据（H-05「附录 A 写不适用」）无内容断言（P2-10） |

**依赖顺序核对（用户点名的 5 项）**

| # | 依赖 | 判定 | 证据 |
|---|---|---|---|
| 1 | T1 先于 T2（门禁） | ✔ | [plan:12](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L12) 原文 `**B1 必须先于 B2**（门禁上线前 scs doc tree 已 exit 0）`；且 T1 验收已要求 `tree … exit 0` 后才进 T2 |
| 2 | T0 四门 | ✔（口径瑕疵） | [plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) 四门前置齐全；口径见 P2-01 |
| 3 | T3 测试夹具先建后删 | ✔ | [plan:73](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L73) Step 1 复制 → [plan:74](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L74) Step 2 `git rm -r`，顺序正确（目录不存在见 P2-02） |
| 4 | T4 两处依赖断言同批 | ✔（面不全） | [plan:91](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L91) 两处均列；未列 test 名/注释 → P1-04 |
| 5 | T7 与 T1 的路径口径 | ✔ | [plan:125-126](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L125-L126) 用 `…-pause/index.md`（B1 后路径），[plan:131](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L131) 验收同口径 |

**命令真实性核对（用户点名的 7 条）**

| 命令 | 存在 | 证据 |
|---|---|---|
| `npm run check` | ✔ | `package.json:6` 原文 `"check": "node scripts/check-all.mjs",` |
| `npm run doc:name` | ✔（现落点将被删，T2 改指） | `package.json:22` 原文 `"doc:name": "node scripts/docs-placement/doc/doc-name.mjs --check docs",` |
| `npm run check:quick` | ✔ | `package.json:8` 原文 `"check:quick": "node scripts/common/tools/check-impact.mjs --quick",` |
| `npm run check:plans` | ✔ | `package.json:27` 原文 `"check:plans": "node scripts/dev-workflow/checks/check-current-plans.mjs",` |
| `npm run inventory:cli` | ✔ | `package.json:12` 原文 `"inventory:cli": "node scripts/common/tools/build-cli-inventory.mjs",` |
| `npm run agents:baseline:update` | ✔ | `package.json:36` 原文 `"agents:baseline:update": "node src/docgen/models/agents/scripts/update-baseline.ts --all",` |
| `scs doc …` | 待 T0 创建（跨仓无 `doc.ts`；`src/commands/` Glob 未命中 `doc.ts`） | `d:\Seed\skill-common-script\package.json:19` 原文 `"typecheck": "tsc --noEmit",`（四门依赖的命令在 scs 仓存在） |

**回滚核对**

| 批次 | 回滚动作是否写明 | 可行性 | 证据 |
|---|---|---|---|
| T0 | ✔ 回退 scs 仓 commit；本仓删 `doc-placement.json` | 可行 | [plan:156](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L156) |
| T1 | ✔ `git checkout -- docs/prd; git clean -fd docs/prd` + 手工恢复 `.json` | 可行（`git clean` 已写明） | [plan:21](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L21) 原文 `B1 额外需要 git clean -fd docs/prd（git checkout 收不回新建目录）`；[plan:157](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L157) |
| T2 | ✔ 回退 commit；先删生成器条目再重生成 | 可行 | [plan:158](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L158) |
| T3 / T4 / T5 / T6 / T7 / T8 | ✔ 均有「回退该 commit」+ 专项提示 | 可行 | [plan:159-164](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L159-L164) |

---

## C 节 问题清单

### P0（1 条）

| # | 问题 | 证据（path:line + 原文） | 最小修法 | 归口 |
|---|---|---|---|---|
| P0-01 | **`current.json` 的改动与 V-12 / TC-E-13 的「逐 hunk 只含 `prd` 两个字段」正面冲突**：plan 的 T0 Step 1 往 `current.json` 新增一条 `{id,status,plan}` 条目，收口清单又把该条改 `已完成`；这两处 diff 既不是 `prd` 字段，也不是新增文件（`A`），按 V-12 / TC-E-13 字面判定必红，而 plan 的 T1 Step 6 只查 `--name-status`、查不出 hunk 内容 → 交付审计时无法判「合格」 | plan：[plan:28](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L28) 原文 `在 current.json 增一条 { id: 'docs-placement-scs-flow', status: '进行中', plan: '…' }`；[plan:150](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L150) 原文 `current.json 本任务条目改 已完成`；[plan:47](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L47) 原文 `git diff --name-status $base -- … 只允许 A + plans/current.json 一条 M`（只判状态，不判 hunk）。spec：[spec:179](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L179) 原文 `(b) docs/superpowers/plans/current.json 一条 M（git diff $base -- … 逐 hunk 只含 prd 两个字段）`。testcase：[testcase:231](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md#L231) 原文 `受控例外（唯一，依据 spec A15）：docs/superpowers/plans/current.json 允许一条 M，且 git diff $base -- … 逐 hunk 只含 prd 两个字段变化` | 在 T1 Step 6 把受控例外写成三类行并同步 spec A18 / TC-E-13：(a) `prd` 两处值变更、(b) 本任务条目新增 3 行（`id` / `status` / `plan`）、(c) 收口时 `status` 由 `进行中` → `已完成`；或把条目新增与状态变更挪到 V-12 判读窗口之外（B1 前 / B3 后）。改 1 行判据 + 1 行 Step | **升级**：spec §9 A18 / TC-E-13 需同批改口径；本席只记录，不裁决、不改这三份文件 |
| | | | | |

### P1（5 条）

| # | 问题 | 证据（path:line + 原文） | 最小修法 | 三态 |
|---|---|---|---|---|
| P1-01 | **T2 Step 6 的 `check-skill-criteria` 夹具迁移不可执行且不完整**：①Step 1 先删两份 model，Step 6 又要「复制两份 model 到 fixtures」——源文件已不在工作区；②plan 未指派把测试的 `SRC` 常量改指 fixtures 目录（不改则该测试读空目录）；③未写复制件里的 `skill` 字段与 criterion id 前缀同步改名，而 `TC-E-02` 要求非 docs/非 eval 面 `docs-placement` 0 命中 | ①[plan:57](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L57) 原文 `Step 1 删目录与数据：… data/docgen/models/skills/docs-placement{,.testcase}.json …`，[plan:62](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L62) 原文 `Step 6 迁 skill-criteria 夹具：两份 model 复制到 scripts/common/checks/fixtures/skill-criteria/`；②[check-skill-criteria.test.mjs:12](file:///d:/Seed/retro-skills/scripts/common/checks/check-skill-criteria.test.mjs#L12) 原文 `const SRC = join(ROOT, 'data', 'docgen', 'models', 'skills')`（plan 全文 0 处 `SRC`）；③[check-skill-criteria.test.mjs:48-49](file:///d:/Seed/retro-skills/scripts/common/checks/check-skill-criteria.test.mjs#L48-L49) 原文 `assert.equal(existsSync(join(SRC, 'docs-placement.json')), true)`，[:51](file:///d:/Seed/retro-skills/scripts/common/checks/check-skill-criteria.test.mjs#L51) 原文 `assert.equal(doc.skill, 'docs-placement')` | Step 6 改写为三步：①先从 `git show HEAD:data/docgen/models/skills/docs-placement{,.testcase}.json` 取值再落 fixtures（或把复制挪到 Step 1 之前）；②明确「`SRC`（:12）改指 `scripts/common/checks/fixtures/skill-criteria`」；③明确「复制件内 `skill` → `sample-skill`、criterion id 前缀 `docs-placement-` → `sample-skill-`」 | 采纳 |
| P1-02 | **T4 缺建 `skilldependencies/designing-testcase-first.json`**：`manifest.json` 的 skills 列表必须与同目录 `.json` 文件一一对应，只改 manifest 不改文件集 → `npm run check` 的 ② 测试段必红，T4 出口（`npm run check` 末行 `check 全部通过`）无法达成 | [plan:90](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L90) 原文 `Step 4 删 skills/prd-to-specs/（7 文件）+ skilldependencies/prd-to-specs.json；改 manifest.json:3、dev-workflow.json:7`（无新建依赖件）；[plan:85](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L85) 的 Files 行同样无该文件；[validate.test.mjs:13-17](file:///d:/Seed/retro-skills/skilldependencies/test/validate.test.mjs#L13-L17) 原文 `const files = readdirSync(here).filter(…).map((f) => f.replace(/\.json$/, '')).sort()` / `assert.deepEqual([...m.skills].sort(), files)`；[check-all.mjs:194](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L194) 原文 `spawnSync(process.execPath, ['--test', … '**/*.test.mjs', '**/*.test.ts']` 会跑到该测试 | Step 4 增一句「新建 `skilldependencies/designing-testcase-first.json`（`skill` = `designing-testcase-first`，依赖 `parliament`）」，Files 行加上该文件。对照 T5 Step 4 已写对（[plan:105](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L105) 原文 `skilldependencies/writing-research.json + manifest.json 增 writing-research`） | 采纳 |
| P1-03 | **T0 跨仓文件路径写错 + 四门没写 cwd**：plan 把注册文件写成 `src/commands/program.ts` / `src/commands/registry.ts`（现场不存在），且 Step 5 的四门没写「在 scs 仓根跑」——在本仓跑 `npm run typecheck` / `npx vitest run src/commands/doc.test.ts` 会跑到另一个仓的检查 | [plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L25) 原文 `Files（scs 仓）: src/commands/doc.ts（新）、src/commands/doc.test.ts（新）、src/commands/program.ts、src/registry.ts`；现场：[program.ts:26](file:///d:/Seed/skill-common-script/src/program.ts#L26) 原文 `  registerCheckCommands(program);`（路径 `d:\Seed\skill-common-script\src\program.ts`）；[plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) 原文 `跑 B0 四门：npm run typecheck → npx vitest run src/commands/doc.test.ts → npm run build → npm i -g . → scs doc --help`（无 cwd） | Files 行改为 `src/program.ts`、`src/registry.ts`（或省略仓根前缀、统一写「scs 仓根相对路径」）；Step 5 开头加 `cd d:\Seed\skill-common-script`（并保留末尾 `scs doc --help` 在任意目录可跑） | 采纳 |
| P1-04 | **T4 的 `rg … → 0` 验收与改动面不一致**：Step 5 只改 `validate.test.mjs:50` 的期望数组，但该文件 `:45` 注释与 `:47` 测试名都含 `prd-to-specs`，而验收 `rg -n "prd-to-specs" skilldependencies …` 的扫描面包含该文件 → 验收必红；同类还有 `dev-workflow-registry.test.ts:51` 的测试名（不在本次 `rg` 面，但同样是残留） | [plan:96](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L96) 原文 `rg -n "prd-to-specs" skilldependencies README.md skills docs/guide → 0`；[plan:91](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L91) 原文 `Step 5 改两处依赖断言：…validate.test.mjs:50…`；[validate.test.mjs:45](file:///d:/Seed/retro-skills/skilldependencies/test/validate.test.mjs#L45) 原文 `// D2（spec §2 P-6）：依赖集合「恰为」parliament + prd-to-specs——多一个 / 少一个都红。`，[:47](file:///d:/Seed/retro-skills/skilldependencies/test/validate.test.mjs#L47) 原文 `test('dev-workflow：依赖集合恰为 parliament + prd-to-specs', () => {`；[dev-workflow-registry.test.ts:51](file:///d:/Seed/retro-skills/src/docgen/builders/agents/test/dev-workflow-registry.test.ts#L51) 原文 `test('TC-E22 dev-workflow 依赖集合恰为 parliament + prd-to-specs（多一个 / 少一个必红）', () => {` | Step 5 改为「按 `rg -n "prd-to-specs"` 全量清点后逐处改（至少 `:45` 注释、`:47` 测试名、`:50` 期望数组；`dev-workflow-registry.test.ts` 的 `:51` / `:55` 同批）」，或把验收的 `rg` 收窄到「非 test 文件」并另立一条测名检查 | 采纳 |
| P1-05 | **V-13（`migrate` 幂等）无落点**：spec 把 V-13 列为「由 plan 的验收命令覆盖」的新增判据，但 plan 的 T1 没有「apply 后重跑 dry-run 得 0 项」的 Step 或验收命令，只在全局约束与收口清单「记进 gate-record」；该判据无法被判 | spec：[spec:180](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L180) 原文 `V-13（本节新增） \| migrate 幂等 \| scs doc migrate --dir docs/prd --apply 后重跑 dry-run → data.tasks 计数 0`；spec [spec:184](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L184) 原文 `V-12 / V-13 / V-14 / V-15 未被 TC 承接，由 plan 的验收命令覆盖（A12）`；plan：[plan:20](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L20)、[plan:149](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L149)（均无命令） | T1 Step 6 增一条：`scs doc migrate --dir docs/prd --json`（dry-run）→ `$LASTEXITCODE` 0 且 `$j.data.tasks.Count` 0；T1「验收（可跑）」同步加该行 | 采纳 |

### P2（10 条）

| # | 问题 | 证据（path:line + 原文） | 最小修法 | 三态 |
|---|---|---|---|---|
| P2-01 | T0 「四门」实列 5 条命令，验收又写「四条全过」，口径不一 | [plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) 原文 `跑 B0 四门：npm run typecheck → npx vitest run … → npm run build → npm i -g . → scs doc --help；四条全过`；[plan:36](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L36) 原文 `四门 $LASTEXITCODE 全 0` | 写成「四门 + 一条安装前置（`npm i -g .`）」，验收改「5 条 `$LASTEXITCODE` 全 0」 | 采纳 |
| P2-02 | T3 夹具目标目录现场不存在，`Copy-Item` 会失败 | [plan:73](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L73) 原文 `把 docs/after/20261026164718-agent-card-composition-exploration.md 复制到 src/observation-check/test/fixtures/`；Glob `src/observation-check/test/fixtures/*` → 0 命中（目录未建） | Step 1 加 `New-Item -ItemType Directory -Force src/observation-check/test/fixtures` | 采纳 |
| P2-03 | T1 Step 3「命中清单只出现 11 个文件」无命令，不可机判 | [plan:44](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L44) 原文 `复核引用回写面：命中清单必须只出现 docs/prd/** 内的 11 个文件` | 给命令：`$h = (rg -l --fixed-strings <旧路径> . | Sort-Object)` 后断言「全部以 `docs/prd/` 开头且计数 11」 | 登记 |
| P2-04 | T2 验收「`[doc-tree]` 出现一次」无判定命令；V-14 第二条（生成器 0 命中）未进 T2 验收 | [plan:67](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L67) 原文 `` `[doc-tree]` 在 `npm run check` 输出里出现一次且不阻断 ``；spec V-14 见 [spec:181](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L181) 原文 `rg -n "docs-placement" scripts/common/tools/build-cli-inventory.mjs → 0` | 验收补 `((npm run check) | Select-String -Pattern '\[doc-tree\]').Count` → 1；补 `rg -n "docs-placement" scripts/common/tools/build-cli-inventory.mjs` → 0 | 采纳 |
| P2-05 | `docs/guide/skills/README.md` 只写「段」，现场 22 处（含架构图节点与依赖矩阵行），按字面只改小节会留下大量旧指向 | [plan:61](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L61) 原文 `docs/guide/skills/README.md 的 docs-placement 段`；[plan:92](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L92) 原文 `docs/guide/skills/README.md（prd-to-specs 段）`；Grep 该文件 `docs-placement|prd-to-specs` → 22 行（含 `:18` / `:26` / `:74` / `:86` / `:96` / `:138` / `:180` / `:220`） | 两处改写为「按 `rg -n "docs-placement|prd-to-specs" docs/guide/skills/README.md` 全量清点（现 22 处，含架构图与矩阵行）逐处改指」 | 采纳 |
| P2-06 | 门禁实现方式在 Windows 上有坑：spec 文案写 `spawnSync('scs doc tree …')`，本仓惯例是 `spawnSync(process.execPath, […])` | [plan:63](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L63) 原文 `插入 [doc-tree] 段（spec §11.2.4 文案）`；本仓惯例 [check-all.mjs:726](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L726) 原文 `spawnSync(process.execPath, [join(root, 'scripts', 'common', 'checks', 'check-skill-criteria.mjs')], { cwd: root, encoding: 'utf8' })` | Step 7 加一句：`spawnSync('scs', ['doc','tree',…], { shell: true })` 或解析 `scs.cmd`；否则 Windows 下 `ENOENT` 会把 `npm run check` 打红 | 采纳 |
| P2-07 | spec §5 的 #21（Windows 只读夹具）/ #22（symlink 环）无 plan 派工，只能靠「照抄 DEMO」隐式实现 | spec [spec:154](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L154) 原文 `stderr 只给 无法写入 提示、退出码取业务结论；夹具执行后必须还原（TC-C-04）`；[spec:155](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L155) 原文 `e.isSymbolicLink() 一律跳过（DEMO:100 / :200）`；plan T0 Step 2 的三处差异未含这两项（[plan:29](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L29)） | T0 Step 2 的差异清单补 (d)「写盘失败只打 `无法写入`、退出码取业务结论」与 (e)「`walkFiles` 跳过 symlink」；或在 Step 2 明确「DEMO §1 的这两处行为照抄，不得简化」 | 登记 |
| P2-08 | 活文档 `docs/guide/rules/README.md` 仍把 `docs-placement` 当承接方（技能将删），plan 未列该文件 | [docs/guide/rules/README.md:4](file:///d:/Seed/retro-skills/docs/guide/rules/README.md#L4) 原文 `S-4/S-5 的 docs-placement 试点已落`；[:24](file:///d:/Seed/retro-skills/docs/guide/rules/README.md#L24) 原文 `\| docs-convention \| **已承接（2026-11-08）** → docs-placement（目录 / 命名 / .session）+ carrier-conventions/references/rule-content.md` | 不改（`docs/**` 在 TC-E-02 扫描面外，且属历史承接记录）；建议 T2 末尾在 gate-record 记一行「该文件按历史记录保留」，避免下轮误判为残留 | 驳回（理由：历史承接记录，非活指向；改它反而与「历史不改」冲突） |
| P2-09 | spec §11.7 的 `--dir` / `--template` 越界校验未进 T0 Step 2 的差异清单（只写了 `--config` 与 `--dir` 含 `..`） | [plan:29](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L29) 原文 `+ 配置合法性校验（rules 数组 / dir 不含 .. / stamp 与 layout 枚举 / --config 与 --dir 必须落在 --root 内）`；spec [spec:540](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L540) 原文 `` --dir / --config / --template 解析后必须在 <root> 内，含 .. 或绝对路径越界 → exit 2 `` | Step 2 (c) 补 `--template` 越界校验 | 采纳 |
| P2-10 | T5 / T8 的内容型判据只有「文件存在」验收，无内容断言（八栏非空、节序、附录 A 写「不适用」） | [plan:108](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L108) 原文 `三件 Test-Path 全 True；rg -n "writing-research" skilldependencies/manifest.json 命中；Test-Path skills/writing-handoffs → False`；[plan:141](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L141) 原文 `rg -n "demo-code.md" skills/writing-prd/SKILL.md 与 rg -n "demo-code" …/section-guide.md 均命中；Test-Path …/demo-code.md → True` | 各补一条 `rg`：T5 断 `assets/research-template.md` 含「数字取数命令」「查无记录」两栏名；T8 断 `section-guide.md` 含「demo 归档」节标题 | 登记 |

**P2 三态汇总**：采纳 6（P2-01 / 02 / 04 / 05 / 06 / 09）、登记 3（P2-03 / 07 / 10）、驳回 1（P2-08，理由见行内）。

---

## 本席清单（8 行，逐行必答）

| # | 条目 | 判定 | reason（miss/na 必填） | evidence |
|---|---|---|---|---|
| 1 | 审计席卡：卡片合规核对（字段覆盖必填、建议解法非空、原文引句非空） | na | 不适用：本轮被审对象是 **plan**，不是评审席卡；席卡合规核对无对象 | 审计对象见文首「审计对象」行 |
| 2 | 审计席卡：级别匹配核对（冲突证据 ≥2、触发序列非空） | na | 不适用：本轮不评席卡定级 | 同上 |
| 3 | 审计席卡：答辩合规核对（答辩判定、修法落点非空） | na | 不适用：本轮无席卡答辩件 | 同上 |
| 4 | 审计席卡：计数一致核对（求和 = 卡片数） | na | 不适用：本轮不是卡片轮；本表的「计数一致」由 A5 承担（P0 1 + P1 5 + P2 10 = 16，四处一致） | 本表 A5 行 |
| 5 | 审计席卡：轮际对账核对（承诺全部在本轮清单） | na | 不适用：本轮为 plan 审计，非议会轮际对账；轮际对账见 `.session/reviews/2026-12-05-docs-placement-spec/round-check.md` | [round-check.md](file:///d:/Seed/retro-skills/.session/reviews/2026-12-05-docs-placement-spec/round-check.md) |
| 6 | 审计席卡：落点真实核对（锚点行存在） | na | 不适用（席卡面）；等效核对已由 **A3（12 条锚点抽查）** 承担 | A3 明细表 |
| 7 | 审计席卡：证据复算核对（记录输出首行 = 实际输出首行） | na | 不适用：本席无命令权限，未产生「记录输出」；本表所有结论用 path:line + 原文，可被复跑者原样复算 | 文首「取数说明」行 |
| 8 | 审计席卡：转录逐字核对（gate-record 摘句行号） | na | 不适用：本轮无 gate-record 转录件 | 同上 |

---

## 结论

**P0 = 1、P1 = 5、P2 = 10（合计 16）。P0 / P1 未清零 → 不放行。**

- plan 的骨架是成立的：T0→T8 的顺序、B1 先于 B2、每批一个 commit、每批回滚、B1 的 `git clean` 均已写清（A5 / 回滚表）；用户点名的「缺失动作」清单（`m6-*` 两个测试、`build-cli-inventory`、`paths.ts`、`scope-sweep`、`keywords.json`、`check-skill-criteria.test.mjs`、`baseline.test.ts`）**全部有落点**，未发现漏派工。
- 阻点集中在「批次出口会红」与「判据无落点」两类：`current.json` 与 V-12 / TC-E-13 的 hunk 口径正面冲突（P0-01）、T2 夹具迁移与 T4 依赖件缺失（P1-01 / P1-02）、T0 跨仓路径与 cwd（P1-03）、T4 的 `rg 0` 与改动面不一致（P1-04）、V-13 无落点（P1-05）。
- 行号锚质量高：12 条抽查 11 命中，唯一落空是跨仓 `program.ts` / `registry.ts` 的目录前缀（plan 与 spec 同错，属继承缺陷）。

## 打回清单（按修完顺序）

1. **P0-01**：`current.json` 的受控例外扩为三类行，同步 spec A18 / TC-E-13（需 spec、TC 同批改口径）。
2. **P1-01**：重写 T2 Step 6（复制顺序 / `SRC:12` / JSON 内 `skill` 与 criterion id 前缀）。
3. **P1-02**：T4 补建 `skilldependencies/designing-testcase-first.json`。
4. **P1-03**：T0 Files 行改 `src/program.ts` / `src/registry.ts`；四门写 `cd d:\Seed\skill-common-script`。
5. **P1-04**：T4 Step 5 改「按 `rg` 全量清点」（含 `validate.test.mjs:45/47`、`dev-workflow-registry.test.ts:51`）。
6. **P1-05**：T1 Step 6 与验收补 V-13 的幂等命令。
7. P2-01 / 02 / 04 / 05 / 06 / 09 顺手改；P2-03 / 07 / 10 登记；P2-08 驳回（理由见行内）。

---

## 校验

| 校验项 | 结果 | 说明 |
|---|---|---|
| 必填字段全在（核对项 / 核对内容 / 结果 / 证据 / A 节 / A1–A6 / B 节 / B 列 / 结论 / 打回清单） | ✔ | 见 A 节、B 节、结论、打回清单 |
| 求和 = 条目数 | ✔ | P0 1 + P1 5 + P2 10 = 16，与四处计数一致 |
| 锚点项 ≥ 3 | ✔ | A3 抽查 12 条 + B 节命令 7 条 + 回滚 8 条 |
| gate-record 行存在 | na | 不适用：本轮为 plan 审计，未产生 `gate-record.md`（该件由 T0 Step 1 建，属实现期产物，本席禁写） |
| 每条 P 项带 path:line + 原文子串 | ✔ | C 节 16 条逐条给出 |
| 未写 plan / spec / testcase / PRD | ✔ | 本席只写本文件 |
| 术语中文解释非空 | ✔ | §0 共 10 条 |

---

## 复审（第 2 轮）

> **复审对象**：同上 plan（主 agent 已按第 1 轮意见修改，**只改 plan**，未改 spec / testcase / PRD——本席复核时 spec 第 179 / 180 / 272 行、testcase 第 220 / 231 行仍为第 1 轮原文）。
> **复审范围**：仓库 `retro-skills`（`d:\Seed\retro-skills`），时点 `2026-12-05`；对象 = 修改后的 plan 全文（1–165 行）与本轮 7 条修法声明。
> **回答目标**：第 1 轮 P0 1 / P1 5 是否清零、有没有新引入的 P0 / P1；P2 三态。
> **取数说明**：本环境无 shell，**未执行任何命令**；证据仍为 `path:line + 原文子串` 与 Grep / Glob 命中集。
> **术语**：本节沿用 §0 术语表（「落点」「可独立验收」「hunk」「受控例外」「假绿」）；新增「安装前置」= `npm i -g .`，其产物是**安装当时的 `dist/` 拷贝**，此后再 `npm run build` 不会回灌全局件。

### A 节 过程闭环（第 2 轮）

| 项 | 核对内容 | 结果 | 理由 | 证据 |
|---|---|---|---|---|
| A1' | 第 1 轮 P0-01 是否清零 | hit | 已清零：登记笔先提交、`$base` 后取，登记笔不进 V-12 / TC-E-13 的 diff | [plan:15](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L15) 原文 `先在 T0 Step 1 提交「登记本任务」这一笔…**然后**记 $base = git rev-parse HEAD`；[plan:28](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L28) 原文 `提交 chore(plan): register docs-placement-scs-flow；**再**记 $base = git rev-parse HEAD 写入 gate-record` |
| A2' | 第 1 轮 P1 5 条是否清零 | miss | 4 条清零（P1-01 / 02 / 03 / 05），**1 条未清零**（P1-04：验收 `rg` 缺 eval 豁免） | 见 P1' 表 |
| A3' | 是否新引入 P0 / P1 | miss | 新增 **1 条 P1**（P1-06：T0 Step 5 把 `npm i -g .` 提到 `npm run build` 之前）；无新 P0 | 见 P1-06 |
| A4' | P2 三态是否齐 | hit | P2-01…P2-12 逐条给「已采纳 / 仍未采 / 沿用」，无悬空 | 见 P2' 表 |
| A5' | 计数一致 | hit | P0 0 + P1 2 + P2 12 = 14，文首小结与本节两处一致 | 本节结论 |
| A6' | 升级项终裁 | hit | 第 1 轮唯一升级项（P0-01 需 spec / TC 同批改）**已被 plan 自行规避**（不再需要改判据，登记笔移出基线）；本轮升级项 = 0，未裁决他人分歧 | [plan:28](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L28) |

### 逐条核实本轮修法（7 条声明）

| # | 修法声明 | 判定 | 证据（path:line + 原文） |
|---|---|---|---|
| 1 | P0-01：登记笔先提交，再记 `$base` | **到位** | [plan:28](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L28) 原文 `提交 chore(plan): register docs-placement-scs-flow；**再**记 $base = git rev-parse HEAD 写入 gate-record（此后所有实现改动都以该 SHA 为基，登记笔不进 V-12 / TC-E-13 的 diff）`；[plan:48](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L48) 的 `$base` 判读未变，与 [spec:179](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L179) 原文 `以 B0 前 $base = git rev-parse HEAD 为基` 可对齐 |
| 2 | P1-01：T2 先迁夹具后删数据 + `SRC` + JSON 改名 | **到位** | [plan:58](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L58) 原文 `Step 1 **先迁夹具、后删数据**…把 check-skill-criteria.test.mjs:12 的 SRC 常量改指 fixtures/skill-criteria`；[plan:59](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L59) 原文 `Step 2 删目录与数据`（顺序已对调） |
| 3 | P1-02：T4 补新依赖文件 | **到位** | [plan:86](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L86) 原文 `` `skilldependencies/designing-testcase-first.json`（新） ``；[plan:91](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L91) 原文 `**新增** skilldependencies/designing-testcase-first.json（validate.test.mjs:13-17 要求 manifest 与文件集一一对应）` |
| 4 | P1-03：跨仓路径 + `cd` | **到位** | [plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L25) 原文 `Files（scs 仓，先 cd d:\Seed\skill-common-script）: … src/program.ts、src/registry.ts`（已与现场 [program.ts:26](file:///d:/Seed/skill-common-script/src/program.ts#L26) 一致） |
| 5 | P1-04：T4 Step 5 补注释 / 测试名，验收改全仓 `rg` | **未到位（残留）** | 改动面已补：[plan:92](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L92) 原文 `` `validate.test.mjs:45/:47/:50`…与 `dev-workflow-registry.test.ts:51/:55` 同步改 ``；但验收命令缺 eval 豁免 → 必红：[plan:97](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L97) 原文 `` `rg -n "prd-to-specs" --glob '!docs/**' --glob '!output/**'` → 0 ``；现场仍有命中：[answers.json:94](file:///d:/Seed/retro-skills/data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json#L94) 原文 `…（agent-modeling、assertion-quality、carrier-conventions、dev-workflow、docs-placement、dry-refactor-newadd、parliament、parliament-ledger、plain-language、prd-to-specs、…）`；该文件被冻结：[spec:272](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L272) 原文 `eval 答案键冻结；TC-E-02 已收窄为排除 data/docgen/models/rules/**/eval/**`；TC 已有正确写法：[testcase:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md#L220) 原文 `` `rg -n "docs-placement" --glob '!docs/**' --glob '!output/**' --glob '!data/docgen/models/rules/**/eval/**'` → 0 `` |
| 6 | P1-05：T1 加 Step 4b（幂等） | **到位** | [plan:46](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L46) 原文 `Step 4b 幂等复验（V-13）：再跑一次 scs doc migrate --dir docs/prd（dry-run）→ tasks 计数 0；读数写进 gate-record` |
| 7 | P2 侧 6 条（门禁口径 / T3 建目录 / 22 处清点 ×2 / spawnSync 形态） | **部分到位** | 已采纳 4 条（T3 建目录 [plan:74](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L74) 原文 `New-Item -ItemType Directory src/observation-check/test/fixtures`；22 处 [plan:63](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L63) / [plan:93](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L93) 原文 `现场 22 处，逐处改指`；spawnSync [plan:64](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L64) 原文 `spawnSync('scs doc tree --dir docs/prd --require-index --json', { cwd: root, encoding: 'utf8', shell: true })`）；**门禁口径只改了 Step、验收行仍写「四门」**：[plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) 原文 `五条命令、四条门禁` vs [plan:36](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L36) 原文 `四门 $LASTEXITCODE 全 0`；且这次调整引入新 P1-06 |

### P0'（0 条）

无。第 1 轮唯一 P0 已清零（A1'）。

### P1'（2 条）

| # | 问题 | 证据（path:line + 原文） | 最小修法 | 来源 |
|---|---|---|---|---|
| **P1-04（未清零）** | T4 验收 `rg … → 0` 的扫描面没排除 `data/docgen/models/rules/**/eval/**`，而该目录下 `answers.json:94` 含 `prd-to-specs` 且被 spec A16 冻结 → 照 plan 字面跑，验收必红；若为过验收去改该文件，则违反 A16 冻结 | [plan:97](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L97) 原文 `` `rg -n "prd-to-specs" --glob '!docs/**' --glob '!output/**'` → 0 ``；[answers.json:94](file:///d:/Seed/retro-skills/data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json#L94) 原文 `…plain-language、prd-to-specs、rule-eval…`；[spec:272](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L272) 原文 `eval 答案键冻结；TC-E-02 已收窄为排除 data/docgen/models/rules/**/eval/**`；正确写法见 [testcase:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md#L220) | 验收命令补第三个 glob：`--glob '!data/docgen/models/rules/**/eval/**'`（与 TC-E-02 同形） | 第 1 轮 P1-04 残留 |
| **P1-06（新引入）** | T0 Step 5 把安装前置 `npm i -g .` 排在 `npm run build` **之前**：`npm i -g` 装的是**安装当时**的 `dist/` 拷贝，随后再 build 不会回灌全局件 → 最后一步 `scs doc --help` 测到的是旧全局 CLI，六名断言必败（B0 门禁必红一次）；spec §11.6 的既定顺序是「先 build + 再 install」 | [plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) 原文 `安装前置 npm i -g .，随后四条门禁 npm run typecheck → npx vitest run src/commands/doc.test.ts → npm run build → scs doc --help`（install 在 build 前）；[spec:536](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L536) 原文 `` 先 `npm run build` + `npm i -g .` ``；[plan:36](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L36) 原文 `四门 $LASTEXITCODE 全 0` | 恢复为 `typecheck → vitest → build → npm i -g . → scs doc --help`（安装作「build 之后、--help 之前」的前置），并把验收行写全「5 条命令 `$LASTEXITCODE` 全 0」 | 本轮新引入（修 P2-01 时的顺序回归） |

### P2'（12 条，三态）

| # | 上轮问题 | 本轮状态 | 证据 |
|---|---|---|---|
| P2-01 | 「四门」实列 5 条命令 | **仍未采（后半）**：Step 已写「五条命令、四条门禁」，验收行仍写「四门」；且该调整引入 P1-06 | [plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) / [plan:36](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L36) |
| P2-02 | T3 夹具目录不存在 | **已采纳** | [plan:74](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L74) |
| P2-03 | T1 Step 3「11 个文件」无命令 | **仍未采** | [plan:44](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L44) 原文仍为纯文字「命中清单必须**只**出现 `docs/prd/**` 内的 11 个文件」 |
| P2-04 | T2 验收「`[doc-tree]` 一次」无命令 + V-14 第二条未进验收 | **仍未采** | [plan:68](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L68) 原文未变 |
| P2-05 | guide 22 处枚举不足 | **已采纳** | [plan:63](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L63)、[plan:93](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L93) |
| P2-06 | `spawnSync('scs …')` 的 Windows 形态 | **已采纳** | [plan:64](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L64) 原文含 `shell: true` |
| P2-07 | spec §5 #21 / #22 无派工 | **仍未采** | [plan:29](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L29) 原文仍为「补三处差异」 |
| P2-08 | `docs/guide/rules/README.md` 旧指向 | **沿用（驳回）** | 理由同第 1 轮：历史承接记录，`docs/**` 在 TC-E-02 扫描面外 |
| P2-09 | `--template` 越界校验 | **仍未采** | [plan:29](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L29) 原文仍只写 `--config` 与 `--dir` |
| P2-10 | T5 / T8 只有存在性验收 | **仍未采** | [plan:109](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L109)、[plan:142](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L142) |
| P2-11 | （新）新依赖文件内容未规定 | **登记**：只说「新增」，未写该文件的 `dependencies.skills` 取值；写错会在「依赖都在套件内」那条断言红 | [plan:91](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L91) 原文 `**新增** skilldependencies/designing-testcase-first.json（validate.test.mjs:13-17 要求…）`；[validate.test.mjs:33](file:///d:/Seed/retro-skills/skilldependencies/test/validate.test.mjs#L33) 原文 `for (const d of man.skills) assert.equal(known.has(d.name), true, \`${f} 依赖了套件外的 ${d.name}\`)` |
| P2-12 | （新）基线 / commit 口径三处未对齐 | **登记**：①全局约束写「每批一个 commit」，T0 实为 2 笔（登记笔 + feat 笔）；②全局约束仍写「`current.json` 唯一例外是 `prd` 字段」，与 Step 1 的登记笔不一致；③收口清单未提示 V-12 的判读时点（B1 后 / B3 前），收口时再跑会看到 `status` 变更 | ①[plan:12](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L12) 原文 `每批一个 commit`；②[plan:19](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L19) 原文 `唯一例外：plans/current.json 的 prd 字段`；③[plan:150](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L150) 原文 `V-12 / V-13 / V-14 / V-15 四条新增判据记进 gate-record` |

### 第 2 轮结论

**P0 = 0、P1 = 2、P2 = 12（合计 14）。P0 已清零，P1 未清零 → 不放行。**

- 第 1 轮 5 条 P1 中 4 条已真正修好（P1-01 / 02 / 03 / 05），修法可执行、锚点与现场一致。
- 剩余 2 条：P1-04 是「改了改动面、漏了验收命令的豁免面」（照字面跑必红，且唯一的「修绿」办法是改被冻结的 eval 快照）；P1-06 是本轮为修 P2-01 引入的顺序回归（install 早于 build）。
- 两条都是**一行级**修法（一个 glob、一处顺序），改完即可放行；本轮不再新增其他要求。

### 打回清单（第 2 轮）

1. **P1-04**：T4 验收行（[plan:97](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L97)）补 `--glob '!data/docgen/models/rules/**/eval/**'`，与 TC-E-02 同形。
2. **P1-06**：T0 Step 5（[plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32)）恢复 `typecheck → vitest → build → npm i -g . → scs doc --help`；验收行写「5 条命令全 0」。
3. P2-01 / 03 / 04 / 07 / 09 / 10：仍未采，可顺手改或书面登记；P2-11 / 12：登记；P2-08：沿用驳回。

### 校验（第 2 轮）

| 校验项 | 结果 | 说明 |
|---|---|---|
| 第 1 轮原文保留 | ✔ | 本节为**追加**，第 1 轮 A / B / C 节与结论未改一字 |
| P0 / P1 / P2 求和 | ✔ | 0 + 2 + 12 = 14，与本节 A5' 一致 |
| 每条 P 项带 path:line + 原文子串 | ✔ | P1' 2 条 + P2' 12 条均给锚 |
| 逐条核实修法（7 条） | ✔ | 到位 5 / 未到位 1 / 部分到位 1 |
| 是否把 P1 说成已清零 | ✔ 未 | 结论明确写「P1 未清零 → 不放行」 |
| 未写 plan / spec / testcase / PRD | ✔ | 本轮只追加本文件 |

---

## 复审（第 3 轮·末轮）

> **复审对象**：同上 plan（主 agent 已按第 2 轮意见再修 2 条 P1 + 顺手采 4 条 P2，**未改 spec / testcase / PRD**——spec 第 179 / 180 / 272 行、testcase 第 220 行仍为原文）。
> **复审范围**：仓库 `retro-skills`（`d:\Seed\retro-skills`），时点 `2026-12-05`；对象 = 修改后 plan 全文（1–165 行）。
> **回答目标**：第 2 轮 P1 2 条是否清零、有无新引入的 P0 / P1；P2 逐条「已采纳 / 未采」。
> **取数说明**：本环境无 shell，**未执行任何命令**；证据为 `path:line + 原文子串` 与 Grep / Glob 命中集。
> **术语**：沿用 §0 与第 2 轮 A 节；本节新增「登账笔」= T0 Step 1 那笔只动 `current.json` + `gate-record.md` 的 `chore(plan)` 提交。

### A 节 过程闭环（第 3 轮）

| 项 | 核对内容 | 结果 | 理由 | 证据 |
|---|---|---|---|---|
| A1'' | 第 2 轮 P1-04 是否清零 | hit | 已清零：验收补了 eval 豁免 glob，剩余待改面全在 T4 Step 4/5/6 | [plan:97](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L97) 原文 `rg -n "prd-to-specs" --glob '!docs/**' --glob '!output/**' --glob '!data/docgen/models/rules/**/eval/**' → 0（eval/** 是冻结答案键…与 TC-E-02 同口径）` |
| A2'' | 第 2 轮 P1-06 是否清零 | hit | 已清零：顺序恢复 build→install，Step 写「五条全 0」 | [plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) 原文 `跑 B0 门禁（顺序固定：**先 build、后 install**）：npm run typecheck → npx vitest run src/commands/doc.test.ts → npm run build → npm i -g . → scs doc --help（五条命令、四条门禁）；五条全 0` |
| A3'' | 是否新引入 P0 / P1 | hit（无新增） | 逐段复核 T0–T8 与收口 / 回滚：无新增 P0 / P1；仅 P2-03 的 `--numstat` 判读需先 staging（登记为 P2，非 P1，理由见该行） | 见 P2' 表 P2-03 行 |
| A4'' | P2 三态是否齐 | hit | 12 条逐条给「已采纳 / 部分采纳 / 仍未采 / 驳回」 | 见 P2'' 表 |
| A5'' | 计数一致 | hit | P0 0 + P1 0 + P2 12 = 12，本节三处一致 | 本节结论 |
| A6'' | 升级项终裁 | hit | 升级项 = 0；第 1 轮唯一升级项已在第 2 轮被 plan 自行规避，本轮无需 spec / TC 配合 | [plan:12](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L12) 原文 `唯一例外：T0 的「登记本任务」单独一笔小提交…它先于 $base，不参与任何 diff 判据` |

### 逐条核实本轮修法（3 条 P1 相关 + 4 条 P2）

| # | 修法 | 判定 | 证据（path:line + 原文） |
|---|---|---|---|
| 1 | P1-04：T4 验收补 eval 豁免 | **到位** | [plan:97](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L97) 原文 `--glob '!data/docgen/models/rules/**/eval/**' → 0（…不属残留；与 TC-E-02 同口径）`；与 [testcase:220](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-testcase.md#L220) 原文 `--glob '!data/docgen/models/rules/**/eval/**'` 同形；被豁免对象 [answers.json:94](file:///d:/Seed/retro-skills/data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json#L94) 原文含 `prd-to-specs` |
| 2 | P1-06：T0 Step 5 顺序恢复 | **到位** | [plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) 原文 `npm run build → npm i -g . → scs doc --help`（install 已在 build 之后），与 [spec:536](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md#L536) 原文 `先 npm run build + npm i -g .` 一致 |
| 3 | P2-04（后半）：T2 验收加生成器 0 命中 | **到位** | [plan:68](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L68) 原文 `rg -n "docs-placement" scripts/common/tools/build-cli-inventory.mjs → 0`（V-14 第二条已进验收） |
| 4 | P2-11：新依赖文件内容写清 | **到位** | [plan:91](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L91) 原文 `` 照 prd-to-specs.json 同形：{ schemaVersion: 1, skill: 'designing-testcase-first', dependencies: { skills: [] } } `` |
| 5 | P2-12（前半）：登记笔例外写进全局约束 | **到位** | [plan:12](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L12) 原文 `唯一例外：T0 的「登记本任务」单独一笔小提交（只动 current.json + gate-record.md），它先于 $base，不参与任何 diff 判据` |
| 6 | P2-03：T1 Step 7 改 `--numstat` | **部分到位** | [plan:49](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L49) 原文 `git diff $base --numstat -- docs/prd 中，既有文件的增删行数应只等于被替换的路径串行数（本仓预期 11 个文件）`；但未写「判读前先 `git add -A`」，未跟踪的新目录不进 `git diff`，仍靠人眼解释 → 记 P2 |
| 7 | P2-01（后半）：验收行改五条 | **未采** | [plan:36](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L36) 原文仍为 `四门 $LASTEXITCODE 全 0`（与 Step 的「五条全 0」不完全对齐，但不矛盾，不影响出口） |

### P0''（0 条）

无。第 1 / 2 轮 P0 均已清零。

### P1''（0 条）

无。第 2 轮 2 条 P1（P1-04 / P1-06）均已清零；本轮无新引入 P1。

### P2''（12 条，三态）

| # | 问题（沿用编号） | 状态 | 证据 |
|---|---|---|---|
| P2-01 | 「四门」口径（Step 已「五条」、验收仍「四门」） | **部分采纳** | [plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32) vs [plan:36](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L36) |
| P2-02 | T3 夹具目录不存在 | **已采纳**（第 2 轮） | [plan:74](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L74) |
| P2-03 | T1 的 11 文件判读不可机判 | **部分采纳**（改 `--numstat`，仍需 staging + 人眼） | [plan:49](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L49) |
| P2-04 | T2「`[doc-tree]` 出现一次」无命令 / V-14 第二条 | **部分采纳**（V-14 第二条已加；「一次」仍无判定命令） | [plan:68](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L68) |
| P2-05 | guide 22 处枚举不足 | **已采纳**（第 2 轮） | [plan:63](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L63)、[plan:93](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L93) |
| P2-06 | `spawnSync('scs …')` 的 Windows 形态 | **已采纳**（第 2 轮） | [plan:64](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L64) |
| P2-07 | spec §5 #21 / #22 无派工 | **未采** | [plan:29](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L29) 原文仍为「补三处差异」 |
| P2-08 | `docs/guide/rules/README.md` 旧指向 | **驳回（沿用）** | 历史承接记录，`docs/**` 在 TC-E-02 面外 |
| P2-09 | `--template` 越界校验 | **未采** | [plan:29](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L29) 原文仍只写 `--config` 与 `--dir` |
| P2-10 | T5 / T8 只有存在性验收 | **未采** | [plan:109](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L109)、[plan:142](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L142) |
| P2-11 | 新依赖文件内容未规定 | **已采纳**（本轮） | [plan:91](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L91) |
| P2-12 | 登记笔 / 唯一例外 / V-12 判读时点口径 | **部分采纳**（例外已补；第 19 行「唯一例外：prd 字段」与收口清单未标 V-12 时点未补） | [plan:12](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L12) vs [plan:19](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L19) / [plan:150](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L150) |

**P2 三态汇总（按行计，合计 12）**：已采纳 4（P2-02 / 05 / 06 / 11）、部分采纳 4（P2-01 / 03 / 04 / 12）、仍未采 3（P2-07 / 09 / 10）、驳回 1（P2-08）。

### 第 3 轮结论

**P0 = 0、P1 = 0、P2 = 12（按行：已采纳 4 / 部分采纳 4 / 仍未采 3 / 驳回 1）。P0 / P1 已清零。**

- 第 2 轮 2 条 P1 均按建议修到位：`rg` 的 eval 豁免与 TC-E-02 同形（[plan:97](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L97)）；T0 门禁顺序恢复 build→install（[plan:32](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-12-05-docs-placement-scs-and-testcase-first-flow.md#L32)）。
- 本轮无新引入 P0 / P1：逐段复核 T0–T8、收口清单与风险回滚表，未发现新的必红点或判据空档。
- 余项全为 P2（可改可登记），其中 P2-03 / 04 / 12 的「部分采纳」不影响本批出口，建议在施工期顺手补齐。

**plan 可放行。**

### 校验（第 3 轮）

| 校验项 | 结果 | 说明 |
|---|---|---|
| 前两轮原文保留 | ✔ | 本节为追加，第 1 / 2 轮各节未改一字 |
| P0 / P1 / P2 求和 | ✔ | 0 + 0 + 12 = 12，与本节 A5'' 一致 |
| 每条 P 项带 path:line + 原文子串 | ✔ | 逐条核实 7 行 + P2'' 12 行均给锚 |
| 是否明确写「可放行」 | ✔ | 结论末行「plan 可放行」 |
| 未写 plan / spec / testcase / PRD | ✔ | 本轮只追加本文件 |
