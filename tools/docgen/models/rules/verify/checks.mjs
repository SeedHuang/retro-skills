// rule 领域校验（spec §7.4 / §6.5）：testcase 结构/判定 + A9 单条结构/预算（registered only）
import { listIds, loadModel, readAux } from '../../../infra/load.mjs'
import { renderModel } from '../../../infra/render.mjs'
import { judge, checkTestcase } from '../types/schema.mjs'

const STRUCTURE = [
  ['触发', /触发/],
  ['义务/必须/禁止/不得', /(义务|必须|禁止|不得)/],
  ['例外/除非/只许/不再/不得', /(例外|除非|只许|不再|不得)/],
  ['判定动作', /(path:line|退出码|\bexit\b|命令|计数\s*=|非空|为空|枚举[：:]|diff|运行 `|检查 `|读取 `|统计 `|列出文件名)/],
]

const nonSpace = (text) => text.replace(/\s/g, '').length

/** 全部 testcase 判定结果（gate --json 的 cases[] 同源） */
export function casesOf(kind, id) {
  const model = loadModel(kind, id)
  const tc = readAux(kind, id, 'testcase') ?? { cases: [] }
  return (tc.cases ?? []).map((c, index) => ({ rule: model.id, index, expect: c.expect, got: judge(model, c.input) }))
}

export function checks(ctx) {
  const out = []
  const tc = readAux(ctx.kind, ctx.id, 'testcase')
  if (!tc) {
    out.push({ code: 'MissingTestcase', message: `缺 testcase：${ctx.id}.testcase.json` })
  } else {
    const errors = []
    checkTestcase(tc, `${ctx.id}.testcase.json`, new Set(listIds(ctx.kind)), errors)
    for (const message of errors) out.push({ code: 'Testcase', message })
    for (const c of casesOf(ctx.kind, ctx.id)) {
      if (c.got !== c.expect) out.push({ code: 'TestcaseMismatch', message: `${ctx.id}[${c.index}] expect=${c.expect} got=${c.got}` })
    }
  }

  if (ctx.isPublished) {
    const text = renderModel(ctx.kind, ctx.id).text
    const missing = STRUCTURE.filter(([, re]) => !re.test(text)).map(([name]) => name)
    if (missing.length) out.push({ code: 'RuleStructureIncomplete', message: `${ctx.id}: 缺 ${missing.join(' / ')}` })
    const n = nonSpace(text)
    if (n < 100) out.push({ code: 'RuleUnderBudget', message: `${ctx.id}: ${n} < 100` })
    if (n > 500) out.push({ code: 'RuleOverBudget', message: `${ctx.id}: ${n} > 500` })
  }
  return out
}

/** kindChecks 占位：条数/总量与共享片段在 M2（Task 10）接入 */
export function kindChecks() {
  return []
}
