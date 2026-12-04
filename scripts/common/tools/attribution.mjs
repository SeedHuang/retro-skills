// 归属表生成器（spec §5.2 / §7.3）：逐段渲染 → 每句带 origin / span / carriers，供 L3 与句级审计核。
// 只产出归属表，不碰产物；产物由 `agents:generate` / `rules:generate` 负责。
// 归属粒度 = 算子：段函数走与产物同一条路径（`kind.sections` + `renderBlocks`），
// 渲染期用 `collectOpTexts` 收集每个 op 节点的文本，再按字符区间回切句子（spec §4.3）。
// 段内没有节点树（legacy 段）时 carriers 为空 —— 这正是「无承载者」要暴露的缺口，不静默补源。
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { renderBlocks } from '@seedhuang/retro-skills-utils/markdown'
import { kind as agentKind } from '../../../src/docgen/models/agents/kind.ts'
import { kind as ruleKind } from '../../../src/docgen/models/rules/kind.ts'
import { listIds, loadModel, loadShared } from '../../../src/docgen/infra/load.ts'
import { detect } from '../../../src/docgen/infra/types.ts'
import { listSeats } from '../../../src/docgen/models/agents/source.ts'
import { collectOpTexts } from '../../../src/docgen/models/shared/walk.ts'
import { ARTIFACTS_DIR_NAME } from '../../../src/layout.ts'
import { sentencesWithSpan } from '../checks/check-expressiveness.mjs'
import { REPO } from '../lib/repo-root.mjs'

/**
 * 在整段文本里按出现顺序定位算子文本；优先取 cursor 之后的出现。
 * 找不到时回退到从头找：叶子的记录顺序是 visit 顺序、不等于文本顺序（外层句可能出现在文本更前），
 * 若只认 cursor 之后会把外层句漏成「无承载者」（T4 实测：整批 NO_CARRIER 23 即由此而来）。
 * 代价：同一段里出现两遍完全相同的一句时，两个叶子会指向第一次出现处——实测未归属句数不高于
 * 旧「只接受重叠命中」口径（20k 随机对照 newOnlyUncov=0），故按「重复句只归首次出现」处理。
 */
export function carrierSpans(text, leaves) {
  const spans = []
  let cursor = 0
  for (const leaf of leaves) {
    const t = leaf.text
    if (!t) continue
    // 叶子的记录顺序 = visit 顺序，不等于文本顺序（视图里先算嵌套算子再出外层句）：
    // 先按 cursor 找，找不到再从头找，避免「外层句在文本更前面」被漏掉。
    const forward = text.indexOf(t, cursor)
    const i = forward >= 0 ? forward : text.indexOf(t)
    if (i >= 0) {
      spans.push({ op: leaf.op, span: [i, i + t.length] })
      if (forward >= 0) cursor = i + t.length
      continue
    }
    // 多行算子文本：布局（bullets / quote）会逐行加前缀，整串匹配不到；
    // 按行顺序回找（先 cursor 后从头），全部命中才记（每行一个 span，归属粒度仍是算子）。
    const lines = t.split('\n').map((s) => s.trim()).filter(Boolean)
    if (lines.length > 1) {
      for (const startAt of [cursor, 0]) {
        const picked = []
        let cur = startAt
        let ok = true
        for (const line of lines) {
          const k = text.indexOf(line, cur)
          if (k < 0) { ok = false; break }
          picked.push({ op: leaf.op, span: [k, k + line.length] })
          cur = k + line.length
        }
        if (ok) { spans.push(...picked); if (startAt === cursor) cursor = cur; break }
      }
    }
  }
  return spans
}

/** 排版类句子（PRD I6 按名词计）：表格行 / 分隔行 / 标题行 / 短标签 */
export const isLayoutSentence = (s) => {
  const t = String(s ?? '').trim()
  if (/^(\||#{1,6}\s|-{3,})/.test(t)) return true
  return /^[^。！？]{1,12}：$/.test(t) && !/[，、；]/.test(t)
}

/**
 * 单段 → 句子行：`{ sentence, origin, span, carriers }`；一句可有多个承载者（spec §1.2 T-2）。
 * 排版句（标题 / 表头 / 分隔符 / 短标签）挂 `layout:text`，按名词计（PRD I6），不是「无承载」。
 * `layout:true`（该段有节点树）时，其余未被算子覆盖的句子也补一个 `layout:text` 载体并标 `fallback`：
 * 这是**段级兜底**，粒度过粗（会把越界步骤、清单条目这类散文一并记成排版），
 * 故只做到计数可见（`sentence-audit` 的 `layoutFallback`），不计红；该拆的由后续批次补算子。
 */
export function rowsOf(text, leaves, fallbackOrigin, { layout = false } = {}) {
  const spans = carrierSpans(text, leaves)
  return sentencesWithSpan(text).map(({ sentence, start, end }) => {
    const carriers = spans.filter((s) => s.span[1] > start && s.span[0] < end)
    if (carriers.length === 0 && isLayoutSentence(sentence)) carriers.push({ op: 'layout:text', span: [start, end] })
    else if (carriers.length === 0 && layout) carriers.push({ op: 'layout:text', span: [start, end], fallback: true })
    return { sentence, origin: carriers[0]?.op ?? fallbackOrigin, span: [start, end], carriers }
  })
}

/** 归属表：`{ "<产物相对路径>": [{ sentence, origin, span, carriers }] }` */
export function buildAttribution() {
  const table = {}
  for (const seat of listSeats()) {
    const M = loadModel(agentKind, seat)
    const shared = loadShared(agentKind)
    const h = agentKind.makeHelpers(M, shared)
    const { type } = detect(agentKind, M)
    const rows = []
    for (const name of agentKind.layout(type)) {
      const leaves = []
      const text = collectOpTexts(
        () => renderBlocks(agentKind.sections[name](M, shared, h)),
        (op, origin, t) => { if (t !== '') leaves.push({ op, origin, text: t }) },
      )
      rows.push(...rowsOf(text, leaves, `sections.${name}`, { layout: !!M.sections?.[name] }))
    }
    table[`${ARTIFACTS_DIR_NAME}/agents/${seat}.md`] = rows
  }
  for (const id of listIds(ruleKind)) {
    const M = loadModel(ruleKind, id)
    const rows = []
    for (const name of ruleKind.layout('RuleModel')) {
      const leaves = []
      const text = collectOpTexts(
        () => renderBlocks(ruleKind.sections[name](M)),
        (op, origin, t) => { if (t !== '') leaves.push({ op, origin, text: t }) },
      )
      rows.push(...rowsOf(text, leaves, `sections.${name}`, { layout: !!M.sections?.[name] }))
    }
    table[`${ARTIFACTS_DIR_NAME}/rules/${id}.md`] = rows
  }
  return table
}

export function writeAttribution(root = REPO) {
  const out = join(root, ARTIFACTS_DIR_NAME, 'registry', 'attribution.json')
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, `${JSON.stringify(buildAttribution(), null, 2)}\n`)
  return out
}

if (process.argv[1] && process.argv[1].endsWith('attribution.mjs')) {
  const p = writeAttribution()
  const t = JSON.parse((await import('node:fs')).readFileSync(p, 'utf8'))
  const n = Object.values(t).reduce((a, rows) => a + rows.length, 0)
  const withCarrier = Object.values(t).reduce((a, rows) => a + rows.filter((r) => r.carriers.length > 0).length, 0)
  console.log(`attribution ok（${Object.keys(t).length} 份产物 / ${n} 句 / ${withCarrier} 句有承载者；已写入 ${p}）`)
}
