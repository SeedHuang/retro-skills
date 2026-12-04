# retro-skills 冗余与目录瘦身 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 抽出同形的 CLI 旗标解析、落地只读的未使用导出扫描器、并按书面清单完成目录瘦身与门禁接线，全程不改任何报错文案与退出码。

**Architecture:** 分两层：`scripts/common/lib/cli-args.mjs` 只做「token → 键值」；`scripts/common/checks/check-unused-exports.mjs` 只读扫描并用 baseline 降噪。目录侧只删仓库根 `rules/`，同时把 `scs` 的库路径指到 `output/rules`。门禁接线先观察期、转正另开任务。

**Tech Stack:** Node 22（原生 type-stripping）、TypeScript（仅用于 AST 解析）、`node:test`、`scs` 0.2.2。

**Spec:** `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md`

**Testcase:** `docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-testcase.md`

**PRD:** `docs/prd/20261204153013-retro-skills-redundancy-slimming.md`

## Global Constraints

- 报错文案与退出码逐字不变；迁移只允许「搬移」（PRD:135）。
- 不新增任何依赖（Q-2）；`typescript` 已在 `package.json:59`。
- 扫描器只读：除 `--out` 外不写盘；不 require / 不 import 被扫文件。
- `file` 字段一律「相对 `--root` 的路径，`/` 分隔」（spec §5.3、假设 A-3）。
- 每批删除 ≤10 个对象，一个批次一个提交。
- **提交信息统一格式**：`B<n>[.<m>]: <动宾> <k> 个文件`（正则 `/^B[0-6](\.\d+)?: .*\d+ 个文件/`，与 TC-R10-01 同口径）。
- 不删归档目录：`docs/handoffs/`、`docs/after/`、`docs/superpowers/plans/`、`data/docgen/definitions/`（PRD:19）。
- 总门禁判据：`npm run check` 末行 `check 全部通过`（`scripts/check-all.mjs:810`）。
- 待裁定项 T-1/T-2/T-3 不当定论：T-1 的 N 口径不写进任何判据；T-2 的 `stale` 不进验收；T-3 的观察期只要求「能出示证据」。

---

### Task 0: B0 基线冻结

**Files:**
- Create: `docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json`
- Create: `tmp/b0-check.log`（过程留档，`tmp/` 已在 `.gitignore:29`）

**Interfaces:**
- Produces: 留档 schema `{ "headSha": string, "counts": { "handoffs": number, "after": number, "plans": number } }`，**供 TC-R9-01（R9 归档未减少）读取**。

- [ ] **Step 1: 取 HEAD 与三目录计数**

Run:
```powershell
git rev-parse HEAD
(Get-ChildItem docs/handoffs -Filter *.md).Count
(Get-ChildItem docs/after -Filter *.md).Count
(Get-ChildItem docs/superpowers/plans -Filter *.md).Count
```
Expected: 四行输出；后三行为 114 / 22 / 82（以实际值为准）。

- [ ] **Step 2: 写留档文件**

```json
{
  "headSha": "<Step 1 的第一个输出>",
  "counts": { "handoffs": 114, "after": 22, "plans": 82 }
}
```
注：`counts` 只数 `*.md`；`docs/superpowers/plans/current.json` 不计（spec §6 S0）。

- [ ] **Step 3: 记录门禁基线**

Run:
```powershell
npm run check *> tmp/b0-check.log; $LASTEXITCODE
```
Expected: `0`；日志末行含 `check 全部通过`。

- [ ] **Step 4: 提交**

```bash
git add docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json
git commit -m "B0: 冻结基线（HEAD 与三目录计数） 1 个文件"
```

**完成判据**：留档文件三个计数为整数；日志末行 `check 全部通过`。
**回滚**：`git revert <B0 sha>`。

---

### Task 1: 新增 `parseFlags` 并迁移 md-table

**Files:**
- Create: `scripts/common/lib/cli-args.mjs`
- Modify: `scripts/common/doc/md-table.mjs:11-29`
- Test: `scripts/common/doc/md-table.test.mjs`

**Interfaces:**
- Produces: `parseFlags(argv, spec, onError, { bool?, equals? }) → Record<string, string|boolean>`；`throw onError(msg)` 原样抛出错误对象（不改 `code`/`exitCode`）。
- Consumes: 无。

- [ ] **Step 1: 补断言并确认测试确实执行**

在 `scripts/common/doc/md-table.test.mjs` 末尾追加：
```js
test('--json 缺值 → exit 2 且文案逐字保留', () => {
  const r = spawnSync(process.execPath, [CLI, '--json', '--out', 'x'], { encoding: 'utf8' })
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--json 缺值/)
})
```

- [ ] **Step 2: 跑测试**

Run:
```powershell
node --test --test-reporter=tap scripts/common/doc/md-table.test.mjs
```
Expected: `# fail 0`（该断言对现实现即成立，作为迁移后的守卫）。

- [ ] **Step 3: 新建 helper**

`scripts/common/lib/cli-args.mjs`：
```js
// 严格旗标解析：只做「token → 键值」一层；错误对象由调用方 onError 产出，helper 原样抛出。
// 不判重复/互斥/必填：各命令的码值与文案是单源，留在调用方。
export function parseFlags(argv, spec, onError, { bool = [], equals = [] } = {}) {
  const out = {}
  const valueOf = (i, flag) => {
    const v = argv[i + 1]
    if (v === undefined || v === '' || v.startsWith('--')) throw onError(`${flag} 缺值`)
    return v
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    const eqFlag = equals.find((f) => a.startsWith(`${f}=`))
    if (eqFlag) {
      out[spec[eqFlag]] = a.slice(eqFlag.length + 1)
      continue
    }
    const key = spec[a]
    if (!key) throw onError(`未知参数：${a}`)
    if (bool.includes(a)) {
      out[key] = true
      continue
    }
    out[key] = valueOf(i++, a)
  }
  return out
}
```

- [ ] **Step 4: 换掉 md-table 的 `parseArgs`**

