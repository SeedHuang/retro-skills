# `npm run check` 档位与管制（设计稿）

> 读法：要写 spec / skill 看 §6；要做审查看 §7；要查还差什么看 §9。本稿自足，不要求先读任何历史文档。

| 项 | 值 |
|---|---|
| 状态 | 设计稿（已由 `20261207222832` PRD 接管执行口径；§8 已裁；2026-12-08 后 `dev-workflow` 归档，部分事实过期，见下方补记） |
| 创建 | 2026-12-07 21:46:10 |
| 来源 | 2026-12-07 本 session 用户裁定 5 条 + 实测取数（附录 A） |
| 适用范围 | 仓库 `d:\Seed\retro-skills`、`master`、2026-12-07；活载体 = `skills/**`、`docs/guide/**`、`docs/prd/**`、`README.md`、`skilldependencies/**`、`src/docgen/models/**`；准活载体 = `docs/superpowers/**`（只审本次 diff 新增/改动的行） |
| 回答目标 | ①check 的档位与节点怎么定；②管制点放在哪；③审查载体 `reviewing-check-usage` 的输入 / 判据 / 输出 / 闭环怎么定 |
| 数字取数命令 | `rg -n 'npm run check' skills docs/guide README.md` → `lines=31`（出现 32 次：`skills/dev-workflow/SKILL.md` 一行两次）；按文件去重 → `files=18`；其中 README 2 行为陈述句（`随 `npm run check` 执行`），按使用点定义不计 → 候选使用点 29 行；`rg -n 'check:quick' skills docs/guide README.md` → 2026-12-07 快照 0 行（2026-12-08 后至少 1 行）；`rg -n 'check:impact' skills docs/guide README.md` → 2026-12-07 快照 0 行（2026-12-08 后至少 2 行） |
| 快照说明 | 31/18 与 check:quick / check:impact 的「0」均为 2026-12-07 快照；`dev-workflow` 归档、L2/L3 落文后需重跑（2026-12-08 补记） |
| 查无记录 | 活载体 2026-12-07 前无 `check:quick` / `check:impact`；2026-12-08 后已有（`skills/reviewing-check-usage/SKILL.md:35`、`skills/writing-prd/SKILL.md:89`、`skills/designing-testcase-first/assets/spec-template.md:57`）；`dev-workflow` 已归档（该项不适用）；仓内无使用点登记表（`rg -n 'check-usages\|check-registry\|check-catalog' . --glob '!node_modules'` → 1 行，为历史审计稿自述「查无记录」，无实体表） |
| 不适用 | 不含 CI；不含 `4ad236d0` 之前的历史批次；不改历史审计稿正文 |

> **2026-12-08 现状补记**：
> - `dev-workflow` 已归档到 `D:\Seed\bak_markdown\skills\dev-workflow`；本稿中所有以 `dev-workflow` 为执行方的挂点与任务（T-01 / T-02 / T-05 / T-14 / T-15）失效，不再按原计划执行。
> - 执行口径以 [20261207222832-npm-check-tier-governance PRD](../../prd/20261207222832-npm-check-tier-governance/index.md) 为准；本稿保留为设计推导与证据，不再作为执行依据。
> - `reviewing-check-usage` 已落地（`skills/reviewing-check-usage/SKILL.md`）；`designing-testcase-first` 的 spec 模板已有 check 使用点表（`skills/designing-testcase-first/assets/spec-template.md:53`）；`docs/reports/check-keys.jsonl` 已存在；`data/check-usages.json` / `check-skill-check-usages.mjs` 仍未落地。
> - 下面的「31 行 / 18 文件」是 2026-12-07 快照；`dev-workflow` 归档后需重跑，不要再把 31/18 当现值。

## 1 结论

