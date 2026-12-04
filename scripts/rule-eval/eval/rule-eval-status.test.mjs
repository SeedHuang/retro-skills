// rule-eval-status CLI 测试：文法 / JSON 契约 / 报告四态 / 只读 / 多 rule 隔离
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyRule, loadRuleState } from '../lib/rule-eval-state.mjs'
import { checklistCacheKey } from './rule-exec.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const CLI = join(HERE, 'rule-eval-status.mjs')
const SRC = join(process.cwd(), 'data', 'docgen', 'models', 'rules', 'jsons', 'evidence-before-conclusion')

function makeRoot({ rule = 'demo' } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'rule-status-'))
  const R = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule)
  const copy = (rel) => {
    const to = join(R, rel)
    mkdirSync(dirname(to), { recursive: true })
    copyFileSync(join(SRC, rel), to)
  }
  for (const rel of ['understanding/questions.json', 'understanding/leaves.json', 'understanding/matrix.json', 'understanding/runs/fact-c06.json', 'execution/tasks.json', 'eval/cases.json', 'eval/answers.json']) copy(rel)
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  copyFileSync(join(process.cwd(), 'output', 'rules', 'evidence-before-conclusion.md'), join(root, 'output', 'rules', `${rule}.md`))
  return { root, rule }
}

function seedEvidence(root, rule, model) {
  const R = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule)
  const p = join(R, 'understanding', 'runs', model, 'C01-20261123-01.json')
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, JSON.stringify({ runId: 'C01-20261123-01', questionId: 'C01', modelId: model, specVersion: 'v2' }))
}

function seedReport(root, rule, model, mtimeMs) {
  const dir = join(root, 'docs', 'reports', 'evaluation', 'rule', `20261123120000-${rule}-four-dim`)
  mkdirSync(dir, { recursive: true })
  const p = join(dir, `rule-four-dim-report-${model}.md`)
  writeFileSync(p, '# report\n')
  utimesSync(p, new Date(mtimeMs), new Date(mtimeMs))
  return { dir, p }
}

function treeFingerprint(dir) {
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]))
  const rows = walk(dir).sort().map((p) => `${p}\t${statSync(p).size}\t${statSync(p).mtimeMs}`)
  return createHash('sha256').update(rows.join('\n')).digest('hex')
}

const runCli = (args, opts = {}) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', ...opts })