增加导入：
```js
import { parseFlags } from '../lib/cli-args.mjs'
```
替换 `parseArgs`：
```js
function parseArgs(argv) {
  const o = parseFlags(argv, { '--json': 'json', '--out': 'out' }, (msg) => fail(2, msg))
  if (!o.json) throw fail(2, '必须给 --json <文件>')
  return o
}
```

- [ ] **Step 5: 跑测试**

Run:
```powershell
node --test --test-reporter=tap scripts/common/doc/md-table.test.mjs
```
Expected: `# fail 0`。

- [ ] **Step 6: 提交**

```bash
git add scripts/common/lib/cli-args.mjs scripts/common/doc/md-table.mjs scripts/common/doc/md-table.test.mjs
git commit -m "B4: 抽出 parseFlags 并迁移 md-table 3 个文件"
```

**完成判据**：`rg -n "valueOf" scripts/common/doc/md-table.mjs` 零命中；定向测试全绿。
**回滚**：`git revert <sha>`。

---

### Task 2: 迁移 `rule-eval-session`

**Files:**
- Modify: `scripts/rule-eval/eval/rule-eval-session.mjs:7-35`
- Test: `scripts/rule-eval/eval/rule-eval-session.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `parseFlags`。
- Produces: 无新接口；文案与退出码不变。

- [ ] **Step 1: 补断言**

```js
test('未知参数 → exit 2 且文案逐字保留', () => {
  const r = runCli(['list', '--bogus'])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /未知参数：--bogus/)
})
```

- [ ] **Step 2: 跑测试**

Run:
```powershell
node --test --test-reporter=tap scripts/rule-eval/eval/rule-eval-session.test.mjs
```
Expected: 全绿。

- [ ] **Step 3: 换实现**

增加导入：
```js
import { parseFlags } from '../../common/lib/cli-args.mjs'
```
替换 `parseArgs`：
```js
function parseArgs(argv) {
  const flags = parseFlags(argv, {
    '--rule': 'rule',
    '--model': 'model',
    '--session': 'session',
    '--status': 'status',
    '--report': 'report',
    '--lock-id': 'lockId',
    '--root': 'root',
  }, (msg) => fail(2, msg))
  const o = { root: REPO, rule: null, model: null, session: null, status: null, report: undefined, lockId: null, ...flags }
  o.root = resolve(o.root)
  for (const [label, v] of [['--rule', o.rule], ['--model', o.model], ['--session', o.session]]) {
    if (v !== null && v !== undefined && !SAFE_ID.test(v)) throw fail(2, `${label} 只允许字母、数字、点、下划线、连字符：${v}`)
  }
  return o
}
```
说明：`main` 里已有 `parseArgs(argv.slice(1))`（`scripts/rule-eval/eval/rule-eval-session.mjs:41`），子命令已先剥离，符合 spec §5.1「旗标段边界」。

- [ ] **Step 4: 跑测试**

Run:
```powershell
node --test --test-reporter=tap scripts/rule-eval/eval/rule-eval-session.test.mjs
```
Expected: `# fail 0`。

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-eval/eval/rule-eval-session.mjs scripts/rule-eval/eval/rule-eval-session.test.mjs
git commit -m "B4.1: 迁移 rule-eval-session 2 个文件"
```

**完成判据**：`valueOf` 零命中；测试全绿。
**回滚**：`git revert <sha>`。

---

### Task 3: 迁移 `rule-eval-status`（equals + 专属码）

**Files:**
- Modify: `scripts/rule-eval/eval/rule-eval-status.mjs:15-52`
- Test: `scripts/rule-eval/eval/rule-eval-status.test.mjs`

**Interfaces:**
- Consumes: Task 1 的 `parseFlags`（`bool`、`equals`）。
- Produces: `'bad_arg'` / `'conflict'` / `'empty_rules'` / `'bad_staleness'` / `'missing_rule'` 码与文案保持原样。

- [ ] **Step 1: 补断言**

```js
test('--report-staleness= 形态 + 专属码', () => {
  const bad = runCli(['--rule', 'evidence-before-conclusion', '--report-staleness=bogus', '--json'])
  assert.equal(bad.status, 2)
  assert.equal(JSON.parse(bad.stdout).error.code, 'bad_staleness')
  const ok = runCli(['--rule', 'evidence-before-conclusion', '--report-staleness=existence', '--json'])
  assert.equal(ok.status, 0)
})

test('--rule 与 --rules 互斥 → conflict；空项 → empty_rules', () => {
  const a = runCli(['--rule', 'evidence-before-conclusion', '--rules', 'evidence-before-conclusion', '--json'])
  assert.equal(a.status, 2)
  assert.equal(JSON.parse(a.stdout).error.code, 'conflict')
  const b = runCli(['--rules', 'a,,b', '--json'])
  assert.equal(b.status, 2)
  assert.equal(JSON.parse(b.stdout).error.code, 'empty_rules')
})
```

- [ ] **Step 2: 跑测试**

Run:
```powershell
node --test --test-reporter=tap scripts/rule-eval/eval/rule-eval-status.test.mjs
```
Expected: 全绿。

- [ ] **Step 3: 换实现**

增加导入：
```js
import { parseFlags } from '../../common/lib/cli-args.mjs'
```
替换 `parseArgs`：
```js
function parseArgs(argv) {
  const flags = parseFlags(argv, {
    '--rule': 'rule',
    '--rules': 'rules',
    '--json': 'json',
    '--root': 'root',
    '--current-model': 'currentModel',
    '--report-staleness': 'staleness',
  }, (msg) => fail(2, msg, 'bad_arg'), { bool: ['--json'], equals: ['--report-staleness'] })
  const o = { root: REPO, rules: null, json: false, staleness: 'mtime', ...flags }
  if (flags.root !== undefined) o.root = resolve(flags.root)
  if (flags.currentModel !== undefined && !/^[A-Za-z0-9._-]{1,64}$/.test(flags.currentModel)) {
    throw fail(2, `--current-model 非法：需匹配 [A-Za-z0-9._-]{1,64}（收到 ${JSON.stringify(flags.currentModel)}）`, 'bad_arg')
  }
  if (flags.rule !== undefined && flags.rules !== undefined) throw fail(2, '--rule 与 --rules 不能同时给', 'conflict')
  if (flags.rule !== undefined) {
    o.rules = [flags.rule]
  } else if (flags.rules !== undefined) {
    if (!flags.rules.trim()) throw fail(2, '--rules 不能为空', 'empty_rules')
    const parts = flags.rules.split(',').map((s) => s.trim())
    if (parts.some((s) => s === '')) throw fail(2, '--rules 不能含空项', 'empty_rules')
    o.rules = [...new Set(parts)]
  } else {
    throw fail(2, '必须给 --rule 或 --rules', 'missing_rule')
  }
  if (!['mtime', 'existence'].includes(o.staleness)) throw fail(2, `--report-staleness 只认 mtime / existence（收到 ${o.staleness}）`, 'bad_staleness')
  return o
}
```
已知口径差：`--current-model` 的合法性校验由「循环内」移到「解析后」，当同一命令行同时出现非法 `--current-model` 与未知旗标时，先报「未知参数」而非「`--current-model` 非法」。文案与码不变，仅错误优先级不保证逐条一致；不写断言锁定该顺序。

- [ ] **Step 4: 跑三份定向测试**

Run:
```powershell
node --test --test-reporter=tap scripts/common/doc/md-table.test.mjs scripts/rule-eval/eval/rule-eval-session.test.mjs scripts/rule-eval/eval/rule-eval-status.test.mjs
```
Expected: `# fail 0`（V-3）。

