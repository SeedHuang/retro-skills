// scripts/common/tools/check-runs-report.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { REPO } from '../lib/repo-root.mjs'

const CLI = fileURLToPath(new URL('./check-runs-report.mjs', import.meta.url))
const now = Date.now()
function run(rows, args = []) {
  const dir = mkdtempSync(join(tmpdir(), 'crr-'))
  const file = join(dir, 'runs.jsonl')
  writeFileSync(file, rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  return spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file } })
}
const end = (id, tier, durMs, outBytes = 10, findings = 0, parent = null) => ({ v: 1, id, kind: 'end', tier, cmd: 'x', atMs: now, durMs, exit: 0, outBytes, errBytes: 0, findings })
const start = (id, tier, parent = null) => ({ v: 1, id, kind: 'start', tier, cmd: 'x', atMs: now, parent, branch: 'master', pid: 1 })
const gate = (id, gate, durMs) => ({ v: 1, id, kind: 'gate', gate, atMs: now, durMs, exit: 0, outBytes: 0 })

// ── 日分片目录（--root 指向临时仓根） ──────────────────────────────────────────
const pad2 = (n) => String(n).padStart(2, '0')
const ymd = (d, deltaDays = 0) => {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + deltaDays)
  return `${x.getFullYear()}-${pad2(x.getMonth() + 1)}-${pad2(x.getDate())}`
}
// 第 n 天前（0 = 今天）的分片名与其行的 atMs（取该日中午，保证落在该日窗口内）
const dayOf = (daysAgo) => {
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  return { name: `runs-${ymd(d, -daysAgo)}.jsonl`, atMs: new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysAgo, 12).getTime() }
}
function shard(day, rows) {
  return rows.map((r) => ({ ...r, atMs: day.atMs, at: new Date(day.atMs).toISOString() }))
}
function makeRoot(files) {
  const root = mkdtempSync(join(tmpdir(), 'crr-root-'))
  const dir = join(root, '.session', 'log', 'check')
  mkdirSync(dir, { recursive: true })
  for (const [name, rows] of Object.entries(files)) {
    writeFileSync(join(dir, name), rows.map((r) => JSON.stringify(r)).join('\n') + '\n')
  }
  return root
}
function runRoot(root, args = []) {
  return spawnSync(process.execPath, [CLI, '--root', root, ...args], { encoding: 'utf8' })
}

test('空账本首行 check-runs：无记录，exit 0', () => {
  const r = run([])
  assert.equal(r.status, 0)
  assert.match(r.stdout, /^check-runs：无记录/)
})

test('有样本首行 check-runs 报告，四段齐', () => {
  const r = run([start('a', 'L3'), end('a', 'L3', 20), gate('a', 'tests', 5)], ['--json'])
  assert.equal(r.status, 0)
  const j = JSON.parse(r.stdout)
  for (const k of ['byTier', 'cost', 'findings', 'slowGates']) assert.ok(k in j, k)
  assert.equal(j.runs.topLevel, 1)
})

test('medMs 是中位数而不是均值', () => {
  const r = run([
    start('a', 'L4'), end('a', 'L4', 1), gate('a', 't', 1000),
    gate('a', 't', 1000), gate('a', 't', 9000),
  ], ['--top', '50', '--json'])
  const j = JSON.parse(r.stdout)
  const g = j.slowGates.find((x) => x.gate === 't')
  assert.equal(g.n, 3)
  assert.equal(g.medMs, 1000)
  assert.equal(g.totalMs, 11000)
})

test('子运行不计入顶层墙钟', () => {
  const r = run([
    start('p', 'L3'), start('c', 'L4', 'impact'),
    end('c', 'L4', 80, 10, 0), end('p', 'L3', 100, 10, 0),
  ], ['--json'])
  const j = JSON.parse(r.stdout)
  assert.equal(j.runs.topLevel, 1)
  assert.equal(j.runs.subRuns, 1)
  assert.equal(j.cost.wallMs, 100)
})

