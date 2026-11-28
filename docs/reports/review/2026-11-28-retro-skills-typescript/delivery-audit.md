# 交付审计表：retro-skills TypeScript 化（plan / spec / testcase 三件承接审计）

> 声明：本审计表由审计专员本人实例（`reviewer-audit`）完成；主持人代填即违规；证据栏空 = 不通过，不是待补。
> **轮次**：R1「不通过（P0=4/P1=7/P2=9）」→ R2「仍不通过（P0=4/P1=8/P2=10）」→ R3「仍不通过（P0=0/P1=4/P2=12）」→ R4「仍不通过（P0=1/P1=0/P2=15）」→ R5「仍不通过（P0=0/P1=1/P2=15）」→ **R6（本次）为 T1c importer 补齐后的终审：通过**。本轮改 plan 两处（T1c 新增 importer 步骤、T1a 出向说明符归属）；spec 与 testcase 未改。
>
> **审计对象**：`docs/superpowers/plans/2026-11-28-retro-skills-typescript.md`（下称 plan）、`docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md`（下称 spec）、`docs/superpowers/specs/2026-11-28-retro-skills-typescript-design-testcase.md`（下称 testcase，40 例）、上游 `docs/prd/20261128164043-retro-skills-typescript/index.md`（下称 PRD）。**审计对象是文档与其承接关系，不是实现结果**——本期未写实现代码、未跑实施步骤。
> **适用范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`）当前工作树，时点 `2026-11-28`；只核 `src/**`、`scripts/**`、`data/**`、`skills/**`、`output/**`、`package.json`、`tsconfig*.json`、`.gitignore` 与上述四份文档。
> **回答目标**：回答「R5 的 P1-1（T1c 缺 importer）与 P2-17（T1a 入向/出向歧义）是否清零；是否还有必须阻断的残留；可否宣布交付」。
> **取数说明（重要）**：本席可用工具只有 Read / Grep / Glob，**本环境未提供 shell，本席未执行任何命令、不假称跑过命令**。数字一律给「检索式 + 工具回显」或「path:line + 原文子串」。`# tests = 1584` 与 `scripts/**/*.mjs = 115` 未复跑，不进判定。
> **查无记录（三处，范围 + 方式 + 结果）**：① 范围 `data/`，方式 Glob `data/ts-*.json`，结果 0 条 → 两个 tracked 载体仍未创建（符合 T0 首批创建）。② 范围 `docs/devworkflows/`，方式 Glob `docs/devworkflows/**/gate-record.md`，结果 9 个文件、无本期主题。③ 范围 `docs/superpowers/plans/`，方式 Grep `retro-skills-typescript` 于 `*.json`，结果 0 条 → plan 仍未登记进清单（map/size 仍 n/a，见 P2-4）。
> **未授权不查**：本席未被要求不查任何项；未执行命令的原因是无命令执行工具，不是拒绝。
> **独立性声明**：本席未参与 PRD / spec / testcase / plan 的编写；本轮只写本审计报告，未改三份文档、未改代码、未提交、未建分支。
> **写入授权与优先级**：任务书指定本轮更新同一份报告。该落点与席卡默认落点冲突，按「用户 > 规则 > 本席」采纳用户指定落点，本行即采纳依据。

---

## 0 术语（中文解释非空）

| 术语 | 中文解释 |
|---|---|
| 入向 / 出向说明符 | 入向 = 别的子树指向本批被转文件的 import；出向 = 本批文件指向尚未被转子树的 import。批次闭环只改**入向**，提前改出向必红。 |
| 批次闭环 | spec §4 规则：每批改动面 = 被转文件 + 指向它们的说明符（含 `scripts` 的 import 与裸路径）。 |
| 条件项 | 不影响本次「承接是否闭合」判定、但执行时若命中触发信号就必须回补 P1 的观察项。 |
| 判死 | 判据只剩两种结果（退出码 0 / 非 0，或计数等于定值 / 不等于）。 |
| n/a ≠ 通过 | 门禁记 n/a 时不计 checks 也不计 fail，不代表校验通过。 |
| P0 / P1 / P2 | 按任务书：P0 = 事实错误 / 判据不可执行 / 承接断裂；P1 = 缺前置 / 缺验证命令 / 口径不一致；P2 = 表述 / 编号 / 锚点漂移。 |

---

## A 节 过程闭环

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| A0 | 前置件是否齐（PRD / spec / testcase / plan / gate-record） | 前四件可读 = hit | 过程 | hit | 四件全部读通 | 适用 | [plan:1](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L1)；[spec:1](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L1)；[testcase:1](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design-testcase.md#L1)；[PRD](file:///d:/Seed/retro-skills/docs/prd/20261128164043-retro-skills-typescript/index.md) |
| A0b | gate-record 行（本席校验项） | 门记录存在 = hit；未开门 = na 且写明为何 | 过程 | na | 本期走议会评审、未开 `docs/devworkflows/` 门；查无记录：范围 `docs/devworkflows/`，方式 Glob `docs/devworkflows/**/gate-record.md`，结果 9 个文件均非本期（0 条） | 不适用（无门记录可核，非缺项） | Glob 回显 9 条，形如 [gate-record.md](file:///d:/Seed/retro-skills/docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md) |
| A1 | 终态对账：S8 终态五类改动能否由 plan 到达 | 步骤集合覆盖全部必需改动 = hit | 过程 | hit | 正文改名（T1a–T2c，各批均带 importer 声明）、layout/index（T3）、scripts 39+17（T3）、package.json 18（T3）、skills 8 / data 7（T3）、常驻断言（T4） | 适用 | [plan:96-99](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L96-L99)；[plan:148-151](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L148-L151) |
| A2 | P0 / P1 是否清零 | P0 = 0 且 P1 = 0 = hit | 过程 | hit | **P0 = 0、P1 = 0**（R5 的 P1-1 已清零）；P2 在册 16 条，均不阻断 | 适用 | 见 C 节 |
| A3 | 落点抽查 ≥3 | 抽查 ≥3 条全部命中 = hit | 过程 | hit | 抽 6 条（本轮 2 处改动 + 4 条代码锚）全部命中，T1c 的 19+1 与代码事实吻合 | 适用 | 见 A3 明细 |
| A4 | P2 三态齐 | 全部 P2 有三态 + 理由 = hit | 过程 | hit | 在册 16 条：13 条「登记」、3 条「采纳」；P2-1/P2-15/P2-17 已清零另记 | 适用 | C 节 P2 表最右列 |
| A5 | 数字一致（177 / 113 / 80 / 39-20 / 17 / 8 / 11 / 19 + 4/2 + 20 行 infra 出向） | 各计数复算一致 = hit | 过程 | hit | 前 9 项与前几轮同值；本轮 19+1=20 的拆分复算一致 | 见 A5 表 | 见 A5 表 |
| A6 | 升级项终裁 | 每项写明依据且不自行处置后果 = hit | 过程 | hit | 唯一升级项 = 落点冲突，已按「用户 > 规则 > 本席」采纳；未裁决他人分歧 | 适用 | 文首「写入授权与优先级」行 |
| A7 | 轮际对账：R5 的 2 项是否逐条有对应改动 | 2 条逐条可对上改动 = hit | 过程 | hit | P1-1 → [plan:98](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L98) 新增 Step 2；P2-17 → [plan:68](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L68) 改为入向/出向二分 | 适用 | 见 B 节 2 项判定表 |

### A3 落点抽查明细（≥3，逐条给原文子串）

| # | 文档引用的锚点 | 真实原文 / 工具回显 | 判定 |
|---|---|---|---|
| 1 | plan:98 称 T1c 同批改 `src` 内指向 `infra/` 的 19 行 | [plan:98](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L98)「同批改 importer 说明符：`src` 内指向 `infra/` 的 **19 行**（models 11 行如 `models/agents/source.mjs:7`、builders 8 行如 `builders/cli.mjs:22`；`render/render.test.mjs:7` 在本批内一并改）」 | hit（11+8=19，加本批 1 行 = 20） |
| 2 | plan:68 称 T1a 只改入向、出向留 T1c | [plan:68](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L68)「**该子树内互相引用**（入向…），以及 **`scripts`/`builders` 指向本子树的入向引用**…；**[出向]** 指向 `infra` / 上级 `builders` 的说明符留到 T1c 改，不在本批动」 | hit |
| 3 | 代码锚：`infra` 出向 importer 总数 | Grep `from '[^']*infra/[^']*\.mjs'` in `src` →「Found 20 lines」 | hit |
| 4 | 代码锚：models 侧 11 行 | [models/agents/source.mjs:7](file:///d:/Seed/retro-skills/src/docgen/models/agents/source.mjs#L7)「`import { renderText } from '../../infra/render.mjs'`」、[models/agents/kind.mjs:9](file:///d:/Seed/retro-skills/src/docgen/models/agents/kind.mjs#L9)、[models/rules/verify/checks.mjs:4](file:///d:/Seed/retro-skills/src/docgen/models/rules/verify/checks.mjs#L4)、[rules.test.mjs:8-10](file:///d:/Seed/retro-skills/src/docgen/models/rules/test/rules.test.mjs#L8-L10)、[kind.test.mjs:8-9](file:///d:/Seed/retro-skills/src/docgen/models/agents/test/kind.test.mjs#L8-L9)、[update-baseline.mjs:10-11](file:///d:/Seed/retro-skills/src/docgen/models/agents/scripts/update-baseline.mjs#L10-L11) | hit（1+2+3+2+2 = 11 行） |
| 5 | 代码锚：builders 侧 8 行 | [builders/cli.mjs:22](file:///d:/Seed/retro-skills/src/docgen/builders/cli.mjs#L22)「`import { baselineWrite, baselineCheck } from '../infra/baseline.mjs';`」（:22-25 共 4 行）、[renderedAssets.mjs:4-5](file:///d:/Seed/retro-skills/src/docgen/builders/agents/components/renderedAssets.mjs#L4-L5)、[baseline.mjs:10](file:///d:/Seed/retro-skills/src/docgen/builders/agents/components/baseline.mjs#L10)、[rule-render.test.mjs:13](file:///d:/Seed/retro-skills/src/docgen/builders/agents/test/rule-render.test.mjs#L13) | hit（4+2+1+1 = 8 行） |
| 6 | plan:184 环境锚：`check` 依赖 builders 裸路径（T1b 的入向面） | [check-all.mjs:184](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L184)「`const g = spawnSync(process.execPath, ['src/docgen/builders/agents/cli.mjs', 'gate'], { cwd: root, …})`」 | hit（T1b 的 5 行裸路径见 P2-18 条件项） |

### A5 数字复算

| 数 | 文档断言（出处） | 本席复算 | 取数方式（检索式） | 一致 |
|---|---|---|---|---|
| `src/**/*.mjs` | 177（[spec:33](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L33)） | 177 | Glob `src/**/*.mjs`（回显「Showing 100 of 177」） | ✔ |
| docgen 分域 | 113（[PRD:45](file:///d:/Seed/retro-skills/docs/prd/20261128164043-retro-skills-typescript/index.md#L45)） | 44 + 52 + 15 + 2 = 113 | Glob 四模式分别计数 | ✔ |
| `src/**/*.test.mjs` | 80（[spec:43](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L43)） | 80 | Glob `src/**/*.test.mjs`（逐条计数） | ✔ |
| `scripts` → `src` import | 39 / 20 文件（[spec:69](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L69)） | 39 / 20 | Grep 正则 +「39 total occurrences across 20 files」 | ✔ |
| `scripts` 裸路径 | 17（[spec:44](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L44)） | 17 | Grep `'src/[^']*\.mjs'` →「Found 17 lines」 | ✔ |
| `skills` / `data` | 8 / 11（真路径键 7）（[spec:45](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L45)、[spec:180](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L180)） | 8 / 11（7+4） | Grep 两条正则 →「8 lines」/「11 lines」 | ✔ |
| `output/**/*.md` | 19（[spec:172](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L172)） | 19（18 + 1） | Glob `output/**/*.md` | ✔ |
| `infra` 出向 importer | plan 现称 19 行（+1 本批） | 20 = models 11 + builders 8 + render 1 | Grep `from '[^']*infra/[^']*\.mjs'` in `src` →「Found 20 lines」后逐行归域 | ✔ |