test('legacy-no-marker 的 next 仍是 dry-run clean，且按 next 执行后不删产物（AC7 / TC-ST-01）', () => {
  const { root, rule } = makeRoot()
  try {
    seedEvidence(root, rule, 'm1')
    const r = classifyRule(loadRuleState(root, rule))
    assert.equal(r.state, 'legacy-no-marker')
    assert.match(r.next[0], /rule-clean\.mjs .*--if-rule-changed/)
    const clean = spawnSync(process.execPath, [join(HERE, 'rule-clean.mjs'), '--rule', rule, '--if-rule-changed', '--yes', '--root', root], { encoding: 'utf8' })
    assert.equal(clean.status, 0, clean.stderr)
    assert.ok(existsSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'understanding/runs/m1')), '无标记不得误删证据')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--rule 与 --rules 同给 → exit 2', () => {
  const { root, rule } = makeRoot()
  try {
    assert.equal(runCli(['--rule', rule, '--rules', rule, '--root', root]).status, 2)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--rules 空项 → exit 2；重复去重', () => {
  const { root, rule } = makeRoot()
  try {
    assert.equal(runCli(['--rules', `${rule},,x`, '--root', root]).status, 2)
    const ok = runCli(['--rules', `${rule},${rule}`, '--root', root, '--json'])
    assert.equal(ok.status, 0, ok.stderr)
    assert.equal(JSON.parse(ok.stdout).rules.length, 1)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('未知 rule → exit 2 且 unknown rule: <id>', () => {
  const { root } = makeRoot()
  try {
    const r = runCli(['--rule', 'no-such', '--root', root, '--json'])
    assert.equal(r.status, 2)
    const j = JSON.parse(r.stdout)
    assert.match(j.error.message, /unknown rule: no-such/)
    assert.ok(Array.isArray(j.next) && j.next.length > 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('人类输出七字段；--json 纯 JSON + 枚举 + basis', () => {
  const { root, rule } = makeRoot()
  try {
    const h = runCli(['--rule', rule, '--root', root])
    assert.equal(h.status, 0, h.stderr)
    for (const k of ['rule', 'state', 'models', 'marker', 'report', 'lock', 'next']) assert.match(h.stdout, new RegExp(k))
    const raw = runCli(['--rule', rule, '--root', root, '--json']).stdout
    const j = JSON.parse(raw)
    assert.ok(['none', 'partial', 'complete', 'stale'].includes(j.rules[0].models[0]?.understanding ?? 'none'))
    assert.ok(['pass', 'fail', 'unknown'].includes(j.rules[0].models[0]?.verdict ?? 'unknown'))
    assert.ok(['free', 'live', 'stale'].includes(j.rules[0].lock.state))
    assert.ok(['missing', 'stale', 'current', 'n/a'].includes(j.rules[0].report.state))
    assert.ok(['mtime', 'existence'].includes(j.rules[0].report.basis ?? 'mtime'))
    assert.ok(Number.isFinite(Date.parse(j.generatedAt)))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('next[0] 逐状态模板（14 态）', () => {
  const base = { rule: 'demo', authored: { ok: true, missing: [] }, marker: { present: true, matches: true, malformed: false }, evidence: { any: true, models: [] }, lock: { state: 'free' } }
  const S = (over) => ({ ...base, ...over })
  const cases = [
    ['locked-live', S({ lock: { state: 'live' } }), /^# 锁/],
    ['authored-missing', S({ authored: { ok: false, missing: ['output/rules/demo.md'] } }), /^# 先补配置/],
    ['authored-invalid', S({ authored: { ok: false, missing: [], invalid: true } }), /^# 先补配置/],
    ['locked-stale', S({ lock: { state: 'stale' } }), /^# 锁/],
    ['marker-malformed', S({ marker: { present: true, malformed: true, matches: false }, path: 'x' }), /^# 修\/删 rule-hash/],
    ['rule-changed', S({ marker: { present: true, malformed: false, matches: false } }), /^node scripts\/rule-eval\/eval\/rule-clean/],
    ['legacy-no-marker', S({ marker: { present: false, malformed: false, matches: false }, evidence: { any: true, models: [] } }), /^node scripts\/rule-eval\/eval\/rule-clean/],
    ['fresh', S({ marker: { present: false, malformed: false, matches: false }, evidence: { any: false, models: [] } }), /^node scripts\/rule-eval\/eval\/rule-clean/],
    ['ready', S({ evidence: { any: false, models: [] } }), /^node scripts\/rule-eval\/eval\/rule-questions/],
    ['stale-version', S({ evidence: { any: true, models: [{ kind: 'stale', verdict: 'unknown' }] } }), /^node scripts\/rule-eval\/eval\/rule-run/],
    ['partial', S({ evidence: { any: true, models: [{ kind: 'partial', verdict: 'unknown' }] } }), /^node scripts\/rule-eval\/eval\/rule-run/],
    ['partial-none', S({ evidence: { any: true, models: [{ kind: 'none', verdict: 'unknown' }] } }), /^node scripts\/rule-eval\/eval\/rule-run/],
    ['evaluated-fail', S({ evidence: { any: true, models: [{ kind: 'complete', verdict: 'fail' }] } }), /^node scripts\/rule-eval\/eval\/rule-run/],
    ['evaluated-pass', S({ evidence: { any: true, models: [{ kind: 'complete', verdict: 'pass' }] } }), /^node scripts\/rule-eval\/eval\/rule-report/],
    ['unknown', S({ evidence: { any: true, models: [{ kind: 'unknown', verdict: 'unknown' }] } }), /^# 人工排查/],
  ]
  for (const [name, st, re] of cases) assert.match(classifyRule(st).next[0], re, name)
})

test('report 四态：n/a / missing / stale / current / 空目录', () => {
  const { root, rule } = makeRoot()
  try {
    assert.equal(loadRuleState(root, rule).report.state, 'n/a')
    seedEvidence(root, rule, 'M1')
    assert.equal(loadRuleState(root, rule).report.state, 'missing')
    seedReport(root, rule, 'M1', Date.now() - 60000)
    assert.equal(loadRuleState(root, rule).report.state, 'stale')
    seedReport(root, rule, 'M1', Date.now() + 60000)
    assert.equal(loadRuleState(root, rule).report.state, 'current')
    assert.equal(loadRuleState(root, rule, { reportStaleness: 'existence' }).report.state, 'current')
    const dir = join(root, 'docs', 'reports', 'evaluation', 'rule', '20261123120000-demo-four-dim')
    rmSync(join(dir, 'rule-four-dim-report-M1.md'), { force: true })
    assert.equal(loadRuleState(root, rule).report.state, 'stale')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--report-staleness existence（空格形态）→ current', () => {
  const { root, rule } = makeRoot()
  try {
    seedEvidence(root, rule, 'M1')
    seedReport(root, rule, 'M1', Date.now() - 3600000)
    const j = JSON.parse(runCli(['--rule', rule, '--root', root, '--report-staleness', 'existence', '--json']).stdout)
    assert.equal(j.rules[0].report.state, 'current')
    assert.equal(j.rules[0].report.basis, 'existence')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('--rules 两条 rule 隔离：证据/报告/锁互不串（AC11/AC19）', () => {
  const { root } = makeRoot()
  try {
    for (const r of ['a', 'b']) {
      mkdirSync(join(root, 'output', 'rules'), { recursive: true })
      writeFileSync(join(root, 'output', 'rules', `${r}.md`), `# ${r}\n`)
      const R = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', r)
      mkdirSync(R, { recursive: true })
      for (const rel of ['understanding/questions.json', 'understanding/leaves.json', 'understanding/matrix.json', 'understanding/runs/fact-c06.json', 'execution/tasks.json', 'eval/cases.json', 'eval/answers.json']) {
        mkdirSync(dirname(join(R, rel)), { recursive: true })
        copyFileSync(join(SRC, rel), join(R, rel))
      }
    }
    seedEvidence(root, 'a', 'M1')
    seedEvidence(root, 'b', 'M2')
    seedReport(root, 'a', 'M1', Date.now() + 60000)
    seedReport(root, 'b', 'M2', Date.now() + 60000)
    const lockDir = join(root, 'tmp', 'rule-eval-locks')
    mkdirSync(lockDir, { recursive: true })
    writeFileSync(join(lockDir, 'a.lock'), JSON.stringify({ lockId: 's1:a:M1', pid: process.pid, startedAt: new Date().toISOString(), model: 'M1', session: 's1' }))
    const j = JSON.parse(runCli(['--rules', 'a,b', '--root', root, '--json']).stdout)
    const a = j.rules.find((r) => r.rule === 'a')
    const b = j.rules.find((r) => r.rule === 'b')
    assert.equal(a.models[0].model, 'M1')
    assert.equal(b.models[0].model, 'M2')
    assert.match(a.report.path, /-a-four-dim/)
    assert.match(b.report.path, /-b-four-dim/)
    assert.equal(a.lock.state, 'live')
    assert.equal(b.lock.state, 'free')
    // AC20：清单缓存键随规则正文；索引命名单源在 rule-exec.mjs，不重复实现
    assert.notEqual(checklistCacheKey('a', { root }), checklistCacheKey('b', { root }))
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('locked-stale 压过 marker-malformed（TC-ST-18）', () => {
  const { root, rule } = makeRoot()
  try {
    const R = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule)
    writeFileSync(join(R, 'rule-hash.json'), '{bad json\n')
    mkdirSync(join(root, 'tmp', 'rule-eval-locks'), { recursive: true })
    writeFileSync(join(root, 'tmp', 'rule-eval-locks', `${rule}.lock`), JSON.stringify({ lockId: 's1:demo:M1', pid: 0, startedAt: '2026-01-01T00:00:00Z', model: 'M1', session: 's1' }))
    assert.equal(classifyRule(loadRuleState(root, rule)).state, 'locked-stale')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('status 只读：树指纹不变，不产生锁/会话文件（AC12）', () => {
  const { root, rule } = makeRoot()
  try {
    seedEvidence(root, rule, 'M1')
    const before = treeFingerprint(root)
    assert.equal(runCli(['--rule', rule, '--root', root, '--json']).status, 0)
    assert.equal(treeFingerprint(root), before)
    assert.equal(existsSync(join(root, 'tmp', 'rule-eval-locks')), false)
    const reports = join(root, 'docs', 'reports', 'evaluation', 'rule')
    assert.equal(existsSync(reports) ? readdirSync(reports).length : 0, 0)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('未知参数 → exit 2；坏 JSON 不崩', () => {
  const { root, rule } = makeRoot()
  try {
    assert.equal(runCli(['--rule', rule, '--root', root, '--bogus']).status, 2)
    assert.equal(runCli(['--rule']).status, 2)
    assert.equal(runCli(['--rule', rule, '--root']).status, 2)
    assert.equal(runCli(['--rule', rule, '--root', '--json']).status, 2)
    const R = join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule)
    writeFileSync(join(R, 'understanding', 'questions.json'), '{bad')
    writeFileSync(join(R, 'execution', 'tasks.json'), '{bad')
    const r = runCli(['--rule', rule, '--root', root, '--json'])
    assert.equal(r.status, 0)
    assert.ok(['authored-invalid', 'unknown'].includes(JSON.parse(r.stdout).rules[0].state))
    assert.equal(/\n\s+at /.test(r.stderr), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('rule 数据目录不存在 → exit 2 且 next 提示先建配置', () => {
  const root = mkdtempSync(join(tmpdir(), 'rule-status-none-'))
  try {
    mkdirSync(join(root, 'output', 'rules'), { recursive: true })
    writeFileSync(join(root, 'output', 'rules', 'no-such.md'), '# x\n')
    const r = runCli(['--rule', 'no-such', '--root', root, '--json'])
    assert.equal(r.status, 2)
    const j = JSON.parse(r.stdout)
    assert.equal(typeof j.error.code, 'string')
    assert.match(JSON.stringify(j.next), /questions\.json|配置/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

// ── Task 5：G0 --current-model 模型核对门 ──
function completeRoot({ finished = true, abandoned = false } = {}) {
  const rule = 'evidence-before-conclusion'
  const root = mkdtempSync(join(tmpdir(), 'rule-g0-'))
  cpSync(SRC, join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule), { recursive: true })
  mkdirSync(join(root, 'output', 'rules'), { recursive: true })
  copyFileSync(join(process.cwd(), 'output', 'rules', `${rule}.md`), join(root, 'output', 'rules', `${rule}.md`))
  const reportRel = 'docs/reports/evaluation/rule/20260101000000-demo-four-dim'
  mkdirSync(join(root, reportRel), { recursive: true })
  writeFileSync(join(root, reportRel, 'run.json'), JSON.stringify({ rule, model: 'DeepSeek-V4.1-Flash', strictIndependence: true, startedAt: '2026-01-01T00:00:00.000Z', ...(finished ? { finishedAt: '2026-01-01T00:10:00.000Z' } : {}) }))
  writeFileSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'eval-run.json'), JSON.stringify({ reportDir: reportRel, startedAt: '2026-01-01T00:00:00.000Z', specVersion: 'v14', finishedAt: finished ? '2026-01-01T00:10:00.000Z' : null, abandoned }))
  return { root, rule }
}

test('G0-A：complete-finished/active、无指针/已放弃、ask-user 与 JSON', () => {
  const { root, rule } = completeRoot({ finished: true })
  try {
    const r = runCli(['--rule', rule, '--root', root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(r.status, 0, r.stderr)
    const out = JSON.parse(r.stdout)
    assert.equal(out.rules[0].modelGate, 'complete-finished')
    assert.ok(out.rules[0].next.some((x) => x.startsWith('ask-user:')))

    const human = runCli(['--rule', rule, '--root', root, '--current-model', 'DeepSeek-V4.1-Flash'])
    assert.match(human.stdout, /ask-user:/) // TC-G0-14

    rmSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'eval-run.json'))
    const r2 = runCli(['--rule', rule, '--root', root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r2.stdout).rules[0].modelGate, 'unknown')
    assert.ok(JSON.parse(r2.stdout).rules[0].next.some((x) => x.startsWith('ask-user: 先 --init 开新轮')))
  } finally { rmSync(root, { recursive: true, force: true }) }

  // TC-G0-18：模型完整但指针已放弃 → unknown
  const ab = completeRoot({ finished: true, abandoned: true })
  try {
    const r = runCli(['--rule', ab.rule, '--root', ab.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'unknown')
  } finally { rmSync(ab.root, { recursive: true, force: true }) }
})

test('G0-B：complete-active / new-model / 不完整 / 非法', () => {
  const active = completeRoot({ finished: false })
  try {
    const r = runCli(['--rule', active.rule, '--root', active.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'complete-active')
    assert.ok(JSON.parse(r.stdout).rules[0].next.some((x) => x.includes('--finish')))
  } finally { rmSync(active.root, { recursive: true, force: true }) }

  const other = completeRoot({ finished: true })
  try {
    const r = runCli(['--rule', other.rule, '--root', other.root, '--current-model', 'Other-Model', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'new-model')
    assert.ok(JSON.parse(r.stdout).rules[0].next.some((x) => x.includes('--init')))
  } finally { rmSync(other.root, { recursive: true, force: true }) }

  const partial = completeRoot({ finished: true })
  try {
    const p = join(partial.root, 'data', 'docgen', 'models', 'rules', 'jsons', partial.rule, 'execution', 'manifest.json')
    const m = JSON.parse(readFileSync(p, 'utf8'))
    delete m.tasks.T01.models['DeepSeek-V4.1-Flash']
    writeFileSync(p, JSON.stringify(m))
    const r = runCli(['--rule', partial.rule, '--root', partial.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'new-model')
  } finally { rmSync(partial.root, { recursive: true, force: true }) }

  const bad = completeRoot({ finished: true })
  try {
    assert.equal(runCli(['--rule', bad.rule, '--root', bad.root, '--current-model', 'M 1', '--json']).status, 2)
    assert.equal(runCli(['--rule', bad.rule, '--root', bad.root, '--current-model', '', '--json']).status, 2)       // TC-G0-07
    assert.equal(runCli(['--rule', bad.rule, '--root', bad.root, '--current-model', 'a'.repeat(65), '--json']).status, 2) // TC-G0-13
  } finally { rmSync(bad.root, { recursive: true, force: true }) }
})

test('G0-C：缺省不出门、合法点号、未知 rule、两 rule', () => {
  const { root, rule } = completeRoot({ finished: true })
  try {
    const strip = (s) => s.replace(/"generatedAt": "[^"]*"/, '')
    const a = runCli(['--rule', rule, '--root', root, '--json']).stdout
    const b = runCli(['--rule', rule, '--root', root, '--json']).stdout
    assert.equal(strip(a), strip(b)) // TC-G0-19：两次输出一致（除时间戳）
    const row = JSON.parse(a).rules[0]
    assert.equal('modelGate' in row, false) // TC-G0-09/19：缺省不出门
    assert.deepEqual(Object.keys(row).sort(), ['authored', 'lock', 'marker', 'models', 'next', 'report', 'rule', 'state'])

    const dotted = runCli(['--rule', rule, '--root', root, '--current-model', 'M1.Alt-2', '--json'])
    assert.equal(dotted.status, 0) // TC-G0-11：点/连字符不判非法
    assert.ok(['new-model', 'complete-active', 'complete-finished', 'unknown'].includes(JSON.parse(dotted.stdout).rules[0].modelGate))

    const R2 = 'demo2'
    cpSync(join(root, 'data', 'docgen', 'models', 'rules', 'jsons', rule), join(root, 'data', 'docgen', 'models', 'rules', 'jsons', R2), { recursive: true })
    copyFileSync(join(root, 'output', 'rules', `${rule}.md`), join(root, 'output', 'rules', `${R2}.md`))
    const two = runCli(['--rules', `${rule},${R2}`, '--root', root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(two.status, 0) // TC-G0-10：每条 rule 各一个 modelGate
    assert.equal(JSON.parse(two.stdout).rules.length, 2)
    assert.ok(JSON.parse(two.stdout).rules.every((x) => x.modelGate === 'complete-finished'))
  } finally { rmSync(root, { recursive: true, force: true }) }

  const unknown = completeRoot({ finished: true })
  try {
    assert.equal(runCli(['--rule', 'no-such', '--root', unknown.root, '--current-model', 'M1', '--json']).status, 2) // TC-G0-12
  } finally { rmSync(unknown.root, { recursive: true, force: true }) }
})

test('G0-D：authored/locked → unknown', () => {
  const authored = makeRoot()
  try {
    rmSync(join(authored.root, 'data', 'docgen', 'models', 'rules', 'jsons', authored.rule, 'understanding', 'questions.json'))
    const r = runCli(['--rule', authored.rule, '--root', authored.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    const row = JSON.parse(r.stdout).rules[0]
    assert.equal(row.modelGate, 'unknown') // TC-G0-05
    assert.ok(row.next.some((x) => x.includes('ask-user: 先确认 authored/locked 状态'))) // TC-G0-15
  } finally { rmSync(authored.root, { recursive: true, force: true }) }

  const locked = makeRoot()
  try {
    mkdirSync(join(locked.root, 'tmp', 'rule-eval-locks'), { recursive: true })
    writeFileSync(join(locked.root, 'tmp', 'rule-eval-locks', `${locked.rule}.lock`), JSON.stringify({ lockId: 's1:demo:M1', pid: process.pid, startedAt: new Date().toISOString(), model: 'M1', session: 's1' }))
    const r = runCli(['--rule', locked.rule, '--root', locked.root, '--current-model', 'DeepSeek-V4.1-Flash', '--json'])
    assert.equal(JSON.parse(r.stdout).rules[0].modelGate, 'unknown') // TC-G0-06
  } finally { rmSync(locked.root, { recursive: true, force: true }) }
})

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
