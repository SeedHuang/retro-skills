# spec-testcase-gate 并入 designing-testcase-first（PRD）

> **状态**：已定稿
> **创建**：2026-12-08 14:40:24
> **来源**：研究稿 `docs/research/20261208134901-spec-testcase-gate-merge/index.md`；用户 2026-12-08 裁定（单行 TC 上限 `≤3`、触发面按 C 方案、`spec-testcase-gate` 并入 `designing-testcase-first`）
> **适用范围**：`d:\Seed\retro-skills` 工作区的 `skills/`、`skilldependencies/`、`docs/guide/`；不含仓外安装副本与 `D:\Seed\bak_markdown`
> **回答目标**：把 `spec-testcase-gate` 并入 `designing-testcase-first` 要做哪些改动、按什么口径、如何验收
> **不适用**：不覆盖仓外安装副本；不覆盖代码实现（归 plan）；不改写 `docs/` 历史记录；不新增第四条设计流程

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-1 | 单行 TC 上限取哪个 | 已裁（2026-12-08）：统一 `≤3`；模板与 gate 的 `10` 一并回收 | 研究稿 E-16a、E-47、E-36 |
| Q-2 | 合并后是否覆盖非三档 spec | 已裁（2026-12-08）：C 方案——任何要进 plan 的 spec（含存量修订）都走本流程；文件头标「探索稿」的 spike 免绑定、不进 plan | 研究稿 E-13、E-45、E-53 |
| Q-3 | 合并方向 | 已裁（2026-12-08）：gate 并入 designing，不反向拆新技能 | 用户原话（研究稿头部来源） |
| Q-4 | 迁入文件放哪、叫什么 | 已裁（按研究稿 B.2 第 1 项）：`skills/designing-testcase-first/references/binding-check.md`，先建后删 | 研究稿 B.2 |

一句话结论：把 gate 里经筛选的 11 条细则迁入 `designing-testcase-first`，按 `≤3` 与 C 方案收口触发面，删除 `spec-testcase-gate` 并同批更新登记面、技能指南与测试锁。

## 1 事实基线

### 1.1 技能登记与引用面

| 项 | 值 | 取数方式 |
|---|---|---|
| 技能登记 | `skills/` 注册 16 个技能，manifest 含 `spec-testcase-gate` | 命令 `node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"`，首行 `16 true` |
| designing 定位 | 已定稿 PRD 落成 testcase → spec → plan 的前置设计 | `skills/designing-testcase-first/SKILL.md:3` 原文含 `已定稿 PRD 落成「testcase → spec → plan」的前置设计` |
| gate 定位 | 写 / 改 spec、送审、进 plan 前核对六条判据；写 spec 内容走 designing | `skills/spec-testcase-gate/SKILL.md:3` 原文含 `写 spec 内容本身（走 designing-testcase-first）` |
| 两者引用关系 | designing 协作面列 gate；spec 模板把命名指向 gate 判据 1 | `skills/designing-testcase-first/SKILL.md:29` 原文含 `testcase 命名与六条绑定判据`；`skills/designing-testcase-first/assets/spec-template.md:5` 原文含 "命名按 \`spec-testcase-gate\` 判据 1" |
| 全仓命中面 | 98 个文件（不含本 PRD 与研究稿自身） | 命令 `(rg -i -c "spec-testcase-gate" -g "!node_modules" -g "!docs/research/20261208134901-*" -g "!docs/prd/20261208144024-*").Count`，输出 `98` |
| 研究稿筛选结果 | 11 条搬入、4 组重复、6 条落后不搬 | `docs/research/20261208134901-spec-testcase-gate-merge/index.md` §3.5 |

### 1.2 判据现状

| 项 | 值 | 取数方式 |
|---|---|---|
| 三档与 N | 全量 3 / 标准 2 / 轻量 1；改 manifest 命中全量② | `skills/designing-testcase-first/references/tiers.md:10` 原文含 `skilldependencies/manifest.json`；`:12` 原文含 `单文件 / 单文档 / 单技能正文` |
| 门 1 | 四个方向差集全空即过，三档共用 | `skills/designing-testcase-first/references/tiers.md:29` 原文含 `四个方向对完，差集非空即红` |
| gate 六条判据 | 文件存在 / 编写者独立 / 用例合格 / spec 外链 / 一起送审 / 覆盖闭合 | `skills/spec-testcase-gate/SKILL.md:14-23` |
| 判据 6 核对表 | 9 行 | `skills/spec-testcase-gate/references/gate.md:20-28`；命令 `(Get-Content skills/spec-testcase-gate/references/gate.md)[19..27].Count`，输出 `9` |
| 单行 TC 阈值 | designing 正文 `≤3`；designing 模板 `≤10`；gate 两处同为 `10` | `skills/designing-testcase-first/SKILL.md:56` 原文含 `单行 ≤3 条`；`skills/designing-testcase-first/assets/spec-template.md:30` 原文含 `单行挂 TC 不超过 10 条`；`skills/spec-testcase-gate/references/gate.md:14` 原文含 `单行 ≤10 条 TC` |
| 触发面 | designing 只在已定稿 PRD → 三档流程触发；gate 覆盖四类时机 | `skills/designing-testcase-first/SKILL.md:3`；`skills/spec-testcase-gate/references/gate.md:55-60` 原文含 `把 spec 送议会之前` |

