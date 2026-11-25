// rule-eval 状态探针 CLI（只读）：扫描配置 / 标记 / 证据 / 报告 / 锁，输出唯一状态与 next
// 用法：
//   node scripts/rule-eval-status.mjs --rule <id> [--json] [--report-staleness mtime|existence] [--root <dir>]
//   node scripts/rule-eval-status.mjs --rules a,b [--json]
// spec：docs/superpowers/specs/2026-11-23-rule-eval-state-probe-design.md §2.1
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { classifyRule, loadRuleState } from './lib/rule-eval-state.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

function fail(exitCode, message, code = 'invalid_input') {
  const e = new Error(message)
  e.exitCode = exitCode
  e.code = code
  return e
}

function parseArgs(argv) {
  const o = { root: REPO, rules: null, json: false, staleness: 'mtime' }
  let ruleArg = null
  let rulesArg = null
  const valueOf = (i, flag) => {
    const v = argv[i + 1]
    if (v === undefined || v === '' || v.startsWith('--')) throw fail(2, `${flag} 缺值`, 'bad_arg')
    return v
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--rule') ruleArg = valueOf(i++, '--rule')
    else if (a === '--rules') rulesArg = valueOf(i++, '--rules')
    else if (a === '--json') o.json = true
    else if (a === '--root') o.root = resolve(valueOf(i++, '--root'))
    else if (a === '--current-model') {
      const v = valueOf(i++, '--current-model')
      if (!/^[A-Za-z0-9._-]{1,64}$/.test(v)) throw fail(2, `--current-model 非法：需匹配 [A-Za-z0-9._-]{1,64}（收到 ${JSON.stringify(v)}）`, 'bad_arg')
      o.currentModel = v
    }
    else if (a === '--report-staleness') o.staleness = valueOf(i++, '--report-staleness')
    else if (a.startsWith('--report-staleness=')) o.staleness = a.slice('--report-staleness='.length)
    else throw fail(2, `未知参数：${a}`, 'bad_arg')
  }
  if (ruleArg !== null && rulesArg !== null) throw fail(2, '--rule 与 --rules 不能同时给', 'conflict')
  if (ruleArg !== null) {
    o.rules = [ruleArg]
  } else if (rulesArg !== null) {
    if (!rulesArg.trim()) throw fail(2, '--rules 不能为空', 'empty_rules')
    const parts = rulesArg.split(',').map((s) => s.trim())
    if (parts.some((s) => s === '')) throw fail(2, '--rules 不能含空项', 'empty_rules')
    o.rules = [...new Set(parts)]
  } else {
    throw fail(2, '必须给 --rule 或 --rules', 'missing_rule')
  }
  if (!['mtime', 'existence'].includes(o.staleness)) throw fail(2, `--report-staleness 只认 mtime / existence（收到 ${o.staleness}）`, 'bad_staleness')
  return o
}

const listNames = (d) => (existsSync(d) && statSync(d).isDirectory() ? readdirSync(d) : [])

/** 大小写敏感地确认 rule 存在；数据目录缺失按 exit 2 + 先补配置 */
function assertKnownRule(root, rule) {
  const jsonsDir = join(root, 'tools', 'docgen', 'models', 'rules', 'jsons')
  const hasData = listNames(jsonsDir).includes(rule)
  const hasMd = listNames(join(root, 'rules')).includes(`${rule}.md`)
  if (!hasData && !hasMd) {
    const e = fail(2, `unknown rule: ${rule}`, 'unknown_rule')
    e.next = [`# 先建 rule 配置：rules/${rule}.md 与 tools/docgen/models/rules/jsons/${rule}/`]
    throw e
  }
  if (!hasData) {
    const e = fail(2, `找不到 rule 数据目录：tools/docgen/models/rules/jsons/${rule}`, 'missing_data_dir')
    e.next = [`# 先补配置：tools/docgen/models/rules/jsons/${rule}/understanding/questions.json`]
    throw e
  }
}

function readPointer(root, rule) {
  try {
    return JSON.parse(readFileSync(join(root, 'tools', 'docgen', 'models', 'rules', 'jsons', rule, 'execution', 'eval-run.json'), 'utf8'))
  } catch {
    return null
  }
}

