# npm run check 档位与管制 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 spec 定稿的 check 使用点表、四挂点、审查技能 `reviewing-check-usage` 按 B1–B5 落进仓库，并让 79 条 testcase 全部可执行。

**Architecture:** 纯文档改动：先改 spec 模板与 tiers（上游），再落三个挂点，然后建审查技能（含键/凭证/每次判据），最后用真实任务跑全链。不改检查器、不建登记表、不回填存量。

**Tech Stack:** Markdown、PowerShell 5、rg、scs CLI、Node（仅 `npm run check` / `check:impact`）。

**Spec:** `docs/superpowers/specs/2026-12-07-npm-check-tier-governance-design.md`

**Testcase:** `docs/superpowers/specs/2026-12-07-npm-check-tier-governance-design-testcase.md`

## Global Constraints

- 设计档 = 全量 / N=3；档位（check 测试范围）与设计档不得混写。
- 不改 `scripts/check-all.mjs`、`scripts/common/tools/check-impact.mjs`、`data/**`、`src/**`。
- 存量 31 行不回填；只审本次 diff 碰到的使用点。
- 每个 commit 只做一件事；提交信息用中文，格式 `feat: …` / `docs: …`。
- 每批出口跑 `npm run check:impact`，交付前跑 `npm run check`（末行 `check 全部通过`）。

---

### Task 1: spec 模板 + tiers + designing 验证节（B1）

**Files:**
- Modify: `skills/designing-testcase-first/assets/spec-template.md`
- Modify: `skills/designing-testcase-first/references/tiers.md`
- Modify: `skills/designing-testcase-first/SKILL.md`
- Test: 本任务用 `rg` 与 `npm run check:impact` 验证

**Interfaces:**
- Produces: spec 模板的「check 使用点表」三列（命令 / 节点 / 出处）+ 应有档只读列；tiers §4 必备项一句；SKILL 验证节一句
- 认领用例：TC-008, TC-009, TC-010, TC-011, TC-012, TC-013, TC-014, TC-016, TC-017

- [ ] **Step 1: 写失败检查**

Run: `rg -n 'check 使用点表' skills/designing-testcase-first/assets/spec-template.md`
Expected: 0 行（退出码 1）。

- [ ] **Step 2: 在 spec-template.md 的验收判据节后加表**

```markdown
## 5 check 使用点表

| 命令 | 节点 | 出处 |
|---|---|---|
| `npm run check:impact` | 提交 / 批出口 | MAP3 |

> **应有档**（只读，机推）：`max(路径映射档, 节点下限)`；不填写。
```

同时把头部 `> **档位**：<全量 / 标准 / 轻量>` 改为 `> **设计档**：<全量 / 标准 / 轻量>`。

- [ ] **Step 3: tiers §4 加必备项**

在 `references/tiers.md` 的「§4 每份产物的必备项与合格判据」spec 行加一句：`check 使用点表三列齐 + 应有档只读`。

- [ ] **Step 4: SKILL 验证节加一句**

在 `skills/designing-testcase-first/SKILL.md` 的 `## 验证` 末尾加：`spec 必须有 check 使用点表（三列 + 应有档只读）；本技能只要求表存在，不执行审查。`

- [ ] **Step 5: 跑检查**

Run: `rg -n 'check 使用点表' skills/designing-testcase-first/assets/spec-template.md skills/designing-testcase-first/references/tiers.md`
Expected: 两文件各 ≥1 行。

Run: `npm run check:impact 2>&1 | Select-String 'impact 通过'`
Expected: 命中 `impact 通过`。

- [ ] **Step 6: 提交**

```powershell
git add skills/designing-testcase-first/assets/spec-template.md skills/designing-testcase-first/references/tiers.md skills/designing-testcase-first/SKILL.md
git commit -m "docs: spec 模板加 check 使用点表"
```

---

### Task 2: 三个挂点 + 挂错节检查（B2）

**Files:**
- Modify: `skills/writing-prd/SKILL.md`（`## 验证` 节，L69 起）
- Modify: `skills/carrier-conventions/SKILL.md`（`## 验证（写完自查）` 节，L54 起）
- Modify: `skills/dev-workflow/references/stage-3-implementation.md`（L11 旁）
- Test: `rg` 四个落点 + `npm run check:impact`

