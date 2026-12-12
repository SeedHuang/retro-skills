#!/usr/bin/env node
import { maybePrintHelp } from '../../common/lib/cli-entry.mjs';
import { SPECS } from '../../common/lib/cli-specs.mjs';
if (maybePrintHelp(SPECS['rule-questions'], import.meta.url)) process.exit(0);

// 出题 CLI（spec §3.3）：leaves / matrix / fact / check（基础段，S3）。
// 路径按 --rule <id> 固定映射到 models/rules/jsons/<id>/understanding/，不读 cwd。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildLeavesDocument } from '../../../src/docgen/models/rules/verify/predicates.ts'
import { checkQuestions } from '../../../src/docgen/models/rules/verify/question-check.ts'
import { checkGates } from '../../../src/docgen/models/rules/verify/gate-check.ts'
import { stampStart } from '../lib/timing.mjs'
// 执行器只有一份：取数命令与 factCheck 的复跑走同一条判定链
import { executeCommand, firstLine } from '../lib/fact-check.mjs'
// 交接件单源：理解度任务书与 answers.json 骨架由 handoff 生成，入口不另抄模板
import { writeHandoff } from '../lib/handoff.mjs'
import { h1, h2, h3, para, notes, bullets, blank, raw, renderDocument, tableLines } from '@seedhuang/retro-skills-utils/markdown'
import { readJson } from '@seedhuang/retro-skills-utils/fs/json'
import { evalRunPointer, rulesJsonsDir } from '../lib/paths.mjs'
import { REPO } from '../../common/lib/repo-root.mjs'
import { rulesDir } from '../../../src/layout.ts'
/** --root 只给测试与迁移用：默认落本仓 */
let ROOT = REPO
export function ruleDir(ruleId) {
  return join(rulesJsonsDir(ROOT), ruleId)
}
// 题面结构 lint：断言与元信息混写会制造歧义（C16 的 A/I/I 分裂即此）。
// 只打「内联元信息且未独立成句」这一形态，不强制全局前缀（否则现有 15 题全红）。
// 匹配前先剥掉行内代码与引用块：题面引用规则原文里的「适用范围：」不算混写。
export function conclusionShapeErrors(cases = []) {
  const errors = []
  for (const c of cases) {
    const text = String(c?.conclusion ?? '')
    const visible = text.replace(/`[^`]*`/g, '').replace(/^\s*>/gm, '')
    const inlineMeta = /(适用范围|回答目标)[:：]/.test(visible)
    if (inlineMeta && !text.trimStart().startsWith('结论：')) {
      errors.push({
        code: 'Q-CONCLUSION-SHAPE',
        questionId: c.id,
        message: 'conclusion 把断言与「适用范围/回答目标」混写：改用「结论：<断言>」开头，元信息另起括号',
      })
    }
  }
  return errors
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
  const byLeaf = new Map()
  for (const c of cases) {
    for (const domain of c.dependsOn ?? []) {
      if (!byDomain.has(domain)) byDomain.set(domain, [])
      byDomain.get(domain).push(c.id)
    }
    for (const leafId of c.covers ?? []) {
      if (!byLeaf.has(leafId)) byLeaf.set(leafId, [])
      byLeaf.get(leafId).push(c.id)
    }
  }
  const rows = leavesDoc.leaves.map((leaf) => {
    const domainQuestionIds = byDomain.get(leaf.domain) ?? []
    const explicit = byLeaf.get(leaf.leafId) ?? []
    const questionIds = explicit.length ? explicit : domainQuestionIds
    return { leafId: leaf.leafId, domain: leaf.domain, questionIds, domainQuestionIds, covered: questionIds.length > 0, explicit: explicit.length > 0 }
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
const rawTable = (headers, rows) => raw(tableLines({ headers, rows }))
export function renderMatrixMd(leavesDoc, matrix) {
  const leaves = leavesDoc.leaves
  const leafRows = leaves.map((leaf, i) => {
    const row = matrix.rows.find((r) => r.leafId === leaf.leafId)
    return [
      i + 1,
      { raw: cell(leaf.leafId) },
      { raw: cell(leaf.domain) },
      { raw: `${cell(leaf.kind)}${leaf.form ? `（${cell(leaf.form)}）` : ''}` },
      { raw: cell(leaf.path) },
      leaf.manual ? '是' : '否',
      row.explicit ? '显式' : '域级',
      { raw: row.questionIds.length ? row.questionIds.join('、') : '—' },
      row.covered ? '✓' : '✗',
    ]
  })
  const wordRows = leavesDoc.unresolvedWords.map((w) => [
    { raw: cell(w.word) },
    { raw: cell(w.status) },
    { raw: cell(w.followupQuote) },
    { raw: cell(w.disposition) },
    { raw: cell(w.affects.join('、')) },
  ])
  const { leaves: total, covered, rate } = matrix.coverage
  return renderDocument([
    h1(`${leavesDoc.rule} 理解度测试：谓词叶子分支矩阵`),
    blank(),
    bullets([
      `生成：\`node scripts/rule-eval/eval/rule-questions.mjs matrix --rule ${leavesDoc.rule}\`（勿手改）`,
      `来源：\`data/docgen/models/rules/jsons/${leavesDoc.rule}/index.json\` 的谓词树`,
      '口径：谓词叶子逐个列全；存量迁移题允许 1 题多叶子，但须在题号列入；覆盖率 = 已覆盖叶子 / 叶子总数',
      '不替代：存量 72 态矩阵仍在 `matrix.md`，本文件只做叶子覆盖对账',
    ]),
    blank(),
    h2('一、叶子清单'),
    blank(),
    rawTable(['#', '叶子', '域', '判据', '路径', '手工', '来源', '题号', '覆盖'], leafRows),
    blank(),
    h2('二、覆盖缺口'),
    blank(),
    bullets([
      `叶子总数 ${total} / 已覆盖 ${covered} / 覆盖率 ${(rate * 100).toFixed(1)}%`,
      `未覆盖叶子：${matrix.unassigned.length ? matrix.unassigned.join('、') : '无'}`,
    ]),
    blank(),
    h2('三、未决词（按其影响域冻结相关题）'),
    blank(),
    rawTable(['词', '状态', '追问原文', '处置', '影响域'], wordRows),
    blank(),
  ])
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
/**
 * 题面 markdown（答题者视角）：规则正文 + 题目 + 选项。
 * 只读投影：answer / assertion / wrong_marks / grounding / rationale / criterion / gate / keySignature 一律不写入。
 */
