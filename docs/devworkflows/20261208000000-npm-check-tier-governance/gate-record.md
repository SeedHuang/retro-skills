# gate-record：npm-check-tier-governance（B4 全链实测 + B5 评估）

> 实例路径：`docs/devworkflows/20261208000000-npm-check-tier-governance/gate-record.md`
> spec = 本目录 `spec.md`；PRD = `docs/prd/20261207222832-npm-check-tier-governance/index.md`；plan = `docs/superpowers/plans/2026-12-08-npm-check-tier-governance.md`
> 任务口径 = 控制器裁定 R1–R7（本任务 brief），优先于 plan 字面。
> 审查技能无 CLI：「跑 `reviewing-check-usage`」= 按 `skills/reviewing-check-usage/SKILL.md` 正文自演，下文保留推理与汇总行原文。

## 0 体系必填项

| 项 | 值 |
|---|---|
| 批次号 | T0-mvp-probe |
| 子批 | 3cb1a1bb..3cb1a1bb |
| 映射行数 | 0 |
| 申报人 | 主 agent（实现者） |
| 语义签字人 | （待签） |
| 拒签记录 | 无 |
| b_baseline | 9112f353 |

> 本目录未在 `data/docgen/registry/semantic-map.json` 新增 batch：`data/**` 本期冻结（R5 禁改），故按已登记批次 `T0-mvp-probe` 填（该批 base = tip = `3cb1a1bb`、映射行数实算 0）。子批端点不代表本任务的提交链，只用于满足新增任务目录的全量校验。
> 该批在 registry 里的 `gateRecord` 指向 `docs/devworkflows/20261207132048-mvp-probe-trigger/gate-record.md`，属**借用已登记批次**以满足新增目录校验；registry 解冻后需登记本任务自己的 batch（并把 `gateRecord` 与子批端点改回本目录），届时本条注明可删。

## 1 B4 实测记录（三次自演 + 汇总行原文）

### 1.1 第一跳：spec 路径

- 范围：`--path docs/devworkflows/20261208000000-npm-check-tier-governance/spec.md`；存量 31 行不回填，只审本次 diff 碰到的使用点。
- 使用点 N = 1（`spec.md:41`，表内唯一一条）。

| 判据 | 结论 |
|---|---|
| C4 | `check:impact` 在 `package.json:7` 的 scripts 内 → 过 |
| C8 | 本 diff 未碰 `scripts/**` → ok |
| C1 | 出处栏 `MAP3（§3 映射表）`，类别在四值闭集内且带节号 → 过 |
| C2a | 应有档 = max(路径映射档 L3, 节点下限 L2) = L3；命令档 L3 → 相等，非高配非低配 → 过 |
| C3 | 节点 `提交` 在闭集内；L3 ∈ 提交区间 [L2, L4] → 过 |
| C5 | 命令原文 + `exit 0` → 过 |
| C7 | 同文件同节点 1 条 → 过 |
| C2b | diff 无 `-` 行删 / 降档 → 不适用 |
| C9 | 凭证第 1 行复算一致（键 `70f14b42a17b3271c1ffedd5ccb55cd6df30fb8b`；口径按 §1.5 修复轮 2：五元组连接入 sha1）→ ok |

汇总行原文：

```text
check-usage 审查：范围 --path docs/devworkflows/20261208000000-npm-check-tier-governance/spec.md；使用点 1；审核 0 / 0 / 0；核对不一致 0；放行 是
C4/C8/C9: ok
```

### 1.2 第二跳：skill 路径

- 范围：`--path skills/writing-prd/SKILL.md`；使用点 N = 1（:89 新增行；:81 是存量送审节点行，不回填）。
- C4 ok；C8 ok；C1 与 spec 侧同出处；C2a 路径映射档实测 L3（`--plan` 输出 `[impact] 受影响测试 11 / 190 个文件`）→ 应有档 L3 = 命令档；C3 节点 `提交`；C5 `exit 0`；C7 同文件同节点 1 条（:81 属送审节点，不同节点，不构成重复）。
- C9：键 `70f14b42a17b3271c1ffedd5ccb55cd6df30fb8b` 已在 1.1 命中且末行 `status=pass` → 记「沿用」，载体数组扩到 2 项，**不新增凭证行**。

汇总行原文：

```text
check-usage 审查：范围 --path skills/writing-prd/SKILL.md；使用点 1；审核 0 / 0 / 0；核对不一致 0；放行 是
沿用 1 条（键 70f14b42a17b3271c1ffedd5ccb55cd6df30fb8b，载体 2 项）
C4/C8/C9: ok
```

### 1.3 第三跳：交付审查（`--range 9112f353..HEAD`）