**Interfaces:**
- Consumes: Task 1 的 spec 表
- Produces: 三条挂点指令（PRD / skill / 交付）；设计类挂点由 Task 1 的 SKILL 句承担
- 认领用例：TC-015, TC-018, TC-019, TC-020, TC-021, TC-022, TC-023

- [ ] **Step 1: 写失败检查**

Run: `rg -n 'reviewing-check-usage' skills/writing-prd/SKILL.md skills/carrier-conventions/SKILL.md skills/dev-workflow/references/stage-3-implementation.md`
Expected: 0 行。

- [ ] **Step 2: 三处各加一行**

```markdown
- 若本次新增或改动 check 使用点：先跑 `reviewing-check-usage`，0 条才交付（提交 / 送审 / 交付节点）。
```

`writing-prd` 放在 `## 验证` 末条；`carrier-conventions` 放在「验证（写完自查）」末条；`stage-3-implementation.md` 放在 L11「全仓检查绿」下一行。

- [ ] **Step 3: 核目标节与节点词**

Run: `rg -n 'reviewing-check-usage' skills/writing-prd/SKILL.md`
Expected: 命中行号 ≥69。

Run: `rg -n 'reviewing-check-usage' skills/carrier-conventions/SKILL.md`
Expected: 命中行号 ≥54。

Run: `rg -n 'reviewing-check-usage' skills/dev-workflow/references/stage-3-implementation.md`
Expected: 命中行号 ≥11。

- [ ] **Step 4: 跑检查并提交**

Run: `npm run check:impact 2>&1 | Select-String 'impact 通过'`
Expected: 命中 `impact 通过`。

```powershell
git add skills/writing-prd/SKILL.md skills/carrier-conventions/SKILL.md skills/dev-workflow/references/stage-3-implementation.md
git commit -m "docs: 三个 check 使用点挂点落文"
```

---

### Task 3: 审查技能骨架 + 三处登记（B3-a）

**Files:**
- Create: `skills/reviewing-check-usage/SKILL.md`
- Modify: `skilldependencies/manifest.json`
- Create: `skilldependencies/reviewing-check-usage.json`
- Modify: `docs/guide/skills/README.md`
- Test: `scs check skills`

**Interfaces:**
- Produces: 技能目录名与 `SKILL.md`；C1–C9 九条判据；四类输入开关
- 认领用例：TC-024, TC-025, TC-026, TC-027, TC-028, TC-029, TC-030, TC-031

- [ ] **Step 1: 写失败检查**

Run: `Test-Path skills/reviewing-check-usage/SKILL.md`
Expected: `False`。

- [ ] **Step 2: 建技能正文**

```markdown
# reviewing-check-usage

审 check 使用点：命令是否存在、档位是否落在映射区间、节点与出处是否齐、凭证能否复算。

## 输入
`--commit <sha>` / `--range <from>..<to>` / `--path <p>` / `--all` / `--worktree`（默认关）。

## 判据 C1–C9
C1 必要性；C2a 档位合理；C2b 删降档；C3 节点；C4 可执行；C5 可判；C6 取证；C7 去重；C8 禁令；C9 凭证可复算。

## 输出
`check-usage 审查：范围 <X>；使用点 N；审核 P0 a / P1 b / P2 c；核对不一致 k；放行 <是|否>`
```

- [ ] **Step 3: 三处登记**

`skilldependencies/manifest.json` 的 `skills` 数组加 `"reviewing-check-usage"`；建 `skilldependencies/reviewing-check-usage.json`（空依赖）；`docs/guide/skills/README.md` 加同名一节。

- [ ] **Step 4: 跑守卫**

Run: `scs check skills --root . --manifest skilldependencies/manifest.json --json`
Expected: `"findings": []`。

Run: `npm run check:impact 2>&1 | Select-String 'impact 通过'`
Expected: 命中 `impact 通过`。

- [ ] **Step 5: 提交**

