// check-impact.mjs —— L3 档自检（--quick 为 L2 档）：按「改动面」决定跑哪些检查，而不是每次都跑全量。
// 用法：
//   node scripts/common/tools/check-impact.mjs               # 用 git 改动推断（HEAD 对比 + 未跟踪文件）
//   node scripts/common/tools/check-impact.mjs --files a b    # 显式指定改动文件
//   node scripts/common/tools/check-impact.mjs --full         # 直接跑全量 npm run check
//
// 判据（宁可多跑，不可少跑）：
//   ① 全局输入（package.json / tsconfig* / data/** / scripts/common/lib/** 等）→ 升级全量
//      其中 package.json 只差 scripts 键（增删改一条 npm script）时不算全局输入，按 diff 内容判定（isGlobalInput）
//   ② 无法归类的路径 → 升级全量
//   ③ 改了 src/ 或 scripts/ 下的文件，却找不到任何测试依赖它 → 升级全量（疑似发现面缺口）
//   ④ 其余：跑「非测试段」（check-all --skip-tests）+ 受影响的测试文件
//
// 受影响的判定（两条取并集，都只增不减）：
//   A. 静态 import 闭包：测试文件（含其传递依赖）是否 import 了改动文件
//   B. 源码文本命中：测试源码里是否出现改动文件的 basename（兜住「直接读仓内文件」的测试，
//      本仓有大量此类用例，例如 readFileSync('scripts/check-all.mjs')）
//
// 退出码：任一段失败 → 1。本档通过不等于交付许可，交付仍以 `npm run check` 全量为准。
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { spawnSync } from 'node:child_process'
import { REPO } from '../lib/repo-root.mjs'
import { testConcurrencyArgs } from '../lib/test-concurrency.mjs'
// 运行账本写方（单源在 common/lib/check-run-log.mjs）：本档入口记 start，影响面算完补 meta
import { startCheckRun, setRunMeta, archive } from '../lib/check-run-log.mjs'
// 输入指纹（单源在 common/lib/fingerprint.mjs）：算不出就传 fps:null，让本轮不参与复用判定
import { computeFps } from '../lib/fingerprint.mjs'
// package.json 是否只差 scripts 键（判定单源在 common/lib/package-json-diff）
import { isScriptsOnlyChange } from '../lib/package-json-diff.mjs'

const toPosix = (p) => String(p).split(sep).join('/')
const relToRepo = (abs) => toPosix(relative(REPO, abs))

const argv = process.argv.slice(2)
const fullIdx = argv.indexOf('--full')
const filesIdx = argv.indexOf('--files')
const quick = argv.includes('--quick')
const planOnly = argv.includes('--plan')
const explicitFiles = filesIdx >= 0 ? argv.slice(filesIdx + 1).filter((a) => !a.startsWith('--')) : null
// 输入指纹先于账本入口算：start 行之后的任何写入都不该算进「本轮的输入」
// 算指纹失败不拖垮自检：fps 传 null（本轮不复用），其余段照跑，脏在 stdout 里明说原因
const fps = computeFps({ root: REPO })
if (fps.error) console.log(`[指纹] 未算出（${fps.error}）：本次不复用`)
// 账本入口：放在任何早期退出（--full / 无改动）之前，早退也留 start/end 一对
// 首行保留 `{ tier: ...` 的形态：check-run-instrumentation.test.mjs 用它钉「入口确实调了写方、并带上档位」
startCheckRun({ tier: quick ? 'L2' : 'L3',
  cmd: quick ? 'check:quick' : 'check:impact',
  argv,
  mode: quick ? 'check:quick' : 'check:impact',
  fps: fps.error ? null : fps.fps,
  fpsDate: fps.fpsDate })

// 账本保留期收口：超期日分片按月打包（与 check-all 同一入口动作）。这段是旁路——归档失败只警告一行，
// 不影响本档判定，也不因账本目录异常而中断自检。
try {
  archive({ root: REPO })
} catch (e) {
  console.warn(`[账本] 归档超期分片失败：${e.message}`)
}

// ── 改动文件 ────────────────────────────────────────────────────────────────
const git = (args) => spawnSync('git', args, { cwd: REPO, encoding: 'utf8' })
function changedFiles() {
  if (explicitFiles && explicitFiles.length > 0) return explicitFiles.map(toPosix)
  const diff = git(['diff', '--name-only', '--diff-filter=ACMR', 'HEAD'])
  if (diff.error || diff.status !== 0) return null
  const untracked = git(['ls-files', '--others', '--exclude-standard'])
  if (untracked.error || untracked.status !== 0) return null
  const all = `${diff.stdout}\n${untracked.stdout}`.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
  return [...new Set(all.map(toPosix))]
}

// ── 全局输入与可归类根 ──────────────────────────────────────────────────────
const GLOBAL_FILES = new Set([
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'tsconfig.build.json',
  'scripts/check-all.mjs',
  'scripts/common/tools/check-impact.mjs',
])
const GLOBAL_PREFIXES = ['data/', 'scripts/common/lib/']
const KNOWN_PREFIXES = ['skills/', 'src/', 'scripts/', 'docs/', 'skilldependencies/']

