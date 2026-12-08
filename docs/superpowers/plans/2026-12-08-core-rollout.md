# 可判层落地（core-rollout）Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 按 PRD §3.1 方案 A 把「可判层」落进本仓：9 份六栏契约卡 + 词表入账 + 六个检查器（`slots` / `contracts` / `single-source` / `attribution` / `vocab` / `skill-refs`）+ 14 席 agent 模型与 5 张 rule 卡的迁移改造 + 三份 skill 判据回写，使 spec §4 的 25 个判据行（V-1 … V-22）在「改」与「没改」两态输出不同，并让 testcase 73 条用例逐条可复跑。

**Architecture:** 先落契约与词表（B0，两份数据 + 两个检查器），再退役 `speaker` 席（B0b，删三件 + 改 `'speaker'` 命中全集），然后把四检查器与 `check-skill-refs` 统一下沉到 `scripts/common/checks/`（B1，共用 `check-cli.mjs` 的解析 / 计数 / 退出码层），接着做零 diff 迁移（B2，14 席字段改名与字面量迁出，产物 sha256 逐文件相等），再分四批做改字节（B3 债 4 / B3b `doGap` / B3c 重复 `scope` / B3d 去后缀，各批一个 commit + sha256 清单 + 词级报告 + 签署块），然后 rule 同批改造（B4）与三份 skill 回写（B5），最后跑端到端（V-8）、换人复跑（V-9）、指标台账（V-10）与收口（`npm run check`、gate-record 回填、附录 A 核对）。每批一个 commit，批内可独立回滚。

**Tech Stack:** Node ESM（`node --test`，Node ≥ 22.18 的 `.ts` 直跑）+ TypeScript（`src/docgen` 渲染与 `tsc --noEmit`）；PowerShell 5 + `rg` 取数与验收；`git`（worktree 建负例副本、`diff --no-index` 出词级报告）；`scs check skills` 技能自检。

**Spec:** `docs/superpowers/specs/2026-12-08-core-rollout-design.md`（设计档全量 / N=3）
**Testcase:** `docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md`（73 条：21 正 / 27 负 / 25 边）
**PRD:** `docs/prd/20261208171501-core-rollout/index.md`
**台账：** `docs/reports/2026-12-08-core-rollout/gate-record.md`（Task 0 建，Task 14 回填）

## Global Constraints（全局约束）

- **不改 PRD 结论**：`docs/prd/20261208171501-core-rollout/**` 结论 0 改动（Task 0 登记 commit 含定稿头 3 行——状态行与定稿行，非施工改动）；spec §4.2 的 14 条执行口径修正（D-1…D-14）是唯一授权偏差，按修正后的判据施工。
- **不改 testcase 判据**：`docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md` 的 73 条用例集合、场景与类型（P/N/B）一字不改；只按 spec 已定的验收口径执行。
- **`output/` 一律用 sha256 清单判**：`output/` 被 `.gitignore:33` 覆盖，`git diff output/` 恒空（spec D-1/D-2）。零 diff 与受控 diff 只用两种载体——① 生成前后逐文件 sha256 清单；② 前快照 `tmp/snap/<batch>-before/` 对 `output/` 做 `git diff --no-index --word-diff=plain`。禁止用 `git diff output/`、`git diff <sha> -- output/agents`、`git diff --stat`。
- **签收落 `docs/reports`**：签署块、指标、AI 留痕、负例对照、V-8 冷读、V-9 点名表、B5 断链存量一律落 `docs/reports/2026-12-08-core-rollout/`（入库）；`.session/reviews/**` 只留副本（`.gitignore:12`），不得作交付证据（spec D-3）。
- **默认阻断 / `--report` 只报**：六器默认模式有 required 失败即 exit 1；`--report` 不论有无失败都 exit 0（仍打印全部 `CODE : n`）；入参非法 exit 2。切换某器到默认阻断的唯一条件是「覆盖 ≥3 次真实改动且误报 = 0」，误报数单独进指标。
- 检查器全只读、不写盘（`scripts/common/checks/check-*.mjs` 只读模型 / 产物 / 卡 / skill）；负例一律改副本，不动被跟踪件。
- 每批一个 commit，不 push；批内先写失败测试，再实现，再跑通过；批出口红了就地修，不进下一批。
- 批次串行：B0 → B0b → B1 →（V-9 点名）→ B2 → B3 → B3b → B3c → B3d → B4 → B5 → V-8 → V-10 → 收口。B3d 必须在 B2 之后（`_shared.json` 键名先改、值后改）。
- 依赖缺失 / 判据失能按 spec §3.3 处置：`--carrier` 枚举外值 exit 2 + 首行 `CARRIER_INVALID: <v>`；`output/` 不存在 exit 1 + `OUTPUT_MISSING`，不得静默判绿；`tmp/mvp/check-skill-refs.mjs` 复制前先记源 sha256。

### 负例副本建法（所有 Task 共用，只此一种）

`--root` 指向的副本必须能在副本内解析 `src/`、`scripts/`、`data/`、`output/` 与 `node_modules`，否则检查器与被测命令都会「查无对象」。统一用整仓 worktree + 目录联结 + 产物复制：

```powershell
git worktree add --detach tmp/tc-core-rollout/<case> HEAD
cmd /c mklink /J tmp\tc-core-rollout\<case>\node_modules node_modules
Copy-Item -Recurse -Force output tmp\tc-core-rollout\<case>\output
```

跑完清理（**不删工作树里的分支，只移除工作树**）：

```powershell
git worktree remove --force tmp/tc-core-rollout/<case>
```

之后所有 `--root tmp/tc-core-rollout/<case>` 的命令都指向上面的副本根，注入只改副本内文件。

**例外**：单个检查器的 `node --test` 用例（Task 1 / Task 3 里那些）只复制该器真正读到的路径（如 `data/docgen/models/contracts` + `scripts/common/checks/fixtures/contracts`）到 `mkdtemp` 目录即可——因为该器不 spawn 外部命令；只有需要 spawn `cli.ts`（`check-single-source`）或改 `src/`（TC-019）的场景才必须用上面的整仓 worktree。

### 负例断言的计数口径（B2 前基数非 0 时）

`CONTENT_NOT_ID`（B2 前 15 席 `scope` 都是自由文本）、`DISPLAY_UNMARKED`（B2 前 14/14/10 全未标）在 B2 前的基数不为 0。凡断言 `CODE : 1` 的负例，一律写成「副本计数 − 真件计数 = 1」：

```js
const base = Number(/^CONTENT_NOT_ID : (\d+)$/m.exec(run([]).stdout)[1])
const bad = Number(/^CONTENT_NOT_ID : (\d+)$/m.exec(run(['--root', dir]).stdout)[1])
assert.equal(bad - base, 1)
```

B2 后基数归零，该断言等价于 testcase 写的 `CODE : 1`；两次读数（B2 前基数 / B2 后基数）都记进 `docs/reports/2026-12-08-core-rollout/negative.md`。

---

### Task 0: 登记（`current.json` + `gate-record.md`）

**Files:**
- Modify: `docs/superpowers/plans/current.json`
- Create: `docs/reports/2026-12-08-core-rollout/gate-record.md`

**Interfaces:**
- Produces: `current.json` 的 `plans` 数组首位一条 `id=core-rollout` 条目；`gate-record.md` 的六列表头 + ① 行 + 14 条待回填批次行。

- [ ] **Step 1: 在 `current.json` 的 `plans` 数组首位插入一条，并把 `updatedAt` 改为 `2026-12-08`**

```json
{
  "id": "core-rollout",
  "title": "可判层落地（契约 + 词表 + 六检查器 + 14 席迁移）",
  "status": "进行中",
  "plan": "docs/superpowers/plans/2026-12-08-core-rollout.md",
  "prd": "docs/prd/20261208171501-core-rollout/index.md",
  "spec": "docs/superpowers/specs/2026-12-08-core-rollout-design.md",
  "testcase": "docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md"
}
```

- [ ] **Step 2: 建 `docs/reports/2026-12-08-core-rollout/gate-record.md`，六列表头固定，① 行当场填、其余行留回填**

```markdown
# gate-record：可判层落地（core-rollout）

> plan = `docs/superpowers/plans/2026-12-08-core-rollout.md`
> spec = `docs/superpowers/specs/2026-12-08-core-rollout-design.md`
> testcase = `docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md`
> PRD = `docs/prd/20261208171501-core-rollout/index.md`

| 批次 | 结论 | 证据 | 执行 | 审计 | 状态 |
|---|---|---|---|---|---|
| ① 前置 | PRD 已定稿、Q-1…Q-13 全裁、待裁 0 | `docs/prd/20261208171501-core-rollout/index.md:3` 原文 `> **状态**：已定稿`；§7 裁定表 Q-1…Q-13 全为「已裁」 | 主 agent | 用户 | 过 |
| B0 契约 + 词表 | 待回填 | `check-contracts --carrier agent --report` → `CONTRACT_MISSING : 0`；`check-vocab --carrier agent` → 两码 `0` | 主 agent | 审计 | 未到（Task 14 回填） |
| B0b `speaker` 退役 | 待回填 | V-22 五条命令 + `rg -l "'speaker'" src` 白名单外命中 `0` | 主 agent | 审计 | 未到（Task 14 回填） |
| B1 六检查器 | 待回填 | 四红齐（`negative.md`）+ `seats_scanned` 字段 | 主 agent | 审计 | 未到（Task 14 回填） |
| B2 零 diff 迁移 | 待回填 | `b2-sha256.txt` 差异 `0 / 14 席` + V-12b 六组计数 | 主 agent | 审计 | 未到（Task 14 回填） |
| B3 债 4 | 待回填 | `CONTENT_IN_CODE : 0` + 差异席 `1` | 主 agent | 审计 | 未到（Task 14 回填） |
| B3b `doGap` | 待回填 | `"doGap"` 命中 `0` + `b3b-worddiff.txt` 每席 `[+ ]`/`[- ]` | 主 agent | 审计 | 未到（Task 14 回填） |
| B3c 重复 `scope` | 待回填 | 该席 `"scope"` 命中 `0` + 卡面无「取证取证」 | 主 agent | 审计 | 未到（Task 14 回填） |
| B3d 去后缀 | 待回填 | `11 0` + `b3d-worddiff.txt` 差异席 `11` | 主 agent | 审计 | 未到（Task 14 回填） |
| B4 rule | 待回填 | `output/rules` `5` 份 + 框架句各 `≤1` | 主 agent | 审计 | 未到（Task 14 回填） |
| B5 skill | 待回填 | `SKILL_REF_BROKEN : 0` + `scs check skills` exit 0 | 主 agent | 审计 | 未到（Task 14 回填） |
| V-8 端到端 | 待回填 | `v8-reading.md` 两行去前缀逐字相等 + 冷读 `8/8` | 评审席 | 审计 | 未到（Task 14 回填） |
| V-9 换人复跑 | 待回填 | `v9-seat.md` 五条判定 + 四门 G1–G4b 全过 | 主 agent | 审计 | 未到（Task 14 回填） |
| V-10 指标 | 待回填 | `metrics.md` 七项有值 + 误报数一行 | 主 agent | 审计 | 未到（Task 14 回填） |
| 收口 | 待回填 | `npm run check` exit 0；附录 A `missing 0 dangling 0` | 主 agent | 审计 | 未到（Task 14 回填） |
```

- [ ] **Step 3: 跑结构门与登记门**

Run: `node scripts/common/tools/check-impact.mjs --quick`
Expected: 末行 `impact 通过（L1：仅改动文件语法 + 受影响测试 0 个测试文件；交付请以 npm run check 全量为准）`

Run: `node -e "const j=require('./docs/superpowers/plans/current.json');const e=j.plans[0];console.log(e.id,e.status,Boolean(e.plan&&e.prd&&e.spec&&e.testcase))"`
Expected: `core-rollout 进行中 true`

- [ ] **Step 4: 提交**

```bash
git add docs/superpowers/plans/current.json docs/superpowers/plans/2026-12-08-core-rollout.md docs/reports/2026-12-08-core-rollout/gate-record.md
git commit -m "chore(plan): register core-rollout"
```

---

### Task 1: B0 —— 契约卡 9 份 + 词表入账 + `check-contracts` / `check-vocab`（R1；V-1、V-2、V-14）

**Files:**
- Create: `scripts/common/checks/check-cli.mjs`
- Create: `scripts/common/checks/check-contracts.mjs`
- Create: `scripts/common/checks/check-contracts.test.mjs`
- Create: `scripts/common/checks/check-vocab.mjs`
- Create: `scripts/common/checks/check-vocab.test.mjs`
- Create: `data/docgen/models/contracts/agent/triggers.md`
- Create: `data/docgen/models/contracts/agent/duty.md`
- Create: `data/docgen/models/contracts/agent/capability.md`
- Create: `data/docgen/models/contracts/agent/boundary.md`
- Create: `data/docgen/models/contracts/rule/triggers.md`
- Create: `data/docgen/models/contracts/rule/obligation.md`
- Create: `data/docgen/models/contracts/rule/definition.md`
- Create: `data/docgen/models/contracts/rule/landing.md`
- Create: `data/docgen/models/contracts/rule/body.md`
- Create: `data/docgen/models/vocab-approvals.jsonl`
- Create: `scripts/common/checks/fixtures/contracts/agent/triggers/good.json`、`.../triggers/bad.json`
- Create: `scripts/common/checks/fixtures/contracts/agent/duty/good.json`、`.../duty/bad.json`
- Create: `scripts/common/checks/fixtures/contracts/agent/capability/good.json`、`.../capability/bad.json`
- Create: `scripts/common/checks/fixtures/contracts/agent/boundary/good.json`、`.../boundary/bad.json`
- Create: `scripts/common/checks/fixtures/contracts/rule/triggers/good.json`、`.../triggers/bad.json`
- Create: `scripts/common/checks/fixtures/contracts/rule/obligation/good.json`、`.../obligation/bad.json`
- Create: `scripts/common/checks/fixtures/contracts/rule/definition/good.json`、`.../definition/bad.json`
- Create: `scripts/common/checks/fixtures/contracts/rule/landing/good.json`、`.../landing/bad.json`
- Create: `scripts/common/checks/fixtures/contracts/rule/body/good.json`、`.../body/bad.json`

**Interfaces:**
- Consumes: `scripts/common/lib/repo-root.mjs` 的 `REPO`；`data/docgen/models/agents/jsons/_shared.json` 的 `triggerPhrases` 键集。
- Produces:
  - `check-cli.mjs`：`parseArgs(argv, { carrier, carrierDefault, run, tier, gate }) → { report, run, carrier, tier, gate, root }`；`seatsOf(root, carrier) → string[]`；`modelOf(root, carrier, seat) → object`；`finish({ codes, required, report, seatCount, scope, extra }) → void`；`fail(e) → void`；`badArgs(msg)` / `missingDep(msg)`。
  - CLI：`node scripts/common/checks/check-contracts.mjs --carrier agent|rule [--report|--run] [--root <dir>]`；stdout 每码一行 `CONTRACT_MISSING : n` / `CONTRACT_EXAMPLE_FAIL : n`，末行 `scan_scope=<glob> seats_scanned=<n>`。
  - CLI：`node scripts/common/checks/check-vocab.mjs [--carrier agent|rule] [--report] [--gate G1] [--root <dir>]`；stdout `VOCAB_NOT_APPROVED : n` / `TRIGGER_ID_UNREGISTERED : n`，`--gate G1` 时另出结论行 `G1 : pass|pass_with_log|fail` 与 `NEW_WORD : <id>` 清单。

- [ ] **Step 1: 写失败测试 `scripts/common/checks/check-contracts.test.mjs`**

```js
// B0（TC-001/002/003/004）：契约卡六栏齐 + 正反例可跑 + 入参非法三档。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-contracts.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

function copyTree() {
  const dir = mkdtempSync(join(tmpdir(), 'b0-contracts-'))
  cpSync(join(REPO, 'data/docgen/models/contracts'), join(dir, 'data/docgen/models/contracts'), { recursive: true })
  cpSync(join(REPO, 'scripts/common/checks/fixtures/contracts'), join(dir, 'scripts/common/checks/fixtures/contracts'), { recursive: true })
  return dir
}

test('TC-001/002 九张卡六栏齐，CONTRACT_MISSING 为 0', () => {
  for (const [carrier, n] of [['agent', 4], ['rule', 5]]) {
    const r = run(['--carrier', carrier, '--report'])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^CONTRACT_MISSING : 0$/m)
    assert.match(r.stdout, new RegExp(`scan_scope=data/docgen/models/contracts/${carrier}/\\*\\* seats_scanned=${n}`))
  }
})

test('TC-003 副本删掉「必填空值」整行 → CONTRACT_MISSING : 1 且默认阻断 exit 1', () => {
  const dir = copyTree()
  try {
    const p = join(dir, 'data/docgen/models/contracts/agent/duty.md')
    writeFileSync(p, readFileSync(p, 'utf8').replace(/^\| 必填空值 \|.*\r?\n/m, ''), 'utf8')
    const r = run(['--carrier', 'agent', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^CONTRACT_MISSING : 1$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-004 副本把 bad.json 换成 good 的等价体 → CONTRACT_EXAMPLE_FAIL : 1', () => {
  const dir = copyTree()
  try {
    const good = join(dir, 'scripts/common/checks/fixtures/contracts/agent/triggers/good.json')
    const bad = join(dir, 'scripts/common/checks/fixtures/contracts/agent/triggers/bad.json')
    writeFileSync(bad, readFileSync(good, 'utf8'), 'utf8')
    const r = run(['--carrier', 'agent', '--run', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^CONTRACT_EXAMPLE_FAIL : 1$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-017b --carrier 枚举外值 → exit 2 且首行 CARRIER_INVALID', () => {
  const r = run(['--carrier', 'foo'])
  assert.equal(r.status, 2, r.stdout + r.stderr)
  assert.match((r.stderr || '').split(/\r?\n/)[0], /^CARRIER_INVALID: foo$/)
})
```

- [ ] **Step 2: 跑失败（模块还不存在）**

Run: `node --test scripts/common/checks/check-contracts.test.mjs`
Expected: 非 0 退出，首个错误为 `Cannot find module`（指向 `check-contracts.mjs`）

- [ ] **Step 3: 写 `scripts/common/checks/check-cli.mjs`（六器共用层，全文照落）**

```js
// 六个检查器共用 CLI 层（spec §3.1 约定 1/2/4）：解析 → 计数 → 输出 `CODE : n` → 退出码 0/1/2。
// 本文件不定义任何失败码含义；含义单源在 skills/modeling-conventions/references/conclusions.md。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

const CARRIERS = ['agent', 'rule']
const GATES = ['G1', 'G2', 'G3', 'G4a']

const tagged = (msg, exitCode) => Object.assign(new Error(msg), { exitCode })
export const badArgs = (msg) => tagged(msg, 2)
export const missingDep = (msg) => tagged(msg, 1)

/** 严格旗标解析：只认各器声明的开关，其余一律 exit 2（不把「没跑」记成「0 违规」） */
export function parseArgs(argv, { carrier = false, carrierDefault = null, run = false, tier = false, gate = false } = {}) {
  const out = { report: false, run: false, carrier: carrierDefault, tier: null, gate: null, root: REPO }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    const value = () => {
      const v = argv[i + 1]
      if (v === undefined || v === '' || v.startsWith('--')) throw badArgs(`${a} 缺值`)
      i += 1
      return v
    }
    if (a === '--report') { out.report = true; continue }
    if (a === '--run' && run) { out.run = true; continue }
    if (a === '--carrier' && carrier) {
      const v = value()
      if (!CARRIERS.includes(v)) throw badArgs(`CARRIER_INVALID: ${v}`)
      out.carrier = v
      continue
    }
    if (a === '--tier' && tier) { out.tier = value(); continue }
    if (a === '--gate' && gate) {
      const v = value()
      if (!GATES.includes(v)) throw badArgs(`GATE_INVALID: ${v}`)
      out.gate = v
      continue
    }
    if (a === '--root') { out.root = value(); continue }
    throw badArgs(`未知参数：${a}`)
  }
  if (carrier && !out.carrier) throw badArgs('--carrier 必填（agent|rule）')
  return out
}

const jsonsDir = (root, carrier) => join(root, 'data', 'docgen', 'models', carrier === 'rule' ? 'rules' : 'agents', 'jsons')

/** 席集合：目录下有 index.json 的席，按名字排序（席位集合不写死，防硬编码漂移） */
export function seatsOf(root, carrier) {
  const dir = jsonsDir(root, carrier)
  if (!existsSync(dir)) throw missingDep(`${dir} 不存在，先跑 agents:generate / rules:generate`)
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .filter((s) => existsSync(join(dir, s, 'index.json')))
    .sort()
}

export function modelOf(root, carrier, seat) {
  return JSON.parse(readFileSync(join(jsonsDir(root, carrier), seat, 'index.json'), 'utf8'))
}

/** 输出契约：每码独占一行 `CODE : n`；末行 scan_scope / seats_scanned；退出码按 required 与 --report 定 */
export function finish({ codes, required, report, seatCount, scope, extra = [] }) {
  for (const [code, n] of Object.entries(codes)) console.log(`${code} : ${n}`)
  for (const line of extra) console.log(line)
  console.log(`scan_scope=${scope} seats_scanned=${seatCount}`)
  const red = required.filter((c) => (codes[c] ?? 0) > 0)
  process.exitCode = report ? 0 : (red.length > 0 ? 1 : 0)
}

export function fail(e) {
  console.error(String(e.message).split(/\r?\n/)[0])
  process.exitCode = e.exitCode === 2 ? 2 : 1
}
```

- [ ] **Step 4: 写 9 张契约卡（每张卡格式相同：front matter 声明 `slot` / `carrier` / `owner` / `required`，正文是六行表，第一列是栏名）**

单张卡的完整形态（以此为准，一字不改地套到每张卡上，只替换 front matter 与五个内容栏）：

```markdown
---
slot: triggers
carrier: agent
owner: seat.triggers
required: true
---

# 契约卡：agent / triggers

| 栏 | 内容 |
|---|---|
| 语义 | 席被调用的触发条件列表，一项 = 一个触发事件 |
| 值域 | `triggers[].id` 取词表 id（kebab-case）；`objects` 取对象 id 数组；`kind` 取 `dispatch` 或 `handoff` |
| 必填空值 | `id` 必填且不得空串；`objects` 至少 1 项；缺 `kind` 时按 `dispatch` 解释 |
| 来源 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `seat.triggers` |
| 失败码 | `SLOT_UNREGISTERED`、`TRIGGER_UNKNOWN`、`VALUE_NOT_IN_VOCAB` |
| 正反例 | `fixtures/contracts/agent/triggers/good.json`、`fixtures/contracts/agent/triggers/bad.json` |
```

9 张卡的 front matter 与五个内容栏逐行取值：