### 1.3 登记面与验收锁

| 项 | 值 | 取数方式 |
|---|---|---|
| 依赖登记 | manifest 的 skills 数组 + 同名依赖件 | `skilldependencies/manifest.json:3`、`skilldependencies/spec-testcase-gate.json:3` |
| 测试锁 | 两处断言 manifest 与 `skills/` 目录集合相等 | `skilldependencies/test/validate.test.mjs:42` 原文 `assert.deepEqual([...m.skills].sort(), dirs)`；`src/docgen/builders/agents/test/dev-workflow-registry.test.ts:37` 原文 `manifest 与 skills/ 必须一一对应` |
| 仓库门 | `npm run check` 内调 `scs check skills --manifest ...` | `scripts/check-all.mjs:414` 原文 `scs check skills --root . --manifest skilldependencies/manifest.json` |
| 技能指南 | 结构图、套系表、两张依赖表、第 11 节均引用 gate | `docs/guide/skills/README.md:18`、`:64`、`:80`、`:94`、`:175` |
| 规则台账 | 承接记录指向 `skills/spec-testcase-gate/` | `docs/guide/rules/README.md:25` 原文含 `已承接（2026-11-08）` |
| 冻结件 | 夹具目录只增不改；答案键为已过期快照 | `docs/testRefFiles/README.md:15` 原文含 `只增不改`；`docs/superpowers/specs/2026-12-05-docs-placement-scs-and-testcase-first-flow-design.md:73` 原文含 `已过期快照` |

### 1.4 无命中面（查无记录）

| 项 | 结果 | 检索方式 |
|---|---|---|
| `scripts/` 是否消费 gate | 0 条 | `rg -n "spec-testcase-gate" scripts` |
| `check-plan.mjs` 是否存在 | 0 个文件 | `rg --files -g "check-plan*" -g "!node_modules"` |
| 目录形态 spec / spike 文件 | 0 个 / 0 个 | `Get-ChildItem docs/superpowers/specs -Directory` 与 `-Filter *spike*`，输出均 `0` |

### 1.5 背景与根因

- **事故根因**：gate 自带的注释写明「判据 6 防的是本仓真实事故：spec 只填 R 承接表，9 组用例约束一个字没进 spec，当时没有任何机械门能发现」（`skills/spec-testcase-gate/SKILL.md:25` 原文含 `spec 只填 R 承接表，9 组用例约束一个字没进 spec`）。
- **为什么现在做**：同一判据在两处维护且已漂移——阈值 `≤3`（`skills/designing-testcase-first/SKILL.md:56`）对 `≤10`（`skills/designing-testcase-first/assets/spec-template.md:30`）；gate 仍写「送议会」（`skills/spec-testcase-gate/references/gate.md:13` 原文含 `送议会`）而评审主线已改 `light-review-panel`（`docs/guide/skills/README.md:64` 原文含 `light-review-panel`）；designing 仍写 `check-plan.mjs` 机械兜底（`skills/designing-testcase-first/SKILL.md:62` 原文含 `check-plan.mjs`）而 tiers 已宣告其归档（`skills/designing-testcase-first/references/tiers.md:31` 原文含 `归档到仓外`）。后果：执行者按哪份不确定，改一处必然漏另一处。
- **不做会怎样**：只归档不合并会留下 4 处悬空引用（`skills/designing-testcase-first/SKILL.md:29`、`skills/designing-testcase-first/assets/spec-template.md:5`、`docs/guide/skills/README.md:175`、`docs/guide/rules/README.md:25`），且外链、三方不等、落点白名单等判据失去载体。

