# gate-record：mvp-probe-trigger（预演技能落地 + testcase 覆盖机制）

> 实例路径：`docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`
> plan = `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md`（T0～T10）
> spec = `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design.md`（第 5 版）
> testcase = `docs/superpowers/specs/2026-12-07-mvp-probe-trigger-design-testcase.md`（74 条）
> PRD = `docs/prd/20261207132048-mvp-probe-trigger/index.md`
> 状态：T0 建账；① 行已落；T0b 待送审。

## 0 开工基线（T0，2026-12-07）

| 项 | 值 |
|---|---|
| HEAD | `2f8bcf070f0e854fff0c7410df8420dc5cea2782` |
| 工作树 | `git status --porcelain` 仅 `?? docs/handoffs/2026-12-07-mvp-probe-trigger-exec.md`（交接词，T0 前既有） |
| `npm run check` | `# tests 1721` / `# pass 1719` / `# fail 0` / `# skipped 2`；末行 `check 全部通过`（2026-12-07 实跑） |
| `npm run doc:name` | 末行 `命名检查通过（docs）` |
| `check-current-plans.mjs` | 首行 `current-plans: 11 份（进行中 4 / 已完成 7 / 受阻 0）/ checks 5 / fail 0 => ok` |
| `check-plan.mjs map` | `missing 0 dangling 0（cases 74 / mapped 74）` |
| 登记笔 | 本文件首次提交（`git log --diff-filter=A --format=%H -- docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`） |
| `$base` | 同上（登记笔；后续实现 diff 与 G-5 均以此为基） |

## 1 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | PRD 已定稿：Q-1…Q-10 全裁、待裁 0；§5.1 六条功能各有 V 编号验收项；附录 B 两处事实纠错已追认 | `docs/prd/20261207132048-mvp-probe-trigger/index.md:313` 原文 `**待裁：无**——Q-1…Q-10 全部已裁，可进入 S0。`；追认见 `:321` | 产品经理（主 agent 代拟） | 用户 | 过（PRD 定稿，议会 #1 已通过） |

## 2 偏差与口径（不得静默改）

| # | 项 | 处置与依据 |
|---|---|---|
| 1 | PRD 附录 B 的 R-1 / R-2 追认 | 用户 2026-12-07 追认；仅改 `docs/prd/20261207132048-mvp-probe-trigger/index.md:321` 的授权口径（`待追认` → `已追认 2026-12-07（用户）`，追认时点 = 2026-12-07），正文与结论未动。复跑证据：`rg -n "probing|预演|成立条件" skills/rule-eval/SKILL.md` → `:53` / `:69` / `:183`；`(Get-ChildItem tmp/mvp -File).Count` → `11` |
| 2 | T0 只建账，不动 `current.json` | plan T0 Step 1：条目已在且字段齐（`id` / `title` / `status=进行中` / `plan` / `prd` / `spec` / `testcase`），不重复追加；故 T0 登记笔只含本文件 |
| 3 | `$base` 用命令锚而非写死 SHA | 登记笔 SHA 无法在同笔内自指；取值命令见 §0「登记笔」行。T2 Step 0 另把 `S1 起点 sha` 写成实测 SHA（G-5 用） |
