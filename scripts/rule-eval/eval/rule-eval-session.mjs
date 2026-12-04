// rule-eval 会话 CLI：begin / end / list 直接调用 lib/rule-eval-session.mjs
// 用法：
//   node scripts/rule-eval/eval/rule-eval-session.mjs begin --rule <id> --model <model> [--session <stamp>] [--root <dir>]
//   node scripts/rule-eval/eval/rule-eval-session.mjs end --rule <id> --model <model> --status pass|fail|partial|aborted [--report <path>] [--lock-id <id>] [--session <stamp>]
//   node scripts/rule-eval/eval/rule-eval-session.mjs list [--session <stamp>] [--root <dir>]
import { resolve } from 'node:path'
import { beginSession, endSession, listSessions } from '../lib/rule-eval-session.mjs'
import { fail, isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { REPO } from '../../common/lib/repo-root.mjs'
import { parseFlags } from '../../common/lib/cli-args.mjs'

const SAFE_ID = /^[A-Za-z0-9._-]+$/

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

if (isMainModule(import.meta.url)) process.exit(main())
