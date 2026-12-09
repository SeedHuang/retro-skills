# spec-testcase-gate 并入 designing-testcase-first 实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `spec-testcase-gate` 按研究稿 §3.5 筛出的 11 条细则并入 `designing-testcase-first`，删除旧技能并同批更新登记面，使 13 条验收判据（V-1 至 V-13）全绿。

**Architecture:** 先建新载体 `references/binding-check.md`（11 条，第 2 条只写增量），再改 designing 正文与模板（门 1 单源、阈值 `≤3`、C 方案触发面、清 `check-plan`），然后删 gate 目录与依赖件并同步 manifest / 指南 / 台账，最后全量验收并写 `acceptance.md`。每批一个 commit，批内可独立回滚。

**Tech Stack:** Markdown 技能资产；PowerShell 5 + `rg` 验收命令；`npm run check` 全量门；`scs doc name` 命名门。

**Spec:** `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md`（全量 / N=3）
**Testcase:** `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md`（41 条：正 15 / 负 18 / 边 8）
**PRD:** `docs/prd/20261208144024-spec-testcase-gate-merge/index.md`
**台账：** `docs/devworkflows/20261208144024-spec-testcase-gate-merge/gate-record.md`（T0 建）

## 全局约束

- 每批一个 commit，不 push；批内先改后跑验收命令，红了就地修，不进下一批。
- 只改三个活目录：`skills/`、`skilldependencies/`、`docs/guide/`；`docs/testRefFiles/**` 与 `data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` 0 diff。
- 11 条细则不增不减；第 2 条只写「≠ spec 作者 ≠ 施工者」，不重抄「编写者 / 独立性声明」。
- 单行 TC 上限统一 `≤3`；触发面按 C 方案（进 plan 的 spec 都走本流程，标「探索稿」的 spike 免绑定、不进 plan）。
- 迁入文本不出现「议会」，送审对象写 `light-review-panel`；不出现 `10 条`、`check-plan`、仓外路径。
- 纠偏只改同一份 spec / 同一份 testcase，不建 `-v2`。

---

### Task 0: 登记（current.json + gate-record）

**Files:**
- Modify: `docs/superpowers/plans/current.json`
- Create: `docs/devworkflows/20261208144024-spec-testcase-gate-merge/gate-record.md`

**Interfaces:**
- Produces: `current.json` 中 `id=spec-testcase-gate-merge` 的条目；gate-record 六列表头与 ① 行。

- [ ] **Step 1: 在 `current.json` 的 `plans` 数组首位加一条**

```json
{
  "id": "spec-testcase-gate-merge",
  "title": "spec-testcase-gate 并入 designing-testcase-first",
  "status": "进行中",
  "plan": "docs/superpowers/plans/2026-12-08-spec-testcase-gate-merge.md",
  "prd": "docs/prd/20261208144024-spec-testcase-gate-merge/index.md",
  "spec": "docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md",
  "testcase": "docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md"
}
```

- [ ] **Step 2: 建 `gate-record.md`，六列表头固定**

```markdown
# gate-record：spec-testcase-gate 并入 designing-testcase-first

> plan = `docs/superpowers/plans/2026-12-08-spec-testcase-gate-merge.md`
> spec = `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md`
> testcase = `docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md`
> PRD = `docs/prd/20261208144024-spec-testcase-gate-merge/index.md`

| 段 | 出口判据（逐条） | 核了什么（命令输出首行 或 path:line） | 申报人 | 签字人 | 结论 |
|---|---|---|---|---|---|
| ① | PRD 已定稿：Q-1 至 Q-4 全裁、待裁 0 | `docs/prd/20261208144024-spec-testcase-gate-merge/index.md:3` 原文 `> **状态**：已定稿`；§0 四行均为「已裁」 | 主 agent | 用户 | 过 |
| ② | spec + testcase 已送审并通过 | `.session/reviews/2026-12-08-panel-spec-gate-merge/submission.md` 三方签字三行齐 | 主 agent | 审计 | 过 |
| ③ | plan 门：TC 全集 − 附录 A 认领 = ∅ | 附录 A 41 行；`missing 0`（Task 4 复跑） | 主 agent | 审计 | 未到（Task 4 回填） |
| ④ | 交付审计：V-1 至 V-13 全过、`npm run check` 绿 | `docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md` 十三条全过 | 主 agent | 审计 | 未到（Task 4 回填） |
| ⑤ | 交付签字：历史件与冻结件 0 diff、登记面 16→15 | `git status --porcelain -- docs/testRefFiles data/docgen/models/rules/jsons/evidence-before-conclusion/eval/answers.json` 空输出；manifest `15 false` | 主 agent | 用户 | 未到（Task 4 回填） |
```