```powershell
git add skills/reviewing-check-usage skilldependencies/manifest.json skilldependencies/reviewing-check-usage.json docs/guide/skills/README.md
git commit -m "feat: 新建 reviewing-check-usage 技能骨架"
```

---

### Task 4: 输出契约（B3-b）

**Files:**
- Modify: `skills/reviewing-check-usage/SKILL.md`
- Test: 人工核汇总行 + `rg`

**Interfaces:**
- Consumes: Task 3 的骨架
- Produces: 汇总行四段、6 列问题卡、放行判定、空态尾段
- 认领用例：TC-032, TC-033, TC-034, TC-035, TC-036, TC-037, TC-038

- [ ] **Step 1: 写失败检查**

Run: `rg -n '问题卡 6 列' skills/reviewing-check-usage/SKILL.md`
Expected: 0 行。

- [ ] **Step 2: 写输出节**

```markdown
## 输出
汇总行：`check-usage 审查：范围 <X>；使用点 N；审核 (P0 )?a / (P1 )?b / (P2 )?c；核对不一致 k；放行 <是|否>`
空态：使用点 0 → 跳过 C1–C7，仍跑 C4/C8/C9，尾段追加 `C4/C8/C9: ok|red`。
放行：`a = b = k = 0` → 是；否则否。
问题卡 6 列：严重度 / 位置 / 原文 / 判据 / 问题 / 修改意见（按 P0→P2 排序）。
```

- [ ] **Step 3: 核格式**

Run: `rg -n '严重度 / 位置 / 原文 / 判据 / 问题 / 修改意见' skills/reviewing-check-usage/SKILL.md`
Expected: ≥1 行。

- [ ] **Step 4: 提交**

```powershell
git add skills/reviewing-check-usage/SKILL.md
git commit -m "docs: 审查技能输出契约"
```

---

### Task 5: C1 / C2a / C3 与 V-8（B3-c）

**Files:**
- Modify: `skills/reviewing-check-usage/SKILL.md`
- Test: `rg` 判据行 + 人工核

**Interfaces:**
- Consumes: Task 4 的输出
- Produces: 出处类别闭集、档位公式、节点区间
- 认领用例：TC-039, TC-040, TC-041, TC-042, TC-043, TC-044, TC-045, TC-046

- [ ] **Step 1: 写失败检查**

Run: `rg -n 'MAP3' skills/reviewing-check-usage/SKILL.md`
Expected: 0 行。

- [ ] **Step 2: 写三条判据**

```markdown
### C1 必要性
出处类别 ∈ {MAP3, RULE, SELF, PRD}；枚举外判红。PRD 载体不得出现执行性指令行（取数 / 出口 / 引用三类不计）。

### C2a 档位合理
命令档 ≥ 应有档 = max(路径映射档, 节点下限)；高配须同段写理由，否则 P1。

### C3 节点
节点 ∈ {提交, 批出口, 送审, 交付}；提交 L2–L4 / 批出口 L3–L4 / 送审与交付 = L4；越界判 P1。
```

- [ ] **Step 3: 核三处**

Run: `rg -n 'C1 必要性|C2a 档位合理|C3 节点' skills/reviewing-check-usage/SKILL.md`
Expected: 3 行。

- [ ] **Step 4: 提交**

```powershell
git add skills/reviewing-check-usage/SKILL.md
git commit -m "docs: C1/C2a/C3 判据"
```

---

### Task 6: C2b / C5 / C6 / C7 / C9 与 C4/C8 反证（B3-d）

**Files:**
- Modify: `skills/reviewing-check-usage/SKILL.md`
- Test: `rg` 判据行 + 两条夹具

**Interfaces:**
- Consumes: Task 5 的判据
- Produces: 删除/降档、可判、取证、去重、复算、反证
- 认领用例：TC-047, TC-048, TC-049, TC-050, TC-051, TC-052, TC-053, TC-054, TC-055, TC-056, TC-057

- [ ] **Step 1: 写失败检查**

Run: `rg -n '### C4 / C8' skills/reviewing-check-usage/SKILL.md`
Expected: 0 行。

- [ ] **Step 2: 写五条判据与 C4/C8**

