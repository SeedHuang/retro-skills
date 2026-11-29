# 过期逻辑清理 Implementation Plan

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `src/review-ledger/**`、`src/execution-matrix/` 整链（除 `check-agent`）、`src/observation-check/render.ts`、`src/observation-check/data.ts`、`check-case-assert.ts`、`check-quotes.ts`、`assert-pure-move.ts`、`scaffold-seat.ts`、`scripts/common/tools/search.mjs`、`policy/definitions/constraints.ts`、`specTestCaseGate.ts`、`templates/rule.md.tpl`、`docs/testRefFiles/spec-testcase-gate.md`、`models/agents/types/index.ts` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 按已裁定的清单删掉 `d:\Seed\retro-skills` 里「过期且没人用」的逻辑（PRD §2 整链 + §3.2 的 9 条），修好活技能里的 4 类过期指针，并让 `npm run check` 始终为绿。

**Architecture:** 按「批」推进，一批一提交、一批一验绿。每批 = 删文件 → 改连带引用 → 自检（tsc + grep）→ 跑 `npm run check` 对分段数字 → 提交。批 A 最重（19 个文件 + 3 处门禁接线），批 B–E 各只动一小片，批 F 纯改文本指针。

**Tech Stack:** Node 22（原生 TS 执行、`node --test`、零外部依赖）、PowerShell 5.1、git。

**Spec:** `docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md`
**Testcase:** `docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design-testcase.md`

## Global Constraints

- Node >= 22；零外部依赖；不动 `package.json`。
- 不改任何 CLI 参数 / 退出码 / 输出文案；不改 `output/**` 的生成逻辑与字节。
- 不改 `docs/**` 的历史记录结论；PRD 只在末尾**追加**「修订记录」段，附录 A/B 的签字原文一字不动。
- 不删 `src/execution-matrix/check-agent.ts` 及其测试；不删 `src/review-ledger/scripts/run-pilot.ts`。
- 不整删 `src/docgen/models/agents/test/types.test.ts`（只删其中 1 条用例）。
- 不误删 `src/docgen/models/rules/types/index.ts`（同名活文件）。
- 每批结束必须 `npm run check` exit 0 且末行 `check 全部通过`；否则不进下一批。
- 删除用完整路径逐个删，禁止通配。
- `check-markdown-generation.mjs` 被批 C 与批 D 各改一次，一律按内容匹配，不按行号。
- PowerShell 5 不支持 `&&`；命令用 `;` 串联，失败用 `if ($LASTEXITCODE -ne 0) { exit 1 }` 早停。

---

## File Structure

保留 / 删除后的关键结构：

```text
src/execution-matrix/            # 只剩 2 个文件
  check-agent.ts                 # 保留（检 output/agents/*.md）
  check-agent.test.ts            # 保留（36 条）
src/observation-check/           # render.ts 与 data.ts 删
src/docgen/models/agents/
  types/index.ts                 # 删
  test/types.test.ts             # 保留，5 条 → 4 条
src/docgen/models/rules/types/
  index.ts                       # 保留（同名活文件，勿删）
src/docgen/builders/agents/
  components/specTestCaseGate.ts # 删
  templates/rule.md.tpl          # 删
  test/migrate.test.ts           # 删
  check-case-assert.ts           # 删
  check-quotes.ts                # 删
  policy/definitions/constraints.ts  # 删
src/docgen/models/agents/scripts/
  assert-pure-move.ts            # 删
  scaffold-seat.ts               # 删（连带其 test）
scripts/common/tools/search.mjs  # 删（连带其 test）
docs/testRefFiles/
  README.md                      # 改：删 spec-testcase-gate 行、改 :18
  spec-testcase-gate.md          # 删
```

---

### Task 0: 基线快照（不改任何文件）

**Files:** 无改动。

**Interfaces:**
- Consumes: 无
- Produces: 后续各批对照用的 4 个基线数字（`# tests` / `# fail` / src 测试文件数 / `testFiles` 字段值）。

- [x] **Step 1: 确认工作树只有本次两份文档**

```powershell
cd d:\Seed\retro-skills
git status --porcelain
```

Expected: 只有 `?? docs/superpowers/specs/2026-11-29-dead-logic-cleanup-design.md`、`?? …-design-testcase.md`、`?? docs/superpowers/plans/2026-11-29-dead-logic-cleanup.md` 三行（或含 `M docs/superpowers/plans/current.json`）。

- [x] **Step 2: 记录两条基线（条数 + 文件数）**

```powershell
(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count
node --test --test-reporter=tap "**/*.test.mjs" "**/*.test.ts" 2>&1 | Select-String -Pattern '^# (tests|fail) '
node -e "const j=require('./data/ts-baseline.json'); console.log(j.testFiles)"
```

Expected: `80`；`# tests 1564` 与 `# fail 0`；`80`。若实测不是这三个值，把 §3.2 的分段数字整体平移后再继续（判据是「减少量 = 65」）。

