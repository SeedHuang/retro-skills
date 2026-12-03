// rule 领域校验（spec §7.4 / §6.5）：testcase 结构/判定 + A9 单条结构/预算（registered only）
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { listIds, loadModel, readAux, dataRoot } from '../../../infra/load.ts'
import { renderModel } from '../../../infra/render.ts'
import { judge, checkTestcase, RULE_MIN_CHARS, RULE_MAX_CHARS, type Rule } from '../types/schema.ts'
import type { InputRecord } from '../../shared/operators.ts'

// ── 类型面：只描述 kind 声明 / testcase / 校验入口的形状（数据来自 JSON），判据与文案一字不动 ──
/** kind 声明的最小面（本模块只读这几项；name / dir / dataDir / layout 供 infra 侧定位与渲染） */
interface KindDecl {
  name: string
  dir: string
  repoRoot: string
  dataDir: string
  shared?: string | null
  layout: (type: string) => string[]
  artifacts?: { dir: string; ext: string; register?: { file: string; key?: string } | null }
  entry?: { prefer?: string; fallback?: string }
}

/** 用例（`cases[*]`）：输入 + 期望（别名：testcase JSON 要能按松散视图透传） */
type CaseView = {
  input?: InputRecord
  expect?: string
}

/** testcase（`<id>.testcase.json`）：引用的 rule + 用例表 */
type TestcaseView = {
  rule: string
  cases?: CaseView[]
}

/** 校验入口：三处调用同形（gate / kind 清单 / 单条） */
interface RuleCheckContext {
  kind: KindDecl
  id: string
  isPublished: boolean
  publishedIds: string[]
  rel: (file: string) => string
  renderText: (id: string) => string
}

const STRUCTURE: [string, RegExp][] = [
  ['触发', /触发/],
  ['义务/必须/禁止/不得', /(义务|必须|禁止|不得)/],
  ['例外/除非/只许/不再/不得', /(例外|除非|只许|不再|不得)/],
  ['判定动作', /(path:line|退出码|\bexit\b|命令|计数\s*=|非空|为空|枚举[：:]|diff|运行 `|检查 `|读取 `|统计 `|列出文件名)/],
]

const nonSpace = (text: string) => text.replace(/\s/g, '').length

/** 全部 testcase 判定结果（gate --json 的 cases[] 同源） */
export function casesOf(kind: KindDecl, id: string) {
  const model = loadModel(kind, id) as Rule
  const tc = (readAux(kind, id, 'testcase') ?? { cases: [] }) as TestcaseView
  return (tc.cases ?? []).map((c, index) => ({ rule: model.id, index, expect: c.expect, got: judge(model, c.input!) }))
}

/** 校验入口：本函数只读 kind / id / isPublished 三项（其余键由 gate 侧上下文提供） */
export function checks(ctx: Pick<RuleCheckContext, 'kind' | 'id' | 'isPublished'>) {
  const out: { code: string; message: string }[] = []
  const tc = readAux(ctx.kind, ctx.id, 'testcase') as TestcaseView | null
  if (!tc) {
    out.push({ code: 'MissingTestcase', message: `缺 testcase：${ctx.id}.testcase.json` })
  } else {
    const errors: string[] = []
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

/** kindChecks（spec §6.5）：A9 条数/总量预算 + A10 共享片段复制（承接面不排除目录）
 *  本函数只读 kind / publishedIds / renderText / rel 四项（gate 侧上下文按这四项给齐） */
export function kindChecks(ctx: Pick<RuleCheckContext, 'kind' | 'publishedIds' | 'renderText' | 'rel'>) {
  const out: { code: string; message: string; file?: string }[] = []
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

function walkMd(dir: string, out: string[] = []) {
  if (!existsSync(dir)) return out
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink()) continue
    const p = join(dir, e.name)
    if (e.isDirectory()) walkMd(p, out)
    else if (e.name.endsWith('.md')) out.push(p)
  }
  return out
}