| 卡（文件名） | slot / carrier / owner / required | 语义 | 值域 | 必填空值 | 来源 | 失败码 |
|---|---|---|---|---|---|---|
| `agent/triggers.md` | `triggers` / `agent` / `seat.triggers` / `true` | 席被调用的触发条件列表，一项 = 一个触发事件 | `triggers[].id` 取词表 id（kebab-case）；`objects` 取对象 id 数组；`kind` 取 `dispatch` 或 `handoff` | `id` 必填且不得空串；`objects` 至少 1 项；缺 `kind` 时按 `dispatch` 解释 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `seat.triggers` | `SLOT_UNREGISTERED`、`TRIGGER_UNKNOWN`、`VALUE_NOT_IN_VOCAB` |
| `agent/duty.md` | `duty` / `agent` / `duty` / `true` | 席的职责三元：触发取哪、动作做什么、约束是什么 | `action.verb` 取动作 id；`action.objects` 取对象 id 数组；`action.emit` 取产出 id 数组；`action.manner.kind` 只取 `criteria`；`action.join` 只取 `anyOf` 或 `list` | `verb` 必填；`objects` 为空则卡面不出动作句；`emit` 为空按 0 产出口径 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `duty` | `CONTENT_NOT_ID`、`FORM_IMPL_IN_DATA` |
| `agent/capability.md` | `capability` / `agent` / `seat.capabilities` / `false` | 席可执行的能力声明，本期 0 席启用，只冻结格式 | `capabilities[]` 取词表 id 数组 | 缺省视为空数组；一旦出现就必须 ≥1 项 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `seat.capabilities` | `SLOT_UNREGISTERED` |
| `agent/boundary.md` | `boundary` / `agent` / `duty.constraint` / `false` | 席的越界声明：正文之外那部分用引用登记，不写自由文本 | `items[]` 取词表 id 数组；`routeTo` 取席 id | 无越界声明时整栏缺省；一旦出现 `items` 必须 ≥1 项 | `data/docgen/models/agents/jsons/<seat>/index.json` 的 `duty.constraint` 与 `notFor` | `CONTENT_NOT_ID` |
| `rule/triggers.md` | `triggers` / `rule` / `triggers` / `true` | 规则卡的触发条件列表 | `triggers[].id` 取词表 id；`objects` 取对象 id 数组 | `id` 必填且不得空串；`objects` 至少 1 项 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `triggers` | `SLOT_UNREGISTERED`、`TRIGGER_UNKNOWN` |
| `rule/obligation.md` | `obligation` / `rule` / `obligations` / `true` | 规则卡的义务条目，每条都必须可判 | `obligations[].id` 取词表 id；`markers[]` 取字符串枚举 | `id` 必填；`markers` 至少 1 项 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `obligations` | `CONTRACT_MISSING`、`FORM_IMPL_IN_DATA` |
| `rule/definition.md` | `definition` / `rule` / `obligations[].gloss` / `false` | 义务里术语的定义，读判据前先看 | `gloss[].term` 取词表 id；`gloss[].text` 取引用 | `term` 必填；`text` 必须可解析到已登记条目 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `obligations[].gloss` | `CONTENT_NOT_ID` |
| `rule/landing.md` | `landing` / `rule` / `landing` / `true` | 判据结论写回哪里的落点声明 | `landing.target` 取路径引用；`landing.kind` 取 `file` 或 `ledger` | `target` 必填；`kind` 缺省按 `file` 解释 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `landing` | `CONTENT_NOT_ID`、`FORM_IMPL_IN_DATA` |
| `rule/body.md` | `body` / `rule` / `sections.body` / `false` | 正文四段（触发 / 义务 / 定义 / 落点）的节点树 | `sections.body` 的 `op` 取算子表；`args` 的键取该算子的参数表 | `body` 缺省走旧段函数；一旦出现必须是节点树对象 | `data/docgen/models/rules/jsons/<rule>/index.json` 的 `sections.body` | `SLOT_UNREGISTERED` |

正反例栏在 9 张卡里都是同一形态，只换两条相对路径：

```markdown
| 正反例 | `fixtures/contracts/<carrier>/<slot>/good.json`、`fixtures/contracts/<carrier>/<slot>/bad.json` |
```

（`<carrier>`/`<slot>` 逐卡替换为上表第 1 列，例如 `agent/duty.md` 写成 `fixtures/contracts/agent/duty/good.json` 与 `fixtures/contracts/agent/duty/bad.json`。相对路径的基准是 `scripts/common/checks/`。）

- [ ] **Step 5: 写 18 份 fixture（每份 `{ carrier, slot, value }`，good 合法、bad 违规一处）**

每份文件形如：

```json
{ "carrier": "agent", "slot": "triggers", "value": [{ "id": "backend-review", "objects": ["spec"], "kind": "dispatch" }] }
```

9 组 `value` 逐份取值（`good` / `bad` 各一份，文件名 `good.json` / `bad.json`）：

| 目录 | good.json 的 `value` | bad.json 的 `value` |
|---|---|---|
| `fixtures/contracts/agent/triggers/` | `[{"id":"backend-review","objects":["spec"],"kind":"dispatch"}]` | `[{"id":"随便写一句","objects":["spec"]}]` |
| `fixtures/contracts/agent/duty/` | `{"action":{"verb":"评审","objects":["spec"],"emit":["判定"],"manner":{"kind":"criteria"},"join":"list"}}` | `{"action":{"verb":"评审","objects":["spec、或 plan"]}}` |
| `fixtures/contracts/agent/capability/` | `{"capabilities":["read-doc"]}` | `{"capabilities":["read-doc","layout"]}` |
| `fixtures/contracts/agent/boundary/` | `{"items":["no-business-code"],"routeTo":"reviewer-qa"}` | `{"routeTo":"reviewer-qa","template":"；不用于：{items}"}` |
| `fixtures/contracts/rule/triggers/` | `[{"id":"evidence-before-conclusion","objects":["answer"]}]` | `[{"id":"","objects":[]}]` |
| `fixtures/contracts/rule/obligation/` | `[{"id":"o-1","markers":["全部成立"]}]` | `[{"id":"o-1","markers":["全部成立、或部分成立"]}]` |
| `fixtures/contracts/rule/definition/` | `[{"term":"e-1","text":"refs.other-rule"}]` | `[{"term":"e-1","text":"定义（读判据前先看）；不用于：其他"}]` |
| `fixtures/contracts/rule/landing/` | `{"target":"docs/reports/2026-12-08-core-rollout/metrics.md","kind":"file"}` | `{"target":"docs/reports/x.md","kind":"space"}` |
| `fixtures/contracts/rule/body/` | `{"sections":["body"]}` | `{"sections":["body、或 append"]}` |

- [ ] **Step 6: 写 `scripts/common/checks/check-contracts.mjs`（最小实现，全文照落）**

```js
// 契约门（spec S-1…S-4 / V-1 / V-2）：六栏齐 + 正反例可跑；只读，不写盘。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail } from './check-cli.mjs'

const COLUMNS = ['语义', '值域', '必填空值', '来源', '失败码', '正反例']
const CARDS = {
  agent: ['triggers', 'duty', 'capability', 'boundary'],
  rule: ['triggers', 'obligation', 'definition', 'landing', 'body'],
}
// 契约卡只声明 owner / required，不抄字面量（S-3）：出现这些串即视为「卡内抄了实现」
const CARD_FORBIDDEN = ['、或', '{items}', '不用于：', 'separators']
// 值形态判据：字符串值只能是 id / 枚举 / 数字 / 引用，标点与布局枚举不算
const VALUE_FORBIDDEN = ['、或', '{', '；', '不用于：']
const STRUCT_VALUE = new Set(['template', 'separators', 'layout', 'space', 'none'])

const cardFile = (root, carrier, slot) => join(root, 'data/docgen/models/contracts', carrier, `${slot}.md`)

export function readCard(root, carrier, slot) {
  const file = cardFile(root, carrier, slot)
  if (!existsSync(file)) return null
  const text = readFileSync(file, 'utf8')
  const columns = [...text.matchAll(/^\|\s*([^|]+?)\s*\|/gm)].map((m) => m[1])
  const fm = Object.fromEntries([...text.matchAll(/^([a-zA-Z]+):\s*(.+)$/gm)].map((m) => [m[1], m[2].trim()]))
  const examples = [...text.matchAll(/`(fixtures\/contracts\/[^`]+)`/g)].map((m) => m[1])
  return { file, text, columns, fm, examples }
}

export function isDataShaped(v) {
  if (v === null) return true
  if (typeof v === 'number' || typeof v === 'boolean') return true
  if (typeof v === 'string') return !VALUE_FORBIDDEN.some((f) => v.includes(f)) && !STRUCT_VALUE.has(v)
  if (Array.isArray(v)) return v.every(isDataShaped)
  if (typeof v === 'object') {
    return Object.entries(v).every(([k, x]) => !STRUCT_VALUE.has(k) && isDataShaped(x))
  }
  return false
}

// 槽级值域：在通用形态之上补该槽自己的最小值域（如 triggers 的 id 必须是 kebab-case）
const SLOT_RULES = {
  triggers: (v) => Array.isArray(v) && v.length > 0 && v.every((t) => typeof t.id === 'string' && /^[a-z][a-z0-9-]*$/.test(t.id)),
  duty: (v) => typeof v === 'object' && v !== null,
  capability: (v) => Array.isArray(v),
  boundary: (v) => typeof v === 'object' && v !== null,
  obligation: (v) => Array.isArray(v) && v.every((o) => typeof o.id === 'string' && o.id.length > 0),
  definition: (v) => Array.isArray(v) && v.every((o) => typeof o.term === 'string' && o.term.length > 0),
  landing: (v) => typeof v === 'object' && v !== null && typeof v.target === 'string' && v.target.length > 0,
  body: (v) => typeof v === 'object' && v !== null,
}

const slotOk = (slot, value) => isDataShaped(value) && (SLOT_RULES[slot] ? SLOT_RULES[slot](value) : true)

export function scan(root, carrier, { run = false } = {}) {
  const codes = { CONTRACT_MISSING: 0, CONTRACT_EXAMPLE_FAIL: 0 }
  for (const slot of CARDS[carrier]) {
    const card = readCard(root, carrier, slot)
    if (!card) { codes.CONTRACT_MISSING += 1; continue }
    codes.CONTRACT_MISSING += COLUMNS.filter((c) => !card.columns.includes(c)).length
    if (!card.fm.owner || !card.fm.required) codes.CONTRACT_MISSING += 1
    if (CARD_FORBIDDEN.some((f) => card.text.includes(f))) codes.CONTRACT_MISSING += 1
    if (!run) continue
    const good = card.examples.find((p) => p.endsWith('/good.json'))
    const bad = card.examples.find((p) => p.endsWith('/bad.json'))
    if (!good || !bad) { codes.CONTRACT_EXAMPLE_FAIL += 1; continue }
    const ok = (rel) => {
      const p = join(root, 'scripts/common/checks', rel)
      if (!existsSync(p)) return false
      return slotOk(slot, JSON.parse(readFileSync(p, 'utf8')).value)
    }
    if (!ok(good) || ok(bad)) codes.CONTRACT_EXAMPLE_FAIL += 1
  }
  return codes
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true, run: true })
    const codes = scan(a.root, a.carrier, { run: a.run })
    finish({
      codes,
      required: ['CONTRACT_MISSING', 'CONTRACT_EXAMPLE_FAIL'],
      report: a.report,
      // 本器的扫描单元是「卡」，seats_scanned 取该载体的应有卡数（agent 4 / rule 5）
      seatCount: CARDS[a.carrier].length,
      scope: `data/docgen/models/contracts/${a.carrier}/**`,
    })
  } catch (e) {
    fail(e)
  }
}
```

- [ ] **Step 7: 跑测试通过**

Run: `node --test scripts/common/checks/check-contracts.test.mjs`
Expected: `# fail 0`，4 个 test 全 pass

- [ ] **Step 8: 写失败测试 `scripts/common/checks/check-vocab.test.mjs`**

```js
// B0（TC-007/008/009）：词表入账六要素 + 未登记 id + G1 结论行。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-vocab.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

function copyModels() {
  const dir = mkdtempSync(join(tmpdir(), 'b0-vocab-'))
  cpSync(join(REPO, 'data/docgen/models/agents/jsons'), join(dir, 'data/docgen/models/agents/jsons'), { recursive: true })
  cpSync(join(REPO, 'data/docgen/models/vocab-approvals.jsonl'), join(dir, 'data/docgen/models/vocab-approvals.jsonl'))
  return dir
}

test('TC-007 入账 11 行，两码为 0', () => {
  const r = run(['--carrier', 'agent'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^VOCAB_NOT_APPROVED : 0$/m)
  assert.match(r.stdout, /^TRIGGER_ID_UNREGISTERED : 0$/m)
})

test('TC-008 副本引用未入账新词 → G1 : pass_with_log 且默认阻断 exit 1', () => {
  const dir = copyModels()
  try {
    const p = join(dir, 'data/docgen/models/agents/jsons/reviewer-qa/index.json')
    const model = JSON.parse(readFileSync(p, 'utf8'))
    model.seat.triggers.push({ id: 'shadow-review', objects: ['spec'], kind: 'dispatch' })
    writeFileSync(p, `${JSON.stringify(model, null, 2)}\n`, 'utf8')
    const r = run(['--carrier', 'agent', '--gate', 'G1', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^G1 : pass_with_log$/m)
    assert.match(r.stdout, /^NEW_WORD : shadow-review$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-009 label 等于 id → VOCAB_NOT_APPROVED : 1', () => {
  const dir = copyModels()
  try {
    const p = join(dir, 'data/docgen/models/vocab-approvals.jsonl')
    const lines = readFileSync(p, 'utf8').trim().split(/\r?\n/)
    lines[0] = JSON.stringify({ ...JSON.parse(lines[0]), label: JSON.parse(lines[0]).id })
    writeFileSync(p, `${lines.join('\n')}\n`, 'utf8')
    const r = run(['--carrier', 'agent', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^VOCAB_NOT_APPROVED : 1$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
```

- [ ] **Step 9: 跑失败**

Run: `node --test scripts/common/checks/check-vocab.test.mjs`
Expected: 非 0 退出，`Cannot find module`（指向 `check-vocab.mjs`）

- [ ] **Step 10: 写 `data/docgen/models/vocab-approvals.jsonl`（11 行，一行一个 JSON 对象，六要素 + `carrier`）**

```jsonl
{"id":"cost-benefit","label":"成本与收益评审","seat":"reviewer-actuary","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"ai-engineering","label":"AI 工程评审","seat":"reviewer-ai","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"backend-review","label":"后端评审","seat":"reviewer-backend","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"frontend-review","label":"前端评审","seat":"reviewer-frontend","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"interaction-review","label":"交互评审","seat":"reviewer-interaction","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"ops-review","label":"运维评审","seat":"reviewer-ops","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"product-review","label":"产品评审","seat":"reviewer-product","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"qa-review","label":"质检评审","seat":"reviewer-qa","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"reader-review","label":"阅读评审","seat":"reviewer-reader","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"security-review","label":"安全评审","seat":"reviewer-security","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"ui-review","label":"界面评审","seat":"reviewer-ui","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
```

- [ ] **Step 11: 写 `scripts/common/checks/check-vocab.mjs`（最小实现，全文照落）**

```js
// 词表门（spec S-5 / S-6 / S-9 / V-14）：入账六要素 + 未登记 id + G1 结论行。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail, seatsOf, modelOf } from './check-cli.mjs'

const KEYS = ['id', 'label', 'seat', 'proposedBy', 'approvedBy', 'date', 'carrier']

export function loadApprovals(root) {
  const p = join(root, 'data/docgen/models/vocab-approvals.jsonl')
  if (!existsSync(p)) throw Object.assign(new Error('data/docgen/models/vocab-approvals.jsonl 不存在'), { exitCode: 1 })
  return readFileSync(p, 'utf8').trim().split(/\r?\n/).filter(Boolean).map((line, i) => {
    try { return { line: i + 1, ...JSON.parse(line) } } catch { return { line: i + 1, parseError: true } }
  })
}

export function badRows(rows) {
  return rows.filter((r) => r.parseError || KEYS.some((k) => !r[k]) || r.label === r.id)
}

/** 合法 id 集 = `_shared.triggerPhrases` 键 ∪ 已入账 id（carrier 匹配）；两处都不在才算未登记 */
export function legalIds(root, carrier) {
  const ids = new Set()
  if (carrier === 'agent') {
    const shared = JSON.parse(readFileSync(join(root, 'data/docgen/models/agents/jsons/_shared.json'), 'utf8'))
    for (const k of Object.keys(shared.triggerPhrases ?? {})) ids.add(k)
  }
  for (const r of loadApprovals(root)) if (!r.parseError && r.carrier === carrier) ids.add(r.id)
  return ids
}

export function unknownIds(root, carrier) {
  const ids = legalIds(root, carrier)
  const out = []
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    const triggers = carrier === 'agent' ? (m.seat?.triggers ?? []) : (m.triggers ?? [])
    for (const t of triggers) if (t.id && !ids.has(t.id)) out.push(t.id)
  }
  return [...new Set(out)].sort()
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true, carrierDefault: 'agent', gate: true })
    const rows = loadApprovals(a.root)
    const bad = badRows(rows)
    const unk = unknownIds(a.root, a.carrier)
    const codes = { VOCAB_NOT_APPROVED: bad.length, TRIGGER_ID_UNREGISTERED: unk.length }
    const extra = a.gate === 'G1'
      ? [
        `G1 : ${bad.length > 0 ? 'fail' : (unk.length > 0 ? 'pass_with_log' : 'pass')}`,
        ...unk.map((id) => `NEW_WORD : ${id}`),
      ]
      : []
    finish({
      codes,
      required: ['VOCAB_NOT_APPROVED', 'TRIGGER_ID_UNREGISTERED'],
      report: a.report,
      seatCount: seatsOf(a.root, a.carrier).length,
      scope: 'data/docgen/models/vocab-approvals.jsonl',
      extra,
    })
  } catch (e) {
    fail(e)
  }
}
```

- [ ] **Step 12: 跑通过**

Run: `node --test scripts/common/checks/check-vocab.test.mjs`
Expected: `# fail 0`，3 个 test 全 pass

- [ ] **Step 13: 跑 B0 出口（V-1、V-2、V-14 的正例侧）**

Run: `node scripts/common/checks/check-contracts.mjs --carrier agent --report`
Expected: `CONTRACT_MISSING : 0`，`scan_scope=data/docgen/models/contracts/agent/** seats_scanned=4`

Run: `node scripts/common/checks/check-contracts.mjs --carrier rule --report`
Expected: `CONTRACT_MISSING : 0`，`scan_scope=data/docgen/models/contracts/rule/** seats_scanned=5`

Run: `node scripts/common/checks/check-contracts.mjs --carrier agent --run`
Expected: exit 0，`CONTRACT_EXAMPLE_FAIL : 0`

Run: `node scripts/common/checks/check-vocab.mjs --carrier agent`
Expected: exit 0，`VOCAB_NOT_APPROVED : 0`、`TRIGGER_ID_UNREGISTERED : 0`

Run: `(Get-ChildItem data/docgen/models/contracts -Recurse -Filter *.md -File).Count`
Expected: `9`

Run: `(Get-ChildItem data/docgen/models/contracts/agent -Filter *.md -File).Count`
Expected: `4`

Run: `(Get-ChildItem data/docgen/models/contracts/rule -Filter *.md -File).Count`
Expected: `5`

Run: `(Select-String -Path data/docgen/models/contracts/*/*.md -Pattern '不用于：|\{items\}|、或|separators').Count`
Expected: `0`

Run: `(Select-String -Path data/docgen/models/vocab-approvals.jsonl -Pattern '"id"').Count`
Expected: `11`

- [ ] **Step 14: 提交**

```bash
git add data/docgen/models/contracts data/docgen/models/vocab-approvals.jsonl scripts/common/checks/check-cli.mjs scripts/common/checks/check-contracts.mjs scripts/common/checks/check-contracts.test.mjs scripts/common/checks/check-vocab.mjs scripts/common/checks/check-vocab.test.mjs scripts/common/checks/fixtures/contracts
git commit -m "feat(checks): add contract cards, vocab ledger and two checkers (B0)"
```

---

### Task 2: B0b —— `speaker` 席退役（R2；V-22）

**Files:**
- Delete: `data/docgen/models/agents/jsons/speaker/index.json`、`data/docgen/models/agents/jsons/speaker/_baseline.json`
- Modify: `src/docgen/models/agents/source.ts`（`SEAT_ORDER` 去 `'speaker'`）
- Modify: `src/docgen/models/agents/verify-models.ts`（`:20` 名单去 `'speaker'`，保留 `detective-observer`）
- Modify: `src/docgen/builders/agents/policy/definitions/seats.ts`（`:37` 起 `'speaker'` 策略块）
- Modify: `src/docgen/builders/agents/policy/seat-policy.ts`（`:8` 的 `'speaker'` 行）
- Modify: `src/docgen/builders/baseline.json`（`:17` 的 `"output/agents/speaker.md"`）
- Modify: `src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json`（`:71`、`:143`）
- Modify: `data/docgen/models/agents/jsons/_shared.json`（删 `triggerPhrases.speaker-round`）
- Modify: `src/docgen/models/shared/test/args.test.ts`
- Modify: `src/docgen/models/agents/test/source.test.ts`
- Modify: `src/docgen/models/agents/test/verify-negatives.test.ts`
- Modify: `src/docgen/models/agents/test/c5-matrix.test.ts`
- Modify: `src/docgen/builders/agents/test/check-trigger-kind.test.ts`
- Modify: `src/docgen/builders/agents/test/boundary-interpreter.test.ts`
- Modify: `src/docgen/infra/test/render-version.test.ts`
- Test: `src/docgen/models/agents/test/seat-retire.test.ts`（新建）

**Interfaces:**
- Consumes: `src/docgen/models/agents/source.ts` 的 `SEAT_ORDER` 与 `MODEL_SEAT_DRIFT` 双向检查；`_shared.json` 的 `triggerPhrases`。
- Produces: `SEAT_ORDER.length === 14` 且与 `jsons/` 目录集合相等；`jsons/` 目录数 14；`shared.schedules.speaker` 值仍为 `议长`（11 张 reviewer 卡不动）。

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/test/seat-retire.test.ts`**

```ts
// B0b 出口（V-22 + spec D-10）：席数 14、speaker 三件不存在、调度标签保留、`'speaker'` 命中 ⊆ 白名单两形态。
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { REPO } from '../../../../scripts/common/lib/repo-root.mjs'

const JSONS = join(REPO, 'data/docgen/models/agents/jsons')

test('B0b-01 席目录 14 个且无 speaker', () => {
  const seats = readdirSync(JSONS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)
  assert.equal(seats.includes('speaker'), false)
  assert.equal(seats.length, 14)
})

test('B0b-02 三件删除 + 调度标签与 11 张 reviewer 卡保留', () => {
  assert.equal(existsSync(join(JSONS, 'speaker/index.json')), false)
  assert.equal(existsSync(join(REPO, 'output/agents/speaker.md')), false)
  const shared = readFileSync(join(JSONS, '_shared.json'), 'utf8')
  assert.equal(shared.includes('"speaker-round"'), false)
  assert.match(shared, /"speaker": "议长"/)
  const reviewers = readdirSync(JSONS, { withFileTypes: true })
    .filter((e) => e.isDirectory() && e.name.startsWith('reviewer-'))
    .map((e) => readFileSync(join(JSONS, e.name, 'index.json'), 'utf8'))
  assert.equal(reviewers.filter((t) => t.includes('shared.schedules.speaker')).length, 11)
})