1. **定档定在 spec**：PRD 只写「要验证什么」；spec 的 check 使用点表写「命令 / 节点 / 出处」，应有档按 §2 定义机推（只读展示）；skill 只写命令、节点、出处与证据形态，不写 L 值；审查算键核一致性。
2. **触发挂在开发链**：PRD 定稿前 / spec 送审前 / skill 交付前 / 交付与提交四个挂点，分别由 `writing-prd`、`designing-testcase-first`、`carrier-conventions` 执行；交付/提交挂点待新流程指定（`dev-workflow` 已归档）；不挂 `TRAE-code-review`（外部技能，本仓改不了）。
3. **四档保留，不作分组**：L1 对象门 / L2 跳过非测试段 / L3 影响面 / L4 全量；不建 G1–G6、不加 `--only`（分组收益在噪声内，与域门形成双选择器）。
4. **审查载体 = `reviewing-check-usage`**：四类输入、9 条判据（C1–C9）、P0/P1/P2 三级、问题卡 6 列、每条问题给可替换的修改行。
5. **三条已裁口径**：`--worktree` 默认关；`docs/superpowers/**` 是准活载体（只审本次 diff）；单文件输入按所属技能或目录的路径集定档。
6. **存量不回填**：2026-12-07 快照 31 行（候选使用点 29 处；`dev-workflow` 归档后需重跑）只审被本次改动碰到的那几处，其余不追溯。
7. **落地状态（2026-12-08）**：`reviewing-check-usage` 已落地；`designing-testcase-first` 已有 spec 使用点表；`docs/reports/check-keys.jsonl` 已存在；四个触发挂点仍未全部落文（`dev-workflow` 已归档，交付挂点待新流程指定）；`data/check-usages.json` / `check-skill-check-usages.mjs` 仍未落地。

## 2 术语与四档

| 词 | 含义 |
|---|---|
| 档位 / 定档 | check 的测试范围，由改动路径决定（机械可判） |
| 节点 | 什么时候必须出示 check 证据（需判断，见 §4） |
| 使用点 | 活载体里一行对执行者构成指令的 check 命令 |
| 应有档 | `max(§3 路径映射档, §4 节点允许档下限)`；公式唯一源在本行，其余章节只引；不写进任何载体 |
| 申报档 | 就是应有档（机推值），台账不填这一项 |
| 实际档 | 台账「实际执行档」里记的执行档 |
| 键 | `sha1(命令 + 节点 + 出处类别 + 应有档 + 证据形态)`，见 §7.7 |
| 凭证 | 完整审核后追加到 `docs/reports/check-keys.jsonl` 的一行 |

| 档 | 命令 | 实际范围 | 成本 |
|---|---|---|---|
| L1 对象门 | `npm run check:<域>` | 只跑该域 checker | 秒级 |
| L2 跳非测试段 | `npm run check:quick` | 改 `.mjs` 语法 + `tsc` + 受影响测试 | 十几秒 |
| L3 影响面 | `npm run check:impact` | 非测试段 + 受影响测试；遇全局输入自动升 L4 | 数十秒 |
| L4 全量 | `npm run check` | 全部门 + 测试 | 分钟级 |