**上游一致性核对**：与研究稿 §1–§3.5 逐条比对，无冲突。判据 2 的口径已对齐为「只搬增量」：研究稿 §3.3 标「部分重叠」、§3.5 第 2 条注明只写三方不等；本 PRD 同口径——`tiers.md:39` 的「编写者 / 独立性声明」保留不动，`binding-check.md` 第 2 条只写「≠ spec 作者 ≠ 施工者」。研究稿结论 4（阈值 `≤3`）与结论 8（触发面 C 方案）与本 PRD Q-1 / Q-2 一致。

## 2 目标与非目标

**目标**

1. **细则有唯一载体**：研究稿 §3.5 筛出的 11 条细则写入 `skills/designing-testcase-first/references/binding-check.md`，每条可在文件内按标题检索到；验收时该文件存在且 11 条齐。
2. **判据不再分叉**：designing 内门 1 只保留一处定义；单行 TC 上限统一为 `≤3` 并随门 1 落在一处，`skills/designing-testcase-first/` 内检索 `10 条` 为 0。
3. **触发面按 C 方案收口**：designing 的 description 与正文写明「任何要进 plan 的 spec（含存量修订）都走本流程；文件头标「探索稿」的 spike 免绑定、不进 plan」。
4. **旧技能退场且登记面同步**：删除 `skills/spec-testcase-gate/` 与 `skilldependencies/spec-testcase-gate.json`，manifest 移除该条目，技能指南第 11 节删除且 12–16 节编号前移，规则台账改指 designing；`skills/` 注册数由 16 变 15。
5. **活引用清零**：`skills/`、`skilldependencies/`、`docs/guide/` 内检索 `spec-testcase-gate` 为 0 条；`docs/` 历史件与冻结件不计入。
6. **仓库门保持绿**：`npm run check` 末行 `check 全部通过`。

**非目标**

- **不覆盖仓外安装副本**（假设：仓外由 agent-assets-sync 自行同步，本仓无法也不应替它改）。
- **不写实现、不改代码**（假设：本 PRD 只定需求与验收，`skills/` 正文之外的技术设计归 spec，施工归 plan）。
- **不改写 `docs/` 历史件与冻结件**（假设：历史件是追溯记录，改动会破坏「当时写过什么」的可核性；`answers.json` 已有冻结先例）。
- **不新增第四条设计流程**（假设：小 spec 修订落轻量档即可承接，spike 探索稿不进 plan，无需绑定门）。
- **不整体搬 gate 的六条判据框架**（假设：判据 1/3/6 的重复部分 designing 已有，整段搬会造出第三份副本）。

## 3 技术方案

### 3.1 方案 A：全量合并（推荐）

做法：把研究稿 §3.5 筛出的 11 条细则迁入 `skills/designing-testcase-first/references/binding-check.md`；其中第 2 条按增量迁入（只写「≠ spec 作者 ≠ 施工者」，独立性声明仍留在 `tiers.md:39`）。designing 内门 1 去重、阈值统一 `≤3`、触发面按 C 方案收口；删除 `skills/spec-testcase-gate/` 与依赖件，同批改 manifest、技能指南、规则台账。

改动面：13 项动手改动 = 合并独有 5 项 + 归档共用 5 项 + 既有缺陷 3 项，另 3 项约束不改（研究稿 B.2 成本小结）。

取舍：判据只剩一处载体，漂移源被移除；代价是要动指南编号与登记面，且该动作本身命中全量②（N=3）。

### 3.2 方案 B：保留独立技能，只修缺陷

做法：保留 `spec-testcase-gate`，只修三处已漂移：gate 5 处「议会」改 `light-review-panel`、designing 的 `check-plan.mjs` 陈旧句、阈值 `≤3` / `≤10` 统一。

改动面：4 个文件（gate 两份、designing 两份）+ 指南依赖表；不删登记、不动编号。

取舍：改动最小，不用全量档；但门 1 仍是四份写法、判据仍分两处，下一次改判据还会漏一边——把已知漂移固化成长期成本。

### 3.3 方案 C：只搬关键 3 条，其余归档

做法：只迁命名、缺用例不得进 plan、spec 外链三条，其余随目录归档。

改动面：比 A 少 8 条细则；登记面与 A 相同（仍要删目录、改 manifest、改指南）。

取舍：登记面成本一分不少，却丢掉三方不等、落点白名单、降级、来源不豁免、留痕数字、正反例、冲突裁决、触发面——其中落点白名单、降级、来源不豁免在 designing 里没有替代载体。

**推荐**：方案 A。理由：B 省下的是归档共用 5 项 + 合并独有 5 项（合计约 10 项），代价是保留两份判据与全部漂移；C 与 A 付同样的登记面成本，却丢 8 条无替代载体的判据。A 相对 B 的增量约 10 项且触发全量②，换来判据单源与漂移源移除。