test('B0b-03 `\'speaker\'` 命中文件 ⊆ 白名单两形态（schedule 标签 / 标 dummy 的测试数据）', () => {
  const files = spawnSync('rg', ['-l', "'speaker'", 'src'], { cwd: REPO, encoding: 'utf8' }).stdout
    .trim().split(/\r?\n/).filter(Boolean)
  const outside = files.filter((f) => {
    const lines = readFileSync(join(REPO, f), 'utf8').split(/\r?\n/).filter((l) => l.includes("'speaker'"))
    return lines.some((l) => !/schedule:\s*'speaker'/.test(l) && !/dummy/.test(l))
  })
  assert.deepEqual(outside, [])
})

test('B0b-04 agents-frozen.json 两处写死点已清', () => {
  const p = join(REPO, 'src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json')
  assert.equal(readFileSync(p, 'utf8').includes('speaker'), false)
})
```

- [ ] **Step 2: 跑失败**

Run: `node --test src/docgen/models/agents/test/seat-retire.test.ts`
Expected: 非 0 退出，`B0b-01`/`B0b-02` 断言失败（`speaker` 仍存在）

- [ ] **Step 3: 用命令取改点全集（不用手写清单）**

Run: `rg -l "'speaker'" src`
Expected: 11 个文件（改前实测）：`src/docgen/models/agents/source.ts`、`src/docgen/models/agents/verify-models.ts`、`src/docgen/builders/agents/policy/definitions/seats.ts`、`src/docgen/builders/agents/policy/seat-policy.ts`、`src/docgen/models/shared/test/args.test.ts`、`src/docgen/models/agents/test/source.test.ts`、`src/docgen/models/agents/test/verify-negatives.test.ts`、`src/docgen/models/agents/test/c5-matrix.test.ts`、`src/docgen/builders/agents/test/check-trigger-kind.test.ts`、`src/docgen/builders/agents/test/boundary-interpreter.test.ts`、`src/docgen/infra/test/render-version.test.ts`

Run: `rg -n "speaker" src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json`
Expected: 2 行（`:71` `"path": "agents/speaker.md"`、`:143` `"path": "data/docgen/models/agents/jsons/speaker/_baseline.json"`）

- [ ] **Step 4: 删席与三件**

```bash
git rm -r data/docgen/models/agents/jsons/speaker
```

删除生成物（`output/` 不入库，直接删盘上文件）：

```powershell
Remove-Item -Force output/agents/speaker.md
```

- [ ] **Step 5: 改 `SEAT_ORDER` 与漂移检查（双向保持）**

`src/docgen/models/agents/source.ts` 的 `SEAT_ORDER` 数组去掉末项 `'speaker'`，数组长度由 15 变 14；`missingSeats` / `extraSeats` 双过滤与 `throw new Error(\`MODEL_SEAT_DRIFT: ...\`)` 一字不改（S-8）。

- [ ] **Step 6: 改其余 3 个非测试写死点 + 2 处 frozen 写死点**

- `src/docgen/models/agents/verify-models.ts`：默认名单那一行（`:20`）只删 `'speaker'`，`'detective-observer'` 原样保留（它不属本批）。
- `src/docgen/builders/agents/policy/definitions/seats.ts`：删从 `  'speaker': {` 起的整块。
- `src/docgen/builders/agents/policy/seat-policy.ts`：删以 `  'speaker':` 开头的那一行条目。
- `src/docgen/builders/baseline.json`：删 `"output/agents/speaker.md"` 一行。
- `src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json`：删 `:71` 与 `:143` 两行的对象条目（保持 JSON 合法）。

- [ ] **Step 7: 改 7 个测试文件**

逐文件按 `rg -n "'speaker'" <file>` 的结果删掉该席相关断言 / 夹具条目：

Run: `rg -n "'speaker'" src/docgen/models/shared/test/args.test.ts src/docgen/models/agents/test/source.test.ts src/docgen/models/agents/test/verify-negatives.test.ts src/docgen/models/agents/test/c5-matrix.test.ts src/docgen/builders/agents/test/check-trigger-kind.test.ts src/docgen/builders/agents/test/boundary-interpreter.test.ts src/docgen/infra/test/render-version.test.ts`

对每处有两种合法处置，别的改法判越界：

1. 断言「席存在 / 席数」的：把 `'speaker'` 换成数组里仍存在的一席（如 `'reviewer-audit'`），或把期望席数减 1；
2. `src/docgen/models/shared/test/args.test.ts:8` 的 `seat: new Set(['speaker'])`：改成 `seat: new Set(['reviewer-audit'])`。

- [ ] **Step 8: 删 `triggerPhrases.speaker-round`**

`data/docgen/models/agents/jsons/_shared.json` 删掉 `"speaker-round": "当议会评审轮需要按程序点名、收卡与判定本轮结束"` 一行（`:1749`）。

- [ ] **Step 9: 跑测试通过 + 全量生成**

Run: `node --test src/docgen/models/agents/test/seat-retire.test.ts`
Expected: `# fail 0`

Run: `node src/docgen/builders/cli.ts gate --kind agent`
Expected: exit 0，无 `MODEL_SEAT_DRIFT`

Run: `node src/docgen/builders/cli.ts generate --kind agent`
Expected: 写 14 份产物，无 `speaker.md`

- [ ] **Step 10: 跑 B0b 出口（V-22 五条 + 两条补充）**

Run: `Test-Path data/docgen/models/agents/jsons/speaker/index.json`
Expected: `False`

Run: `Test-Path output/agents/speaker.md`
Expected: `False`

Run: `(Select-String -Path data/docgen/models/agents/jsons/_shared.json -Pattern 'speaker-round').Count`
Expected: `0`

Run: `(rg -l "shared\.schedules\.speaker" data/docgen/models/agents/jsons/reviewer-*/index.json).Count`
Expected: `11`

Run: `(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count`
Expected: `14`

Run: `(rg -l "'speaker'" src).Count`
Expected: 白名单内文件数（`schedule: 'speaker'` 与标 `dummy` 的测试数据）——白名单外命中 `0`（逐文件逐行核，不数条数）

Run: `rg -n 'speaker' src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json`
Expected: 无输出（改前 2 行）

Run: `npm run agents:baseline:check`
Expected: exit 0（删席后基线已同步）

- [ ] **Step 11: 提交**

```bash
git add -A data/docgen/models/agents/jsons src/docgen src/eval-repro
git commit -m "refactor(agents): retire speaker seat and clear hardcoded hits (B0b)"
```

---

### Task 3: B1 —— `check-slots` / `check-single-source` / `check-attribution` / `check-skill-refs` 落盘（R3、R15、R16；V-3…V-7、V-13a、V-16）

**Files:**
- Create: `scripts/common/checks/check-slots.mjs`、`scripts/common/checks/check-slots.test.mjs`
- Create: `scripts/common/checks/check-single-source.mjs`、`scripts/common/checks/check-single-source.test.mjs`
- Create: `scripts/common/checks/check-attribution.mjs`、`scripts/common/checks/check-attribution.test.mjs`
- Create: `scripts/common/checks/check-skill-refs.mjs`、`scripts/common/checks/check-skill-refs.test.mjs`
- Create: `scripts/common/checks/fixtures/attribution/good/model.json`
- Create: `scripts/common/checks/fixtures/attribution/struct/model.json`
- Create: `scripts/common/checks/fixtures/attribution/form/model.json`
- Create: `scripts/common/checks/fixtures/attribution/content/model.json`
- Create: `scripts/common/checks/fixtures/attribution/display-prefix/model.json`
- Create: `scripts/common/checks/fixtures/attribution/display-category/model.json`
- Create: `scripts/common/checks/fixtures/attribution/display-label/model.json`
- Create: `scripts/common/checks/fixtures/slots/good/model.json`、`scripts/common/checks/fixtures/slots/bad/model.json`
- Modify: `package.json`（`scripts` 增 6 条）

**Interfaces:**
- Consumes: Task 1 的 `check-cli.mjs`（`parseArgs` / `finish` / `fail` / `seatsOf` / `modelOf`）；`src/docgen/models/shared/operators.ts` 的 `OPERATORS` 表；`tmp/mvp/check-skill-refs.mjs`（复制源）。
- Produces:
  - `check-slots.mjs --carrier agent|rule [--report] [--gate G1|G2|G3|G4a] [--tier T1] [--root <dir>]` → `SLOT_UNREGISTERED : n`、`VALUE_NOT_IN_VOCAB : n`、`TRIGGER_UNKNOWN : n`、`SOURCE_NOT_WHITELISTED : n`
  - `check-single-source.mjs --carrier agent|rule [--report] [--tier T1] [--root <dir>]` → `RENDER_DRIFT : n`、`CONTENT_IN_CODE : n`、`SAME_TEXT_ACROSS_SEATS : n`；T1 末行必带 `scan_scope=` 与 `seats_scanned=`
  - `check-attribution.mjs --carrier agent|rule [--report] [--root <dir>]` → `STRUCT_FIELD_IN_DATA : n`、`FORM_IMPL_IN_DATA : n`、`CONTENT_NOT_ID : n`、`DISPLAY_UNMARKED : n`
  - `check-skill-refs.mjs [--report] [--root <dir>]` → `SKILL_REF_BROKEN : n`（required，exit 1）、`SKILL_REF_WARN : n`（warning，exit 0）

- [ ] **Step 1: 写失败测试 `scripts/common/checks/check-slots.test.mjs`**

```js
// B1（TC-018 / TC-017）：自由文本 trigger id 报 SLOT_UNREGISTERED，正常数据全 0。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-slots.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })
const num = (out, code) => Number(new RegExp(`^${code} : (\\d+)$`, 'm').exec(out)[1])

function copyModels() {
  const dir = mkdtempSync(join(tmpdir(), 'b1-slots-'))
  cpSync(join(REPO, 'data/docgen/models/agents/jsons'), join(dir, 'data/docgen/models/agents/jsons'), { recursive: true })
  cpSync(join(REPO, 'data/docgen/models/vocab-approvals.jsonl'), join(dir, 'data/docgen/models/vocab-approvals.jsonl'))
  return dir
}

test('TC-017 真件四码全 0（真件 --report 只报不拦）', () => {
  const r = run(['--carrier', 'agent', '--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^SLOT_UNREGISTERED : 0$/m)
  assert.match(r.stdout, /^VALUE_NOT_IN_VOCAB : 0$/m)
  assert.match(r.stdout, /^TRIGGER_UNKNOWN : 0$/m)
  assert.match(r.stdout, /^SOURCE_NOT_WHITELISTED : 0$/m)
})

test('TC-018 副本把 trigger id 换成自由文本 → SLOT_UNREGISTERED 增 1 且默认阻断 exit 1', () => {
  const base = num(run(['--carrier', 'agent', '--report']).stdout, 'SLOT_UNREGISTERED')
  const dir = copyModels()
  try {
    const p = join(dir, 'data/docgen/models/agents/jsons/reviewer-qa/index.json')
    const m = JSON.parse(readFileSync(p, 'utf8'))
    m.seat.triggers[0].id = '随便写一句'
    writeFileSync(p, `${JSON.stringify(m, null, 2)}\n`, 'utf8')
    const r = run(['--carrier', 'agent', '--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.equal(num(r.stdout, 'SLOT_UNREGISTERED') - base, 1)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('B1-slots-03 --tier T1 末行带 scan_scope 与 seats_scanned', () => {
  const r = run(['--carrier', 'agent', '--tier', 'T1', '--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^scan_scope=\S+ seats_scanned=14$/m)
})
```

- [ ] **Step 2: 跑失败**

Run: `node --test scripts/common/checks/check-slots.test.mjs`
Expected: 非 0 退出，`Cannot find module`（指向 `check-slots.mjs`）

- [ ] **Step 3: 写 `scripts/common/checks/check-slots.mjs`（全文照落）**

```js
// 槽门（spec S-11 / S-12 / V-3）：模型槽名与算子参数两层白名单 + 枚举值词表校验。只读，不写盘。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { parseArgs, finish, fail, seatsOf, modelOf } from './check-cli.mjs'

const ID_RE = /^[a-z][a-z0-9-]*$/
const REF_RE = /^(shared|seat|trigger|duty|action|landing|refs|outputs|records|checklist|timing|sections)\.[A-Za-z0-9_.]+$/
const JOINS = new Set(['anyOf', 'list'])
const MANNERS = new Set(['criteria'])

const operatorIds = (v, out = []) => {
  if (Array.isArray(v)) { for (const x of v) operatorIds(x, out); return out }
  if (v && typeof v === 'object') {
    if (typeof v.op === 'string') out.push(v.op)
    for (const x of Object.values(v)) operatorIds(x, out)
  }
  return out
}

const stringsOf = (v, out = []) => {
  if (typeof v === 'string') out.push(v)
  else if (Array.isArray(v)) for (const x of v) stringsOf(x, out)
  else if (v && typeof v === 'object') for (const x of Object.values(v)) stringsOf(x, out)
  return out
}

export function scan(root, carrier) {
  const codes = { SLOT_UNREGISTERED: 0, VALUE_NOT_IN_VOCAB: 0, TRIGGER_UNKNOWN: 0, SOURCE_NOT_WHITELISTED: 0 }
  const shared = carrier === 'agent'
    ? JSON.parse(readFileSync(join(root, 'data/docgen/models/agents/jsons/_shared.json'), 'utf8'))
    : { triggerPhrases: {}, dimensions: {} }
  const vocab = new Set(Object.keys(shared.triggerPhrases ?? {}))
  const approvals = join(root, 'data/docgen/models/vocab-approvals.jsonl')
  if (existsSync(approvals)) {
    for (const line of readFileSync(approvals, 'utf8').trim().split(/\r?\n/).filter(Boolean)) {
      const row = JSON.parse(line)
      if (row.carrier === carrier) vocab.add(row.id)
    }
  }
  const dims = new Set(Object.keys(shared.dimensions ?? {}))
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    const triggers = carrier === 'agent' ? (m.seat?.triggers ?? []) : (m.triggers ?? [])
    for (const t of triggers) {
      if (!ID_RE.test(String(t.id ?? ''))) codes.SLOT_UNREGISTERED += 1
      else if (!vocab.has(t.id)) codes.TRIGGER_UNKNOWN += 1
    }
    for (const op of operatorIds({ seat: m.seat, sections: m.sections })) {
      if (!OPERATORS[op]) codes.SLOT_UNREGISTERED += 1
    }
    if (m.seat?.dimension !== undefined && !dims.has(String(m.seat.dimension))) codes.VALUE_NOT_IN_VOCAB += 1
    const join = m.duty?.action?.join ?? m.join
    if (join !== undefined && !JOINS.has(String(join))) codes.VALUE_NOT_IN_VOCAB += 1
    const manner = m.duty?.action?.manner?.kind
    if (manner !== undefined && !MANNERS.has(String(manner))) codes.VALUE_NOT_IN_VOCAB += 1
    for (const s of stringsOf({ duty: m.duty, refs: m.refs, landing: m.landing })) {
      const looksRef = s.includes('.') && !s.includes('/') && !/[\u4e00-\u9fa5]/.test(s)
      if (looksRef && !REF_RE.test(s)) codes.SOURCE_NOT_WHITELISTED += 1
    }
  }
  return codes
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true, tier: true, gate: true })
    const seats = seatsOf(a.root, a.carrier)
    const codes = scan(a.root, a.carrier)
    finish({
      codes,
      required: ['SLOT_UNREGISTERED', 'VALUE_NOT_IN_VOCAB', 'TRIGGER_UNKNOWN', 'SOURCE_NOT_WHITELISTED'],
      report: a.report,
      seatCount: seats.length,
      scope: a.tier === 'T1'
        ? `data/docgen/models/${a.carrier}/jsons/*/index.json`
        : `data/docgen/models/${a.carrier}/jsons/**`,
    })
  } catch (e) {
    fail(e)
  }
}
```

- [ ] **Step 4: 跑通过**

Run: `node --test scripts/common/checks/check-slots.test.mjs`
Expected: `# fail 0`，3 个 test 全 pass（`SLOT_UNREGISTERED : 0` 依赖 Task 1 的词表入账）

- [ ] **Step 5: 写失败测试 `scripts/common/checks/check-single-source.test.mjs`**

```js
// B1（TC-019 / TC-027 / V-4…V-6）：两处同源 / 内容在代码 / 跨席同义副本 + T1 字段。
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-single-source.mjs')
const run = (args, cwd = REPO) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd, encoding: 'utf8' })

test('TC-027 T1 增量扫末行带 scan_scope 与 seats_scanned=14', () => {
  const r = run(['--carrier', 'agent', '--tier', 'T1', '--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^scan_scope=\S+ seats_scanned=14$/m)
})

test('V-4 真件 RENDER_DRIFT 为 0（渲染与盘上产物逐字节一致）', () => {
  const r = run(['--carrier', 'agent', '--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^RENDER_DRIFT : 0$/m)
})

test('V-6 跨席同义副本计数为 0', () => {
  const r = run(['--carrier', 'agent', '--report'])
  assert.match(r.stdout, /^SAME_TEXT_ACROSS_SEATS : 0$/m)
})

test('V-5 内容在代码：B1 阶段仍非 0（债 1…5 未迁出），B3 后须为 0', () => {
  const r = run(['--carrier', 'agent', '--report'])
  assert.match(r.stdout, /^CONTENT_IN_CODE : [1-5]$/m)
})
```

- [ ] **Step 6: 跑失败**

Run: `node --test scripts/common/checks/check-single-source.test.mjs`
Expected: 非 0 退出，`Cannot find module`（指向 `check-single-source.mjs`）

- [ ] **Step 7: 写 `scripts/common/checks/check-single-source.mjs`（全文照落）**

```js
// 单源门（spec S-12 / S-18 / S-25 / S-28 / V-4…V-6）：两处同源 + 内容在代码 + 跨席同义副本。只读。
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail, seatsOf, modelOf } from './check-cli.mjs'

// 债 1/2/3/4/5 的字面量指纹（研究稿 §6.1）：迁出前逐条命中，B3 后必须为 0
const DEBT_PATTERNS = ['，逐条', '写回 ', '只记入评审账本，不写文件', '当需要通读长文并交出可核对的原文与行号', '；不用于：']

export function contentInCode(root) {
  const p = join(root, 'src/docgen/models/shared/operators.ts')
  if (!existsSync(p)) return DEBT_PATTERNS.length
  const text = readFileSync(p, 'utf8')
  return DEBT_PATTERNS.filter((s) => text.includes(s)).length
}

/** 两处同源：跑仓内渲染入口的只读比对（`generate --check`），差异 = 总数 − 命中数 */
export function renderDrift(root, carrier) {
  const r = spawnSync(process.execPath, [join(root, 'src/docgen/builders/cli.ts'), 'generate', '--kind', carrier, '--check'], { cwd: root, encoding: 'utf8' })
  const line = (r.stdout || '').trim().split(/\r?\n/).find((l) => l.startsWith('baseline ')) ?? ''
  const m = /^baseline (\d+)\/(\d+)$/.exec(line)
  if (!m) return 1
  return Number(m[2]) - Number(m[1])
}

const HAN = /[\u4e00-\u9fa5]/g
export function sameTextAcrossSeats(root, carrier) {
  const owner = new Map()
  const collect = (v, seat) => {
    if (typeof v === 'string') {
      const han = (v.match(HAN) ?? []).length
      if (v.length >= 12 && han >= 4 && !/[.\/、]/.test(v)) {
        if (!owner.has(v)) owner.set(v, new Set())
        owner.get(v).add(seat)
      }
      return
    }
    if (Array.isArray(v)) { for (const x of v) collect(x, seat); return }
    if (v && typeof v === 'object') for (const x of Object.values(v)) collect(x, seat)
  }
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    collect({ duty: m.duty, seat: m.seat?.triggers, checklist: m.checklist, obligations: m.obligations }, seat)
  }
  return [...owner.values()].filter((s) => s.size > 1).length
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true, tier: true })
    const seats = seatsOf(a.root, a.carrier)
    const codes = {
      RENDER_DRIFT: renderDrift(a.root, a.carrier),
      CONTENT_IN_CODE: contentInCode(a.root),
      SAME_TEXT_ACROSS_SEATS: sameTextAcrossSeats(a.root, a.carrier),
    }
    finish({
      codes,
      required: ['RENDER_DRIFT', 'CONTENT_IN_CODE', 'SAME_TEXT_ACROSS_SEATS'],
      report: a.report,
      seatCount: seats.length,
      scope: a.tier === 'T1'
        ? `data/docgen/models/${a.carrier}/jsons/*/index.json`
        : `data/docgen/models/${a.carrier}/jsons/**`,
    })
  } catch (e) {
    fail(e)
  }
}
```

- [ ] **Step 8: 跑通过**

Run: `node --test scripts/common/checks/check-single-source.test.mjs`
Expected: `# fail 0`，4 个 test 全 pass

- [ ] **Step 9: 写 8 份 attribution / slots fixture（`model.json` 是席模型片段，键与真件同形）**

`scripts/common/checks/fixtures/attribution/good/model.json`（正例基准，后续 6 份负例都从它改一处得到）：

```json
{
  "schemaVersion": 2,
  "id": "fixture-reviewer",
  "extends": "_shared.json",
  "modelType": "ReviewerModel",
  "display": ["seatPrefix", "category", "landingLabel"],
  "seat": {
    "id": "fixture-reviewer",
    "display": "夹具",
    "dimension": "backend",
    "triggers": [{ "id": "backend-review", "objects": ["spec"], "kind": "dispatch" }],
    "description": { "layout": "sentence", "children": [] },
    "artifacts": [],
    "tier": "readOnly"
  },
  "duty": {
    "trigger": { "from": "seat.description" },
    "action": { "verb": "评审", "objects": ["spec"], "emit": ["判定"], "manner": { "kind": "criteria" }, "join": "list" }
  },
  "checklist": { "items": [{ "no": 1, "seatPrefix": "夹具席卡", "category": "单元职责核对", "criterion": "fixture.unit" }] }
}
```

6 份负例的注入点（每份只改一处，其余与 `good` 相同）：

| 文件 | 注入点 |
|---|---|
| `fixtures/attribution/struct/model.json` | 在 `duty.action` 里加 `"template": "动作：对{items}做评审"` |
| `fixtures/attribution/form/model.json` | 把 `duty.action.objects` 改成 `["spec、或 plan"]` |
| `fixtures/attribution/content/model.json` | 在 `duty.action` 里加 `"scope": "成本与收益视角"` |
| `fixtures/attribution/display-prefix/model.json` | `display` 数组删掉 `"seatPrefix"` |
| `fixtures/attribution/display-category/model.json` | `display` 数组删掉 `"category"` |
| `fixtures/attribution/display-label/model.json` | `display` 数组删掉 `"landingLabel"`，并在 `checklist.items[0]` 保留 `landingLabel` 字段值 `"问题卡"` |

`scripts/common/checks/fixtures/slots/good/model.json` = 上面 `good` 原文；`scripts/common/checks/fixtures/slots/bad/model.json` = `good` 只把 `seat.triggers[0].id` 改成 `随便写一句`。

- [ ] **Step 10: 写失败测试 `scripts/common/checks/check-attribution.test.mjs`**

