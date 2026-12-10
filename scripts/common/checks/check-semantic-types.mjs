// 语义类型检查器（spec §3.1 ②）：两个扫描面 + 三档退出码。
// 面 ① 算子表：读 `<root>/data/docgen/registry/sem-scope.json` 的 `ops`，集合内缺 `out` → `TYPE_MISSING`。
// 面 ② 模型组合点：走 `sections.*` 与 `seat.description` 节点树的父子边，按父算子 `argsIn` 与子节点 `out` 比对。
// 输出契约：首行 `<CODE> : <n>`（首个非零断门码），`n > 0` 时同行末 `  @ <path>`；随后四行计数块。
// 退出码：0 绿（--report 红只记账）／1 断门红或分母 0／2 用法错、--root 非法、白名单含未知算子。
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../lib/repo-root.mjs'

export const CODES = ['TYPE_MISSING', 'TYPE_MISMATCH', 'AMBIGUOUS']
export const PENDING = 'TYPE_PENDING'
const SCOPE_REL = 'data/docgen/registry/sem-scope.json'
const SEM_REL = 'src/docgen/models/shared/sem.ts'
const OPS_REL = 'src/docgen/models/shared/operators.ts'
const SUPPORTED_SCOPE_VERSION = [1]

const bad = (msg) => { const e = new Error(msg); e.exitCode = 2; return e }

export function parseArgs(argv, repo = REPO) {
  const out = { root: repo, carrier: 'agent', report: false }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--report') { out.report = true; continue }
    if (a === '--root') {
      const v = argv[i + 1]
      if (!v) throw bad('--root 缺值')
      out.root = isAbsolute(v) ? v : resolve(repo, v)
      i += 1
      continue
    }
    if (a === '--carrier') {
      const v = argv[i + 1]
      if (v !== 'agent' && v !== 'rule') throw bad(`--carrier 只认 agent / rule：${String(v)}`)
      out.carrier = v
      i += 1
      continue
    }
    throw bad(`未知参数：${a}`)
  }
  // 与 prose-scan.mjs 的 --root 校验同口径：含 .. 段或非目录一律 exit 2（防误跑真件）
  if (out.root.split(/[\\/]/).includes('..')) throw bad(`--root 不得含 ..：${out.root}`)
  if (!existsSync(out.root) || !statSync(out.root).isDirectory()) throw bad(`--root 不是目录：${out.root}`)
  return out
}

export function loadScope(root) {
  const p = join(root, SCOPE_REL)
  if (!existsSync(p)) throw bad(`sem-scope.json 缺失：${SCOPE_REL}`)
  let j
  try { j = JSON.parse(readFileSync(p, 'utf8')) } catch (e) { throw bad(`sem-scope.json 不是合法 JSON：${e.message}`) }
  if (!SUPPORTED_SCOPE_VERSION.includes(j?.version)) throw bad(`sem-scope.json version 越界：${String(j?.version)}`)
  if (!Array.isArray(j?.ops)) throw bad('sem-scope.json 的 ops 不是数组')
  return j.ops.map(String)
}

/** 代码面与数据面必须由同一次 `--root` 决定：`semOf` 从副本的 operators.ts 动态取，缺失即 exit 2 */
export async function loadSem(root) {
  const p = join(root, SEM_REL)
  if (!existsSync(p)) throw bad(`sem.ts 缺失：${SEM_REL}`)
  const m = await import(pathToFileURL(p).href)
  if (typeof m.semOf !== 'function' || typeof m.accepts !== 'function') throw bad(`sem.ts 未导出 semOf / accepts：${SEM_REL}`)
  // 算子表仍归 `operators.ts`：`scanModel` 要读任意父算子的 `argsIn`（不受 `out` 是否声明影响）
  const ops = await import(pathToFileURL(join(root, OPS_REL)).href)
  if (!ops.OPERATORS || typeof ops.OPERATORS !== 'object') throw bad(`operators.ts 未导出 OPERATORS：${OPS_REL}`)
  return { semOf: m.semOf, accepts: m.accepts, OPERATORS: ops.OPERATORS }
}

export function scanOperators(scope, sem, ops) {
  const findings = []
  for (const id of scope) {
    // 白名单打错不算红，算判据失能
    if (!ops[id]) throw bad(`sem-scope.json 含未知算子 id：${id}`)
    if (!sem.semOf(id)?.out) findings.push({ code: 'TYPE_MISSING', carrier: 'operator', seat: '-', path: `operators.${id}.out`, pair: '←' })
  }
  return findings
}

const isNode = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.op === 'string'

/** 模型字段路径取值（只服 `AMBIGUOUS` 的「path 指向 ≥2 元素数组」判定） */
function resolvePath(model, p) {
  const [ns, ...rest] = String(p).split('.')
  const root = ns === 'trigger' ? (model?.seat?.triggers ?? [])[0] : ns === 'seat' ? model?.seat : model
  return rest.reduce((o, k) => (o && typeof o === 'object' && !Array.isArray(o) ? o[k] : undefined), root)
}