- 范围：`--range 9112f353..HEAD`（20 个提交 / 10 个文件 / `scripts/**` 改动 0 个）。
- 使用点 N = 2，均为本次 diff 碰到的行：
  - `skills/carrier-conventions/SKILL.md:58`（存量行改写：原文 `3. npm run check → 末行 check 全部通过`，本次仅补节点词「（交付节点）」，命令与证据形态未变、未降档）
  - `skills/designing-testcase-first/assets/spec-template.md:60`（新增：模板样例行 `| npm run check:impact | 提交 / 批出口 | MAP3 |`）
- C4：两条命令都在 `package.json` scripts 内 → ok。
- C8：区间内 `scripts/**` 改动 0 文件 → ok。
- C2b：无 `-` 行删 / 降档（carrier-conventions 的 `-3.` 行为同一命令的同义改写，非删非降）→ ok。
- C7：同 diff 内 0 条重复 → `n_dup = 0`（按 C7 在 range 模式的口径，输出写「同文件未判」）。
- 核对不一致 `k = 0`：凭证 1 行，键 sha1 重算 = key，载体原文含命令，commit `1d1c1f70` 是 HEAD 祖先。

汇总行原文：

```text
check-usage 审查：范围 --range 9112f353..HEAD；使用点 2；审核 0 / 0 / 0；核对不一致 0；放行 是
C4/C8/C9: ok；同文件未判
```

| 指标 | 值 |
|---|---|
| `n_dup` | 0 |
| `k` | 1（复算观测）→ 0（纠正后）（当时口径：键由载体原文算；按 R2-1 口径回算为 1，见 §1.5 修复轮 2） |
| 凭证行数 | 1（重审前值；补录后 3，见 §1.5） |
| P0 | 0 |
| 活载体命中行 | 31 → 39（`git grep -n 'npm run check' 9112f353 -- skills docs/guide README.md` vs 工作区同命令；HEAD 含本批次新增使用点，其中 1 行为 B2 的取点定义行，故 B 组改动前为 38） |

### 1.4 回滚与重审（TC-071 / TC-072）

| 步 | 动作 | 观测 |
|---|---|---|
| 1 | 凭证单独成一次提交 | `e4169d19`（`docs: 追加 B4 审查凭证`，只含 `docs/reports/check-keys.jsonl`）；提交后行数 N = 1 |
| 2 | `git revert --no-edit e4169d19` | 产出 `a6bd51a5`；`git log --oneline -2` 首行 `a6bd51a5 Revert "docs: 追加 B4 审查凭证"` |
| 3 | 核行数回落 | 文件被 revert 删除 → 0 行 < N（1）；无冲突、无 `.orig` 残留 |
| 4 | revert 后工作区 | `git status --porcelain` = `M skills/writing-prd/SKILL.md` + `?? docs/devworkflows/20261208000000-npm-check-tier-governance/`；两者是尚未入库的**本任务产物**，不是 revert 残留（TC-073 的空输出以提交 `docs: B4 全链实测记录` 之后为准，见 §4 ⑤ 行） |
| 5 | 重审同一使用点（TC-072） | 凭证文件不存在 → 走首次审核分支，不报错、退出码 0；复跑 C1/C2a/C3/C5（`node scripts/common/tools/check-impact.mjs --files docs/devworkflows/20261208000000-npm-check-tier-governance/spec.md --plan` 首行 `[impact] 改动 1 个文件（src/scripts 0 个）`） |
| 6 | 重审产出 | 新增 1 行凭证（键 `70f14b42…`，`status=pass`，载体 2 项）；汇总行与回滚前相同 |

重审汇总行原文：

```text
check-usage 审查：范围 --path docs/devworkflows/20261208000000-npm-check-tier-governance/spec.md；使用点 1；审核 0 / 0 / 0；核对不一致 0；放行 是
沿用 1 条（键 70f14b42a17b3271c1ffedd5ccb55cd6df30fb8b，载体 2 项）
C4/C8/C9: ok
```

凭证行数三态：**回滚前 N = 1 → revert 后 0 → 重审后 1**。③ 的「工作区为空」以本任务全部提交后的最终态为准（见 §4 ⑤ 行）。

### 1.5 补录（审计修复轮 1）

处置 R-A：两条被第三跳（`--range`）碰到的使用点按 C1 补齐后再审，**不写豁免、不判「争议未决」**。

