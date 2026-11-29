# scripts/ 按归属重组（skill 级 > common 级）Implementation Plan

> **历史指针（2026-11-29）**：本文是当时的记录，正文一字未改。文内 `check-quotes.ts`、`scripts/common/tools/search.mjs` 已在 2026-11-29 的清理中删除，按这些路径找不到属预期；现役路径以仓库当前状态为准。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `scripts/` 的一级分类从「技术形态」改为「归属」——skill 级优先、跨 skill 或仓库级才进 common；同步全部活引用，并加一道布局守卫防回潮。

**Architecture:** 先落 `repo-root.mjs` 消除层级耦合，再按三批 `git mv` 搬迁（common + dev-workflow + agent-modeling → rule-eval → docs-placement + 守卫），每批用现有测试与 `npm run check` 收口；批 2 单独处理 rule-eval 的生成器指纹与 G0.5 重签；批 3 接入守卫并清空旧目录。

**Tech Stack:** Node 22（原生 ESM、`node --test`、零外部依赖）、PowerShell 5.1、git。

**Spec:** `docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design.md`
**Testcase:** `docs/superpowers/specs/2026-11-27-scripts-ownership-regroup-design-testcase.md`
**Mapping:** `docs/prd/20261127114835-scripts-ownership-regroup/mapping.md`

## Global Constraints

- Node >= 22；零外部依赖；不改 `package.json` 的 `engines`。
- 只改路径、目录与引用；不改脚本判据、CLI 参数、输出格式、退出码、数据口径。
- 不迁 `.session/`；不改 `docs/**` 历史记录；不动 `bak_skill/`。
- 只允许 `git mv` 搬迁，不用「复制 + 删除」；测试随实现同目录移动。
- 每批结束必须 `npm run check` exit 0、末行 `check 全部通过`；否则不进入下一批。
- 仓库根一律用 `scripts/common/lib/repo-root.mjs` 的 `REPO`；除该文件外不得用 `'..', '..'` 推根。
- 守卫在批 3 接入；前两批旧目录未清，不得提前接入导致恒红。
- 指纹变化按 `skills/rule-eval/SKILL.md:60,95` 的 G0.5 流程处理并留痕；不静默覆盖。
- PowerShell 5 不支持 `&&`；命令用 `;` 串联，失败用 `if ($LASTEXITCODE -ne 0) { exit 1 }` 早停。

---

## File Structure

目标结构（与 spec §4 一致）：

```text
scripts/
  check-all.mjs
  common/
    lib/{scan,json,cli,intake,md-table,repo-root}.mjs
    checks/{skill-dir,check-skill-dir-single-source,check-model-prose,check-skill-criteria,check-markdown-generation,test-skip-allowlist,check-scripts-layout}.mjs
    doc/md-table.mjs
    tools/search.mjs
  dev-workflow/checks/{check-plan,check-gate-record,check-current-plans,scope-sweep}.mjs
  agent-modeling/checks/{check-command-layer,check-before-after}.mjs
  rule-eval/
    eval/  # 26 个入口 + 测试
    lib/   # 27 个私有库 + 测试
    checks/{check-exec-submissions,check-machine-paths,rule-questions-gate}.mjs
  docs-placement/doc/{doc-name,doc-rename,doc-migrate-stamps}.mjs
```

职责边界：

- `common/lib`：被多处 import 的库；`common/checks`：跨 skill / 仓库级门禁；`common/doc`：通用文档 CLI；`common/tools`：零散工具。
- `dev-workflow/checks`：计划门 / 签字账 / 回扫；`agent-modeling/checks`：agent 卡面；`rule-eval/{eval,lib,checks}`：评测入口 / 私有库 / 门禁；`docs-placement/doc`：文档命名 / 搬动 / 补戳。

---

## Task 0: 基线快照

**Files:** 无改动。

**Interfaces:**
- Consumes: 当前工作区。
- Produces: 迁移前基线（测试数、门禁输出），供回滚对比。

- [ ] **Step 1: 确认工作区干净**

Run: `git status --porcelain`
Expected: 空输出。若不为空，先停下，向用户确认哪些改动可保留。

- [ ] **Step 2: 记录基线**

Run: `npm run check > tmp/baseline-check.out 2>&1; $LASTEXITCODE`
Expected: `0`；`tmp/baseline-check.out` 含 `# fail 0` 与 `check 全部通过`；把 `# tests N` 原样抄到 `tmp/baseline-tests.txt`，后续对比用，不硬编码具体条数。

- [ ] **Step 3: 记录门禁基线**

Run: `node scripts/checks/check-gate-record.mjs; node scripts/checks/check-current-plans.mjs; node scripts/checks/check-model-prose.mjs`
Expected: 三条均 exit 0；把首行原样抄到 `tmp/baseline-gates.txt`（形如 `tasks N rows R bad 0` / `current-plans: ... => ok` / `check-model-prose ok：N 个模型`）；不硬编码 rows / 模型数。

---

## Task 1: 新增 `repo-root.mjs`

**Files:**
- Create: `scripts/common/lib/repo-root.mjs`
- Test: `scripts/common/lib/repo-root.test.mjs`

**Interfaces:**
- Consumes: 无。
- Produces: `findRepoRoot(startUrl = import.meta.url): string`、`REPO: string`；后续所有脚本 / 测试用它求仓库根。

- [ ] **Step 1: 写失败测试**

Create `scripts/common/lib/repo-root.test.mjs`：

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { findRepoRoot } from './repo-root.mjs'

const mk = () => mkdtempSync(join(tmpdir(), 'repo-root-'))
const urlOf = (p) => pathToFileURL(p).href