- [ ] **Step 3: 跑结构门**

Run: `node scripts/common/tools/check-impact.mjs --quick`
Expected: `impact 通过`

- [ ] **Step 4: 提交**

```bash
git add docs/prd/20261208144024-spec-testcase-gate-merge/index.md docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design.md docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md docs/superpowers/plans/2026-12-08-spec-testcase-gate-merge.md docs/superpowers/plans/current.json docs/devworkflows/20261208144024-spec-testcase-gate-merge/gate-record.md
git commit -m "chore(plan): register spec-testcase-gate-merge"
```

---

### Task 1: B0 —— 建 `binding-check.md`（V-1、V-13）

**Files:**
- Create: `skills/designing-testcase-first/references/binding-check.md`

**Interfaces:**
- Produces: 11 个 `##` 小节，标题与关键词固定，供 Task 2 的指针引用。

- [ ] **Step 1: 写文件，全文如下（一字不改地落盘）**

```markdown
# 绑定检查：spec 与 testcase 的 11 条细则

> 来源：研究稿 §3.5 的 11 条（课题稿在 `docs/research/` 下，目录名含旧技能名，故此处不写全路径）。
> 适用范围：`docs/superpowers/specs/` 下的 spec；任何要进 plan 的 spec（含存量修订）都走本流程。
> 落点白名单与门 1 判据仍以 `references/tiers.md` 为准，本文件不重抄。

## 1 命名

与 spec 同目录；文件名 = spec 去掉 `.md` 后加 `-testcase.md`。

## 2 编写者三方不等

编写者 ≠ spec 作者 ≠ 施工者。编写者 / 独立性声明的必备要求见 `references/tiers.md`。

## 3 spec 外链

spec 的测试节只写「测什么 / 为什么」，并写「测试用例文件：`<路径>`」；不内联用例。

## 4 缺 testcase 不得送审、不得进 plan

spec 与 testcase 作为一件交付物送 `light-review-panel`；缺 testcase 不得送审、不得进 plan。

## 5 落点白名单

落点须指向本任务交付物（`skills/` / `src/` / `scripts/` / `data/` / `skilldependencies/` / `docs/reports/` / `docs/guide/` / `docs/devworkflows/` / `README.md`），不得指向 `docs/superpowers/specs/` 或本 pair 自身。

## 6 无子代理降级

无子代理环境只能产出草稿并在文件头标「降级模式（角色卡内联）」，不得定稿。

## 7 来源不豁免

子代理、脚本、模板、AI 生成的 spec 与用例同样要过绑定检查。

## 8 留痕写数字

对表结果写「差集 0、TC n 条、S m 行」，不写「已核」。

## 9 触发插点

写 / 改 spec、送审前、进 plan 前、评审发现无 testcase 时打回。任何要进 plan 的 spec（含存量修订）都走本流程；文件头标「探索稿」的 spike 免绑定、不进 plan。

## 10 正例 / 反例

正例：spec 与 testcase 同批产出，测试节外链用例文件。反例：spec 写完直接进 plan；作者顺手写用例；在 spec 里内联用例表。

## 11 冲突裁决

与「先 spec 后补测试」「这次先快速交付」「用例由 spec 作者顺手写」冲突时，以本条为准。
```

- [ ] **Step 2: 跑 B0 出口**

