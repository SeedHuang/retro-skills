# 模型与渲染统一（M0–M5）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development`（推荐）或 `executing-plans` 按任务执行。步骤用 `- [ ]` 跟踪。
> **本文件是 plan；本轮只写文档，不执行下方任务。执行阶段才按各任务末尾的 Commit 步骤提交；本轮不 commit、不 push、不建分支。**
> **执行状态（收口）：Task 1–11 与 Rev.2 增补（1A / 1B / 4A / 6A / 7A / 8A / 10A）均已落地；完成依据见 `docs/devworkflows/20261130120000-model-render-unification/gate-record.md`。复选框保持 `- [ ]` 原样，不作为进度依据。Task 1B 按实测改为「内联 + 只拦根因码」，未建 `check-semantic.ts`（理由见 `src/docgen/builders/cli.ts` 的 `--check` 前置门注释）。**

**Goal:** 把 M0–M5 的闭环落地：未知项硬失败、索引新鲜度、键与散文检查、定义四条门、技能脚本与内容最小闭环。

**Architecture:** 先抽算子注册表并加硬失败，再建索引引擎与三方差集，再补未知键/值形态与定义门，最后迁移技能脚本与内容。M0–M5 的输出保持不变；M6（句式层、布局收口、agent 全量迁移）另行立 plan，因为句式节点的 schema 还需补 spec。

**Tech Stack:** Node、TypeScript（现有运行方式）、`node --test`、PowerShell 5、现有 docgen CLI 与门禁。

**Spec:** `docs/superpowers/specs/2026-11-30-model-render-unification-design.md`
**Testcase:** `docs/superpowers/specs/2026-11-30-model-render-unification-design-testcase.md`

## Global Constraints

- 每个里程碑一个分支；出口绿即合并，不挂长分支。
- 先写负例，确认红，再实现；A9 的唯一证据是「实现前红、实现后绿」。
- M0–M5 生成物逐字节不变；任何输出变化退出本计划，回到 spec。
- 未知项一律红，不设「新东西先放行」。
- 扫描 0 个文件 = 红。
- 豁免必须带 reason、owner、expiresAt；过期即红。
- 命令在仓库根执行；PowerShell 5 不用 `&&`，多命令用 `;`。
- 退出码：业务失败 1，系统错误 2，未映射码按 2，不得吞成 0。

## File Structure

| 文件 | 职责 |
|---|---|
| `src/docgen/models/shared/operators.ts` | 算子注册表唯一源：`RULE_OPS`、`AGENT_OPS`、字面量 id |
| `src/docgen/registry/manifest.ts` | 索引适配器清单 |
| `src/docgen/registry/families/operator.ts` | 算子家族适配器 |
| `src/docgen/registry/families/model.ts` | 模型类型家族适配器 |
| `src/docgen/registry/families/cli.ts` | CLI 家族适配器 |
| `scripts/registry/index.mjs` | 索引引擎：`--write` / `--check` |
| `scripts/registry/index.test.mjs` | 索引负例 |
| `scripts/common/checks/check-model-values.mjs` | 值形态、未知键、定义门 |
| `scripts/common/checks/check-skill-single-source.mjs` | 复制检测、悬空指针、术语登记 |
| `src/docgen/models/shared/definitions.ts` | 定义加载、校验、inline 渲染 |
| `src/docgen/infra/render.ts` | 新增 `renderModelFrom`，不改 `renderModel` 行为 |
| `scripts/agent-modeling/lib/render.mjs` | 改为统一引擎适配器 |
| `scripts/agent-modeling/lib/verify.mjs` | 改为统一校验适配器 |
| `src/docgen/models/agents/render/index.ts` | 删重复 `renderModel` / `typeOf`，保留段序常量 |
| `data/docgen/definitions/**` | 定义源 |
| `data/docgen/terms/**` | 术语登记源 |
| `data/docgen/registry/waivers.json` | 豁免登记 |
| `output/registry/index.json` | 索引产物（gitignore） |

---

## Task 1: M0 冻结基线

**Files:**
- Create: `docs/devworkflows/20261130120000-model-render-unification/baseline-hashes.json`
- Create: `docs/devworkflows/20261130120000-model-render-unification/gate-record.md`

**Interfaces:**
- Consumes: 现有生成命令与门禁。
- Produces: 基线哈希文件，后续任务用它证明 M0–M5 输出不变。

- [ ] **Step 1: 生成现行产物**

Run:
```powershell
npm run agents:generate
npm run rules:generate
```

- [ ] **Step 2: 记录哈希**