function classify(file) {
  if (GLOBAL_FILES.has(file)) return 'global'
  if (GLOBAL_PREFIXES.some((p) => file.startsWith(p))) return 'global'
  if (KNOWN_PREFIXES.some((p) => file.startsWith(p))) return 'scoped'
  return 'unknown'
}

// package.json 只差 scripts 键时不升级全量：HEAD 版取不到（git 失败、尚无提交）或工作区文件读不到，
// 一律按全局输入处理（宁可多跑）
function isGlobalInput(file) {
  if (file !== 'package.json') return classify(file) === 'global'
  const head = git(['show', 'HEAD:package.json'])
  let work = null
  try {
    work = readFileSync(join(REPO, 'package.json'), 'utf8')
  } catch { /* 工作区没有 package.json：按全局输入处理 */ }
  return !isScriptsOnlyChange({ head: head.error || head.status !== 0 ? null : head.stdout, work })
}

// ── 测试发现面与依赖闭包 ────────────────────────────────────────────────────
const SKIP_DIRS = new Set(['node_modules', '.git', '.session', 'tmp', 'output', 'docs'])
function walk(dir, out = []) {
  let entries
  try { entries = readdirSync(dir, { withFileTypes: true }) } catch { return out }
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue
    const p = join(dir, e.name)
    if (e.isDirectory()) walk(p, out)
    else if (/\.test\.(mjs|ts)$/.test(e.name)) out.push(p)
  }
  return out
}

const readCache = new Map()
const read = (p) => {
  if (!readCache.has(p)) readCache.set(p, readFileSync(p, 'utf8'))
  return readCache.get(p)
}

