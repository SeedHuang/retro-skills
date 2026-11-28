# 交付审计：retro-skills 分层与共享库改造（spec / testcase / plan）

> **审计席**：`reviewer-audit`（实例标识 `reviewer-audit/2026-11-27/retro-skills-layering`）
> **审计时点**：2026-11-27
> **审计对象**：3 份本轮产物 + 1 份上游 PRD
> **适用范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`）；外部对象 `d:\Seed\skill-common-script`（scs）、`d:\Seed\agent-assets-sync`（aas）、待建 `d:\Seed\retro-skills-utils`。本文件的事实结论只在该范围与这一时点成立。
> **回答目标**：回答「本轮 spec / testcase / plan 是否各自达标、三者承接是否闭合、是否存在越界」，并给放行结论。
> **写入范围声明**：本次只写本文件（`docs/reports/review/2026-11-27-retro-skills-layering/delivery-audit.md`）；未改 spec / testcase / plan，未写业务代码，未写 `progress.md`，未写 `gate-record.md`。无越界处置动作。
> **取数隔离（限度声明）**：本席工具集只有 Read / Glob / Grep（无命令执行工具），因此 **`git status --porcelain` / `git log` 未取**；凡涉及 git 的结论一律标「未验证」，见 §8。其余结论均给出 path:line 或「命令 + 输出末行」形态的只读取数。

---

## 0 结论摘要（**首轮，历史存档**）

> 现行结论见 §10「复审轮」。本节与 §3–§6 保留首轮判定原文，不改写，供对账。

| 项 | 值 |
|---|---|
| P0（必须修） | **1** |
| P1（应修） | **15** |
| P2（记录） | **17** |
| 合计 | **33**（= 1 + 15 + 17，与 §4 / §5 / §6 清单行数一致） |
| 放行结论 | **不放行**：P0 未清零（§4 P0-1）。P0 修复 + P1 全修后可复审放行；P2 可随实现批次处置。 |

一句话判断：三份产物的**主体结构达标**（spec 有 G1–G7 / F1–F12 / S0–S8 / AC-1..AC-20；testcase 98 例且 AC 20/20、F 12/12、S 9/9 有映射；plan 14 个任务均有 Files / Interfaces / Steps / 完成判据 / 风险回滚），但**接口落地有 4 处断点**（依赖接线、inventory 生成器、F9 契约、AC-20 回滚验证）与 **1 处授权边界风险**（决策门可被实现者自行拍板）。

---

## 1 A 节 过程闭环

### A1 终态对账

| 交付物 | 声明 | 核对结果 |
|---|---|---|
| spec | 状态「待评审」，§13 声明 R-1 / R-2 / Q-1 交用户裁决（[spec:566-576](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L566-L576)） | 成立；但 §12 还有 Q-2/Q-4..Q-8 未进门的显式处置（见 P1-10） |
| testcase | 「定稿」+ 98 例（[testcase:12](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L12)） | 例数成立：`^#### TC-\d+` 计数 = 98（Grep 输出 `Found 98 total occurrences across 1 file`） |
| plan | 「本轮只产出 spec / testcase / plan，不写业务代码、不 commit」（[plan:4](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L4)） | 声明成立；git 侧未验证（§8） |

### A2 P0/P1 清零

| 项 | 结果 | 证据 |
|---|---|---|
| P0 清零 | miss | §4 P0-1 未修 |
| P1 清零 | miss | §5 共 15 条 |

### A3 落点抽查 ≥ 3（结果：3 hit / 3 miss）

