import { maybePrintHelp } from '../../common/lib/cli-entry.mjs';
import { SPECS } from '../../common/lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['check-current-plans'], import.meta.url)) process.exit(0);

// check-current-plans.mjs —— 「当前计划清单」的运行器（清单：docs/superpowers/plans/current.json）
//
// 为什么要有这一份：`check-plan.mjs` 的四条判据必须逐份传 --plan/--prd/--stage，
// 它没有「当前有哪些计划」的概念；计划一多就得手工拼参数，跑过哪份、哪条该跑没人记得。
// 这里把「当前计划」落成一份清单，并按**适用才跑**的规则调用 check-plan：
// 不适用的子项打 n/a 并写原因，不伪造通过。
//
// 适用规则（与 check-plan 的结构前提一一对应，不做语义猜测）：
//   · coverage：清单同时声明 prd + stage（stage 形如 S3）
//   · deps：plan 围栏外存在 `Task N` / `T N` 节点标题
//   · map：plan 围栏外存在 `**Testcase:**` 行与「附录 A」节
//   · size：清单同时声明 spec + testcase + rounds（rounds = 议会轮数，仅 dev-workflow 计划门有）
//
// 清单 status 只认「进行中」「已完成」「受阻」；已完成与受阻条目跳过判据，但仍留在清单里可见。
//
// 退出码：0 全过 / 1 有失败（引用文件缺失、清单过期、判据红）/ 2 清单或用法错。
import { readFileSync, statSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
// 围栏掩码单源：plan 里的示例片段不算结构（与 check-plan 同一口径，不另写一份）
import { fenceMask } from '../../../src/execution-matrix/markdown-rows.mjs'
import { REPO } from '../../common/lib/repo-root.mjs'
const CHECK_PLAN = resolve(REPO, 'scripts/dev-workflow/checks/check-plan.mjs')
const DEFAULT_MANIFEST = 'docs/superpowers/plans/current.json'
const STATUSES = new Set(['进行中', '已完成', '受阻'])
const USAGE_PREFIX = '[check-current-plans] 清单错：'
// plan 状态行已写「完成」的，不该继续留在当前清单里（清单过期，退出 1）。
// 锚定行首（允许 **加粗** 等标记），避免「前置已完成，本阶段进行中」这类复合句误报。
const DONE_MARK = /^[*_`\s]*(?:已执行|已完成|施工完成)/
class UsageError extends Error {}
const usage = (msg) => {
  throw new UsageError(msg)
}
// ── 参数层 ────────────────────────────────────────────────────────────────
// --root 是本次运行的文件基准（默认仓库根）；--manifest 相对 root 解析。测试与外部仓库都靠这两个参数。
// --config 是 dev-workflow 项目配置（相对 root），只做转发：阈值由 check-plan 自己按配置读。
function parseArgs(argv) {
  const out = { root: REPO, manifest: DEFAULT_MANIFEST, config: null }
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i]
    if (tok !== '--root' && tok !== '--manifest' && tok !== '--config') usage(`不认识的参数：${tok}（只认 --root / --manifest / --config）`)
    const v = argv[i + 1]
    if (v === undefined || v.startsWith('--')) usage(`缺参数值：${tok}`)
    if (tok === '--root') out.root = resolve(v)
    else if (tok === '--config') out.config = v
    else out.manifest = v
    i++
  }
  return out
}
const isFile = (abs) => {
  try {
    return statSync(abs).isFile()
  } catch {
    return false
  }
}
// ── 清单层 ────────────────────────────────────────────────────────────────
function loadManifest(abs) {
  let text
  try {
    text = readFileSync(abs, 'utf8')
  } catch (e) {
    usage(`清单 ${abs} 不可读（${e.code ?? e.message}）`)
  }
  let m
  try {
    m = JSON.parse(text)
  } catch (e) {
    usage(`清单 ${abs} 不是合法 JSON（${e.message}）`)
  }
  if (!m || typeof m !== 'object' || Array.isArray(m)) usage('清单顶层必须是对象')
  if (!Array.isArray(m.plans)) usage('清单缺 plans 数组')
  const ids = new Set()
  for (const p of m.plans) {
    if (!p || typeof p !== 'object' || Array.isArray(p)) usage('plans 里有非对象条目')
    for (const f of ['id', 'status', 'plan']) {
      if (typeof p[f] !== 'string' || p[f] === '') usage(`条目缺 ${f}：${JSON.stringify(p).slice(0, 80)}`)
    }
    if (!STATUSES.has(p.status)) usage(`${p.id} 的 status 不合法：${p.status}（只认 进行中 / 已完成 / 受阻）`)
    if (ids.has(p.id)) usage(`id 重复：${p.id}`)
    ids.add(p.id)
    if (p.stage !== undefined && !/^S\d+$/.test(p.stage)) usage(`${p.id} 的 stage 必须是 S<数字>（接到「${p.stage}」）`)
    if (p.rounds !== undefined && !(Number.isInteger(p.rounds) && p.rounds >= 0)) usage(`${p.id} 的 rounds 必须是非负整数`)
    if (p.next !== undefined && !Array.isArray(p.next)) usage(`${p.id} 的 next 必须是数组`)
  }
  return m
}
// ── 结构探针（只看围栏外的真实结构，不做语义判断）────────────────────────
function structure(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  const mask = fenceMask(lines).mask
  const visible = lines.filter((_, i) => !mask[i])
  return {
    tasks: visible.some((l) => /^#{2,4}\s*(?:Task|T)\s*\d+/.test(l)),
    testcaseLine: visible.some((l) => /^\*\*Testcase:\*\*/.test(l)),
    appendixA: visible.some((l) => /^#{1,6}\s*附录 A/.test(l)),
  }
}
const statusLine = (text) => (/(?:^|\n)>\s*状态[：:]([^\n]*)/.exec(String(text ?? '')) ?? [])[1] ?? ''
// ── check-plan 调用（判据单源在 check-plan.mjs，本文件只转发参数与汇总）────
function runCheck(root, cmd, args, configPath = null) {
  const forwarded = configPath ? [...args, '--config', configPath] : args
  const r = spawnSync(process.execPath, [CHECK_PLAN, cmd, ...forwarded], { cwd: root, encoding: 'utf8' })
  const first = (r.stdout ?? '').split(/\r?\n/)[0].trim()
  const errs = (r.stderr ?? '').split(/\r?\n/).filter(Boolean)
  return { error: r.error, status: r.status, first, errs }
}
// ── 入口 ─────────────────────────────────────────────────────────────────
function main(argv = process.argv.slice(2)) {
  try {
    const opts = parseArgs(argv)
    const root = opts.root
    const manifestAbs = resolve(root, opts.manifest)
    const m = loadManifest(manifestAbs)
    const details = []
    let checks = 0
    let failures = 0
    let active = 0
    let done = 0
    let blocked = 0
    const fail = (line) => {
      failures++
      details.push(line)
    }
    const handle = (id, cmd, r) => {
      if (r.error) return fail(`[${id}] ${cmd}：进程启动失败（${r.error.message}）`)
      if (r.status === 0) return details.push(`[${id}] ${r.first}`)
      if (r.status === 2) return fail(`[${id}] ${cmd}：清单声明可跑但结构不满足（exit 2）${r.errs[0] ?? ''}`)
      fail(`[${id}] ${r.first}`)
      for (const e of r.errs) details.push(`[${id}]   ${e}`)
    }
    for (const p of m.plans) {
      if (p.status === '已完成') {
        done++
        details.push(`[${p.id}] 已完成（跳过判据）`)
        continue
      }
      if (p.status === '受阻') {
        blocked++
        details.push(`[${p.id}] 跳过（受阻${p.blockedBy ? `：${p.blockedBy}` : ''}）`)
        continue
      }
      active++
      if (Array.isArray(p.next) && p.next.length) details.push(`[${p.id}] 下一步：${p.next.join('；')}`)
      // 引用文件必须存在：清单过期优先暴露，别让 check-plan 报成「参数不存在」用法错。
      // 缺失的文件记入 missing，后续判据跳过，避免同一缺失被 check-plan 再报一遍。
      const missing = new Set()
      const planAbs = resolve(root, p.plan)
      if (!isFile(planAbs)) {
        fail(`[${p.id}] 清单过期：plan 不存在或不是文件（${p.plan}）`)
        continue
      }
      for (const f of ['prd', 'spec', 'testcase']) {
        if (p[f] !== undefined && !isFile(resolve(root, p[f]))) {
          fail(`[${p.id}] 清单过期：${f} 不存在或不是文件（${p[f]}）`)
          missing.add(f)
        }
      }
      const planText = readFileSync(planAbs, 'utf8')
      const st = statusLine(planText).trim()
      if (DONE_MARK.test(st)) fail(`[${p.id}] 清单过期：plan 状态行已标完成（${st}）`)
      const s = structure(planText)
      const cfgPath = opts.config ? resolve(root, opts.config) : null
      // 1 coverage
      if (p.prd && p.stage && !missing.has('prd')) {
        checks++
        handle(p.id, 'coverage', runCheck(root, 'coverage', ['--plan', p.plan, '--prd', p.prd, '--stage', p.stage], cfgPath))
      } else {
        details.push(`[${p.id}] coverage：n/a（${missing.has('prd') ? 'prd 缺失' : p.prd ? '清单未声明 stage' : '清单未声明 prd'}）`)
      }
      // 2 deps
      if (s.tasks) {
        checks++
        handle(p.id, 'deps', runCheck(root, 'deps', ['--plan', p.plan], cfgPath))
      } else {
        details.push(`[${p.id}] deps：n/a（plan 无 Task 节点）`)
      }
      // 3 map
      if (s.testcaseLine && s.appendixA) {
        checks++
        handle(p.id, 'map', runCheck(root, 'map', ['--plan', p.plan], cfgPath))
      } else {
        const miss = []
        if (!s.testcaseLine) miss.push('无 **Testcase:** 行')
        if (!s.appendixA) miss.push('无附录 A 节')
        details.push(`[${p.id}] map：n/a（plan ${miss.join('、')}）`)
      }
      // 4 size
      if (p.spec && p.testcase && p.rounds !== undefined && !missing.has('spec') && !missing.has('testcase')) {
        checks++
        handle(p.id, 'size', runCheck(root, 'size', ['--spec', p.spec, '--testcase', p.testcase, '--rounds', String(p.rounds)], cfgPath))
      } else {
        const sizeMiss = ['spec', 'testcase'].filter((f) => missing.has(f))
        details.push(`[${p.id}] size：n/a（${sizeMiss.length ? `${sizeMiss.join('/')} 缺失` : '清单未同时声明 spec / testcase / rounds'}）`)
      }
    }
    const ok = failures === 0
    console.log(`current-plans: ${m.plans.length} 份（进行中 ${active} / 已完成 ${done} / 受阻 ${blocked}）/ checks ${checks} / fail ${failures} => ${ok ? 'ok' : 'fail'}`)
    if (m.plans.length === 0) details.push('（清单为空：当前无进行中计划）')
    for (const d of details) console.log(d)
    return ok ? 0 : 1
  } catch (e) {
    if (e instanceof UsageError) {
      console.error(`${USAGE_PREFIX}${e.message}`)
      return 2
    }
    throw e
  }
}
process.exitCode = main()