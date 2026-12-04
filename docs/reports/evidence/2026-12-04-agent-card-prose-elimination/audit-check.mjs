#!/usr/bin/env node
// audit-check.mjs —— 一次性审计脚手架（任务：agent 卡 0 散文收口 T0–T6）
// 目的：把 `audit-checklist.md` 的 §1 签前机器门 + §2 的 A 类（可重跑）项压成一条命令；
//       B 类历史留痕（各批中间读数 / 三批 revert 演练）不在本脚本范围，按清单 §3 只读台账与日志。
// 输出契约：逐项 `PASS` / `FAIL` / `SKIP`；末行 `audit ok（n 项全过；SKIP m）` 或 `audit fail（f 项 FAIL / 共 n 项；PASS p / SKIP m）`；
//           任一 FAIL → 退出 1；用法错或 --root 指错（缺本仓必需路径）→ 退出 2。SKIP 只表示「证据未落盘」，不算通过。
// 用法：node docs/reports/evidence/2026-12-04-agent-card-prose-elimination/audit-check.mjs [--root <仓根>] [--full]
// 零外部依赖：只用 node 内置模块，也不 import 仓内代码（避免和 scripts/ 的布局守卫耦合）。
import { readFileSync, existsSync, readdirSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const USAGE = 'audit-check usage: [--root <仓根>] [--full]'
const argv = process.argv.slice(2)
const KNOWN = new Set(['--root', '--full'])
for (const a of argv) {
  if (a.startsWith('--') && !KNOWN.has(a)) {
    console.error(`${USAGE}（不认识的参数：${a}）`)
    process.exit(2)
  }
}
const rootAt = argv.indexOf('--root')
if (rootAt >= 0 && (!argv[rootAt + 1] || argv[rootAt + 1].startsWith('--'))) {
  console.error(`${USAGE}（--root 缺参数值）`)
  process.exit(2)
}
const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = rootAt >= 0 ? resolve(argv[rootAt + 1]) : resolve(HERE, '..', '..', '..', '..')
const FULL = argv.includes('--full')
const HASHES = join(ROOT, 'tmp', 'hashes')

const results = []
const add = (state, name, detail) => results.push({ state, name, detail })
const pass = (name, detail) => add('PASS', name, detail)
const fail = (name, detail) => add('FAIL', name, detail)
const skip = (name, detail) => add('SKIP', name, detail)

// 预检：--root 指错时先报缺什么，别让后面的 readdir 抛栈（栈退出也是 1，会和「有 FAIL」混淆）
const REQUIRED = [
  'scripts/dev-workflow/checks/check-gate-record.mjs',
  'scripts/common/checks/prose-scan.mjs',
  'scripts/common/checks/check-expressiveness.mjs',
  'scripts/common/tools/coverage-matrix.mjs',
  'src',
  'data/docgen/models/agents/jsons',
  'output',
]
{
  const missing = REQUIRED.filter((r) => !existsSync(join(ROOT, r)))
  if (missing.length) {
    console.error(`audit-check: ${ROOT} 缺 ${missing.join('、')}；fresh clone 先跑 npm run agents:generate / rules:generate / index:write / attribution:write，或 --root 指向仓库根`)
    process.exit(2)
  }
}

const nodeRun = (rel, extra = []) => spawnSync(process.execPath, [join(ROOT, rel), ...extra], { cwd: ROOT, encoding: 'utf8' })
const firstLine = (s) => String(s ?? '').split(/\r?\n/).find((l) => l.trim()) ?? ''
const lastLine = (s) => String(s ?? '').split(/\r?\n/).filter((l) => l.trim()).pop() ?? ''
const readText = (rel) => readFileSync(join(ROOT, rel), 'utf8')
const exists = (rel) => existsSync(join(ROOT, rel))

// ── 1 签前机器门 ──────────────────────────────────────────────
{
  const r = nodeRun('scripts/dev-workflow/checks/check-gate-record.mjs')
  const head = firstLine(r.stdout)
  if (r.status === 0 && /^gate-record ok/m.test(r.stdout)) pass('gate-record 机械判据', head)
  else fail('gate-record 机械判据', `退出 ${r.status}；首行「${head}」；期望 gate-record ok（tasks 15；R1/R2/R3/R6/R9 + 上限全过）`)
}

const CODES = ['POLICY_PROSE', 'TEXT_PASSTHROUGH', 'TEXT_PASSTHROUGH_TREE', 'NO_CARRIER', 'DERIVABLE_FIELD', 'SECTION_PROSE', 'LEGACY_SECTION', 'DEAD_SECTION_TREE']
const codesOf = (s) => {
  const out = {}
  for (const k of CODES) {
    const m = new RegExp(`(?:^|[（\\s])${k}=(\\d+)`).exec(String(s))
    if (m) out[k] = Number(m[1])
  }
  return out
}

{
  const r = nodeRun('scripts/common/checks/prose-scan.mjs', ['--report'])
  const head = firstLine(r.stdout)
  const codes = codesOf(head)
  const missing = CODES.filter((k) => codes[k] === undefined)
  const dirty = CODES.filter((k) => codes[k] !== 0)
  const structural = ['products=19', 'models=18'].filter((t) => !head.includes(t))
  if (r.status !== 0) fail('七码全 0（--report）', `退出 ${r.status}；首行「${head}」`)
  else if (missing.length) fail('七码全 0（--report）', `首行缺码：${missing.join('、')}`)
  else if (dirty.length) fail('七码全 0（--report）', `${dirty.map((k) => `${k}=${codes[k]}`).join(' ')}；期望全 0`)
  else if (structural.length) fail('七码全 0（--report）', `首行缺 ${structural.join(' / ')}；首行「${head}」`)
  else pass('七码全 0（--report）', head.slice(head.indexOf('（') + 1, head.indexOf('；')))
}

{
  const r = nodeRun('scripts/common/checks/prose-scan.mjs', ['--check'])
  if (r.status === 0) pass('--check 绿（退出 0）', firstLine(r.stdout))
  else fail('--check 绿（退出 0）', `退出 ${r.status}；首行「${firstLine(r.stdout)}」`)
}

{
  const fixture = join('tmp', 'facts-bad.json')
  if (!exists(fixture)) skip('--check 红（注入长句，退出 1）', `缺 ${fixture}（一次性夹具未落盘，按清单 §3 记不可复算）`)
  else {
    const r = nodeRun('scripts/common/checks/prose-scan.mjs', ['--check', '--facts', fixture])
    const head = firstLine(r.stdout)
    const codes = codesOf(head)
    if (r.status === 1 && (codes.POLICY_PROSE ?? 0) > 0) pass('--check 红（注入长句，退出 1）', `退出 1；POLICY_PROSE=${codes.POLICY_PROSE}`)
    else fail('--check 红（注入长句，退出 1）', `退出 ${r.status}（期望 1）；首行「${head}」`)
  }
}

{
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts/common/checks/prose-scan.mjs'), '--root', '..\\..'], { cwd: ROOT, encoding: 'utf8' })
  const head = firstLine(r.stderr || r.stdout)
  if (r.status === 2 && /不得含路径穿越段/.test(head)) pass('--root 穿越（退出 2）', head)
  else fail('--root 穿越（退出 2）', `退出 ${r.status}（期望 2）；首行「${head}」`)
}

{
  const r = nodeRun('scripts/common/checks/check-expressiveness.mjs', ['--check'])
  const head = firstLine(r.stdout)
  if (r.status === 0 && /^expressiveness ok/.test(head) && /POLICY_PROSE=0/.test(head)) pass('合并入口阻断（expressiveness --check）', head.slice(0, 120))
  else fail('合并入口阻断（expressiveness --check）', `退出 ${r.status}；首行「${head.slice(0, 120)}」`)
}

{
  const r = nodeRun('scripts/common/checks/prose-scan.test.mjs')
  const out = `${r.stdout}\n${r.stderr}`
  const p = /(?:ℹ|#)\s*pass (\d+)/.exec(out)
  const f = /(?:ℹ|#)\s*fail (\d+)/.exec(out)
  const passN = p ? Number(p[1]) : -1
  const failN = f ? Number(f[1]) : -1
  if (r.status === 0 && failN === 0 && passN >= 14) pass('prose-scan 单测', `pass ${passN} / fail ${failN}`)
  else fail('prose-scan 单测', `退出 ${r.status}；pass ${passN} / fail ${failN}（期望 pass ≥ 14、fail 0）`)
}

{
  const r = nodeRun('scripts/common/tools/coverage-matrix.mjs')
  const out = String(r.stdout ?? '')
  const want = [['permissions', 18], ['ban', 9], ['escalation', 9], ['duty', 18], ['must', 18], ['conflict', 18]]
  const bad = want.filter(([seg, seats]) => !new RegExp(`^${seg}\\s+0\\s+${seats}\\b`, 'm').test(out))
  if (r.status !== 0) fail('coverage-matrix（五段全走树）', `退出 ${r.status}；末行「${lastLine(out)}」`)
  else if (bad.length) fail('coverage-matrix（五段全走树）', `不符：${bad.map(([s, n]) => `${s} 0 ${n}`).join('、')}`)
  else pass('coverage-matrix（五段全走树）', lastLine(out))
}

// ── 2 逐行 A 类证据（可重跑） ──────────────────────────────────
const hashCompare = (left, right) => {
  const load = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))
  const a = load(left)
  const b = new Map(load(right).map((x) => [x.Path, x.Hash]))
  const changed = a.filter((x) => b.get(x.Path) !== x.Hash).map((x) => x.Path.replace(/^.*[\\/]/, ''))
  return { total: a.length, same: a.length - changed.length, changed }
}

{
  const left = join(HASHES, 't6-now.json')
  const right = join(HASHES, 't5-before.json')
  if (!existsSync(left) || !existsSync(right)) skip('③@T6 哈希（t6-now vs t5-before）', '缺 tmp/hashes 证据（按清单 §3 记不可复算）')
  else {
    const { total, same, changed } = hashCompare(left, right)
    if (changed.length === 0 && same === total) pass('③@T6 哈希（t6-now vs t5-before）', `same=${same} changed=0 total=${total}`)
    else fail('③@T6 哈希（t6-now vs t5-before）', `changed=${changed.length}：${changed.slice(0, 5).join('、')}`)
  }
}

{
  const left = join(HASHES, 't3-before.json')
  const right = join(HASHES, 't3-after.json')
  if (!existsSync(left) || !existsSync(right)) skip('③@T3b 哈希（t3-before vs t3-after）', '缺 tmp/hashes 证据（按清单 §3 记不可复算）')
  else {
    const { total, same, changed } = hashCompare(left, right)
    if (changed.length === 0 && same === total) pass('③@T3b 哈希（t3-before vs t3-after）', `same=${same} changed=0 total=${total}`)
    else fail('③@T3b 哈希（t3-before vs t3-after）', `changed=${changed.length}：${changed.slice(0, 5).join('、')}`)
  }
}

{
  const a = nodeRun('scripts/common/checks/prose-scan.mjs', ['--report'])
  const b = nodeRun('scripts/common/checks/prose-scan.mjs', ['--report'])
  if (a.status === 0 && b.status === 0 && a.stdout === b.stdout && a.stdout.trim()) pass('--report 幂等（两次同字节）', `len=${a.stdout.length}`)
  else fail('--report 幂等（两次同字节）', `退出 ${a.status}/${b.status}；输出${a.stdout === b.stdout ? '相同' : '不同'}`)
}

{
  const hits = []
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name)
      if (e.isDirectory()) walk(p)
      else if (/\.tsx?$/.test(e.name)) {
        readFileSync(p, 'utf8').split(/\r?\n/).forEach((line, i) => {
          if (/renderAuthority|renderBan/.test(line)) hits.push({ p, line: line.trim(), no: i + 1 })
        })
      }
    }
  }
  walk(join(ROOT, 'src'))
  const calls = hits.filter((h) => !/^(\/\/|\/\*|\*)/.test(h.line))
  if (calls.length) fail('renderAuthority / renderBan 无实现调用', `${calls.length} 处非注释命中：${calls.slice(0, 3).map((h) => `${h.p}:${h.no}`).join('、')}`)
  else pass('renderAuthority / renderBan 无实现调用', `仅 ${hits.length} 处注释命中`)
}

