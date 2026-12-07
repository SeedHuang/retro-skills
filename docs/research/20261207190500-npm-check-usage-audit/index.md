# 审计：`npm run check` 的使用点、强度与频率

| 项 | 值 |
|---|---|
| 状态 | 已完成（审计 + 口径草案） |
| 创建 | 2026-12-07 |
| 来源 | 全仓 `rg -n 'npm run check'`（2276 处）+ 逐处人工分级；耗时实测 `Measure-Command` |
| 适用范围 | 仓库 `d:\Seed\retro-skills`、`master`；**活载体**（`skills/`、`docs/guide/`、`README.md`、`package.json`、`scripts/`、`src/`）与当前在办任务 |
| 回答目标 | 每处 `npm run check` 的命令形态是否正确、强度（full / quick / 对象门）是否匹配、频率是否合理 |
| 数字取数命令 | `rg -n 'npm run check' --glob '!node_modules' . \| Measure-Object -Line` → `2276`；`Measure-Command { npm run check }` → `74.7s`；`check:quick`（工作树干净）→ `0.1s` |
| 查无记录 | 活载体中**没有一处**写 `npm run check:quick`；`rg -n 'check:quick' skills docs/guide README.md` → 0 命中。该脚本只存在于 `package.json` 与 `scripts/common/tools/check-impact.mjs` |
| 不适用 | 不含 CI；不含 `4ad236d0` 之前的历史批次；不审 `docs/handoffs/**`、旧 `docs/superpowers/**`、旧 `docs/devworkflows/**`（只抽样确认为陈述性引用） |

## 1 结论先行

1. **强度口径缺失**：活载体里 20 处全是全量 `npm run check`，唯一的分级写法是 `writing-prd:85` 的「按被改对象的门跑」（`npm run check:skills` 一类），且没有覆盖「文档批次」。
2. **频率口径叠加**：`dev-workflow` ③ 段要求「施工完成、`npm run check` 绿」，本任务 plan 又要求「**每次提交前**一律全量」；两层叠加 → 本 session 14 次提交跑了约 16 次全量（≈20 分钟纯计算）。
3. **一处真实的技术约束被埋在测试注释里**：`scripts/common/checks/check-observable.test.mjs:6` 写明「**不得** spawn `npm run check` / `check-all.mjs`（常量 16，会与 ② 段 `node --test` 自递归）」。这条反递归约束应升为通用判据，而现在只有一处注释。
4. **没有任何一处要求成本核验或精算确认**：即使用者可以随手决定「跑全量」或「不跑」，无审批痕迹。

## 2 活载体清单（逐处判）

