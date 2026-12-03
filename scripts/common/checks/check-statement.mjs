// 陈述通道门（spec §6.5）：report 模式，**不注册 `check-all`**（S2 批起以 `--report` 注册，S4 转阻断）。
// 三条判据 + 两条读数（S-2 到期 / S-3 门 3 排除），两轴分离、禁止互相代入：
//   passthrough = AST 轴：`judge` 函数体读 `a.text` / `o.text`（含下标与从 a/o 解构）
//   holds       = 结构轴：`kind==='judge'` 的算子 `args` 里仍有 `text` 键
//   incomplete  = text 出句算子的 `judgedBy` 缺、指向未登记算子、或指向的不是 judge
//
// AST 轴的实现说明：本地 `typescript@7` 的 JS 包只导出 `version`（无 `createSourceFile`），
// 故按 spec §6.5 的退路口径做**词法扫描**——先剥注释与字符串，再按标识符边界找
// `[ao].text` / `[ao]['text']` / `{ text } = a|o`；另跑正则退路 `\ba\.text\b` 做差集（TC-039）。
//
// 用法：`node scripts/common/checks/check-statement.mjs [--report]`
// 首行：`statement passthrough <n> holds <n> incomplete <n>`
// 产物：`output/registry/statement.json`
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { isMainModule } from '@seedhuang/retro-skills-utils/cli/args'
import { OPERATORS } from '../../../src/docgen/models/shared/operators.ts'
import { REPO } from '../lib/repo-root.mjs'

export const STATEMENT_OUT = 'output/registry/statement.json'
const MODEL_FILE = 'src/docgen/models/shared/operators.ts'

/** 剥掉注释与字符串字面量（模板串整段视为字符串）：后续只按代码 token 判读 */
export function stripNonCode(src) {
  let out = ''
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i += 1; continue }
    if (c === '/' && src[i + 1] === '*') {
      i += 2
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1
      i += 2
      continue
    }
    if (c === "'" || c === '"' || c === '`') {
      const q = c
      i += 1
      while (i < src.length && src[i] !== q) { if (src[i] === '\\') i += 1; i += 1 }
      i += 1
      out += ' '
      continue
    }
    out += c
    i += 1
  }
  return out
}

/** AST 轴（词法扫描）：`a.text` / `o.text` / `a['text']` / `const { text } = a` 都算读 text */
export function judgeReadsText(src) {
  const code = stripNonCode(src)
  if (/\b[ao]\.text\b/.test(code)) return true
  if (/\b[ao]\s*\[\s*['"`]text['"`]\s*\]/.test(src)) return true
  for (const m of code.matchAll(/\{([^{}]*)\}\s*=\s*([ao])\b/g)) if (/\btext\b/.test(m[1])) return true
  return false
}

/** 正则退路（TC-039）：只抓 `\ba\.text\b`，用来与 AST 口径做差集 */
export function judgeReadsTextRegex(src) {
  return /\ba\.text\b/.test(stripNonCode(src))
}

/**
 * `judgedBy` 里的算子 id 形态：不含 `:` 且含大写（算子 id 一律 camelCase）。
 * `trigger:timing` 这类是历史路径声明；`never` 这类小写单词是段名来源——两者都不按算子核存在性。
 * 口径写在 S1 基线里：S2 新增的出句算子一律写算子 id（camelCase），写错即 `unknown-judge`。
 */
const isOpId = (id) => typeof id === 'string' && id !== '' && !id.includes(':') && /[A-Z]/.test(id)

export function scanStatement(ops = OPERATORS) {
  const entries = Object.entries(ops)
  const judges = entries.filter(([, o]) => o?.kind === 'judge')
  const passthrough = []
  const holds = []
  const astVsRegex = []
  for (const [id, o] of judges) {
    if (typeof o.judge !== 'function') continue
    const src = `${o.judge.toString()}`
    const ast = judgeReadsText(src)
    if (ast !== judgeReadsTextRegex(src)) astVsRegex.push(id)
    if (ast) passthrough.push(id)
    if (o.args && Object.prototype.hasOwnProperty.call(o.args, 'text')) holds.push(id)
  }

  const incomplete = []
  for (const [id, o] of entries) {
    if (o?.kind !== 'text') continue
    const by = Array.isArray(o.judgedBy) ? o.judgedBy : []
    if (by.length === 0) {
      if (o.carries === 'logic') incomplete.push({ id, mode: 'missing-judgedBy' })
      continue
    }
    for (const ref of by.filter(isOpId)) {
      const target = ops[ref]
      if (!target) incomplete.push({ id, mode: 'unknown-judge' })
      else if (target.kind !== 'judge') incomplete.push({ id, mode: 'not-judge' })
    }
  }

  const statements = entries.filter(([, o]) => o?.statement === true)
  const noExpiry = statements.filter(([, o]) => !o.owner || !o.expiresAt).map(([id]) => id)
  const l1 = ([, o]) => o?.kind === 'judge' && o?.group === 'judge' && !o?.compose
  const gate3Excluded = statements.filter(([id, o]) => l1([id, o])).map(([id]) => id)

  const findings = [
    ...passthrough.map((id) => `JUDGE_TEXT_PASSTHROUGH:${id}`),
    ...holds.map((id) => `JUDGE_HOLDS_TEXT:${id}`),
    ...incomplete.map((x) => `STATEMENT_INCOMPLETE:${x.id}:${MODEL_FILE}:${x.mode}`),
  ]
  return { passthrough, holds, incomplete, noExpiry, gate3Excluded, astVsRegex, statementTotal: statements.length, findings }
}

function main(argv = process.argv.slice(2)) {
  const report = argv.includes('--report')
  const r = scanStatement()
  const head = `statement passthrough ${r.passthrough.length} holds ${r.holds.length} incomplete ${r.incomplete.length}`
  const p = join(REPO, STATEMENT_OUT)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, `${JSON.stringify(r, null, 2)}\n`)
  console.log(head)
  console.log(`statement-expiry missing ${r.noExpiry.length} / total ${r.statementTotal}`)
  console.log(`statement-gate3 excluded ${r.gate3Excluded.length}`)
  console.log(`statement-ast-regex diff ${r.astVsRegex.length}`)
  for (const f of r.findings) console.error(f)
  if (report) {
    console.log('（--report：只报数，不阻断）')
    return 0
  }
  return r.findings.length === 0 ? 0 : 1
}

if (isMainModule(import.meta.url)) {
  try {
    process.exitCode = main()
  } catch (e) {
    console.error(String(e.message ?? e))
    process.exitCode = e.exitCode ?? 1
  }
}