**外部设计文档指针**

| 要看什么 | 读哪一节 |
|---|---|
| 11 条搬入清单、4 组重复、6 条落后不搬的理由 | 研究稿 §3.5「搬 / 不搬筛选」 |
| 13 项动手改动、3 项约束与成本归属 | 研究稿 附录 B.2「影响面清单」 |
| 三档定级、N 与门 1 定义 | `skills/designing-testcase-first/references/tiers.md` §1、§3 |
| gate 六条判据与判据 6 的 9 行核对项 | `skills/spec-testcase-gate/references/gate.md` §六条判据、判据 6 核对项 |
| 纠偏分级与同一文件约束 | `skills/designing-testcase-first/references/spec-patch.md` §1、§2 |

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 新建 `references/binding-check.md`，按研究稿 §3.5 迁入 11 条（第 2 条只写增量；迁入文本不得含「议会」）；旧 gate 目录不动 | V-1、V-13 过 | 删除新文件即可 |
| B1 | 改 designing 正文与模板：门 1 去重、阈值改 `≤3`、指针补 S 表与 binding-check、触发面写 C 方案、修 `check-plan.mjs` 句 | V-2、V-3、V-4、V-9、V-10 过 | `git checkout -- skills/designing-testcase-first` |
| B2 | 切引用与删旧：删协作面行、模板命名改本地；删 gate 目录与依赖件、manifest 移除；技能指南 5 处同批改（结构图节点 `:18`、套系表 `:64`、两张依赖表 `:80`/`:94`、第 11 节 `:175` 删除，12–16 节编号前移）；规则台账 `:25` 改指 designing | V-5、V-6、V-8、V-11、V-12 过 | 整批 `git revert` 该次提交 |
| B3 | 全量验收与留痕：跑 V-1 至 V-13，记录结果 | 十三条 V 全过，`npm run check` 末行 `check 全部通过` | 只读，不涉及 |

顺序理由：先建新载体再删旧件，任何一步失败都能回到上一批；删旧与改登记放同一批，避免中途出现「目录没了、清单还在」的红灯窗口。

## 5 功能与验收（可机判）

### 5.1 功能映射

| # | 功能 | 验收项 | 批次 |
|---|---|---|---|
| 1 | 11 条细则迁入 `binding-check.md` | V-1 | B0 |
| 2 | 门 1 只保留一处定义 | V-2 | B1 |
| 3 | 单行 TC 上限统一 `≤3` | V-3 | B1 |
| 4 | 触发面按 C 方案写入 description 与正文 | V-4 | B1 |
| 5 | gate 退场且登记面同步（16→15） | V-5 | B2 |
| 6 | 活引用清零 | V-6 | B2 |
| 7 | 仓库门保持绿 | V-7 | B3 |
| 8 | 测试锁保持绿 | V-8 | B2 |
| 9 | 正文补 binding-check 与 S 条款表指针 | V-9 | B1 |
| 10 | 清除 `check-plan.mjs` 陈旧句 | V-10 | B1 |
| 11 | 技能指南删第 11 节后编号连续（15 节、无 16） | V-11 | B2 |
| 12 | 规则台账改指 designing | V-12 | B2 |
| 13 | 迁入文本无「议会」残留且已用 `light-review-panel` | V-13 | B0 |