- [ ] **Step 5: 提交**

```bash
git add scripts/rule-eval/eval/rule-eval-status.mjs scripts/rule-eval/eval/rule-eval-status.test.mjs
git commit -m "B4.2: 迁移 rule-eval-status 2 个文件"
```

**完成判据**：三份测试全绿；三份生产文件 `valueOf` 零命中；`git diff` 中报错字符串逐字未变。
**回滚**：`git revert <sha>`。

---

### Task 4: 未使用导出扫描器

**Files:**
- Create: `scripts/common/checks/check-unused-exports.mjs`
- Create: `data/quality/unused-exports-baseline.json`

**Interfaces:**
- Consumes: `parseFlags`（Task 1）、`REPO`（`scripts/common/lib/repo-root.mjs`）。
- Produces: CLI `--root/--baseline/--out/--strict`；输出 JSON `{ scannedFiles, candidates[], kept[], registered[], stale[] }`；退出码 0 / 1（strict 超限）/ 2（用法、IO、超时）。

- [ ] **Step 1: 先写空 baseline**

`data/quality/unused-exports-baseline.json`：
```json
[]
```

- [ ] **Step 2: 写扫描器**

`scripts/common/checks/check-unused-exports.mjs`：
```js
#!/usr/bin/env node
// 只读扫描：src/**/*.ts 中「零引用」的导出符号，供人工复核后删。
// 误报面（勿删本段）：非字面量动态 import()、经 output/ 字符串路径加载的符号、
// 只在 package.json 里以 node xxx.ts 直接执行的入口、barrel（index.ts）再导出的符号。
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import ts from 'typescript'
import { REPO } from '../lib/repo-root.mjs'
import { parseFlags } from '../lib/cli-args.mjs'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'

const DEFAULT_OUT = join(REPO, 'tmp', 'unused-exports.json')
const DEFAULT_BASELINE = join(REPO, 'data', 'quality', 'unused-exports-baseline.json')
const BUDGET_MS = 60_000
const START = Date.now()
const toPosix = (p) => p.split(sep).join('/')

function argError(msg) {
  const e = new Error(`InvalidArgs: ${msg}`)
  e.exitCode = 2
  return e
}

export function parseArgs(argv) {
  const o = parseFlags(argv, { '--root': 'root', '--baseline': 'baseline', '--out': 'out' }, argError, { bool: ['--strict'] })
  return {
    root: resolve(o.root ?? REPO),
    baseline: resolve(o.baseline ?? DEFAULT_BASELINE),
    out: resolve(o.out ?? DEFAULT_OUT),
    strict: o.strict === true,
  }
}

function walkExt(dir, ext, out) {
  if (!existsSync(dir)) return
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === '.git') continue
    const p = join(dir, ent.name)
    if (ent.isDirectory()) walkExt(p, ext, out)
    else if (ent.name.endsWith(ext)) out.push(p)
  }
}

function collectExports(text, abs) {
  const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const names = new Set()
  for (const st of sf.statements) {
    const mods = ts.canHaveModifiers(st) ? ts.getModifiers(st) ?? [] : []
    if (!mods.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue
    if (ts.isFunctionDeclaration(st) || ts.isClassDeclaration(st) || ts.isInterfaceDeclaration(st) || ts.isTypeAliasDeclaration(st) || ts.isEnumDeclaration(st)) {
      if (st.name) names.add(st.name.text)
    } else if (ts.isVariableStatement(st)) {
      for (const d of st.declarationList.declarations) if (ts.isIdentifier(d.name)) names.add(d.name.text)
    } else if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause)) {
      for (const el of st.exportClause.elements) names.add(el.name.text)
    }
  }
  return names
}

function collectTsRefs(text, abs) {
  const sf = ts.createSourceFile(abs, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)
  const refs = []
  const barrels = []
  let dynamic = false
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const spec = node.moduleSpecifier
      if (spec && ts.isStringLiteral(spec)) {
        const names = []
        const clause = ts.isImportDeclaration(node) ? node.importClause : null
        if (clause?.namedBindings) {
          if (ts.isNamespaceImport(clause.namedBindings)) names.push('*')
          else for (const el of clause.namedBindings.elements) names.push((el.propertyName ?? el.name).text)
        }
        if (ts.isExportDeclaration(node)) {
          if (node.exportClause && ts.isNamedExports(node.exportClause)) {
            for (const el of node.exportClause.elements) names.push((el.propertyName ?? el.name).text)
          } else {
            barrels.push(spec.text)
            return
          }
        }
        refs.push({ spec: spec.text, names })
      }
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      const arg = node.arguments[0]
      if (arg && ts.isStringLiteral(arg)) refs.push({ spec: arg.text, names: ['*'] })
      else dynamic = true
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return { refs, barrels, dynamic }
}

const LITERAL_RE = /(?:import|export)[\s\S]*?from\s*['"]([^'"]+)['"]|import\s*['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g
const DYNAMIC_RE = /import\(\s*(?!['"])/
const STRING_RE = /['"]([^'"]+)['"]/g

function collectMjsRefs(text) {
  const refs = []
  LITERAL_RE.lastIndex = 0
  let m
  while ((m = LITERAL_RE.exec(text))) refs.push({ spec: m[1] ?? m[2] ?? m[3], names: ['*'] })
  return { refs, dynamic: DYNAMIC_RE.test(text) }
}

function resolveSpec(fromAbs, spec) {
  if (!spec.startsWith('.')) return null
  const base = resolve(dirname(fromAbs), spec)
  for (const t of [base, `${base}.ts`, join(base, 'index.ts')]) {
    if (existsSync(t) && statSync(t).isFile()) return t
  }
  return null
}

function loadBaseline(file) {
  if (!existsSync(file)) {
    console.error(`[unused-exports] baseline 缺失，按空表处理：${file}`)
    return []
  }
  const rows = JSON.parse(readFileSync(file, 'utf8'))
  if (!Array.isArray(rows)) throw new Error('InvalidInput: baseline 顶层必须是数组')
  return rows
}

export function scan({ root }) {
  const files = []
  walkExt(join(root, 'src'), '.ts', files)
  const tsFiles = files.filter((p) => !p.endsWith('.d.ts'))
  const exportsByFile = new Map()
  for (const abs of tsFiles) exportsByFile.set(abs, collectExports(readFileSync(abs, 'utf8'), abs))

  const refs = new Map()
  const wild = new Set()
  const importedFiles = new Set()
  const barrelEdges = []
  const dynamicFiles = new Set()
  const addRef = (fromAbs, spec, names) => {
    const target = resolveSpec(fromAbs, spec)
    if (!target) return
    importedFiles.add(target)
    if (names.includes('*')) { wild.add(target); return }
    for (const n of names) refs.set(`${target}\0${n}`, true)
  }
  for (const abs of tsFiles) {
    const text = readFileSync(abs, 'utf8')
    const r = collectTsRefs(text, abs)
    for (const it of r.refs) addRef(abs, it.spec, it.names)
    for (const b of r.barrels) {
      const t = resolveSpec(abs, b)
      if (t) barrelEdges.push([abs, t])
    }
    if (r.dynamic) {
      STRING_RE.lastIndex = 0
      let m
      while ((m = STRING_RE.exec(text))) {
        const t = resolveSpec(abs, m[1])
        if (t) dynamicFiles.add(t)
      }
    }
  }
  const mjsFiles = []
  walkExt(join(root, 'scripts'), '.mjs', mjsFiles)
  const scriptTs = []
  walkExt(join(root, 'scripts'), '.ts', scriptTs)
  for (const abs of [...mjsFiles, ...scriptTs]) {
    const text = readFileSync(abs, 'utf8')
    if (abs.endsWith('.ts')) {
      const r = collectTsRefs(text, abs)
      for (const it of r.refs) addRef(abs, it.spec, it.names)
      for (const b of r.barrels) {
        const t = resolveSpec(abs, b)
        if (t) barrelEdges.push([abs, t])
      }
      if (r.dynamic) {
        STRING_RE.lastIndex = 0
        let m
        while ((m = STRING_RE.exec(text))) {
          const t = resolveSpec(abs, m[1])
          if (t) dynamicFiles.add(t)
        }
      }
    } else {
      const r = collectMjsRefs(text)
      for (const it of r.refs) addRef(abs, it.spec, it.names)
      if (r.dynamic) {
        STRING_RE.lastIndex = 0
        let m
        while ((m = STRING_RE.exec(text))) {
          const t = resolveSpec(abs, m[1])
          if (t) dynamicFiles.add(t)
        }
      }
    }
  }
  // barrel 穿透：只有 barrel 自己被引用时，才把它再导出的模块视为被引用；
  // 链式 barrel 用不动点迭代，避免「barrel → barrel → 模块」漏穿透。
  let changed = true
  while (changed) {
    changed = false
    for (const [b, t] of barrelEdges) {
      if (importedFiles.has(b) && !wild.has(t)) {
        wild.add(t)
        importedFiles.add(t)
        changed = true
      }
    }
  }

  // skills/ 的 Markdown 里出现 `src/....ts` 不计入引用：整文件标记会把该文件的真死导出永久藏起来。
  // v1 只对 src/ 与 scripts/ 建引用索引；这条误报面写进文件头注释。
  const all = []
  for (const [abs, names] of exportsByFile) {
    const rel = toPosix(relative(root, abs))
    for (const symbol of names) all.push({ abs, rel, symbol })
  }
  const exported = new Set(all.map((x) => `${x.rel}\0${x.symbol}`))
  return {
    scannedFiles: tsFiles.length,
    all,
    exported,
    dynamicFiles,
    isReferenced: (x) => wild.has(x.abs) || refs.has(`${x.abs}\0${x.symbol}`),
  }
}

const byFileSymbol = (a, b) => (a.file === b.file ? a.symbol.localeCompare(b.symbol) : a.file.localeCompare(b.file))
const byPath = (a, b) => byFileSymbol(a, b)

function run(argv) {
  const o = parseArgs(argv)
  if (!existsSync(o.root)) {
    const e = new Error(`InvalidInputPath: ${o.root}`)
    e.exitCode = 2
    throw e
  }
  let baseline
  try {
    baseline = loadBaseline(o.baseline)
  } catch (e) {
    e.exitCode = 2
    throw e
  }
  const s = scan({ root: o.root })
  const baseSet = new Set(baseline.map((b) => `${b.file}\0${b.symbol}`))
  const skip = (rel) => rel === 'src/index.ts' || /(^|\/)test\//.test(rel) || rel.endsWith('.test.ts')
  const noteOf = (x) => (s.dynamicFiles.has(x.abs) ? '疑似由动态说明符引用，需人工确认' : '')

  const candidates = s.all
    .filter((x) => !skip(x.rel) && !s.isReferenced(x) && !baseSet.has(`${x.rel}\0${x.symbol}`))
    .map((x) => ({ file: x.rel, symbol: x.symbol, dynamicNote: noteOf(x) }))
    .sort(byFileSymbol)
  const hit = (b) => s.exported.has(`${b.file}\0${b.symbol}`)
  const kept = baseline.filter((b) => b.decision === 'keep' && hit(b)).sort(byPath)
  const registered = baseline.filter((b) => b.decision !== 'keep' && hit(b)).sort(byPath)
  const stale = baseline.filter((b) => !hit(b)).sort(byPath)
  const result = { scannedFiles: s.scannedFiles, candidates, kept, registered, stale }

  if (Date.now() - START > BUDGET_MS) {
    const e = new Error(`Timeout: 扫描超过 ${BUDGET_MS}ms`)
    e.exitCode = 2
    throw e
  }
  mkdirSync(dirname(o.out), { recursive: true })
  writeFileSync(o.out, `${JSON.stringify(result, null, 2)}\n`)

  const groups = new Map()
  for (const c of candidates) {
    const g = `${c.file.split('/')[0]}/`
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g).push(c)
  }
  for (const g of [...groups.keys()].sort()) {
    console.log(g)
    for (const c of groups.get(g)) console.log(`  ${c.file}:${c.symbol}`)
  }
  console.log(`[unused-exports] scanned=${result.scannedFiles} candidates=${candidates.length} kept=${kept.length} registered=${registered.length} stale=${stale.length}`)
  if (result.scannedFiles === 0) console.log('[unused-exports] 判据失能：扫描文件为 0，本次结果不能当作合格')

  if (o.strict && candidates.length > baseline.length) {
    for (const c of candidates) console.error(`${c.file}:${c.symbol} 新增`)
    return 1
  }
  return 0
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = run(process.argv.slice(2))
  } catch (e) {
    console.error(e.message)
    process.exitCode = e.exitCode ?? 2
  }
}
```

