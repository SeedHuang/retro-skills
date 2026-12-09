# `npm run check` 运行账本与档位收紧（PRD）

> **状态**：已定稿
> **定稿**：2026-12-09（用户确认，designing-testcase-first 代签）
> **创建**：2026-12-09 11:54:52
> **来源**：用户 2026-12-09 原话「npm run check 要快…要好…要省…日志就是默认在 npm run check 运行的命令里面…放在 .session/log/check 中…优化也是现在就要做的」
> **适用范围**：仓库 `d:\Seed\retro-skills`、`master`（HEAD `625413bb`）下的 `scripts/check-all.mjs`、`scripts/common/tools/check-impact.mjs`、新增 `scripts/common/lib/check-run-log.mjs`、新增 `scripts/common/tools/check-runs-report.mjs`、`package.json`、`skills/reviewing-check-usage/SKILL.md`、5 处使用点载体、`docs/guide/checks/README.md`
> **回答目标**：check 的运行成本怎么零参数记录下来，档位怎么收紧才能同时满足快 / 好 / 省
> **不适用**：不改任何 checker 的判据与覆盖面；不动 `src/**`、`data/**` 的模型；不做 CI 与 git hook；不给 L1 域门逐脚本计时；不回填 `docs/superpowers/**` 历史档

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | 账本落点与开关 | 已裁：默认开，写 `.session/log/check/runs.jsonl`，不需要命令参数 | 用户 2026-12-09 原话；「异步方式写」同为用户原话，与 Q-9 分列 |
| Q-2 | 账本字段集 | 已裁：取 §3.1 的十二个字段 | 2026-12-09 用户签字（代签）；字段少了答不了「慢在哪」 |
| Q-3 | 使用点入集门槛 | 已裁：取消，执行性指令行即入集 | 2026-12-09 用户签字（代签）；不取消则不带节点词的行永远逃逸 |
| Q-4 | L4 强度 | 已裁：提交 / 批出口判 P1；送审 / 交付要「全量理由」；同 diff 最多一条 | 2026-12-09 用户签字（代签）；现行 C2a 允许「写理由就过」 |
| Q-5 | 存量 5 行处置 | 已裁：一并降 L3，每行带替代命令与出处 | 2026-12-09 用户签字（代签）；与既有 PRD 的 Q-2「存量不回填」有张力，见 §1.4 |
| Q-6 | 成本目标阈值 | 未定：L4 单次上限、每任务次数等数据 | 预演技能判「未定」，票据见 §7 |
| Q-8 | L1 域门是否入账 | 已裁：候选 A，覆盖 L1（`check:<域>` 统一走 wrapper） | 2026-12-09 用户签字（代签）；用户原话「每个等级的 check 开始都要打开始时间，结束时间」 |
| Q-9 | 结束行的写入方式 | 已裁：接受结束行同步写（用户确认不采纳「全异步」原话） | 2026-12-09 用户签字（代签）；技术理由：进程退出会丢异步写；差异约 1 ms / 次 |

一句话结论：把 check 的成本默认记进账本，同时把 5 处提交节点的全量使用点降为影响面档，并用 C2c 堵住「写理由就过」的后门。

## 1 事实基线

### 1.1 使用点现状

本节数字的取数命令，复跑时用同一批。`$EX` 是本 PRD 目录自身，一律排除，否则本 PRD 会把基线抬高。