test('升级运行的 finding 只在父行计一次', () => {
  const r = run([
    start('p', 'L3'), start('c', 'L4', 'impact'),
    end('c', 'L4', 80, 10, 1), end('p', 'L3', 100, 10, 1),
  ], ['--json'])
  const j = JSON.parse(r.stdout)
  assert.equal(j.findings.total, 1)
  assert.equal(j.findings.runsWithFindings, 1)
  assert.equal(j.findings.hitRate, 1)
  assert.equal(j.runs.subRuns, 1)
})

test('--top 非法 exit 2', () => {
  const r = run([start('a', 'L3'), end('a', 'L3', 1)], ['--top', 'abc'])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /--top/)
})

test('窗口端点回落 atMs：窗口内只有 gate 行也不打 null', () => {
  const r = run([gate('a', 't', 5)], ['--json'])
  const j = JSON.parse(r.stdout)
  assert.equal(typeof j.window.from, 'string')
  assert.equal(typeof j.window.to, 'string')
})

test('--since 非法 exit 2 并给枚举', () => {
  const r = run([start('a', 'L3'), end('a', 'L3', 1)], ['--since', '7x'])
  assert.equal(r.status, 2)
  assert.match(r.stderr, /<n>d/)
})

test('坏行跳过，exit 0', () => {
  const dir = mkdtempSync(join(tmpdir(), 'crr-bad-'))
  const file = join(dir, 'runs.jsonl')
  writeFileSync(file, '{not json}\n' + JSON.stringify(end('a', 'L3', 1)) + '\n')
  const r = spawnSync(process.execPath, [CLI, '--json'], { encoding: 'utf8', env: { ...process.env, CHECK_RUN_LOG_FILE: file } })
  assert.equal(r.status, 0)
  assert.equal(JSON.parse(r.stdout).runs.total, 1)
})

// ── 多分片：跨零点 join / 中断 / 窗口 / 旧文件兼容 / 跳过率 ─────────────────────

test('跨零点：start 在前一日分片、end 在今日分片，不算中断', () => {
  const d0 = dayOf(1)
  const d1 = dayOf(0)
  const root = makeRoot({
    [d0.name]: shard(d0, [start('x', 'L4')]),
    [d1.name]: shard(d1, [end('x', 'L4', 30)]),
  })
  const r = runRoot(root, ['--json'])
  assert.equal(r.status, 0)
  const j = JSON.parse(r.stdout)
  assert.equal(j.runs.total, 1)
  assert.equal(j.runs.interrupted, 0)
  assert.equal(j.byTier.find((t) => t.tier === 'L4').n, 1)
})

test('只有 start 没有 end：计为中断', () => {
  const d0 = dayOf(0)
  const root = makeRoot({ [d0.name]: shard(d0, [start('y', 'L3')]) })
  const j = JSON.parse(runRoot(root, ['--json']).stdout)
  assert.equal(j.runs.total, 0)
  assert.equal(j.runs.interrupted, 1)
})

test('默认 3 天窗口：更早的分片不计入，并打印未计入提示', () => {
  const d0 = dayOf(0)
  const old = dayOf(5)
  const root = makeRoot({
    [d0.name]: shard(d0, [start('a', 'L3'), end('a', 'L3', 10)]),
    [old.name]: shard(old, [start('b', 'L3'), end('b', 'L3', 999)]),
  })
  const text = runRoot(root)
  assert.equal(text.status, 0)
  assert.match(text.stdout, /窗口起点 \d{4}-\d{2}-\d{2}，早于此的 1 个分片未计入（--since all 读全部）/)
  // 5 天前那条 durMs 999 的行不参与统计
  assert.equal(JSON.parse(runRoot(root, ['--json']).stdout).runs.total, 1)
  assert.equal(JSON.parse(runRoot(root, ['--json']).stdout).byTier[0].maxMs, 10)
})

test('--since all 读全部分片', () => {
  const d0 = dayOf(0)
  const old = dayOf(5)
  const root = makeRoot({
    [d0.name]: shard(d0, [start('a', 'L3'), end('a', 'L3', 10)]),
    [old.name]: shard(old, [start('b', 'L3'), end('b', 'L3', 999)]),
  })
  const r = runRoot(root, ['--since', 'all', '--json'])
  const j = JSON.parse(r.stdout)
  assert.equal(j.runs.total, 2)
  assert.equal(j.window.excludedShards, 0)
  assert.doesNotMatch(r.stderr, /未计入/)
})

