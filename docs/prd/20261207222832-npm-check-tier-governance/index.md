# `npm run check` 档位与管制（PRD）

> **状态**：已定稿
> **创建**：2026-12-07 22:28:32
> **来源**：设计稿 `docs/research/20261207214610-npm-check-tier-governance/index.md`（2026-12-07 四方评议 5 轮收敛）
> **适用范围**：仓库 `d:\Seed\retro-skills`、`master`；活载体 `skills/**`、`docs/prd/**`、`docs/guide/**`、`README.md`、`skilldependencies/**`、`src/docgen/models/**`；准活载体 `docs/superpowers/**`（只审本次 diff）
> **回答目标**：check 的档位怎么定、管制点放在哪、审查载体 `reviewing-check-usage` 怎么设计
> **不适用**：不实现检查器（`check-all.mjs` / `check-impact.mjs`）；不含 CI；不含 `4ad236d0` 之前的历史批次；不改历史审计稿
> **2026-12-08 补记**：`dev-workflow` 已归档到仓外；G-3 / Q-5 的第四挂点（交付 / 提交）改由 `skills/light-review-panel/SKILL.md` 的「账本」节承接。

---

## 0 结论摘要（已裁 / 待裁）

| 编号 | 议题 | 裁定 | 前置 / 备注 |
|---|---|---|---|
| Q-0 | 待裁项 | 无（Q-1…Q-5 已裁） | 见 §7 已裁表 |

一句话结论：check 定档在 spec，四个开发阶段挂点，审查用「键 + 凭证」做跨阶段免重审；Q-1…Q-5 已于 2026-12-07 裁定。

## 1 事实基线

### 1.1 活载体使用点现状

| 项 | 值 | 取数方式 |
|---|---|---|
| 活载体命中行 | 31 行 / 18 个文件，出现 32 次（2026-12-07 快照；`dev-workflow` 归档后需重跑） | `rg -n 'npm run check' skills docs/guide README.md` → `lines=31`、`files=18`；`rg -o` 计出现 32 次 |
| 候选使用点 | 29 行（README 2 行为陈述句，不计） | 同上；`README.md:85` 原文 `随 \`npm run check\` 执行` |
| 写 `check:quick` 的 | 0 | `rg -n 'check:quick' skills docs/guide README.md` → 0 行 |
| 写 `check:impact` 的 | 0 | `rg -n 'check:impact' skills docs/guide README.md` → 0 行 |
| `dev-workflow` 反递归禁令 | 不适用（技能已归档） | `Test-Path skills/dev-workflow` → `False`（2026-12-08） |

### 1.2 命令与档位

| 项 | 值 | 取数方式 |
|---|---|---|
| 三条通用命令 | `check` / `check:impact` / `check:quick` | `package.json:6-8` 原文 `"check": "node scripts/check-all.mjs"` 等 |
| L1 域门示例 | `check:skills` / `check:model` / `check:observable` / `gate:record` | `package.json:21`、`:20`、`:28`、`:26` |
| 升 L4 触发 | `src`/`scripts` 改动且无测试依赖 | `check-impact.mjs:171-172` 原文 `runFull(\`改动了 ${codeChanged.length} 个 src/scripts 文件，但没有任何测试依赖它们（疑似发现面缺口）\`)` |

### 1.3 机制现状

| 项 | 值 | 取数方式 |
|---|---|---|
| 自递归禁令 | 已存在于测试注释 | `check-observable.test.mjs:6` 原文 `不得 spawn \`npm run check\` / \`check-all.mjs\`` |
| spec 模板 §4 | 散文占位，无表 | `spec-template.md:52-54` 原文 `<每条可观察：命令 + 退出码 + 关键输出，或人工判（谁看、看什么）>` |
| spec 模板「档位」 | 是设计档位，不是 check 档位 | `spec-template.md:3` 原文 `> **档位**：<全量 / 标准 / 轻量>` |
| `carrier-conventions` | 验证节仍写 L4 | `skills/carrier-conventions/SKILL.md:58` 原文 `3. \`npm run check\` → 末行 \`check 全部通过\`` |
| `light-review-panel` 账本节 | 出口记录改由账本承接（原 `dev-workflow` ③ 段已随技能归档） | `skills/light-review-panel/SKILL.md:56` 原文 `## 账本` |

