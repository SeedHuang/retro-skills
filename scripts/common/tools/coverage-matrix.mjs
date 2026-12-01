// 18 席 × 段 覆盖矩阵（plan Task 8 入口条件 3）：每格给「是否已迁节点树 / 句数 / 加粗行数 / 用到的算子」。
// 用途：把「迁移到哪一段、哪格还缺」变成可读的表格，缺口列有数，不靠人读产物。
// 只读：渲染走 `kind.sections`（与产物同一条段函数），不写产物、不改模型。
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { renderBlocks } from '@seedhuang/retro-skills-utils/markdown'
import { kind as agentKind } from '../../../src/docgen/models/agents/kind.ts'
import { kind as ruleKind } from '../../../src/docgen/models/rules/kind.ts'
import { listIds, loadModel, loadShared } from '../../../src/docgen/infra/load.ts'
import { detect } from '../../../src/docgen/infra/types.ts'
import { listSeats } from '../../../src/docgen/models/agents/source.ts'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { REPO } from '../lib/repo-root.mjs'
import { splitSentences } from '../checks/check-expressiveness.mjs'

/** 行内加粗：L1 表外特征（布局表里没有加粗，故按行计数即缺口） */
const BOLD = /(?:\*\*|__)/

/** 树里用到的算子 id（去重保序） */
function opsOf(tree) {
  const out = []
  const walk = (n) => {
    if (!n || typeof n !== 'object') return
    if (typeof n.op === 'string') out.push(n.op)
    for (const v of Object.values(n)) {
      if (Array.isArray(v)) v.forEach(walk)
      else if (v && typeof v === 'object') walk(v)
    }
  }
  walk(tree)
  return [...new Set(out)]
}

/** 单段统计：`tree` 为模型里的段节点树（无则 legacy） */
export function statsOfSection(text, tree) {
  const lines = String(text ?? '').split('\n')
  return {
    mode: tree ? 'tree' : 'legacy',
    sentences: splitSentences(text).length,
    boldLines: lines.filter((l) => BOLD.test(l)).length,
    ops: tree ? opsOf(tree) : [],
  }
}

/** 覆盖矩阵：`{ agents: [{ seat, type, cells: [{ section, ...stats }] }], rules: [...] }` */
export function buildMatrix() {
  const agents = []
  for (const seat of listSeats()) {
    const M = loadModel(agentKind, seat)
    const shared = loadShared(agentKind)
    const h = agentKind.makeHelpers(M, shared)
    const { type } = detect(agentKind, M)
    const trees = (M.sections ?? {})
    const cells = agentKind.layout(type).map((section) => ({
      section,
      ...statsOfSection(renderBlocks(agentKind.sections[section](M, shared, h)), trees[section]),
    }))
    agents.push({ seat, type, cells })
  }
  const rules = []
  for (const id of listIds(ruleKind)) {
    const M = loadModel(ruleKind, id)
    const tree = (M.sections ?? {}).body
    rules.push({
      id,
      cells: ruleKind.layout('RuleModel').map((section) => ({
        section,
        ...statsOfSection(renderBlocks(ruleKind.sections[section](M)), tree),
      })),
    })
  }
  return { agents, rules }
}

/** 汇总：按段名跨席相加（缺口列的来源） */
export function totals(matrix) {
  const by = {}
  for (const { cells } of matrix.agents) {
    for (const c of cells) {
      const t = (by[c.section] ??= { legacy: 0, tree: 0, sentences: 0, boldLines: 0 })
      t[c.mode] += 1
      t.sentences += c.sentences
      t.boldLines += c.boldLines
    }
  }
  return by
}

/** 文本表：一行一段，列出 legacy / tree / 句数 / 加粗行 */
export function formatMatrix(matrix) {
  const by = totals(matrix)
  const lines = ['段\tlegacy 席\ttree 席\t句数\t加粗行']
  for (const [section, t] of Object.entries(by)) {
    lines.push(`${section}\t${t.legacy}\t${t.tree}\t${t.sentences}\t${t.boldLines}`)
  }
  return lines.join('\n')
}

if (process.argv[1] && process.argv[1].endsWith('coverage-matrix.mjs')) {
  const m = buildMatrix()
  const out = join(REPO, ARTIFACTS_DIR_NAME, 'registry', 'coverage-matrix.json')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `${JSON.stringify(m, null, 2)}\n`)
  console.log(formatMatrix(m))
  const by = totals(m)
  const legacy = Object.values(by).reduce((a, t) => a + t.legacy, 0)
  const bold = Object.values(by).reduce((a, t) => a + t.boldLines, 0)
  console.log(`coverage-matrix ok（${m.agents.length} 席 / ${m.rules.length} 条 rule；legacy 段 ${legacy} 格；加粗行 ${bold}；已写入 ${out}）`)
}