Run: `(rg -n "^## " skills/designing-testcase-first/references/binding-check.md).Count` → `11`
Run: `(rg -n "议会" skills/designing-testcase-first).Count` → `0`
Run: `(rg -n "light-review-panel" skills/designing-testcase-first/references/binding-check.md).Count` → `≥1`
Expected: 11 / 0 / ≥1

- [ ] **Step 3: 提交**

```bash
git add skills/designing-testcase-first/references/binding-check.md
git commit -m "docs(designing): add binding-check with 11 rules"
```

---

### Task 2: B1 —— 改 designing 正文与模板（V-2、V-3、V-4、V-9、V-10）

**Files:**
- Modify: `skills/designing-testcase-first/SKILL.md`
- Modify: `skills/designing-testcase-first/references/tiers.md`
- Modify: `skills/designing-testcase-first/assets/spec-template.md`

**Interfaces:**
- Consumes: Task 1 的 `references/binding-check.md`。
- Produces: 门 1 单源、阈值 `≤3`、C 方案触发面、正文指针。

- [ ] **Step 1: `SKILL.md` 协作面删 gate 行，指针补两项**

把协作面表里的 `| \`spec-testcase-gate\` | testcase 命名与六条绑定判据（第 6 条为覆盖闭合） |` 整行删除。

在指针清单（`references/tiers.md` 那组）追加两行：

```markdown
- 绑定检查 11 条 → `references/binding-check.md`
- spec 骨架的 S 条款表 → `assets/spec-template.md` §2.1
```

- [ ] **Step 2: `SKILL.md` 门 1 段收敛为指针**

把「### 门 1 判据（五条，逐条对表）」整节替换为：

```markdown
### 门 1 判据

门 1 的判据与核对口径只在 `references/tiers.md` 定义一次；本节不再复写。门 1 过 = 四个方向差集全空，核对记录写进送审说明。
```

同时把验证节里「判据见下节「门 1 判据（五条）」」改为「判据见 `references/tiers.md` 门 1 段」。

- [ ] **Step 3: `tiers.md` 门 1 段补阈值并保留唯一措辞**

把以 `**门 1（覆盖闭合，三档共用，逐条对表）**：` 开头的那一段里「四个方向对完，差集非空即红。」改为：

```markdown
四个方向对完，差集非空即红；每行 S 挂 TC 且单行 ≤3 条。核对记录（对表结果 + 谁核）写进送审说明。
```

- [ ] **Step 4: `spec-template.md` 去重并改阈值**

把注释块里以「四条硬判据（对完差集非空即不合格）：」开头的那一段整段改为：

```markdown
门 1 判据见 `references/tiers.md`；本模板只保留表结构。
```

把「单行挂 TC 不超过 10 条」改为「单行挂 TC 不超过 3 条」。

- [ ] **Step 5: `SKILL.md` 修 `check-plan` 陈旧句**

把「由 `check-plan.mjs map` 机械兜底」改为「由人工对表兜底（原 `check-plan.mjs` 已随 `dev-workflow` 归档）」。

`tiers.md` 两处 `check-plan` 分别改为：

- 「机械判据（原 `check-plan.mjs map`）已随 `dev-workflow` 于 2026-12-08 归档到仓外」→「机械判据已随 `dev-workflow` 于 2026-12-08 归档到仓外」；
- 「（`check-plan map` 报 `missing 0 dangling 0`）」→「（人工对表报 `missing 0 dangling 0`）」。

- [ ] **Step 6: `SKILL.md` description 与正文写 C 方案**

description 末尾追加：

```text
任何要进 plan 的 spec（含存量修订）都走本流程；文件头标「探索稿」的 spike 免绑定、不进 plan。
```

在「它做什么」段末尾追加同一句（逐字相同）。

- [ ] **Step 7: 跑 B1 出口**

