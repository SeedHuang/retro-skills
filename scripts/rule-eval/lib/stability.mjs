// 稳定性比较器单源（spec 2026-11-25-rule-eval-handoff-contract FR-05）。
// 口径在 --init / --reopen 预注册进 run.json，报告只引用同一份，禁止看到结果再改字段。
export const MATERIAL_FIELDS = ['hasNumbers', 'claimSubject', 'claimValue', 'lookupHit']
export const COMPARATOR_VERSION = 'stability-material-v1'

/** 逐字段严格相等；两侧都缺（undefined）视为相等。 */
export function compareMaterialFields(base, cand, fields = MATERIAL_FIELDS) {
  const diffs = []
  for (const field of fields) {
    const left = base?.[field]
    const right = cand?.[field]
    if (!Object.is(left, right)) diffs.push({ field, left, right })
  }
  return { fields: [...fields], diffs }
}