export function renderPromptText(ruleId) {
  const TYPE_LABEL = {
    'missing-multi': '缺项多选',
    assertion: '断言判断',
    'repair-multi': '修复多选',
    exemption: '豁免反例',
    trigger: '触发判断',
    attribution: '归因多选',
  }
  const questions = readJson(join(ruleDir(ruleId), 'understanding', 'questions.json'))
  const ruleText = readFileSync(join(rulesDir(ROOT), `${ruleId}.md`), 'utf8').trim()
  const blocks = [
    h1(`${ruleId} 理解度测试题`),
    blank(),
    notes('只根据下面的规则正文与题目作答；不要读取仓库，不要查找答案。'),
    blank(),
    h2('规则正文'),
    blank(),
    raw(['```markdown', ...ruleText.split('\n'), '```']),
    blank(),
    h2('题目'),
    blank(),
  ]
  for (const c of questions.cases ?? []) {
    blocks.push(h3(`${c.id}（${TYPE_LABEL[c.type] ?? c.type}）`), blank())
    if (Array.isArray(c.sentences)) {
      blocks.push(raw(c.sentences), blank())
    } else {
      blocks.push(para(c.conclusion ?? ''), blank())
    }
    blocks.push(para(`问：${c.question}`), blank(), para('选项：'))
    const options = Object.entries(c.options ?? {}).map(([k, v]) => `${k}. ${v}`)
    if (options.length) blocks.push(bullets(options))
    blocks.push(blank())
  }
  blocks.push(
    h2('输出'),
    blank(),
    para('只输出 JSON：`{"answers":[{"id":"C01","answer":["<选项编号>"],"confidence":"确定"}]}`。'),
    para('confidence 只能是「确定」或「犹豫」；犹豫时加 `"readings":["读法1","读法2"],"originalSentence":"原句","suggestion":"建议"`。'),
    blank(),
  )
  return renderDocument(blocks)
}
export function renderPromptMd(ruleId, outDir = join(ruleDir(ruleId), 'understanding')) {
  const text = renderPromptText(ruleId)
  mkdirSync(outDir, { recursive: true })
  const file = join(outDir, 'question.md')
  writeFileSync(file, text)
  return { file, text }
}
/** 事实分支按 id 定位（缺 id 时回落到题号小写） */
export function findFact(questions, factId) {
  for (const c of questions.cases ?? []) {
    for (const fact of c.facts ?? []) {
      if ((fact.id ?? String(c.id).toLowerCase()) === factId) return { caseId: c.id, fact }
    }
  }
  return null
}
// 事实命令的超时上限：executeCommand 默认 20 s，而迁移前的旧实现根本没有超时（无限等）；
// 这里显式放宽到 60 s，理由是不能把慢机 / 冷启动 / 首次读盘误判成「事实不成立」——取数命令都是只读计数，正常 3 s 内返回
const FACT_TIMEOUT = 60000
/** 执行取数命令，actual 取输出首个非空行（spec §3.3 fact）；cwd 固定仓库根，与 --rule 解析同一基准 */
export function executeFact(command, { cwd = REPO } = {}) {
  // 不再按平台分 powershell / sh -c：三处执行器合并成一份 executeCommand
  const { status, stdout, stderr } = executeCommand(command, { root: cwd, timeout: FACT_TIMEOUT })
  return { actual: firstLine(stdout), exitCode: status, stderr: firstLine(stderr) }
}
/** 跑一条事实分支并写 understanding/runs/fact-<id>.json */
export function recordFact(ruleId, factId, { outDir = join(ruleDir(ruleId), 'understanding', 'runs'), questions, producedBy = 'rule-questions.fact' } = {}) {
  const source = questions ?? readJson(join(ruleDir(ruleId), 'understanding', 'questions.json'))
  const hit = findFact(source, factId)
  if (!hit) throw new Error(`未找到事实分支：${factId}`)
  const run = executeFact(hit.fact.command)
  if (run.exitCode !== 0) throw new Error(`事实命令退出码 ${run.exitCode}：${hit.fact.command}`)
  const record = {
    factId,
    questionId: hit.caseId,
    command: hit.fact.command,
    actual: run.actual,
    expected: hit.fact.value,
    match: String(hit.fact.value) === run.actual,
    producedBy,
    executedAt: new Date().toISOString(),
  }
  mkdirSync(outDir, { recursive: true })
  const file = join(outDir, `fact-${factId}.json`)
  writeFileSync(file, JSON.stringify(record, null, 2) + '\n')
  return { record, path: file }
}
/** 无值布尔旗标：旗标名 → 字段名（只在 check 子命令生效） */
const BOOLEAN_FLAGS = { 'allow-incomplete': 'allowIncomplete' }
function parseArgs(argv) {
  const args = { sub: argv[0], rule: null, fact: null, out: null, check: false, allowIncomplete: false }
  if (!args.sub) {
    console.error('InvalidArgs: 缺子命令（leaves / matrix / fact / check / prompt）')
    process.exit(2)
  }
  for (let i = 1; i < argv.length; i += 1) {
    if (argv[i] === '--check') {
      if (args.sub !== 'prompt') {
        console.error(`InvalidArgs: ${args.sub} 不接受 --check`)
        process.exit(2)
      }
      args.check = true
      continue
    }
    if (argv[i] === '--out') {
      if (args.sub !== 'prompt') {
        console.error(`InvalidArgs: ${args.sub} 不接受 --out`)
        process.exit(2)
      }
      const v = argv[i + 1]
      if (!v || v.startsWith('--')) {
        console.error('InvalidArgs: --out 缺值')
        process.exit(2)
      }
      args.out = v
      i += 1
      continue
    }
    if (argv[i] === '--handoff') {
      if (args.sub !== 'prompt') {
        console.error(`InvalidArgs: ${args.sub} 不接受 --handoff`)
        process.exit(2)
      }
      const v = argv[i + 1]
      if (!v || v.startsWith('--')) {
        console.error('InvalidArgs: --handoff 缺值')
        process.exit(2)
      }
      args.handoff = v
      i += 1
      continue
    }
    if (argv[i] === '--root') {
      const v = argv[i + 1]
      if (!v || v.startsWith('--')) {
        console.error('InvalidArgs: --root 缺值')
        process.exit(2)
      }
      ROOT = resolve(v)
      i += 1
      continue
    }
    if (argv[i] === '--rule' || argv[i] === '--fact') {
      const key = argv[i] === '--rule' ? 'rule' : 'fact'
      if (key === 'fact' && args.sub !== 'fact') {
        console.error(`InvalidArgs: ${args.sub} 不接受 --fact`)
        process.exit(2)
      }
      const v = argv[i + 1]
      if (!v || v.startsWith('--')) {
        console.error(`InvalidArgs: ${argv[i]} 缺值`)
        process.exit(2)
      }
      args[key] = v
      i += 1
      continue
    }
    const flag = argv[i].replace(/^--/, '')
    const field = BOOLEAN_FLAGS[flag]
    if (field) {
      if (args.sub !== 'check') {
        console.error(`InvalidArgs: ${args.sub} 不接受 --${flag}`)
        process.exit(2)
      }
      args[field] = true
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
  if (args.sub === 'prompt') {
    const undDir = join(ruleDir(args.rule), 'understanding')
    const checkDir = args.out ?? (args.handoff ? resolve(args.handoff) : undDir)
    if (args.check) {
      const file = join(checkDir, 'question.md')
      const current = existsSync(file) ? readFileSync(file, 'utf8') : null
      if (current !== renderPromptText(args.rule)) {
        console.error(`prompt 漂移：${file}（重跑 prompt --rule ${args.rule}）`)
        return 1
      }
      console.log(`prompt ok：${file}`)
      return 0
    }
    // 给了 --handoff 且未指定 --out：题面与交接件同目录（spec FR-01 落点表）
    const outDir = args.out ?? (args.handoff ? resolve(args.handoff) : undDir)
    // 开工守卫（spec §5.3 + AC10）：未 --init 或轮已收尾/放弃 → exit 2，不写题面与打点
    const ptrFile = evalRunPointer(args.rule, ROOT)
    let ptr = null
    if (existsSync(ptrFile)) {
      try {
        ptr = readJson(ptrFile)
      } catch {
        ptr = null
      }
    }
    if (!ptr || ptr.finishedAt || ptr.abandoned) {
      console.error(`本轮未开工：先跑 node scripts/rule-eval/eval/rule-report.mjs --init --rule ${args.rule} --model <model>`)
      return 2
    }
    // 交接件要用的题号先读：renderPromptMd 内部也读同一份，缺文件时按 exit 2 明确报错
    let cases = null
    if (args.handoff) {
      try {
        cases = readJson(join(undDir, 'questions.json')).cases ?? []
      } catch {
        console.error(`InvalidArgs: 缺 questions.json，无法生成 answers.json 骨架（${join(undDir, 'questions.json')}）`)
        return 2
      }
    }
    const { file } = renderPromptMd(args.rule, outDir)
    if (args.handoff) {
      const dir = resolve(args.handoff)
      writeHandoff({ kind: 'understanding', outDir: dir, task: `回答 ${cases.length} 道理解题`, requirements: ['只输出 JSON 到 answers.json'], questions: cases.map((c) => c.id) })
    }
    stampStart(undDir, 'batch-1', { kind: 'understanding', promptVersion: 'p1' })
    console.log(`prompt: ${file}`)
    return 0
  }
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
  if (args.sub === 'coverage') {
    const leavesDoc = loadLeaves(args.rule)
    const questionsPath = join(ruleDir(args.rule), 'understanding', 'questions.json')
    const questions = existsSync(questionsPath) ? readJson(questionsPath) : { cases: [] }
    const matrix = buildMatrix(leavesDoc, questions)
    const explicit = matrix.rows.filter((r) => r.explicit)
    const fallback = matrix.rows.filter((r) => !r.explicit && r.covered)
    const uncovered = matrix.rows.filter((r) => !r.covered)
    console.log(`leaves=${matrix.rows.length} explicit=${explicit.length} domain-fallback=${fallback.length} uncovered=${uncovered.length}`)
    console.log(`显式叶子：${explicit.map((r) => `${r.leafId}(${r.questionIds.join(',')})`).join('、') || '无'}`)
    console.log(`域级回退：${fallback.map((r) => r.leafId).join('、') || '无'}`)
    console.log(`未覆盖：${uncovered.map((r) => r.leafId).join('、') || '无'}`)
    return 0
  }
  if (args.sub === 'check') {
    const dir = ruleDir(args.rule)
    const understanding = join(dir, 'understanding')
    const questionsPath = join(understanding, 'questions.json')
    const matrixPath = join(understanding, 'matrix.json')
    if (!existsSync(questionsPath) || !existsSync(matrixPath)) {
      console.error(`InvalidInput: 缺 ${existsSync(questionsPath) ? 'matrix.json' : 'questions.json'}`)
      return 2
    }
    const questions = readJson(questionsPath)
    const model = readJson(join(dir, 'index.json'))
    const obligationCount = Array.isArray(model.assert) ? model.assert.length : 6
    const leavesPath = join(understanding, 'leaves.json')
    const leavesDoc = existsSync(leavesPath) ? readJson(leavesPath) : loadLeaves(args.rule)
    const factRuns = {}
    for (const c of questions.cases ?? []) {
      for (const fact of c.facts ?? []) {
        const p = join(understanding, fact.runRef ?? '')
        if (fact.runRef && existsSync(p)) factRuns[fact.runRef] = readJson(p)
      }
    }
    const base = checkQuestions(questions, readJson(matrixPath), { allowIncomplete: args.allowIncomplete, factRuns, obligationCount })
    const gate = checkGates(questions, leavesDoc)
    for (const w of gate.warnings) console.error(`${w.code} ${w.questionId}: ${w.message}`)
    const errors = [...base.errors, ...gate.errors, ...conclusionShapeErrors(questions.cases)]
    for (const e of errors) console.error(`${e.code} ${e.questionId}: ${e.message}`)
    console.log(errors.length ? `check 失败：${errors.length} 个错误` : `check ok：${questions.cases.length} 题`)
    return errors.length ? 1 : 0
  }
  if (args.sub === 'fact') {
    if (!args.fact) {
      console.error('InvalidArgs: fact 子命令必须给 --fact <factId>')
      return 2
    }
    const { record } = recordFact(args.rule, args.fact)
    console.log(`fact ${record.factId}（${record.questionId}）：${record.command} → ${record.actual}（期望 ${record.expected}，${record.match ? '一致' : '不一致'}）`)
    return record.match ? 0 : 1
  }
  console.error(`NotImplemented: ${args.sub} 在后续步骤接入（S4–S6）`)
  return 2
}
const isMain = (() => {
  try {
    return resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))
  } catch {
    return false
  }
})()
if (isMain) {
  try {
    process.exit(main())
  } catch (e) {
    // 交接件等模块用 exitCode 表达退出码（FR-01「目录不可写 → exit 2」），未捕获会退化成 1
    console.error(`${e.exitCode === 2 ? 'InvalidInput' : 'Error'}: ${e.message}`)
    process.exit(e.exitCode ?? 1)
  }
}