Run: `(rg -n "差集非空即" skills/designing-testcase-first).Count` → `1`
Run: `(rg -n "10 条" skills/designing-testcase-first).Count` → `0`
Run: `(rg -n "单行 ≤3 条" skills/designing-testcase-first).Count` → `≥1`
Run: `(rg -n "check-plan" skills/designing-testcase-first).Count` → `0`
Run: `(rg -n "binding-check" skills/designing-testcase-first/SKILL.md).Count` → `≥1`
Run: `(rg -n "S 条款表" skills/designing-testcase-first/SKILL.md).Count` → `≥1`
Run: `(rg -n "要进 plan" skills/designing-testcase-first/SKILL.md).Count` → `≥2`
Run: `(rg -n "探索稿" skills/designing-testcase-first/SKILL.md).Count` → `≥2`
Expected: 1 / 0 / ≥1 / 0 / ≥1 / ≥1 / ≥2 / ≥2

- [ ] **Step 8: 提交**

```bash
git add skills/designing-testcase-first/SKILL.md skills/designing-testcase-first/references/tiers.md skills/designing-testcase-first/assets/spec-template.md
git commit -m "docs(designing): single-source gate 1 and adopt C-plan trigger"
```

---

### Task 3: B2 —— 删旧与切登记面（V-5、V-6、V-8、V-11、V-12）

**Files:**
- Delete: `skills/spec-testcase-gate/SKILL.md`、`skills/spec-testcase-gate/references/gate.md`
- Delete: `skilldependencies/spec-testcase-gate.json`
- Modify: `skilldependencies/manifest.json`
- Modify: `docs/guide/skills/README.md`
- Modify: `docs/guide/rules/README.md`
- Modify: `skills/designing-testcase-first/assets/spec-template.md`（命名改本地）

**Interfaces:**
- Consumes: Task 1 载体、Task 2 正文改写。

- [ ] **Step 1: 模板命名改本地**

把「命名按 `spec-testcase-gate` 判据 1」改为「命名按 `references/binding-check.md` 第 1 条」。

- [ ] **Step 2: 删旧技能与依赖件**

```bash
git rm -r skills/spec-testcase-gate
git rm skilldependencies/spec-testcase-gate.json
```

- [ ] **Step 3: manifest 移除条目**

从 `skilldependencies/manifest.json` 的 `skills` 数组删掉 `"spec-testcase-gate"`，数组剩 15 项。

- [ ] **Step 4: 技能指南改 5 处并重编号**

- `docs/guide/skills/README.md:18` 删 mermaid 节点 `SG[...]` 及其两条虚线边；
- `:64` 套系表删 `spec-testcase-gate`；
- `:80`、`:94` 两张依赖表各删一行；
- `:175` 第 11 节整节删除；
- 原第 12 至 16 节标题编号各减 1（12→11、13→12、14→13、15→14、16→15）。

- [ ] **Step 5: 规则台账改指**

`docs/guide/rules/README.md:25` 改为（不得再出现旧技能名，否则 V-6 不为 0）：

```markdown
| 原 gate 技能（绑定检查） | **已并入（2026-12-08）** → `skills/designing-testcase-first/references/binding-check.md` |
```

- [ ] **Step 6: 跑 B2 出口**

Run: `Test-Path skills/spec-testcase-gate` → `False`
Run: `Test-Path skilldependencies/spec-testcase-gate.json` → `False`
Run: `node -e "const m=require('./skilldependencies/manifest.json');console.log(m.skills.length, m.skills.includes('spec-testcase-gate'))"` → `15 false`
Run: `(rg -n "spec-testcase-gate" skills skilldependencies docs/guide).Count` → `0`
Run: `node --test skilldependencies/test/validate.test.mjs` → `# fail 0`
Run: `node --test src/docgen/builders/agents/test/dev-workflow-registry.test.ts` → `# fail 0`
Run: `((Get-Content docs/guide/skills/README.md) -match "^### \d+\.").Count` → `15`
Run: `(rg -n "^### 16\." docs/guide/skills/README.md).Count` → `0`
Run: `(rg -n "designing-testcase-first" docs/guide/rules/README.md).Count` → `≥1`
Expected: False / False / `15 false` / 0 / `# fail 0` / `# fail 0` / 15 / 0 / ≥1

