#!/usr/bin/env node
// 只读扫描：src/**/*.ts 中「零引用」的导出符号，供人工复核后删。
// 切分方式：仓库装的 typescript@7 JS 包无 createSourceFile，且其 unstable 词法器对正则 / 模板串会停在原
// token（本仓 src 多处触发），故本文件自带一层最小词法器，只做「token 流 → 导出名 / 引用名」，不建完整 AST
// （同口径先例：docs/superpowers/specs/2026-12-02-operator-input-type-contract-design.md:111）。
// 误报面（勿删本段）：非字面量动态 import()、经 output/ 字符串路径加载的符号、
// 只在 package.json 里以 node xxx.ts 直接执行的入口、barrel（index.ts）再导出的符号、
// 多声明符 `export const a = 1, b = 2` 中带类型注解的后续声明符、模板串 ${} 内藏的 import()。
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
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
  const o = parseFlags(argv, { '--root': 'root', '--baseline': 'baseline', '--out': 'out', '--strict': 'strict' }, argError, { bool: ['--strict'] })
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

const REGEX_AFTER = new Set(['return', 'typeof', 'instanceof', 'case', 'in', 'of', 'new', 'delete', 'void', 'do', 'else', 'yield', 'await', 'throw'])
const WORD_RE = /[A-Za-z0-9_$]/
const ID_START_RE = /[A-Za-z_$]/

function skipString(text, i) {
  const q = text[i]
  let j = i + 1
  while (j < text.length) {
    if (text[j] === '\\') { j += 2; continue }
    if (text[j] === q) return j + 1
    j += 1
  }
  return j
}

function skipTemplate(text, i) {
  let j = i + 1
  while (j < text.length) {
    const ch = text[j]
    if (ch === '\\') { j += 2; continue }
    if (ch === '`') return j + 1
    if (ch === '$' && text[j + 1] === '{') {
      j = skipTemplateExpr(text, j + 2)
      continue
    }
    j += 1
  }
  return j
}

function skipTemplateExpr(text, j) {
  let depth = 1
  while (j < text.length && depth > 0) {
    const ch = text[j]
    if (ch === '"' || ch === "'") { j = skipString(text, j); continue }
    if (ch === '`') { j = skipTemplate(text, j); continue }
    if (ch === '/' && text[j + 1] === '/') { while (j < text.length && text[j] !== '\n') j += 1; continue }
    if (ch === '/' && text[j + 1] === '*') {
      j += 2
      while (j < text.length && !(text[j] === '*' && text[j + 1] === '/')) j += 1
      j += 2
      continue
    }
    if (ch === '{') depth += 1
    else if (ch === '}') depth -= 1
    j += 1
  }
  return j
}

function skipRegex(text, i) {
  let j = i + 1
  let inClass = false
  while (j < text.length) {
    const ch = text[j]
    if (ch === '\\') { j += 2; continue }
    if (ch === '\n') return j
    if (ch === '[') inClass = true
    else if (ch === ']') inClass = false
    else if (ch === '/' && !inClass) { j += 1; break }
    j += 1
  }
  while (j < text.length && /[a-z]/i.test(text[j])) j += 1
  return j
}

const regexAllowed = (prev) => {
  if (!prev) return true
  if (prev.k === 'id') return REGEX_AFTER.has(prev.v)
  if (prev.k === 'p') return ![')', ']', '}'].includes(prev.v)
  return false
}

