# 审计：`npm run check` 的使用点、强度、频率与自适应机制

| 项 | 值 |
|---|---|
| 状态 | 已完成（三方评议收敛 + P0 处置） |
| 创建 | 2026-12-07 |
| 来源 | 全仓 `rg -n 'npm run check'`（2276 处）+ 逐处分级 + 三方评议（`senior-sdet` / `reviewer-audit` / `reviewer-actuary`） |
| 适用范围 | 仓库 `d:\Seed\retro-skills`、`master`；**活载体**（`skills/`、`docs/guide/`、`README.md`、`package.json`、`scripts/`、`src/`）与在办任务 |
| 回答目标 | ①每处 check 的命令 / 强度 / 频率是否合规；②check 颗粒度是否需要分组；③项目变大后 check 如何自适应 |
| 数字取数命令 | `rg -n 'npm run check' --glob '!node_modules' . \| Measure-Object -Line` → `2276`；`Measure-Command { npm run check }` → `74.7s`；`Measure-Command { node --test "**/*.test.mjs" "**/*.test.ts" }` → `43.4s`；`npm run typecheck` → `0.4s` |
| 查无记录 | 活载体无一处写 `check:quick`（`rg -n 'check:quick' skills docs/guide README.md` → 0 命中）；仓内无检查注册表或能力目录（`rg -n 'check-registry\|check-catalog' .` → 0 命中） |
| 不适用 | 不含 CI；不含 `4ad236d0` 之前的历史批次；`docs/handoffs/**`、旧 plans/specs、旧 gate-records 只抽样（确认为陈述性引用） |

## 1 结论先行（三方收敛后）

1. **强度口径缺失**：活载体 17 组全是全量，唯一分级写法是 `writing-prd:85` 的「按对象门跑」。
2. **频率有硬冲突**：`dev-workflow` ③ 段「施工完成 check 绿」+ 本任务 plan「每次提交前全量」→ 本 session 14 次提交跑约 16 次全量（≈20 分钟纯计算）。
3. **分组提案已撤回**：精算实测「并组只省 3–6s / 在噪声内」，审计以「无分组依据、与域门正交」反对；**共识 = 不建 G1–G6、不加 `--only`**，唯一选择器仍是「按域门」。
4. **自适应：测试已是发现式，检查器不是**。新增 `scripts/**/checks/*.mjs` 不会自动被跑（⑫ 段是硬编码列表），也不会红。三方一致：**不建注册表**（维护成本 > 收益），改为「新 checker 必须在 dev-workflow 入口登记」一条文档级判据（转新任务）。
5. **审批必须按成本分级**：L1/L2 免审（事后一行台账）；L3/L4/「全不跑」才审；「不跑」需白名单 + 空跑取证 + 双签。

## 2 活载体清单（逐处判）

| # | 位置 | 形态 | 现行强度 | 现行频率 | 判定 | 结论 |
|---|---|---|---|---|---|---|
| 1 | `skills/dev-workflow/SKILL.md:21` | ③ 段出口判据 | L4 | 每段一次 | 合理 | 保留；补「段出口 ≠ 每次提交」 |
| 2 | `skills/dev-workflow/references/stage-3-implementation.md:11,19,25,39` | 出口证据 + 签字 + 台账行 | L4 + 首尾行 | 每段 | 合理 | 保留；只贴首尾两行 |
| 3 | `skills/dev-workflow/references/stage-4-quality.md:5,41` | 前置 + 申报 | L4 | 每交付 | 合理 | 保留 |
| 4 | `skills/writing-prd/SKILL.md:81` | PRD 定稿自检 | L4 | 每 PRD | 合理（已写「草案期不跑」） | 补「草案期用 `doc:name` + L2」 |
| 5 | `skills/writing-prd/SKILL.md:85` | 他域改动 | 对象门 | 按需 | 方向正确 | 升级为 §4 的映射表 |
| 6 | `skills/rule-modeling/SKILL.md:30,43` | 过门 | L4 | 每次改规则 | 合理 | 保留 |
| 7 | `skills/agent-modeling/SKILL.md:60` | 分支合并前 | L4 | 每分支 | 合理 | 保留 |
| 8 | `skills/carrier-conventions/SKILL.md:58`；`references/skill-structure.md:14,20,28` | 技能正文改动 | L4 | 每次改技能 | **偏强** | 改 `skills/**` 用 **L3**（`check:impact`），不是 L2——L2 跳非测试段会漏 docgen 与 markdown |
| 9 | `skills/modeling-conventions/SKILL.md:23,34`；`references/modeling.md:20` | 改完必跑三件 | L4 | 每次改模型 | **全量正确** | 保留；把理由写进技能（`data/` 是全局输入，quick 自动升 L4） |
| 10 | `skills/parliament/references/submission-matrix.md:15`；`assets/submission.md:67` | 送审证据 | L4 | 每次送审 | 合理 | 保留 |
| 11 | `docs/guide/checks/README.md:19` | 文档示例 | L4 | — | 需限定 | 注明「示例；实际按 §4 映射表」 |
| 12 | `README.md:85,86` | 陈述 | — | — | 事实陈述 | 不改 |
| 13 | `scripts/check-all.mjs:1,56,821` | 执行体 + 文案 | — | — | 形态正确 | 不改 |
| 14 | `scripts/dev-workflow/lib/config.mjs:29` | `checkCommand` 配置 | L4 | 无消费方 | 仅声明，不执行 | 保留并注明 |
| 15 | `scripts/common/checks/check-observable.test.mjs:6` | 反递归禁令注释 | — | — | 正确且关键 | 升为通用禁令（§4.4 R1） |
| 16 | `docs/superpowers/plans/2026-12-07-mvp-probe-trigger.md:18` | 「每次提交前一律全量」 | L4 | 每次提交 | **过频，主浪费源** | **已修**：改为「每批出口一次；提交前仅在动 `src/` `scripts/` `data/` 时」 |
| 17 | 历史文档约 2200 处 | 陈述 / 历史证据 | 混合 | — | 不追溯 | 新写按 §4；历史不加声明（避免大改） |