- [x] **Step 3: 确认门禁本来就绿**

```powershell
npm run check; "exit=$LASTEXITCODE"
```

Expected: `exit=0`，正文含 `check 全部通过`。若本来红，先停下——本计划不负责修既有红。

---

### Task 1: 批 A —— `src/execution-matrix/` 整链

**Files:**
- Delete（14 个实现/文档）：`src/execution-matrix/{buckets.ts,rate.ts,rating.ts,check-pattern-table.ts,check-buckets.ts,shared-items.ts,pattern-table.md,criteria.md,README.md}`、`src/execution-matrix/carriers/{rule-inspector-criteria.md,skill-authoring-convention.md,no-git-write.md}`、`src/execution-matrix/shared-changes/{changes.md,check-shared-changes.ts}`
- Delete（5 个测试）：`src/execution-matrix/{rate,rating,check-pattern-table,check-buckets,check-shared-changes}.test.ts`
- Modify: `scripts/check-all.mjs`、`src/index.ts`、`data/scope-sweep/keywords.json`、`docs/testRefFiles/README.md`、`data/ts-baseline.json`

**Interfaces:**
- Consumes: Task 0 的基线数字。
- Produces: `src/execution-matrix/` 只剩 `check-agent.ts` + `check-agent.test.ts`；`testFiles` = 75；`# tests` = 1521。

- [x] **Step 1: 记录删除前状态（证明对象确实在）**

```powershell
$del = @(
 'src/execution-matrix/buckets.ts','src/execution-matrix/rate.ts','src/execution-matrix/rating.ts',
 'src/execution-matrix/check-pattern-table.ts','src/execution-matrix/check-buckets.ts','src/execution-matrix/shared-items.ts',
 'src/execution-matrix/pattern-table.md','src/execution-matrix/criteria.md','src/execution-matrix/README.md',
 'src/execution-matrix/carriers/rule-inspector-criteria.md','src/execution-matrix/carriers/skill-authoring-convention.md',
 'src/execution-matrix/carriers/no-git-write.md','src/execution-matrix/shared-changes/changes.md',
 'src/execution-matrix/shared-changes/check-shared-changes.ts','src/execution-matrix/rate.test.ts',
 'src/execution-matrix/rating.test.ts','src/execution-matrix/check-pattern-table.test.ts',
 'src/execution-matrix/check-buckets.test.ts','src/execution-matrix/check-shared-changes.test.ts')
$del | ForEach-Object { "$_ => $(Test-Path $_)" }
```

Expected: 19 行全部 `=> True`。

- [x] **Step 2: 删除 19 个文件**

```powershell
$del = @(
 'src/execution-matrix/buckets.ts','src/execution-matrix/rate.ts','src/execution-matrix/rating.ts',
 'src/execution-matrix/check-pattern-table.ts','src/execution-matrix/check-buckets.ts','src/execution-matrix/shared-items.ts',
 'src/execution-matrix/pattern-table.md','src/execution-matrix/criteria.md','src/execution-matrix/README.md',
 'src/execution-matrix/carriers/rule-inspector-criteria.md','src/execution-matrix/carriers/skill-authoring-convention.md',
 'src/execution-matrix/carriers/no-git-write.md','src/execution-matrix/shared-changes/changes.md',
 'src/execution-matrix/shared-changes/check-shared-changes.ts','src/execution-matrix/rate.test.ts',
 'src/execution-matrix/rating.test.ts','src/execution-matrix/check-pattern-table.test.ts',
 'src/execution-matrix/check-buckets.test.ts','src/execution-matrix/check-shared-changes.test.ts')
$del | Remove-Item -Force
Get-ChildItem -Recurse -File src/execution-matrix | ForEach-Object { $_.Name } | Sort-Object
```

Expected: 只剩 `check-agent.test.ts` 与 `check-agent.ts` 两个名字。

- [x] **Step 3: 改门禁接线（`scripts/check-all.mjs`）**

删这三行 import（按内容匹配整行）：

```js
import { checkBuckets } from '../src/execution-matrix/check-buckets.ts'
import { checkSharedChanges } from '../src/execution-matrix/shared-changes/check-shared-changes.ts'
import { checkPatternTable } from '../src/execution-matrix/check-pattern-table.ts'
```

再删这三段调用（`checkAgentFile` 的循环必须保留）：

```js
const bucketRes = checkBuckets()
if (!bucketRes.ok) {
  failed = true
  console.error(`[execution-matrix] 归桶守卫失败：${JSON.stringify(bucketRes.findings)}`)
}
const sharedRes = checkSharedChanges()
if (!sharedRes.ok) {
  failed = true
  console.error(`[execution-matrix] 共享项变更硬闸门失败（R7）：${JSON.stringify(sharedRes.findings)}`)
}
const patternRes = checkPatternTable()
if (!patternRes.ok) {
  failed = true
  console.error(`[execution-matrix] 模式表守卫失败：${JSON.stringify(patternRes.findings)}`)
}
```