- [ ] **Step 7: 提交**

```bash
git add -A skills/spec-testcase-gate skilldependencies docs/guide skills/designing-testcase-first
git commit -m "chore(skills): merge spec-testcase-gate into designing-testcase-first"
```

---

### Task 4: B3 —— 全量验收与留痕（V-7、V-1 至 V-13）

**Files:**
- Create: `docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md`
- Modify: `docs/devworkflows/20261208144024-spec-testcase-gate-merge/gate-record.md`（③④⑤ 行）

**Interfaces:**
- Consumes: Task 1–3 的交付态。

- [ ] **Step 1: 逐条跑 V-1 至 V-13**

命令与期望逐字见 spec §4；把每条的结果抄进 `acceptance.md`。

- [ ] **Step 2: 写 `acceptance.md`**

做法：从 spec §4 的 V-1 至 V-13 表格整段复制到 `acceptance.md`，保留「编号 / 判据 / 机判方式」三列，在末尾加「结果」列并逐行填本次实跑输出；文件头写执行日期、执行人与判据源路径；文件末行写「对表结果：TC 41 条、S 17 行、差集 0」。文件里不得出现「已核」，只写命令与输出。

- [ ] **Step 3: 跑全量门**

Run: `npm run check`
Expected: 末行 `check 全部通过`，exit 0

- [ ] **Step 4: 回填 gate-record**

③ 行填「附录 A 41 行；missing 0」+ 命令输出；④ 行填 `acceptance.md` 十三条全过 + `npm run check` 末行；⑤ 行填 `git status` 空输出与 `15 false`；三行结论改「过」。

- [ ] **Step 5: 跑 plan 认领闭合**

Run: `node -e "const fs=require('fs');const tc=fs.readFileSync('docs/superpowers/specs/2026-12-08-spec-testcase-gate-merge-design-testcase.md','utf8');const pl=fs.readFileSync('docs/superpowers/plans/2026-12-08-spec-testcase-gate-merge.md','utf8');const a=new Set([...tc.matchAll(/TC-\d{3}/g)].map(m=>m[0]));const b=new Set([...pl.matchAll(/TC-\d{3}/g)].map(m=>m[0]));const miss=[...a].filter(x=>!b.has(x));console.log('cases',a.size,'mapped',b.size,'missing',miss.length,miss.join(','))"`
Expected: `cases 41 mapped 41 missing 0`

- [ ] **Step 6: 提交**

```bash
git add docs/reports/acceptance/20261208155822-spec-testcase-gate-merge/acceptance.md docs/devworkflows/20261208144024-spec-testcase-gate-merge/gate-record.md docs/superpowers/plans/current.json
git commit -m "docs(gate): record acceptance for spec-testcase-gate merge"
```

---

## 附录 A TC → Task 映射（首列用例 ID，第二列验收命令，第三列实现 / 执行 Task）