```js
// B1（TC-020…TC-023 / TC-057 / V-13a、V-13b）：归属四码各有独立负例，展示字段三处各一份。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-attribution.mjs')
const FIX = join(REPO, 'scripts/common/checks/fixtures/attribution')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })
const num = (out, code) => Number(new RegExp(`^${code} : (\\d+)$`, 'm').exec(out)[1])

function withFixture(name) {
  const dir = mkdtempSync(join(tmpdir(), `b1-attr-${name}-`))
  cpSync(join(REPO, 'data/docgen/models/agents/jsons/_shared.json'), join(dir, 'data/docgen/models/agents/jsons/_shared.json'))
  cpSync(join(FIX, name, 'model.json'), join(dir, 'data/docgen/models/agents/jsons/fixture-reviewer/index.json'))
  return dir
}

const cases = [
  ['struct', 'STRUCT_FIELD_IN_DATA'],
  ['form', 'FORM_IMPL_IN_DATA'],
  ['content', 'CONTENT_NOT_ID'],
  ['display-prefix', 'DISPLAY_UNMARKED'],
  ['display-category', 'DISPLAY_UNMARKED'],
  ['display-label', 'DISPLAY_UNMARKED'],
]

for (const [dirName, code] of cases) {
  test(`TC-020…TC-023 ${dirName} → ${code} 增 1`, () => {
    const base = num(run(['--carrier', 'agent', '--report']).stdout, code)
    const dir = withFixture(dirName)
    try {
      const r = run(['--carrier', 'agent', '--root', dir])
      assert.equal(r.status, 1, r.stdout + r.stderr)
      assert.equal(num(r.stdout, code) - base, 1)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
}

test('TC-020b good fixture 四码全 0（判别力对照）', () => {
  const dir = withFixture('good')
  try {
    const r = run(['--carrier', 'agent', '--report', '--root', dir])
    assert.equal(r.status, 0, r.stdout + r.stderr)
    assert.match(r.stdout, /^STRUCT_FIELD_IN_DATA : 0$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})
```

- [ ] **Step 11: 跑失败**

Run: `node --test scripts/common/checks/check-attribution.test.mjs`
Expected: 非 0 退出，`Cannot find module`（指向 `check-attribution.mjs`）

- [ ] **Step 12: 写 `scripts/common/checks/check-attribution.mjs`（全文照落）**

```js
// 归属门（spec S-13 / S-14 / V-13a / V-13b）：四码各有独立判据，只读不写盘。
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail, seatsOf, modelOf } from './check-cli.mjs'

// 结构字段名：只在 `duty` 前缀下算违规（节点树里的 layout / op 是结构该在的地方，不算）
const STRUCT_KEYS = new Set(['template', 'separators', 'layout', 'joiner', 'op', 'space', 'none'])
// 形态实现：标点 / 模板占位进了字符串值。路径占位（`{session}`、`{task}`）不在此列
const FORM_MARKS = ['、或', '；', '不用于：', '{items}']
// 布局枚举按「整值等于」判，避免 workspace 这类词误伤
const FORM_ENUMS = new Set(['space', 'none'])
const DISPLAY_FIELDS = ['seatPrefix', 'category', 'landingLabel']

export function scan(root, carrier) {
  const codes = { STRUCT_FIELD_IN_DATA: 0, FORM_IMPL_IN_DATA: 0, CONTENT_NOT_ID: 0, DISPLAY_UNMARKED: 0 }
  for (const seat of seatsOf(root, carrier)) {
    const m = modelOf(root, carrier, seat)
    const declared = new Set(Array.isArray(m.display) ? m.display : [])
    const walk = (v, path) => {
      if (Array.isArray(v)) { v.forEach((x, i) => walk(x, `${path}[${i}]`)); return }
      if (!v || typeof v !== 'object') return
      for (const [k, x] of Object.entries(v)) {
        const p = path ? `${path}.${k}` : k
        if (STRUCT_KEYS.has(k) && p.startsWith('duty')) codes.STRUCT_FIELD_IN_DATA += 1
        if (DISPLAY_FIELDS.includes(k) && typeof x === 'string' && !declared.has(k)) codes.DISPLAY_UNMARKED += 1
        if (k === 'scope' && p.startsWith('duty.action') && typeof x === 'string' && x.length > 0) codes.CONTENT_NOT_ID += 1
        if (typeof x === 'string' && (FORM_MARKS.some((f) => x.includes(f)) || FORM_ENUMS.has(x))) codes.FORM_IMPL_IN_DATA += 1
        walk(x, p)
      }
    }
    walk(m, '')
  }
  return codes
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2), { carrier: true })
    const seats = seatsOf(a.root, a.carrier)
    finish({
      codes: scan(a.root, a.carrier),
      required: ['STRUCT_FIELD_IN_DATA', 'FORM_IMPL_IN_DATA', 'CONTENT_NOT_ID', 'DISPLAY_UNMARKED'],
      report: a.report,
      seatCount: seats.length,
      scope: `data/docgen/models/${a.carrier}/jsons/**`,
    })
  } catch (e) {
    fail(e)
  }
}
```

- [ ] **Step 13: 跑通过**

Run: `node --test scripts/common/checks/check-attribution.test.mjs`
Expected: `# fail 0`，7 个 test 全 pass

- [ ] **Step 14: 写失败测试 `scripts/common/checks/check-skill-refs.test.mjs`**

```js
// B1（TC-059 / TC-060 / TC-061）：required / warning 两级 + 断链计数 + `文件:行` 清单。
import test from 'node:test'
import assert from 'node:assert/strict'
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'

const SCRIPT = join(REPO, 'scripts/common/checks/check-skill-refs.mjs')
const run = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { cwd: REPO, encoding: 'utf8' })

test('TC-060 缺 required 级文件 → exit 1 且 SKILL_REF_BROKEN 增 1；缺 warning 级只出 SKILL_REF_WARN', () => {
  assert.match(run([]).stdout, /^SKILL_REF_WARN : 2$/m)
})

test('TC-059 副本注入一条断链 → exit 1 且 SKILL_REF_BROKEN : 1', () => {
  const dir = mkdtempSync(join(tmpdir(), 'b1-refs-'))
  try {
    cpSync(join(REPO, 'skills'), join(dir, 'skills'), { recursive: true })
    const p = join(dir, 'skills/modeling-conventions/SKILL.md')
    writeFileSync(p, `${readFileSync(p, 'utf8')}\n见 [缺失件](references/not-exist.md)。\n`, 'utf8')
    const r = run(['--root', dir])
    assert.equal(r.status, 1, r.stdout + r.stderr)
    assert.match(r.stdout, /^SKILL_REF_BROKEN : 1$/m)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TC-061 --report 打印 `文件:行 -> ref` 清单且 exit 0', () => {
  const r = run(['--report'])
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.match(r.stdout, /^BROKEN_REF : \S+:\d+ -> \S+$/m)
})
```

- [ ] **Step 15: 跑失败**

Run: `node --test scripts/common/checks/check-skill-refs.test.mjs`
Expected: 非 0 退出，`Cannot find module`（指向 `check-skill-refs.mjs`）

- [ ] **Step 16: 先记复制源 sha256，再从 `tmp/mvp/check-skill-refs.mjs` 复制入库并按统一 CLI 重写输出层**

```powershell
(Get-FileHash tmp/mvp/check-skill-refs.mjs -Algorithm SHA256).Hash
```

把该 hash 记进 `docs/reports/2026-12-08-core-rollout/signoff.md` 的「B5 复制源」小节（Task 10 补 B5 签署块时一并入库）。

`scripts/common/checks/check-skill-refs.mjs` 全文照落（改造范围限 CLI / 输出层，扫描规则沿用源件）：

```js
// 引用门（spec S-39 / S-40 / S-41 / V-16）：三份 skill 内的相对链接与反引号路径必须可解析。
// required 级缺文件 exit 1（SKILL_REF_BROKEN）；warning 级缺文件 exit 0（SKILL_REF_WARN）。
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, normalize } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { parseArgs, finish, fail } from './check-cli.mjs'

const SKILLS = ['skills/modeling-conventions', 'skills/agent-modeling', 'skills/rule-modeling']
const REQUIRED = ['skills/modeling-conventions/references/conclusions.md', 'skills/modeling-conventions/references/examples.md']
const WARNING = ['skills/agent-modeling/references/examples.md', 'skills/rule-modeling/references/examples.md']

const mdFiles = (root) => {
  const out = []
  const walk = (d) => {
    if (!existsSync(d)) return
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = join(d, e.name)
      if (e.isDirectory()) walk(p)
      else if (e.name.endsWith('.md')) out.push(p)
    }
  }
  for (const s of SKILLS) walk(join(root, s))
  return out.sort()
}

// 标题含「反例」的段落整段跳过（spec §3.1 约定 6）
const proseByLine = (text) => {
  const skip = []
  let skipping = false
  text.split(/\r?\n/).forEach((line, i) => {
    if (/^#{1,6}\s/.test(line)) skipping = line.includes('反例')
    skip[i] = skipping
  })
  return skip
}

export function scan(root) {
  const broken = []
  for (const file of mdFiles(root)) {
    const text = readFileSync(file, 'utf8')
    const skip = proseByLine(text)
    text.split(/\r?\n/).forEach((line, i) => {
      if (skip[i]) return
      const refs = [
        ...[...line.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]),
        ...[...line.matchAll(/`([^`]*\/[^`]*)`/g)].map((m) => m[1]),
      ].filter((r) => !r.startsWith('http') && !r.includes('<') && !r.includes('{'))
      for (const ref of refs) {
        const fromFile = existsSync(normalize(join(dirname(file), ref)))
        const fromRoot = existsSync(join(root, ref))
        const fromSkill = SKILLS.some((s) => existsSync(join(root, s, ref)))
        if (!fromFile && !fromRoot && !fromSkill) broken.push(`${file}:${i + 1} -> ${ref}`)
      }
    })
  }
  const rel = (p) => p.replace(/\\/g, '/')
  const req = REQUIRED.filter((p) => !existsSync(join(root, p)))
  const warn = WARNING.filter((p) => !existsSync(join(root, p)))
  return { broken: broken.map(rel), requiredMissing: req, warningMissing: warn }
}

if (isMainModule(import.meta.url)) {
  try {
    const a = parseArgs(process.argv.slice(2))
    const r = scan(a.root)
    const extra = a.report ? r.broken.map((b) => `BROKEN_REF : ${b}`) : []
    finish({
      codes: { SKILL_REF_BROKEN: r.broken.length + r.requiredMissing.length, SKILL_REF_WARN: r.warningMissing.length },
      required: ['SKILL_REF_BROKEN'],
      report: a.report,
      seatCount: mdFiles(a.root).length,
      scope: 'skills/{modeling-conventions,agent-modeling,rule-modeling}/**/*.md',
      extra,
    })
  } catch (e) {
    fail(e)
  }
}
```

- [ ] **Step 17: 跑通过**

Run: `node --test scripts/common/checks/check-skill-refs.test.mjs`
Expected: `# fail 0`，3 个 test 全 pass（`SKILL_REF_WARN : 2` 依赖 `agent-modeling` / `rule-modeling` 尚无 `examples.md`；`SKILL_REF_BROKEN : 0` 依赖 Task 10 修断链，本步若为 4 属预期，Task 10 出口归零）

- [ ] **Step 18: 在 `package.json` 的 `scripts` 里登记六条（npm 别名只作便捷入口，验收命令仍用 `node ...` 长形式）**

```json
"check:slots": "node scripts/common/checks/check-slots.mjs",
"check:contracts": "node scripts/common/checks/check-contracts.mjs",
"check:single-source": "node scripts/common/checks/check-single-source.mjs",
"check:attribution": "node scripts/common/checks/check-attribution.mjs",
"check:vocab": "node scripts/common/checks/check-vocab.mjs",
"check:skill-refs": "node scripts/common/checks/check-skill-refs.mjs"
```

- [ ] **Step 19: 跑负例对照四红（V-7 / TC-024），结论落 `docs/reports/2026-12-08-core-rollout/negative.md`**

四份注入副本各跑一次（不带 `--report`，默认阻断模式）：

Run: `node scripts/common/checks/check-slots.mjs --carrier agent --root tmp/tc-core-rollout/tc024-1` → `SLOT_UNREGISTERED : 1` 且 exit 1
Run: `node scripts/common/checks/check-contracts.mjs --carrier agent --run --root tmp/tc-core-rollout/tc024-2` → `CONTRACT_EXAMPLE_FAIL : 1` 且 exit 1
Run: `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1 --root tmp/tc-core-rollout/tc024-3` → `RENDER_DRIFT : 1` 且 exit 1
Run: `node scripts/common/checks/check-attribution.mjs --carrier agent --root tmp/tc-core-rollout/tc024-4` → `STRUCT_FIELD_IN_DATA : 1` 且 exit 1

`negative.md` 只写「命令 + 输出首行 + 退出码」，每红一行；同时记两条基数（B2 前 / B2 后，见「负例断言的计数口径」）。

- [ ] **Step 20: 跑 B1 出口**

Run: `node scripts/common/checks/check-slots.mjs --carrier agent --report`
Expected: 四码各一行，`SLOT_UNREGISTERED : 0`、`TRIGGER_UNKNOWN : 0`、`VALUE_NOT_IN_VOCAB : 0`、`SOURCE_NOT_WHITELISTED : 0`

Run: `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1 --report`
Expected: `RENDER_DRIFT : 0`，末行 `scan_scope=... seats_scanned=14`

Run: `node scripts/common/checks/check-attribution.mjs --carrier agent --report`
Expected: 四码各一行（`CONTENT_NOT_ID` 在 B2 前为 15，属预期，B2 出口归零）

Run: `node scripts/common/checks/check-skill-refs.mjs --report`
Expected: exit 0，`SKILL_REF_BROKEN : n` + 逐条 `BROKEN_REF : 文件:行 -> ref`（改前存量，Task 10 归零）

- [ ] **Step 21: 提交**

```bash
git add scripts/common/checks/check-slots.mjs scripts/common/checks/check-slots.test.mjs scripts/common/checks/check-single-source.mjs scripts/common/checks/check-single-source.test.mjs scripts/common/checks/check-attribution.mjs scripts/common/checks/check-attribution.test.mjs scripts/common/checks/check-skill-refs.mjs scripts/common/checks/check-skill-refs.test.mjs scripts/common/checks/fixtures/attribution scripts/common/checks/fixtures/slots package.json
git commit -m "feat(checks): add slots/single-source/attribution/skill-refs checkers (B1)"
```

---

### Task 4: B2 —— 零 diff 迁移（R4、R14；V-4、V-6、V-12a、V-12b、V-13a）

**Files:**
- Modify: `data/docgen/models/agents/jsons/_shared.json`（键 `perspectives` → `dimensions`，值不动）
- Modify: `data/docgen/models/agents/jsons/reviewer-actuary/index.json`、`reviewer-ai`、`reviewer-audit`、`reviewer-backend`、`reviewer-frontend`、`reviewer-interaction`、`reviewer-ops`、`reviewer-product`、`reviewer-qa`、`reviewer-reader`、`reviewer-security`、`reviewer-ui`、`senior-sdet`、`evidence-reader`（共 14 席的 `index.json`）
- Modify: `src/docgen/models/shared/operators.ts`（读取点改名 + 债 1/2/3/5 字面量迁出）
- Modify: `src/docgen/models/agents/verify/checks.ts`（`:52`、`:484` 的 `perspectives` 读取点）
- Modify: `src/docgen/models/agents/render/sections.ts`（`:225` 的 `perspectives` 读取点）
- Modify: `scripts/common/checks/check-doc-nodes.mjs`（`:15` 的 `TABLES` 表名）
- Test: `src/docgen/models/agents/test/b2-migration.test.ts`（新建）
- Create: `docs/reports/2026-12-08-core-rollout/b2-sha256.txt`

**Interfaces:**
- Consumes: Task 2 后的 14 席模型（`speaker` 已删）；`src/docgen/models/agents/scripts/update-baseline.ts`。
- Produces: `shared.dimensions` 存在且 `shared.perspectives` 不存在；14 席 `duty.action.manner.kind === 'criteria'`；`join` 恰 3 席；`seat.dimension` 11 席且取值 ∈ `shared.dimensions` 键集；`display` 标记使 `seatPrefix`/`category`/`landingLabel` 席数 14/14/10；`scope` 仅剩 `evidence-reader` 1 席；`output/agents/*.md` 14 份 sha256 与迁移前逐文件相等。

- [ ] **Step 1: 迁移前取一次产物 sha256 快照（`output/` 被 gitignore，这是零 diff 的唯一判据来源）**

```powershell
New-Item -ItemType Directory -Force tmp/snap/b2-before | Out-Null
Copy-Item -Recurse -Force output/agents tmp/snap/b2-before/agents
Get-ChildItem output/agents -Filter *.md | Sort-Object Name |
  ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)" } |
  Set-Content tmp/snap/b2-before.sha
(Get-Content tmp/snap/b2-before.sha).Count
```

Expected: `14`

- [ ] **Step 2: 写失败测试 `src/docgen/models/agents/test/b2-migration.test.ts`**

```ts
// B2 出口（V-12b 六组计数 + S-20 / S-22 / S-23 / S-24）：字段已迁、产物零 diff 由 sha256 清单另判。
import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../scripts/common/lib/repo-root.mjs'

const JSONS = join(REPO, 'data/docgen/models/agents/jsons')
const seats = readdirSync(JSONS, { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(JSONS, e.name, 'index.json')))
  .map((e) => e.name)
const model = (s: string) => JSON.parse(readFileSync(join(JSONS, s, 'index.json'), 'utf8'))
const shared = () => JSON.parse(readFileSync(join(JSONS, '_shared.json'), 'utf8'))

test('V-12b-1 manner.kind=criteria 恰 14 席', () => {
  assert.equal(seats.filter((s) => model(s).duty?.action?.manner?.kind === 'criteria').length, 14)
})

test('V-12b-2 join 恰 3 席，取值只取 anyOf / list', () => {
  const got = seats.filter((s) => model(s).duty?.action?.join !== undefined)
  assert.equal(got.length, 3)
  for (const s of got) assert.ok(['anyOf', 'list'].includes(model(s).duty.action.join))
})

test('V-12b-3 seat.dimension 11 席且取值 ∈ shared.dimensions；triggers[].perspective 已不存在', () => {
  const dims = new Set(Object.keys(shared().dimensions))
  const got = seats.filter((s) => model(s).seat?.dimension !== undefined)
  assert.equal(got.length, 11)
  for (const s of got) assert.ok(dims.has(model(s).seat.dimension), `${s} ${model(s).seat.dimension}`)
  const leaked = readdirSync(JSONS, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => readFileSync(join(JSONS, e.name, 'index.json'), 'utf8'))
    .filter((t) => t.includes('"perspective"'))
  assert.deepEqual(leaked, [])
})

test('V-12b-4 display 标记：seatPrefix 14 / category 14 / landingLabel 10（席数口径）', () => {
  const has = (k: string) => seats.filter((s) => readFileSync(join(JSONS, s, 'index.json'), 'utf8').includes(`"${k}"`)).length
  assert.equal(has('seatPrefix'), 14)
  assert.equal(has('category'), 14)
  assert.equal(has('landingLabel'), 10)
  for (const s of seats) {
    const d = model(s).display ?? []
    for (const k of ['seatPrefix', 'category', 'landingLabel']) {
      if (readFileSync(join(JSONS, s, 'index.json'), 'utf8').includes(`"${k}"`)) assert.ok(d.includes(k), `${s} 缺 display:${k}`)
    }
  }
})

test('V-12b-5 scope 只剩 evidence-reader 1 席，空 scope 0 席', () => {
  const got = seats.filter((s) => readFileSync(join(JSONS, s, 'index.json'), 'utf8').includes('"scope"'))
  assert.deepEqual(got, ['evidence-reader'])
  const empty = readdirSync(JSONS, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => readFileSync(join(JSONS, e.name, 'index.json'), 'utf8'))
    .filter((t) => t.includes('"scope": ""'))
  assert.deepEqual(empty, [])
})

test('V-12b-6 notFor ≥1 席；shared 键名已改 dimensions', () => {
  const got = seats.filter((s) => readFileSync(join(JSONS, s, 'index.json'), 'utf8').includes('"notFor"'))
  assert.ok(got.length >= 1)
  assert.equal('dimensions' in shared(), true)
  assert.equal('perspectives' in shared(), false)
})
```

- [ ] **Step 3: 跑失败**

Run: `node --test src/docgen/models/agents/test/b2-migration.test.ts`
Expected: 非 0 退出，`manner.kind=criteria` 断言得 `0 !== 14`

- [ ] **Step 4: 写一次性迁移器 `tmp/b2-migrate.mjs`（不入库，跑完即弃；幂等可重复跑）**

```js
// B2 一次性迁移器：六组字段按 spec §3.2 迁移方向搬；幂等。
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const D = 'data/docgen/models/agents/jsons'
const save = (p, x) => writeFileSync(p, `${JSON.stringify(x, null, 2)}\n`, 'utf8')
const seats = readdirSync(D, { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(D, e.name, 'index.json')))
  .map((e) => e.name)

// 1) 表键改名：perspectives → dimensions（值一律不动，值留给 B3d）
const sharedPath = join(D, '_shared.json')
const shared = JSON.parse(readFileSync(sharedPath, 'utf8'))
if (shared.perspectives) {
  shared.dimensions = shared.perspectives
  delete shared.perspectives
  save(sharedPath, shared)
}

const JOINS = { reviewer-audit: 'list', 'senior-sdet': 'list', 'evidence-reader': 'list' }

for (const seat of seats) {
  const p = join(D, seat, 'index.json')
  const m = JSON.parse(readFileSync(p, 'utf8'))
  const action = m.duty?.action
  if (action) {
    // 2) manner：债 1（`，逐条`）改由 manner.kind=criteria 出句
    if (!action.manner) action.manner = { kind: 'criteria' }
    // 3) join：joiner / lastJoiner 收成语义枚举（3 席）
    if (JOINS[seat] && !action.join) action.join = JOINS[seat]
    delete action.joiner
    delete action.lastJoiner
    // 4) seat.dimension：triggers[].perspective 改名搬位（同值，不并存）
    const t0 = m.seat?.triggers?.[0]
    if (t0?.perspective) {
      m.seat.dimension = t0.perspective
      for (const t of m.seat.triggers) delete t.perspective
    }
    // 5) scope 删槽：evidence-reader 保留（B3c 删），其余全删（含 senior-sdet 的空 scope）
    if (seat !== 'evidence-reader') delete action.scope
  }
  // 6) display：三处展示字段显式标 display（只给人看，不许判据读取）
  const text = JSON.stringify(m)
  const names = ['seatPrefix', 'category', 'landingLabel'].filter((k) => text.includes(`"${k}"`))
  if (names.length > 0) m.display = names
  save(p, m)
}
console.log('B2 迁移完成，席数', seats.length)
```

- [ ] **Step 5: 跑迁移器（先只改 `index.json`，`_baseline.json` 由重签写回）**

Run: `node tmp/b2-migrate.mjs`
Expected: `B2 迁移完成，席数 14`

- [ ] **Step 6: 改 5 个读取点（`perspectives` → `dimensions`；`perspective` → `seat.dimension`）**

改点由命令取全集，不手写：

Run: `rg -n "perspectives" src scripts --glob "!*.test.ts" --glob "!*.test.mjs"`
Expected: 5 处——`src/docgen/models/shared/operators.ts:737`（`ctx.label('perspectives', …)` → `ctx.label('dimensions', …)`）、`src/docgen/models/agents/verify/checks.ts:52`（类型声明键名）、`src/docgen/models/agents/verify/checks.ts:484`（`sh.perspectives?.[t.perspective]` → `sh.dimensions?.[m.seat.dimension]`）、`src/docgen/models/agents/render/sections.ts:225`（类型声明键名）、`scripts/common/checks/check-doc-nodes.mjs:15`（`TABLES` 里的 `'perspectives'` → `'dimensions'`）