最后把 `:17-18` 与 ②.6 段开头那句段注释里的「归桶守卫 + A 组检查 + 共享项变更硬闸门 + 模式表守卫」改成「A 组 + 十键检查」——注释与代码不符本身就是 F-9 同族问题。

- [x] **Step 4: 改导出面（`src/index.ts`）**

删这三行：

```ts
export { checkBuckets } from './execution-matrix/check-buckets.ts';
export { checkPatternTable } from './execution-matrix/check-pattern-table.ts';
export { checkSharedChanges } from './execution-matrix/shared-changes/check-shared-changes.ts';
```

保留 `export { checkAgentFile, checkAgentFromText } from './execution-matrix/check-agent.ts';`。

- [x] **Step 5: 改 scope 词表（`data/scope-sweep/keywords.json`）**

I20 的 `scope` 数组删掉 `"src/execution-matrix/criteria.md"` 这一项；整条删除 `I22`、`I23`、`I25`（它们的 scope 只剩被删文件）。

```powershell
node -e "const j=require('./data/scope-sweep/keywords.json'); console.log(j.entries.map(e=>e.id+':'+e.scope.length).join(' '))"
```

Expected: 输出里没有 `I22:`、`I23:`、`I25:`；`I20:3`。

- [x] **Step 6: 改快照 README 的目录指路（`docs/testRefFiles/README.md:18`）**

把这一步原文：

```text
- 不要把生产用的判据正文、门禁载体放进这里；那些属于 `src/execution-matrix/carriers/`。
```

改成：

```text
- 不要把生产用的判据正文、门禁载体放进这里；它们的单源在对应的实现或技能正文里。
```

- [x] **Step 7: 下调测试发现面基线（`data/ts-baseline.json`）**

```powershell
node -e "const fs=require('fs');const p='data/ts-baseline.json';const j=JSON.parse(fs.readFileSync(p,'utf8'));j.testFiles=75;fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n')"
```

- [x] **Step 8: 自检（类型 + 残留）**

```powershell
npx tsc --noEmit; "tsc exit=$LASTEXITCODE"
(Select-String -Path (Get-ChildItem -Recurse -File src,scripts -Include *.ts,*.mjs).FullName -Pattern 'checkBuckets|checkPatternTable|checkSharedChanges').Count
Test-Path src/execution-matrix/buckets.ts
```

Expected: `tsc exit=0`；`0`；`False`。

- [x] **Step 9: 跑门禁，对分段数字**

```powershell
npm run check; "exit=$LASTEXITCODE"
```

Expected: `exit=0`；`check 全部通过`；`[测试] 测试文件数 75（src/**，基线 75）`；`# tests 1521`。

- [x] **Step 10: 提交**

```powershell
git add -A src/execution-matrix scripts/check-all.mjs src/index.ts data/scope-sweep/keywords.json data/ts-baseline.json docs/testRefFiles/README.md
git commit -m "refactor: 删除 execution-matrix 归桶/评级/模式表/共享项整链（19 文件，测试 -43 条）"
git status --porcelain
```

Expected: 提交成功，工作树干净。

---

### Task 2: 批 B —— 3 个零引用工具

**Files:**
- Delete: `src/docgen/builders/agents/check-case-assert.ts`、`src/docgen/builders/agents/check-quotes.ts`、`src/docgen/models/agents/scripts/assert-pure-move.ts`

**Interfaces:**
- Consumes: Task 1（`testFiles` = 75）。
- Produces: 3 个零引用工具消失；测试面不变（75 / 1521）。

- [x] **Step 1: 删除前确认三个文件存在且零引用**

```powershell
'src/docgen/builders/agents/check-case-assert.ts','src/docgen/builders/agents/check-quotes.ts','src/docgen/models/agents/scripts/assert-pure-move.ts' | ForEach-Object { "$_ => $(Test-Path $_)" }
(Select-String -Path (Get-ChildItem -Recurse -File src,scripts,skills -Include *.ts,*.mjs,*.md).FullName -Pattern 'check-case-assert|check-quotes|assert-pure-move').Count
```

Expected: 3 行 `True`；计数只应命中这 3 个文件自身的注释行 + 本 plan/spec/testcase（它们不在 `src,scripts,skills` 内，故不命中）。若命中别的活文件，停下核查。

- [x] **Step 2: 删除并自检**

```powershell
'src/docgen/builders/agents/check-case-assert.ts','src/docgen/builders/agents/check-quotes.ts','src/docgen/models/agents/scripts/assert-pure-move.ts' | Remove-Item -Force
npx tsc --noEmit; "tsc exit=$LASTEXITCODE"
```

Expected: `tsc exit=0`。

