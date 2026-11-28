// 接线期再锚定（S3 spec §11.2 D10）：`evidence.line` 是归档当时的行号快照，不是身份。
// 代码重构后原行号可能不再含 `quote`；本模块按 quote 在文件内重新定位，只产出「用于判定的 doc 副本」：
// 归档 json 一个字节不改、S2 `checkEvidence` 判据一字不改（被判定那行仍必须含 quote）。
// 三支（缺一不可，否则不是放宽而是免检）：
//   1. quote 在该文件内恰好命中一处 → 用命中行替换 line（记 1 条 relocated）；
//   2. 多处命中且原 line 是其中之一 → 保留原 line（不漂移、不猜）；
//   3. 零命中，或多处命中但原 line 不在其中 → 原样返回，交 S2 报 EvidenceQuoteMismatch（fail-closed）。
const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** 单条 evidence 的定位结果：null = 不改（含「不该猜」的全部情形，交给 S2 判） */
function relocateOne(ev, read) {
  if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return null
  const { path, line, quote } = ev
  if (typeof path !== 'string' || !Number.isInteger(line) || typeof quote !== 'string') return null
  const q = norm(quote)
  if (!q) return null
  const text = read(path)
  if (typeof text !== 'string') return null
  const lines = text.split(/\r?\n/)
  const hits = []
  for (let i = 0; i < lines.length; i += 1) if (norm(lines[i]).includes(q)) hits.push(i + 1)
  if (hits.length === 0) return null
  if (hits.includes(line)) return null
  if (hits.length > 1) return null
  return hits[0]
}

function withEvidence(ev, read, at, relocated) {
  const to = relocateOne(ev, read)
  if (to === null) return ev
  relocated.push({ at, path: ev.path, from: ev.line, to })
  return { ...ev, line: to }
}

/**
 * @param {object} doc 原始产物（items[] / open[] 里可能带 evidence）
 * @param {{ read?: (relPath: string) => string|null }} [opts] read 按仓内相对路径读文本；读不到返回 null
 * @returns {{ doc: object, relocated: Array<{at: string, path: string, from: number, to: number}> }}
 */
export function relocateEvidence(doc, { read = () => null } = {}) {
  const relocated = []
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { doc, relocated }
  const items = Array.isArray(doc.items)
    ? doc.items.map((it, i) => (it && typeof it === 'object' && it.evidence
      ? { ...it, evidence: withEvidence(it.evidence, read, `items[${i}]`, relocated) }
      : it))
    : doc.items
  const open = Array.isArray(doc.open)
    ? doc.open.map((o, i) => (o && typeof o === 'object' && o.evidence
      ? { ...o, evidence: withEvidence(o.evidence, read, `open[${i}]`, relocated) }
      : o))
    : doc.open
  return { doc: { ...doc, items, open }, relocated }
}