## 3 问题清单（含状态）

| # | 级别 | 问题 | 状态 |
|---|---|---|---|
| P0-1 | P0 | 台账字段不足：只有「命令 / 强度 / 依据」，缺「实执行档 / 审批角色+时点 / 改动路径集 / 依据 id」 | **已修**：§4.3 给六字段最小集 |
| P0-2 | P0 | L3 遇全局输入静默升 L4，台账若只记申报档即失真 | **已修**：台账记「实际执行档」 |
| P0-3 | P0 | 「不跑」不可核：精算席无命令执行权，估值无法复算，易成橡皮章 | **已修**：白名单 + 空跑取证 + 双签（§4.3） |
| P0-4 | P0 | 无「路径 → 强度」映射，R2「就高不就低算不合格」不可判 | **已修**：§4.2 映射表（源 = `check-impact` 分类） |
| P0-5 | P0 | L2 命名误导：`check:quick` 实际是「跳非测试段」 | **已修**：改名 L2「跳非测试段」并加注 |
| P0-6 | P0 | L1 误用风险：改 `data/**` 用 `check:model` 会漏产物一致性 | **已修**：映射表明令 `data/` `output/` → L4 |
| P0-7 | P0 | 「每次提交前全量」 | **已修**：plan 第 18 行改分级 |
| P1-1 | P1 | `config.mjs` 的 `checkCommand` 无 spawn 消费方 | **已关闭**（仅声明） |
| P1-2 | P1 | 反递归禁令只写在一条测试注释里 | 转新任务（进 dev-workflow 禁令节） |
| P1-3 | P1 | 无审批痕迹 | **已修**：§4.3 六字段 |
| P1-4 | P1 | 新 checker 不会被自动纳入（⑫ 硬编码） | 转新任务（文档级登记判据） |

## 4 口径（三方共识版）

### 4.1 四级强度

| 级 | 命令 | 实际范围 | 成本 |
|---|---|---|---|
| L1 对象门 | `npm run check:<域>` | 只跑该域 checker | 估 1–5s |
| L2 跳非测试段 | `npm run check:quick` | **跳过非测试段**：改动 `.mjs` 语法 + `tsc` + 受影响测试 | 估 3–15s |
| L3 影响面全 | `npm run check:impact` | 非测试段 + 受影响测试；遇全局输入自动升 L4 | 估 15–40s |
| L4 全量 | `npm run check` | 全部 14 道门 + 1700+ 测试 | 74.7s（实测） |

### 4.2 路径 → 强度映射（源 = `check-impact.mjs` 的分类，不另写）

| 改动路径 | 默认档 | 禁止 |
|---|---|---|
| `docs/research/**`、`docs/handoffs/**`、`.session/**` | 不跑（见 §4.3 白名单） | — |
| `skills/**` 正文、`skilldependencies/**` | L3 | 不得只用 L1/L2（会漏 docgen / markdown） |
| `docs/prd/**`、`docs/guide/**`、README | L3 | 同上 |
| `src/**`、`scripts/**` | L2（快速回路）或 L3 | 交付前必须 L4 |
| `data/**`、`output/**`、`package.json`、`tsconfig*`、`scripts/check-all.mjs` | **L4** | **不得用 L1 / L2** |
| 无法归类 | L4 | — |

### 4.3 审批与台账（六字段最小集）

| 决策 | 谁批 | 台账六字段 |
|---|---|---|
| L1 / L2 | **免审**，事后记一行 | 1 命令 2 实际执行档 3 改动路径集 4 申报人 5 时点 6 依据（映射表行号） |
| L3 / L4 | 主 agent 申报 + 技术审核（`reviewer-qa` 或 `reviewer-backend`，≠ 执行者） | 同上 + 审批角色 |
| **完全不跑** | 白名单内 + 精算成本结论 + 技术审核双签 | 同上 + 精算结论 + `check:impact` 空跑输出（0.1s，证明「确实无可执行内容」） |

**「不跑」白名单**：仅 `docs/research/**`、`docs/handoffs/**`、`.session/**` 的说明性文字。白名单外一律至少 L3。

### 4.4 禁令