- [x] **Step 3: 跑门禁**

```powershell
npm run check; "exit=$LASTEXITCODE"
```

Expected: `exit=0`；`测试文件数 75（src/**，基线 75）`；`# tests 1521`。

- [x] **Step 4: 提交**

```powershell
git add -A src/docgen
git commit -m "refactor: 删除 3 个零引用一次性校验器（check-case-assert / check-quotes / assert-pure-move，测试 0 条）"
git status --porcelain
```

Expected: 提交成功，工作树干净。

---

### Task 3: 批 C —— 4 个只被自身测试调用的对象

**Files:**
- Delete: `src/docgen/models/agents/scripts/scaffold-seat.ts`、`src/docgen/models/agents/scripts/test/scaffold-seat.test.ts`、`scripts/common/tools/search.mjs`、`scripts/common/tools/search.test.mjs`、`src/observation-check/render.ts`、`src/observation-check/render.test.ts`、`src/observation-check/data.ts`、`src/docgen/models/agents/types/index.ts`
- Modify: `src/docgen/models/agents/test/types.test.ts`、`scripts/common/checks/check-markdown-generation.mjs`、`data/ts-baseline.json`

**Interfaces:**
- Consumes: Task 2（`testFiles` = 75）。
- Produces: `testFiles` = 73；`# tests` = 1504；`types.test.ts` 仍在且只剩 4 条。

- [x] **Step 1: 删前确认保留对象（反向）**

```powershell
Test-Path src/docgen/models/rules/types/index.ts
Test-Path src/review-ledger/scripts/run-pilot.ts
```

Expected: 两个都 `True`。

- [x] **Step 2: 删除 8 个文件**

```powershell
'src/docgen/models/agents/scripts/scaffold-seat.ts','src/docgen/models/agents/scripts/test/scaffold-seat.test.ts','scripts/common/tools/search.mjs','scripts/common/tools/search.test.mjs','src/observation-check/render.ts','src/observation-check/render.test.ts','src/observation-check/data.ts','src/docgen/models/agents/types/index.ts' | Remove-Item -Force
```

- [x] **Step 3: 改混合测试文件（`types.test.ts`，保留文件）**

删掉这一行 import：

```ts
import { validateModel } from '../types/index.ts'
```

再删掉文件末尾这整条用例（它是该文件第 5 条，删后应剩 4 条）：

```ts
test('types/index：零命中 / 多命中 / 唯一命中', () => {
  assert.deepEqual(validateModel({ outputs: { items: [] } }), { type: null, errors: ['MODEL_TYPE_UNKNOWN'] })
  const conflict = validateModel({
    outputs: { items: [{ artifact: 'artifact.issueCard' }, { artifact: 'artifact.roundCheck' }] },
    predicates: { 'issue-without-solution': {} },
    records: { roundCheck: {} },
  })
  assert.equal(conflict.type, null)
  assert.match(conflict.errors[0], /MODEL_TYPE_CONFLICT:ReviewerModel,AuditorModel/)
  assert.equal(validateModel({
    outputs: { items: [{ artifact: 'artifact.roundCheck' }] },
    records: { roundCheck: {} },
  }).type, 'AuditorModel')
})
```

- [x] **Step 4: 改豁免清单（按内容匹配删 render 那条）**

从 `scripts/common/checks/check-markdown-generation.mjs` 的 `ALLOWLIST` 里删掉这一行：

```js
{ file: 'src/observation-check/render.ts', reason: 'S2 遗留席位 README 渲染副本；删除/迁移属 S2 修订（M13）' },
```

保留 `run-pilot.ts` 与 `specTestCaseGate.ts` 两条（后者批 D 删）。

- [x] **Step 5: 下调基线**

```powershell
node -e "const fs=require('fs');const p='data/ts-baseline.json';const j=JSON.parse(fs.readFileSync(p,'utf8'));j.testFiles=73;fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n')"
```

- [x] **Step 6: 自检**

```powershell
npx tsc --noEmit; "tsc exit=$LASTEXITCODE"
(Select-String -Path (Get-ChildItem -Recurse -File src,scripts -Include *.ts,*.mjs).FullName -Pattern 'observation-check/data|models/agents/types/index').Count
node --test --test-reporter=tap src/docgen/models/agents/test/types.test.ts 2>&1 | Select-String -Pattern '^# (tests|fail) '
```

Expected: `tsc exit=0`；`0`；`# tests 4` 与 `# fail 0`。

- [x] **Step 7: 跑门禁**

```powershell
npm run check; "exit=$LASTEXITCODE"
```

Expected: `exit=0`；`测试文件数 73（src/**，基线 73）`；`# tests 1504`。

- [x] **Step 8: 提交**

```powershell
git add -A src scripts/common data/ts-baseline.json
git commit -m "refactor: 删除 4 个只被自身测试调用的对象（测试 -17 条，保留 types.test.ts 的 4 条）"
git status --porcelain
```