test('旧 runs.jsonl 与日分片并存：两者都读，同内容行不重复计数', () => {
  const d0 = dayOf(0)
  const dup = shard(d0, [start('a', 'L3'), end('a', 'L3', 10)])
  const legacyOnly = shard(d0, [start('b', 'L3'), end('b', 'L3', 20)])
  const root = makeRoot({
    [d0.name]: dup,
    'runs.jsonl': [...dup, ...legacyOnly], // 迁移到一半的样子：分片里已有，旧文件还在
  })
  const j = JSON.parse(runRoot(root, ['--json']).stdout)
  assert.equal(j.runs.total, 2) // a 只算一次 + b 一次
  assert.equal(j.byTier[0].n, 2)
})

test('skip 行：跳过率 = skip 行数 / 总运行数', () => {
  const d0 = dayOf(0)
  const rows = [
    start('a', 'L4'), end('a', 'L4', 10),
    start('b', 'L4'), end('b', 'L4', 10),
    // 跳过的那一轮同样写 end 行（Task 2 的账本约定），故分母含它
    start('s1', 'L4'), end('s1', 'L4', 1),
    start('s2', 'L3'), end('s2', 'L3', 1),
    { v: 1, id: 's1', kind: 'skip', tier: 'L4', durMs: 1, fps: 'f'.repeat(64), fpsDate: '2026-12-10', reusedFrom: '2026-12-09T00:00:00.000Z', reusedTests: 3 },
    { v: 1, id: 's2', kind: 'skip', tier: 'L3', durMs: 1, fps: 'e'.repeat(64), fpsDate: '2026-12-10', reusedFrom: '2026-12-09T00:00:00.000Z', reusedTests: 3 },
  ]
  const root = makeRoot({ [d0.name]: shard(d0, rows) })
  const j = JSON.parse(runRoot(root, ['--json']).stdout)
  assert.equal(j.runs.total, 4)
  assert.equal(j.skip.rows, 2)
  assert.equal(j.skip.rate, 0.5)
  // 复用命中与跳过率同口径（skip 行数 / 运行数），两次复用就是命中两次
  assert.equal(j.reuseHits.rows, 2)
  assert.equal(j.reuseHits.rate, 0.5)
  const text = runRoot(root).stdout
  assert.match(text, /跳过：2 个 skip 行 \/ 4 次运行（50%）/)
  assert.match(text, /复用命中：2 次 \/ 4 次运行（50%）/)
})

test('skip 行缺 A 类字段：报告 exit 1 并点名 id 与缺的字段', () => {
  const d0 = dayOf(0)
  const root = makeRoot({
    [d0.name]: shard(d0, [
      start('a', 'L4'), end('a', 'L4', 10),
      // 三个字段全缺：不知道复用了哪份输入、哪一次结论、多少个用例
      { v: 1, id: 'm1', kind: 'skip', tier: 'L4', durMs: 1 },
      // 只缺 reusedTests（绿复用的凭据不完整）
      { v: 1, id: 'm2', kind: 'skip', tier: 'L4', durMs: 1, fps: 'a'.repeat(64), reusedFrom: '2026-12-09T00:00:00.000Z' },
    ]),
  })
  const r = runRoot(root, ['--json'])
  assert.equal(r.status, 1)
  // JSON 仍完整可解析（报告照常打印，判红在打印之后）
  assert.equal(JSON.parse(r.stdout).skip.rows, 2)
  assert.match(r.stderr, /\[skip\] 行 m1 缺 A 类字段：fps, reusedFrom, reusedTests/)
  assert.match(r.stderr, /\[skip\] 行 m2 缺 A 类字段：reusedTests/)
  assert.match(r.stderr, /2 行 skip 缺 A 类字段/)
})