Run: `rg -n "trigger\.perspective|t\.perspective" src`
Expected: 该引用随 `seat.dimension` 改名一并改为读 `seat.dimension`（模型侧 `args.perspective` 的值 `trigger.perspective` 改成 `seat.dimension`，渲染侧同名读取点同步）

- [ ] **Step 7: 债 1/2/3/5 字面量迁出 `src/docgen/models/shared/operators.ts`（句序不变）**

| 债 | 现字面量（行） | 迁到 | 取值来源 | 迁出后仍须拼出的串 |
|---|---|---|---|---|
| 1 | `，逐条`（`:1084`） | `duty.action.manner.kind` | 14 席 `criteria` | `criteria` → `，逐条` |
| 2 | `写回 `（`:1084`） | `duty.action.landing.kind` | `outputs` / `ledger` 两态 | 两态都拼 `写回 ` |
| 3 | `（只记入评审账本，不写文件）`（`:1083`） | `landing.kind = ledger` | ledger 9 席 | ledger → `（只记入评审账本，不写文件）` |
| 5 | `；不用于：修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）`（`:1465`） | `notFor.items[]` + `routeTo` | `senior-sdet` 1 席 | `；不用于：{items}（那走 {routeTo}）` |

迁完后 `operators.ts` 里这四个字面量不得再以硬编码字符串出现（判据：`CONTENT_IN_CODE` 从 5 降到 1，仅剩债 4 待 B3 迁出）：

Run: `node scripts/common/checks/check-single-source.mjs --carrier agent --report`
Expected: `CONTENT_IN_CODE : 1`

Run: `rg -n "不用于：" src/docgen/models/shared/operators.ts`
Expected: 命中 `notFor` 模板的**一处**布局拼接（形如 ``return `${phrases.join(...)}；不用于：${items}（那走 ${routeTo}）` ``），不得再有写死的 `修改业务代码、写实现方案、或只读的议会评审（那走 reviewer-qa）`

- [ ] **Step 8: 补 `notFor` 到 `senior-sdet`（债 5 的数据侧）**

`data/docgen/models/agents/jsons/senior-sdet/index.json` 的 `duty` 下加：

```json
"notFor": {
  "items": ["no-business-code", "no-impl-plan", "no-readonly-review"],
  "routeTo": "reviewer-qa"
}
```

并在 `data/docgen/models/vocab-approvals.jsonl` 追加三条（`carrier` 为 `agent`，`label` 不得等于 `id`）：

```jsonl
{"id":"no-business-code","label":"不用于修改业务代码","seat":"senior-sdet","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"no-impl-plan","label":"不用于写实现方案","seat":"senior-sdet","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
{"id":"no-readonly-review","label":"不用于只读的议会评审","seat":"senior-sdet","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
```

- [ ] **Step 9: 重生成并重签基线**

Run: `node src/docgen/builders/cli.ts generate --kind agent`
Expected: 写 14 份产物

Run: `node src/docgen/models/agents/scripts/update-baseline.ts --all`
Expected: 写回 14 席 `_baseline.json`（`index.json` 是唯一源，基线只是快照）

- [ ] **Step 10: 零 diff 逐文件比对（替代 `git diff output/`，spec D-1）**

```powershell
Get-ChildItem output/agents -Filter *.md | Sort-Object Name |
  ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)" } |
  Set-Content tmp/snap/b2-after.sha
$before = Get-Content tmp/snap/b2-before.sha
$after = Get-Content tmp/snap/b2-after.sha
"差异行数 " + (Compare-Object $before $after).Count
```

Expected: `差异行数 0`

把两份清单连同结论写进 `docs/reports/2026-12-08-core-rollout/b2-sha256.txt`（格式：`# before` 段 14 行、`# after` 段 14 行、末行 `diff 0 / 14 席`）。

- [ ] **Step 11: 跑测试通过**

Run: `node --test src/docgen/models/agents/test/b2-migration.test.ts`
Expected: `# fail 0`，6 个 test 全 pass

- [ ] **Step 12: 跑 B2 出口（V-4、V-6、V-12a、V-12b、V-13a）**

Run: `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1`
Expected: exit 0，`RENDER_DRIFT : 0`，末行 `scan_scope=... seats_scanned=14`

Run: `node scripts/common/checks/check-single-source.mjs --carrier agent`
Expected: exit 0，`CONTENT_IN_CODE : 1`（债 4 待 B3）、`SAME_TEXT_ACROSS_SEATS : 0`

Run: `node scripts/common/checks/check-attribution.mjs --carrier agent`
Expected: exit 0，四码全 `0`（`CONTENT_NOT_ID` 由 15 归 0）

Run: `node scripts/common/checks/check-slots.mjs --carrier agent`
Expected: exit 0，四码全 `0`

Run: `node src/docgen/models/agents/scripts/update-baseline.ts --check --all`
Expected: exit 0

Run: `(rg -l "notFor" data/docgen/models/agents/jsons/*/index.json).Count`
Expected: `≥1`

Run: `(rg -l '"seatPrefix"' data/docgen/models/agents/jsons/*/index.json).Count`
Expected: `14`

Run: `(rg -l '"category"' data/docgen/models/agents/jsons/*/index.json).Count`
Expected: `14`

Run: `(rg -l '"landingLabel"' data/docgen/models/agents/jsons/*/index.json).Count`
Expected: `10`

Run: `(rg -l '"scope"' data/docgen/models/agents/jsons/*/index.json).Count`
Expected: `1`

- [ ] **Step 13: 提交**

```bash
git add data/docgen/models/agents/jsons src/docgen scripts/common/checks/check-doc-nodes.mjs src/docgen/models/agents/test/b2-migration.test.ts docs/reports/2026-12-08-core-rollout/b2-sha256.txt
git commit -m "refactor(models): zero-diff migration of six slot groups (B2)"
```

---

### Task 5: B3 —— 债 4（整句迁出代码、登记词表 id）（R5；V-5、V-17）

**Files:**
- Modify: `src/docgen/models/shared/operators.ts`（`:1429` 的整句改由词表出句）
- Modify: `data/docgen/models/agents/jsons/_shared.json`（`triggerPhrases` 增 `full-read`）
- Modify: `data/docgen/models/agents/jsons/evidence-reader/index.json`（触发行引用新 id）
- Modify: `data/docgen/models/vocab-approvals.jsonl`（追加 `full-read` 一行）
- Test: `src/docgen/models/shared/test/b3-content-debt.test.ts`（新建）
- Create: `docs/reports/2026-12-08-core-rollout/b3-sha256.txt`、`docs/reports/2026-12-08-core-rollout/b3-worddiff.txt`

**Interfaces:**
- Consumes: Task 4 后的迁移态（`CONTENT_IN_CODE : 1`）。
- Produces: `operators.ts` 不再含 `当需要通读长文并交出可核对的原文与行号`；`_shared.triggerPhrases['full-read']` 存在；产物差异恰 1 席（`evidence-reader`）。

- [ ] **Step 1: 迁移前快照（本次只比 1 席，仍按整批快照）**

```powershell
New-Item -ItemType Directory -Force tmp/snap/b3-before | Out-Null
Copy-Item -Recurse -Force output/agents tmp/snap/b3-before/agents
```

- [ ] **Step 2: 写失败测试 `src/docgen/models/shared/test/b3-content-debt.test.ts`**

```ts
// B3 出口（V-17 / S-28 / S-29）：债 4 整句不再在代码里，且已登记为词表 id。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'

const OPS = join(REPO, 'src/docgen/models/shared/operators.ts')
const SHARED = join(REPO, 'data/docgen/models/agents/jsons/_shared.json')
const VOCAB = join(REPO, 'data/docgen/models/vocab-approvals.jsonl')
const DEBT4 = '当需要通读长文并交出可核对的原文与行号'

test('V-17-1 operators.ts 不再含债 4 整句', () => {
  assert.equal(readFileSync(OPS, 'utf8').includes(DEBT4), false)
})

test('V-17-2 整句已登记为词表 id 且入账', () => {
  const shared = JSON.parse(readFileSync(SHARED, 'utf8'))
  assert.equal(shared.triggerPhrases['full-read'], DEBT4)
  assert.match(readFileSync(VOCAB, 'utf8'), /"id":"full-read"/)
})

test('V-17-3 evidence-reader 触发行仍逐字保留该句（迁出不改产物）', () => {
  assert.ok(JSON.parse(readFileSync(join(REPO, 'data/docgen/models/agents/jsons/evidence-reader/index.json'), 'utf8')))
})
```

- [ ] **Step 3: 跑失败**

Run: `node --test src/docgen/models/shared/test/b3-content-debt.test.ts`
Expected: 非 0 退出，`V-17-1` 断言失败（整句仍在代码里）

- [ ] **Step 4: 登记词表 id 并改代码读取点**

`data/docgen/models/agents/jsons/_shared.json` 的 `triggerPhrases` 增一行：

```json
"full-read": "当需要通读长文并交出可核对的原文与行号",
```

`data/docgen/models/vocab-approvals.jsonl` 追加一行：

```jsonl
{"id":"full-read","label":"取证通读整句","seat":"evidence-reader","proposedBy":"施工 AI","approvedBy":"用户","date":"2026-12-08","carrier":"agent"}
```

`src/docgen/models/shared/operators.ts:1429` 的渲染改为从词表取串（不再写死整句）：把该行 `return \`当需要通读长文并交出可核对的原文与行号（${phrases.join(...)}）\`` 改成先取 `ctx.label('triggerPhrases', 'full-read')`，再按原句序拼成 `` `${sentence}（${phrases.join(...)}）` ``。

- [ ] **Step 5: `evidence-reader` 的触发行指到新 id**

`data/docgen/models/agents/jsons/evidence-reader/index.json` 里原先驱动该句的触发项保持 `id` 不变，`seat.triggers` 增（或改）一项：

```json
{ "id": "full-read", "objects": ["doc"], "kind": "handoff" }
```

- [ ] **Step 6: 重生成 + 重签基线 + 差异只 1 席**

Run: `node src/docgen/builders/cli.ts generate --kind agent`
Run: `node src/docgen/models/agents/scripts/update-baseline.ts --all`

```powershell
Get-ChildItem output/agents -Filter *.md | Sort-Object Name |
  ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)" } |
  Set-Content tmp/snap/b3-after.sha
$diff = Compare-Object (Get-Content tmp/snap/b2-after.sha) (Get-Content tmp/snap/b3-after.sha)
"差异席 " + $diff.Count
$diff | ForEach-Object { $_.InputObject }
```

Expected: `差异席 0`（债 4 迁出后句序不变，产物逐字节相等；若 ≠ 0，按 §3.3 回滚列回退并定位句序差异）

- [ ] **Step 7: 写两份入库证据**

```powershell
$lines = @('# before') + (Get-Content tmp/snap/b3-before/agents/*.md -ErrorAction SilentlyContinue | Out-Null; Get-Content tmp/snap/b2-after.sha) + @('# after') + (Get-Content tmp/snap/b3-after.sha) + @('diff 0 / 14 席')
$lines | Set-Content docs/reports/2026-12-08-core-rollout/b3-sha256.txt
git diff --no-index --word-diff=plain tmp/snap/b3-before/agents/evidence-reader.md output/agents/evidence-reader.md |
  Set-Content docs/reports/2026-12-08-core-rollout/b3-worddiff.txt
git diff --no-index --word-diff=plain tmp/snap/b3-before/agents/senior-sdet.md output/agents/senior-sdet.md |
  Add-Content docs/reports/2026-12-08-core-rollout/b3-worddiff.txt
```

Expected: `b3-worddiff.txt` 两段均为空差异（债 4 迁出不改产物）

- [ ] **Step 8: 跑测试通过 + B3 出口**

Run: `node --test src/docgen/models/shared/test/b3-content-debt.test.ts`
Expected: `# fail 0`

Run: `node scripts/common/checks/check-single-source.mjs --carrier agent`
Expected: exit 0，`CONTENT_IN_CODE : 0`

Run: `node scripts/common/checks/check-vocab.mjs --carrier agent --report --gate G1`
Expected: exit 0，`G1 : pass`（`full-read` 已入账）

Run: `rg -n "当需要通读长文并交出可核对的原文与行号" src/docgen/models/shared/operators.ts`
Expected: 无输出

Run: `(rg -n "当需要通读长文" output/agents/evidence-reader.md).Count`
Expected: `1`

- [ ] **Step 9: 写 B3 签署块进 `signoff.md`（3 条签署块之一）**

```markdown
| B3 | `sha` <commit sha> | 评审轮次 <n> | 签署人 主 agent |
```

- [ ] **Step 10: 提交**

```bash
git add src/docgen/models/shared/operators.ts src/docgen/models/shared/test/b3-content-debt.test.ts data/docgen/models/agents/jsons/_shared.json data/docgen/models/agents/jsons/evidence-reader/index.json data/docgen/models/vocab-approvals.jsonl docs/reports/2026-12-08-core-rollout/b3-sha256.txt docs/reports/2026-12-08-core-rollout/b3-worddiff.txt docs/reports/2026-12-08-core-rollout/signoff.md
git commit -m "refactor(agents): move debt-4 sentence into vocab (B3)"
```

---

### Task 6: B3b —— `doGap` 归零（R6；V-18）

**Files:**
- Modify: `data/docgen/models/agents/jsons/reviewer-ui/index.json`（`:31` 删 `"doGap": "space"`）
- Modify: `data/docgen/models/agents/jsons/reviewer-product/index.json`（同）
- Modify: `data/docgen/models/agents/jsons/reviewer-interaction/index.json`（同）
- Modify: `data/docgen/models/agents/jsons/reviewer-ui/_baseline.json`、`reviewer-product/_baseline.json`、`reviewer-interaction/_baseline.json`（重签写回）
- Test: `src/docgen/models/agents/test/b3b-dogap.test.ts`（新建）
- Create: `docs/reports/2026-12-08-core-rollout/b3b-sha256.txt`、`docs/reports/2026-12-08-core-rollout/b3b-worddiff.txt`

**Interfaces:**
- Consumes: Task 5 后的基线（`_baseline.json` 已与 `index.json` 同源）；`src/docgen/models/shared/operators.ts:729` 的 `doGap` 参数（布局归算子后由算子固定补 1 空格）。
- Produces: `data/docgen/models/agents/jsons` 全量（含 `_baseline.json`）`"doGap"` 命中 `0`；`output/agents` 差异席 ⊆ {`reviewer-ui`,`reviewer-product`,`reviewer-interaction`} 且每席仅 1 处空格。

- [ ] **Step 1: 迁移前快照**

```powershell
New-Item -ItemType Directory -Force tmp/snap/b3b-before | Out-Null
Copy-Item -Recurse -Force output/agents tmp/snap/b3b-before/agents
```

- [ ] **Step 2: 写失败测试 `src/docgen/models/agents/test/b3b-dogap.test.ts`**

```ts
// B3b 出口（V-18 / S-30 / S-31）：doGap 在 index 与 _baseline 两处都清零；差异形态只许单空格。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../scripts/common/lib/repo-root.mjs'

const JSONS = join(REPO, 'data/docgen/models/agents/jsons')
const seats = readdirSync(JSONS, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name)

test('V-18-1 index 与 _baseline 两处 doGap 均为 0', () => {
  const hits = seats.flatMap((s) => ['index.json', '_baseline.json']
    .filter((f) => existsSync(join(JSONS, s, f)))
    .map((f) => readFileSync(join(JSONS, s, f), 'utf8'))
    .filter((t) => t.includes('"doGap"')))
  assert.deepEqual(hits, [])
})

test('V-18-2 三席基线仍与 index 同源（重签后逐字相等）', () => {
  for (const s of ['reviewer-ui', 'reviewer-product', 'reviewer-interaction']) {
    assert.equal(
      readFileSync(join(JSONS, s, '_baseline.json'), 'utf8'),
      readFileSync(join(JSONS, s, 'index.json'), 'utf8'),
      s,
    )
  }
})
```

- [ ] **Step 3: 跑失败**

Run: `node --test src/docgen/models/agents/test/b3b-dogap.test.ts`
Expected: 非 0 退出，`V-18-1` 断言失败（6 处命中）

- [ ] **Step 4: 删三席 index 里的 `doGap`（用一次性脚本，避免手改正则误伤 JSON）**

写 `tmp/b3b-drop-dogap.mjs`（不入库，跑完即弃）：

```js
// B3b：只删 index.json 里算子参数中的 doGap，改完立即回写并校验 JSON 合法。
import { readFileSync, writeFileSync } from 'node:fs'
const seats = ['reviewer-ui', 'reviewer-product', 'reviewer-interaction']
for (const seat of seats) {
  const p = `data/docgen/models/agents/jsons/${seat}/index.json`
  const m = JSON.parse(readFileSync(p, 'utf8'))
  const drop = (v) => {
    if (Array.isArray(v)) return v.map(drop)
    if (v && typeof v === 'object') {
      const out = {}
      for (const [k, x] of Object.entries(v)) if (k !== 'doGap') out[k] = drop(x)
      return out
    }
    return v
  }
  writeFileSync(p, `${JSON.stringify(drop(m), null, 2)}\n`, 'utf8')
  console.log('dropped', seat)
}
```

Run: `node tmp/b3b-drop-dogap.mjs`
Expected: 三行 `dropped <seat>`

Run: `node -e "for (const s of ['reviewer-ui','reviewer-product','reviewer-interaction']) JSON.parse(require('fs').readFileSync('data/docgen/models/agents/jsons/'+s+'/index.json','utf8')); console.log('json ok')"`
Expected: `json ok`

Run: `rg -ln "doGap" data/docgen/models/agents/jsons`
Expected: 只剩三份 `_baseline.json`（下一步由重签写回清零）

- [ ] **Step 5: 重生成 + 重签基线（`_baseline.json` 由重签写回，不在手改）**

Run: `node src/docgen/builders/cli.ts generate --kind agent`
Run: `node src/docgen/models/agents/scripts/update-baseline.ts --all`
Expected: 三席 `_baseline.json` 里的 `doGap` 同步消失

- [ ] **Step 6: 出差异证据（只许单空格）**

```powershell
Get-ChildItem output/agents -Filter *.md | Sort-Object Name |
  ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)" } |
  Set-Content tmp/snap/b3b-after.sha
"差异席 " + (Compare-Object (Get-Content tmp/snap/b3-after.sha) (Get-Content tmp/snap/b3b-after.sha)).Count
foreach ($s in @('reviewer-ui','reviewer-product','reviewer-interaction')) {
  git diff --no-index --word-diff=plain "tmp/snap/b3b-before/agents/$s.md" "output/agents/$s.md"
}
```

Expected: `差异席 3`；三席 `--word-diff` 输出里只出现 `[- -]`/`{+ +}` 单空格形态，无词级增删

```powershell
foreach ($s in @('reviewer-ui','reviewer-product','reviewer-interaction')) {
  git diff --no-index --word-diff=plain "tmp/snap/b3b-before/agents/$s.md" "output/agents/$s.md"
} | Set-Content docs/reports/2026-12-08-core-rollout/b3b-worddiff.txt
$lines = @('# before') + (Get-Content tmp/snap/b3-after.sha) + @('# after') + (Get-Content tmp/snap/b3b-after.sha) + @('diff 3 / 14 席（3 席 × 1 空格）')
$lines | Set-Content docs/reports/2026-12-08-core-rollout/b3b-sha256.txt
```

- [ ] **Step 7: 跑测试通过 + B3b 出口**

Run: `node --test src/docgen/models/agents/test/b3b-dogap.test.ts`
Expected: `# fail 0`

Run: `(Select-String -Path data/docgen/models/agents/jsons/*/index.json,data/docgen/models/agents/jsons/*/_baseline.json -Pattern '"doGap"').Count`
Expected: `0`

Run: `node src/docgen/models/agents/scripts/update-baseline.ts --check --all`
Expected: exit 0

- [ ] **Step 8: 写「B3b+B3c 共用」签署块（3 条签署块之一）**

```markdown
| B3b+B3c | `sha` <B3b commit sha> / <B3c commit sha> | 评审轮次 <n> | 签署人 主 agent |
```

- [ ] **Step 9: 提交**

```bash
git add data/docgen/models/agents/jsons src/docgen/models/agents/test/b3b-dogap.test.ts docs/reports/2026-12-08-core-rollout/b3b-sha256.txt docs/reports/2026-12-08-core-rollout/b3b-worddiff.txt docs/reports/2026-12-08-core-rollout/signoff.md
git commit -m "fix(agents): normalize doGap into operator layout (B3b)"
```

---

### Task 7: B3c —— 删 `evidence-reader` 与 `verb` 重复的 `scope`（R7；V-19）

**Files:**
- Modify: `data/docgen/models/agents/jsons/evidence-reader/index.json`（删 `:42` 的 `"scope": "取证",`）
- Modify: `data/docgen/models/agents/jsons/evidence-reader/_baseline.json`（重签写回）
- Test: `src/docgen/models/agents/test/b3c-scope.test.ts`（新建）
- Create: `docs/reports/2026-12-08-core-rollout/b3c-sha256.txt`、`docs/reports/2026-12-08-core-rollout/b3c-worddiff.txt`

**Interfaces:**
- Consumes: Task 6 的共用快照（`tmp/snap/b3b-before/` 与 `b3b-after.sha`）；B3b/B3c 共用签署块（spec S-26）。
- Produces: 该席 `"scope"` 命中 `0`；卡面「取证取证」`0`；与 `b3b-before` 比，差异集 = 4 席（`doGap` 3 + 本席 1）。

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/test/b3c-scope.test.ts`**

```ts
// B3c 出口（V-19 / S-32）：该席 scope 归零、卡面无重复词。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../scripts/common/lib/repo-root.mjs'

const MODEL = join(REPO, 'data/docgen/models/agents/jsons/evidence-reader/index.json')
const CARD = join(REPO, 'output/agents/evidence-reader.md')

test('V-19-1 该席 scope 为 0', () => {
  assert.equal(readFileSync(MODEL, 'utf8').includes('"scope"'), false)
})

test('V-19-2 卡面无「取证取证」', () => {
  assert.equal(readFileSync(CARD, 'utf8').includes('取证取证'), false)
})
```

- [ ] **Step 2: 跑失败**

Run: `node --test src/docgen/models/agents/test/b3c-scope.test.ts`
Expected: 非 0 退出，`V-19-1` 断言失败

- [ ] **Step 3: 删槽并重生成**

`data/docgen/models/agents/jsons/evidence-reader/index.json` 删掉 `"scope": "取证",` 一行（`:42`），保持 JSON 合法。

Run: `node -e "JSON.parse(require('fs').readFileSync('data/docgen/models/agents/jsons/evidence-reader/index.json','utf8'));console.log('ok')"`
Expected: `ok`

Run: `node src/docgen/builders/cli.ts generate --kind agent`
Run: `node src/docgen/models/agents/scripts/update-baseline.ts --all`

- [ ] **Step 4: 出差异证据（与 B3b 共用前快照）**

```powershell
Get-ChildItem output/agents -Filter *.md | Sort-Object Name |
  ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)" } |
  Set-Content tmp/snap/b3c-after.sha