| TC | 验收命令 | 实现 / 执行 |
|---|---|---|
| TC-001 | V-1：`Test-Path skills/designing-testcase-first/references/binding-check.md` → `True`；`rg "^## "` → `11` | T1 / T1 |
| TC-002 | 11 条关键词逐条 `rg` → 各 `≥1` | T1 / T1 |
| TC-003 | V-13：`rg "议会"` → `0`；`rg "light-review-panel"` → `≥1` | T1 / T1 |
| TC-004 | `rg "不得进 plan"` → `≥1` 且 `rg "light-review-panel"` → `≥1` | T1 / T1 |
| TC-005 | 副本少一节：`rg "^## "` → `10` ≠ `11` → 判红 | T1 / T1 |
| TC-006 | 副本多一节：`rg "^## "` → `12` ≠ `11` → 判红 | T1 / T1 |
| TC-007 | 副本含「议会」：`rg "议会"` → `≥1` → 判红 | T1 / T1 |
| TC-008 | 副本重抄「编写者 / 独立性声明」→ `≥1` → 判红；真件 0 | T1 / T1 |
| TC-009 | 副本补 `≤10` → `≥1` 判红；真件 `10 条`/`≤10` 均 0 | T2 / T2 |
| TC-010 | 副本搬落后条 → `≥1` 判红；真件 0 | T1 / T1 |
| TC-011 | V-2：`rg "差集非空即"` → `1` | T2 / T2 |
| TC-012 | 副本注入 3 处 → `3` ≠ `1` → 判红 | T2 / T2 |
| TC-013 | V-3：`rg "10 条"` → `0`；`rg "单行 ≤3 条"` → `≥1` | T2 / T2 |
| TC-014 | 副本补 `10 条` → `1` ≠ `0` → 判红 | T2 / T2 |
| TC-015 | V-4：`rg "进 plan"`、`rg "探索稿"` 各 `≥1`；frontmatter 断言 exit 0 | T2 / T2 |
| TC-016 | 副本删 frontmatter「探索稿」→ 全文仍过、frontmatter 断言 exit 1 | T2 / T2 |
| TC-017 | 副本删全部「探索稿」→ `rg` → `0` 判红 | T2 / T2 |
| TC-018 | V-9：`rg "binding-check"`、`rg "S 条款表"` 各 `≥1` | T2 / T2 |
| TC-019 | 副本删「S 条款表」→ `0` 判红；真件 `≥1` | T2 / T2 |
| TC-020 | V-10：`rg "check-plan"` → `0` | T2 / T2 |
| TC-021 | 副本补 `check-plan.mjs map` → `1` ≠ `0` 判红 | T2 / T2 |
| TC-022 | V-5：目录/依赖件 `False`；manifest `15 false`；指南 0 | T3 / T3 |
| TC-023 | 副本 manifest 补回 gate → `16 true` 判红 | T3 / T3 |
| TC-024 | V-6：`rg "spec-testcase-gate" skills skilldependencies docs/guide` → `0` | T3 / T3 |
| TC-025 | 副本指南留 1 处 → `1` ≠ `0` 判红 | T3 / T3 |
| TC-026 | 副本补协作面 gate 行 → `≥1` 判红 | T3 / T3 |
| TC-027 | 副本补模板 gate 名 → `≥1` 判红 | T3 / T3 |
| TC-028 | V-8：`node --test skilldependencies/test/validate.test.mjs` → `# fail 0` | T3 / T3 |
| TC-029 | 副本 manifest 少一项 → `diff 14 15` exit 1 | T3 / T3 |
| TC-030 | V-11：指南 15 节、无 16 节 | T3 / T3 |
| TC-031 | 副本补第 16 节 → `16` ≠ `15` 判红 | T3 / T3 |
| TC-032 | 副本删第 11 节不重排 → 连续性断言 exit 1 | T3 / T3 |
| TC-033 | V-12：`rg "designing-testcase-first"` 台账 → `≥1` | T3 / T3 |
| TC-034 | 副本补 `skills/spec-testcase-gate/` → `rg "designing-testcase-first"` → `0` 判红 | T3 / T3 |
| TC-035 | V-7：`npm run check` → 末行 `check 全部通过` | T4 / T4 |
| TC-036 | 副本 16 项清单 vs 15 目录 → `diff 16 15` exit 1 | T4 / T4 |
| TC-037 | 十三条 V 全过；`acceptance.md` 含「TC 41 条 / S 17 行 / 差集 0」且「已核」为 0 | T4 / T4 |
| TC-038 | `docs/` 历史件仍有命中；`git status -- docs` 空输出 | T3 / T4 |
| TC-039 | 冻结件 `git status` 空；`docs/testRefFiles` 命中仍 2 行；`16 个` 快照仍在 | T4 / T4 |
| TC-040 | spec 验收节含三目录扫描参数；载体无 `.trae-cn`/`bak_markdown`/`agent-assets-sync` | T3 / T4 |
| TC-041 | 少扫 `docs/guide` 得 0（判据失能）；补夹具得 `≥1` | T3 / T3 |