- [ ] **Step 3: 跑扫描器**

Run:
```powershell
node scripts/common/checks/check-unused-exports.mjs
```
Expected: exit 0；stdout 有以 `src/` 开头的分组行；末行 `[unused-exports] scanned=…`；`tmp/unused-exports.json` 可解析。

- [ ] **Step 4: 验幂等**

Run:
```powershell
Copy-Item tmp/unused-exports.json tmp/unused-exports.run1.json
node scripts/common/checks/check-unused-exports.mjs
(Get-FileHash tmp/unused-exports.json).Hash -eq (Get-FileHash tmp/unused-exports.run1.json).Hash
```
Expected: `True`。

- [ ] **Step 5: 提交**

```bash
git add scripts/common/checks/check-unused-exports.mjs data/quality/unused-exports-baseline.json
git commit -m "B1: 新增只读未使用导出扫描器 2 个文件"
```

**完成判据**：exit 0；JSON 五字段齐；两次哈希一致；`误报面` 注释在；用法错走 exit 2（`node … --bogus` 验证一次）。
**回滚**：删两文件，不影响其他门禁。

---

### Task 5: 人工复核并填 baseline（三态齐全）

**Files:**
- Modify: `data/quality/unused-exports-baseline.json`
- Create: `docs/reports/review/2026-12-04-redundancy-slimming/baseline-review.md`