### 1.4 背景与根因

- 最早要求：PRD 把「测试绿」改成 `npm run check` 绿，理由是「本仓没有 build，这是唯一真实的验证命令」（`docs/prd/20261024073606-dev-workflow-mainline/index.md:83` 原文 `测试绿` → `npm run check` 绿（本仓没有 build，这是唯一真实的验证命令））。
- 传播链：PRD 验收栏 → spec / plan → skill 正文；活载体 29 处全部停在 L4，无一写 L2/L3（§1.1）。
- 后果：同一批改动重复跑全量；无档位、无出处、无节点，审查无从下手。
- 为什么现在做：用户要求把定档前移到 spec，并让同一条使用点跨阶段只审一次（设计稿 §7.7）。

**上游一致性核对**：设计稿 §8 的 U-1～U-5 原为「待裁」；本 PRD 经用户 2026-12-07 逐条裁定为 Q-1～Q-5（裁定记录：本文件 §7）。Q-2～Q-4 与设计稿正文一致；Q-1 是对设计稿 C1 的 PRD 分支加适用面限定（原文无条件 0 行 → 现为「执行性指令行 0 行」），属口径收窄，已在 §7 Q-1 写明；Q-5 与设计稿 §7.6 的四处落点一致，行号为本轮实核。

## 2 目标与非目标

**目标**

1. **G-1 使用点可判**：活载体里每条使用点都能被 C1–C9 判死；凡本次新增或改动的使用点，必须写上节点与出处，命令档落在映射区间内。
2. **G-2 spec 有表**：`designing-testcase-first` 的 spec 模板出现「check 使用点表」（命令 / 节点 / 出处 + 应有档只读列），新 spec 缺表即不合格。
3. **G-3 四个挂点落文**：`writing-prd/SKILL.md` 的「验证」节（L69）、`designing-testcase-first/SKILL.md` 的「验证」节（L42）+ `references/tiers.md` 的「§4 每份产物的必备项与合格判据」（L35）、`carrier-conventions/SKILL.md` 的「验证（写完自查）」节（L54）、`skills/light-review-panel/SKILL.md` 的「账本」节（替代已归档的 `dev-workflow`）各出现一条可检索的触发指令。
4. **G-4 审查可跑**：`reviewing-check-usage` 能按 commit / 区间 / 文件或目录 / 全仓四类输入产出「使用点 / 审核 P0 a / P1 b / P2 c / 核对不一致 k / 放行」汇总行与问题卡；同一键在 spec 与 skill 两处命中凭证时记「沿用」。
5. **G-5 存量不动**：不批量回填；全仓使用点行数除本次新增外不减少、不被成批改写。

**非目标**

- **不改检查器实现**：不改 `check-all.mjs`、`check-impact.mjs` 与四档命令本身。假设：现有 L1–L4 已够用，问题在写法与管制，不在执行。
- **不建分组、不加 `--only`**：假设域门 + 路径映射已是足够的选择器，分组收益在噪声内。
- **不建全局使用点登记表**：只建追加式凭证 `docs/reports/check-keys.jsonl`。假设内容键 + 凭证足以判「是否已审」。
- **不改 `TRAE-code-review`**：它是 TRAE 内置技能，不在本仓 `skills/`，本仓无权改其流程。
- **不批量回填存量 31 行**：只在被本次 diff 碰到时审一次。
- **不修审查技能的 P1/P2**：按用户裁定，本期只修 P0；P1/P2 清单留在设计稿各轮问题卡。
- **不做 CI 与 git hook**：本期只落文档与技能，运行时机由人 / agent 按挂点执行。
- **不改历史审计稿**：`docs/research/20261207190500-npm-check-usage-audit/index.md` 一字不动。

## 3 技术方案

### 3.1 方案 A：spec 定档 + 四挂点 + 键凭证审查（设计稿现行方案）

**做法**：

1. spec 模板加「check 使用点表」（命令 / 节点 / 出处 + 应有档只读列），设计档位改名「设计档」避撞词；
2. 四个挂点各加一条触发指令（Q-5 的四处）；
3. 新建审查技能 `reviewing-check-usage`：四类输入、C1–C9、键 + 凭证、分段与放行。