| # | 锚点 | 对照原文 | 判定 |
|---|---|---|---|
| 1 | [spec:479](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L479)「`md-table` 是 `docgen/render` 适配层 \| `scripts/common/lib/md-table.mjs:3`」 | [md-table.mjs:3](file:///d:/Seed/retro-skills/scripts/common/lib/md-table.mjs#L3)「`import { table, toLines, RenderError } from '../../../tools/docgen/render/index.mjs'`」 | hit |
| 2 | [spec:483](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L483)「`fenceMask` 仓内一份 \| `markdown-rows.mjs:76`」 | [markdown-rows.mjs:76](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L76)「`export function fenceMask(lines) {`」 | hit |
| 3 | [spec:485](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L485)「`readJson` 两边各一份 \| `scripts/common/lib/json.mjs:7`」 | [json.mjs:7](file:///d:/Seed/retro-skills/scripts/common/lib/json.mjs#L7)「`export const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))`」 | hit |
| 4 | [spec:480](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L480)「表格核心 \| `tools/docgen/render/index.mjs:54`」 | 实测 `export function table(...)` 在 [index.mjs:49](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L49)；:54 是 `const k = align[i] ?? 'default'` | miss（见 P1-15） |
| 5 | [spec:481](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L481)「`renderDocument` 末尾换行 \| `index.mjs:93-96`」 | 实测 `export function renderDocument(blocks)` 在 [index.mjs:97](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L97)，尾换行逻辑在 :99；:93 属 `code()` 收尾 | miss（见 P1-15） |
| 6 | [spec:482](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L482)「`splitRow` / `escapeCell` 互逆 \| `markdown-rows.mjs:53-55`」 | 实测 :53-55 是注释，`export function escapeCell(v)` 在 [markdown-rows.mjs:56](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L56) | miss（见 P1-15） |

### A4 P2 三态齐

§6 每条 P2 均标注性质（真问题 / 待观察 / 建议），并给处置建议；无「三态混写」。统计：真问题 9 / 待观察 4 / 建议 4 = 17。

### A5 数字一致

| 数字 | 出处 | 复算 | 结果 |
|---|---|---|---|
| testcase 例数 98 | [testcase:1025](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L1025) | Grep `^#### TC-\d+` → `Found 98 total occurrences across 1 file` | 一致 |
| skill 文档 `node scripts/` 50 处 / 13 文件 | [spec:491](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L491)「skill 文档 50 处 `node scripts/`」，[PRD:456](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L456) | Grep `node scripts/` + `-g '*.md'`（path=`skills`）→ `Found 50 total occurrences across 13 files` | 一致 |
| testcase 声称 52 处 / 15 文件 | [testcase:67](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L67)、[testcase:502](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L502) | 同上复算 50/13 | **不一致**（P1-13） |
| spec 行数「562 行」 | [testcase:9](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L9)、[testcase:25](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L25) | Read 该文件末行为 576（`**plan 处理方式**…` 在 [spec:576](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L576)） | **不一致**（P2-11） |

### A6 升级项终裁

| 门 | 是否被当门 | 证据 | 判定 |
|---|---|---|---|
| Q-1 `output/` 是否入 git | 是（spec 与 plan 都未选默认执行） | [spec:574](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L574)；[plan:685](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L685) | hit |
| R-1 清单一致性 | 是 | [spec:572](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L572)；[plan:686](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L686)；plan Task 7 写「按 R-1 裁决」[plan:399](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L399) | hit |
| R-2 门禁输出契约 | 是 | [spec:573](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L573)；[plan:687](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L687)；[plan:387](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L387) | hit |
| 裁决主体 | **未写明由用户裁决** | [plan:56-64](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L56-L64) 标题「Step 4: 裁决 Q-1 / R-1 / R-2」，完成判据「三个裁决有书面结论」[plan:75](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L75)，未出现「由用户裁决 / 未裁决则停在门」 | miss（P0-1） |
| Q-2 `scs sync` 与 aas | **否**（spec 正文把它当裁决项，plan 门清单缺） | [spec:335](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L335)「（或按 Q-1/Q-2 裁决）」；[spec:557](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L557)；[plan:683-687](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L683-L687) 只列 3 条 | miss（P1-10） |

---

## 2 B 节 按完成判据逐交付物核对

| 交付物 | 完成判据核对 | 结果 | 证据 |
|---|---|---|---|
| spec | 覆盖 PRD G1–G7（PRD 未编号，逐条对应 §2.1 七条） | hit | [PRD:87-93](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L87-L93) ↔ [spec:31-39](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L31-L39) 一一对应 |
| spec | 覆盖 PRD 范围 / 非目标 | hit（1 条非目标未列，P2-1） | [spec:49-66](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L49-L66)；[PRD:95-105](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L95-L105) |
| spec | 覆盖 PRD §9 十条验收 | **miss**：§9 第 5 条「不装 skill 的仓库：项目脚本仍可独立运行」无 AC | [PRD:501](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L501)；[spec:450-471](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L450-L471) 无对应行（P1-1） |
| spec | 判据可测（每条 AC 有验证方式） | 大体 hit；AC-16 判定主体不明 | [spec:467](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L467)（P1-2） |
| spec | 失败面 F1–F12 齐 | hit | [spec:424-437](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L424-L437) |
| spec | 状态机 S0–S8 齐且有进入/退出/允许/回滚四列 | hit | [spec:360-378](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L360-L378) |
| testcase | AC-1..AC-20 覆盖无空格 | hit | [testcase:139-160](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L139-L160) 20 行齐；用例编号抽样存在（TC-050 [testcase:615](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L615)、TC-086 [testcase:420](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L420)） |
| testcase | F1..F12 覆盖无空格 | hit | [testcase:164-177](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L164-L177) 12 行齐 |
| testcase | S0..S8 进入/退出/允许/回滚四列有判据 | hit | [testcase:181-191](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L181-L191) 9 行齐；TC-074..079 存在 [testcase:798-838](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L798-L838) |
| testcase | 负例 / 边界充足 | hit（负例 25 + 边界 6 = 31/98） | [testcase:202](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L202) |
| testcase | 判据可观察、可复跑 | **miss**：判据命令与其自定方言冲突 | [testcase:21](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L21)（P1-14） |
| plan | 每任务有 Files / Interfaces / Steps / 完成判据 / 验证命令 / 风险回滚 | hit（4 个 Step 缺 Run/Expected，P2-16） | 14 任务逐条抽查 [plan:31-76](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L31-L76)、[plan:619-646](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L619-L646) |
| plan | 覆盖全部 AC | **miss**：AC-17 / AC-18 / AC-20 无任务承接，AC-19 缺接线任务 | 见 §7 承接矩阵红格（P1-4 / P1-6 / P1-7） |
| plan | 无 TBD / 待补 / 类似上文 占位 | hit（字面 0 条），但存在等价模糊落点 | [plan:450](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L450)「`skills/dev-workflow/references/*.md`（含命令串的段落）」、[plan:489](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L489)「Modify: 所有 `tools/` import」（P2-12） |
| plan | 依赖顺序成立 | **miss**：Task 7 先接门禁、Task 8 才补 `--help` → Task 7 结束时 `npm run check` 必红 | [plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L25)「每个任务结束必须 `npm run check` 绿」↔ [plan:389-396](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L389-L396)（P1-12） |
| plan | 跨任务类型 / 签名一致 | **miss**：dist 产物被写成 `.mjs` | [plan:496](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L496)（P1-9） |
| 三产物 | 承接关系闭合（spec→TC→plan） | **miss** | §7 红格 4 个（AC-17/18/19/20） |
| 三产物 | 不越出本非目标 | hit | §8 |

---

## 3 P0（必须修，1 条）

### P0-1 决策门未写明裁决主体，「裁决」可能被实现者自行拍板

- **位置**：[plan:56-64](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L56-L64) Step 4；完成判据 [plan:75](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L75)。
- **问题**：Step 4 标题为「裁决 Q-1 / R-1 / R-2」，正文只列 A/B/C 选项，完成判据是「三个裁决有书面结论」。全文没有一句「由用户裁决」，也没有「未裁决则停在门、不得进 Task 1」的停手规则。按现文，执行者（agent）读完会自行选一个 A/B/C 并写进 inventory，即为**私自拍板**。
- **判据**：spec 明确「以下 3 项未达成一致，**不自行拍板**。plan 中对应任务写成分支或门，不预设执行」——[spec:568](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L568)「> 互审用满 N=3 轮；以下 3 项未达成一致，**不自行拍板**」、[spec:576](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L576)「**plan 处理方式**：R-1 / R-2 / Q-1 作为 P0 的决策门；未裁决前，plan 只写两条分支的验收命令，不选默认执行。」plan 只做到「列选项」，未做到「不选默认 + 停手」。
- **修法**：Step 4 改为「把三个选项与影响逐条报给用户；**用户裁决后**把 `裁决 = A/B/C + 裁决人 + 时间` 写入 `inventory.md` 顶部；**未裁决前不得进入 Task 1**」；完成判据改为「三条均有 `裁决人=用户` 字样，且无 agent 自选项；未裁决时 Task 0 状态为 blocked」，并删掉「三个裁决有书面结论」这种可由执行者自填的表述。

---

## 4 P1（应修，15 条）

### P1-1 spec 缺 PRD §9 第 5 条（不装 skill 的仓库可独立运行）的验收判据

- **位置**：[spec:450-471](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L450-L471)（AC 表）。
- **问题**：PRD 验收第 5 条要求「不装 skill 的仓库：项目脚本仍可独立运行」，对应 PRD 口径 D-5 / §4.4「项目脚本独立运行契约」。spec AC 表里最接近的是 AC-13（skill 拷走），方向相反（判 skill 侧，不判项目脚本侧），因此该条验收在 spec 无判据。
- **判据**：[PRD:501](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L501)「5. 不装 skill 的仓库：项目脚本仍可独立运行。」；[PRD:199-206](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L199-L206) 四条契约；[spec:464](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L464)「AC-13 \| skill 拷走可运行或明确依赖 scs」只覆盖 skill。
- **修法**：新增 AC-21「在无 `skills/` 的 fixture 中跑全部 `type=skill-facing` 项目命令的 `--help` 与一次真实执行，exit 0」；并在 testcase 加对应 TC（fixture 可复用 `tmp/tc-empty`）。

### P1-2 AC-16 版本契约方向不唯一，缺判定主体

- **位置**：[spec:467](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L467) AC-16；[spec:238](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L238) 版本样例；[spec:241](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L241)。
- **问题**：spec:241 说「skill 在元数据里声明最低版本」（skill → 要求 scs 版本），而 AC-16 说「旧版 scs + 新 skill → `scs version --json` 的 `minSkillVersion` 判红」（scs → 要求 skill 版本）。两个方向相反，且没说**谁读谁、谁退出码非 0**：`scs version --json` 只是自报字段，本身没有「判红」的语义。
- **判据**：[spec:467](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L467)「AC-16 \| 版本契约生效 \| 旧版 scs + 新 skill → `scs version --json` 的 `minSkillVersion` 判红」；[spec:241](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L241)「`scs version --json` 输出上述字段；skill 在元数据里声明最低版本。」；对应 testcase [TC-027 被映射到 AC-16](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L156) 但 spec 侧语义未定，用例无法唯一。
- **修法**：二选一写死：①「skill 声明 `requiresScs >= x.y.z`，由 `scs doctor` 读 skill 元数据比对，不满足 exit 1」；②「scs 输出 `minSkillVersion`，由 skill 启动脚本比对并 exit 2」。选定后在 §4.3 与 AC-16 同步，并在 testcase TC-027 收紧为单支。

### P1-3 PRD §4.5 / U-9 时间能力在 spec 无条目，而 plan 自造 `scs time` 接口

- **位置**：spec 全文；[plan:337](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L337)、[plan:341](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L341)、[plan:354](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L354)。
- **问题**：U-9 是用户已裁条目，要求「取时间统一走 `scs time`；`timing.mjs` 的通用纯函数可进 lib」。spec 全文检索 `timing|scs time|时间` → `No matches found`，即整条需求未承接。反过来 plan Task 6 却定义了 spec 里不存在的接口：「`scs time --json` 输出含 `iso` / `datetime` / `epoch`」（[plan:341](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L341)），并以「旧 `scs time` 仍输出 `HH:MM:SS`」为判据（[plan:354](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L354)）。这是 plan 越过 spec 定义契约。
- **判据**：[PRD:27](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L27)「U-9 \| `timing.mjs` 不是取当前时间的工具；取时间统一走 `scs time`」；[PRD:208-214](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L208-L214) 给出三个建议参数；spec 侧 0 命中（Grep 命令与结果见 §1 A3 之外本条自述）。
- **修法**：spec 新增 §4.8「时间能力」：写明 `scs time` 的字段契约（至少保留 `HH:MM:SS`，新增 `--datetime` / `--iso` / `--json` 三支），并写明 `timing.mjs` 的 `durationMsOf` / `unionMs` / `safe` 是否进 lib（与 §4.1 API 清单对齐）；plan Task 6 只按该节实现。

### P1-4 缺「消费方加 `file:` 依赖」的任务（AC-19 无法落地）

- **位置**：[plan:84-90](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L84-L90) Task 1 Files；[plan:636-638](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L636-L638) Task 14 Step 3。
- **问题**：Task 1 只创建 lib 侧文件；Task 2 Step 5 直接把 `tools/docgen/render/index.mjs` 改成 `export * from 'retro-skills-utils/markdown'`，但**没有任何任务**给 `retro-skills/package.json` 与 `skill-common-script/package.json` 加 `"retro-skills-utils": "file:../retro-skills-utils"` 并 `npm install`。Task 14 Step 3 只写「发布后把 file: 改成版本号」。结果是 Task 2 一执行就 `ERR_MODULE_NOT_FOUND`，Task 5（scs 消费 lib）同样断。
- **判据**：[spec:343-349](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L343-L349)「`retro-skills/package.json` / `skill-common-script/package.json`：`"retro-skills-utils": "file:../retro-skills-utils"`」；[plan:20](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L20) 只在 Global Constraints 写了这句，任务清单无落点；spec AC-19（[spec:470](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L470)）因此无实现路径。
- **修法**：在 Task 1 增加 Step「Modify `retro-skills/package.json`、`skill-common-script/package.json` 加 `file:` 依赖并 `npm install`」，验收命令 `node -e "import('retro-skills-utils').then(...)"` 在两个消费方各跑一次（对应 TC-020）。

### P1-5 缺 F9 契约冻结任务（`data/golden/cli-contract/*.json` + `npm run test:contract`）

- **位置**：plan 全文；对照 [spec:434](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L434)、[testcase:905-917](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L905-L917)。
- **问题**：Grep plan 的 `test:contract|golden` → 0 命中（见本文件取证命令末行 `Found 10 lines`，其中无这两词）。testcase 的 TC-084 / TC-085 以「`npm run test:contract` 已存在」为前置，但 plan 没有任何任务创建 `data/golden/cli-contract/` 或该 npm script。F9（测试框架迁移丢行为）因此在 plan 无承接，而 G7「行为不变」主要靠它守。
- **判据**：[spec:434](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L434)「F9 … `data/golden/cli-contract/*.json` + `npm run test:contract`」；[testcase:907](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L907)「前置：… `npm run test:contract` 已存在」。
- **修法**：新增 Task（建议放在 Task 4 之后、Task 8 之前）：「冻结 18 条 CLI 契约到 `data/golden/cli-contract/`，新增 `npm run test:contract` 比对脚本」，Files / 完成判据 / 回滚按 TC-084、TC-085 写。

### P1-6 缺 AC-20 分阶段回滚验证任务

- **位置**：plan 全文；[plan:670-681](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L670-L681) 只有风险表。
- **问题**：AC-20 要求「每个阶段可回滚」，testcase 有 TC-074..TC-079 六条可执行用例，但 plan 没有任何任务引用 TC-07x（Grep plan 的 `TC-07` → 0 命中；plan 只在 Task 14 Step 4 泛引「TC-001..TC-098」，[plan:643](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L643)）。「风险 / 回滚」每任务是**一句话策略**，不是**验证**。
- **判据**：[spec:471](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L471)「AC-20 \| 每个阶段可回滚 \| 按 §5 回滚列执行，检查仍绿」；[testcase:798-838](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L798-L838) 六条用例无任务对应。
- **修法**：在 Task 2/5/10/11/12 各加一步「达标后按 TC-07x 做一次反向提交并在分支上跑 `npm run check`，记录 `tmp/tc-rollback-known-red.txt`」；或在 Task 14 前插入「Task 13.5 回滚演练」并列出 TC-074..079。

### P1-7 缺 AC-17 / AC-18（lib 依赖方向、无顶层副作用）的验证步骤

- **位置**：[plan:139](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L139) Task 1 完成判据；[plan:286](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L286) Task 4 完成判据。
- **问题**：AC-17 / AC-18 的用例是 TC-012 / TC-013 / TC-014，plan 全文未引用这三个编号，Task 1 完成判据只写「build/test 绿；`sideEffects: false`；`exports` 子路径可解析（TC-003、TC-004）」。Global Constraints 只是文字约束，无验证动作。
- **判据**：[spec:468-469](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L468-L469)「AC-17 \| lib 不依赖 retro-skills / scs」「AC-18 \| lib 无顶层副作用」；[testcase:292](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L292)、[testcase:299](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L299) 已有可跑用例。
- **修法**：Task 1 完成判据追加「TC-012 / TC-013 两条命令 exit 0」，或新增 Task 1b「防回潮测试」并把 TC-014 的判别力探针纳入。

### P1-8 plan 多处验证命令引用未在 Files 中创建的文件

- **位置**：[plan:426](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L426)、[plan:435](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L435)（`scripts/contracts/cli-help.test.mjs`）、[plan:613](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L613)（`scripts/contracts/skill-copy.test.mjs`）。
- **问题**：这两个测试文件既不在 Task 8 Files（[plan:403-414](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L403-L414)）也不在 Task 13 Files（[plan:594-598](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L594-L598)）中；`scripts/contracts/` 目录当前也不存在（Glob `scripts/**/*.{mjs,ts}` 输出中无 `scripts\contracts\` 任何条目）。任务照抄执行会得到「文件不存在」。
- **判据**：Glob `d:\Seed\retro-skills` 模式 `scripts/**/*.{mjs,ts}` → 104 条匹配中无 `scripts/contracts/*`。
- **修法**：在 Task 8 / Task 13 的 Files 补 `Create: scripts/contracts/cli-help.test.mjs` 与 `Create: scripts/contracts/skill-copy.test.mjs`，或把验证命令改成已列文件（如 `scripts/common/checks/check-cli-help.test.mjs`）。

### P1-9 Task 10 的 dist 验证命令类型不一致（`.mjs` vs 编译产物 `.js`）

- **位置**：[plan:496](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L496)「`node dist/docgen/builders/cli.mjs --help` 可运行」；[plan:505](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L505)「`include: ["src/**/*.ts"]` … `outDir: dist`」。
- **问题**：`src/**/*.ts` 经 `tsc` 产出 `.js`，因此产物是 `dist/docgen/builders/cli.js`。计划写的 `.mjs` 永远不存在，验证命令必红；同时 `package.json` 里现有 `agents:generate` / `rules:generate` 仍指向 `tools/docgen/builders/cli.mjs`（[package.json:17](file:///d:/Seed/retro-skills/package.json#L17) 形态），迁移后需同步改指向，plan 只在 Task 10 Files 写了「Modify: `package.json`」未写具体键。
- **判据**：[spec:277-279](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L277-L279)「`src/` 编译到 `dist/`（`tsc -p tsconfig.build.json`，`outDir: dist`）… `scripts/` 的 mjs … 只能 `node dist/...`」。
- **修法**：把该命令改为 `node dist/docgen/builders/cli.js --help`；并在 Task 10 Files 明确「Modify `package.json` 的 `agents:generate` / `rules:generate` 指向 `dist/...js`」。

### P1-10 决策门清单漏 Q-2

- **位置**：[plan:683-687](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L683-L687)；对照 [spec:557](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L557)、[spec:335](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L335)。
- **问题**：spec 正文两处把 Q-2 当裁决项（§4.6 第 2 条「或按 Q-1/Q-2 裁决」、§12 Q-2 行），plan 的「待裁决（执行前必须关闭）」只列 Q-1 / R-1 / R-2，Task 12 却写「aas `srcDir` 改 `output/`（按 Q-1 分支）」，把 Q-2 吞掉了。执行者会以为 Q-2 已有默认值。
- **判据**：[spec:335](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L335)「`aas` 的 `sync.config.json` 源路径改为 `output/`（或按 Q-1/Q-2 裁决）」；[spec:557](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L557)「Q-2 \| `scs sync` 与 aas \| AS-2：保持 aas \| 安装职责」。
- **修法**：plan 待裁决段补 Q-2（A 保持 aas / B 合并进 scs），Task 12 改为「按 Q-2 分支」；若确认 AS-2 即最终结论，则在 spec §12 把 Q-2 标「已按 AS-2 收口」，不要留成悬空裁决项。

### P1-11 缺 `data/cli-inventory.json` 的生成器任务

- **位置**：[plan:367](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L367)「Create: `data/cli-inventory.json`（由 registry 生成）」；[plan:387](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L387)。
- **问题**：「由 registry 生成」在 Task 5 只覆盖 scs 命令（[plan:317](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L317)「`group` 只能是 `common` 或真实 skill 目录名」）。项目命令（`scripts/**`）没有 registry，也没有任务定义「谁把项目命令的 CommandSpec 汇总成 inventory」。AC-6 与 check-cli-help 都以该文件为唯一口径，生成器缺失会让清单靠手写，与「单一源」原则相悖。
- **判据**：[spec:233](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L233)「由 registry 生成，`returnsType` 必须等于 `CommandSpec.returns.type`」；[spec:457](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L457)「以 `data/cli-inventory.json` 的 `type=skill-facing` 集合为准」。
- **修法**：Task 7 增一步「新增 `scripts/common/tools/build-cli-inventory.mjs`：扫 scs registry + 项目命令 spec 文件（按 R-1 裁决决定是否用 `specSource`），输出 `data/cli-inventory.json`」，并在 `npm run check` 前跑；Task 8 每接一个命令就重生成一次。

### P1-12 Task 7 先接门禁、Task 8 才补 `--help`，Task 7 结束时 `npm run check` 必红

- **位置**：[plan:389-396](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L389-L396) Task 7 Step 4/5；[plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L25)。
- **问题**：Task 7 Step 4 把 `check-cli-help` 接入 `scripts/check-all.mjs`，完成判据要求「门禁能红能绿」；但 skill-facing 项目命令的 `--help` 要等 Task 8 才加。因此 Task 7 收尾时 `check-cli-help` 对现存命令必红，与「每个任务结束必须 `npm run check` 绿」直接冲突。
- **判据**：[plan:25](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L25)「每个任务结束必须 `npm run check` 绿（涉及 retro-skills 时）」。
- **修法**：二选一：① 把 Task 8 提到 Task 7 Step 4 之前（先改命令，再接门禁）；② Task 7 Step 4 写成「门禁以 `--warn-only` 接入，Task 8 完成后改 `--fail`」。任一都要在完成判据里写明过渡态。

### P1-13 testcase 基线数字 52 处 / 15 文件不可复跑

- **位置**：[testcase:67](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L67)、[testcase:502](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L502)。
- **问题**：两处把它当「F4 的基数」，但复跑对不上，且与 spec / PRD 的 50/13 冲突。数字被用于判「改完了没有」，基数错会误判残余。
- **判据**：Grep 工具复跑（path=`d:\Seed\retro-skills\skills`，`glob=*.md`，pattern=`node scripts/`），输出末行 `Found 50 total occurrences across 13 files`；testcase 声称「`Found 52 total occurrences across 15 files`」（[testcase:67](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L67)）。
- **修法**：改为 50/13 并把取数命令写全（`rg -c "node scripts/" skills -g "*.md"`）；或改成「以扫描结果为准」不写死数字（AC-8 已按此口径，testcase 却写死，需统一）。

### P1-14 testcase 判据命令使用被自己禁止的 bash 方言

- **位置**：[testcase:21](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L21)（禁令）与 [testcase:232](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L232)、[234](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L234)、[267](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L267)、[332](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L332)、[469](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L469)、[511](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L511)、[518](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L518)、[766](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L766)、[782](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L782)（用法）。
- **问题**：§0.6 明确「不使用 bash 专有语法（`$(...)` 进程替换、`diff <(...)`、`comm`、`tr -d`、`&&` 串联多语句）」，但判据里出现 `rm -rf dist`、`test -f`、`mv dist dist.bak`、`cmp`+`sha256sum`、`tr -d '\n'`、`mkdir -p`/`cp -r`、`PATH=/usr/bin:/bin`、`find … | wc -l`、`diff <(sha256sum …)`。在 Windows PowerShell 5 下这些命令多数不存在，98 条用例的「可复跑」承诺打折。
- **判据**：[testcase:21](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L21) 原文「不使用 bash 专有语法（`$(...)` 进程替换、`diff <(...)`、`comm`、`tr -d`、`&&` 串联多语句）」；[testcase:782](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L782) 原文「`diff <(sha256sum output/agents/*.md) <(sha256sum agents/*.md)` 无输出」——同一文件内自相矛盾。
- **修法**：全量替换为 PowerShell 等价（`Remove-Item -Recurse -Force`、`Test-Path`、`Move-Item`、`Get-FileHash`、`Compare-Object`、`(Get-Content -Raw).Trim()`、`$env:PATH`），并把 §0.6 从「声明」升级为「附录 A 逐命令对照表」，避免再出现两套形态。

### P1-15 spec 依据锚 3 处行号漂移（§4.2 与 §9）

- **位置**：[spec:480](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L480)（`index.mjs:54`）、[spec:481](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L481)（`index.mjs:93-96`）、[spec:482](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L482)（`markdown-rows.mjs:53-55`）；同源漂移见 [spec:177-178](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L177-L178)。
- **问题**：逐行对照后，锚点落在注释或相邻函数上：`export function table` 在 49 行、`renderDocument` 在 97 行（尾换行在 99 行）、`export function escapeCell` 在 56 行。testcase 已按正确行号重挂（[testcase:56-58](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L56-L58)），spec 未同步，形成两份互相矛盾的行号。
- **判据**：[index.mjs:49](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L49)「`export function table({ headers, rows = [], align = [], sep = 'compact' } = {}) {`」；[index.mjs:97](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L97)「`export function renderDocument(blocks) {`」；[markdown-rows.mjs:56](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L56)「`export function escapeCell(v) {`」。
- **修法**：把三处改为 `index.mjs:49-68`、`index.mjs:96-100`、`markdown-rows.mjs:53-62`（保留注释与实现），并在「依据锚」表里按用户规则补该行原文子串，方便复算。

---

## 5 P2（记录，17 条，含处置建议）

| 编号 | 位置 | 问题 | 性质 | 处置建议 |
|---|---|---|---|---|
| P2-1 | [spec:41-43](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L41-L43) / [spec:61-66](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L61-L66) | 非目标未列 PRD「不一次性搬完所有脚本」 | 真问题（轻） | 在 §2.2 补一行「不分批外的『一次搬完』不算目标，按 §5 分期」 |
| P2-2 | [spec:453](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L453) | AC-2 只验 `markdown/blocks` 一个子路径，而 §4.1 声明 16 条 | 真问题（轻） | 把 AC-2 改成「16 条子路径逐条 import」，与 TC-006 对齐 |
| P2-3 | [spec:454](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L454) | AC-3 未规定「迁移前基线」何时冻结 | 真问题（轻） | 引用 TC-002 / plan Task 2 Step 1 作为基线冻结时点 |
| P2-4 | [spec:456](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L456) | AC-5 缺 PRD 要求的「快照测试」要素 | 真问题（轻） | AC-5 增「`scs list --json` 两次输出字节相同」一条 |
| P2-5 | [spec:39](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L39) | G7「行为不变」无独立 AC | 待观察 | 可接受（靠 AC-3 + F9），但 F9 目前无任务（P1-5），修完 P1-5 后本条可关闭 |
| P2-6 | [spec:339](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L339) / [spec:547](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L547) | 把「旧 `agents/`/`rules/` 保留一个周期」挂在 Q-1（是否入 git）上 | 真问题 | 拆成独立裁决项，或直接写默认（保留一个周期，S7 删） |
| P2-7 | [spec:459](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L459) | AC-8 的「参数块」未定义 | 真问题 | 采纳 TC-036 的两条正则作为定义，写进 AC-8 |
| P2-8 | [testcase:492](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L492) | TC-036 允许「≤ 2 条已登记豁免」，与 AC-8 零容忍冲突 | 真问题 | 去掉豁免额度，改为「每条例外必须在 spec 显式列出」 |
| P2-9 | [testcase:289-290](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L289-L290) | TC-011 判据「二选一皆合格」不唯一 | 待观察 | spec 定死 ESM 声明口径后收紧为单支（§6.3 N-6 已声明此意） |
| P2-10 | [testcase:425](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L425) | TC-086 判据引用未定义字段 `miss`（步骤未产出该字段） | 真问题（轻） | 步骤 2 打印 `miss` 数组，或从判据删掉该词 |
| P2-11 | [testcase:9](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L9) / [testcase:25](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L25) | 称 spec 为「562 行」，实测 576 行 | 真问题 | 改成「以引号内原文重定位」即可，避免行数口径再漂 |
| P2-12 | [plan:450](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L450) / [plan:489](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L489) / [plan:595](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L595) | 等价占位：`references/*.md（含命令串的段落）`、`所有 tools/ import`、`或 src/agent-modeling/` 二选一未定 | 真问题 | 逐文件列名，目录二选一写死并给判据 |
| P2-13 | [plan:443-450](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L443-L450) | Task 9 只列 5 个 SKILL.md + references，与 F4 基数 13 个文件不匹配 | 真问题 | 按 A5 复算的 13 个文件全列（含 `rule-eval/references/lessons.md`、`dev-workflow/references/stage-2b-plan-gate.md` 等） |
| P2-14 | [plan:583](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L583) | 「aas `srcDir` 改 `output/`」用单数，而 aas 现有三条源（rules / skills / agents） | 真问题 | 写明三条源各自的去向（skills 不迁；rules/agents → output/） |
| P2-15 | [plan:34-35](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L34-L35)、[PRD:517](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L517)、本文件落点 | 落点三套口径：`docs/reports/<task>/`、`docs/reports/review/<task>/`、`docs/devworkflows/<ts>/gate-record.md`；且 plan 无建 gate-record 的任务 | 建议 | 统一到 docs-placement 的既有口径；plan 补「Create gate-record」任务（PRD §10 第 4 项要求） |
| P2-16 | [plan:306](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L306)、[plan:420](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L420)、[plan:460](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L460)、[plan:607](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L607) | 4 个 Step 只有动作没有 Run/Expected | 建议 | 补「Run / Expected」，或标「人工核对项」 |
| P2-17 | [plan:367](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L367) | Task 7 在 Task 10（S4）之前创建 `data/cli-inventory.json`，与 §5 状态序不一致 | 待观察 | 在 spec 注明「`data/` 目录可提前建立」，或把 inventory 暂放 `tools/` 待 S4 迁 |

---

## 6 承接矩阵（AC-1..AC-20 → spec 节 → testcase TC → plan 任务）

> 红格 = 该列缺失或不可执行。

| AC | spec 节 | testcase TC | plan 任务 | 判定 |
|---|---|---|---|---|
| AC-1 | §8 [spec:452](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L452) / §4.1 | TC-003、TC-004 | Task 1 | 齐 |
| AC-2 | §8 [spec:453](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L453) / §4.1 | TC-006（负 TC-007） | Task 1、Task 2 | 齐（spec 侧偏窄，P2-2） |
| AC-3 | §8 [spec:454](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L454) / §4.2 | TC-017（基线 TC-002） | Task 2 Step 1/6 | 齐 |
| AC-4 | §8 [spec:455](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L455) / §4.1 API 来源列 | TC-015 | Task 2、Task 3 | 齐 |
| AC-5 | §8 [spec:456](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L456) / §4.3 | TC-021..TC-024 | Task 5 | 齐 |
| AC-6 | §8 [spec:457](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L457) / §4.3 清单 | TC-030、TC-086 | Task 7、Task 8 | 齐（生成器缺，P1-11） |
| AC-7 | §8 [spec:458](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L458) / §4.3 | TC-032、TC-033、TC-088 | Task 4、Task 8 | 齐 |
| AC-8 | §8 [spec:459](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L459) / §4.3 | TC-036、TC-037 | Task 9 | 齐（「参数块」未定义，P2-7） |
| AC-9 | §8 [spec:460](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L460) / §10.2 | TC-050 | 各任务末 + Task 14 | 齐 |
| AC-10 | §8 [spec:461](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L461) / §4.4 第 10 条 | TC-044、TC-091、TC-096、TC-098 | Task 7、Task 10 | 齐 |
| AC-11 | §8 [spec:462](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L462) / §4.4 | TC-042 | Task 10 | 齐 |
| AC-12 | §8 [spec:463](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L463) / §4.5 | TC-058、TC-059 | Task 11 | 齐 |
| AC-13 | §8 [spec:464](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L464) / §3.1 | TC-039、TC-040 | Task 13 | 齐 |
| AC-14 | §8 [spec:465](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L465) / §4.6 | TC-052、TC-053 | Task 12 | 齐 |
| AC-15 | §8 [spec:466](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L466) / §4.6 | TC-054、TC-055、TC-095 | Task 12 | 齐（Q-2 缺门，P1-10） |
| AC-16 | §8 [spec:467](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L467) / §4.3 版本 | TC-027、TC-087 | Task 5、Task 6 | 齐（语义方向不明，P1-2） |
| AC-17 | §8 [spec:468](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L468) / §3.3 | TC-012 | **红**：无任务引用 / 无验证步骤（P1-7） | 红 |
| AC-18 | §8 [spec:469](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L469) / §4.1 约束 | TC-013、TC-014 | **红**：仅有文字约束（plan:18），无验证（P1-7） | 红 |
| AC-19 | §8 [spec:470](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L470) / §4.7 | TC-020 | **红**：只有 Task 14 Step 3 的「切版本号」，缺接线任务（P1-4） | 红 |
| AC-20 | §8 [spec:471](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L471) / §5 回滚列 | TC-074..TC-079 | **红**：无任务（P1-6） | 红 |

红格合计：4（AC-17 / AC-18 / AC-19 / AC-20）。

---

## 7 越界核对

### 7.1 只读文件清单核对（Glob 实测）

| 检查项 | 命令（Glob 模式） | 输出 | 结论 |
|---|---|---|---|
| 业务代码目录未创建 | `{retro-skills-utils,src,data,output,dist}/**` | `No file found` | 未落地任何实现产物 |
| 配置未提前落地 | `.dev-workflow.json` | `No file found` | 与 plan Task 11 的「Create」一致 |
| 现有脚本未增删 | `scripts/**/*.{mjs,ts}` | 104 条，含 spec 引用的 `scripts/common/lib/{json,cli,md-table}.mjs`、`scripts/dev-workflow/checks/*.mjs` | 与 spec §9 / testcase §1 基线一致；未见新增 `scripts/contracts/`（对应 P1-8） |
| spec 引用的 tools 落点存在 | `tools/{docgen/.../atomicWrite.mjs,docgen/render/index.mjs,execution-matrix/markdown-rows.mjs,observation-check/artifact.mjs,review-ledger/lib/parse.mjs,docgen/builders/cli.mjs,quality/.inspector-annotations.json}` | 8 条全部命中 | 落点真实 |
| skill 项目工具仍在位（未提前搬） | `skills/agent-modeling/scripts/**` | `render.mjs` / `verify.mjs` / `args.mjs` 3 条 | 与 testcase #24 一致，未提前改 |

### 7.2 git 核对（未取，声明限度）

| 检查项 | 状态 | 说明 |
|---|---|---|
| `git status --porcelain` | **未验证** | 本席工具集只有 Read / Glob / Grep，无命令执行工具；未跑 git。 |
| 是否有 commit | **未验证** | 同上；`git log` 未取。plan:4 与 testcase:6-7 有「不 commit / 未改代码」的书面声明，但属自述，未复算。 |
| tracked 文件是否被改 | **未验证** | 只能间接看：spec 引用的锚点文件内容与 spec/testcase 描述一致（§1 A3），未见实现痕迹。 |

**结论**：按可观察部分，**未发现越界**（无实现产物、无配置落地、无 skill 脚本搬动）；**但「无 commit / tracked 未改」两条未验证**，需具备命令权限的席位复算后并入本文件，复算前本结论只对文件层成立。

### 7.3 非目标核对

| 非目标 | 是否被违背 | 证据 |
|---|---|---|
| 不改 rule / agent 正文语义 | 否 | [spec:43](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L43)；[plan:23](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L23) |
| 不重设计 docgen 模型 | 否 | plan Task 2 只把 `tools/docgen/render/index.mjs` 改 re-export（[plan:185](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L185)），模型与语义不动 |
| 不迁 `.session/` | 否 | [spec:65](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L65)；[plan:23](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L23) |
| 不动 `bak_skill/` | 否 | 同上 |
| 不重写历史 `docs/**` | 否 | [spec:43](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L43)；plan Task 0 只新增 `docs/reports/…` |
| 本轮只出 spec / testcase / plan | 成立 | [plan:4](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L4)；§7.1 无实现产物 |

---

## 8 打回清单（按修复顺序）

1. **P0-1**：plan Task 0 Step 4 补「裁决人=用户 + 未裁决停手」，否则不予进入实现。
2. **P1-4 / P1-11 / P1-12**：三处「执行即断」的工程缺口（依赖接线、inventory 生成器、门禁顺序）先修，否则 Task 1 之后每一步都跑不起来。
3. **P1-5 / P1-6 / P1-7**：三处「验收无任务」（F9 契约、AC-20 回滚、AC-17/18 不变量），补齐后承接矩阵 4 个红格清零。
4. **P1-1 / P1-2 / P1-3 / P1-10**：四处 spec 判据问题（独立运行 AC、版本方向、时间能力、Q-2 门），属设计层，需 spec 作者改后再进复审。
5. **P1-8 / P1-9 / P1-13 / P1-14 / P1-15**：五处可执行性/证据问题（测试文件未建、dist 扩展名、数字不可复跑、bash 方言、锚点漂移），可与上面并行修。
6. **P2 17 条**：随实现批次处置，其中 P2-7 / P2-8 / P2-10 / P2-13 建议在本轮一并改（成本低、影响判据唯一性）。
7. **越界复算**：请具备命令权限的席位跑 `git --no-optional-locks status --porcelain` 与 `git --no-optional-locks log -1 --stat`，把结果补进 §7.2。

---

## 9 依据锚（本文件结论的取数出处，≥ 3 条）

| 结论 | 依据 |
|---|---|
| spec 覆盖 G1–G7 且与 PRD §2.1 对应 | [spec:31-39](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L31-L39)「`| G1 | 建立 `retro-skills-utils` |`」；[PRD:87](file:///d:/Seed/retro-skills/docs/prd/20261127192522-retro-skills-layering/index.md#L87)「1. **建立 `retro-skills-utils`**」 |
| AC 表 20 条齐 | [spec:450](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L450)「`| 编号 | 判据 | 验证方式 |`」至 [spec:471](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L471) |
| testcase 98 例 | Grep `^#### TC-\d+`（path=该文件）→ `Found 98 total occurrences across 1 file` |
| skill 文档 `node scripts/` 50 处 / 13 文件 | Grep `node scripts/`（path=`skills`，`glob=*.md`）→ `Found 50 total occurrences across 13 files` |
| plan 无契约冻结任务 | Grep `test:contract|golden|file:\.\./retro-skills-utils|bak_skill|\.session|specSource|scanned|npm install`（path=plan）→ `Found 10 lines`，其中无 `test:contract` / `golden` 命中 |
| plan 无回滚用例引用 | 同上输出中无 `TC-07x`；plan 仅 [plan:643](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L643)「AC-1..AC-20 有证据（TC-001..TC-098）」 |
| 时间能力在 spec 无条目 | Grep `timing|scs time|时间`（path=spec）→ `No matches found` |
| 未落地实现产物 | Glob `{retro-skills-utils,src,data,output,dist}/**` → `No file found` |

---

# 10 复审轮（第 2 次交付审计，2026-11-27）

> **审计席**：`reviewer-audit`（同一实例 `reviewer-audit/2026-11-27/retro-skills-layering`）
> **方式**：只读复审；未改 spec / testcase / plan，只更新本文件（追加本节 + 在 §0 标注「首轮历史存档」）。
> **适用范围**：同首轮（仓库 `retro-skills`，时点 2026-11-27）。
> **回答目标**：回答「上轮 P0-1 与 P1-1..P1-15 是否真的修好、是否引入新 P0/P1、能否放行」。
> **取数限度**：同首轮——本席无命令执行工具，`git status` / `git log` 未取。

## 10.1 复审结论摘要

| 项 | 值 |
|---|---|
| P0 | **0**（首轮 P0-1 已闭环） |
| P1 | **5**（3 条为「spec/testcase 已改、plan 未承接」，2 条为执行顺序/验收冲突） |
| P2 | **20**（首轮 17 条逐条给处置结论 + 新发现 3 条） |
| 合计 | **25**（= 0 + 5 + 20，与 §10.3 清单行数一致） |
| 放行结论 | **不放行**（P1 未清零）；但缺口已收敛到 plan / spec 正文的 5 处小改，修完可再复审一次即放行 |

## 10.2 逐条核对（16 项，全部给 path:line）

| # | 上轮编号 | 本轮核对内容 | 判定 | 证据 |
|---|---|---|---|---|
| 1 | P0-1 | Step 4 是否写明「由用户裁决 + 未裁决 blocked」；完成判据是否含「裁决人=用户」 | **hit** | [plan:56-58](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L56-L58)「把下列选项与影响逐条报给用户；**由用户裁决**，执行者不得自行选择。未裁决前 Task 0 状态为 blocked，不得进入 Task 1。」；[plan:66](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L66)「`裁决 = A/B/C + 裁决人=用户 + 时间`」；[plan:77](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L77)「三条均含 `裁决人=用户` 与时间；无 agent 自选项」 |
| 2 | P1-1 | spec 是否新增 AC-21；testcase 是否有 TC-099；plan 是否有承接 | **miss（plan 侧）** | spec ✓ [spec:478](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L478)「AC-21 \| 无 `skills/` fixture 中 skill-facing 项目命令可独立运行」；testcase ✓ [testcase:162](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L162) 映射行、[testcase:489](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L489) TC-099；plan ✗ Grep `AC-21|TC-099` 0 命中，且 [plan:723](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L723) 仍写「AC-1..AC-20 有证据（TC-001..TC-098）」 |
| 3 | P1-2 | AC-16 是否收紧为 `requiresScs` + `scs doctor --skill`；TC-027 是否单支；plan 是否有任务 | **miss（plan 侧）** | spec ✓ [spec:473](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L473)「skill 元数据声明 `requiresScs >= x.y.z`；`scs doctor --skill <name>` 比对，不满足 exit 1」；testcase ✓ [testcase:401](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L401)、[testcase:406](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L406)「不再判 `minSkillVersion` 方向的双支」；plan ✗ Grep `--skill` 0 命中，[plan:354](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L354)/[plan:370](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L370) 只有 `scs doctor`（缺 `--skill`） |
| 4 | P1-3 | spec 是否新增时间能力节；plan Task 6 是否对齐；testcase 是否 TC-100/101 | **miss（闭环缺 2 处）** | spec ✓ [spec:356-360](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L356-L360)（§4.8：`{ iso, datetime, epoch }`、`timing` 纯函数归属）；plan Task 6 ✓ 对齐 [plan:383](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L383)、[plan:387](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L387)；testcase ✓ [testcase:932](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L932)、[testcase:939](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L939)。**缺**：§4.1 exports 17 键无 `./timing`（[spec:120-138](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L120-L138)）、API 清单无 timing 行（[spec:156-171](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L156-L171)）；plan Task 3 Files 无 timing 模块（[plan:213-224](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L213-L224)）；testcase [testcase:941](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L941) 前置「`retro-skills-utils/timing` 子路径已在 `exports` 中」与 [testcase:248](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L248) 的 `c:17` 断言互斥 |
| 5 | P1-4 | Task 1 是否有 `file:` 依赖接线（两仓） | **hit**（但见 P1-16） | [plan:117-128](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L117-L128)「Modify `retro-skills/package.json`、`skill-common-script/package.json` … 在两个仓各跑 `npm install` … Expected: 输出 `ok`（TC-020）」 |
| 6 | P1-5 | 是否有 Task 4b 契约冻结（golden + test:contract） | **hit** | [plan:304-333](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L304-L333)「Create: `data/golden/cli-contract/*.json`」「Create: `scripts/contracts/run-contract-tests.mjs`」「Modify: `package.json`（新增 `test:contract`）」+ TC-084/TC-085 |
| 7 | P1-6 | 是否有 Task 13.5 回滚演练并引用 TC-074..079 | **hit** | [plan:675-697](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L675-L697)「S1–S7 每个阶段按 §5 回滚列执行一次的记录；对应 TC-074..TC-079」+ 完成判据「AC-20 有实测记录，不是只在风险表写一句」 |
| 8 | P1-7 | Task 1 完成判据是否含 TC-012/013/014 | **hit** | [plan:154](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L154)「AC-17/18 验证：… （TC-012 / TC-013 / TC-014）」 |
| 9 | P1-8 | Task 8/13 是否补 `scripts/contracts/*.test.mjs` | **hit** | [plan:465](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L465)「Create: `scripts/contracts/cli-help.test.mjs`」；[plan:654](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L654)「Create: `scripts/contracts/skill-copy.test.mjs`」 |
| 10 | P1-9 | Task 10 是否改用 `dist/.../cli.js`，并写明 package.json 键 | **hit** | [plan:551](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L551)「`node dist/docgen/builders/cli.js --help` 可运行」；[plan:542](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L542)「Modify: `package.json`（`agents:generate` / `rules:generate` 指向 `dist/*.js`）」 |
| 11 | P1-10 | 待裁决是否补 Q-2；Task 12 是否按 Q-1/Q-2 分支 | **hit** | [plan:766](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L766)「Q-2：`scs sync` 与 aas（A 保持 aas / B 合并进 scs）」；[plan:636](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L636)「aas `srcDir` 改 `output/`（按 Q-1/Q-2 分支）」 |
| 12 | P1-11 | Task 7 是否有 `build-cli-inventory.mjs` 生成器 | **hit**（Files 未列，见 P2-19） | [plan:435-437](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L435-L437)「Create `scripts/common/tools/build-cli-inventory.mjs`：扫 scs registry + 项目命令 spec 文件（按 R-1 裁决…）」 |
| 13 | P1-12 | Task 7 是否「暂不接 check-all」、Task 8 再接入 | **miss（部分）** | 接入顺序 ✓ [plan:439-441](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L439-L441)「暂不接入 check-all」、[plan:484-486](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L484-L486) Task 8 Step 3b 接入；**残留**：[plan:445-446](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L445-L446) Task 7 Step 5 仍要求 `check-cli-help` `Expected: exit 0`，而命令的 `--help` 要到 Task 8 才有 → Task 7 自身验收必红 |
| 14 | P1-13 | testcase 是否统一 50/13 或动态 | **hit** | [testcase:68](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L68)「50 处 / 13 个文件 … `Found 50 total occurrences across 13 files`」；[testcase:511](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L511) 同口径；本席复跑 `rg` 同模式 → `Found 50 total occurrences across 13 files` |
| 15 | P1-14 | 判据正文是否去 bash 专有语法 + 是否有 PowerShell 对照 | **hit** | [testcase:22](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L22)「**不使用** bash 专有语法…**审计 P1-14 已关闭**」；[testcase:1106](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L1106)「附录 C bash → PowerShell 5 对照表」；抽查 10 类形态（`rm -rf`/`test -f`/`mv`/`cmp`/`sha256sum`/`tr -d`/`mkdir -p`/`cp -r`/`PATH=`/`find…wc`/`diff <(`）在正文 0 命中，仅出现在 §0.6 禁令句、附录 C 左列、§6 历史表 |
| 16 | P1-15 | spec 锚点是否改为 49 / 97-99 / 56 | **hit** | [spec:487](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L487)「`tools/docgen/render/index.mjs:49`」、[spec:488](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L488)「`index.mjs:97-99`」、[spec:489](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L489)「`markdown-rows.mjs:56`」；[spec:177-179](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L177-L179) 同步；对照实测 [index.mjs:49](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L49)「`export function table({ headers, rows = [], align = [], sep = 'compact' } = {}) {`」、[index.mjs:97](file:///d:/Seed/retro-skills/tools/docgen/render/index.mjs#L97)「`export function renderDocument(blocks) {`」、[markdown-rows.mjs:56](file:///d:/Seed/retro-skills/tools/execution-matrix/markdown-rows.mjs#L56)「`export function escapeCell(v) {`」 |

小结：16 项中 **hit 11 / 部分或 miss 5**（第 2、3、4、13 项 + 由第 5 项修复引入的新顺序缺陷）。

## 10.3 P0 / P1 / P2 清单（复审轮）

### P0（0 条）

无。首轮 P0-1 已闭环（第 1 项）。

### P1（5 条）

| 编号 | 位置 | 问题 | 判据 | 修法 |
|---|---|---|---|---|
| P1-1（残留） | [plan:723](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L723)（终验收） | AC-21 在 spec / testcase 已落地，但 plan 无任何任务承接，终验收仍写「AC-1..AC-20…TC-001..TC-098」 | [spec:478](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L478) AC-21 存在；plan Grep `AC-21|TC-099` 0 命中 | 在 Task 8（或 Task 9 后）加一步「无 `skills/` fixture 跑 TC-099」；Task 14 终验收改「AC-1..AC-21 / TC-001..TC-101」 |
| P1-2（残留） | [plan:350](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L350)、[plan:370](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L370) | AC-16 已改为 `scs doctor --skill <name>` 判 `requiresScs`，但 plan 的 scs 侧仍只有「字段齐否」的 doctor，无 `--skill` 子命令任务 | [spec:473](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L473)；plan Grep `--skill` 0 命中 | Task 5 Interfaces 增 `scs doctor --skill <name>`，完成判据加「skill 声明 `requiresScs` 低于当前版本 → exit 1」（对应 TC-027） |
| P1-3（残留） | [spec:120-138](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L120-L138)、[spec:156-171](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L156-L171)、[plan:213-224](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L213-L224) | §4.8 要求 `retro-skills-utils/timing`，但 §4.1 的 exports 与 API 清单都没有 `./timing`，plan 也没有建 timing 模块的任务；testcase 侧 TC-005（`c:17`）与 TC-101（前置要求 `./timing` 已在 exports）互斥 | [spec:359](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L359)；[testcase:941](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L941) vs [testcase:248](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L248) | §4.1 增 `"./timing"` 导出与 API 清单行；plan 在 Task 3（或新增 Task 3b）建 `src/timing/index.ts`；TC-005 键数改 18 |
| P1-12（残留） | [plan:439-441](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L439-L441) vs [plan:445-446](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L445-L446) | Task 7 Step 4 宣布「暂不接入 check-all」，但 Step 5 验收仍要求 `check-cli-help` `exit 0`；此时项目命令尚未有 `--help`（Task 8 才加），验收自相矛盾、任务无法收尾 | 同左；对照 [plan:484-486](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L484-L486) | Step 5 改为「`check-cli-help` 对缺 `--help` 的命令**判红**（exit 1）」，把 exit 0 的验收挪到 Task 8 Step 4 |
| P1-16（新） | [plan:117](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L117)（Step 1b） | Step 1b 在 lib 的 `package.json` 尚未创建（Step 3 才建）时，就往两个消费方加 `file:../retro-skills-utils` 并 `npm install`、跑 import 验证；该目录此时无包描述，安装/解析必失败 | [plan:117-128](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L117-L128) 排在 [plan:135-138](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L135-L138)（Step 3 建 package.json）之前 | 把 Step 1b 移到 Step 5（build+test 绿）之后，或拆成「1b-1 记依赖待加 / 1b-2 build 后接线验证」 |

### P2（20 条，逐条处置结论）

| 编号 | 上轮问题 | 处置结论 | 依据 / 说明 |
|---|---|---|---|
| P2-1 | 非目标未列「不一次性搬完所有脚本」 | **接受**（不改） | §5 已分期表达同一约束，[spec:370-380](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L370-L380) |
| P2-2 | AC-2 只验 1 个子路径 | **延后** | [spec:459](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L459) 未改；testcase TC-006 已按 16/16 判，实际不漏 |
| P2-3 | AC-3 无基线冻结时点 | **接受** | [spec:460](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L460) 未改，但 testcase TC-001/TC-002 已把它落到「两段式基线」 |
| P2-4 | AC-5 缺「快照测试」 | **接受**（已缓解） | [testcase:364](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L364) 已加「两次运行 hash 相同」 |
| P2-5 | G7 无独立 AC | **接受**（已缓解） | 新增 Task 4b 承接 F9 契约测试（[plan:304-333](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L304-L333)） |
| P2-6 | 「旧产物保留周期」挂在 Q-1 | **延后** | 待 Q-1 裁决后一并收口（[spec:339](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L339)） |
| P2-7 | AC-8「参数块」未定义 | **建议改** | [spec:465](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L465) 仍未定义；可采纳 testcase TC-036 的两条正则 |
| P2-8 | TC-036 允许「≤ 2 条豁免」 | **建议改** | [testcase:500-501](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L500-L501) 仍留豁免额度，与 AC-8 零容忍冲突 |
| P2-9 | TC-011「二选一皆合格」 | **接受** | [testcase:291](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L291) 未收紧，但 §6.3 N-6 已声明「spec 定死后收紧」，当前 spec 未定 |
| P2-10 | TC-086 判据引用未定义字段 `miss` | **建议改** | [testcase:427](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L427) 仍写「`miss` 为空」，而步骤只产出 `n/sf/bad` 与 `checked/mis` |
| P2-11 | testcase 称 spec「562 行」 | **建议改**（本轮实测 583 行） | [testcase:26](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L26)「行号以第 3 轮 spec（562 行）为准」；同源漂移：`spec:452`(现 460)、`457`(465)、`461`(467)、`462`(470)、`491`(498)、`521`(530)、`536`(543)；[附录 A](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L1077-L1085) 复跑顺序也漏 TC-099..TC-101。testcase 有「按引号内原文重定位」兜底，故不升 P1 |
| P2-12 | plan 模糊落点（`references/*.md`、`所有 tools/ import`、`或 src/agent-modeling/`） | **延后** | [plan:505](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L505)、[plan:544](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L544)、[plan:650](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L650) 未改 |
| P2-13 | Task 9 文件清单与 F4 基数（13 文件）不匹配 | **建议改** | [plan:499-505](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L499-L505) 缺 `modeling-conventions/references/modeling.md`、`agent-modeling/references/checks.md`、`agent-modeling/references/permissions.md`（3 个） |
| P2-14 | aas `srcDir` 单数与三源不符 | **延后** | [plan:636](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L636) 已补 Q-2 分支，仍是单数表述 |
| P2-15 | 落点三套口径 + 无建 gate-record 任务 | **延后** | plan 仍无 `docs/devworkflows/<ts>-retro-skills-layering/gate-record.md` 创建任务（PRD §10 第 4 项） |
| P2-16 | 部分 Step 缺 Run/Expected | **建议改**（范围扩大） | 原有 4 处未改（[plan:352](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L352)、[471](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L471)、[515](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L515)、[663](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L663)），新增 Task 4b Step 1/3、Task 13.5 Step 1/2 亦无 |
| P2-17 | `data/` 在 S4 之前被创建 | **接受**（范围扩大） | Task 4b 亦在 [plan:307](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L307) 建 `data/golden/cli-contract/*.json`；建议在 spec 注明「`data/` 可提前建立」 |
| P2-18（新） | 依赖顺序图未含 Task 4b / Task 13.5 | **建议改** | [plan:732-748](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L732-L748) 只有 Task 0–14；两个新任务未入图，执行者看不到它们的位次 |
| P2-19（新） | Task 7 Files 未列 `build-cli-inventory.mjs` | **建议改** | Files [plan:412-417](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L412-L417) 无该文件，Step 3b [plan:435-437](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L435-L437) 才出现 |
| P2-20（新） | spec 与 plan 的待裁决项数口径不一 | **接受** | spec §13 仍写「以下 3 项」（[spec:575](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L575)），plan 列 4 项（[plan:765-768](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L765-L768)）；多列门无害，建议 spec 同步一行 |

## 10.4 承接矩阵（复审后）

| AC | spec | testcase | plan | 判定 |
|---|---|---|---|---|
| AC-1..AC-16 | 不变 | 不变（AC-16 改 TC-027 单支） | Task 1–6 | 齐 |
| AC-17 | [spec:474](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L474) | TC-012 | Task 1（[plan:154](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L154)） | **首轮红格已转绿** |
| AC-18 | [spec:475](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L475) | TC-013、TC-014 | Task 1（[plan:154](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L154)） | **首轮红格已转绿** |
| AC-19 | [spec:476](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L476) | TC-020 | Task 1 Step 1b + Task 14 Step 3 | **首轮红格已转绿**（顺序缺陷见 P1-16） |
| AC-20 | [spec:477](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L477) | TC-074..TC-079 | Task 13.5 | **首轮红格已转绿** |
| AC-21 | [spec:478](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L478) | TC-099（[testcase:489](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L489)） | **红**：无任务 | 红（P1-1） |

红格：1（AC-21），较首轮 4 个下降 3 个。

## 10.5 数字与越界核对（复审轮）

| 检查项 | 取数 | 结果 |
|---|---|---|
| testcase 用例数 | Grep `^#### TC-\d+` | `Found 101 total occurrences across 1 file`，与 [testcase:1060](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L1060)「101」一致 |
| §4.4 分支统计自洽 | 行内求和 | 70+25+6 = 101；类型 69+19+7+3+3 = 101（[testcase:204](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L204)） → 一致 |
| skill 文档 `node scripts/` 基数 | `rg -c "node scripts/" skills -g "*.md"` | `Found 50 total occurrences across 13 files`，与 [testcase:68](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L68) 一致（P1-13 已闭环） |
| spec 行数 vs testcase 声称 | Read spec 末行；[testcase:26](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L26) | spec 末行 583（`**plan 处理方式**…`），testcase 称 562 → 不一致（P2-11） |
| 实现产物是否落地 | Glob `{retro-skills-utils,src,data,output,dist}/**` | `No file found` → 未越界（文件层） |
| git 侧 | `git status --porcelain` / `git log` | **未验证**（本席无命令执行工具，限度同首轮 §7.2） |

## 10.6 复审打回清单（按修复顺序）

1. **P1-16**（3 行挪位）：Step 1b 移到 build 绿之后——否则 Task 1 第 2 步就断。
2. **P1-12**：Task 7 Step 5 期望值改「判红」，exit 0 验收移到 Task 8 Step 4。
3. **P1-1 / P1-2 / P1-3**（三处 plan 承接 + 一处 spec 补齐）：AC-21 任务、`scs doctor --skill`、`./timing` 子路径与 timing 模块；同时把 Task 14 终验收口径改为 AC-1..AC-21 / TC-001..TC-101。
4. **P2 建议改 8 条**：P2-7、P2-8、P2-10、P2-11、P2-13、P2-16、P2-18、P2-19（均为文本级小改，可同批完成）。
5. **放行门槛**：P1 = 0。当前 **P0 = 0、P1 = 5、P2 = 20 → 不放行**；上述 5 条修完后可做第三次复审，预计可直接放行进入 Task 0。

---

# 11 第二次复审（第 3 次交付审计，2026-11-27）

> **审计席**：`reviewer-audit`（同一实例 `reviewer-audit/2026-11-27/retro-skills-layering`）
> **方式**：只读复审；未改 spec / testcase / plan，只追加本节。
> **适用范围**：仓库 `retro-skills`（工作区 `d:\Seed\retro-skills`）；时点 2026-11-27。
> **回答目标**：回答「上轮 5 条 P1 是否闭环、是否引入新 P0/P1、能否放行」。
> **取数限度**：本席无命令执行工具，`git status` / `git log` 未取（同前两轮）。

## 11.1 复审结论摘要

| 项 | 值 |
|---|---|
| P0 | **0** |
| P1 | **0**（上轮 5 条全部闭环） |
| P2 | **24**（上轮 20 条：已修 1 / 部分修 1 / 沿用 18；本轮新增 5） |
| 合计 | **24**（= 0 + 0 + 24） |
| 放行结论 | **放行**：进入 Task 0；前置条件是用户先完成 Task 0 的四门裁决（Q-1 / Q-2 / R-1 / R-2） |

## 11.2 逐条核对（5 项 + 新问题扫描）

| # | 上轮编号 | 核对内容 | 判定 | 证据 |
|---|---|---|---|---|
| 1 | P1-1 | plan 是否有 AC-21 / TC-099 承接；Task 14 终验收是否改口径 | **hit** | [plan:478](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L478)「Create: `scripts/contracts/no-skills.test.mjs`」；[plan:501-503](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L501-L503)「Step 3c: 无 skills 独立运行验收 … exit 0（TC-099）」；[plan:743](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L743)「AC-1..AC-21 有证据（TC-001..TC-101）」 |
| 2 | P1-2 | plan Task 5 是否有 `scs doctor --skill <name>` | **hit** | [plan:372-374](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L372-L374)「Step 3b: 版本契约 — 实现 `scs doctor --skill <name>`：读 skill 元数据 `requiresScs`，与 `scs version --json` 比对，不满足 exit 1（TC-027）」；完成判据未提该子命令 → P2-22 |
| 3 | P1-3 | `./timing` 进 exports / API 清单 / plan 迁移 / TC-005、TC-006、TC-101 | **hit** | spec ✓ [spec:137](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L137)「`"./timing": { "types": "./dist/timing/index.d.ts", … }`」、[spec:173](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L173)「`timing` \| `durationMsOf` / `unionMs` / `safe`」；plan ✓ [plan:218](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L218) `src/timing/index.ts`、[plan:227](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L227) Modify `scripts/rule-eval/lib/timing.mjs`、[plan:249-251](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L249-L251) Step 4b；testcase ✓ [testcase:251](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L251)「`c:18`」、[testcase:258](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L258)「`subpaths ok 18/18`」、[testcase:942](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L942) 前置对齐 Task 3 Step 4b |
| 4 | P1-12 | Task 7 Step 5 是否 `--warn-only`；Task 8 是否再接入 fail | **hit** | [plan:457-458](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L457-L458)「`check-cli-help.mjs --warn-only` … Expected: warn-only 不判红 … Task 8 完成后改为 fail」；[plan:497-499](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L497-L499)「Step 3b: 接入门禁 … 此时所有 skill-facing 命令已有 `--help`，收尾可绿」 |
| 5 | P1-16 | `file:` 接线是否移到 package.json 创建之后 | **hit**（残留 1 处见 P2-21） | [plan:122-125](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L122-L125)（Step 3 建 package.json）→ [plan:127-138](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L127-L138)（Step 3b 接线 + `npm install`）；顺序已正，但 Step 3b 的 import 断言仍早于首次 build（Step 5，[plan:144-147](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L144-L147)） |

**新问题扫描结论**：未发现新 P0 / 新 P1。新增 5 条 P2（均为文本级，见 11.3），其中 P2-21 若按字面逐步执行会让 Step 3b 的 import 断言报 `ERR_MODULE_NOT_FOUND`，修法是把该 `Run` 挪到 Step 5 之后。

## 11.3 P2 处置总表（24 条）

**上轮 20 条的处置**

| 状态 | 条目 | 说明 |
|---|---|---|
| 已修（1） | P2-19 | [plan:429](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L429) 的 Files 已补 `Create: scripts/common/tools/build-cli-inventory.mjs` |
| 部分修（1） | P2-11 | [testcase:27](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L27) 不再写死「562 行」，改为「AC 表 = spec:460-480 / F 表 = spec:434-445 / 允许清单 = spec:384-386」，实测区间成立（AC-1 在 [spec:460](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L460)、AC-21 在 [spec:480](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L480)）；但中段 TC 仍引旧行（如 [testcase:331](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L331) 引 spec:452 说 AC-3，实测 AC-3 在 462），靠同条「按原文重定位」兜底 → **接受** |
| 沿用（18） | P2-1–P2-10、P2-12–P2-18、P2-20 | 处置沿用上轮：接受 7（P2-1/3/4/5/9/17/20）、延后 5（P2-2/6/12/14/15）、建议改 6（P2-7/8/10/13/16/18）；其中 P2-13 本轮只补了 3 个 SKILL.md（[plan:523-525](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L523-L525)），仍缺 `modeling-conventions/references/modeling.md`、`agent-modeling/references/checks.md`、`agent-modeling/references/permissions.md` |

**本轮新增（5 条，均不阻塞）**

| 编号 | 位置 | 问题 | 性质 / 处置 |
|---|---|---|---|
| P2-21 | [plan:127-138](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L127-L138) | Step 3b 的 `import('retro-skills-utils')` 断言早于首次 build（Step 5），此时 `dist/index.js` 不存在，按字面执行会 `ERR_MODULE_NOT_FOUND` | **建议改**：把该 `Run` 挪到 Step 5 之后，或改断言为 `npm ls retro-skills-utils` |
| P2-22 | [plan:381](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L381) | Task 5 完成判据仍只写「`scs doctor` 对缺字段判红」，未含 Step 3b 的 `--skill` 验收 | **建议改**：完成判据补「skill 声明 `requiresScs` 低于当前版本 → exit 1」 |
| P2-23 | [plan:505-508](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L505-L508) | Task 8 Files 新增 `no-skills.test.mjs`，但 Step 4 验收只跑 `cli-help.test.mjs`，新用例未被执行 | **建议改**：Step 4 的 Run 追加 `node --test scripts/contracts/no-skills.test.mjs` |
| P2-24 | [plan:238](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L238)、[plan:256](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L256) | Task 3 Step 2 未含新增的 `test/timing.test.ts`；Step 5 的 `rg "stampStart|…" retro-skills-utils` 在 lib 工作目录下不可解析（应为 `src` 或 `../retro-skills-utils/src`） | **建议改**：命令路径改写；Testcase TC-101 的 `$U/src` 写法已正确，可作为对照 |
| P2-25 | [testcase:491](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L491) vs [plan:501-503](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L501-L503) | TC-099 前置写「S7 完成」，而 plan 把该验收放在 Task 8（S3/S4 阶段） | **建议改**：TC-099 前置改为「Task 8 完成」或 plan 把 Step 3c 移到 Task 9 之后 |

## 11.4 落点抽查（≥3，全部 hit）

| # | 锚点 | 实测 | 判定 |
|---|---|---|---|
| 1 | [spec:137](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L137)「`"./timing": { "types": "./dist/timing/index.d.ts", "import": "./dist/timing/index.js" }`」 | spec 内 exports 实为 18 条（"." + 16 子路径 + "./package.json"），与 [testcase:251](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L251) 的 `c:18` 一致 | hit |
| 2 | [spec:173](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L173)「`timing` \| `durationMsOf` / `unionMs` / `safe` \| `scripts/rule-eval/lib/timing.mjs`」 | 该源文件存在：Glob `scripts/rule-eval/lib/timing.mjs` 命中 | hit |
| 3 | [spec:172](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L172)「`diff` \| … \| `tools/docgen/builders/agents/components/compare.mjs`」 | Glob 命中该文件 | hit |
| 4 | [plan:743](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L743)「AC-1..AC-21 有证据（TC-001..TC-101）」 | testcase 实测 101 例（Grep `^#### TC-\d+` → `Found 101 total occurrences across 1 file`），编号上界为 TC-101 | hit |

## 11.5 承接矩阵（终态）

| AC | spec | testcase | plan | 判定 |
|---|---|---|---|---|
| AC-1 – AC-20 | 不变 | 不变 | Task 1–14（含 4b、13.5） | 齐 |
| AC-21 | [spec:480](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design.md#L480) | TC-099（[testcase:489](file:///d:/Seed/retro-skills/docs/superpowers/specs/2026-11-27-retro-skills-layering-design-testcase.md#L489)） | Task 8 Step 3c（[plan:501-503](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L501-L503)） | **红格转绿** |

红格：0（首轮 4 → 上轮 1 → 本轮 0）。

## 11.6 越界核对（本轮）

| 检查项 | 取数 | 结果 |
|---|---|---|
| 是否改三份产物 | 本轮只执行 Edit / Write 于本审计文件 | 未改 |
| 实现产物是否落地 | Glob `{retro-skills-utils,src,data,output,dist}/**` | `No file found` |
| git 侧 | `git status --porcelain` / `git log` | **未验证**（无命令执行工具，限度同前） |

## 11.7 最终放行结论

| 项 | 值 |
|---|---|
| P0 | **0** |
| P1 | **0** |
| P2 | **24**（已修 1 / 部分修 1 / 沿用 18 / 新增 5；其中「建议改」11 条、接受 8 条、延后 5 条） |
| 放行 | **放行**，可进入 Task 0 |

**放行附带条件（非阻塞）**：
1. 进入实现前，用户须先裁决 Task 0 的四门：Q-1、Q-2、R-1、R-2（[plan:783-788](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L783-L788)）——未裁决时 Task 0 为 blocked（[plan:58](file:///d:/Seed/retro-skills/docs/superpowers/plans/2026-11-27-retro-skills-layering.md#L58)）。
2. P2-21 / P2-22 / P2-23 / P2-24 建议在 Task 1、Task 3、Task 5、Task 8 开工时顺手修（合计 4 处文本改动），不影响放行。
3. `git status` / `git log` 两项仍未复算，建议由具备命令权限的席位在开工前补一次，确认工作区干净。