```powershell
$EX = "docs/prd/20261209115452-check-run-ledger-and-tier-tightening/**"
# C-1 全仓行数（明细落仓外；--out 不得落在 --root 内，且不覆盖已有文件）
npx scs search "npm run check|check-all\.mjs" --root . --exclude $EX --out $env:TEMP\check-hits.ndjson
# C-2 全仓文件数（--files-only 须与 --json 同用，且与 --out 互斥）
npx scs search "npm run check|check-all\.mjs" --root . --exclude $EX --json --files-only --limit 1
# C-3 可审面总行数
npx scs search "npm run check|check-all\.mjs" --path skills docs/guide README.md --json --limit 1
# C-4 可审面分模式（子串命中，含 check:impact 前缀）
npx scs search "npm run check" --path skills docs/guide README.md --json --limit 1
npx scs search "check-all.mjs" --path skills docs/guide README.md --json --limit 1
# C-5 分目录
npx scs search "npm run check|check-all\.mjs" --include "docs/prd/**" --exclude $EX --json --limit 1
npx scs search "npm run check|check-all\.mjs" --include "docs/superpowers/**" --json --limit 1
npx scs search "npm run check|check-all\.mjs" --include "docs/devworkflows/**" --json --limit 1
# C-6 已排除目录（.session 是隐藏目录，默认不搜）
npx scs search "npm run check|check-all\.mjs" --path docs/research docs/handoffs docs/reports --json --limit 1
```

| 项 | 值 | 取数方式 |
|---|---|---|
| 全仓命中 | 3264 行 / 492 文件 | C-1 → `hits=3264`；C-2 → `files=492` |
| 可审面（skills + docs/guide + README） | 33 行 | C-3 → `total=33`；C-4 → `npm run check` 子串 29 行、`check-all.mjs` 5 行（1 行两者都有，并集 33） |
| docs/prd | 249 行 | C-5 → `total=249` |
| docs/superpowers | 1970 行 | C-5 → `total=1970` |
| docs/devworkflows | 112 行 | C-5 → `total=112` |
| 已排除目录（research / handoffs / reports） | 819 行 | C-6 → `total=819` |
| 凭证行 | 3 行 | `Get-Content docs/reports/check-keys.jsonl` 经 `Measure-Object -Line` → `3` |

可审面里 5 处「提交节点写全量」的使用点：

| 位置 | 原文 | 节点 |
|---|---|---|
| `skills/modeling-conventions/SKILL.md:26` | `6. **改完必跑三件**：生成 / 一致性检查、门禁、`npm run check`；三者 exit 0 才算完。` | 提交（改完） |
| `skills/modeling-conventions/references/modeling.md:20` | `6. **改完必跑三件**：生成 / 一致性检查、门禁、`npm run check`；三者 exit 0 才算完。核对：三条命令的输出留在本轮记录里。` | 提交（改完） |
| `skills/rule-modeling/SKILL.md:30` | `6. **过门**：正文有意变更时 `npm run rules:baseline:update` → `npm run rules:gate` → `npm run check`。` | 提交（过门） |
| `skills/rule-modeling/SKILL.md:43` | `3. `npm run check` 通过。` | 提交（做完核对） |
| `skills/carrier-conventions/references/skill-structure.md:20` | `移动 / 改名 references 后，跑 `npm run check`，末行 `check 全部通过` 且 exit 0；技能自查段须以 `0 findings` 开头。` | 提交（搬动后自检） |

### 1.2 检查成本结构

| 项 | 值 | 取数方式 |
|---|---|---|
| 四档量级 | L1 秒级 / L2 十几秒 / L3 数十秒 / L4 分钟级 | `skills/reviewing-check-usage/SKILL.md:35` 原文 `L4 `npm run check`（全量，分钟级）` |
| 测试段并发与耗时 | 默认 8；31 并发约 46 s、16 并发 56 s、8 并发 73 s；峰值内存 5.4 / 3.2 / 1.9 GB | `scripts/check-all.mjs:208` 原文 `（默认 8；实测 31 并发峰值内存 5.4 GB / 16 并发 3.2 GB / 8 并发 1.9 GB，全量约 46 s / 56 s / 73 s）` |
| 子门输出 | 每个子门只打首行 | `scripts/check-all.mjs:769` 原文 `if (lines[0]) console.log(lines[0])` |
| impact 升级条件 | src/scripts 有改动但无测试依赖 → 升级全量 | `scripts/common/tools/check-impact.mjs:171` 原文 `` runFull(`改动了 ${codeChanged.length} 个 src/scripts 文件，但没有任何测试依赖它们（疑似发现面缺口）`) `` |
| 会话目录封闭清单 | 一级只许 `README.md` / `reviews` / `rule-checks` / `tmp` / `temp` / `myconversationwithai` | `scripts/check-all.mjs:594` 原文 `const SESSION_ALLOWED = new Set(['README.md', 'reviews', 'rule-checks', 'tmp', 'temp', 'myconversationwithai'])` |