test('findRepoRoot：任意深度都返回含 package.json 的目录', () => {
  const root = mk()
  try {
    writeFileSync(join(root, 'package.json'), '{}')
    const deep = join(root, 'scripts', 'common', 'lib')
    mkdirSync(deep, { recursive: true })
    const file = join(deep, 'x.mjs')
    writeFileSync(file, '')
    assert.equal(findRepoRoot(urlOf(file)), root)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('findRepoRoot：向上找不到 package.json → 抛错', () => {
  const root = mk()
  try {
    const file = join(root, 'a', 'b.mjs')
    mkdirSync(join(root, 'a'), { recursive: true })
    writeFileSync(file, '')
    assert.throws(() => findRepoRoot(urlOf(file)), /找不到仓库根/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('findRepoRoot：最近祖先优先，不跳到外层仓根', () => {
  const outer = mk()
  try {
    writeFileSync(join(outer, 'package.json'), '{}')
    const inner = join(outer, 'inner')
    mkdirSync(inner, { recursive: true })
    writeFileSync(join(inner, 'package.json'), '{}')
    const file = join(inner, 'x.mjs')
    writeFileSync(file, '')
    assert.equal(findRepoRoot(urlOf(file)), inner)
  } finally { rmSync(outer, { recursive: true, force: true }) }
})
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `node --test scripts/common/lib/repo-root.test.mjs`
Expected: FAIL，`Cannot find module .../repo-root.mjs` 或 `findRepoRoot is not a function`。

- [ ] **Step 3: 写最小实现**

Create `scripts/common/lib/repo-root.mjs`：

```js
// repo-root.mjs —— 仓库根定位单源（spec §6.1）
// 规则：从 startUrl 所在目录向上找第一个含 package.json 的目录；找不到抛错。
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export function findRepoRoot(startUrl = import.meta.url) {
  let dir = dirname(fileURLToPath(startUrl))
  for (;;) {
    if (existsSync(join(dir, 'package.json'))) return dir
    const parent = resolve(dir, '..')
    if (parent === dir) throw new Error(`找不到仓库根：从 ${dirname(fileURLToPath(startUrl))} 向上未发现 package.json`)
    dir = parent
  }
}

export const REPO = findRepoRoot()
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `node --test scripts/common/lib/repo-root.test.mjs`
Expected: `# fail 0`。

- [ ] **Step 5: 提交**

```powershell
git add scripts/common/lib/repo-root.mjs scripts/common/lib/repo-root.test.mjs
git commit -m "feat(scripts): add repo-root single source"
```

---

## Task 2: 迁移工具（临时脚本 + 全量移动清单 + 根推导改造）

**Files:**
- Create: `tmp/apply-moves.mjs`（临时，不提交）
- Create: `tmp/migrate-imports.mjs`（临时，不提交）
- Create: `tmp/refactor-root.mjs`（临时，不提交）
- Create: `tmp/check-moves.mjs`（临时，不提交）
- Create: `tmp/moves.json`（临时，不提交；内容见 Appendix A）

**Interfaces:**
- Consumes: `tmp/moves.json` 的 `[{ from, to }]`。
- Produces: `node tmp/apply-moves.mjs <目标前缀>` 按前缀搬文件；`node tmp/migrate-imports.mjs` 重写相对 import；`node tmp/refactor-root.mjs <文件...>` 把根推导改为 `repo-root`；`node tmp/check-moves.mjs` 做磁盘 ↔ 清单双向对账。

- [ ] **Step 1: 写 `tmp/apply-moves.mjs`**

```js
import { readFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const moves = JSON.parse(readFileSync('tmp/moves.json', 'utf8'))
const prefix = process.argv[2]
if (!prefix) {
  console.error('用法：node tmp/apply-moves.mjs <新路径前缀>')
  process.exit(2)
}
for (const m of moves.filter((x) => x.to.startsWith(prefix))) {
  mkdirSync(dirname(resolve(m.to)), { recursive: true })
  execFileSync('git', ['mv', m.from, m.to], { stdio: 'inherit' })
}
```

- [ ] **Step 2: 写 `tmp/migrate-imports.mjs`**

```js
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'

const moves = JSON.parse(readFileSync('tmp/moves.json', 'utf8'))
const newOf = new Map(moves.map((m) => [resolve(m.from), resolve(m.to)]))
const oldOf = new Map(moves.map((m) => [resolve(m.to), resolve(m.from)]))

const walk = (dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.name.endsWith('.mjs')) out.push(p)
  }
  return out
}

const rewrite = (text, currentAbs, baseOldAbs) => {
  const fix = (spec) => {
    if (!spec.startsWith('.')) return spec
    const targetOld = resolve(dirname(baseOldAbs), spec)
    const targetNew = newOf.get(targetOld) ?? targetOld
    let rel = relative(dirname(currentAbs), targetNew).replace(/\\/g, '/')
    if (!rel.startsWith('.')) rel = './' + rel
    return rel
  }
  return text
    .replace(/(from\s+['"])(\.[^'"]+\.mjs)(['"])/g, (_, a, spec, b) => a + fix(spec) + b)
    .replace(/(import\s+['"])(\.[^'"]+\.mjs)(['"])/g, (_, a, spec, b) => a + fix(spec) + b)
}

for (const file of walk('scripts')) {
  const currentAbs = resolve(file)
  const baseOldAbs = oldOf.get(currentAbs) ?? currentAbs
  const before = readFileSync(currentAbs, 'utf8')
  const after = rewrite(before, currentAbs, baseOldAbs)
  if (after !== before) writeFileSync(currentAbs, after)
}
```

- [ ] **Step 3: 写 `tmp/refactor-root.mjs`**

```js
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

const ROOT_HELPER = resolve('scripts/common/lib/repo-root.mjs')
for (const f of process.argv.slice(2)) {
  let t = readFileSync(f, 'utf8')
  const before = t
  let rel = relative(dirname(resolve(f)), ROOT_HELPER).replace(/\\/g, '/')
  if (!rel.startsWith('.')) rel = './' + rel
  const exportRepo = /^(\s*)export\s+const REPO\s*=\s*(?:resolve|join)\([^\n]*'\.\.',\s*'\.\.'/m.test(t)
  const imp = exportRepo
    ? `import { REPO as REPO_IMPORT } from '${rel}'`
    : `import { REPO } from '${rel}'`
  if (exportRepo) {
    t = t.replace(/^(\s*)export\s+const REPO\s*=\s*(?:resolve|join)\([^\n]*'\.\.',\s*'\.\.'[^\n]*\)\s*$/gm, '$1export const REPO = REPO_IMPORT')
  } else {
    t = t.replace(/^(\s*)const REPO\s*=\s*(?:resolve|join)\([^\n]*'\.\.',\s*'\.\.'[^\n]*\)\s*$/gm, '')
  }
  t = t.replace(/^(\s*)(export\s+)?const (ROOT|REPO_ROOT|root)\s*=\s*(?:resolve|join)\([^\n]*'\.\.',\s*'\.\.'[^\n]*\)/gm, (m, indent, exp, name) => `${indent}${exp ?? ''}const ${name} = REPO`)
  // 内联：join/resolve(HERE, '..','..', ...) / join(resolve(dirname(fileURLToPath(...)), '..','..', ...)
  t = t.replace(/join\(HERE,\s*'\.\.',\s*'\.\.',/g, 'join(REPO,')
  t = t.replace(/resolve\(HERE,\s*'\.\.',\s*'\.\.',/g, 'resolve(REPO,')
  t = t.replace(/join\(dirname\(fileURLToPath\(import\.meta\.url\)\),\s*'\.\.',\s*'\.\.',/g, 'join(REPO,')
  t = t.replace(/resolve\(dirname\(fileURLToPath\(import\.meta\.url\)\),\s*'\.\.',\s*'\.\.',/g, 'resolve(REPO,')
  if (t !== before && !t.includes(`from '${rel}'`) && !t.includes(`from "${rel}"`)) {
    const lines = t.split('\n')
    let idx = -1
    for (let i = 0; i < lines.length; i += 1) if (/^import\s/.test(lines[i])) idx = i
    lines.splice(idx + 1, 0, imp)
    t = lines.join('\n')
  }
  if (t !== before) writeFileSync(f, t)
}
```

- [ ] **Step 4: 写 `tmp/check-moves.mjs`**

```js
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const plan = readFileSync('docs/superpowers/plans/2026-11-27-scripts-ownership-regroup.md', 'utf8')
const m = plan.match(/## Appendix A:[\s\S]*?```json\n([\s\S]*?)\n```/)
if (!m) { console.error('NO JSON'); process.exit(1) }
const moves = JSON.parse(m[1])
const walk = (dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (e.name.endsWith('.mjs')) out.push(p.replace(/\\/g, '/'))
  }
  return out
}
const inventory = walk('scripts').filter((x) => x !== 'scripts/check-all.mjs')
const from = new Set(moves.map((x) => x.from))
const to = new Set(moves.map((x) => x.to))
console.log(JSON.stringify({
  moves: moves.length,
  uniqueFrom: from.size,
  uniqueTo: to.size,
  inventory: inventory.length,
  missing: inventory.filter((x) => !from.has(x)),
  extra: [...from].filter((x) => !inventory.includes(x)),
}, null, 2))
```

- [ ] **Step 5: 写 `tmp/moves.json`**

把 Appendix A 的 JSON 原样写入 `tmp/moves.json`。校验：

Run: `node -e "const m=require('./tmp/moves.json'); console.log(m.length, new Set(m.map(x=>x.to)).size)"`
Expected: `98 98`（98 对、目标无重复）。

- [ ] **Step 6: 试运行（不落盘）**

Run: `node tmp/check-moves.mjs`
Expected: `moves 98`、`uniqueFrom 98`、`uniqueTo 98`、`inventory 98`、`missing []`、`extra []`（磁盘 ↔ 清单双向 diff 为空，AC-01 的机读部分）。

- [ ] **Step 7: 不提交**

`tmp/` 被 `.gitignore:28` 覆盖；本任务不产生提交。

---

## Task 3: 批 1a —— common/lib 搬迁

**Files:**
- Move: 7 个文件（`scripts/lib/{cli,intake,intake.test,json,md-table,scan,scan.test}.mjs` → `scripts/common/lib/`）
- Modify: 所有 import 这 7 个文件的 `scripts/**` / `tools/**`

**Interfaces:**
- Consumes: Task 1 的 `repo-root.mjs`。
- Produces: `scripts/common/lib/*` 就位；`scripts/lib/` 少 7 个文件。

- [ ] **Step 1: 搬文件**

Run: `node tmp/apply-moves.mjs scripts/common/lib/`
Expected: `git status --short` 显示 7 条 `R`（rename）。

- [ ] **Step 2: 重写 import**

Run: `node tmp/migrate-imports.mjs`
Expected: 无输出；`rg -n "from '\\.\\./lib/(cli|intake|json|md-table|scan)\\.mjs'" scripts tools` 为 0 命中。

- [ ] **Step 3: 根推导验证（本批无需改）**

`scripts/common/lib/{scan,json,cli,intake,md-table}.mjs` 均不含 `'..','..'` 推根（审计已复算）；本步只做验证：

Run: `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts/common/lib`
Expected: 只在 `repo-root.mjs` 中命中（其自身实现除外）。

- [ ] **Step 4: 跑本批测试**

Run: `node --test scripts/common/lib/*.test.mjs`
Expected: `# fail 0`。

- [ ] **Step 5: 跑仓门禁**

Run: `npm run check`
Expected: exit 0；末行 `check 全部通过`。若失败，按 `[语法]` / `not ok` 定位，先修 import 再复跑。

- [ ] **Step 6: 不提交**

批 1 统一在 Task 5 Step 10 提交；本任务只落盘。

---

## Task 4: 批 1b —— common/checks + common/doc + common/tools

**Files:**
- Move: `scripts/checks` 的 12 个跨 skill / 仓库级文件 → `scripts/common/checks/`
- Move: `scripts/doc/md-table{,.test}.mjs` → `scripts/common/doc/`
- Move: `scripts/tools/search{,.test}.mjs` → `scripts/common/tools/`
- Modify: `scripts/check-all.mjs`（common import / runCheck / ⑨ / **① 段扩到 scripts**）、`package.json`、`check-skill-dir-single-source` 的允许路径与测试夹具、`check-markdown-generation` 的自指豁免、`tools/**`、`skills/parliament-ledger/SKILL.md:21`、`skills/modeling-conventions/{SKILL.md:27,references/modeling.md:15}`、`skilldependencies/validate.test.mjs:8,39`

**Interfaces:**
- Consumes: Task 3 的 `common/lib`。
- Produces: `scripts/common/checks/{skill-dir,check-skill-dir-single-source,check-skill-dir-single-source.test,check-model-prose,check-model-prose.test,check-skill-criteria,check-skill-criteria.test,check-markdown-generation,check-markdown-generation.test,test-skip-allowlist,check-observable.test,check-migration-contract.test}.mjs`；`common/doc/md-table.mjs`；`common/tools/search.mjs`；`check-all` ① 段覆盖 `skills/` + `scripts/`。

- [ ] **Step 1: 搬文件**

```powershell
node tmp/apply-moves.mjs scripts/common/checks/
node tmp/apply-moves.mjs scripts/common/doc/
node tmp/apply-moves.mjs scripts/common/tools/
```

Expected: `git status --short` 显示对应 `R`。

- [ ] **Step 2: 重写 import**

Run: `node tmp/migrate-imports.mjs`
Expected: 无输出。

- [ ] **Step 3: 改 `check-all.mjs` 的 common 部分 + ① 段扩面**

修改：
- `import { listSkillDirs } from './common/checks/skill-dir.mjs'`
- `import { SKIP_ALLOWLIST } from './common/checks/test-skip-allowlist.mjs'`
- `import { DEFAULT_SKIP_DIRS, walkFiles } from './common/lib/scan.mjs'`
- `runCheck('model-prose', 'common/checks/check-model-prose.mjs', ...)`
- `runCheck('skill-dir', 'common/checks/check-skill-dir-single-source.mjs', ...)`
- `runCheck('markdown-generation', 'common/checks/check-markdown-generation.mjs', ...)`
- ⑨ 段 `check-skill-criteria.mjs` 路径改为 `scripts/common/checks/check-skill-criteria.mjs`（`check-all.mjs:558`）。
- **本步不加** `runCheck('scripts-layout', ...)`；批 3 的 Task 10 Step 4 加。
- ① 段：把「只遍历 `skills/`」改为遍历 `[skillsDir, join(root, 'scripts')]`，仍排除 `*.test.mjs`；`skills/` 缺失保留原失败语义，`scripts/` 缺失不新增失败：

```js
const scanDirs = [skillsDir, join(root, 'scripts')]
const mjsFiles = []
for (const dir of scanDirs) {
  if (!existsSync(dir)) continue
  mjsFiles.push(...walkFiles(dir, { include: /^(?!.*\.test\.mjs$).*\.mjs$/, skipDirs: new Set() }))
}
```

保留原 `skills/` 缺失时的 `[语法] 未找到 skills/ 目录` 失败分支；`scripts/` 缺失不新增失败（由仓根守卫另行保证）。

- [ ] **Step 4: 改 `package.json` 的 common 项**

`check:skill-criteria` → `node scripts/common/checks/check-skill-criteria.mjs`。

- [ ] **Step 5: 改单源守卫与自指豁免**

- `check-skill-dir-single-source.mjs` 的合法路径改为 `scripts/common/checks/skill-dir.mjs`。
- 其测试夹具中的路径同步改；`check-migration-contract.test.mjs` 的 `ROOT` 改用 `repo-root`（保留测试）。
- `check-markdown-generation.mjs` 的豁免表：把自身路径改为 `scripts/common/checks/check-markdown-generation.mjs`；`scripts/eval/**` / `scripts/lib/**` 行由 Task 8 Step 5 接手（本步不改）。

- [ ] **Step 6: 改 tools 与 skills**

- `tools/observation-check/gate-run.mjs:11`、`tools/docgen/builders/agents/check-quotes.mjs:10` → `scripts/common/lib/scan.mjs`。
- `tools/docgen/builders/agents/test/dev-workflow-registry.test.mjs:10` → `scripts/common/checks/skill-dir.mjs`。
- `tools/docgen/builders/agents/policy/definitions/commands.mjs:10` 的 `node scripts/checks/skill-dir.mjs` → `node scripts/common/checks/skill-dir.mjs`（同一行的 `doc-name` verb 由 Task 9 改）。
- `skills/parliament-ledger/SKILL.md:21` → `node scripts/common/doc/md-table.mjs --json <table.json>`。
- `skills/modeling-conventions/SKILL.md:27` 与 `references/modeling.md:15` 的 `node scripts/checks/check-model-prose.mjs` → `node scripts/common/checks/check-model-prose.mjs`。
- `skilldependencies/validate.test.mjs:8` 的 `import ... '../scripts/checks/skill-dir.mjs'` → `'../scripts/common/checks/skill-dir.mjs'`；`:39` 注释同步。

- [ ] **Step 7: 根推导改造（本批）**

对以下文件跑 `tmp/refactor-root.mjs`（把 `REPO/ROOT = resolve(...'..','..')` 改为 `repo-root`）：

```powershell
node tmp/refactor-root.mjs scripts/common/checks/check-model-prose.mjs scripts/common/checks/check-skill-criteria.mjs scripts/common/checks/check-markdown-generation.mjs scripts/common/checks/check-observable.test.mjs scripts/common/checks/check-skill-criteria.test.mjs scripts/common/checks/check-migration-contract.test.mjs scripts/common/tools/search.mjs
```

Run: `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts/common --glob '!**/*.test.mjs'`
Expected: 除 `scripts/common/lib/repo-root.mjs` 外 0 命中。

- [ ] **Step 8: 跑本批测试**

Run: `node --test scripts/common/**/*.test.mjs; node --test scripts/common/doc/*.test.mjs; node --test scripts/common/tools/*.test.mjs`
Expected: `# fail 0`。

- [ ] **Step 9: 跑仓门禁**

Run: `npm run check`
Expected: 末行 `check 全部通过`。

- [ ] **Step 10: 不提交**

批 1 统一在 Task 5 Step 10 提交。

---

## Task 5: 批 1c —— dev-workflow / agent-modeling 搬迁

**Files:**
- Move: `scripts/checks/{check-plan,check-plan.test,check-gate-record,check-gate-record.test,check-current-plans,check-current-plans.test,scope-sweep,scope-sweep.test}.mjs` → `scripts/dev-workflow/checks/`
- Move: `scripts/checks/{check-command-layer,check-before-after}.mjs` → `scripts/agent-modeling/checks/`
- Modify: `package.json`（`doc:sweep` / `gate:record` / `check:plans`）、`check-all.mjs`（⑧ / ⑫ 的 dev-workflow 与 agent-modeling 路径）、`skills/dev-workflow/**`、`tools/docgen/builders/agents/test/**` 的命令串、`tools/docgen/builders/agents/test/policy-layer-render.test.mjs:6`

**Interfaces:**
- Consumes: Task 3 / 4 的 common。
- Produces: `scripts/dev-workflow/checks/*`、`scripts/agent-modeling/checks/*`。

- [ ] **Step 1: 搬文件**

```powershell
node tmp/apply-moves.mjs scripts/dev-workflow/checks/
node tmp/apply-moves.mjs scripts/agent-modeling/checks/
```

- [ ] **Step 2: 重写 import**

Run: `node tmp/migrate-imports.mjs`

- [ ] **Step 3: 改 `check-all.mjs`**

- ⑧ `scripts/checks/check-gate-record.mjs` → `scripts/dev-workflow/checks/check-gate-record.mjs`（`check-all.mjs:522,527`）。
- `runCheck('command-layer', 'agent-modeling/checks/check-command-layer.mjs', ...)`。
- `runCheck('before-after', 'agent-modeling/checks/check-before-after.mjs', ...)`。

- [ ] **Step 4: 改 `package.json`**

`doc:sweep` → `node scripts/dev-workflow/checks/scope-sweep.mjs`；`gate:record` → `node scripts/dev-workflow/checks/check-gate-record.mjs`；`check:plans` → `node scripts/dev-workflow/checks/check-current-plans.mjs`。

- [ ] **Step 5: 改 `check-current-plans` 的硬编码**

`scripts/dev-workflow/checks/check-current-plans.mjs:25` 的 `scripts/checks/check-plan.mjs` → `scripts/dev-workflow/checks/check-plan.mjs`。

- [ ] **Step 6: 改 skills 与 tools 命令串**

- `skills/dev-workflow/SKILL.md:60,62`；`references/gate-record-template.md:17,30,46`；`stage-2b-plan-gate.md:8,19,25,31,34`；`stage-2-tech-design.md:38`；`stage-4-quality.md:57` → 新路径。
- `tools/docgen/builders/agents/test/support/dev-workflow-checks.mjs:126-128`、`tools/docgen/builders/agents/test/dev-workflow-files.test.mjs:136,321,336-338` → 新路径。
- `tools/docgen/builders/agents/test/policy-layer-render.test.mjs:6` → `scripts/agent-modeling/checks/check-command-layer.mjs`。

- [ ] **Step 7: 根推导改造（本批）**

```powershell
node tmp/refactor-root.mjs scripts/dev-workflow/checks/check-current-plans.mjs scripts/dev-workflow/checks/scope-sweep.mjs scripts/dev-workflow/checks/check-plan.test.mjs scripts/agent-modeling/checks/check-before-after.mjs
```

Run: `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts/dev-workflow scripts/agent-modeling --glob '!**/*.test.mjs'`
Expected: 0 命中（`check-plan.test.mjs` 的测试侧也应由 `refactor-root` 改为 `REPO`）。

- [ ] **Step 8: 跑本批测试**

Run: `node --test scripts/dev-workflow/**/*.test.mjs; node --test scripts/agent-modeling/**/*.test.mjs; node --test tools/docgen/builders/agents/test/policy-layer-render.test.mjs`
Expected: `# fail 0`。

- [ ] **Step 9: 跑仓门禁**

Run: `npm run check`
Expected: 末行 `check 全部通过`。

- [ ] **Step 10: 提交批 1 + 记录批次指针**

```powershell
git add scripts/common scripts/dev-workflow scripts/agent-modeling scripts/check-all.mjs package.json skills/dev-workflow skills/modeling-conventions skills/parliament-ledger tools skilldependencies
git commit -m "refactor(scripts): batch 1 — common + dev-workflow + agent-modeling"
git rev-parse HEAD | Out-File -Encoding ascii tmp/batch1.sha
```

Expected: commit 成功；`tmp/batch1.sha` 含 40 位 sha。批 1 只允许含上列路径（testcase TC-047）。

---

## Task 6: 批 2a —— rule-eval/lib 搬迁

**Files:**
- Move: `scripts/lib` 的 27 个 rule-eval 私有库 + 测试 → `scripts/rule-eval/lib/`
- Modify: `scripts/eval/**`、`scripts/checks/**` 的 import；`scripts/lib` 清空

**Interfaces:**
- Consumes: Task 3 的 `common/lib`。
- Produces: `scripts/rule-eval/lib/*`；`scripts/lib/` 不再存在。

- [ ] **Step 1: 搬文件**

Run: `node tmp/apply-moves.mjs scripts/rule-eval/lib/`

- [ ] **Step 2: 重写 import**

Run: `node tmp/migrate-imports.mjs`

然后手工确认：
- `scripts/eval/**` 的 `../lib/scan.mjs` / `json.mjs` / `cli.mjs` → `../common/lib/...`；`../lib/fact-check.mjs` 等 → `../rule-eval/lib/...`（Task 8 搬到 `rule-eval/eval` 后，scan/json/cli 变 `../../common/lib/...`，私有库变 `../lib/...`）。
- `scripts/checks/check-exec-submissions.mjs` 的 `../lib/json.mjs` / `scan.mjs` / `cli.mjs` → `../common/lib/...`；`../lib/paths.mjs` → `../rule-eval/lib/paths.mjs`（Task 7 搬到 `rule-eval/checks` 后会变成 `../lib/paths.mjs`）。
- `scripts/rule-eval/lib/paths.mjs` 的 `REPO` 改为 import `../../common/lib/repo-root.mjs`。
- `scripts/rule-eval/lib/format-spec.mjs`、`handoff.test.mjs`、`scripts/common/tools/search.mjs` 等根推导统一改 `repo-root`。

```powershell
node tmp/refactor-root.mjs scripts/rule-eval/lib/paths.mjs scripts/rule-eval/lib/format-spec.mjs scripts/rule-eval/lib/handoff.test.mjs
```

Run: `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" -e "join\\(HERE, '\\.\\.', '\\.\\.'" -e "join\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts --glob '!**/*.test.mjs' --glob '!scripts/check-all.mjs'`
Expected: 除 `scripts/common/lib/repo-root.mjs` 外 0 命中（至少两个 `'..'`；不误抓 `check-all.mjs:37` 的单层 `'..'`）。

- [ ] **Step 3: 跑本批测试**

Run: `node --test scripts/rule-eval/lib/*.test.mjs; node --test scripts/eval/*.test.mjs; node --test scripts/checks/check-exec-submissions.test.mjs`
Expected: `# fail 0`。

- [ ] **Step 4: 跑仓门禁**

Run: `npm run check`
Expected: 末行 `check 全部通过`。

- [ ] **Step 5: 不提交**

批 2 统一在 Task 8 Step 11 提交；本任务只落盘。

---

## Task 7: 批 2b —— rule-eval/checks 搬迁

**Files:**
- Move: `scripts/checks/{check-exec-submissions,check-exec-submissions.test,check-machine-paths,check-machine-paths.test,rule-questions-gate,rule-questions-gate.test}.mjs` → `scripts/rule-eval/checks/`
- Modify: `check-all.mjs` ⑩ / ⑪ / ⑫（exec-submissions）+ **顶层 import `rule-questions-gate`**、`check-exec-submissions` / `check-machine-paths` 的 common lib import

**Interfaces:**
- Consumes: Task 6 的 `rule-eval/lib`。
- Produces: `scripts/rule-eval/checks/*`。

- [ ] **Step 1: 搬文件**

Run: `node tmp/apply-moves.mjs scripts/rule-eval/checks/`

- [ ] **Step 2: 重写 import**

Run: `node tmp/migrate-imports.mjs`

然后手工确认：
- `check-exec-submissions.mjs` 的 `../lib/paths.mjs` → `../lib/paths.mjs`（rule-eval/lib，已就位）；`../lib/json.mjs` / `scan.mjs` / `cli.mjs` → `../../common/lib/...`。
- `check-machine-paths.mjs` 的 `../lib/scan.mjs` / `cli.mjs` → `../../common/lib/...`。

- [ ] **Step 3: 改 `check-all.mjs`**

- **顶层 import：`import { judgeRuleQuestionsGate } from './rule-eval/checks/rule-questions-gate.mjs'`（原 `./checks/...`）**。
- ⑩ `scripts/checks/check-machine-paths.mjs` → `scripts/rule-eval/checks/check-machine-paths.mjs`（`:583,588`）。
- ⑪ `scripts/eval/rule-questions.mjs` → `scripts/rule-eval/eval/rule-questions.mjs`（`:603,610`）。
- `runCheck('exec-submissions', 'rule-eval/checks/check-exec-submissions.mjs', ...)`。

- [ ] **Step 4: 根推导改造（本批）**

```powershell
node tmp/refactor-root.mjs scripts/rule-eval/checks/check-exec-submissions.mjs scripts/rule-eval/checks/check-machine-paths.mjs
```

Run: `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts/rule-eval/checks --glob '!**/*.test.mjs'`
Expected: 0 命中。

- [ ] **Step 5: 跑本批测试**

Run: `node --test scripts/rule-eval/checks/*.test.mjs`
Expected: `# fail 0`。

- [ ] **Step 6: 跑仓门禁**

Run: `npm run check`
Expected: 末行 `check 全部通过`。

- [ ] **Step 7: 不提交**

批 2 统一在 Task 8 Step 11 提交；本任务只落盘。

---

## Task 8: 批 2c —— rule-eval/eval 搬迁 + 指纹 / 文档

**Files:**
- Move: `scripts/eval` 的 26 个文件 → `scripts/rule-eval/eval/`
- Modify: `package.json` 的 `rules:*`、`check-all.mjs` ⑪、`skills/rule-eval/**`、`tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix-leaves.md:3`、`scripts/rule-eval/lib/generator-fingerprint.mjs:8-9`

**Interfaces:**
- Consumes: Task 6 的 `rule-eval/lib`。
- Produces: `scripts/rule-eval/eval/*`；指纹输入指向新路径。

- [ ] **Step 0: 记录迁移前指纹**

Run: `node --input-type=module -e "import {generatorFingerprint} from './scripts/rule-eval/lib/generator-fingerprint.mjs'; console.log(generatorFingerprint(process.cwd()).sha256)" > tmp/fp-before.txt`
Expected: `tmp/fp-before.txt` 含 64 位 sha（此时 `GENERATOR_INPUTS` 仍指旧路径，文件存在）。

- [ ] **Step 1: 搬文件**

Run: `node tmp/apply-moves.mjs scripts/rule-eval/eval/`

- [ ] **Step 2: 重写 import**

Run: `node tmp/migrate-imports.mjs`

- [ ] **Step 3: 改 `package.json`**

`rules:apply` / `rules:score` / `rules:report` / `rules:clean` / `rules:clean:apply` → `scripts/rule-eval/eval/...`。

- [ ] **Step 4: 改 `check-all` 与 `generator-fingerprint`**

- `check-all.mjs` ⑪ 的 `scripts/eval/rule-questions.mjs` → `scripts/rule-eval/eval/rule-questions.mjs`。
- **`check-all.mjs:571` 的 `['scripts','eval','rule-audit-lite.mjs']` → `['scripts','rule-eval','eval','rule-audit-lite.mjs']`**。
- `generator-fingerprint.mjs` 的 `GENERATOR_INPUTS` → `scripts/rule-eval/eval/rule-questions.mjs` / `rule-baseline.mjs`。

- [ ] **Step 5: 改 rule-eval 文档与命令串**

- `skills/rule-eval/SKILL.md` 的 `scripts/eval/...` / `scripts/lib/...` → 新路径；用 `rg -n "scripts/(eval|lib)/" skills/rule-eval` 清零。
- `skills/rule-eval/references/lessons.md`、`assets/report-template.md` 同步。
- `scripts/rule-eval/lib/rule-eval-state.mjs`（命令串）。
- `scripts/rule-eval/eval/{rule-cross,rule-exec,rule-eval-status,rule-questions,wrap-answer}.mjs`（命令串）。
- `scripts/rule-eval/eval/rules-apply.mjs:8` 的 `run(['scripts/eval/rule-questions.mjs', ...])` → `run(['scripts/rule-eval/eval/rule-questions.mjs', ...])`。
- `scripts/common/checks/check-markdown-generation.mjs` 豁免表里所有 `scripts/eval/**` / `scripts/lib/**` 行改为新路径（`:26,36-39,45,48-49`），逐行复核行号级豁免。
- `matrix-leaves.md` 用新命令重新生成或在同批改字符串；以 `node scripts/rule-eval/eval/rule-questions.mjs matrix --rule evidence-before-conclusion` 的生成为准。

- [ ] **Step 6: 处理指纹变化**

Run: `node scripts/rule-eval/eval/rule-eval-status.mjs --rule evidence-before-conclusion`
Expected: 不含 `生成器指纹缺文件`；若输出 `rule-changed`，按 `skills/rule-eval/SKILL.md:60,95` 的 G0.5 执行：

```powershell
node scripts/rule-eval/eval/rule-clean.mjs --rule evidence-before-conclusion --if-rule-changed --yes
npm run rules:apply -- evidence-before-conclusion
# 重签答案键：改 questions.json 的 keySignature（signer 不能是 author；validity 四项齐）
node scripts/rule-eval/eval/rule-questions.mjs check --rule evidence-before-conclusion
node scripts/rule-eval/eval/rule-report.mjs --reopen --rule evidence-before-conclusion
```

重签判据见 `skills/rule-eval/SKILL.md:64`；`rule-questions check` 必须 exit 0 才允许 `--reopen`。并在本任务 gate-record 记录指纹变化与处置。

- [ ] **Step 7: 根推导改造（本批 eval + tests）**

```powershell
node tmp/refactor-root.mjs (Get-ChildItem scripts/rule-eval/eval -Filter *.mjs | ForEach-Object FullName)
```

Run: `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" -e "join\\(HERE, '\\.\\.', '\\.\\.'" -e "join\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts/rule-eval/eval --glob '!**/*.test.mjs'`
Expected: 0 命中。

Run: `rg -n -e "join\\(HERE, '\\.\\.', '\\.\\.'" -e "join\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\)" scripts/rule-eval/eval`
Expected: 0 命中（测试侧 7 处内联 join 已由 `refactor-root` 改写；若残留，手工改 `join(REPO, ...)`）。

Run: `node --test scripts/rule-eval/eval/wrap-answer.test.mjs`
Expected: `# fail 0`（`export const REPO` 必须保留导出，不能整行删）。

- [ ] **Step 8: 指纹 / 生成物 / 历史边界验证**

```powershell
node --input-type=module -e "import {generatorFingerprint} from './scripts/rule-eval/lib/generator-fingerprint.mjs'; console.log(generatorFingerprint(process.cwd()).sha256)" > tmp/fp-after.txt
node --test scripts/rule-eval/lib/generator-fingerprint.test.mjs
node --test scripts/rule-eval/eval/rule-report.test.mjs
git diff -U0 -- agents rules tools/docgen/models/rules/jsons
git diff --name-only -- docs | rg -v "scripts-ownership-regroup"
rg -c "scripts/eval/rule-report.mjs" tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json
```

Expected:
- `tmp/fp-after.txt` 与 `tmp/fp-before.txt` **不相等**（TC-053：指纹必须因搬迁变化，不得被伪造成常量）；
- `generator-fingerprint.test.mjs` 绿（含缺输入文件抛 `生成器指纹缺文件`，TC-052）；
- `git diff -U0` 的生成物差异只允许路径字符串（TC-059）；
- `git diff --name-only -- docs | rg -v "scripts-ownership-regroup"` 为空（TC-080：历史 docs 未被改）；
- `deviations.json` 的旧路径计数 ≥1（TC-055：历史账保留）。

- [ ] **Step 9: 跑本批测试**

Run: `node --test scripts/rule-eval/**/*.test.mjs`
Expected: `# fail 0`。

- [ ] **Step 10: 跑专项**

Run: `npm run check; npm run rules:check; npm run rules:baseline:check`
Expected: 全部 exit 0；`npm run check` 末行 `check 全部通过`。

- [ ] **Step 11: 提交批 2 + 记录批次指针**

```powershell
git add scripts/rule-eval scripts/common/checks/check-markdown-generation.mjs scripts/rule-eval/lib/generator-fingerprint.mjs scripts/check-all.mjs package.json skills/rule-eval tools/docgen/models/rules/jsons/evidence-before-conclusion/understanding/matrix-leaves.md
git commit -m "refactor(scripts): batch 2 — rule-eval + fingerprints"
git rev-parse HEAD | Out-File -Encoding ascii tmp/batch2.sha
```

Expected: commit 成功；`tmp/batch2.sha` 含 40 位 sha。

---

## Task 9: 批 3a —— docs-placement 搬迁

**Files:**
- Move: `scripts/doc` 的 6 个文件（`doc-name{,.test}` / `doc-rename{,.test}` / `doc-migrate-stamps{,.test}`）→ `scripts/docs-placement/doc/`
- Modify: `package.json` 的 `doc:name` / `doc:rename` / `doc:migrate`

**Interfaces:**
- Consumes: Task 3 的 `common/lib`。
- Produces: `scripts/docs-placement/doc/*`；`scripts/doc/` 不再存在。

- [ ] **Step 1: 搬文件**

Run: `node tmp/apply-moves.mjs scripts/docs-placement/doc/`

- [ ] **Step 2: 重写 import**

Run: `node tmp/migrate-imports.mjs`

- [ ] **Step 3: 改 `package.json` 与 `commands.mjs`**

- `doc:name` / `doc:rename` / `doc:migrate` → `scripts/docs-placement/doc/...`。
- `tools/docgen/builders/agents/policy/definitions/commands.mjs:10` 的 `node scripts/doc/doc-name.mjs --check` → `node scripts/docs-placement/doc/doc-name.mjs --check`。

- [ ] **Step 4: 根推导改造（本批）**

```powershell
node tmp/refactor-root.mjs scripts/docs-placement/doc/doc-name.mjs scripts/docs-placement/doc/doc-rename.mjs
```

Run: `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts/docs-placement --glob '!**/*.test.mjs'`
Expected: 0 命中。

- [ ] **Step 5: 跑本批测试**

Run: `node --test scripts/docs-placement/doc/*.test.mjs; npm run doc:name`
Expected: `# fail 0`；`命名检查通过（docs）`。

- [ ] **Step 6: 跑批 3 门禁**

Run: `npm run check; npm run agents:check; npm run agents:baseline:check`
Expected: 全部 exit 0；`npm run check` 末行 `check 全部通过`。

- [ ] **Step 7: 不提交**

批 3 统一在 Task 10 Step 6 提交；本任务只落盘。

---

## Task 10: 批 3b —— 布局守卫

**Files:**
- Create: `scripts/common/checks/check-scripts-layout.mjs`
- Test: `scripts/common/checks/check-scripts-layout.test.mjs`
- Modify: `scripts/check-all.mjs`（⑫ 新增 runCheck）

**Interfaces:**
- Consumes: `common/checks/skill-dir.mjs` 的 `listSkillDirs`、`common/lib/repo-root.mjs`。
- Produces: CLI `check-scripts-layout.mjs`；输出契约见 spec §6.2。

> **TC-048 口径**：testcase TC-048 假定「批 1 时守卫已存在」；本 plan 按 A-12 把守卫放批 3，因此 TC-048 的「S1 中间态守卫必红」改由 Task 10 Step 1 的临时根（旧目录夹具）覆盖，不要求批 1 树跑守卫。testcase 复跑者按此口径记录；这是对 A-12 顺序的显式说明，不改 SDET 的用例判定。

- [ ] **Step 1: 写失败测试**

Create `scripts/common/checks/check-scripts-layout.test.mjs`，至少包含：

```js
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'

const CLI = join(import.meta.dirname, 'check-scripts-layout.mjs')
const mk = () => mkdtempSync(join(tmpdir(), 'layout-'))
const run = (root, ...args) => spawnSync(process.execPath, [CLI, '--root', root, ...args], { encoding: 'utf8' })
const write = (root, rel, text = '') => {
  const p = join(root, rel)
  mkdirSync(join(p, '..'), { recursive: true })
  writeFileSync(p, text)
}
const mkSkill = (root, name) => write(root, `skills/${name}/SKILL.md`)

test('干净仓 → ok', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/lib/scan.mjs')
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root)
    assert.equal(r.status, 0)
    assert.match(r.stdout.trim().split(/\r?\n/)[0], /^scripts-layout ok（\d+ 个文件）$/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('旧目录 → E_LEGACY', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/eval/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_LEGACY/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('common → skill import → E_DEP_COMMON_TO_SKILL', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    mkSkill(root, 'rule-eval')
    write(root, 'scripts/check-all.mjs')
    write(root, 'scripts/common/checks/a.mjs', "import '../../rule-eval/lib/x.mjs'\n")
    write(root, 'scripts/rule-eval/lib/x.mjs')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_DEP_COMMON_TO_SKILL/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('空扫描面 → E_EMPTY', () => {
  const root = mk()
  try {
    write(root, 'package.json', '{}')
    const r = run(root)
    assert.equal(r.status, 1)
    assert.match(r.stderr, /E_EMPTY/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
```

测试清单（至少覆盖；完整断言按 testcase TC-005–TC-021）：

| 用例 | 夹具 | 期望 |
|---|---|---|
| E_OWNER | `scripts/notaskill/x.mjs` | exit 1；stderr `E_OWNER` |
| E_GROUP（common） | `scripts/common/eval/x.mjs` | exit 1；`E_GROUP` |
| E_GROUP（skill） | `scripts/rule-eval/tools/x.mjs` | exit 1；`E_GROUP` |
| E_ROOT_FILE | 根层多一个 `scripts/x.mjs` | exit 1；`E_ROOT_FILE` |
| E_NAME | `scripts/common/lib/Bad_Name.mjs` | exit 1；`E_NAME` |
| E_DEP_SKILL_TO_SKILL | `scripts/dev-workflow/checks/a.mjs` import `../../rule-eval/lib/x.mjs` | exit 1；`E_DEP_SKILL_TO_SKILL` |
| E_ROOT_DERIVE（HERE） | `scripts/common/lib/deep.mjs` 含 `resolve(HERE,'..','..')` | exit 1；`E_ROOT_DERIVE` |
| E_ROOT_DERIVE（import.meta.url） | `resolve(dirname(fileURLToPath(import.meta.url)),'..','..')` | exit 1；`E_ROOT_DERIVE` |
| E_READ | `scripts/common/lib/broken.mjs` 是目录 | exit 1；`E_READ` |
| usage | `--bogus` / `--json --bogus` | exit 2；stdout `scripts-layout usage:`；stderr 空；`JSON.parse` 必抛 |
| `--json` | 干净仓 | `{ ok:true, files:N, violations:[] }`；exit 0 |
| 正例（数据回溯） | `resolve(understanding,'..','..')` | exit 0（不算根推导） |
| 正例（动态 import） | `await import('...')` | exit 0（A-10） |
| 正例（真实技能名） | `scripts/rule-eval/lib/x.mjs` | exit 0 |

Run: `node --test scripts/common/checks/check-scripts-layout.test.mjs`
Expected: FAIL（模块不存在）。

- [ ] **Step 2: 写实现**

Create `scripts/common/checks/check-scripts-layout.mjs`；实现 spec §6.2 的 L1–L6，输出契约：

```js
// 骨架（完整实现按 spec §6.2 的 L1–L6 补齐）
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { listSkillDirs } from './skill-dir.mjs'
import { REPO } from '../lib/repo-root.mjs'

const LEGACY = ['checks', 'doc', 'eval', 'lib', 'tools']
const COMMON_GROUPS = new Set(['lib', 'checks', 'doc', 'tools'])
const SKILL_GROUPS = new Set(['lib', 'checks', 'doc', 'eval'])
const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.test)?\.mjs$/
// ...walk、violations、L1-L6、text/json 输出、exit 0/1/2
```

实现要点（逐条对应 spec）：
1. `files===0` → 只报 `E_EMPTY`，exit 1；
2. `OWNERS = new Set(['common', ...listSkillDirs(join(root, 'skills'))])`；`skills/` 缺失时按空集处理（所有 skill 级目录 → `E_OWNER`，fail-closed）；
3. L5 只扫非 `*.test.mjs`；解析 `from '...'` / `export ... from '...'`；相对路径解析到 `scripts/` 内才判；
4. L6 正则只认 `resolve(HERE, '..', '..', ...)` / `resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', ...)`，排除 `repo-root.mjs` 与自身；
5. 违规输出 `[scripts-layout] <code> <path>: <message>`；
6. `--json` 输出 `{ ok, files, violations }`；用法错优先文本 usage。

- [ ] **Step 3: 跑测试**

Run: `node --test scripts/common/checks/check-scripts-layout.test.mjs`
Expected: `# fail 0`。

- [ ] **Step 4: 接入 `check-all`**

在 ⑫ 段加：

```js
runCheck('scripts-layout', 'common/checks/check-scripts-layout.mjs', /^scripts-layout ok/)
```

Run: `npm run check; npm run agents:check; npm run agents:baseline:check`
Expected: 输出含 `scripts-layout ok（N 个文件）`；末行 `check 全部通过`；两条 agents 命令 exit 0。

- [ ] **Step 5: 清空旧目录**

```powershell
foreach ($d in 'checks','doc','eval','lib','tools') {
  $p = Join-Path 'scripts' $d
  if (Test-Path $p) {
    $left = Get-ChildItem $p -Recurse -File
    if ($left) { throw "scripts/$d 仍有文件：$($left.FullName)" }
    Remove-Item $p -Force
  }
}
```

- [ ] **Step 6: 提交批 3 + 记录批次指针**

```powershell
git add scripts/common/checks/check-scripts-layout.mjs scripts/common/checks/check-scripts-layout.test.mjs scripts/check-all.mjs scripts/docs-placement package.json tools/docgen/builders/agents/policy/definitions/commands.mjs
git commit -m "refactor(scripts): batch 3 — docs-placement + layout guard"
git rev-parse HEAD | Out-File -Encoding ascii tmp/batch3.sha
```

Expected: commit 成功；`tmp/batch3.sha` 含 40 位 sha。

---

## Task 11: 最终验证

**Files:** 无新增；可能修残留路径。

- [ ] **Step 1: 全量测试与门禁**

Run: `npm run check`
Expected: `# fail 0`；末行 `check 全部通过`；输出含 `scripts-layout ok`。

- [ ] **Step 1a: ① 段覆盖面探针（AC-12 / TC-032 / TC-033）**

```powershell
Set-Content -Encoding ascii scripts/common/lib/zz-syntax-probe.mjs 'const ='
npm run check
# 期望：exit 1；stderr 含 `[语法] ... zz-syntax-probe.mjs`
Remove-Item scripts/common/lib/zz-syntax-probe.mjs
Set-Content -Encoding ascii scripts/common/lib/zz-syntax-probe.test.mjs 'const ='
npm run check
# 期望：exit 1；失败来自 ② 段（`# fail` / `not ok`），不是 `[语法] ... zz-syntax-probe.test.mjs`
Remove-Item scripts/common/lib/zz-syntax-probe.test.mjs
npm run check
# 期望：末行 `check 全部通过`
```

- [ ] **Step 2: 各专项**

```powershell
node scripts/dev-workflow/checks/check-gate-record.mjs
node scripts/dev-workflow/checks/check-current-plans.mjs
node scripts/dev-workflow/checks/scope-sweep.mjs --check
node scripts/agent-modeling/checks/check-command-layer.mjs
node scripts/agent-modeling/checks/check-before-after.mjs
node scripts/rule-eval/checks/check-exec-submissions.mjs
node scripts/rule-eval/checks/check-machine-paths.mjs
node scripts/common/checks/check-model-prose.mjs
node scripts/common/checks/check-skill-criteria.mjs
node scripts/common/checks/check-markdown-generation.mjs
node scripts/common/checks/check-skill-dir-single-source.mjs
node scripts/docs-placement/doc/doc-name.mjs --check docs
npm run agents:check
npm run agents:baseline:check
npm run rules:check
npm run rules:baseline:check
```

Expected: 全部 exit 0；首行/末行契约与 spec §9 一致。

> **执行前置（scope-sweep）**：`scope-sweep --check` 依赖 `.session/reviews/<当次>/impact-sheet.md`。当前仓的 impact-sheet 早于被扫文件（2026-11-14 vs `skills/dev-workflow/references/stage-2b-plan-gate.md` 的 2026-11-27 mtime），会报「impact-sheet 早于被扫文件」。执行时按 dev-workflow R8 补当次 impact-sheet，或用 `--impact <path>` 显式指定；本 plan 不迁 `.session`，也不改历史 impact-sheet。

- [ ] **Step 3: 指纹 / 生成物 / 历史边界**

```powershell
node --test scripts/rule-eval/lib/generator-fingerprint.test.mjs
git diff -U0 -- agents rules tools/docgen/models/rules/jsons
git diff --name-only -- docs | rg -v "scripts-ownership-regroup"
rg -c "scripts/(checks|eval|lib|doc|tools)/" docs
rg -c "scripts/eval/rule-report.mjs" tools/docgen/models/rules/jsons/evidence-before-conclusion/execution/deviations.json
git status --porcelain .session
```

Expected:
- `generator-fingerprint.test.mjs` 绿（TC-052）；
- 生成物 diff 只允许路径字符串（TC-059）；
- `git diff --name-only -- docs | rg -v "scripts-ownership-regroup"` 为空（TC-080）；
- `docs` 旧路径计数 > 0（TC-079：历史记录保留是正常的）；
- `deviations.json` 旧路径计数 ≥1（TC-055：历史账保留）；
- `git status --porcelain .session` 为空（TC-081：`.session` 零改动）。

- [ ] **Step 4: 旧路径清零**

Run: `rg -n "scripts/(checks|doc|eval|lib|tools)/" skills tools package.json skilldependencies scripts --glob '!docs/**' --glob '!**/deviations.json' --glob '!**/*.test.mjs'`
Expected: 0 命中。

- [ ] **Step 5: 根推导单源**

Run: `rg -n -e "resolve\\(HERE, '\\.\\.', '\\.\\.'" -e "resolve\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" -e "join\\(HERE, '\\.\\.', '\\.\\.'" -e "join\\(dirname\\(fileURLToPath\\(import\\.meta\\.url\\)\\), '\\.\\.', '\\.\\.'" scripts --glob '!**/*.test.mjs'`
Expected: 除 `scripts/common/lib/repo-root.mjs` 外 0 命中（至少两个 `'..'`；不误抓 `check-all.mjs:37` 的单层 `'..'`）。

- [ ] **Step 6: 回滚验证（三批）**

```powershell
$b1 = (Get-Content tmp/batch1.sha).Trim()
$b2 = (Get-Content tmp/batch2.sha).Trim()
$b3 = (Get-Content tmp/batch3.sha).Trim()
git revert --no-edit $b3; npm run check
git revert --no-edit $b2; npm run check
git revert --no-edit $b1; npm run check
```

Expected: 每次 revert 后 `npm run check` 末行 `check 全部通过`（TC-046 / TC-048）。恢复：对三次 revert 生成的 commit 再各做一次 `git revert`（默认安全路径），或按用户指示用 `git reset --hard tmp/batch3.sha`；不在本 plan 自动执行 reset。

- [ ] **Step 7: 写 gate-record**

在 `docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md` 落 ③ 行：六列齐，`核了什么` 贴 `npm run check` 末行 + `git status --short` 摘要；跑 `node scripts/dev-workflow/checks/check-gate-record.mjs`，末行 `gate-record ok`。

- [ ] **Step 8: 提交**

```powershell
git add docs/devworkflows/20261127114835-scripts-ownership-regroup/gate-record.md
git commit -m "docs(devworkflows): record scripts ownership regroup verification"
```

---

## Task 12: 交付审计

**Files:**
- Create: `docs/reports/review/2026-11-27-scripts-ownership-regroup/delivery-audit.md`（由 `reviewer-audit` 写）

- [ ] **Step 1: 派 `reviewer-audit`**

审计范围 = 本 plan 的实现结果 + 对 spec / testcase 的承接。要求：
- 按 `spec-testcase-gate` 五条逐条勾选并留证据（文件存在 / 独立性声明 / 五要素与负例比例 / spec 外链 / 开卷清单或 na）。
- P0 / P1 清零；P2 逐条处置结论；
- 核对 §9 的 AC-01..AC-20 与 testcase 的 TC 覆盖；
- 核对 `check-all` 全绿、旧路径清零、指纹留痕。

- [ ] **Step 2: 修 P0 / P1 后复审**

按审计结论修 plan 实现；复审直到 P0 / P1 = 0。

- [ ] **Step 3: 收口**

把审计结果写入 `delivery-audit.md`；更新 gate-record ④ / ⑤ 行。

---

## Risks & Rollback

| 风险 | 处置 |
|---|---|
| 指纹变化导致 rule-eval 误判 | Task 8 Step 6 按 G0.5 处理；gate-record 留痕 |
| 生成物 / 基线漂移 | Task 11 Step 2 的 `agents:check` / `rules:check` / baseline check；差异只允许路径字符串 |
| 历史 docs 旧路径仍在 | 验收只清零活目录；`docs/**` 与 `deviations.json` 按历史保留 |
| 单源守卫自指 | Task 4 Step 5 同批改脚本与夹具；Task 10 L6 自豁免 |
| 测试相对路径 | Task 1 的 `repo-root` + Task 3/6/7 的根推导改造 |
| ① 段扩到 scripts 暴露存量语法错 | Task 4 Step 3 的 ① 段改造 + 语法探针；有错先修 |
| `check-migration-contract.test.mjs` 过时 | Task 4 Step 5 保留并改 `repo-root` |
| 批次回滚 | 每批一个 commit；`tmp/batch{1,2,3}.sha` 记录；`git revert` 后 `npm run check` 必须绿（Task 11 Step 6） |

---

## Appendix A: `tmp/moves.json`

> 98 对（旧 → 新）；`check-all.mjs` 不动。写入 `tmp/moves.json` 后校验 `length===98`、目标唯一。

```json
[
  { "from": "scripts/lib/cli.mjs", "to": "scripts/common/lib/cli.mjs" },
  { "from": "scripts/lib/intake.mjs", "to": "scripts/common/lib/intake.mjs" },
  { "from": "scripts/lib/intake.test.mjs", "to": "scripts/common/lib/intake.test.mjs" },
  { "from": "scripts/lib/json.mjs", "to": "scripts/common/lib/json.mjs" },
  { "from": "scripts/lib/md-table.mjs", "to": "scripts/common/lib/md-table.mjs" },
  { "from": "scripts/lib/scan.mjs", "to": "scripts/common/lib/scan.mjs" },
  { "from": "scripts/lib/scan.test.mjs", "to": "scripts/common/lib/scan.test.mjs" },
  { "from": "scripts/checks/skill-dir.mjs", "to": "scripts/common/checks/skill-dir.mjs" },
  { "from": "scripts/checks/check-skill-dir-single-source.mjs", "to": "scripts/common/checks/check-skill-dir-single-source.mjs" },
  { "from": "scripts/checks/check-skill-dir-single-source.test.mjs", "to": "scripts/common/checks/check-skill-dir-single-source.test.mjs" },
  { "from": "scripts/checks/check-model-prose.mjs", "to": "scripts/common/checks/check-model-prose.mjs" },
  { "from": "scripts/checks/check-model-prose.test.mjs", "to": "scripts/common/checks/check-model-prose.test.mjs" },
  { "from": "scripts/checks/check-skill-criteria.mjs", "to": "scripts/common/checks/check-skill-criteria.mjs" },
  { "from": "scripts/checks/check-skill-criteria.test.mjs", "to": "scripts/common/checks/check-skill-criteria.test.mjs" },
  { "from": "scripts/checks/check-markdown-generation.mjs", "to": "scripts/common/checks/check-markdown-generation.mjs" },
  { "from": "scripts/checks/check-markdown-generation.test.mjs", "to": "scripts/common/checks/check-markdown-generation.test.mjs" },
  { "from": "scripts/checks/test-skip-allowlist.mjs", "to": "scripts/common/checks/test-skip-allowlist.mjs" },
  { "from": "scripts/checks/check-observable.test.mjs", "to": "scripts/common/checks/check-observable.test.mjs" },
  { "from": "scripts/checks/check-migration-contract.test.mjs", "to": "scripts/common/checks/check-migration-contract.test.mjs" },
  { "from": "scripts/doc/md-table.mjs", "to": "scripts/common/doc/md-table.mjs" },
  { "from": "scripts/doc/md-table.test.mjs", "to": "scripts/common/doc/md-table.test.mjs" },
  { "from": "scripts/tools/search.mjs", "to": "scripts/common/tools/search.mjs" },
  { "from": "scripts/tools/search.test.mjs", "to": "scripts/common/tools/search.test.mjs" },
  { "from": "scripts/checks/check-plan.mjs", "to": "scripts/dev-workflow/checks/check-plan.mjs" },
  { "from": "scripts/checks/check-plan.test.mjs", "to": "scripts/dev-workflow/checks/check-plan.test.mjs" },
  { "from": "scripts/checks/check-gate-record.mjs", "to": "scripts/dev-workflow/checks/check-gate-record.mjs" },
  { "from": "scripts/checks/check-gate-record.test.mjs", "to": "scripts/dev-workflow/checks/check-gate-record.test.mjs" },
  { "from": "scripts/checks/check-current-plans.mjs", "to": "scripts/dev-workflow/checks/check-current-plans.mjs" },
  { "from": "scripts/checks/check-current-plans.test.mjs", "to": "scripts/dev-workflow/checks/check-current-plans.test.mjs" },
  { "from": "scripts/checks/scope-sweep.mjs", "to": "scripts/dev-workflow/checks/scope-sweep.mjs" },
  { "from": "scripts/checks/scope-sweep.test.mjs", "to": "scripts/dev-workflow/checks/scope-sweep.test.mjs" },
  { "from": "scripts/checks/check-command-layer.mjs", "to": "scripts/agent-modeling/checks/check-command-layer.mjs" },
  { "from": "scripts/checks/check-before-after.mjs", "to": "scripts/agent-modeling/checks/check-before-after.mjs" },
  { "from": "scripts/checks/check-exec-submissions.mjs", "to": "scripts/rule-eval/checks/check-exec-submissions.mjs" },
  { "from": "scripts/checks/check-exec-submissions.test.mjs", "to": "scripts/rule-eval/checks/check-exec-submissions.test.mjs" },
  { "from": "scripts/checks/check-machine-paths.mjs", "to": "scripts/rule-eval/checks/check-machine-paths.mjs" },
  { "from": "scripts/checks/check-machine-paths.test.mjs", "to": "scripts/rule-eval/checks/check-machine-paths.test.mjs" },
  { "from": "scripts/checks/rule-questions-gate.mjs", "to": "scripts/rule-eval/checks/rule-questions-gate.mjs" },
  { "from": "scripts/checks/rule-questions-gate.test.mjs", "to": "scripts/rule-eval/checks/rule-questions-gate.test.mjs" },
  { "from": "scripts/eval/rule-audit-lite.mjs", "to": "scripts/rule-eval/eval/rule-audit-lite.mjs" },
  { "from": "scripts/eval/rule-baseline.mjs", "to": "scripts/rule-eval/eval/rule-baseline.mjs" },
  { "from": "scripts/eval/rule-baseline.test.mjs", "to": "scripts/rule-eval/eval/rule-baseline.test.mjs" },
  { "from": "scripts/eval/rule-clean.mjs", "to": "scripts/rule-eval/eval/rule-clean.mjs" },
  { "from": "scripts/eval/rule-clean.test.mjs", "to": "scripts/rule-eval/eval/rule-clean.test.mjs" },
  { "from": "scripts/eval/rule-cross.mjs", "to": "scripts/rule-eval/eval/rule-cross.mjs" },
  { "from": "scripts/eval/rule-cross-ingest.test.mjs", "to": "scripts/rule-eval/eval/rule-cross-ingest.test.mjs" },
  { "from": "scripts/eval/rule-eval-session.mjs", "to": "scripts/rule-eval/eval/rule-eval-session.mjs" },
  { "from": "scripts/eval/rule-eval-session.test.mjs", "to": "scripts/rule-eval/eval/rule-eval-session.test.mjs" },
  { "from": "scripts/eval/rule-eval-status.mjs", "to": "scripts/rule-eval/eval/rule-eval-status.mjs" },
  { "from": "scripts/eval/rule-eval-status.test.mjs", "to": "scripts/rule-eval/eval/rule-eval-status.test.mjs" },
  { "from": "scripts/eval/rule-exec.mjs", "to": "scripts/rule-eval/eval/rule-exec.mjs" },
  { "from": "scripts/eval/rule-exec.test.mjs", "to": "scripts/rule-eval/eval/rule-exec.test.mjs" },
  { "from": "scripts/eval/rule-exec-intake.test.mjs", "to": "scripts/rule-eval/eval/rule-exec-intake.test.mjs" },
  { "from": "scripts/eval/rule-questions.mjs", "to": "scripts/rule-eval/eval/rule-questions.mjs" },
  { "from": "scripts/eval/rule-questions.test.mjs", "to": "scripts/rule-eval/eval/rule-questions.test.mjs" },
  { "from": "scripts/eval/rule-report.mjs", "to": "scripts/rule-eval/eval/rule-report.mjs" },
  { "from": "scripts/eval/rule-report.test.mjs", "to": "scripts/rule-eval/eval/rule-report.test.mjs" },
  { "from": "scripts/eval/rule-report-index.mjs", "to": "scripts/rule-eval/eval/rule-report-index.mjs" },
  { "from": "scripts/eval/rule-report-index.test.mjs", "to": "scripts/rule-eval/eval/rule-report-index.test.mjs" },
  { "from": "scripts/eval/rule-run.mjs", "to": "scripts/rule-eval/eval/rule-run.mjs" },
  { "from": "scripts/eval/rule-run.test.mjs", "to": "scripts/rule-eval/eval/rule-run.test.mjs" },
  { "from": "scripts/eval/rules-apply.mjs", "to": "scripts/rule-eval/eval/rules-apply.mjs" },
  { "from": "scripts/eval/rules-apply.test.mjs", "to": "scripts/rule-eval/eval/rules-apply.test.mjs" },
  { "from": "scripts/eval/wrap-answer.mjs", "to": "scripts/rule-eval/eval/wrap-answer.mjs" },
  { "from": "scripts/eval/wrap-answer.test.mjs", "to": "scripts/rule-eval/eval/wrap-answer.test.mjs" },
  { "from": "scripts/lib/anchor-form.mjs", "to": "scripts/rule-eval/lib/anchor-form.mjs" },
  { "from": "scripts/lib/deviations.mjs", "to": "scripts/rule-eval/lib/deviations.mjs" },
  { "from": "scripts/lib/deviations.test.mjs", "to": "scripts/rule-eval/lib/deviations.test.mjs" },
  { "from": "scripts/lib/fact-check.mjs", "to": "scripts/rule-eval/lib/fact-check.mjs" },
  { "from": "scripts/lib/fact-check.test.mjs", "to": "scripts/rule-eval/lib/fact-check.test.mjs" },
  { "from": "scripts/lib/format-spec.mjs", "to": "scripts/rule-eval/lib/format-spec.mjs" },
  { "from": "scripts/lib/generator-fingerprint.mjs", "to": "scripts/rule-eval/lib/generator-fingerprint.mjs" },
  { "from": "scripts/lib/generator-fingerprint.test.mjs", "to": "scripts/rule-eval/lib/generator-fingerprint.test.mjs" },
  { "from": "scripts/lib/handoff.mjs", "to": "scripts/rule-eval/lib/handoff.mjs" },
  { "from": "scripts/lib/handoff.test.mjs", "to": "scripts/rule-eval/lib/handoff.test.mjs" },
  { "from": "scripts/lib/obligations.mjs", "to": "scripts/rule-eval/lib/obligations.mjs" },
  { "from": "scripts/lib/paths.mjs", "to": "scripts/rule-eval/lib/paths.mjs" },
  { "from": "scripts/lib/proc-lock.mjs", "to": "scripts/rule-eval/lib/proc-lock.mjs" },
  { "from": "scripts/lib/proc-lock.test.mjs", "to": "scripts/rule-eval/lib/proc-lock.test.mjs" },
  { "from": "scripts/lib/report-dirs.mjs", "to": "scripts/rule-eval/lib/report-dirs.mjs" },
  { "from": "scripts/lib/rule-eval-session.mjs", "to": "scripts/rule-eval/lib/rule-eval-session.mjs" },
  { "from": "scripts/lib/rule-eval-session.test.mjs", "to": "scripts/rule-eval/lib/rule-eval-session.test.mjs" },
  { "from": "scripts/lib/rule-eval-state.mjs", "to": "scripts/rule-eval/lib/rule-eval-state.mjs" },
  { "from": "scripts/lib/rule-eval-state.test.mjs", "to": "scripts/rule-eval/lib/rule-eval-state.test.mjs" },
  { "from": "scripts/lib/run-id.mjs", "to": "scripts/rule-eval/lib/run-id.mjs" },
  { "from": "scripts/lib/session.mjs", "to": "scripts/rule-eval/lib/session.mjs" },
  { "from": "scripts/lib/slots.mjs", "to": "scripts/rule-eval/lib/slots.mjs" },
  { "from": "scripts/lib/slots.test.mjs", "to": "scripts/rule-eval/lib/slots.test.mjs" },
  { "from": "scripts/lib/stability.mjs", "to": "scripts/rule-eval/lib/stability.mjs" },
  { "from": "scripts/lib/stability.test.mjs", "to": "scripts/rule-eval/lib/stability.test.mjs" },
  { "from": "scripts/lib/timing.mjs", "to": "scripts/rule-eval/lib/timing.mjs" },
  { "from": "scripts/lib/timing.test.mjs", "to": "scripts/rule-eval/lib/timing.test.mjs" },
  { "from": "scripts/doc/doc-name.mjs", "to": "scripts/docs-placement/doc/doc-name.mjs" },
  { "from": "scripts/doc/doc-name.test.mjs", "to": "scripts/docs-placement/doc/doc-name.test.mjs" },
  { "from": "scripts/doc/doc-rename.mjs", "to": "scripts/docs-placement/doc/doc-rename.mjs" },
  { "from": "scripts/doc/doc-rename.test.mjs", "to": "scripts/docs-placement/doc/doc-rename.test.mjs" },
  { "from": "scripts/doc/doc-migrate-stamps.mjs", "to": "scripts/docs-placement/doc/doc-migrate-stamps.mjs" },
  { "from": "scripts/doc/doc-migrate-stamps.test.mjs", "to": "scripts/docs-placement/doc/doc-migrate-stamps.test.mjs" }
]
```

## Appendix B: 验证矩阵（plan task ↔ testcase）

| TC | 主 Task / Step |
|---|---|
| TC-001 | Task 2 Step 6、Task 11 Step 3 |
| TC-002 | Task 8 Step 8、Task 11 Step 3 |
| TC-003 | Task 10 Step 1、Step 3 |
| TC-004 | Task 10 Step 1、Step 3 |
| TC-005 | Task 10 Step 1 |
| TC-006 | Task 10 Step 1 |
| TC-007 | Task 10 Step 1 |
| TC-008 | Task 10 Step 1 |
| TC-009 | Task 10 Step 1 |
| TC-010 | Task 10 Step 1 |
| TC-011 | Task 10 Step 1 |
| TC-012 | Task 10 Step 1 |
| TC-013 | Task 10 Step 1 |
| TC-014 | Task 10 Step 1 |
| TC-015 | Task 10 Step 1 |
| TC-016 | Task 10 Step 1 |
| TC-017 | Task 10 Step 1 |
| TC-018 | Task 10 Step 1 |
| TC-019 | Task 10 Step 1 |
| TC-020 | Task 10 Step 1 |
| TC-021 | Task 10 Step 1 |
| TC-022 | Task 1 Step 1-4 |
| TC-023 | Task 1 Step 3-4 |
| TC-024 | Task 1 Step 1-4 |
| TC-025 | Task 1 Step 1-4 |
| TC-026 | Task 1 Step 1-4 |
| TC-027 | Task 6 Step 2、Task 11 Step 5 |
| TC-028 | Task 11 Step 5（元证据，不计入验收） |
| TC-029 | Task 6 Step 2、Task 10 Step 1 |
| TC-030 | Task 11 Step 1 |
| TC-031 | Task 4 Step 3 |
| TC-032 | Task 4 Step 3、Task 11 Step 1 |
| TC-033 | Task 11 Step 1a |
| TC-034 | Task 5 Step 9、Task 11 Step 2 |
| TC-035 | Task 7 Step 3、Task 8 Step 4 |
| TC-036 | Task 10 Step 4 |
| TC-037 | Task 11 Step 4 |
| TC-038 | Task 4 Step 4、Task 5 Step 4、Task 8 Step 3、Task 9 Step 3 |
| TC-039 | Task 5 Step 9、Task 8 Step 10、Task 9 Step 6 |
| TC-040 | Task 8 Step 5、Task 9 Step 3 |
| TC-041 | Task 8 Step 3 |
| TC-042 | Task 8 Step 3、Task 9 Step 3 |
| TC-043 | Task 5 Step 9 |
| TC-044 | Task 8 Step 10 |
| TC-045 | Task 10 Step 4、Step 6 |
| TC-046 | Task 11 Step 6 |
| TC-047 | Task 5 Step 10、Task 8 Step 11、Task 10 Step 6 |
| TC-048 | Task 10 Step 1（批 3 后临时根；批 1 不适用，见 A-12） |
| TC-049 | Task 8 Step 4 |
| TC-050 | Task 8 Step 6 |
| TC-051 | Task 8 Step 6 |
| TC-052 | Task 8 Step 8 |
| TC-053 | Task 8 Step 8 |
| TC-054 | Task 8 Step 5 |
| TC-055 | Task 8 Step 8、Task 11 Step 3 |
| TC-056 | Task 8 Step 8 |
| TC-057 | Task 10 Step 4、Task 11 Step 2 |
| TC-058 | Task 8 Step 10 |
| TC-059 | Task 8 Step 8、Task 11 Step 3 |
| TC-060 | Task 8 Step 8 |
| TC-061 | Task 5 Step 9、Task 11 Step 2 |
| TC-062 | Task 5 Step 8、Task 11 Step 2 |
| TC-063 | Task 7 Step 5、Task 11 Step 2 |
| TC-064 | Task 8 Step 9 |
| TC-065 | Task 9 Step 5 |
| TC-066 | Task 3 Step 4 |
| TC-067 | Task 4 Step 8 |
| TC-068 | Task 4 Step 5 |
| TC-069 | Task 4 Step 5 |
| TC-070 | Task 4 Step 5、Step 7 |
| TC-071 | Task 5 Step 5 |
| TC-072 | Task 8 Step 5 |
| TC-073 | Task 8 Step 5 |
| TC-074 | Task 8 Step 5 |
| TC-075 | Task 10 Step 5 |
| TC-076 | Task 11 Step 2 |
| TC-077 | Task 2 Step 6 |
| TC-078 | Task 11 Step 4 |
| TC-079 | Task 11 Step 3 |
| TC-080 | Task 11 Step 3 |
| TC-081 | Task 11 Step 3 |
| TC-082 | Task 4 Step 6、Task 5 Step 8、Task 7 Step 5、Task 8 Step 9 |
| TC-083 | Task 4 Step 6 |
| TC-084 | Task 10 Step 1 |
| TC-085 | Task 12 Step 1 |

---

## Self-Review

- **Spec coverage:** F-01 由 §4 + mapping 覆盖；F-02 Task 1/3/6/7；F-03 Task 3；F-04 Task 4；F-05 Task 4；F-06 Task 4；F-07 Task 5；F-08 Task 5；F-09 Task 7；F-10 Task 8；F-11 Task 6；F-12 Task 9；F-13 Task 4/5/6/7/8/9；F-14 Task 8;F-15 Task 10；F-16 Task 3–11。
- **Placeholder scan:** 本 plan 的每个代码块都是可执行内容；移动清单见 Appendix A；未写「类似 Task N」。
- **Type consistency:** `findRepoRoot` / `REPO` 在 Task 1 定义，Task 3/6/7/10 引用；`check-scripts-layout` 的 `E_*` 码与 spec §6.2/§8 一致。
