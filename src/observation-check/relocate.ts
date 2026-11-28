// 接线期再锚定（S3 spec §11.2 D10）：`evidence.line` 是归档当时的行号快照，不是身份。
// 代码重构后原行号可能不再含 `quote`；本模块按 quote 在文件内重新定位，只产出「用于判定的 doc 副本」：
// 归档 json 一个字节不改、S2 `checkEvidence` 判据一字不改（被判定那行仍必须含 quote）。
// 三支（缺一不可，否则不是放宽而是免检）：
//   1. quote 在该文件内恰好命中一处 → 用命中行替换 line（记 1 条 relocated）；
//   2. 多处命中且原 line 是其中之一 → 保留原 line（不漂移、不猜）；
//   3. 零命中，或多处命中但原 line 不在其中 → 原样返回，交 S2 报 EvidenceQuoteMismatch（fail-closed）。
// ── 类型面：只描述入参与产物的形状；三支判定与返回口径一字不动 ──
/** evidence 的三个键来自归档 json（形状不可信），故先按 `unknown` 取值再判 */
interface EvidenceView { path?: unknown; line?: unknown; quote?: unknown }
/** 归档产物视图：`items[]` / `open[]` 的成员可能带 evidence，其余键原样透传 */
interface DocItem { [key: string]: unknown; evidence?: unknown }
interface DocView { [key: string]: unknown; items?: DocItem[]; open?: DocItem[] }
/** 改写记录：落在哪条（`items[i]` / `open[i]`）+ 原行号 → 新行号 */
interface Relocated { at: string; path: string; from: number; to: number }
type ReadText = (relPath: string) => string | null

const norm = (s: unknown) => String(s ?? '').replace(/\s+/g, ' ').trim()

/** 单条 evidence 的定位结果：null = 不改（含「不该猜」的全部情形，交给 S2 判） */
function relocateOne(ev: unknown, read: ReadText): number | null {
  if (!ev || typeof ev !== 'object' || Array.isArray(ev)) return null
  const { path, line, quote } = ev as EvidenceView
  if (typeof path !== 'string' || !Number.isInteger(line) || typeof quote !== 'string') return null
  const q = norm(quote)
  if (!q) return null
  const text = read(path)
  if (typeof text !== 'string') return null
  const lines = text.split(/\r?\n/)
  const hits: number[] = []
  for (let i = 0; i < lines.length; i += 1) if (norm(lines[i]).includes(q)) hits.push(i + 1)
  if (hits.length === 0) return null
  if (hits.includes(line as number)) return null
  if (hits.length > 1) return null
  return hits[0]
}

function withEvidence(ev: unknown, read: ReadText, at: string, relocated: Relocated[]) {
  const to = relocateOne(ev, read)
  if (to === null) return ev
  const view = ev as EvidenceView
  relocated.push({ at, path: view.path as string, from: view.line as number, to })
  return { ...view, line: to }
}

/**
 * @param {object} doc 原始产物（items[] / open[] 里可能带 evidence）
 * @param {{ read?: (relPath: string) => string|null }} [opts] read 按仓内相对路径读文本；读不到返回 null
 * @returns {{ doc: object, relocated: Array<{at: string, path: string, from: number, to: number}> }}
 */
export function relocateEvidence(doc: unknown, { read = () => null }: { read?: ReadText } = {}) {
  const relocated: Relocated[] = []
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return { doc, relocated }
  const view = doc as DocView
  const items = Array.isArray(view.items)
    ? view.items.map((it, i) => (it && typeof it === 'object' && it.evidence
      ? { ...it, evidence: withEvidence(it.evidence, read, `items[${i}]`, relocated) }
      : it))
    : view.items
  const open = Array.isArray(view.open)
    ? view.open.map((o, i) => (o && typeof o === 'object' && o.evidence
      ? { ...o, evidence: withEvidence(o.evidence, read, `open[${i}]`, relocated) }
      : o))
    : view.open
  return { doc: { ...view, items, open }, relocated }
}