### 1.3 背景与根因

- 最早要求：把「测试绿」改成 `npm run check` 绿，理由是「本仓没有 build，这是唯一真实的验证命令」（`docs/prd/20261024073606-dev-workflow-mainline/index.md:83` 原文 `测试绿` → `npm run check` 绿（本仓没有 build，这是唯一真实的验证命令））。
- 传播链：PRD 验收栏 → spec / plan → skill 正文；`docs/prd/20261207222832-npm-check-tier-governance/index.md:54` 原文 `活载体 29 处全部停在 L4，无一写 L2/L3`。
- 后果：每次改完都跑全量，其中最贵的是测试段；成本没有记录，收紧与否只能靠感觉，也没法证明收紧后是否真的省。
- 为什么现在做：用户 2026-12-09 明确三条诉求（快 / 好 / 省），并要求优化不等数据、当轮就落。

### 1.4 上游一致性核对

| 上游 | 冲突 | 处置 |
|---|---|---|
| `docs/prd/20261207222832-npm-check-tier-governance/index.md:190` Q-2 原文 `存量 31 行（候选 29 处）不回填；首次被改动碰到时审一次` | 本 PRD 要改 5 行存量 | 落 Q-5；改的是语义（L4 降 L3）且每行带替代命令，落在 C2b 的出口里，不算「成批改写」 |
| 同文件 `:6` 原文 `` 活载体 `skills/**`、`docs/prd/**`、`docs/guide/**`、`README.md`、`skilldependencies/**`、`src/docgen/models/**`；准活载体 `docs/superpowers/**`（只审本次 diff） `` | 技能正文把 `docs/superpowers/**` 写成活载体，并漏了两个目录 | 以 PRD 为准，修正技能正文；本 PRD 不另立范围 |
| `skills/reviewing-check-usage/SKILL.md:51` 原文 `高于应有档（高配）须同段写理由，否则 P1` | 与 C2c 冲突 | C2c 只覆盖 L4 分支，其余档位仍走 C2a |
| 存量基线写死 31 行 | 实测 29 行，数字已漂移 | 技能正文不再写死数字，基线取 §取数 命令的 `total` |

## 2 目标与非目标

**目标**

1. **G-1 零参数记账**：任一档（含 L1）跑完 check，`.session/log/check/runs.jsonl` 自动多出一对 start 与 end，不靠命令行开关，不改任何既有调用方式。
2. **G-2 成本可读**：一条命令给出按档位的次数、中位、p90、输出字节、finding 命中率与最慢子门，读者据此能回答「这周检查花了多少、慢在哪」。
3. **G-3 全量收敛**：提交 / 批出口不再出现 L4 使用点；全仓 L4 只留在送审 / 交付。
4. **G-4 判据可判**：使用点入集不再要求自带节点词，缺节点与缺证据分别由 C3 / C5 判出来。

**非目标**

- 不改任何 checker 的判据与覆盖面（假设：慢在「跑了什么」，不在「判据写错」）。
- 不做 CI 与 git hook（假设：本仓是单机开发流，先靠默认账本，不引入第二条执行路径）。
- 不删任何门（数据到之前不砍门；砍门是 B4 的事，且要另立 PRD）。
- 不回填 `docs/superpowers/**` 历史档（历史设计记录不构成对执行者的指令）。

## 3 技术方案

### 3.1 方案 A：默认账本 + C2c 闸 + 5 行降档（推荐）

**账本（改动面：2 个新文件 + 3 处接线）**

新增 `scripts/common/lib/check-run-log.mjs`，被 `check-all.mjs` 与 `check-impact.mjs` 在入口处调用；落点 `.session/log/check/runs.jsonl`，一次运行写三类行：