// token：{ k: 'id'|'str'|'num'|'re'|'p', v, lb }；lb = 与上一 token 之间是否跨行
function tokenize(text) {
  const toks = []
  let i = 0
  let lb = false
  while (i < text.length) {
    const c = text[i]
    if (c === '\n') { lb = true; i += 1; continue }
    if (c === ' ' || c === '\t' || c === '\r') { i += 1; continue }
    if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i += 1
      continue
    }
    if (c === '/' && text[i + 1] === '*') {
      i += 2
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) {
        if (text[i] === '\n') lb = true
        i += 1
      }
      i += 2
      continue
    }
    const push = (t) => { t.lb = lb; lb = false; toks.push(t); return t }
    if (c === '"' || c === "'") {
      const end = skipString(text, i)
      push({ k: 'str', v: text.slice(i + 1, end - 1).replace(/\\(.)/g, '$1') })
      i = end
      continue
    }
    if (c === '`') { push({ k: 'str', v: '' }); i = skipTemplate(text, i); continue }
    if (ID_START_RE.test(c)) {
      let j = i + 1
      while (j < text.length && WORD_RE.test(text[j])) j += 1
      push({ k: 'id', v: text.slice(i, j) })
      i = j
      continue
    }
    if (/[0-9]/.test(c)) {
      let j = i + 1
      while (j < text.length && (WORD_RE.test(text[j]) || text[j] === '.')) j += 1
      push({ k: 'num', v: text.slice(i, j) })
      i = j
      continue
    }
    if (c === '/' && regexAllowed(toks[toks.length - 1])) { push({ k: 're', v: '' }); i = skipRegex(text, i); continue }
    push({ k: 'p', v: c })
    i += 1
  }
  return toks
}

// 导出名：只认顶层 export 声明（export 在本仓只出现在模块顶层）
const STATEMENT_START = new Set(['const', 'let', 'var', 'function', 'class', 'interface', 'type', 'enum', 'declare'])
const MODIFIERS = new Set(['declare', 'async', 'abstract', 'default'])
const isId = (t) => t !== undefined && t.k === 'id'

// `{ a, b as c, type d }` → names；mode='exported' 取 as 之后的对外名，'orig' 取原名
function readNamedList(toks, start, mode) {
  const names = []
  let expect = true
  for (let k = start + 1; k < toks.length; k += 1) {
    const x = toks[k]
    if (x.v === '}') return { names, end: k }
    if (x.v === ',') { expect = true; continue }
    if (!expect) continue
    if (x.v === 'type' && toks[k + 1]?.v !== 'as') continue
    if (isId(x)) {
      let name = x.v
      if (toks[k + 1]?.v === 'as' && isId(toks[k + 2])) {
        if (mode === 'exported') name = toks[k + 2].v
        k += 2
      }
      names.push(name)
      expect = false
    }
  }
  return { names, end: toks.length - 1 }
}

// const/let/var 之后的声明符名；类型注解段（`:` 到 `=`）里的逗号不算声明符分隔
function readVarNames(toks, start) {
  const names = []
  let depth = 0
  let inType = false
  let expect = true
  for (let k = start; k < toks.length; k += 1) {
    const x = toks[k]
    if (depth > 0) {
      if (x.v === '(' || x.v === '[' || x.v === '{') depth += 1
      else if (x.v === ')' || x.v === ']' || x.v === '}') depth -= 1
      continue
    }
    if (x.v === '(' || x.v === '[' || x.v === '{') { depth += 1; continue }
    if (x.v === ')' || x.v === ']' || x.v === '}') return names
    if (expect && !inType && isId(x)) { names.push(x.v); expect = false; continue }
    if (x.v === ':') { inType = true; continue }
    if (x.v === '=') { inType = false; continue }
    if (x.v === ';') return names
    if (x.v === ',') { if (!inType) expect = true; continue }
    if (k > start && x.lb && (x.v === 'export' || x.v === 'import' || STATEMENT_START.has(x.v))) return names
  }
  return names
}

function collectExports(text) {
  const toks = tokenize(text)
  const names = new Set()
  for (let i = 0; i < toks.length; i += 1) {
    if (toks[i].v !== 'export') continue
    let j = i + 1
    while (toks[j] && MODIFIERS.has(toks[j].v)) j += 1
    const kw = toks[j]
    if (!kw) continue
    if (kw.v === 'const' || kw.v === 'let' || kw.v === 'var') {
      for (const n of readVarNames(toks, j + 1)) names.add(n)
    } else if (kw.v === 'function' || kw.v === 'class' || kw.v === 'interface' || kw.v === 'enum') {
      const k = toks[j + 1]?.v === '*' ? j + 2 : j + 1
      if (isId(toks[k])) names.add(toks[k].v)
    } else if (kw.v === 'type') {
      if (toks[j + 1]?.v === '{') for (const n of readNamedList(toks, j + 1, 'exported').names) names.add(n)
      else if (isId(toks[j + 1])) names.add(toks[j + 1].v)
    } else if (kw.v === '{') {
      for (const n of readNamedList(toks, j, 'exported').names) names.add(n)
    }
    // `export *` / `export =` / `export default <表达式>` 不产出符号名
  }
  return names
}