### 5.2 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | `binding-check.md` 存在且 11 条齐 | `Test-Path skills/designing-testcase-first/references/binding-check.md` → `True`；`(rg -n "^## " skills/designing-testcase-first/references/binding-check.md).Count` → `11` |
| V-2 | 门 1 判据措辞收敛到一处（改前实测 3 处） | `(rg -n "差集非空即" skills/designing-testcase-first).Count` → `1` |
| V-3 | designing 内不再出现 `10 条`，且 `≤3` 已落位 | `(rg -n "10 条" skills/designing-testcase-first).Count` → `0`；`(rg -n "单行 ≤3 条" skills/designing-testcase-first).Count` → `≥1` |
| V-4 | 触发面含 C 方案的「进 plan / 探索稿」两句 | `(rg -n "进 plan" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；`(rg -n "探索稿" skills/designing-testcase-first/SKILL.md).Count` → `≥1` |
| V-5 | gate 目录、依赖件已删，manifest 为 15 且不含 gate，指南无残留 | `Test-Path skills/spec-testcase-gate` → `False`；`Test-Path skilldependencies/spec-testcase-gate.json` → `False`；`node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` → `15 false`；`(rg -n "spec-testcase-gate" docs/guide/skills/README.md).Count` → `0` |
| V-6 | 三个活目录内零引用 | `(rg -n "spec-testcase-gate" skills skilldependencies docs/guide).Count` → `0` |
| V-7 | 仓库门通过 | `npm run check` → 末行 `check 全部通过`，exit 0 |
| V-8 | manifest ↔ 目录测试锁通过 | `node --test skilldependencies/test/validate.test.mjs` → `# fail 0`，exit 0 |
| V-9 | 正文含 binding-check 与 S 条款表指针 | `(rg -n "binding-check" skills/designing-testcase-first/SKILL.md).Count` → `≥1`；`(rg -n "S 条款表" skills/designing-testcase-first/SKILL.md).Count` → `≥1` |
| V-10 | designing 内已无 `check-plan` | `(rg -n "check-plan" skills/designing-testcase-first).Count` → `0` |
| V-11 | 技能指南共 15 节且无第 16 节 | `((Get-Content docs/guide/skills/README.md) -match "^### \d+\.").Count` → `15`；`(rg -n "^### 16\." docs/guide/skills/README.md).Count` → `0` |
| V-12 | 规则台账已改指 designing | `(rg -n "designing-testcase-first" docs/guide/rules/README.md).Count` → `≥1` |
| V-13 | 迁入文本无「议会」且改用 `light-review-panel` | `(rg -n "议会" skills/designing-testcase-first).Count` → `0`；`(rg -n "light-review-panel" skills/designing-testcase-first/references/binding-check.md).Count` → `≥1` |

## 6 风险与对策

| 风险 | 触发场景 | 对策 |
|---|---|---|
| 迁移漏条或改名 | V-1 计数 ≠ 11 | B0 出口先拦；按研究稿 §3.5 的 11 条逐条勾，标题与条目一一对应 |
| 删目录与清单不同步 | V-7 或 V-8 红 | 删目录、删依赖件、改 manifest 放进同一批同一提交 |
| 阈值只改正文、漏模板 | V-3 的 `10 条` 计数 ≠ 0 | B1 出口即跑 V-3，不通过不进 B2 |
| 指南删节后编号错位 | 第 11 节删除但 12–16 未前移 | B2 后人工核对目录：`rg -n "^### [0-9]+\." docs/guide/skills/README.md` 连续无空号 |
| 探索稿被误当交付 spec | V-4 只写到「进 plan」、没写「探索稿」豁免 | description 与正文同句写明豁免，两处都查 |
| 历史件被误算成活引用 | V-6 扫描面误含 `docs/` 历史件 | V-6 只扫 `skills`、`skilldependencies`、`docs/guide` 三个活目录 |

## 7 已裁结论与遗留

**已裁（2026-12-08，用户）**

| 编号 | 结论 | 依据（用户原话 / 上游） |
|---|---|---|
| Q-1 | 单行 TC 上限统一 `≤3`，模板与 gate 的 `10` 一并回收 | 「按 3 条上限更新结论和流程图」 |
| Q-2 | 触发面按 C 方案：任何要进 plan 的 spec（含存量修订）都走本流程；标「探索稿」的 spike 免绑定、不进 plan | 「按 C 方案更新结论和流程图」 |
| Q-3 | 合并方向为 gate 并入 designing，不反向拆新技能 | 「我倾向于将 spec-testcase-gate 合并进 designing-testcase-first」 |
| Q-4 | 迁入文件为 `skills/designing-testcase-first/references/binding-check.md`，先建后删 | 「按这个方案建 PRD」；研究稿 B.2 第 1 项 |

**定稿依据**：用户 2026-12-08 指示「按方案 1 先定稿 PRD」；§0 四项均已裁，无待裁项。

**遗留待确认**

1. `binding-check.md` 内 11 条的小节标题与顺序——已在 spec §3.1 钉死「11 个 `##` + 11 个关键词」；施工者在 B0 按 spec 落标题，不得改关键词；第 2 条只写「≠ spec 作者 ≠ 施工者」增量，独立性声明仍留 `tiers.md:39`。
2. 指南 12–16 节重编号后是否还有别处按旧节号引用——施工者在 B2 时用 `rg -n "第 1[1-6] 节" docs` 查一遍。
3. 仓外安装副本（agent-assets-sync）如何跟随本次删除——用户或该仓维护者在合并后处理，本 PRD 不覆盖。
4. `answers.json` 中「16 个技能」的过期快照是否解冻——用户在下一次 rule-eval 前决定，本 PRD 按冻结件处理。

## 附录 A 预先设计的 demo 代码与模板（参考）

不适用：本需求无预先设计的 demo 代码或原型，改动全部是技能正文与登记面文本。