| 字段 | 行 | 为什么要有 |
|---|---|---|
| `kind` | 全部 | `start` / `gate` / `end`；有 start 无 end 即被中断或崩溃 |
| `tier` / `cmd` | start / end | 回答「哪一档在吃时间」 |
| `at` / `atMs` / `durMs` | start / end / gate | 开始时间、结束时间、耗时 |
| `exit` | end / gate | 失败率与反复红同一条的线索 |
| `outBytes` / `errBytes` | end / gate | token 成本最接近的物理量 |
| `findings` | end | 本轮命中条数，回答「检查有没有用」 |
| `branch` / `pid` / `parent` | start | 分支对应任务；`parent=impact` 标出这次全量是升级来的 |
| `changed` / `affected` / `tests` | end（仅 impact） | 影响面多大时最贵 |
| `gate` | gate | 单门耗时，指出慢在测试段还是某个 checker |

写入策略：start 行与 gate 行用 `fs.write` 异步追加；end 行在 `process.on('exit')` 里同步写一行。原因是进程退出时异步写会被丢掉，而 end 行正是结束时间的唯一载体；它只写一次，一行 JSON。此处的同步只针对 end 行，属本期做法（Q-9），不是用户裁定。

开关：`CHECK_RUN_LOG=0` 关闭；`CHECK_RUN_LOG_FILE` 改路径。默认不设任何环境变量。

**报告（改动面：1 个新文件 + 1 个 npm script）**

新增 `scripts/common/tools/check-runs-report.mjs`，读同一份 jsonl，按 `id` 配对 start 与 end，输出按档位的次数 / 中位 / p90 / 最大 / 合计、输出字节、finding 命中率、最慢子门 Top N；支持 `--since` 取窗、`--json` 给机器读。

**档位收紧（改动面：1 个技能正文 + 5 个载体 + 1 篇指南）**

- 新增 C2c 全量闸：L4 只在送审 / 交付允许；提交 / 批出口出现 L4 判 P1；送审 / 交付的 L4 行须带「全量理由：可核事实」；同一 diff 内 L4 最多一条。
- 使用点定义去掉「须带节点词与证据形态」，改为「执行性指令行即入集」，并给一张封闭豁免清单（描述句、等价说明、定义行、记录行、本技能自指）。
- 技能范围按已定稿 PRD 对齐，基线不写死数字。
- 新增「取数」节，用 `scs search` 取清单、数行、落盘、分页。
- 5 处提交节点改 `npm run check:impact` 并补节点词与出处；2 处交付节点保留 L4，证据从「全绿」改成「末行 + exit 0」。

**取舍**：一次改动同时给出「账本」与「收敛」，账本证明收敛有效，收敛立刻省时间。代价是新增 3 个文件（账本 / 报告 / L1 wrapper）、改 13 个文件（含 Q-8 选 A 后同步的两处测试），比只加账本重。

### 3.2 方案 B：只加账本，不动档位

**做法**：只落 §3.1 的账本与报告，技能正文与 5 处使用点一字不改。
**改动面**：2 个新文件 + 3 处接线 + `package.json`。
**取舍**：风险最低，但接下来几天仍然按现行正文跑全量，与用户「优化现在就要做」相冲突；且账本只能事后证明贵，不能当轮省钱。

### 3.3 方案 C：只降档位，不记账

**做法**：只改技能正文与 5 处使用点，不加任何日志。
**改动面**：1 个技能正文 + 5 个载体 + 指南 1 处。
**取舍**：当轮就快，但没有回归信号：降到 L3 后是否漏掉问题、省了多少，全靠感觉；下一次评审还会因为「没有数据」被问住。

**推荐**：方案 A。B 解决不了当轮痛点，C 没有回归信号，A 用一份账本把「快」和「好」绑在同一份数据上。

**外部设计文档指针**