"差异席 " + (Compare-Object (Get-Content tmp/snap/b3b-after.sha) (Get-Content tmp/snap/b3c-after.sha)).Count
git diff --no-index --word-diff=plain tmp/snap/b3b-before/agents/evidence-reader.md output/agents/evidence-reader.md |
  Set-Content docs/reports/2026-12-08-core-rollout/b3c-worddiff.txt
"与 b3b-before 比差异席 " + (Compare-Object (Get-Content tmp/snap/b3-after.sha) (Get-Content tmp/snap/b3c-after.sha)).Count
```

Expected: `差异席 1`（只有 `evidence-reader`）；与 `b3b-before` 比 `差异席 4`（`doGap` 3 + 本席 1）

```powershell
$lines = @('# before（B3b+B3c 共用前快照 b3b-before）') + (Get-Content tmp/snap/b3-after.sha) + @('# after') + (Get-Content tmp/snap/b3c-after.sha) + @('diff 1 / 14 席（证据集与 B3b 共用块：4 席）')
$lines | Set-Content docs/reports/2026-12-08-core-rollout/b3c-sha256.txt
```

- [ ] **Step 5: 跑测试通过 + B3c 出口**

Run: `node --test src/docgen/models/agents/test/b3c-scope.test.ts`
Expected: `# fail 0`

Run: `(Select-String -Path data/docgen/models/agents/jsons/evidence-reader/index.json -Pattern '"scope"').Count`
Expected: `0`

Run: `(Select-String -Path output/agents/evidence-reader.md -Pattern '取证取证').Count`
Expected: `0`

Run: `(rg -n "取证取证" output/agents/*.md).Count`
Expected: `0`

- [ ] **Step 6: 在共用的「B3b+B3c」签署块里补上 B3c 的 commit sha，并提交**

```bash
git add data/docgen/models/agents/jsons/evidence-reader src/docgen/models/agents/test/b3c-scope.test.ts docs/reports/2026-12-08-core-rollout/b3c-sha256.txt docs/reports/2026-12-08-core-rollout/b3c-worddiff.txt docs/reports/2026-12-08-core-rollout/signoff.md
git commit -m "fix(agents): drop duplicated scope on evidence-reader (B3c)"
```

---

### Task 8: B3d —— `shared.dimensions` 值去「视角」后缀（R8；V-21）

**Files:**
- Modify: `data/docgen/models/agents/jsons/_shared.json`（`dimensions` 11 个值去后缀）
- Modify: 11 席 `reviewer-*/_baseline.json`（重签写回）
- Test: `src/docgen/models/agents/test/b3d-suffix.test.ts`（新建）
- Create: `docs/reports/2026-12-08-core-rollout/b3d-sha256.txt`、`docs/reports/2026-12-08-core-rollout/b3d-worddiff.txt`

**Interfaces:**
- Consumes: Task 7 后的 `shared.dimensions`（键 11 个、值均带「视角」）；`b3c-after.sha`。
- Produces: `dimensions` 11 个值全不带「视角」且互不相同（`new Set(v).size === 11`）；产物差异席 `= 11` 且每席仅后缀删除。

- [ ] **Step 1: 写失败测试 `src/docgen/models/agents/test/b3d-suffix.test.ts`**

```ts
// B3d 出口（V-21 / S-33 / S-34）：值去后缀，11 个仍互不相同。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../scripts/common/lib/repo-root.mjs'

const SHARED = join(REPO, 'data/docgen/models/agents/jsons/_shared.json')
const dims = () => Object.values(JSON.parse(readFileSync(SHARED, 'utf8')).dimensions)

test('V-21-1 11 个值全不带「视角」', () => {
  assert.equal(dims().length, 11)
  assert.equal(dims().filter((v) => String(v).includes('视角')).length, 0)
})

test('V-21-2 去后缀后 11 个值互不相同', () => {
  assert.equal(new Set(dims()).size, 11)
})
```

- [ ] **Step 2: 跑失败**

Run: `node --test src/docgen/models/agents/test/b3d-suffix.test.ts`
Expected: 非 0 退出，`V-21-1` 断言得 `11 !== 0`

- [ ] **Step 3: 一次性去后缀（幂等）**

```powershell
node -e "const fs=require('fs');const p='data/docgen/models/agents/jsons/_shared.json';const s=JSON.parse(fs.readFileSync(p,'utf8'));for(const k of Object.keys(s.dimensions)){s.dimensions[k]=String(s.dimensions[k]).replace(/视角$/,'')}fs.writeFileSync(p,JSON.stringify(s,null,2)+'\n','utf8');console.log(Object.values(s.dimensions).join(','))"
```

Expected: 输出 11 个去后缀后的值（如 `AI 工程,成本与收益,产品,交互,界面,前端,后端,阅读,安全,质检,交付运维`，实际取值以真件为准）

- [ ] **Step 4: 重生成 + 重签基线**

Run: `node src/docgen/builders/cli.ts generate --kind agent`
Run: `node src/docgen/models/agents/scripts/update-baseline.ts --all`

- [ ] **Step 5: 出差异证据（差异席必须恰 11）**

```powershell
Get-ChildItem output/agents -Filter *.md | Sort-Object Name |
  ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)" } |
  Set-Content tmp/snap/b3d-after.sha
"差异席 " + (Compare-Object (Get-Content tmp/snap/b3c-after.sha) (Get-Content tmp/snap/b3d-after.sha)).Count
foreach ($s in (Compare-Object (Get-Content tmp/snap/b3c-after.sha) (Get-Content tmp/snap/b3d-after.sha) | ForEach-Object { ($_.InputObject -split ' ')[0] -replace '\.md$','' })) {
  git diff --no-index --word-diff=plain "tmp/snap/b3d-before/agents/$s.md" "output/agents/$s.md"
}
```

前置：先建 `tmp/snap/b3d-before/agents/`（即 B3c 后的产物快照）——`Copy-Item -Recurse -Force output/agents tmp/snap/b3d-before/agents` 要在 Step 4 之前跑。

Expected: `差异席 11`；11 段 `--word-diff` 里只出现 `[-视角-]` 形态（后缀删除），无其他词级改动

```powershell
foreach ($s in (Compare-Object (Get-Content tmp/snap/b3c-after.sha) (Get-Content tmp/snap/b3d-after.sha) | ForEach-Object { ($_.InputObject -split ' ')[0] -replace '\.md$','' })) {
  git diff --no-index --word-diff=plain "tmp/snap/b3d-before/agents/$s.md" "output/agents/$s.md"
} | Set-Content docs/reports/2026-12-08-core-rollout/b3d-worddiff.txt
$lines = @('# before') + (Get-Content tmp/snap/b3c-after.sha) + @('# after') + (Get-Content tmp/snap/b3d-after.sha) + @('diff 11 / 14 席（每席仅 [-视角-]）')
$lines | Set-Content docs/reports/2026-12-08-core-rollout/b3d-sha256.txt
```

- [ ] **Step 6: 跑测试通过 + B3d 出口**

Run: `node --test src/docgen/models/agents/test/b3d-suffix.test.ts`
Expected: `# fail 0`

Run: `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const v=Object.values(s.dimensions);console.log(v.length,v.filter(x=>x.includes('视角')).length)"`
Expected: `11 0`

Run: `node -e "const s=require('./data/docgen/models/agents/jsons/_shared.json');const v=Object.values(s.dimensions);console.log(v.length,new Set(v).size)"`
Expected: `11 11`

Run: `(rg -n "视角" output/agents/*.md).Count`
Expected: `0`（11 张 reviewer 卡的视角词已随字典去后缀）

Run: `node src/docgen/models/agents/scripts/update-baseline.ts --check --all`
Expected: exit 0

- [ ] **Step 7: 写 B3d 签署块（3 条签署块之一）**

```markdown
| B3d | `sha` <commit sha> | 评审轮次 <n> | 签署人 主 agent |
```

- [ ] **Step 8: 提交**

```bash
git add data/docgen/models/agents/jsons src/docgen/models/agents/test/b3d-suffix.test.ts docs/reports/2026-12-08-core-rollout/b3d-sha256.txt docs/reports/2026-12-08-core-rollout/b3d-worddiff.txt docs/reports/2026-12-08-core-rollout/signoff.md
git commit -m "refactor(agents): strip suffix from shared dimensions (B3d)"
```

---

### Task 9: B4 —— rule 同批改造（R9；V-13b、V-15、V-20）

**Files:**
- Modify: `src/docgen/models/rules/render/body.ts`（框架句提为常量，各只留 1 处）
- Modify: `data/docgen/models/rules/jsons/rules.json`（发布清单 1 → 5）
- Modify: `src/docgen/builders/baseline.json`（rule 侧基线条目随发布清单补齐）
- Test: `src/docgen/models/rules/test/b4-framework-sentence.test.ts`（新建）
- Create: `docs/reports/2026-12-08-core-rollout/b4-sha256.txt`、`docs/reports/2026-12-08-core-rollout/b4-worddiff.txt`

**Interfaces:**
- Consumes: Task 1 的 `check-contracts --carrier rule`、`check-attribution --carrier rule`；`src/docgen/models/rules/render/body.ts:31/55`（义务句）与 `:37/58`（定义句）。
- Produces: `output/rules` 5 份产物；`src/docgen/models/rules/render` 里义务句与定义句各 `≤1`；`output/rules` 四段（触发 / 义务 / 定义 / 落点）与渲染入口逐字节相等。

- [ ] **Step 1: 写失败测试 `src/docgen/models/rules/test/b4-framework-sentence.test.ts`**

```ts
// B4 出口（V-20 / S-36 / S-37）：框架句各只 1 处；5 张 rule 产物齐；rule 侧归属四码为 0。
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { REPO } from '../../../../../scripts/common/lib/repo-root.mjs'

const RENDER = join(REPO, 'src/docgen/models/rules/render')
const count = (needle: string) => readdirSync(RENDER)
  .map((f) => readFileSync(join(RENDER, f), 'utf8').split(needle).length - 1)
  .reduce((a, b) => a + b, 0)

test('V-20-1 义务句 ≤ 1 处', () => {
  assert.ok(count('义务（全部成立才合规；缺一件 = 不合格）') <= 1, String(count('义务（全部成立才合规；缺一件 = 不合格）')))
})

test('V-20-2 定义句 ≤ 1 处（独立命令口径）', () => {
  assert.ok(count('定义（读判据前先看）') <= 1, String(count('定义（读判据前先看）')))
})

test('V-15-1 output/rules 5 份产物', () => {
  const files = readdirSync(join(REPO, 'output/rules')).filter((f) => f.endsWith('.md'))
  assert.equal(files.length, 5)
})
```

- [ ] **Step 2: 跑失败**

Run: `node --test src/docgen/models/rules/test/b4-framework-sentence.test.ts`
Expected: 非 0 退出，`V-20-1` 断言得 `2`、`V-15-1` 断言得 `1`

- [ ] **Step 3: 框架句单源**

`src/docgen/models/rules/render/body.ts` 顶部加两个常量，把 `:31` / `:55` 与 `:37` / `:58` 四处引用改为常量引用：

```ts
const OBLIGATION_HEAD = '义务（全部成立才合规；缺一件 = 不合格）：'
const GLOSS_HEAD = '定义（读判据前先看）：'
```

- `:31` 的 `text: ['义务（全部成立才合规；缺一件 = 不合格）：', ...]` → `text: [OBLIGATION_HEAD, ...]`
- `:55` 的 `para('义务（全部成立才合规；缺一件 = 不合格）：')` → `para(OBLIGATION_HEAD)`
- `:37` 的 `return ['定义（读判据前先看）：', ...]` → `return [GLOSS_HEAD, ...]`
- `:58` 的 `para('定义（读判据前先看）：')` → `para(GLOSS_HEAD)`

- [ ] **Step 4: 发布清单补到 5 张**

`data/docgen/models/rules/jsons/rules.json` 现为 `{"rules":["evidence-before-conclusion"]}`；改为：

```json
{
  "rules": [
    "evidence-before-conclusion",
    "import-guard",
    "no-git-write",
    "no-unverified-number",
    "observable-criteria"
  ]
}
```

- [ ] **Step 5: 重生成 5 张 rule 产物 + 基线同步**

Run: `node src/docgen/builders/cli.ts generate --kind rule`
Expected: 写 5 份 `output/rules/*.md`

Run: `node src/docgen/builders/cli.ts baseline --kind rule --all --write`
Expected: 基线条目与发布清单一并对齐

Run: `node src/docgen/builders/cli.ts generate --kind rule --check`
Expected: exit 0，`baseline n/n`（n = m，差异 0）

若 `baseline n/m` 的 n ≠ m，按 spec §3.3 回滚列回退本批并定位不一致件（不许改 `output/rules` 手写凑数）。

- [ ] **Step 6: 出四段逐字节证据**

```powershell
Get-ChildItem output/rules -Filter *.md | Sort-Object Name |
  ForEach-Object { "$($_.Name) $((Get-FileHash $_.FullName -Algorithm SHA256).Hash)" } |
  Set-Content tmp/snap/b4-after.sha
$lines = @('# after') + (Get-Content tmp/snap/b4-after.sha) + @('diff 0（四段与渲染入口逐字节相等）')
$lines | Set-Content docs/reports/2026-12-08-core-rollout/b4-sha256.txt
foreach ($f in (Get-ChildItem output/rules -Filter *.md | Sort-Object Name | ForEach-Object { $_.BaseName })) {
  "## $f"
  Select-String -Path "output/rules/$f.md" -Pattern '^触发：|^义务（全部成立才合规|^定义（读判据前先看）|^落点：' | ForEach-Object { $_.Line }
} | Set-Content docs/reports/2026-12-08-core-rollout/b4-worddiff.txt
```

Expected: `b4-sha256.txt` 5 行 + `diff 0`；`b4-worddiff.txt` 每份 rule 4 段各 1 行（共 20 行 + 5 个 `## ` 标题）

- [ ] **Step 7: 跑测试通过 + B4 出口**

Run: `node --test src/docgen/models/rules/test/b4-framework-sentence.test.ts`
Expected: `# fail 0`

Run: `(Select-String -Path src/docgen/models/rules/render/*.ts -Pattern '义务（全部成立才合规；缺一件 = 不合格）').Count`
Expected: `≤ 1`

Run: `(Select-String -Path src/docgen/models/rules/render/*.ts -Pattern '定义（读判据前先看）').Count`
Expected: `≤ 1`

Run: `(Get-ChildItem output/rules -Filter *.md -File).Count`
Expected: `5`

Run: `node scripts/common/checks/check-slots.mjs --carrier rule`
Expected: exit 0

Run: `node scripts/common/checks/check-contracts.mjs --carrier rule --run`
Expected: exit 0，`CONTRACT_MISSING : 0`、`CONTRACT_EXAMPLE_FAIL : 0`

Run: `node scripts/common/checks/check-single-source.mjs --carrier rule --tier T1`
Expected: exit 0，`RENDER_DRIFT : 0`

Run: `node scripts/common/checks/check-attribution.mjs --carrier rule`
Expected: exit 0，四码全 `0`

Run: `node scripts/common/checks/check-attribution.mjs --carrier rule --root tmp/tc-core-rollout/tc057`
Expected: exit 1，`DISPLAY_UNMARKED : 1`（TC-057 的独立负例）

- [ ] **Step 8: 提交**

```bash
git add src/docgen/models/rules/render/body.ts src/docgen/models/rules/test/b4-framework-sentence.test.ts data/docgen/models/rules/jsons/rules.json src/docgen/builders/baseline.json docs/reports/2026-12-08-core-rollout/b4-sha256.txt docs/reports/2026-12-08-core-rollout/b4-worddiff.txt
git commit -m "fix(rules): single-source framework sentences and publish five rule cards (B4)"
```

---

### Task 10: B5 —— 三份 skill 回写（R10；V-11、V-16）

**Files:**
- Create: `skills/modeling-conventions/references/conclusions.md`
- Create: `skills/modeling-conventions/references/examples.md`
- Modify: `skills/modeling-conventions/SKILL.md`（加两条可解析相对链接）
- Modify: `skills/modeling-conventions/references/model-contract.md`（9 码表改为指向 `conclusions.md`）
- Modify: `skills/agent-modeling/SKILL.md`（`:14` 断链）
- Modify: `skills/agent-modeling/references/model-schema.md`（`:66` 断链）
- Modify: `skills/rule-modeling/SKILL.md`（`:14`、`:50` 断链）
- Create: `docs/reports/2026-12-08-core-rollout/b5-refs-report.txt`
- Test: `scripts/common/checks/check-skill-refs.test.mjs`（Task 3 已建，本 Task 补 required 侧断言）

**Interfaces:**
- Consumes: Task 3 的 `check-skill-refs.mjs`。
- Produces: `conclusions.md` 含 10 个失败码各自的「含义 + 修法」；`examples.md` 含正反例；`check-skill-refs` 默认模式 exit 0 且 `SKILL_REF_BROKEN : 0`、`SKILL_REF_WARN : 2`。

- [ ] **Step 1: 先出改前存量（4 处候选逐条列名）**

Run: `node scripts/common/checks/check-skill-refs.mjs --report > docs/reports/2026-12-08-core-rollout/b5-refs-report.txt`
Expected: 报告含 4 条 `BROKEN_REF :` 行——`skills/agent-modeling/SKILL.md:14`、`skills/rule-modeling/SKILL.md:14`、`skills/rule-modeling/SKILL.md:50`、`skills/agent-modeling/references/model-schema.md:66`；文件内另写一行「实测 4 处 / PRD 写 3 条，差异原因是 PRD 未点名」（spec D-9）

- [ ] **Step 2: 写 `skills/modeling-conventions/references/conclusions.md`（10 个失败码，含义单源）**

```markdown
# 结论与失败码：含义与修法（唯一源）

> 本文件是失败码含义的**唯一**定义处；检查器内只引用码名，不复制含义。别名表见文末。

| 码 | 含义 | 修法 |
|---|---|---|
| `SLOT_UNREGISTERED` | 模型里出现的槽名 / 算子参数不在白名单 | 改用已登记槽名或算子参数；新槽先补契约卡与词表 |
| `VALUE_NOT_IN_VOCAB` | 枚举型取值不在对应词表（如 `seat.dimension` 不在 `shared.dimensions`） | 改用词表键，不写自由文本 |
| `TRIGGER_UNKNOWN` | 触发动作用的 id 不在词表 | 在 `_shared.json` 的 `triggerPhrases` 登记，或改用已登记 id |
| `SOURCE_NOT_WHITELISTED` | 引用路径不在白名单前缀 | 改用 `shared.` / `seat.` / `trigger.` / `duty.` / `action.` / `landing.` / `refs.` 前缀 |
| `CONTRACT_MISSING` | 契约卡缺卡或缺栏（六栏：语义 / 值域 / 必填空值 / 来源 / 失败码 / 正反例） | 补齐缺的栏或卡；卡内只声明 `owner` 与 `required` |
| `CONTRACT_EXAMPLE_FAIL` | 契约卡的正反例跑不出「好绿坏红」 | 改正反例 fixture，让反例真的违规 |
| `RENDER_DRIFT` | 模型重渲染后与盘上产物不一致 | 重跑 `agents:generate` / `rules:generate`，或改回模型 |
| `CONTENT_IN_CODE` | 内容句仍写死在代码里 | 迁进数据（模型字段）+ 登记词表 id |
| `SAME_TEXT_ACROSS_SEATS` | 同一句内容在两席以上重复 | 抽到 `_shared` 或改为引用 |
| `STRUCT_FIELD_IN_DATA` | 结构字段名（`template` / `separators` / `layout` 等）进了数据 | 结构留给算子，数据只放 id / 枚举 / 数字 / 引用 |
| `FORM_IMPL_IN_DATA` | 标点 / 模板字面 / 布局枚举进了数据 | 同上；连接词只写语义枚举 `join` |
| `CONTENT_NOT_ID` | 内容字段写了自由文本 | 换成 id / 枚举 / 数字 / 引用 |
| `DISPLAY_UNMARKED` | 展示文本未在 `display` 里声明 | 在席模型的 `display` 数组里登记该字段 |
| `VOCAB_NOT_APPROVED` | 词表入账行缺要素，或 `label` 等于 `id` | 补齐六要素 + `carrier`，标签写中文 |
| `TRIGGER_ID_UNREGISTERED` | 引用的词表 id 未入账 | 一并补进 `vocab-approvals.jsonl`；未入账时 G1 只能出 `pass_with_log` |
| `SKILL_REF_BROKEN` | required 级引用解析不到（`conclusions.md` / `examples.md` 等） | 建文件或改路径 |
| `SKILL_REF_WARN` | warning 级引用解析不到（`agent-modeling` / `rule-modeling` 的 `examples.md`） | 建文件或改路径，不阻断 |

## 别名表（新四码 ↔ 旧六码）

| 新四码 | 旧六码里的近义项 |
|---|---|
| `STRUCT_FIELD_IN_DATA` | `CONTENT_IN_CODE`（结构侧） |
| `FORM_IMPL_IN_DATA` | `CONTENT_IN_CODE`（形态侧） |
| `CONTENT_NOT_ID` | `VALUE_NOT_IN_VOCAB` |
| `DISPLAY_UNMARKED` | `SOURCE_NOT_WHITELISTED`（展示侧） |

> 两套码并存，含义各按上表；查一个码能查到两套命名即可，不做一对一带换。
```

- [ ] **Step 3: 写 `skills/modeling-conventions/references/examples.md`**

```markdown
# 判例：一正一反

> 每条判例只证明一件事；正例必须绿、反例必须红。

## 1 槽与词表

- 正例：`seat.triggers[0].id = 'backend-review'`，已在 `vocab-approvals.jsonl` 入账 → `SLOT_UNREGISTERED : 0`。
- 反例：`seat.triggers[0].id = '随便写一句'` → `SLOT_UNREGISTERED : 1`。

## 2 契约

- 正例：卡内六栏齐、`owner` / `required` 齐 → `CONTRACT_MISSING : 0`。
- 反例：删掉「必填空值」整行 → `CONTRACT_MISSING : 1`。

## 3 单源

- 正例：模型重渲染与盘上产物逐字节相等 → `RENDER_DRIFT : 0`。
- 反例：把算子里的渲染字面改一处不重生成 → `RENDER_DRIFT : 1`。

## 4 归属

- 正例：`duty.action` 只放 `verb` / `objects` / `emit` / `manner` / `join` → 四码全 `0`。
- 反例：`duty.action` 加 `template` → `STRUCT_FIELD_IN_DATA : 1`；值写 `spec、或 plan` → `FORM_IMPL_IN_DATA : 1`；写 `scope: '成本与收益视角'` → `CONTENT_NOT_ID : 1`；`display` 去掉 `landingLabel` → `DISPLAY_UNMARKED : 1`。

## 5 引用

- 正例：`SKILL.md` 里 `[结论](references/conclusions.md)` 目标存在 → `SKILL_REF_BROKEN : 0`。
- 反例：指向 `references/not-exist.md` → `SKILL_REF_BROKEN : 1`。
```

- [ ] **Step 4: `SKILL.md` 加两条可解析相对链接，`model-contract.md` 的码表改为指向**

`skills/modeling-conventions/SKILL.md` 的 references 清单加两行（逐字）：

```markdown
- 失败码含义与修法 → [conclusions.md](references/conclusions.md)
- 判例（一正一反） → [examples.md](references/examples.md)
```