**Interfaces:**
- Consumes: Task 4 的 `tmp/unused-exports.json`。
- Produces: 每条的 `decision ∈ {delete, keep, confirm}` + `reason`；三态各至少 1 条（TC-R4-04 需要 `confirm` 样本）。

- [ ] **Step 1: 列候选**

Run:
```powershell
node scripts/common/checks/check-unused-exports.mjs
node -e "const j=require('./tmp/unused-exports.json');for(const c of j.candidates)console.log(c.file,c.symbol)"
```
Expected: 打印候选；逐条在 `baseline-review.md` 写判定与理由。

- [ ] **Step 2: 写 baseline（三态都出现）**

```json
[
  { "file": "src/...", "symbol": "...", "reason": "被 xxx 以字符串路径间接使用", "decision": "keep" },
  { "file": "src/...", "symbol": "...", "reason": "确认无读者，待本批删除", "decision": "delete" },
  { "file": "src/...", "symbol": "...", "reason": "需要作者确认是否为公开 API", "decision": "confirm" }
]
```
注：若真实候选不足以凑三态，最小化造 1 条 `confirm` 并在 `baseline-review.md` 写「样本用途」，不得改扫描器迁就。

- [ ] **Step 3: 复核降噪与三态**

Run:
```powershell
node scripts/common/checks/check-unused-exports.mjs
node -e "const b=require('./data/quality/unused-exports-baseline.json');const s=new Set(b.map(x=>x.decision));if(!(s.has('keep')&&s.has('delete')&&s.has('confirm')))process.exit(1);if(!b.every(x=>String(x.reason||'').trim()))process.exit(1);console.log('ok',b.length)"
node -e "const fs=require('fs');const j=JSON.parse(fs.readFileSync('tmp/unused-exports.json','utf8'));const b=require('./data/quality/unused-exports-baseline.json');const k=b.find(x=>x.decision==='keep');if(!k)process.exit(1);const inC=j.candidates.some(x=>x.file===k.file&&x.symbol===k.symbol);const inK=j.kept.some(x=>x.file===k.file&&x.symbol===k.symbol);if(inC||!inK)process.exit(1);console.log('noise-ok',k.symbol)"
Copy-Item data/quality/unused-exports-baseline.json tmp/baseline.bak.json
Set-Content data/quality/unused-exports-baseline.json '[]'
node scripts/common/checks/check-unused-exports.mjs
Copy-Item tmp/baseline.bak.json data/quality/unused-exports-baseline.json
```
Expected: `ok <N>`（三态齐）；`noise-ok <symbol>`（keep 项不在 `candidates`、在 `kept`）；空 baseline 那次 exit 0 且候选数 ≥ 有 baseline 时（TC-R4-02/04）。

- [ ] **Step 4: 提交**