| 要看什么 | 读哪一节 |
|---|---|
| 四档定义与成本量级 | `skills/reviewing-check-usage/SKILL.md` §档位 |
| 节点四者与档位区间 | 同上 §C3 节点 |
| 现行高配理由口子 | 同上 §C2a 档位合理 |
| 路径映射与升级全量的判据 | `scripts/common/tools/check-impact.mjs` 的 `classify()` 与其文件头「判据」四条 |
| 会话目录封闭清单 | `scripts/check-all.mjs` ⑤ 段 `SESSION_ALLOWED` |

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 口径冻结：本 PRD 过评审，Q-2 至 Q-5、Q-8、Q-9 由用户裁定 | PRD 状态转「已定稿」，六项有裁定记录 | 回退本次 PRD 提交 |
| B1 | 账本落地：新增三个文件（账本 / 报告 / L1 wrapper），接线 `check-all.mjs`（入口计时、测试段计时、`runCheck` 计时、`SESSION_ALLOWED` 加 `log`）、`check-impact.mjs`（入口计时、影响面字段、升级时给子进程打标记）、12 个 L1 入口改走 wrapper，`package.json` 加 `check:runs` | `npm run check:impact` 后 `.session/log/check/runs.jsonl` 出现 start / end / gate 三类行；`npm run check:runs` 首行含 `check-runs`（有样本为「报告」，无样本为「无记录」） | 删三个新文件、还原接线、`package.json` 与两处测试 |
| B2 | 档位收紧：C2c 与取数节进技能正文，5 处降 L3，2 处补证据，指南新增提交节点示例（原全量示例不动） | 5 处原文含 `npm run check:impact` 与「提交节点」；技能自查 0 findings | 还原 8 个文件；凭证行按 C9 标记失效 |
| B3 | 数据回收：一个完整开发周期后汇总 | 报告有 `byTier`、`findings`、`slowGates` 三段，样本不少于二十次顶层运行 | 不适用（只读报告） |
| B4 | 按数据决定下一刀（砍冗余门 / 提测试并发 / 改 L3 判据） | 另立 PRD，本 PRD 只登记结论 | 不适用 |

**顺序理由**：先记账（B1）才有 B3 的数据；先收紧（B2）才有当轮的快；B4 必须等 B3，否则砍门没有依据。

## 5 功能与验收（可机判）

### 5.1 功能映射

| # | 功能 | 验收项 | 批次 |
|---|---|---|---|
| 1 | 三档 check 默认写账本 | V-1、V-2 | B1 |
| 2 | 汇总报告可读 | V-3、V-4 | B1 |
| 3 | impact 记录影响面 | V-5 | B1 |
| 4 | 会话目录放行账本目录 | V-2 | B1 |
| 5 | C2c 全量闸进技能 | V-6 | B2 |
| 6 | 取数命令进技能 | V-7 | B2 |
| 7 | 5 处提交节点降 L3 | V-8、V-9 | B2 |
| 8 | 技能形态不破 | V-10 | B2 |
| 9 | L1 域门入账 | V-11 | B1 |

### 5.2 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | 不设任何环境变量时账本自动写 | `npm run check:impact` 后 `Test-Path .session/log/check/runs.jsonl` → `True` |
| V-2 | L4、L3、gate 各有记录，且 ⑤ 段不因新目录判红 | 前置：先 `npm run check`（产 L4），再造一处 `src/` 改动跑 `npm run check:impact`（产 L3 与 gate）；随后 `Select-String -Path .session/log/check/runs.jsonl -Pattern '"tier":"L4"','"tier":"L3"','"kind":"gate"'` 各 ≥1 行；同次终端输出不含 `[session]` |
| V-3 | 报告可读 | `npm run check:runs` 首行含 `check-runs`（有样本时为「报告」，无样本时为「无记录」），exit 0 |
| V-4 | 子门耗时可见 | `npm run check:runs -- --json` 的 `slowGates` 含 `gate` 为 `tests` 且 `medMs` > 0 的行 |
| V-5 | impact 影响面入账 | 前置：跑一次带 `src/` 或 `scripts/` 改动的 `check:impact`；同一 `id` 的 end 行同时含 `"changed"` 与 `"affected"` |
| V-6 | C2c 在位 | `npx scs search "C2c 全量闸" --path skills/reviewing-check-usage/SKILL.md --json --limit 5` → `total=1` |
| V-7 | 取数命令在位 | `npx scs search "scs search" --path skills/reviewing-check-usage/SKILL.md --json --limit 20` → `total` ≥2 |
| V-8 | 5 处降为 L3 | `npx scs search "npm run check:impact" --path skills/modeling-conventions skills/rule-modeling skills/carrier-conventions --json --limit 50` → `total` ≥5 |
| V-9 | 交付节点仍为 L4 且证据可判 | `npx scs search "npm run check" --path skills/agent-modeling --json --limit 20` → 命中行同时含「交付节点」与 `exit 0` 或「末行」 |
| V-10 | 技能形态不破 | `npx scs check skills --root . --manifest skilldependencies/manifest.json --json` → `"findings": []` |
| V-11 | L1 域门入账 | `npm run check:skills` 后 `Select-String -Path .session/log/check/runs.jsonl -Pattern '"tier":"L1"'` → ≥1 行 |