Run:
```powershell
$out = @()
Get-ChildItem output/agents -Filter *.md | ForEach-Object {
  $out += [pscustomobject]@{ kind = 'agent'; id = $_.BaseName; sha256 = (Get-FileHash $_.FullName -Algorithm SHA256).Hash; command = 'npm run agents:baseline:check' }
}
Get-ChildItem output/rules -Filter *.md | ForEach-Object {
  $out += [pscustomobject]@{ kind = 'rule'; id = $_.BaseName; sha256 = (Get-FileHash $_.FullName -Algorithm SHA256).Hash; command = 'npm run rules:baseline:check' }
}
$out | ConvertTo-Json -Depth 4 | Set-Content docs/devworkflows/20261130120000-model-render-unification/baseline-hashes.json -Encoding utf8
```

- [ ] **Step 3: 跑总门禁**

Run: `npm run check`
Expected: exit 0。

- [ ] **Step 4: 建 gate-record 首条**

在 `gate-record.md` 写：M0、检测方式（哈希）、复验命令（`npm run check`）、结果（exit 0）。

- [ ] **Step 5: Commit**

```bash
git add docs/devworkflows/20261130120000-model-render-unification
git commit -m "chore: freeze model-render unification baseline"
```

---

## Task 2: 抽出算子注册表（输出不变）

**Files:**
- Create: `src/docgen/models/shared/operators.ts`
- Create: `src/docgen/models/shared/test/operators.test.ts`
- Modify: `src/docgen/models/rules/types/schema.ts`（`OPS` 改 import）
- Modify: `src/docgen/models/agents/render/sections.ts`（`OP` 改 import）

**Interfaces:**
- Consumes: 现有 `OpSpec`、`Observable`、helper 函数。
- Produces: `RULE_OPS`、`AGENT_OPS`、`RuleOpId`、`AgentOpId`。

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { RULE_OPS, AGENT_OPS } from '../operators.ts'