Expected: 提交成功，工作树干净。

---

### Task 4: 批 D —— D-8 四件套

**Files:**
- Delete: `src/docgen/builders/agents/components/specTestCaseGate.ts`、`src/docgen/builders/agents/templates/rule.md.tpl`、`src/docgen/builders/agents/test/migrate.test.ts`、`docs/testRefFiles/spec-testcase-gate.md`
- Modify: `scripts/common/checks/check-markdown-generation.mjs`、`docs/testRefFiles/README.md`、`data/ts-baseline.json`

**Interfaces:**
- Consumes: Task 3（`testFiles` = 73）。
- Produces: `testFiles` = 72；`# tests` = 1499；`tests` 字段 = 1499。

- [x] **Step 1: 删前确认四件都在**

```powershell
'src/docgen/builders/agents/components/specTestCaseGate.ts','src/docgen/builders/agents/templates/rule.md.tpl','src/docgen/builders/agents/test/migrate.test.ts','docs/testRefFiles/spec-testcase-gate.md' | ForEach-Object { "$_ => $(Test-Path $_)" }
```

Expected: 4 行 `True`。

- [x] **Step 2: 删除四件套**

```powershell
'src/docgen/builders/agents/components/specTestCaseGate.ts','src/docgen/builders/agents/templates/rule.md.tpl','src/docgen/builders/agents/test/migrate.test.ts','docs/testRefFiles/spec-testcase-gate.md' | Remove-Item -Force
```

- [x] **Step 3: 删 specTestCaseGate 的死豁免并改注释计数**

从 `check-markdown-generation.mjs` 的 `ALLOWLIST` 删掉：

```js
{ file: 'src/docgen/builders/agents/components/specTestCaseGate.ts', reason: '不同域模板数据渲染，待单独评估（PRD §5.2）' },
```

把注释 `// 文件级豁免（spec §12.1，现八项）` 改成 `// 文件级豁免（spec §12.1，现三项）`。

- [x] **Step 4: 删快照 README 的清单行**

删掉 `docs/testRefFiles/README.md` 里以 `` | `spec-testcase-gate.md` | `` 开头的那一行。

- [x] **Step 5: 改基线（testFiles + tests 字段）**

```powershell
node -e "const fs=require('fs');const p='data/ts-baseline.json';const j=JSON.parse(fs.readFileSync(p,'utf8'));j.testFiles=72;j.tests=1499;fs.writeFileSync(p,JSON.stringify(j,null,2)+'\n')"
```

- [x] **Step 6: 自检（豁免与快照指针）**

```powershell
$a = Get-Content scripts/common/checks/check-markdown-generation.mjs -Raw
"豁免命中=" + ([regex]::Matches($a, "\{\s*file:\s*'[^']+'[^}]*\}") | Where-Object { $_.Value -notmatch 'rule:' }).Count
(Select-String -Path scripts/common/checks/check-markdown-generation.mjs -Pattern 'observation-check/render\.ts|specTestCaseGate\.ts').Count
(Select-String -Path docs/testRefFiles/README.md -Pattern 'spec-testcase-gate').Count
```

Expected: `豁免命中=3`；`0`；`0`。

- [x] **Step 7: 跑门禁**

```powershell
npm run check; "exit=$LASTEXITCODE"
```

Expected: `exit=0`；`测试文件数 72（src/**，基线 72）`；`# tests 1499`。

- [x] **Step 8: 提交**

```powershell
git add -A src/docgen scripts/common docs/testRefFiles data/ts-baseline.json
git commit -m "refactor: 删除退役规则生成器四件套（生成器/模板/等价测试/快照，测试 -5 条）"
git status --porcelain
```

Expected: 提交成功，工作树干净。

---

### Task 5: 批 E —— 删 `constraints.ts` 并改登记集

**Files:**
- Delete: `src/docgen/builders/agents/policy/definitions/constraints.ts`
- Modify: `scripts/common/checks/check-observable.test.mjs`

**Interfaces:**
- Consumes: Task 4（`testFiles` = 72，`# tests` = 1499）。
- Produces: 登记集 11 → 10 条；测试面与条数不变。

- [x] **Step 1: 删文件**

```powershell
Remove-Item src/docgen/builders/agents/policy/definitions/constraints.ts -Force
Test-Path src/docgen/builders/agents/policy/definitions/constraints.ts
```

Expected: `False`。

- [x] **Step 2: 改登记集（`check-observable.test.mjs:534`）**

```ts
const POLICY_REGISTERED = ['definitions/paths.ts', 'definitions/seats.ts', 'definitions/writeScopes.ts', 'definitions/commands.ts',
  'definitions/artifacts.ts', 'seat-policy.ts',
  'definitions/boundaryRules.ts', 'definitions/capabilities.ts', 'definitions/tiers.ts', 'boundaryInterpreter.ts']
```