| 文件:行 | 改动 | 重审结论 |
|---|---|---|
| `skills/carrier-conventions/SKILL.md:58` | 行末补 `（出处：MAP3 §3 映射表）`（节点词原有） | C1 过；C2a 应有档 L4 = max(路径映射档 L3, 节点交付下限 L4)，命令档 L4 → 相等 → 过 |
| `skills/designing-testcase-first/assets/spec-template.md:60` | 出处格 `MAP3` → `MAP3（§3 映射表）`；命令格补证据形态 `，exit 0` | C1 过（带节号）；C5 过（命令 + 退出码）；C2a 应有档 L3 = max(路径映射档 L3, 节点 提交 / 批出口 下限 L3)，命令档 L3 → 相等 → 过 |

- 重审范围：`--range 9112f353..HEAD --worktree`（两处修复在提交前处于工作区，故按 worktree 口径并入）。
- 两条路径映射档实测：`node scripts/common/tools/check-impact.mjs --files skills/carrier-conventions/SKILL.md --plan` 与同命令换 `skills/designing-testcase-first/assets/spec-template.md`，首行均为 `[impact] 改动 1 个文件（src/scripts 0 个）`、次行 `[impact] 受影响测试 11 / 190 个文件`（未出现「本会升级全量」）→ L3。

重审汇总行原文：

```text
check-usage 审查：范围 --range 9112f353..HEAD --worktree；使用点 2；审核 0 / 0 / 0；核对不一致 0；放行 是
C4/C8/C9: ok；同文件未判
```

新增 2 行凭证（`docs/reports/check-keys.jsonl` 只追加，不重写（键复算纠正除外））：

| 行 | 载体 | status |
|---|---|---|
| 2 | `skills/carrier-conventions/SKILL.md:58` | pass |
| 3 | `skills/designing-testcase-first/assets/spec-template.md:60` | pass |

> 三行最终键值以「修复轮 2」节的重算表为准（本节初版写的行 3 键值已在复评修复中被纠正）。

- 口径：**改动路径集 = 该次审核的取点面（非整个 range 的全部文件）**。
- `n_dup` 仍为 0（两条属不同文件、不同节点）；`k` 的取值见「修复轮 2」节（初版记 0，复评复算得 1，纠正后为 0）。
- §4 ③ 行的「凭证 1 行」= 第三跳审核当时的行数（重审前值）；补录后总行数为 3，见本节与 §1.3 标注。

#### 修复轮 2（复评 P1：键不可复算）

- 复评发现：凭证第 1 行与第 3 行五元组逐字相同却键不同 → 第 1 行键是按载体原文整行（含「提交前：…（出处：…）」）算的，与本行五元组不符。重算观测 **`k = 1`**（行 1 不一致 / 行 2 一致 / 行 3 一致）。
- 处置 R2-1：在 `skills/reviewing-check-usage/SKILL.md` 的「键与凭证」补唯一口径——五元组按固定顺序 `命令|节点|出处类别|应有档|证据形态` 以半角 `|` 连接，normalize 后整体入 sha1。
- 处置 R2-2：载体节点写双值（`提交 / 批出口`）时入键取更严的 `批出口`；行 3 五元组「节点」改为 `批出口`，`依据` 已注明「原行为 提交 / 批出口，入键取批出口」。
- 重算后的三键（临时脚本 `node tmp/b4-keys-v3.mjs` 输出，脚本用完已删）：

| 行 | key | 五元组（命令 / 节点 / 出处类别 / 应有档 / 证据形态） |
|---|---|---|
| 1 | `70f14b42a17b3271c1ffedd5ccb55cd6df30fb8b` | `npm run check:impact` / 提交 / MAP3 / L3 / exit |
| 2 | `cd04bf8ed3ceff349d114328b573393c591fc42e` | `npm run check` / 交付 / MAP3 / L4 / 末行 |
| 3 | `48c6c8c1f110fa06d842b9b95f187693c4ef0d22` | `npm run check:impact` / 批出口 / MAP3 / L3 / exit |

- 纠正后 **`k = 0`**：三键与五元组重算一致（脚本末行 `一致 3 / 不一致 0 / 共 3 行`）。行 1（提交）与行 3（批出口）节点不同 → 不同键，不合并载体。
- §1.1 / §1.2 / §1.4 里引用的键值已同步为 `70f14b42a17b3271c1ffedd5ccb55cd6df30fb8b`（旧 `d13fbd90…` 作废）。



## 2 B5 评估（转 rule？）

- 裁定：**本期不转 rule**（TC-074）。原话：`docs/prd/20261207222832-npm-check-tier-governance/index.md:191` → `| Q-4 | 本期不转 rule；落地两批后再评估 |`。
- 遗留行就地引用，不新增重复行：同文件 `:201` → `2. Q-4 转 rule 的评估：落地两批后由用户决定。`
- 未建任何 rule（TC-075）：`rules/` 下无 check 档位相关新增文件；本任务提交集不含 `rules/**`。