**改动面**：4 个技能正文 / 模板（`writing-prd`、`designing-testcase-first`、`carrier-conventions`、`light-review-panel`）+ 1 个新技能目录 + `skilldependencies` 两处 + 指南一节。

**取舍**：覆盖 PRD → spec → skill → 交付全链；成本集中在文本；不改检查器、不动数据目录。

### 3.2 方案 B：只在 `light-review-panel` 交付段单点审查

**做法**：不改模板与三个上游技能，只在 `skills/light-review-panel/SKILL.md` 的「账本」节加一次 `reviewing-check-usage` 审查。

**改动面**：1 个文件。

**取舍**：成本最低，但审在交付、滞后；spec 与 skill 的上游无约束，问题要到交付才发现。用户在 2026-12-07 已明确否掉滞后监测点。

### 3.3 方案 C：全局使用点登记表 + 双向扫描

**做法**：建 `data/check-usages.json`（file + lineHash + 档位 + 四方签名）与扫描器 `check-skill-check-usages.mjs`，双向集合比对；接 `npm run check`。

**改动面**：登记表 + 扫描器 + 测试 + 27–29 条存量录入。

**取舍**：机械保证最强；但 `data/**` 是全局输入，每次改登记表都升 L4，且存量录入成本高。设计稿精算结论为「不建」。

**推荐**：**方案 A**。B 滞后、C 成本与 `data/**` 冲突；A 覆盖全链，且已过四方评议 5 轮（P0 全闭合）。

**外部设计文档指针**（凡本 PRD 不复制流程 / 算法时必填；只贴文件不合格）

| 要看什么 | 读哪一节 |
|---|---|
| 四档定义与成本 | `docs/research/20261207214610-npm-check-tier-governance/index.md` §2 |
| 路径 → 档映射、新增 checker 升 L4 | 同上 §3 |
| 节点四者与首跑例外 | 同上 §4 |
| 审查载体边界、输入、使用点 | 同上 §7.1–§7.3 |
| C1–C9 判据 | 同上 §7.4 |
| 汇总行、问题卡、修改意见模板 | 同上 §7.5 |
| 四个触发挂点 | 同上 §7.6 |
| 键、凭证、分段、成本与回本 | 同上 §7.7 |
| 未做项台账 | 同上 §9 |

## 4 落地顺序

| 批次 | 内容 | 出口判据 | 回滚 |
|---|---|---|---|
| B0 | 口径冻结：本 PRD 定稿（用户签字），设计稿 §2–§7.7 作为唯一依据 | PRD 状态转「已定稿」且 Q-1…Q-5 已裁 | 回退 PRD 提交 |
| B1 | spec 模板与 tiers：`spec-template.md` 加 check 使用点表（三列 + 应有档只读）、设计档位改称「设计档」；`references/tiers.md` §4 必备项加一条；`designing-testcase-first/SKILL.md` 的「验证」节（L42）加一句 | 模板含表头；`npm run check:impact` exit 0；样例 spec 由主 agent 申报、审计按 C1/C2a/C3/C5 逐项核（样例路径写进 gate-record） | 还原 `spec-template.md`、`tiers.md`、`SKILL.md` |
| B2 | 三个挂点落文：`writing-prd` 验证节、`carrier-conventions` 验证节、`skills/light-review-panel/SKILL.md` 的「账本」节旁 | 三处各 1 条可检索指令（`rg` 命中），`npm run check:impact` exit 0 | 还原三个文件 |
| B3 | 审查技能落地：新建 `skills/reviewing-check-usage/` + `skilldependencies/manifest.json` 与同名清单 + 指南一节 | `scs check skills` 0 findings；`npm run check:impact` exit 0；同键样例跑出「沿用」；C4/C8 反证各 1 条判红（`check:nonexist` / 测试内 spawn，跑完还原） | 删技能目录、从 `manifest.skills` 注销、还原同名清单与指南 |
| B4 | 首批实测：选一个真实任务，spec 出表 → skill 落文 → 交付审查全链跑一次，记录 `n_dup` / `k` / 凭证行数 | 全链 0 P0；凭证至少 1 行（写入 `docs/reports/check-keys.jsonl`）；`n_dup` 或 `k` 有观测值 | `git revert` 本次追加凭证的提交；实测临时产物不入库；失败回退 B3 |
| B5 | 转 rule 评估（Q-4 遗留） | 用户裁定「转 / 不转」 | 不适用 |