（即从原数组里去掉 `'definitions/constraints.ts',` 一项，其余顺序不动。）

- [x] **Step 3: 自检**

```powershell
(Select-String -Path scripts/common/checks/check-observable.test.mjs -Pattern 'definitions/constraints\.ts').Count
node --test --test-reporter=tap scripts/common/checks/check-observable.test.mjs 2>&1 | Select-String -Pattern '^# (tests|fail) |登记文件不得被删除'
```

Expected: `0`；`# fail 0` 且无「登记文件不得被删除」行。

- [x] **Step 4: 跑门禁**

```powershell
npm run check; "exit=$LASTEXITCODE"
```

Expected: `exit=0`；`测试文件数 72（src/**，基线 72）`；`# tests 1499`。

- [x] **Step 5: 提交**

```powershell
git add -A src/docgen scripts/common
git commit -m "refactor: 删除职责约束登记表 constraints.ts（表被权限派生绕过，登记集 11→10）"
git status --porcelain
```

Expected: 提交成功，工作树干净。

---

### Task 6: 批 F —— 4 类过期指针

**Files:**
- Modify: `skills/parliament/references/doc-taxonomy.md`、`skills/dev-workflow/SKILL.md`、`skills/prd-to-specs/SKILL.md`、`skills/parliament/SKILL.md`、`skills/parliament/references/assembly-matrix.md`、`skills/modeling-conventions/SKILL.md`、`skills/modeling-conventions/references/modeling.md`、`skills/rule-modeling/SKILL.md`、`skills/carrier-conventions/references/rule-content.md`、`skills/parliament/references/debate-protocol.md`、`skills/parliament/assets/escalation-report.md`、`skills/parliament/assets/agent-template.md`、`skills/assertion-quality/references/manual.md`、`skills/prd-to-specs/references/conventions.md`

**Interfaces:**
- Consumes: Task 5（门禁绿）。
- Produces: AC-7 的两条集合判据都为 0 命中；`output/agents/*` 与 `src/…/derived.ts` 等目标可打开。

- [x] **Step 1: 改 P-1 的卡名与目录说明（11 个位置 = 10 个卡名行 + `doc-taxonomy.md:11` 的目录说明 1 处）**

`doc-taxonomy.md` 的 `:11` 目录说明（只改「本仓 `agents/*.md`」，同格的 `.trae/agents/*.md` 保留），以及 `:20,24,28,32,36,40,44,48` 的 `agents/<席>.md`；`dev-workflow/SKILL.md:42`、`prd-to-specs/SKILL.md:55`。一律把路径前缀 `agents/` 换成 `output/agents/`。

```powershell
(Select-String -Path (Get-ChildItem -Recurse -File skills -Include *.md).FullName -Pattern '(?<!output/)(?<!\.trae/)agents/(reviewer-|senior-sdet|speaker|respondent-|evidence-reader|detective-observer)').Count
```

Expected: 改完后为 `0`（负向断言排除 `output/` 与 `.trae/`，否则改完仍会命中 `output/agents/reviewer-…`）。

- [x] **Step 2: 改 P-1 的通配 / 占位形态（agents 侧 7 处）**

`parliament/SKILL.md:17`（`agents/<角色>.md`）、`parliament/SKILL.md:19`（一行 3 处：`禁止手改 agents/*.md`、`改前（现 agents/*.md）`、`git diff --no-index agents/<名>.md`）、`parliament/references/assembly-matrix.md:31`（`agents/*.md`）、`modeling-conventions/SKILL.md:16` 与 `references/modeling.md:7`（各 1 处 `agents/*.md`）——全部加 `output/` 前缀。

```powershell
(Select-String -Path (Get-ChildItem -Recurse -File skills -Include *.md).FullName -Pattern '(?<!output/)(?<!\.trae/)agents/(\*|<角色>|<名>)').Count
```

Expected: `0`。

> `parliament/SKILL.md:16` 的「本仓 `agents/` 经 aas 同步」按 spec AS-6 不改；`doc-taxonomy.md:11` 的 `.trae/agents/*.md` 同属仓外花名册，保留。

- [x] **Step 2b: 改 P-1 的 rules 形态（5 处，4 个文件）**

`modeling-conventions/SKILL.md:16`、`references/modeling.md:7`、`rule-modeling/SKILL.md:12,16`、`carrier-conventions/references/rule-content.md:44`（示例命令 `Grep '^> 来源' rules/*.md`）——`rules/*.md` → `output/rules/*.md`。

```powershell
(Select-String -Path (Get-ChildItem -Recurse -File skills -Include *.md).FullName -Pattern '(?<!output/)rules/\*\.md').Count
```

Expected: `0`。

- [x] **Step 3: 改 P-2（3 处）**