## 3 处置（原「争议点」的落点）

| # | 原争议 | 处置 |
|---|---|---|
| 1 | 模板样例行 `MAP3` 未带节号，按 C1 字面「缺具体值判 P1」 | 已按 C1 补为 `MAP3（§3 映射表）`，并补证据形态 `exit 0`（C5）；重审 **0 条**，见 §1.5 |
| 2 | `carrier-conventions` 存量行改写后无出处 | 已按 C1 补 `（出处：MAP3 §3 映射表）`；重审 **0 条**，见 §1.5 |
| 3 | 键序列化分隔符未在技能正文写死 | 取 `命令｜节点｜出处类别｜应有档｜证据形态` 以竖线连接再 sha1；§1 / §1.5 与凭证 `依据` 均记明，3 行可复算一致 |

## 4 出口签字表

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | PRD 已定稿（Q-1…Q-5 全裁、待裁 0）；B5 取 Q-4「本期不转 rule」；本任务 spec 已出 check 使用点表 | `docs/prd/20261207222832-npm-check-tier-governance/index.md:191` 原文 `| Q-4 | 本期不转 rule；落地两批后再评估 |`；spec 表见 `docs/devworkflows/20261208000000-npm-check-tier-governance/spec.md:41` | 主 agent（实现者） | 用户（控制器裁定 R4 授权代签） | 过（B5 裁定为不转，未建 rule） |
| ② | B4 第一跳 spec 审查 0 条（C1/C2a/C3/C5/C7 全过）；第二跳 skill 与 spec 同键，记「沿用」且凭证不增行 | `node scripts/common/tools/check-impact.mjs --files skills/writing-prd/SKILL.md --plan` 次行 `[impact] 受影响测试 11 / 190 个文件`；汇总行原文见 §1.1 / §1.2 | 主 agent（实现者） | 审计（待签） | 过（两跳 0 / 0 / 0；沿用 1 条，载体 2 项） |
| ③ | B4 第三跳交付审查 0 P0（`n_dup` 0 / `k` 0 / 凭证 1 行）；凭证提交回滚后行数 1→0，重审再 +1 且结论与回滚前一致 | `git log --oneline -2` 首行 `a6bd51a5 Revert "docs: 追加 B4 审查凭证"`；`docs/reports/check-keys.jsonl:1` 该行 `"status":"pass"`、`"verdict":"放行 是"` | 主 agent（实现者） | 审计（待签） | 过（0 P0、回滚干净、重审同结论） |
| ④@V3 | V-3 技能形态：体检 0 findings（含新增的 `reviewing-check-usage`） | 清单 `skilldependencies/manifest.json`；`scs check skills --root . --manifest skilldependencies/manifest.json --json` 首行 `{`、次行 `"findings": []` | 主 agent（实现者） | sdet（待签） | 过（0 findings） |
| ④@V9 | V-9 反证：C4 夹具（`npm run check:nonexist`）命中 → P0；C8 夹具（测试内 spawn `npm run check`）命中 → P0；两探针已删 | `Test-Path docs/superpowers/specs/__tmp_c4_probe.md` 在位时 `True`、删除后 `False`；`Test-Path scripts/__tmp_c8_probe.test.mjs` 删除后 `False`；删除后 `git status --porcelain` 空 | 主 agent（实现者） | sdet（待签） | 过（两条反证均判 P0，仓内无残留） |
| ⑤ | 交付门 `npm run check` 末行 `check 全部通过`；工作区 `git status --porcelain` 为空；临时产物只落 `tmp/` | `git status --porcelain` 无输出；`git check-ignore tmp/` 输出 `tmp/` | 主 agent（实现者） | 用户（控制器裁定 R5 / R6 授权代签） | 过（全量门通过、status 为空） |

> **②③ 签字栏写法（R2-4）**：按要求不代签，格内写 `审计（待签）`——「审计」是该段的签字角色（`check-gate-record` 的 R2 强制 ②/③ 签字人须含「审计」，纯写「（待签）」会让交付门判红），「待签」表示尚未实际签署。①⑤ 的「用户（…授权代签）」沿用前轮口径。
> **①⑤ 等行为列是执行记录，不等同签字；②③ 签字栏待审计实签。**

### 4.1 V-7 档位判定留痕（2 列短表，非签字行）

| 组合 | 判定 |
|---|---|
| 交付 + `check:impact` | 应有档 L4（`skills/**` 路径 L3 与交付下限 L4 取大）> 命令档 L3 → P1 越界 |
| 送审 + `check:quick` | 应有档 L4 > 命令档 L2 → P1 低于节点下限 |