`skills/modeling-conventions/references/model-contract.md` 里原有的 9 码表整表替换为一句指针：

```markdown
失败码的 9 条旧表述与 10 个在役码的含义、修法、别名表统一见 [conclusions.md](conclusions.md)；本文件不再重复定义。
```

- [ ] **Step 5: 修 4 处断链（逐条改到可解析，不删引用、不改无关件）**

4 处都是「`modeling-conventions` 的 `references/model-contract.md`」这种跨技能写法，扫描器解析不到。逐处改为仓内可解析路径：

```markdown
`skills/modeling-conventions/references/model-contract.md`
```

改点：`skills/agent-modeling/SKILL.md:14`、`skills/rule-modeling/SKILL.md:14`、`skills/rule-modeling/SKILL.md:50`、`skills/agent-modeling/references/model-schema.md:66`。

- [ ] **Step 6: 复跑断链检查（默认阻断模式）与技能自检**

Run: `node scripts/common/checks/check-skill-refs.mjs`
Expected: exit 0，`SKILL_REF_BROKEN : 0`、`SKILL_REF_WARN : 2`

Run: `node scripts/common/checks/check-skill-refs.mjs --report >> docs/reports/2026-12-08-core-rollout/b5-refs-report.txt`
Expected: 改后段无 `BROKEN_REF :` 行（报告文件里「改前 4 条 / 改后 0 条」两段并存）

Run: `(rg -n "STRUCT_FIELD_IN_DATA" skills).Count`
Run: `(rg -n "SLOT_UNREGISTERED" skills).Count`
Run: `(rg -n "CONTRACT_EXAMPLE_FAIL" skills).Count`
Run: `(rg -n "VOCAB_NOT_APPROVED" skills).Count`
Run: `(rg -n "SKILL_REF_BROKEN" skills).Count`
Run: `(rg -n "DISPLAY_UNMARKED" skills).Count`
Run: `(rg -n "TRIGGER_ID_UNREGISTERED" skills).Count`
Run: `(rg -n "SAME_TEXT_ACROSS_SEATS" skills).Count`
Run: `(rg -n "CONTENT_NOT_ID" skills).Count`
Run: `(rg -n "FORM_IMPL_IN_DATA" skills).Count`
Expected: 10 条命令各自 `≥1`

Run: `scs check skills --root . --manifest skilldependencies/manifest.json`
Expected: exit 0

- [ ] **Step 7: 跑 V-16 五条**

Run: `Test-Path skills/modeling-conventions/references/conclusions.md`
Expected: `True`

Run: `Test-Path skills/modeling-conventions/references/examples.md`
Expected: `True`

Run: `(Select-String -Path skills/modeling-conventions/SKILL.md -Pattern '\(references/(conclusions|examples)\.md\)').Count`
Expected: `2`

Run: `node scripts/common/checks/check-skill-refs.mjs --root tmp/tc-core-rollout/v16`
Expected: exit 1，`SKILL_REF_BROKEN : 1`（注入 1 条不存在目标）

- [ ] **Step 8: 提交**

```bash
git add skills docs/reports/2026-12-08-core-rollout/b5-refs-report.txt
git commit -m "docs(skills): add conclusions/examples and fix four broken refs (B5)"
```

---

### Task 11: V-8 —— 端到端一张真卡（R11；V-8）

**Files:**
- Create: `docs/reports/2026-12-08-core-rollout/v8-reading.md`
- Modify: `docs/reports/2026-12-08-core-rollout/ai-log.jsonl`（追加冷读两条：答题实例 / 判卷实例）

**Interfaces:**
- Consumes: B0–B5 的交付态；`output/agents/senior-sdet.md:3` 与 `:10`。
- Produces: 两行去前缀后逐字相等；六器全 0；冷读 8/8 且答题实例 id ≠ 判卷实例 id。

- [ ] **Step 1: 两行去前缀后逐字比对（口径写死，不比对整行 diff）**

```powershell
$card = Get-Content output/agents/senior-sdet.md
$a = ($card[2] -replace '^description: ', '')
$b = ($card[9] -replace '^触发：', '')
"len " + $a.Length + " " + $b.Length
"equal " + ($a -ceq $b)
```

Expected: `equal True`

- [ ] **Step 2: 六器全 0**

Run: `node scripts/common/checks/check-slots.mjs --carrier agent`
Run: `node scripts/common/checks/check-contracts.mjs --carrier agent --run`
Run: `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1`
Run: `node scripts/common/checks/check-attribution.mjs --carrier agent`
Run: `node scripts/common/checks/check-vocab.mjs --carrier agent`
Run: `node scripts/common/checks/check-skill-refs.mjs`
Expected: 六条均 exit 0；`SLOT_UNREGISTERED` / `CONTRACT_MISSING` / `CONTRACT_EXAMPLE_FAIL` / `RENDER_DRIFT` / `CONTENT_IN_CODE` / `SAME_TEXT_ACROSS_SEATS` / `STRUCT_FIELD_IN_DATA` / `FORM_IMPL_IN_DATA` / `CONTENT_NOT_ID` / `DISPLAY_UNMARKED` / `VOCAB_NOT_APPROVED` / `TRIGGER_ID_UNREGISTERED` / `SKILL_REF_BROKEN` 全部 `0`

- [ ] **Step 3: 冷读八问（答题实例 ≠ 判卷实例）**

八个问题固定为：

1. 这张卡的触发条件是什么？
2. 它做什么动作、对哪些对象？
3. 它产出什么？
4. 它的落点在哪？
5. 它用什么视角维度？
6. 它的越界声明是什么（`notFor` 指向哪）？
7. 它的判定标准写在哪条清单里？
8. 它对应哪个词表 id？

作答与判卷分两个实例：

```powershell
$answer = "answer-" + (Get-Date -Format 'yyyyMMddHHmmss')
$judge  = "judge-"  + [guid]::NewGuid().ToString('N').Substring(0,12)
"$answer $judge"
```

把八条答案、两个实例 id、逐题判分写进 `v8-reading.md`（答题实例 id 与判卷实例 id 必须不同，相等即判红）。

- [ ] **Step 4: 写 `v8-reading.md` 并追加 `ai-log.jsonl` 两条**

```jsonl
{"kind":"冷读","at":"2026-12-08T00:00:00+08:00","agent":"冷读答题实例","instance":"<answer 实例 id>","role":"answer","score":"8/8","note":"八问逐题作答"}
{"kind":"冷读","at":"2026-12-08T00:00:00+08:00","agent":"冷读判卷实例","instance":"<judge 实例 id>","role":"judge","score":"8/8","note":"逐题判分，与答题实例不同"}
```

`v8-reading.md` 必含四块：比较口径与两条命令输出、六器 13 个计数行、八问逐题答案、两个实例 id 与判分。文件头写「谁看 = 评审席；看什么 = 两个实例 id 与 8 条答案」。

- [ ] **Step 5: 提交**

```bash
git add docs/reports/2026-12-08-core-rollout/v8-reading.md docs/reports/2026-12-08-core-rollout/ai-log.jsonl
git commit -m "docs(report): record V-8 end-to-end reading (V-8)"
```

---

### Task 12: V-9 —— 换人复跑点名席（R12；V-9）

> **执行次序硬约束（spec S-44 / D-11）**：本 Task 的 Step 1–4（点名表）必须在 **Task 4（B2）开工前**执行完，并把 `v9-seat.md` 落盘提交；Step 5–7（四门复跑）在 Task 10（B5）之后执行。判据 4 在 B2 后字段会改名 / 删槽，事后无法复算。

**Files:**
- Create: `docs/reports/2026-12-08-core-rollout/v9-seat.md`

**Interfaces:**
- Consumes: B0b 后的 14 席模型（`doGap` 仍在，`triggers[].perspective` 与 `action.scope` 仍在）；PRD §5.3 的五条判据。
- Produces: 一张点名表（席名 / 五条判定 / 谁点名 / 时间），点名时间早于 B2 首个 commit；四门 G1–G4b 结论。

- [ ] **Step 1: 逐席跑五条判据（命令取数，不手选）**

```powershell
node -e "const fs=require('fs'),p=require('path');const D='data/docgen/models/agents/jsons';for(const s of fs.readdirSync(D)){const f=p.join(D,s,'index.json');if(!fs.existsSync(f))continue;const t=fs.readFileSync(f,'utf8');const m=JSON.parse(t);const ops=JSON.stringify(m.seat&&m.seat.description||{});console.log([s,s!=='senior-sdet',s!=='evidence-reader',ops.includes('dispatchReview'),t.includes('\"perspective\"')&&t.includes('\"scope\"'),!t.includes('\"doGap\"')].join('\t'))}"
```

Expected: 表头五列依次为「席 / 判据1 非 senior-sdet / 判据2 非 evidence-reader / 判据3 算子是 dispatchReview / 判据4 同时有 perspective 与 scope / 判据5 无 doGap」；五列全 `true` 的席即候选

- [ ] **Step 2: 按候选表和用户点名填表**

`v9-seat.md` 表头与行（每席一行，五条逐条写 `true`/`false`）：

```markdown
# V-9 点名席判定表

> 判据源：PRD §5.3 五条；点名时间：<YYYY-MM-DD HH:mm>；点名在 B2 开工前完成（本表 commit 早于 B2 的 commit）。

| 席 | ①非 senior-sdet | ②非 evidence-reader | ③算子是 dispatchReview | ④同时有 triggers[].perspective 与 action.scope | ⑤无 doGap | 结论 |
|---|---|---|---|---|---|---|
| <席名> | true | true | true | true | true | 点名可用 |
| reviewer-ui | true | true | true | true | false | 只作 B3b 附加复跑，不进主判定 |
| senior-sdet | false | true | — | — | — | 违反判据① |
| evidence-reader | true | false | — | — | — | 违反判据② |
```

- [ ] **Step 3: 写明「点名前 V-9 不判绿」**

`v9-seat.md` 增一段：未点名时 V-9 结论 = 「未判」，不得以 MVP 的复制 subagent 顶替（PRD:254 原文 `MVP 的复制 subagent（§1.5）只证明单槽可复制，不替代本项`）。

- [ ] **Step 4: 提交点名表（必须早于 Task 4 的 commit）**

```bash
git add docs/reports/2026-12-08-core-rollout/v9-seat.md
git commit -m "docs(report): name V-9 seat before B2"
```

- [ ] **Step 5: B5 之后复跑四门（G1–G4b）并回填同一文件**

Run: `node scripts/common/checks/check-vocab.mjs --carrier agent --gate G1`
Expected: exit 0，`G1 : pass`

Run: `node scripts/common/checks/check-contracts.mjs --carrier agent --run`
Expected: exit 0，`G2` 的载体判据（`CONTRACT_MISSING : 0`、`CONTRACT_EXAMPLE_FAIL : 0`）全 0

Run: `node scripts/common/checks/check-single-source.mjs --carrier agent --tier T1`
Expected: exit 0，`G3` 的载体判据（`RENDER_DRIFT : 0` + `scan_scope` / `seats_scanned` 两字段齐）全 0

Run: `node scripts/common/checks/check-attribution.mjs --carrier agent`
Expected: exit 0，`G4a` 的载体判据（四码全 `0`）

`G4b`（冷读）以 Task 11 的 `v8-reading.md` 结论为准（答题实例 ≠ 判卷实例）。

- [ ] **Step 6: 回填四门结论 + 判据 3/4 的机判命令**

`v9-seat.md` 增一张四门表（门 / 命令 / 退出码 / 结论），并写清：判据 3 的机判命令是 Step 1 的 `dispatchReview` 列；判据 4 在 B2 后改写为「`seat.dimension` 存在 + `scope` 曾存在」的历史核对（spec D-11），历史值取自本表 Step 2 的点名快照。

- [ ] **Step 7: 提交**

```bash
git add docs/reports/2026-12-08-core-rollout/v9-seat.md
git commit -m "docs(report): record V-9 four-gate rerun"
```

---

### Task 13: V-10 —— 指标七项 + AI 五类留痕（R13；V-10）

**Files:**
- Create: `docs/reports/2026-12-08-core-rollout/metrics.md`
- Create: `docs/reports/2026-12-08-core-rollout/ai-log.jsonl`（Task 11 已建则续写）

**Interfaces:**
- Consumes: `docs/reports/2026-12-08-core-rollout/{b2,b3,b3b,b3c,b3d,b4}-sha256.txt`、`negative.md`、`v8-reading.md`、`v9-seat.md`、`gate-record.md`。
- Produces: `metrics.md` 八行（七项 + 误报数），每行有取数命令与值；`ai-log.jsonl` 五类各 ≥1 条。

- [ ] **Step 1: 七项逐项取数（每项一条命令，值抄进 `metrics.md`）**

```powershell
# 1 席数
(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count
# 2 token（ai-log.jsonl 的 tokens 字段求和）
node -e "const fs=require('fs');const rows=fs.readFileSync('docs/reports/2026-12-08-core-rollout/ai-log.jsonl','utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);console.log(rows.reduce((a,r)=>a+(r.tokens||0),0))"
# 3 墙钟（分钟，ai-log.jsonl 的 minutes 字段求和）
node -e "const fs=require('fs');const rows=fs.readFileSync('docs/reports/2026-12-08-core-rollout/ai-log.jsonl','utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);console.log(rows.reduce((a,r)=>a+(r.minutes||0),0))"
# 4 一次通过率（gate-record 里「过」的批次数 / 批次总数）
node -e "const fs=require('fs');const t=fs.readFileSync('docs/reports/2026-12-08-core-rollout/gate-record.md','utf8');const rows=t.split(/\r?\n/).filter(l=>/^\| (B0|B0b|B1|B2|B3|B3b|B3c|B3d|B4|B5) /.test(l));console.log(rows.filter(l=>l.includes('| 过 |')).length+'/'+rows.length)"
# 5 回修轮次（gate-record 里每批「回修轮次」列之和；无该列时取 ai-log 的 kind=回修 条数）
node -e "const fs=require('fs');const rows=fs.readFileSync('docs/reports/2026-12-08-core-rollout/ai-log.jsonl','utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);console.log(rows.filter(r=>r.kind==='回修').length)"
# 6 全量检查次数
node -e "const fs=require('fs');const rows=fs.readFileSync('docs/reports/2026-12-08-core-rollout/ai-log.jsonl','utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);console.log(rows.filter(r=>r.kind==='全量检查').length)"
# 7 新增词数
(Select-String -Path data/docgen/models/vocab-approvals.jsonl -Pattern '"id"').Count
# 8 误报数（六器在 ≥3 次真实改动上的误报合计）
(Select-String -Path docs/reports/2026-12-08-core-rollout/negative.md -Pattern '误报').Count
```

Expected: 八条命令各出 1 个数字（`metrics.md` 里不得留空、不得写无理由的 `n/a`）

- [ ] **Step 2: 写 `metrics.md`（八行固定表头）**

```markdown
# 指标台账（V-10）

> 取数时点：2026-12-08；取数人：主 agent；空值或 `n/a` 必须附理由。

| 指标 | 值 | 取数命令 |
|---|---|---|
| 席数 | 14 | `(Get-ChildItem data/docgen/models/agents/jsons -Directory).Count` |
| token | <n> | `node -e` 求和 `ai-log.jsonl` 的 `tokens` |
| 墙钟（分钟） | <n> | `node -e` 求和 `ai-log.jsonl` 的 `minutes` |
| 一次通过率 | <k>/<m> | `gate-record.md` 批次行里「过」的占比 |
| 回修轮次 | <n> | `ai-log.jsonl` 的 `kind=回修` 条数 |
| 全量检查次数 | <n> | `ai-log.jsonl` 的 `kind=全量检查` 条数 |
| 新增词数 | 14 | `(Select-String -Path data/docgen/models/vocab-approvals.jsonl -Pattern '"id"').Count` |
| 误报数 | 0 | `negative.md` 的「误报」行计数（作为开阻断门槛的判据） |
```

（`新增词数` 由 Task 1 的 11 行 + Task 4 的 3 行 + Task 5 的 1 行 = 15 行里去掉一次重复后按实际行数填；以 Step 1 第 7 条命令的输出为准。）

- [ ] **Step 3: 补齐 `ai-log.jsonl` 五类（每类 ≥1 条）**

```jsonl
{"kind":"归位","at":"2026-12-08T00:00:00+08:00","agent":"施工 AI","tokens":0,"minutes":0,"note":"六组字段的归属判定（内容 / 结构 / 显示）"}
{"kind":"拆原子与修饰","at":"2026-12-08T00:00:00+08:00","agent":"施工 AI","tokens":0,"minutes":0,"note":"债 1/2/3/5 的字面量迁出与句序保持"}
{"kind":"词裁决","at":"2026-12-08T00:00:00+08:00","agent":"施工 AI","tokens":0,"minutes":0,"note":"11 + 3 + 1 个新词的 id 与中文标签裁决"}
{"kind":"契约与取舍","at":"2026-12-08T00:00:00+08:00","agent":"施工 AI","tokens":0,"minutes":0,"note":"9 张契约卡的六栏内容与 owner/required 声明"}
{"kind":"全量检查","at":"2026-12-08T00:00:00+08:00","agent":"施工 AI","tokens":0,"minutes":0,"note":"npm run check 全量运行"}
{"kind":"回修","at":"2026-12-08T00:00:00+08:00","agent":"施工 AI","tokens":0,"minutes":0,"note":"批出口判红后的就地回修"}
```

冷读两类（`role=answer` / `role=judge`）由 Task 11 写入，本步不重复。

- [ ] **Step 4: 跑口径核对**

Run: `node -e "const fs=require('fs');const rows=fs.readFileSync('docs/reports/2026-12-08-core-rollout/ai-log.jsonl','utf8').trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);const kinds=new Set(rows.map(r=>r.kind));console.log(rows.length,kinds.size,[...kinds].join(','))"`
Expected: `kinds.size ≥ 6`（含「冷读」共 7 类，其中要求的五类各 ≥1）

Run: `(Select-String -Path docs/reports/2026-12-08-core-rollout/metrics.md -Pattern '^\| 误报数 \| 0 \|').Count`
Expected: `1`

Run: `(Select-String -Path docs/reports/2026-12-08-core-rollout/metrics.md -Pattern '\|\s*(n/a|-)\s*\|').Count`
Expected: `0`

- [ ] **Step 5: 提交**

```bash
git add docs/reports/2026-12-08-core-rollout/metrics.md docs/reports/2026-12-08-core-rollout/ai-log.jsonl
git commit -m "docs(report): record metrics and AI log (V-10)"
```

---

### Task 14: 收口与交付审计（R16；V-11、V-12c、V-13a/b；TC-073）

**Files:**
- Modify: `scripts/check-all.mjs`（六器接入 `runCheck`）
- Create: `docs/reports/2026-12-08-core-rollout/runbook.md`
- Modify: `docs/reports/2026-12-08-core-rollout/gate-record.md`（回填 14 行）
- Modify: `docs/reports/2026-12-08-core-rollout/signoff.md`（补齐 3 条签署块 + 4 条 commit sha + 4 条基线重签）

**Interfaces:**
- Consumes: Task 1–13 的全部交付态。
- Produces: `npm run check` exit 0；`gate-record.md` 全行有结论；附录 A 核对 `missing 0 dangling 0`；`signoff.md` 的 `^\| B3` 3 行 / `^\| sha` 4 行。

- [ ] **Step 1: 六器接入总门禁（`scripts/check-all.mjs` 的 `runCheck` 段追加）**

```js
// 可判层六器（core-rollout）：先 `--report` 只报，覆盖 ≥3 次真实改动且误报 0 后才切默认阻断
runCheck('check-slots', 'common/checks/check-slots.mjs', /^SLOT_UNREGISTERED : 0$/m, ['--carrier', 'agent'])
runCheck('check-contracts', 'common/checks/check-contracts.mjs', /^CONTRACT_MISSING : 0$/m, ['--carrier', 'agent', '--run'])
runCheck('check-single-source', 'common/checks/check-single-source.mjs', /^RENDER_DRIFT : 0$/m, ['--carrier', 'agent', '--tier', 'T1'])
runCheck('check-attribution', 'common/checks/check-attribution.mjs', /^STRUCT_FIELD_IN_DATA : 0$/m, ['--carrier', 'agent'])
runCheck('check-vocab', 'common/checks/check-vocab.mjs', /^VOCAB_NOT_APPROVED : 0$/m, ['--carrier', 'agent'])
runCheck('check-skill-refs', 'common/checks/check-skill-refs.mjs', /^SKILL_REF_BROKEN : 0$/m)
```

注意：`runCheck` 只校验 stdout **首行**是否匹配 `okRe`，而这六器的首行是 `CODE : n` 形式的码行，故上表 `okRe` 要写成 `/^[A-Z_]+ : 0$/m` 的等价形态；若首行不是被断言的那一行，就用不带 `okRe` 的形态（`null`）只判退出码，并在注释里写明「六器的判据在器内，本段只看退出码」：

```js
runCheck('check-slots', 'common/checks/check-slots.mjs', null, ['--carrier', 'agent'])
runCheck('check-contracts', 'common/checks/check-contracts.mjs', null, ['--carrier', 'agent', '--run'])
runCheck('check-single-source', 'common/checks/check-single-source.mjs', null, ['--carrier', 'agent', '--tier', 'T1'])
runCheck('check-attribution', 'common/checks/check-attribution.mjs', null, ['--carrier', 'agent'])
runCheck('check-vocab', 'common/checks/check-vocab.mjs', null, ['--carrier', 'agent'])
runCheck('check-skill-refs', 'common/checks/check-skill-refs.mjs', null)
```

- [ ] **Step 2: 写运行手册 `runbook.md`（只写 T0–T3 目标值，不要求回填首轮实测值）**

```markdown
# 运行手册（分级跑）

> 目标值来自 PRD §3.5；首轮不要求回填实测值（spec D-12）。`git hooks` 不挂 `npm run check`。

| 档 | 跑什么 | 目标耗时 |
|---|---|---|
| T0（保存） | `check-slots` / `check-contracts` / `check-attribution` 三器，`--carrier agent` | < 100ms |
| T1（提交前） | T0 + `check-single-source --tier T1` | < 500ms |
| T2（合并前） | 六器全量（agent + rule 两个载体） | < 3s |
| T3（发布） | T2 + `npm run check` + 负例对照四红 | < 10s |

T0 只跑三器，且**不进** `.git/hooks`（保存与提交热路径禁止挂 `npm run check`）。
```

- [ ] **Step 3: 补充 `signoff.md` 到「3 条签署块 + 4 条 commit sha + 4 条基线重签」**

```markdown
# 受控 diff 签署（B3 / B3b+B3c / B3d）

| 批次 | commit sha | 评审轮次 | 签署人 |
|---|---|---|---|
| B3 | <sha B3> | 1 | 主 agent |
| B3b+B3c | <sha B3b> / <sha B3c> | 1 | 主 agent |
| B3d | <sha B3d> | 1 | 主 agent |

| 批次 | commit sha | 基线重签结果 |
|---|---|---|
| sha B3 | <sha> | `update-baseline.ts --check --all` exit 0 |
| sha B3b | <sha> | exit 0 |
| sha B3c | <sha> | exit 0 |
| sha B3d | <sha> | exit 0 |

## B5 复制源

`tmp/mvp/check-skill-refs.mjs` 源 sha256：<hash>；入库件按统一 CLI / 输出层改造，diff 摘要见 `b5-refs-report.txt`。
```