```markdown
### C2b 删降档
diff 的 `-` 行删/降档，须同 diff 有替代命令或删因，否则 P1。

### C5 可判
命令原文 + 退出码或末行；L1/L2 可只给命令；「确保通过」判 P2。

### C6 取证
六字段：命令 / 实际执行档 / 改动路径集 / 申报人 / 时点 / 依据；缺字段 P2，路径集不覆盖 diff 判 P1。

### C7 去重
同文件同节点 ≤1 条；跨载体同键走凭证载体数组；正文不写跨文件指针。

### C9 凭证可复算
五元组重算 sha1 = key、载体原文含命令、commit 是 HEAD 祖先；任一不满足 P1。

### C4 / C8
C4：命令名不在 `package.json` scripts → P0。
C8：`scripts/**` 内 spawn `npm run check` / `check-all.mjs` → P0。
```

- [ ] **Step 3: 两条反证夹具**

C4：在 `docs/superpowers/specs/__tmp_c4_probe.md` 写 `npm run check:nonexist` → 审查判 P0；跑完删文件。
C8：在 `scripts/__tmp_c8_probe.test.mjs` 写 `spawnSync('npm run check')` → 判 P0；跑完删文件。
Expected: 两条均 P0；`git status --porcelain` 为空。

- [ ] **Step 4: 提交**

```powershell
git add skills/reviewing-check-usage/SKILL.md
git commit -m "docs: C2b–C9 判据与 C4/C8 反证"
```

---

### Task 7: 键与凭证沿用（B3-e）

**Files:**
- Modify: `skills/reviewing-check-usage/SKILL.md`
- Create: `docs/reports/check-keys.jsonl`（运行时追加，首行可在实测时生成）
- Test: 人工核同键沿用 + 凭证行

**Interfaces:**
- Consumes: Task 6 的 C9
- Produces: key 算法、凭证字段、沿用规则
- 认领用例：TC-058, TC-059, TC-060, TC-061, TC-062, TC-063

- [ ] **Step 1: 写失败检查**

Run: `rg -n '沿 用|沿用' skills/reviewing-check-usage/SKILL.md`
Expected: 0 行。

- [ ] **Step 2: 写键与凭证**

```markdown
## 键与凭证
key = sha1(UTF-8(normalize(命令 + 节点 + 出处类别 + 应有档 + 证据形态)))
normalize：trim → 压空白 → 去反引号 → 英文小写 → 全角转半角 → 参数排序。
凭证：`docs/reports/check-keys.jsonl`，一行一次审核；字段 key / 载体[] / 五元组 / 出处具体值 / 实际执行档 / 改动路径集[] / 申报人 / 依据 / status(pass|fail) / stale / verdict / at / commit。
沿用：同键且 status=pass → 记「沿用」；fail 不沿用；同键多行取文件末行。
```

- [ ] **Step 3: 核字段**

Run: `rg -n 'normalize|check-keys.jsonl' skills/reviewing-check-usage/SKILL.md`
Expected: 各 ≥1 行。

- [ ] **Step 4: 提交**

```powershell
git add skills/reviewing-check-usage/SKILL.md
git commit -m "docs: 键与凭证沿用规则"
```

---

### Task 8: 存量与单文件豁免（B3-f）

**Files:**
- Modify: `skills/reviewing-check-usage/SKILL.md`
- Test: `rg` 行数

**Interfaces:**
- Consumes: Task 7 的凭证
- Produces: 存量不回填、`check-keys.jsonl` 单文件豁免
- 认领用例：TC-064, TC-065, TC-066, TC-067, TC-068

- [ ] **Step 1: 写失败检查**

Run: `rg -n '单文件豁免' skills/reviewing-check-usage/SKILL.md`
Expected: 0 行。

- [ ] **Step 2: 写两条**

```markdown
## 范围
存量 31 行不回填；只审本次 diff 碰到的使用点。
`docs/reports/check-keys.jsonl` 单文件豁免：只读校验，不取使用点。
```

- [ ] **Step 3: 核存量行数**

Run: `rg -n 'npm run check' skills docs/guide README.md | Measure-Object -Line`
Expected: `.Lines` ≥31。

- [ ] **Step 4: 提交**

```powershell
git add skills/reviewing-check-usage/SKILL.md
git commit -m "docs: 存量与单文件豁免"
```

---

### Task 9: 失败面与输入形态（B3-g）

**Files:**
- Modify: `skills/reviewing-check-usage/SKILL.md`
- Test: `rg` 四条

**Interfaces:**
- Consumes: Task 3 的输入开关
- Produces: 非法输入、worktree、同键折叠、用户否决
- 认领用例：TC-076, TC-077, TC-078, TC-079

- [ ] **Step 1: 写失败检查**

Run: `rg -n '未知 sha|跳过（用户否决）' skills/reviewing-check-usage/SKILL.md`
Expected: 0 行。

- [ ] **Step 2: 写四条失败面**

```markdown
## 失败面
- 输入非法：未知 sha / 区间端点 / 路径 → 退出码 ≠ 0，stderr 含原因。
- `--worktree` 默认关：不加开关只审已提交改造。
- 同键多行：取文件末行（同 at 取靠后行）。
- 用户否决：记 `跳过（用户否决）`，不写凭证行。
```

- [ ] **Step 3: 核四条**

Run: `rg -n '未知 sha|--worktree 默认关|文件末行|跳过（用户否决）' skills/reviewing-check-usage/SKILL.md`
Expected: 4 行。

- [ ] **Step 4: 提交**

```powershell
git add skills/reviewing-check-usage/SKILL.md
git commit -m "docs: 失败面与输入形态"
```

---

### Task 10: B4 全链实测 + B5 转 rule 评估

**Files:**
- Create: `docs/devworkflows/<任务>/gate-record.md`（真实任务目录）
- Modify: `docs/reports/check-keys.jsonl`（追加）
- Test: 全链审查 + `npm run check`

**Interfaces:**
- Consumes: Task 1–9 全部
- Produces: `n_dup` / `k` / 凭证行数；B5 用户裁定
- 认领用例：TC-069, TC-070, TC-071, TC-072, TC-073, TC-074, TC-075

- [ ] **Step 1: 选真实任务并出 spec 表**

在真实任务 spec 里按 Task 1 的表头写一条使用点；跑 `reviewing-check-usage --path <spec>` → 0 条。

- [ ] **Step 2: skill 侧落文并再审**

skill 写同一命令/节点/出处；跑 `reviewing-check-usage --path <skill>` → 记「沿用」，凭证只增 1 行。

- [ ] **Step 3: 交付审查与回滚**

跑 `reviewing-check-usage --range <B 起点>..HEAD` → 全链 0 P0；记录 `n_dup` / `k` / 凭证行数。
回滚：`git revert` 本次凭证提交 → 行数回落；重审仍放行；临时产物不入库。

- [ ] **Step 4: B5 评估**

向用户提「转 / 不转 rule」；无裁定不得建 rule。把裁定写进 PRD §7 遗留。

- [ ] **Step 5: 交付门与提交**

Run: `npm run check 2>&1 | Select-Object -Last 1`
Expected: `check 全部通过`。

```powershell
git add docs/devworkflows docs/reports/check-keys.jsonl
git commit -m "docs: B4 全链实测记录"
```

---

## 附录 A 用例与验收命令

| 用例 | 验收命令 | 期望 |
|---|---|---|
| TC-001 | `rg -n '已定稿' docs/prd/20261207222832-npm-check-tier-governance/index.md` | 命中 1 行 |
| TC-002 | `reviewing-check-usage --path docs/prd/20261207222832-npm-check-tier-governance/index.md` | 该行判 P1 |
| TC-003 | `reviewing-check-usage --path docs/prd/20261207222832-npm-check-tier-governance/index.md` | 取数方式列 0 条 |
| TC-004 | `reviewing-check-usage --path docs/prd/20261207222832-npm-check-tier-governance/index.md` | 出口/验收判据 0 条 |
| TC-005 | `reviewing-check-usage --path docs/prd/20261207222832-npm-check-tier-governance/index.md` | 引用原文 0 条 |
| TC-006 | `reviewing-check-usage --path docs/prd/20261207222832-npm-check-tier-governance/index.md` | 改写原文判 P1 |
| TC-007 | `reviewing-check-usage --path docs/prd/20261207222832-npm-check-tier-governance/index.md` | 方案描述行判 P1 |
| TC-008 | `rg -n 'check 使用点表' skills/designing-testcase-first/assets/spec-template.md` | ≥1 行 |
| TC-009 | `rg -n '命令 / 节点 / 出处' skills/designing-testcase-first/assets/spec-template.md` | ≥1 行 |
| TC-010 | `rg -n '应有档' skills/designing-testcase-first/assets/spec-template.md` | 命中行含「只读」 |
| TC-011 | `rg -n '设计档' skills/designing-testcase-first/assets/spec-template.md` | 命中 L3 |
| TC-012 | `rg -n 'check 使用点表.*应有档只读' skills/designing-testcase-first/references/tiers.md` | ≥1 行 |
| TC-013 | `rg -n 'check 使用点表' skills/designing-testcase-first/references/tiers.md` | 行号 ∈ [35,41] |
| TC-014 | `rg -n 'check 使用点表' skills/designing-testcase-first/SKILL.md` | ≥1 行且 ≥42 |
| TC-015 | `rg -n 'reviewing-check-usage' skills/writing-prd/SKILL.md` | ≥1 行且 ≥69 |
| TC-016 | `rg -n 'reviewing-check-usage' skills/designing-testcase-first/SKILL.md` | 0 行 |
| TC-017 | `rg -n 'check 使用点表' skills/designing-testcase-first/references/tiers.md` | 行号 ∈ [35,41] |
| TC-018 | `rg -n 'reviewing-check-usage' skills/carrier-conventions/SKILL.md` | ≥1 行且 ≥54 |
| TC-019 | `rg -n 'reviewing-check-usage' skills/dev-workflow/references/stage-3-implementation.md` | ≥1 行且 ≥11 |
| TC-020 | `rg -n 'reviewing-check-usage' skills/writing-prd/SKILL.md` | 命中行含节点词 |
| TC-021 | `rg -n 'reviewing-check-usage' skills/carrier-conventions/SKILL.md` | 命中行含节点词 |
| TC-022 | `rg -n 'reviewing-check-usage' skills/dev-workflow/references/stage-3-implementation.md` | 命中行含节点词 |
| TC-023 | `rg -n 'reviewing-check-usage' skills/writing-prd/SKILL.md` | 使用点只加 1 |
| TC-024 | `Test-Path skills/reviewing-check-usage/SKILL.md` | `True` |
| TC-025 | `scs check skills --root . --manifest skilldependencies/manifest.json --json` | `"findings": []` |
| TC-026 | `rg -o 'C[1-9]' skills/reviewing-check-usage/SKILL.md \| Sort-Object -Unique` | 9 项 |
| TC-027 | `rg -n 'C5 可判' skills/reviewing-check-usage/SKILL.md` | ≥1 行 |
| TC-028 | `rg -n 'validating-check-x' skills/reviewing-check-usage/SKILL.md` | 0 行 |
| TC-029 | `rg -n 'reviewing-check-usage' skilldependencies/manifest.json docs/guide/skills/README.md` | 两处各 ≥1 |
| TC-030 | `Test-Path skilldependencies/reviewing-check-usage.json` | `True` |
| TC-031 | `rg -n 'reviewing-check-usage' docs/guide/skills/README.md` | ≥1 行 |
| TC-032 | `rg -n 'check-usage 审查' skills/reviewing-check-usage/SKILL.md` | ≥1 行 |
| TC-033 | 人工判（审计）：跑空态样例 | 尾段含 `C4/C8/C9` |
| TC-034 | 人工判（审计）：跑有责样例 | 匹配四段正则 |
| TC-035 | 人工判（审计）：缺段样例 | 判红 |
| TC-036 | `rg -n '严重度 / 位置 / 原文 / 判据 / 问题 / 修改意见' skills/reviewing-check-usage/SKILL.md` | ≥1 行 |
| TC-037 | 人工判（审计）：乱序问题卡 | 判红 |
| TC-038 | `rg -n '修改意见' skills/reviewing-check-usage/SKILL.md` | ≥1 行 |
| TC-039 | `rg -n '出处：' skills/writing-prd/SKILL.md` | 每行命中 |
| TC-040 | `rg -n '出处：' skills/writing-prd/SKILL.md` | 0 行 |
| TC-041 | `rg -n 'MAP3\|RULE\|SELF\|PRD' tmp/tc-fixture/TC-041/skills/x/SKILL.md` | 枚举外判红 |
| TC-042 | `rg -n 'SELF' skills/reviewing-check-usage/SKILL.md` | ≥1 行 |
| TC-043 | `rg -n '出处：' skills/writing-prd/SKILL.md` | 缺节点判红 |
| TC-044 | 人工判（审计）：交付 + `check:impact` | 判 P1 |
| TC-045 | 人工判（审计）：提交 + `check:impact` | 判绿 |
| TC-046 | 人工判（审计）：送审 + `check:quick` | 判 P1 |
| TC-047 | `Test-Path docs/superpowers/specs/__tmp_c4_probe.md` | `False`（跑完） |
| TC-048 | `Test-Path scripts/__tmp_c8_probe.test.mjs` | `False`（跑完） |
| TC-049 | `git status --porcelain` | 空 |
| TC-050 | 人工判（审计）：`skills/**` 写 L4 无理由 | 判 P1 |
| TC-051 | 人工判（审计）：同段有理由 | 不判 |
| TC-052 | `git diff -U0 HEAD~1..HEAD -- skills` | 删档无删因判 P1 |
| TC-053 | 人工判（审计）：「确保通过」 | 判 P2 |
| TC-054 | 人工判（审计）：缺改动路径集 | 判 P2 |
| TC-055 | 人工判（审计）：路径集不覆盖 diff | 判 P1 |
| TC-056 | 人工判（审计）：同文件同节点两条 | 判 P2 |
| TC-057 | 人工判（审计）：改了五元组 | 判 P1 |
| TC-058 | `rg -n '沿用' tmp/tc-fixture/TC-058/skill-review-output.md` | ≥1 行 |
| TC-059 | `rg -c '"status":"pass"' docs/reports/check-keys.jsonl` | ≥1 |
| TC-060 | 人工判（审计）：fail 键 | 不沿用 |
| TC-061 | 人工判（审计）：证据形态变化 | 键变重审 |
| TC-062 | 人工判（审计）：键碰撞 | 不误沿用 |
| TC-063 | 人工判（审计）：needs_manual | 不查凭证 |
| TC-064 | `rg -n 'npm run check' skills docs/guide README.md \| Measure-Object -Line` | ≥31 |
| TC-065 | `git diff -U0 <b_baseline>..HEAD -- skills` | 语义未变条数 0 |
| TC-066 | 人工判（审计）：存量未被碰 | 不审 |
| TC-067 | `rg -n 'npm run check' skills docs/guide README.md \| Measure-Object -Line` | 下降判红 |
| TC-068 | 人工判（审计）：`check-keys.jsonl` | 不取使用点 |
| TC-069 | `reviewing-check-usage --range <B 起点>..HEAD` | 0 P0 |
| TC-070 | `rg -c '.' docs/reports/check-keys.jsonl` | ≥1 |
| TC-071 | `git revert` 后 `rg -c '.' docs/reports/check-keys.jsonl` | 行数回落 |
| TC-072 | 人工判（审计）：凭证缺失 | exit 0 |
| TC-073 | `git status --porcelain` | 空 |
| TC-074 | `rg -n 'B5' docs/prd/20261207222832-npm-check-tier-governance/index.md` | ≥1 行 |
| TC-075 | 人工判（审计）：未裁定先建 rule | 判红 |
| TC-076 | `reviewing-check-usage --commit deadbeef` | 退出码 ≠ 0 |
| TC-077 | `reviewing-check-usage --path skills` | 不含未提交行 |
| TC-078 | 人工判（审计）：同键先 pass 后 fail | 不沿用 |
| TC-079 | 人工判（审计）：用户否决 | 含「跳过（用户否决）」 |