## 6 风险与对策

| 风险 | 触发场景（可观察） | 对策 |
|---|---|---|
| 新日志目录让 ⑤ 段判红 | 账本首次落盘后，`npm run check` 出现 `[session] .session/log/ 不在封闭清单里` | 已在 B1 同步 `SESSION_ALLOWED` 加 `log`；V-2 兜底 |
| 账本无限增长 | `runs.jsonl` 行数随开发线性增长 | 一行一次、单行几百字节；报告按 `--since` 取窗；整个目录可删，删了不影响任何判定 |
| end 行同步写拖慢 | 单次运行比改动前慢 5 ms 以上 | 一行 JSON 约 1 ms；若实测超过 5 ms，改为退出前异步写并在 exit 兜底重试 |
| 升级全量被算两次 | 一次 impact 出现两行 end | 用 `tier` 与 `parent` 区分顶层与子运行；报告按档位分列，不把子运行计入顶层墙钟 |
| 降档后漏测 | 提交节点只跑 L3，某测试未被影响面覆盖 | 交付节点仍强制 L4；impact 对「src/scripts 改动无测试依赖」保留升级全量的规则 |
| 样本不足就下结论 | 账本只有几次运行就被拿来证明「快了多少」 | 预演四态记「未定」，票据见 §7；样本下限写进 B3 出口 |
| 凭证与载体行号漂移 | 改完 5 行后，`docs/reports/check-keys.jsonl` 里的行号对不上 | 按 C9 重新审核并追加新行，旧键保留不删；行号只作展示，不参与放行 |

## 7 已裁结论与遗留

**已裁（2026-12-09，用户）**

| 编号 | 结论 |
|---|---|
| Q-1 | 日志默认开，不需要命令参数；落 `.session/log/check`；用异步方式写 |
| Q-2 | 账本字段取 §3.1 的十二个 |
| Q-3 | 使用点入集门槛取消，执行性指令行即入集 |
| Q-4 | L4 在提交 / 批出口判 P1；送审 / 交付要「全量理由」；同 diff 最多一条 |
| Q-5 | 存量 5 行一并降 L3，每行带替代命令与出处 |
| Q-7 | 优化不等数据，当轮就做；日志与收紧同一批落 |
| Q-8 | L1 域门入账，`check:<域>` 统一走 wrapper |
| Q-9 | 接受结束行同步写（不采纳「全异步」原话，理由见 §3.1） |

**遗留待确认**

1. Q-6 成本阈值（L4 单次上限、每任务 L4 次数）：由 B3 的数据给出，用户确认后才能写进技能正文。

**判定状态：未定。** 判定人 = 用户或审计，判据表版本 = `probing-with-mvp v2`。

待验：check 的时间占比是否构成本仓开发的主要成本（缺：一个完整开发周期的 L4 与 L3 次数与耗时；若为假：档位收紧降为可选，先删冗余门；B3 前补）。

## 附录 A 预先设计的 demo 代码与模板（参考）

参考件：[demo-code.md](demo-code.md)。

- 代码清单：`scripts/common/lib/check-run-log.mjs`（账本写方）、`scripts/common/tools/check-runs-report.mjs`（汇总报告）。
- 使用：仅作参考，未落盘；B1 批次再实现。