function collectTsRefs(text) {
  const toks = tokenize(text)
  const refs = []
  const barrels = []
  let dynamic = false
  for (let i = 0; i < toks.length; i += 1) {
    const t = toks[i]
    if (t.v === 'import') {
      if (toks[i + 1]?.v === '(') {
        const a = toks[i + 2]
        if (a?.k === 'str' && a.v && toks[i + 3]?.v === ')') refs.push({ spec: a.v, names: ['*'] })
        else dynamic = true
        continue
      }
      if (toks[i + 1]?.k === 'str') {
        refs.push({ spec: toks[i + 1].v, names: ['*'] })
        continue
      }
      let j = i + 1
      if (toks[j]?.v === 'type') j += 1
      const names = []
      if (toks[j]?.v === '*') {
        names.push('*')
        j += 1
        if (toks[j]?.v === 'as') j += 2
      } else if (toks[j]?.v === '{') {
        const r = readNamedList(toks, j, 'orig')
        names.push(...r.names)
        j = r.end + 1
      } else if (isId(toks[j])) {
        j += 1
        if (toks[j]?.v === ',') {
          j += 1
          if (toks[j]?.v === '*') {
            names.push('*')
            j += 1
            if (toks[j]?.v === 'as') j += 2
          } else if (toks[j]?.v === '{') {
            const r = readNamedList(toks, j, 'orig')
            names.push(...r.names)
            j = r.end + 1
          }
        }
      }
      if (toks[j]?.v === 'from' && toks[j + 1]?.k === 'str') refs.push({ spec: toks[j + 1].v, names })
    } else if (t.v === 'export') {
      let j = i + 1
      while (toks[j] && (toks[j].v === 'type' || toks[j].v === 'declare')) j += 1
      if (toks[j]?.v === '*') {
        j += 1
        if (toks[j]?.v === 'as') j += 2
        if (toks[j]?.v === 'from' && toks[j + 1]?.k === 'str') barrels.push(toks[j + 1].v)
      } else if (toks[j]?.v === '{') {
        const r = readNamedList(toks, j, 'orig')
        j = r.end + 1
        if (toks[j]?.v === 'from' && toks[j + 1]?.k === 'str') refs.push({ spec: toks[j + 1].v, names: r.names })
      }
    }
  }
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
  const markDynamic = (text, fromAbs) => {
    STRING_RE.lastIndex = 0
    let m
    while ((m = STRING_RE.exec(text))) {
      const t = resolveSpec(fromAbs, m[1])
      if (t) dynamicFiles.add(t)
    }
  }
  for (const abs of tsFiles) {
    const text = readFileSync(abs, 'utf8')
    const r = collectTsRefs(text)
    for (const it of r.refs) addRef(abs, it.spec, it.names)
    for (const b of r.barrels) {
      const t = resolveSpec(abs, b)
      if (t) barrelEdges.push([abs, t])
    }
    if (r.dynamic) markDynamic(text, abs)
  }
  const mjsFiles = []
  walkExt(join(root, 'scripts'), '.mjs', mjsFiles)
  const scriptTs = []
  walkExt(join(root, 'scripts'), '.ts', scriptTs)
  for (const abs of [...mjsFiles, ...scriptTs]) {
    const text = readFileSync(abs, 'utf8')
    if (abs.endsWith('.ts')) {
      const r = collectTsRefs(text)
      for (const it of r.refs) addRef(abs, it.spec, it.names)
      for (const b of r.barrels) {
        const t = resolveSpec(abs, b)
        if (t) barrelEdges.push([abs, t])
      }
      if (r.dynamic) markDynamic(text, abs)
    } else {
      const r = collectMjsRefs(text)
      for (const it of r.refs) addRef(abs, it.spec, it.names)
      if (r.dynamic) markDynamic(text, abs)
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