test('红复用（failedGate）允许没有 reusedTests，不判红', () => {
  const d0 = dayOf(0)
  const root = makeRoot({
    [d0.name]: shard(d0, [
      start('a', 'L4'), end('a', 'L4', 10),
      // 红复用没跑测试段：reusedTests 本就不存在，只有 failedGate 说明「上次是哪个门红的」
      { v: 1, id: 'r1', kind: 'skip', tier: 'L4', durMs: 1, fps: 'b'.repeat(64), reusedFrom: '2026-12-09T00:00:00.000Z', failedGate: 'tests' },
    ]),
  })
  const r = runRoot(root, ['--json'])
  assert.equal(r.status, 0)
  assert.equal(r.stderr, '')
})

test('读到旧 runs.jsonl 时提示迁移命令', () => {
  const d0 = dayOf(0)
  const root = makeRoot({ 'runs.jsonl': shard(d0, [start('b', 'L3'), end('b', 'L3', 20)]) })
  const text = runRoot(root)
  assert.equal(text.status, 0)
  assert.match(text.stdout, /检测到未迁移的 runs\.jsonl，跑 npm run check:runs:migrate/)
  // JSON 模式提示走 stderr，stdout 仍可解析
  const j = runRoot(root, ['--json'])
  assert.equal(j.status, 0)
  assert.equal(JSON.parse(j.stdout).runs.total, 1)
  assert.match(j.stderr, /npm run check:runs:migrate/)
})

test('package.json 有 check:runs:migrate 入口，且指向存在的脚本', () => {
  const pkg = JSON.parse(readFileSync(join(REPO, 'package.json'), 'utf8'))
  assert.equal(pkg.scripts['check:runs:migrate'], 'node scripts/common/tools/migrate-run-log.mjs')
  assert.equal(existsSync(join(REPO, 'scripts', 'common', 'tools', 'migrate-run-log.mjs')), true)
})

test('孤儿 end：start 被窗口切在窗外时，点名 orphanEnds 而不是当成干净样本', () => {
  const d0 = dayOf(0)
  const old = dayOf(5)
  const root = makeRoot({
    [old.name]: shard(old, [start('x', 'L4')]), // 窗口外，start 读不到
    [d0.name]: shard(d0, [end('x', 'L4', 30)]),
  })
  const j = JSON.parse(runRoot(root, ['--json']).stdout)
  assert.equal(j.runs.total, 1)
  assert.equal(j.runs.interrupted, 0) // start 不在窗口内，不算中断（它没丢，是被切掉了）
  assert.equal(j.runs.orphanEnds, 1)
  assert.match(runRoot(root).stdout, /孤儿 end：1 条（窗口切断了它们的 start）/)
  // 配对完整的运行不产生孤儿
  const ok = makeRoot({ [d0.name]: shard(d0, [start('a', 'L3'), end('a', 'L3', 10)]) })
  assert.equal(JSON.parse(runRoot(ok, ['--json']).stdout).runs.orphanEnds, 0)
})

test('缺 atMs 的行按「时间未知」保留，默认窗口不吃掉它', () => {
  const d0 = dayOf(0)
  const root = makeRoot({
    [d0.name]: [
      ...shard(d0, [start('a', 'L3'), end('a', 'L3', 10)]),
      // 账本兜底最小行：只有 kind / tier / id，没有任何时间字段
      { v: 1, id: 'm', kind: 'end', tier: 'L3', durMs: 5, exit: 0 },
    ],
  })
  const j = JSON.parse(runRoot(root, ['--json']).stdout)
  assert.equal(j.runs.total, 2)
  // 时间未知的行不当窗口端点，首行不能打出 null
  assert.equal(typeof j.window.from, 'string')
  assert.equal(typeof j.window.to, 'string')
})

test('只认分片名精确正则：.bak 与 latest.json 不进统计', () => {
  const d0 = dayOf(0)
  const root = makeRoot({
    [d0.name]: shard(d0, [start('a', 'L3'), end('a', 'L3', 10)]),
    'runs-legacy.jsonl.bak': shard(d0, [start('z', 'L3'), end('z', 'L3', 10)]),
    'latest.json': [],
  })
  writeFileSync(join(root, '.session', 'log', 'check', 'latest.json'), JSON.stringify(end('z', 'L3', 10)))
  const j = JSON.parse(runRoot(root, ['--since', 'all', '--json']).stdout)
  assert.equal(j.runs.total, 1)
})