**顺序理由**：B1 先改模板，因为 spec 是 skill 的上游；B2 再落挂点，让规则有执行位置；B3 才建审查工具，工具依赖前两步的定义；B4 用真实任务验证，避免只跑样例。

## 5 功能与验收（可机判）

### 5.1 功能映射

| # | 功能 | 验收项 | 批次 |
|---|---|---|---|
| 1 | spec 模板出现 check 使用点表（三列 + 应有档只读） | V-1 | B1 |
| 2 | 四个挂点各有一条可检索的触发指令 | V-2 | B1、B2 |
| 3 | 审查技能形态合格（manifest / 目录 / 依赖声明） | V-3 | B3 |
| 4 | 审查输出含汇总行与 6 列问题卡 | V-4 | B3 |
| 5 | 同键在 spec 与 skill 两处命中凭证时记「沿用」 | V-5 | B3 |
| 6 | 存量使用点不被批量改写 | V-6 | B4 |
| 7 | 档位判定样例：交付 + L3 判红，提交 + L3 判绿 | V-7 | B3 |
| 8 | 新增/改动的使用点带节点与出处（类别在枚举内） | V-8 | B2、B3 |
| 9 | C4 / C8 两条 P0 判据有反证夹具 | V-9 | B3 |

### 5.2 验收判据

| 编号 | 判据 | 机判方式 |
|---|---|---|
| V-1 | spec 模板含 check 使用点表 | `rg -n 'check 使用点表' skills/designing-testcase-first/assets/spec-template.md` → ≥1 行；`rg -n '命令 / 节点 / 出处' skills/designing-testcase-first/assets/spec-template.md` → ≥1 行；exit 0 |
| V-2 | 四个挂点各 ≥1 条带节点词的指令 | 对四个文件各跑 `rg -n 'reviewing-check-usage' <file>`，命中行号须落在目标节区间（`writing-prd/SKILL.md` 的 `## 验证` L69 起、`designing-testcase-first/SKILL.md` 的 `## 验证` L42 起、`carrier-conventions/SKILL.md` 的 `## 验证（写完自查）` L54 起、`stage-3-implementation.md` L11 起），且命中行含节点词（提交 / 送审 / 交付）；`designing-testcase-first` 只断言「check 使用点表」在验证节被要求存在 |
| V-3 | 审查技能形态合格、判据齐 | `scs check skills --root . --manifest skilldependencies/manifest.json --json` → `"findings": []`；`rg -o 'C[1-9]' skills/reviewing-check-usage/SKILL.md | Sort-Object -Unique` → 恰 9 项且含 C4、C8 |
| V-4 | 审查输出格式 | 人工判：审计看一次真实审查输出；汇总行须匹配 `^check-usage 审查：范围 .+；使用点 \d+；审核 (P0 )?\d+ / (P1 )?\d+ / (P2 )?\d+；核对不一致 \d+；放行 (是|否)$`（零条按设计稿 §7.5 的 `0 / 0 / 0`、有责按带标签，两种形态都算合规）；问题卡表头须为 6 列（严重度 / 位置 / 原文 / 判据 / 问题 / 修改意见） |
| V-5 | 同键沿用凭证 | 人工判：审计看构造样例（spec 行与 skill 行同键）的审查输出出现「沿用」，且 `docs/reports/check-keys.jsonl` 至少 1 行 `status=pass` |
| V-6 | 存量不被批量改写 | `rg -n 'npm run check' skills docs/guide README.md` → 行数 ≥ 31；`git diff --stat <B1 起点>..<B4>` 对既有 29 处无成批改写（审计看 diff） |
| V-7 | 档位判定样例 | 人工判：审计看两条夹具——`skills/**` + 交付节点 + `check:impact` 须判「命令档越出节点区间」；`skills/**` + 提交节点 + `check:impact` 须判绿 |
| V-8 | 新增/改动行带节点与出处 | `rg -n '出处：' <新增行>` 与 `rg -n 'MAP3\|RULE\|SELF\|PRD' <新增行>` 每行各命中；人工判兜底：审计逐行看「节点词 + 出处类别 + 出处具体值」，缺一判红 |
| V-9 | C4 / C8 反证 | 人工判：审计看两条夹具——C4：`npm run check:nonexist` 须判 P0；C8：在 `scripts/` 测试文件写一行 `spawnSync('npm run check')` 须判 P0；跑完 `git status --porcelain` 为空 |

