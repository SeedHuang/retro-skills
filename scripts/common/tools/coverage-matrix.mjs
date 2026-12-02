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
  const raw = String(text ?? '')
  const lines = raw.split('\n')
  return {
    mode: tree ? 'tree' : 'legacy',
    // 空段格（该席本就不出该段）不参与 legacy/tree 分母
    rendered: raw.trim().length > 0,
    sentences: splitSentences(text).length,
    boldLines: lines.filter((l) => BOLD.test(l)).length,
    ops: tree ? opsOf(tree) : [],
  }
}

/**
 * 该格有树时，段函数是否真的读它：用 Proxy 记录渲染期对 `M.sections.<段>` 的读取。
 * 不用「删树后产物必须变」——迁移按逐字节不变设计，删树后旧分支产出同样文本，
 * 已正确接线的段也会被误判为未消费。
 */
export function consumedOf(kindDecl, M, shared, section) {
  if (!M.sections?.[section]) return '—'
  const hits = new Set()
  const sections = new Proxy({ ...M.sections }, {
    get(target, key) {
      if (typeof key === 'string') hits.add(key)
      return target[key]
    },
  })
  const probe = { ...M, sections }
  renderBlocks(kindDecl.sections[section](probe, shared, kindDecl.makeHelpers(probe, shared)))
  return hits.has(section) ? 'yes' : 'no'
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
    const cells = agentKind.layout(type).map((section) => {
      const stats = statsOfSection(renderBlocks(agentKind.sections[section](M, shared, h)), trees[section])
      // 不渲染的格（该席本就不出该段）不做消费判定：段函数在分流前就返回空，读不读树都无产出
      return { section, ...stats, consumed: stats.rendered ? consumedOf(agentKind, M, shared, section) : '—' }
    })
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

/** 汇总：按段名跨席相加（缺口列的来源）；空段格（`rendered=false`）不计入 legacy/tree 分母 */
export function totals(matrix) {
  const by = {}
  for (const { cells } of matrix.agents) {
    for (const c of cells) {
      const t = (by[c.section] ??= { legacy: 0, tree: 0, sentences: 0, boldLines: 0, unconsumed: 0 })
      if (c.rendered) t[c.mode] += 1
      t.sentences += c.sentences
      t.boldLines += c.boldLines
      if (c.rendered && c.consumed === 'no') t.unconsumed += 1
    }
  }
  return by
}

/** 文本表：一行一段，列出 legacy / tree / 句数 / 加粗行 / 未被消费的树 */
export function formatMatrix(matrix) {
  const by = totals(matrix)
  const lines = ['段\tlegacy 席\ttree 席\t句数\t加粗行\tunconsumed']
  for (const [section, t] of Object.entries(by)) {
    lines.push(`${section}\t${t.legacy}\t${t.tree}\t${t.sentences}\t${t.boldLines}\t${t.unconsumed}`)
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
  const sum = (k) => Object.values(by).reduce((a, t) => a + t[k], 0)
  const legacy = sum('legacy')
  const bold = sum('boldLines')
  const unconsumed = sum('unconsumed')
  console.log(`coverage-matrix ok（${m.agents.length} 席 / ${m.rules.length} 条 rule；legacy 段 ${legacy} 格；加粗行 ${bold}；unconsumed ${unconsumed}；已写入 ${out}）`)
}