| # | 位置 | 形态 | 现行强度 | 现行频率 | 判定 | 建议 |
|---|---|---|---|---|---|---|
| 1 | `skills/dev-workflow/SKILL.md:21` | ③ 段出口判据 | 全量 | 每段一次 | 合理 | 保留；补一句「段出口 ≠ 每次提交」 |
| 2 | `skills/dev-workflow/references/stage-3-implementation.md:11,19,25,39` | 出口证据 + 签字 + 台账行 | 全量 + 首尾行留证 | 每段 | 合理（已是全量里成本最高的一档） | 保留；把「首尾行」写成固定两行，避免贴整段输出 |
| 3 | `skills/dev-workflow/references/stage-4-quality.md:5,41` | 前置条件 + 申报 | 全量 | 每交付 | 合理 | 保留 |
| 4 | `skills/writing-prd/SKILL.md:81` | PRD 定稿自检 | 全量 | 每 PRD 一次 | 合理，且已写「草案迭代期不跑」 | 保留；补「草案期用 `doc:name` + `check:quick`」 |
| 5 | `skills/writing-prd/SKILL.md:85` | 他域改动 | 对象门（如 `check:skills`） | 按需 | **方向正确但不成体系** | 升级为通用的「三级强度」表 |
| 6 | `skills/rule-modeling/SKILL.md:30,43` | 过门 | 全量 | 每次规则变更 | 合理（规则会进 `output/`） | 保留 |
| 7 | `skills/agent-modeling/SKILL.md:60` | 分支合并前 | 全量 | 每分支 | 合理 | 保留 |
| 8 | `skills/carrier-conventions/SKILL.md:58`；`references/skill-structure.md:14,20,28` | 技能正文改动 | 全量 | 每次改技能 | **过强** | 改 `skills/**` 正文用 `check:quick`（会自动跑非测试段 + 受影响测试） |
| 9 | `skills/modeling-conventions/SKILL.md:23,34`；`references/modeling.md:20` | 改完必跑三件 | 全量 | 每次改模型 | **全量是对的**（精算结论，见 §5：`data/` 是全局输入，quick 会自动升全量，`check:model` + quick 反而更贵） | 保留，但把理由写进技能，免得后人「优化」成 quick |
| 10 | `skills/parliament/references/submission-matrix.md:15`；`assets/submission.md:67` | 送审证据 | 全量 | 每次送审 | 合理 | 保留 |
| 11 | `docs/guide/checks/README.md:19` | 文档示例 | 全量 | 不适用 | 需限定 | 注明「示例；实际按三级强度口径」 |
| 12 | `README.md:85,86` | 陈述「随 check 执行」 | — | — | 事实陈述，非调用 | 不改 |
| 13 | `scripts/check-all.mjs:1,56,821` | 执行体 + 提示文案 | — | — | 命令形态正确（自身是执行体，不 spawn 自己） | 不改 |
| 14 | `scripts/dev-workflow/lib/config.mjs:29` | `checkCommand: 'npm run check'` 配置 | 全量 | 未知消费方 | **需技术审核**：消费方若真 spawn 会与 ② 段自递归 | 先查消费方，再定保留或删除 |
| 15 | `scripts/common/checks/check-observable.test.mjs:6` | 反递归禁令注释 | — | — | 正确且关键 | 升为通用判据（见 §4 R2） |
| 16 | `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md:18` | 「每批出口与**每次提交前**一律全量」 | 全量 | 每次提交（14 次） | **过频，主浪费源** | 改为「每批出口一次；提交前仅当该批动了 `src/` `scripts/` `data/`」 |
| 17 | 历史文档（handoffs / 旧 plans / 旧 specs / 旧 gate-records）约 2200 处 | 陈述、验收命令、历史证据 | 混合 | — | 不追溯 | 加一句「历史不追溯，新写按三级口径」 |

## 3 发现的问题（按严重度）

| # | 问题 | 证据 | 影响 |
|---|---|---|---|
| P0-1 | 活载体无「quick」档，改一个 md 也跑 tsc + 1700+ 测试 | 本表 #8 / #9；`rg 'check:quick' skills docs/guide` → 0 命中 | 本 session 约 20 分钟纯计算 + 等量输出 token |
| P0-2 | 「每次提交前全量」与「每批出口全量」叠加 | plan:18 + `stage-3-implementation.md:11` | 提交次数越多越亏，且无上限 |
| P1-1 | `config.mjs` 的 `checkCommand` 消费方**已查清：无 spawn 消费方**（`rg 'checkCommand' scripts/` 仅 4 行，全在 `config.mjs` 的定义 / 解析 / 默认值） | `scripts/dev-workflow/lib/config.mjs:29,58,74,91` | 不构成自递归风险；属预留配置，保留但应注明「仅声明，不执行」 |
| P1-2 | 反递归约束只写在一条测试注释里 | `check-observable.test.mjs:6` | 新写脚本的人看不到，容易踩 |
| P1-3 | 无审批痕迹：跑全量或不跑都无人签 | 全表无「审批人」字段 | 无法回答「这次为什么跑/为什么不跑」 |

## 4 口径草案（待批）

### 4.1 四级强度（经精算修正：`check:quick` 与 `check:impact` 不是一件事）

| 级 | 命令 | 实际范围 | 适用 | 成本 |
|---|---|---|---|---|
| L1 对象门 | `npm run check:<域>`（`check:skills` / `check:model` / `doc:name` 等） | 只跑该域的 checker | 单文件、单域改动，且该域有专用 checker | 估 1–5s |
| L2 快回路 | `npm run check:quick`（`check-impact --quick`） | **跳过非测试段**：只跑改动 `.mjs` 语法 + `tsc` + 受影响测试 | 改 `.ts` / `.mjs` 后想立刻看语法与受影响测试 | 估 3–15s |
| L3 影响面全 | `npm run check:impact`（不带 `--quick`） | 非测试段（docgen / 技能 / markdown 等）+ 受影响测试；遇全局输入自动升 L4 | 多域改 `skills/**` `docs/**` `skilldependencies/**` | 估 15–40s |
| L4 全量 | `npm run check` | 全部 14 道门 + 1700+ 测试 | 动到 `data/` `output/` `src/` `scripts/` `package.json` `tsconfig*`；批出口；合并 / 交付前 | 74.7s（实测） |