/** G0 模型核对门（spec §3）：四值 + 对应 next 行 */
function modelGateOf(root, rule, st, cls, currentModel) {
  const state = cls.state
  if (/^authored-/.test(state) || /^locked-/.test(state) || state === 'unknown') {
    return { gate: 'unknown', nextLine: 'ask-user: 先确认 authored/locked 状态' }
  }
  const m = (st.evidence?.models ?? []).find((x) => x.model === currentModel)
  if (!m || m.understanding !== 'complete' || m.execution !== 'complete') {
    return { gate: 'new-model', nextLine: `node scripts/rule-report.mjs --init --rule ${rule} --model ${currentModel}（若存在活动轮则先 --finish 或 --abandon）` }
  }
  const ptr = readPointer(root, rule)
  if (!ptr || ptr.abandoned) return { gate: 'unknown', nextLine: 'ask-user: 先 --init 开新轮' }
  if (ptr.finishedAt) return { gate: 'complete-finished', nextLine: 'ask-user: 是否重跑该模型完整四维评估？（拒绝=重生成报告；同意=按 hash/指纹分流）' }
  return { gate: 'complete-active', nextLine: `node scripts/rule-report.mjs --finish --rule ${rule} --model ${currentModel}` }
}

function toRuleOut(st, c, currentModel, root) {
  const out = {
    rule: st.rule,
    state: c.state,
    marker: { present: st.marker.present, sha256: st.marker.sha256, matches: st.marker.matches },
    authored: { ok: st.authored.ok, missing: st.authored.missing },
    models: st.evidence.models.map((m) => ({
      model: m.model,
      specVersion: m.specVersion,
      understanding: m.understanding,
      execution: m.execution,
      verdict: m.verdict,
      evidence: m.evidence,
    })),
    report: { state: st.report.state, path: st.report.path, basis: st.report.basis, infer: st.report.infer },
    lock: { state: st.lock.state, pid: st.lock.pid, lockId: st.lock.lockId ?? null },
    next: c.next,
  }
  if (currentModel) {
    const g = modelGateOf(root, st.rule, st, c, currentModel)
    out.modelGate = g.gate
    out.next = [...out.next, g.nextLine]
  }
  return out
}

function printHuman(rules) {
  const lines = []
  for (const r of rules) {
    lines.push(`rule: ${r.rule}`)
    lines.push(`state: ${r.state}`)
    if (r.modelGate) lines.push(`modelGate: ${r.modelGate}`)
    lines.push(`marker: present=${r.marker.present} sha256=${r.marker.sha256 ?? '-'} matches=${r.marker.matches}`)
    lines.push(`authored: ok=${r.authored.ok}${r.authored.missing.length ? ` missing=${r.authored.missing.join(',')}` : ''}`)
    lines.push(`models: ${r.models.length}`)
    for (const m of r.models) {
      lines.push(`  - ${m.model} specVersion=${m.specVersion ?? '-'} understanding=${m.understanding} execution=${m.execution} verdict=${m.verdict} runs(u=${m.evidence.understandingRuns},e=${m.evidence.executionRuns}) submissions=${m.evidence.submissions} replays=${m.evidence.replays}`)
    }
    lines.push(`report: ${r.report.state} (basis=${r.report.basis}, infer=${r.report.infer}, path=${r.report.path ?? '-'})`)
    lines.push(`lock: ${r.lock.state} (pid=${r.lock.pid ?? '-'}, lockId=${r.lock.lockId ?? '-'})`)
    lines.push('next:')
    for (const n of r.next) lines.push(`  - ${n}`)
  }
  process.stdout.write(`${lines.join('\n')}\n`)
}

export function main(argv = process.argv.slice(2)) {
  const jsonMode = argv.includes('--json')
  try {
    const o = parseArgs(argv)
    const rules = o.rules.map((rule) => {
      assertKnownRule(o.root, rule)
      const st = loadRuleState(o.root, rule, { reportStaleness: o.staleness, currentModel: o.currentModel ?? null })
      return toRuleOut(st, classifyRule(st), o.currentModel, o.root)
    })
    if (o.json) {
      process.stdout.write(`${JSON.stringify({ root: o.root, generatedAt: new Date().toISOString(), rules }, null, 2)}\n`)
    } else {
      printHuman(rules)
    }
    return 0
  } catch (e) {
    const code = e.exitCode ?? 1
    const next = Array.isArray(e.next) && e.next.length ? e.next : ['# 先确认 rule id 与参数']
    if (jsonMode) {
      process.stdout.write(`${JSON.stringify({ error: { code: e.code ?? 'error', message: e.message }, next }, null, 2)}\n`)
    } else {
      console.error(`${code === 2 ? 'InvalidInput' : 'Error'}: ${e.message}`)
      for (const line of next) console.error(`next: ${line}`)
    }
    return code
  }
}

const isMain = (() => {
  try { return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (isMain) process.exit(main())