## 6 风险与对策

| 风险 | 触发场景（可观察） | 对策 |
|---|---|---|
| 挂点写了没人执行 | 某次改 skill 的 diff 出现新使用点，但 `docs/reports/check-keys.jsonl` 无对应凭证行 | 交付段 C6 核凭证；连续两批无凭证 → 回退 B2 改挂点措辞并加 `rg` 自查 |
| 键碰撞导致漏审（同字不同境） | 两个载体写同一命令、同一节点、同一出处类别，但路径集不同 | 应有档入键（`max(§3, §4 下限)`）；`needs_manual` 改动不查凭证；C9 复算 |
| 凭证被伪造或过期 | 四元组与 key 一起被改写；或 squash/rebase 后 commit 不在祖先链 | C9 复算 sha1 + 载体行原文含命令 + commit 可达性检查 |
| spec 改档、skill 未跟 | spec 使用点行被改，skill 未动 | 键变 → 下次审查必重审；交付段按 diff 兜底 |
| 存量被误伤 | 批量格式化或重排导致既有 29 处被改写 | V-6 核行数与 diff；B1–B3 只碰挂点四处，不批量动存量 |
| 档位「就高不就低」 | 新使用点一律写 `npm run check`，同段无理由 | C2a 高于应有档须写理由，否则 P1；V-7 夹具固定在交付节点判红 |
| 纯文档技能无执行权 | 挂点写进 `designing-testcase-first`，但该技能不跑仓库命令 | 执行者改为主 agent；verdict 由脚本或非作者出（设计稿 §7.6） |
| P1/P2 未修带来解读分歧 | 凭证折叠、空态汇总行等口径未定，两方读出不同结论 | 本期接受；B4 实测记录争议点，两批后重开批次 |

## 7 已裁结论与遗留

**已裁（2026-12-07，用户；裁定记录见本节末）**

| 编号 | 结论 |
|---|---|
| Q-1 | PRD 不得出现执行性指令行；取数方式列、批次出口 / 验收判据内的机判命令、引用他文原文三类不计。C1 的 PRD 分支按此限定执行 |
| Q-2 | 存量 31 行（候选 29 处）不回填；首次被改动碰到时审一次 |
| Q-3 | 审查技能命名 `reviewing-check-usage` |
| Q-4 | 本期不转 rule；落地两批后再评估 |
| Q-5 | 四个挂点：PRD → `writing-prd/SKILL.md` 的「验证」节（L69）；spec → `designing-testcase-first/SKILL.md` 的「验证」节（L42）+ `references/tiers.md` 的 §4（L35）；skill → `carrier-conventions/SKILL.md` 的「验证（写完自查）」节（L54）；交付 → `skills/light-review-panel/SKILL.md` 的「账本」节旁（替代已归档的 `dev-workflow`） |

**裁定记录**：2026-12-07 用户对 Q-1～Q-5 逐条回复「全部按推荐」。复核：`rg -n '全部按推荐' docs/prd/20261207222832-npm-check-tier-governance/index.md` → 命中本节 1 行；`rg -n '^\*\*已裁（2026-12-07' docs/prd/20261207222832-npm-check-tier-governance/index.md` → 命中本节表头 1 行。

**签字**：用户 2026-12-07 确认 Q-1～Q-5 已裁内容并签字，状态转「已定稿」。

**2026-12-08 补记**：`dev-workflow` 已归档；G-3 / Q-5 的第四挂点改由 `light-review-panel` 的「账本」节承接；其余 Q-1…Q-5 裁定不变。

**遗留待确认**

1. 审查技能的 P1/P2 问题（用户裁定不修）；若后续要修，由主 agent 在技能落地后重开批次。
2. Q-4 转 rule 的评估：落地两批后由用户决定。

## 附录 A 预先设计的 demo 代码与模板（参考）

> 无预先设计代码 / 原型时写「不适用」。

不适用。