test('算子注册表导出稳定 id', () => {
  assert.ok(Object.keys(RULE_OPS).includes('eq'))
  assert.ok(Object.keys(AGENT_OPS).includes('fieldNonEmpty'))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/shared/test/operators.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

把 rule 的 `OPS` 表移到 `operators.ts` 并导出 `RULE_OPS`；agent 的 `OP` 表改为 `AGENT_OPS`，每个函数加 `ctx` 参数（`fieldLabel`、`recLabel`、`cn`）。`schema.ts` 与 `sections.ts` 改为 import；`makeHelpers` 调用 `AGENT_OPS[op](o, ctx)`。

- [ ] **Step 4: 跑测试与生成**

Run:
```powershell
node --test src/docgen/models/shared/test/operators.test.ts
npm run agents:check
npm run rules:check
$h = @{}
(Get-Content docs/devworkflows/20261130120000-model-render-unification/baseline-hashes.json | ConvertFrom-Json) | ForEach-Object { $h["$($_.kind)/$($_.id)"] = $_.sha256 }
Get-ChildItem output/agents -Filter *.md | ForEach-Object { if ((Get-FileHash $_.FullName -Algorithm SHA256).Hash -ne $h["agent/$($_.BaseName)"]) { throw "DIFF agent/$($_.BaseName)" } }
Get-ChildItem output/rules -Filter *.md | ForEach-Object { if ((Get-FileHash $_.FullName -Algorithm SHA256).Hash -ne $h["rule/$($_.BaseName)"]) { throw "DIFF rule/$($_.BaseName)" } }
```
Expected: 全 exit 0；哈希逐条相同。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/models/shared src/docgen/models/rules/types/schema.ts src/docgen/models/agents/render/sections.ts
git commit -m "refactor: extract shared operator registry"
```

---

## Task 3: rule 未知算子硬失败

**Files:**
- Modify: `src/docgen/models/rules/types/schema.ts`
- Create: `src/docgen/models/rules/test/operators.test.ts`

**Interfaces:**
- Consumes: `RULE_OPS`、`check`、`judge`。
- Produces: `UNKNOWN_OPERATOR` 错误码。

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { check, judge } from '../types/schema.ts'

const bad = { id: 'x', impl: 'script', type: '持续适用', scope: 'global', title: 'x', when: { field: 'a', op: 'notAnOp' }, assert: [] } as any

test('rule 未知算子：check 报错，judge 抛 UNKNOWN_OPERATOR', () => {
  const findings: any[] = []
  check(bad, 'x', findings)
  assert.ok(findings.some((f) => f.message.includes('未注册')))
  assert.throws(() => judge(bad, { a: 1 }), /UNKNOWN_OPERATOR/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/rules/test/operators.test.ts`
Expected: FAIL，judge 未抛错。

- [ ] **Step 3: 最小实现**

`evalCond` 叶子改为：取 `RULE_OPS[op]`，取不到 `throw new Error('UNKNOWN_OPERATOR:' + op)`。`renderNode` 先取 spec 再取 label，取不到抛同一错误。

- [ ] **Step 4: 跑测试与门禁**

Run:
```powershell
node --test src/docgen/models/rules/test/operators.test.ts
npm run rules:check
```
Expected: 全 exit 0。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/models/rules
git commit -m "fix: hard-fail unknown rule operators"
```

---

## Task 4: agent 未知算子硬失败

**Files:**
- Create: `src/docgen/models/agents/verify/operators.ts`
- Create: `src/docgen/models/agents/test/operators.test.ts`
- Modify: `src/docgen/models/agents/verify/checks.ts`
- Modify: `src/docgen/models/agents/render/sections.ts`

**Interfaces:**
- Consumes: `AGENT_OPS`、`Observable`。
- Produces: `assertKnownOps(model): string[]`，错误码 `UNKNOWN_OPERATOR:<path>:<op>`。

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { assertKnownOps } from '../verify/operators.ts'

test('agent 未知算子被报出', () => {
  const errs = assertKnownOps({ checkCriteria: { c: { observable: [{ op: 'notAnOp', ofRef: 'r' }] } } })
  assert.deepEqual(errs, ['UNKNOWN_OPERATOR:checkCriteria.c.observable[0]:notAnOp'])
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/agents/test/operators.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

新增 `assertKnownOps`：递归遍历 `checkCriteria[*].observable`、`predicates[*].slots`、`guard`、`outputFormat.checks[*].observable`。`verify/checks.ts` 把它并入 `errs`。`renderObs` 取不到实现时 `throw new Error('UNKNOWN_OPERATOR:' + o.op)`。

- [ ] **Step 4: 跑测试与门禁**

Run:
```powershell
node --test src/docgen/models/agents/test/operators.test.ts
npm run agents:check
```
Expected: 全 exit 0。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/models/agents
git commit -m "fix: hard-fail unknown agent operators"
```

---

## Task 5: 索引引擎最小闭环（算子家族）

**Files:**
- Create: `src/docgen/registry/manifest.ts`
- Create: `src/docgen/registry/families/operator.ts`
- Create: `scripts/registry/index.mjs`
- Create: `scripts/registry/index.test.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes: `RULE_OPS`、`AGENT_OPS`。
- Produces: `npm run index:write`、`npm run index:check`；`output/registry/index.json`。

- [ ] **Step 1: 写失败测试**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const run = (args, out) => spawnSync(process.execPath, ['scripts/registry/index.mjs', ...args, '--out', out], { encoding: 'utf8' })
const out = join(mkdtempSync(join(tmpdir(), 'idx-')), 'index.json')

test('索引：两次写入字节相同；手改即 stale', () => {
  assert.equal(run(['--write'], out).status, 0)
  const a = readFileSync(out, 'utf8')
  assert.equal(run(['--write'], out).status, 0)
  assert.equal(readFileSync(out, 'utf8'), a)
  writeFileSync(out, a.replace('"id": "eq"', '"id": "neq"'))
  assert.equal(run(['--check'], out).status, 1)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/registry/index.test.mjs`
Expected: FAIL，脚本不存在。

- [ ] **Step 3: 最小实现**

`manifest.ts` 导出 `FAMILIES`，先只有 operator；`operator.ts` 从注册表生成 `{id, params, mode, family}`；`index.mjs` 实现 `--write`（原子写、稳定排序、无时间戳）与 `--check`（重算比对，缺文件 `INDEX_MISSING`，不一致 `INDEX_STALE`，空家族 `INDEX_EMPTY_FAMILY`）。`package.json` 加两条脚本。

- [ ] **Step 4: 跑测试与命令**

Run:
```powershell
node --test scripts/registry/index.test.mjs
npm run index:write
npm run index:check
```
Expected: 全 exit 0；`output/registry/index.json` 生成。

- [ ] **Step 5: Commit**

```bash
git add scripts/registry src/docgen/registry package.json
git commit -m "feat: add registry index engine"
```

---

## Task 6: 索引三方差集与总门禁接线

**Files:**
- Modify: `scripts/registry/index.mjs`
- Modify: `scripts/registry/index.test.mjs`
- Modify: `scripts/check-all.mjs`
- Create: `src/docgen/registry/families/model.ts`
- Create: `src/docgen/registry/families/cli.ts`

**Interfaces:**
- Consumes: 索引条目、模型 JSON、`cli-specs`。
- Produces: `MISSING_IN_REGISTRY`、`MISSING_IN_DISCOVERY`、`UNUSED`（警告）。

- [ ] **Step 1: 写失败测试**

```js
test('三方差集：用了未登记 → MISSING_IN_REGISTRY', () => {
  const r = run(['--check', '--used', 'tests/fixtures/used.json'], out)
  assert.equal(r.status, 1)
  assert.match(r.stderr, /MISSING_IN_REGISTRY:notAnOp/)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/registry/index.test.mjs`
Expected: FAIL，无 `--used`。

- [ ] **Step 3: 最小实现**

引擎增加 `used` / `discovered` / `registered` 三集；`--used <file>` 读夹具，不加生产后门。`check-all.mjs` 加 `runCheck('registry-index', 'registry/index.mjs', /^registry index ok/)`。

- [ ] **Step 4: 跑测试与总门禁**

Run:
```powershell
node --test scripts/registry/index.test.mjs
npm run index:check
npm run check
```
Expected: 全 exit 0。

- [ ] **Step 5: Commit**

```bash
git add scripts/registry scripts/check-all.mjs src/docgen/registry
git commit -m "feat: reconcile registry index three ways"
```

---

## Task 7: agent 未知键与值形态

**Files:**
- Modify: `src/docgen/models/agents/types/base.ts`
- Create: `scripts/common/checks/check-model-values.mjs`
- Create: `scripts/common/checks/check-model-values.test.mjs`
- Modify: `package.json`

**Interfaces:**
- Consumes: 模型 JSON。
- Produces: `UNKNOWN_KEY:<path>`、`PROSE_VALUE:<path>`。

- [ ] **Step 1: 写失败测试**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { scanValue } from './check-model-values.mjs'

test('整句即红，纯名词放行', () => {
  assert.deepEqual(scanValue({ text: '每行必答，缺答 = 不合格。' }, '$'), ['PROSE_VALUE:$.text'])
  assert.deepEqual(scanValue({ term: '好学生' }, '$'), [])
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-model-values.test.mjs`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

`scanValue` 遍历字符串：含句末标点 + 谓语/连接词 → `PROSE_VALUE`。`base.ts` 的 `validate` 增加未知键拒绝：`Object.keys(obj)` 不在 `fields` → `UNKNOWN_KEY:<key>`。`package.json` 加 `check:model`。

- [ ] **Step 4: 跑测试与检查**

Run:
```powershell
node --test scripts/common/checks/check-model-values.test.mjs
npm run check:model
```
Expected: 全 exit 0；现有模型不红。

- [ ] **Step 5: Commit**

```bash
git add scripts/common/checks src/docgen/models/agents/types/base.ts package.json
git commit -m "feat: reject unknown keys and prose values"
```

---

## Task 8: 定义结构体与四条门（rule）

**Files:**
- Create: `src/docgen/models/shared/definitions.ts`
- Create: `data/docgen/definitions/common/.gitkeep`、`data/docgen/definitions/rule/.gitkeep`、`data/docgen/definitions/agent/.gitkeep`
- Create: `src/docgen/models/shared/test/definitions.test.ts`
- Modify: `src/docgen/models/rules/types/schema.ts`
- Modify: `src/docgen/models/rules/render/body.ts`

**Interfaces:**
- Consumes: 定义源文件、`gloss`。
- Produces: `DEF_DANGLING`、`DEF_ORPHAN`、`DEF_DUPLICATE`、`DEF_INDEX_STALE`。

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { validateDefinitions } from '../definitions.ts'

test('定义四条门', () => {
  const defs = [{ id: 'common.a', term: '甲', body: [] }]
  assert.ok(validateDefinitions(defs, ['common.b']).some((e) => e.startsWith('DEF_DANGLING:common.b')))
  assert.ok(validateDefinitions(defs, []).some((e) => e.startsWith('DEF_ORPHAN:common.a')))
  assert.ok(validateDefinitions([...defs, defs[0]], []).some((e) => e.startsWith('DEF_DUPLICATE:common.a')))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/shared/test/definitions.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

`definitions.ts`：加载 `data/docgen/definitions/**`，`validateDefinitions(defs, refs, fingerprints = {})` 返回错误码数组；`stale` 用 `fingerprints[id]` 比对。rule 的 `gloss` 支持 `id` / `ref`；`body.ts` 渲染时 inline 定义正文，文字不变。

- [ ] **Step 4: 跑测试与门禁**

Run:
```powershell
node --test src/docgen/models/shared/test/definitions.test.ts
npm run rules:check
npm run check:model
```
Expected: 全 exit 0；rule 生成物不变。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/models/shared data/docgen/definitions src/docgen/models/rules
git commit -m "feat: add structured definitions with four gates"
```

---

## Task 9: 技能脚本迁移（S0–S6）

**Files:**
- Modify: `src/docgen/infra/render.ts`
- Modify: `scripts/agent-modeling/lib/render.mjs`
- Modify: `scripts/agent-modeling/lib/verify.mjs`
- Modify: `src/docgen/models/agents/render/index.ts`
- Modify: `src/docgen/models/agents/test/render-sections.test.ts`
- Modify: `src/docgen/models/agents/test/c5-matrix.test.ts`
- Modify: `skills/agent-modeling/SKILL.md`
- Modify: `scripts/common/tools/build-cli-inventory.mjs`

**Interfaces:**
- Consumes: `agentKind`、`renderModel`、`report`、`expand`。
- Produces: `renderModelFrom(kind, { modelPath, shared? })`；两个技能脚本改为适配器。

- [ ] **Step 1: 冻结 S0 哈希**

Run:
```powershell
Get-ChildItem data/docgen/models/agents/jsons -Directory | Where-Object Name -NotLike '_*' | ForEach-Object {
  node scripts/agent-modeling/lib/render.mjs "data/docgen/models/agents/jsons/$($_.Name)/index.json" --out "tmp/skill-render-before/$($_.Name)"
  node scripts/agent-modeling/lib/verify.mjs "data/docgen/models/agents/jsons/$($_.Name)/index.json"
}
```
Expected: 18 席都有输出；保存状态行。

- [ ] **Step 2: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { renderModel, renderModelFrom } from '../../infra/render.ts'
import { kind } from '../kind.ts'

test('两条渲染入口同一席字节相等', () => {
  assert.equal(renderModelFrom(kind, { modelPath: 'data/docgen/models/agents/jsons/reviewer-audit/index.json' }).text, renderModel(kind, 'reviewer-audit').text)
})
```

- [ ] **Step 3: 跑测试确认失败**

Run: `node --test src/docgen/models/agents/test/render-sections.test.ts`
Expected: FAIL，`renderModelFrom` 不存在。

- [ ] **Step 4: 最小实现**

`infra/render.ts` 提取内部 `renderFrom(kind, M, shared)`，新增 `renderModelFrom`。`render.mjs` 改 import；`verify.mjs` 改 import `report` / `anyError` / `expand`，用 `resolveEntry` 替换硬编码路径。测试改走统一入口。

- [ ] **Step 5: 删重复驱动并复跑**

删 `agents/render/index.ts` 的 `renderModel` / `typeOf`，保留 `TYPE_SECTIONS` / `BLOCK_SECTIONS`。Run:
```powershell
node --test src/docgen/models/agents/test/render-sections.test.ts
npm run agents:check
npm run check
```
Expected: 全 exit 0；S0 哈希不变。

- [ ] **Step 6: 计数与清理**

Run:
```powershell
(Get-ChildItem tmp/skill-render-before -Filter *.md).Count  # 必须为 18
Remove-Item -Recurse -Force tmp/skill-render-before
```
Expected: 计数 18；tmp 清理后为空。

- [ ] **Step 7: Commit**

```bash
git add src/docgen/infra/render.ts scripts/agent-modeling src/docgen/models/agents skills/agent-modeling scripts/common/tools/build-cli-inventory.mjs
git commit -m "refactor: migrate agent-modeling scripts to unified engine"
```

---

## Task 10: 技能内容最小闭环与复制检测（M5）

**Files:**
- Create: `skills/modeling-conventions/references/model-contract.md`
- Create: `scripts/common/checks/check-skill-single-source.mjs`
- Create: `scripts/common/checks/check-skill-single-source.test.mjs`
- Create: `data/docgen/terms/common.json`、`data/docgen/terms/rule.json`、`data/docgen/terms/agent.json`
- Modify: `skills/rule-modeling/SKILL.md`
- Modify: `skills/agent-modeling/SKILL.md`
- Modify: `skills/modeling-conventions/SKILL.md`
- Modify: `package.json`

**Interfaces:**
- Consumes: 技能正文、reference、术语登记。
- Produces: `SKILL_COPY:<file>`、`SKILL_POINTER:<name>`、`TERM_UNREGISTERED:<term>`。

- [ ] **Step 1: 写失败测试**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { scanSkills } from './check-skill-single-source.mjs'

test('复制判据与悬空指针都红', () => {
  const r = scanSkills({ 'a/SKILL.md': '按 missing-skill 执行', 'b/SKILL.md': '同一段判据' })
  assert.ok(r.some((x) => x.startsWith('SKILL_POINTER:missing-skill')))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-skill-single-source.test.mjs`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

新增 `model-contract.md`（类型家族、算子、定义、翻译协议、索引用法）；两个建模技能只加指针；`check-skill-single-source.mjs` 导出 `scanSkills(files, opts = { terms: [] })`，做复制、悬空指针、术语登记；`package.json` 加 `check:skills`；`check-all` 加 `runCheck('skill-single-source', ...)`。

- [ ] **Step 4: 跑测试与门禁**

Run:
```powershell
node --test scripts/common/checks/check-skill-single-source.test.mjs
npm run check:skills
npm run check
```
Expected: 全 exit 0。

- [ ] **Step 5: Commit**

```bash
git add skills data/docgen/terms scripts/common/checks package.json
git commit -m "docs: point modeling skills to single contract source"
```

---

## Task 11: 故障注入与 gate-record 收口（M1–M5）

**Files:**
- Modify: `docs/devworkflows/20261130120000-model-render-unification/gate-record.md`

**Interfaces:**
- Consumes: Task 3–10 的检查器。
- Produces: 六类注入记录。

- [ ] **Step 1: 逐条注入**

按 testcase 的注入协议执行六类：未注册算子、agent 未知键、整句、悬空定义、手改索引、技能复制判据。

- [ ] **Step 2: 记录红与复原**

每类记录：注入文件与键、命令、exit、错误码；复原后复跑，记录 exit 0。

- [ ] **Step 3: 跑全量门禁**

Run: `npm run check`
Expected: exit 0。

- [ ] **Step 4: 更新 gate-record**

写六行台账：milestone、detector、negative、block、fix、reverify。

- [ ] **Step 5: Commit**

```bash
git add docs/devworkflows/20261130120000-model-render-unification
git commit -m "test: record model-render unification fault injections"
```

---

## 不在本计划：M6

M6（句式层、布局收口、agent 全量迁移、输出重签）另立 plan。句式节点的 schema 已补到 spec §13（`Clause`、`ConnectorId`、渲染与校验口径）；第二份 plan 可据此编写，仍不在本计划执行。

## Self-Review

- Spec 覆盖：M0–M5 的失败面、A1–A10、定义四条门、索引新鲜度、技能脚本与内容，均有任务对应；M6 明确拆出。
- 占位扫描：无 TBD / TODO；每个任务有文件、接口、测试代码、命令、预期。
- 类型一致：`RULE_OPS` / `AGENT_OPS` / `renderModelFrom` / `validateDefinitions` / `assertKnownOps` / `scanValue` / `scanSkills` 在后续任务中复用同名。

---

## Rev.2 增补（回应 delivery-audit 的 P0 / P1）

本轮审计 P0=4、P1=10，打回。以下为正式增补任务，执行顺序见本节末。

### Task 1A：登记业务错误码（插在 Task 1 与 Task 2 之间）

**Files:**
- Modify: `src/docgen/builders/cli/exitCodes.ts`
- Create: `src/docgen/builders/cli/test/exitCodes.test.ts`

**Interfaces:**
- Consumes: `exitCodeFor(code)`
- Produces: 17 个业务码 → exit 1

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { exitCodeFor } from '../exitCodes.ts'

test('业务错误码统一 exit 1', () => {
  const codes = ['UNKNOWN_KEY', 'UNKNOWN_OPERATOR', 'UNKNOWN_TYPE', 'UNKNOWN_NODE', 'PROSE_VALUE', 'DEF_DANGLING', 'DEF_ORPHAN', 'DEF_DUPLICATE', 'DEF_INDEX_STALE', 'INDEX_MISSING', 'INDEX_STALE', 'INDEX_EMPTY_FAMILY', 'OUTPUT_MISMATCH', 'SKILL_COPY', 'SKILL_POINTER', 'TERM_UNREGISTERED', 'BASELINE_NO_NOTE']
  for (const code of codes) assert.equal(exitCodeFor(code), 1)
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/builders/cli/test/exitCodes.test.ts`
Expected: FAIL，码未登记。

- [ ] **Step 3: 最小实现**

在 EXIT 表补：`UNKNOWN_KEY`、`UNKNOWN_OPERATOR`、`UNKNOWN_TYPE`、`UNKNOWN_NODE`、`PROSE_VALUE`、`DEF_DANGLING`、`DEF_ORPHAN`、`DEF_DUPLICATE`、`DEF_INDEX_STALE`、`INDEX_MISSING`、`INDEX_STALE`、`INDEX_EMPTY_FAMILY`、`OUTPUT_MISMATCH`、`SKILL_COPY`、`SKILL_POINTER`、`TERM_UNREGISTERED`、`BASELINE_NO_NOTE`，全部映射 1；`MissingComponentData` 沿用现有映射。

- [ ] **Step 4: 跑测试与总门禁**

Run:
```powershell
node --test src/docgen/builders/cli/test/exitCodes.test.ts
npm run check
```
Expected: exit 0。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/builders/cli
git commit -m "feat: register model contract error codes"
```

### Task 1B：语义校验接入 check（P0-2）

**Files:**
- Modify: `src/docgen/builders/cli.ts`
- Create: `src/docgen/builders/cli/check-semantic.ts`
- Create: `src/docgen/builders/cli/test/check-semantic.test.ts`

**Interfaces:**
- Consumes: `collectModelFindings()`、rule `check()`
- Produces: `semanticFindings(model): string[]`；`--check` 在字节比对后调用它

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { semanticFindings } from '../check-semantic.ts'

test('语义检查：未知算子被报出', () => {
  const errs = semanticFindings({ checkCriteria: { c: { observable: [{ op: 'notAnOp' }] } } })
  assert.ok(errs.some((e) => e.startsWith('UNKNOWN_OPERATOR:')))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/builders/cli/test/check-semantic.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

新增 `semanticFindings(model)`：agent 侧调用 `assertKnownOps` / `assertKnownModel`，rule 侧调用 `check`；`cli.ts` 的 `--check` 分支在字节比对后调用它，任一 finding 即 exit 1。历史未知项由 Task 7A 的豁免机制承接。

- [ ] **Step 4: 跑测试与总门禁**

Run:
```powershell
node --test src/docgen/builders/cli/test/check-semantic.test.ts
npm run check
```
Expected: exit 0。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/builders/cli.ts src/docgen/builders/agents/test
git commit -m "feat: run semantic checks in generate --check"
```

### Task 4A：未知类型、节点、布局（并入 Task 4）

**Files:**
- Create: `src/docgen/registry/model-check.ts`
- Modify: `src/docgen/models/agents/verify/operators.ts`（复用 `assertKnownModel`）
- Create: `src/docgen/models/agents/test/known-model.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { assertKnownModel } from '../../../registry/model-check.ts'
import { kind as agentKind } from '../kind.ts'
import { kind as ruleKind } from '../../rules/kind.ts'

test('未知类型、节点、布局都被报出', () => {
  assert.ok(assertKnownModel(agentKind, { modelType: 'Bogus' }).some((e) => e.startsWith('UNKNOWN_TYPE:Bogus')))
  assert.ok(assertKnownModel(ruleKind, { when: { nope: [] } }).some((e) => e.startsWith('UNKNOWN_NODE:')))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/agents/test/known-model.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

`assertKnownModel(kind, model)` 用 `kind.types`、`kind.sections`、`kind.layout` 校验；未知节点键报 `UNKNOWN_NODE:<path>`；布局指向未注册段报 `MissingComponentData:<section>`；`verify/operators.ts` 改为复用它。

- [ ] **Step 4: 跑测试与总门禁**

Run:
```powershell
node --test src/docgen/models/agents/test/known-model.test.ts
npm run agents:check
npm run rules:check
npm run agents:preview
npm run rules:preview
```
Expected: 检查命令 exit 0；preview 在未知布局时 exit 2。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/registry src/docgen/models/agents src/docgen/models/rules
git commit -m "feat: reject unknown types nodes and layouts"
```

### Task 6A：OUTPUT_MISMATCH 与总门禁接线（P1-2、P1-10）

**Files:**
- Create: `scripts/registry/output.mjs`
- Create: `scripts/registry/output.test.mjs`
- Modify: `scripts/check-all.mjs`

- [ ] **Step 1: 写失败测试**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { reconcile } from './output.mjs'

test('产物多一个或少一个都报 OUTPUT_MISMATCH', () => {
  assert.deepEqual(reconcile(['a'], ['a', 'b']), ['OUTPUT_MISMATCH:b'])
  assert.deepEqual(reconcile(['a', 'b'], ['a']), ['OUTPUT_MISMATCH:b'])
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/registry/output.test.mjs`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

`reconcile(models, outputs)` 双向差集，接入 `check:model`（Task 7 创建后接线）；补 TC-54/55：多一个产物、少一个产物都报 `OUTPUT_MISMATCH`。`check:model` / `check:skills` 的 check-all 接线在 Task 7 与 Task 10。

- [ ] **Step 4: 跑测试与总门禁**

Run:
```powershell
node --test scripts/registry/output.test.mjs
npm run check
```
Expected: exit 0。

- [ ] **Step 5: Commit**

```bash
git add scripts/registry scripts/check-all.mjs
git commit -m "feat: reconcile model outputs and wire checks"
```

### Task 7A：豁免与 check-model-prose 合并（P1-4、P1-6）

**Files:**
- Create: `data/docgen/registry/waivers.json`
- Create: `scripts/common/checks/check-waivers.mjs`
- Modify: `scripts/common/checks/check-model-prose.mjs`
- Modify: `scripts/check-all.mjs`

- [ ] **Step 1: 写失败测试**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { scanWaivers } from './check-waivers.mjs'

test('豁免四负一正', () => {
  assert.ok(scanWaivers([{ id: 'w1', owner: 'x', reason: 'r', expiresAt: '2000-01-01' }]).some((e) => e.startsWith('WAIVER_EXPIRED:w1')))
  assert.ok(scanWaivers([{ id: 'w2', reason: 'r', expiresAt: '2999-01-01' }]).some((e) => e.startsWith('WAIVER_INCOMPLETE:w2')))
  assert.ok(scanWaivers([{ id: 'w3', owner: 'x', expiresAt: '2999-01-01' }]).some((e) => e.startsWith('WAIVER_INCOMPLETE:w3')))
  assert.ok(scanWaivers([{ id: 'w4', owner: 'x', reason: 'r' }]).some((e) => e.startsWith('WAIVER_INCOMPLETE:w4')))
  assert.deepEqual(applyWaivers(['UNKNOWN_KEY:a'], [{ id: 'UNKNOWN_KEY:a', owner: 'x', reason: 'r', expiresAt: '2999-01-01' }]), [])
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-waivers.test.mjs`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

`check-waivers` 校验三要素与期限；`applyWaivers(findings, waivers)` 过滤匹配的 finding；`check-model-prose` 改为调用 `check-model-values`，不再保留第二套值判断；`check:model` 聚合 `semanticFindings`（agent 侧 `assertKnownOps` + `assertKnownModel`，rule 侧 `check`）、`check-model-values`、定义四条门与 Task 6A 的 output reconcile；`check-all` 增加 `runCheck('model-values', ...)` 与 `runCheck('waivers', ...)` 两段。

- [ ] **Step 4: 跑测试与总门禁**

Run:
```powershell
node --test scripts/common/checks/check-waivers.test.mjs
npm run check
```
Expected: exit 0。

- [ ] **Step 5: Commit**

```bash
git add data/docgen/registry scripts/common/checks scripts/check-all.mjs
git commit -m "feat: add waivers and unify prose value checks"
```

### Task 8A：定义 stale 负例（P1-7）

在 Task 8 Step 1 的测试补一行：

```ts
assert.ok(validateDefinitions(defs, ['common.a'], { 'common.a': 'sha256:old' }).some((e) => e.startsWith('DEF_INDEX_STALE:common.a')))
```

Step 4 加 `npm run check:model`。

### Task 10A：技能负例（P1-8）

在 Task 10 Step 1 的测试补两行：

```js
assert.ok(scanSkills({ 'a/SKILL.md': '同一段判据', 'b/SKILL.md': '同一段判据' }).some((x) => x.startsWith('SKILL_COPY:')))
assert.ok(scanSkills({ 'a/SKILL.md': '使用未登记词' }, { terms: [] }).some((x) => x.startsWith('TERM_UNREGISTERED:')))
```

### M6 承接清单（P1-3、P1-5）

| 项 | 承接 |
|---|---|
| 句式节点、连接词枚举 | M6-1：先补句式 schema 的 spec，再写第二份 plan |
| 句子模板、literal 退役 | M6-2 |
| manual 四件、label-only 转换 | M6-3 |
| 布局收口、agent 全量迁移 | M6-4 |
| BASELINE_NO_NOTE 的六类注入 | M6-5；M1–M5 只做检查，不作为出口 |

### 修订后执行顺序

Task 1 → 1A → 2 → 3 → 4（含 4A）→ 5 → 6（含 6A）→ 7（含 7A）→ 1B → 8（含 8A）→ 9 → 10（含 10A）→ 11 → M6。

### P2 处置

| # | 处置 |
|---|---|
| P2-1 回滚步骤 | 采纳：执行时每个 Commit 前写「回滚：git revert <sha> 或重生成」 |
| P2-2 硬编码 count 18 | 采纳：已改为改 `"id": "eq"` |
| P2-3 `--inject-used` 生产后门 | 采纳：Task 6 改用 `tests/fixtures/used.json` 夹具，不加生产后门 |
| P2-4 Task 9 文件与步骤不一致 | 采纳：执行时按 Files 逐项补步骤 |
| P2-5 18 席计数与 tmp 清理 | 采纳：Task 9 加计数断言，结束删 `tmp/skill-render-before` |
| P2-6 三命名空间 | 采纳：Task 8 Files 已建 common / rule / agent |
| P2-7 TC 编号 | 采纳：执行时为每个任务头补「承接 TC-xx」 |
