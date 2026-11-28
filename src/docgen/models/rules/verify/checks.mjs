// rule 领域校验（spec §7.4 / §6.5）：testcase 结构/判定 + A9 单条结构/预算（registered only）
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { listIds, loadModel, readAux, dataRoot } from '../../../infra/load.mjs'
import { renderModel } from '../../../infra/render.mjs'
import { judge, checkTestcase, RULE_MIN_CHARS, RULE_MAX_CHARS } from '../types/schema.mjs'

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
    if (n < RULE_MIN_CHARS) out.push({ code: 'RuleUnderBudget', message: `${ctx.id}: ${n} < ${RULE_MIN_CHARS}` })
    if (n > RULE_MAX_CHARS) out.push({ code: 'RuleOverBudget', message: `${ctx.id}: ${n} > ${RULE_MAX_CHARS}——建议改用 skill，保留与否由用户决定` })
  }
  return out
}

/** kindChecks（spec §6.5）：A9 条数/总量预算 + A10 共享片段复制（承接面不排除目录） */
export function kindChecks(ctx) {
  const out = []
  const published = ctx.publishedIds
  if (published.length > 9) out.push({ code: 'RuleCountOverBudget', message: `published=${published.length} > 9` })
  const total = published.reduce((n, id) => n + nonSpace(ctx.renderText(id)), 0)
  if (total > 26513) out.push({ code: 'RuleTotalOverBudget', message: `total=${total} > 26513` })

  // vocab 与 jsons 同级（同属模型数据，都在 data/docgen/models/rules）
  const terms = JSON.parse(readFileSync(join(dataRoot(ctx.kind), '..', 'vocab', 'observable-terms.json'), 'utf8'))
  const phrases = terms.sharedPhrases ?? []
  if (phrases.length === 0) return out
  const surfaces = ['skills', 'src/docgen', 'data/docgen'].map((d) => join(ctx.kind.repoRoot, d))
  for (const file of surfaces.flatMap((d) => walkMd(d))) {
    const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
    const rel = ctx.rel(file)
    for (const phrase of phrases) if (text.includes(phrase)) out.push({ code: 'SharedPhraseCopy', file: rel, message: `${rel}：${phrase}` })
  }
  return out
}

function walkMd(dir, out = []) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue
    const p = join(dir, e.name)
    if (e.isDirectory()) walkMd(p, out)
    else if (e.name.endsWith('.md')) out.push(p)
  }
  return out
}