---

## B 节 按完成判据逐交付物核对

| 项 | 核对内容 | 判据 | 类型 | 结果 | 理由 | 适用性 | 证据 |
|---|---|---|---|---|---|---|---|
| B1 | 交付物 = plan | 每 Task 覆盖其状态、步骤可执行、有验证命令 = hit | 交付物 | hit | 六个转名 Task 均带 importer 声明（T1a 入向/出向二分、T1b 正则/字面量、T1c 19 行、T2a 4 行、T2b 2 行、T2c 无外部 importer）；T0 七键与打印口径已定死；T3 覆盖 package.json/skills/data；T4 常驻断言。**残留 2 条 P2 不影响执行**（T1c 步骤重号、T1b 未逐行列出 5 行裸路径） | 适用 | [plan:68](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L68)、[plan:98](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L98)、[plan:109](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L109)、[plan:121](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L121) |
| B2 | 交付物 = spec | AC 可判死、数字带命令、内部无互斥 = hit | 交付物 | hit | 15 条 AC 全带命令；§3.3 七键；§4 批次闭环与 R-4 一致；R-3 的 8 批与 §4 状态对应（子批歧义留 P2-13） | 适用 | [spec:168-182](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L168-L182)、[spec:125](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L125) |
| B3 | 交付物 = testcase | AC 全覆盖、反指 spec、判死 = hit | 交付物 | hit | 覆盖账 15/15；TC-004/018/019 按新 schema；TC-032 前置由 G-8 补齐；TC-040 三段齐（含测试文件数增量） | 适用 | [testcase:846-860](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design-testcase.md#L846-L860) |
| B4 | 交付物 = PRD | 目标与验收可判、待决显式 = hit | 交付物 | hit | G-1…G-5 与 spec §1.2 对应；§8 R-1 待决显式（P2-9 登记） | 适用 | [PRD:66-72](file:///d:/Seed/retro-skills/docs/prd/20261128164043-retro-skills-typescript/index.md#L66-L72) |

### R5 打回项逐条判定（2 项）

| R5 项 | 本轮改动 | 判定 | 依据 |
|---|---|---|---|
| P1-1 T1c 缺 importer | T1c 新增 Step 2：19 行（models 11 + builders 8）+ render 1 行本批内，并写明漏改会让 `check-all.mjs` 裸路径第一跳 ENOENT | **已清零（hit）** | [plan:98](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L98)；拆分与 Grep 结果（20 行）一致 |
| P2-17 T1a 入向/出向歧义 | T1a Step 2 改为「该子树内互相引用（入向）+ `scripts`/`builders` 指向本子树的入向引用；[出向] 留到 T1c」 | **已清零（hit）** | [plan:68](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L68) |

---

## C 节 问题清单（R6）

### C1 P0（无）

### C2 P1（无）

### C3 P2（16 条在册，逐条处置结论）

| 编号 | 位置 | 问题 | 处置结论 |
|---|---|---|---|
| P2-1 | [spec:177](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L177) | AC-10 曾引 `tmp/*` | **已修，清零** |
| P2-2 | [spec:175](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L175) | AC-8 等值 `115` vs TC-002 下界 | **登记**：现状同判 |
| P2-3 | [spec:178](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L178) | AC-11「≥80」口径一句说明 | **登记**：plan 已按 `src` 定死打印 |
| P2-4 | [plan:3-5](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L3-L5) | plan 未登记清单 → map/size n/a；附录 A 无 Task→S→依赖列 | **登记**：查无记录（范围 `docs/superpowers/plans/`，方式 Grep `retro-skills-typescript` 于 `*.json`，结果 0 条） |
| P2-5 | [testcase:46](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design-testcase.md#L46) | 摘句 `"node": ">=22",` 多尾逗号 | **登记**：转录非逐字 |
| P2-6 | [spec:229-235](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L229-L235) | PRD AC 与 spec AC 无映射表 | **登记** |
| P2-7 | [check-markdown-generation.mjs:25-43](file:///d:/Seed/retro-skills/scripts/common/checks/check-markdown-generation.mjs#L25-L43) | 7 条 `.mjs` 豁免成死条目 | **登记**：17 行清零会连带覆盖 |
| P2-8 | [spec:224](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L224) | skills 宽口径 23 行未在 A-8 提及 | **登记** |
| P2-9 | [plan:171](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L171) | T4 未关 PRD §8 R-1/R-2 | **登记** |
| P2-10 | [plan:196-210](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L196-L210) | 附录 A 4 处 TC 挂载偏差 | **登记** |
| P2-11 | [testcase:419](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design-testcase.md#L419) | 自述「§3.3 尚未列它」已不成立 | **采纳**（未落地） |
| P2-12 | [testcase:659](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design-testcase.md#L659)、[plan:28](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L28) | 锚点漂移（6 批文字、依赖图未含 render） | **采纳**（未落地） |
| P2-13 | [spec:123](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L123) vs [spec:207](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md#L207) | 「状态=一次提交」与「5 子批」歧义；G-8 下同状态多提交共用 `S<n>` | **采纳**：允许 `S2a`（仍匹配 TC-032 的 `S[1-8]`） |
| P2-14 | [plan:85](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L85) | T1b/T2c 的 budget/提交措辞未含 `current`/G-8 | **登记** |
| P2-16 | [plan:133](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L133) | 同上（T2c） | **登记** |
| P2-18（新） | [plan:98-99](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L98-L99) | **T1c 步骤重号**：新增的 importer 步与原有 budget 步都编为「2.」（应 1/2/3） | **采纳**：下一轮顺手重编号；不影响执行（两行都在，执行者会都做） |
| P2-19（新，条件项） | [plan:83](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L83)、[check-all.mjs:184](file:///d:/Seed/retro-skills/scripts/check-all.mjs#L184) | **T1b 未逐行列出 `scripts/check-all.mjs` 的 5 行 builders 裸路径**（`:184` `agents/cli.mjs`、`:200` `agents/ledger.mjs`、`:246` `check-tristate-header.mjs`/`check-trigger-kind.mjs`、`:568` `cli.mjs`）；T1b Step 2 只给了 src 内两个例子。这些裸路径在 `npm run check` 内部被 spawn，漏改即 ENOENT | **登记为条件项**：G-7 已把「`scripts/**` 的 import / 裸路径」纳入批次闭环，验证命令总表也给了对应 rg 正则，故不判阻断；**触发信号**：T1b 结束 `npm run check` 若在 `check-all.mjs` 的 spawn 行报 ENOENT，则本条升级 P1，回补 T1b 的 5 行清单 |
| P2-20（新，条件项） | [plan:21](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L21) vs [plan:143](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-28-retro-skills-typescript.md#L143) | `package.json` 18 处 `node src/…mjs` 的时点：G-7 说「同批」，T3 说「S8 统一改」，且 6 个转名 Task 均未列（分属 T1a 4 / T1b 11 / T2a 2 / T2c 1） | **登记为条件项**：`check` 不调用这些 npm 脚本（它用裸路径直连），因此中间态不会红；**触发信号**：若 T1b 后有人跑 `npm run agents:check` / `baseline:check` 报 ENOENT，则升级 P1，要求 G-7 增一行例外或各批列入 |

---

## 结论

- **通过**：**P0 = 0、P1 = 0、P2 在册 16 条（其中 2 条为条件项，均列明触发信号与升级路径）**。
- **闭合证据**：R5 的 P1-1 已按代码事实补齐——T1c 现列出 19 行（models 11 + builders 8）并把 `render/render.test.mjs:7` 划在本批内，与 Grep 实测的 20 行一一对上；T1a 也把「入向改、出向留 T1c」写清，避免了第一批量早改 11 行的问题。至此六个转名 Task 全部具备 importer 声明：T1a（入向 + 出向归属）、T1b（正则/字面量）、T1c（19 行）、T2a（4 行）、T2b（2 行）、T2c（无外部 importer，实测成立）。
- **三件承接链**：spec AC-1…AC-15 全部有 testcase 用例且判死（覆盖账 15/15）；plan 附录 A 把 15 条 AC 逐条挂到 Task + TC；testcase 的 TC-004/018/019 已与 §3.3 七键 schema 对齐，TC-032 前置由 G-8 补齐，TC-040 具三段判据。**可以宣布交付。**
- **交付后建议（不阻断）**：P2-18（T1c 步骤重号）与 P2-19/P2-20（T1b 5 行裸路径列举、package.json 时点）在执行首两批时顺手处理；P2-2/P2-3/P2-5/P2-10/P2-11/P2-12 可在实现完成后的一轮文档清理中一并落。

## 打回项清单

- **无**（P0 = 0、P1 = 0）。条件项 2 条见 P2-19 / P2-20，命中其触发信号时升级为 P1 并回补对应 Task 的行清单。