```bash
git add data/quality/unused-exports-baseline.json docs/reports/review/2026-12-04-redundancy-slimming/baseline-review.md
git commit -m "B2: 登记 baseline 三态 2 个文件"
```

**完成判据**：三态齐、`reason` 非空；已登记 keep 项不再进 `candidates`。
**回滚**：`git revert <sha>`。

---

### Task 6: 引用对齐（SKILL 两处 + architecture 一处）

**Files:**
- Modify: `skills/rule-modeling/SKILL.md:3`、`:27`
- Modify: `docs/architecture.md:24`

**Interfaces:**
- Consumes: 无。
- Produces: 全仓再无指向根 `rules/` 的裸路径。

- [ ] **Step 1: 改两处路径字符串**

把 `skills/rule-modeling/SKILL.md:3` 的 `渲染成 rules/<id>.md 并过 gate` 改为 `渲染成 output/rules/<id>.md 并过 gate`；把第 27 步的 `` 落 `rules/<id>.md` `` 改为 `` 落 `output/rules/<id>.md` ``。把 `docs/architecture.md:24` 的 `  rules/（retro-skills）──同步──►  ~\.trae-cn\user_rules\` 改为 `  output/rules/       ──同步──►  ~\.trae-cn\user_rules\`。

- [ ] **Step 2: 核验（双条判据，覆盖行首）**

Run:
```powershell
rg -n "^rules/<id>\.md" skills/rule-modeling/SKILL.md
rg -n "(^|[^/[:alnum:]_-])rules/<id>\.md" skills/rule-modeling/SKILL.md
rg -n "output/rules/<id>\.md" skills/rule-modeling/SKILL.md
rg -n "^  output/rules/" docs/architecture.md
```
Expected: 前两条零命中；第三条命中 2 处；第四条命中 1 处。

- [ ] **Step 3: 核验 11 份不迁清单（R2 承接）**

Run:
```powershell
rg -n "^function parseArgs" scripts
rg -n "^function parseArgs" scripts/common/doc/md-table.mjs scripts/rule-eval/eval/rule-eval-session.mjs scripts/rule-eval/eval/rule-eval-status.mjs
rg -n "^## 附录 A" docs/superpowers/specs/2026-12-04-retro-skills-redundancy-slimming-design.md
```
Expected: 第一条 **11 行**（14 − 3 份已迁）；第二条零命中；第三条命中 **1 处**（附录 A 标题行），且表内 11 个路径逐个能在第一条输出里找到。

- [ ] **Step 4: 确认只改了路径串**

Run:
```powershell
git diff -U0 -- skills/rule-modeling/SKILL.md docs/architecture.md
```
Expected: 只有两处路径 token 变动，句子其余部分不动。

- [ ] **Step 5: 提交**

```bash
git add skills/rule-modeling/SKILL.md docs/architecture.md
git commit -m "B3: 对齐 rules 路径引用 2 个文件"
```

**完成判据**：旧写法零命中、新写法命中；diff 仅路径 token。
**回滚**：`git revert <sha>`。

---

### Task 7: 规则库迁移（删根 `rules/` + 评分链指到 `output/rules`）

**Files:**
- Delete: `rules/.gitkeep`（目录随之为空）
- Modify: `scripts/rule-eval/eval/rule-baseline.mjs:60`

**Interfaces:**
- Consumes: Task 6 的提交（保证后续评分链在干净树上跑）。
- Produces: `npm run rules:score` 输出 `baseline N 条` 且 N ≥ 1。

- [ ] **Step 1: 核验并补 `--rules-dir`**

Run:
```powershell
rg -n "'--rules-dir'" scripts/rule-eval/eval/rule-baseline.mjs
Test-Path rules
```
Expected: 若已含 `--rules-dir` 且 `rules/` 不存在（工作树已有改动），跳到 Step 3；否则执行 Step 2。

- [ ] **Step 2: 改调用并删占位**

把 `scripts/rule-eval/eval/rule-baseline.mjs` 的 `spawnSync('scs', [...])` 参数改为含 `'--rules-dir', rulesDir(REPO)`（`rulesDir` 已在文件头导入）。删除 `rules/.gitkeep`，并删空目录。

- [ ] **Step 3: 先提交，再跑评分链（干净树）**

```bash
git add -A rules/.gitkeep scripts/rule-eval/eval/rule-baseline.mjs
git commit -m "B3.1: 删除根 rules 并修正评分链 2 个文件"
```
然后：
```powershell
git status --porcelain --untracked-files=no
npm run rules:score
```
Expected: 前者空输出；后者 exit 0，末行 `baseline N 条；rules M 份`，N ≥ 1（V-7）。

- [ ] **Step 4: 提交（若无改动则跳过）**

若 Step 3 的改动已在 Step 3 前提交，本步只确认 `git status` 干净。

**完成判据**：`Test-Path rules` = `False`；`git ls-files rules` 无输出；V-7 通过。
**回滚**：`git revert <B3.1 sha>` 恢复 `.gitkeep`；评分链改回不带 `--rules-dir`（不建议）。

---

### Task 8: 分批删除（文件级 + 符号级）

**Files:**
- Delete/Modify: Task 5 中 `decision=delete` 命中的文件与 `export` 声明。

**Interfaces:**
- Consumes: Task 5 的 baseline。
- Produces: 候选清零（或全部转 `keep`/`confirm`），每批一个提交。

- [ ] **Step 1: 取删除清单并留档**

Run:
```powershell
node -e "const b=require('./data/quality/unused-exports-baseline.json');for(const x of b.filter(y=>y.decision==='delete'))console.log(x.file,x.symbol)" > tmp/deleted.txt
Get-Content tmp/deleted.txt
```
Expected: 逐行 `file symbol`；`tmp/deleted.txt` 供终验比对（TC-R4-04 的删除集合来源）。

- [ ] **Step 2: 第一批（按清单前 5 条，≤10 个）**

```powershell
$batch = Get-Content tmp/deleted.txt | Select-Object -First 5
foreach ($line in $batch) { $f = ($line -split ' ')[0]; if (Test-Path $f) { git rm $f } }
npm run check
$k = ($batch | Measure-Object).Count
git commit -m "B3.2: 删除 $k 个文件（批 1）"
```
Expected: `npm run check` 末行 `check 全部通过`；提交信息含 `个文件`。

- [ ] **Step 3: 其余批次按同形态复制**

每批 ≤10 个对象；符号级删除只去掉 `export` 关键字并跑定向测试：
```powershell
$batch = Get-Content tmp/deleted.txt | Select-Object -Skip 5 -First 5
foreach ($line in $batch) { $f = ($line -split ' ')[0]; if (Test-Path $f) { git rm $f } }
node --test --test-reporter=tap src/docgen/models/shared/test/operators.test.ts
npm run check
$k = ($batch | Measure-Object).Count
git commit -m "B3.2: 删除 $k 个文件（批 2）"
```
Expected: 每批 `check` 全绿；提交信息含 `B3.2` 与 `个文件`。

- [ ] **Step 4: 复核清零**

Run:
```powershell
node scripts/common/checks/check-unused-exports.mjs
node -e "const j=require('./tmp/unused-exports.json');console.log('candidates',j.candidates.length)"
```
Expected: `candidates` 只剩 `confirm` 项或 0。

**完成判据**：每批 ≤10 对象、每批 `check` 绿、提交信息合规（V-5）。
**回滚**：按批次 `git revert`。

---

### Task 9: 门禁接线（观察期）+ 转正机制自测

**Files:**
- Modify: `scripts/check-all.mjs`（新增一段，位于测试段之后）

**Interfaces:**
- Consumes: Task 4 的扫描器。
- Produces: `npm run check` 输出含扫描器首行；退出码语义不变；`--strict` 机制用夹具验证。

- [ ] **Step 1: 插入观察期段（段号用 ②.8，避开已被占用的 ②.7）**

```js
// ②.8 未使用导出（观察期：只打印，不判红；转正另开任务加 --strict）
{
  const scanner = join(root, 'scripts/common/checks/check-unused-exports.mjs')
  const r = spawnSync(process.execPath, [scanner], { cwd: root, encoding: 'utf8' })
  if (r.status !== 0) {
    failed = true
    console.error(`[未使用导出] 扫描器退出码 ${r.status}`)
    if (r.stderr) console.error(r.stderr.trim())
  } else {
    for (const line of (r.stdout || '').split(/\r?\n/).filter(Boolean)) console.log(line)
  }
}
```

- [ ] **Step 2: 跑门禁**

Run:
```powershell
npm run check
```
Expected: exit 0；末行 `check 全部通过`；输出含 `[unused-exports] scanned=` 行（TC-R8-01）。

- [ ] **Step 3: `--strict` 机制自测（夹具 A/B/C）**

```powershell
New-Item -ItemType Directory -Force tmp/r8/A/src, tmp/r8/B/src, tmp/r8/C/src | Out-Null
Set-Content tmp/r8/A/src/a1.ts 'export const alpha = 1'
Set-Content tmp/r8/A/src/a2.ts 'export const beta = 1'
Set-Content tmp/r8/B/src/a1.ts 'export const alpha = 1'
Set-Content tmp/r8/B/src/a2.ts 'export const beta = 1'
Set-Content tmp/r8/B/src/a3.ts 'export const gamma = 1'
Set-Content tmp/r8/C/src/a1.ts 'export const alpha = 1'
Set-Content tmp/r8/C/src/a2.ts 'export const beta = 1'
Set-Content tmp/r8/C/src/a3.ts 'export const gamma = 1'
Set-Content tmp/r8/A-baseline.json '[{"file":"src/a1.ts","symbol":"alpha","reason":"x","decision":"keep"}]'
Copy-Item tmp/r8/A-baseline.json tmp/r8/B-baseline.json
Set-Content tmp/r8/C-baseline.json '[{"file":"src/a1.ts","symbol":"alpha","reason":"x","decision":"keep"},{"file":"src/a2.ts","symbol":"beta","reason":"x","decision":"keep"},{"file":"src/a3.ts","symbol":"gamma","reason":"x","decision":"keep"}]'
node scripts/common/checks/check-unused-exports.mjs --root tmp/r8/A --baseline tmp/r8/A-baseline.json --strict --out tmp/r8/out-A.json; $LASTEXITCODE
node scripts/common/checks/check-unused-exports.mjs --root tmp/r8/B --baseline tmp/r8/B-baseline.json --strict --out tmp/r8/out-B.json; $LASTEXITCODE
node scripts/common/checks/check-unused-exports.mjs --root tmp/r8/C --baseline tmp/r8/C-baseline.json --strict --out tmp/r8/out-C.json; $LASTEXITCODE
```
Expected: 三次退出码依次 `0 / 1 / 0`；B 的 stderr 有同时含 `gamma` 与 `新增` 的行；A 的 `candidates.length = 1`；C 的 `candidates.length = 0`、`kept.length = 3`。

- [ ] **Step 4: 记转正状态（不接线）**

在 plan 执行记录里写：**转正不在本批**；TC-R8-02/03/04 记 blocked，原因 = 转正条件（3 次带新增导出的改动 + 10 次 check + 2 周）未满足；由用户裁定是否提前转正。

- [ ] **Step 5: 提交**

```bash
git add scripts/check-all.mjs
git commit -m "B6: 接线未使用导出扫描 1 个文件"
```

**完成判据**：V-1 通过；观察期不改变退出码；`--strict` 三夹具 0/1/0。
**回滚**：摘掉 ②.8 段并 `git revert <sha>`。

---

### Task 10: 终验（含 R6/R9 补充判据与依赖断言）

**Files:**
- 无新增；只跑命令与对账。

**Interfaces:**
- Consumes: Task 0–9 的全部产物。
- Produces: 一次可复跑的全量证据。

- [ ] **Step 1: 总门禁与布局**

Run:
```powershell
npm run check
node scripts/common/checks/check-scripts-layout.mjs
```
Expected: `check 全部通过`；`scripts-layout ok（N 个文件）`；`E_LEGACY` 零命中（V-1、V-2）。

- [ ] **Step 2: 三份定向测试**

Run:
```powershell
node --test --test-reporter=tap scripts/common/doc/md-table.test.mjs scripts/rule-eval/eval/rule-eval-session.test.mjs scripts/rule-eval/eval/rule-eval-status.test.mjs
```
Expected: `# fail 0`（V-3）。