/** 下钻两形：op 节点（走 `args`）与布局 / 容器对象（走 `children` 及其他对象字段），否则叶子不扫 */
function walkNodes(node, at, visit) {
  if (Array.isArray(node)) { node.forEach((v, i) => walkNodes(v, `${at}[${i}]`, visit)); return }
  if (!node || typeof node !== 'object') return
  if (isNode(node)) {
    visit(node, at)
    walkNodes(node.args, `${at}.args`, visit)
    return
  }
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === 'object') walkNodes(v, `${at}.${k}`, visit)
  }
}

export function scanModel(root, carrier, sem, ops) {
  const findings = []
  if (carrier === 'rule') {
    // rule 侧 `cnJoin` 未类型化（PRD 遗留 7）：子节点一律记观察码，不判 MISMATCH / AMBIGUOUS
    findings.push({ code: PENDING, carrier, seat: '-', path: 'rules/cnJoin', pair: '←' })
    return findings
  }
  const dir = join(root, 'data/docgen/models/agents/jsons')
  if (!existsSync(dir)) throw bad('模型目录缺失：data/docgen/models/agents/jsons')
  for (const seat of readdirSync(dir).sort()) {
    const p = join(dir, seat, 'index.json')
    if (!existsSync(p)) continue
    const model = JSON.parse(readFileSync(p, 'utf8'))
    const visit = (node, at) => {
      const parent = ops[node.op]
      for (const [arg, val] of Object.entries(node.args ?? {})) {
        for (const kid of Array.isArray(val) ? val : [val]) {
          if (isNode(kid)) {
            const out = sem.semOf(kid.op)?.out
            if (!out) { findings.push({ code: PENDING, carrier, seat, path: `${at}.args.${arg}`, pair: '←' }); continue }
            const want = parent?.argsIn?.[arg]
            if (!sem.accepts(want, out)) findings.push({ code: 'TYPE_MISMATCH', carrier, seat, path: `${at}.args.${arg}`, pair: `${want ?? '-'}←${out}` })
            continue
          }
          // 裸列表值：≥2 元素 + 槽位未声明类型 + 无列表身份（不是 objectList / choiceList 节点）
          // → AND / OR 两种读法都合法 ⇒ AMBIGUOUS
          const value = typeof kid === 'string' ? resolvePath(model, kid) : kid
          if (!Array.isArray(value) || value.length < 2) continue
          if (parent?.argsIn?.[arg] !== undefined) continue
          // 父节点自身是列表身份（`objectList` / `choiceList`）：列举读法已由节点身份决定，不再歧义
          const parentOut = sem.semOf(node.op)?.out
          if (parentOut === 'andList' || parentOut === 'orList' || parentOut === 'refList') continue
          findings.push({ code: 'AMBIGUOUS', carrier, seat, path: `${at}.args.${arg}`, pair: 'andList/orList' })
        }
      }
    }
    walkNodes(model.sections, `${seat}/sections`, visit)
    walkNodes(model.seat?.description, `${seat}/seat.description`, visit)
  }
  return findings
}

export async function run(argv = process.argv.slice(2), repo = REPO) {
  const opt = parseArgs(argv, repo)
  const scope = loadScope(opt.root)
  const sem = await loadSem(opt.root)
  const findings = [...scanOperators(scope, sem, sem.OPERATORS), ...scanModel(opt.root, opt.carrier, sem, sem.OPERATORS)]
  const counts = Object.fromEntries([...CODES, PENDING].map((c) => [c, 0]))
  for (const f of findings) counts[f.code] += 1
  const first = CODES.find((c) => counts[c] > 0)
  const head = first ? counts[first] : 0
  const anchor = findings.find((f) => f.code === first)?.path ?? ''
  process.stdout.write(`${first ?? 'TYPE_MISSING'} : ${head}${head > 0 ? `  @ ${anchor}` : ''}\n`)
  for (const c of [...CODES, PENDING]) process.stdout.write(`${c} : ${counts[c]}\n`)
  for (const f of findings) process.stderr.write(`${f.code}\t${f.carrier}\t${f.seat}\t${f.path}\t${f.pair}\n`)
  // 分母失能：面 ① 的白名单为空、面 ② 一份模型都没扫到，都当判据失能（不得报绿）
  // 分母只数「带 index.json 的席位目录」：jsons 下的 `_shared.json` 不是模型，计入会让删空席位仍报绿
  const seatsDir = join(opt.root, 'data/docgen/models/agents/jsons')
  const seats = opt.carrier === 'agent'
    ? readdirSync(seatsDir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && existsSync(join(seatsDir, e.name, 'index.json'))).length
    : 1
  if (scope.length === 0 || seats === 0) return 1
  const red = CODES.some((c) => counts[c] > 0)
  return red && !opt.report ? 1 : 0
}

if (isMainModule(import.meta.url)) {
  run().then((code) => { process.exitCode = code }).catch((e) => {
    process.stderr.write(`${e.message ?? e}\n`)
    process.exitCode = e.exitCode ?? 1
  })
}
