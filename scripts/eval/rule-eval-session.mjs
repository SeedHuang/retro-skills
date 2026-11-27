// rule-eval 会话 CLI：begin / end / list 直接调用 lib/rule-eval-session.mjs
// 用法：
//   node scripts/rule-eval-session.mjs begin --rule <id> --model <model> [--session <stamp>] [--root <dir>]
//   node scripts/rule-eval-session.mjs end --rule <id> --model <model> --status pass|fail|partial|aborted [--report <path>] [--lock-id <id>] [--session <stamp>]
//   node scripts/rule-eval-session.mjs list [--session <stamp>] [--root <dir>]
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beginSession, endSession, listSessions } from './lib/rule-eval-session.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(HERE, '..')

function fail(exitCode, message) {
  const e = new Error(message)
  e.exitCode = exitCode
  return e
}

const SAFE_ID = /^[A-Za-z0-9._-]+$/

function parseArgs(argv) {
  const o = { root: REPO, rule: null, model: null, session: null, status: null, report: undefined, lockId: null }
  const valueOf = (i, flag) => {
    const v = argv[i + 1]
    if (v === undefined || v === '' || v.startsWith('--')) throw fail(2, `${flag} 缺值`)
    return v
  }
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i]
    if (a === '--rule') o.rule = valueOf(i++, '--rule')
    else if (a === '--model') o.model = valueOf(i++, '--model')
    else if (a === '--session') o.session = valueOf(i++, '--session')
    else if (a === '--status') o.status = valueOf(i++, '--status')
    else if (a === '--report') o.report = valueOf(i++, '--report')
    else if (a === '--lock-id') o.lockId = valueOf(i++, '--lock-id')
    else if (a === '--root') o.root = resolve(valueOf(i++, '--root'))
    else throw fail(2, `未知参数：${a}`)
  }
  for (const [label, v] of [['--rule', o.rule], ['--model', o.model], ['--session', o.session]]) {
    if (v !== null && v !== undefined && !SAFE_ID.test(v)) throw fail(2, `${label} 只允许字母、数字、点、下划线、连字符：${v}`)
  }
  return o
}

export function main(argv = process.argv.slice(2)) {
  const sub = argv[0]
  try {
    if (!['begin', 'end', 'list'].includes(sub)) throw fail(2, `未知子命令：${sub}（begin / end / list）`)
    const o = parseArgs(argv.slice(1))
    if (sub === 'begin') {
      if (!o.rule) throw fail(2, 'begin 需要 --rule')
      if (!o.model) throw fail(2, 'begin 需要 --model')
      const r = beginSession({ root: o.root, session: o.session ?? undefined, rule: o.rule, model: o.model })
      console.log(`session: ${r.session}`)
      console.log(`lockId: ${r.lockId}`)
      return 0
    }
    if (sub === 'end') {
      if (!o.rule) throw fail(2, 'end 需要 --rule')
      if (!o.model) throw fail(2, 'end 需要 --model')
      if (!o.status) throw fail(2, 'end 需要 --status')
      const r = endSession({ root: o.root, session: o.session ?? undefined, rule: o.rule, model: o.model, status: o.status, report: o.report, lockId: o.lockId ?? undefined })
      console.log(`结束 ${o.rule}/${o.model}：${o.status}（session ${r.session}）`)
      return 0
    }
    const list = listSessions({ root: o.root, session: o.session ?? undefined })
    for (const s of list) {
      console.log(`session ${s.sessionId}（${s.rules.length} 条）`)
      for (const r of s.rules) {
        const tail = `${r.finishedAt ?? '未结束'} ${r.status ?? ''} ${r.report ?? ''}`.replace(/\s+$/, '')
        console.log(`- ${r.rule}/${r.model} ${r.startedAt ?? '-'} → ${tail}`)
      }
    }
    return 0
  } catch (e) {
    console.error(`${e.exitCode === 2 ? 'InvalidInput' : 'Error'}: ${e.message}`)
    return e.exitCode ?? 1
  }
}

const isMain = (() => {
  try { return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url)) } catch { return false }
})()
if (isMain) process.exit(main())