- [ ] **Step 3: 扫描器幂等**

Run:
```powershell
node scripts/common/checks/check-unused-exports.mjs
Copy-Item tmp/unused-exports.json tmp/v1.json
node scripts/common/checks/check-unused-exports.mjs
(Get-FileHash tmp/unused-exports.json).Hash -eq (Get-FileHash tmp/v1.json).Hash
```
Expected: `True`（V-4）。

- [ ] **Step 4: 评分链与三种失效形态**

Run:
```powershell
npm run rules:score
node -e "const j=require('./tmp/score-after/baseline.json');console.log('N',j.length)"
```
Expected: `baseline N 条；rules M 份`，N ≥ 1（V-7）；`N` 与输出一致。
另两条（TC-R6-04 / TC-R6-05）：
```powershell
scs check rules --root . --terms data/docgen/models/rules/vocab/observable-terms.json --annotations data/quality/.inspector-annotations.json --json
```
Expected: 二选一成立——exit 0 且 `files.length === 0`；或 exit ≠ 0 且 stderr 含 `rules`/`not found`/`ENOENT`/`不存在` 之一，且**不含** `DirtyWorkTree:` / `InvalidArgs:` / `unknown option`。
TC-R6-05 / TC-R6-06 两条（必须在同一个「无 `output/rules`」窗口内执行）：
```powershell
Move-Item output/rules tmp/rules-bak
npm run rules:score; $LASTEXITCODE
node scripts/rule-eval/eval/rule-baseline.mjs --check-only --out tmp/probe; $LASTEXITCODE
Test-Path tmp/probe/baseline.json
Move-Item tmp/rules-bak output/rules
```
Expected: 第 2 条非 0 且 stderr 含 `scs check rules 退出码` 或 `InvalidInputPath`、stdout 不含 `baseline 0 条`（TC-R6-05）；第 3 条 exit **2** 且 stderr 命中 `scs check rules 退出码` 或 `InvalidInputPath`（TC-R6-06）；第 4 条 `False`（不落 `baseline.json`）。若中途中断，先执行 `Move-Item tmp/rules-bak output/rules` 恢复，或 `npm run rules:generate` 重建。

