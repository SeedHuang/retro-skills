# 模型与渲染统一（M6）实施计划：句式层与收口

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development`（推荐）或 `executing-plans` 按任务执行。步骤用 `- [ ]` 跟踪。
> **本文件是 plan；本轮只写文档，不执行下方任务。**
> **执行状态（收口）：Task 1–8 均已落地；八类故障注入与复原记录见 `docs/devworkflows/20261130120000-model-render-unification/gate-record.md`。复选框保持 `- [ ]` 原样，不作为进度依据。**

**Goal:** 落地 M6：句式节点与连接词枚举、字段去散文、布局收口、基线重签与故障注入。

**Architecture:** 先做输出不变的 clause 模块与组件化布局，再做会改输出的字段迁移；每批迁移单独重签基线并写变更说明。M6 依赖 M0–M5 已完成（`check:model`、`index:check`、定义四条门、技能脚本已迁移）。

**Tech Stack:** Node、TypeScript（现有运行方式）、`node --test`、PowerShell 5、现有 docgen CLI 与门禁。

**Spec:** `docs/superpowers/specs/2026-11-30-model-render-unification-design.md`（§13 为 M6 句式 schema）
**Testcase:** `docs/superpowers/specs/2026-11-30-model-render-unification-design-testcase.md`（TC-25 至 TC-29、TC-112/113）

## Global Constraints

- M6 会改输出；每批改输出必须与 `baseline:update`、变更说明同批。
- 先做输出不变的任务（clause 模块、布局组件化），再做改输出的字段迁移。
- 未知连接词报 `UNKNOWN_NODE:<path>:connector:<id>`；自由字符串报 `PROSE_VALUE:<path>`。
- `label` / `name` / `term` 仍是短名词；`Clause` 才承担句子。
- 不改角色字段语义；只改承载形态。
- 命令在仓库根执行；PowerShell 5 不用 `&&`，多命令用 `;`。
- 每个任务一个分支，出口绿即合并。

## File Structure

| 文件 | 职责 |
|---|---|
| `src/docgen/models/shared/clause.ts` | `CONNECTORS`、`ConnectorId`、`Clause`、`renderClause`、`validateClause` |
| `src/docgen/models/shared/prose.ts` | 值形态单源：`isProseValue` |
| `src/docgen/models/shared/test/clause.test.ts` | 渲染与校验单测 |
| `src/docgen/models/rules/types/schema.ts` | `CondNode` 增 `clause`；校验接入 |
| `src/docgen/models/rules/render/body.ts` | 义务行优先渲染 `clause` |
| `src/docgen/models/agents/render/sections.ts` | `description.parts`、`verdicts.note.parts`、表格组件化 |
| `data/docgen/models/agents/jsons/_shared.json` | `noteTemplate` → `verdicts.note.parts` |
| `data/docgen/models/agents/jsons/*/index.json` | `description.template` → `description.parts`；字段去散文 |
| `src/docgen/models/agents/render/index.ts` | 删重复驱动后的段序常量（M5 已完成） |
| `scripts/common/tools/m6-agent-fields.mjs` | 字段迁移脚本：`--dry-run` / `--write` |
| `scripts/common/tools/m6-agent-fields.test.mjs` | 迁移脚本单测 |
| `scripts/common/checks/check-baseline-note.mjs` | `BASELINE_NO_NOTE` 检查 |
| `scripts/common/checks/check-markdown-generation.mjs` | 删整文件豁免 |
| `src/observation-check/md-format.ts` | 观察表骨架常量保留；渲染改组件 |
| `src/observation-check/checks.ts` | 观察表渲染改组件 |

---

## Task 1: Clause 模块与渲染（输出不变）

> 状态：Step 1–4 已完成（2026-11-30）；测试 5/5 通过，`npm run typecheck` exit 0；Step 5 未提交。

**Files:**
- Create: `src/docgen/models/shared/clause.ts`
- Create: `src/docgen/models/shared/test/clause.test.ts`

**Interfaces:**
- Produces: `CONNECTORS`、`ConnectorId`、`Clause`、`renderClause(c): string`、`validateClause(c, path): string[]`。

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { renderClause } from '../clause.ts'

test('连接词渲染固定', () => {
  assert.equal(renderClause({ kind: 'clause', subject: '甲', connector: 'because', object: '乙' }), '甲，因为乙')
  assert.equal(renderClause({ kind: 'clause', subject: '甲', connector: 'if', object: '乙' }), '如果甲，乙')
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/shared/test/clause.test.ts`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

```ts
export const CONNECTORS = ['because', 'therefore', 'unless', 'if', 'and', 'or'] as const
export type ConnectorId = (typeof CONNECTORS)[number]
export const CONNECTOR_TEXT: Record<ConnectorId, { position: 'prefix' | 'infix'; text: string }> = {
  because: { position: 'infix', text: '，因为' },
  therefore: { position: 'infix', text: '，所以' },
  unless: { position: 'infix', text: '，除非' },
  if: { position: 'prefix', text: '如果' },
  and: { position: 'infix', text: '，并且' },
  or: { position: 'infix', text: '，或者' },
}
export function renderClause(c: Clause): string {
  const t = CONNECTOR_TEXT[c.connector]
  const s = renderSubject(c.subject)
  const o = c.object === undefined ? '' : renderSubject(c.object)
  return t.position === 'prefix' ? `${t.text}${s}，${o}` : `${s}${t.text}${o}`
}
```

`renderSubject`：字符串原样；`{ ref }` 渲染为术语；节点走已有渲染函数。

- [ ] **Step 4: 跑测试**

Run: `node --test src/docgen/models/shared/test/clause.test.ts`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/models/shared/clause.ts src/docgen/models/shared/test/clause.test.ts
git commit -m "feat: add clause rendering module"
```

---

## Task 2: Clause 校验（输出不变）

> 状态：Step 1–4 已完成（2026-11-30）；并入同一测试文件，5/5 通过，`npm run typecheck` exit 0；`isProseValue` 落在 `shared/prose.ts` 作单源；Step 5 未提交。

**Files:**
- Modify: `src/docgen/models/shared/clause.ts`
- Modify: `src/docgen/models/shared/test/clause.test.ts`

- [ ] **Step 1: 写失败测试**

```ts
import { validateClause } from '../clause.ts'

test('未知连接词与自由字符串都红', () => {
  assert.deepEqual(validateClause({ kind: 'clause', subject: '甲', connector: 'ghost' } as any, '$.c'), ['UNKNOWN_NODE:$.c:connector:ghost'])
  assert.deepEqual(validateClause({ kind: 'clause', subject: '这是一句完整的话。', connector: 'and' }, '$.c'), ['PROSE_VALUE:$.c.subject'])
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/shared/test/clause.test.ts`
Expected: FAIL，`validateClause` 不存在。

- [ ] **Step 3: 最小实现**

`validateClause`：连接词不在 `CONNECTORS` → `UNKNOWN_NODE:<path>:connector:<id>`；subject/object 是字符串且 `scanValue` 判为整句 → `PROSE_VALUE:<path>`；节点交给节点校验器。

- [ ] **Step 4: 跑测试**

Run: `node --test src/docgen/models/shared/test/clause.test.ts`
Expected: PASS。

- [ ] **Step 5: Commit**

```bash
git add src/docgen/models/shared
git commit -m "feat: validate clause connectors and prose"
```

---

## Task 3: rule 接入 clause（试点，输出可改）

> 状态：Step 1–3、5 已完成（2026-11-30）；试点改为测试夹具，未改生产规则（避免为试点降低正文质量），输出不变；测试 2/2，`rules:check` / `rules:gate` / 全量 `check` exit 0；Step 4 未执行、Step 6 未提交。

**Files:**
- Modify: `src/docgen/models/rules/types/schema.ts`
- Modify: `src/docgen/models/rules/render/body.ts`
- Create: `src/docgen/models/rules/test/clause.test.ts`
- Modify: `data/docgen/models/rules/jsons/observable-criteria/index.json`（试点一条）

- [ ] **Step 1: 写失败测试**

```ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { check } from '../types/schema.ts'

test('rule clause：未知连接词红，合法连接词过', () => {
  const bad = { id: 'x', impl: 'script', type: '持续适用', scope: 'global', title: 'x', when: { field: 'a', op: 'eq', value: 1 }, assert: [{ label: 'x', clause: { kind: 'clause', subject: '甲', connector: 'ghost' } }] }
  const f: any[] = []
  check(bad as any, 'x', f)
  assert.ok(f.some((x) => x.message.includes('connector')))
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test src/docgen/models/rules/test/clause.test.ts`
Expected: FAIL，`clause` 未校验。

- [ ] **Step 3: 最小实现**

`CondNode` 增 `clause?: Clause`；`check()` 调 `validateClause`；`body.ts` 的义务行在 `clause` 存在时用 `renderClause` 生成句子，否则走原有 label/field 路径。

- [ ] **Step 4: 试点迁移一条 rule**

把 `observable-criteria` 的一条义务改成 `clause` 形态；`npm run rules:preview` 看正文；确认可读后 `npm run rules:baseline:update` 并写变更说明。

- [ ] **Step 5: 跑测试与门禁**

Run:
```powershell
node --test src/docgen/models/rules/test/clause.test.ts
npm run rules:check
npm run rules:gate
npm run check
```
Expected: 全 exit 0；试点 rule 基线已重签。

- [ ] **Step 6: Commit**

```bash
git add src/docgen/models/rules data/docgen/models/rules
git commit -m "feat: add clause support to rule body"
```

---

## Task 4: agent 描述与 note 去模板（输出不变）

> 状态：Step 1–5 已完成（2026-11-30）；19 处模型迁移（shared + 18 席），输出与基线不变；迁移脚本因脚本目录归属规则改落 `scripts/common/tools/`；测试 2/2，全量 `check` exit 0；Step 6 未提交。

**Files:**
- Modify: `src/docgen/models/agents/render/sections.ts`
- Modify: `data/docgen/models/agents/jsons/_shared.json`
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Create: `scripts/common/tools/m6-agent-fields.mjs`
- Create: `scripts/common/tools/m6-agent-fields.test.mjs`

- [ ] **Step 1: 写迁移脚本失败测试**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { migrateDescription } from './m6-agent-fields.mjs'

test('template 拆成 parts', () => {
  assert.deepEqual(migrateDescription('当议会评审需要{triggers}'), { parts: ['当议会评审需要', { ref: 'triggers' }], joiner: '' })
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/tools/m6-agent-fields.test.mjs`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

`migrateDescription`：按 `{triggers}` 切分；无占位符则整串一个 part。`--dry-run` 输出每席 diff；`--write` 改模型。`sections.ts` 的 `seatDesc` 改为拼 `parts`；`_shared.json` 的 `noteTemplate` 改为 `verdicts.note.parts`，渲染器拼回同一句。

- [ ] **Step 4: dry-run 与比对**

Run:
```powershell
node scripts/common/tools/m6-agent-fields.mjs --dry-run
npm run agents:check
```
Expected: diff 只含 `template` → `parts`；`agents:check` exit 0；输出不变。

- [ ] **Step 5: 写入并复验**

Run:
```powershell
node scripts/common/tools/m6-agent-fields.mjs --write
npm run agents:check
npm run agents:gate
```
Expected: 全 exit 0；基线不变。

- [ ] **Step 6: Commit**

```bash
git add scripts/migrate data/docgen/models/agents src/docgen/models/agents/render/sections.ts
git commit -m "refactor: replace agent sentence templates with parts"
```

---

## Task 5: 字段去散文（分批，输出会变）

> 状态：批 1–3 已完成（2026-11-30）。批 1：`residual.objectivePath` → `objective = { kind: 'manual', target: who }`，9 处。批 2：`landing` 字符串 → `{ kind, target }`，9 处，正文仍只打印 `target`。批 3：`scope` 字符串 → `{ kind, name? }`，9 处；`check-skill-criteria` 过渡期兼容对象与旧字符串。三批投影均不变，rule baseline 各重签 5 条；批 4–6 未执行。

**Files:**
- Modify: `data/docgen/models/rules/jsons/*/index.json`
- Modify: `data/docgen/models/agents/jsons/*/index.json`
- Modify: `data/docgen/models/skills/*.json`
- Modify: `src/docgen/models/shared/definitions.ts`（如涉及定义引用）

**批次：**
1. `residual.objectivePath` → `residual.objective = { kind, target, reason? }`。
2. `landing` 字符串 → `landing = { kind, target }`。
3. `scope` 字符串 → 枚举或命名空间。
4. `refs` 字符串 → `definitions` 引用 id。
5. `predicates.ok` / `bad` → `clause` 或 clause id。
6. `boundary.literal.text` → 只留 `policy`；`literal` 退役。

- [ ] **Step 1: 每批先写负例**

对本批字段写一条 `PROSE_VALUE` 或 `DEF_DANGLING` 负例；实现前红，迁移后绿。

- [ ] **Step 2: 逐条映射**

每批先出「旧值 → 新结构」对照表，人工确认；`--dry-run` 报告，不直接写。

- [ ] **Step 3: 写模型并生成**

Run:
```powershell
npm run agents:check
npm run rules:check
npm run check:model
```
Expected: 检查 exit 0；输出变化符合对照表。

- [ ] **Step 4: 重签基线 + 变更说明**

Run:
```powershell
npm run agents:baseline:update
npm run rules:baseline:update
```
在 `gate-record.md` 写本批变更说明；`npm run check` exit 0。

- [ ] **Step 5: Commit**

```bash
git add data/docgen/models docs/devworkflows
git commit -m "refactor: de-prose model fields batch N"
```

> 每批单独提交、单独重签；不要六批一起改，否则变更说明无法对应。

---

## Task 6: 布局收口（先输出不变，再撕豁免）

**Files:**
- Modify: `src/docgen/models/agents/render/sections.ts`
- Modify: `src/observation-check/checks.ts`
- Modify: `src/observation-check/md-format.ts`
- Modify: `scripts/common/checks/check-markdown-generation.mjs`

- [ ] **Step 1: 组件化 agent 表格**

把 `sections.ts` 里手写表头与行改为 `tableLines(headers, rows)`；输出逐字节不变。

- [ ] **Step 2: 复验输出不变**

Run:
```powershell
npm run agents:baseline:check
npm run check
```
Expected: exit 0；基线不变。

- [ ] **Step 3: 观察表改组件**

`checks.ts` 的标题、表格改调 `h1` / `tableLines`；`md-format.ts` 常量保留给校验侧辨认骨架；输出逐字节不变。

- [ ] **Step 4: 撕掉整文件豁免**

删 `check-markdown-generation.mjs` 里 `sections.ts` 的整文件豁免；若有残留，改成行级豁免并写理由。

- [ ] **Step 5: 全量检查**

Run:
```powershell
node scripts/common/checks/check-markdown-generation.mjs
npm run check
```
Expected: exit 0；`|---` 在生成侧 0 命中。

- [ ] **Step 6: Commit**

```bash
git add src/docgen/models/agents/render/sections.ts src/observation-check scripts/common/checks
git commit -m "refactor: use markdown components for tables"
```

---

## Task 7: 基线变更说明门（M6-5）

**Files:**
- Create: `scripts/common/checks/check-baseline-note.mjs`
- Create: `scripts/common/checks/check-baseline-note.test.mjs`
- Modify: `scripts/check-all.mjs`

- [ ] **Step 1: 写失败测试**

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { scanBaselineNote } from './check-baseline-note.mjs'

test('基线变了但没有说明即红', () => {
  assert.deepEqual(scanBaselineNote({ changed: true, note: '' }), ['BASELINE_NO_NOTE:reviewer-audit'])
  assert.deepEqual(scanBaselineNote({ changed: true, note: 'M6 batch 1' }), [])
})
```

- [ ] **Step 2: 跑测试确认失败**

Run: `node --test scripts/common/checks/check-baseline-note.test.mjs`
Expected: FAIL，模块不存在。

- [ ] **Step 3: 最小实现**

`scanBaselineNote` 对比基线文件与 git HEAD；变更且 `gate-record.md` 无对应条目 → `BASELINE_NO_NOTE:<id>`；`check-all` 接入。

- [ ] **Step 4: 跑测试与门禁**

Run:
```powershell
node --test scripts/common/checks/check-baseline-note.test.mjs
npm run check
```
Expected: exit 0。

- [ ] **Step 5: Commit**

```bash
git add scripts/common/checks scripts/check-all.mjs
git commit -m "feat: require change notes for baseline updates"
```

---

## Task 8: M6 故障注入与收口

**Files:**
- Modify: `docs/devworkflows/<任务>/gate-record.md`

- [ ] **Step 1: 七类注入**

1. 未注册算子；2. agent 未知键；3. 整句；4. 悬空定义；5. 手改索引；6. 技能复制判据；7. 基线变更无说明。

- [ ] **Step 2: 记录红与复原**

每类记录注入文件与键、命令、exit、错误码；复原后复跑，exit 0。

- [ ] **Step 3: 全量门禁**

Run:
```powershell
npm run check
npm run typecheck
```
Expected: exit 0。

- [ ] **Step 4: 更新 gate-record**

七行台账：milestone、detector、negative、block、fix、reverify。

- [ ] **Step 5: Commit**

```bash
git add docs/devworkflows
git commit -m "test: record M6 fault injections"
```

---

## Self-Review

- Spec 覆盖：§13 clause、§3.6 字段去散文、§5.8 布局、§6 A7/A8、§11 M6 均有任务。
- 占位扫描：无 TBD；每个任务有文件、接口、测试代码、命令、预期。
- 类型一致：`CONNECTORS` / `ConnectorId` / `Clause` / `renderClause` / `validateClause` / `migrateDescription` / `scanBaselineNote` 在后续任务中复用同名。
- 输出控制：Task 1/2/4/6 输出不变；Task 3/5 输出变化，逐批重签并写变更说明。