`debate-protocol.md:13`、`assets/escalation-report.md:3`、`assets/agent-template.md:27` 的 `src/docgen/builders/agents/card-model/vocab/predicates.mjs` → `src/docgen/models/agents/types/derived.ts`。

```powershell
(Select-String -Path (Get-ChildItem -Recurse -File skills -Include *.md).FullName -Pattern 'card-model/vocab/predicates\.mjs').Count
(Select-String -Path (Get-ChildItem -Recurse -File skills -Include *.md).FullName -Pattern 'models/agents/types/derived\.ts').Count
```

Expected: `0`；`3`。

- [x] **Step 4: 改 P-3（2 处）**

`assertion-quality/references/manual.md:74` 的 `data/docgen/models/rules/no-unverified-number.json` → `data/docgen/models/rules/jsons/no-unverified-number/index.json`；`conventions.md:12` 的「Spec 索引 → `docs/superpowers/specs/README.md`」整行删除。

```powershell
Test-Path data/docgen/models/rules/jsons/no-unverified-number/index.json
(Select-String -Path skills/prd-to-specs/references/conventions.md -Pattern 'docs/superpowers/specs/README\.md').Count
```

Expected: `True`；`0`。

- [x] **Step 5: 改 P-4（`conventions.md:3` 的四个来源）**

把那一句换成 3 个现存样本：

```markdown
本文件是拆分产出的**唯一**写作标准。三个样本：PRD 见 `docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md`；spec 见 `docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md`；plan 见 `docs/superpowers/plans/2026-11-28-retro-skills-typescript.md`。
```

- [x] **Step 6: 逐条验证改后的目标可打开**

```powershell
npm run agents:generate; "gen exit=$LASTEXITCODE"
'output/agents/reviewer-product.md','output/agents/senior-sdet.md','src/docgen/models/agents/types/derived.ts','data/docgen/models/rules/jsons/no-unverified-number/index.json','docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md','docs/superpowers/specs/2026-11-28-retro-skills-typescript-design.md','docs/superpowers/plans/2026-11-28-retro-skills-typescript.md' | ForEach-Object { "$_ => $(Test-Path $_)" }
```

Expected: `gen exit=0`；7 行全 `True`。

- [x] **Step 7: 跑门禁**

```powershell
npm run check; "exit=$LASTEXITCODE"
```

Expected: `exit=0`，`check 全部通过`。

- [x] **Step 8: 提交**

```powershell
git add -A skills
git commit -m "docs: 修复活技能里的 4 类过期指针（agents/ 前缀、card-model 路径、规则模型路径、specs 索引）"
git status --porcelain
```

Expected: 提交成功，工作树干净。

---

### Task 7: 终验与回填

**Files:**
- Modify: `docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md`（只在末尾追加「修订记录」段，附录 A/B 原文不动）

**Interfaces:**
- Consumes: Task 1–6 全部完成。
- Produces: 一份可交付的终验记录（数字与实际一致）。

- [x] **Step 1: 终局门禁 + 三条数字**

```powershell
npm run check; "exit=$LASTEXITCODE"
(Get-ChildItem -Recurse -File src -Include *.test.ts,*.test.mjs).Count
node -e "const j=require('./data/ts-baseline.json'); console.log(j.testFiles+' / '+j.tests)"
```

Expected: `exit=0`；`72`；`72 / 1499`。

- [x] **Step 2: 生成物与命名**

```powershell
npm run agents:gate; "agents_gate exit=$LASTEXITCODE"
npm run rules:gate; "rules_gate exit=$LASTEXITCODE"
npm run doc:name; "docname exit=$LASTEXITCODE"
```

Expected: 三个 `exit=0`；gate 打印 `baseline 19/19`；`doc:name` 末行「命名检查通过」。

- [x] **Step 3: 在 PRD 文末追加修订记录（不改附录 B 的签字结论）**

附录 B 是审计席当时签的核对结论，改它的数字等于改写历史判定。改为在 `docs/prd/20261129163117-retro-skills-dead-logic-cleanup/index.md` 末尾追加：