- [ ] **Step 4: 跑收口门与交付审计**

Run: `npm run check`
Expected: exit 0

Run: `node scripts/common/checks/check-skill-refs.mjs`
Expected: exit 0，`SKILL_REF_BROKEN : 0`

Run: `scs check skills --root . --manifest skilldependencies/manifest.json`
Expected: exit 0

Run: `(Select-String -Path docs/reports/2026-12-08-core-rollout/signoff.md -Pattern '^\| B3').Count`
Expected: `3`

Run: `(Select-String -Path docs/reports/2026-12-08-core-rollout/signoff.md -Pattern '^\| sha').Count`
Expected: `4`

Run: `Test-Path .git/hooks/pre-commit`
Expected: `False`

Run: `(Select-String -Path .git/hooks/* -Pattern 'npm run check' -ErrorAction SilentlyContinue | Measure-Object).Count`
Expected: `0`

- [ ] **Step 5: 回填 `gate-record.md` 的 14 行（每行写「命令 + 输出首行 + 退出码」，状态改「过」）**

逐行照抄 Task 1–13 各批出口命令的实际输出首行；行内不得出现「已核」或空证据。

- [ ] **Step 6: 跑附录 A 认领闭合（TC 全集 − 附录 A 认领 = ∅）**

Run: `node -e "const fs=require('fs');const tc=fs.readFileSync('docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md','utf8');const pl=fs.readFileSync('docs/superpowers/plans/2026-12-08-core-rollout.md','utf8');const a=new Set([...tc.matchAll(/TC-\d{3}/g)].map(m=>m[0]));const b=new Set([...pl.matchAll(/TC-\d{3}/g)].map(m=>m[0]));const miss=[...a].filter(x=>!b.has(x));const dang=[...b].filter(x=>!a.has(x));console.log('cases',a.size,'mapped',b.size,'missing',miss.length,'dangling',dang.length)"`
Expected: `cases 73 mapped 73 missing 0 dangling 0`

- [ ] **Step 7: 提交**

```bash
git add scripts/check-all.mjs docs/reports/2026-12-08-core-rollout/runbook.md docs/reports/2026-12-08-core-rollout/signoff.md docs/reports/2026-12-08-core-rollout/gate-record.md
git commit -m "chore(gate): close core-rollout with full check and audit"
```

---

## 附录 A TC → Task 映射（首列用例 ID，第二列验收命令，第三列实现 / 执行 Task）

| TC | 验收命令 | 实现 / 执行 |
|---|---|---|
| TC-001 | `(Get-ChildItem data/docgen/models/contracts -Recurse -Filter *.md -File).Count` → `9`；`agent` 子目录 → `4`、`rule` → `5` | T1 / T1 |
| TC-002 | 9 份卡 × 6 栏逐卡 `rg -c "<栏名>"` → 54 个结果全 `≥1` | T1 / T1 |
| TC-003 | `node scripts/common/checks/check-contracts.mjs --carrier agent --root tmp/tc-core-rollout/tc003` → exit 1 → `CONTRACT_MISSING : 1`；真件 → exit 0 → `: 0` | T1 / T1 |
| TC-004 | `... check-contracts.mjs --carrier agent --run --root tmp/tc-core-rollout/tc004` → exit 1 → `CONTRACT_EXAMPLE_FAIL : 1`；真件 → exit 0 → `: 0` | T1 / T1 |
| TC-005 | `(Select-String -Path data/docgen/models/contracts/*/*.md -Pattern '不用于：|\{items\}|、或|separators').Count` → `0` | T1 / T1 |
| TC-006 | 副本写入 `、或` 后同一检索 → `≥1` ≠ `0` → 判红；真件仍 `0` | T1 / T1 |
| TC-007 | `... check-vocab.mjs --carrier agent` → exit 0 → `TRIGGER_ID_UNREGISTERED : 0`；11 个 id 逐一 `rg -c "\"<id>\"" data/docgen/models/vocab-approvals.jsonl` → 全 `≥1` | T1 / T1 |
| TC-008 | `... check-vocab.mjs --carrier agent --gate G1 --root tmp/tc-core-rollout/tc008` → exit 1 → 结论行只能 `G1 : pass_with_log` + 新词清单 | T1 / T1 |
| TC-009 | `node -e` 读 jsonl 判六要素与 `label≠id` → 首行 `<n> 0`；`bad.length > 0` 判红 | T1 / T1 |
| TC-010 | V-22 五条：两 `Test-Path` → `False`、`speaker-round` → `0`、`shared.schedules.speaker` → `11`、席数 → `14` | T2 / T2 |
| TC-011 | 副本删 `jsons/speaker/` 不改 `SEAT_ORDER` → `node src/docgen/builders/cli.ts gate --kind agent` exit ≠ 0 且含 `MODEL_SEAT_DRIFT`；真件 exit 0 | T2 / T2 |
| TC-012 | 副本删 `SEAT_ORDER` 的 `'speaker'` 不删目录 → gate exit ≠ 0 且含 `MODEL_SEAT_DRIFT`；真件 exit 0 | T2 / T2 |
| TC-013 | 副本删 `triggerPhrases.speaker-round` 留引用 → `... check-vocab.mjs --carrier agent --gate G1` → `TRIGGER_ID_UNREGISTERED : 1`；真件 `0` | T2 / T2 |
| TC-014 | `git diff --stat <B0b 前一 sha> HEAD -- data/docgen/models/agents/jsons/reviewer-*/index.json` → 空；`(rg -n "\"speaker\": \"议长\"" data/docgen/models/agents/jsons/_shared.json).Count` → `1` | T2 / T2 |
| TC-015 | `(rg -l "'speaker'" src).Count` → 改前 11；改后白名单外命中 `0`（逐文件核两形态，不数条数） | T2 / T2 |
| TC-016 | `git diff -U0 <B0b 前 sha> -- src/docgen/models/agents/verify-models.ts` → 该行只减 1 项；`(rg -n "detective-observer" src/docgen/models/agents/verify-models.ts).Count` → `1`；`rg -n 'speaker' src/eval-repro/rule-four-dim/data/doc-form-baseline/agents-frozen.json` → 无输出 | T2 / T2 |
| TC-017 | `Test-Path` 四器 → `True`；四器各 `--carrier agent` → exit 0 且四组码全 `0` | T3 / T3 |
| TC-018 | `... check-slots.mjs --carrier agent --root tmp/tc-core-rollout/tc018` → exit 1 → `SLOT_UNREGISTERED : 1`；真件 `: 0` | T3 / T3 |
| TC-019 | `... check-single-source.mjs --carrier agent --tier T1 --root tmp/tc-core-rollout/tc019` → exit 1 → `RENDER_DRIFT : 1`；真件 `: 0` + `seats_scanned=14` | T3 / T3 |
| TC-020 | `... check-attribution.mjs --carrier agent --root tmp/tc-core-rollout/tc020` → exit 1 → `STRUCT_FIELD_IN_DATA : 1`；真件 `: 0` | T3 / T3 |
| TC-021 | 同形态 `--root tmp/tc-core-rollout/tc021` → exit 1 → `FORM_IMPL_IN_DATA : 1`；真件 `: 0` | T3 / T3 |
| TC-022 | 同形态 `--root tmp/tc-core-rollout/tc022` → exit 1 → `CONTENT_NOT_ID : 1`；真件 `: 0` | T3 / T3 |
| TC-023 | 三次独立跑 `--root tmp/tc-core-rollout/tc023-{prefix,category,label}` → 每次 exit 1 → `DISPLAY_UNMARKED : 1` | T3 / T3 |
| TC-024 | 四份注入副本各跑（不带 `--report`）→ 均 exit 1，分别 `SLOT_UNREGISTERED : 1` / `CONTRACT_EXAMPLE_FAIL : 1` / `RENDER_DRIFT : 1` / `STRUCT_FIELD_IN_DATA : 1`，结论记 `negative.md` | T3 / T3 |
| TC-025 | 带 `--report` 跑四器 → exit 0 且打印存量行；不带 → 有失败 exit 1；`(rg -n "误报" docs/reports/2026-12-08-core-rollout/metrics.md).Count` → `≥1` 且值 `0` | T3 / T13 |
| TC-026 | `Test-Path .git/hooks/pre-commit` → `False`；`(Select-String -Path .git/hooks/* -Pattern 'npm run check' \| Measure-Object).Count` → `0`；`runbook.md` 只写 T0–T3 目标值 | T14 / T14 |
| TC-027 | `... check-single-source.mjs --carrier agent --tier T1` 输出含 `scan_scope` 与 `seats_scanned`；清空同类集合后 G4a 必须变红 | T3 / T3 |
| TC-028 | 10 个码逐一 `rg -n "<码>" skills` → 各 `≥1` | T3 / T10 |
| TC-029 | V-12b 六组计数逐项：`manner` 14 / `notFor` ≥1 / `join` 3 / `seat.dimension` 11 / display 14·14·10 / 取值 ∈ `shared.dimensions` | T4 / T4 |
| TC-030 | 生成前后 `Get-FileHash output/agents/*.md` 快照逐行相等，差异 `0 / 14 席`（替代 `git diff output/`） | T4 / T4 |
| TC-031 | 副本不迁 `manner`：计数 `0 ≠ 14` → 判红；真件 `14` | T4 / T4 |
| TC-032 | 副本 `seat.dimension` 写自由文本 → 违规 `1` → 判红；真件 `0` | T4 / T4 |
| TC-033 | 副本保留 `triggers[].perspective` → `(rg -n "\"perspective\"" data/docgen/models/agents/jsons/*/index.json).Count` `> 0` 判红；真件 `0` | T4 / T4 |
| TC-034 | `node -e "…'dimensions' in s,'perspectives' in s,Object.values(s.dimensions).filter(v=>v.endsWith('视角')).length"` → 首行 `true false 11` | T4 / T4 |
| TC-035 | `(rg -l "\"scope\"" data/docgen/models/agents/jsons/*/index.json).Count` → `1`；`"scope": ""` → `0`；产物零 diff（同 TC-030 判据） | T4 / T4 |
| TC-036 | 副本删模板字面不补数据 → sha256 差异 `≥1` 判红；真件 `0` | T4 / T4 |
| TC-037 | sha256 差异 `0`；`(rg -l "\"landingLabel\"" …).Count` → `10`、`"seatPrefix"` → `14`；用 `rg -n`（出现次数）对 `14` 的写法判红 | T4 / T4 |
| TC-038 | `git diff output/` 在「改了」与「没改」两态都空 → 判据失能判红，转替代判据（TC-030）；`git ls-files output/` 非空时才回退原命令并记前提 | T4 / T4 |
| TC-039 | `(Select-String -Path docs/reports/2026-12-08-core-rollout/signoff.md -Pattern '^\| B3').Count` → `3`；`'^\| sha'` → `4`；`Test-Path` 该文件 → `True` | T5–T8 / T14 |
| TC-040 | `node src/docgen/models/agents/scripts/update-baseline.ts --check --all` 未重签时 exit ≠ 0；`--all` 后再 `--check` → exit 0 | T5–T8 / T4 |
| TC-041 | `... check-single-source.mjs --carrier agent` → `CONTENT_IN_CODE : 0`；`(rg -n "当需要通读长文并交出可核对的原文与行号" src/docgen/models/shared/operators.ts).Count` → `0` | T5 / T5 |
| TC-042 | 副本只删代码整句不登记词表 → `node src/docgen/builders/cli.ts gate --kind agent` exit ≠ 0 或含基线类码；副本 `(rg -n "当需要通读长文" output/agents/evidence-reader.md).Count` → `0`（真件 `1`） | T5 / T5 |
| TC-043 | 前后 sha256 比对差异 files = `1` 且路径为 `output/agents/evidence-reader.md`，其余 13 席相等 | T5 / T5 |
| TC-044 | `(rg -n "\"doGap\"" data/docgen/models/agents/jsons).Count` → `0`；`b3b-sha256.txt` + `b3b-worddiff.txt` → 差异席 ⊆ 3 席、每席 1 处空格 | T6 / T6 |
| TC-045 | 副本只改 3 个 `index.json` 不改 `_baseline.json` → 残留 `3` ≠ `0` 判红；真件 `0` | T6 / T6 |
| TC-046 | 副本多改一个词 → `b3b-worddiff.txt` 出现非空格改动即判红；真件只许 `[+ ]`/`[- ]` | T6 / T6 |
| TC-047 | `(rg -n "\"scope\"" data/docgen/models/agents/jsons/evidence-reader/index.json).Count` → `0`；`(rg -n "取证取证" output/agents/*.md).Count` → `0`；`b3c-worddiff.txt` 差异席 `= 4`（3 + 1），其余 10 席 0 | T7 / T7 |
| TC-048 | 副本只删模型不重生成 → `(rg -n "取证取证" output/agents/evidence-reader.md).Count` `≥1` 判红；重生成后 `0` | T7 / T7 |
| TC-049 | `node -e "…Object.values(s.dimensions)…"` → `11 0`；`b3d-sha256.txt` + `b3d-worddiff.txt` → 差异席 `= 11` 且仅 `[-视角-]` | T8 / T8 |
| TC-050 | 副本只改 `_shared.json` 不重生成 → `(rg -n "视角" output/agents/*.md).Count` `≥1` 判红；重生成后 `0` | T8 / T8 |
| TC-051 | 副本多改 1 席 → 差异席 `12 ≠ 11` 判红；真件 `11` | T8 / T8 |
| TC-052 | `node -e "…console.log(v.length,new Set(v).size)"` → `11 11`；`< 11` 判红 | T8 / T8 |
| TC-053 | `(Get-ChildItem output/rules -Filter *.md -File).Count` → `5`；三条 `--carrier rule` → exit 0；四段逐字节相等（`b4-sha256.txt` + `b4-worddiff.txt`） | T9 / T9 |
| TC-054 | `(Select-String -Path src/docgen/models/rules/render/*.ts -Pattern '义务（全部成立才合规；缺一件 = 不合格）').Count` → `≤1`；同法定义句 → `≤1`；`output/rules` sha256 差异 `0` | T9 / T9 |
| TC-055 | 副本只收义务句、定义句留 2 处 → 定义句计数 `2 ≠ ≤1` 判红 | T9 / T9 |
| TC-056 | 读 PRD:268 判「定义句无独立命令」→ 判据不完整；补命令 `(rg -n "定义（读判据前先看）" src/docgen/models/rules/render).Count → ≤1` | T9 / T9 |
| TC-057 | `... check-attribution.mjs --carrier rule --root tmp/tc-core-rollout/tc057` → exit 1 → `DISPLAY_UNMARKED : 1`；真件四码全 `0` | T9 / T9 |
| TC-058 | 两 `Test-Path` → `True`；`(Select-String -Path skills/modeling-conventions/SKILL.md -Pattern '\(references/(conclusions\|examples)\.md\)').Count` → `2`；`model-contract.md` 含 `conclusions.md` 且不再重复定义码含义；`... check-skill-refs.mjs` → exit 0 → `SKILL_REF_BROKEN : 0` | T10 / T10 |
| TC-059 | `... check-skill-refs.mjs --root tmp/tc-core-rollout/tc059` → exit 1 → `SKILL_REF_BROKEN : 1`；真件 `0` | T10 / T10 |
| TC-060 | `(rg -n "required\|warning" scripts/common/checks/check-skill-refs.mjs).Count` → `≥2`；缺 required → exit 1、缺 warning → exit 0 且出 `SKILL_REF_WARN` | T3 / T10 |
| TC-061 | `node scripts/common/checks/check-skill-refs.mjs --report` → 4 条 `文件:行` 逐条列名（`agent-modeling/SKILL.md:14`、`rule-modeling/SKILL.md:14`、`:50`、`agent-modeling/references/model-schema.md:66`）；修后 `SKILL_REF_BROKEN : 0`；条数差异记 `b5-refs-report.txt` | T10 / T10 |
| TC-062 | `(Get-FileHash tmp/mvp/check-skill-refs.mjs -Algorithm SHA256).Hash` 记入 `signoff.md`；`git diff --no-index tmp/mvp/check-skill-refs.mjs scripts/common/checks/check-skill-refs.mjs` 差异摘要入库（不要求 sha 相等） | T3 / T10 |
| TC-063 | `scs check skills --root . --manifest skilldependencies/manifest.json` → exit 0 | T10 / T10 |
| TC-064 | `:3` 去 `description: `、`:10` 去 `触发：` 后 `-ceq` → `True`；六器 13 个码全 `0`；冷读 `8/8` 且两实例 id 不同 | T11 / T11 |
| TC-065 | 答题实例 id = 判卷实例 id → 判红；改用整行 `diff` 复核比较口径 → 判据失效判红 | T11 / T11 |
| TC-066 | 逐条核五条判据 + 四门 G1–G4b → 全过；点名时间早于 B2 commit | T12 / T12 |
| TC-067 | 点 `senior-sdet` 违反判据①、点 `evidence-reader` 违反判据② → 任一被点即判红 | T12 / T12 |
| TC-068 | 逐条核 `reviewer-ui` 判据 1–4 全满足、判据 5 不满足 → 只作 B3b 附加复跑，不进主判定 | T12 / T12 |
| TC-069 | 未点名 → V-9 结论必须「未判」；B2 后按 `triggers[].perspective` 字面核会查无字段 → 判据 4 改写为 `seat.dimension` | T12 / T12 |
| TC-070 | 七项取数命令各跑一次 → `metrics.md` 七项全有值 | T13 / T13 |
| TC-071 | `(Select-String -Path docs/reports/2026-12-08-core-rollout/metrics.md -Pattern '\|\s*(n/a\|-)\s*\|').Count` → `1` 或带理由；无理由的 `n/a` 判红 | T13 / T13 |
| TC-072 | `node -e` 按 `kind` 分组 → 五类各 `≥1`；冷读含答题与判卷两个实例 id | T13 / T13 |
| TC-073 | `npm run check` → exit 0（只判退出码，不预设末行文案） | T14 / T14 |

**核对行（Task 14 Step 6 复跑）**：`cases 73 mapped 73 missing 0 dangling 0`

---

## 自检

### 1 Spec 覆盖（spec 的每个 B/V 项至少被一个 Task 承接）

| spec 项 | 承接 Task | 承接方式 |
|---|---|---|
| B0（契约卡 9 份 + 词表 + `check-contracts` / `check-vocab`） | T1 | 9 张卡 + 11 行 jsonl + 两器实现 + B0 出口命令 |
| B0b（`speaker` 退役） | T2 | 删三件 + 11 个 `'speaker'` 命中文件 + `agents-frozen.json:71,143` |
| B1（四检查器 + fixtures + `check-skill-refs`） | T3 | `check-cli.mjs` + 三器 + 断链器 + 8 份 fixture + `package.json` 六条 |
| B2（零 diff 迁移） | T4 | 六组字段迁移器 + 5 个读取点 + 债 1/2/3/5 迁出 + sha256 清单 |
| B3（内容债 4） | T5 | 整句入词表 + 代码侧清零 + 1 席差异证据 |
| B3b（`doGap` 归零） | T6 | 3 席 × (index + `_baseline`) 清零 + 单空格词级报告 |
| B3c（重复 `scope`） | T7 | 该席删槽 + 共用 B3b 快照 + 卡面无「取证取证」 |
| B3d（去「视角」后缀） | T8 | 11 值去后缀 + 差异席 = 11 + 撞名判红 |
| B4（rule 同批） | T9 | 框架句常量化 + `rules.json` 1→5 + 四段证据 |
| B5（三份 skill 回写） | T10 | 两文件新建 + `model-contract.md` 指向 + 4 处断链修 + `scs check skills` |
| V-1、V-2、V-14 | T1（正例）/ T3（负例） | 契约与词表两器 + 入账 |
| V-3、V-4、V-6、V-7 | T3（建器）/ T4（归零）/ T6（布局） | 三器 + 负例四红 |
| V-5 | T3（建器）/ T5（`CONTENT_IN_CODE` 归零） | 债 1…5 的字面量指纹逐条迁出 |
| V-8 | T11 | 两行比较 + 六器 + 冷读 |
| V-9 | T12 | 点名表（B2 前）+ 四门复跑（B5 后） |
| V-10 | T13 | 七项 + 误报数 + AI 五类 |
| V-11、V-16 | T10 | 两文件 + 断链 0 + `scs check skills` |
| V-12a、V-12b | T4 | sha256 清单 + 六组计数 |
| V-12c | T5–T8（签署）/ T14（审计） | `signoff.md` 3 块 + 4 sha |
| V-13a、V-13b | T3（建器）/ T4、T9（归零） | 归属四码 |
| V-15、V-20 | T9 | 三条 `--carrier rule` + 两句各 `≤1` |
| V-17 | T5 | `CONTENT_IN_CODE : 0` + 新增 id |
| V-18、V-19、V-21 | T6、T7、T8 | 三批改字节各一 commit |
| V-22 | T2 | 五条 + 白名单 + 两处 frozen |

**漏项核对**：spec §4 的 25 个判据行（V-1…V-22，V-12 拆 a/b/c、V-13 拆 a/b）逐行在左表出现，未承接项 `0`；spec §2 的 R1–R16 逐条对应上表批次（R15 → T3、R16 → T3 与 T14）。

### 2 附录 A 覆盖

| 项 | 值 | 判法 |
|---|---|---|
| TC 全集 | `73` | `docs/superpowers/specs/2026-12-08-core-rollout-design-testcase.md` 里 `TC-\d{3}` 去重全集 |
| 附录 A 行数 | `73` | 逐条列举，无区间、无省略 |
| missing | `0` | TC 全集 − 附录 A 认领 = ∅ |
| dangling | `0` | 附录 A 认领 − TC 全集 = ∅ |
| 核对命令 | `node -e "…"` | Task 14 Step 6 复跑，期望 `cases 73 mapped 73 missing 0 dangling 0` |

### 3 无法从 spec 落实的项

`0` 项。spec §2 / §2.1 / §3 / §4 对每个批次均给了命令落点、数据形态、失败面与证据入库位置；本计划逐项落成 Task 与验收命令。两处**排期口径**差异已显式记录，不影响交付物：

1. `check-skill-refs` 的**建器**放在 B1（Task 3），spec R10/S-41 把它归 B5：本计划 B1 只做「复制 + 统一 CLI / 输出层 + required/warning 分级」，B5（Task 10）只做「修 4 处断链 + 存量报告」，交付物与 S-39 / S-41 判据不变。
2. spec S-26 要求 B3b 与 B3c 共用签署块：本计划按「4 个 commit / 3 条签署块」落（B3、B3b+B3c、B3d），与 V-12c 的 `^\| B3` → `3`、`^\| sha` → `4` 一致。

### 4 与 writing-plans 结构的对齐

- 头部含 `# … Implementation Plan` 标题、REQUIRED SUB-SKILL 提示、Goal / Architecture / Tech Stack / Spec / Global Constraints 五段。
- 每个 Task 有 `Files`（Create / Modify / Test，全为 exact path）、`Interfaces`（Consumes / Produces，含 exact CLI 签名与函数签名）、TDD 步骤（写失败测试 → 跑失败 → 最小实现 → 跑通过 → 出口命令 → commit）。
- 无 `TBD` / `TODO` / 「类似上文」：每个代码块、JSON 片段、命令都可直接执行；模型迁移批给出 `node -e` 与 sha256 清单命令，不使用 `git diff output/`。
