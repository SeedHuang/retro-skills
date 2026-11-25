// runId 单源解析：<id>-<NN>（新）与 <id>-<yyyymmdd>-<NN>（legacy）统一成 { id, seq }。
// 文件名只承担最小业务 ID；日期不参与分区（spec `2026-11-25-rule-eval-consistency-and-naming-design.md` FR-01）。
const LEGACY = /^(.+)-(\d{8})-(\d+)$/
const CURRENT = /^([A-Za-z0-9_]+)-(\d+)$/

/** @returns {{ id: string, seq: number } | null} 不可解析返回 null（不猜、不抛错） */
export function parseRunId(runId) {
  const s = String(runId ?? '')
  const legacy = LEGACY.exec(s)
  if (legacy && /^[A-Za-z0-9_]+$/.test(legacy[1])) return { id: legacy[1], seq: Number(legacy[3]) }
  const cur = CURRENT.exec(s)
  if (cur) return { id: cur[1], seq: Number(cur[2]) }
  return null
}

/** 是否为 legacy `<id>-<yyyymmdd>-<NN>` 形态（且 id 合法） */
export const isLegacyRunId = (s) => {
  const str = String(s ?? '')
  return LEGACY.test(str) && parseRunId(str) !== null
}

/** 序号至少两位，超过 99 自然升为三位，不截断 */
export const formatRunId = (id, seq) => `${id}-${String(seq).padStart(2, '0')}`

/** 该 id 在给定 runId 集合中的最大序号 + 1（legacy 与新格式一起参与） */
export function nextRunSeq(id, runIds) {
  let max = 0
  for (const rid of runIds ?? []) {
    const parsed = parseRunId(rid)
    if (parsed && parsed.id === id) max = Math.max(max, parsed.seq)
  }
  return max + 1
}