```markdown
## 修订记录（2026-11-29 实现后实测）

- 实际删除：PRD §2 整链 + §3.2 的 9 条，合计删除测试 **65** 条（`# tests` 1564 → 1499）；`data/ts-baseline.json` 的 `testFiles` 80 → 72。
- 与附录 B 的差异说明：附录 B 的「合计 26 条 / testFiles 80 → 76」只覆盖 §3.2 范围（不含 §2 整链），且 §2.1 的「约 1530」为估算；以本条实测为准，附录 B 原表作为当时的核对记录保留不动。
```

- [x] **Step 4: 提交回填**

```powershell
git add docs/prd
git commit -m "docs: PRD 追加实现后实测修订记录（# tests 1499、testFiles 72）"
git status --porcelain
```

Expected: 提交成功，工作树干净。

---

## 附录 A：用例落点表

| 用例 ID | 落点任务 | 证据类型 |
|---|---|---|
| DLC-TC-01 | Task 0 | 工作树状态 |
| DLC-TC-02 | Task 0 | 基线数字 |
| DLC-TC-03 | Task 0 | 门禁基线 |
| DLC-TC-04 | Task 0 | 生成物基线 |
| DLC-TC-05 | Task 0 | 9 对象存在性 |
| DLC-TC-06 | Task 1 | 目录只剩 2 文件 |
| DLC-TC-07 | Task 1 | buckets.ts 已删 |
| DLC-TC-08 | Task 1 | index.ts 零残留 |
| DLC-TC-09 | Task 1 | tsc 绿 |
| DLC-TC-10 | Task 1 | check-all 零残留 |
| DLC-TC-11 | Task 1 | 符号全仓零残留 |
| DLC-TC-12 | Task 1 | testFiles 75 |
| DLC-TC-13 | Task 1 | keywords.json 已清 |
| DLC-TC-14 | Task 1 | doc:sweep 缺失清单 |
| DLC-TC-15 | Task 1 | check-agent 36 条仍在 |
| DLC-TC-16 | Task 1 | 本批单独绿 |
| DLC-TC-17 | Task 2 | 3 工具已删 |
| DLC-TC-18 | Task 2 | after 记录仍在 |
| DLC-TC-19 | Task 2 | 测试面不变 |
| DLC-TC-20 | Task 3 | agents/types/index 已删 |
| DLC-TC-21 | Task 3 | rules/types/index 仍在 |
| DLC-TC-22 | Task 3 | rules:gate 绿 |
| DLC-TC-23 | Task 3 | run-pilot 仍在 |
| DLC-TC-24 | Task 3 | fixtures 测试绿 |
| DLC-TC-25 | Task 3 | render.ts 与 data.ts 已删 |
| DLC-TC-26 | Task 3 | 孤儿引用为 0 |
| DLC-TC-27 | Task 3 | scaffold/search 已删 |
| DLC-TC-28 | Task 3 | testFiles 73 |
| DLC-TC-29 | Task 3 | tsc 绿 |
| DLC-TC-30 | Task 3 | agents:gate 绿 |
| DLC-TC-31 | Task 4 | 四件套已删 |
| DLC-TC-32 | Task 4 | 豁免只剩 run-pilot |
| DLC-TC-33 | Task 4 | 豁免 3 条与注释一致 |
| DLC-TC-34 | Task 4 | 快照清单行已删 |
| DLC-TC-35 | Task 4 | README 不指 carriers |
| DLC-TC-36 | Task 4 | testFiles 72 |
| DLC-TC-37 | Task 4 | doc:name 绿 |
| DLC-TC-38 | Task 4 | # tests 1499 |
| DLC-TC-39 | Task 5 | constraints.ts 已删 |
| DLC-TC-40 | Task 5 | 登记集 10 条 |
| DLC-TC-41 | Task 5 | 登记集测试绿 |
| DLC-TC-42 | Task 5 | 条数由数组派生 |
| DLC-TC-43 | Task 5 | 测试面不变 |
| DLC-TC-44 | Task 6 | agents/ 裸指针清零 |
| DLC-TC-45 | Task 6 | reviewer-product 可打开 |
| DLC-TC-46 | Task 6 | senior-sdet 可打开 |
| DLC-TC-47 | Task 6 | 谓词指针 3 处已换 |
| DLC-TC-48 | Task 6 | derived.ts 含判据 |
| DLC-TC-49 | Task 6 | 规则模型路径可打开 |
| DLC-TC-50 | Task 6 | 规则模型本体仍在 |
| DLC-TC-51 | Task 6 | 三个样本可打开 |
| DLC-TC-52 | Task 6 | specs/README 指针清零 |
| DLC-TC-53 | Task 6 | 指针汇总可打开 |
| DLC-TC-54 | Task 7 | 终局门禁绿 |
| DLC-TC-55 | Task 7 | testFiles 72 双侧同值 |
| DLC-TC-56 | Task 7 | sha256 19/19 |
| DLC-TC-57 | Task 7 | doc:name 终局绿 |
| DLC-TC-58 | Task 7 | 死指针总扫为 0 |
| DLC-TC-59 | Task 7 | package.json 未动 |
| DLC-TC-60 | Task 7 | 提交粒度 = 批 |
| DLC-TC-61 | Task 3 | types.test.ts 保留 4 条 |
| DLC-TC-62 | Task 1 | 段后 # tests 1521 |
| DLC-TC-63 | Task 3 | 段后 # tests 1504 |

---

## 回滚方式

每批一条提交，`git revert <该批 sha>` 即可单独回退；回退后必须重跑 `npm run check`，并把 `data/ts-baseline.json` 的 `testFiles` / `tests` 改回对应值，否则「测试发现面」判据会因基线过低而漏判。