{
  const dir = join(ROOT, 'data', 'docgen', 'models', 'agents', 'jsons')
  const bad = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .filter((e) => /"kind"\s*:\s*"(policy|default)"/.test(readFileSync(join(dir, e.name, 'index.json'), 'utf8')))
    .map((e) => e.name)
  if (bad.length) fail('boundary.kind 数据残留为 0', `仍存在：${bad.join('、')}`)
  else pass('boundary.kind 数据残留为 0', '18 份 index.json 无 policy/default 型 kind')
}

{
  const shared = JSON.parse(readText('data/docgen/models/agents/jsons/_shared.json'))
  const rules = Array.isArray(shared.globalRules) ? shared.globalRules : []
  const withCriterion = rules.filter((x) => x && x.criterion).length
  if (rules.length === 2 && withCriterion === 2) pass('globalRules 每条带 criterion', `${rules.length}/${rules.length} ${withCriterion}/2`)
  else fail('globalRules 每条带 criterion', `实得 ${rules.length} 条，带 criterion ${withCriterion} 条（期望 2/2 与 2/2）`)
}

{
  const rel = join('src', 'docgen', 'builders', 'agents', 'components', 'renderBoundary.ts')
  const text = readText(rel)
  const hits = ['本席未授任何命令', '兜底：凡'].filter((s) => text.includes(s))
  if (hits.length) fail('两句硬编码句归零（renderBoundary）', `仍含：${hits.join('、')}`)
  else pass('两句硬编码句归零（renderBoundary）', rel)
}