const IMPORT_RE = /(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g
function resolveLocal(fromFile, spec) {
  const base = resolve(dirname(fromFile), spec)
  const candidates = [base, `${base}.mjs`, `${base}.ts`, `${base}.js`, join(base, 'index.mjs'), join(base, 'index.ts')]
  return candidates.find((c) => existsSync(c)) ?? null
}

function closureOf(testFile) {
  const seen = new Set()
  const stack = [testFile]
  while (stack.length > 0) {
    const cur = stack.pop()
    if (seen.has(cur)) continue
    seen.add(cur)
    let text
    try { text = read(cur) } catch { continue }
    IMPORT_RE.lastIndex = 0
    let m
    while ((m = IMPORT_RE.exec(text)) !== null) {
      const target = resolveLocal(cur, m[1])
      if (target && !seen.has(target)) stack.push(target)
    }
  }
  seen.delete(testFile)
  return seen
}

// ── 主流程 ──────────────────────────────────────────────────────────────────
function runFull(reason) {
  if (planOnly) {
    console.log(`[impact] --plan：本会升级全量（${reason}），预览模式不执行`)
    process.exit(0)
  }
  console.log(`[impact] 升级全量：${reason}`)
  const r = spawnSync(process.execPath, [join(REPO, 'scripts', 'check-all.mjs')], { cwd: REPO, stdio: 'inherit', env: { ...process.env, CHECK_LOG_PARENT: 'impact' } })
  process.exit(r.status ?? 1)
}

if (fullIdx >= 0) runFull('显式 --full')

const changed = changedFiles()
if (changed === null) runFull('git 不可用，无法确定改动面')
if (changed.length === 0) {
  // 没有改动就没有「影响面」可判：不跑任何检查，也不用「通过」措辞——否则会被读成「测试已通过」
  console.log('impact 未执行（没有检测到改动文件；要验证请跑 npm run check）')
  process.exit(0)
}

// 升级判定放到影响面算完之后：全局输入 / 无法归类的路径也要在 end 行留下 changed / affected / tests
// （先算再升级只多花一次测试遍历，换来账本字段在每条升级路径上都齐）

// 受影响的测试：import 闭包 ∪ 源码文本命中
// 文本命中词：src/scripts 用文件名，skills 用技能名（SKILL.md 这类通用名不参与，
// 否则每个技能改动都会命中所有测试，等于没筛）
const tests = walk(REPO)
const changedAbs = changed.map((f) => resolve(REPO, f))
const codeChanged = changed.filter((f) => f.startsWith('src/') || f.startsWith('scripts/'))
const skillChanged = changed.filter((f) => f.startsWith('skills/'))
const tokens = new Set()
for (const f of codeChanged) tokens.add(f.split('/').pop())
// package.json 不再只因改动就升级全量：直接读它的测试（npm script 入口镜像等）仍要按文本命中跑到
if (changed.includes('package.json')) tokens.add('package.json')
for (const f of skillChanged) {
  const m = f.match(/^skills\/([^/]+)\//)
  if (m) tokens.add(m[1])
}
tokens.delete('SKILL.md')
tokens.delete('index.ts')
const needles = [...tokens].filter(Boolean)
// 技能改动额外加两个哨兵词：本仓有 11 个测试是「遍历所有技能」的（不出现具体技能名），
// 只按技能名筛会漏掉它们。实测这 11 个文件合计不到 2 秒，多跑换不漏。
if (skillChanged.length > 0) needles.push('SKILL.md', 'listSkillDirs')

const affected = []
for (const t of tests) {
  const deps = closureOf(t)
  if (changedAbs.some((c) => deps.has(c))) { affected.push(t); continue }
  if (needles.length > 0) {
    let text = ''
    try { text = read(t) } catch { /* 读不到就跳过文本命中 */ }
    if (needles.some((n) => text.includes(n))) affected.push(t)
  }
}
// testsN 是用例数（下游拿它跟用例基线比）：本档不跑测试就数不出用例数，故记 null，不拿文件数顶替；
// 「将跑几个测试文件」另开 affectedFilesN。用例总数要等测试段跑完才有，而测试段用 stdio:'inherit'
// 流式透传（不缓冲就没有 TAP 可数），所以本档无法补齐 testsN。
setRunMeta({ changed: changed.length, affected: affected.length, tests: tests.length, testsN: null, affectedFilesN: affected.length })

const globalHit = changed.filter(isGlobalInput)
if (globalHit.length > 0) runFull(`改动命中全局输入：${globalHit.join(', ')}`)
const unknown = changed.filter((f) => classify(f) === 'unknown')
if (unknown.length > 0) runFull(`无法归类的改动路径：${unknown.join(', ')}`)

if (codeChanged.length > 0 && affected.length === 0) {
  runFull(`改动了 ${codeChanged.length} 个 src/scripts 文件，但没有任何测试依赖它们（疑似发现面缺口）`)
}

console.log(`[impact] 改动 ${changed.length} 个文件（src/scripts ${codeChanged.length} 个）`)
console.log(`[impact] 受影响测试 ${affected.length} / ${tests.length} 个文件`)
for (const f of changed.slice(0, 12)) console.log(`[impact]   改动：${f}`)
if (changed.length > 12) console.log(`[impact]   改动：…另有 ${changed.length - 12} 个`)

// 第一段：非测试段（tsc / 语法 / markdown / 各门禁），语义与全量一致
if (planOnly) {
  console.log('[impact] --plan：只列计划，不执行任何检查')
  for (const t of affected) console.log(`[impact]   将跑测试：${relToRepo(t)}`)
  process.exit(0)
}

if (quick) {
  console.log('[impact] ── L2（--quick）：跳过非测试段，只查改动文件语法 + 类型 + 受影响测试')
  let syntaxBad = 0
  for (const f of changed.filter((x) => /\.mjs$/.test(x))) {
    const r = spawnSync(process.execPath, ['--check', resolve(REPO, f)], { cwd: REPO, encoding: 'utf8' })
    if (r.status !== 0) { syntaxBad += 1; console.error(`[impact] 语法失败：${f}\n${r.stderr}`) }
  }
  if (syntaxBad > 0) process.exit(1)
  // 只查 .mjs 会漏掉 .ts 类型错误（本仓 src/ 全量是 TS），所以 L1 也要过一遍 tsc：实测约 0.2 秒。
  const tsc = spawnSync(process.execPath, [join(REPO, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit'], {
    cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  })
  if (tsc.status !== 0) {
    const diag = `${tsc.stdout ?? ''}${tsc.stderr ?? ''}`.split(/\r?\n/).filter((l) => /error TS/.test(l)).slice(0, 20)
    console.error(`[impact] 类型检查未通过（tsc --noEmit）\n${diag.join('\n') || '(tsc 未打印 error TS 行)'}`)
    process.exit(1)
  }
} else {
  console.log('[impact] ── 段 1/2：非测试段（check-all --skip-tests）')
  const gate = spawnSync(process.execPath, [join(REPO, 'scripts', 'check-all.mjs'), '--skip-tests'], { cwd: REPO, stdio: 'inherit', env: { ...process.env, CHECK_LOG_PARENT: 'impact' } })
  if (gate.status !== 0) {
    console.error('[impact] 非测试段未通过')
    process.exit(gate.status ?? 1)
  }
}

// 第二段：受影响的测试
let testStatus = 0
if (affected.length > 0) {
  console.log(`[impact] ── 段 2/2：受影响测试 ${affected.length} 个文件`)
  // 与 check-all 同口径：并发度解析与非法值报错的单源在 ../lib/test-concurrency.mjs
  const conc = testConcurrencyArgs()
  if (conc.error) {
    console.error(`[impact] ${conc.error}`)
    process.exit(2)
  }
  if (conc.note) console.log(`[impact] ${conc.note}`)
  const r = spawnSync(process.execPath, ['--test', ...conc.args, '--test-reporter=tap', ...affected.map(relToRepo)], { cwd: REPO, stdio: 'inherit' })
  testStatus = r.status ?? 1
} else {
  console.log('[impact] ── 段 2/2：无需跑测试（没有任何测试依赖本次改动）')
}

if (testStatus !== 0) {
  console.error('impact 未通过（受影响测试有失败）')
  process.exit(testStatus)
}
const laneName = quick ? 'L2：仅改动文件语法 + 受影响测试' : 'L3：非测试段全跑 + 受影响测试'
console.log(`impact 通过（${laneName} ${affected.length} 个测试文件；交付请以 npm run check 全量为准）`)