- [ ] **Step 5: 归档与占位目录未被削减**

```powershell
node -e "const fs=require('fs');const b=require('./docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json');const n=(d)=>fs.readdirSync(d).filter(f=>f.endsWith('.md')).length;const now={handoffs:n('docs/handoffs'),after:n('docs/after'),plans:n('docs/superpowers/plans')};for(const k of Object.keys(now)){if(now[k]<b.counts[k])process.exit(1)}console.log('ok',JSON.stringify(now))"
(Get-ChildItem data/docgen/definitions -Recurse -Force -Filter .gitkeep).Count
git ls-files output tmp .session dist
```
Expected: `ok {...}`；`.gitkeep` 计数 = 3；`git ls-files` 三者零输出（TC-R9-01/02/04）。

- [ ] **Step 6: 目录删除未越界**

```powershell
git status --porcelain
$b0 = (Get-Content docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json | ConvertFrom-Json).headSha
git log --diff-filter=D --name-only "$b0..HEAD"
```
Expected: 不出现 `docs/handoffs/`、`docs/after/`、`docs/superpowers/plans/`、`data/docgen/definitions/` 的删除行（TC-R9-03）。

- [ ] **Step 7: 依赖未新增（TC-R3-11）**

```powershell
node -e "const p=require('./package.json');const d=new Set([...Object.keys(p.dependencies||{}),...Object.keys(p.devDependencies||{})]);const want=['@seedhuang/retro-skills-utils','@types/node','typescript'];const extra=[...d].filter(x=>!want.includes(x));if(extra.length||JSON.stringify(p).includes('knip'))process.exit(1);console.log('ok',[...d].sort().join(','))"
```
Expected: `ok @seedhuang/retro-skills-utils,@types/node,typescript`。

- [ ] **Step 8: 提交格式全量核对（R10）**

```powershell
$b0 = (Get-Content docs/reports/baseline/2026-12-04-redundancy-slimming-baseline.json | ConvertFrom-Json).headSha
$bad = git log --format=%s "$b0..HEAD" | Where-Object { $_ -notmatch '^B[0-6](\.\d+)?: .*\d+ 个文件' }
$bad
```
Expected: `$bad` 无输出（范围内每条提交都匹配 TC-R10-01 的 PFX）。

**完成判据**：V-1…V-7 全绿；TC-R9-01/02/03/04 与 TC-R3-11 有输出；Step 8 的 `$bad` 为空。
**回滚**：按批次 `git revert`；整体回退以 B0 留档 `headSha` 为锚。

---

## 自检（spec 覆盖 / 占位符 / 类型一致性）

- **spec 覆盖**：R1→Task 1–3；R2→Task 6 Step 3 与 spec 附录 A；R3→Task 4（含 stdout 分组、barrel、动态说明符、超时）；R4→Task 5（三态齐）；R5→Task 8（文件级 + 符号级）；R6→Task 7 + Task 10 Step 4；R7→Task 6；R8→Task 9（观察期 + strict 夹具自测；转正记 blocked）；R9→Task 0 + Task 10 Step 5–6；R10→全局提交格式 + Task 10 Step 8。
- **占位符**：Task 8 Step 2 给了可照抄的具体示例（`git rm src/docgen/example-a.ts` 等），其余批次按同形态复制；无 `TBD` / `TODO`。
- **类型一致性**：`parseFlags(argv, spec, onError, { bool, equals })` 在 Task 1 定义、Task 2/3/4 复用；`file/symbol/dynamicNote/decision/reason` 与 spec §5.3/§5.4 同名；`kept/registered/stale` 三区互斥。
- **待裁定项**：T-1 不写死 N；T-2 不设 `stale` 验收；T-3 只要求「能出示证据」；转正不在本批，TC-R8-02/03/04 记 blocked 交用户裁定。