- R1：被 `npm run check` 覆盖的脚本或测试，**不得 spawn `npm run check` / `check-all.mjs`**（② 段 `node --test` 会自递归）。依据：`check-observable.test.mjs:6`。
- R2：强度不得「就高不就低」——全量不是安全牌，跑错档同样不合格。
- R3：台账只记申报档 = 不合格；必须记**实际执行档**（L3 自动升 L4 时按 L4 记）。

## 5 精算确认（`reviewer-actuary`）

**单批成本**

| 级 | 典型耗时 | 次数/批 | 成本/批 | 漏跑什么 |
|---|---|---|---|---|
| L1 | 估 1–5s | 3–5 | 估 5–25s | 跨域门禁、产物一致性、190 个测试文件 |
| L2 | 估 3–15s | 2–3 | 估 6–45s | 非测试段（docgen / 技能 / markdown） |
| L3 | 估 15–40s | 1–2 | 估 15–80s | 未被 import / 文本命中的测试 |
| L4 | 74.7s | 1 | 74.7s | 无 |

**总量**：现状 16 次全量 = 1195s ≈ 20 分；按「每批 L4 一次 + L3 若干」≈ 494s ≈ 8.2 分，**省约 59%**。

**分组收益（否决依据）**：并组本身不省秒；可省的只有语法段（96 个子进程，估 6–10s）与 ⑫ 段（29 次 `runCheck`，估 3–6s）。按批次算：改 `skills/**` 省估 3–6s（噪声内）、改 `docs/**` 省 63–70s（但那是 `check-impact` 既有分类的功劳）、改 `scripts/**` 省 0–5s。

**审批成本（收窄依据）**：每批 3–5 次跑 × 每次「申报+审核+台账」≥2 往返 = 6–10 次交互，估 2–10 分钟，会吃掉省下时间的 13%–67%。**结论：只批 L3 / L4 / 全不跑；L1 / L2 免审，粒度由「每次跑」改「每批一次」。**

**新增机制（否决依据）**：注册表 + 能力目录 + 反向守卫运行成本估 1–3.5s/次，但 `data/` 是全局输入——**每次改注册表都会升 L4**（74.7s），维护面（三处同改 + docgen 生成）估每 checker +5–10 分。**在秒级收益前不划算；仅当 checker > 50 且出现真实漂移才重启。**

## 6 三方评议与共识

| 议题 | `senior-sdet` | `reviewer-audit` | `reviewer-actuary` | 裁决 |
|---|---|---|---|---|
| 四级强度 | 有条件同意（需自动升级硬判据，否则 L1 漏产物一致性） | 有条件同意（L2 是否默认未定） | 同意，但只批 L3 / L4 | **采纳**：四级保留；L2 改名并注明「跳非测试段」；补 §4.2 映射表（禁 `data/` 用 L1/L2） |
| 审批矩阵 | 有条件同意（缺反证与消费点反查） | 有条件同意（需最小字段 + 白名单，否则橡皮章） | 只批 L3/L4/不跑；L1/L2 不值 | **采纳精算粒度**：L1/L2 免审；L3/L4/不跑 三签；「不跑」加空跑取证 |
| G1–G6 分组 + `--only` | 有条件同意（只作别名层） | **反对**（无依据、与域门正交） | 不省秒（3–6s，噪声内） | **撤回**，不建分组；唯一选择器 = 域门 + `check-impact` |
| checker 注册表 / 能力目录 | 未表态（属机制层） | 未表态 | 维护 > 收益，暂不建 | **不建**；改为「新 checker 须在 dev-workflow 登记」一条文档判据（转任务） |

**一致同意（4 条）**：
1. 强度按路径绑定，映射表以 `check-impact` 的分类为唯一源，不另写一份。
2. 审批按成本分级：L1/L2 免审；L3/L4/不跑 需审；不跑必须白名单 + 空跑取证 + 双签。
3. 不建分组、不加 `--only`：收益在噪声内，且与域门形成双选择器。
4. 不建注册表/目录：当前 checker 数量与漂移频率都不够本；先靠文档级登记判据。

## 7 待转新任务（本轮不做）

| # | 事项 | 为什么不做 |
|---|---|---|
| N-1 | 把 R1 反递归禁令写进 `dev-workflow` 禁令节 | 改技能正文，需单独走设计门 |
| N-2 | 「新 checker 须在 dev-workflow 登记」写成入口判据 | 属新增判据，需 spec + testcase |
| N-3 | 给 `docs/guide/checks/README.md:19` 加「示例」限定 | 纯文档，可随下批顺手做 |
| N-4 | `skills/carrier-conventions` 等 #8 处改 L3 | 改技能正文，同上 |
| N-5 | 历史 2200 处是否加「不追溯」声明 | 会动大量文件，独立评估 |

## 8 未决

- L2 是否可作为代码批次的默认档：sdet 认为需自动升级硬判据，精算认为免审可行；本轮按「L2 免审但不得用于交付前」落，若出现漏跑再收紧。
- 「消费点反查」（sdet 提的「该路径被几个门消费」）未实现：当前升级只看路径清单，不看消费面。列为观察项，不建机制。
