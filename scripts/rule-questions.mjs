#!/usr/bin/env node
// 出题 CLI（spec §3.3）：S1 只接 leaves / matrix；check、fact 留后续步骤。
// 路径按 --rule <id> 固定映射到 models/rules/jsons/<id>/understanding/，不读 cwd。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildLeavesDocument } from '../tools/docgen/models/rules/verify/predicates.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const RULES_ROOT = resolve(HERE, '..', 'tools', 'docgen', 'models', 'rules', 'jsons')

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, ''))

export function ruleDir(ruleId) {
  return join(RULES_ROOT, ruleId)
}

export function loadLeaves(ruleId) {
  const dir = ruleDir(ruleId)
  const modelPath = join(dir, 'index.json')
  const model = readJson(modelPath)
  return buildLeavesDocument(model, {
    sourceText: readFileSync(modelPath, 'utf8'),
    sourceFile: 'index.json',
  })
}

/** 分支矩阵（spec §4.2）：题按 dependsOn 的域挂到叶子上；题号缺省即 unassigned */
export function buildMatrix(leavesDoc, questions) {
  const cases = questions.cases ?? []
  const byDomain = new Map()
  for (const c of cases) {
    for (const domain of c.dependsOn ?? []) {
      if (!byDomain.has(domain)) byDomain.set(domain, [])
      byDomain.get(domain).push(c.id)
    }
  }
  const rows = leavesDoc.leaves.map((leaf) => {
    const questionIds = byDomain.get(leaf.domain) ?? []
    return { leafId: leaf.leafId, domain: leaf.domain, questionIds, covered: questionIds.length > 0 }
  })
  const covered = rows.filter((r) => r.covered).length
  const total = rows.length
  return {
    rule: leavesDoc.rule,
    version: 'v2',
    rows,
    unassigned: rows.filter((r) => !r.covered).map((r) => r.leafId),
    coverage: { leaves: total, covered, rate: total === 0 ? 0 : Math.round((covered / total) * 10000) / 10000 },
  }
}

const cell = (v) => String(v).replace(/\|/g, '\\|')

export function renderMatrixMd(leavesDoc, matrix) {
  const leaves = leavesDoc.leaves
  const out = []
  out.push(`# ${leavesDoc.rule} 理解力测试：谓词叶子分支矩阵`, '')
  out.push('- 生成：`node scripts/rule-questions.mjs matrix --rule ' + leavesDoc.rule + '`（勿手改）')
  out.push(`- 来源：\`tools/docgen/models/rules/jsons/${leavesDoc.rule}/index.json\` 的谓词树`)
  out.push('- 口径：谓词叶子逐个列全；存量迁移题允许 1 题多叶子，但须在题号列入；覆盖率 = 已覆盖叶子 / 叶子总数')
  out.push('- 不替代：存量 72 态矩阵仍在 `matrix.md`，本文件只做叶子覆盖对账')
  out.push('', '## 一、叶子清单', '')
  out.push('| # | 叶子 | 域 | 判据 | 路径 | 手工 | 题号 | 覆盖 |')
  out.push('|---|---|---|---|---|---|---|---|')
  leaves.forEach((leaf, i) => {
    const row = matrix.rows.find((r) => r.leafId === leaf.leafId)
    out.push(
      `| ${i + 1} | ${cell(leaf.leafId)} | ${cell(leaf.domain)} | ${cell(leaf.kind)}${leaf.form ? `（${cell(leaf.form)}）` : ''} | ${cell(leaf.path)} | ${leaf.manual ? '是' : '否'} | ${row.questionIds.length ? row.questionIds.join('、') : '—'} | ${row.covered ? '✓' : '✗'} |`,
    )
  })
  out.push('', '## 二、覆盖缺口', '')
  const { leaves: total, covered, rate } = matrix.coverage
  out.push(`- 叶子总数 ${total} / 已覆盖 ${covered} / 覆盖率 ${(rate * 100).toFixed(1)}%`)
  out.push(`- 未覆盖叶子：${matrix.unassigned.length ? matrix.unassigned.join('、') : '无'}`)
  out.push('', '## 三、未决词（按其影响域冻结相关题）', '')
  out.push('| 词 | 状态 | 追问原文 | 处置 | 影响域 |')
  out.push('|---|---|---|---|---|')
  for (const w of leavesDoc.unresolvedWords) {
    out.push(`| ${cell(w.word)} | ${cell(w.status)} | ${cell(w.followupQuote)} | ${cell(w.disposition)} | ${cell(w.affects.join('、'))} |`)
  }
  out.push('')
  return out.join('\n')
}

export function writeMatrixArtifacts(ruleId, outDir = join(ruleDir(ruleId), 'understanding')) {
  const leavesDoc = loadLeaves(ruleId)
  const questionsPath = join(ruleDir(ruleId), 'understanding', 'questions.json')
  const questions = existsSync(questionsPath) ? readJson(questionsPath) : { cases: [] }
  const matrix = buildMatrix(leavesDoc, questions)
  const md = renderMatrixMd(leavesDoc, matrix)
  mkdirSync(outDir, { recursive: true })
  const write = (name, content) => writeFileSync(join(outDir, name), content)
  write('leaves.json', JSON.stringify(leavesDoc, null, 2) + '\n')
  write('matrix.json', JSON.stringify(matrix, null, 2) + '\n')
  write('matrix-leaves.md', md)
  return { leavesDoc, matrix }
}

function parseArgs(argv) {
  const args = { sub: argv[0], rule: null }
  if (!args.sub) {
    console.error('InvalidArgs: 缺子命令（leaves / matrix）')
    process.exit(2)
  }
  for (let i = 1; i < argv.length; i += 1) {
    if (argv[i] === '--rule') {
      const v = argv[i + 1]
      if (!v || v.startsWith('--')) {
        console.error('InvalidArgs: --rule 缺值')
        process.exit(2)
      }
      args.rule = v
      i += 1
      continue
    }
    console.error(`InvalidArgs: 未知旗标 ${argv[i]}`)
    process.exit(2)
  }
  if (!args.rule) {
    console.error('InvalidArgs: 必须给 --rule <id>')
    process.exit(2)
  }
  return args
}

export function main(argv = process.argv.slice(2)) {
  const args = parseArgs(argv)
  if (args.sub === 'leaves') {
    console.log(JSON.stringify(loadLeaves(args.rule), null, 2))
    return 0
  }
  if (args.sub === 'matrix') {
    const { leavesDoc, matrix } = writeMatrixArtifacts(args.rule)
    console.log(
      `matrix: leaves ${matrix.coverage.leaves} / covered ${matrix.coverage.covered} / rate ${matrix.coverage.rate} → ${join('understanding', 'matrix.json')}`,
    )
    console.log(`未覆盖叶子：${matrix.unassigned.length ? matrix.unassigned.join('、') : '无'}（叶子 ${leavesDoc.leaves.length}）`)
    return 0
  }
  console.error(`NotImplemented: ${args.sub} 在后续步骤接入（S3 check / S2 fact）`)
  return 2
}

const isMain = (() => {
  try {
    return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()
if (isMain) process.exit(main())