{
  const r = spawnSync('git', ['status', '--short'], { cwd: ROOT, encoding: 'utf8' })
  if (r.error || r.status !== 0) skip('git 工作树干净', '非 git 仓库或 git 不可用')
  else {
    // 只判已跟踪文件的改动；`??` 是新档案（本脚本自己就是），不算「未提交改动」
    const lines = r.stdout.split(/\r?\n/).map((l) => l.trimEnd()).filter(Boolean)
    const mods = lines.filter((l) => !l.startsWith('??'))
    const untracked = lines.length - mods.length
    if (mods.length) fail('git 工作树干净', `已跟踪文件改动 ${mods.length} 项：${mods.slice(0, 3).join('、')}`)
    else pass('git 工作树干净', `已跟踪改动 0；未跟踪 ${untracked} 项`)
  }
}

{
  const r = nodeRun('scripts/dev-workflow/checks/check-current-plans.mjs')
  // 计划收口前后行文不同：进行中打印 `deps …`，已完成打印 `已完成（跳过判据）`——两者都算在册
  const line = String(r.stdout ?? '').split(/\r?\n/).find((l) => l.includes('[agent-card-prose-elimination]')) ?? ''
  if (r.status === 0 && line) pass('check:plans（本计划在册且全清单通过）', line.trim())
  else fail('check:plans（本计划在册且全清单通过）', `退出 ${r.status}；末行「${lastLine(r.stdout)}」`)
}

if (FULL) {
  const r = nodeRun('scripts/check-all.mjs')
  if (r.status === 0 && /^check 全部通过/m.test(r.stdout)) pass('全仓 check（--full）', lastLine(r.stdout))
  else fail('全仓 check（--full）', `退出 ${r.status}；末行「${lastLine(r.stdout)}」`)
} else {
  skip('全仓 check（--full）', '未加 --full；需全量门时追加该参数（约 3.5 分钟）')
}

// ── 输出 ──────────────────────────────────────────────────────
for (const x of results) console.log(`[${x.state}] ${x.name}：${x.detail}`)
const fails = results.filter((x) => x.state === 'FAIL').length
const passes = results.filter((x) => x.state === 'PASS').length
const skips = results.filter((x) => x.state === 'SKIP').length
if (fails > 0) {
  console.log(`\naudit fail（${fails} 项 FAIL / 共 ${results.length} 项；PASS ${passes} / SKIP ${skips}）`)
  process.exit(1)
}
console.log(`\naudit ok（${passes} 项全过；SKIP ${skips}）`)