命令存在性以 [package.json](file:///d:/Seed/retro-skills/package.json#L6-L8) 为准：`check`、`check:impact`、`check:quick` 三条；L1 的域门名取同一文件的 `check:<域>`（如 `check:skills`、`check:model`、`check:observable`）。

## 3 路径 → 档

| 改动路径 | 默认档 | 禁止 |
|---|---|---|
| `docs/research/**`、`docs/handoffs/**`、`.session/**` | 不跑（白名单） | — |
| `skills/**`、`skilldependencies/**` | L3 | 不得只用 L1/L2（漏 docgen / markdown） |
| `docs/prd/**`、`docs/guide/**`、`README.md` | L3 | 同上 |
| `src/**`、`scripts/**` | L2 或 L3 | 交付前必须 L4 |
| `data/**`、`output/**`、`package.json`、`tsconfig*`、`scripts/check-all.mjs` | L4 | 不得用 L1/L2 |
| 新增 checker 且自带测试 | L4 | 不得按「有测试」降到 L3（见下） |
| 无法归类 | L4 | — |

**新增 checker 的实测**：`check:impact` 升 L4 的触发源是「改了 `src`/`scripts` 却无任何测试依赖」（[check-impact.mjs](file:///d:/Seed/retro-skills/scripts/common/tools/check-impact.mjs#L171-L173) 原文 `runFull(\`改动了 ${codeChanged.length} 个 src/scripts 文件，但没有任何测试依赖它们（疑似发现面缺口）\`)`），不是「路径是 checker」。带测试的 checker 会走 L3，因此新增 checker 是否自带测试必须人工判，带测试也强制 L4。

## 4 节点

| 节点 | 判据 | 允许档 |
|---|---|---|
| 提交 | 提交前必须出示证据 | L2–L4，按路径映射 |
| 批出口 | 一批改动收口 | L3–L4 |
| 送审 | 交给议会 / 外部评审 | L4 |
| 交付 | 合并、发布、对外交付 | L4 |

**首跑不是节点**：只用于早发现，不作证据，但红/绿与时间戳要留在台账。

## 5 现状基线

| 指标 | 数字 | 取数命令 |
|---|---|---|
| 活载体命中行 | 2026-12-07 快照：31 行（出现 32 次，`dev-workflow/SKILL.md` 一行两次）/ 18 个文件；其中 README 2 行为陈述句，候选使用点 29 行；`dev-workflow` 归档后需重跑 | `rg -n 'npm run check' skills docs/guide README.md`；`rg -o 'npm run check' …` 计出现次数 |
| 写 `check:quick` 的 | 2026-12-08 复跑：至少 1 行（`skills/reviewing-check-usage/SKILL.md:35`） | `rg -n 'check:quick' skills docs/guide README.md` |
| 写 `check:impact` 的 | 2026-12-08 复跑：至少 2 行（`skills/writing-prd/SKILL.md:89`、`skills/designing-testcase-first/assets/spec-template.md:57`） | `rg -n 'check:impact' skills docs/guide README.md` |
| `dev-workflow` 反递归禁令 | 不适用（技能已归档） | `Test-Path skills/dev-workflow` → `False`（2026-12-08） |

2026-12-07 快照：29 处全部停在 L4；2026-12-08 后 `writing-prd`、spec 模板、`reviewing-check-usage` 已写 L2/L3，需重跑后再下结论。

## 6 管制链

```
PRD：只写「要验证什么」
  → spec：check 使用点表（命令 + 节点 + 出处；应有档按 §2 定义机推，只读展示）
    → skill：写命令 + 节点 + 出处（照抄 spec 行的类别）+ 证据形态，不写 L 值
      → 审查（reviewing-check-usage）：算键、查凭证、核一致性
        → 不一致：回改上游或 skill，重跑至放行
```

| 载体 | 义务 | 不合格 |
|---|---|---|
| PRD | 只写验收内容，不写具体 check 命令 | 出现命令 = C1 红 |
| spec | check 使用点表必须有「命令 / 节点 / 出处」三列；应有档只读展示，不作填写项 | 缺列 / 缺节点 = C1 红 |
| skill | 写命令 + 节点 + 出处 + 证据形态（出处类别照抄 spec 行）；不写 L 值 | 写 L 值 = C2a 红（第二份真相）；无出处 = C1 红 |

## 7 审查载体：`reviewing-check-usage`

### 7.1 边界

| 场景 | 归谁 |
|---|---|
| 什么时候跑 check、证据怎么留、台账怎么写 | `reviewing-check-usage`（审查）/ `light-review-panel`（交付账本） |
| 技能形态 ①–⑦、目录语义 | `skill-inspector` |
| 这次改动本身对不对 | `TRAE-code-review` |
| check 写在哪儿、写哪档、挂哪个节点 | `reviewing-check-usage` |

> 本表是划界，不是调用：它说明这四件事各归谁，不产生 `dev-workflow → reviewing-check-usage` 这类调用关系。真实触发挂点只在 §7.6。

### 7.2 输入与范围

| 输入 | 取范围 | 解析失败 |
|---|---|---|
| 单 commit | `git diff --name-only <sha>^..<sha>`；根提交用 `git show --name-only --format= <sha>` | 报错退出，不猜 |
| 区间 | `git diff --name-only <from>..<to>` | 任一端不存在即报错 |
| 文件 / 目录 | 文件：按所属技能或目录取路径集；目录：`git ls-files -- <p>` | 路径不存在即报错 |
| 全仓 | `git ls-files` | — |

开关：`--commit <sha>`、`--range <from>..<to>`、`--path <p>`、`--all`、`--worktree`（默认关）。

三条口径：

1. `--worktree` 默认关：只审已提交的改造；加开关才并入未提交改动。
2. `docs/superpowers/**` 是准活载体：只审本次 diff 新增或改动的 check 行，存量不追溯。
3. 单文件输入按所属技能或目录的路径集定档，不看文件自身路径。

范围减法：排除 `docs/research/**`、`docs/reports/**`、`docs/handoffs/**`、`bak_skill/**`、`tmp/**`、`node_modules/**`、`.session/**`；`docs/superpowers/**` 不在排除列。例外：`docs/reports/check-keys.jsonl` 单文件豁免（只读校验凭证，不取使用点）。

### 7.3 使用点

定义：活载体里一行对执行者构成指令的 check 命令；以 `例：` 开头、或单反引号包住且同句出现「示例」的行不计。

```powershell
# commit / 区间：看改造（+ 新增/改档，- 删除/降档）
git diff -U0 <range> -- <paths> | rg -n '^[+-].*(npm run check|check:quick|check:impact|check-all\.mjs)'

# 文件 / 目录 / 全仓：看现状
rg -n 'npm run check|check:quick|check:impact|check-all\.mjs' <paths>
```

- 记录格式：`path:line | ± | 原文 | 键 | 归属载体 | 定档用路径集`；后续判据只引这条记录。
- `-` 行（删除 / 降档）归 C2b，由交付段判：必须能在同一 diff 找到替代命令或删因，否则 P1。
- 空态：文件数 0 或使用点 0 → 跳过 C1–C7，仍跑 C4、C8、C9；汇总行用同一格式，尾段写 `C4/C8/C9: ok|red`。

### 7.4 判据表 C1–C9

| ID | 判据（可观察） | 判定依据 | 不合格 |
|---|---|---|---|
| C1 必要性 | 使用点必须指上游：PRD 验收栏 / RULE / §3 映射表 / 自带判据；PRD 正文出现具体 check 命令本身判红 | 出处类别 ∈ {MAP3, RULE, SELF}（枚举外判红）；RULE 名可 `rg` 到；SELF 须紧随至少 1 行判据原文；PRD 载体 `rg -n 'npm run check' docs/prd/<path>` 须 0 行 | P1 |
| C2a 档位合理 | 命令档（按 §2 表反查）≥ 应有档；命令档高于应有档时须同段写理由 | §2 应有档公式 + §2 命令档表；不确定时 `npm run check:impact -- --files <paths> --plan`（[check-impact.mjs](file:///d:/Seed/retro-skills/scripts/common/tools/check-impact.mjs#L30-L33) 原文 `const filesIdx = argv.indexOf('--files')`） | 低于应有档 → P1；高于且无理由 → P1 |
| C2b 删降档 | diff 的 `-` 行删掉或降低档位，必须能在同一 diff 找到替代命令或删因 | `git diff -U0 <range>` | 无替代、无删因 → P1 |
| C3 节点 | 必须写明节点：提交 / 批出口 / 送审 / 交付；节点下限 ≤ 命令档 ≤ 节点上限（提交 L2–L4 / 批出口 L3–L4 / 送审与交付 = L4） | 同段节点词 + §2 命令档反查 | 无节点 → P1；命令档越出节点区间 → P1 |
| C4 可执行 | 命令名必须在 `package.json` 的 `scripts` 里存在 | `npm run` 看列表 | P0 |
| C5 可判 | 必须给命令原文 + 预期末行或退出码；L1/L2 允许只给命令 | 读该行 | 「确保通过 / 跑一遍测试 / 确认全绿」→ P2 |
| C6 取证 | 六字段齐：命令 / 实际执行档 / 改动路径集 / 申报人 / 时点 / 依据；实际执行档 ≥ 应有档；改动路径集 ⊇ diff 名单（超出部分须在 plan 白名单） | 读台账行 + 比对 diff 名单 | 缺字段 → P2；实际档低于应有档 / 路径集不覆盖 diff → P1 |
| C7 去重 | 同一文件同一节点 ≤1 条；同一键多个载体由凭证载体数组合并，正文不写跨文件指针；同窗多动作合并 | 按「文件 + 节点词」聚合；跨载体查凭证载体数组 | 重复 / 可合并未合并 / 正文写跨文件指针 → P2 |
| C8 禁令 | 被 check 覆盖的脚本或测试内不得 spawn `npm run check` / `check-all.mjs` | `rg -n 'check-all\|npm run check' scripts` | P0（会与 ② 段 `node --test` 自递归，依据 [check-observable.test.mjs](file:///d:/Seed/retro-skills/scripts/common/checks/check-observable.test.mjs#L6) 原文 `不得 spawn \`npm run check\` / \`check-all.mjs\``） |
| C9 凭证可复算 | 凭证行必须能复算与反查 | 五元组重算 sha1 = key；载体 `path:line` 原文含该命令；commit 是 HEAD 祖先 | 任一不满足 → P1 |

四条幂等：

- **C4、C8、C9 任意阶段可跑**：只看当前仓库状态，重复跑结果相同，不计入「重复审」。
- **超档理由存在**：文本存在性检查，任意阶段幂等跑，不计条。
- **C7 在 commit / range 模式下降级**：只判同 diff 内重复，报告写「同文件未判」。
- **核对不是审核**：算键 + 查凭证，不判合理性；不一致进汇总行的 `k`。

### 7.5 输出与修改意见

汇总行（一行四段，机械可解析）：

```
check-usage 审查：范围 <X>；使用点 N；审核 P0 a / P1 b / P2 c；核对不一致 k；放行 <是|否>
```

问题卡（按 P0 → P2 排序）：

| 严重度 | 位置 | 原文 | 判据 | 问题 | 修改意见 |
|---|---|---|---|---|---|

修改意见必须给可替换的完整行，四类模板：

| 问题 | 修改意见 |
|---|---|
| 改 `skills/**` 却写 `npm run check` | `提交/批出口：npm run check:impact，exit 0`；`送审/交付：npm run check，末行 check 全部通过`；出处写 `MAP3` |
| 只写「确保全部通过」 | `提交前：npm run check:quick，exit 0` |
| 同一技能两处重复 | 保留节点最强的一条，另一条删并写「已在 <节点> 跑过同一命令，此处不重复」 |
| 无出处 | 补 `> 出处：MAP3（§3 映射表）`；自带判据则写「本技能自带判据」+ 判据原文（SELF） |

0 条时写：`check-usage 审查：范围 <X>；使用点 N；审核 0 / 0 / 0；核对不一致 0；放行 是`。

### 7.6 开发阶段的触发挂点

不挂 `TRAE-code-review`：它是 TRAE 内置技能，不在本仓 `skills/`（现有目录无此项），本仓改不了它的流程。触发挂在开发链上：

| 阶段 | 触发条件 | 谁执行 | 跑什么 | 放行 |
|---|---|---|---|---|
| PRD 定稿前 | PRD 正文出现 check 命令 | `writing-prd` 自检 | 只跑 C1（PRD 不得写具体命令） | 0 条才定稿；无命令不触发 |
| spec 定稿 / 送审前 | spec 的 check 使用点表新增或改动 | 主 agent 取点；`designing-testcase-first` 只要求表存在；verdict 由脚本或非作者出 | `reviewing-check-usage --path <spec>` | 审核 0 且核对不一致 0 |
| skill 写完 / 改完 | 新增或改动使用点 | 主 agent 取点；核对与 verdict 由脚本或非作者出；`carrier-conventions` 只定写法 | `reviewing-check-usage --path <skill>` | 同上 |
| 交付 / 提交 | 本次 diff 碰到使用点 | `light-review-panel` 账本节 | `reviewing-check-usage --commit/--range` | 同上 |

**执行权与三权**：`designing-testcase-first` 是纯文档技能，不跑仓库命令，所以它只要求「spec 有这张表」；主 agent 只取点、交材料，不给自己定性；`carrier-conventions` 不核自己那条使用点，交给 `light-review-panel` 账本节。

**不与既有流程重复**：议会 #2 与 `spec-testcase-gate` 都不核 check 凭证；原 `dev-workflow` ③ 出口（已归档）固定 L4，交付段只核 C2b/C6/C7。

- 用户明确说不查 → 跳过并记 `跳过（用户否决）`。
- 改完重跑同一条取点命令，期望 0 条。
- 存量 31 行（候选使用点 29 处）不回填；被改动碰到的那几处按本稿审。
- 同窗合并口径不另写：证据怎么算有效以原 `dev-workflow` 的验证窗与复合指纹为准（技能已归档，口径待新流程确认），本稿只判「审查时怎么算重复」。

### 7.7 跨阶段不重复审（提案，待四方复核）

**目标**：同一条使用点在内容未变时只被完整审核一次，与经过几个阶段、哪个任务无关。

**键**：`key = sha1(normalize(命令 + 节点 + 出处类别 + 应有档 + 证据形态))`

- `normalize` = trim → 连续空白压一个 → 去反引号 → 英文小写化 → 全角括号引号转半角 → 命令参数按字典序 → 节点词归一（见下）。
- `出处类别` 只有四值：`MAP3` / `RULE` / `SELF` / `PRD`；带名字、带行号的具体出处放凭证的非键字段，不进键。skill 照抄 spec 行的类别，不换类。
- `应有档` = `max(§3 路径映射档, §4 节点允许档下限)`（唯一公式在 §2）；映射给多值时取上限（如 `src/**` 的「L2 或 L3」取 L3）。
- `证据形态` 二值：`exit` 或 `末行`；原文放凭证非键字段。抄漏退出码或末行即键变，C5 重跑。
- `节点` 归一到四值：`提交` / `批出口` / `送审` / `交付`；`提交前`、`交付前`、`送审前`、`合并前` 等一律按此归一。
- 键不含文件与行号：同命令、同节点、同出处类别、同应有档、同证据形态 → 同一使用点。
- `needs_manual` 的改动（新增 checker 是否自带测试）不查凭证，强制完整审核一次。

**凭证**：仓级单文件 `docs/reports/check-keys.jsonl`，一行一次审核；同一键可以多行：

| 字段 | 值 |
|---|---|
| key | 上面的 sha1 |
| 载体 | 数组 `[{path, line, 命令原文}, …]`，读时并集 |
| 五元组 | 命令 / 节点 / 出处类别 / 应有档 / 证据形态 |
| 出处具体值 | `RULE:<名>` / `SELF:<短句>` / `PRD:<稳定锚>`（不进键） |
| status | `pass` 或 `fail` |
| verdict | `0 条` 或 `P0 a / P1 b` |
| at / commit | 审核时点与提交 |

- 只有 `status = pass` 且键一致才可沿用；`fail` 不得沿用，继续计入当次 `a` 并阻断放行；同键多行时 `status` 取最后一行。
- 凭证必须可复算：五元组重算 sha1 = key；载体 `path:line` 原文含该命令；`commit` 是 HEAD 祖先。任一不满足 → C9 P1。
- `docs/reports/**` 在范围减法里排除，但 `docs/reports/check-keys.jsonl` 单文件豁免（只读校验，不取使用点）。
- 存量不回填；首次被碰时写一行。

**分段**：

| 阶段 | 跑什么 | 性质 | 不跑什么 |
|---|---|---|---|
| spec 定档 | C1、C2a、C3、C5 | 完整审核，写凭证 | C6、C7、C8 |
| 无上游载体（自带判据） | C1、C2a、C3、C5，回落完整审核一次 | 完整审核 | 同上 |
| skill 落文 | 算键：命中 `pass` 凭证 → 记「沿用」；未命中或键变 → 回落完整审核 | 核对 + 按需审核 | 不重判已审键 |
| 交付 / 提交 | C2b、C6、C7 | 执行面检查 | 不重判 C1/C2a/C3/C5 |
| 任意 | C4、C8、C9 | 脚本幂等扫描，不计条 | — |

**幂等与空态**：C4、C8、C9 只看当前仓库状态，重复跑结果相同，不参与「是否重审」计数。使用点 0 → 跳过 C1–C7，仍跑 C4、C8、C9；C8 取点面固定 `scripts/**`，不受载体范围影响。

**放行**：汇总行 `审核 P0 a / P1 b / P2 c；核对不一致 k`；`a = b = k = 0` 才放行；P2 记数但不阻断。

**内容变更只审该条**：

| 变了什么 | 只跑 |
|---|---|
| 命令 | C1、C4、C5 |
| 节点 | C3 |
| 出处 | C1 |
| 应有档 | C2a、C3 |
| 证据形态（退出码 / 末行） | C5 |

**出处与申报档**：出处优先级 = PRD 验收栏 / 既有规则 / §3 映射表 > 任务 spec；任务 spec 只作附加追溯，不写进 skill 的长期指令行。「申报档」就是机推的应有档，不写进任何载体；实际档由台账读。

**三权**：verdict 由脚本或非作者出；复算由脚本跑，样本抽核由非作者做；主 agent 只取点、交材料，不给自己定性。

**不与既有流程重复**：

| 既有流程 | 它看什么 | 本稿不重复什么 |
|---|---|---|
| 议会 #2 | 不核 check 凭证 | — |
| `light-review-panel` 账本节（原 `dev-workflow` ③ 出口） | 固定 L4 全量 | 交付段不重判 C2a |
| `spec-testcase-gate` | 不核 check 凭证 | — |

**成本（假设，仓库无计时数据）**：

| 项 | 量级 |
|---|---|
| 完整审核一条 | 3–8 分钟 |
| 算键 + 查凭证 | 十几秒–1 分钟 |
| 写一行凭证 | 少于 1 分钟 |
| 追加载体到既有行 | 少于 1 分钟 |
| 复算一次凭证 | 少于 1 分钟 |

回本条件：`消除的重审次数 × 单次重审时间 > 新增凭证条数 × 单条维护时间`；单条维护时间取 0.5–1 分钟（写一行或追加一次），键跨任务复用，一批里消除 1 次重审即回正。

**观测点（每批记）**：`n_dup` 键命中免审次数 / `k` 核对不一致数 / 凭证行数。两批后 `n_dup = 0` 且 `k = 0` → 分段没生效或没有跨批，需复查。

**请复核**：

- Q1 五元组（含证据形态）是否还有「同字不同境」没拦住？
- Q2 `fail` 键不得沿用、`pass` 键跨任务复用，是否还有免审扩散路径？
- Q3 凭证复算由谁执行、能否在不自证的前提下判死？

**四方评议结论（2026-12-07，5 轮）**：`senior-sdet`、`reviewer-audit`、`reviewer-actuary` 三方最终均给「同意」；主 agent 采纳。验收条件由用户裁定为「P0 全修，P1/P2 不修」；P1/P2 清单留在各轮问题卡，不并入本稿。

---

## 8 未决（历史；已由 PRD 裁定）

> 2026-12-08 补记：U-1…U-5 已由 [20261207222832 PRD](../../prd/20261207222832-npm-check-tier-governance/index.md) §7 裁定；本节保留为历史记录，不再待裁。

| # | 未决项 | 影响 | 历史待裁 |
|---|---|---|---|
| U-1 | PRD 是否允许出现 check 命令 | 若允许，§6 的「PRD 不写具体命令」要放开，C1 的 PRD 分支降级为提示 | 用户 |
| U-2 | 存量 31 行（候选使用点 29 处）是否回填 | 现定不回填；若回填，需逐条过 C1–C8 | 用户 |
| U-3 | 审查技能命名 | 现用 `reviewing-check-usage`；是否改成 `validating-check-x` | 用户 |
| U-4 | 本稿定稿后是否转 rule | 转则走 `rule-modeling`，本稿只留设计依据 | 用户 |
| U-5 | 四个挂点写进各技能的哪一节 | 决定 C1 的上游能不能被机械核到；写错节等于没挂 | 用户 |

## 9 未做项台账（2026-12-08 更新）

| # | 事项 | 状态 | 证据 |
|---|---|---|---|
| T-01 | R1 反递归禁令写进 `dev-workflow` | 不适用（`dev-workflow` 已归档） | `Test-Path skills/dev-workflow` → `False`（2026-12-08） |
| T-02 | 「新 checker 须登记」入口判据 | 取消（`dev-workflow` 已归档） | `Test-Path skills/dev-workflow` → `False`（2026-12-08） |
| T-03 | `docs/guide/checks/README.md:19` 加「示例」限定 | 未做 | 该行原文仍为 `npm run check`（无「示例」） |
| T-04 | `skills/carrier-conventions/SKILL.md:58` 改 L3 | 未做 | 该行原文 `3. \`npm run check\` → 末行 \`check 全部通过\`` |
| T-05 | 轻档（台账记复合指纹 + 抽核）写进 `dev-workflow` ③ 段 | 取消（`dev-workflow` 已归档） | `Test-Path skills/dev-workflow` → `False`（2026-12-08） |
| T-06 | 指纹机判 R11/R12 | 暂缓（回本周期长） | 本稿 §8 无对应未决，属主动不做 |
| T-07 | `tree/status/exit` 三件套打印 | 取消（`dev-workflow` 已归档） | `Test-Path skills/dev-workflow` → `False`（2026-12-08） |
| T-08 | spec 模板加「check 使用点表」：三列（命令 / 节点 / 出处）+ 应有档只读列；设计档位改称「设计档」 | 已完成（2026-12-08）：三列表与「应有档」只读说明已在模板 | `skills/designing-testcase-first/assets/spec-template.md:53` 原文 `## 4.1 check 使用点表（命令 / 节点 / 出处）`；`:59` 原文 `> **应有档**（只读，机推）…` |
| T-09 | review 前置判定脚本（`--base` 输出 Lx / 不需要 / 跳过） | 未做 | `rg -n 'review-precheck' scripts skills` → 0 行 |
| T-10 | `reviewing-check-usage` 落地 | 已完成（2026-12-08） | `Test-Path skills/reviewing-check-usage/SKILL.md` → `True` |
| T-11 | `normalize` 定义与键算法脚本 | 未做 | 本稿 §7.7 只给公式；仓内无实现（`rg -n 'normalize' docs/research/20261207214610-npm-check-tier-governance` → 仅公式行） |
| T-12 | 凭证复算校验（五元组重算 sha1 = key） | 未做 | 同上，仓内无校验脚本 |
| T-13 | 覆盖缺口补测（新增 checker 的能力路 / revert 反证） | 未做 | 只影响通用性结论，不影响 §7 判据 |
| T-14 | 四个触发挂点写进 `writing-prd` / `designing-testcase-first` / `carrier-conventions` / `dev-workflow` | 部分落地；交付挂点待新流程指定（`dev-workflow` 已归档） | 见 2026-12-08 现状补记 |
| T-15 | 本稿定稿后转 rule | 已由 `20261207222832` PRD 接管（PRD 已定稿；是否转 rule 留待 PRD 遗留） | 见 §8 U-4 |

## 附录 A 证据账

| 结论 | 取数命令与输出 / 原文 | 位置 |
|---|---|---|
| 活载体 31 行（出现 32 次）/ 18 文件，候选使用点 29（2026-12-07 快照；`dev-workflow` 归档后需重跑） | `rg -n 'npm run check' skills docs/guide README.md` → `lines=31`、`files=18`；`rg -o` 计出现 32；README 2 行为陈述句 | 头部 |
| 活载体已有 L2/L3 | 2026-12-08：`skills/writing-prd/SKILL.md:89`、`skills/designing-testcase-first/assets/spec-template.md:57`、`skills/reviewing-check-usage/SKILL.md:35` | §5 |
| `dev-workflow` 已归档 | 该项不适用（2026-12-08） | T-01 |
| 带测试的 checker 走 L3 | `check-impact.mjs:171-172` 原文 `runFull(改动了 ${codeChanged.length} 个 src/scripts 文件，但没有任何测试依赖它们（疑似发现面缺口）)` | §3 |
| 自递归禁令原文 | `check-observable.test.mjs:6` 原文 `不得 spawn npm run check / check-all.mjs` | C8 |
| spec 模板无 check 档位列 | `rg -n '档位' skills/designing-testcase-first/assets/spec-template.md` → 1 行（设计档位 `全量 / 标准 / 轻量`） | T-08 |
| `carrier-conventions` 仍是 L4 | `skills/carrier-conventions/SKILL.md:58` 原文 `3. npm run check → 末行 check 全部通过` | T-04 |