**关键事实**：`check-impact` 把 `data/` 与 `output/` 归为「全局输入 / 无法归类」，命中即**自动升 L4**。所以「改模型时跑 `check:model` + quick」比直接跑全量更贵（估 2s + 74.7s > 74.7s），见 §5。

### 4.2 审批与成本核验

| 决策 | 谁批 | 记录形态 |
|---|---|---|
| 用 L1 / L2 | 主 agent 申报 + **技术审核**（`reviewer-qa` 或 `reviewer-backend`，≠ 执行者）确认「改动面与门匹配」 | 台账一行：命令 / 强度 / 依据（改了哪些路径） |
| 用 L3 | 同上；且写明触发条件（动了 `src/` `scripts/` `data/` 或交付前） | 同上 |
| **不用任何 check** | **精算师 `reviewer-actuary` 确认成本收益**（省多少秒 / 风险增量） | 台账一行：不跑的理由 + 精算结论 |

### 4.3 禁令

- R1：**任何被 `npm run check` 覆盖的脚本或测试，不得 spawn `npm run check` / `check-all.mjs`**（自递归）。现只在 `check-observable.test.mjs:6` 有注释，应升为通用判据。
- R2：强度不得「就高不就低」：全量不是安全牌，跑错强度同样是不合格（浪费与漏跑都算）。

## 5 精算确认（`reviewer-actuary`）

**成本对比（单批按 3–5 次提交计）**

| 级 | 典型耗时 | 次数/批 | 成本/批 | 漏跑什么 |
|---|---|---|---|---|
| L1 对象门 | 估 1–5s | 3–5 | 估 5–25s | 跨域门禁、产物一致性、190 个测试文件全不跑 |
| L2 快回路 | 估 3–15s | 2–3 | 估 6–45s | 非测试段（docgen / 技能 / markdown） |
| L3 影响面全 | 估 15–40s | 1–2 | 估 15–80s | 未被 import / 文本命中的测试 |
| L4 全量 | 74.7s | 1 | 74.7s | 无 |

**总量**：现状 16 次全量 = 1195s ≈ 20 分；按「每批 L4 一次 + L2/L3 若干」≈ 494s ≈ 8.2 分，**省约 59%**。

**`modeling-conventions` 的取舍**：**用全量**。理由：模型在 `data/docgen/models/**`，`data/` 是全局输入（`check-impact.mjs:57`），命中即升全量；`output/**` 归 unknown 同样升全量。且 `check:model` 只验 JSON 值形态与文档节点，覆盖不到渲染产物 / 基线 / 门禁测试。

**「不跑」的可接受边界**

| 可以完全不跑 | 必须至少 L3 |
|---|---|
| 仅改 `docs/research/**`、`docs/handoffs/**`、`.session/**` 的说明性文字（`docs` 不进测试发现面，`check-impact.mjs:68`） | 改 `skills/**` 正文，或 `src/**`、`scripts/**` 任一行 |
| 工作树干净（此时 impact 无可执行内容，实测 0.1s） | 改 `data/` `output/` `package.json` `tsconfig*` `check-all.mjs` → 直接 L4 |

范围：`d:\Seed\retro-skills`@master；精算席未授权跑命令，耗时除 74.7s 外均标「估」。

## 6 未决

- 精算给出的「L2 快回路 = `check:quick`（跳过非测试段）」意味着**它不验 docgen / 技能 / markdown**；把它当默认档是否可接受，需批。
- 历史 2200 处是否要在文件头统一加「历史不追溯」声明，需另定（会动大量文件）。
- 四级强度落点：写进 `skills/dev-workflow`（主）+ `skills/carrier-conventions`（触发面），还是新建独立 rule，需裁。
- 「不跑 check 需精算确认」目前只在本文件里成立；要成为约束，得进 `dev-workflow` 的段文档并在 gate-record 加一列（命令 / 强度 / 审批人）。
